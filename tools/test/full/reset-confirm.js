// 8~10세 검증 고칠 곳 20: '처음부터 다시'는 확인창에서 명시적으로 고른 때만 기록을 지운다.
// 취소·Esc·뒤로가기·앞으로가기·새로고침을 거쳐도 카드가 그대로인지, 두 휴대폰 크기에서 확인창이 화면 안에 들어오는지 본다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { gameOrigin, proxy } = require('../game-server');

const outputFolder = process.argv[2];
if (!outputFolder) {
  console.error('첫 번째 인자로 화면 사진을 저장할 폴더를 지정하세요.');
  process.exit(1);
}

const { chromium } = require('playwright');
const key = 'bo_demo_v1';
const folder = path.resolve(outputFolder);
const empty = { v: 1, tier: null, char: null, done: {}, cards: [], notes: {}, routed: false };
let url;
let seed;

const button = (page, name) => page.getByRole('button', { name, exact: true });
// 뒤로가기는 게임이 화면을 새로 불러온다. 그 사이에 읽으면 부딪히므로 다 불러온 뒤 다시 읽는다.
const readSave = async (page) => {
  for (let tries = 0; ; tries++) {
    try {
      return await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    } catch (error) {
      if (tries >= 3 || !/Execution context was destroyed/.test(error.message)) throw error;
      await page.waitForLoadState('load');
    }
  }
};
const shot = (page, name) => page.screenshot({ path: path.join(folder, name + '.png') });

// 첫 장면을 마치고 말씀 카드 한 장을 얻은 저장을 만든다.
async function seeded(page, hash) {
  await page.goto(url);
  if (!seed) {
    seed = await page.evaluate(() => ({
      v: 1, tier: 't1', char: 'choeon', done: { 'EX-00': true },
      cards: [{ ref: '출 1:14', title: BO.content.scenes['EX-00'].title || '벽돌 마당', scene: 'EX-00', bonus: false }],
      notes: { 'EX-00': '벽돌을 세어 보았다' }, routed: false,
    }));
  }
  await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: key, v: seed });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  // 해시 이동은 같은 문서 안의 이동이라 방문 기록이 한 칸 생긴다 (뒤로가기 시험용).
  if (hash) await page.goto(url + hash);
  else await button(page, '이어서 탐험하기').click();
  await page.locator('.hub').waitFor();
  assert.deepEqual(await readSave(page), seed, '시험용 저장을 넣지 못했습니다.');
}

async function openDialog(page) {
  await button(page, '처음부터 다시').click();
  const dialog = page.locator('dialog.reset-dialog');
  await dialog.waitFor();
  assert(await dialog.evaluate((d) => d.open && d.matches(':modal')), '확인창이 화면을 막는 창으로 열리지 않았습니다.');
  const text = await dialog.innerText();
  assert(text.includes('마친 장면 1곳'), '확인창에 지워질 장면 수가 없습니다.');
  assert(text.includes('말씀 카드 1장'), '확인창에 지워질 카드 수가 없습니다.');
  assert(text.includes('되돌릴 수 없어요'), '되돌릴 수 없다는 안내가 없습니다.');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '취소하고 계속하기',
    '확인창이 열릴 때 지우지 않는 버튼에 먼저 초점이 가야 합니다.');
  return dialog;
}

async function kept(page, label) {
  await page.locator('dialog.reset-dialog').waitFor({ state: 'detached' });
  // 뒤로가기가 문서를 다시 여는 동안 저장을 읽으면 읽는 곳이 사라진다. 문서가 다 열린 뒤 다시 읽는다 (시험 쪽 타이밍).
  let save;
  for (let i = 0; ; i++) {
    await page.waitForLoadState();
    try { save = await readSave(page); break; }
    catch (error) { if (i >= 3 || !/Execution context was destroyed/.test(error.message)) throw error; }
  }
  assert.deepEqual(save, seed, label + ' 뒤에 저장이 바뀌었습니다.');
}

