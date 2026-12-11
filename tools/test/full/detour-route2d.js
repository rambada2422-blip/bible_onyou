// 2차-08 · 2D 요셉·여호수아 길을 세 나이로 처음부터 끝까지 돌고, 남은 고칠 곳을 화면에서 확인한다.
// 1: 여호수아 길 8~10세도 요셉 길처럼 도착 때 단서 셋을 다 찾아도 '어긋난 단서 찾기'가 풀리지 않은 채로 나오고,
//    두 사람(여호수아·모세) 견주기를 직접 골라야 풀린다. 끝낸 견주기는 장절과 일지 기록으로 남고 새로고침 뒤에도 남는다.
// 3·5: 목적지 글(8~10세 두 문장 이하, 읽어 줘)과 두 길의 다시 맞추기(길마다 다른 답, '모세'가 답 아님)를 끝까지 도는 길에서 본다.
// 4: 아이가 보는 2D 화면(첫 화면·시간표·목적지·우회 길 모든 단계·말씀 카드·일지)에 '감수' 안내가 없다.
// 끝까지: 두 길 × 세 나이 × 두 입구(web/index.html, preview.html)에서 목적지 고르기 → 도착 → 이야기 → 어긋난 단서 찾기
//    → 타임머신 다시 맞추기 → 말씀 카드 → '모세가 있는 곳으로' → 호렙(EX-01) 도착까지 막힘 없이 간다.
// node tools/build.js && node tools/test/full/detour-route2d.js dist/check/detour-route2d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const layoutIssues = require('../layout-issues');

const out = path.resolve(process.argv[2] || 'dist/check/detour-route2d');
const KEY = 'bo_demo_v1';
const ROUTES = [['요셉', 'ALT-03'], ['여호수아', 'ALT-02']];

async function open(browser, url, { width = 390, height = 844, zoom = 1, save } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(([key, save, zoom]) => {
    if (save && !sessionStorage.getItem('seeded')) { localStorage.setItem(key, JSON.stringify(save)); sessionStorage.setItem('seeded', '1'); }
    if (zoom !== 1) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.zoom = String(zoom); });
  }, [KEY, save || null, zoom]);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return { page, errors, button: name => page.getByRole('button', { name, exact: true }) };
}
const record = (tier, ch, journey) => Object.assign({ v: 1, tier, char: ch, done: { 'EX-00': true }, cards: [], notes: {}, routed: false }, journey ? { journey } : {});

// 4: 아이 화면에 감수 업무 안내가 보이면 안 된다 (어른용 구성 안내는 이 길에서 열지 않는다).
async function noReview(page, where) {
  const seen = await page.evaluate(() => document.body.innerText);
  assert(!/감수|목사님/.test(seen), where + ' · 아이 화면에 감수 안내가 보인다: ' + (seen.match(/.{0,20}(감수|목사님).{0,20}/) || [''])[0]);
}

const tops = page => page.locator('.sheet-body .opt:not(:disabled)').evaluateAll(n => n.map(e => [e.textContent, Math.round(e.getBoundingClientRect().top)]));
// 틀린 보기를 누르기 전후에 남은 보기 자리가 같아야 한다 (고칠 곳 18의 2D판. detour-mismatch2d.js와 같은 잼).
async function steady(page, wrong, label) {
  const target = page.locator('.sheet-body .opt', { hasText: wrong }).first();
  await target.scrollIntoViewIfNeeded();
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
}

