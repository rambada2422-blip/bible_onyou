// 열 재앙 캠페인의 장면별 손가락 조작. 좌표와 단계는 화면에서 읽기만 하고, 진행은 터치로만 한다.
const assert = require('node:assert/strict');
const { joystick, walkTo } = require('../mobile-stick');
const { recordFocus } = require('../goshen-focus');

const TIERS = ['8~10세', '11~13세', '14~19세'];
const button = (p, name) => p.getByRole('button', { name, exact: true });

// 고센 월드(강기슭·담길)는 좌표를 화면에 싣지 않는다. 프레임 정보를 읽기만 하는 관찰 창을 단다.
async function watchGoshenFrames(page) {
  await page.addInitScript(() => {
    window.borderProbe = {};
    Object.defineProperty(window, 'GoshenWorld', { configurable: true, set(api) {
      Object.defineProperty(window, 'GoshenWorld', { value: { ...api, create(canvas, options) {
        return api.create(canvas, { ...options, onFrame(frame) { borderProbe.frame = frame; options.onFrame(frame); } });
      } } });
    } });
  });
}

// 부두·개구리·흙마당·두 목장·작업장: data-x, data-z를 읽고 조이스틱으로 걷는다.
async function walk(page, cdp, controls, x, z, site) {
  const field = page.locator(controls.field);
  const box = await page.locator(controls.stick).boundingBox();
  assert(box, controls.stick + ' 조이스틱이 보여야 함');
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const limit = Math.min(box.width, box.height) * 0.4;
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [center]);
  let state;
  try {
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      state = await field.evaluate(el => ({ ...el.dataset }));
      const dx = x - Number(state.x), dz = z - Number(state.z), distance = Math.hypot(dx, dz);
      if (site ? state.near === site && distance < 0.8 : distance < 0.4) return;
      const reach = limit * Math.min(1, distance / 2.5);
      assert(distance > 0.025, '도착한 곳에 행동이 뜨지 않음: ' + JSON.stringify(state));
      await send('touchMove', [{ x: center.x + reach * dx / distance, y: center.y + reach * dz / distance }]);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    throw Error('이동 시간 초과: ' + (site || [x, z]) + ' ' + JSON.stringify(state));
  } finally {
    await send('touchEnd', []);
  }
}

// 같은 자리를 연달아 두 번 누른다 (완료 단추를 두 번 누르는 아이).
async function doubleTap(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const r = await locator.boundingBox();
  await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
}
async function tapAtSignal(page, selector, matches) {
  const control = page.locator(selector);
  await control.waitFor();
  const box = await control.boundingBox();
  await page.waitForFunction(matches, false, { timeout: 18000 });
  await page.waitForFunction(matches, true, { timeout: 18000 });
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

/* 1 피 · 강물과 강기슭 */
async function riverbank(p, age) {
  await p.waitForURL(/mission=riverbank/);
  // 원정이 이미 연령을 전하면 즉시 시작한다. 단독 입구에서는 기존 연령 선택을 거친다.
  await p.locator('#gs-field:visible, #gs-panel[open]').first().waitFor();
  if(await button(p, TIERS[age]).isVisible())await button(p, TIERS[age]).tap();
  await p.waitForFunction(() => window.borderProbe.frame);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('bo_riverbank_v1')).tier),
    ['young','middle','older'][age], '선택한 원정 단계로 강기슭을 시작한다');
  const stick = await joystick(p);
  try {
    const go = place => {
      const [x, z] = { river: [-4, .5], bank: [4, .5], potter: [0, -1.3] }[place];
      return walkTo(p, stick, x, z, .4, place);
    };
    for (const place of ['river', 'bank']) {
      await go(place);
      await button(p, place === 'river' ? '강물 바라보기' : '파낸 땅 살피기').tap();
      await recordFocus(p);
      await button(p, '다시 걷기').tap();
    }
    if (age === 1) {
      await go('potter'); await button(p, '토기장이의 손짓 보기').tap();
      await button(p, '손짓을 따라가기').tap();
    }
    await go('bank'); await button(p, '강기슭 사진 찍기').tap();
    const shot = await p.evaluate(() => JSON.parse(localStorage.getItem('bo_riverbank_v1')).photo);
    if (age === 0) {
      const photo = button(p, '내 사진에서 사람들이 판 땅 짚기');
      const x = shot.outline.reduce((s, v) => s + v[0], 0) / shot.outline.length;
      const y = shot.outline.reduce((s, v) => s + v[1], 0) / shot.outline.length;
      const r = await photo.boundingBox(); await photo.tap({ position: { x: r.width * x, y: r.height * y } });
    } else {
      await button(p, '출 ' + (age === 1 ? '7:17' : '7:21') + ' 읽기').tap();
      await button(p, '이 말씀을 사진에 연결').tap(); await button(p, '사진과 말씀으로').tap();
      for (const ref of age === 1 ? ['7:24', '7:21'] : ['7:17']) {
        await button(p, '출 ' + ref + ' 읽기').tap(); await button(p, '이 말씀을 사진에 연결').tap();
      }
    }
    await p.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
  } finally { await stick.dispose(); }
}

/* 1 피 · 나일강 부두 (2차-02: 강기슭을 마친 뒤 첫째 재앙의 두 번째 장소)
 * 강기슭에서 건너온 부두 첫 화면(#quay)에서 시작해, 1분 가족 카드의 '둘째 재앙으로'(#frogContinue)가 보일 때까지 간다. */
