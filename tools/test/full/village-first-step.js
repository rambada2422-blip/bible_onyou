/* 고센 마을 첫걸음 안내 (GPT 최종 품질 검증 P1-5, 12-17).
 * 배포한 한 파일(dist/expedition.html#road-goshen)의 마을 창을 실제 터치와 키보드로 조작한다.
 *   1. 무음 새 게임 · 8~10세 · 390×844 · 동작 그대로: 조이스틱 위에 '누른 채 밀기'와 밀리는 흐린 손잡이가 뜨고 움직인다.
 *      목표 글·행동 단추·윗줄 단추와 겹치지 않고 화면 안이며, 세 친구를 가리지 않는다 (월드의 pick으로 안내 자리를 짚어 본다).
 *   2. 탭만 하면 걷지 않고 안내가 남는다. 짧게 밀어 한 몸길이보다 덜 걸으면 손을 뗀 뒤 안내가 다시 뜬다.
 *   3. 실제로 한 몸길이(1.7)를 걸으면 안내가 사라지고 마을 기록에 walked:true가 남는다. 다시 열어도 뜨지 않는다.
 *   4. 동작 줄이기 · 11~13세 · 320×568: 움직이지 않는 그림(밀린 자리의 손잡이)으로 뜨고, 화면 안·겹침 없음.
 *   5. 가로 844×390 · 14~19세: 화면 안·겹침 없음. PC 1280×800 · 키보드 화살표로 걸어도 사라진다.
 *   6. 예전 기록: walked가 없는 입구 기록은 안내가 뜨고, 본 장소가 있거나 입구에서 먼 기록은 뜨지 않는다.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. '실제 아이가 도움 없이 10초 안에 첫걸음'은 따로 관찰해 적는다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { openOfflineBundle, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/village-first-step'),
  file = path.resolve(process.argv[3] || 'dist/expedition.html');
const VILLAGE = 'onyou.goshen-village.v1',
  CAMPAIGN = 'onyou.campaign.v1';
const X = (c) => 1.8 * (c - 5),
  Z = (r) => 1.8 * (r - 4);
const START = { x: X(1) + 0.25, z: Z(4) - 0.2 };
const BODY = 1.7;
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const age = (tier) => JSON.stringify({ v: 1, tier, sound: false, slots: {} });
const objective = {
  0: '짐을 진 사람을 따라 벽돌 마당까지 가 보자',
  1: '짐을 진 사람이 가는 길을 따라 벽돌 마당을 찾아가자',
  2: '짐을 진 사람들이 어느 길로 도는지 보며 벽돌 마당까지 가자'
};
function probe() {
  window.borderProbe = {};
  Object.defineProperty(window, 'GoshenWorld', {
    configurable: true,
    set(api) {
      Object.defineProperty(window, 'GoshenWorld', {
        value: {
          ...api,
          create(canvas, options) {
            const world = api.create(canvas, { ...options, onFrame(frame) { borderProbe.frame = frame; options.onFrame(frame); } });
            borderProbe.world = world;
            return world;
          }
        }
      });
    }
  });
}
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  const results = [];
  try {
    async function open({ size, seed = {}, reduced = 'no-preference', touch = true }) {
      const context = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1, offline: true, reducedMotion: reduced });
      const errors = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      context.setDefaultTimeout(20000);
      await context.addInitScript(probe);
      const p = await openOfflineBundle(context, file, '#seed');
      await p.evaluate((all) => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, seed);
      await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road-goshen'; })]);
      await p.locator('#road').waitFor();
      return { context, p, errors };
    }
    const json = async (p, k) => JSON.parse(await p.evaluate((name) => localStorage.getItem(name), k));
    const shot = async (p, name) => { await p.waitForTimeout(150); await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 82 }); };
    async function villageFrame(p) {
      await p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 40000 });
      const frame = await (await p.locator('#village-frame').elementHandle()).contentFrame();
      await frame.waitForFunction(() => window.borderProbe && window.borderProbe.frame);
      await frame.locator('#gs-field:not([hidden])').waitFor();
      return frame;
    }
    // 안내의 상태와 상자. 상자는 마을 창(iframe) 안의 좌표다.
    async function coach(frame) {
      return frame.evaluate(() => {
        const c = document.querySelector('#gs-stick .gs-coach');
        if (!c) return null;
        const box = (el) => { if (!el || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
        const knob = c.querySelector('.gs-coach-knob'), label = c.querySelector('.gs-coach-label');
        const pick = (sel) => { const el = document.querySelector(sel); return el && !el.hidden ? box(el) : null; };
        return {
          shown: !c.hidden && !document.getElementById('gs-field').hidden && c.getClientRects().length > 0,
          text: label.textContent, aria: c.getAttribute('aria-hidden'), pointer: getComputedStyle(c).pointerEvents,
          knob: box(knob), label: box(label), running: knob.getAnimations().filter((a) => a.playState === 'running').length,
          transform: getComputedStyle(knob).transform,
          view: { w: innerWidth, h: innerHeight },
          hud: { back: pick('.gs-back'), tools: pick('.gs-nav-tools'), task: pick('#gs-task-box'), feedback: pick('#gs-feedback'), action: pick('#gs-action'), stick: pick('#gs-stick') },
          stickName: document.getElementById('gs-stick').getAttribute('aria-label')
        };
      });
    }
    const apart = (a, b) => !a || !b || a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
    const inside = (a, v) => a.l >= -0.5 && a.t >= -0.5 && a.r <= v.w + 0.5 && a.b <= v.h + 0.5;
    // 화면에 뜬 안내가 지켜야 할 자리: 화면 안, 목표 글·단추와 떨어짐, 세 친구와 문 앞 가족을 가리지 않음.
    async function placed(frame, tag) {
      const c = await coach(frame);
      assert(c && c.shown, tag + ': 안내가 보인다');
      assert.equal(c.text, '누른 채 밀기', tag + ': 안내 글');
      assert.equal(c.aria, 'true', tag + ': 화면 읽기에는 조이스틱 설명이 따로 있어 안내 도형은 읽지 않는다');
      assert.equal(c.pointer, 'none', tag + ': 안내가 손가락 입력을 가로채지 않는다');
      assert.equal(c.stickName, '이동 조이스틱');
      for (const part of ['knob', 'label']) {
        assert(c[part] && inside(c[part], c.view), tag + ': 안내 ' + part + '가 화면 안 ' + JSON.stringify(c[part]));
        for (const [name, box] of Object.entries(c.hud)) {
          if (name === 'stick' && part === 'knob') continue;
          assert(apart(c[part], box), tag + ': 안내 ' + part + '와 ' + name + '가 겹치지 않는다 ' + JSON.stringify([c[part], box]));
        }
      }
      assert(c.hud.task, tag + ': 목표 글이 보인다');
      const hits = await frame.evaluate((rects) => {
        const found = [];
        const people = ['hyu', 'choeon', 'onwoo'];
        for (const r of rects) {
          for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) {
            const x = r.l + ((r.r - r.l) * i) / 6, y = r.t + ((r.b - r.t) * j) / 4;
            const hit = borderProbe.world.pick({ clientX: x, clientY: y }, []);
            if (hit && people.includes(hit.id)) found.push([hit.id, Math.round(x), Math.round(y)]);
          }
        }
        // 문 앞 가족 자리 (발~어깨)도 안내 상자 밖이어야 한다.
        const spot = window.VillageScenery.goalSpots.family;
        for (const y of [0.1, 0.8, 1.3]) {
          const v = borderProbe.world.project(spot.x, spot.z, y), px = v.x * innerWidth, py = v.y * innerHeight;
          for (const r of rects) if (px >= r.l - 8 && px <= r.r + 8 && py >= r.t - 8 && py <= r.b + 8) found.push(['family', Math.round(px), Math.round(py)]);
        }
        return found;
      }, [c.knob, c.label]);
      assert.deepEqual(hits, [], tag + ': 안내가 세 친구·문 앞 가족을 가리지 않는다');
      return c;
    }
    async function at(frame) { return frame.evaluate(() => ({ x: borderProbe.frame.x, z: borderProbe.frame.z, moving: borderProbe.frame.moving })); }
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    // 실제 터치: 조이스틱 가운데를 누르고 (dx,dy) 쪽으로 민 채 ms만큼 있다가 뗀다. dx=dy=0이면 탭이다.
    function touchOf(p, frame) {
      let client = null;
      async function press(dx, dy, ms) {
        client ||= await p.context().newCDPSession(p);
        const r = await frame.locator('#gs-stick').boundingBox();
        assert(r, '조이스틱이 화면에 있다');
        const c = { x: r.x + r.width / 2, y: r.y + r.height / 2 }, reach = Math.min(r.width, r.height) * 0.43;
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y, id: 1 }] });
        if (dx || dy) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x + dx * reach, y: c.y + dy * reach, id: 1 }] });
        await p.waitForTimeout(ms);
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.waitForTimeout(350);
      }
      return { press, dispose: async () => { await client?.detach(); } };
    }

    /* 1~3. 무음 새 게임 · 8~10세 · 390×844 · 동작 그대로 */
    {
      const { context, p, errors } = await open({ size: { width: 390, height: 844 }, seed: { [CAMPAIGN]: age(0) } });
      const frame = await villageFrame(p);
      assert.equal(await frame.locator('#gs-task').innerText(), objective[0]);
      const first = await placed(frame, '390 8~10세');
      assert(first.running >= 1, '동작 그대로인 기기에서는 흐린 손잡이가 밀리는 움직임이 돈다');
      await shot(p, '01-첫걸음안내-390-8~10세');
      const touch = touchOf(p, frame);
      const s0 = await at(frame);
      assert(dist(s0, START) < 0.05, '새 게임은 마을 입구에서 시작한다 ' + JSON.stringify(s0));
      // 탭만: 걷지 않고 안내가 남는다.
      await touch.press(0, 0, 150);
      const s1 = await at(frame);
      assert(dist(s1, s0) < 0.02, '탭만 하면 걷지 않는다 ' + JSON.stringify([s0, s1]));
      assert((await coach(frame)).shown, '탭만 하면 안내가 남는다');
      assert.equal((await json(p, VILLAGE)).walked, undefined, '탭만 하면 기록에 첫걸음이 남지 않는다');
      // 짧게 밀기: 조금 걷지만 한 몸길이보다 덜 걸으면 손을 뗀 뒤 안내가 다시 뜬다.
      await touch.press(0.71, 0.71, 160);
      const s2 = await at(frame), short = dist(s2, s1);
      assert(short > 0.02 && short < BODY, '짧게 밀면 조금만 걷는다 ' + short.toFixed(2));
      await placed(frame, '짧게 민 뒤');
      // 실제로 한 몸길이 넘게 걷는다 (오른쪽 아래 = 입구 골목 동쪽).
      let hiddenAt = null;
      {
        const client = await p.context().newCDPSession(p);
        const r = await frame.locator('#gs-stick').boundingBox(), c = { x: r.x + r.width / 2, y: r.y + r.height / 2 }, reach = r.width * 0.43;
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y, id: 1 }] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x + 0.71 * reach, y: c.y + 0.71 * reach, id: 1 }] });
        const limit = Date.now() + 8000;
        for (;;) {
          await p.waitForTimeout(60);
          const state = await coach(frame);
          if (!state.shown) { hiddenAt = await at(frame); break; }
          assert(Date.now() < limit, '한 몸길이를 걸었는데 안내가 남는다 ' + JSON.stringify(await at(frame)));
        }
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await client.detach();
      }
      const walkedFar = dist(hiddenAt, s0);
      assert(walkedFar >= BODY - 0.05, '안내는 처음 자리에서 한 몸길이쯤 걸은 뒤에 사라진다 ' + walkedFar.toFixed(2));
      await p.waitForTimeout(500);
      assert(!(await coach(frame)).shown, '손을 뗀 뒤에도 안내가 다시 뜨지 않는다');
      assert.equal((await json(p, VILLAGE)).walked, true, '마을 기록에 첫걸음이 남는다');
      await touch.press(0, 0, 150);
      assert(!(await coach(frame)).shown, '다시 탭해도 안내가 뜨지 않는다');
      await shot(p, '02-한몸길이-걸은뒤-안내없음');
      await touch.dispose();
      // 다시 열기 (같은 기기): 안내가 다시 뜨지 않는다.
      await Promise.all([p.waitForEvent('load'), p.reload()]);
      const again = await villageFrame(p);
      await p.waitForTimeout(400);
      assert(!(await coach(again)).shown, '다시 열어도 안내가 다시 뜨지 않는다');
      assert.deepEqual(errors, []);
      results.push('390 8~10세: 탭 유지 · 짧게 ' + short.toFixed(2) + ' 유지 · ' + walkedFar.toFixed(2) + ' 걸은 뒤 사라짐 · 다시 열어도 없음');
      await context.close();
    }

    /* 4. 동작 줄이기 · 11~13세 · 320×568: 정지 그림 */
    {
      const { context, p, errors } = await open({ size: { width: 320, height: 568 }, seed: { [CAMPAIGN]: age(1) }, reduced: 'reduce' });
      const frame = await villageFrame(p);
      assert.equal(await frame.locator('#gs-task').innerText(), objective[1]);
      const c = await placed(frame, '320 11~13세 동작 줄이기');
      assert.equal(c.running, 0, '동작 줄이기에서는 움직이지 않는다');
      const m = /matrix\(([^)]+)\)/.exec(c.transform);
      assert(m, '정지 그림의 손잡이가 밀린 자리에 있다 ' + c.transform);
      const [, , , , tx, ty] = m[1].split(',').map(Number);
      assert(tx > 4 && ty > 4, '정지 그림은 오른쪽 아래로 밀린 손잡이 ' + c.transform);
      await shot(p, '03-첫걸음안내-320-동작줄이기');
      assert.deepEqual(errors, []);
      results.push('320 동작 줄이기: 정지 그림 (' + tx.toFixed(1) + ',' + ty.toFixed(1) + 'px)');
      await context.close();
    }

    /* 5. 가로 844×390 · 14~19세, PC 1280×800 키보드 */
    {
      const { context, p, errors } = await open({ size: { width: 844, height: 390 }, seed: { [CAMPAIGN]: age(2) } });
      const frame = await villageFrame(p);
      assert.equal(await frame.locator('#gs-task').innerText(), objective[2]);
      await placed(frame, '가로 844×390 14~19세');
      await shot(p, '04-첫걸음안내-가로844');
      assert.deepEqual(errors, []);
      results.push('가로 844×390: 화면 안·겹침 없음');
      await context.close();
    }
    {
      const { context, p, errors } = await open({ size: { width: 1280, height: 800 }, seed: { [CAMPAIGN]: age(2) }, touch: false });
      const frame = await villageFrame(p);
      await placed(frame, 'PC 1280×800');
      const s0 = await at(frame);
      await frame.locator('#gs-stick').focus();
      await p.keyboard.down('ArrowRight');
      await p.keyboard.down('ArrowDown');
      const limit = Date.now() + 8000;
      while ((await coach(frame)).shown) {
        assert(Date.now() < limit, '키보드로 걸어도 안내가 사라진다');
        await p.waitForTimeout(60);
      }
      const s1 = await at(frame);
      await p.keyboard.up('ArrowDown');
      await p.keyboard.up('ArrowRight');
      assert(dist(s1, s0) >= BODY - 0.05, '키보드도 한 몸길이쯤 걸은 뒤에 사라진다 ' + dist(s1, s0).toFixed(2));
      assert.equal((await json(p, VILLAGE)).walked, true);
      assert.deepEqual(errors, []);
      results.push('PC 키보드: ' + dist(s1, s0).toFixed(2) + ' 걸은 뒤 사라짐');
      await context.close();
    }

    /* 6. 예전 기록 */
    {
      const old = (extra) => JSON.stringify({ v: 1, step: 'explore', pos: { x: START.x, z: START.z }, seen: [], at: 1, ...extra });
      const cases = [
        ['입구 기록 (walked 없음)', old({}), true],
        ['본 장소가 있는 기록', old({ seen: ['family'] }), false],
        ['입구에서 먼 기록', old({ pos: { x: X(4), z: Z(4) } }), false]
      ];
      const seen = [];
      for (const [name, raw, expect] of cases) {
        const { context, p, errors } = await open({ size: { width: 390, height: 844 }, seed: { [CAMPAIGN]: age(1), [VILLAGE]: raw } });
        const frame = await villageFrame(p);
        await p.waitForTimeout(300);
        assert.equal((await coach(frame)).shown, expect, name + ': 안내 ' + (expect ? '뜸' : '안 뜸'));
        const kept = await json(p, VILLAGE);
        assert.equal(kept.step, 'explore', name + ': 기록 단계가 그대로다');
        assert.deepEqual(kept.seen, JSON.parse(raw).seen, name + ': 본 장소가 그대로다');
        assert.equal(kept.walked, undefined, name + ': 걷기 전에는 기록에 첫걸음을 새로 쓰지 않는다');
        assert.deepEqual(errors, []);
        seen.push(name + (expect ? ' 뜸' : ' 안 뜸'));
        await context.close();
      }
      results.push('예전 기록: ' + seen.join(' · '));
    }
    console.log(results.join('\n'));
    console.log('고센 마을 첫걸음 안내 · ' + results.length + '건 · no errors');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error('FAIL', error && error.stack ? error.stack : error);
  process.exit(1);
});
