// 2차-09 (8~10세 검증 고칠 곳 5의 남은 것): 마지막 부품을 찾고 떨기나무 장면을 마친 뒤,
// 아이처럼 화면 위 신호 화살표만 읽고 왼손(조이스틱)을 밀어 타임머신까지 1분 안에 닿는지 본다. 세 나이 모두.
// 화살표는 1초마다 다시 읽는다 (아이가 화살표를 보며 손가락 방향을 고치는 것). 다른 화면 밖 값으로 길을 정하지 않는다.
// 둘러보기(오른손)로 시점을 한 번 돌린 뒤에도 화살표만 따라 닿는지 함께 본다.
// node tools/build3d.js && node tools/test/full/machine-return3d.js dist/check/machine-return3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/machine-return3d');
const LIMIT = 60; // 초

async function open(browser, url, tier) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(saved => {
    window.BO3D_TEST = true;
    localStorage.setItem('bo3d.save.v1', JSON.stringify(saved));
  }, { stage: 'free', parts: 3, tier, ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
  await page.waitForFunction(() => BO3D.debug.state().state === 'free');
  return { page, errors };
}

// 아이 눈에 보이는 화살표 각도로 조이스틱을 민다. 화살표가 위를 가리키면 앞으로 민다.
const pushAlongArrow = page => page.evaluate(() => {
  const m = /rotate\((-?[\d.e+-]+)rad\)/.exec(document.querySelector('.track3 i').style.transform);
  const rel = -Number(m[1]);
  BO3D.debug.stick(-Math.sin(rel), Math.cos(rel));
});
const lookAround = (page, dx) => page.evaluate(dx => {
  const layer = document.querySelector('.touch3'), r = layer.getBoundingClientRect();
  const at = (type, x) => layer.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', isPrimary: true,
    clientX: r.left + x, clientY: r.top + r.height * 0.45, bubbles: true }));
  at('pointerdown', r.width * 0.8); at('pointermove', r.width * 0.8 - dx); at('pointerup', r.width * 0.8 - dx);
}, dx);

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const rows = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    for (const [tier, look] of [['t1', 0], ['t1', 160], ['t2', 0], ['t3', 0]]) {
      const { page, errors } = await open(browser, url, tier);
      const track = page.locator('.track3');
      await track.waitFor();
      const first = await track.innerText();
      assert.match(first, /^타임머신까지 \d+m$/, '부품을 다 찾은 뒤 신호가 타임머신을 가리키지 않는다: ' + first);
      const start = Number(/\d+/.exec(first)[0]);
      if (look) { await lookAround(page, look); await page.waitForTimeout(300); }
      const den = page.getByRole('button', { name: '타임머신에 타기', exact: true });
      const t0 = Date.now();
      let reached = false;
      while (Date.now() - t0 < LIMIT * 1000) {
        if (await den.isVisible()) { reached = true; break; }
        if (await track.isVisible()) await pushAlongArrow(page);
        await page.waitForTimeout(1000);
      }
      await page.evaluate(() => BO3D.debug.stick(0, 0));
      const seconds = (Date.now() - t0) / 1000;
      const label = tier + (look ? ' · 둘러본 뒤' : '');
      rows.push({ 나이: label, 처음거리m: start, 걸린초: Math.round(seconds) });
      if (!reached) {
        await page.screenshot({ path: path.join(output, label.replace(/\W+/g, '-') + '-fail.png') });
        throw new Error(label + ' · ' + LIMIT + '초 안에 타임머신에 닿지 못했다 (처음 ' + start + 'm, 지금 ' + await track.innerText().catch(() => '?') + ')');
      }
      if (tier === 't1' && !look) await page.screenshot({ path: path.join(output, 't1-at-machine.png') });
      await den.tap();
      await page.locator('.den-title').getByText('타임머신 아지트').waitFor();
      assert.equal(await page.locator('.overlay3').getByText(/감수/).count(), 0, '아지트에 감수 이야기가 보인다');
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.table(rows);
    console.log('3D 마지막 부품에서 타임머신까지 화살표만 따라 ' + rows.length + '가지 모두 ' + LIMIT + '초 안 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