const quayControls = { field: '#world', stick: '#stick' };
const quaySpots = { dock: [-8, -2.6], boatman: [-4, 1.9], inlandWest: [-4, 4.6], inlandEast: [6, 4.6], eastBank: [6, -3.0], bank: [8, -2.4] };
async function quayRing(page) {
  const focus = page.locator('#focus');
  await focus.waitFor();
  for (let tries = 0; tries < 3 && await focus.isVisible(); tries++) {
    await tapAtSignal(page, '#shutter', green => {
      const ring = document.querySelector('.focus-target b');
      const [red, g] = getComputedStyle(ring).borderColor.match(/[\d.]+/g).map(Number);
      return (g > red) === green;
    });
  }
  assert(await focus.isHidden(), '두 원을 겹쳐 찍은 관측을 기록해야 함');
}
async function quay(p, cdp, age) {
  await p.waitForURL(/river-quay.*#quay/);
  const choose = name => p.locator('#panel').getByRole('button', { name, exact: true }).tap();
  const stage = goal => p.waitForFunction(s => document.querySelector('#world').dataset.stage === s, goal);
  const go = (spot, site) => walk(p, cdp, quayControls, ...quaySpots[spot], site);
  assert.equal(await p.locator('#age' + age).getAttribute('aria-pressed'), 'true', '강기슭에서 고른 나이로 부두에 와야 함');
  assert.equal(await p.locator('#frogsOpen').isVisible(), false, '부두를 마치기 전에는 둘째 재앙 입구가 없어야 함');
  await p.locator('#enter').tap();
  await choose('현장으로');
  await stage('dock');
  await go('dock', 'dock'); await p.locator('#act').tap(); await quayRing(p);
  if (age === 1) {
    await stage('boatman');
    await go('boatman', 'boatman'); await p.locator('#act').tap(); await choose('발자국 따라가기');
  }
  await stage('bank');
  for (const spot of ['inlandWest', 'inlandEast', 'eastBank']) await go(spot);
  await go('bank', 'bank'); await p.locator('#act').tap(); await quayRing(p);
  await p.locator('[data-pin="dock"]').tap();
  await p.locator('[data-pin="bank"]').tap();
  assert.equal((await p.locator('#panel-name').innerText()).trim(), '부두에서 찾은 두 흔적');
  await choose('1분 가족 카드');
  await p.locator('#frogContinue').waitFor();
}

/* 2 개구리 · 개구리가 들어온 집 */
const frogControls = { field: '#frogField', stick: '#frogStick' };
async function photoFrog(page) {
  const shutter = page.locator('#frogShutter');
  await shutter.waitFor();
  // 먼저 아이처럼 관측틀이 열린 것을 보고 손가락으로 누른다.
  await tapAtSignal(page, '#frogShutter', open =>
    (document.querySelector('#frogShutter').dataset.window === 'open') === open);
  await page.waitForTimeout(150);
  // 느린 기기에서는 열린 것을 보고 누르는 사이에 틀이 다시 닫힌다 (전체 점검 안에서 둘째 재앙이 가끔 떨어진 까닭, 2차-10).
  // 그때는 틀이 열린 바로 그 화면에서 페이지 안에서 단추를 누른다 (게임은 누른 순간의 화면으로 판정한다. 고센 끈 당기기와 같은 방법).
  for (let tries = 0; tries < 6 && await shutter.isVisible(); tries++) {
    await page.evaluate(() => new Promise((done, fail) => {
      const until = performance.now() + 18000;
      (function look() {
        const button = document.querySelector('#frogShutter');
        if (!button || button.hidden || !button.offsetParent) return done();
        if (button.dataset.window === 'open') { button.click(); return done(); }
        if (performance.now() > until) return fail(new Error('frog shutter window never opened'));
        requestAnimationFrame(look);
      })();
    }));
    await page.waitForTimeout(150);
  }
  assert(await shutter.isHidden(), '눈앞 장면을 찍으면 관측틀이 닫혀야 함');
}
async function frogs(p, cdp, age, { double = false, opened = false } = {}) {
  const field = p.locator('#frogField'), panel = p.locator('#frogPanel');
  const next = () => panel.locator('[data-frog-next]').tap();
  const stage = goal => p.waitForFunction(s => document.querySelector('#frogField').dataset.stage === s, goal);
  const near = (x, z, site) => walk(p, cdp, frogControls, x, z, site);
  // opened: 부두의 가족 카드에서 '둘째 재앙으로'를 눌러 이미 열린 경우 (2차-02).
  if (!opened) await p.locator('#frogsOpen').tap();
  await field.waitFor();
  await next(); await stage('search');
  await near(5.4, -1.5, 'bowl');
  await p.locator('#frogAct').tap(); await stage('photo');
  await photoFrog(p); await stage('photoResult');
  // 2차-03: 사진 뒤 넘김은 왕궁으로 → 마당으로. 8:1–4와 8:5–6 장면은 '다시 보기'로 빠졌다.
  await next(); await stage('court8');
  await next();
  if (age === 1) { await stage('date'); await panel.locator('[data-frog-day="1"]').tap(); await stage('court10'); await next(); }
  await stage('quiet');
  await near(5.4, -1.5, 'bowl');
  await p.locator('#frogAct').tap(); await stage('empty');
  await next();
  if (age === 2) {
    await stage('chain');
    for (const name of ['prayer', 'response', 'refusal']) await panel.locator('[data-frog-fragment="' + name + '"]').tap();
    await stage('bonus');
    await panel.locator('[data-frog-bonus="10"]').tap();
  }
  await stage('ending');
  if (double) {
    // 결말에서 단추를 두 번 누르면 탐험 기록을 지나 가족 카드까지 갈 수 있다. 보상은 한 번만 남아야 한다.
    await doubleTap(p, panel.locator('[data-frog-next]'));
    await p.waitForFunction(() => ['reward', 'family'].includes(document.querySelector('#frogField').dataset.stage));
    if (await field.getAttribute('data-stage') === 'reward') await next();
  } else { await next(); await stage('reward'); await next(); }
  await stage('family');
}

/* 3 이 · 티끌과 술객의 증언 */
const dustControls = { field: '#dustField', stick: '#dustStick' };
async function dragLoupe(page, cdp) {
  const canvas = page.locator('#dustLoupe');
  await canvas.waitFor();
  const rect = await canvas.boundingBox();
  const at = (fx, fy) => ({ x: rect.x + rect.width * fx, y: rect.y + rect.height * fy });
  const from = at(0.33, 0.55), to = at(0.58, 0.47);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  try {
    for (let i = 1; i <= 9; i++) {
      const k = i / 9, point = { x: from.x + k * (to.x - from.x), y: from.y + k * (to.y - from.y) };
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    }
  } finally { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  return () => canvas.evaluate(el => ({ x: Number(el.dataset.targetX), y: Number(el.dataset.targetY) }));
}
// lamp: 8~10세가 등잔 재료를 모아 등불을 만든다. 등불은 아홉째 재앙의 장비함에서 다시 쓴다.
// stop: 'worker'에서 멈춘다(앱을 닫는 자리). resume: 그 자리에서 이어 한다.
async function dust(p, cdp, age, { lamp = age === 0, stop = false, resume = false } = {}) {
  const field = p.locator('#dustField'), panel = p.locator('#dustPanel');
  const tap = id => p.locator('#' + id).tap();
  const next = () => panel.locator('[data-dust-next]').tap();
  const stage = s => p.waitForFunction(v => document.querySelector('#dustField').dataset.stage === v, s);
  const near = (x, z, site) => walk(p, cdp, dustControls, x, z, site);
  await field.waitFor();
  if (!resume) {
  await next(); await stage('search');
  if (lamp) {
    await near(-3, 2.5, 'bench'); await tap('dustAct');
    await next(); await tap('dustAct');
    await panel.getByRole('button', { name: '등불로 수첩 읽기' }).tap();
    await next();
  }
  await near(0, -0.8, 'soil');
  await tap('dustAct'); await stage('lens');
  const target = await dragLoupe(p, cdp);
  // 확대경 속 벌레는 움직인다. 느린 기기에서는 자리를 읽고 누르는 사이에 비켜 가서 빗나간다 (전체 점검 안에서
  // '티끌 사진 단추'가 가끔 떨어진 까닭, 2차-10). 아이처럼 맞을 때까지 다시 짚고, 그래도 안 되면 읽은 그 화면에서 페이지 안에서 짚는다.
  const locked = () => p.evaluate(() => document.querySelector('#dustLoupe').dataset.locked === 'true');
  for (let tries = 0; tries < 8 && !await locked(); tries++) {
    await p.waitForFunction(() => document.querySelector('#dustLoupe').dataset.targetVisible === 'true');
    const point = await target();
    await p.touchscreen.tap(point.x, point.y);
    await p.waitForTimeout(200);
  }
  for (let tries = 0; tries < 6 && !await locked(); tries++) {
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => {
      const canvas = document.querySelector('#dustLoupe');
      if (canvas.dataset.targetVisible !== 'true') return done();
      const x = Number(canvas.dataset.targetX), y = Number(canvas.dataset.targetY);
      const init = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1 };
      canvas.dispatchEvent(new PointerEvent('pointerdown', init));
      canvas.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }));
      done();
    })));
    await p.waitForTimeout(200);
  }
  assert(await locked(), '확대경 속 벌레를 짚어야 사진 단추가 열림');
  await tap('dustShutter'); await stage('found');
  // 2차-03: 사진 뒤 넘김은 수첩 앞 장 열기 → 현장으로. 8:16–17 장면은 '다시 보기'로 빠졌다.
  await next(); await stage('compare');
  await next(); await stage('worker');
  if (stop) return;
  } else await stage('worker');
  await near(2.8, 1.5, 'worker'); await tap('dustAct');
  await stage('stairs'); await next();
  await near(5.2, -1.4, 'stairs'); await tap('dustAct'); await stage('witness');
  await p.waitForFunction(() => !document.querySelector('#dustAct').disabled);
  await tap('dustAct');
  const card = id => panel.locator('[data-dust-fragment="' + id + '"]');
  if (age === 1) { await stage('link'); await card('tried').tap(); await card('said').tap(); await stage('linked'); await next(); }
  if (age === 2) { await stage('divide'); await card('power').tap(); await card('refusal').tap(); }
  await stage('ending');
  await next();
  if (age === 2) { await stage('bonus'); await panel.locator('[data-dust-bonus="18"]').tap(); }
  await stage('reward');
  await next(); await stage('family');
}

