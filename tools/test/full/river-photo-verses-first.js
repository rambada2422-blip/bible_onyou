/* 크리스마스 최종판 (12-18, 고침 61) · 첫째 재앙 강기슭 사진 창 (11세 이상): 말씀 단추가 앞, '다시 찍기'는 맨 뒤.
 * 아이 흉내 57판 (11~13세)에서 찾음: '사람들은 왜 강 옆을 파서 물을 구했을까?' 창의 첫 단추가 '현장에서 다시 찍기'라,
 * 글을 건너뛰는 봇이 그것만 세 번 눌러 들판과 이 창을 맴돌았다 (할 일은 사진에 말씀 두 절을 잇는 것).
 * 고친 뒤에는 말씀 세 단추('출 7:17 읽기' · '출 7:21 읽기' · '출 7:24 읽기')가 앞에, '현장에서 다시 찍기'가 맨 뒤에 온다.
 * 단추 모양·문구는 그대로다 (네 단추 모두 보통 단추, 진한 단추 없음).
 *   1. 11~13세 390×844, 2. 14~19세 360×740 (3D, 저장에 두 장소 기록을 넣고 강기슭에서 시작):
 *      사진 창 단추 차례와 화면 자리(왼쪽 위가 '출 7:17 읽기', 오른쪽 아래가 다시 찍기) → 첫 자리를 손가락으로 누르면
 *      말씀 두루마리 '출애굽기 7:17'이 열리고 사진 창으로 돌아올 수 있음 → 맨 뒤 '현장에서 다시 찍기'는 그대로 들판으로
 *      → 다시 찍고 맞는 절을 이으면 가족 카드 '강기슭에 남긴 한 장'.
 *   3. 8~10세 390×844 (3D): 사진 짚기 창은 '현장에서 다시 찍기' 하나 그대로 (강조 단추 아님).
 *   4. 14~19세 390×844 그림 현장 (WebGL 끔): '그림으로 돌아가기'도 맨 뒤.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/river-photo-verses-first');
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
// 사진 창의 단추: 글, 강조 여부, 화면 자리.
const choices = (p) => p.evaluate(() => [...document.querySelectorAll('#gs-panel .gs-choices button')].map((b) => {
  const r = b.getBoundingClientRect();
  return { t: b.textContent.trim(), primary: b.classList.contains('primary'), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
}));
// 읽는 차례(위에서 아래, 같은 줄이면 왼쪽부터)로 놓았을 때 첫 단추와 끝 단추.
const reading = (list) => [...list].sort((a, b) => Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x);
async function touch(p, b) {
  await p.touchscreen.tap(b.x + b.w / 2, b.y + b.h / 2);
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
      // 구덩이 가운데(goalSpots.bank)는 걸어 들어갈 수 없는 자리라 불러올 때 출발점으로 돌아간다. 아이 흉내 57판 봇이
      // '강기슭 사진 찍기'를 누른 강기슭 고리 가장자리(2.3, -0.9)에 세운다.
      water: { fish: false, smell: false, shot: null }, walked: true, pos: { x: 2.3, z: -0.9 } });
    async function photoAt(p) {
      await p.waitForFunction(() => window.borderProbe.frame && borderProbe.frame.near === 'bank');
      await p.waitForTimeout(300);
      const a = await p.evaluate(() => { const b = document.getElementById('gs-action'); return { label: b.innerText.trim(), near: b.getAttribute('data-near') }; });
      assert.deepEqual(a, { label: '강기슭 사진 찍기', near: 'true' }, '강기슭에서 사진 단추가 빛난다');
      await p.locator('#gs-action').tap();
    }

    /* 1·2. 11~13세 · 14~19세 (3D) */
    for (const [n, tier, width, height, age] of [[1, 'middle', 390, 844, '11~13세'], [2, 'older', 360, 740, '14~19세']]) {
      const what = n + ' ' + age + ' ' + width + '×' + height;
      const { c, errors } = await context(record(tier), width, height);
      const p = await c.newPage();
      await p.goto(origin + '/goshen.html?mission=riverbank');
      await photoAt(p);
      await p.getByRole('heading', { name: TITLE[tier] }).waitFor();
      let list = await choices(p);
      assert.deepEqual(list.map((b) => b.t), [...VERSES, '현장에서 다시 찍기'], what + ': 말씀 셋이 앞, 다시 찍기가 맨 뒤');
      assert.deepEqual(list.filter((b) => b.primary).map((b) => b.t), [], what + ': 진한 단추는 없다 (모양 그대로)');
      let order = reading(list);
      assert.equal(order[0].t, '출 7:17 읽기', what + ': 화면에서 처음 읽히는 단추 ' + JSON.stringify(order));
      assert.equal(order[order.length - 1].t, '현장에서 다시 찍기', what + ': 화면에서 마지막 단추 ' + JSON.stringify(order));
      for (const b of list) assert(b.y + b.h <= height && b.x >= 0 && b.x + b.w <= width, what + ': 단추가 화면 안 ' + JSON.stringify(b));
      await p.screenshot({ path: path.join(out, n + '-' + age + '-' + width + '-사진창-말씀먼저.jpg'), quality: 84 });
      // 글을 건너뛰는 아이처럼 첫 자리를 누른다: 들판으로 돌아가지 않고 말씀 두루마리가 열린다.
      await touch(p, order[0]);
      await p.getByRole('heading', { name: '출애굽기 7:17' }).waitFor();
      assert.equal((await saved(p)).phase, 'photo', what + ': 첫 단추를 눌러도 사진 단계 그대로');
      await button(p, '다른 대목 보기').tap();
      await p.getByRole('heading', { name: TITLE[tier] }).waitFor();
      // 맨 뒤의 '현장에서 다시 찍기'는 그대로 들판으로 돌아간다.
      order = reading(await choices(p));
      await touch(p, order[order.length - 1]);
      await p.waitForFunction(() => !document.querySelector('#gs-panel[open]'));
      assert.equal((await saved(p)).phase, 'field', what + ': 다시 찍기는 들판으로');
      // 다시 찍고 맞는 절을 이으면 가족 카드.
      await photoAt(p);
      await p.getByRole('heading', { name: TITLE[tier] }).waitFor();
      for (const ref of tier === 'middle' ? ['7:21', '7:24'] : ['7:17']) {
        await button(p, '출 ' + ref + ' 읽기').tap();
        await button(p, '이 말씀을 사진에 연결').tap();
      }
      await p.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
      const s = await saved(p);
      assert.equal(s.phase, 'family');
      assert.deepEqual(s.photo.refs.sort(), tier === 'middle' ? ['7:21', '7:24'] : ['7:17']);
      assert.deepEqual(errors, []);
      summary.push(`${what}: 사진 창 단추 ${list.map((b) => "'" + b.t + "'").join(' · ')} (진한 단추 없음) → 첫 자리를 누르면 '출애굽기 7:17' 두루마리 → 맨 뒤 다시 찍기는 들판으로 → 맞는 절을 이으면 가족 카드`);
      await c.close();
    }

    /* 3. 8~10세 (3D): 그대로 */
    {
      const { c, errors } = await context(record('young'), 390, 844);
      const p = await c.newPage();
      await p.goto(origin + '/goshen.html?mission=riverbank');
      await photoAt(p);
      await p.getByRole('heading', { name: TITLE.young }).waitFor();
      const list = await choices(p);
      assert.deepEqual(list.map((b) => b.t), ['현장에서 다시 찍기'], '8~10세 사진 짚기 창은 다시 찍기 하나');
      assert.equal(list[0].primary, false, '8~10세 다시 찍기는 강조 단추가 아니다');
      assert.deepEqual(errors, []);
      summary.push("3 8~10세 390×844: 사진 짚기 창은 '현장에서 다시 찍기' 하나 그대로 (강조 단추 아님)");
      await c.close();
    }
  } finally {
    await browser.close();
  }

  /* 4. 14~19세 그림 현장 (WebGL 끔) */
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
    assert.equal(await bank.locator('strong').innerText(), '강기슭 사진 찍기', '그림 현장 강기슭 카드는 사진 찍기');
    await bank.tap();
    await p.getByRole('heading', { name: TITLE.older }).waitFor();
    const list = await choices(p);
    assert.deepEqual(list.map((b) => b.t), [...VERSES, '그림으로 돌아가기'], '그림 현장: 말씀 셋이 앞, 그림으로 돌아가기가 맨 뒤');
    assert.deepEqual(list.filter((b) => b.primary).map((b) => b.t), [], '그림 현장: 진한 단추 없음');
    await p.screenshot({ path: path.join(out, '4-14~19세-그림현장-사진창.jpg'), quality: 84 });
    await button(p, '출 7:17 읽기').tap();
    await button(p, '이 말씀을 사진에 연결').tap();
    await p.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
    assert.deepEqual(errors, []);
    summary.push("4 14~19세 390×844 그림 현장: 말씀 셋 뒤에 '그림으로 돌아가기' → '출 7:17'을 이으면 가족 카드");
    await c.close();
  } finally {
    await flat.close();
  }
  for (const line of summary) console.log(line);
  console.log(`강기슭 사진 창 말씀 단추 먼저 (11~13세 · 14~19세 · 8~10세 그대로 · 그림 현장) · ${summary.length}건 · no errors`);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
