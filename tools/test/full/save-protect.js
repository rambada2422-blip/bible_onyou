/* 원정 저장 보호 (크리스마스 최종판 P2, 12-16). 배포한 한 파일(dist/expedition.html)을 휴대폰 크기 360×800에서 조작한다.
 *   1. 예전 판(11-27 81093c0d, 12-15 bafe2a8)이 실제로 남긴 저장 4개(tools/test/fixtures/road-saves-old.json)를 넣고 열면
 *      그 자리에서 이어지고, 예전 되돌리기 기록과 배달·다음 현장이 그대로 된다.
 *   2. 깨진 저장과 모르는 판의 저장은 첫 걸음 때 원문을 `.unreadable` 칸에 남기고 새로 시작한다 (차 있으면 다음 칸).
 *      세 칸이 다 차 있으면 원래 저장에 쓰지 않는다.
 *   3. 저장 공간이 모자라면 마지막 정상 저장이 그대로 남는다.
 *   4. 알림 없이 다른 창이 쓴 새 기록은 덮지 않는다. 알림을 받은 창은 그 기록으로 이어 간다.
 *   5. 창을 닫고 표지의 '일곱 현장 원정'으로 다시 들어오면 같은 자리·수레·되돌리기 기록에서 이어진다.
 *   6. 고센 3D(dist/goshen.html)의 담길·강기슭도 깨진 저장의 원문을 남긴 뒤 새 기록을 쓴다.
 * 저장 원문을 넣는 것은 '예전 판·고장 난 기기에서 온 사용자'를 만드는 준비(강제 상태)다. 그 뒤는 화면 조작만 한다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { openOfflineBundle, gameOrigin, proxy } = require('../game-server');
const { chromium } = require('playwright');
const KEY = 'onyou.exodus.road.v1';
const OLD = require('../fixtures/road-saves-old.json');
(async () => {
  const out = process.argv[2] || path.resolve('dist/check/save-protect'),
    file = process.argv[3] || path.resolve('dist/expedition.html'),
    goshenFile = path.resolve(process.argv[4] || 'dist/goshen.html');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const keyDir = { n: 'ArrowUp', e: 'ArrowRight', s: 'ArrowDown', w: 'ArrowLeft' };
  const marks = [];
  // 새 브라우저 칸에서 원정을 연다. seed가 있으면 그 저장 원문을 넣고 다시 읽는다.
  async function open(seed) {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, offline: true, reducedMotion: 'reduce' });
    const errors = [];
    context.on('weberror', (event) => errors.push(event.error().message));
    context.setDefaultTimeout(6000);
    const p = await openOfflineBundle(context, file, '#road');
    await p.locator('#rd-world').waitFor();
    if (seed) {
      await p.evaluate((all) => { for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, seed);
      await p.reload();
      await p.locator('#rd-world').waitFor();
    }
    await p.evaluate(() => document.fonts.ready);
    return { context, errors, p, ...tools(p) };
  }
  function tools(p) {
    return {
      raw: (k = KEY) => p.evaluate((name) => localStorage.getItem(name), k),
      st: async () => JSON.parse(await p.evaluate((name) => localStorage.getItem(name), KEY)),
      walk: async (str) => { for (const d of str) { await p.keyboard.press(keyDir[d]); await p.waitForTimeout(30); } },
      title: () => p.locator('#rd-title').innerText(),
      inv: async () => (await p.locator('#rd-inventory').innerText()).trim(),
      note: () => p.locator('#onyou-save-warning'),
      shot: async (name) => { await p.waitForTimeout(160); await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 84 }); }
    };
  }
  const KILN = '해 질 무렵의 일터',
    REEDS = '누이가 보던 강둑',
    ONLY_HERE = '이 창에서만 진행이 보관된다.';
  try {
    /* 1. 예전 판 저장 4개 */
    for (const [commit, saves] of Object.entries(OLD)) {
      for (const [kind, raw] of Object.entries(saves)) {
        const old = JSON.parse(raw);
        const t = await open({ [KEY]: raw });
        const { p, st, walk } = t;
        assert.equal(await t.title(), kind === 'kiln-loaded' ? KILN : REEDS, `${commit} ${kind}: 예전 저장의 현장에서 연다`);
        let now = await st();
        assert.deepEqual([now.i, now.gear, now.s.x, now.s.y, now.s.turn, now.s.loaded, now.entries.length, now.undo.length],
          [old.i, old.gear, old.s.x, old.s.y, old.s.turn, old.s.loaded, old.entries.length, old.undo.length], `${commit} ${kind}: 연 뒤에도 저장이 그대로`);
        assert.equal(await t.raw(KEY + '.unreadable'), null, '읽을 수 있는 예전 저장은 따로 보관하지 않는다');
        assert.equal(await t.note().count(), 0, '예전 저장을 열 때 경고가 없다');
        // 예전 판이 남긴 되돌리기 기록이 새 판에서도 맞게 돌아간다.
        await p.locator('#rd-undo').click();
        now = await st();
        const back = old.undo[old.undo.length - 1];
        assert.deepEqual([now.s.x, now.s.y, now.s.turn, now.s.loaded, JSON.stringify(now.s.cart)], [back.x, back.y, back.turn, back.loaded, JSON.stringify(back.cart)],
          `${commit} ${kind}: 예전 되돌리기 기록으로 한 수 물린다`);
        if (kind === 'kiln-loaded') {
          // 다시 같은 수를 두고 배달까지 간다. 그다음 장비를 고르고 갈대밭으로.
          await walk('esenwnee');
          now = await st();
          assert(now.s.delivered, `${commit}: 예전 저장에서 이어 벽돌을 배달한다`);
          await p.locator('#rd-act').click();
          await p.locator('#rd-dialog').getByRole('button', { name: '여분 물병', exact: true }).click();
          await p.locator('#rd-dialog').getByRole('button', { name: '다음 현장으로', exact: true }).click();
          await p.getByRole('heading', { name: REEDS }).waitFor();
          now = await st();
          assert.deepEqual([now.i, now.gear, now.entries.length], [1, 'flask', 1], `${commit}: 배달 기록과 장비가 남고 둘째 현장으로`);
        } else {
          assert.equal(now.entries.length, 1, '첫 현장 기록이 그대로');
          assert.equal(JSON.stringify(now.entries[0]), JSON.stringify(old.entries[0]), `${commit}: 예전 첫 현장 기록이 한 글자도 바뀌지 않는다`);
          assert.deepEqual(now.bestKiln, old.bestKiln, '수레 최단 동선 기록이 그대로');
        }
        assert.deepEqual(t.errors, []);
        await t.context.close();
        marks.push(`${commit} ${kind}`);
      }
    }
    console.log('1 예전 판 저장 이어 하기 ·', marks.join(' · '));

    /* 2. 깨진 저장, 모르는 판, 칸이 찬 경우 */
    {
      const t = await open({ [KEY]: '{broken' });
      assert.equal(await t.title(), KILN, '깨진 저장이면 첫 현장 처음부터');
      assert.equal(await t.raw(), '{broken', '걷기 전에는 원래 글을 건드리지 않는다');
      await t.walk('e');
      assert.equal(await t.raw(KEY + '.unreadable'), '{broken', '첫 걸음 때 원래 글을 그대로 따로 남긴다');
      const now = await t.st();
      assert.equal(now.v, 1);
      assert.equal(now.s.turn, 1, '새 기록이 이어서 저장된다');
      await t.note().waitFor();
      assert.match(await t.note().innerText(), /예전 기록을 읽지 못해 따로 보관했어요/);
      await t.shot('01-깨진저장-보관알림');
      await t.note().getByRole('button', { name: '확인' }).click();
      await t.note().waitFor({ state: 'detached' });
      assert.notEqual(await t.inv(), ONLY_HERE, '보관한 뒤에는 정상 저장');
      await t.walk('w');
      assert.equal((await t.st()).s.turn, 2, '다음 걸음도 저장된다');
      assert.equal(await t.raw(KEY + '.unreadable'), '{broken', '보관한 원문은 다시 쓰지 않는다');
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    {
      const future = JSON.stringify({ v: 2, i: 0, note: '다음 판의 모양' });
      const t = await open({ [KEY]: future, [KEY + '.unreadable']: 'older' });
      await t.walk('e');
      assert.equal(await t.raw(KEY + '.unreadable'), 'older', '먼저 보관한 원문은 그대로');
      assert.equal(await t.raw(KEY + '.unreadable.2'), future, '모르는 판의 저장은 다음 칸에 남긴다');
      assert.equal((await t.st()).v, 1, '그리고 새 기록이 저장된다');
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    {
      const full = { [KEY]: '{broken', [KEY + '.unreadable']: 'a', [KEY + '.unreadable.2']: 'b', [KEY + '.unreadable.3']: 'c' };
      const t = await open(full);
      await t.walk('e');
      assert.equal(await t.raw(), '{broken', '세 칸이 다 차면 원래 글에 쓰지 않는다');
      for (const [k, v] of Object.entries(full)) assert.equal(await t.raw(k), v, k + ' 그대로');
      assert.equal(await t.inv(), ONLY_HERE, '이 창에서만 이어 간다고 알린다');
      await t.walk('w');
      assert.equal(await t.raw(), '{broken');
      await t.shot('02-보관칸가득-원문유지');
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    console.log('2 깨진 저장 보관 · 첫 칸 · 둘째 칸 · 세 칸이 차면 원문 유지');

    /* 3. 저장 공간 부족: 마지막 정상 저장이 남는다 */
    {
      const t = await open({ [KEY]: OLD.bafe2a8['kiln-loaded'] });
      await t.walk('s');
      const good = await t.raw();
      assert.equal(JSON.parse(good).s.turn, 4);
      await t.p.evaluate(() => {
        Storage.prototype.setItem = function () { throw new DOMException('시험용 저장 공간 부족', 'QuotaExceededError'); };
      });
      await t.walk('e');
      assert.equal(await t.raw(), good, '저장에 실패해도 마지막 정상 저장은 그대로');
      assert.equal(await t.inv(), ONLY_HERE);
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    console.log('3 저장 공간 부족 · 마지막 정상 저장 유지');

    /* 4. 다른 창의 기록 */
    {
      // 4-1. 알림을 받지 못한 창 (뒤로 가기로 돌아온 화면 등): 다른 기록을 덮지 않는다.
      const t = await open({ [KEY]: OLD.bafe2a8['kiln-loaded'] });
      const other = OLD.bafe2a8['reeds-flag'];
      await t.p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, other]);
      await t.walk('s');
      assert.equal(await t.raw(), other, '다른 창이 남긴 새 기록을 덮지 않는다');
      await t.note().waitFor();
      assert.match(await t.note().innerText(), /다른 창에서 기록이 바뀌었어요/);
      assert.equal(await t.inv(), ONLY_HERE);
      await t.shot('03-다른창-기록보존');
      // 4-2. 다시 열면 다른 창의 기록으로 이어진다.
      await t.p.reload();
      await t.p.getByRole('heading', { name: REEDS }).waitFor();
      assert.equal(await t.note().count(), 0);
      await t.walk('s');
      const after = await t.st();
      assert.equal(after.i, 1, '새로 열면 다른 창의 기록(둘째 현장)에서 이어 저장한다');
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    {
      // 4-3. 알림을 받은 창: 다른 창이 걸은 기록을 받아 이어 걷고, 경고 없이 저장한다.
      const t = await open({ [KEY]: OLD.bafe2a8['kiln-loaded'] });
      const q = await t.context.newPage();
      await q.goto(t.p.url());
      await q.locator('#rd-world').waitFor();
      const other = tools(q);
      await other.walk('s');
      const theirs = await other.st();
      await t.p.waitForTimeout(250);
      await t.walk('e');
      const mine = await t.st();
      assert.equal(mine.s.turn, theirs.s.turn + 1, '다른 창의 걸음 위에 이어 걷는다');
      assert.equal(await t.note().count(), 0, '알림을 받은 창은 경고 없이 저장한다');
      assert.notEqual(await t.inv(), ONLY_HERE);
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    console.log('4 다른 창 · 알림 없이 바뀐 기록은 덮지 않음 · 다시 열면 그 기록으로 · 알림 받은 창은 이어 걷기');

    /* 5. 닫았다가 표지에서 다시 들어오기 */
    {
      const t = await open();
      await t.walk('ew');
      const before = await t.st();
      assert.equal(before.s.turn, 2);
      const url = t.p.url().replace(/#.*$/, '');
      await t.p.close();
      const p = await t.context.newPage();
      await p.goto(url);
      await p.locator('#cx-road').click();
      await p.getByRole('heading', { name: KILN }).waitFor();
      const again = tools(p);
      const now = await again.st();
      assert.deepEqual([now.s.x, now.s.y, now.s.turn, JSON.stringify(now.s.cart), now.undo.length],
        [before.s.x, before.s.y, before.s.turn, JSON.stringify(before.s.cart), before.undo.length], '닫기 전 자리·수레·되돌리기 기록 그대로');
      await p.locator('#rd-undo').click();
      const back = await again.st();
      assert.deepEqual([back.s.x, back.s.y, back.s.turn], [3, 4, 1], '닫기 전 기록으로 한 수 물린다');
      await again.shot('04-닫았다-다시열기');
      assert.deepEqual(t.errors, []);
      await t.context.close();
    }
    console.log('5 닫았다가 표지의 일곱 현장 원정으로 다시 들어와 같은 자리·되돌리기');

    /* 6. 고센 3D(담길·강기슭)도 깨진 저장의 원문을 남기고 시작한다 (dist/goshen.html) */
    const gl = await chromium.launch({ proxy, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'] });
    try {
      const origin = await gameOrigin(gl);
      for (const [name, url, label, saveKey] of [
        ['담길', '/goshen.html', /14.*19세/, 'bo_goshen_v1'],
        ['강기슭', '/goshen.html?mission=riverbank', /8.*10세/, 'bo_riverbank_v1']
      ]) {
        const context = await gl.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
        const errors = [];
        context.on('weberror', (event) => errors.push(event.error().message));
        const p = await context.newPage();
        p.setDefaultTimeout(40000);
        await p.route('**/goshen.html*', (r) => r.fulfill({ path: goshenFile, contentType: 'text/html;charset=utf-8' }));
        await p.addInitScript((k) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem(k, '{broken'); } }, saveKey);
        await p.goto(origin + url, { waitUntil: 'domcontentloaded' });
        assert.equal(await p.evaluate((k) => localStorage.getItem(k), saveKey), '{broken', name + ': 나이를 고르기 전에는 원래 글 그대로');
        await p.getByRole('button', { name: label }).first().tap();
        await p.waitForFunction((k) => localStorage.getItem(k + '.unreadable') === '{broken', saveKey, { timeout: 30000 });
        const now = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), saveKey);
        assert(now && now.tier, name + ': 원문을 남긴 뒤 새 기록을 저장한다');
        await p.locator('#onyou-save-warning').waitFor();
        assert.match(await p.locator('#onyou-save-warning').innerText(), /예전 기록을 읽지 못해 따로 보관했어요/);
        await p.screenshot({ path: path.join(out, `05-고센3D-${name}-보관알림.jpg`), quality: 80 });
        assert.deepEqual(errors, []);
        await context.close();
      }
    } finally {
      await gl.close();
    }
    console.log('6 고센 3D 담길·강기슭 · 깨진 저장 원문 보관 뒤 새 기록');
    console.log('원정·고센 저장 보호 · 예전 판 저장 4/4 · 깨진 저장 보관 3 · 공간 부족 · 다른 창 3 · 다시 열기 · 3D 2곳 · no errors');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
