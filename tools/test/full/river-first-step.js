/* 첫째 재앙 강기슭 첫걸음 안내 (크리스마스 최종판, 12-17).
 * 시간표의 금빛 '열 재앙 원정' 단추로 들어가는 첫 3D 현장이 강기슭이다. 고센 마을(GPT 최종 품질 P1-5)과 같은
 * '누른 채 밀기' 안내를 조이스틱 위에 띄우고, 실제로 한 몸길이를 걸으면 거둔다.
 *   1. 새 게임 · 8~10세 · 390×844: 첫 화면부터 실제 단추로 강기슭까지 → 안내가 보이고 화면 안이며 윗줄 단추·목표 글·
 *      '숨기'·'어디로?'와 겹치지 않고 손가락을 가로채지 않는다. 탭만 하면 남는다. 걸으면 사라지고 기록에 walked:true.
 *      다시 열어도 뜨지 않는다.
 *   2. 동작 줄이기 · 11~13세 · 320×568 (강기슭 첫 메뉴에서 나이 고름): 안내가 화면 안·겹침 없음.
 *   3. 예전 기록: walked가 없는 첫 자리 기록은 안내가 뜨고, 본 장소가 있는 기록·다른 나이로 걸어 본 기록은 뜨지 않는다.
 * 그림 현장(WebGL 없음)에는 조이스틱이 없어 안내도 없다 (river-photos.js가 조이스틱이 숨는 것을 본다).
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { joystick } = require('../mobile-stick');

const out = path.resolve(process.argv[2] || 'dist/check/river-first-step');
const KEY = 'bo_riverbank_v1';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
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
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  const summary = [];
  try {
    const origin = await gameOrigin(browser);
    async function context(size, reduced = 'no-preference') {
      const c = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: reduced });
      const errors = [];
      c.on('weberror', (e) => errors.push(e.error().message));
      c.setDefaultTimeout(22000);
      await c.addInitScript(probe);
      return { c, errors };
    }
    async function coach(p) {
      return p.evaluate(() => {
        const c = document.querySelector('#gs-stick .gs-coach');
        const box = (el) => { if (!el || el.hidden || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
        if (!c) return { shown: false };
        return {
          shown: !c.hidden && c.getClientRects().length > 0, text: c.querySelector('.gs-coach-label').textContent,
          aria: c.getAttribute('aria-hidden'), pointer: getComputedStyle(c).pointerEvents,
          knob: box(c.querySelector('.gs-coach-knob')), label: box(c.querySelector('.gs-coach-label')), view: { w: innerWidth, h: innerHeight },
          hud: { back: box(document.querySelector('.gs-back')), tools: box(document.querySelector('.gs-nav-tools')), task: box(document.getElementById('gs-task-box')),
            feedback: box(document.getElementById('gs-feedback')), action: box(document.getElementById('gs-action')), hide: box(document.getElementById('gs-hide')) }
        };
      });
    }
    const apart = (a, b) => !a || !b || a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
    const inside = (a, v) => a.l >= -0.5 && a.t >= -0.5 && a.r <= v.w + 0.5 && a.b <= v.h + 0.5;
    async function placed(p, tag) {
      await p.waitForFunction(() => { const c = document.querySelector('#gs-stick .gs-coach'); return c && !c.hidden; }, null, { timeout: 20000 });
      const c = await coach(p);
      assert.equal(c.text, '누른 채 밀기', tag + ': 안내 글');
      assert.equal(c.aria, 'true', tag + ': 안내 도형은 화면 읽기에서 빠진다');
      assert.equal(c.pointer, 'none', tag + ': 안내가 손가락 입력을 가로채지 않는다');
      for (const part of ['knob', 'label']) {
        assert(c[part] && inside(c[part], c.view), tag + ': 안내 ' + part + '가 화면 안 ' + JSON.stringify(c[part]));
        for (const [name, b] of Object.entries(c.hud)) assert(apart(c[part], b), tag + ': 안내 ' + part + '와 ' + name + '가 겹치지 않는다 ' + JSON.stringify([c[part], b]));
      }
      assert(c.hud.task && c.hud.action, tag + ': 목표 글과 행동 단추가 보인다');
      return c;
    }
    const hidden = (p) => p.waitForFunction(() => { const c = document.querySelector('#gs-stick .gs-coach'); return !c || c.hidden; }, null, { timeout: 15000 });
    const record = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    const at = (p) => p.evaluate(() => ({ x: borderProbe.frame.x, z: borderProbe.frame.z }));

    /* 1. 새 게임 8~10세 390×844, 처음 화면부터 */
    {
      const { c, errors } = await context({ width: 390, height: 844 });
      const p = await c.newPage();
      await p.goto(origin + '/index.html');
      await button(p, '탐험 시작').first().tap();
      await p.locator('.tier').first().tap();
      await button(p, '출발 준비 완료').tap();
      await p.locator('#campaign-open').tap();
      await p.locator('#campaign-continue').tap();
      await p.waitForURL(/mission=riverbank/);
      await p.waitForFunction(() => window.borderProbe.frame);
      await placed(p, '390 8~10세');
      await p.screenshot({ path: path.join(out, '1-강기슭-첫걸음안내-390.jpg'), quality: 82 });
      const start = await at(p);
      // 탭만: 걷지 않으니 안내가 남는다.
      const stick = await joystick(p);
      await stick.steer(0, 0); await p.waitForTimeout(150); await stick.release(); await p.waitForTimeout(500);
      assert((await coach(p)).shown, '탭만 하면 안내가 남는다');
      assert.notEqual((await record(p)).walked, true);
      // 금빛 고리 쪽(강물)으로 걷는다. 한 몸길이를 넘으면 안내가 사라진다.
      const goal = await p.evaluate(() => RiverScenery.goalSpots.river);
      const limit = Date.now() + 20000;
      while ((await coach(p)).shown) {
        assert(Date.now() < limit, '20초 안에 한 몸길이를 걷는다');
        const f = await at(p), dx = goal.x - f.x, dz = goal.z - f.z, len = Math.hypot(dx, dz) || 1;
        await stick.steer(dx / len, dz / len);
        await p.waitForTimeout(90);
      }
      await stick.release();
      const end = await at(p);
      const moved = Math.hypot(end.x - start.x, end.z - start.z);
      assert(moved > 1.2, '실제로 걸었다 ' + moved.toFixed(2));
      await p.waitForTimeout(300);
      assert.equal((await record(p)).walked, true, '첫걸음이 강기슭 기록에 남는다');
      await p.screenshot({ path: path.join(out, '2-한몸길이-걸은뒤-안내없음.jpg'), quality: 82 });
      await stick.dispose();
      await p.reload();
      await p.waitForFunction(() => window.borderProbe.frame);
      await p.waitForTimeout(800);
      assert.equal((await coach(p)).shown, false, '다시 열어도 안내가 뜨지 않는다');
      assert.deepEqual(errors, []);
      summary.push(`1 390 8~10세: 시간표 금빛 단추 → 강기슭에서 '누른 채 밀기', 탭에는 남고 ${moved.toFixed(1)} 걸은 뒤 사라짐, 다시 열어도 없음`);
      await c.close();
    }

    /* 2. 동작 줄이기 11~13세 320×568, 강기슭 첫 메뉴에서 나이 고름 */
    {
      const { c, errors } = await context({ width: 320, height: 568 }, 'reduce');
      const p = await c.newPage();
      await p.goto(origin + '/goshen.html?mission=riverbank');
      await button(p, '11~13세').tap();
      await p.waitForFunction(() => window.borderProbe.frame);
      await placed(p, '320 11~13세 동작 줄이기');
      await p.screenshot({ path: path.join(out, '3-강기슭-첫걸음안내-320-동작줄이기.jpg'), quality: 82 });
      assert.deepEqual(errors, []);
      summary.push('2 320 11~13세 동작 줄이기: 안내가 화면 안, 윗줄·목표·숨기·어디로와 겹치지 않음');
      await c.close();
    }

    /* 3. 예전 기록 */
    {
      const start = await (async () => {
        const { c } = await context({ width: 390, height: 844 });
        const p = await c.newPage();
        await p.goto(origin + '/goshen.html?mission=riverbank');
        const s = await p.evaluate(() => RiverScenery.start);
        await c.close();
        return s;
      })();
      const base = { tier: 'young', seen: [], pos: start, phase: 'field', translated: false, pouch: false, lookout: false, photo: null, reward: null, water: { fish: false, smell: false, shot: null } };
      const cases = [
        ['walked 없는 첫 자리 기록', base, true],
        ['본 장소가 있는 기록', { ...base, seen: ['river'] }, false],
        ['다른 나이로 걸어 본 기록', { ...base, otherTiers: { middle: { ...base, tier: 'middle', walked: true } } }, false]
      ];
      for (const [name, value, expect] of cases) {
        const { c, errors } = await context({ width: 390, height: 844 });
        // 게임 문서에서 한 번만 넣는다 (저장소를 쓸 수 없는 빈 틀 문서는 건너뜀).
        await c.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } } catch (_) {} }, [KEY, JSON.stringify(value)]);
        const p = await c.newPage();
        await p.goto(origin + '/goshen.html?mission=riverbank');
        await p.waitForFunction(() => window.borderProbe.frame);
        await p.waitForTimeout(800);
        if (expect) await placed(p, name);
        else assert.equal((await coach(p)).shown, false, name + ': 안내 없음');
        assert.deepEqual(errors, []);
        summary.push(`3 ${name}: 안내 ${expect ? '보임' : '없음'}`);
        await c.close();
      }
    }
  } finally {
    await browser.close();
  }
  for (const line of summary) console.log(line);
  console.log(`강기슭 첫걸음 안내 · ${summary.length}건 · no errors`);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
