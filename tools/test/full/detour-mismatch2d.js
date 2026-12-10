// 동시10-08 · 2D 요셉·여호수아 길 (8~10세 검증 고칠 곳 6, 7, 16, 18의 2D)
//  6  요셉 길: 도착 때 고리를 셋 다 눌러도 '두 왕 비교'는 풀리지 않는다. 두 왕을 구분하면 장절과 일지 기록이 남고, 새로고침해도 끝낸 줄이 남는다.
//  7  타임머신 다시 맞추기: 세 나이 × 두 길. 한 길의 답을 외워 다른 길에 골라도 풀리지 않는다. '찾아서 읽었어요'만으로는 열리지 않는다.
//     모르면 그 길의 책과 장으로 안내하고, 맞히면 모세가 있는 호렙으로 돌아간다.
//  16 목적지 고르기 (8~10세): 두 문장 이하와 '읽어 줘'. 읽어 주기는 세 이름을 똑같이 읽고 어느 것도 강조하거나 저절로 고르지 않는다. 소리가 없어도 고를 수 있다.
//  18 2D 물음: 360×640, 390×844, 큰 글씨(125%)에서 오답 뒤 남은 보기가 움직이지 않고, 같은 자리를 이어 누르면 그 보기가 눌린다. 안내 끝과 마지막 보기까지 내려 읽을 수 있다.
// node tools/build.js && node tools/test/full/detour-mismatch2d.js dist/check/detour-mismatch2d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const layoutIssues = require('../layout-issues');

const out = path.resolve(process.argv[2] || 'dist/check/detour-mismatch2d');
const KEY = 'bo_demo_v1';
const base = { v: 1, tier: 't1', char: 'choeon', done: { 'EX-00': true }, cards: [], notes: {}, routed: false };
const chars = { t1: 'choeon', t2: 'hyu', t3: 'onwoo' };
let checks = 0;
const ok = (value, message) => { assert(value, message); checks++; };

/* speech: 'mock' (읽어 줘를 흉내 내어 읽은 글을 모은다) · 'none' (읽어 주기 기능이 없는 기기) · undefined (그대로) */
async function open(browser, url, { width = 390, height = 844, zoom = 1, saved, speech } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(([key, saved, zoom, speech]) => {
    if (saved && !sessionStorage.getItem('seeded')) { localStorage.setItem(key, JSON.stringify(saved)); sessionStorage.setItem('seeded', '1'); }
    if (zoom !== 1) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.zoom = String(zoom); });
    if (speech === 'mock') {
      window.__spoken = []; window.__cancels = 0;
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
        speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 40); },
        cancel() { window.__cancels++; }
      } });
    }
    if (speech === 'none') {
      window.SpeechSynthesisUtterance = undefined;
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined });
    }
  }, [KEY, saved || null, zoom, speech || null]);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  page.errors = errors;
  return page;
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
const next = page => page.locator('.sheet-foot .onpaper');
const frame = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
async function resume(page) { await page.reload(); await button(page, '이어서 탐험하기').tap(); }
async function finish(page, label) {
  assert.deepEqual(page.errors, [], label + ' · 화면 오류');
  await page.close();
}

