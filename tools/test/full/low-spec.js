/* 저사양 휴대폰 흉내 (크리스마스 최종판 F03-7, 12-16). 전체 점검 밖의 측정 시험이다.
 * 실제 휴대폰이 아니라 Chromium 모의 조건이다: CPU를 N배(기본 4배) 느리게, 통신은 4G 흉내(왕복 60ms, 10Mbps),
 * 캐시 없음, 390×844 터치 화면. 배포할 모양인 사이트 묶음(tools/build-site.js가 만든 dist/site-*)을 정적 서버로 연다.
 *   1. 본편 2D: 주소 → 첫 화면 '탐험 시작' 보임 → 나이 고르기 → 나이·친구 → 출발 준비 완료 → 시간표
 *   2. 원정: expedition.html → 표지 '일곱 현장 원정' 보임 → 3D 고센 마을이 처음 그려짐 → 조이스틱으로 첫 걸음
 *      → 마을이 1초에 그리는 장면 수 (참고값: 시험 기계는 소프트웨어 3D라 실제 휴대폰 그래픽과 다르다)
 * 단계마다 걸린 시간을 적고, 페이지 오류가 없고, 느슨한 상한(첫 화면 15초, 마을 60초)을 넘지 않는지 본다.
 * 지시 §6의 목표(5초 안에 흥미, 10초 안에 움직임)와 견주는 일은 보고서에서 한다. 기계가 바쁘면 시간이 늘어난다.
 * node tools/test/full/low-spec.js <사이트 묶음 폴더> [결과 폴더] [CPU 배수] */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serve } = require('../third/site-server');
const { proxy } = require('../game-server');

const site = process.argv[2] && path.resolve(process.argv[2]);
const out = path.resolve(process.argv[3] || 'dist/check/low-spec');
const rate = Number(process.argv[4] || 4);
if (!site || !fs.existsSync(path.join(site, 'expedition.html'))) {
  console.error('첫 번째 인자로 사이트 묶음 폴더(dist/site-…)를 주세요. node tools/build-site.js로 만든다.');
  process.exit(1);
}
fs.mkdirSync(out, { recursive: true });
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];

// 마을 쪽 관찰: 월드가 그린 장면 수와 마지막 장면 (goshen-village.js와 같은 방법).
function probe() {
  window.lowSpec = { frames: 0, frame: null };
  Object.defineProperty(window, 'GoshenWorld', {
    configurable: true,
    set(api) {
      Object.defineProperty(window, 'GoshenWorld', {
        value: {
          ...api,
          create(canvas, options) {
            return api.create(canvas, { ...options, onFrame(frame) { lowSpec.frames++; lowSpec.frame = frame; options.onFrame(frame); } });
          }
        }
      });
    }
  });
}