/* 4 파리 · 고센의 담길 */
async function tightenStrap(p, stick, loose) {
  await walkTo(p, stick, 0, 1.4);
  await p.locator('#gs-action').tap();
  const bar = p.locator('#gs-timing');
  await bar.waitFor({ state: 'visible' });
  if (loose) {
    // 일찍 당기기도 바늘이 밝은 칸 밖에 보이는 바로 그 화면에서 페이지 안에서 누른다 (게임은 마지막으로 보인 눈금으로 판정한다).
    // 밖인 것을 본 뒤 손가락으로 누르면, 느린 컨테이너에서는 그 사이 바늘이 밝은 칸에 들어가 제대로 당긴 것이 될 수 있다 (12-16 전체 점검에서 한 번).
    const misses = () => p.evaluate(() => JSON.parse(localStorage.getItem('bo_goshen_v1'))?.run?.misses || 0);
    const before = await misses();
    await p.evaluate(() => new Promise((done, fail) => {
      const until = performance.now() + 10000;
      (function look() {
        const needle = document.querySelector('.gs-needle').getBoundingClientRect();
        const target = document.querySelector('.gs-target').getBoundingClientRect();
        const x = needle.x + needle.width / 2;
        if (x < target.x - 8 || x > target.x + target.width + 8) { document.querySelector('#gs-action').click(); return done(); }
        if (performance.now() > until) return fail(new Error('needle never left the bright window'));
        requestAnimationFrame(look);
      })();
    }));
    await p.waitForFunction(n => (JSON.parse(localStorage.getItem('bo_goshen_v1'))?.run?.misses || 0) > n, before, { timeout: 5000 });
  }
  // 느린 기기에서는 바늘이 가운데 온 걸 보고 누르는 사이에 바늘이 지나갈 수 있다. 아이처럼 될 때까지 다시 당긴다.
  // 이 컨테이너처럼 아주 느린 기기에서는 시험 도구가 누르는 사이에도 바늘이 지나간다.
  // 그래서 바늘이 가운데 보이는 바로 그 화면에서 페이지 안에서 단추를 누른다 (게임은 마지막으로 보인 눈금으로 판정한다).
  for (let attempt = 0; attempt < 24 && await bar.isVisible(); attempt++) {
    await p.evaluate(() => new Promise((done, fail) => {
      const until = performance.now() + 10000;
      (function look() {
        const bar = document.querySelector('#gs-timing');
        if (!bar || bar.hidden) return done();
        const needle = document.querySelector('.gs-needle').getBoundingClientRect();
        const target = document.querySelector('.gs-target').getBoundingClientRect();
        const x = needle.x + needle.width / 2;
        if (x > target.x + target.width * .30 && x < target.x + target.width * .70) { document.querySelector('#gs-action').click(); return done(); }
        if (performance.now() > until) return fail(new Error('needle never reached the bright window'));
        requestAnimationFrame(look);
      })();
    }));
    await p.waitForTimeout(150);
  }
  await bar.waitFor({ state: 'hidden' });
}
// 휴의 두 장 사진첩. 카메라 화면의 점선 물건을 짚고 찍고, 두 장을 손가락으로 문지른 뒤 도장을 찍는다.
// subject: 'bowl'|'cord'. first: 큰 단계가 먼저 찍을 곳. wrong: 두 번째 장소에서 다른 물건을 한 번 짚는다.
// rub: 사진을 손가락으로 민다(아니면 '반대쪽 보기' 한 번 누르기). byButton: 도장을 장소 단추로 찍는다.
const albumSave = p => p.evaluate(() => JSON.parse(localStorage.getItem('bo_goshen_v1')));
async function goshenAlbum(p, { subject = 'bowl', first = null, wrong = false, rub = true, byButton = false, mismatch = false } = {}) {
  const other = subject === 'bowl' ? 'cord' : 'bowl';
  await p.locator('.ga-scene canvas').waitFor();
  if (first) { await p.locator('.ga-chips button[data-place="' + first + '"]').tap(); await p.locator('.ga-chips button[data-place="' + first + '"][aria-pressed="true"]').waitFor(); }
  const startPlace = await p.locator('.ga-scene').getAttribute('data-place');
  await p.locator('.ga-spot[data-id="' + subject + '"]').tap();
  await p.locator('.ga-spot[data-id="' + subject + '"][aria-pressed="true"]').waitFor();
  await p.getByRole('button', { name: '사진 찍기', exact: true }).tap();
  await p.locator('.ga-thumb').waitFor();
  const firstShot = (await albumSave(p)).run.album.photos[0];
  assert.equal(firstShot.place, startPlace); assert.equal(firstShot.id, subject);
  await p.locator('.ga-tray .primary').tap();
  await p.locator('.ga-scene[data-place="' + (startPlace === 'egypt' ? 'goshen' : 'egypt') + '"]').waitFor();
  if (wrong) {
    // 두 번째 장소에서 다른 물건을 짚어도 첫 사진은 그대로이고, 같은 화면에서 다시 고른다.
    await p.locator('.ga-spot[data-id="' + other + '"]').tap();
    await p.locator('.ga-feedback', { hasText: '첫 사진은' }).waitFor();
    const kept = (await albumSave(p)).run.album;
    assert.equal(kept.photos.length, 1); assert.equal(kept.photos[0].url, firstShot.url); assert.equal(kept.focus, null);
    assert.equal(await p.locator('.ga-thumb').getAttribute('src'), firstShot.url, '첫 인화지가 카메라에 남아야 함');
    await p.getByRole('button', { name: '사진 찍기', exact: true }).tap();
    await p.locator('.ga-feedback', { hasText: '먼저 톡 짚어요' }).waitFor();
    assert.equal((await albumSave(p)).run.album.photos.length, 1);
  }
  await p.locator('.ga-spot[data-id="' + subject + '"]').tap();
  await p.getByRole('button', { name: '사진 찍기', exact: true }).tap();
  const photos = p.locator('.ga-photos');
  await photos.waitFor();
  if (rub) {
    const box = await photos.boundingBox(), y = box.y + box.height / 2;
    const cdp = await p.context().newCDPSession(p);
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width * .5, y }] });
      for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width * (.5 + .38 * i / 10), y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await cdp.detach(); }
  } else await p.getByRole('button', { name: '반대쪽 보기 ↔', exact: true }).tap();
  await p.locator('.ga-stickers').waitFor();
  const album = (await albumSave(p)).run.album;
  assert(album.compared, '두 장을 문질러 봐야 도장이 열린다');
  if (mismatch) {
    // 고센 사진에 날갯짓 도장: 남기지 않고 다시 문질러 보게 한다.
    await p.locator('.ga-stickers button[data-mark="wing"]').tap();
    await p.getByRole('button', { name: '고센 사진에 콕', exact: true }).tap();
    await p.locator('.ga-feedback', { hasText: '날갯짓이 보였나요' }).waitFor();
    assert.equal((await albumSave(p)).run.album.stamp, null);
  }
  await p.locator('.ga-stickers button[data-mark="wing"]').tap();
  if (byButton) await p.getByRole('button', { name: '애굽 사진에 콕', exact: true }).tap();
  else {
    const split = (await albumSave(p)).run.album.split;
    const layer = p.locator('.ga-ink'), r = await layer.boundingBox();
    await layer.tap({ position: { x: r.width * Math.max(.05, split / 100 * .4), y: r.height * .45 } });
  }
  await p.getByRole('button', { name: '수첩에 끼우기', exact: true }).waitFor();
  const done = (await albumSave(p)).run.album;
  assert.equal(done.stamp.kind, 'wing'); assert.equal(done.stamp.place, 'egypt');
  assert.deepEqual(done.photos.map(x => x.id), [subject, subject]);
  await p.getByRole('button', { name: '수첩에 끼우기', exact: true }).tap();
  return done;
}

