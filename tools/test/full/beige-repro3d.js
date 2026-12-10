// 8~10세 검증 고칠 곳 5의 남은 것: 3D 화면이 베이지색 한 색(하늘 배경 #F8DDAE)으로 굳는 일을 조건별로 재현해 본다.
// 조건마다 새 화면을 열어 부품을 찾는 중에 조건을 걸고, 그 뒤 ① 화면이 베이지 한 색인지 ② 카메라 값이 유한한지
// ③ 왼손으로 걸으면 화면이 바뀌는지를 잰다. 결과 표는 결과 폴더의 beige-repro.json과 콘솔에 남는다.
// 재현되지 않은 조건이 있어도 실패가 아니다. 재현되면(고친 뒤에도 생기면) 실패로 끝낸다.
// node tools/build3d.js && node tools/test/full/beige-repro3d.js dist/check/beige-repro3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/beige-repro3d');
const LONG = Number(process.env.BEIGE_LONG_SECONDS || 120);

async function open(browser, url, saved, viewport = { width: 390, height: 844 }) {
  const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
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

async function toPartSearch(page, index) {
  await page.locator('[data-detector-quiz]').waitFor();
  const ok = await page.evaluate(i => BO.content3d.horeb.quiz[i].q.t1.options.find(o => o.ok).label, index);
  await page.getByRole('button', { name: ok, exact: true }).tap();
  await page.getByRole('button', { name: '다음', exact: true }).tap();
  await page.getByRole('button', { name: '계속 탐험하기', exact: true }).tap();
  await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
}

async function toJordan(page) {
  await page.waitForFunction(() => BO3D.debug.level() === 'jordan', null, { timeout: 40000 });
  await page.waitForTimeout(1500);
  const story = page.getByRole('button', { name: '둘러보자', exact: true });
  if (await story.isVisible()) await story.tap();
  await page.waitForFunction(() => BO3D.debug.state().state === 'explore', null, { timeout: 20000 });
}

// 캔버스를 작게 줄여 읽고 베이지(248,221,174 ±4) 점의 비율과 그림의 지문을 낸다.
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
  return { beige: beige / (w * h), print: sum, camera: BO3D.debug.camera() };
});

// 왼손으로 1.2초 밀어 그림이 바뀌는지 본다 (굳은 화면은 걸어도 그대로다).
async function walkCheck(page) {
  const before = await look(page);
  await page.evaluate(() => BO3D.debug.stick(0.4, 0.9));
  await page.waitForTimeout(1200);
  await page.evaluate(() => BO3D.debug.stick(0, 0));
  await page.waitForTimeout(300);
  const after = await look(page);
  return { before, after, changed: before.print !== after.print };
}

const drag = (page, type, x) => page.evaluate(([type, x]) => {
  const layer = document.querySelector('.touch3'), r = layer.getBoundingClientRect();
  layer.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', isPrimary: true,
    clientX: r.left + r.width * x, clientY: r.top + r.height * 0.3, bubbles: true }));
}, [type, x]);

// 탭 숨김: 페이지를 실제로 얼렸다가 깨우고, 숨김 알림도 함께 보낸다.
async function hideTab(page, ms) {
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('blur'));
  });
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await new Promise(r => setTimeout(r, ms));
  await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await page.evaluate(() => {
    delete document.hidden; delete document.visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  });
  await cdp.detach();
}

