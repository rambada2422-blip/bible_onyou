// 홍해 달려 건너기 (web/red-sea) · 8살 아이가 설명 없이 하는 1분 구간. 결과 화면을 내부 값으로 만들지 않고 실제 터치·키보드로 끝까지 간다.
//   1) 첫 화면 '다른 탐험'에서 들어가 → 친구 그림을 눌러 출발 → 화면을 밀어 양 셋을 데려다줌 → 바다가 열림 → 건넘 → 사진 → 다음 친구로 다시 시작
//   2) 콕 눌러서만 걷기 · 다른 가족에게 데려가도 막히지 않음 · 소리를 끄고 다시 열어도 꺼져 있음
//   3) 컴퓨터 화살표 키 · 움직임 줄이기
//   4) 아무것도 하지 않아도 손짓이 나오고 건널 수 있음. 바다가 열리는 때는 양을 다 데려다준 아이나 가만히 있던 아이나 똑같다 (공통규칙서 3.3: 놀이가 기적을 일으키지 않는다)
//   6) 조개 노래와 힘 모아 밀기: 다른 조개를 밟아도 막히지 않고 끝까지 간다
//   5) 3D를 열 수 없는 기기 · 깨진 저장 · 묶은 파일(dist/red-sea.html, red-sea-alone.html)
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/red-sea-walk');
const KEY = 'onyou.redsea.walk.v1';
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'ko-KR' };
const errors = [];
const peek = p => p.evaluate(() => window.RedSeaRun.peek());
const shot = (p, name) => p.screenshot({ path: path.join(out, name + '.png') });
// 시간은 게임 속 시계로 잰다. 여러 시험을 함께 돌려 화면이 느려지면 게임 시계도 천천히 가므로, 벽시계로 재면 멀쩡한 게임이 떨어진다.
// 게임이 아예 멈춘 것은 벽시계 한도(여섯 배)로 잡는다.
async function until(p, test, max, what) {
  const from = Date.now(), begun = (await peek(p)).t; let s;
  while (Date.now() - from < max * 6) { s = await peek(p); if (test(s)) return s; if ((s.t - begun) * 1000 > max) break; await p.waitForTimeout(80); }
  throw Error(what + ' · ' + JSON.stringify(s));
}
async function page(browser, name, options) {
  const context = await browser.newContext(options), p = await context.newPage(); p.setDefaultTimeout(60000);
  p.on('pageerror', e => errors.push(name + ': ' + e.message)); return p;
}
// 지금 가야 할 곳: 따라오는 양이 있으면 그 가족, 없으면 가장 가까운 양
function aim(s) {
  const l = s.lambs.find(o => o.state === 'follow'), f = l && s.families.find(o => o.ribbon === l.ribbon);
  return f ? { x: f.x, d: f.d - 1.2, l } : s.lambs.filter(o => o.state !== 'home').sort((a, b) => Math.hypot(a.x - s.x, a.d - s.d) - Math.hypot(b.x - s.x, b.d - s.d))[0];
}
// 손가락 하나로 미는 조이스틱
async function finger(p) {
  const cdp = await p.context().newCDPSession(p), v = p.viewportSize(), ox = v.width / 2, oy = v.height * 0.76; let down = false;
  const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  return {
    async push(x, y, k = 1) { const l = Math.hypot(x, y) / k || 1; if (!down) { await send('touchStart', ox, oy); down = true; } await send('touchMove', ox + x / l * 46, oy - y / l * 46); },
    async lift() { if (down) { await send('touchEnd'); down = false; } }
  };
}
// 정한 자리에 멈춰 서는 손. 화면 한 장마다 페이지 안에서 제 위치를 보고 민다.
// 밖에서 위치를 읽어 밀면, 컴퓨터가 바쁠 때 읽는 사이에 몇 미터를 지나쳐 조개를 건너뛴다.
async function walker(p) {
  await p.evaluate(() => {
    const c = document.getElementById('rw-view'), W = window.__walk = { to: null }; let down = false;
    const send = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    (function step() {
      const s = window.RedSeaRun.peek(), g = W.to, ox = innerWidth / 2, oy = innerHeight * 0.76; let x = 0, y = 0, k = 0;
      if (g && g.push) { [x, y] = g.push; k = 1; } else if (g) { x = g.x - s.x; y = g.d - s.d; const l = Math.hypot(x, y); k = l < 0.22 ? 0 : Math.max(0.4, Math.min(1, l / 1.2)); }
      if (k) { const l = Math.hypot(x, y); if (!down) { down = true; send('pointerdown', ox, oy); } send('pointermove', ox + x / l * 46 * k, oy - y / l * 46 * k); } else if (down) { down = false; send('pointerup', ox, oy); }
      requestAnimationFrame(step);
    })();
  });
  return to => p.evaluate(v => { window.__walk.to = v; }, to);
}
async function run(p, move, stop, max = 75000) {
  const from = Date.now(), seen = {}, begun = (await peek(p)).t; let home = null;
  while (Date.now() - from < max * 6) {
    const s = await peek(p); if ((s.t - begun) * 1000 > max) break; if (!seen[s.phase]) { seen[s.phase] = +(s.t - begun).toFixed(1); if (s.phase === 'open') seen.night = s.clock; }
    if (home === null && s.phase === 'beach' && s.families.every(f => f.home)) seen.allHome = home = s.clock;
    if (s.phase === stop) { await move(null, s); return { s, seen }; }
    if (s.phase === 'beach') {
      const g = aim(s); if (!g) { await move(null, s); await p.waitForTimeout(60); continue; } // 셋 다 데려다준 뒤 바다가 열리기 전
      let x = g.x - s.x, y = g.d - s.d;
      if (g.way === 'hide' && s.d < -4.6 && Math.abs(s.x + 1.95) < 1.5 && Math.abs(y) > 0.3) { x = s.x > -1.95 ? 1 : -1; y = 0.8; } // 바위를 돌아서
      await move([x, y], s, g);
    } else if (s.phase === 'cross') await move([-s.x * 0.4, 2], s, { x: 0, d: s.d + 5 }); else await move(null, s);
    await p.waitForTimeout(60);
  }
  throw Error('건너기까지 가지 못함 ' + JSON.stringify(await peek(p)));
}