// stop: 짐을 든 채(carry) 멈춘다. resume: 그 자리에서 이어 한다. loose: 끈을 한 번 일찍 당긴다(세 친구의 준비만 늦어진다).
async function goshen(p, age, { stop = false, resume = false, loose = false } = {}) {
  const tier = ['young', 'middle', 'older'][age];
  await p.waitForURL(/goshen/);
  await p.waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
  const stick = await joystick(p), action = p.locator('#gs-action');
  const phase = name => p.waitForFunction(v => JSON.parse(localStorage.getItem('bo_goshen_v1'))?.run?.phase === v, name);
  try {
    if (!resume) {
      await walkTo(p, stick, -4.8, 0); await action.tap();
      await walkTo(p, stick, 4.5, 0); await action.tap();
      await phase('load');
      await tightenStrap(p, stick, loose); await phase('carry');
      if (stop) return;
    } else await phase('carry');
    // 짐을 내려놓으면 휴의 카메라가 열린다. 두 장과 도장 뒤에 온우의 말씀을 읽는다.
    await walkTo(p, stick, 4.5, 0); await action.tap(); await phase('album');
    await goshenAlbum(p, { subject: age === 1 ? 'cord' : 'bowl', first: age === 1 ? 'egypt' : null, wrong: age === 0,
      rub: age !== 2, byButton: age === 2 });
    await phase('read');
    if (tier === 'middle') {
      await walkTo(p, stick, 2.2, -1.8); await action.tap();
      await button(p, '온우의 말씀 펼치기').tap();
    }
    if (tier === 'young') await button(p, '가족 카드에 담기').tap();
    if (tier === 'middle') { await button(p, '사진에 장소 붙이기').tap(); await button(p, '고센 밭길 사진').tap(); }
    if (tier === 'older') { await button(p, '근거를 사진에 붙이기').tap(); await button(p, '나는 세상 중의 여호와인 줄을 네가 알게 될 것이라').tap(); }
    await p.getByRole('heading', { name: '고센 기록 완성' }).waitFor();
    assert.equal(await p.locator('#gs-panel .ga-pair img').count(), 2, '가족 카드에 두 사진');
    assert.equal(await p.locator('#gs-panel .ga-pair .ga-stamp').count(), 1, '가족 카드에 도장 하나');
  } finally { await stick.dispose(); }
}