/* ── 6: 요셉 길 두 왕 비교 (새 게임에서 직접 놀이) ── */
async function josephTwoKings(browser, url, entry) {
  const page = await open(browser, url);
  await button(page, '탐험 시작').tap();
  await page.locator('.tier').nth(0).tap();
  await button(page, '출발 준비 완료').tap();
  await button(page, '목적지 다시 고르기').tap();
  await button(page, '요셉').tap();
  await page.locator('.sheet-body.arrive').waitFor();
  for (const k of [1, 2, 3]) await button(page, '단서 ' + k).tap();
  ok(await page.getByText('단서를 모두 찾았어요.').isVisible(), entry + ' · 도착 그림에서 세 곳을 살펴본다');
  await button(page, '이야기 읽기').tap();
  await page.locator('.narr').waitFor();
  while (await page.locator('.narr').count()) await next(page).tap();
  ok(/어긋난 단서 찾기/.test(await page.locator('.q-kicker').innerText()), entry + ' · 어긋난 단서 찾기에 왔다');
  ok(await page.locator('.hot').count() === 0, entry + ' · 어긋난 단서 찾기는 도착 때의 고리를 다시 묻지 않는다');
  ok(await next(page).isDisabled(), entry + ' · 도착 때 고리를 셋 다 눌러도 두 왕 비교는 풀리지 않은 채다');
  ok(await page.locator('.pair-row').count() === 2, entry + ' · 두 왕을 나란히 견준다');
  const here = page.locator('.pair-row').nth(0), past = page.locator('.pair-row').nth(1);
  await here.getByRole('button', { name: '요셉을 몰랐어요' }).tap();
  ok(/창세기 41장/.test(await page.locator('.pair-note .note.look').innerText()), entry + ' · 모르면 창세기 41장으로 안내한다');
  await here.getByRole('button', { name: '요셉을 높여 주었어요' }).tap();
  ok(await next(page).isDisabled(), entry + ' · 한 왕만 구분해서는 아직 풀리지 않는다');
  await resume(page);
  ok(await page.locator('.pair-row.done').count() === 1, entry + ' · 새로고침해도 끝낸 줄이 남는다');
  ok(await page.locator('.pair-row').nth(0).getByRole('button', { name: '요셉을 높여 주었어요' }).isDisabled());
  ok(await next(page).isDisabled());
  await past.getByRole('button', { name: '요셉을 높여 주었어요' }).tap();
  ok(/출애굽기 1장/.test(await page.locator('.pair-note .note.look').innerText()), entry + ' · 모르면 출애굽기 1장으로 안내한다');
  await past.getByRole('button', { name: '요셉을 몰랐어요' }).tap();
  const done = page.locator('.pair-note .note.good');
  await done.waitFor();
  const doneText = await done.innerText();
  ok(/창 41:41-42/.test(doneText) && /출 1:6-8/.test(doneText), entry + ' · 두 왕을 구분한 뒤 장절이 남는다');
  ok(await next(page).isEnabled(), entry + ' · 두 왕을 구분하면 성경에서 확인하기가 열린다');
  assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
  if (entry === 'web') await page.screenshot({ path: path.join(out, '동시10-08_두왕비교.png') });
  await resume(page);
  ok(/타임머신 다시 맞추기/.test(await page.locator('.q-kicker').innerText()), entry + ' · 새로고침 뒤에도 끝낸 대조는 남고 다음 단계에서 이어 간다');
  const memo = page.locator('details.clue-notes');
  await memo.locator('summary').tap();
  ok(/두 왕 비교/.test(await memo.innerText()), entry + ' · 타임머신 다시 맞추기에서 두 왕 비교 기록을 다시 펼쳐 본다');
  await memo.locator('summary').tap();
  await backQuestion(page, 'ALT-03', 't1', entry);
  // 호렙에 다녀온 뒤 시간표의 일지에서 두 왕 비교 기록을 다시 본다.
  await button(page, '시간표로 돌아가기').tap();
  await page.getByRole('button', { name: /^일지 \d+$/ }).tap();
  const group = page.locator('.journal-clues details').filter({ has: page.locator('summary', { hasText: '요셉' }) });
  await group.locator('summary').tap();
  const journal = await group.innerText();
  ok(/두 왕 비교/.test(journal) && /창 41:41-42 · 출 1:6-8/.test(journal), entry + ' · 일지에 두 왕 비교 기록과 장절이 남는다');
  ok(/금 사슬/.test(journal), entry + ' · 도착 때 살펴본 곳도 일지에 그대로 남는다');
  await finish(page, entry + ' 요셉 두 왕');
  console.log(entry, '· 6 요셉 길 두 왕 비교: 고리 셋으로 풀리지 않음, 새로고침 뒤 끝낸 줄 유지, 장절·일지 기록 통과');
}

