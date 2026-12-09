// 8~10세 검증 고칠 곳 2 (GPT 조건부 채택): 3D 호렙 '타임머신 수리 기록' (동시10-04).
// - 부품 신호를 따라 걷는 시간만 잰다. 겹창(도감)이 열린 시간과 물음 화면의 시간은 빠진다.
// - 한 번 마친 저장에는 비교가 없고, 같은 나이 단계로 두 번 마치면 아지트 부품 칸 아래 접힌 칸을 펴서 내 기록 두 개를 본다.
// - 기록 비교가 있든 없든 아지트의 다른 내용과 '다음 시대로 출발'은 같다 (빠르기로 보상을 다르게 주지 않는다).
// - 다시 열어도 재던 시간이 이어진다. 예전 저장(시간 없음)과 망가진 기록으로도 열린다.
// node tools/build3d.js && node tools/test/full/repair-record3d.js dist/check/repair-record3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/repair-record3d');
const base = { tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true };
const searchSave = (parts, extra) => Object.assign({}, base, { stage: 'horeb', parts, signal: { part: parts, step: 'search' } }, extra || {});

const repair = page => page.evaluate(() => BO3D.debug.repair());
const records = page => page.evaluate(() => JSON.parse(localStorage.getItem('bo3d.repair.v1') || '[]'));
const state = page => page.evaluate(() => BO3D.debug.state().state);

async function openWith(page, url, save) {
  await page.evaluate(save => localStorage.setItem('bo3d.save.v1', JSON.stringify(save)), save);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
}

// 부품 물음에 답하고 신호를 따라 걷는 화면으로 나간다 (8~10세 보기).
async function answerDetector(page, index) {
  await page.locator('[data-detector-quiz="' + index + '"]').waitFor();
  // 물음 화면에 머문 시간은 재지 않는다.
  const before = (await repair(page)).run.s[index];
  await page.waitForTimeout(2000);
  assert.equal((await repair(page)).run.s[index], before, '물음 화면에서 시간이 흘렀다 (부품 ' + (index + 1) + ')');
  const ok = await page.evaluate(i => BO.content3d.horeb.quiz[i].q.t1.options.find(o => o.ok).label, index);
  await page.getByRole('button', { name: ok, exact: true }).tap();
  await page.getByRole('button', { name: '다음', exact: true }).tap();
  await page.getByRole('button', { name: '계속 탐험하기', exact: true }).tap();
  await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
}

// 신호를 따라 찾는 동안 몇 초 머문 뒤 부품 자리로 옮겨 줍는다. 줍고 나면 다음 물음까지 넘긴다.
async function findPart(page, index, seconds) {
  await page.waitForTimeout(seconds * 1000);
  const at = await page.evaluate(i => BO3D.debug.parts().at[i], index);
  await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), at);
  await page.waitForFunction(i => BO3D.debug.parts().found > i, index);
  if (index === 2) return;
  while (!(await page.locator('[data-detector-quiz="' + (index + 1) + '"]').isVisible())) {
    await page.locator('.panel3').getByRole('button', { name: '계속 탐험하기', exact: true }).tap();
    await page.waitForTimeout(200);
  }
  await answerDetector(page, index + 1);
}