(async () => {
  const server = await serve(site);
  const browser = await chromium.launch({ proxy, args: GL });
  const report = { rate, network: '4G 흉내 (왕복 60ms, 10Mbps)', site: path.basename(site), runs: [] };
  try {
    async function slowPage() {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'ko-KR' });
      await context.addInitScript(probe);
      const errors = [];
      context.on('weberror', (e) => errors.push(e.error().message));
      context.on('response', (r) => { if (!r.ok() && r.status() !== 304 && r.status() !== 206) errors.push(r.status() + ' ' + r.url()); });
      const p = await context.newPage();
      const cdp = await context.newCDPSession(p);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 1250000, uploadThroughput: 1250000, connectionType: 'cellular4g' });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      return { context, p, cdp, errors };
    }
    const fcp = (p) => p.evaluate(() => Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0));

    /* 1. 본편 2D */
    {
      const { context, p, errors } = await slowPage();
      const run = { name: '본편 2D', times: {} };
      try {
        const t0 = Date.now();
        await p.goto(server.url, { waitUntil: 'commit', timeout: 120000 });
        const start = p.getByRole('button', { name: '탐험 시작', exact: true }).first();
        await start.waitFor({ state: 'visible', timeout: 120000 });
        run.times['첫 화면 단추 보임'] = Date.now() - t0;
        run.times['첫 그림(FCP)'] = await fcp(p);
        await p.screenshot({ path: path.join(out, '1-본편-첫화면.jpg'), quality: 80 });
        let t = Date.now();
        await start.tap();
        await p.getByRole('heading', { name: '몇 살 탐험대인가요?' }).waitFor({ timeout: 60000 });
        run.times['탐험 시작 → 나이 화면'] = Date.now() - t;
        await p.locator('.tier').first().tap();
        await p.locator('.char').nth(1).tap();
        const ready = p.getByRole('button', { name: '출발 준비 완료', exact: true });
        await ready.waitFor({ timeout: 60000 });
        t = Date.now();
        await ready.tap();
        await p.locator('#campaign-open').waitFor({ timeout: 60000 });
        run.times['출발 준비 완료 → 시간표'] = Date.now() - t;
        await p.screenshot({ path: path.join(out, '2-본편-시간표.jpg'), quality: 80 });
        assert(run.times['첫 화면 단추 보임'] < 15000, '본편 첫 화면이 15초 안에 보인다');
      } catch (e) {
        run.error = e.message.split('\n')[0];
        await p.screenshot({ path: path.join(out, '본편-실패.jpg'), quality: 70 }).catch(() => {});
      }
      run.errors = errors.slice();
      report.runs.push(run);
      console.log(JSON.stringify(run));
      await context.close();
    }

    /* 2. 원정 → 3D 고센 마을 → 첫 걸음 */
    {
      const { context, p, errors } = await slowPage();
      const run = { name: '원정과 3D 고센 마을', times: {} };
      try {
        const t0 = Date.now();
        await p.goto(server.url + 'expedition.html', { waitUntil: 'commit', timeout: 120000 });
        const road = p.locator('#cx-road');
        await road.waitFor({ state: 'visible', timeout: 120000 });
        run.times['표지 단추 보임'] = Date.now() - t0;
        run.times['첫 그림(FCP)'] = await fcp(p);
        await p.screenshot({ path: path.join(out, '3-원정-표지.jpg'), quality: 80 });
        const t = Date.now();
        await road.tap();
        await p.waitForURL(/#road-goshen$/, { timeout: 60000 });
        await p.locator('#village-shell[open]').waitFor({ timeout: 60000 });
        const frame = await (await p.locator('#village-frame').elementHandle()).contentFrame();
        await frame.waitForFunction(() => window.lowSpec && window.lowSpec.frames > 0, null, { timeout: 90000, polling: 100 });
        run.times['단추 → 마을 첫 장면'] = Date.now() - t;
        const stick = frame.locator('#gs-stick');
        await stick.waitFor({ state: 'visible', timeout: 60000 });
        await p.screenshot({ path: path.join(out, '4-마을-첫장면.jpg'), quality: 80 });
        // 조이스틱을 위로 밀어 첫 걸음이 나오는 데 걸린 시간 (화면을 연 때부터).
        const before = await frame.evaluate(() => ({ ...lowSpec.frame }));
        const cdp = await context.newCDPSession(p);
        const r = await stick.boundingBox();
        const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx, y: cy - r.height * 0.4, id: 1 }] });
        const pushed = Date.now();
        await frame.waitForFunction((b) => Math.hypot(lowSpec.frame.x - b.x, lowSpec.frame.z - b.z) > 0.3, before, { timeout: 30000, polling: 50 });
        run.times['조이스틱 → 몸이 움직임'] = Date.now() - pushed;
        run.times['원정 주소 → 첫 걸음'] = Date.now() - t0;
        // 걷는 동안 1초에 그린 장면 수 (참고값).
        const n0 = await frame.evaluate(() => lowSpec.frames), s0 = Date.now();
        await p.waitForTimeout(3000);
        const n1 = await frame.evaluate(() => lowSpec.frames);
        run.fps = Math.round(((n1 - n0) / ((Date.now() - s0) / 1000)) * 10) / 10;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.screenshot({ path: path.join(out, '5-마을-걸음.jpg'), quality: 80 });
        assert(run.times['표지 단추 보임'] < 15000, '원정 표지가 15초 안에 보인다');
        assert(run.times['단추 → 마을 첫 장면'] < 60000, '마을이 60초 안에 그려진다');
      } catch (e) {
        run.error = e.message.split('\n')[0];
        await p.screenshot({ path: path.join(out, '원정-실패.jpg'), quality: 70 }).catch(() => {});
      }
      run.errors = errors.slice();
      report.runs.push(run);
      console.log(JSON.stringify(run));
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  fs.writeFileSync(path.join(out, '저사양.json'), JSON.stringify(report, null, 2));
  const bad = report.runs.filter((r) => r.error || r.errors.length);
  for (const r of bad) console.log('문제', r.name, r.error || '', r.errors.join(' / '));
  console.log(`저사양 흉내 (CPU ${rate}배 느리게 + ${report.network}) ${report.runs.length - bad.length}/${report.runs.length} 통과`);
  if (bad.length) process.exit(1);
  console.log('no errors');
})().catch((e) => { console.error(e); process.exit(1); });