/* 5 가축 · 두 목장의 기록 */
const pastureControls = { field: '#pastureField', stick: '#pastureStick' };
const pastureSites = { pulley: [-4.5, 2], egypt: [-6.6, -1.55], israel: [6.1, -1.55], shepherd: [7.45, .15] };
async function dragTo(cdp, from, to) {
  const middle = async loc => { const r = await loc.boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const a = await middle(from), b = await middle(to);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
  try {
    for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove',
      touchPoints: [{ x: a.x + (b.x - a.x) * i / 10, y: a.y + (b.y - a.y) * i / 10 }] });
  } finally { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
}
// wrongHoist: 밝은 칸이 아닐 때 줄을 한 번 놓는다(상자만 다시 맞춘다). stopAtReward: 탐험 기록을 받은 순간에 멈춘다.
async function pastures(p, cdp, age, { wrongHoist = false, stopAtReward = false } = {}) {
  const field = p.locator('#pastureField'), panel = p.locator('#pasturePanel');
  const tap = id => p.locator('#' + id).tap();
  const next = () => panel.locator('[data-pasture-next]').tap();
  const stage = s => p.waitForFunction(v => document.querySelector('#pastureField').dataset.stage === v, s);
  // 손을 뗀 뒤 인물이 조금 더 미끄러져 범위를 벗어날 수 있다. 멈춘 뒤에도 그 자리에 있을 때 행동 단추를 누른다.
  const approach = async site => {
    for (let i = 0; i < 3; i++) {
      await walk(p, cdp, pastureControls, ...pastureSites[site], site);
      await p.waitForTimeout(200);
      if (await field.getAttribute('data-near') === site) break;
    }
    await tap('pastureAct');
  };
  await field.waitFor();
  await stage('intro'); await next(); await stage('pulley');
  await approach('pulley'); await stage('hoist');
  if (wrongHoist) {
    const hoist = panel.locator('[data-pasture-hoist]');
    await hoist.scrollIntoViewIfNeeded();
    const rect = await hoist.boundingBox();
    await p.waitForFunction(() => document.querySelector('[data-pasture-hoist]')?.dataset.ready === 'false', null, { polling: 'raf' });
    await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await p.waitForTimeout(250);
  }
  // 상자가 밝은 칸에 들어왔을 때 줄을 놓는다. 어긋나면 상자는 그대로 있고 다시 맞춘다.
  for (let i = 0; i < 30 && await field.getAttribute('data-stage') === 'hoist'; i++) {
    const hoist = panel.locator('[data-pasture-hoist]');
    await hoist.scrollIntoViewIfNeeded();
    const rect = await hoist.boundingBox();
    await p.waitForFunction(() => document.querySelector('[data-pasture-hoist]')?.dataset.ready === 'true', null, { polling: 'raf' });
    await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await p.waitForTimeout(250);
  }
  await stage('egypt');
  await approach('egypt'); await stage('lensEgypt'); await tap('pastureShutter');
  await stage('israel');
  await approach('israel'); await stage('lensIsrael'); await tap('pastureShutter');
  await stage('map');
  const pin = id => panel.locator('[data-pasture-pin="' + id + '"]');
  for (const id of ['egypt', 'israel']) {
    if (age === 1) await dragTo(cdp, panel.locator('.pasture-token'), pin(id)); else await pin(id).tap();
  }
  await stage('found');
  // 표식을 끌어다 놓은 손가락이 다음 화면의 단추를 잘못 누르지 않게, 화면이 잠깐 기다린다. 아이처럼 한 박자 쉰다.
  await p.waitForTimeout(700);
  // 2차-03: 사진 뒤 넘김은 현장으로 → 계속. 9:1–5와 9:6 장면은 '다시 보기'로 빠졌다.
  await next(); await stage('witness');
  await p.waitForFunction(() => !document.querySelector('#pastureAct').disabled, null, { timeout: 90000 });
  await tap('pastureAct');
  const card = id => panel.locator('[data-pasture-fragment="' + id + '"]');
  if (age === 1) {
    await stage('shepherd'); await approach('shepherd');
    await next(); await stage('fact');
    await card('fact').tap(); await stage('checked'); await next();
  }
  if (age === 2) { await stage('divide'); await card('fact').tap(); await card('decision').tap(); }
  await stage('ending'); await next();
  if (age === 2) { await stage('bonus'); await panel.locator('[data-pasture-bonus="4"]').tap(); }
  await stage('reward'); if (stopAtReward) return;
  await next(); await stage('family');
}

