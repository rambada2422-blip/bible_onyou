// 동시10-08 · 2D 요셉·여호수아 길 (8~10세 검증 고칠 곳 6, 7, 16, 18의 2D판)을 화면에서 확인한다.
// 6: 요셉 길 8~10세는 도착 때 단서 셋을 다 찾아도 '어긋난 단서 찾기'의 두 왕 견주기가 풀리지 않은 채로 나오고,
//    견주기를 끝내면 장절과 일지 기록이 남으며 새로고침 뒤에도 끝낸 것이 남는다.
// 7: 두 길의 '타임머신 다시 맞추기' 물음은 답이 서로 다르고 '모세'를 외워 골라서는 풀리지 않는다.
//    '찾아서 읽었어요' 단추 없이, 틀리면 그 길의 책과 장으로 안내하고, 맞히면 모세가 있는 곳으로 돌아간다 (세 나이).
// 16: 8~10세 목적지 글은 두 문장 이하이고 '읽어 줘'가 있다. 읽어 줘를 눌러도 이름 단추가 달라지거나 넘어가지 않는다.
// 18: 360px 너비와 큰 글씨(125%)에서 틀린 보기를 눌러도 남은 보기가 움직이지 않고, 안내와 마지막 보기를 읽을 수 있다.
// node tools/build.js && node tools/test/full/detour-mismatch2d.js dist/check/detour-mismatch2d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const layoutIssues = require('../layout-issues');

const out = path.resolve(process.argv[2] || 'dist/check/detour-mismatch2d');
const KEY = 'bo_demo_v1';
const TIERS = [['t1', 'choeon'], ['t2', 'hyu'], ['t3', 'onwoo']];

function watchSpeech() {
  const voice = { said: [] };
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(text) { this.text = text; } }, configurable: true });
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { voice.said.push(u.text); }, cancel() {} } });
  window.testVoice = voice;
}

async function open(browser, url, { width = 390, height = 844, zoom = 1, save, speech = false }) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  if (speech) await page.addInitScript(watchSpeech);
  await page.addInitScript(([key, save, zoom]) => {
    if (save && !sessionStorage.getItem('seeded')) { localStorage.setItem(key, JSON.stringify(save)); sessionStorage.setItem('seeded', '1'); }
    if (zoom !== 1) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.zoom = String(zoom); });
  }, [KEY, save || null, zoom]);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return { page, errors, button: name => page.getByRole('button', { name, exact: true }) };
}
async function startT1(button, page) {
  await button('탐험 시작').tap();
  await page.locator('.tier').nth(0).tap();
  await button('출발 준비 완료').tap();
}
const record = (tier, ch, journey) => Object.assign({ v: 1, tier, char: ch, done: { 'EX-00': true }, cards: [], notes: {}, routed: false }, journey ? { journey } : {});
const tops = page => page.locator('.sheet-body .opt:not(:disabled)').evaluateAll(n => n.map(e => [e.textContent, Math.round(e.getBoundingClientRect().top)]));
function readable() {
  const note = document.querySelector('.sheet-body .note.look:not(.note-held)');
  const opts = [...document.querySelectorAll('.sheet-body .opt')];
  let box = note;
  while (box && !(box.scrollHeight > box.clientHeight && getComputedStyle(box).overflowY !== 'visible')) box = box.parentElement;
  if (box) box.scrollTop = box.scrollHeight;
  const view = box && box !== document.documentElement ? box.getBoundingClientRect() : { top: 0, bottom: innerHeight };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top >= view.top - 1 && r.bottom <= view.bottom + 1; };
  return { note: Boolean(note) && inView(note), last: inView(opts[opts.length - 1]) };
}
// 18: 틀린 보기를 누르기 전후에 남은 보기 자리가 같아야 하고, 안내와 마지막 보기를 내려서 읽을 수 있어야 한다.
async function steady(page, wrong, label) {
  const target = page.locator('.sheet-body .opt', { hasText: wrong }).first();
  await target.scrollIntoViewIfNeeded();
  // 글꼴이 늦게 들어와 줄바꿈이 바뀌는 중이면 재지 않는다. 자리가 두 번 연달아 같을 때 잰다 (바쁜 기계의 전체 점검에서 34px 오판).
  await page.evaluate(() => document.fonts.ready);
  let before = await tops(page);
  for (let k = 0; k < 20; k++) {
    await page.waitForTimeout(100);
    const again = await tops(page);
    if (JSON.stringify(again) === JSON.stringify(before)) break;
    before = again;
  }
  await target.tap();
  await page.locator('.sheet-body .note.look:not(.note-held)').waitFor();
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const after = await tops(page);
  const moved = after.map(([text, top]) => top - before.find(b => b[0] === text)[1]);
  assert(moved.every(d => d === 0), label + ' · 오답 뒤 남은 보기가 움직였다 ' + JSON.stringify(moved));
  const reach = await page.evaluate(readable);
  assert(reach.note && reach.last, label + ' · 오답 안내나 마지막 보기를 읽을 수 없다 ' + JSON.stringify(reach));
}

