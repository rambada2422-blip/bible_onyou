// 크리스마스 최종판 고침 102 (12-19) · 옛 사파리 (iOS·iPadOS 15)에는 canvas의 roundRect가 없다 (16부터).
// 고치기 전에는 그런 휴대폰에서 둥근 네모를 그리는 네 곳이 오류로 멈췄다: 고센 마을 '가벼운 그림 지도' (goshen/paper-map.js),
// 성막 천 '두 끝까지 맞추기' 창의 이름표 (curtain-study.js), 연구실 '사진 건넨 순간' (lab-story.js), 성막 무늬 띠 (weave-study.js).
// 크롬에서 roundRect를 지워 옛 사파리를 흉내 낸다.
// ① 원본 (web/, web3d/)과 묶은 파일 (dist/)의 roundRect 부르기가 모두 'if(x.roundRect)x.roundRect(…);else x.rect(…)'처럼
//    없을 때를 막는지 글로 읽어 확인한다 (원본 다섯 곳: 고친 네 곳과 원래 막혀 있던 river-map.js).
// ② 흉내에서 고센 마을을 '가벼운 그림 지도'로 열면 지도가 보이고 그려지며 페이지 오류가 없다.
// ③ 흉내에서 성막 천 '선택 · 두 끝까지 맞추기' 창 (11~13세)이 열리고, 두 기록 사진 옆 이름표 세 줄이 그려지며 페이지 오류가 없다.
// ④ 흉내에서 성막 천 '선택 · 내 수첩 띠 짜기' 창 (8~10세)이 열려 베틀이 그려지고, 청색실로 세 칸을 짜면 다 짠 띠와
//    천 창 선택 단추의 작은 띠가 그려지며 페이지 오류가 없다 (고치기 전에는 단추를 눌러도 창이 열리지 않았다).
// node tools/build.js && node tools/test/full/old-safari-roundrect.js [화면 사진 폴더]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const root = path.resolve(__dirname, '../../..');
const out = path.resolve(process.argv[2] || 'dist/check/old-safari-roundrect');
fs.mkdirSync(out, { recursive: true });

// iOS 16 전 사파리처럼 canvas의 roundRect를 없앤다 (모든 프레임).
function noRoundRect() {
  for (const C of [self.CanvasRenderingContext2D, self.OffscreenCanvasRenderingContext2D, self.Path2D]) {
    if (C && C.prototype && 'roundRect' in C.prototype) delete C.prototype.roundRect;
  }
}

// ① 글로 읽기: 'x.roundRect(' 바로 앞에 'if(x.roundRect)'가 있어야 한다.
// 묶은 파일에는 긴 그림 자료 글자가 있어, 이름부터 찾는 정규식은 매우 느리다. '.roundRect('를 찾은 뒤 앞으로 이름을 읽는다.
function unguarded(text) {
  const bad = [];
  let count = 0;
  for (const match of text.matchAll(/\.roundRect\s*\(/g)) {
    count++;
    let start = match.index;
    while (start > 0 && /[\w$]/.test(text[start - 1])) start--;
    const name = text.slice(start, match.index);
    const before = text.slice(Math.max(0, start - 40), start);
    const guard = new RegExp('if\\s*\\(\\s*' + name.replace(/\$/g, '\\$') + '\\.roundRect\\s*\\)\\s*$');
    if (!name || !guard.test(before)) bad.push(text.slice(Math.max(0, start - 60), match.index + 40).replace(/\s+/g, ' '));
  }
  return { count, bad };
}
function sources(dir) {
  const list = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) list.push(...sources(file));
    else if (/\.(js|html)$/.test(entry.name)) list.push(file);
  }
  return list;
}

async function pixels(locator, points) {
  return locator.evaluate((canvas, points) => {
    const g = canvas.getContext('2d');
    const read = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data.slice(0, 3));
    const seen = new Set();
    for (let y = 4; y < canvas.height; y += Math.max(4, canvas.height >> 4)) {
      for (let x = 4; x < canvas.width; x += Math.max(4, canvas.width >> 4)) seen.add(read(x, y).join(','));
    }
    return { colors: seen.size, at: points.map(([x, y]) => read(x, y)), size: [canvas.width, canvas.height] };
  }, points);
}

