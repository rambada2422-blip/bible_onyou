// 8~10세 검증 고칠 곳 3과 10 뒷부분 (동시10-02).
// 3: 단서 4개 상태로 다시 들어와 → 수첩의 마지막 빈 칸 → 방향 단서 → (못 찾으면) 샤론의 신호 화살표 → 아이가 찍은 인물 사진 → 추리 2까지 간다.
//    도움만 열거나 빈 강변을 찍어서는 다섯째 사진이 생기지 않는다.
// 10: 추리 1은 물이 멈춘 강바닥 사진만 정답이다. 다른 사진은 넘어가지 않고 무엇을 더 보면 되는지 안내한다 (세 나이).
// node tools/build3d.js && node tools/test/full/jordan-fifth-clue.js dist/check/jordan-fifth-clue
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/jordan-fifth-clue');

async function open(browser, url, tier, clues, errors) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(tier + ' ' + error.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) errors.push(tier + ' console: ' + m.text()); });
  await page.addInitScript(([tier, ids]) => {
    window.BO3D_TEST = true;
    const clues = Object.fromEntries(ids.map(id => [id, '']));
    localStorage.setItem('bo3d.save.v1', JSON.stringify({ stage: 'jordan', parts: 0, tier, ch: 'choeon', route: 'ALT-02', dex: {}, clues, muted: true }));
  }, [tier, clues]);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
  await page.waitForFunction(() => BO3D.debug.level() === 'jordan' && BO3D.debug.state().state === 'explore', null, { timeout: 40000 });
  return page;
}

