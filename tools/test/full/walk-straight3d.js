// 8~10세 검증 고칠 곳 5: 3D에서 왼손(조이스틱)으로 걷는 동안 화면이 저절로 돌지 않는지 본다.
// 아이처럼 신호 화살표를 읽고 그쪽으로 민다. 둘러본 직후, 일부러 반대로 간 뒤에도 곧게 부품에 닿아야 한다.
// 요단에서는 둘러본 뒤 비스듬히 계속 밀어도 화면이 저절로 돌지 않아야 한다.
// node tools/build3d.js && node tools/test/full/walk-straight3d.js dist/check/walk-straight3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/walk-straight3d');

async function open(browser, url, saved) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(saved => {
    window.BO3D_TEST = true;
    localStorage.setItem('bo3d.save.v1', JSON.stringify(saved));
  }, saved);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
  return { page, errors };
}

// 부품 물음에 답하고 부품 신호를 따라 걷는 화면으로 나간다.
async function toPartSearch(page, index) {
  await page.locator('[data-detector-quiz]').waitFor();
  const ok = await page.evaluate(i => BO.content3d.horeb.quiz[i].q.t1.options.find(o => o.ok).label, index);
  await page.getByRole('button', { name: ok, exact: true }).tap();
  await page.getByRole('button', { name: '다음', exact: true }).tap();
  await page.getByRole('button', { name: '계속 탐험하기', exact: true }).tap();
  await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
  await page.locator('.track3').waitFor();
}

// 아이 눈에 보이는 화살표 각도로 조이스틱을 민다. 화살표가 위를 가리키면 앞으로 민다.
const pushAlongArrow = (page, sign = 1) => page.evaluate(sign => {
  const m = /rotate\((-?[\d.e+-]+)rad\)/.exec(document.querySelector('.track3 i').style.transform);
  const rel = -Number(m[1]);
  BO3D.debug.stick(-Math.sin(rel) * sign, Math.cos(rel) * sign);
}, sign);

// 오른손 둘러보기를 실제 손가락처럼 보낸다 (점검용 yaw를 쓰면 예전의 자동 회전도 꺼져 시험이 헛돈다).
const lookAround = (page, dx) => page.evaluate(dx => {
  const layer = document.querySelector('.touch3'), r = layer.getBoundingClientRect();
  const at = (type, x) => layer.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', isPrimary: true,
    clientX: r.left + x, clientY: r.top + r.height * 0.45, bubbles: true }));
  at('pointerdown', r.width * 0.8); at('pointermove', r.width * 0.8 - dx); at('pointerup', r.width * 0.8 - dx);
}, dx);

const position = page => page.evaluate(() => {
  const s = BO3D.debug.state(), P = BO3D.debug.parts();
  return { x: s.x, z: s.z, state: s.state, found: P.found, target: P.at[P.found] };
});

// 화살표를 한 번만 읽고 계속 밀어 부품에 닿는지 본다. 거리가 2m 넘게 다시 멀어지면 길이 휜 것이다.
async function reachPart(page, label, seconds) {
  const start = await position(page);
  await pushAlongArrow(page);
  let best = Infinity;
  for (let t = 0; t < seconds * 4; t++) {
    await page.waitForTimeout(250);
    const now = await position(page);
    if (now.found > start.found) { await page.evaluate(() => BO3D.debug.stick(0, 0)); return; }
    const d = Math.hypot(now.x - start.target[0], now.z - start.target[1]);
    assert(d < best + 2, label + ' · 화살표 쪽으로 미는데 부품에서 다시 멀어졌다 (가장 가까이 ' + best.toFixed(1) + 'm → ' + d.toFixed(1) + 'm)');
    best = Math.min(best, d);
  }
  throw new Error(label + ' · ' + seconds + '초 안에 부품에 닿지 못했다 (가장 가까이 ' + best.toFixed(1) + 'm)');
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  let count = 0;
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const horeb = parts => ({ stage: 'horeb', parts, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true });

    {
      // 오른손으로 둘러본 직후 화살표를 읽고 민다.
      const { page, errors } = await open(browser, url, horeb(1));
      await toPartSearch(page, 1);
      const yaw0 = await page.evaluate(() => BO3D.debug.view());
      await lookAround(page, 120);
      const yaw1 = await page.evaluate(() => BO3D.debug.view());
      assert(Math.abs(yaw1 - yaw0) > 0.5, '오른손으로 끌었는데 시점이 돌지 않았다');
      await page.waitForTimeout(300);
      await reachPart(page, '호렙 둘째 부품 · 둘러본 직후', 15);
      assert(Math.abs(await page.evaluate(() => BO3D.debug.view()) - yaw1) < 0.01, '걷는 동안 화면이 저절로 돌았다');
      await page.screenshot({ path: path.join(output, 'horeb-part2.png') });
      assert.deepEqual(errors, []);
      await page.close();
      count++;
    }
    {
      // 일부러 2초 반대로 걸은 뒤 화살표를 다시 읽고 방향을 되찾는다.
      const { page, errors } = await open(browser, url, horeb(2));
      await toPartSearch(page, 2);
      const before = await position(page);
      await pushAlongArrow(page, -1);
      await page.waitForTimeout(2000);
      await page.evaluate(() => BO3D.debug.stick(0, 0));
      const away = await position(page);
      assert(Math.hypot(away.x - before.target[0], away.z - before.target[1]) >
        Math.hypot(before.x - before.target[0], before.z - before.target[1]), '반대로 밀었는데 부품에서 멀어지지 않았다');
      await reachPart(page, '호렙 셋째 부품 · 반대로 간 뒤', 20);
      assert.deepEqual(errors, []);
      await page.close();
      count++;
    }
    {
      // 요단: 둘러본 뒤 비스듬히 3초 밀어도 화면 방향이 그대로여야 한다.
      const { page, errors } = await open(browser, url, { stage: 'jordan', parts: 0, tier: 't1', ch: 'choeon', route: 'ALT-02', dex: {}, clues: {}, muted: true });
      await page.waitForFunction(() => BO3D.debug.level() === 'jordan', null, { timeout: 40000 });
      await page.waitForTimeout(1500);
      const story = page.getByRole('button', { name: '둘러보자', exact: true });
      if (await story.isVisible()) await story.tap();
      await page.waitForFunction(() => BO3D.debug.state().state === 'explore', null, { timeout: 20000 });
      await lookAround(page, -90);
      await page.waitForTimeout(1800); // 예전에는 둘러본 뒤 1.6초가 지나면 걷는 쪽으로 화면이 돌기 시작했다
      const yaw = await page.evaluate(() => BO3D.debug.view());
      await page.evaluate(() => BO3D.debug.stick(-0.6, 0.8));
      const start = await position(page);
      await page.waitForTimeout(3000);
      await page.evaluate(() => BO3D.debug.stick(0, 0));
      const end = await position(page);
      const turn = Math.abs(await page.evaluate(() => BO3D.debug.view()) - yaw) * 180 / Math.PI;
      const moved = Math.hypot(end.x - start.x, end.z - start.z);
      assert(moved > 2, '요단에서 걷지 못했다 (' + moved.toFixed(1) + 'm)');
      assert(turn < 1, '요단에서 같은 쪽으로 미는 동안 화면이 ' + turn.toFixed(0) + '° 저절로 돌았다');
      await page.screenshot({ path: path.join(output, 'jordan-straight.png') });
      assert.deepEqual(errors, []);
      await page.close();
      count++;
    }
    console.log('3D 걷기 방향 유지 ' + count + '가지 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