async function josephPair(browser, url) {
  // 6: 도착 그림의 단서 셋을 모두 누른 뒤 이야기를 읽고 어긋난 단서 찾기로 간다.
  const { page, errors, button } = await open(browser, url, {});
  await startT1(button, page);
  await button('목적지 다시 고르기').tap();
  await button('요셉').tap();
  await page.locator('.sheet-body.arrive').waitFor();
  for (const hot of await page.locator('.hot').all()) await hot.tap();
  assert(await page.getByText('단서를 모두 찾았어요.').isVisible());
  await button('이야기 읽기').tap();
  const next = page.locator('.sheet-foot .onpaper');
  await page.locator('.narr').first().waitFor();
  for (let guard = 0; guard < 12 && await page.locator('.narr').count(); guard++) {
    if (await page.locator('.narr.findtext').count()) {
      const words = await page.locator('.narr.findtext .fw:not(.found)').all();
      for (const w of words) await w.tap();
    }
    await next.tap();
  }
  const pair = await page.evaluate(() => BO.content.scenes['ALT-03'].spot.t1.pair);
  await page.getByText(pair.prompt, { exact: true }).waitFor();
  assert.equal(await page.locator('.hot').count(), 0, '어긋난 단서 찾기에 도착 때의 고리가 다시 나오면 안 된다');
  assert(await next.isDisabled(), '도착 때 단서를 셋 다 찾아도 두 왕 견주기는 풀리지 않은 채여야 한다');
  assert.equal(await page.locator('.opts.pair .opt').count(), 2);
  assert(await page.getByText('도착 때 둘러본 것 3개').isVisible(), '도착 때 둘러본 단서는 기억으로 남는다');
  await steady(page, pair.options.find(o => !o.ok).label, '두 왕 견주기');
  assert(await next.isDisabled());
  await page.locator('.sheet-body .opt', { hasText: pair.options.find(o => o.ok).label }).tap();
  assert(await next.isEnabled());
  const good = page.locator('.sheet-body .note.good');
  for (const o of pair.options) assert(await good.getByText(o.ref, { exact: true }).isVisible(), '두 왕의 장절이 남아야 한다: ' + o.ref);
  assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
  await page.screenshot({ path: path.join(out, 'joseph-two-kings.png') });
  // 새로고침 뒤에도 끝낸 견주기는 남는다 (다시 풀지 않고 다음 단계에서 이어 간다. 일지에도 남는다).
  await page.reload();
  await button('이어서 탐험하기').tap();
  await page.locator('.q-kicker', { hasText: '타임머신 다시 맞추기' }).waitFor();
  const journal = await page.evaluate(() => BO.app2d.state.clueJournal['ALT-03']);
  assert(journal.includes('kings') && journal.length === 4, '일지에 두 왕 견주기와 도착 단서가 남아야 한다 ' + JSON.stringify(journal));
  assert.equal(await page.evaluate(() => BO.app2d.journalClues('ALT-03').length), 4);
  assert.deepEqual(errors, []);
  await page.close();
}

async function back(browser, url, id, tier, ch, shot) {
  // 7: 타임머신 다시 맞추기 물음. '모세'를 외워 고르면 풀리지 않는다. 틀리면 그 길의 책과 장으로 안내한다.
  const { page, errors, button } = await open(browser, url, { save: record(tier, ch, { id, tier, step: 'back' }) });
  await button('이어서 탐험하기').tap();
  const data = await page.evaluate(() => ({ a: BO.content.scenes['ALT-02'].back, b: BO.content.scenes['ALT-03'].back }));
  const own = id === 'ALT-02' ? data.a : data.b, other = id === 'ALT-02' ? data.b : data.a;
  await page.getByText(own.confirm.prompt, { exact: true }).waitFor();
  assert.equal(await button('찾아서 읽었어요').count(), 0, "'찾아서 읽었어요' 누름을 읽은 증거로 삼지 않는다");
  const okLabel = own.confirm.options.find(o => o.ok).label;
  assert.notEqual(okLabel, '모세', '가려던 사람의 이름이 답이면 읽지 않고 맞힌다');
  assert.notEqual(okLabel, other.confirm.options.find(o => o.ok).label, '두 길의 답이 같으면 외워서 푼다');
  assert.notEqual(own.confirm.prompt, other.confirm.prompt);
  const next = page.locator('.sheet-foot .onpaper');
  const trap = own.confirm.options.find(o => !o.ok && o.label === '모세') || own.confirm.options.find(o => !o.ok);
  await page.locator('.sheet-body .opt', { hasText: trap.label }).first().tap();
  const look = page.locator('.sheet-body .note.look:not(.note-held)');
  await look.waitFor();
  assert(await look.getByText(own.ref, { exact: true }).isVisible(), '틀리면 이 길의 책과 장으로 돌아가게 해야 한다');
  assert(await next.isDisabled());
  await page.locator('.sheet-body .opt', { hasText: okLabel }).first().tap();
  assert(await next.isEnabled());
  if (own.confirm.done) assert(await page.getByText(own.confirm.done, { exact: true }).isVisible());
  if (shot) await page.screenshot({ path: path.join(out, shot) });
  await next.tap();
  await button('모세가 있는 곳으로').tap();
  await page.locator('#ex01-sheep').waitFor({ timeout: 15000 });
  assert.deepEqual(errors, []);
  await page.close();
}

