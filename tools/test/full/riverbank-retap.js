// 첫째 재앙 강기슭 · 8~10세가 자기 사진에서 빈 모래를 한 번 잘못 짚은 뒤,
// 먼저 봐 둔 구덩이의 화면 좌표를 그대로 다시 짚어 가족 카드까지 가는지 본다 (무음 터치, 320×568과 390×844).
// 힌트가 뜨기 전후 사진의 위치·크기 차이(픽셀)를 적고, 390 화면은 틀린 순간부터 가족 카드까지 영상으로 남긴다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const {joystick, walkTo} = require('../mobile-stick');
const {recordFocus} = require('../goshen-focus');

const out = path.resolve(process.argv[2] || 'dist/check/riverbank-retap');
const key = 'bo_riverbank_v1';
const button = (p, name) => p.getByRole('button', {name, exact:true});
const saved = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
async function context(browser, viewport, video) {
  const c = await browser.newContext({viewport, hasTouch:true, isMobile:true, deviceScaleFactor:1,
    ...(video ? {recordVideo:{dir:video, size:viewport}} : {})});
  c.errors = [];
  await c.addInitScript(() => {
    window.soundProbe = {plays:0, speaks:0};
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...a) { soundProbe.plays++; return play.apply(this, a); };
    if (window.speechSynthesis) { const s = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { soundProbe.speaks++; return s(u); }; }
    window.borderProbe = {};
    Object.defineProperty(window, 'GoshenWorld', {configurable:true, set(api) {
      Object.defineProperty(window, 'GoshenWorld', {value:{...api, create(canvas, options) {
        return api.create(canvas, {...options, onFrame(frame) { borderProbe.frame = frame; options.onFrame(frame); }});
      }}});
    }});
  });
  return c;
}
// 8~10세 새 탐사: 소리를 끄고 강물과 파낸 땅을 본 뒤 강기슭 사진을 찍는다.
async function takePhoto(browser, origin) {
  const c = await context(browser, {width:390, height:844});
  const p = await c.newPage();
  p.setDefaultTimeout(22000);
  p.on('pageerror', e => c.errors.push(e.message));
  await p.goto(origin + '/preview.html#home');
  await p.locator('#title-more > summary').tap(); // 2차-02: 처음 화면의 다른 입구는 '다른 탐험' 접기 안에 있다.
  await button(p, '첫째 재앙 · 강물과 강기슭 탐사').tap();
  await p.waitForURL('**/goshen.html?mission=riverbank');
  await button(p, '소리 끄기').tap();
  await button(p, '8~10세').tap();
  await p.waitForFunction(() => window.borderProbe.frame);
  const stick = await joystick(p);
  try {
    const go = place => { const [x, z] = {river:[-4, .5], bank:[4, .5]}[place]; return walkTo(p, stick, x, z, .4, place); };
    for (const place of ['river', 'bank']) {
      await go(place); await go(place);
      await button(p, place === 'river' ? '강물 바라보기' : '파낸 땅 살피기').tap();
      await recordFocus(p);
      await button(p, '다시 걷기').tap();
    }
    await go('bank');
    await button(p, '강기슭 사진 찍기').tap();
  } finally { await stick.dispose(); }
  await button(p, '내 사진에서 사람들이 판 땅 짚기').waitFor();
  const state = await p.evaluate(k => localStorage.getItem(k), key);
  const all = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
  assert.deepEqual(c.errors, []);
  await c.close();
  return {state, all};
}
async function retap(browser, origin, viewport, seed, label, video) {
  const c = await context(browser, viewport, video);
  await c.addInitScript(all => { if (!localStorage.getItem('bo_riverbank_v1')) for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, seed);
  const p = await c.newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', e => c.errors.push(e.message));
  await p.goto(origin + '/goshen.html?mission=riverbank');
  const photo = button(p, '내 사진에서 사람들이 판 땅 짚기');
  await photo.waitFor();
  await p.waitForFunction(() => { const i = document.querySelector('.gs-pick-photo img'); return i && i.complete && i.naturalWidth > 0; });
  await p.waitForTimeout(600);
  const shot = (await saved(p)).photo;
  const image = p.locator('.gs-pick-photo img');
  const before = await image.boundingBox();
  // ① 구덩이 중심의 화면 좌표를 먼저 적어 둔다.
  const cx = shot.outline.reduce((s, v) => s + v[0], 0) / shot.outline.length;
  const cy = shot.outline.reduce((s, v) => s + v[1], 0) / shot.outline.length;
  assert.ok(inside(shot.outline, cx, cy), '구덩이 중심이 구덩이 안');
  const pit = {x:Math.round(before.x + before.width * cx), y:Math.round(before.y + before.height * cy)};
  // ② 구덩이 밖의 빈 모래(사진 왼쪽 위부터 찾음)를 일부러 짚는다.
  let empty = null;
  for (const [ex, ey] of [[.08, .1], [.15, .12], [.9, .12], [.1, .9], [.9, .9]]) {
    if (!inside(shot.outline, ex, ey)) { empty = {x:Math.round(before.x + before.width * ex), y:Math.round(before.y + before.height * ey)}; break; }
  }
  assert.ok(empty, '빈 곳');
  await p.screenshot({path:path.join(out, label + '-1-before.png')});
  const wrongAt = Date.now();
  await p.touchscreen.tap(empty.x, empty.y);
  const hint = p.locator('.gs-pick-photo + [role=status]');
  await p.getByText(/다시 살펴봐요/).waitFor();
  const ripples = await p.locator('.gs-pick-ripple').count();
  await p.screenshot({path:path.join(out, label + '-2-hint.png')});
  const after = await image.boundingBox();
  const px = v => Math.round(v) || 0;
  const shift = {x:px(after.x - before.x), y:px(after.y - before.y), w:px(after.width - before.width), h:px(after.height - before.height)};
  const hintLines = await hint.evaluate(n => Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight)));
  console.log(label, '구덩이 중심', pit, '빈 곳', empty, '힌트 전후 사진 차이(px)', shift, '힌트 줄 수', hintLines, '모래 원', ripples);
  assert.deepEqual(shift, {x:0, y:0, w:0, h:0}, '힌트가 떠도 사진은 그대로');
  assert.equal(ripples, 1, '빈 모래에 작은 원');
  assert.equal((await saved(p)).phase, 'photo', '빗나가도 기록은 그대로');
  if (video) await p.waitForTimeout(1000); // 아이가 방금 본 자리를 다시 겨누는 동안
  // ③ 처음 적은 좌표를 그대로 다시 짚는다.
  const retapAt = Date.now();
  await p.touchscreen.tap(pit.x, pit.y);
  await p.getByRole('heading', {name:'강기슭에 남긴 한 장'}).waitFor();
  const familyAt = Date.now();
  const done = await saved(p);
  assert.deepEqual(done.reward, {part:'riverbank', entry:'riverbank-digging'});
  assert.equal(await p.locator('.gs-photo').getAttribute('src'), shot.image, '가족 카드에 방금 찍은 사진');
  if (video) await p.waitForTimeout(1500);
  await p.screenshot({path:path.join(out, label + '-3-family.png')});
  console.log(label, '틀린 터치 → 다시 짚기', retapAt - wrongAt, 'ms, 다시 짚기 → 가족 카드', familyAt - retapAt, 'ms');
  await button(p, '그 뒤 바로의 반응').tap();
  assert.equal(await p.locator('#gs-eyebrow').innerText(), '왕궁의 바로 · 출 7:22–23');
  const heard = await p.evaluate(() => window.soundProbe);
  assert.deepEqual(heard, {plays:0, speaks:0}, '무음');
  assert.deepEqual(c.errors, []);
  const recorded = video ? await p.video().path() : null;
  await c.close();
  return {pit, empty, shift, recorded, ms:{wrongToRetap:retapAt - wrongAt, retapToFamily:familyAt - retapAt}};
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const origin = await gameOrigin(browser);
  try {
    const {all} = await takePhoto(browser, origin);
    const results = {};
    for (const [label, viewport] of [['390x844', {width:390, height:844}], ['320x568', {width:320, height:568}]]) {
      results[label] = await retap(browser, origin, viewport, all, label, label === '390x844' ? path.join(out, 'video') : null);
    }
    // 다음 이야기: 가족 카드 뒤 바로의 반응에서 둘째 재앙으로
    const c = await context(browser, {width:390, height:844});
    await c.addInitScript(all => { if (!localStorage.getItem('bo_riverbank_v1')) for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, all);
    const p = await c.newPage();
    await p.goto(origin + '/goshen.html?mission=riverbank');
    const photo = button(p, '내 사진에서 사람들이 판 땅 짚기');
    await photo.waitFor();
    const shot = (await saved(p)).photo, r = await p.locator('.gs-pick-photo img').boundingBox();
    const cx = shot.outline.reduce((s, v) => s + v[0], 0) / shot.outline.length, cy = shot.outline.reduce((s, v) => s + v[1], 0) / shot.outline.length;
    await p.touchscreen.tap(r.x + r.width * cx, r.y + r.height * cy);
    await button(p, '그 뒤 바로의 반응').tap();
    await p.getByRole('button',{name:/^(나일강 부두로|둘째 재앙으로)$/}) /* 2차-01: 부두가 남았으면 '나일강 부두로' */.tap();
    // 2차-02: 강기슭 다음은 첫째 재앙의 두 번째 장소인 나일강 부두다.
    await p.getByRole('heading', {name:'끊긴 물길'}).waitFor();
    await c.close();
    await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(results, null, 2));
    console.log('강기슭 다시 짚기: 320·390 무음, 빈 모래 뒤 같은 좌표로 가족 카드, 사진 이동 0px, 둘째 재앙으로 통과 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
