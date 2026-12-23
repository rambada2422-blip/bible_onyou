// 크리스마스 최종판 (12-17) · 출 13:17–22 구름 기둥과 불 기둥 · 휴의 관찰경: 시선을 올리지 않고 금빛 '사진 찍기'만 거듭 누르면
// 8~10세 세 번, 11세 이상 다섯 번째에 시선이 앞쪽 기둥(86)으로 올라간다 (0.8초, 동작 줄이기에서는 바로). 사진은 저절로 찍지 않는다.
// 아이 흉내 17판에서 찾음: 원정을 마치고 들어간 광야 길의 관찰경에서 시선은 '가까운 길'에 둔 채 '사진 찍기'만 열 번 넘게 눌렀다.
// 고치기 전에는 몇 번을 눌러도 '길 너머를 보세요…' 글만 바뀌고 시선이 그대로였다. 새 문구 없음 (올라간 뒤의 글은 원래 안내).
// 1) 8~10세 360×740: 두 번은 그대로 → 세 번째에 올라감 (사진 칸은 빈 채) → 찍으면 낮 사진 86.
//    한 번 헛누른 뒤 손으로 올려 찍으면 헛누름 수가 처음부터 다시 센다. 올라가는 동안 '사진 찍기'를 누르면 다 올라간 자리에서 찍는다.
//    올라가는 동안 끌거나, 시선 막대를 움직이거나, 찍은 사진을 고르거나, 겹쳐 보기를 누르면 멈춘다.
//    올라가는 동안 관찰경을 닫으면 다시 열 때 관찰경이 저절로 열리지 않는다 (닫은 뒤에 위치를 다시 적지 않음).
// 2) 11~13세 360×740: 네 번은 그대로 → 다섯 번째에 올라감.
// 3) 8~10세 320×568 동작 줄이기: 세 번째 누름에 바로 86.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/pillar-lens-lift');
const MISS = '길 너머를 보세요. 시선을 앞쪽 기둥으로 옮겨요.';
const DAY_TIP = '구름 기둥이 틀 안에 들어왔어요. 사진을 찍으세요.';

