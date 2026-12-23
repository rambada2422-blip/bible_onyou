// 고센 담길 '일찍 당기기'를 CPU를 느리게 한 채 여러 번 해 본다 (점검 목록 밖의 부하 시험).
// 사용: node tools/test/stress/goshen-strap-throttle.js new <느리게 할 배수> <횟수> [dist/goshen.html]
// 12-16 결과: 고치기 전 시험 도구는 20배에서 1/3만 '느슨함'으로 기록, 고친 시험 도구는 3/3.
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const mode = process.argv[2], rate = Number(process.argv[3] || 6), trials = Number(process.argv[4] || 5);
const S = require('../campaign/scenes');
const bundle = require('node:path').resolve(process.argv[5] || 'dist/goshen.html');
(async () => {
  const browser = await chromium.launch({ proxy, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'] });
  const origin = await gameOrigin(browser);
  let good = 0;
  for (let i = 0; i < trials; i++) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const p = await context.newPage();
    p.setDefaultTimeout(40000);
    await p.route('**/goshen.html', r => r.fulfill({ path: bundle, contentType: 'text/html;charset=utf-8' }));
    await S.watchGoshenFrames(p);
    await p.goto(origin + '/goshen.html', { waitUntil: 'domcontentloaded' });
    await p.getByRole('button', { name: /14.*19세/ }).tap();
    await p.waitForFunction(() => window.borderProbe.frame?.region === 'egypt', null, { timeout: 60000 });
    const cdp = await context.newCDPSession(p);
    const watcher = p.waitForFunction(() => JSON.parse(localStorage.getItem('bo_goshen_v1'))?.run?.phase === 'load', null, { timeout: 180000, polling: 100 })
      .then(() => cdp.send('Emulation.setCPUThrottlingRate', { rate }));
    const t0 = Date.now();
    try {
      await S.goshen(p, 2, { loose: true, stop: true });
      await watcher;
      const misses = await p.evaluate(() => JSON.parse(localStorage.getItem('bo_goshen_v1')).run.misses || 0);
      if (misses >= 1) good++;
      console.log(`trial ${i + 1}: misses=${misses} ${misses >= 1 ? 'OK' : 'FAIL (일찍 당긴 것이 제대로 당긴 것으로 판정됨)'} · ${Math.round((Date.now() - t0) / 1000)}s`);
    } catch (e) {
      console.log(`trial ${i + 1}: ERROR ${String(e.message).split('\n')[0]} · ${Math.round((Date.now() - t0) / 1000)}s`);
    }
    await context.close();
  }
  console.log(`${mode} · CPU ${rate}배 느리게 · 일찍 당기기가 '느슨함'으로 기록된 횟수 ${good}/${trials}`);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
