// 8~10세 검증 고칠 곳 2: 3D 호렙 '타임머신 수리 기록'.
// ① 한 판을 마친 기기에는 비교가 없다 ② 두 판을 마치면 아지트에 내 기록 두 개가 보인다
// ③ 도감 겹창을 일부러 열어 둔 시간은 빠진다 ④ 중간에 다시 열어도 잰 시간이 이어진다
// ⑤ 예전 저장(수리 시간 칸이 없는 저장)으로도 열리고, 그 판은 기록하지 않는다 ⑥ 다른 나이 단계의 기록과 섞지 않는다
// ⑦ 끝 화면이 감수 업무 대신 지금 갈 수 있는 곳을 알려 준다.
// node tools/build3d.js && node tools/test/full/repair-record3d.js dist/check/repair-record3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { passSharonIntro } = require('../photograph-flock');

const output = path.resolve(process.argv[2] || 'dist/check/repair-record3d');
const KEY = 'bo3d.save.v1', REPAIR = 'bo3d.repair.v1';
const base = { tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true };

const repair = page => page.evaluate(() => BO3D.debug.repair());
const state = page => page.evaluate(() => BO3D.debug.state().state);

// 저장을 바꾼 뒤 다시 열고 '이어서 탐험하기'를 누른다. 수리 기록(따로 둔 칸)은 그대로 둔다.
async function openWith(page, url, saved) {
  if (page.url() === 'about:blank') await page.goto(url);
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, saved]);
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).click();
}

// 물음에 답하고 부품을 찾는 화면으로 나간다.
async function answer(page, index) {
  const panel = page.locator('.panel3');
  if (index === 0) await passSharonIntro(page);
  await panel.locator('[data-detector-quiz="' + index + '"]').waitFor();
  const ok = await page.evaluate(i => BO.content3d.horeb.quiz[i].q.t1.options.find(o => o.ok).label, index);
  await panel.getByRole('button', { name: ok, exact: true }).click();
  await panel.getByRole('button', { name: '다음', exact: true }).click();
  await panel.getByRole('button', { name: '계속 탐험하기', exact: true }).click();
  await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
}

// 부품 자리로 옮겨 줍고, 다음 물음(또는 압도 장면)이 나올 때까지 안내 창을 넘긴다.
async function take(page, index) {
  const at = await page.evaluate(i => BO3D.debug.parts().at[i], index);
  await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), at);
  await page.waitForFunction(i => BO3D.debug.parts().found > i, index);
  if (index === 2) return;
  if (index === 1) {
    // 말씀 조각 2는 떨기나무가 화면에 들어올 때 나온다 (동시10 03). 떨기나무 쪽으로 돌아선다.
    await page.evaluate(() => { const [x, z] = BO3D.world.P.bush, s = BO3D.debug.state(); BO3D.debug.yaw(Math.atan2(x - s.x, z - s.z)); });
    await page.waitForFunction(() => BO3D.debug.state().state === 'caption', null, { timeout: 15000 });
  }
  const panel = page.locator('.panel3');
  for (let i = 0; i < 15 && !(await panel.locator('[data-detector-quiz="' + (index + 1) + '"]').count()); i++) {
    const go = panel.getByRole('button', { name: /계속 탐험하기|다음/ }).first();
    if (await go.isVisible()) await go.click(); else await page.waitForTimeout(200);
  }
}

// 부품 셋을 다 찾는 한 판. 각 부품 앞에서 walkMs만큼 찾는 중으로 머문다.
async function oneRun(page, url, walkMs, extra = async () => {}) {
  await openWith(page, url, { ...base, stage: 'horeb', parts: 0, repairS: 0 });
  for (let i = 0; i < 3; i++) {
    await answer(page, i);
    await page.waitForTimeout(walkMs);
    await extra(page, i);
    await take(page, i);
  }
  await page.waitForFunction(() => BO3D.debug.repair().running === null);
}

