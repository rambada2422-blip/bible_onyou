// 2차-01: 강기슭 관측틀 기록. 움직이는 금빛 원이 흰 원과 겹치는(테두리가 연둣빛) 순간 '기록하기'를 손가락으로 누른다.
const panelFocus = '#gs-panel .gs-focus';
async function tapShutter(page) {
  const r = await page.locator(panelFocus + ' .gs-focus-shutter').boundingBox();
  if (!r) throw new Error('관측틀의 기록하기 단추가 보여야 한다');
  await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
}
const isAligned = value => page => page.waitForFunction(([sel, v]) => document.querySelector(sel)?.dataset.aligned === v, [panelFocus, value], { timeout: 15000 });
// 맞는 순간이 막 시작될 때 누른다. 놓치면 다음 겹침을 기다려 다시 누른다 (아이가 다시 해 보는 것과 같다).
async function recordFocus(page, { miss = false } = {}) {
  const box = page.locator(panelFocus);
  await box.waitFor();
  let tries = 0;
  if (miss) {
    await isAligned('false')(page); await tapShutter(page); tries++;
    await page.locator(panelFocus + ' .gs-pick-hint').filter({ hasText: /두 원/ }).waitFor();
  }
  for (let i = 0; i < 8; i++) {
    await isAligned('false')(page); await isAligned('true')(page);
    await tapShutter(page); tries++;
    try { await box.waitFor({ state: 'detached', timeout: 2000 }); return tries; } catch (_) { /* 놓침: 다음 겹침 */ }
  }
  throw new Error('관측틀 기록을 여덟 번 안에 맞추지 못했다');
}
module.exports = { recordFocus };