// 추리 1: 틀린 사진은 넘어가지 않고 안내가 뜬다. 맞는 사진(강바닥)을 고르면 넘어간다.
async function deduceOne(page, JD, tier, shotName) {
  const ev = JD.evidence[0];
  assert.deepEqual(ev.ok, ['bed'], '추리 1의 정답이 강바닥 하나가 아니다');
  assert.equal(await page.locator('.overlay3 .q-prompt').first().innerText(), ev.q[tier]);
  const next = page.locator('.overlay3 .sheet-foot .btn');
  let first = true;
  for (const c of JD.clues.filter(c => c.id !== 'bed')) {
    const b = page.locator('.overlay3 .evi', { hasText: c.name });
    if (!(await b.count())) continue;
    await b.tap(); await page.waitForTimeout(250);
    const note = await page.locator('.overlay3 .note.look:not(.note-held)').innerText();
    const lk = ev.looks[c.id];
    assert(note.includes(lk && lk.title ? lk.title : '그 사진만으로는 알 수 없어요.') && note.includes(lk ? lk.text[tier] : ev.look[tier]), tier + ' ' + c.id + ' · 오답 안내가 다르다: ' + note);
    assert(await next.isDisabled(), tier + ' ' + c.id + ' · 틀린 사진인데 다음으로 넘어갈 수 있다');
    // 안내는 스크롤하지 않아도 보인다 (사진 위에 자리를 잡아 둔다).
    const r = await page.locator('.overlay3 .note.look:not(.note-held)').boundingBox();
    assert(r && r.y >= 0 && r.y + r.height <= 844, tier + ' ' + c.id + ' · 오답 안내가 화면 밖에 있다 ' + JSON.stringify(r));
    if (first && !lk && shotName) await page.screenshot({ path: path.join(output, shotName) });
    if (!lk) first = false;
  }
  await page.locator('.overlay3 .evi', { hasText: '물이 끊어진 강바닥' }).tap(); await page.waitForTimeout(250);
  assert((await page.locator('.overlay3 .note.good').innerText()).includes(ev.note.text[tier]), tier + ' · 정답 안내가 다르다');
  assert(await next.isEnabled(), tier + ' · 강바닥 사진을 골랐는데 다음이 열리지 않는다');
  await next.tap(); await page.waitForTimeout(400);
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const errors = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';

    /* ── 8~10세: 단서 4개로 다시 들어와 다섯째 단서를 찾는다 ── */
    let page = await open(browser, url, 't1', ['bed', 'ark', 'people', 'jericho'], errors);
    const JD = await page.evaluate(() => BO.content3d.jordan);
    const leader = JD.clues.find(c => c.id === 'leader');
    const clues = () => page.evaluate(() => BO3D.debug.clues());
    const track = page.locator('.track3');
    const J = await page.evaluate(() => BO3D.debug.jordan());
    const T = Object.fromEntries(J.targets.map(t => [t[0], t]));

    await page.locator('.dex3').tap(); await page.waitForTimeout(400);
    const cell = page.locator('.dexcell.ask');
    assert.equal(await cell.count(), 1, '빈 칸이 하나가 아니다');
    assert(!(await cell.innerText()).includes(leader.name), '빈 칸이 찾을 단서의 이름을 먼저 알려 준다');
    await cell.tap(); await page.waitForTimeout(400);
    assert.equal(await page.locator('.overlay3 .q-prompt').innerText(), leader.hint.t1, '방향 단서 글이 다르다');
    assert(!(await page.locator('.overlay3').innerText()).includes(leader.name), '방향 단서가 찾을 단서의 이름을 먼저 알려 준다');
    assert.equal(await page.locator('.cluehint-map svg').count(), 1, '방향 단서 그림이 없다');
    await page.screenshot({ path: path.join(output, '01-hint.png') });
    await page.getByRole('button', { name: '찾으러 가기' }).tap(); await page.waitForTimeout(300);
    assert(!(await clues()).includes('leader'), '도움만 열었는데 다섯째 단서가 생겼다');

    // 빈 강변을 찍어도 다섯째 사진은 생기지 않는다.
    await page.evaluate(() => { BO3D.debug.goto(-3, 30); BO3D.debug.yaw(0); });
    await page.waitForTimeout(1500);
    await page.locator('.cam3').tap(); await page.waitForTimeout(500);
    assert(!(await clues()).includes('leader'), '빈 강변을 찍었는데 다섯째 단서가 생겼다');
    assert(await track.isHidden(), '도움을 열자마자 신호가 켜졌다 (나이별 시간을 기다려야 한다)');

    // 30초 안에 못 찾으면 샤론의 신호 화살표가 켜진다.
    const t0 = Date.now();
    await track.waitFor({ state: 'visible', timeout: 90000 });
    const waited = (Date.now() - t0) / 1000;
    assert(waited > 20, '신호가 너무 빨리 켜졌다: ' + waited + '초');
    assert((await track.innerText()).startsWith(JD.signal.label.trim()), '신호 글이 다르다: ' + await track.innerText());
    // 화살표는 찍을 자리를 가리킨다: 그쪽을 보면 화살표가 위(앞)를 향한다.
    const spot = [-20, 12];
    const arrowAngle = () => page.evaluate(() => { const m = /rotate\(([-\d.e]+)rad\)/.exec(document.querySelector('.track3 i').style.transform); return m ? Number(m[1]) : NaN; });
    await page.evaluate(([x, z]) => { const s = BO3D.debug.state(); BO3D.debug.yaw(Math.atan2(x - s.x, z - s.z)); }, spot);
    await page.waitForTimeout(600);
    const a = await arrowAngle(); const wrap = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    assert(wrap < 0.2, '찍을 자리 쪽을 보는데 화살표가 앞을 가리키지 않는다: ' + a);
    await page.waitForTimeout(3500); // 샤론의 알림이 사라진 뒤 신호를 사진으로 남긴다
    await page.screenshot({ path: path.join(output, '02-signal.png') });

    // 화살표를 따라 걷는다.
    for (let i = 0; i < 400; i++) {
      const s = await page.evaluate(() => BO3D.debug.state());
      const d = Math.hypot(spot[0] - s.x, spot[1] - s.z);
      if (d < 1.2) break;
      await page.evaluate(([x, z]) => { const s = BO3D.debug.state(); BO3D.debug.yaw(Math.atan2(x - s.x, z - s.z)); BO3D.debug.stick(0, 1); }, spot);
      await page.waitForTimeout(120);
    }
    await page.evaluate(() => BO3D.debug.stick(0, 0)); await page.waitForTimeout(500);
    assert.equal(await track.innerText(), JD.signal.here, '찍을 자리에 왔는데 "여기서 찍어 보자"가 아니다');
    assert(!(await clues()).includes('leader'), '신호를 따라가기만 했는데 단서가 생겼다');

    // 아이가 인물 쪽을 보고 셔터를 누른다.
    await page.evaluate(([x, z]) => { const s = BO3D.debug.state(); BO3D.debug.yaw(Math.atan2(x - s.x, z - s.z)); }, [T.leader[1], T.leader[3]]);
    await page.waitForTimeout(2800);
    await page.locator('.photo-focus3').waitFor();
    await page.screenshot({ path: path.join(output, '03-leader-framed.png') });
    await page.locator('.cam3').tap(); await page.waitForTimeout(600);
    assert((await clues()).includes('leader'), '인물을 크게 담아 찍었는데 단서가 되지 않았다');
    await page.waitForTimeout(300);
    assert(await track.isHidden(), '단서를 찾았는데 신호가 계속 켜져 있다');

    // 추리 1 (오답 안내) → 추리 2 (이 사진으로 여호수아 3장 7절)
    await page.getByRole('button', { name: /추리하기/ }).tap(); await page.waitForTimeout(500);
    await deduceOne(page, JD, 't1', '04-deduce1-wrong-t1.png');
    assert((await page.locator('.overlay3 .q-kicker').innerText()).startsWith('추리 2'), '추리 2로 넘어가지 않았다');
    await page.locator('.overlay3 .evi', { hasText: leader.name }).tap(); await page.waitForTimeout(250);
    await page.getByRole('button', { name: '찾아서 읽었어요' }).tap(); await page.waitForTimeout(200);
    await page.locator('.overlay3 .opt', { hasText: '여호수아' }).tap(); await page.waitForTimeout(300);
    assert(await page.locator('.overlay3 .sheet-foot .btn').isEnabled(), '추리 2를 풀었는데 다음이 열리지 않는다');
    await page.screenshot({ path: path.join(output, '05-deduce2-t1.png') });
    await page.close();

    /* ── 11~13세: 추리 2에서 막히면 그 자리에서 찾을 곳을 볼 수 있다 ── */
    page = await open(browser, url, 't2', ['bed', 'ark', 'people', 'jericho'], errors);
    await page.getByRole('button', { name: /추리하기/ }).tap(); await page.waitForTimeout(500);
    await deduceOne(page, JD, 't2', '06-deduce1-wrong-t2.png');
    await page.getByRole('button', { name: '어디를 찾을지 보기' }).tap(); await page.waitForTimeout(400);
    assert.equal(await page.locator('.overlay3 .q-prompt').innerText(), leader.hint.t2, '추리 2에서 연 방향 단서가 다르다');
    await page.getByRole('button', { name: '찾으러 가기' }).tap(); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => BO3D.debug.state().state), 'explore', '찾으러 가기 뒤 둘러보기로 돌아가지 않았다');
    assert(!(await page.evaluate(() => BO3D.debug.clues())).includes('leader'), '도움만 열었는데 다섯째 단서가 생겼다 (t2)');
    await page.close();

    /* ── 14~19세: 추리 1 오답 안내 ── */
    page = await open(browser, url, 't3', ['bed', 'ark', 'people', 'jericho', 'leader'], errors);
    await page.getByRole('button', { name: /추리하기/ }).tap(); await page.waitForTimeout(500);
    await deduceOne(page, JD, 't3', null);
    await page.close();

    assert.deepEqual(errors, []);
    console.log('요단 다섯째 단서와 추리 1 · 신호 ' + waited.toFixed(1) + '초 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
