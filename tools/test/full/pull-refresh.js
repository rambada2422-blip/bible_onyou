// 크리스마스 최종판 고침 105 (12-19) · 안드로이드 크롬·삼성 인터넷은 페이지 맨 위에서 손가락을 아래로 끌면 '당겨서 새로 고침'으로
// 페이지를 다시 연다. 본편 시작 화면·시간표 (탐험 지도) 목록 맨 위, 나일 부두 (강기슭 부두), 가마 망루, 3D 호렙에서 아이가 아래로 끌면
// 끌기가 문서 밖으로 새어 페이지가 새로 열릴 수 있었다 (하던 장면은 처음부터, 시작 화면으로 돌아감).
// 고침: 뿌리 (html)에 'overscroll-behavior-y: none'. 브라우저는 뿌리 값만 읽는다 (body에만 두면 듣지 않는다, 12-19 대조 실험).
// 이 PC의 크로미움에는 '당겨서 새로 고침'이 없어, 같은 몸짓이 문서 밖으로 새는지를 잰다:
// 게임 문서를 키 큰 위 문서의 창 (iframe)에 넣고, 창 맨 위에서 손가락을 아래로 끌어 위 문서가 움직이면 '샌다'.
// 최상위로 열린 문서에서 새는 끌기가 휴대폰에서는 '당겨서 새로 고침'이 된다.
// ① 대조: 평범한 문서는 새야 한다 (재는 법이 살아 있는지) ② 묶은 문서 일곱 (본편·원정·고센 수첩·나일강 물길·나일 부두·가마 망루·3D 호렙)의
//    뿌리 값과 첫 화면 끌기 ③ 본편 시간표: 목록 맨 위에서 끌기는 새지 않고, 목록은 손가락으로 그대로 내려간다.
// ⚠️ 실제 안드로이드 휴대폰의 '당겨서 새로 고침'은 이 PC에서 볼 수 없다 (크로미움의 같은 규칙으로 잼). 휴대폰 확인표에 칸을 두었다.
// node tools/build.js && node tools/build3d.js && node tools/test/full/pull-refresh.js [사진 폴더]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../..');
const dist = path.join(root, 'dist');
const out = path.resolve(process.argv[2] || path.join(root, 'dist/check/pull-refresh'));
const DOCS = ['preview.html', 'expedition.html', 'goshen.html', 'nile.html', 'river-quay.html', 'kiln-lookout.html', 'preview3d.html'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };

// 묶은 문서 (dist)를 그대로 내주는 작은 서버. 키 큰 위 문서 (/__frame.html)와 대조용 평범한 문서 (/__plain.html)도 낸다.
function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/__plain.html') {
      res.writeHead(200, { 'Content-Type': TYPES['.html'] });
      res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;height:100%">대조</body>');
      return;
    }
    if (url.pathname === '/__frame.html') {
      const doc = encodeURI(url.searchParams.get('doc') || '/__plain.html');
      res.writeHead(200, { 'Content-Type': TYPES['.html'] });
      res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'
        + '<style>html,body{margin:0}body{height:3000px;background:#ccc}iframe{position:absolute;left:0;top:600px;width:390px;height:700px;border:0}</style>'
        + `<iframe src="${doc}"></iframe>`);
      return;
    }
    const file = path.join(dist, decodeURIComponent(url.pathname));
    if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// 손가락 끌기 (dy > 0이면 손가락이 아래로: 내용은 위로 가려는 몸짓)
async function drag(page, cdp, y0, dy) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: y0 }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: y0 + dy * i / 12 }] });
    await new Promise(resolve => setTimeout(resolve, 16));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(500);
}