// 1: 8~10세 두 길의 견주기. 도착 때 고리 셋을 다 눌러도 풀린 채로 나오면 안 된다.
async function pairBoth(browser, url, shots) {
  for (const [name, id] of ROUTES) {
    const { page, errors, button } = await open(browser, url);
    await button('탐험 시작').tap();
    await page.locator('.tier').nth(0).tap();
    await button('출발 준비 완료').tap();
    await button('목적지 다시 고르기').tap();
    await button(name).tap();
    await page.locator('.sheet-body.arrive').waitFor();
    for (const hot of await page.locator('.hot').all()) await hot.tap();
    assert(await page.getByText('단서를 모두 찾았어요.').isVisible());
    await button('이야기 읽기').tap();
    const next = page.locator('.sheet-foot .onpaper');
    await page.locator('.narr').first().waitFor();
    for (let guard = 0; guard < 12 && await page.locator('.narr').count(); guard++) {
      for (const w of await page.locator('.narr.findtext .fw:not(.found)').all()) await w.tap();
      await next.tap();
    }
    const pair = await page.evaluate(id => BO.content.scenes[id].spot.t1.pair, id);
    assert(pair, name + ' 길 8~10세에 견주기 물음이 있어야 한다');
    await page.getByText(pair.prompt, { exact: true }).waitFor();
    assert.equal(await page.locator('.hot').count(), 0, name + ' · 어긋난 단서 찾기에 도착 때의 고리가 다시 나오면 안 된다');
    assert(await next.isDisabled(), name + ' · 도착 때 단서를 셋 다 찾아도 견주기는 풀리지 않은 채여야 한다');
    assert.equal(await page.locator('.opts.pair .opt').count(), 2);
    assert(await page.getByText('도착 때 둘러본 것 3개').isVisible(), name + ' · 도착 때 둘러본 단서는 기억으로 남는다');
    const sentences = pair.prompt.split(/[.?!]\s*/).filter(Boolean).length;
    assert(sentences <= 2, name + ' · 8~10세 견주기 물음은 두 문장 이하 ' + sentences);
    await noReview(page, name + ' 견주기');
    const wrong = pair.options.find(o => !o.ok), right = pair.options.find(o => o.ok);
    await steady(page, wrong.label, name + ' 견주기');
    const look = page.locator('.sheet-body .note.look:not(.note-held)');
    assert(await look.getByText(pair.ref, { exact: true }).isVisible(), name + ' · 틀리면 확인할 장절로 안내해야 한다');
    assert(await next.isDisabled());
    await page.locator('.sheet-body .opt', { hasText: right.label }).tap();
    assert(await next.isEnabled());
    const good = page.locator('.sheet-body .note.good');
    assert(await good.getByText(pair.done, { exact: true }).isVisible());
    for (const o of pair.options) assert(await good.getByText(o.ref, { exact: true }).isVisible(), name + ' · 두 쪽의 장절이 남아야 한다: ' + o.ref);
    assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
    if (shots) await page.screenshot({ path: path.join(out, 'pair-' + (id === 'ALT-02' ? 'joshua' : 'joseph') + '.png') });
    await page.reload();
    await button('이어서 탐험하기').tap();
    await page.locator('.q-kicker', { hasText: '타임머신 다시 맞추기' }).waitFor();
    const journal = await page.evaluate(id => BO.app2d.state.clueJournal[id], id);
    assert(journal.includes(pair.record.region) && journal.length === 4, name + ' · 일지에 견주기와 도착 단서가 남아야 한다 ' + JSON.stringify(journal));
    assert.equal(await page.evaluate(id => BO.app2d.journalClues(id).length, id), 4);
    assert.deepEqual(errors, []);
    await page.close();
  }
}

// 1: 360px 보통·큰 글씨에서 여호수아 견주기의 오답 뒤 남은 보기가 움직이지 않는다.
async function pairSteady(browser, url) {
  for (const zoom of [1, 1.25]) {
    const { page, errors, button } = await open(browser, url, { width: 360, height: 640, zoom,
      save: record('t1', 'choeon', { id: 'ALT-02', tier: 't1', step: 'spot', found: ['riverbed', 'ark', 'leader'] }) });
    await button('이어서 탐험하기').tap();
    const pair = await page.evaluate(() => BO.content.scenes['ALT-02'].spot.t1.pair);
    await page.getByText(pair.prompt, { exact: true }).waitFor();
    await steady(page, pair.options.find(o => !o.ok).label, '360' + (zoom === 1 ? '' : ' 큰 글씨') + ' 여호수아 견주기');
    assert.deepEqual(errors, []);
    await page.close();
  }
}