/* ── 7: 타임머신 다시 맞추기 (이미 back 화면에 와 있다) ── */
async function backQuestion(page, id, tier, label) {
  const data = await page.evaluate(id => {
    const back = BO.content.scenes[id].back, other = BO.content.scenes[id === 'ALT-02' ? 'ALT-03' : 'ALT-02'].back;
    return { back, other, book: id === 'ALT-02' ? '여호수아 1장' : '출애굽기 1장' };
  }, id);
  ok(/타임머신 다시 맞추기/.test(await page.locator('.q-kicker').innerText()), label + ' · 타임머신 다시 맞추기');
  await button(page, '찾아서 읽었어요').tap();
  ok(await next(page).isDisabled(), label + ' · 찾아서 읽었어요를 누른 것만으로는 열리지 않는다');
  const right = data.back.confirm.options.find(o => o.ok).label;
  const tail = text => text.split(' ').pop();
  const otherTail = tail(data.other.confirm.options.find(o => o.ok).label);
  const memorized = data.back.confirm.options.find(o => tail(o.label) === otherTail);
  ok(memorized && !memorized.ok, label + ' · 다른 길의 답을 외워 고를 보기가 있고, 그것은 이 길의 답이 아니다');
  await button(page, memorized.label).tap();
  const look = await page.locator('.sheet-body .note.look:not(.note-held)').innerText();
  ok(look.includes(data.book), label + ' · 외운 답을 고르면 ' + data.book + '으로 돌아가 읽게 한다');
  ok(await next(page).isDisabled(), label + ' · 외운 답으로는 풀리지 않는다');
  if (tier === 't1' && label.startsWith('web')) await page.screenshot({ path: path.join(out, '동시10-08_다시맞추기_' + (id === 'ALT-02' ? '여호수아' : '요셉') + '.png') });
  await button(page, right).tap();
  ok((await page.locator('.sheet-body .note.good').innerText()).includes(data.back.confirm.good.split('.')[0]), label + ' · 근거를 확인하는 안내');
  ok(await next(page).isEnabled());
  await next(page).tap();
  await button(page, '모세가 있는 곳으로').tap();
  await page.locator('#ex01-sheep').waitFor({ timeout: 8000 });
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
  ok(saved.journey && saved.journey.id === 'EX-01', label + ' · 근거를 확인한 뒤 원래 목적지(모세, 호렙)로 돌아간다');
}

async function backAllTiers(browser, url, entry) {
  const data = await (async () => {
    const page = await open(browser, url);
    const d = await page.evaluate(() => ['ALT-02', 'ALT-03'].map(id => BO.content.scenes[id].back));
    await page.close();
    return d;
  })();
  // 자료로 먼저 본다: 두 길의 정답이 다르고, 어느 보기 꼴(옛날로/나중으로/그대로)도 두 길을 함께 풀지 못한다. 옛 물음과 '모세' 정답은 없다.
  const rightTails = data.map(b => b.confirm.options.find(o => o.ok).label.split(' ').pop());
  ok(rightTails[0] !== rightTails[1], '두 길의 정답이 다르다 ' + rightTails.join(' / '));
  for (const tail of new Set(data.flatMap(b => b.confirm.options.map(o => o.label.split(' ').pop())))) {
    const solves = data.filter(b => b.confirm.options.some(o => o.ok && o.label.endsWith(tail))).length;
    ok(solves <= 1, '같은 꼴 "' + tail + '"을 외워 골라서는 두 길이 함께 풀리지 않는다');
  }
  for (const b of data) {
    ok(!/떨기나무/.test(b.confirm.prompt), '옛 물음(떨기나무 가운데서 부르신 사람)은 쓰지 않는다');
    ok(!b.confirm.options.some(o => o.ok && o.label === '모세'), '"모세"를 외워 고르는 정답이 없다');
  }
  ok(data[0].ref.startsWith('수 1:') && data[1].ref.startsWith('출 1:'), '여호수아 길은 수 1장, 요셉 길은 출 1장에서 확인한다');
  for (const tier of ['t1', 't2', 't3']) {
    const prompts = [];
    for (const id of ['ALT-02', 'ALT-03']) {
      if (entry === 'preview' && tier !== 't1') continue;
      const found = id === 'ALT-02' ? ['leader'] : ['chain'];
      const page = await open(browser, url, { saved: { ...base, tier, char: chars[tier], journey: { id, tier, step: 'back', found } } });
      await button(page, '이어서 탐험하기').tap();
      await page.locator('.findcard').waitFor();
      prompts.push(await page.locator('.findcard').innerText());
      await backQuestion(page, id, tier, entry + ' ' + tier + ' ' + id);
      await finish(page, entry + ' ' + tier + ' ' + id);
    }
    if (prompts.length === 2) ok(prompts[0] !== prompts[1], entry + ' ' + tier + ' · 두 길의 성경 찾기 안내가 다르다');
  }
  console.log(entry, '· 7 타임머신 다시 맞추기: 세 나이 × 두 길, 외운 답·읽었어요 누름으로 풀리지 않음, 책과 장 안내, 호렙 복귀 통과');
}

