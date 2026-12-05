// 8~10세 검증 고칠 곳 10: 요단의 사진 단서는 대상이 저장될 사진 칸 안에, 가려지지 않고,
// 알아볼 만큼 크게 담겼을 때만 인정한다. 출발점에서 제자리로 돌며 연타해서는 궤와 백성이 담기지 않는다.
// 담길 만큼 보이면 호렙 양 떼처럼 틀 모서리가 뜬다.
// node tools/build3d.js && node tools/test/full/jordan-photo3d.js dist/check/jordan-photo3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/jordan-photo3d');

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      window.BO3D_TEST = true;
      localStorage.setItem('bo3d.save.v1', JSON.stringify({ stage: 'jordan', parts: 0, tier: 't1', ch: 'choeon', route: 'ALT-02', dex: {}, clues: {}, muted: true }));
    });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
    await page.waitForFunction(() => BO3D.debug.level() === 'jordan' && BO3D.debug.state().state === 'explore', null, { timeout: 40000 });
    const J = await page.evaluate(() => BO3D.debug.jordan());
    const T = Object.fromEntries(J.targets.map(t => [t[0], t]));
    const frame = page.locator('.photo-focus3');
    const clues = () => page.evaluate(() => BO3D.debug.clues());
    const aim = async (x, z, id) => {
      await page.evaluate(([x, z, tx, tz]) => { BO3D.debug.goto(x, z); BO3D.debug.yaw(Math.atan2(tx - x, tz - z)); }, [x, z, T[id][1], T[id][3]]);
      await page.waitForTimeout(2800);
    };
    const shoot = async () => { await page.locator('.cam3').tap(); await page.waitForTimeout(500); };

    // 출발점에서는 궤와 백성이 작게만 담긴다 (멀리 성읍은 어디서나 담기는 단서라 틀 모서리는 그쪽에 뜰 수 있다).
    for (const id of ['ark', 'people']) {
      await aim(-3, 22, id);
      const seen = (await page.evaluate(() => BO3D.debug.jordanShots())).find(s => s.id === id);
      assert(seen && !seen.ok, id + ' · 출발점에서 작게 보이는데 담길 만큼으로 판정됐다 ' + JSON.stringify(seen));
      await shoot();
      assert(!(await clues()).includes(id), id + ' · 출발점에서 작게 담긴 사진이 단서로 인정됐다');
    }
    await page.screenshot({ path: path.join(output, 'start-too-small.png') });

    // 가까이 가서 가운데에 담으면 틀 모서리가 뜨고 단서가 된다.
    await aim(9, 12, 'ark');
    await frame.waitFor();
    await page.screenshot({ path: path.join(output, 'ark-framed.png') });
    await shoot();
    assert((await clues()).includes('ark'), '가까이에서 크게 담은 궤가 단서로 인정되지 않았다');

    await aim(-20, 11.5, 'people');
    for (let k = 0; k < 4 && !(await clues()).includes('people'); k++) { if (k) await page.waitForTimeout(1200); await shoot(); }
    assert((await clues()).includes('people'), '강가 서쪽에서 행렬을 네 번 찍었는데 단서로 인정되지 않았다');
    assert.deepEqual(errors, []);
    console.log('요단 사진 단서 판정 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