/* 1) 첫 화면에서 들어가 손가락으로 완주하고 다음 친구로 다시 */
async function touch(browser, origin) {
  const p = await page(browser, '터치', PHONE);
  await p.goto(origin + '/index.html'); await p.locator('#title-more > summary').tap();
  const enter = p.locator('#sea-run-title'); await enter.scrollIntoViewIfNeeded(); assert.match(await enter.textContent(), /홍해 달려 건너기/); await enter.tap();
  await p.waitForFunction(() => window.RedSeaRun?.peek().phase === 'cover'); await p.waitForTimeout(500);
  assert.equal(await p.locator('.rw-friends button').count(), 3); await shot(p, '01-시작');
  const at = await p.evaluate(() => window.RedSeaRun.spot(1.3, -9, 0.9)); await p.touchscreen.tap(at.x, at.y); // 왼쪽 친구 그림
  const begun = await peek(p); assert.equal(begun.phase, 'beach', '친구를 누르면 곧바로 바닷가'); const friend = begun.friend;
  const hand = await finger(p), first = await peek(p);
  await hand.push(0, 1); await p.waitForTimeout(700); assert.ok((await peek(p)).d > first.d + 0.5, '밀자마자 걸어야 한다'); await shot(p, '02-양데려다주기');
  let lifted = 0;
  const { s, seen } = await run(p, async v => { if (v) await hand.push(...v); else { await hand.lift(); lifted++; } }, 'end');
  assert.ok(lifted && s.lambs.every(l => l.state === 'pose')); assert.ok(seen.end < 62, '1분 안팎에 이어진다: ' + seen.end + '초');
  assert.ok(seen.allHome < 30 && seen.night > 33.9 && seen.night < 34.6, '양을 일찍 다 데려다주어도 바다는 제시간에 열린다: ' + JSON.stringify(seen));
  await p.locator('#rw-end').waitFor(); await p.waitForTimeout(900); await shot(p, '03-사진');
  assert.match(await p.locator('#rw-photo').getAttribute('src'), /^data:image/);
  assert.ok(JSON.parse(await p.evaluate(k => localStorage.getItem(k), KEY)).friends[friend], '건넌 친구가 저장된다');
  const again = p.locator('#rw-again'), next = await again.getAttribute('data-friend'); assert.notEqual(next, friend); await again.tap();
  const second = await peek(p); assert.equal(second.phase, 'beach'); assert.equal(second.friend, next); assert.ok(second.open < 0.05, '다시 하면 바다가 닫힌 밤부터'); assert.ok(second.lambs.every(l => l.state === 'wait'));
  assert.equal(await p.locator('#rw-end').isVisible(), false);
  await p.locator('#rw-home').tap(); await p.locator('.entry-title').waitFor(); await p.context().close();
  return seen;
}