(async () => {
  // ① 원본과 묶은 파일.
  let total = 0;
  const problems = [];
  for (const file of [...sources(path.join(root, 'web')), ...sources(path.join(root, 'web3d'))]) {
    const { count, bad } = unguarded(fs.readFileSync(file, 'utf8'));
    total += count;
    for (const text of bad) problems.push(path.relative(root, file) + ' · ' + text);
  }
  assert.deepEqual(problems, [], 'roundRect를 없을 때 막지 않고 부르는 곳');
  assert(total >= 5, `원본의 roundRect 부르기 ${total}곳 (다섯 곳 이상이어야 글 읽기가 제대로 된 것)`);
  for (const file of ['dist/preview.html', 'dist/goshen.html', 'dist/expedition.html']) {
    const { count, bad } = unguarded(fs.readFileSync(path.join(root, file), 'utf8'));
    assert.deepEqual(bad, [], `${file}에 roundRect를 막지 않고 부르는 곳`);
    assert(count >= 1, `${file}에 roundRect 부르기가 있어야 한다 (묶기 확인)`);
  }
  console.log(`원본 roundRect 부르기 ${total}곳과 묶은 세 파일 모두 없을 때를 막음`);

  const browser = await chromium.launch({ proxy });
  const origin = await gameOrigin(browser);
  try {
    // ② 고센 마을 가벼운 그림 지도.
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      await context.addInitScript(noRoundRect);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(20000);
      const tap = name => page.getByRole('button', { name, exact: typeof name === 'string' }).tap();
      await page.goto(origin + '/goshen.html', { waitUntil: 'domcontentloaded' });
      assert.equal(await page.evaluate(() => typeof CanvasRenderingContext2D.prototype.roundRect), 'undefined', '흉내에서는 roundRect가 없어야 한다');
      await tap('소리 끄기');
      await tap('가벼운 그림 지도');
      await tap(/8.*10세/);
      const paper = page.locator('.gs-paper');
      await paper.waitFor();
      await page.locator('#gs-action').filter({ hasText: '집 살펴보기' }).waitFor();
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const drawn = await pixels(paper, []);
      await page.screenshot({ path: path.join(out, '1-goshen-paper.png') });
      assert.deepEqual(errors, [], '옛 흉내 그림 지도 실행 오류');
      assert(drawn.colors >= 12, `그림 지도에 그림이 그려져야 한다 (색 ${drawn.colors}가지, ${drawn.size.join('×')})`);
      console.log(`옛 흉내 고센 마을 가벼운 그림 지도 · 보이고 그려짐 (색 ${drawn.colors}가지), 페이지 오류 0`);
      await context.close();
    }
    // ③ 성막 천 두 끝까지 맞추기 (11~13세).
    {
      const context = await browser.newContext({ viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      await context.addInitScript(noRoundRect);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(20000);
      const tap = name => page.getByRole('button', { name, exact: true }).tap();
      const url = origin + '/index.html#';
      await page.goto(url + 'pillar');
      await page.locator('.tier').nth(1).tap();
      await tap('출발 준비 완료');
      await page.goto(url + 'tabernacle');
      await tap('성막 천 살펴보기');
      await page.evaluate(() => document.fonts.ready);
      await tap('고리 있는 가장자리 확대');
      const slider = page.locator('.cs-tools input');
      await slider.scrollIntoViewIfNeeded();
      await slider.press('Home');
      for (let i = 0; i < 5; i++) await slider.press('ArrowDown');
      await tap('금 갈고리');
      await tap('선택 · 두 끝까지 맞추기');
      const photo = page.locator('.cs-pair-photo');
      await photo.waitFor();
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      // 왼쪽 이름표 세 줄 (x 8~126, 줄 높이 90·232·374 ± 29)의 왼쪽 위 안쪽 점. 이름표 색은 #26534f 또는 #493528.
      const drawn = await pixels(photo, [[14, 70], [14, 212], [14, 354]]);
      await page.screenshot({ path: path.join(out, '2-curtain-pair.png') });
      assert.deepEqual(errors, [], '옛 흉내 두 끝까지 맞추기 실행 오류');
      assert.deepEqual(drawn.size, [820, 464]);
      const tag = ([r, g, b]) => [[38, 83, 79], [73, 53, 40]].some(([R, G, B]) => Math.abs(r - R) <= 3 && Math.abs(g - G) <= 3 && Math.abs(b - B) <= 3);
      assert(drawn.at.every(tag), `이름표 세 줄이 그려져야 한다 (${drawn.at.map(c => c.join(',')).join(' / ')})`);
      assert(drawn.colors >= 12, `두 기록 사진이 그려져야 한다 (색 ${drawn.colors}가지)`);
      console.log(`옛 흉내 성막 천 두 끝까지 맞추기 (11~13세) · 창이 열리고 이름표 세 줄과 사진이 그려짐 (색 ${drawn.colors}가지), 페이지 오류 0`);
      await context.close();
    }
    // ④ 성막 무늬 띠 (8~10세).
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      await context.addInitScript(noRoundRect);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(20000);
      const tap = name => page.getByRole('button', { name, exact: true }).tap();
      const url = origin + '/index.html#';
      await page.goto(url + 'pillar');
      await page.locator('.tier').nth(0).tap();
      await tap('출발 준비 완료');
      await page.goto(url + 'tabernacle');
      await tap('성막 천 살펴보기');
      await page.evaluate(() => document.fonts.ready);
      await tap('선택 · 내 수첩 띠 짜기');
      const loom = page.locator('.loom-dialog[open] canvas.loom-art');
      await loom.waitFor();
      const weaving = await pixels(loom, []);
      // 8~10세는 청색실 세 칸이다. 베틀에 초점이 오면 위 방향키 한 번이 한 칸이다.
      await tap('청색실');
      for (let i = 0; i < 3; i++) await loom.press('ArrowUp');
      const kept = page.locator('.loom-dialog[open] .loom-frame canvas.loom-sample');
      await kept.waitFor();
      const band = await pixels(kept, []);
      await page.screenshot({ path: path.join(out, '3-weave-kept.png') });
      await tap('띠를 수첩에 꽂고 돌아가기');
      const badge = page.locator('.loom-open canvas.loom-sample');
      await badge.waitFor();
      const small = await pixels(badge, []);
      assert.deepEqual(errors, [], '옛 흉내 무늬 띠 실행 오류');
      assert.deepEqual(weaving.size, [800, 380]);
      for (const [label, drawn] of [['베틀', weaving], ['다 짠 띠', band], ['선택 단추의 작은 띠', small]]) {
        assert(drawn.colors >= 12, `${label}가 그려져야 한다 (색 ${drawn.colors}가지, ${drawn.size.join('×')})`);
      }
      console.log(`옛 흉내 성막 무늬 띠 (8~10세) · 창이 열리고 베틀 (색 ${weaving.colors}가지)·다 짠 띠 (${band.colors}가지)·선택 단추의 작은 띠 (${small.colors}가지)가 그려짐, 페이지 오류 0`);
      await context.close();
    }
    console.log('옛 사파리 둥근 네모 보충 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error('옛 사파리 둥근 네모 시험 실패 · ' + error.message);
  process.exitCode = 1;
});