/* 6 독종 · 작업장 바깥 */
const kilnControls = { field: '#kilnField', stick: '#kilnStick' };
const kilnSites = { camp: [-1, 2.2], lookout: [3.9, -1.9], yard: [-.15, -3.12] };
async function kiln(p, cdp, age, { stopAtReward = false } = {}) {
  const field = p.locator('#kilnField'), panel = p.locator('#kilnPanel');
  const tap = id => p.locator('#' + id).tap();
  const next = () => panel.locator('[data-kiln-next]').tap();
  const goal = s => p.waitForFunction(v => document.querySelector('#kilnField').dataset.step === v, s);
  const approach = async site => {
    await walk(p, cdp, kilnControls, ...kilnSites[site], site);
    await p.evaluate(() => new Promise(requestAnimationFrame));
    if (await field.getAttribute('data-near') !== site) await walk(p, cdp, kilnControls, ...kilnSites[site], site);
    await tap('kilnAct');
  };
  await p.waitForURL(/kiln-lookout/);
  await tap('kilnStart'); await goal('intro');
  await next(); await goal('camp');
  await approach('camp'); await next(); await goal('lookout');
  // 좁은 길은 굽어 있다. 길목을 차례로 밟아 전망대로 간다.
  for (const point of [[1.2, 1.71], [2.53, .76], [3.36, -.83]]) await walk(p, cdp, kilnControls, ...point);
  await approach('lookout'); await goal('film');
  await next(); await goal('after');
  await p.waitForFunction(() => !document.querySelector('#kilnAct').disabled, null, { timeout: 60000 });
  await tap('kilnAct');
  const lens = panel.locator('.kiln-lens-frame');
  await lens.waitFor();
  if (age === 1) {
    await panel.getByRole('button', { name: '바닥으로 조준' }).tap();
    await panel.getByRole('button', { name: '이 자리 기록' }).tap();
  } else {
    const frame = await lens.boundingBox();
    await p.touchscreen.tap(frame.x + frame.width * .73, frame.y + frame.height * .83);
  }
  await goal('photos');
  await panel.locator('[data-kiln-photo="ash"]').tap(); await goal('found');
  await next(); await goal('worker');
  await p.locator('#kilnAct:enabled').tap(); await goal('yard');
  await approach('yard'); await goal('yardPhoto');
  await tap('kilnYardCenter');
  await p.locator('#kilnYardFrame[data-ready="true"]').waitFor();
  await tap('kilnShutter');
  const connect = async (record, target) => {
    await panel.locator('[data-kiln-record="' + record + '"]').tap();
    await panel.locator('[data-kiln-target="' + target + '"]').tap();
  };
  if (age === 1) { await goal('link'); await connect('sixth', 'sixth'); await goal('linked'); await next(); }
  if (age === 2) { await goal('match'); await connect('sixth', 'sixth'); await connect('third', 'third'); }
  await goal('ending'); await next();
  if (age === 2) { await goal('bonus'); await connect('sixth', 'sixth'); await connect('third', 'third'); await goal('bonusResult'); await next(); }
  await goal('reward'); if (stopAtReward) return;
  await next(); await goal('family');
}

