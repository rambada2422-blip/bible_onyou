/* 크리스마스 최종판 (12-18, 고침 62) · 첫째 재앙 강기슭 사진 창: '현장에서 다시 찍기'는 밑줄 글 단추, 말씀 단추 셋은 같은 폭.
 * 아이 흉내 58판 (11~13세, 고침 61을 넣은 판)에서 찾음: 말씀 단추가 앞에 와도 글이 가장 긴 '현장에서 다시 찍기'가
 * 가장 넓은 단추 (390×844에서 약 181px, 말씀 단추는 135~159px)라, 가장 큰 단추를 누르는 봇이 그것을 세 번 눌러 맴돌았다.
 * 고친 뒤에는 다시 찍기 (그림 현장은 '그림으로 돌아가기')가 테두리·바탕 없는 밑줄 글 단추로 말씀 단추보다 작고,
 * 말씀 세 단추는 글 길이와 상관없이 같은 폭이다. 문구와 하는 일은 그대로다. 다른 창의 단추 모양은 바뀌지 않는다.
 *   1. 11~13세 390×844, 2. 14~19세 360×740, 3. 11~13세 가로 844×390 (3D, 저장에 두 장소 기록을 넣고 강기슭에서 시작):
 *      사진 창 단추 넷의 모양과 폭 → 말씀 두루마리 창과 가족 카드의 단추는 예전 모양 그대로 → 다시 찍기는 그대로 들판으로.
 *   4. 8~10세 390×844 (3D): 사진 짚기 창의 다시 찍기 하나도 밑줄 글 단추 (강조 단추 아님), 누르면 들판으로.
 *   5. 14~19세 390×844 그림 현장 (WebGL 끔): '그림으로 돌아가기'도 밑줄 글 단추, 말씀 단추 셋은 같은 폭.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/river-photo-retake-quiet');
const KEY = 'bo_riverbank_v1';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const VERSES = ['출 7:17 읽기', '출 7:21 읽기', '출 7:24 읽기'];
const TITLE = { middle: '사람들은 왜 강 옆을 파서 물을 구했을까?', older: '표징의 목적을 알려 주는 말씀은?', young: '사진에서 파낸 땅을 짚어 봐요' };
const button = (p, name) => p.getByRole('button', { name, exact: true });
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
const saved = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
// 창의 단추: 글, 이름표, 화면 자리와 크기, 바탕·테두리·밑줄.
const panel = (p) => p.evaluate(() => {
  const box = document.querySelector('#gs-panel .gs-choices');
  // 가로 화면에서는 창을 밀어야 단추 줄이 보인다. 한 번만 밀고 모든 단추를 같은 때에 잰다.
  box.scrollIntoView({ block: 'nearest' });
  const list = [...box.querySelectorAll('button')].map((b) => {
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
    return { t: b.textContent.trim(), cls: b.className, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width * 10) / 10, h: Math.round(r.height),
      bg: cs.backgroundColor, border: cs.borderTopColor, underline: /underline/.test(cs.textDecorationLine) };
  });
  return { quietBox: box.classList.contains('with-quiet'), list };
});
const clear = (c) => /rgba\(0, 0, 0, 0\)|transparent/.test(c);
// 사진 창 단추 넷 (또는 하나)의 모양을 본다.
function checkPhoto(what, view, retake, width, height) {
  const { quietBox, list } = view;
  const back = list.find((b) => b.t === retake);
  assert(back, what + ': ' + retake + ' 단추가 있다');
  const verses = list.filter((b) => b.t !== retake);
  // 먼저 눈에 보이는 모양: 말씀 단추 셋은 같은 폭, 다시 찍기는 그보다 좁고 바탕·테두리 없는 밑줄 글.
  if (verses.length) {
    const ws = verses.map((b) => b.w);
    assert(Math.max(...ws) - Math.min(...ws) <= 1, what + ': 말씀 단추 셋이 같은 폭 ' + JSON.stringify(ws) + ', 다시 찍기 ' + back.w);
    assert(back.w < Math.min(...ws), what + ': 다시 찍기가 말씀 단추보다 좁다 ' + back.w + ' < ' + Math.min(...ws));
    const order = [...list].sort((a, b) => Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x);
    assert.equal(order[0].t, '출 7:17 읽기', what + ': 화면에서 처음 읽히는 단추 ' + JSON.stringify(order.map((b) => b.t)));
    assert.equal(order[order.length - 1].t, retake, what + ': 화면에서 마지막 단추 ' + JSON.stringify(order.map((b) => b.t)));
  }
  assert(clear(back.bg) && clear(back.border) && back.underline, what + ': 다시 찍기는 바탕·테두리 없이 밑줄 ' + JSON.stringify(back));
  assert(back.h >= 44, what + ': 누르기 쉬운 높이 44px 이상 ' + JSON.stringify(back));
  assert.equal(back.cls, 'quiet', what + ': ' + retake + '는 밑줄 글 단추 (quiet) ' + JSON.stringify(back));
  assert.equal(quietBox, true, what + ': 단추 줄이 되돌아가기 단추를 아는 모양 (with-quiet)');
  for (const b of verses) assert.equal(b.cls, '', what + ': 말씀 단추는 보통 단추 (진한 단추 없음) ' + JSON.stringify(b));
  for (const b of list) assert(b.x >= 0 && b.x + b.w <= width + 0.5 && b.y >= 0 && b.y + b.h <= height, what + ': 단추가 화면 안 ' + JSON.stringify(b));
  return { back, verses };
}
fs.mkdirSync(out, { recursive: true });

(async () => {
  const summary = [];
  const browser = await chromium.launch({ proxy, args: GL });
  try {
    const origin = await gameOrigin(browser);
    async function context(seed, width, height) {
      const c = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
      const errors = [];
      c.on('weberror', (e) => errors.push(e.error().message));
      c.setDefaultTimeout(22000);
      await c.addInitScript(probe);
      if (seed) await c.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } } catch (_) {} }, [KEY, JSON.stringify(seed)]);
      return { c, errors };
    }
    const record = (tier) => ({ tier, seen: ['river', 'bank'], phase: 'field', translated: tier === 'middle', pouch: false, lookout: false, photo: null, reward: null,
      // 구덩이 가운데는 걸어 들어갈 수 없는 자리라, 아이 흉내 57판 봇이 '강기슭 사진 찍기'를 누른 고리 가장자리(2.3, -0.9)에 세운다.
      water: { fish: false, smell: false, shot: null }, walked: true, pos: { x: 2.3, z: -0.9 } });
    async function photoAt(p) {
      await p.waitForFunction(() => window.borderProbe.frame && borderProbe.frame.near === 'bank');
      await p.waitForTimeout(300);
      const a = await p.evaluate(() => { const b = document.getElementById('gs-action'); return { label: b.innerText.trim(), near: b.getAttribute('data-near') }; });
      assert.deepEqual(a, { label: '강기슭 사진 찍기', near: 'true' }, '강기슭에서 사진 단추가 빛난다');
      await p.locator('#gs-action').tap();
    }

    /* 1~3. 11~13세 · 14~19세 · 가로 (3D) */
    for (const [n, tier, width, height, age] of [[1, 'middle', 390, 844, '11~13세'], [2, 'older', 360, 740, '14~19세'], [3, 'middle', 844, 390, '11~13세 가로']]) {
      const what = n + ' ' + age + ' ' + width + '×' + height;
      const { c, errors } = await context(record(tier), width, height);
      const p = await c.newPage();
      await p.goto(origin + '/goshen.html?mission=riverbank');
      await photoAt(p);
      await p.getByRole('heading', { name: TITLE[tier] }).waitFor();
      const view = await panel(p);
      assert.deepEqual(view.list.map((b) => b.t), [...VERSES, '현장에서 다시 찍기'], what + ': 말씀 셋이 앞, 다시 찍기가 맨 뒤');
      const { back, verses } = checkPhoto(what, view, '현장에서 다시 찍기', width, height);
      await p.screenshot({ path: path.join(out, n + '-' + age + '-' + width + '-사진창.jpg'), quality: 84 });
      // 말씀 두루마리 창의 단추는 예전 모양 그대로 (진한 '이 말씀을 사진에 연결', 글 길이대로 늘어나는 폭).
      await button(p, '출 7:17 읽기').tap();
      await p.getByRole('heading', { name: '출애굽기 7:17' }).waitFor();
      const scroll = await panel(p);
      assert.equal(scroll.quietBox, false, what + ': 두루마리 창은 예전 단추 줄');
      assert.deepEqual(scroll.list.map((b) => [b.t, b.cls]), [['이 말씀을 사진에 연결', 'primary'], ['다른 대목 보기', '']], what + ': 두루마리 창 단추 그대로');
      await button(p, '다른 대목 보기').tap();
      await p.getByRole('heading', { name: TITLE[tier] }).waitFor();
      // 다시 찍기는 그대로 들판으로 돌아간다.
      await button(p, '현장에서 다시 찍기').tap();
      await p.waitForFunction(() => !document.querySelector('#gs-panel[open]'));
      assert.equal((await saved(p)).phase, 'field', what + ': 다시 찍기는 들판으로');
      // 다시 찍고 맞는 절을 이으면 가족 카드. 가족 카드 단추도 예전 모양 그대로.
      await photoAt(p);
      await p.getByRole('heading', { name: TITLE[tier] }).waitFor();
      for (const ref of tier === 'middle' ? ['7:21', '7:24'] : ['7:17']) {
        await button(p, '출 ' + ref + ' 읽기').tap();
        await button(p, '이 말씀을 사진에 연결').tap();
      }
      await p.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
      const family = await panel(p);
      assert.equal(family.quietBox, false, what + ': 가족 카드는 예전 단추 줄');
      assert.deepEqual(family.list.filter((b) => b.cls === 'primary').map((b) => b.t), ['그 뒤 바로의 반응'], what + ': 가족 카드의 진한 단추 그대로');
      assert.equal(family.list.some((b) => b.cls === 'quiet'), false, what + ': 가족 카드에 밑줄 글 단추 없음');
      assert.equal((await saved(p)).phase, 'family');
      assert.deepEqual(errors, []);
      summary.push(`${what}: 다시 찍기 밑줄 글 단추 ${back.w}px < 말씀 단추 ${verses[0].w}px (셋 같은 폭) → 두루마리 창·가족 카드 단추 그대로, 다시 찍기는 들판으로`);
      await c.close();
    }

    /* 4. 8~10세 (3D): 다시 찍기 하나도 밑줄 글 단추 */
    {
      const { c, errors } = await context(record('young'), 390, 844);
      const p = await c.newPage();
      await p.goto(origin + '/goshen.html?mission=riverbank');
      await photoAt(p);
      await p.getByRole('heading', { name: TITLE.young }).waitFor();
      const view = await panel(p);
      assert.deepEqual(view.list.map((b) => b.t), ['현장에서 다시 찍기'], '8~10세 사진 짚기 창은 다시 찍기 하나');
      checkPhoto('4 8~10세 390×844', view, '현장에서 다시 찍기', 390, 844);
      await p.screenshot({ path: path.join(out, '4-8~10세-390-사진짚기창.jpg'), quality: 84 });
      await button(p, '현장에서 다시 찍기').tap();
      await p.waitForFunction(() => !document.querySelector('#gs-panel[open]'));
      assert.equal((await saved(p)).phase, 'field', '8~10세 다시 찍기는 들판으로');
      assert.deepEqual(errors, []);
      summary.push("4 8~10세 390×844: 사진 짚기 창의 '현장에서 다시 찍기'도 밑줄 글 단추 (강조 아님), 누르면 들판으로");
      await c.close();
    }
  } finally {
    await browser.close();
  }

  /* 5. 14~19세 그림 현장 (WebGL 끔) */
  const flat = await chromium.launch({ proxy, args: ['--disable-webgl'] });
  try {
    const origin = await gameOrigin(flat);
    const c = await flat.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const errors = [];
    c.setDefaultTimeout(22000);
    const seed = { tier: 'older', seen: ['river', 'bank'], phase: 'field', translated: false, pouch: false, lookout: false, photo: null, reward: null,
      water: { fish: false, smell: false, shot: null }, walked: true };
    await c.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } } catch (_) {} }, [KEY, JSON.stringify(seed)]);
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(origin + '/goshen.html?mission=riverbank');
    const bank = p.locator('.gs-places [data-place="bank"]');
    await bank.waitFor();
    await bank.tap();
    await p.getByRole('heading', { name: TITLE.older }).waitFor();
    const view = await panel(p);
    assert.deepEqual(view.list.map((b) => b.t), [...VERSES, '그림으로 돌아가기'], '그림 현장: 말씀 셋이 앞, 그림으로 돌아가기가 맨 뒤');
    const { back, verses } = checkPhoto('5 그림 현장 14~19세 390×844', view, '그림으로 돌아가기', 390, 844);
    await p.screenshot({ path: path.join(out, '5-14~19세-그림현장-사진창.jpg'), quality: 84 });
    await button(p, '출 7:17 읽기').tap();
    await button(p, '이 말씀을 사진에 연결').tap();
    await p.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
    assert.deepEqual(errors, []);
    summary.push(`5 14~19세 390×844 그림 현장: '그림으로 돌아가기' 밑줄 글 단추 ${back.w}px < 말씀 단추 ${verses[0].w}px → '출 7:17'을 이으면 가족 카드`);
    await c.close();
  } finally {
    await flat.close();
  }
  for (const line of summary) console.log(line);
  console.log(`강기슭 사진 창 다시 찍기는 밑줄 글 단추 (11~13세 · 14~19세 · 가로 · 8~10세 · 그림 현장) · ${summary.length}건 · no errors`);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