/* ── 16: 목적지 고르기 ── */
async function routeScreen(browser, url) {
  for (const [width, height] of [[390, 844], [320, 568]]) {
    const page = await open(browser, url, { width, height, saved: base, speech: 'mock' });
    await button(page, '이어서 탐험하기').tap();
    await button(page, '목적지 다시 고르기').tap();
    const lead = await page.locator('.setup .lead').innerText();
    const sentences = lead.split(/[.?!]/).map(s => s.trim()).filter(Boolean);
    ok(sentences.length <= 2, '8~10세 목적지 글은 두 문장 이하 (' + sentences.length + ')');
    ok(lead.replace(/\s/g, '').length <= 45, '8~10세 목적지 글이 짧다 (' + lead.replace(/\s/g, '').length + '자)');
    const names = page.locator('.tier-list .btn');
    const look = () => names.evaluateAll(list => list.map(b => {
      const s = getComputedStyle(b), r = b.getBoundingClientRect();
      return [b.textContent, s.fontSize, s.fontWeight, s.backgroundColor, s.color, s.boxShadow, Math.round(r.height), Math.round(r.width), b.className, b.getAttribute('aria-pressed')];
    }));
    const before = await look();
    assert.deepEqual(before.map(n => n[0]), ['모세', '여호수아', '요셉']);
    ok(before.every(n => JSON.stringify(n.slice(1)) === JSON.stringify(before[0].slice(1))), '세 이름의 크기와 강조가 같다');
    await button(page, '읽어 줘').tap();
    await page.waitForFunction(() => window.__spoken.length === 1);
    await page.waitForTimeout(250);
    const spoken = await page.evaluate(() => window.__spoken[0]);
    ok(spoken.startsWith(lead) && /모세, 여호수아, 요셉\.$/.test(spoken), '읽어 주기는 글과 세 이름을 화면 순서대로 읽는다');
    ok(await page.locator('.setup .lead').isVisible() && await button(page, '읽어 줘').isVisible(), '읽어 주기가 끝나도 저절로 넘어가지 않는다');
    assert.deepEqual(await look(), before, '읽어 주기 뒤에도 어느 이름도 강조되지 않는다');
    assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
    if (width === 390) await page.screenshot({ path: path.join(out, '동시10-08_목적지_읽어주기.png') });
    await page.evaluate(() => { window.speechSynthesis.speak = u => { window.__spoken.push(u.text); }; }); // 이번에는 읽는 도중에 고른다
    await button(page, '읽어 줘').tap();
    const cancels = await page.evaluate(() => window.__cancels);
    await button(page, '여호수아').tap();
    ok(await page.evaluate(() => window.__cancels) > cancels, '이름을 고르면 읽기를 멈춘다');
    await page.locator('.sheet-body.arrive').waitFor();
    await finish(page, '목적지 ' + width);
  }
  // 소리를 낼 수 없는 기기: 글과 세 이름만으로 스스로 고른다.
  const page = await open(browser, url, { saved: base, speech: 'none' });
  await button(page, '이어서 탐험하기').tap();
  await button(page, '목적지 다시 고르기').tap();
  ok(await page.locator('.readbtn').count() === 0, '읽어 주기가 없는 기기에서는 단추를 두지 않는다');
  await button(page, '요셉').tap();
  await page.locator('.sheet-body.arrive').waitFor();
  ok((await page.evaluate(key => JSON.parse(localStorage.getItem(key)).journey.id, KEY)) === 'ALT-03', '소리 없이도 갈래를 골라 그곳에 간다');
  await finish(page, '목적지 소리 없음');
  // 11~13세·14~19세 글은 그대로다.
  const older = await open(browser, url, { saved: { ...base, tier: 't2', char: 'hyu' }, speech: 'mock' });
  await button(older, '이어서 탐험하기').tap();
  await button(older, '목적지 다시 고르기').tap();
  ok(await older.locator('.readbtn').count() === 0 && /타임머신에 누구의 이름을 넣을까요/.test(await older.locator('.lead').innerText()), '11~13세 목적지 글은 바뀌지 않는다');
  await finish(older, '목적지 11~13세');
  console.log('16 목적지 고르기: 두 문장 · 읽어 줘 · 세 이름 같은 강조 · 저절로 넘어가지 않음 · 소리 없이 고르기 통과');
}

