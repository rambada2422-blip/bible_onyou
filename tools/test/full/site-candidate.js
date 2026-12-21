/* 전달 후보 사이트 묶음 확인 (크리스마스 최종판 F03-6, 12-17).
 *   node tools/test/full/site-candidate.js [사이트 묶음 폴더] [결과 폴더]
 *   (묶음 폴더를 주지 않으면 dist/site-path.txt가 가리키는 마지막 묶음. 묶음은 node tools/build-site.js로 만든다.)
 * 배포할 때와 같은 경로(/bible_onyou/)·압축으로 정적 서버에 올려, 아이가 처음 여는 길을 실제 단추로 따라간다.
 *   0. 묶음 목록(manifest.json)의 파일이 모두 있고 내용 해시가 같으며, 목록 밖의 파일이 없다.
 *   1. 첫 주소 → 본편 첫 화면 '탐험 시작' → 8~10세 → 휴(둘째 친구) → '출발 준비 완료' → 시간표.
 *   2. 시간표 '3D 고센 마을 걸어 보기' → 원정 '#road-goshen' → 3D 마을이 그려지고, 할 일 상자 앞 초상이 고른 친구 그림으로
 *      실제로 읽힌다 (묶음에서는 그림이 media/ 파일이라 길이 맞는지 본다) → 조이스틱으로 첫걸음 → 마을의 '원정 지도로 돌아가기' → 수레 지도.
 *   3. 같은 기록으로 새 창에서 첫 주소를 다시 열어 '이어서 탐험하기'가 보일 때까지 (GPT 1553fafb 측정과 같은 뜻).
 *   3-2. 새 아이의 기기: 시간표의 금빛 '열 재앙 원정' → 첫째 재앙 강기슭 3D → 조이스틱 위 '누른 채 밀기' → 걸으면 사라지고 기록에 남는다.
 *   4. 다른 입구 문서(preview3d·nile·river-quay·kiln-lookout·goshen)를 바로 열어도 오류가 없다.
 *   모든 단계에서 페이지 오류 0, 실패한 요청 0, 묶음 밖(다른 서버)으로 나가는 요청 0. 시간은 이 PC의 참고값이다 (통신·CPU를 늦추지 않음, 저사양은 low-spec.js).
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이고, 실제 GitHub Pages에 올린 것도 아니다. */
'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict'),
  { createHash } = require('node:crypto');
const { chromium } = require('playwright');
const { serve } = require('../third/site-server');
const { proxy } = require('../game-server');
const { joystick } = require('../mobile-stick');

const root = path.resolve(__dirname, '../../..');
const site = path.resolve(process.argv[2] || path.join(root, 'dist', fs.readFileSync(path.join(root, 'dist/site-path.txt'), 'utf8').trim()));
const out = path.resolve(process.argv[3] || path.join(root, 'dist/check/site-candidate'));
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
fs.mkdirSync(out, { recursive: true });
const sha = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const summary = [];

async function check3dPortraits(page) {
  const ids = ['choeon', 'hyu', 'onwoo'];
  const expected = ids.map(id => 'data:image/webp;base64,' +
    fs.readFileSync(path.join(root, 'web/assets/char/nile-1213', id + '-avatar.webp')).toString('base64'));
  const portraits = page.locator('.setup3 .char img.avatar');
  await portraits.first().waitFor();
  assert.equal(await portraits.count(), ids.length, '3D 선택 화면의 세 친구');
  const matches = await portraits.evaluateAll(async (images, sources) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    function pixels(image) {
      ctx.clearRect(0, 0, 64, 64);
      ctx.drawImage(image, 0, 0, 64, 64);
      return ctx.getImageData(0, 0, 64, 64).data;
    }
    return Promise.all(images.map(async (image, i) => {
      const original = new Image();
      original.src = sources[i];
      await Promise.all([image.decode(), original.decode()]);
      const target = pixels(original), actual = pixels(image);
      return actual.some((value, j) => j % 4 === 3 && value > 0) &&
        actual.every((value, j) => value === target[j]);
    }));
  }, expected);
  assert.deepEqual(matches, [true, true, true], '3D 선택 화면에 최온·휴·온우의 실제 원화 픽셀이 보인다');
}

