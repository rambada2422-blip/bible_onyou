// 2차-09 (8~10세 검증 고칠 곳 1의 3D 몫): 3D 떨기나무 '지켜보기'와 '샤론과 돌아보기'의 글에서 찾기.
// ① 8~10세: 찾을 말이 있는 화면은 '다음' 단추가 없고, 다른 말을 누르면 문장을 표시하며, 단서 단추는 4초 뒤 반짝인다.
// ② 찾은 뒤에는 찾은 말이 표시되고 '다음'이 나온다. '이전'으로 돌아가도 다시 찾게 하지 않는다.
// ③ '다음'만 이어 누르는 화면이 셋 넘게 이어지지 않는다 (아이 읽기 8초로 잡아 30초 미만).
// ④ 11~13세·14~19세는 예전처럼 '다음'만 (2D도 8~10세만 찾는다).
// ⑤ 찾는 말과 물음은 web/js/content.js 대목 find와 game-story.js REVIEW_FIND 그대로, 글은 content3d.js 그대로 (horeb 자료 안 건드림).
// node tools/build3d.js && node tools/test/full/watch-find3d.js dist/check/watch-find3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/watch-find3d');
const save = tier => ({ stage: 'watch', parts: 3, tier, ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true });

async function toWatching(page, tier) {
  await page.evaluate(v => localStorage.setItem('bo3d.save.v1', JSON.stringify(v)), save(tier));
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).click();
  await page.waitForFunction(() => BO3D.debug.aweState() && BO3D.debug.aweState().active && BO3D.debug.aweState().ready, null, { timeout: 30000 });
  for (let i = 0; i < 7; i++) await page.evaluate(() => BO3D.debug.aweNext());
  await page.locator('.panel3 .q-kicker').getByText('지켜보기 1 / 5', { exact: true }).waitFor();
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await context.addInitScript(() => { window.BO3D_TEST = true; });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    const data = await page.evaluate(() => ({
      beats: BO.content.scenes['EX-01'].beats.map(b => ({ ref: b.ref, text: b.text, find: b.find || null })),
      gloss: BO.content3d.sharon.gloss.map(g => ({ id: g.id, at: g.at, review: g.review, text: g.text }))
    }));

    // ①② 8~10세
    await toWatching(page, 't1');
    const panel = page.locator('.panel3');
    const kinds = []; // 화면마다 'find' 또는 'next'
    for (let beat = 2; beat < data.beats.length; beat++) {
      const b = data.beats[beat], task = b.find && b.find.t1;
      assert.equal(await panel.locator('.q-kicker').innerText(), '지켜보기 ' + (beat - 1) + ' / 5');
      if (task) {
        kinds.push('find');
        assert.equal(await panel.getByRole('button', { name: '다음', exact: true }).count(), 0, beat + ': 찾기 전에 다음 단추가 있다');
        assert.equal(await panel.locator('.narr.findtext').textContent(), b.text.t1, '글은 content.js 그대로');
        assert.equal(await panel.locator('.find-ask .ask-bubble').innerText().then(t => t.endsWith(task.prompt)), true);
        assert.equal(await panel.locator('.say').count(), 0, '찾기 전에는 답이 든 동료의 말을 보이지 않는다');
        assert.deepEqual(await panel.locator('.find-word').allTextContents(), [...task.words].sort((x, y) => b.text.t1.indexOf(x) - b.text.t1.indexOf(y)));
        if (beat === 3) {
          // 다른 말 → 문장 표시, 단서 두 번 (4초 뒤) → 반짝
          await panel.locator('.narr.findtext span.w').first().click();
          assert(await panel.locator('.w.find-zone').count() > 0, '다른 말을 누르면 문장을 표시한다');
          assert.equal(await panel.locator('.find-note').innerText(), '표시한 문장을 다시 읽어 보세요.');
          assert.equal(await panel.locator('.find-word.nudge').count(), 0, '틀렸다고 답을 반짝이지 않는다');
          await page.screenshot({ path: path.join(output, 't1-watch-find-zone.png') });
          await panel.getByRole('button', { name: '단서가 필요해요' }).click();
          assert.equal(await panel.locator('.find-word.nudge').count(), 0, '바로 다시 눌러도 답을 반짝이지 않는다');
          await page.waitForTimeout(4200);
          await panel.getByRole('button', { name: '단서가 필요해요' }).click();
          assert.equal(await panel.locator('.find-word.nudge').count(), 1, '4초 뒤 단서는 남은 말을 반짝인다');
        }
        for (let k = 0; k < task.words.length; k++) await panel.locator('.find-word:not(.found)').first().click();
        await panel.getByRole('button', { name: '다음', exact: true }).waitFor();
        assert.deepEqual(await panel.locator('mark.found-word').allTextContents().then(a => a.sort()), [...task.words].sort());
        assert.equal(await panel.locator('.say').count(), 1, '찾은 뒤 동료의 말이 나온다');
        if (beat === 4) {
          await page.screenshot({ path: path.join(output, 't1-watch-found.png') });
          // 이전으로 갔다 돌아와도 다시 찾지 않는다
          await panel.getByRole('button', { name: '이전', exact: true }).click();
          await panel.getByRole('button', { name: '다음', exact: true }).click();
          assert.equal(await panel.locator('.find-word').count(), 0, '이전 뒤 다시 찾게 한다');
        }
      } else {
        kinds.push('next');
        assert.equal(await panel.locator('.find-word').count(), 0);
      }
      if (beat === 3 && !task) throw new Error('3:5 대목에 찾을 말이 없다');
      if (beat === 2 + 1) await page.screenshot({ path: path.join(output, 't1-watch-3-5.png') });
      await panel.getByRole('button', { name: '다음', exact: true }).click();
    }
    // 샤론과 돌아보기
    await page.waitForFunction(() => BO3D.debug.state && true);
    const review = page.locator('.overlay3.sharon-review');
    await review.waitFor();
    const withReview = await page.evaluate(() => !!BO3D.debug.includeReviewRequiredGloss);
    const pages = data.gloss.filter(g => g.at.startsWith('watch') && g.text.t1 && (!g.review || withReview));
    for (const [index, gloss] of pages.entries()) {
      const title = await review.locator('.sharon-review-title').innerText();
      assert.equal(title, '샤론과 돌아보기 ' + (index + 1) + ' / ' + pages.length);
      assert.equal(await review.locator('[data-sharon-gloss]').getAttribute('data-sharon-gloss'), gloss.id);
      assert.equal(await review.locator('.sharon-line').textContent(), gloss.text.t1, '샤론의 말은 content3d.js 그대로');
      const finding = await review.locator('.findtext .find-word').count();
      if (finding) {
        kinds.push('find');
        assert.equal(await review.getByRole('button', { name: /^(다음|다음으로 가는 관문)$/ }).count(), 0, gloss.id + ': 찾기 전에 다음 단추가 있다');
        assert.equal(await review.getByRole('button', { name: '건너뛰기', exact: true }).count(), 1);
        if (index === 0) await page.screenshot({ path: path.join(output, 't1-review-find.png') });
        while (await review.locator('.find-word:not(.found)').count()) await review.locator('.find-word:not(.found)').first().click();
        await review.getByRole('button', { name: /^(다음|다음으로 가는 관문)$/ }).waitFor();
        assert.equal(await review.locator('.sharon-line mark.found-word').count(), finding);
        assert.equal(await review.locator('.sharon-line').textContent(), gloss.text.t1, '찾은 뒤에도 글은 그대로');
        if (index === 0) await page.screenshot({ path: path.join(output, 't1-review-found.png') });
      } else kinds.push('next');
      await review.getByRole('button', { name: /^(다음|다음으로 가는 관문)$/ }).click();
    }
    await page.locator('.overlay3 .q-kicker').getByText(/다음으로 가는 관문 1/).waitFor();
    // ③ '다음'만 이어지는 화면 수
    let run = 0, worst = 0;
    for (const k of kinds) { run = k === 'next' ? run + 1 : 0; worst = Math.max(worst, run); }
    console.log('8~10세 화면 차례: ' + kinds.join(' ') + ' · 다음만 가장 길게 ' + worst + '장');
    assert(worst <= 3, "'다음'만 이어지는 화면이 " + worst + '장');
    assert(kinds.filter(k => k === 'find').length >= 5, '찾기 화면이 다섯 곳보다 적다');

    // ④ 11~13세·14~19세
    for (const tier of ['t2', 't3']) {
      await toWatching(page, tier);
      for (let beat = 2; beat < data.beats.length; beat++) {
        assert.equal(await panel.locator('.find-word').count(), 0, tier + ' 지켜보기에 찾기가 있다');
        await panel.getByRole('button', { name: '다음', exact: true }).click();
      }
      await review.waitFor();
      assert.equal(await review.locator('.find-word').count(), 0, tier + ' 돌아보기에 찾기가 있다');
    }
    await context.close();
    assert.deepEqual(errors, []);
    console.log('3D 떨기나무 글에서 찾기 · 8~10세 지켜보기 3곳 + 돌아보기 · 11세 이상 그대로 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
