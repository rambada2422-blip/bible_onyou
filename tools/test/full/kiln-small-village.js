/* 320×568 세로의 수레 퍼즐 (GPT 최종 품질 검증 P1-2, 12-17).
 * 고센 마을에서 온 수레 퍼즐은 제목 아래에 '3D 마을 보기'가 한 줄 더 있어, 집 앞에서 벽돌을 싣고 도움을 세 번 누르면
 * '되돌리기'의 아래가 첫 화면 밖으로 나갔다 (GPT: 하단 583.25px). 막힌 아이가 바로 누를 단추라 스크롤 없이 보여야 한다.
 * 세 나이 × 320×568: 수레를 한 번 민 원정(마을을 저절로 열지 않음)에서 작업대 흙 세 겹 → 동쪽 한 칸 → 도움 3.
 *   - 되돌리기·도움·수레 밀기·마을 단추가 모두 화면 안, 높이 44px 이상, 서로와 제목·자리 글·진행 표시에 겹치지 않음
 *   - 가로 넘침 없음, 지도 그림이 화면 안에 보임
 *   - 스크롤 없이 되돌리기를 눌러 한 걸음 되돌아감
 *   - 844×390 가로로 돌렸다 세워도 수레·도움 상태 그대로, 되돌리기 다시 화면 안
 * 그 밖의 화면은 예전 배치 그대로: 360×800·390×844에서 마을 단추는 제목 아래 줄, '#road'(마을 단추 없음)는 320에서도 예전대로.
 * 휴대폰 실기기가 아닌 Chromium 모의 화면이다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { openOfflineBundle } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/kiln-small-village'),
  file = path.resolve(process.argv[3] || 'dist/expedition.html');
const ROAD = 'onyou.exodus.road.v1',
  CAMPAIGN = 'onyou.campaign.v1';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const age = (tier) => JSON.stringify({ v: 1, tier, sound: false, slots: {} });
// 수레를 이미 한 번 민 원정 (goshen-village 5-가와 같은 저장): 마을 창을 저절로 열지 않고 제목 곁에 '3D 마을 보기'만 둔다.
const pushed = () => JSON.stringify({ v: 1, i: 0, gear: null, entries: [], finished: false, undo: [], sound: false,
  s: { x: 3, y: 4, turn: 1, cart: { x: 4, y: 4 }, loaded: false, delivered: false, water: 3, heat: 0, flags: {}, used: {}, notes: [], shots: [], sequence: [], steps: 1, pushes: 1, trail: [[3, 4]] } });
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: GL });
  try {
    async function open({ size, seed, hash = '#road-goshen' }) {
      const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1, offline: true, reducedMotion: 'reduce' });
      const errors = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      context.setDefaultTimeout(20000);
      const p = await openOfflineBundle(context, file, '#seed');
      await p.evaluate((all) => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, seed);
      await Promise.all([p.waitForEvent('load'), p.evaluate((h) => { location.hash = h; }, hash)]);
      await p.locator('#road').waitFor();
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(600);
      return { context, p, errors };
    }
    const road = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), ROAD);
    const box = (p, sel) => p.locator(sel).evaluate((el) => {
      if (el.hidden || !el.getClientRects().length) return null;
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height, w: r.width };
    });
    // 글자가 실제로 차지하는 자리 (제목 글은 오른쪽을 비워 두므로 상자 대신 글자 범위를 본다).
    const ink = (p, sel) => p.locator(sel).evaluate((el) => {
      if (el.hidden || !el.getClientRects().length || !el.textContent.trim()) return null;
      const range = document.createRange(); range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height, w: r.width };
    });
    const overlap = (a, b) => a && b && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
    const inside = (a, view) => a && a.l >= -0.5 && a.t >= -0.5 && a.r <= view.width + 0.5 && a.b <= view.height + 0.5;

    async function layout(p, view, label) {
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(200);
      const parts = {};
      for (const [k, sel] of Object.entries({ undo: '#rd-undo', hint: '#rd-hint', act: '#rd-act', village: '#rd-village', progress: '#rd-progress', frame: '.rd-frame' }))
        parts[k] = await box(p, sel);
      for (const [k, sel] of Object.entries({ title: '#rd-title', place: '#rd-place', model: '#rd-model' })) parts[k] = await ink(p, sel);
      const scroll = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, y: window.scrollY }));
      for (const k of ['undo', 'hint', 'act', 'village']) {
        assert(inside(parts[k], view), `${label}: ${k}가 첫 화면 안 ${JSON.stringify(parts[k])}`);
        assert(parts[k].h >= 43.5, `${label}: ${k} 높이 44px 이상 (${parts[k].h})`);
      }
      for (const [a, b] of [['village', 'title'], ['village', 'place'], ['village', 'model'], ['village', 'progress'], ['village', 'frame'], ['undo', 'hint'], ['undo', 'act'], ['hint', 'act']])
        assert(!overlap(parts[a], parts[b]), `${label}: ${a}와 ${b}가 겹침 ${JSON.stringify([parts[a], parts[b]])}`);
      assert(parts.frame && parts.frame.t < view.height && parts.frame.h > 150, `${label}: 지도 그림이 보임`);
      assert(scroll.w <= view.width, `${label}: 가로 넘침 ${scroll.w}`);
      return parts;
    }

    const summary = [];
    for (const tier of [0, 1, 2]) {
      const view = { width: 320, height: 568 };
      const t = await open({ size: view, seed: { [CAMPAIGN]: age(tier), [ROAD]: pushed() } });
      const p = t.p;
      assert.equal(await p.locator('#village-shell[open]').count(), 0, '수레를 민 원정은 지도에서 이어 간다');
      assert(await p.locator('#rd-village').isVisible(), "제목 곁 '3D 마을 보기'");
      // 작업대 곁: 흙을 세 겹 눌러 벽돌을 싣고, 동쪽으로 한 칸 (집 앞). 그리고 도움 세 번.
      await p.locator('#rd-act').click();
      await p.getByRole('button', { name: '손으로 고르게 누르기', exact: true }).click();
      for (let i = 0; i < 3; i++) await p.getByRole('button', { name: '흙을 한 겹 누르기', exact: true }).click();
      await p.locator('[data-go=e]').click();
      for (let i = 0; i < 3; i++) await p.locator('#rd-hint').click();
      assert.equal(await p.locator('#rd-hint').getAttribute('data-level'), '3', '도움 3단계');
      const loaded = (await road(p)).s;
      assert.equal(loaded.loaded, true, '벽돌을 실음');
      const parts = await layout(p, view, `${tier} 320 도움3`);
      await p.screenshot({ path: path.join(out, `t${tier}-320-도움3.png`) });
      // 스크롤 없이 바로 누른다.
      const before = await p.evaluate(() => window.scrollY);
      await p.locator('#rd-undo').tap();
      await p.waitForTimeout(250);
      assert.equal(before, 0);
      const undone = (await road(p)).s;
      assert.notDeepEqual([undone.x, undone.y, undone.cart], [loaded.x, loaded.y, loaded.cart], '되돌리기로 한 걸음 되돌아감');
      assert.deepEqual([undone.x, undone.y, undone.loaded], [loaded.x - 1, loaded.y, true], '수레 앞 자리로 돌아가고 벽돌은 실린 채');
      // 다시 집 앞으로 가서 도움 3으로, 가로로 돌렸다 세우기.
      await p.locator('[data-go=e]').click();
      for (let i = 0; (await p.locator('#rd-hint').getAttribute('data-level')) !== '3' && i < 4; i++) await p.locator('#rd-hint').click();
      const kept = await road(p);
      await p.setViewportSize({ width: 844, height: 390 });
      await p.waitForTimeout(300);
      assert.deepEqual(await road(p), kept, '가로로 돌려도 원정 기록 그대로');
      assert(inside(await box(p, '#rd-undo'), { width: 844, height: 390 }), '844×390에서도 되돌리기가 첫 화면 안');
      await p.setViewportSize(view);
      await p.waitForTimeout(300);
      assert.deepEqual(await road(p), kept, '다시 세워도 원정 기록 그대로');
      assert.equal(await p.locator('#rd-hint').getAttribute('data-level'), '3');
      await layout(p, view, `${tier} 320 돌린 뒤`);
      assert.deepEqual(t.errors, []);
      summary.push(`${tier}: 되돌리기 아래 ${Math.round(parts.undo.b * 100) / 100}px, 마을 단추 ${Math.round(parts.village.t)}~${Math.round(parts.village.b)}px`);
      await t.context.close();
    }

    // 그 밖의 화면은 예전 배치: 마을 단추가 제목 아래 줄에 있다.
    for (const size of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
      const t = await open({ size, seed: { [CAMPAIGN]: age(0), [ROAD]: pushed() } });
      const v = await box(t.p, '#rd-village'), title = await ink(t.p, '#rd-title');
      assert(v && title && v.t >= title.b - 1, `${size.width}: 마을 단추는 제목 아래 줄 (${JSON.stringify([v, title])})`);
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    // '#road'(마을 단추 없음)는 320에서도 예전대로: 단추가 숨어 있고 제목 오른쪽을 비우지 않는다.
    {
      const t = await open({ size: { width: 320, height: 568 }, seed: { [CAMPAIGN]: age(0) }, hash: '#road' });
      await t.p.getByRole('heading', { name: '해 질 무렵의 일터' }).waitFor();
      assert(await t.p.locator('#rd-village').isHidden());
      assert.equal(await t.p.locator('#rd-title').evaluate((el) => getComputedStyle(el).paddingRight), '0px');
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    console.log(summary.join(' · '));
    console.log('320×568 수레 퍼즐 · 세 나이 집 앞 적재·도움 3에서 되돌리기·도움·수레 밀기·마을 단추가 첫 화면 안 44px, 겹침 없음 · 스크롤 없이 되돌리기 · 가로로 돌렸다 세워도 그대로 · 360·390과 #road는 예전 배치 · no errors');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
