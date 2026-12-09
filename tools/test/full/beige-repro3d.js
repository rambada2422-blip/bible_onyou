// 8~10세 검증 고칠 곳 5의 남은 것: 3D 화면이 베이지 한 색으로 굳는 일 (검증 사진 08) (동시10-04).
// GPT 검토대로 기기·위치·회전·탭 복귀 조건을 하나씩 해 보고 표로 남긴다. 화면이 굳었는지는 그림 칸을 읽어 본다:
//   하늘 배경색(#F8DDAE)이 화면의 97% 넘게 차고, 오른손으로 둘러봐도 그림이 바뀌지 않으면 '굳음'.
// 재현된 조건: 카메라 방향 값이 수가 아니게(NaN) 되면 사진 08과 같은 화면이 된다 (같은 자리 13.4, -25.3 · 부품 신호 55m).
// 고친 뒤에는 한 프레임 안에 마지막 좋은 방향으로 돌아오고 다시 걸을 수 있어야 한다.
// node tools/build3d.js && node tools/test/full/beige-repro3d.js dist/check/beige-repro3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/beige-repro3d');
const SKY = [248, 221, 174];
// 첫 부품을 찾으러 걷는 자리 (사진 08과 같은 단계: 부품 0/3, 양 떼 사진 있음)
const firstSearch = { stage: 'horeb', parts: 0, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true, signal: { part: 0, step: 'search' } };

async function open(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(save => { window.BO3D_TEST = true; localStorage.setItem('bo3d.save.v1', JSON.stringify(save)); }, firstSearch);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
  await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
  await page.waitForTimeout(1500);
  return { page, errors };
}

// 그림 칸을 줄여 읽어 하늘 배경색 비율과 작은 서명을 낸다 (BO3D_TEST에서는 그림이 남아 있어 읽을 수 있다).
const picture = page => page.evaluate(sky => {
  const c = document.getElementById('c'), w = 39, h = 84, cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const x = cv.getContext('2d'); x.drawImage(c, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  let n = 0, sig = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (Math.abs(d[i] - sky[0]) <= 3 && Math.abs(d[i + 1] - sky[1]) <= 3 && Math.abs(d[i + 2] - sky[2]) <= 3) n++;
    sig = (sig * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13) % 1000003;
  }
  return { sky: n / (w * h), sig };
}, SKY);
const lookAround = (page, dx) => page.evaluate(dx => {
  const layer = document.querySelector('.touch3'), r = layer.getBoundingClientRect();
  const at = (type, x) => layer.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', isPrimary: true,
    clientX: r.left + x, clientY: r.top + r.height * 0.45, bubbles: true }));
  at('pointerdown', r.width * 0.8); at('pointermove', r.width * 0.8 - dx); at('pointerup', r.width * 0.8 - dx);
}, dx);