async function play(browser, origin, {tier, width, height, reduced, name}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR',
    reducedMotion:reduced ? 'reduce' : 'no-preference'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const slider = p.locator('.pillar-lens[open] input[type=range]');
  const report = p.locator('.pillar-lens[open] .pillar-report');
  const value = () => slider.inputValue().then(Number);
  const photos = () => p.evaluate(() => JSON.parse(localStorage.bo_demo_v1).pillarPhotos || null);
  const shutter = btn('사진 찍기');
  const need = tier === 0 ? 3 : 5;
  const shot = async file => { if (tier === 0 && !reduced) await p.screenshot({path:path.join(out, file), quality:86}); };
  // 같은 순간에 누른 것처럼: 페이지 안에서 '사진 찍기'를 n번 누른 뒤 then(이어서 할 일)을 바로 한다. 올라가기는 다음 그림 장면부터 움직인다.
  const burst = (n, then) => p.evaluate(([n, then]) => {
    const lens = document.querySelector('.pillar-lens[open]');
    const b = [...lens.querySelectorAll('button')].find(x => x.textContent.trim() === '사진 찍기');
    for (let i = 0; i < n; i++) b.click();
    const range = lens.querySelector('input[type=range]'), before = range.value;
    if (then === 'shoot') b.click();
    if (then === 'slide') { range.value = '10'; range.dispatchEvent(new Event('input', {bubbles:true})); }
    if (then === 'day') [...lens.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === '낮 · 구름 기둥 사진 다시 보기').click();
    if (then === 'compare') [...lens.querySelectorAll('button')].find(x => x.textContent.trim() === '낮과 밤 겹쳐 보기').click();
    if (then === 'close') [...lens.querySelectorAll('button')].find(x => x.textContent.trim() === '광야로 돌아가기').click();
    return before;
  }, [n, then]);
  // 다 올라가면 (시선 86, 올라간 뒤의 글). 올라가는 끝 무렵에도 막대가 86을 가리킬 수 있어 글까지 기다린다.
  const landed = tip => p.waitForFunction(tip => {
    const lens = document.querySelector('.pillar-lens[open]');
    return lens?.querySelector('input[type=range]').value === '86' && lens.querySelector('.pillar-report').textContent === tip;
  }, tip, {timeout:5000});
  async function home() { await slider.press('Home'); assert.equal(await value(), 0, name + ': 시선 막대를 처음으로'); }

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await btn('휴의 관찰경 열기').tap();
  await slider.waitFor();
  assert.equal(await value(), 0, name + ': 관찰경이 가까운 길에서 열리지 않음');
  for (let i = 1; i < need; i++) {
    await shutter.tap();
    assert.equal(await value(), 0, name + ': ' + i + '번째 헛누름에 시선이 움직임');
    assert.equal(await report.textContent(), MISS, name + ': ' + i + '번째 헛누름 글');
  }
  assert(await btn('낮 · 구름 기둥 빈 사진칸').isDisabled(), name + ': 헛누름에 사진이 남음');
  await shot('1-헛누름.jpg');
  await shutter.tap();
  if (reduced) assert.equal(await value(), 86, name + ': 동작 줄이기에서 바로 올라가지 않음');
  else await landed(DAY_TIP);
  assert.equal(await report.textContent(), DAY_TIP, name + ': 올라간 뒤 글');
  assert(await p.locator('.pillar-lens[open] .pillar-frame.in-focus').count(), name + ': 올라간 뒤 틀이 기둥에 맞지 않음');
  assert(await btn('낮 · 구름 기둥 빈 사진칸').isDisabled(), name + ': 올라가기만 했는데 사진이 남음');
  await shot('2-올라감.jpg');
  if (tier !== 0) {
    // 올라간 자리를 기억한다: 새로 고치면 관찰경이 그 자리(86)에서 다시 열린다.
    await p.reload(); await slider.waitFor();
    assert.equal(await value(), 86, name + ': 새로 고친 뒤 올라간 자리를 잊음');
  }
  await shutter.tap();
  assert(await btn('낮 · 구름 기둥 사진 다시 보기').isEnabled(), name + ': 올라간 뒤 찍은 사진이 없음');
  assert.deepEqual(await photos(), [86, null], name + ': 낮 사진 위치');
  await shot('3-찍음.jpg');
  if (tier !== 0 || reduced) {
    assert.deepEqual(errors, []);
    await p.close();
    return name + ' ' + need + '번째 헛누름에 ' + (reduced ? '바로 ' : '') + '앞쪽 기둥 → 찍음';
  }

  // 헛누름 수는 사진을 찍으면 처음부터 센다: 한 번 헛누르고 손으로 올려 찍은 뒤, 두 번은 그대로·세 번째에 올라감.
  await home();
  await shutter.tap();
  await slider.press('End'); await shutter.tap();
  assert.deepEqual(await photos(), [100, null], name + ': 손으로 올려 찍은 낮 사진');
  await home();
  await shutter.tap(); await shutter.tap();
  assert.equal(await value(), 0, name + ': 사진을 찍은 뒤 헛누름 수가 이어짐');
  await shutter.tap();
  await landed(DAY_TIP);
  // 올라가는 동안 누르면 다 올라간 자리에서 찍는다 (밤).
  await btn('같은 길 밤에 보기').tap();
  await home();
  assert.equal(await burst(3, 'shoot'), '0', name + ': 올라가기 전에 시선이 움직임');
  assert.equal(await value(), 86, name + ': 올라가는 동안 누른 사진 자리');
  assert.deepEqual(await photos(), [100, 86], name + ': 올라가는 동안 누른 밤 사진');
  assert.equal(await report.textContent(), '불 기둥 사진을 남겼어요. 이제 낮과 밤을 겹쳐 봐요.', name + ': 밤 사진 글');
  // 그 자리를 기억한다: 새로 고치면 관찰경이 86에서 다시 열린다.
  await p.reload(); await slider.waitFor();
  assert.equal(await value(), 86, name + ': 올라가는 동안 찍은 뒤 새로 고치니 자리를 잊음');
  const settle = () => p.waitForTimeout(1200);
  // 시선 막대를 움직이면 멈춘다.
  await home();
  await burst(3, 'slide'); await settle();
  assert.equal(await value(), 10, name + ': 시선 막대를 움직였는데 계속 올라감');
  // 찍은 사진을 고르면 멈춘다 (그 사진 자리에 머문다).
  await home();
  await burst(3, 'day'); await settle();
  assert.equal(await value(), 100, name + ': 낮 사진을 골랐는데 계속 올라감');
  // 겹쳐 보기를 누르면 멈춘다 (비교선은 가운데).
  await home();
  await burst(3, 'compare'); await settle();
  assert.equal(await value(), 50, name + ': 겹쳐 보기 비교선이 움직임');
  await btn('관찰경으로 돌아가기').tap();
  // 손가락으로 끌면 멈춘다.
  await home();
  await burst(3);
  const frame = await p.locator('.pillar-lens[open] .pillar-frame').boundingBox(), x = frame.x + frame.width / 2;
  const touch = await p.context().newCDPSession(p);
  for (const [type, y] of [['touchStart', .3], ['touchMove', .5], ['touchMove', .8], ['touchEnd', 0]])
    await touch.send('Input.dispatchTouchEvent', {type, touchPoints:type === 'touchEnd' ? [] : [{x, y:frame.y + frame.height * y}]});
  await touch.detach();
  await settle();
  assert(await value() < 72, name + ': 끌었는데 계속 올라감 (' + await value() + ')');
  // 올라가는 동안 닫으면, 다시 열 때 관찰경이 저절로 열리지 않는다.
  await home();
  await burst(3, 'close'); await settle();
  await p.locator('.pillar-lens').waitFor({state:'detached'});
  await p.reload();
  await btn('휴의 관찰경 열기').waitFor(); await p.waitForTimeout(800);
  assert.equal(await p.locator('.pillar-lens[open]').count(), 0, name + ': 닫은 관찰경이 다시 열 때 저절로 열림');
  assert.deepEqual(errors, []);
  await p.close();
  return name + " 두 번 그대로 → 세 번째에 앞쪽 기둥 → 찍음, 헛누름은 찍으면 다시 셈, 올라가는 동안 누르면 그 자리에서 찍음, 끌기·막대·사진 고르기·겹쳐 보기에 멈춤, 닫은 뒤 다시 열리지 않음";
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const c of [
      {tier:0, width:360, height:740, reduced:false, name:'8~10세 360'},
      {tier:1, width:360, height:740, reduced:false, name:'11~13세 360'},
      {tier:0, width:320, height:568, reduced:true, name:'8~10세 320 동작 줄이기'},
    ]) lines.push(await play(browser, origin, c));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('구름 기둥과 불 기둥 관찰경 헛누름 뒤 앞쪽 기둥으로 올라가기 · 3건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