/* 2) 콕 눌러 걷기. 먼저 다른 가족에게 데려가 본다 */
async function taps(browser, origin) {
  const p = await page(browser, '콕', { ...PHONE, viewport: { width: 360, height: 640 } });
  await p.goto(origin + '/red-sea/index.html'); await p.locator('.rw-friends [data-friend=hyu]').tap();
  const go = async (x, d) => { const at = await p.evaluate(([a, b]) => window.RedSeaRun.spot(a, b), [x, d]), v = p.viewportSize(); await p.touchscreen.tap(Math.max(8, Math.min(v.width - 8, at.x)), Math.max(70, Math.min(v.height - 12, at.y))); };
  // 짝이 아닌 가족 곁(2.25m 안)에 서 본다. 자리는 할 때마다 섞이므로, 가는 길에 양이 먼저 제 가족에게 돌아가면 새 판에서 다시 해 본다.
  let met = false, s;
  for (let turn = 0; turn < 5 && !met; turn++) {
    if (turn) { await p.reload(); await p.locator('.rw-friends [data-friend=hyu]').tap(); }
    for (let i = 0; i < 40 && !met; i++) {
      s = await peek(p); assert.ok(s.families.every(f => !f.home || s.lambs.find(o => o.ribbon === f.ribbon).state === 'home'), '짝이 맞는 양만 돌아간다');
      const mine = s.lambs.find(o => o.state === 'follow'), wrong = mine && s.families.filter(f => !f.home && !s.lambs.some(o => o.state === 'follow' && o.ribbon === f.ribbon)).sort((a, b) => Math.hypot(a.x - s.x, a.d - s.d) - Math.hypot(b.x - s.x, b.d - s.d))[0];
      if (s.families.every(f => f.home) || mine && !wrong) break;
      if (!wrong) { const g = aim(s); await go(g.x, g.d); await p.waitForTimeout(400); continue; }
      if (Math.hypot(wrong.x - s.x, wrong.d - s.d) < 2.15) { met = true; await p.waitForTimeout(250); const now = await peek(p); assert.equal(now.families.find(f => f.ribbon === wrong.ribbon).home, false, '다른 가족에게는 돌아가지 않는다'); assert.equal(now.lambs.find(o => o.ribbon === mine.ribbon).state, 'follow', '양은 계속 따라온다'); break; }
      await go(wrong.x, wrong.d - 1.4); await p.waitForTimeout(400);
    }
  }
  assert.ok(met, '다른 가족 곁에 서 보았다');
  assert.doesNotMatch(await p.locator('#rw-game').innerText(), /실패|틀렸|점수/); await shot(p, '04-다른가족');
  let last = 0; const r = await run(p, async (v, now, g) => { if (v && Date.now() - last > 380) { last = Date.now(); await go(g.x, g.d); } }, 'end', 90000);
  await p.locator('#rw-end').waitFor(); assert.ok(r.seen.end);
  await p.locator('#rw-sound').tap(); assert.equal(await p.locator('#rw-sound').getAttribute('aria-pressed'), 'true');
  await p.reload(); await p.waitForFunction(() => window.RedSeaRun?.peek().phase === 'cover'); assert.equal(await p.locator('#rw-sound').getAttribute('aria-pressed'), 'true', '끈 소리는 다시 열어도 꺼져 있다');
  assert.equal(await p.locator('.rw-friends .done').getAttribute('data-friend'), 'hyu'); await p.context().close();
}

