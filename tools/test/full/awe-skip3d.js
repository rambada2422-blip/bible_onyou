// 8~10세 검증 고칠 곳 19: 불붙은 떨기나무 압도 장면의 '건너뛰기' (docs/09 6절, GPT 검토 19의 통과 기준).
// 같은 기기(같은 저장소)에서 차례로: ① 새 저장의 첫 관람 — 단추 없음, 눌러도 안 넘어감
// ② 중간에 나감(다시 열기) — 끝까지 본 기록이 안 생기고 다시 와도 단추 없음
// ③ 끝까지 본 뒤 다시 봄 — 오른쪽 위에 단추, 누르면 '돌아옴' 뒤 지켜보기 1 / 5, 소리가 겹치지 않음
// ④ '샤론과 돌아보기'의 건너뛰기는 다른 단추다.
// node tools/build3d.js && node tools/test/full/awe-skip3d.js dist/check/awe-skip3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { passFind3d } = require('../find-words3d');

const output = path.resolve(process.argv[2] || 'dist/check/awe-skip3d');
const SEEN = 'bo3d.awe.bush.seen';
const watchSave = { stage: 'watch', parts: 3, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: false };

const aweState = page => page.evaluate(() => BO3D.debug.aweState());
const seen = page => page.evaluate(k => localStorage.getItem(k), SEEN);
const skip = page => page.locator('.awe3 .awe-skip');

async function enterAwe(page) {
  await page.evaluate(v => localStorage.setItem('bo3d.save.v1', JSON.stringify(v)), watchSave);
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).click();
  await page.waitForFunction(() => BO3D.debug.aweState() && BO3D.debug.aweState().active);
  await page.waitForFunction(() => BO3D.debug.aweState().ready, null, { timeout: 20000 });
}

async function watching(page) {
  await page.locator('.panel3 .q-kicker').getByText('지켜보기 1 / 5', { exact: true }).waitFor();
  assert.equal((await aweState(page)).active, false);
  assert.equal(await page.locator('.awe3').isVisible(), false, '압도 장면이 지켜보기 위에 남았다');
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => { window.BO3D_TEST = true; });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.evaluate(k => localStorage.removeItem(k), SEEN);

    // ① 첫 관람
    await enterAwe(page);
    assert.equal(await skip(page).isVisible(), false, '첫 관람에 건너뛰기가 보였다');
    await page.mouse.click(350, 40);
    assert.equal((await aweState(page)).step, 0, '첫 관람은 화면을 눌러도 넘어가지 않는다');
    for (const step of [1, 2, 3]) assert.equal((await page.evaluate(() => BO3D.debug.aweNext())).step, step);
    assert.equal(await skip(page).isVisible(), false);
    await page.screenshot({ path: path.join(output, 'first-no-skip.png') });

    // ② 3번(모세) 도중 나갔다가 다시 온다
    assert.equal(await seen(page), null);
    await enterAwe(page);
    assert.equal(await seen(page), null, '중간에 나갔는데 끝까지 본 것으로 적혔다');
    assert.equal(await skip(page).isVisible(), false, '중간에 나갔다 온 뒤에 건너뛰기가 보였다');
    for (const step of [1, 2, 3, 4, 5, 6]) assert.equal((await page.evaluate(() => BO3D.debug.aweNext())).step, step);
    assert.equal(await seen(page), '1', "'돌아옴'이 시작되면 끝까지 본 것으로 적는다");
    await page.evaluate(() => BO3D.debug.aweNext());
    await watching(page);
    const musicAfterFirst = (await page.evaluate(() => BO3D.debug.audioLevels())).musicStarts;

    // ③ 같은 기기에서 다시 봄
    await enterAwe(page);
    const button = skip(page);
    assert.equal(await button.isVisible(), true, '끝까지 본 뒤 다시 볼 때 건너뛰기가 없다');
    assert.equal(await button.innerText(), '건너뛰기');
    const box = await button.boundingBox();
    assert(box.x > 390 / 2 && box.y < 844 / 4, '건너뛰기는 오른쪽 위에 있다 (' + Math.round(box.x) + ', ' + Math.round(box.y) + ')');
    await page.evaluate(() => BO3D.debug.aweNext()); // 1번(넘어감)으로
    await page.screenshot({ path: path.join(output, 'repeat-skip.png') });
    const startsBefore = (await page.evaluate(() => BO3D.debug.audioLevels())).musicStarts;
    await page.evaluate(() => { window.BO3D_TEST = false; }); // 실제 시간으로 '돌아옴'을 흘려 본다
    await button.click();
    assert.equal((await aweState(page)).step, 6, "건너뛰기를 누르면 '돌아옴'으로 간다");
    assert.equal(await button.isVisible(), false, '누른 뒤 단추가 사라진다');
    await button.click({ force: true, timeout: 500 }).catch(() => {});
    await watching(page);
    await page.waitForTimeout(600);
    const L = await page.evaluate(() => BO3D.debug.audioLevels());
    assert.equal(L.held, false, '압도 장면의 소리 잡기가 풀리지 않았다');
    assert.equal(L.scene, 1);
    assert.equal(L.musicStarts - startsBefore, 1, '지켜보기 음악이 한 번만 새로 켜진다 (겹치지 않음)');
    assert.equal(L.musicOn, true);
    assert(musicAfterFirst >= 1);
    await page.screenshot({ path: path.join(output, 'after-skip-watch1.png') });

    // ④ 지켜보기 다섯 장을 넘기면 나오는 '샤론과 돌아보기'의 건너뛰기는 다른 단추다
    await page.evaluate(() => { window.BO3D_TEST = true; });
    for (let i = 0; i < 5; i++) {
      await passFind3d(page); // 2차-09: 8~10세 지켜보기의 글에서 찾기
      await page.locator('.panel3').getByRole('button', { name: '다음', exact: true }).click();
    }
    const sharonSkip = page.locator('.panel3').getByRole('button', { name: /건너뛰기/ });
    if (await sharonSkip.count()) {
      assert.equal(await skip(page).isVisible(), false, '샤론과 돌아보기에서 압도 장면 단추가 다시 보였다');
      assert.equal(await sharonSkip.first().evaluate(el => !!el.closest('.awe3')), false);
    }
    await context.close();
    assert.deepEqual(errors, []);
    console.log('떨기나무 건너뛰기 · 첫 관람 · 중간 이탈 · 다시 봄 · 소리 한 번 · 샤론 단추 구분 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
