/* 고센 마을 3D와 원정 지도 연결 (최종판 P3~P5, 12-16).
 * 배포한 한 파일(dist/expedition.html#road-goshen)과 마을 한 화면(dist/goshen.html?mission=village)을 조작한다.
 *   1. 새 게임 · 11~13세 · 390×844: 3D 마을 → 골목 → 모퉁이 기록 → 벽돌 마당 → 수첩 모형(기존 2D 수레 퍼즐) → 풀기
 *      → '마을로 돌아가기' → 마을 기록 → '다음 현장 준비하기' → 기존 장비 고르기. 마을 사람 이름·말 없음, 세 친구는 보기만.
 *   2. 세 나이의 목표 글과 벽돌 마당 글 (본문 줄: 8~10세 출애굽기 1장, 11~13세 출 1:14, 14~19세 출 1:11·1:14).
 *   3. 화면 6종 (320×568, 360×800, 390×844, 412×915, 태블릿 768×1024, PC 1280×800): 마을 HUD가 화면 안, 서로 겹치지 않음.
 *   4. 중간에 닫기: 마을에서 걷다가 창을 닫고 다시 열면 같은 단계·가까운 자리에서 이어 간다.
 *   5. 예전 저장: 수레를 이미 민 원정·다음 현장 원정은 마을을 저절로 열지 않는다. '#road'는 예전처럼 지도만. 깨진 마을 기록은 따로 남긴다.
 *   6. WebGL을 못 쓰는 기기: 마을 창이 닫히고 2D 수첩 모형으로 이어 간다 (장비 고르기까지 막히지 않음).
 *   7. 움직임 (GPT C): 0.2초 출발·0.14초 정지, 30·60fps 정지 거리 차 0.05 이하, 몸이 움직인 쪽을 봄,
 *      두 친구가 집 칸을 가로지르지 않음, 집에 가린 자리에서 그 집만 옅어짐, 창이 열리면 입력이 멈춤.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. 실기기 확인은 따로 적는다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, openOfflineBundle, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/goshen-village'),
  file = path.resolve(process.argv[3] || 'dist/expedition.html');
const VILLAGE = 'onyou.goshen-village.v1',
  ROAD = 'onyou.exodus.road.v1',
  CAMPAIGN = 'onyou.campaign.v1';
const X = (c) => 1.8 * (c - 5),
  Z = (r) => 1.8 * (r - 4),
  R = Math.SQRT1_2;
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const age = (tier) => JSON.stringify({ v: 1, tier, sound: false, slots: {} });
// 마을 쪽 관찰: 월드가 그린 마지막 프레임과 월드 손잡이. 모든 창(원정 지도 안의 마을 창 포함)에 넣는다.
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
    /* 원정 지도 한 파일 열기. seed가 있으면 표지(#seed)에서 저장을 넣은 뒤 #road-goshen으로 간다. */
    async function open({ size = { width: 390, height: 844 }, seed = {}, hash = '#road-goshen', touch = true, init = null } = {}) {
      const context = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1, offline: true, reducedMotion: 'reduce' });
      const errors = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      context.setDefaultTimeout(20000);
      await context.addInitScript(probe);
      if (init) await context.addInitScript(init);
      const p = await openOfflineBundle(context, file, '#seed');
      await p.evaluate((all) => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, seed);
      await Promise.all([p.waitForEvent('load'), p.evaluate((h) => { location.hash = h; }, hash)]);
      await p.locator('#road').waitFor();
      return { context, p, errors };
    }
    const raw = (p, k) => p.evaluate((name) => localStorage.getItem(name), k);
    const json = async (p, k) => JSON.parse(await raw(p, k));
    const shot = async (p, name) => { await p.waitForTimeout(150); await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 82 }); };
    async function villageFrame(p) {
      await p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 40000 });
      const frame = await (await p.locator('#village-frame').elementHandle()).contentFrame();
      await frame.waitForFunction(() => window.borderProbe && window.borderProbe.frame);
      return frame;
    }
    // 마을 조이스틱을 실제 터치로 민다. 화면 오른쪽은 북동(↗), 아래는 남동(↘)이다 (남동쪽 카메라).
    function stickOf(p, frame) {
      let client = null, pressed = false, start = null;
      async function steer(x, y) {
        client ||= await p.context().newCDPSession(p);
        if (!pressed) {
          const r = await frame.locator('#gs-stick').boundingBox();
          assert(r, '조이스틱이 화면에 있다');
          start = { x: r.x + r.width / 2, y: r.y + r.height / 2, reach: Math.min(r.width, r.height) * 0.43 };
          await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start.x, y: start.y, id: 1 }] });
          pressed = true;
        }
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + x * start.reach, y: start.y + y * start.reach, id: 1 }] });
      }
      async function release() {
        if (pressed) await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        pressed = false;
      }
      async function walk(x, z, tol = 0.35) {
        const limit = Date.now() + 25000;
        for (;;) {
          const f = await frame.evaluate(() => borderProbe.frame);
          const dx = x - f.x, dz = z - f.z, len = Math.hypot(dx, dz);
          if (len <= tol) { await release(); await p.waitForTimeout(250); return frame.evaluate(() => borderProbe.frame); }
          assert(Date.now() < limit, '마을 길에서 멈춤 ' + JSON.stringify({ to: [x, z], at: [f.x, f.z] }));
          const sx = R * dx - R * dz, sy = R * dx + R * dz, l = Math.hypot(sx, sy);
          await steer(sx / l, sy / l);
          await p.waitForTimeout(60);
        }
      }
      return { walk, release, dispose: async () => { await release(); await client?.detach(); } };
    }
    const keyDir = { n: 'ArrowUp', e: 'ArrowRight', s: 'ArrowDown', w: 'ArrowLeft' };
    async function solveKiln(p, first = 'e') {
      const walk = async (str) => { for (const d of str) { await p.keyboard.press(keyDir[d]); await p.waitForTimeout(40); } };
      await walk(first);
      await p.locator('#rd-act').click();
      await p.getByRole('button', { name: '손으로 고르게 누르기', exact: true }).click();
      for (let j = 0; j < 3; j++) await p.getByRole('button', { name: '흙을 한 겹 누르기', exact: true }).click();
      await walk('esenwnee');
      const road = await json(p, ROAD);
      assert(road.s.delivered, '수첩 모형의 수레가 말림터에 닿는다');
      return road;
    }
    // 마을 화면의 HUD 상자: 화면 안에 있고 서로 겹치지 않는다.
    async function hudBoxes(frame) {
      return frame.evaluate(() => {
        const pick = (sel) => { const el = document.querySelector(sel); if (!el || el.hidden || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
        return { view: { w: innerWidth, h: innerHeight }, back: pick('.gs-back'), tools: pick('.gs-nav-tools'), task: pick('#gs-task-box'), stick: pick('#gs-stick'), action: pick('#gs-action'), hide: pick('#gs-hide') };
      });
    }
    const apart = (a, b) => !a || !b || a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
    const inside = (a, v) => a.l >= -0.5 && a.t >= -0.5 && a.r <= v.w + 0.5 && a.b <= v.h + 0.5;

    /* 1. 새 게임 한 판 (11~13세) */
    {
      const { context, p, errors } = await open({ seed: { [CAMPAIGN]: age(1) } });
      const t0 = Date.now();
      const frame = await villageFrame(p);
      const firstMs = Date.now() - t0;
      assert(firstMs < 30000, '마을이 30초 안에 그려진다 (모의 화면 ' + firstMs + 'ms)');
      assert.equal(await frame.locator('#gs-task').innerText(), '짐을 진 사람이 가는 길을 따라 벽돌 마당을 찾아가자');
      assert.equal(await frame.locator('#gs-actor').innerText(), '고센 마을');
      assert(await frame.locator('#gs-hide').isHidden(), '마을에서는 숨기 단추가 없다');
      assert.equal(await frame.locator('.gs-back').getAttribute('aria-label'), '원정 지도로 돌아가기');
      assert.equal((await json(p, VILLAGE)).step, 'explore');
      const first = await frame.evaluate(() => borderProbe.frame);
      assert.equal(first.faded, null, '첫 화면에서 옅어진 집이 없다');
      assert.equal(first.region, 'entry');
      await shot(p, '01-마을-첫화면-390');
      const stick = stickOf(p, frame);
      // 짐을 진 사람이 첫 30초 안에 보인다: 일꾼 셋이 길을 오간다 (장면 안에 있음).
      await stick.walk(X(2) - 0.25, Z(4) + 0.25);
      assert.equal(await frame.locator('#gs-action span').innerText(), '문 앞 가족 보기');
      await frame.locator('#gs-action').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(await frame.locator('#gs-title').innerText(), '문 앞의 가족');
      await shot(p, '02-문앞가족');
      await frame.getByRole('button', { name: '골목으로 걷기', exact: true }).tap();
      await stick.walk(X(4), Z(4));
      const corner = await stick.walk(X(5), Z(4), 0.3);
      assert.equal(corner.near, 'corner');
      assert.equal(corner.faded, 'house-cloth', '모퉁이에서 카메라와 사이의 청록 천 집만 옅어진다');
      await shot(p, '03-모퉁이-가림');
      await frame.locator('#gs-action').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(await frame.locator('#gs-title').innerText(), '집 앞에서 꺾인 길');
      await frame.getByRole('button', { name: '계속 걷기', exact: true }).tap();
      await stick.walk(X(5), Z(3));
      const yard = await stick.walk(X(7) - 0.3, Z(3) + 0.3);
      assert.equal(yard.near, 'yard');
      assert.equal(yard.region, 'yard');
      const toYard = Date.now() - t0;
      assert.equal(await frame.locator('#gs-action span').innerText(), '수첩 모형 펴기');
      await frame.locator('#gs-action').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(await frame.locator('#gs-title').innerText(), '벽돌 마당');
      const yardText = await frame.locator('.gs-sheet-content').innerText();
      assert.match(yardText, /수첩 속 모형으로 같은 마을의 길을 풀어 봐요/);
      assert.match(yardText, /출 1:14 · 이스라엘 자손은 흙을 이기고 벽돌을 굽는 고된 일을 했어요/, '11~13세 마당 글에는 출 1:14 본문 줄이 있다');
      await shot(p, '04-벽돌마당');
      await frame.getByRole('button', { name: '수첩 모형 펴기', exact: true }).tap();
      await p.locator('#village-shell').waitFor({ state: 'hidden' });
      await p.waitForTimeout(400);
      assert.equal((await json(p, VILLAGE)).step, 'puzzle');
      assert.match(await p.locator('#rd-toast').innerText(), /수첩 속 모형이다/);
      assert(await p.locator('#rd-village').isVisible(), '지도 제목 아래에 3D 마을 보기 단추');
      await shot(p, '05-수첩모형-2D');
      const road = await solveKiln(p);
      assert.equal(await p.locator('#rd-act').innerText(), '마을로 돌아가기');
      assert.equal(await p.locator('#rd-task').innerText(), '마을로 돌아가 벽돌 마당에서 수첩 기록을 보자.');
      await shot(p, '06-배달-마을로');
      await p.locator('#rd-act').click();
      const back = await villageFrame(p);
      await back.locator('#gs-panel[open]').waitFor();
      assert.equal(await back.locator('#gs-title').innerText(), '수첩 모형과 벽돌 마당');
      assert.match(await back.locator('.gs-sheet-content').innerText(), new RegExp(road.s.steps + '걸음이었어요'));
      assert.match(await back.locator('.gs-sheet-content').innerText(), /마을에서 남긴 기록 2개/);
      const returned = await back.evaluate(() => borderProbe.frame);
      assert.equal(returned.near, 'yard', '돌아오면 벽돌 마당 곁에 선다');
      await shot(p, '07-마을기록');
      await back.getByRole('button', { name: '다음 현장 준비하기', exact: true }).tap();
      await p.locator('#village-shell').waitFor({ state: 'hidden' });
      await p.locator('#rd-dialog[open]').waitFor();
      assert.match(await p.locator('#rd-dialog').innerText(), /탐험대의 장비/);
      assert.equal((await json(p, VILLAGE)).step, 'done');
      await shot(p, '08-장비');
      await p.getByRole('button', { name: '관찰 렌즈', exact: true }).click();
      const after = await json(p, ROAD);
      assert.equal(after.gear, 'lens');
      // 다음 이야기(갈대 강둑)로 이어진다.
      await p.getByRole('button', { name: '다음 현장으로', exact: true }).click();
      await p.getByRole('heading', { name: '누이가 보던 강둑' }).waitFor();
      assert(await p.locator('#rd-village').isHidden(), '다음 현장에서는 마을 단추가 없다');
      assert(await p.locator('#rd-model').isHidden(), '수첩 속 모형 표시는 수레 퍼즐에만 (다음 현장에서는 숨는다)');
      assert.equal((await json(p, ROAD)).i, 1);
      await stick.dispose();
      const total = Date.now() - t0;
      results.push(['1 새 게임 한 판 (11~13세)', `마을 첫 그림 ${firstMs}ms · 벽돌 마당까지 ${toYard}ms · 장비까지 ${total}ms`]);
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('1 새 게임: 마을 → 모퉁이 → 벽돌 마당 → 수첩 모형 → 풀기 → 마을 기록 → 장비');

    /* 2. 세 나이 글 */
    for (const [tier, goal, yardLine] of [
      [0, '짐을 진 사람을 따라 벽돌 마당까지 가 보자', /출애굽기 1장 · 이스라엘 사람들은 억지로 힘든 일을 해야 했어요[\s\S]*이제 수첩 속 모형에서 수레를 밀어 봐요/],
      [2, '짐을 진 사람들이 어느 길로 도는지 보며 벽돌 마당까지 가자', /출 1:11 · 애굽 사람들이 세운 감독들 아래에서/]
    ]) {
      const { context, p, errors } = await open({ seed: { [CAMPAIGN]: age(tier) } });
      const frame = await villageFrame(p);
      assert.equal(await frame.locator('#gs-task').innerText(), goal);
      const stick = stickOf(p, frame);
      await stick.walk(X(4), Z(4));
      await stick.walk(X(5), Z(4));
      await stick.walk(X(5), Z(3));
      await stick.walk(X(7) - 0.3, Z(3) + 0.3);
      await frame.locator('#gs-action').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.match(await frame.locator('.gs-sheet-content').innerText(), yardLine);
      await shot(p, `09-벽돌마당-${['8-10', '', '14-19'][tier]}세`);
      await stick.dispose();
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('2 세 나이: 목표 글과 벽돌 마당 글');

    /* 3. 화면 6종 */
    for (const [name, size, touch] of [
      ['320x568', { width: 320, height: 568 }, true],
      ['360x800', { width: 360, height: 800 }, true],
      ['390x844', { width: 390, height: 844 }, true],
      ['412x915', { width: 412, height: 915 }, true],
      ['태블릿768x1024', { width: 768, height: 1024 }, true],
      ['PC1280x800', { width: 1280, height: 800 }, false]
    ]) {
      const { context, p, errors } = await open({ size, touch, seed: { [CAMPAIGN]: age(1) } });
      const frame = await villageFrame(p);
      const box = await hudBoxes(frame);
      for (const id of ['back', 'tools', 'task', 'stick', 'action']) {
        assert(box[id], `${name}: ${id} 보임`);
        assert(inside(box[id], box.view), `${name}: ${id} 화면 안 ${JSON.stringify(box[id])}`);
      }
      assert.equal(box.hide, null, `${name}: 숨기 단추 없음`);
      for (const [a, b] of [['back', 'tools'], ['task', 'stick'], ['task', 'action'], ['stick', 'action'], ['tools', 'task']])
        assert(apart(box[a], box[b]), `${name}: ${a}·${b} 겹치지 않음`);
      const f = await frame.evaluate(() => borderProbe.frame);
      // 세 친구가 화면 안에 보인다.
      const where = await frame.evaluate(({ x, z }) => borderProbe.world.project(x, z, 0.8), f);
      assert(where.x > 0.08 && where.x < 0.92 && where.y > 0.12 && where.y < 0.88, `${name}: 앞선 친구가 화면 안 ${JSON.stringify(where)}`);
      await shot(p, '10-화면-' + name);
      results.push(['3 화면 ' + name, '조이스틱·행동 단추·목표 줄·위 단추 화면 안, 겹침 없음']);
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('3 화면 6종: HUD 화면 안·겹침 없음·앞선 친구 화면 안');

    /* 4. 중간에 닫았다가 다시 열기 */
    {
      const { context, p, errors } = await open({ seed: { [CAMPAIGN]: age(1) } });
      const frame = await villageFrame(p);
      const stick = stickOf(p, frame);
      const mid = await stick.walk(X(4), Z(4));
      await stick.dispose();
      await p.waitForTimeout(2100); // 마을은 1.8초마다, 그리고 창을 닫을 때 기록한다.
      const url = p.url().replace(/#.*$/, '');
      await p.close();
      const again = await context.newPage();
      await again.goto(url + '#road-goshen');
      const resumed = await villageFrame(again);
      const pos = await resumed.evaluate(() => borderProbe.frame);
      assert(Math.hypot(pos.x - mid.x, pos.z - mid.z) < 0.6, '닫기 전 자리 가까이에서 이어 간다 ' + JSON.stringify([pos.x, pos.z, mid.x, mid.z]));
      assert.equal((await json(again, VILLAGE)).step, 'explore');
      // 마을 왼쪽 위 화살표로 지도에 갔다가 '3D 마을 보기'로 다시 온다.
      await resumed.locator('.gs-back').tap();
      await again.locator('#village-shell').waitFor({ state: 'hidden' });
      await again.waitForTimeout(350);
      assert.equal((await json(again, ROAD)).s.turn, 0, '마을을 오가도 원정 기록은 그대로');
      await again.locator('#rd-village').click();
      const third = await villageFrame(again);
      const pos2 = await third.evaluate(() => borderProbe.frame);
      assert(Math.hypot(pos2.x - mid.x, pos2.z - mid.z) < 0.6, '다시 열어도 같은 자리');
      await shot(again, '11-다시열기');
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('4 중간에 닫기: 같은 단계·같은 자리에서 이어 가기, 지도와 마을 오가기');

    /* 5. 예전 저장 */
    {
      // (가) 수레를 이미 한 번 민 원정: 마을을 저절로 열지 않는다. 단추로는 연다.
      const pushed = { v: 1, i: 0, gear: null, entries: [], finished: false, undo: [], sound: false,
        s: { x: 3, y: 4, turn: 1, cart: { x: 4, y: 4 }, loaded: false, delivered: false, water: 3, heat: 0, flags: {}, used: {}, notes: [], shots: [], sequence: [], steps: 1, pushes: 1, trail: [[3, 4]] } };
      let t = await open({ seed: { [CAMPAIGN]: age(1), [ROAD]: JSON.stringify(pushed) } });
      await t.p.waitForTimeout(1200);
      assert.equal(await t.p.locator('#village-shell[open]').count(), 0, '수레를 민 원정은 지도에서 이어 간다');
      assert(await t.p.locator('#rd-village').isVisible());
      const kept = await json(t.p, ROAD);
      assert.deepEqual([kept.i, kept.s.x, kept.s.y, kept.s.turn, JSON.stringify(kept.s.cart), kept.s.loaded], [0, 3, 4, 1, '{"x":4,"y":4}', false], '원정 저장은 그대로');
      assert.equal(await raw(t.p, VILLAGE), null, '마을 기록을 새로 만들지 않는다');
      assert.deepEqual(t.errors, []);
      await t.context.close();
      // (나) '#road'는 예전 그대로: 새 원정이어도 마을을 열지 않고 단추도 없다. 그대로 풀고 장비를 고른다.
      t = await open({ hash: '#road', seed: { [CAMPAIGN]: age(1) } });
      await t.p.getByRole('heading', { name: '해 질 무렵의 일터' }).waitFor();
      await t.p.waitForTimeout(800);
      assert(await t.p.locator('#rd-village').isHidden());
      assert.equal(await t.p.locator('#village-shell[open]').count(), 0);
      assert.equal(await t.p.locator('#rd-act').innerText(), '수레 밀기');
      await solveKiln(t.p);
      assert.equal(await t.p.locator('#rd-act').innerText(), '장비 선택', "'#road'에서는 배달 뒤 곧장 장비");
      await t.p.locator('#rd-act').click();
      await t.p.getByRole('button', { name: '관찰 렌즈', exact: true }).click();
      await t.p.getByRole('button', { name: '다음 현장으로', exact: true }).click();
      await t.p.getByRole('heading', { name: '누이가 보던 강둑' }).waitFor();
      // (다) 다음 현장(갈대 강둑)에 있는 원정을 '#road-goshen'으로 열어도 마을 단추와 창이 없다.
      await Promise.all([t.p.waitForEvent('load'), t.p.evaluate(() => { location.hash = 'road-goshen'; })]);
      await t.p.getByRole('heading', { name: '누이가 보던 강둑' }).waitFor();
      await t.p.waitForTimeout(800);
      assert(await t.p.locator('#rd-village').isHidden());
      assert.equal(await t.p.locator('#village-shell[open]').count(), 0);
      assert.equal(await raw(t.p, VILLAGE), null);
      assert.deepEqual(t.errors, []);
      await t.context.close();
      // (라) 깨진 마을 기록: 원문을 따로 남기고 처음부터.
      t = await open({ seed: { [CAMPAIGN]: age(1), [VILLAGE]: '{"v":1,"step":' } });
      const frame = await villageFrame(t.p);
      await frame.waitForTimeout(400);
      assert.equal(await raw(t.p, VILLAGE + '.unreadable'), '{"v":1,"step":', '깨진 원문을 남긴다');
      assert.equal((await json(t.p, VILLAGE)).step, 'explore');
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    console.log('5 예전 저장: 민 원정·다음 현장·#road 그대로, 깨진 마을 기록 보존');

    /* 6. WebGL을 못 쓰는 기기 */
    {
      const noGL = () => {
        if (window.parent !== window) {
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
            return /webgl/i.test(kind) ? null : original.call(this, kind, ...rest);
          };
          return;
        }
        // 원정 지도: 마을 창이 스스로 닫히는 바로 그 순간(알림이 뜨는 순간) '수레 밀기'를 누른다.
        // 닫은 손가락이 없으니 이 누름이 버려지면 안 된다 (예전 판은 닫은 뒤 0.25초 입력을 모두 버렸다).
        new MutationObserver((list, observer) => {
          const toast = document.getElementById('rd-toast'), act = document.getElementById('rd-act');
          if (!toast || !act || !/3D 마을을 그릴 수 없어요/.test(toast.textContent)) return;
          observer.disconnect();
          window.noglToast = toast.textContent;
          act.click();
        }).observe(document, { childList: true, subtree: true, characterData: true });
      };
      const { context, p, errors } = await open({ seed: { [CAMPAIGN]: age(1) }, init: noGL });
      await p.waitForFunction(() => window.VillageShell && window.VillageShell.failed && !window.VillageShell.isOpen && window.noglToast, null, { timeout: 30000 });
      assert.match(await p.evaluate(() => window.noglToast), /수첩 모형으로 이어 가요/);
      const pushed = await json(p, ROAD);
      // '수레 밀기'는 동쪽으로 한 칸 가며 수레를 미는 것과 같다 (풀이의 첫 수).
      assert.deepEqual([pushed.s.x, pushed.s.cart.x], [3, 4], '창이 스스로 닫힌 순간의 첫 누름이 수레를 민다');
      assert(await p.locator('#rd-village').isHidden(), '3D를 못 그리면 마을 단추를 거둔다');
      await shot(p, '12-WebGL없음-2D');
      await solveKiln(p, '');
      assert.equal(await p.locator('#rd-act').innerText(), '장비 선택', '마을 없이도 장비 고르기로 간다');
      await p.locator('#rd-act').click();
      await p.locator('#rd-dialog[open]').waitFor();
      assert.match(await p.locator('#rd-dialog').innerText(), /탐험대의 장비/);
      // 3D 실패는 페이지 오류가 아니다 (콘솔 기록만).
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('6 WebGL 없음: 마을 창이 닫히고 2D 수첩 모형 → 장비');

    /* 7. 움직임 (마을 한 화면, 화면 시계를 직접 넘긴다) */
    {
      const origin = await gameOrigin(browser);
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
      const errors = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      await context.addInitScript(probe);
      await context.addInitScript(() => {
        // 이 시험만: requestAnimationFrame을 손으로 넘겨 30·60fps를 똑같이 재현한다.
        const queue = [];
        let now = 1000;
        window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
        window.cancelAnimationFrame = () => {};
        window.stepFrames = (count, ms) => { for (let i = 0; i < count; i++) { now += ms; const list = queue.splice(0); for (const cb of list) cb(now); } };
        try { localStorage.clear(); localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 1, sound: false, slots: {} })); } catch (_) {}
      });
      const p = await context.newPage();
      await p.goto(origin + '/goshen.html?mission=village');
      await p.waitForFunction(() => window.borderProbe && window.borderProbe.world);
      await p.evaluate(() => stepFrames(2, 16));
      // 오른쪽 아래(↘)로 민 조이스틱 = 동쪽. 1초 걷고 놓기.
      const run = (fps) => p.evaluate((fps) => {
        const w = borderProbe.world, V = window.VillageScenery, ms = 1000 / fps;
        w.restore({ x: V.start.x, z: V.start.z });
        stepFrames(2, ms);
        const s0 = { ...borderProbe.frame };
        w.move(Math.SQRT1_2, Math.SQRT1_2);
        const speeds = [];
        for (let i = 0; i < fps; i++) { stepFrames(1, ms); speeds.push([(i + 1) / fps, borderProbe.frame.speed]); }
        const at = { ...borderProbe.frame };
        w.move(0, 0);
        let stopT = null;
        for (let i = 0; i < fps / 2; i++) { stepFrames(1, ms); if (stopT === null && borderProbe.frame.speed < 0.001) stopT = (i + 1) / fps; }
        const end = { ...borderProbe.frame };
        const reach = speeds.find(([, v]) => v >= 0.95 * 2.7);
        return { start: [s0.x, s0.z], at: [at.x, at.z], end: [end.x, end.z], reach95: reach && reach[0], stopT, speed: at.speed, facing: at.facing,
          stop: Math.hypot(end.x - at.x, end.z - at.z), run: Math.hypot(at.x - s0.x, at.z - s0.z) };
      }, fps);
      const f60 = await run(60), f30 = await run(30);
      assert(Math.abs(f60.speed - 2.7) < 0.03, '최고 속도 2.7 ' + f60.speed);
      assert(f60.reach95 > 0.15 && f60.reach95 < 0.25, '0.2초 안팎에 최고 속도의 95% ' + f60.reach95);
      assert(f60.stopT > 0.1 && f60.stopT < 0.2, '0.14초 안팎에 멈춤 ' + f60.stopT);
      assert(Math.abs(f60.stop - f30.stop) <= 0.05, '30·60fps 정지 거리 차 ' + Math.abs(f60.stop - f30.stop).toFixed(3));
      assert(Math.abs(f60.run - f30.run) <= 0.08, '30·60fps 1초 이동 거리 차 ' + Math.abs(f60.run - f30.run).toFixed(3));
      const east = Math.atan2(f60.at[0] - f60.start[0], f60.at[1] - f60.start[1]);
      assert(Math.abs(Math.atan2(Math.sin(f60.facing - east), Math.cos(f60.facing - east))) < 0.1, '몸이 실제로 움직인 쪽(동쪽)을 본다');
      results.push(['7 움직임', `95% 속도 ${f60.reach95.toFixed(2)}초 · 정지 ${f60.stopT.toFixed(2)}초 · 정지 거리 60fps ${f60.stop.toFixed(3)} / 30fps ${f30.stop.toFixed(3)}`]);
      // 모퉁이 돌기: 두 친구가 집·초목 칸 안에 들어가지 않는다. 모퉁이에서 청록 천 집만 옅어진다.
      const corner = await p.evaluate(() => {
        const w = borderProbe.world, V = window.VillageScenery;
        const cellBlocked = (x, z) => { const c = Math.floor(x / 1.8 + 5.5), r = Math.floor(z / 1.8 + 4.5); const ch = (V.cell.rows[r] || '')[c]; return ch === '#' || ch === 'P'; };
        w.restore({ x: V.start.x, z: V.start.z });
        stepFrames(2, 16);
        let worst = 0, inBlocked = 0, fadedAtCorner = null;
        const legs = [[0, 0], [0, -1.8], [3.0, -1.8]];
        for (const [tx, tz] of legs) {
          for (let i = 0; i < 400; i++) {
            const f = borderProbe.frame, dx = tx - f.x, dz = tz - f.z, len = Math.hypot(dx, dz);
            if (len < 0.08) break;
            // 화면 방향으로 바꾼 조이스틱 값 (오른쪽 = 북동, 아래 = 남동)
            const sx = Math.SQRT1_2 * dx - Math.SQRT1_2 * dz, sy = Math.SQRT1_2 * dx + Math.SQRT1_2 * dz, l = Math.hypot(sx, sy);
            w.move(sx / l, sy / l);
            stepFrames(1, 16);
            for (const [px, pz] of borderProbe.frame.party) if (cellBlocked(px, pz)) inBlocked++;
            if (tx === 0 && tz === 0 && len < 0.3) fadedAtCorner = borderProbe.frame.faded;
          }
          w.move(0, 0);
          stepFrames(12, 16);
        }
        const end = borderProbe.frame;
        return { inBlocked, fadedAtCorner, end: [end.x, end.z], near: end.near, faded: end.faded };
      });
      assert.equal(corner.inBlocked, 0, '두 친구가 집·초목 칸을 가로지르지 않는다');
      assert.equal(corner.fadedAtCorner, 'house-cloth');
      // 창이 열리면 입력이 멈춘다 (조이스틱을 민 채로 수첩을 열어도 닫은 뒤 걷지 않는다).
      const halted = await p.evaluate(() => {
        const w = borderProbe.world;
        w.move(1, 0);
        stepFrames(10, 16);
        document.getElementById('gs-notes').click();
        stepFrames(5, 16);
        const before = { ...borderProbe.frame };
        document.querySelector('#gs-panel .gs-choices button').click();
        stepFrames(20, 16);
        const after = borderProbe.frame;
        return Math.hypot(after.x - before.x, after.z - before.z);
      });
      assert(halted < 0.02, '수첩을 닫은 뒤 저절로 걷지 않는다 ' + halted);
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('7 움직임: 출발·정지 시간, 30·60fps 정지 거리, 몸 방향, 친구 길, 가림, 창 열면 입력 멈춤');
    for (const [name, value] of results) console.log(' -', name, ':', value);
    console.log('no errors');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