/* 3) 컴퓨터 화살표 키 · 움직임 줄이기 */
async function keys(browser, origin) {
  const p = await page(browser, '키보드', { viewport: { width: 1100, height: 640 }, reducedMotion: 'reduce', locale: 'ko-KR' });
  await p.goto(origin + '/red-sea/index.html'); await p.locator('.rw-friends [data-friend=onwoo]').focus(); await p.keyboard.press('Enter');
  const held = new Set(), hold = async want => { for (const k of [...held]) if (!want.has(k)) { await p.keyboard.up(k); held.delete(k); } for (const k of want) if (!held.has(k)) { await p.keyboard.down(k); held.add(k); } };
  await run(p, async v => { const w = new Set(); if (v) { if (Math.abs(v[0]) > 0.35) w.add(v[0] > 0 ? 'ArrowRight' : 'ArrowLeft'); if (Math.abs(v[1]) > 0.35) w.add(v[1] > 0 ? 'ArrowUp' : 'ArrowDown'); } await hold(w); }, 'end');
  await p.locator('#rw-end').waitFor(); await p.waitForTimeout(600); await shot(p, '05-컴퓨터'); await p.locator('#rw-pick').click(); assert.equal((await peek(p)).phase, 'cover'); await p.context().close();
}

/* 4) 가만히 두어도 막히지 않는다 */
async function idle(browser, origin) {
  const p = await page(browser, '가만히', PHONE);
  await p.goto(origin + '/red-sea-alone.html'); assert.equal(await p.locator('#rw-home').isVisible(), false);
  await p.locator('.rw-friends [data-friend=choeon]').tap(); await until(p, s => s.hint, 4000, '손짓 안내가 나와야 한다'); await shot(p, '06-손짓');
  const early = await until(p, o => o.phase === 'open', 60000, '밤이 지나면 바다가 열려야 한다'); assert.ok(early.clock > 33.9 && early.clock < 34.6, '열리는 때는 늘 같다: ' + early.clock);
  const s = await until(p, o => o.phase === 'cross', 30000, '바다는 놀이와 상관없이 열려야 한다'); assert.ok(s.open > 0.99); assert.ok(s.lambs.every(l => l.state === 'home' || l.state === 'follow'), '양이 모두 가족에게 돌아가 있다');
  await until(p, o => o.hint, 5000, '바닷길에서도 손짓이 나와야 한다'); const hand = await finger(p); await run(p, async v => { if (v) await hand.push(...v); else await hand.lift(); }, 'end');
  const last = await peek(p); assert.ok(['left', 'done'].includes(last.heave.state) && last.heave.got > 0, '돌을 지나쳐도 우리 보따리는 바다에 남지 않는다 ' + JSON.stringify(last.heave)); await p.context().close();
}

/* 5) 3D가 안 되는 기기 · 깨진 저장 · 묶은 파일 */
async function edges(browser, origin) {
  const p = await page(browser, '예외', { ...PHONE, viewport: { width: 320, height: 568 } });
  await p.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) && window.name !== 'gl' ? null : get.call(this, kind, ...a); }; });
  await p.goto(origin + '/red-sea/index.html'); await p.locator('#rw-sorry').waitFor(); assert.match(await p.locator('#rw-flat').getAttribute('href'), /expedition\.html#crossing-journey$/);
  await p.evaluate(k => { window.name = 'gl'; localStorage.setItem(k, '{"v":1,"friends":3'); }, KEY);
  await p.goto(origin + '/red-sea.html'); await p.waitForFunction(() => window.RedSeaRun?.peek().phase === 'cover');
  for (const b of await p.locator('.rw-friends button').all()) { const r = await b.boundingBox(); assert.ok(r.height >= 44 && r.x >= 0 && r.x + r.width <= 320 && r.y + r.height <= 568, '작은 화면에서도 친구 단추가 다 보인다'); }
  assert.match(await p.locator('#rw-home').getAttribute('href'), /preview\.html/); assert.equal(await p.locator('script[src], link[rel=stylesheet]').count(), 0); await p.context().close();
}