// 굳었는지 판정: 하늘색만 남았는지, 둘러봐도 그림이 그대로인지, 카메라 값이 모두 수인지.
async function judge(page, label) {
  await page.waitForTimeout(500);
  const cam = await page.evaluate(() => BO3D.debug.camera());
  const a = await picture(page);
  await lookAround(page, 90); await page.waitForTimeout(600);
  const b = await picture(page);
  await lookAround(page, -90); await page.waitForTimeout(300);
  const row = { label, beige: a.sky > 0.97 && b.sky > 0.97, moved: a.sig !== b.sig, sky: +a.sky.toFixed(3), finite: cam.finite, lost: cam.lost };
  console.log((row.beige || !row.finite ? '❌ 재현됨' : '✅ 안 됨') + ' · ' + label + ' · 하늘색 ' + (row.sky * 100).toFixed(0) + '% · 둘러보면 바뀜 ' + row.moved + ' · 카메라 값 수 ' + row.finite);
  return row;
}
async function setHidden(page, hidden) {
  await page.evaluate(h => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const rows = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const { page, errors } = await open(browser, url);
    rows.push(await judge(page, '기준 (첫 부품 찾기)'));

    // 1. 화면 돌리기·걷기 중 탭 숨김 → 3초 멈춤 → 복귀
    const cdp = await page.context().newCDPSession(page);
    for (const walking of [false, true]) {
      await page.evaluate(() => {
        const layer = document.querySelector('.touch3'), r = layer.getBoundingClientRect();
        const at = (type, x) => layer.dispatchEvent(new PointerEvent(type, { pointerId: 11, pointerType: 'touch', clientX: r.left + x, clientY: r.top + r.height * 0.45, bubbles: true }));
        at('pointerdown', r.width * 0.8); at('pointermove', r.width * 0.7);
      });
      if (walking) await page.evaluate(() => BO3D.debug.stick(0.4, 0.9));
      await setHidden(page, true);
      await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
      await new Promise(resolve => setTimeout(resolve, 3000));
      await cdp.send('Page.setWebLifecycleState', { state: 'active' });
      await setHidden(page, false);
      await page.evaluate(() => {
        const layer = document.querySelector('.touch3'), r = layer.getBoundingClientRect();
        const at = (type, x) => layer.dispatchEvent(new PointerEvent(type, { pointerId: 11, pointerType: 'touch', clientX: r.left + x, clientY: r.top + r.height * 0.45, bubbles: true }));
        at('pointermove', r.width * 0.5); at('pointerup', r.width * 0.5);
        BO3D.debug.stick(0, 0);
      });
      rows.push(await judge(page, '탭 숨김 3초 → 복귀 (' + (walking ? '걷는 중' : '화면 돌리는 중') + ')'));
    }

    // 2. 세로↔가로 회전 3번 (걷는 중), 창 높이 300·40·1px과 너비 1px을 거쳐 원래대로
    await page.evaluate(() => BO3D.debug.stick(0.2, 1));
    for (let i = 0; i < 3; i++) {
      await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(300);
      await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250);
    }
    await page.evaluate(() => BO3D.debug.stick(0, 0));
    rows.push(await judge(page, '세로↔가로 3번 (걷는 중)'));
    for (const [w, h] of [[390, 300], [390, 40], [390, 1], [1, 844], [390, 844]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300);
    }
    rows.push(await judge(page, '창 크기 300·40·1px 높이, 1px 너비 → 원래대로'));

    // 3. 도감 겹창 5번 열고 닫기, 연 채로 회전
    for (let i = 0; i < 5; i++) {
      await page.locator('.dex3').tap();
      await page.getByRole('button', { name: '닫기', exact: true }).tap();
    }
    await page.locator('.dex3').tap();
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(300);
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
    await page.getByRole('button', { name: '닫기', exact: true }).tap();
    rows.push(await judge(page, '도감 겹창 5번 열고 닫기 + 연 채 회전'));

    // 4. WebGL 맥락 잃음 → 되찾음 (잃은 동안은 남색 바탕이 보인다. 베이지가 아니다)
    await page.evaluate(() => {
      const c = document.getElementById('c'), gl = c.getContext('webgl2') || c.getContext('webgl');
      window.__lose = gl.getExtension('WEBGL_lose_context'); window.__lose.loseContext();
    });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.__lose.restoreContext());
    await page.waitForTimeout(2500);
    rows.push(await judge(page, 'WebGL 맥락 잃음 → 되찾음'));

    // 5. 사진 08의 자리와 산기슭 경계: 12방향으로 돌려 하늘만 보이는 방향이 있는지
    for (const [x, z] of [[13.4, -25.3], [40, -35], [0, 78]]) {
      await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), [x, z]);
      let worst = 0, finite = true;
      for (let k = 0; k < 12; k++) {
        await page.evaluate(k => BO3D.debug.yaw(k * Math.PI / 6), k);
        await page.waitForTimeout(400);
        worst = Math.max(worst, (await picture(page)).sky);
        finite = finite && (await page.evaluate(() => BO3D.debug.camera().finite));
      }
      const row = { label: '자리 (' + x + ', ' + z + ') 12방향', beige: worst > 0.97, sky: +worst.toFixed(3), finite };
      console.log((row.beige || !finite ? '❌ 재현됨' : '✅ 안 됨') + ' · ' + row.label + ' · 하늘색 최대 ' + (worst * 100).toFixed(0) + '%');
      rows.push(row);
    }
    for (const row of rows) {
      assert.equal(row.beige, false, row.label + ' · 화면이 하늘색으로 굳었다');
      assert.equal(row.finite, true, row.label + ' · 카메라 값이 수가 아니다');
    }

    // 6. 재현된 조건: 사진 08과 같은 자리에서 카메라 방향 값이 수가 아니게 된다.
    //    고치기 전: 하늘색 100%, 걸어도·돌려도·자리를 옮겨도 그대로. 고친 뒤: 한 프레임 안에 돌아오고 걸을 수 있다.
    await page.evaluate(() => { BO3D.debug.goto(13.4, -25.3); BO3D.debug.yaw(-2.857); });
    await page.waitForTimeout(1500);
    const before = await page.evaluate(() => BO3D.debug.camera());
    await page.evaluate(() => BO3D.debug.yaw(undefined));
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => BO3D.debug.camera());
    const pic = await picture(page);
    await page.screenshot({ path: path.join(output, 'nan-yaw-after.png') });
    console.log('카메라 방향 NaN 넣음 → 되돌림 ' + (after.recovered - before.recovered) + '번 · 방향 ' + Number(after.yaw).toFixed(3) + ' · 하늘색 ' + (pic.sky * 100).toFixed(0) + '%');
    assert(after.recovered > before.recovered, '카메라 값이 망가졌는데 되돌리지 않았다');
    assert.equal(after.finite, true, '카메라 값이 수로 돌아오지 않았다');
    assert(Math.abs(after.yaw - before.yaw) < 1e-6, '마지막 좋은 방향으로 돌아와야 한다');
    assert(pic.sky < 0.97, '화면이 하늘색으로 굳은 채다 (' + (pic.sky * 100).toFixed(0) + '%)');
    const s0 = await page.evaluate(() => BO3D.debug.state());
    // 이 자리는 산기슭 끝이라 앞(북쪽)은 막혀 있다. 산에서 멀어지는 쪽(뒤)으로 민다.
    await page.evaluate(() => BO3D.debug.stick(0, -1));
    await page.waitForTimeout(1500);
    await page.evaluate(() => BO3D.debug.stick(0, 0));
    const s1 = await page.evaluate(() => BO3D.debug.state());
    assert(Math.hypot(s1.x - s0.x, s1.z - s0.z) > 1, '되돌린 뒤 걸을 수 있어야 한다');
    rows.push({ label: '카메라 방향 NaN (사진 08 조건)', beige: false, finite: true, recovered: true });

    assert.deepEqual(errors, []);
    await page.close();
    console.log('베이지 화면 조건 ' + rows.length + '가지 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