// 창 맨 위에서 아래로 끌어 위 문서가 움직였는지 (움직이면 샌 것)
async function leaks(page, cdp) {
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => window.scrollY);
  await drag(page, cdp, 250, 300);
  const after = await page.evaluate(() => window.scrollY);
  return { before, after, leaked: after < before - 1 };
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const problems = [];
  const check = (ok, message) => { if (!ok) problems.push(message); };
  const lines = [];
  const server = await serve();
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  const open = async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const errors = [];
    page.on('pageerror', error => errors.push(String(error).slice(0, 160)));
    return { context, page, cdp, errors };
  };
  try {
    for (const doc of DOCS) assert.ok(fs.existsSync(path.join(dist, doc)), `dist/${doc}가 없다 (node tools/build.js && node tools/build3d.js 먼저)`);

    // ① 대조: 평범한 문서는 새야 한다.
    {
      const { context, page, cdp } = await open();
      await page.goto(origin + '/__frame.html?doc=/__plain.html', { waitUntil: 'load' });
      await page.waitForTimeout(500);
      const result = await leaks(page, cdp);
      check(result.leaked, `대조 문서의 끌기가 새지 않았다 (${result.before} → ${result.after}): 끌기 흉내가 죽어 이 시험은 아무것도 재지 못한다`);
      lines.push(`대조 ${result.before}→${result.after}`);
      await context.close();
    }

    // ② 묶은 문서 일곱: 뿌리 값과 첫 화면 끌기
    for (const doc of DOCS) {
      const { context, page, cdp, errors } = await open();
      await page.goto(origin + '/' + doc, { waitUntil: 'load' });
      await page.waitForTimeout(800);
      const value = await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY);
      check(value === 'none' || value === 'contain', `${doc} 뿌리 (html)의 overscroll-behavior-y가 '${value}' (none이나 contain이어야 맨 위 끌기가 새로 고침이 되지 않는다)`);
      await page.goto(origin + '/__frame.html?doc=/' + doc, { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      const result = await leaks(page, cdp);
      check(!result.leaked, `${doc} 첫 화면 맨 위에서 아래로 끈 손가락이 문서 밖으로 샜다 (${result.before} → ${result.after})`);
      lines.push(`${doc} ${value} ${result.leaked ? '샘' : '막힘'}`);

      // ③ 본편 시간표: 목록 맨 위에서 끌기는 새지 않고, 목록은 손가락으로 내려간다.
      if (doc === 'preview.html') {
        const frame = page.frames().find(f => f !== page.mainFrame());
        await page.evaluate(() => window.scrollTo(0, 600));
        const button = name => frame.getByRole('button', { name, exact: true }).first();
        await button('탐험 시작').click({ timeout: 30000 });
        await frame.locator('.tier').first().click();
        await button('출발 준비 완료').click();
        await frame.locator('.hub .node.play').first().waitFor();
        await page.waitForTimeout(800);
        const top = await frame.evaluate(() => document.querySelector('.hub-body').scrollTop);
        const hub = await leaks(page, cdp);
        check(top === 0 && !hub.leaked, `시간표 목록 맨 위 (${top})에서 아래로 끈 손가락이 문서 밖으로 샜다 (${hub.before} → ${hub.after})`);
        await page.evaluate(() => window.scrollTo(0, 600));
        await drag(page, cdp, 500, -250);
        const scrolled = await frame.evaluate(() => document.querySelector('.hub-body').scrollTop);
        check(scrolled > 50, `시간표 목록이 손가락으로 내려가지 않았다 (scrollTop ${scrolled})`);
        lines.push(`시간표 목록 맨 위 ${hub.leaked ? '샘' : '막힘'} · 목록 내리기 ${scrolled}px`);
        await page.screenshot({ path: path.join(out, 'preview-hub.png') });
      }
      check(errors.length === 0, `${doc} 페이지 오류: ${errors.join(' / ')}`);
      await context.close();
    }
    console.log('맨 위에서 아래로 끌기 · ' + lines.join(' / '));
    for (const problem of problems) console.error('FAIL ' + problem);
    assert.deepEqual(problems, [], '어긋난 곳 ' + problems.length + '개');
    console.log("묶은 문서 일곱의 뿌리가 'overscroll-behavior-y: none', 맨 위 끌기가 문서 밖으로 새지 않고 시간표 목록은 그대로 내려감 · no errors");
  } catch (error) {
    console.error('당겨서 새로 고침 시험 실패 · ' + error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
})();