/* 6) 새 놀이: 조개 노래(순서 기억)와 힘 모아 밀기(협동). 다른 조개를 밟아도 막히지 않고, 바다가 열리는 때는 그대로다 */
async function play(browser, origin) {
  const p = await page(browser, '새놀이', PHONE);
  await p.goto(origin + '/red-sea/index.html'); await p.locator('.rw-friends [data-friend=hyu]').tap(); const hand = await finger(p); let s = await peek(p); assert.equal(s.cast, true, '새 모델로 열려야 한다');
  const walk = await walker(p), go = (x, d) => walk({ x, d });
  s = await until(p, o => o.phase === 'cross', 60000, '바다가 열려야 한다'); assert.ok(s.clock > 33.9 && s.clock < 34.6); let wrong = false, at = 0;
  const from = Date.now(), begun = s.t;
  while (s.phase === 'cross' && s.heave.state !== 'done') {
    assert.ok(s.t - begun < 70 && Date.now() - from < 420000, '새 놀이를 마치지 못함 ' + JSON.stringify(s));
    const { shells, order, state } = s.song; at = Math.max(at, s.song.at);
    if (state !== 'done') {
      if (s.d < 19.6) await go(shells[1].x, 20.2);
      else if (state === 'sleep') await go(shells[1].x, 20.2);
      else if (!wrong) { const g = shells[order[2]]; if (Math.hypot(g.x - s.x, g.d - s.d) < 0.5) { await walk(null); await p.waitForTimeout(900); s = await peek(p); assert.ok(s.song.at < 3 && s.phase === 'cross'); assert.doesNotMatch(await p.locator('#rw-game').innerText(), /실패|틀렸|점수/); wrong = true; await shot(p, '07-조개노래'); } else await go(g.x, g.d); }
      else { const g = shells[order[Math.min(2, s.song.at)]], near = Math.hypot(g.x - s.x, g.d - s.d) < 0.6; if (near && s.song.at < 3) await go(g.x, g.d - 1.6); else await go(g.x, g.d); }
    } else if (s.heave.state === 'push' || s.heave.state === 'roll') { if (at !== 9) { at = 9; await shot(p, '08-힘모으기'); } await walk({ push: [0, 1] }); } else await go(s.heave.x, s.heave.d - 1.55);
    await p.waitForTimeout(60); s = await peek(p);
  }
  await walk(null); assert.equal(s.heave.state, 'done'); assert.ok(wrong, '다른 조개를 먼저 밟아 본다'); assert.ok(s.seen.includes('song'), '고래상어 사진이 찍힌다 ' + JSON.stringify({ seen: s.seen, song: s.song, d: s.d })); await run(p, async v => { if (v) await hand.push(...v); else await hand.lift(); }, 'end');
  await p.locator('#rw-end').waitFor(); const found = JSON.parse(await p.evaluate(k => localStorage.getItem(k), KEY)).found; assert.ok(found.song && found.push); assert.equal(await p.locator('.rw-found > div').count(), 5); assert.match(await p.locator('.rw-tease').innerText(), /출애굽기 15:22/);
  await until(p, o => o.folk.every(d => d > 55), 25000, '바다에 남는 사람이 없어야 한다'); await shot(p, '09-다음이야기'); await p.context().close();
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const origin = await gameOrigin(browser);
  try {
    // 서로 저장을 나누지 않는 세 갈래를 함께 돌린다
    // 하나만 돌릴 때: node tools/test/full/red-sea-walk.js <폴더> idle|touch|edges|taps|keys|play
    const flows = {
      idle: () => idle(browser, origin).then(() => console.log('가만히 두어도 바다가 열리고 건넘')),
      touch: () => touch(browser, origin).then(seen => console.log('터치 완주(초)', JSON.stringify(seen))), edges: () => edges(browser, origin).then(() => console.log('예외 기기·저장·묶은 파일')),
      taps: () => taps(browser, origin).then(() => console.log('콕 눌러 걷기 완주')), keys: () => keys(browser, origin).then(() => console.log('키보드 완주')),
      play: () => play(browser, origin).then(() => console.log('조개 노래·힘 모아 밀기·새 모델'))
    }, only = process.argv[3], chain = async names => { for (const n of names) if (!only || only === n) await flows[n](); };
    await Promise.all([chain(['idle', 'play']), chain(['touch', 'edges']), chain(['taps', 'keys'])]);
    assert.deepEqual(errors, []); console.log('no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
