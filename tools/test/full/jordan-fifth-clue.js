// 동시10-02 · 요단 3D 다섯째 단서 도움과 추리 1 (8~10세 검증 고칠 곳 3, 10 뒷부분)
// GPT 통과 기준 (docs/인계/검증21_수정안검토_GPT.md 3·10행):
//  - 단서 4개 상태로 다시 들어와 → 마지막 칸 → 방향 단서 → 인물이 보이는 사진 → 추리 2까지 간다.
//  - 도움만 열거나 빈 강변을 찍어서는 다섯째 사진이 생기지 않는다.
//  - 추리 1: 정답 사진(강바닥) 말고 다른 사진을 고르면 넘어가지 않고 안내가 뜬다. 안내와 판정이 맞다.
// 세 나이 모두 390×844 터치·소리 끔. 8~10세와 14~19세는 수첩의 빈 칸에서, 11~13세는 추리 2의 '더 찾아보기'에서 도움을 연다.
// node tools/build3d.js && node tools/test/full/jordan-fifth-clue.js dist/check/jordan-fifth-clue
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/jordan-fifth-clue');
const four = { bed: '', ark: '', people: '', jericho: '' };

async function runTier(browser, url, tier, from) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(([tier, clues]) => {
    window.BO3D_TEST = true;
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('bo3d.save.v1', JSON.stringify({ stage: 'jordan', parts: 0, tier, ch: 'onwoo', route: 'ALT-02', dex: {}, clues, muted: true }));
    }
  }, [tier, four]);
  const shot = name => page.screenshot({ path: path.join(output, tier + '-' + name + '.png') });
  const clues = () => page.evaluate(() => BO3D.debug.clues());
  const resume = async () => {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
    await page.waitForFunction(() => BO3D.debug.level() === 'jordan' && BO3D.debug.state().state === 'explore', null, { timeout: 40000 });
    await page.waitForTimeout(800);
  };
  const JD = await (async () => { await resume(); return page.evaluate(() => BO.content3d.jordan); })();
  const leader = JD.clues.find(c => c.id === 'leader'), bed = JD.clues.find(c => c.id === 'bed');
  const track = () => page.evaluate(() => {
    const t = document.querySelector('.track3'), a = t.querySelector('i');
    return { hidden: t.hidden, text: t.querySelector('span').textContent, rot: parseFloat((a.style.transform.match(/rotate\(([-\d.e]+)rad\)/) || [])[1]) };
  });
  const shoot = async () => { await page.locator('.cam3').tap(); await page.waitForTimeout(600); };

  assert.deepEqual((await clues()).sort(), Object.keys(four).sort(), tier + ' · 단서 4개 저장으로 들어오지 않았다');
  assert((await track()).hidden, tier + ' · 도움을 열기 전에 신호가 켜져 있다');

  // ── 도움 열기 ──
  if (from === 'notebook') {
    await page.locator('.dex3').tap();
    const cell = page.locator('.look-cell[data-clue="leader"]');
    await cell.waitFor();
    assert.equal(await page.locator('.look-cell').count(), 1, tier + ' · 빈 칸이 하나가 아니다');
    assert((await cell.innerText()).includes(JD.lookAsk), tier + ' · 빈 칸에 누르라는 안내가 없다');
    await cell.tap(); await page.waitForTimeout(300);
    const opened = page.locator('.look-cell.asked[data-clue="leader"]');
    await opened.waitFor();
    const txt = await opened.innerText();
    assert(txt.includes(JD.lookTitle) && txt.includes(leader.look), tier + ' · 방향 단서 글이 없다: ' + txt);
    assert(!txt.includes(leader.name), tier + ' · 방향 단서가 찾을 것의 이름을 먼저 알려 준다');
    assert.equal(await opened.locator('.look-arrow[role="img"]').count(), 1, tier + ' · 방향 단서에 화살표가 없다');
    assert.equal(await opened.locator('[data-art-slot="jordan-look-leader"]').count(), 1, tier + ' · 안내 그림 자리가 없다');
    await shot('notebook-look');
    await page.getByRole('button', { name: '닫기' }).tap(); await page.waitForTimeout(300);
  } else {
    // 추리 1을 맞힌 뒤 추리 2에서 '아직 못 찾았어요'를 만나 도움을 연다
    await page.locator('.den3', { hasText: '추리하기' }).tap(); await page.waitForTimeout(500);
    await page.locator('.evi', { hasText: bed.name }).tap(); await page.waitForTimeout(300);
    await page.locator('.overlay3 .sheet-foot .btn').tap(); await page.waitForTimeout(500);
    const row = page.locator('.look-row[data-clue="leader"]');
    await row.waitFor();
    const txt = await row.innerText();
    assert(txt.includes(JD.lookTitle) && txt.includes(leader.look), tier + ' · 추리 2의 방향 단서 글이 없다: ' + txt);
    await shot('deduce2-look');
    await page.getByRole('button', { name: '더 찾아보기' }).tap(); await page.waitForTimeout(400);
  }
  assert.deepEqual((await clues()).sort(), Object.keys(four).sort(), tier + ' · 도움을 연 것만으로 단서가 생겼다');

  // ── 정해진 시간 전에는 신호가 없고, 지나면 켜진다 ──
  const wait = JD.signalAfter[tier] * 1000;
  await page.waitForTimeout(wait - 6000);
  assert((await track()).hidden, tier + ' · 정해진 시간 전에 신호가 켜졌다');
  await page.waitForFunction(() => !document.querySelector('.track3').hidden, null, { timeout: 15000 });
  const on = await track();
  assert(on.text.startsWith(JD.track) && /\d+m$/.test(on.text), tier + ' · 신호 글이 다르다: ' + on.text);
  if (tier === 't1') await shot('signal');
  assert.deepEqual((await clues()).sort(), Object.keys(four).sort(), tier + ' · 신호만으로 단서가 생겼다');

  // ── 아이처럼 화살표 쪽으로 몸을 돌려 걷는다 ──
  let s = on;
  for (let i = 0; i < 400 && s.text !== JD.trackHere; i++) {
    await page.evaluate(rel => { BO3D.debug.yaw(BO3D.debug.view() + rel); BO3D.debug.stick(0, 1); }, -s.rot);
    await page.waitForTimeout(120);
    s = await track();
    assert(!s.hidden, tier + ' · 따라가는 중에 신호가 꺼졌다');
  }
  await page.evaluate(() => BO3D.debug.stick(0, 0)); await page.waitForTimeout(500);
  s = await track();
  assert.equal(s.text, JD.trackHere, tier + ' · 신호를 따라가도 찍을 자리에 닿지 않았다');
  const at = await page.evaluate(() => BO3D.debug.state());

  // ── 빈 강변을 찍으면 다섯째 사진이 생기지 않는다 ──
  await page.evaluate(rel => BO3D.debug.yaw(BO3D.debug.view() + rel + Math.PI), -s.rot);
  await page.waitForTimeout(2800);
  await shoot();
  assert(!(await clues()).includes('leader'), tier + ' · 반대쪽 빈 강변을 찍었는데 이끄는 사람 단서가 생겼다');

  // ── 화살표가 가리키는 쪽으로 돌아 아이가 셔터를 누른다 ──
  s = await track();
  await page.evaluate(rel => BO3D.debug.yaw(BO3D.debug.view() + rel), -s.rot);
  await page.waitForTimeout(2800);
  await page.locator('.photo-focus3').waitFor({ timeout: 5000 });
  if (tier === 't1') await shot('signal-here');
  const seen = (await page.evaluate(() => BO3D.debug.jordanShots())).find(x => x.id === 'leader');
  assert(seen && seen.ok, tier + ' · 찍을 자리에서 이끄는 사람이 사진에 담길 만큼 보이지 않는다 ' + JSON.stringify(seen));
  await shoot();
  assert((await clues()).includes('leader'), tier + ' · 화살표 쪽을 찍었는데 이끄는 사람 단서가 생기지 않았다');
  await page.waitForTimeout(400);
  assert((await track()).hidden, tier + ' · 단서를 찾은 뒤에도 신호가 남아 있다');
  if (tier === 't1') {
    // 새로고침 뒤에도 다섯째 사진이 남는다
    await resume();
    assert.equal((await clues()).length, 5, 't1 · 새로고침 뒤 다섯째 사진이 사라졌다');
  }

  // ── 추리 1: 강바닥 말고 다른 사진은 넘어가지 않고 안내가 뜬다 ──
  await page.locator('.den3', { hasText: '추리하기' }).tap(); await page.waitForTimeout(500);
  const ev1 = JD.evidence[0], next = page.locator('.overlay3 .sheet-foot .btn');
  assert.equal(await page.locator('.overlay3 .q-prompt').first().innerText(), ev1.q[tier], tier + ' · 추리 1 물음이 다르다');
  for (const c of JD.clues.filter(c => !ev1.ok.includes(c.id))) {
    const b = page.locator('.evi', { hasText: c.name });
    await b.scrollIntoViewIfNeeded(); await page.waitForTimeout(150);
    const box = await b.boundingBox();
    await b.tap(); await page.waitForTimeout(300);
    assert(await next.isDisabled(), tier + ' · 추리 1에서 ' + c.name + '을 골랐는데 넘어간다');
    const note = await page.locator('.overlay3 .note.look:not(.note-held)').innerText();
    assert(note.includes('그 사진만으로는 알 수 없어요.') && note.includes(ev1.miss[tier]), tier + ' · 추리 1 오답 안내가 다르다: ' + note);
    const after = await b.boundingBox();
    assert(Math.abs(after.y - box.y) < 1, tier + ' · 오답 뒤 보기가 움직였다 ' + c.id + ' ' + box.y + '→' + after.y);
    if (tier === 't1' && c.id === 'jericho') await shot('deduce1-miss');
  }
  // 고를 근거인 사진 글을 추리 화면에서 펼쳐 읽을 수 있다 (펼쳐도 사진 단추는 움직이지 않는다)
  const bedBtn = page.locator('.evi', { hasText: bed.name });
  await bedBtn.scrollIntoViewIfNeeded(); const bedBox = await bedBtn.boundingBox();
  await page.locator('.evi-read summary').tap(); await page.waitForTimeout(300);
  assert((await page.locator('.evi-card[data-clue="bed"]').innerText()).includes(bed.text[tier]), tier + ' · 수첩 글 보기에 강바닥 카드 글이 없다');
  assert(Math.abs((await bedBtn.boundingBox()).y - bedBox.y) < 1, tier + ' · 수첩 글을 펼치자 사진 단추가 움직였다');
  if (tier === 't1') await shot('deduce1-cards');
  await bedBtn.tap(); await page.waitForTimeout(300);
  assert(await next.isEnabled(), tier + ' · 추리 1에서 강바닥을 골랐는데 넘어가지 않는다');
  const good = await page.locator('.overlay3 .note.good').innerText();
  assert(good.includes(ev1.note.text[tier]) && good.includes(ev1.note.ref), tier + ' · 추리 1 정답 안내가 다르다: ' + good);
  if (tier === 't1') await shot('deduce1-ok');
  await next.tap(); await page.waitForTimeout(500);

  // ── 추리 2: 다섯째 사진으로 여호수아 3장 7절까지 ──
  await page.locator('.evi', { hasText: leader.name }).tap(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: '찾아서 읽었어요' }).tap(); await page.waitForTimeout(300);
  await page.locator('.overlay3 .opt', { hasText: '여호수아' }).tap(); await page.waitForTimeout(300);
  assert(await next.isEnabled(), tier + ' · 추리 2를 마치지 못했다');
  await shot('deduce2-done');
  assert.deepEqual(errors, [], tier + ' · 화면 오류');
  await page.close();
  return { tier, from, spot: [Math.round(at.x * 10) / 10, Math.round(at.z * 10) / 10], waited: JD.signalAfter[tier] };
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    for (const [tier, from] of [['t1', 'notebook'], ['t2', 'deduce'], ['t3', 'notebook']]) {
      const r = await runTier(browser, url, tier, from);
      console.log('✅', JSON.stringify(r));
    }
    console.log('요단 다섯째 단서 도움과 추리 1 · 세 나이 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error('FAIL', error.message); process.exitCode = 1; });
