/* 고센 마을 수첩: 내가 본 장소를 작은 사진으로 남기기 (GPT 최종 품질 검증 P1-4, 12-17).
 * 배포한 한 파일(dist/expedition.html#road-goshen)의 마을 창을 실제 터치로 조작한다.
 *   1. 새 게임 · 11~13세 · 390×844: 문 앞 가족을 살펴보는 순간의 장면이 320×240 사진으로 따로 남는다 (onyou.goshen-village.photos.v1).
 *      수첩(#gs-notes)에 그 장소만 작은 그림 단추로 보이고, 누르면 같은 사진과 살펴볼 때의 첫 줄이 열린다. 다시 살펴봐도 첫 사진을 지킨다.
 *   2. 수레를 나른 뒤 마을 기록 · 8~10세 · 320×568: 본 장소 0·1·2·3곳 저장을 차례로 연다. 본 곳만 열리고,
 *      320에서 그림 단추 세 개가 한 줄에 들어가며, '수첩으로 돌아가기'와 '다음 현장 준비하기'를 눌러 장비 고르기까지 간다.
 *   3. 예전 저장 (사진 열쇠 없음): 이름과 빈 틀만 보이고 사진 없이 열린다. 다음 현장으로 간다.
 *   4. 못 읽는 사진 기록: 새로 살펴봐도 덮어쓰지 않는다 (원래 값 그대로). 수첩은 빈 틀로 열린다.
 *   5. 수레를 밀던 중 지도의 '3D 마을 보기'로 돌아가 수첩을 연다: 사진 칸과 '벽돌 마당에서 수첩 모형을 폈어요.',
 *      사진 창 머리 '『탐험대 이야기』 · 탐험 수첩' (12-17 문구 별도 검증 반영).
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { openOfflineBundle, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/village-notebook'),
  file = path.resolve(process.argv[3] || 'dist/expedition.html');
const VILLAGE = 'onyou.goshen-village.v1',
  PHOTOS = 'onyou.goshen-village.photos.v1',
  ROAD = 'onyou.exodus.road.v1',
  CAMPAIGN = 'onyou.campaign.v1';
const X = (c) => 1.8 * (c - 5),
  Z = (r) => 1.8 * (r - 4),
  R = Math.SQRT1_2;
const START = { x: X(1) + 0.25, z: Z(4) - 0.2 };
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
const age = (tier) => JSON.stringify({ v: 1, tier, sound: false, slots: {} });
const titles = { family: '문 앞의 가족', corner: '집 앞에서 꺾인 길', cloth: '청록 천이 걸린 집' };
// 살펴볼 때의 첫 줄 (village-mission.js seenText와 같은 글)
const firstLine = {
  young: { family: '문 앞에 엄마와 두 아이가 있어요.', corner: '짐을 진 사람이 청록 천이 걸린 집 앞에서 옆길로 돌아가요.', cloth: '이 집에는 청록 천이 걸려 있어요.' },
  middle: { family: '엄마와 두 아이가 문 앞에 서 있어요.' }
};
function probe() {
  window.borderProbe = {};
  Object.defineProperty(window, 'GoshenWorld', {
    configurable: true,
    set(api) {
      Object.defineProperty(window, 'GoshenWorld', {
        value: { ...api, create(canvas, options) {
          const world = api.create(canvas, { ...options, onFrame(frame) { borderProbe.frame = frame; options.onFrame(frame); } });
          borderProbe.world = world;
          return world;
        } }
      });
    }
  });
}
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  const results = [];
  try {
    async function open({ size, seed = {} }) {
      const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1, offline: true, reducedMotion: 'reduce' });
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
    const raw = (p, k) => p.evaluate((name) => localStorage.getItem(name), k);
    const shot = async (p, name) => { await p.waitForTimeout(150); await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 82 }); };
    async function villageFrame(p) {
      await p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 40000 });
      const frame = await (await p.locator('#village-frame').elementHandle()).contentFrame();
      await frame.waitForFunction(() => window.borderProbe && window.borderProbe.frame);
      return frame;
    }
    // 조이스틱 실제 터치 (goshen-village.js와 같은 방법). 화면 오른쪽 = 북동, 아래 = 남동.
    function stickOf(p, frame) {
      let client = null, pressed = false, start = null;
      async function steer(x, y) {
        client ||= await p.context().newCDPSession(p);
        if (!pressed) {
          const r = await frame.locator('#gs-stick').boundingBox();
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
      return { walk, dispose: async () => { await release(); await client?.detach(); } };
    }
    // 수첩 창의 그림 단추
    const stampsOf = (frame) => frame.evaluate(() => [...document.querySelectorAll('#gs-panel .gs-stamp')].map((b) => {
      const img = b.querySelector('img.gs-stamp-photo'), tray = b.parentElement, r = b.getBoundingClientRect();
      return { id: b.dataset.place, label: b.textContent.trim(), src: img ? img.getAttribute('src') : null, empty: !!b.querySelector('span.gs-stamp-photo'),
        box: { l: r.left, t: r.top, r: r.right, b: r.bottom }, row: tray.scrollWidth <= tray.clientWidth + 1 };
    }));
    const decode = (frame, src) => frame.evaluate(async (src) => { const im = new Image(); im.src = src; await im.decode(); return { w: im.naturalWidth, h: im.naturalHeight }; }, src);

    /* 1. 새 게임 · 11~13세 · 390×844: 살펴보는 순간의 사진 */
    let photo = null;
    {
      const { context, p, errors } = await open({ size: { width: 390, height: 844 }, seed: { [CAMPAIGN]: age(1) } });
      const frame = await villageFrame(p);
      assert.equal(await raw(p, PHOTOS), null, '새 게임에는 마을 사진 기록이 없다');
      await frame.locator('#gs-notes').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(await frame.locator('#gs-title').innerText(), '아직 기록이 없어요');
      assert.equal((await stampsOf(frame)).length, 0, '본 곳이 없으면 그림 단추도 없다');
      await frame.getByRole('button', { name: '현장으로', exact: true }).tap();
      const stick = stickOf(p, frame);
      await stick.walk(X(2) - 0.25, Z(4) + 0.25);
      assert.equal(await frame.locator('#gs-action span').innerText(), '문 앞 가족 보기');
      await frame.locator('#gs-action').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(await frame.locator('#gs-title').innerText(), '문 앞의 가족');
      const book = JSON.parse(await raw(p, PHOTOS));
      assert.equal(book.v, 1);
      assert.deepEqual(Object.keys(book).sort(), ['family', 'v'], '살펴본 장소만 사진이 남는다');
      photo = book.family;
      assert.match(photo, /^data:image\/jpeg;base64,/);
      assert(photo.length < 80000, '작은 사진이다 (' + photo.length + '자)');
      assert.deepEqual(await decode(frame, photo), { w: 320, h: 240 }, '4:3 · 가로 320');
      await frame.getByRole('button', { name: '골목으로 걷기', exact: true }).tap();
      await frame.locator('#gs-notes').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(await frame.locator('#gs-title').innerText(), '마을에서 남긴 기록');
      const list = await stampsOf(frame);
      assert.deepEqual(list.map((s) => [s.id, s.label, s.src === photo]), [['family', '문 앞의 가족', true]], '본 장소만 작은 그림 단추로 보인다');
      await shot(p, '01-수첩-본장소-390');
      await frame.locator('#gs-panel .gs-stamp[data-place="family"]').tap();
      assert.equal(await frame.locator('#gs-title').innerText(), '문 앞의 가족');
      assert.equal(await frame.locator('#gs-panel img.gs-photo').getAttribute('src'), photo, '같은 사진이 크게 열린다');
      assert.equal(await frame.locator('#gs-eyebrow').innerText(), '『탐험대 이야기』 · 탐험 수첩', '창작 장면 글이라 탐험대 이야기 표시 (규칙서 12절)');
      assert.match(await frame.locator('.gs-sheet-content').innerText(), new RegExp(firstLine.middle.family));
      await shot(p, '02-수첩-사진열기-390');
      await frame.getByRole('button', { name: '수첩으로 돌아가기', exact: true }).tap();
      assert.equal(await frame.locator('#gs-title').innerText(), '마을에서 남긴 기록');
      await frame.getByRole('button', { name: '현장으로', exact: true }).tap();
      await frame.locator('#gs-panel').waitFor({ state: 'hidden' });
      // 다시 살펴봐도 첫 사진을 지킨다.
      await frame.locator('#gs-action').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(JSON.parse(await raw(p, PHOTOS)).family, photo, '다시 살펴봐도 처음 찍은 사진 그대로다');
      await frame.getByRole('button', { name: '골목으로 걷기', exact: true }).tap();
      await stick.dispose();
      assert.deepEqual(errors, []);
      results.push('새 게임: 문 앞 가족 사진 ' + photo.length + '자 (320×240) · 수첩에 그 장소만 · 같은 사진으로 열림 · 다시 살펴봐도 그대로');
      await context.close();
    }

    /* 2. 수레를 나른 뒤 마을 기록 · 8~10세 · 320×568 · 본 장소 0~3곳 */
    const village = (seen) => JSON.stringify({ v: 1, step: 'puzzle', pos: { x: START.x, z: START.z }, seen: [...seen, 'yard'], at: 1 });
    let roadDone = null;
    {
      // 실제로 수레를 날라 둔 원정 저장을 한 번 만든다 (마을은 모형을 편 뒤라 저절로 열리지 않는다).
      const { context, p, errors } = await open({ size: { width: 320, height: 568 }, seed: { [CAMPAIGN]: age(0), [VILLAGE]: village([]) } });
      await p.waitForTimeout(500);
      assert(await p.locator('#village-shell').isHidden(), '모형을 편 뒤에는 마을이 저절로 열리지 않는다');
      const keyDir = { n: 'ArrowUp', e: 'ArrowRight', s: 'ArrowDown', w: 'ArrowLeft' };
      const walk = async (str) => { for (const d of str) { await p.keyboard.press(keyDir[d]); await p.waitForTimeout(40); } };
      await walk('e');
      await p.locator('#rd-act').click();
      await p.getByRole('button', { name: '손으로 고르게 누르기', exact: true }).click();
      for (let j = 0; j < 3; j++) await p.getByRole('button', { name: '흙을 한 겹 누르기', exact: true }).click();
      await walk('esenwnee');
      roadDone = await raw(p, ROAD);
      assert(JSON.parse(roadDone).s.delivered, '수첩 모형의 수레가 말림터에 닿는다');
      assert.deepEqual(errors, []);
      await context.close();
    }
    const sets = [[], ['family'], ['family', 'corner'], ['family', 'corner', 'cloth']];
    for (const seen of sets) {
      const photos = JSON.stringify(Object.fromEntries([['v', 1], ...seen.map((id) => [id, photo])]));
      const { context, p, errors } = await open({ size: { width: 320, height: 568 }, seed: { [CAMPAIGN]: age(0), [ROAD]: roadDone, [VILLAGE]: village(seen), [PHOTOS]: photos } });
      assert.equal(await p.locator('#rd-act').innerText(), '마을로 돌아가기');
      await p.locator('#rd-act').click();
      const frame = await villageFrame(p);
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(await frame.locator('#gs-title').innerText(), '수첩 모형과 벽돌 마당');
      const text = await frame.locator('.gs-sheet-content').innerText();
      if (seen.length) assert.match(text, new RegExp('마을에서 남긴 기록 ' + seen.length + '개'));
      else assert.doesNotMatch(text, /마을에서 남긴 기록/);
      const list = await stampsOf(frame);
      assert.deepEqual(list.map((s) => s.id), seen, '본 장소만 그림 단추로 보인다 (' + seen.length + '곳)');
      for (const s of list) {
        assert.equal(s.src, photo, s.id + ' 단추에 사진');
        assert.equal(s.label, titles[s.id]);
        assert(s.row, '320에서 그림 단추가 한 줄에 들어간다');
        assert(s.box.l >= 0 && s.box.r <= 320 && s.box.b - s.box.t >= 44, s.id + ' 단추가 화면 안·44px 이상 ' + JSON.stringify(s.box));
      }
      if (seen.length === 3) await shot(p, '03-마을기록-세곳-320');
      for (const id of seen) {
        await frame.locator('#gs-panel .gs-stamp[data-place="' + id + '"]').tap();
        assert.equal(await frame.locator('#gs-title').innerText(), titles[id]);
        assert.equal(await frame.locator('#gs-panel img.gs-photo').getAttribute('src'), photo);
        assert.match(await frame.locator('.gs-sheet-content').innerText(), new RegExp(firstLine.young[id]));
        await frame.getByRole('button', { name: '수첩으로 돌아가기', exact: true }).tap();
        assert.equal(await frame.locator('#gs-title').innerText(), '수첩 모형과 벽돌 마당');
      }
      const next = frame.getByRole('button', { name: '다음 현장 준비하기', exact: true });
      await next.scrollIntoViewIfNeeded();
      const nb = await next.boundingBox();
      assert(nb && nb.y >= 0 && nb.y + nb.height <= 568 + 0.5, '320×568에서 다음 단추가 화면 안 ' + JSON.stringify(nb));
      await next.tap();
      await p.locator('#village-shell').waitFor({ state: 'hidden' });
      await p.locator('#rd-dialog[open]').waitFor();
      assert.equal(JSON.parse(await raw(p, VILLAGE)).step, 'done');
      assert.equal(await raw(p, PHOTOS), photos, '마을 기록을 보고 가도 사진 기록은 그대로다');
      assert.deepEqual(errors, []);
      await context.close();
    }
    results.push('마을 기록 320: 본 장소 0·1·2·3곳 · 본 곳만 열림 · 한 줄 · 다음 현장 → 장비 고르기');

    /* 3. 예전 저장 (사진 열쇠 없음) */
    {
      const { context, p, errors } = await open({ size: { width: 320, height: 568 }, seed: { [CAMPAIGN]: age(0), [ROAD]: roadDone, [VILLAGE]: village(['family', 'corner']) } });
      await p.locator('#rd-act').click();
      const frame = await villageFrame(p);
      await frame.locator('#gs-panel[open]').waitFor();
      const list = await stampsOf(frame);
      assert.deepEqual(list.map((s) => [s.id, s.src, s.empty]), [['family', null, true], ['corner', null, true]], '사진 없는 예전 기록은 빈 틀과 이름');
      await frame.locator('#gs-panel .gs-stamp[data-place="corner"]').tap();
      assert.equal(await frame.locator('#gs-title').innerText(), titles.corner);
      assert.equal(await frame.locator('#gs-panel img.gs-photo').count(), 0, '사진이 없으면 글만 연다');
      await frame.getByRole('button', { name: '수첩으로 돌아가기', exact: true }).tap();
      await frame.getByRole('button', { name: '다음 현장 준비하기', exact: true }).tap();
      await p.locator('#rd-dialog[open]').waitFor();
      assert.equal(await raw(p, PHOTOS), null, '예전 기록을 열어도 사진 기록을 새로 만들지 않는다');
      assert.deepEqual(errors, []);
      results.push('예전 저장: 빈 틀 2개 · 글로 열림 · 장비 고르기');
      await context.close();
    }

    /* 4. 못 읽는 사진 기록은 덮어쓰지 않는다 */
    {
      const broken = '{"v":1,"family":"data:image/jpeg;base64,AAA';
      const { context, p, errors } = await open({ size: { width: 390, height: 844 }, seed: { [CAMPAIGN]: age(1), [PHOTOS]: broken } });
      const frame = await villageFrame(p);
      const stick = stickOf(p, frame);
      await stick.walk(X(2) - 0.25, Z(4) + 0.25);
      await frame.locator('#gs-action').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(await raw(p, PHOTOS), broken, '못 읽는 사진 기록을 덮어쓰지 않는다');
      await frame.getByRole('button', { name: '골목으로 걷기', exact: true }).tap();
      await frame.locator('#gs-notes').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.deepEqual((await stampsOf(frame)).map((s) => [s.id, s.empty]), [['family', true]], '사진 없이 이름과 빈 틀');
      assert.deepEqual(JSON.parse(await raw(p, VILLAGE)).seen, ['family'], '마을 기록은 그대로 이어진다');
      await stick.dispose();
      assert.deepEqual(errors, []);
      results.push('못 읽는 사진 기록: 원래 값 그대로 · 빈 틀로 열림');
      await context.close();
    }
    /* 5. 수레를 밀던 중 지도의 '3D 마을 보기'로 돌아가 수첩 보기 · 8~10세 · 390×844 */
    {
      const seen = JSON.stringify({ v: 1, step: 'puzzle', pos: { x: START.x, z: START.z }, seen: ['family', 'yard'], at: 1 });
      const photos = JSON.stringify({ v: 1, family: photo });
      const { context, p, errors } = await open({ size: { width: 390, height: 844 }, seed: { [CAMPAIGN]: age(0), [VILLAGE]: seen, [PHOTOS]: photos } });
      await p.waitForTimeout(500);
      assert(await p.locator('#village-shell').isHidden(), '모형을 편 뒤에는 수레 지도부터 열린다');
      await p.locator('#rd-village').click();
      const frame = await villageFrame(p);
      await frame.locator('#gs-notes').tap();
      await frame.locator('#gs-panel[open]').waitFor();
      assert.equal(await frame.locator('#gs-title').innerText(), '마을에서 남긴 기록');
      assert.deepEqual((await stampsOf(frame)).map((s) => [s.id, s.src === photo]), [['family', true]], '본 장소의 사진 칸');
      assert.match(await frame.locator('.gs-sheet-content').innerText(), /벽돌 마당에서 수첩 모형을 폈어요\./, '모형을 편 기록은 아이 말투의 한 줄');
      await frame.locator('#gs-panel .gs-stamp[data-place="family"]').tap();
      assert.equal(await frame.locator('#gs-eyebrow').innerText(), '『탐험대 이야기』 · 탐험 수첩');
      assert.match(await frame.locator('.gs-sheet-content').innerText(), new RegExp(firstLine.young.family));
      await frame.getByRole('button', { name: '수첩으로 돌아가기', exact: true }).tap();
      await frame.getByRole('button', { name: '현장으로', exact: true }).tap();
      await frame.locator('#gs-panel').waitFor({ state: 'hidden' });
      assert.equal(await raw(p, PHOTOS), photos, '사진 기록은 그대로다');
      assert.equal(JSON.parse(await raw(p, VILLAGE)).step, 'puzzle', '마을 기록 단계도 그대로다');
      assert.deepEqual(errors, []);
      results.push("수레 중간에 3D 마을: 사진 칸 · '벽돌 마당에서 수첩 모형을 폈어요.' · 탐험대 이야기 표시");
      await context.close();
    }
    console.log(results.join('\n'));
    console.log('고센 마을 수첩 본 장소 사진 · ' + results.length + '건 · no errors');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error('FAIL', error && error.stack ? error.stack : error);
  process.exit(1);
});