// 부품 셋을 다 찾은 뒤 타임머신 곁에서 아지트를 연다.
async function openDen(page, url) {
  await openWith(page, url, Object.assign({}, base, { stage: 'free', parts: 3 }));
  await page.waitForFunction(() => BO3D.debug.state().state === 'free');
  await page.evaluate(() => { const [x, z] = BO3D.world.P.machine; BO3D.debug.goto(x, z + 4); });
  await page.getByRole('button', { name: '타임머신에 타기', exact: true }).tap();
  await page.locator('.den3ov .slots').waitFor();
}
const denText = page => page.evaluate(() => {
  const o = document.querySelector('.overlay3');
  const copy = o.cloneNode(true); copy.querySelectorAll('[data-repair-record]').forEach(n => n.remove());
  return copy.innerText;
});
const clock = sec => { const m = Math.floor(sec / 60), s = sec % 60; return m ? m + '분' + (s ? ' ' + s + '초' : '') : s + '초'; };

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const results = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    await ctx.addInitScript(() => { window.BO3D_TEST = true; });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);

    // 1. 첫 판: 도감 겹창을 4초 열어 둔 시간은 빠진다.
    await openWith(page, url, searchSave(0));
    await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
    await page.waitForTimeout(2000);
    const walked = (await repair(page)).run.s[0];
    await page.locator('.dex3').tap();
    await page.getByRole('button', { name: '닫기', exact: true }).waitFor();
    const a = (await repair(page)).run.s[0];
    await page.waitForTimeout(4000);
    const b = (await repair(page)).run.s[0];
    await page.getByRole('button', { name: '닫기', exact: true }).tap();
    await page.waitForTimeout(2000);
    const c = (await repair(page)).run.s[0];
    assert(walked > 1, '신호를 따라 걷는 화면에서 시간이 흘러야 한다: ' + walked);
    assert(b - a < 0.1, '겹창이 열린 4초가 시간에 들어갔다: ' + (b - a).toFixed(2) + '초');
    assert(c - b > 1, '겹창을 닫은 뒤 다시 재야 한다: ' + (c - b).toFixed(2) + '초');
    results.push('겹창 4초 빠짐 (열기 전 ' + a.toFixed(1) + '초 → 연 동안 +' + (b - a).toFixed(2) + '초 → 닫은 뒤 +' + (c - b).toFixed(1) + '초), 물음 화면 2초도 빠짐');
    await findPart(page, 0, 0);
    // 다시 열어도 재던 시간이 이어진다 (탭을 숨길 때 저장한다).
    await page.waitForTimeout(2500);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const kept = JSON.parse(await page.evaluate(() => localStorage.getItem('bo3d.save.v1'))).repair;
    assert(Array.isArray(kept) && kept[0] > 3 && kept[1] > 1, '탭을 숨길 때 잰 시간이 저장되어야 한다: ' + JSON.stringify(kept));
    await page.goto(url);
    await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
    await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
    const resumed = (await repair(page)).run.s;
    assert(resumed[0] === kept[0] && resumed[1] >= kept[1], '다시 열면 재던 시간이 이어져야 한다: ' + JSON.stringify(resumed));
    results.push('탭 숨김에 저장 → 다시 열어 이어 잼 (' + JSON.stringify(kept) + ')');
    await findPart(page, 1, 1);
    await findPart(page, 2, 2);
    const one = await records(page);
    assert.equal(one.length, 1, '부품 셋을 다 찾으면 기록이 하나 생겨야 한다');
    assert.equal(one[0].tier, 't1');
    assert(one[0].sec >= 8 && one[0].sec <= 30, '첫 판 기록이 걸린 시간과 맞아야 한다: ' + one[0].sec);

    // 한 번 마친 저장: 비교가 없고 부품 셋은 보인다.
    await openDen(page, url);
    assert.equal(await page.locator('[data-repair-record]').count(), 0, '한 번 마친 저장에 기록 비교가 보이면 안 된다');
    assert.equal(await page.locator('.den3ov .slot.on').count(), 3);
    const denOnce = await denText(page);
    const goOnce = await page.getByRole('button', { name: '다음 시대로 출발', exact: true }).isEnabled();
    results.push('한 번 마침: 비교 없음, 부품 3칸 (' + one[0].sec + '초)');

    // 2. 두 번째 판: 같은 나이 단계로 다시 마치면 내 기록 두 개가 보인다.
    await openWith(page, url, searchSave(0));
    await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
    const fresh = (await repair(page)).run.s;
    assert(fresh[0] < 2 && fresh[1] === 0 && fresh[2] === 0, '새 판은 0초부터 잰다: ' + JSON.stringify(fresh));
    await findPart(page, 0, 2);
    await findPart(page, 1, 1);
    await findPart(page, 2, 1);
    const two = await records(page);
    assert.equal(two.length, 2);
    await openDen(page, url);
    const block = page.locator('[data-repair-record]');
    await block.waitFor();
    // 기록 비교는 접혀 있어, 열지 않아도 아지트의 나머지와 출발은 같다. 눌러서 펴면 두 판의 시간이 숫자로 보인다 (막대 없음).
    assert.equal(await block.evaluate(d => d.tagName === 'DETAILS' && !d.open), true, '기록 비교는 접힌 채 시작한다');
    assert.equal(await block.locator('.repair-row').first().isVisible(), false);
    await block.locator('summary').tap();
    await block.locator('.repair-row').first().waitFor();
    const rows = await block.locator('.repair-row').evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
    assert.deepEqual(rows, ['먼저 마친 판 ' + clock(two[0].sec), '나중에 마친 판 ' + clock(two[1].sec)]);
    assert.equal(await block.locator('.bar, [style*="width"]').count(), 0, '빠르기를 막대로 견주지 않는다');
    assert.equal(await denText(page), denOnce, '기록 비교 말고는 아지트 내용이 같아야 한다 (보상이 같다)');
    assert.equal(await page.getByRole('button', { name: '다음 시대로 출발', exact: true }).isEnabled(), goOnce);
    await block.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(output, 'den-repair-record.png') });
    results.push('두 번 마침: 아지트에 ' + rows.join(' / '));

    // 3. 다른 나이 단계로 열면 견줄 기록이 없다.
    await openWith(page, url, Object.assign({}, base, { stage: 'free', parts: 3, tier: 't2' }));
    await page.waitForFunction(() => BO3D.debug.state().state === 'free');
    await page.evaluate(() => { const [x, z] = BO3D.world.P.machine; BO3D.debug.goto(x, z + 4); });
    await page.getByRole('button', { name: '타임머신에 타기', exact: true }).tap();
    await page.locator('.den3ov .slots').waitFor();
    assert.equal(await page.locator('[data-repair-record]').count(), 0, '다른 나이 단계의 기록과 견주면 안 된다');
    results.push('다른 나이 단계(11~13세)에서는 비교 없음');

    // 4. 예전 저장: 시간이 없는 저장(부품 1개 찾은 뒤)으로 열고 끝까지 가도 깨지지 않고, 모르는 시간이 든 판은 기록하지 않는다.
    await openWith(page, url, searchSave(1));
    await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
    assert.equal((await repair(page)).run.s[0], null, '예전 저장은 이미 찾은 부품의 시간을 모른다');
    await findPart(page, 1, 1);
    await findPart(page, 2, 1);
    assert.equal((await records(page)).length, 2, '시간을 모르는 판은 기록하지 않는다');
    // 망가진 기록 값으로도 아지트가 열린다.
    await page.evaluate(() => localStorage.setItem('bo3d.repair.v1', '{망가짐'));
    await openDen(page, url);
    assert.equal(await page.locator('[data-repair-record]').count(), 0);
    results.push('예전 저장(시간 없음)으로 이어 가기 · 기록 안 늘어남, 망가진 기록 값으로도 아지트 열림');

    assert.deepEqual(errors, []);
    await ctx.close();
    results.forEach(r => console.log('✅ ' + r));
    console.log('타임머신 수리 기록 ' + results.length + '가지 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