/* 0. 묶음 목록 */
{
  const index = JSON.parse(fs.readFileSync(path.join(site, 'manifest.json'), 'utf8'));
  assert.equal(index.format, 1);
  const listed = new Set(index.files.map((f) => f.file));
  for (const f of index.files) {
    const file = path.join(site, f.file);
    assert(fs.existsSync(file), '목록의 파일이 있음 ' + f.file);
    assert.equal(fs.statSync(file).size, f.bytes, '크기 ' + f.file);
    assert.equal(sha(file), f.sha256, '내용 해시 ' + f.file);
  }
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? walk(path.join(dir, d.name)) : [path.relative(site, path.join(dir, d.name))]);
  const extra = walk(site).filter((f) => f !== 'manifest.json' && !listed.has(f));
  assert.deepEqual(extra, [], '목록 밖의 파일 없음');
  for (const page of ['index.html', 'preview.html', 'expedition.html', 'goshen.html', 'preview3d.html', 'nile.html', 'river-quay.html', 'kiln-lookout.html']) assert(listed.has(page), '입구 문서 ' + page);
  const mb = index.files.reduce((n, f) => n + f.bytes, 0) / 1048576;
  summary.push(`0 묶음 ${path.basename(site)}: 파일 ${index.files.length}개 ${mb.toFixed(0)}MB, 해시 모두 같음, 목록 밖 파일 0`);
}

