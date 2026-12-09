// 8~10세 검증 고칠 곳 19: 떨기나무 압도 장면의 '건너뛰기'를 GPT 통과 기준대로 확인한다 (동시10-04).
// 같은 기기(같은 브라우저 저장)에서 차례로: 새 저장의 첫 관람(단추 없음) → 중간에 나감(다시 와도 단추 없음)
// → 끝까지 봄(약 31초, 그동안 단추 없음, 화면을 눌러도 넘어가지 않음) → 같은 기기에서 다시 봄(오른쪽 위 단추 있음)
// → 누르면 '돌아옴' 뒤 지켜보기 1/5, 소리가 겹치지 않음 → '샤론과 돌아보기'의 건너뛰기는 다른 단추.
// 장면은 실제 시간으로 흐르게 둔다 (BO3D_TEST를 끈다). 명세: docs/09_떨기나무_압도장면.md 6절.
// node tools/build3d.js && node tools/test/full/awe-skip3d.js dist/check/awe-skip3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/awe-skip3d');
const seenKey = 'bo3d.awe.bush.seen';
// 부품 셋을 다 찾고 떨기나무 장면을 볼 차례인 저장 (8~10세, 최온)
const watchSave = { stage: 'watch', parts: 3, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: false };

const awe = page => page.evaluate(() => BO3D.debug.aweState());
const seen = page => page.evaluate(key => localStorage.getItem(key), seenKey);
const skipButton = page => page.locator('.awe3 .awe-skip');
const music = page => page.evaluate(() => BO3D.debug.audioLevels());

// 이어서 탐험하기 → 저장된 'watch' 자리에서 압도 장면이 다시 시작된다.
async function resumeToAwe(page) {
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
  await page.waitForFunction(() => BO3D.debug.aweState() && BO3D.debug.aweState().active, null, { timeout: 30000 });
}

// 장면이 흐르는 동안 0.25초마다 단추가 보이는지 본다.
async function watchWithoutSkip(page, seconds, label) {
  const steps = [];
  for (let t = 0; t < seconds * 4; t++) {
    const s = await awe(page);
    if (!s.active) return steps;
    if (!steps.includes(s.step)) steps.push(s.step);
    assert.equal(await skipButton(page).isVisible(), false, label + ' · 처음 보는 동안 건너뛰기 단추가 보였다 (순서 ' + s.step + ')');
    await page.waitForTimeout(250);
  }
  return steps;
}