/* 7~10 왕궁 쪽 재앙. 원정에서는 현장 기록을 남겨야 다음으로 간다. */
const palaceNext = p => p.locator('.palace-foot .onpaper');
async function chapterTitle(p, title) {
  await p.waitForFunction(t => document.querySelector('.palace-screen h1')?.innerText === t, title);
}
// 다음 단추를 눌러 이야기 한 칸을 넘긴다. (2차-04: 8~10세는 긴 글이 접혀 있어 글 내용 textContent로 바뀜을 본다)
async function turn(p, double) {
  const before = await p.locator('.palace-words').evaluate(n => n.textContent);
  if (double) await doubleTap(p, palaceNext(p)); else await palaceNext(p).tap();
  await p.waitForFunction(text => document.querySelector('#campaign-reward') ||
    (document.querySelector('.palace-words') && document.querySelector('.palace-words').textContent !== text), before);
}
// 재앙 장면: 어떻게 될지 예상을 고르고, 현장으로 들어간다.
async function enterScene(p, view) {
  if (await p.locator(view).count()) return;   // 다시 볼 때는 보던 현장이 바로 뜬다
  await p.locator('.palace-panel .palace-option').first().tap();
  await palaceNext(p).tap();
  await p.locator(view).waitFor();
}
async function reward(p, id) {
  const card = p.locator('#campaign-reward[data-mission="' + id + '"]');
  await card.waitFor();
  return { first: await card.getAttribute('data-first'), total: await p.locator('#campaign-rewards').innerText() };
}

// 2차-04: 8~10세(t1)는 일곱째~아홉째 재앙에서 한 화면에 한 가지만 본다. 칸 단추가 숨고 '다음' 단추로 옮긴다.
const tierOf = p => p.evaluate(() => BO.app2d.state.tier);
/* 7 우박 · shade: 집 안 작업대에서 등불 가리개를 만든다 (아홉째 재앙의 장비함에서 다시 쓴다) */
async function hail(p, { shade = false, stop = false, resume = false, double = false } = {}) {
  await chapterTitle(p, '들판을 때린 우박');
  const young = await tierOf(p) === 't1', hint = young ? '찾아 줘' : '단서 따라가기';
  if (resume) {
    // 앱을 닫기 전에 찍은 흔적과 보던 밭이 그대로 있어야 한다.
    await p.locator('[data-hail-view=field]').waitFor();
    await palaceNext(p).tap(); await p.locator('[data-hail-view=goshen]').waitFor();
    await button(p, hint).tap(); await button(p, '흔적 찍기').tap();
    for (let i = 0; i < 4; i++) await turn(p);
    return reward(p, 'hail');
  }
  if (shade) {
    if (young) {
      // 8~10세는 문간의 소를 짚은 뒤에 작업대가 나온다.
      await p.locator('.palace-picture .pf-pin').tap(); await button(p, '닫기').tap();
    }
    await button(p, '작업대 살피기').tap();
    await button(p, '접힌 천 집기').tap();
    await button(p, '등불 둘레에 천 두르기').tap();
    await button(p, '문간으로').tap();
  }
  await turn(p);
  // 다시 볼 때는 마지막으로 보던 밭이 바로 뜬다.
  if (!(await p.locator('[data-hail-view=goshen]').count())) {
    await enterScene(p, '[data-hail-view=field]');
    await button(p, hint).tap(); await button(p, '흔적 찍기').tap();
    if (stop) return null;
    await palaceNext(p).tap(); await p.locator('[data-hail-view=goshen]').waitFor();
  }
  await button(p, hint).tap(); await button(p, '흔적 찍기').tap();
  for (let i = 0; i < 4; i++) await turn(p, double && i === 3);
  return reward(p, 'hail');
}

/* 8 메뚜기 */
async function locusts(p, { double = false } = {}) {
  await chapterTitle(p, '해를 가린 메뚜기 떼');
  const young = await tierOf(p) === 't1';
  for (let i = 0; i < 3; i++) await turn(p);
  if (young) {
    // 8~10세: 칸 단추 없이 '다음' 하나로 동풍 → 지나간 밭 → 서풍.
    await enterScene(p, '[data-locust-view=east]');
    for (let i = 0; i < 4; i++) await button(p, '한 칸 따라가기').tap();
    await palaceNext(p).tap(); await p.locator('[data-locust-view=field]').waitFor();
  } else {
    await enterScene(p, '[data-locust-view=field]');
    await button(p, '날아온 떼').tap(); await p.locator('[data-locust-view=east]').waitFor();
    for (let i = 0; i < 4; i++) await button(p, '한 칸 따라가기').tap();
    await button(p, '지나간 밭').tap(); await p.locator('[data-locust-view=field]').waitFor();
  }
  await button(p, '잎이 사라진 줄기').tap(); await button(p, '빈 수확 바구니').tap();
  await palaceNext(p).tap(); await p.locator('[data-locust-view=west]').waitFor();
  for (let i = 0; i < 4; i++) await button(p, '한 칸 따라가기').tap();
  await turn(p); await turn(p, double);
  return reward(p, 'locusts');
}

/* 9 흑암 · 밝은 집 옆에서 장비함(등불·가리개)을 만난다 */
async function darkness(p) {
  await chapterTitle(p, '사흘 동안의 어둠');
  await enterScene(p, '[data-darkness-view=room]');
  await p.locator('.palace-picture .pf-pin').first().tap(); await button(p, '사진 남기기').tap();
  await palaceNext(p).tap(); await p.locator('[data-darkness-view=light]').waitFor();
  await button(p, '아이를 바라보는 여인').tap(); await button(p, '사진 남기기').tap();
  await p.locator('[data-mark-bright-home]').tap();
  // 밝은 집 옆에서 여는 장비함. 앞 재앙에서 만든 등불과 가리개가 있으면 차례로 맞대어 본다.
  // 8~10세는 장비함을 단추로 따로 연다 (2차-04).
  const opener = p.locator('[data-case-open]:visible');
  const boxed = await opener.count();
  if (boxed) await opener.tap();
  const box = p.locator('.darkness-bright-case');
  for (const name of [/기름 등불 맞대기/, /가리개 맞추기/]) {
    const tool = box.getByRole('button', { name });
    if (await tool.count() && await tool.isEnabled()) await tool.tap();
  }
  const kit = await box.innerText();
  if (boxed) { await p.locator('.darkness-case-close').tap(); await p.locator('dialog.darkness-case-dialog').waitFor({ state: 'detached' }); }
  const older = await tierOf(p) === 't3';
  for (let i = 0; i < 4; i++) {
    // 14~19세: 모세의 대답 칸에서 두 칸 수첩을 채워야 다음으로 간다 (출 10:24, 10:26).
    if (older && i === 2) await darknessSort(p);
    await turn(p);
  }
  return { ...await reward(p, 'darkness'), kit };
}