(async () => {
  const server = await serve(site);
  const browser = await chromium.launch({ proxy, args: GL });
  try {
    const outside = new Set();
    async function page(context) {
      const errors = [];
      // 아이 기기에서 게임이 밖의 서버로 나가는 요청이 없는지 (그림·소리·글꼴 모두 묶음 안)
      context.on('request', (r) => { const u = r.url(); if (!u.startsWith(server.url) && !/^(data|blob|about):/.test(u)) outside.add(u); });
      context.on('weberror', (e) => errors.push(e.error().message));
      context.on('requestfailed', (r) => { if (!/net::ERR_ABORTED/.test(r.failure()?.errorText || '')) errors.push('요청 실패 ' + r.url() + ' ' + r.failure()?.errorText); });
      context.on('response', (r) => { if (!r.ok() && ![204, 206, 304].includes(r.status())) errors.push(r.status() + ' ' + r.url()); });
      context.setDefaultTimeout(30000);
      return { p: await context.newPage(), errors };
    }
    const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'ko-KR' };

    /* 1~3. 한 아이의 기기 (같은 기록으로 닫았다 다시 연다) */
    const context = await browser.newContext(mobile);
    let { p, errors } = await page(context);
    let selectedAvatar;
    {
      const t0 = Date.now();
      await p.goto(server.url, { waitUntil: 'commit' });
      const start = p.getByRole('button', { name: '탐험 시작', exact: true }).first();
      await start.waitFor({ state: 'visible', timeout: 60000 });
      const first = Date.now() - t0;
      assert.match(p.url(), /\/bible_onyou\/preview\.html$/, '첫 주소는 본편으로 넘어감');
      await p.screenshot({ path: path.join(out, '1-첫화면.jpg'), quality: 80 });
      await start.tap();
      await p.getByRole('heading', { name: '몇 살 탐험대인가요?' }).waitFor();
      await p.locator('.tier').first().tap();
      await p.locator('.char').nth(1).tap();
      await p.getByRole('button', { name: '출발 준비 완료', exact: true }).tap();
      await p.locator('#hub-goshen').waitFor({ state: 'visible' });
      const kit = JSON.parse(await p.evaluate(() => localStorage.getItem('bo_demo_v1')));
      assert.equal(kit.char, 'hyu', '고른 친구는 휴');
      selectedAvatar = await p.locator('.hub-head img.avatar').evaluate(img => img.currentSrc || img.src);
      await p.screenshot({ path: path.join(out, '2-시간표.jpg'), quality: 80 });
      summary.push(`1 첫 주소 → '탐험 시작' 보임 ${(first / 1000).toFixed(1)}초 → 나이·친구(휴) → 시간표`);
    }
    {
      // Check the browser’s own finished load for both documents. The initial blank iframe
      // can attach before the village URL, which can invalidate Playwright’s frame lifecycle flag.
      const fullyLoaded = () => document.readyState === 'complete' && performance.getEntriesByType('navigation')[0]?.loadEventEnd > 0;
      const t0 = Date.now();
      // Listen before the tap so a cached child document can finish loading immediately.
      await Promise.all([
        p.waitForURL(/\/bible_onyou\/expedition\.html#road-goshen$/, {waitUntil:'commit'}),
        p.locator('#hub-goshen').tap()
      ]);
      await p.locator('#village-shell[open][data-state="ready"]').waitFor({ timeout: 90000 });
      const frame = await (await p.locator('#village-frame').elementHandle()).contentFrame();
      await Promise.all([p.waitForFunction(fullyLoaded), frame.waitForFunction(fullyLoaded)]);
      const drawn = Date.now() - t0;
      await frame.locator('#gs-field:not([hidden])').waitFor();
      const me = await frame.locator('#gs-me').evaluate((img) => ({ shown: !img.hidden && img.getBoundingClientRect().width > 0, w: img.naturalWidth,
        src: img.currentSrc, hyu: img.getAttribute('src') === (window.GoshenFriendFaces || {}).hyu }));
      assert(me.shown && me.w > 0, '고른 친구 초상이 실제로 읽힘 ' + JSON.stringify(me));
      assert(me.hyu, '초상은 2D에서 고른 휴의 그림');
      assert.equal(me.src, selectedAvatar, '마을과 시간표가 같은 초상 파일을 사용한다');
      const stick = frame.locator('#gs-stick');
      await stick.waitFor({ state: 'visible' });
      await p.screenshot({ path: path.join(out, '3-고센마을.jpg'), quality: 80 });
      // 조이스틱을 위로 밀어 몸이 실제로 움직이는지 (마을 기록의 위치가 바뀜)
      const before = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.goshen-village.v1') || 'null'));
      const cdp = await context.newCDPSession(p);
      const r = await stick.boundingBox();
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
      for (let k = 1; k <= 6; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx, y: cy - (r.height * 0.4 * k) / 6, id: 1 }] }); await p.waitForTimeout(60); }
      await frame.waitForFunction(() => { const c = document.querySelector('#gs-stick .gs-coach'); return !c || c.hidden; }, null, { timeout: 30000, polling: 100 });
      await p.waitForTimeout(1500);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(400);
      const after = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.goshen-village.v1') || 'null'));
      assert(after && after.walked === true, '첫걸음이 마을 기록에 남음');
      if (before && before.pos && after.pos) assert(Math.hypot(after.pos.x - before.pos.x, after.pos.z - before.pos.z) > 0.3, '몸이 움직임');
      await p.screenshot({ path: path.join(out, '4-첫걸음.jpg'), quality: 80 });
      // 마을이 그려진 뒤에는 창의 '원정 지도로'를 숨기고 마을 안의 돌아가기 단추를 쓴다.
      assert.equal(await frame.locator('.gs-back').getAttribute('aria-label'), '원정 지도로 돌아가기');
      await frame.locator('.gs-back').tap();
      await p.waitForFunction(() => !document.querySelector('#village-shell')?.open, null, { timeout: 10000 });
      assert(await p.locator('#rd-world').isVisible(), '원정 지도로 돌아옴');
      assert(await p.locator('#rd-village').isVisible(), "지도에서 '3D 마을 보기'로 다시 열 수 있음");
      await p.screenshot({ path: path.join(out, '5-원정지도.jpg'), quality: 80 });
      summary.push(`2 '3D 고센 마을 걸어 보기' → 마을 그려짐 ${(drawn / 1000).toFixed(1)}초, 휴 초상, 첫걸음, '원정 지도로 돌아가기' → 수레 지도`);
    }
    assert.deepEqual(errors, [], '1~2 오류 없음');
    await p.close();
    {
      // 브라우저를 닫았다 다시 연 것처럼 같은 기록의 새 창
      ({ p, errors } = await page(context));
      const t0 = Date.now();
      await p.goto(server.url, { waitUntil: 'commit' });
      const resume = p.locator('#title-main');
      await resume.waitFor({ state: 'visible', timeout: 60000 });
      const again = Date.now() - t0;
      assert.equal((await resume.textContent()).trim(), '이어서 탐험하기');
      await resume.tap();
      await p.locator('#hub-goshen').waitFor({ state: 'visible' });
      const label = await p.locator('#hub-goshen').evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim());
      await p.screenshot({ path: path.join(out, '6-다시열기.jpg'), quality: 80 });
      assert.deepEqual(errors, [], '3 오류 없음');
      summary.push(`3 다시 열기 → '이어서 탐험하기' 보임 ${(again / 1000).toFixed(1)}초 → 시간표 고센 단추 '${label}'`);
      await p.close();
    }
    await context.close();

    /* 3-2. 시간표의 금빛 '열 재앙 원정' 길: 새 아이의 기기에서 첫째 재앙 강기슭 3D까지 → 첫걸음 안내 → 걸으면 사라짐 */
    {
      const gold = await browser.newContext(mobile);
      // 강기슭 월드의 위치를 읽는 관찰 (river-first-step.js와 같음). 마을 창이 없는 기기라 이 창에만 둔다.
      await gold.addInitScript(() => {
        window.borderProbe = {};
        Object.defineProperty(window, 'GoshenWorld', { configurable: true, set(api) {
          Object.defineProperty(window, 'GoshenWorld', { value: { ...api, create(canvas, options) {
            return api.create(canvas, { ...options, onFrame(f) { borderProbe.frame = f; options.onFrame(f); } });
          } } });
        } });
      });
      const { p: g, errors: errs } = await page(gold);
      await g.goto(server.url, { waitUntil: 'commit' });
      await g.getByRole('button', { name: '탐험 시작', exact: true }).first().tap();
      await g.locator('.tier').first().tap();
      await g.getByRole('button', { name: '출발 준비 완료', exact: true }).tap();
      await g.locator('#campaign-open').tap();
      const t0 = Date.now();
      await g.locator('#campaign-continue').tap();
      await g.waitForURL(/\/bible_onyou\/goshen\.html\?mission=riverbank/);
      await g.waitForFunction(() => window.borderProbe && window.borderProbe.frame, null, { timeout: 90000 });
      await g.waitForFunction(() => { const c = document.querySelector('#gs-stick .gs-coach'); return c && !c.hidden; });
      const drawn = Date.now() - t0;
      assert.equal(await g.locator('#gs-stick .gs-coach-label').textContent(), '누른 채 밀기');
      await g.screenshot({ path: path.join(out, '6-2-강기슭-첫걸음안내.jpg'), quality: 80 });
      const stick = await joystick(g);
      const goal = await g.evaluate(() => RiverScenery.goalSpots.river);
      const limit = Date.now() + 30000;
      while (await g.evaluate(() => { const c = document.querySelector('#gs-stick .gs-coach'); return !!c && !c.hidden; })) {
        assert(Date.now() < limit, '30초 안에 한 몸길이를 걷는다');
        const f = await g.evaluate(() => borderProbe.frame), dx = goal.x - f.x, dz = goal.z - f.z, len = Math.hypot(dx, dz) || 1;
        await stick.steer(dx / len, dz / len);
        await g.waitForTimeout(90);
      }
      await stick.dispose();
      await g.waitForTimeout(300);
      const river = await g.evaluate(() => JSON.parse(localStorage.getItem('bo_riverbank_v1') || 'null'));
      assert(river && river.walked === true && river.tier === 'young', '첫걸음이 강기슭 기록에 남음 ' + JSON.stringify(river && { walked: river.walked, tier: river.tier }));
      await g.screenshot({ path: path.join(out, '6-3-강기슭-걸은뒤.jpg'), quality: 80 });
      assert.deepEqual(errs, [], '3-2 오류 없음');
      summary.push(`3-2 새 기기 금빛 '열 재앙 원정' → 강기슭 3D ${(drawn / 1000).toFixed(1)}초, '누른 채 밀기' → 걸은 뒤 사라지고 기록에 남음`);
      await gold.close();
    }

    /* 4. 다른 입구 문서 */
    for (const name of ['preview3d.html', 'nile.html', 'river-quay.html', 'kiln-lookout.html', 'goshen.html']) {
      const c = await browser.newContext(mobile);
      const { p: q, errors: errs } = await page(c);
      const t0 = Date.now();
      await q.goto(server.url + name, { waitUntil: 'load', timeout: 90000 });
      await q.waitForTimeout(2500);
      if (name === 'preview3d.html') await check3dPortraits(q);
      const shown = await q.evaluate(() => document.body && document.body.innerText.trim().length > 0 || document.querySelector('canvas') !== null);
      await q.screenshot({ path: path.join(out, '7-' + name.replace('.html', '') + '.jpg'), quality: 70 });
      assert(shown, name + ' 화면에 무엇이 그려짐');
      assert.deepEqual(errs, [], name + ' 오류 없음');
      summary.push(`4 ${name} 바로 열기 ${((Date.now() - t0) / 1000).toFixed(1)}초, 오류 0`);
      await c.close();
    }
    assert.deepEqual([...outside], [], '밖으로 나가는 요청 없음');
    summary.push('5 모든 단계에서 묶음 밖으로 나가는 요청 0');
  } finally {
    await browser.close();
    server.close();
  }
  for (const line of summary) console.log(line);
  console.log(`전달 후보 사이트 묶음 확인 · ${path.basename(site)} · ${summary.length}건 · no errors`);
})().catch((e) => {
  for (const line of summary) console.log(line);
  console.error('FAIL', e);
  process.exit(1);
});
