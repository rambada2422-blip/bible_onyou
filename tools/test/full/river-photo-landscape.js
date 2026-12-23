/* 크리스마스 최종판 (12-20, 고침 118) · 첫째 재앙 강기슭 사진이 든 창의 가로 화면: 사진은 왼쪽, 글과 단추는 오른쪽.
 * 가로 봇 214판 (11~13세, 844×340, 첫 화면부터)에서 찾음: '사람들은 왜 강 옆을 파서 물을 구했을까?' 창은 사진 아래에
 * 글과 단추를 쌓아, 창을 연 그때 둘째 정답 '출 7:24 읽기'가 창(.gs-sheet) 아래에 가려졌다 (한 절을 이은 뒤에는 말씀 단추
 * 셋 모두). 봇은 보이는 7:17·7:21만 1500초 넘게 눌렀다. 가족 카드의 '그 뒤 바로의 반응'도 가려졌다.
 * 고친 뒤 가로 화면(높이 540 이하)에서는 사진과 '사진 전체 보기'가 왼쪽, 글과 단추가 오른쪽이다. 세로 화면은 그대로다.
 *   1. 11~13세 844×340 (3D): 창을 연 그때 제목·말씀 세 단추·다시 찍기가 창 안 (스크롤 0), 사진은 왼쪽 (단추와 안 겹침),
 *      글 줄이 사진과 겹치지 않음 → '사진 전체 보기'를 누르면 사진이 창 너비 반 넘게 커지고 '사진 접기'가 창 안
 *      → 접으면 다시 왼쪽 → 손가락으로 7:21을 이은 뒤에도 세 단추가 창 안 → 7:24를 이으면 가족 카드의
 *      '그 뒤 바로의 반응'·'출 7:24 말씀 인장'·'구덩이 상세 사진 보기'가 창 안, 말씀 상자가 사진과 겹치지 않음.
 *   2. 14~19세 568×320 (가장 작은 가로): 세 단추가 창 안 → 손가락으로 7:17을 이으면 가족 카드의 할 일 단추가 창 안.
 *   3. 8~10세 640×360: 사진을 짚어 마친 가족 카드의 '그 뒤 바로의 반응'·'쉬운 풀이 듣기'가 창 안.
 *   4. 11~13세 740×360 물고기 사진이 든 수첩(짚은 자리 표시): 단추 모두 창 안, 표시 원이 사진 안.
 *   5. 11~13세 390×844 세로: 그대로 — 사진이 창 너비, 단추는 사진 아래.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/river-photo-landscape');
const KEY = 'bo_riverbank_v1';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const VERSES = ['출 7:17 읽기', '출 7:21 읽기', '출 7:24 읽기'];
const TITLE = { middle: '사람들은 왜 강 옆을 파서 물을 구했을까?', older: '표징의 목적을 알려 주는 말씀은?', young: '사진에서 파낸 땅을 짚어 봐요' };
const FAMILY = '강기슭에 남긴 한 장';
function probe() {
  window.borderProbe = {};
  Object.defineProperty(window, 'GoshenWorld', {
    configurable: true,
    set(api) {
      Object.defineProperty(window, 'GoshenWorld', { value: { ...api, create(canvas, options) {
        return api.create(canvas, { ...options, onFrame(f) { borderProbe.frame = f; options.onFrame(f); } });
      } } });
    }
  });
}
const record = (tier, extra = {}) => ({ tier, seen: ['river', 'bank'], phase: 'field', translated: tier === 'middle', pouch: false, lookout: false, photo: null, reward: null,
  water: { fish: false, smell: false, shot: null }, walked: true, pos: { x: 2.3, z: -0.9 }, ...extra });
// 창의 모습: 보이는 칸(.gs-sheet 안쪽), 제목, 사진·사진 단추, 단추마다 칸 안에 온전히 보이고 손가락이 닿는지, 글 줄과 사진의 겹침.
const look = (p) => p.evaluate(() => {
  const sheet = document.querySelector('#gs-panel .gs-sheet'), s = sheet.getBoundingClientRect();
  const top = Math.max(s.top + sheet.clientTop, 0), bottom = Math.min(s.top + sheet.clientTop + sheet.clientHeight, innerHeight);
  const box = (r) => r && { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
  const inside = (r) => r.height > 0 && r.top >= top - 1 && r.bottom <= bottom + 1 && r.left >= -1 && r.right <= innerWidth + 1;
  const meet = (a, b) => !!a && !!b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const photoEl = document.querySelector('#gs-current-photo'), toggleEl = document.querySelector('#gs-panel .gs-photo-toggle');
  const photo = photoEl && photoEl.getBoundingClientRect(), toggle = toggleEl && toggleEl.getBoundingClientRect();
  const buttons = [...document.querySelectorAll('#gs-panel .gs-choices button')].map((b) => {
    const r = b.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
    return { name: b.textContent.trim(), ok: inside(r) && !!hit && b.contains(hit), ...box(r) };
  });
  let textOver = 0;
  for (const n of document.querySelectorAll('#gs-panel .gs-sheet-content > :is(p,blockquote,a), #gs-panel .gs-sheet-header > *')) {
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 1 && (meet(r, photo) || meet(r, toggle))) textOver++;
  }
  const quote = document.querySelector('#gs-panel .gs-sheet-content > blockquote');
  const spot = document.querySelector('#gs-panel .gs-photo-focus i');
  const title = document.querySelector('#gs-title');
  return { title: title.textContent.trim(), titleOk: inside(title.getBoundingClientRect()), scroll: sheet.scrollTop, wide: sheet.scrollWidth > sheet.clientWidth + 1,
    sheetW: Math.round(document.querySelector('#gs-panel .gs-sheet-content').getBoundingClientRect().width), photo: box(photo), photoOk: !!photo && photo.top >= top - 1 && photo.top < bottom - 40,
    toggle: toggle && { ...box(toggle), ok: inside(toggle), label: toggleEl.textContent.trim() }, buttons, textOver,
    quoteOver: meet(quote && quote.getBoundingClientRect(), photo),
    spot: spot && getComputedStyle(spot).display !== 'none' ? box(spot.getBoundingClientRect()) : null };
});
const button = (v, name) => { const b = v.buttons.find((x) => x.name === name); assert(b, '단추 ' + name + ' 없음 ' + JSON.stringify(v.buttons.map((x) => x.name))); return b; };
// 손가락으로 보이는 가운데를 누른다.
const touch = (p, b) => p.touchscreen.tap(b.l + b.w / 2, b.t + b.h / 2);
async function settle(p) {
  await p.waitForFunction(() => { const i = document.querySelector('#gs-current-photo'); return !i || (i.complete && i.naturalWidth > 0); });
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await p.waitForTimeout(200);
}
const titled = async (p, t) => { await p.waitForFunction((x) => document.querySelector('#gs-panel').open && document.querySelector('#gs-title').textContent.trim() === x, t); await settle(p); };
fs.mkdirSync(out, { recursive: true });

(async () => {
  const summary = [];
  const browser = await chromium.launch({ proxy, args: GL });
  try {
    const origin = await gameOrigin(browser);
    async function open(tier, width, height, extra) {
      const c = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
      const errors = [];
      c.on('weberror', (e) => errors.push(e.error().message));
      c.setDefaultTimeout(25000);
      await c.addInitScript(probe);
      await c.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } } catch (_) {} }, [KEY, JSON.stringify(record(tier, extra))]);
      const p = await c.newPage();
      await p.goto(origin + '/goshen.html?mission=riverbank');
      await p.waitForFunction(() => window.borderProbe.frame);
      return { c, p, errors };
    }
    async function photoWindow(p, tier) {
      await p.waitForFunction(() => window.borderProbe.frame && borderProbe.frame.near === 'bank');
      await p.waitForTimeout(300);
      await p.locator('#gs-action').tap();
      await titled(p, TITLE[tier]);
    }
    // 가로 화면 사진 창의 모양: 제목·단추가 칸 안, 사진은 왼쪽에 창 너비 반보다 좁게, 글·단추가 사진과 겹치지 않음.
    function sideBySide(v, what, names) {
      assert.equal(v.scroll, 0, what + ': 창은 맨 위에서 열린다');
      assert(v.titleOk, what + ': 제목(물음)이 창 안');
      assert(v.photo && v.photoOk, what + ': 사진이 창 안에서 시작 ' + JSON.stringify(v.photo));
      for (const name of names) assert(button(v, name).ok, what + ': \'' + name + '\'가 창 안에 보이고 손가락이 닿는다 ' + JSON.stringify(v.buttons));
      // 단추는 사진·'사진 전체 보기'와 겹치지 않고, 사진 옆 높이에 있는 단추는 사진 오른쪽에 있다 (사진보다 아래 줄은 창 너비를 쓴다).
      const meet = (a, b) => !!a && !!b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
      for (const b of v.buttons) {
        assert(!meet(b, v.photo) && !meet(b, v.toggle), what + ': 단추가 사진·사진 단추와 겹치지 않는다 ' + JSON.stringify({ button: b, photo: v.photo, toggle: v.toggle }));
        if (b.t < v.photo.b - 1 && b.b > v.photo.t + 1) assert(b.l >= v.photo.r - 1, what + ': 사진 옆 단추는 사진 오른쪽 ' + JSON.stringify({ button: b, photo: v.photo }));
      }
      assert(v.photo.w < v.sheetW * 0.5, what + ': 왼쪽 사진은 창 너비 반보다 좁다 ' + JSON.stringify({ photo: v.photo.w, sheet: v.sheetW }));
      assert.equal(v.textOver, 0, what + ': 글 줄이 사진·사진 단추와 겹치지 않는다');
      assert(!v.wide, what + ': 창이 옆으로 넘치지 않는다');
      for (const b of v.buttons) assert(b.h >= 44, what + ': 단추 높이 44 이상 ' + JSON.stringify(b));
    }

    /* 1. 11~13세 844×340 */
    {
      const what = '1 11~13세 844×340';
      const { c, p, errors } = await open('middle', 844, 340);
      await photoWindow(p, 'middle');
      let v = await look(p);
      assert.deepEqual(v.buttons.map((b) => b.name), [...VERSES, '현장에서 다시 찍기'], what + ': 단추 차례 그대로');
      sideBySide(v, what + ' 사진 창', [...VERSES, '현장에서 다시 찍기']);
      await p.screenshot({ path: path.join(out, '1-11-13세-844x340-사진창.jpg'), quality: 84 });
      // 사진 전체 보기 → 크게 → 접기
      assert(v.toggle && v.toggle.ok && v.toggle.label === '사진 전체 보기', what + ': 사진 전체 보기가 창 안 ' + JSON.stringify(v.toggle));
      await touch(p, v.toggle);
      await p.waitForFunction(() => document.querySelector('#gs-panel .gs-photo-toggle').textContent.trim() === '사진 접기');
      await settle(p);
      const big = await look(p);
      assert(big.photo.w > big.sheetW * 0.9 && big.photo.h > v.photo.h, what + ': 사진 전체 보기는 사진을 창 너비로 크게 ' + JSON.stringify({ big: big.photo, side: v.photo, sheet: big.sheetW }));
      assert(big.toggle.ok, what + ': 크게 본 사진 바로 아래 \'사진 접기\'가 창 안 ' + JSON.stringify(big.toggle));
      await p.screenshot({ path: path.join(out, '1-11-13세-844x340-사진크게.jpg'), quality: 84 });
      await touch(p, big.toggle);
      await p.waitForFunction(() => document.querySelector('#gs-panel .gs-photo-toggle').textContent.trim() === '사진 전체 보기');
      await settle(p);
      v = await look(p);
      sideBySide(v, what + ' 사진을 접은 뒤', VERSES);
      // 7:21을 손가락으로 잇는다
      await touch(p, button(v, '출 7:21 읽기'));
      await titled(p, '출애굽기 7:21');
      await touch(p, button(await look(p), '이 말씀을 사진에 연결'));
      await titled(p, TITLE.middle);
      v = await look(p);
      sideBySide(v, what + ' 7:21을 이은 뒤', [...VERSES, '현장에서 다시 찍기']);
      await p.screenshot({ path: path.join(out, '1-11-13세-844x340-한절이은뒤.jpg'), quality: 84 });
      // 7:24를 손가락으로 잇는다 (봇이 못 누르던 단추)
      await touch(p, button(v, '출 7:24 읽기'));
      await titled(p, '출애굽기 7:24');
      await touch(p, button(await look(p), '이 말씀을 사진에 연결'));
      await titled(p, FAMILY);
      v = await look(p);
      sideBySide(v, what + ' 가족 카드', ['출 7:24 말씀 인장', '그 뒤 바로의 반응', '구덩이 상세 사진 보기']);
      assert(!v.quoteOver, what + ' 가족 카드: 말씀 상자가 사진과 겹치지 않는다');
      await p.screenshot({ path: path.join(out, '1-11-13세-844x340-가족카드.jpg'), quality: 84 });
      await touch(p, button(v, '그 뒤 바로의 반응'));
      await titled(p, '왕궁으로 돌아간 바로');
      assert.deepEqual(errors, [], what + ': 쪽 오류 없음');
      summary.push(what + ': 세 단추·다시 찍기 창 안, 사진 크게·접기, 7:21 → 7:24 손가락으로 이어 가족 카드 → 바로의 반응');
      await c.close();
    }

    /* 2. 14~19세 568×320 */
    {
      const what = '2 14~19세 568×320';
      const { c, p, errors } = await open('older', 568, 320);
      await photoWindow(p, 'older');
      let v = await look(p);
      sideBySide(v, what + ' 사진 창', [...VERSES, '현장에서 다시 찍기']);
      await p.screenshot({ path: path.join(out, '2-14-19세-568x320-사진창.jpg'), quality: 84 });
      await touch(p, button(v, '출 7:17 읽기'));
      await titled(p, '출애굽기 7:17');
      await touch(p, button(await look(p), '이 말씀을 사진에 연결'));
      await titled(p, FAMILY);
      v = await look(p);
      sideBySide(v, what + ' 가족 카드', ['출 7:24 말씀 인장', '그 뒤 바로의 반응', '구덩이 상세 사진 보기']);
      assert(!v.quoteOver, what + ' 가족 카드: 말씀 상자가 사진과 겹치지 않는다');
      await p.screenshot({ path: path.join(out, '2-14-19세-568x320-가족카드.jpg'), quality: 84 });
      assert.deepEqual(errors, [], what + ': 쪽 오류 없음');
      summary.push(what + ': 세 단추 창 안 → 7:17을 이어 가족 카드 할 일 단추 창 안');
      await c.close();
    }

    /* 3. 8~10세 640×360 가족 카드 */
    {
      const what = '3 8~10세 640×360';
      const { c, p, errors } = await open('young', 640, 360);
      await photoWindow(p, 'young');
      const outline = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).photo.outline, KEY);
      const at = [outline.reduce((s, q) => s + q[0], 0) / outline.length, outline.reduce((s, q) => s + q[1], 0) / outline.length];
      const img = await p.locator('#gs-panel .gs-pick-photo img').boundingBox();
      await p.touchscreen.tap(img.x + at[0] * img.width, img.y + at[1] * img.height);
      await titled(p, FAMILY);
      const v = await look(p);
      sideBySide(v, what + ' 가족 카드', ['그 뒤 바로의 반응', '쉬운 풀이 듣기', '출 7:24 말씀 인장']);
      await p.screenshot({ path: path.join(out, '3-8-10세-640x360-가족카드.jpg'), quality: 84 });
      assert.deepEqual(errors, [], what + ': 쪽 오류 없음');
      summary.push(what + ': 사진을 짚어 마친 가족 카드의 바로의 반응·쉬운 풀이 듣기 창 안');
      await c.close();
    }

    /* 4. 11~13세 740×360 물고기 사진이 든 수첩 (짚은 자리 표시) */
    {
      const what = '4 11~13세 740×360 수첩';
      // 같은 크기에서 찍은 강기슭 사진을 물고기 사진 자리에 넣는다 (사진 모양만 본다).
      let shot;
      {
        const { c, p } = await open('middle', 740, 360);
        await photoWindow(p, 'middle');
        shot = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).photo, KEY);
        await c.close();
      }
      const { c, p, errors } = await open('middle', 740, 360, { water: { fish: true, smell: false, shot: { image: shot.image, outline: shot.outline, mark: [0.46, 0.55] } } });
      await p.waitForTimeout(300);
      await p.locator('#gs-notes').tap();
      await p.waitForFunction(() => document.querySelector('#gs-panel').open && document.querySelector('#gs-current-photo'));
      await settle(p);
      const v = await look(p);
      sideBySide(v, what, v.buttons.map((b) => b.name));
      assert(v.spot && v.spot.l >= v.photo.l && v.spot.r <= v.photo.r && v.spot.t >= v.photo.t && v.spot.b <= v.photo.b, what + ': 짚은 자리 원이 사진 안 ' + JSON.stringify({ spot: v.spot, photo: v.photo }));
      await p.screenshot({ path: path.join(out, '4-11-13세-740x360-수첩.jpg'), quality: 84 });
      assert.deepEqual(errors, [], what + ': 쪽 오류 없음');
      summary.push(what + ': 단추 ' + v.buttons.length + '개 창 안, 짚은 자리 원이 사진 안');
      await c.close();
    }

    /* 5. 11~13세 390×844 세로 그대로 */
    {
      const what = '5 11~13세 390×844 세로';
      const { c, p, errors } = await open('middle', 390, 844);
      await photoWindow(p, 'middle');
      const v = await look(p);
      assert(v.photo.w >= v.sheetW - 2, what + ': 사진이 창 너비 그대로 ' + JSON.stringify({ photo: v.photo, sheet: v.sheetW }));
      const topButton = Math.min(...v.buttons.map((b) => b.t));
      assert(topButton >= v.photo.b, what + ': 단추는 사진 아래 그대로 ' + JSON.stringify({ photo: v.photo, topButton }));
      for (const name of [...VERSES, '현장에서 다시 찍기']) assert(button(v, name).ok, what + ': ' + name + ' 창 안');
      assert.deepEqual(errors, [], what + ': 쪽 오류 없음');
      summary.push(what + ': 사진 창 너비·단추는 사진 아래 그대로');
      await c.close();
    }
  } finally {
    await browser.close();
  }
  for (const line of summary) console.log('✓ ' + line);
  console.log('강기슭 사진 창 가로 화면: 사진은 왼쪽, 말씀 단추·가족 카드의 할 일 단추는 창 안, 세로 화면은 그대로 — no errors');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