async function checkCase(browser, label, viewport, run) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6500);
    page.setDefaultNavigationTimeout(30000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await run(page);
    assert.equal(errors.length, 0, '게임 화면 실행 오류 · ' + errors.join(' / '));
    console.log('통과 · ' + label);
    return true;
  } catch (error) {
    console.error('실패 · ' + label + ' · ' + error.message);
    return false;
  } finally {
    await context.close();
  }
}

(async () => {
  await fs.mkdir(folder, { recursive: true });
  const browser = await chromium.launch({ proxy });
  url = (await gameOrigin(browser)) + '/index.html';
  const phone = { width: 390, height: 844 };
  const results = [];
  try {
    results.push(await checkCase(browser, '취소 버튼', phone, async (page) => {
      await seeded(page);
      await openDialog(page);
      await shot(page, 'reset-dialog-390');
      await button(page, '취소하고 계속하기').click();
      await kept(page, '취소');
      await page.locator('.hub').waitFor();
      assert.equal(await page.evaluate(() => document.activeElement.textContent), '처음부터 다시',
        '취소한 뒤 초점이 처음 누른 버튼으로 돌아오지 않았습니다.');
    }));

    results.push(await checkCase(browser, 'Esc로 닫기', phone, async (page) => {
      await seeded(page);
      await openDialog(page);
      await page.keyboard.press('Escape');
      await kept(page, 'Esc');
      await page.locator('.hub').waitFor();
    }));

    results.push(await checkCase(browser, '확인창을 연 채 새로고침', phone, async (page) => {
      await seeded(page);
      await openDialog(page);
      await page.reload();
      await button(page, '이어서 탐험하기').waitFor();
      assert.deepEqual(await readSave(page), seed, '새로고침 뒤에 저장이 바뀌었습니다.');
    }));

    results.push(await checkCase(browser, '뒤로가기와 앞으로가기', phone, async (page) => {
      await seeded(page, '#home');
      await openDialog(page);
      await page.goBack();
      await kept(page, '뒤로가기');
      await page.goForward();
      await page.locator('.hub').waitFor();
      assert.equal(await page.locator('dialog.reset-dialog').count(), 0, '앞으로가기에서 확인창이 다시 열렸습니다.');
      assert.deepEqual(await readSave(page), seed, '앞으로가기 뒤에 저장이 바뀌었습니다.');
    }));

    results.push(await checkCase(browser, '작은 화면 360×640 배치와 지우기', { width: 360, height: 640 }, async (page) => {
      await seeded(page);
      const dialog = await openDialog(page);
      const box = await dialog.boundingBox();
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= 360 && box.y + box.height <= 640,
        '확인창이 화면 밖으로 나갑니다 · ' + JSON.stringify(box));
      for (const name of ['취소하고 계속하기', '기록 지우고 새로 시작']) {
        const b = await button(page, name).boundingBox();
        assert(b.height >= 44 && b.y + b.height <= 640, name + ' 버튼이 작거나 화면 밖입니다 · ' + JSON.stringify(b));
      }
      await shot(page, 'reset-dialog-360');
      await button(page, '기록 지우고 새로 시작').click();
      await button(page, '탐험 시작').waitFor();
      assert.deepEqual(await readSave(page), empty, '지우기를 고른 뒤 저장이 처음 상태가 아닙니다.');
      await page.reload();
      await button(page, '탐험 시작').waitFor();
      assert.equal(await button(page, '이어서 탐험하기').count(), 0, '지운 뒤 새로고침에서 이어 하기가 남아 있습니다.');
    }));
  } finally {
    await browser.close();
  }
  if (results.includes(false)) process.exitCode = 1;
  else console.log('처음부터 다시 확인창 ' + results.length + '가지 통과 · no errors');
})().catch((error) => {
  console.error('처음부터 다시 확인창 시험을 실행하지 못했습니다. ' + error.message);
  process.exitCode = 1;
});
