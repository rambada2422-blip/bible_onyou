/* 고침 97 (12-19): 3D 고센 마을 창이 원정 지도를 덮는 동안 뒤의 2D 지도(rd-world)를 다시 그리지 않는다.
 * 고치기 전에는 덮인 지도가 30ms마다 전체를 다시 그려, 같은 마을 장면이 저사양 흉내(CPU 4배 느리게)에서 초당 9~10장이었다.
 * road.js frame()의 한 줄(GPT fde3b94b와 같은 줄)로 같은 조건 초당 30장 안팎이 된다 (측정은 보고서 8-39절, 이 시험은 그림 횟수만 본다).
 * 배포한 한 파일(dist/expedition.html#road-goshen)에서 새 게임이 마을부터 여는 길을 그대로 쓴다.
 *   1. 동작 그대로 · 8~10세 · 390×844: 마을이 'ready'가 된 뒤 1.5초 동안 지도 다시 그리기 0번, 그 동안 마을은 계속 그린다.
 *      마을 안의 '원정 지도로 돌아가기'(아이가 누르는 단추)로 닫으면 곧 지도를 다시 그리고, 지도는 다시 움직인다(1초에 여러 번).
 *   2. 동작 줄이기 · 11~13세 · 320×568: 창이 열린 직후와 덮인 동안 0번. 마을 안 단추로 닫으면 한 번은 다시 그린다
 *      (동작 줄이기에서는 움직임으로 다시 그리지 않으므로 닫을 때의 refresh가 그리게 한다).
 *   3. 마을에서 '수첩 모형 펴기'로 넘어가는 길(마을이 기록에 puzzle을 남기고 보내는 말과 같은 말): 창이 닫히면 지도를 다시 그리고,
 *      수첩 모형 안내가 뜨며, 지도의 수레 퍼즐 이름표(kiln)가 새로 그려진다.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. 실제 휴대폰에서 부드러운지는 휴대폰 확인표로 따로 본다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { openOfflineBundle, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/village-map-pause'),
  file = path.resolve(process.argv[3] || 'dist/expedition.html');
const VILLAGE = 'onyou.goshen-village.v1',
  CAMPAIGN = 'onyou.campaign.v1';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const age = (tier) => JSON.stringify({ v: 1, tier, sound: false, slots: {} });

// 지도 그림 횟수: road-art.js draw()가 그릴 때마다 rd-world의 setTransform을 한 번 부른다.
// 마을 쪽: 월드가 그린 장면 수 (goshen-village.js와 같은 방법).
function probe() {
  window.mapPaints = 0;
  const set = CanvasRenderingContext2D.prototype.setTransform;
  CanvasRenderingContext2D.prototype.setTransform = function (...args) {
    if (this.canvas && this.canvas.id === 'rd-world') window.mapPaints++;
    return set.apply(this, args);
  };
  window.villageFrames = 0;
  Object.defineProperty(window, 'GoshenWorld', {
    configurable: true,
    set(api) {
      Object.defineProperty(window, 'GoshenWorld', {
        value: { ...api, create(canvas, options) { return api.create(canvas, { ...options, onFrame(frame) { window.villageFrames++; options.onFrame(frame); } }); } }
      });
    }
  });
}
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  const results = [];
  try {
    async function open({ size, tier, reduced = 'no-preference' }) {
      const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1, offline: true, reducedMotion: reduced });
      const errors = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      context.setDefaultTimeout(20000);
      await context.addInitScript(probe);
      const p = await openOfflineBundle(context, file, '#seed');
      await p.evaluate((all) => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, { [CAMPAIGN]: age(tier) });
      await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road-goshen'; })]);
      await p.locator('#road').waitFor();
      return { context, p, errors };
    }
    const paints = (p) => p.evaluate(() => window.mapPaints);
    const shot = async (p, name) => { await p.waitForTimeout(150); await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 82 }); };
    async function villageFrame(p, state = 'ready') {
      await p.locator('#village-shell[open][data-state="' + state + '"]').waitFor({ timeout: 40000 });
      return (await p.locator('#village-frame').elementHandle()).contentFrame();
    }
    // 마을 창이 덮은 동안: 지도 그림 횟수와 마을 장면 수를 ms 동안 센다.
    async function covered(p, frame, ms) {
      const m0 = await paints(p), v0 = frame ? await frame.evaluate(() => window.villageFrames) : 0;
      await p.waitForTimeout(ms);
      const m1 = await paints(p), v1 = frame ? await frame.evaluate(() => window.villageFrames) : 0;
      return { map: m1 - m0, village: v1 - v0 };
    }
    // 창이 닫힌 뒤 지도를 다시 그리는지: 닫히기 직전 횟수보다 늘 때까지 (최대 3초).
    async function repaintedAfterClose(p, before) {
      await p.locator('#village-shell').waitFor({ state: 'hidden', timeout: 10000 });
      await p.waitForFunction((n) => window.mapPaints > n, before, { timeout: 3000, polling: 50 });
      return (await paints(p)) - before;
    }

    /* 1. 동작 그대로 · 8~10세 · 390×844 */
    {
      const { context, p, errors } = await open({ size: { width: 390, height: 844 }, tier: 0 });
      const frame = await villageFrame(p);
      await frame.waitForFunction(() => window.villageFrames > 0, null, { timeout: 30000 });
      await p.waitForTimeout(300);
      const c = await covered(p, frame, 1500);
      assert.equal(c.map, 0, '390 8~10세: 마을 창이 덮은 1.5초 동안 지도를 다시 그리지 않는다 (' + c.map + '번)');
      assert(c.village >= 5, '390 8~10세: 그 동안 마을은 계속 그린다 (' + c.village + '장)');
      await shot(p, '01-마을창-덮인-지도-390');
      const before = await paints(p);
      await frame.locator('.gs-back').first().click();
      const after = await repaintedAfterClose(p, before);
      assert(after >= 1, '390 8~10세: 마을 안 단추로 닫으면 지도를 다시 그린다');
      // 동작 그대로인 기기에서는 지도가 다시 움직인다 (덮인 동안만 멈춘다).
      const m0 = await paints(p);
      await p.waitForTimeout(1000);
      const moving = (await paints(p)) - m0;
      assert(moving >= 5, '390 8~10세: 닫은 뒤 1초에 지도를 여러 번 그린다 (' + moving + '번)');
      await shot(p, '02-닫은뒤-지도-390');
      assert.deepEqual(errors, []);
      results.push('390 8~10세 동작 그대로: 덮인 1.5초 지도 0번 · 마을 ' + c.village + '장 · 닫은 뒤 다시 그림 · 1초 ' + moving + '번');
      await context.close();
    }

    /* 2. 동작 줄이기 · 11~13세 · 320×568 */
    {
      const { context, p, errors } = await open({ size: { width: 320, height: 568 }, tier: 1, reduced: 'reduce' });
      await p.locator('#village-shell[open]').waitFor({ timeout: 40000 });
      const early = await covered(p, null, 400);
      assert.equal(early.map, 0, '320 동작 줄이기: 창이 열린 직후에도 지도를 다시 그리지 않는다 (' + early.map + '번)');
      const frame = await villageFrame(p);
      await frame.waitForFunction(() => window.villageFrames > 0, null, { timeout: 30000 });
      const c = await covered(p, frame, 1500);
      assert.equal(c.map, 0, '320 동작 줄이기: 덮인 1.5초 동안 지도 0번 (' + c.map + '번)');
      const before = await paints(p);
      await frame.locator('.gs-back').first().click();
      const after = await repaintedAfterClose(p, before);
      assert(after >= 1, '320 동작 줄이기: 닫으면 한 번은 지도를 다시 그린다 (refresh)');
      await shot(p, '03-동작줄이기-닫은뒤-320');
      assert.deepEqual(errors, []);
      results.push('320 동작 줄이기 11~13세: 열린 직후·덮인 동안 지도 0번 · 마을 ' + c.village + '장 · 닫은 뒤 ' + after + '번 그림');
      await context.close();
    }

    /* 3. 마을 → '수첩 모형 펴기' (마을이 기록에 puzzle을 남기고 보내는 말과 같은 말) */
    {
      const { context, p, errors } = await open({ size: { width: 390, height: 844 }, tier: 0 });
      const frame = await villageFrame(p);
      await frame.waitForFunction(() => window.villageFrames > 0, null, { timeout: 30000 });
      const c = await covered(p, frame, 800);
      assert.equal(c.map, 0, '수첩 모형 길: 덮인 동안 지도 0번 (' + c.map + '번)');
      const tagsBefore = await p.locator('#rd-world').getAttribute('data-tags');
      const before = await paints(p);
      await frame.evaluate((key) => {
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        if (saved && saved.v === 1) { saved.step = 'puzzle'; localStorage.setItem(key, JSON.stringify(saved)); }
        window.parent.postMessage({ type: 'onyou-village', step: 'puzzle' }, '*');
      }, VILLAGE);
      const after = await repaintedAfterClose(p, before);
      assert(after >= 1, '수첩 모형 길: 창이 닫히면 지도를 다시 그린다');
      await p.locator('#rd-toast.up').waitFor({ timeout: 5000 });
      assert.match(await p.locator('#rd-toast').innerText(), /수첩 속 모형/, '수첩 모형 길: 수첩 모형 안내가 뜬다');
      const tags = await p.locator('#rd-world').getAttribute('data-tags');
      assert(tags && tags !== 'null' && tags.length > 2, '수첩 모형 길: 지도의 수레 퍼즐 이름표가 그려져 있다 ' + tags);
      await shot(p, '04-수첩모형-지도-390');
      assert.deepEqual(errors, []);
      results.push('수첩 모형 길 390 8~10세: 덮인 동안 0번 · 닫은 뒤 다시 그림 · 수첩 모형 안내 · 이름표 ' + (tagsBefore === tags ? '같음' : '새로 그림'));
      await context.close();
    }

    console.log(results.join('\n'));
    console.log('마을 창 뒤 지도 멈춤 (고침 97) · ' + results.length + '건 · no errors');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
