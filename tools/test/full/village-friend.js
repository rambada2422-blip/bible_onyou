/* 고센 마을의 고른 친구와 앞장선 휴 (GPT 최종 품질 검증 P2-1, 12-17).
 * 배포한 한 파일(dist/expedition.html#road-goshen)의 마을 창을 연다. 2D 처음 화면에서 고른 친구는 같은 기기의 'bo_demo_v1'에 있다.
 *   1. 새 프로필 셋: 8~10세 최온 · 11~13세 온우(기본이 아닌 친구) · 14~19세 휴. 안내 상자 앞에 고른 친구의 초상(2D와 같은 그림)이 뜬다.
 *      들어온 순간에는 '누른 채 밀기' 첫걸음 안내만 있고, 조이스틱으로 실제로 첫걸음을 떼는 순간 한 번
 *      '휴가 앞장서요. 내가 고른 ○○도 함께 걸어요.'(휴를 고르면 '최온과 온우가 뒤따라요.')가 뜬 뒤 6.5초쯤 지나 사라진다 (별도 검증 12-17).
 *      장소 이름은 예전 그대로 '고센 마을'. 초상은 꾸밈이라 화면 읽기에서 빠진다(alt ""). 2D 기록은 읽기만 한다.
 *   2. 320×568: 초상과 목표 글이 화면 안이고 윗줄 단추와 겹치지 않는다.
 *   3. 이미 걸어 본(첫걸음 안내가 없는) 마을 기록: 들어오자마자 알린다. 이미 한 곳을 본 기록: 초상만 있고 알림은 다시 뜨지 않는다.
 *   4. 원정 나이와 2D 나이가 다르거나 2D 기록이 없으면: 초상도 알림도 없다 (예전과 같음). */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { openOfflineBundle, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/village-friend'),
  file = path.resolve(process.argv[3] || 'dist/expedition.html');
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const TIER_ID = ['t1', 't2', 't3'];
const campaign = (tier) => JSON.stringify({ v: 1, tier, sound: false, slots: {} });
const profile = (tierId, char) => JSON.stringify({ v: 1, tier: tierId, char, done: {}, cards: [], notes: {}, routed: false });
const leadFor = (id) => id === 'hyu' ? '휴가 앞장서요. 최온과 온우가 뒤따라요.' : '휴가 앞장서요. 내가 고른 ' + { choeon: '최온', onwoo: '온우' }[id] + '도 함께 걸어요.';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  const lines = [];
  try {
    async function open({ size, seed }) {
      const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1, offline: true });
      const errors = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      context.setDefaultTimeout(20000);
      const p = await openOfflineBundle(context, file, '#seed');
      await p.evaluate((all) => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, seed);
      await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road-goshen'; })]);
      await p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 40000 });
      const frame = await (await p.locator('#village-frame').elementHandle()).contentFrame();
      await frame.locator('#gs-field:not([hidden])').waitFor();
      await frame.locator('#gs-task-box:not([hidden])').waitFor();
      return { context, p, frame, errors };
    }
    async function hud(frame) {
      return frame.evaluate(() => {
        const box = (el) => { if (!el || el.hidden || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
        const face = document.getElementById('gs-me');
        return {
          face: face && !face.hidden ? { friend: face.dataset.friend, src: face.getAttribute('src') || '', alt: face.getAttribute('alt'), loaded: face.complete && face.naturalWidth > 0, box: box(face) } : null,
          actor: document.getElementById('gs-actor').textContent,
          feedback: document.getElementById('gs-feedback').hidden ? '' : document.getElementById('gs-feedback').textContent,
          coach: (() => { const c = document.querySelector('#gs-stick .gs-coach'); return !!c && !c.hidden && c.getClientRects().length > 0; })(),
          task: box(document.getElementById('gs-task-box')), text: box(document.getElementById('gs-task')),
          back: box(document.querySelector('.gs-back')), tools: box(document.querySelector('.gs-nav-tools')),
          view: { w: innerWidth, h: innerHeight }
        };
      });
    }
    const apart = (a, b) => !a || !b || a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
    const inside = (a, v) => a.l >= -0.5 && a.t >= -0.5 && a.r <= v.w + 0.5 && a.b <= v.h + 0.5;
    const svgOf = (src) => src.startsWith('data:image/svg+xml;base64,') ? Buffer.from(src.slice(26), 'base64').toString('utf8') : '';

    // 1·2. 새 프로필 셋 (390·390·320).
    const cases = [
      { name: '390-8~10세-최온', tier: 0, char: 'choeon', size: { width: 390, height: 844 } },
      { name: '390-11~13세-온우', tier: 1, char: 'onwoo', size: { width: 390, height: 844 } },
      { name: '320-14~19세-휴', tier: 2, char: 'hyu', size: { width: 320, height: 568 } }
    ];
    for (const c of cases) {
      const seed = { 'onyou.campaign.v1': campaign(c.tier), bo_demo_v1: profile(TIER_ID[c.tier], c.char) };
      const { context, p, frame, errors } = await open({ size: c.size, seed });
      try {
        await frame.waitForFunction(() => { const f = document.getElementById('gs-me'); return f && !f.hidden && f.complete && f.naturalWidth > 0; });
        const h = await hud(frame);
        assert(h.face, c.name + ': 고른 친구의 초상이 보인다');
        assert.equal(h.face.friend, c.char);
        assert(h.face.loaded, c.name + ': 초상 그림이 실제로 그려진다');
        assert(svgOf(h.face.src).includes(c.char + '-av-clip'), c.name + ': 2D 처음 화면과 같은 ' + c.char + ' 초상 그림');
        assert.equal(h.face.alt, '', '초상은 꾸밈 그림이라 화면 읽기에서 빠진다');
        assert.equal(h.actor, '고센 마을', '장소 이름은 그대로');
        assert.equal(h.feedback, '', c.name + ': 들어온 순간에는 첫걸음 안내와 겹치지 않게 알림이 없다');
        assert(h.coach, c.name + ': 새 게임은 첫걸음 안내가 보인다');
        // 조이스틱을 오른쪽 아래(입구 골목 동쪽)로 밀어 실제로 걷는다. 첫걸음 안내가 사라지는 순간 알림이 뜬다.
        let walkedHud = null;
        {
          const client = await p.context().newCDPSession(p);
          const r = await frame.locator('#gs-stick').boundingBox(), m = { x: r.x + r.width / 2, y: r.y + r.height / 2 }, reach = r.width * 0.43;
          await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: m.x, y: m.y, id: 1 }] });
          await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: m.x + 0.71 * reach, y: m.y + 0.71 * reach, id: 1 }] });
          const limit = Date.now() + 10000;
          for (;;) {
            await p.waitForTimeout(60);
            const now = await hud(frame);
            if (!now.coach) { walkedHud = now; break; }
            assert(Date.now() < limit, c.name + ': 걸었는데 첫걸음 안내가 남는다');
          }
          await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await client.detach();
        }
        assert.equal(walkedHud.feedback, leadFor(c.char), c.name + ': 첫걸음을 뗀 순간 앞장선 휴와 고른 친구를 알린다');
        assert(h.face.box && h.task && h.face.box.l >= h.task.l && h.face.box.r <= h.task.r && h.face.box.t >= h.task.t - 0.5 && h.face.box.b <= h.task.b + 0.5, '초상이 안내 상자 안');
        assert(h.face.box.r - h.face.box.l >= 20, '초상이 알아볼 만한 크기 ' + JSON.stringify(h.face.box));
        for (const part of ['task', 'text']) {
          assert(inside(h[part], h.view), c.name + ': ' + part + ' 화면 안 ' + JSON.stringify(h[part]));
          assert(apart(h[part], h.back) && apart(h[part], h.tools), c.name + ': ' + part + '가 윗줄 단추와 겹치지 않는다');
        }
        await p.screenshot({ path: path.join(out, c.name + '.jpg'), quality: 82 });
        // 알림은 한 번 잠깐: 7초 뒤에는 없다. 초상은 남는다.
        await frame.waitForFunction(() => document.getElementById('gs-feedback').hidden, null, { timeout: 12000 });
        const later = await hud(frame);
        assert(later.face && later.face.friend === c.char, '알림이 사라져도 초상은 남는다');
        assert.equal(await p.evaluate(() => localStorage.getItem('bo_demo_v1')), seed.bo_demo_v1, '2D 기록은 읽기만 한다');
        assert.deepEqual(errors, []);
        lines.push(c.name + ': 초상 ' + c.char + ' · 첫걸음에 ' + walkedHud.feedback);
      } finally { await context.close(); }
    }

    // 3. 이미 걸어 본 마을 기록 (첫걸음 안내 없음, 아직 본 곳 없음): 들어오자마자 알린다.
    {
      const seed = {
        'onyou.campaign.v1': campaign(1), bo_demo_v1: profile('t2', 'choeon'),
        'onyou.goshen-village.v1': JSON.stringify({ v: 1, step: 'explore', pos: null, seen: [], at: Date.now(), walked: true })
      };
      const { context, p, frame, errors } = await open({ size: { width: 390, height: 844 }, seed });
      try {
        await frame.waitForFunction(() => { const f = document.getElementById('gs-me'); return f && !f.hidden; });
        await frame.waitForFunction(() => !document.getElementById('gs-feedback').hidden, null, { timeout: 5000 });
        const h = await hud(frame);
        assert.equal(h.face.friend, 'choeon');
        assert(!h.coach, '이미 걸어 본 기록에는 첫걸음 안내가 없다');
        assert.equal(h.feedback, leadFor('choeon'), '이미 걸어 본 기록은 들어오자마자 알린다');
        assert.equal(await p.evaluate(() => localStorage.getItem('bo_demo_v1')), seed.bo_demo_v1);
        assert.deepEqual(errors, []);
        lines.push('이미 걸어 본 기록: 들어오자마자 ' + h.feedback);
      } finally { await context.close(); }
    }

    // 4. 이미 한 곳을 본 마을 기록: 초상은 있고 알림은 다시 뜨지 않는다.
    {
      const seed = {
        'onyou.campaign.v1': campaign(0), bo_demo_v1: profile('t1', 'onwoo'),
        'onyou.goshen-village.v1': JSON.stringify({ v: 1, step: 'explore', pos: null, seen: ['family'], at: Date.now(), walked: true })
      };
      const { context, frame, errors } = await open({ size: { width: 390, height: 844 }, seed });
      try {
        await frame.waitForFunction(() => { const f = document.getElementById('gs-me'); return f && !f.hidden; });
        await frame.waitForTimeout(600);
        const h = await hud(frame);
        assert.equal(h.face.friend, 'onwoo');
        assert.equal(h.feedback, '', '본 장소가 있는 기록에서는 알림을 다시 띄우지 않는다');
        assert.deepEqual(errors, []);
        lines.push('본 장소가 있는 기록: 초상만 · 알림 없음');
      } finally { await context.close(); }
    }

    // 5. 나이가 다른 2D 기록, 2D 기록 없음: 예전과 같이 초상·알림 없음.
    for (const [name, seed] of [
      ['나이가 다른 2D 기록', { 'onyou.campaign.v1': campaign(0), bo_demo_v1: profile('t2', 'hyu') }],
      ['2D 기록 없음', { 'onyou.campaign.v1': campaign(1) }],
      ['읽지 못하는 2D 기록', { 'onyou.campaign.v1': campaign(1), bo_demo_v1: '{깨진' }]
    ]) {
      const { context, p, frame, errors } = await open({ size: { width: 390, height: 844 }, seed });
      try {
        await frame.waitForTimeout(800);
        const h = await hud(frame);
        assert.equal(h.face, null, name + ': 초상 없음');
        assert.equal(h.feedback, '', name + ': 알림 없음');
        assert.equal(h.actor, '고센 마을');
        if (seed.bo_demo_v1) assert.equal(await p.evaluate(() => localStorage.getItem('bo_demo_v1')), seed.bo_demo_v1, name + ': 2D 기록을 고치지 않는다');
        assert.deepEqual(errors, []);
        lines.push(name + ': 초상·알림 없음 (예전과 같음)');
      } finally { await context.close(); }
    }
    console.log(lines.join('\n'));
    console.log('고센 마을 고른 친구와 앞장선 휴 · ' + lines.length + '건 · no errors');
  } finally { await browser.close(); }
})().catch((error) => { console.error('FAIL', error); process.exitCode = 1; });