// 끝까지: 한 길을 한 나이로 처음부터 호렙 도착까지.
async function walk(browser, url, name, id, age, shots) {
  const { page, errors, button } = await open(browser, url);
  const next = page.locator('.sheet-foot .onpaper');
  await noReview(page, '첫 화면');
  await button('탐험 시작').tap();
  await page.locator('.tier').nth(age).tap();
  await noReview(page, '나이 고르기');
  await button('출발 준비 완료').tap();
  await noReview(page, '시간표');
  await button('목적지 다시 고르기').tap();
  await page.getByRole('heading', { name: '다음 목적지' }).waitFor();
  const route = await page.evaluate(() => ({ prompt: BO.content.route.prompt, tier: BO.app2d.state.tier }));
  if (age === 0) {
    assert(route.prompt.t1.split(/[.?!]\s*/).filter(Boolean).length <= 2, '8~10세 목적지 글은 두 문장 이하');
    assert.equal(await page.locator('.route-read .readbtn').count(), await page.evaluate(() => BO.app2d.canReadAloud ? 1 : 0), '8~10세 목적지에 읽어 줘');
  }
  assert.equal(await page.locator('.route-name').count(), 3);
  await noReview(page, '목적지');
  await button(name).tap();
  await page.locator('.sheet-body.arrive').waitFor();
  const sc = await page.evaluate(id => BO.content.scenes[id], id);
  const tier = route.tier, q = sc.spot[tier];
  if (age === 0) for (const hot of await page.locator('.hot').all()) await hot.tap();
  await noReview(page, name + ' 도착');
  await button('이야기 읽기').tap();
  await page.locator('.narr').first().waitFor();
  for (let guard = 0; guard < 12 && await page.locator('.narr').count(); guard++) {
    for (const w of await page.locator('.narr.findtext .fw:not(.found)').all()) await w.tap();
    await noReview(page, name + ' 이야기');
    await next.tap();
  }
  // 어긋난 단서 찾기 (나이마다 다른 꼴)
  await page.locator('.q-kicker', { hasText: '어긋난 단서 찾기' }).waitFor();
  assert(await next.isDisabled(), name + ' ' + tier + ' · 어긋난 단서 찾기는 직접 풀어야 열린다');
  await noReview(page, name + ' 어긋난 단서 찾기');
  if (q.pair) await page.locator('.sheet-body .opt', { hasText: q.pair.options.find(o => o.ok).label }).tap();
  else if (q.type === 'multi') {
    for (const o of q.options.filter(x => x.ok)) await button(o.label).tap();
    await button('확인').tap();
  } else if (q.type === 'findref') {
    const [chapter, verse] = q.accept[0].split(':');
    await page.getByRole('textbox', { name: '장', exact: true }).fill(chapter);
    await page.getByRole('textbox', { name: '절', exact: true }).fill(verse);
    await button('확인').tap();
  } else throw new Error('모르는 물음 꼴 ' + q.type);
  assert(await next.isEnabled(), name + ' ' + tier + ' · 맞힌 뒤 다음으로 갈 수 있어야 한다');
  await next.tap();
  // 타임머신 다시 맞추기: 길마다 다른 물음, '모세'가 답이 아니다.
  await page.locator('.q-kicker', { hasText: '타임머신 다시 맞추기' }).waitFor();
  const back = sc.back.confirm, ok = back.options.find(o => o.ok);
  await page.getByText(back.prompt, { exact: true }).waitFor();
  assert.notEqual(ok.label, '모세');
  assert(await next.isDisabled());
  await noReview(page, name + ' 다시 맞추기');
  await page.locator('.sheet-body .opt', { hasText: ok.label }).first().tap();
  assert(await next.isEnabled());
  if (shots) await page.screenshot({ path: path.join(out, 'back-' + (id === 'ALT-02' ? 'joshua' : 'joseph') + '-' + tier + '.png') });
  await next.tap();
  // 말씀 카드 → 일지 → 호렙
  await button('모세가 있는 곳으로').waitFor();
  await noReview(page, name + ' 말씀 카드');
  if (await button('단서 일지 보기').count()) {
    await button('단서 일지 보기').tap();
    await page.getByRole('heading', { name: '탐험 일지' }).waitFor();
    await noReview(page, name + ' 일지');
    assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
    await button('말씀 카드로 돌아가기').tap();
  }
  await button('모세가 있는 곳으로').tap();
  await page.locator('#ex01-sheep').waitFor({ timeout: 15000 });
  assert.deepEqual(errors, []);
  console.log(new URL(url).pathname, name, tier, '처음부터 호렙 도착까지 통과');
  await page.close();
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    for (const entry of ['/web/index.html', '/preview.html']) {
      const url = origin + entry, first = entry === '/web/index.html';
      await pairBoth(browser, url, first);
      await pairSteady(browser, url);
      for (const [name, id] of ROUTES) for (const age of [0, 1, 2]) await walk(browser, url, name, id, age, first && age === 0);
      console.log(entry, '두 길 견주기 (8~10세) · 두 길 세 나이 끝까지 · 감수 안내 없음 통과');
    }
  } finally { await browser.close(); }
  console.log('no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