async function openDen(page, url) {
  await openWith(page, url, { ...base, stage: 'free', parts: 3 });
  await page.waitForFunction(() => BO3D.debug.state().state === 'free');
  await page.evaluate(() => { const [x, z] = BO3D.world.P.machine; BO3D.debug.goto(x + 3, z + 3); });
  await page.getByRole('button', { name: '타임머신에 타기', exact: true }).click();
  await page.locator('.den-title').waitFor();
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const errors = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => { window.BO3D_TEST = true; });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));

    // 첫 판: 부품 1을 찾는 중에 도감을 4초 열어 두고, 부품 2 앞에서 다시 열어 잰 시간이 이어지는지 본다.
    await oneRun(page, url, 1500, async (page, i) => {
      if (i === 0) {
        const before = (await repair(page)).running;
        assert(before >= 1, '부품을 찾는 동안 시간이 재지지 않았다 (' + before + '초)');
        await page.getByRole('button', { name: /도감/ }).click();
        // 누른 뒤 겹창이 실제로 열리기까지는 걷던 시간이다. 열린 뒤부터 4초를 잰다.
        await page.waitForFunction(() => [...document.querySelectorAll('.panel3, .overlay3')].some(e => !e.hidden));
        const opened = (await repair(page)).running;
        await page.waitForTimeout(4000);
        const during = (await repair(page)).running;
        await page.getByRole('button', { name: '닫기', exact: true }).click();
        assert(during - opened < 0.1, '도감 겹창이 열린 4초가 수리 시간에 들어갔다 (' + (during - opened).toFixed(2) + '초)');
      }
      if (i === 1) {
        const before = (await repair(page)).running;
        const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).repairS, KEY);
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await page.reload();
        await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).click();
        await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
        const after = (await repair(page)).running;
        assert(typeof saved === 'number', '저장에 수리 시간이 없다');
        assert(after >= Math.min(before, saved) - 0.5, '다시 열었더니 잰 시간이 줄었다 (' + before + ' → ' + after + ')');
      }
    });
    let info = await repair(page);
    assert.equal(info.records.length, 1, '한 판을 마치면 기록이 하나 남는다');
    const first = info.records[0].s;
    assert(first >= 3 && first < 40, '첫 판 기록이 이상하다 (' + first + '초)');
    await openDen(page, url);
    assert.equal(await page.locator('[data-repair-log]').count(), 0, '한 판만 마친 기기에는 기록 비교가 없다');
    await page.screenshot({ path: path.join(output, 'den-one-run.png') });

    // 두 번째 판: 처음부터 다시 누른 뒤 같은 활동을 마친다. 기록은 '처음부터 다시'로 지워지지 않는다.
    await page.locator('.den-foot').getByRole('button', { name: '밖으로 나가기' }).click();
    await page.evaluate(() => { localStorage.setItem('bo3d.save.v1', JSON.stringify({ stage: 'end', parts: 3, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true })); });
    await page.reload();
    await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).click();
    await page.locator('[data-next-note]').waitFor();
    const note = await page.locator('[data-next-note]').innerText();
    assert(!/감수/.test(note), '끝 화면에 감수 업무 문구가 남았다: ' + note);
    assert(/준비 중/.test(note) && /다른 이름으로 가 보기/.test(note) && /출애굽기 3~4장/.test(note), '끝 화면이 지금 갈 수 있는 곳을 알려 주지 않는다: ' + note);
    assert(!/곧 열려/.test(note), '공개일을 약속하면 안 된다');
    await page.screenshot({ path: path.join(output, 'end-card.png') });
    await page.getByRole('button', { name: '처음부터 다시', exact: true }).click();
    // 3D '처음부터 다시'는 확인 창에서 '기록 지우고 새로 시작'을 고른 뒤에 지운다 (12-16 저장 점검 H1). 지운 뒤에도 수리 기록은 남는다.
    await page.getByRole('dialog', { name: '기록을 지우고 처음부터 할까요?' }).getByRole('button', { name: '기록 지우고 새로 시작' }).click();
    await page.waitForFunction(() => localStorage.getItem('bo3d.save.v1') === null);
    assert.equal((await repair(page)).records.length, 1, "'처음부터 다시'가 수리 기록을 지웠다");
    await oneRun(page, url, 800);
    info = await repair(page);
    assert.equal(info.records.length, 2);
    await openDen(page, url);
    const log = page.locator('[data-repair-log]');
    await log.waitFor();
    const runs = await log.locator('.repair-run b').allInnerTexts();
    assert.equal(runs.length, 2, '내 기록 두 개가 나란히 보인다');
    const sec = t => (/(\d+)분/.exec(t) ? Number(/(\d+)분/.exec(t)[1]) * 60 : 0) + (/(\d+)초/.exec(t) ? Number(/(\d+)초/.exec(t)[1]) : 0);
    assert.deepEqual(runs.map(sec), info.records.map(r => r.s), '보이는 기록이 저장된 기록과 같다');
    assert.equal(await page.getByRole('button', { name: '다음 시대로 출발' }).count(), 1, '기록과 상관없이 같은 출발 단추가 있다');
    await page.locator('.den-title').screenshot({ path: path.join(output, 'den-title.png') }).catch(() => {});
    await log.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(output, 'den-two-runs.png') });

    // 같은 기기에서 나이 단계를 바꾸면 다른 단계의 기록과 섞지 않는다.
    await page.locator('.den-foot').getByRole('button', { name: '밖으로 나가기' }).click();
    await openWith(page, url, { ...base, tier: 't2', stage: 'free', parts: 3 });
    await page.waitForFunction(() => BO3D.debug.state().state === 'free');
    await page.evaluate(() => { const [x, z] = BO3D.world.P.machine; BO3D.debug.goto(x + 3, z + 3); });
    await page.getByRole('button', { name: '타임머신에 타기', exact: true }).click();
    await page.locator('.den-title').waitFor();
    assert.equal(await page.locator('[data-repair-log]').count(), 0, '11~13세 저장에 8~10세 기록이 보였다');
    await page.locator('.den-foot').getByRole('button', { name: '밖으로 나가기' }).click();

    // 예전 저장: 수리 시간 칸이 없다. 부품 하나를 이미 찾았으면 이번 판은 기록하지 않고, 없으면 0부터 잰다.
    const old = { stage: 'horeb', parts: 1, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true };
    await openWith(page, url, old);
    await page.locator('[data-detector-quiz="1"]').waitFor();
    assert.equal((await repair(page)).running, null, '예전 저장(부품 1개)은 이번 판을 재지 않는다');
    await answer(page, 1); await take(page, 1); await answer(page, 2); await take(page, 2);
    await page.waitForTimeout(300);
    assert.equal((await repair(page)).records.length, 2, '예전 저장으로 마친 판은 기록을 더하지 않는다');
    await openWith(page, url, { ...old, parts: 0 });
    await page.waitForFunction(() => BO3D.debug.repair().running === 0);
    // 깨진 기록 칸이나 이상한 수리 시간도 게임을 막지 않는다.
    await page.evaluate(k => localStorage.setItem(k, '{broken'), REPAIR);
    await openWith(page, url, { ...old, parts: 0, repairS: 'x' });
    await page.waitForFunction(() => BO3D.debug.repair().running === 0);
    assert.deepEqual((await repair(page)).records, []);
    await context.close();
    assert.deepEqual(errors, []);
    console.log('수리 기록 · 한 판(비교 없음) · 두 판(기록 두 개) · 겹창 시간 빼기 · 다시 열기 · 예전 저장 · 나이 단계 · 끝 화면 안내 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
