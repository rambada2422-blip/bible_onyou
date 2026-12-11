// 검증 2차 (동시10-10) 손 조작 서버: 브라우저 하나를 켜 두고, 한 번에 한 동작씩 보내며 화면 사진을 보고 다음 행동을 고른다.
// 쓰는 법: node docs/인계/검증2_조작/drive-server.js <사진폴더> <포트>
//   curl -s localhost:<포트> --data-binary 'await tap(200,400)'   → 동작 뒤 화면 사진 경로와 걸린 시간을 돌려준다
// 동작 도구: tap(x,y) · stick(dx,dy,ms) 조이스틱 끌기(#gs-stick 등 화면의 조이스틱 중심에서) · drag(x1,y1,x2,y2,ms) · wait(ms) · texts() 보이는 단추 글
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../../../tools/test/game-server');
const dir = path.resolve(process.argv[2] || 'shots'); fs.mkdirSync(dir, { recursive: true });
const port = Number(process.argv[3] || 4610);
const AGE = process.argv[4];
(async () => {
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  const origin = await gameOrigin(browser);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await require('../../../tools/test/campaign/scenes').watchGoshenFrames(context);
  let p = await context.newPage();
  context.on('page', np => { p = np; });
  let cdp = await context.newCDPSession(p);
  await p.goto(origin + '/index.html');
  const T0 = Date.now(); let n = 0; const log = [];
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const api = {
    get p() { return p; }, origin,
    tap: async (x, y) => { await p.touchscreen.tap(x, y); log.push([Date.now() - T0, 'tap', x, y]); },
    drag: async (x1, y1, x2, y2, ms = 600) => {
      await touch('touchStart', [{ x: x1, y: y1 }]);
      const steps = Math.max(4, Math.round(ms / 50));
      for (let i = 1; i <= steps; i++) { await touch('touchMove', [{ x: x1 + (x2 - x1) * i / steps, y: y1 + (y2 - y1) * i / steps }]); await p.waitForTimeout(ms / steps); }
      await touch('touchEnd', []); log.push([Date.now() - T0, 'drag', ms]);
    },
    stick: async (sel, dx, dy, ms = 1000) => {
      const b = await p.locator(sel).boundingBox(); const cx = b.x + b.width / 2, cy = b.y + b.height / 2, r = Math.min(b.width, b.height) * .42;
      await touch('touchStart', [{ x: cx, y: cy }]);
      const steps = Math.max(2, Math.round(ms / 60));
      for (let i = 0; i < steps; i++) { await touch('touchMove', [{ x: cx + dx * r, y: cy + dy * r }]); await p.waitForTimeout(60); }
      await touch('touchEnd', []); log.push([Date.now() - T0, 'walk', ms]);
    },
    wait: ms => p.waitForTimeout(ms),
    texts: () => p.evaluate(() => [...document.querySelectorAll('button,[role=button],a')].filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height && r.bottom > 0 && r.top < innerHeight && getComputedStyle(b).visibility !== 'hidden'; }).map(b => `${Math.round(b.getBoundingClientRect().x + b.getBoundingClientRect().width / 2)},${Math.round(b.getBoundingClientRect().y + b.getBoundingClientRect().height / 2)} ${(b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 50)}`)),
    body: () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim()),
    newcdp: async () => { cdp = await context.newCDPSession(p); },
    log, require, S: require('../../../tools/test/campaign/scenes'), R: require('../../../tools/test/campaign/road-scenes'), get cdp() { return cdp; }, context
  };
  http.createServer(async (req, res) => {
    let code = ''; for await (const c of req) code += c;
    let out;
    try {
      cdp = await context.newCDPSession(p).catch(() => cdp);
      const fn = new Function('api', 'with (api) { return (async () => { ' + code + ' })(); }');
      out = await fn(api);
    } catch (e) { out = 'ERR ' + e.message.split('\n')[0]; }
    await p.waitForTimeout(400).catch(() => {});
    const file = path.join(dir, String(++n).padStart(3, '0') + '.png');
    await p.screenshot({ path: file }).catch(e => { out = (out || '') + ' shotERR ' + e.message; });
    res.end(JSON.stringify({ s: Math.round((Date.now() - T0) / 1000), url: p.url().replace(origin, ''), shot: file, out }, null, 0) + '\n');
  }).listen(port, '127.0.0.1');
  console.log('ready', port);
})();
