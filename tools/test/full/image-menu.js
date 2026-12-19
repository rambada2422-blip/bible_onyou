// 크리스마스 최종판 고침 106 (12-19) · 휴대폰에서 그림·영상을 길게 누르면 안드로이드 크롬·삼성 인터넷은 '이미지 다운로드·새 탭에서 열기'
// 같은 브라우저 메뉴를, 아이폰·아이패드 사파리는 '사진 저장·복사' 메뉴를 띄운다. 아이가 그림을 누르고 있다가 그 메뉴로 게임 밖에 나갈 수 있었다.
// 고침: 문서마다 그림·영상·그림판 위의 길게 누르기 메뉴 (contextmenu)를 막고 (원정 기록 스크립트 campaign.js가 든 문서 여섯, 3D 호렙은 game.js),
// 스타일에 'img, video { -webkit-touch-callout: none }' (아이폰). 글자 칸 (장·절 적기)과 링크의 메뉴는 그대로 둔다.
// 이 PC의 크로미움은 손가락을 길게 대도 메뉴 신호를 내지 않아 (12-19 흉내로 확인), 같은 신호를 직접 보내 막히는지 잰다.
// 크로미움은 '-webkit-touch-callout'을 모르는 값으로 버리므로, 아이폰 규칙은 문서가 읽는 스타일 글을 직접 읽어 확인한다.
// ① 묶은 문서 일곱: 문서 안 그림 (최대 셋)과 새로 붙인 그림·영상·그림판의 메뉴 신호가 막히는지 ② 글자 칸·링크·링크 안 그림은 막히지 않는지
// ③ 스타일 글에 그림·영상의 아이폰 규칙이 있는지 ④ 페이지 오류 없음.
// ⚠️ 실제 휴대폰에서 메뉴가 뜨지 않는지는 이 PC에서 볼 수 없다. 휴대폰 확인표에 칸을 두었다.
// node tools/build.js && node tools/build3d.js && node tools/test/full/image-menu.js
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../..');
const dist = path.join(root, 'dist');
const DOCS = ['preview.html', 'expedition.html', 'goshen.html', 'nile.html', 'river-quay.html', 'kiln-lookout.html', 'preview3d.html'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };

function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const file = path.join(dist, decodeURIComponent(url.pathname));
    if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// 문서 안에서: 길게 누르기와 같은 메뉴 신호 (contextmenu)를 보내고, 문서가 그것을 막았는지 (defaultPrevented) 본다.
async function probe(page) {
  return page.evaluate(async () => {
    const fire = node => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true, view: window, clientX: 8, clientY: 8 });
      node.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const real = [...document.querySelectorAll('img')].slice(0, 3)
      .map(img => ({ name: (img.getAttribute('alt') || String(img.className || '') || 'img').slice(0, 24), prevented: fire(img) }));
    const added = [];
    const make = (tag, props) => {
      const node = Object.assign(document.createElement(tag), props || {});
      node.style.cssText = 'position:fixed;left:0;top:0;width:24px;height:24px;opacity:0';
      document.body.append(node);
      added.push(node);
      return node;
    };
    const media = { img: fire(make('img', { alt: '' })), video: fire(make('video')), canvas: fire(make('canvas')) };
    const link = make('a', { href: '#menu-check', textContent: '링크' });
    const imageInLink = document.createElement('img');
    link.append(imageInLink);
    const keep = { input: fire(make('input', { type: 'text' })), textarea: fire(make('textarea')), link: fire(link), imageInLink: fire(imageInLink) };
    added.forEach(node => node.remove());
    // 아이폰 규칙: 문서가 읽는 스타일 글 (문서 안 <style>과 <link>로 읽는 파일)
    let css = [...document.querySelectorAll('style')].map(node => node.textContent).join('\n');
    for (const node of document.querySelectorAll('link[rel~="stylesheet"]')) {
      try { css += '\n' + await (await fetch(node.href)).text(); } catch (_) { /* 글꼴처럼 못 읽는 파일은 건너뛴다 */ }
    }
    const callout = /(^|[\s,;}\/])img\s*,\s*video\s*\{[^}]*-webkit-touch-callout\s*:\s*none/.test(css);
    return { real, media, keep, callout, images: document.querySelectorAll('img').length };
  });
}

(async () => {
  const problems = [];
  const check = (ok, message) => { if (!ok) problems.push(message); };
  const lines = [];
  const server = await serve();
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  try {
    for (const doc of DOCS) assert.ok(fs.existsSync(path.join(dist, doc)), `dist/${doc}가 없다 (node tools/build.js && node tools/build3d.js 먼저)`);
    for (const doc of DOCS) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(String(error).slice(0, 160)));
      await page.goto(origin + '/' + doc, { waitUntil: 'load' });
      await page.waitForTimeout(doc === 'preview3d.html' ? 2500 : 1200);
      const result = await probe(page);
      for (const item of result.real) check(item.prevented, `${doc} 문서 안 그림 '${item.name}'을 길게 누르면 브라우저 메뉴가 뜬다 (메뉴 신호가 막히지 않음)`);
      for (const [kind, prevented] of Object.entries(result.media)) check(prevented, `${doc} 새로 붙인 ${kind}의 길게 누르기 메뉴가 막히지 않는다`);
      for (const [kind, prevented] of Object.entries(result.keep)) check(!prevented, `${doc} ${kind}의 길게 누르기 메뉴까지 막혔다 (글자 칸·링크는 그대로 둔다)`);
      check(result.callout, `${doc} 스타일에 'img, video { -webkit-touch-callout: none }'이 없다 (아이폰은 그림을 길게 누르면 '사진 저장' 메뉴가 뜬다)`);
      check(errors.length === 0, `${doc} 페이지 오류: ${errors.join(' / ')}`);
      lines.push(`${doc} 그림 ${result.images}개 중 ${result.real.filter(item => item.prevented).length}/${result.real.length} 막힘·아이폰 규칙 ${result.callout ? '있음' : '없음'}`);
      await context.close();
    }
    console.log('그림 길게 누르기 메뉴 · ' + lines.join(' / '));
    for (const problem of problems) console.error('FAIL ' + problem);
    assert.deepEqual(problems, [], '어긋난 곳 ' + problems.length + '개');
    console.log('묶은 문서 일곱에서 그림·영상·그림판의 길게 누르기 메뉴는 막히고 글자 칸·링크는 그대로, 아이폰 규칙 있음 · no errors');
  } catch (error) {
    console.error('그림 길게 누르기 메뉴 시험 실패 · ' + error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
})();