const conditions = [
  { id: 'base', name: '호렙 · 아무 조건 없음 (기준)', run: async () => {} },
  { id: 'tab-drag', name: '호렙 · 화면 돌리기(끌기) 중 탭 숨김 3초 → 복귀', run: async page => {
    await drag(page, 'pointerdown', 0.8); await drag(page, 'pointermove', 0.7);
    await hideTab(page, 3000);
    await drag(page, 'pointermove', 0.5); await drag(page, 'pointerup', 0.5);
  } },
  { id: 'tab-walk', name: '호렙 · 걷는 중 탭 숨김 10초 → 복귀', run: async page => {
    await page.evaluate(() => BO3D.debug.stick(0, 1));
    await hideTab(page, 10000);
    await page.evaluate(() => BO3D.debug.stick(0, 0));
  } },
  { id: 'rotate', name: '호렙 · 걷는 중 세로↔가로 회전 6번', run: async page => {
    await page.evaluate(() => BO3D.debug.stick(0.3, 1));
    for (let i = 0; i < 6; i++) {
      await page.setViewportSize(i % 2 ? { width: 390, height: 844 } : { width: 844, height: 390 });
      await page.waitForTimeout(250);
    }
    await page.evaluate(() => BO3D.debug.stick(0, 0));
  } },
  { id: 'rotate-drag', name: '호렙 · 화면 돌리기(끌기) 중 회전 4번 (손을 뗀 알림 없이)', run: async page => {
    await drag(page, 'pointerdown', 0.8);
    for (let i = 0; i < 4; i++) {
      await page.setViewportSize(i % 2 ? { width: 390, height: 844 } : { width: 844, height: 390 });
      await drag(page, 'pointermove', 0.3 + 0.1 * i);
      await page.waitForTimeout(200);
    }
    await drag(page, 'pointerup', 0.6);
  } },
  { id: 'zero-size', name: '호렙 · 회전 도중 화면 크기가 잠깐 0이 됨 (자막 창이 열린 채)', run: async page => {
    // 회전 중간 단계 흉내: 게임 판의 높이를 잠깐 0으로 만든다. 그 사이 화면을 위로 올리는 자막 창 상태를 건다.
    await page.evaluate(() => {
      const g = document.getElementById('game'); g.style.height = '0px';
      window.dispatchEvent(new Event('resize'));
    });
    await page.getByRole('button', { name: /도감/ }).tap().catch(() => {});
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const g = document.getElementById('game'); g.style.height = '';
      window.dispatchEvent(new Event('resize'));
    });
    const close = page.getByRole('button', { name: '닫기', exact: true });
    if (await close.isVisible()) await close.tap();
  } },
  { id: 'overlays', name: '호렙 · 걷는 중 도감 겹창 열고 닫기 15번', run: async page => {
    for (let i = 0; i < 15; i++) {
      await page.evaluate(() => BO3D.debug.stick(0.2, 1));
      await page.getByRole('button', { name: /도감/ }).tap();
      await page.getByRole('button', { name: '닫기', exact: true }).tap();
      await page.waitForTimeout(120);
    }
    await page.evaluate(() => BO3D.debug.stick(0, 0));
  } },
  { id: 'ref', name: '호렙 · 성경 칸(출 3장) 열고 닫기 5번', run: async page => {
    for (let i = 0; i < 5; i++) {
      const chip = page.locator('.hud3 .ref, .hud3 [class*=ref]').first();
      if (!(await chip.isVisible())) break;
      await chip.tap();
      await page.waitForTimeout(200);
      const close = page.getByRole('button', { name: /닫기|돌아가기|계속/ }).first();
      if (await close.isVisible()) await close.tap();
      await page.waitForTimeout(120);
    }
  } },
  { id: 'lose-context', name: '호렙 · WebGL 맥락 잃음 2초 → 되찾음', run: async page => {
    await page.evaluate(() => { window.__lose = (document.getElementById('c').getContext('webgl2') || document.getElementById('c').getContext('webgl')).getExtension('WEBGL_lose_context'); window.__lose.loseContext(); });
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.__lose.restoreContext());
    await page.waitForTimeout(1500);
  } },
  { id: 'low-quality', name: '호렙 · 걷는 중 그림 품질이 낮음으로 바뀜 (느린 기기)', run: async page => {
    await page.evaluate(() => BO3D.debug.stick(0, 1));
    await page.evaluate(() => BO3D.debug.quality('low'));
    await page.waitForTimeout(800);
    for (let i = 0; i < 2; i++) {
      await page.setViewportSize(i % 2 ? { width: 390, height: 844 } : { width: 844, height: 390 });
      await page.waitForTimeout(250);
    }
    await page.evaluate(() => BO3D.debug.stick(0, 0));
  } },
  { id: 'edges', name: '호렙 · 지형 끝·언덕 안·하늘 끝으로 옮기며 한 바퀴 돌아보기', run: async page => {
    const spots = [[-150, -150], [150, 150], [-150, 150], [150, -150], [0, -200], [0, 200], [-200, 0], [200, 0]];
    const P = await page.evaluate(() => BO3D.world.P);
    spots.push(P.bush, P.machine, P.flock, [P.bush[0] + 1, P.bush[1] + 1]);
    for (const [x, z] of spots) {
      await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), [x, z]);
      for (let a = 0; a < 8; a++) { await page.evaluate(a => BO3D.debug.yaw(a * Math.PI / 4), a); await page.waitForTimeout(60); }
    }
    await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), P.machine);
    await page.evaluate(() => { BO3D.debug.yaw(0); });
    await page.waitForTimeout(600);
  } },
  { id: 'long', name: '호렙 · 오래 켜 두기 (' + LONG + '초 걷기와 돌리기를 번갈아)', run: async page => {
    for (let t = 0; t < LONG; t += 3) {
      const a = (t * 0.37) % (2 * Math.PI);
      await page.evaluate(a => BO3D.debug.stick(Math.sin(a), Math.cos(a)), a);
      if (t % 9 === 0) { await drag(page, 'pointerdown', 0.85); await drag(page, 'pointermove', 0.6); await drag(page, 'pointerup', 0.6); }
      await page.waitForTimeout(3000);
    }
    await page.evaluate(() => BO3D.debug.stick(0, 0));
  } }
];

