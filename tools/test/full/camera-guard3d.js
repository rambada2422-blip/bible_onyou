// 동시10-04 베이지 대비책: 카메라 값을 일부러 깨뜨려(NaN) 화면이 베이지 한 색으로 굳지 않고 1초 안에 돌아오는지 본다.
// 평소 놀이 중에는 대비책이 한 번도 움직이지 않아야 한다 (괜히 카메라를 튀게 하지 않는지).
// node tools/build3d.js && node tools/test/full/camera-guard3d.js dist/check/camera-guard3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/camera-guard3d');

async function open(browser, url, saved) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(saved => { window.BO3D_TEST = true; localStorage.setItem('bo3d.save.v1', JSON.stringify(saved)); }, saved);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
  return { page, errors };
}

const look = page => page.evaluate(() => {
  const src = document.getElementById('c'), w = 39, h = 84;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  let beige = 0, sum = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (Math.abs(d[i] - 248) <= 4 && Math.abs(d[i + 1] - 221) <= 4 && Math.abs(d[i + 2] - 174) <= 4) beige++;
    sum = (sum * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13) % 1000003;
  }
  return { beige: beige / (w * h), print: sum, camera: BO3D.debug.camera(), player: BO3D.debug.player ? BO3D.debug.player() : null };
});

// 깨뜨리는 방법: 실제 원인은 모르므로 카메라 계산에 들어가는 값마다 하나씩 깨 본다.
const breaks = [
  ['yaw', '화면 돌리는 각도가 NaN', () => BO3D.debug.yaw(NaN)],
  ['camPos', '카메라 자리가 NaN', () => BO3D.debug.breakCamera('camPos')],
  ['player', '주인공 자리가 NaN', () => BO3D.debug.breakCamera('player')],
  ['shift', '화면 올림 값이 NaN', () => BO3D.debug.breakCamera('shift')]
];

async function walkChanges(page) {
  const before = await look(page);
  await page.evaluate(() => BO3D.debug.stick(0.4, 0.9));
  await page.waitForTimeout(1200);
  await page.evaluate(() => BO3D.debug.stick(0, 0));
  await page.waitForTimeout(300);
  const after = await look(page);
  return before.print !== after.print;
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const rows = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const horeb = { stage: 'horeb', parts: 1, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true };
    const jordan = { stage: 'jordan', parts: 0, tier: 't1', ch: 'choeon', route: 'ALT-02', dex: {}, clues: {}, muted: true };
    for (const [place, saved] of [['호렙', horeb], ['요단', jordan]]) {
      for (const [id, name, fn] of breaks) {
        if (place === '요단' && id !== 'yaw' && id !== 'player') continue;
        const { page, errors } = await open(browser, url, saved);
        if (place === '호렙') {
          await page.locator('[data-detector-quiz]').waitFor();
          const ok = await page.evaluate(() => BO.content3d.horeb.quiz[1].q.t1.options.find(o => o.ok).label);
          await page.getByRole('button', { name: ok, exact: true }).tap();
          await page.getByRole('button', { name: '다음', exact: true }).tap();
          await page.getByRole('button', { name: '계속 탐험하기', exact: true }).tap();
        } else {
          await page.waitForFunction(() => BO3D.debug.level() === 'jordan', null, { timeout: 40000 });
          await page.waitForTimeout(1500);
          const story = page.getByRole('button', { name: '둘러보자', exact: true });
          if (await story.isVisible()) await story.tap();
        }
        await page.waitForFunction(() => BO3D.debug.state().state === 'explore', null, { timeout: 20000 });
        // 평소 놀이: 4초 걷고 돌려도 대비책은 움직이지 않아야 한다.
        await page.evaluate(() => BO3D.debug.stick(0.5, 0.8));
        for (let a = 0; a < 4; a++) { await page.evaluate(a => BO3D.debug.yaw(a * 1.3), a); await page.waitForTimeout(1000); }
        await page.evaluate(() => BO3D.debug.stick(0, 0));
        const calm = await look(page);
        assert.equal(calm.camera.repairs, 0, place + ' 평소 놀이 중 대비책이 움직였다');
        await page.evaluate(fn);
        await page.waitForTimeout(1000);
        const after = await look(page);
        const walks = await walkChanges(page);
        if (id === 'yaw') await page.screenshot({ path: path.join(output, place + '-yaw-recovered.png') });
        const row = { place, id, name, beige: +after.beige.toFixed(3), finite: after.camera.finite, repairs: after.camera.repairs, walks };
        rows.push(row);
        console.log(place + ' · ' + name + ' → 베이지 ' + Math.round(row.beige * 100) + '% · 카메라 ' + (row.finite ? '정상' : '깨짐') +
          ' · 되돌림 ' + row.repairs + '번 · 걸으면 ' + (walks ? '바뀜' : '그대로'));
        assert.ok(after.camera.finite, place + ' ' + name + ': 카메라가 1초 뒤에도 깨져 있다');
        assert.ok(after.beige < 0.9, place + ' ' + name + ': 화면이 베이지로 굳었다');
        assert.ok(after.camera.repairs >= 1, place + ' ' + name + ': 대비책이 움직이지 않았다');
        assert.ok(walks, place + ' ' + name + ': 걸어도 화면이 그대로다');
        assert.deepEqual(errors, []);
        await page.close();
      }
    }
    await fs.writeFile(path.join(output, 'camera-guard.json'), JSON.stringify(rows, null, 2));
    console.log('3D 카메라 대비책 · ' + rows.length + '가지 깨뜨림 모두 1초 안에 돌아옴 · no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