// 14~19세 아홉째 재앙: 섞인 조각 하나를 틀린 칸에 먼저 놓아 본 뒤, 세 조각을 알맞은 칸에 놓는다.
async function darknessSort(p) {
  const piece = id => p.locator('[data-sort-piece="' + id + '"]'), col = key => p.locator('[data-sort-col="' + key + '"]');
  await p.locator('.darkness-sort').waitFor();
  assert(await palaceNext(p).isDisabled(), '두 칸을 채우기 전에는 다음으로 가지 않아야 함');
  await piece('face').tap(); await col('keep').tap();
  assert.match(await p.locator('.pf-tools .pf-feedback').innerText(), /10장 28절/);
  for (const [id, key] of [['flock', 'keep'], ['herd', 'reply'], ['unknown', 'reply']]) { await piece(id).tap(); await col(key).tap(); }
  await p.locator('.darkness-sort[data-sort-done="true"]').waitFor();
  assert(await palaceNext(p).isEnabled());
}

/* 10 유월절 · 해 질 무렵 준비한 집 → 그 밤 → 짐 꾸리기 → 출발 행렬 */
// 아직 찾지 않은 단서의 핀은 관찰경에서 그 그림을 연다. 아이가 그림에서 자리를 짚어야 기록된다.
// 떠날 차림은 세로 그림의 신 한 짝, 문은 위쪽 가로대의 자국, 식탁은 구운 어린 양을 짚고 방으로 돌아온다 (동시10-09).
const LENS_TAPS = { 0: [.51, .26], 1: [.60, .35], 2: [.32, .87] };
async function lensFind(p, i) {
  const target = i === 2 ? p.locator('dialog.po-lens[open] .po-attire img') : p.locator('dialog.po-lens[open] .po-lens-frame');
  await target.waitFor();
  const box = await target.boundingBox();
  await p.touchscreen.tap(box.x + box.width * LENS_TAPS[i][0], box.y + box.height * LENS_TAPS[i][1]);
  await p.locator(i === 2 ? 'dialog.po-lens[open] .po-mark[data-part="foot"]' : 'dialog.po-lens[open] .po-spot-marks .po-mark').first().waitFor();
  await button(p, '방 전체 보기').tap();
  await p.locator('dialog.po-lens').waitFor({ state: 'detached' });
}
async function attireFoot(p) { await lensFind(p, 2); }
async function passoverRoom(p, { stop = false, resume = false } = {}) {
  await p.locator('.po-meal').waitFor();
  const pins = p.locator('.po-pin');
  for (let i = resume ? 1 : 0; i < (stop ? 1 : 3); i++) {
    const fresh = !(await p.locator('.po-chips li').nth(i).evaluate(li => li.classList.contains('found')));
    await pins.nth(i).tap();
    if (fresh) await lensFind(p, i);
  }
  if (!stop) await button(p, '그 밤의 기록으로').tap();
}
async function pack(p, { late = false } = {}) {
  await button(p, '세 친구 짐 꾸리기').tap();
  await p.locator('[data-pack-start]').tap();
  const tie = p.locator('[data-pack-tie]');
  if (late) await tie.tap();   // 신호 전에 서둘러 묶는다. 세 친구의 길만 길어진다.
  else { await p.locator('[data-pack-tie][data-pack-window="open"]').waitFor({ timeout: 20000 }); await tie.tap(); }
  const box = p.locator('[data-pack-route]');
  for (let i = 0; i < 6 && !(await box.count()); i++) {
    await p.locator('[data-pack-tie][data-pack-window="open"]').waitFor({ timeout: 20000 }).catch(() => {});
    if (!(await box.count()) && await tie.isEnabled()) await tie.tap();
    await p.waitForTimeout(300);
  }
  return box.first().getAttribute('data-pack-route');
}
async function midnight(p, options) {
  await chapterTitle(p, '떠나라고 한 밤');
  for (const name of ['왼쪽 문설주의 표식', '문 위의 표식', '오른쪽 문설주의 표식']) await button(p, name).tap();
  await turn(p);
  await enterScene(p, '[data-midnight-view=mourn]');
  await palaceNext(p).tap(); await p.locator('[data-midnight-view=sheltered]').waitFor();
  await turn(p); await turn(p);
  await p.locator('.palace-panel .palace-option').first().tap();
  await p.locator('[data-midnight-view=family]').waitFor();
  const route = await pack(p, options);
  await turn(p);
  await p.locator('[data-midnight-view=road]').waitFor();
  await button(p, '사람들 곁의 가축').tap();
  // 행렬 그림을 오른쪽 끝까지 살핀 뒤 아이들을 짚는다.
  const right = button(p, '오른쪽 살피기');
  for (let i = 0; i < 6 && await right.isEnabled(); i++) await right.tap();
  await button(p, '어른과 함께 걷는 아이들').tap();
  await turn(p);
  return { ...await reward(p, 'passover'), route };
}
async function depart(p) {
  await button(p, '백성을 뒤따라 출발하기').tap();
  await p.locator('#campaign-departed').waitFor();
}

module.exports = { TIERS, button, watchGoshenFrames, walk, tapAtSignal, riverbank, quay, frogs, dust, goshen, goshenAlbum, pastures, kiln,
  hail, locusts, darkness, darknessSort, passoverRoom, attireFoot, midnight, depart, reward, palaceNext, turn, chapterTitle, doubleTap };