async function routeScreen(browser, url) {
  // 16: 목적지 고르기. 소리를 꺼도(음성 없음) 세 이름을 고를 수 있고, 읽어 줘는 어느 이름도 강조하거나 누르지 않는다.
  for (const speech of [true, false]) {
    const { page, errors, button } = await open(browser, url, { width: 360, height: 640, speech });
    await startT1(button, page);
    await button('목적지 다시 고르기').tap();
    const prompt = await page.evaluate(() => BO.content.route.prompt.t1);
    const sentences = prompt.split(/[.?!]\s*/).filter(Boolean).length;
    assert(sentences <= 2, '8~10세 목적지 글은 두 문장 이하 ' + sentences);
    const names = page.locator('.route-name');
    assert.equal(await names.count(), 3);
    const look = () => names.evaluateAll(n => n.map(e => [e.className, e.getAttribute('aria-pressed'), getComputedStyle(e).fontSize, getComputedStyle(e).fontWeight, Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)].join('|')));
    const before = await look();
    assert.equal(new Set(before.map(s => s.split('|').slice(2).join('|'))).size, 1, '세 이름의 크기와 강조가 같아야 한다 ' + JSON.stringify(before));
    const read = page.locator('.route-read .readbtn');
    if (speech) {
      await read.tap();
      const said = await page.evaluate(() => window.testVoice.said.join(' '));
      for (const n of ['모세', '여호수아', '요셉']) assert(said.includes(n), '읽어 주기가 세 이름을 똑같이 읽어야 한다');
      await page.waitForTimeout(600);
      assert.deepEqual(await look(), before, '읽어 줘를 눌러도 이름 단추가 달라지면 안 된다');
      assert(await page.getByRole('heading', { name: '다음 목적지' }).isVisible(), '읽어 줘가 저절로 넘어가면 안 된다');
      await page.screenshot({ path: path.join(out, 'route-read.png') });
    }
    assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
    await button(speech ? '요셉' : '여호수아').tap();
    await page.locator('.sheet-body.arrive').waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  }
}

async function steadyAll(browser, url) {
  for (const [width, height, zoom] of [[360, 640, 1], [360, 640, 1.25]]) {
    const big = zoom === 1 ? '' : ' 큰 글씨';
    for (const id of ['ALT-03', 'ALT-02']) {
      const { page, errors, button } = await open(browser, url, { width, height, zoom, save: record('t1', 'choeon', { id, tier: 't1', step: 'back' }) });
      await button('이어서 탐험하기').tap();
      const q = await page.evaluate(id => BO.content.scenes[id].back.confirm, id);
      await page.getByText(q.prompt, { exact: true }).waitFor();
      const wrongs = q.options.filter(o => !o.ok);
      await steady(page, wrongs[0].label, width + big + ' ' + id + ' 다시 맞추기 첫 오답');
      await steady(page, wrongs[1].label, width + big + ' ' + id + ' 다시 맞추기 둘째 오답');
      if (zoom !== 1 && id === 'ALT-03') await page.screenshot({ path: path.join(out, 'steady-after-wrong-big.png') });
      assert.deepEqual(errors, []);
      await page.close();
    }
    const { page, errors, button } = await open(browser, url, { width, height, zoom,
      save: record('t1', 'choeon', { id: 'ALT-03', tier: 't1', step: 'spot', found: ['ring', 'chain', 'pharaoh'] }) });
    await button('이어서 탐험하기').tap();
    const pair = await page.evaluate(() => BO.content.scenes['ALT-03'].spot.t1.pair);
    await steady(page, pair.options.find(o => !o.ok).label, width + big + ' 두 왕 견주기');
    assert.deepEqual(errors, []);
    await page.close();
  }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    for (const entry of ['/web/index.html', '/preview.html']) {
      const url = origin + entry, first = entry === '/web/index.html';
      await josephPair(browser, url);
      for (const [tier, ch] of TIERS) for (const id of ['ALT-03', 'ALT-02']) {
        await back(browser, url, id, tier, ch, first && tier === 't1' ? 'back-' + (id === 'ALT-03' ? 'joseph' : 'joshua') + '.png' : null);
      }
      await routeScreen(browser, url);
      await steadyAll(browser, url);
      console.log(entry, '두 왕 견주기 · 다시 맞추기 (두 길 세 나이) · 목적지 읽어 주기 · 오답 뒤 보기 제자리 통과');
    }
  } finally { await browser.close(); }
  console.log('no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