const byId = id => conditions.find(c => c.id === id).run;
const jordanConditions = [
  { id: 'j-base', name: '요단 · 아무 조건 없음 (기준)', run: async () => {} },
  { id: 'j-tab-drag', name: '요단 · 화면 돌리기 중 탭 숨김 3초 → 복귀', run: byId('tab-drag') },
  { id: 'j-rotate', name: '요단 · 걷는 중 세로↔가로 회전 6번', run: byId('rotate') },
  { id: 'j-lose-context', name: '요단 · WebGL 맥락 잃음 → 되찾음', run: byId('lose-context') }
];

(async () => {
  await fs.mkdir(output, { recursive: true });
  const only = process.env.BEIGE_ONLY ? process.env.BEIGE_ONLY.split(',') : null;
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const rows = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const horeb = { stage: 'horeb', parts: 1, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true };
    const jordan = { stage: 'jordan', parts: 0, tier: 't1', ch: 'choeon', route: 'ALT-02', dex: {}, clues: {}, muted: true };
    for (const [list, saved, enter] of [[conditions, horeb, p => toPartSearch(p, 1)], [jordanConditions, jordan, toJordan]]) {
      for (const c of list) {
        if (only && !only.includes(c.id)) continue;
        const { page, errors } = await open(browser, url, saved);
        await enter(page);
        await page.waitForTimeout(800);
        let note = '';
        try { await c.run(page); } catch (e) { note = '조건 거는 중 오류: ' + e.message.split('\n')[0]; }
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(700);
        const w = await walkCheck(page);
        const stuck = w.after.beige > 0.97 && !w.changed;
        const row = { id: c.id, name: c.name, beige: +w.after.beige.toFixed(3), cameraFinite: w.after.camera.finite,
          walkChangesPicture: w.changed, reproduced: stuck || !w.after.camera.finite, contextLost: w.after.camera.lost, errors: errors.slice(0, 3), note };
        rows.push(row);
        console.log((row.reproduced ? '재현됨 ' : '안 됨  ') + c.name + ' · 베이지 ' + Math.round(row.beige * 100) + '% · 카메라 ' +
          (row.cameraFinite ? '정상' : '깨짐') + ' · 걸으면 화면 ' + (w.changed ? '바뀜' : '그대로') + (note ? ' · ' + note : '') +
          (errors.length ? ' · 오류 ' + errors[0] : ''));
        await page.screenshot({ path: path.join(output, c.id + '.png') });
        await page.close();
      }
    }
  } finally {
    await fs.writeFile(path.join(output, 'beige-repro.json'), JSON.stringify(rows, null, 2));
    await browser.close();
  }
  const bad = rows.filter(r => r.reproduced);
  assert.deepEqual(bad.map(r => r.name), [], '베이지 화면이 재현됐다');
  const thrown = rows.filter(r => r.errors.length);
  assert.deepEqual(thrown.map(r => r.name + ': ' + r.errors[0]), [], '조건을 건 뒤 화면 오류가 났다');
  console.log('베이지 화면 재현 ' + rows.length + '가지 조건 · 재현 0 · no errors');
})().catch(error => { console.error(error); process.exitCode = 1; });