/* ── 18: 오답 뒤 보기 고정 ── */
const tops = page => page.locator('.sheet-body .opt:not(:disabled)').evaluateAll(n =>
  n.map(e => [e.closest('[aria-label]')?.getAttribute('aria-label') + '/' + e.textContent, Math.round(e.getBoundingClientRect().top)]));
function readable() {
  const note = document.querySelector('.sheet-body .note.look:not(.note-held)');
  const opts = [...document.querySelectorAll('.sheet-body .opt')];
  const body = document.querySelector('.sheet-body');
  body.scrollTop = body.scrollHeight;
  const view = body.getBoundingClientRect();
  const inView = e => { const r = e.getBoundingClientRect(); return r.top >= view.top - 1 && r.bottom <= view.bottom + 1; };
  return { note: Boolean(note) && inView(note), last: inView(opts[opts.length - 1]) };
}
async function steadyCase(browser, url, size, c) {
  const [width, height, zoom] = size;
  const label = width + '×' + height + (zoom === 1 ? '' : ' 큰 글씨') + ' ' + c.name;
  const page = await open(browser, url, { width, height, zoom, saved: { ...base, routed: true, tier: c.tier, char: chars[c.tier], journey: { id: c.id, tier: c.tier, step: c.step } } });
  await button(page, '이어서 탐험하기').tap();
  if (c.step === 'back') await button(page, '찾아서 읽었어요').tap();
  const scope = c.row === undefined ? page.locator('.sheet-body') : page.locator('.pair-row').nth(c.row);
  await scope.locator('.opt').first().waitFor();
  await page.waitForTimeout(350); // 찾아서 읽었어요 뒤 글 상자가 내려가는 움직임이 끝난 뒤
  const wrongBtn = scope.getByRole('button', { name: c.wrong, exact: true });
  const againBtn = scope.getByRole('button', { name: c.again, exact: true });
  // 아이가 누를 곳을 화면 가운데로 옮겨 둔 뒤 잰다 (자동 조작이 누르며 글 상자를 움직이지 않게).
  if (c.multi) { await wrongBtn.tap(); await button(page, '확인').evaluate(b => b.scrollIntoView({ block: 'center' })); }
  else await wrongBtn.evaluate(b => b.scrollIntoView({ block: 'center' }));
  await frame(page);
  const before = await tops(page);
  const point = await againBtn.evaluate(b => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  if (c.multi) await button(page, '확인').tap(); else await wrongBtn.tap();
  await page.locator('.sheet-body .note.look:not(.note-held)').waitFor();
  await frame(page);
  const after = await tops(page);
  const moved = after.map(([text, top]) => top - before.find(b => b[0] === text)[1]);
  ok(moved.every(d => d === 0), label + ' · 오답 뒤 남은 보기가 움직였다 ' + JSON.stringify(moved));
  // 오답 전에 재 둔 자리에 지금도 누르려던 보기가 있고, 이어 누르면 그 보기가 눌린다.
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.opt')?.textContent || null, point);
  ok(hit === c.again, label + ' · 오답 뒤 같은 자리에 누르려던 보기가 있다 (' + hit + ')');
  await againBtn.evaluate(b => { window.__hit = null; b.addEventListener('click', () => { window.__hit = b.textContent; }, { once: true }); });
  await againBtn.tap();
  ok(await page.evaluate(() => window.__hit) === c.again, label + ' · 이어 누른 보기가 눌린다');
  await finish(page, label);
  // 오답 안내와 마지막 보기를 내려서 읽을 수 있는지는 새 화면에서 오답만 누른 뒤 본다.
  const page2 = await open(browser, url, { width, height, zoom, saved: { ...base, routed: true, tier: c.tier, char: chars[c.tier], journey: { id: c.id, tier: c.tier, step: c.step } } });
  await button(page2, '이어서 탐험하기').tap();
  if (c.step === 'back') await button(page2, '찾아서 읽었어요').tap();
  const scope2 = c.row === undefined ? page2.locator('.sheet-body') : page2.locator('.pair-row').nth(c.row);
  await scope2.getByRole('button', { name: c.wrong, exact: true }).tap();
  if (c.multi) await button(page2, '확인').tap();
  await page2.locator('.sheet-body .note.look:not(.note-held)').waitFor();
  const reach = await page2.evaluate(readable);
  ok(reach.note && reach.last, label + ' · 오답 안내나 마지막 보기를 내려서 읽을 수 없다 ' + JSON.stringify(reach));
  if (c.shot && width === 360 && zoom !== 1) {
    await page2.evaluate(() => { document.querySelector('.sheet-body').scrollTop = 0; });
    await page2.locator('.sheet-body .note.look:not(.note-held)').scrollIntoViewIfNeeded();
    await page2.screenshot({ path: path.join(out, '동시10-08_오답뒤_보기제자리.png') });
  }
  await finish(page2, label + ' 읽기');
}
async function steady(browser, url) {
  const data = await (async () => {
    const page = await open(browser, url);
    const d = await page.evaluate(() => {
      const S = BO.content.scenes;
      const lab = (q, okWanted) => q.options.find(o => !!o.ok === okWanted).label;
      return {
        ex01: [lab(S['EX-01'].gates.t1[0], false), lab(S['EX-01'].gates.t1[0], true)],
        ex00: [lab(S['EX-00'].gates.t1[0], false), lab(S['EX-00'].gates.t1[0], true)],
        joseph: [S['ALT-03'].back.confirm.options[0].label, lab(S['ALT-03'].back.confirm, true)],
        joshua: [S['ALT-02'].back.confirm.options[1].label, lab(S['ALT-02'].back.confirm, true)],
        multi: [S['ALT-02'].spot.t2.options.find(o => !o.ok).label, S['ALT-02'].spot.t2.options[S['ALT-02'].spot.t2.options.length - 1].label]
      };
    });
    await page.close();
    return d;
  })();
  const cases = [
    { name: '호렙 관문 그림 고르기', id: 'EX-01', step: 'gate-0', tier: 't1', wrong: data.ex01[0], again: data.ex01[1] },
    { name: '애굽 관문 고르기', id: 'EX-00', step: 'gate-0', tier: 't1', wrong: data.ex00[0], again: data.ex00[1] },
    { name: '요셉 길 다시 맞추기', id: 'ALT-03', step: 'back', tier: 't1', wrong: data.joseph[0], again: data.joseph[1], shot: true },
    { name: '여호수아 길 다시 맞추기 (11~13세)', id: 'ALT-02', step: 'back', tier: 't2', wrong: data.joshua[0], again: data.joshua[1] },
    { name: '요셉 길 두 왕 비교', id: 'ALT-03', step: 'spot', tier: 't1', row: 0, wrong: '요셉을 몰랐어요', again: '요셉을 높여 주었어요' },
    { name: '여호수아 길 다른 점 모두 고르기 (11~13세)', id: 'ALT-02', step: 'spot', tier: 't2', multi: true, wrong: data.multi[0], again: data.multi[1] }
  ];
  let n = 0;
  for (const size of [[360, 640, 1], [390, 844, 1], [360, 640, 1.25]]) {
    for (const c of cases) { await steadyCase(browser, url, size, c); n++; }
  }
  console.log('18 2D 오답 뒤 보기 고정 ' + n + '가지 (360×640 · 390×844 · 큰 글씨 125%) 통과');
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    const web = origin + '/web/index.html', preview = origin + '/preview.html';
    await josephTwoKings(browser, web, 'web');
    await josephTwoKings(browser, preview, 'preview');
    await backAllTiers(browser, web, 'web');
    await backAllTiers(browser, preview, 'preview');
    await routeScreen(browser, web);
    await steady(browser, web);
    console.log('동시10-08 우회 길 확인 ' + checks + '개 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
