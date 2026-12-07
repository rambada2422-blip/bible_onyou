const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('fs');
const os = require('node:os'),
  path = require('node:path');
const baseUrl = process.argv[2] || 'http://127.0.0.1:3000/';
const out = process.argv[3];
if (out) fs.mkdirSync(out, { recursive: true });
const store = 'onyou.review.two-photo-album.v1';
// 실제 터치로 진행하고 브라우저 프로세스까지 닫아 저장 경계를 확인한다.
async function test(age, w, h) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'onyou-photo-'));
  async function open() {
    const cx = await chromium.launchPersistentContext(dir, {
      headless: true,
      executablePath: process.env.ONY_BROWSER || undefined,
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
      viewport: { width: w, height: h },
      locale: 'ko-KR',
      args: ['--no-sandbox'],
    });
    const p = cx.pages()[0];
    p.on('pageerror', (err) => {
      throw err;
    });
    await p.goto(baseUrl);
    return [cx, p];
  }
  let [ctx, p] = await open();
  try {
    const act = (name) => p.locator('[data-act="' + name + '"]').tap(),
      spot = (id) => p.locator('[data-id="' + id + '"]').tap(),
      snap = (id) =>
        out
          ? p.screenshot({ path: path.join(out, age + '-' + id + '.png') })
          : Promise.resolve();
    const state = () =>
      p.evaluate((k) => JSON.parse(localStorage.getItem(k)), store);
    const book = async () => (await state()).books[age];
    const record = async () => {
      const b = await book();
      return b.pages[b.active];
    };
    await p.locator('#options').tap();
    await p.locator('[data-tier="' + age + '"]').tap();
    assert.equal(await p.locator('#sound').innerText(), '효과음 켜기');
    await p.locator('#close').tap();
    await p.locator('#view').waitFor();
    await p.waitForTimeout(220);
    await snap('1');
    async function play(id, round) {
      const inverse = round === 1 && age !== 'young';
      if (inverse) await p.locator('[data-place=goshen]').tap();
      await spot(id);
      if (round === 1) await snap('focus');
      await act('shutter');
      if (round === 1) await snap('2');
      assert.equal((await book()).run.photos.length, 1);
      await act('cross');
      const first = (await book()).run.photos[0];
      await spot(id === 'bowl' ? 'cord' : 'bowl');
      assert.equal((await book()).run.focus, null);
      assert.equal((await book()).run.photos[0].url, first.url);
      assert.match(await p.locator('#feedback').innerText(), /첫 사진/);
      await snap('wrong');
      if (round === 1) {
        await ctx.close();
        [ctx, p] = await open();
        assert.equal((await book()).run.photos[0].url, first.url);
      }
      await spot(id);
      await act('shutter');
      const shots = (await book()).run.photos;
      assert.equal(shots.length, 2);
      assert.notEqual(shots[0].url, shots[1].url);
      assert.equal(shots[0].place, inverse ? 'goshen' : 'egypt');
      if (round === 1) await snap('3');
      const loc = p.locator('#slide'),
        rect = await loc.boundingBox();
      const cdp = await ctx.newCDPSession(p);
      const y = rect.y + rect.height / 2,
        at = (f) => ({ x: rect.x + rect.width * f, y });
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [at(0.5)],
      });
      for (const f of [0.57, 0.66, 0.76, 0.86])
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [at(f)],
        });
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      assert((await book()).run.compared);
      await p.locator('[data-mark=wing]').tap();
      const ink = p.locator('.ink-layer');
      await ink.tap({
        position: { x: rect.width * 0.36, y: rect.height * 0.58 },
      });
      if (round === 1) await snap('stamp');
      assert.equal((await book()).run.stamp.place, 'egypt');
      await act('paste');
      if (age === 'older') {
        await act('ref32');
        assert.match(await p.locator('#feedback').innerText(), /다시/);
        await act('ref22');
      } else await act('keep');
      if (round === 3) {
        await p
          .getByRole('heading', { name: '같은 물건을 또 찍었어요' })
          .waitFor();
        await act('original');
      }
      const saved = await record();
      assert.equal(saved.photos.length, 2);
      assert.equal(saved.ref, age === 'older' ? '8:22' : null);
      await ctx.close();
      [ctx, p] = await open();
      assert.deepEqual(await record(), saved);
      assert.equal(await p.locator('#play .print').count(), 2);
      assert.match(
        await p.locator('.family').innerText(),
        /도감 1개 · 부속 조각 1개/,
      );
      assert.equal(await p.locator('#play .print-stamp').count(), 1);
      if (round === 1) await snap('4');
      await act('next');
      await p.getByRole('heading', { name: '두 목장의 기록' }).waitFor();
      await act('record');
      assert.deepEqual(await record(), saved);
      return saved;
    }
    const one = await play('bowl', 1);
    await act('again');
    assert.deepEqual(await record(), one);
    const two = await play('cord', 2);
    assert.notDeepEqual(one.photos, two.photos);
    assert.equal(two.photos[0].id, 'cord');
    assert.deepEqual((await book()).pages.bowl, one);
    assert.equal(Object.keys((await book()).pages).length, 2);
    await p.locator('[data-page=bowl]').tap();
    assert.deepEqual(await record(), one);
    if (age === 'young') {
      await act('again');
      const three = await play('bowl', 3);
      assert.deepEqual(three, one);
    }
    console.log('saved pages', age, Object.keys((await book()).pages));
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    console.log(
      age,
      w,
      h,
      '무음·첫사진 보존·대상 불일치·스와이프·도장·기기 저장·브라우저 재실행·다섯째 연결 시안·다른 대상 재촬영 PASS',
    );
  } finally {
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
(async () => {
  for (const [age, w, h] of [
    ['young', 390, 844],
    ['middle', 360, 740],
    ['older', 320, 568],
  ])
    await test(age, w, h);
})().catch((e) => {
  console.error(e.message.split('base64,')[0].slice(0, 1000));
  process.exit(1);
});
