/* 첫째 재앙 강기슭 · 기록을 마친 뒤 다음 곳으로 (크리스마스 최종판, 12-17).
 * 아이 흉내 점검에서 글을 읽지 않는 아이는 강물 기록을 마친 뒤에도 같은 자리에서 빛나는 '강물 바라보기'만 다시 눌러
 * 같은 이야기를 되풀이했다. 이제
 *   - 처음 기록한 장소의 창을 닫으면 다음에 갈 곳을 2초 화살표로 짚는다 (다음 할 일이 같은 자리면 짚지 않는다).
 *   - 이미 기록했고 지금 갈 곳이 아닌 장소에서는 단추 이름은 그대로(다시 읽기 가능) 두고 빛내지 않는다 (data-near=false).
 *   - 지금 갈 곳(처음 두 장소, 강기슭 사진, 다시 짚어 보기, 통역 전의 토기장이)은 그대로 빛난다.
 *   1. 새 게임 8~10세 390×844: 강물 → 화살표 → 강물 단추 빛 없음·다시 읽기 → 파낸 땅 → 화살표 없음·사진 단추 빛남
 *      → 사진 짚기 창: '현장에서 다시 찍기'는 강조 단추가 아님, 구덩이 밖을 두 번 짚으면 구덩이 가운데에 금빛 원
 *        (사진은 움직이지 않고 원은 손가락을 가로채지 않음) → 가족 카드('그 뒤 바로의 반응'만 진함) → 다음 창('나일강 부두로'
 *        또는 '둘째 재앙으로'만 진함) → '두 장소 다시 걷기'에서 강물이 다시 빛남
 *   2. 넣어 둔 기록: 11~13세 토기장이 통역 뒤(빛 없음)·전(빛남), 8~10세 기록한 강물에서 다시 열기(빛 없음)
 *      (사진 없는 '다시 짚어 보기' 기록은 불러올 때 'field'로 돌아가므로 1에서 실제로 거친다)
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { joystick, walkTo } = require('../mobile-stick');
const { recordFocus } = require('../goshen-focus');

const out = path.resolve(process.argv[2] || 'dist/check/river-next-place');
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
    async function context(seed) {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
      const errors = [];
      c.on('weberror', (e) => errors.push(e.error().message));
      c.setDefaultTimeout(22000);
      await c.addInitScript(probe);
      if (seed) await c.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } } catch (_) {} }, [KEY, JSON.stringify(seed)]);
      return { c, errors };
    }
    const frame = (p) => p.evaluate(() => borderProbe.frame);
    const action = (p) => p.evaluate(() => { const a = document.getElementById('gs-action'); return { label: a.innerText.trim(), near: a.getAttribute('data-near') }; });
    const followRing = async (p, stick, place) => {
      const spot = await p.evaluate((id) => RiverScenery.goalSpots[id], place);
      return walkTo(p, stick, spot.x, spot.z, 0.4, place);
    };
    const pointingSoon = (p, ms) => p.waitForFunction(() => borderProbe.frame && borderProbe.frame.pointing, null, { timeout: ms });
    async function noPointing(p, ms, tag) {
      const end = Date.now() + ms;
      while (Date.now() < end) { assert.equal((await frame(p)).pointing, false, tag + ': 화살표가 뜨지 않아야 한다'); await p.waitForTimeout(100); }
    }

    /* 1. 새 게임 8~10세 */
    {
      const { c, errors } = await context(null);
      const p = await c.newPage();
      await p.goto(origin + '/goshen.html?mission=riverbank');
      await button(p, '8~10세').tap();
      await p.waitForFunction(() => window.borderProbe.frame && borderProbe.frame.goals === 2);
      const stick = await joystick(p);
      await followRing(p, stick, 'river');
      assert.deepEqual(await action(p), { label: '강물 바라보기', near: 'true' }, '처음 강물: 빛나는 단추');
      await p.locator('#gs-action').tap();
      await p.getByRole('heading', { name: '관측틀로 강물 보기' }).waitFor();
      await recordFocus(p);
      await p.getByRole('heading', { name: '피로 변한 나일강' }).waitFor();
      await button(p, '다시 걷기').tap();
      const closed = Date.now();
      await pointingSoon(p, 1500);
      const after = Date.now() - closed;
      assert.equal((await frame(p)).goals, 1, '다음 곳은 파낸 땅 하나');
      await p.screenshot({ path: path.join(out, '1-강물기록뒤-다음곳-화살표.jpg'), quality: 82 });
      await p.waitForFunction(() => !borderProbe.frame.pointing, null, { timeout: 4000 });
      const lasted = (Date.now() - closed) / 1000;
      assert(lasted >= 1.6 && lasted <= 4, '화살표는 약 2초 · ' + lasted.toFixed(1));
      assert.deepEqual(await action(p), { label: '강물 바라보기', near: 'false' }, '기록한 강물 곁: 이름은 남고 빛은 없다');
      await p.screenshot({ path: path.join(out, '2-기록한강물-단추빛없음.jpg'), quality: 82 });
      // 다시 읽기는 된다. 이미 기록한 곳이라 닫아도 화살표를 다시 띄우지 않는다.
      await p.locator('#gs-action').tap();
      await p.getByRole('heading', { name: '피로 변한 나일강' }).waitFor();
      await button(p, '다시 걷기').tap();
      await noPointing(p, 1200, '다시 읽은 뒤');
      // 파낸 땅: 빛나고, 기록 뒤 다음 할 일(사진)이 같은 자리라 화살표 없이 사진 단추가 빛난다.
      await followRing(p, stick, 'bank');
      assert.deepEqual(await action(p), { label: '파낸 땅 살피기', near: 'true' }, '처음 파낸 땅: 빛나는 단추');
      await p.locator('#gs-action').tap();
      await p.getByRole('heading', { name: '관측틀로 파낸 땅 보기' }).waitFor();
      await recordFocus(p);
      await p.getByRole('heading', { name: '물을 구하는 강기슭' }).waitFor();
      await button(p, '다시 걷기').tap();
      await noPointing(p, 1200, '사진이 같은 자리');
      assert.deepEqual(await action(p), { label: '강기슭 사진 찍기', near: 'true' }, '사진 단추는 빛난다');
      const s = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
      assert.deepEqual(s.seen, ['river', 'bank']);
      // 사진 → 가족 카드 → '두 장소 다시 걷기': 다시 짚어 보는 동안에는 기록한 두 곳이 지금 갈 곳이라 다시 빛난다.
      await p.locator('#gs-action').tap();
      const shot = (await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)).photo;
      const pick = button(p, '내 사진에서 사람들이 판 땅 짚기');
      await pick.waitFor();
      await p.waitForFunction(() => { const i = document.querySelector('.gs-pick-photo img'); return i && i.complete && i.naturalWidth > 0; });
      const cx = shot.outline.reduce((a, v) => a + v[0], 0) / shot.outline.length, cy = shot.outline.reduce((a, v) => a + v[1], 0) / shot.outline.length;
      // 사진 짚기 창에서는 사진이 할 일이라 '현장에서 다시 찍기'를 진한 강조 단추로 만들지 않는다.
      assert.notEqual(await button(p, '현장에서 다시 찍기').getAttribute('class'), 'primary', "사진 짚기 창의 '현장에서 다시 찍기'는 강조 단추가 아니다");
      await p.screenshot({ path: path.join(out, '3-사진짚기-다시찍기-강조없음.jpg'), quality: 82 });
      // 구덩이 밖(사진 모서리)을 두 번 짚으면 두 번째에 구덩이 가운데에 금빛 원이 뜬다. 원은 손가락을 가로채지 않는다.
      const inside = (poly, x, y) => { let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit; } return hit; };
      const away = [[0.06, 0.08], [0.94, 0.08], [0.06, 0.92], [0.94, 0.92]].find(([x, y]) => !inside(shot.outline, x, y));
      assert(away, '사진 모서리 가운데 구덩이 밖인 곳이 있다');
      const r = await pick.boundingBox();
      await pick.tap({ position: { x: r.width * away[0], y: r.height * away[1] } });
      await p.locator('.gs-pick-photo + [role=status]').filter({ hasText: /다시 살펴봐요/ }).waitFor();
      assert.equal(await p.locator('.gs-pick-guide').count(), 0, '한 번 빗나가면 아직 원이 없다');
      await pick.tap({ position: { x: r.width * away[0], y: r.height * away[1] } });
      await p.locator('.gs-pick-guide').waitFor({ timeout: 3000 });
      const g = await p.locator('.gs-pick-guide').evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, pe: getComputedStyle(el).pointerEvents, hidden: el.getAttribute('aria-hidden') }; });
      const r2 = await pick.boundingBox();
      assert(Math.abs(r2.x - r.x) < 0.5 && Math.abs(r2.y - r.y) < 0.5 && Math.abs(r2.width - r.width) < 0.5, '원이 떠도 사진이 움직이지 않는다');
      const gx = r.x + r.width * cx, gy = r.y + r.height * cy;
      assert(Math.hypot(g.x - gx, g.y - gy) < 6, '금빛 원은 구덩이 가운데 ' + JSON.stringify({ g, gx, gy }));
      assert.equal(g.pe, 'none'); assert.equal(g.hidden, 'true');
      await p.screenshot({ path: path.join(out, '4-두번빗나간뒤-금빛원.jpg'), quality: 82 });
      await pick.tap({ position: { x: r.width * cx, y: r.height * cy } });
      await p.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
      // 가족 카드와 그다음 창: 같은 모양 단추 가운데 앞으로 가는 단추 하나만 진하다.
      const strong = () => p.evaluate(() => [...document.querySelectorAll('#gs-panel .gs-choices button.primary')].map((b) => b.textContent.trim()));
      assert.deepEqual(await strong(), ['그 뒤 바로의 반응'], '가족 카드에서는 이야기의 다음만 진하다');
      await p.screenshot({ path: path.join(out, '5-가족카드-다음단추.jpg'), quality: 82 });
      await button(p, '그 뒤 바로의 반응').tap();
      await p.getByRole('heading', { name: '왕궁으로 돌아간 바로' }).waitFor();
      const onward = await strong();
      assert(onward.length === 1 && /^(나일강 부두로|둘째 재앙으로)$/.test(onward[0]), '다음 창에서는 다음 장소만 진하다 ' + JSON.stringify(onward));
      await p.screenshot({ path: path.join(out, '6-다음창-다음장소단추.jpg'), quality: 82 });
      await button(p, '두 장소 다시 걷기').tap();
      await p.waitForFunction(() => borderProbe.frame && borderProbe.frame.goals === 2);
      await followRing(p, stick, 'river');
      assert.deepEqual(await action(p), { label: '강물 바라보기', near: 'true' }, '다시 짚어 보기의 강물: 빛난다');
      await stick.dispose();
      assert.deepEqual(errors, []);
      summary.push(`1 390 8~10세: 강물 기록 뒤 ${(after / 1000).toFixed(1)}초에 다음 곳 화살표 ${lasted.toFixed(1)}초, 기록한 강물 단추는 빛 없음·다시 읽기 됨, 파낸 땅 뒤 사진 단추 빛남, 사진 짚기 창 '다시 찍기' 강조 없음·두 번 빗나가면 구덩이에 금빛 원, 가족 카드·다음 창은 앞으로 가는 단추만 진함, 다시 짚어 보기의 강물은 다시 빛남`);
      await c.close();
    }

    /* 2. 넣어 둔 기록 */
    {
      const spots = await (async () => {
        const { c } = await context(null);
        const p = await c.newPage();
        await p.goto(origin + '/goshen.html?mission=riverbank');
        const s = await p.evaluate(() => ({ ...RiverScenery.goalSpots }));
        await c.close();
        return s;
      })();
      const base = { tier: 'young', seen: [], phase: 'field', translated: false, pouch: false, lookout: false, photo: null, reward: null, water: { fish: false, smell: false, shot: null }, walked: true };
      const at = (spot) => ({ x: spot.x, z: spot.z });
      const cases = [
        ['11~13세 통역 뒤 토기장이', { ...base, tier: 'middle', seen: ['river', 'bank'], translated: true, pos: at(spots.potter) }, 'potter', '토기장이의 손짓 보기', 'false'],
        ['11~13세 통역 전 토기장이', { ...base, tier: 'middle', seen: ['river', 'bank'], translated: false, pos: at(spots.potter) }, 'potter', '토기장이의 손짓 보기', 'true'],
        ['8~10세 기록한 강물 (다시 열기)', { ...base, seen: ['river'], pos: at(spots.river) }, 'river', '강물 바라보기', 'false']
      ];
      for (const [name, value, place, label, near] of cases) {
        const { c, errors } = await context(value);
        const p = await c.newPage();
        await p.goto(origin + '/goshen.html?mission=riverbank');
        await p.waitForFunction((id) => window.borderProbe.frame && borderProbe.frame.near === id, place);
        await p.waitForTimeout(300);
        assert.deepEqual(await action(p), { label, near }, name);
        assert.deepEqual(errors, []);
        summary.push(`2 ${name}: '${label}' ${near === 'true' ? '빛남' : '빛 없음'}`);
        await c.close();
      }
    }
  } finally {
    await browser.close();
  }
  for (const line of summary) console.log(line);
  console.log(`강기슭 기록 뒤 다음 곳 · ${summary.length}건 · no errors`);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