const watchingOne = page => page.locator('.panel3 .q-kicker').getByText('지켜보기 1 / 5', { exact: true });

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'] });
  const results = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    // 새 기기: 탐험 저장만 넣고 '끝까지 봄' 표시는 없다. 저장은 처음 한 번만 넣는다 (다시 열 때 덮지 않게).
    await ctx.addInitScript(save => {
      window.BO3D_TEST = false;
      if (!sessionStorage.getItem('awe-skip3d')) {
        sessionStorage.setItem('awe-skip3d', '1');
        localStorage.removeItem('bo3d.awe.bush.seen');
        localStorage.setItem('bo3d.save.v1', JSON.stringify(save));
      }
    }, watchSave);
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);

    // 1. 새 저장의 첫 관람: 단추가 없고, 화면을 눌러도 넘어가지 않는다.
    await resumeToAwe(page);
    assert.equal(await seen(page), null);
    await page.touchscreen.tap(195, 420);
    await page.waitForTimeout(300);
    assert.notEqual((await awe(page)).step, 6, '화면을 누르자 첫 관람이 돌아옴으로 넘어갔다');
    await watchWithoutSkip(page, 8, '첫 관람');
    const middle = await awe(page);
    assert(middle.active && middle.step >= 1 && middle.step <= 3, '8초 뒤 아직 장면 가운데여야 한다: ' + JSON.stringify(middle));
    await page.screenshot({ path: path.join(output, 'first-no-skip.png') });
    results.push('새 저장 첫 관람 · 단추 없음, 화면 눌러도 그대로 (순서 ' + middle.step + '까지 봄)');

    // 2. 중간에 나감 (순서 2~3에서 창을 닫았다 다시 엶): 끝까지 본 기록이 없으므로 다시 와도 단추가 없다.
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await seen(page), null, '중간에 나갔는데 끝까지 본 것으로 적혔다');
    await resumeToAwe(page);
    const started = Date.now();
    assert.equal((await awe(page)).step, 0, '다시 열면 장면을 처음부터 본다');
    const before = await music(page);
    const steps = await watchWithoutSkip(page, 60, '중간 이탈 뒤 재관람');
    await watchingOne(page).waitFor({ timeout: 20000 });
    const seconds = (Date.now() - started) / 1000;
    assert.deepEqual(steps, [0, 1, 2, 3, 4, 5, 6], '순서 0~6을 차례로 지나야 한다: ' + steps.join(','));
    assert(seconds > 25 && seconds < 50, '첫 관람 길이가 약 31초여야 한다: ' + seconds.toFixed(1) + '초');
    assert.equal(await seen(page), '1', '끝까지 본 뒤 이 기기에 적혀야 한다');
    const afterFull = await music(page);
    assert.equal(afterFull.musicStarts - before.musicStarts, 1, '끝까지 보는 동안 음악이 한 번만 시작되어야 한다');
    results.push('중간 이탈 뒤 다시 와도 단추 없음 · 끝까지 봄 ' + seconds.toFixed(1) + '초 (순서 0~6)');

    // 3. 같은 기기에서 끝까지 본 뒤 다시 봄: 오른쪽 위에 단추가 있다.
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await resumeToAwe(page);
    const skip = skipButton(page);
    await skip.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(await skip.innerText(), '건너뛰기');
    const box = await skip.boundingBox();
    assert(box.x > 390 / 2 && box.y < 844 / 4, '건너뛰기는 오른쪽 위에 있어야 한다: ' + JSON.stringify(box));
    assert.equal(await page.getByRole('button', { name: '건너뛰기', exact: true }).count(), 1, '압도 장면에는 건너뛰기가 하나뿐이어야 한다');
    // 불 소리가 커지는 도중(순서 2 이후)에 누른다. 그래야 소리가 겹치는지 볼 수 있다.
    await page.waitForFunction(() => BO3D.debug.aweState().step >= 2, null, { timeout: 30000 });
    const skippedAt = await awe(page);
    const levelsBefore = await music(page);
    await page.screenshot({ path: path.join(output, 'repeat-skip.png') });
    await skip.tap();
    const back = await awe(page);
    assert.equal(back.step, 6, "누르면 '돌아옴'(순서 6)으로 가야 한다");
    assert.equal(back.text, '', '건너뛴 뒤 마지막 자막이 보이면 안 된다');
    await watchingOne(page).waitFor({ timeout: 6000 });
    // 소리가 겹치지 않는다: 음악은 한 번만 켜지고, 장면 소리 계산은 끝나며, 장면이 다시 돌지 않는다.
    await page.waitForTimeout(2000);
    const after = await music(page), still = await awe(page);
    assert.equal(still.active, false, '건너뛴 뒤 장면이 계속 돌고 있다');
    assert.equal(after.held, false, '건너뛴 뒤에도 장면이 불 소리를 붙잡고 있다');
    assert.equal(after.scene, 1, '장면용 소리 크기가 평소로 돌아와야 한다');
    assert.equal(after.musicOn, true, '지켜보기 음악이 이어져야 한다');
    assert.equal(after.musicStarts - levelsBefore.musicStarts, 1, '건너뛸 때 지켜보기 음악이 두 번 켜졌다 (겹침)');
    assert.equal(await page.locator('.awe3').isVisible(), false);
    results.push('끝까지 본 뒤 재관람 · 오른쪽 위 단추 (순서 ' + skippedAt.step + '에서 누름) → 돌아옴 → 지켜보기 1/5, 음악 한 번');

    // 4. '샤론과 돌아보기'의 건너뛰기는 압도 장면의 단추와 다르다.
    for (let i = 0; i < 5; i++) await page.locator('.panel3').getByRole('button', { name: '다음', exact: true }).tap();
    await page.locator('.sharon-review').waitFor();
    const reviewSkip = page.locator('.sharon-review').getByRole('button', { name: '건너뛰기', exact: true });
    assert.equal(await reviewSkip.isVisible(), true, '샤론과 돌아보기에 건너뛰기가 있어야 한다');
    assert.equal(await skipButton(page).isVisible(), false, '돌아보기에서 압도 장면 단추가 보이면 안 된다');
    assert.equal(await page.getByRole('button', { name: '건너뛰기', exact: true }).count(), 1);
    await page.screenshot({ path: path.join(output, 'review-skip.png') });
    await reviewSkip.tap();
    await page.waitForFunction(() => BO3D.debug.state().state === 'gates');
    assert.equal(await seen(page), '1');
    results.push("샤론과 돌아보기의 건너뛰기는 따로 (관문으로 감), 압도 장면 단추는 숨음");

    assert.deepEqual(errors, []);
    await ctx.close();
    results.forEach(r => console.log('✅ ' + r));
    console.log('떨기나무 건너뛰기 ' + results.length + '가지 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
