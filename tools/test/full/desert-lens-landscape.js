// 크리스마스 최종판 고침 109 (12-19) · 출 16 광야 '만나를 거두는 아침' 관찰경을 가로 화면에서 열면 할 일이 창 안에 보인다. 새 문구 없음.
// 아이 흉내 148판 둘째 (8~10세, 가로 844×340)에서 찾음: 관찰경 창이 낮아 할 일인 '두 기록 포개기' 비교선이 창 아래에 반쯤 가려졌다
// (44px 가운데 19px만 보임). 봇은 손가락으로 비교선을 끌지 못하고 '닫기'만 보인다며 창을 닫고 여는 일을 4분 넘게 되풀이했다.
// 측정 (고치기 전): 가로 844×390·844×340·800×360·667×375·568×320에서 세 나이 모두 비교선이 창의 보이는 칸 밖, 세로는 모두 안.
// 1) 가로 화면에서 관찰경을 열면 비교선 전체가 창의 보이는 칸(머리띠 아래 ~ 창 아래 끝) 안에 있다.
// 2) 손가락처럼 비교선을 끌어 끝까지 밀 수 있고, 드러난 알갱이 동그라미도 창 안에 있다.
// 3) 새로 고쳐 관찰경이 다시 열려도 지금 할 일(동그라미)이 창 안에 있고, 눌러 표식을 남기면 다음 차례로 넘어간다.
// 4) 세로 화면(360×740)은 처음부터 다 보여 창을 굴리지 않는다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/desert-lens-landscape');

async function play(browser, origin, {w, h, tier, shots}) {
  const name = `${['8~10', '11~13', '14~19'][tier]}세 ${w}×${h}`;
  const p = await browser.newPage({viewport:{width:w, height:h}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const slider = p.getByRole('slider', {name:'이슬 전후 사진 비교선'});
  // 창의 보이는 칸: 붙어 있는 머리띠(제목·닫기) 아래부터 창 아래 끝까지.
  const where = sel => p.evaluate(sel => {
    const d = document.querySelector('dialog.wf-optics'), e = d.querySelector(sel);
    const top = d.querySelector('header').getBoundingClientRect().bottom, bottom = Math.min(d.getBoundingClientRect().bottom, innerHeight);
    const r = e.getBoundingClientRect(), shown = e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
    return {shown, inside: shown && r.top >= top - 0.5 && r.bottom <= bottom + 0.5, at: [Math.round(r.top), Math.round(r.bottom)], view: [Math.round(top), Math.round(bottom)],
      scroll: Math.round(d.scrollTop), grain: d.querySelector('.wf-dialog-body').dataset.grain};
  }, sel);
  const portrait = h > w;

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await p.goto('about:blank'); await p.goto(origin + '/index.html#manna');
  await p.locator('.wf-pin').tap();
  if (tier !== 0) await p.locator('button', {hasText:'최온 · 10세'}).first().tap();
  await btn('접사 렌즈로 살펴보기').tap();
  await slider.waitFor();
  const first = await where('.wf-ground-tools input');
  assert.equal(first.grain, 'slide', name + ': 처음 할 일은 비교선');
  assert(first.inside, name + ': 관찰경을 연 그때 비교선이 창 안 ' + JSON.stringify(first));
  if (portrait) assert.equal(first.scroll, 0, name + ': 세로 화면은 창을 굴리지 않음');
  else assert(first.scroll > 0, name + ': 가로 화면은 창을 조금 굴림 ' + first.scroll);
  if (shots) await p.screenshot({path:path.join(out, `1-${w}x${h}-비교선.jpg`), quality:86});

  // 아이 손가락처럼 보이는 바늘을 잡아 오른쪽 끝까지 끈다 (창 밖 좌표를 누르면 이 단계에서 값이 100이 되지 않는다).
  const box = await slider.boundingBox();
  await p.mouse.move(box.x + 8, box.y + box.height / 2);
  await p.mouse.down();
  for (let k = 1; k <= 6; k++) await p.mouse.move(box.x + 8 + (box.width - 8) * k / 6, box.y + box.height / 2);
  await p.mouse.up();
  assert.equal(await slider.inputValue(), '100', name + ': 손가락으로 비교선을 끝까지');
  const mark = await where('.wf-grain-mark');
  assert.equal(mark.grain, 'mark', name + ': 다음 할 일은 알갱이 동그라미');
  assert(mark.inside, name + ': 민 뒤 알갱이 동그라미가 창 안 ' + JSON.stringify(mark));
  if (shots) await p.screenshot({path:path.join(out, `2-${w}x${h}-동그라미.jpg`), quality:86});

  // 새로 고치면 관찰경이 다시 열린다. 이때 할 일은 동그라미이고 창 안에 있다.
  await p.reload();
  await slider.waitFor();
  const again = await where('.wf-grain-mark');
  assert.equal(again.grain, 'mark', name + ': 새로 고친 뒤 할 일은 동그라미');
  assert(again.inside, name + ': 새로 고친 뒤 동그라미가 창 안 ' + JSON.stringify(again));
  await p.getByRole('button', {name:'알갱이 위치 기록'}).tap();
  await p.locator('.wf-optics').waitFor({state:'detached'});
  const after = await p.evaluate(() => {
    const wild = BO.app2d.state.wilderness, stop = wild.stops?.[wild.index] || {};
    return {marked: stop.grainMarked === true, phase: stop.phase};
  });
  assert.equal(after.marked, true, name + ': 알갱이 표식 저장');
  assert(after.phase >= 1, name + ': 다음 차례로 넘어감 ' + JSON.stringify(after));
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await p.close();
  console.log(`${name} 통과 · 비교선 ${first.at} (보이는 칸 ${first.view}, 굴림 ${first.scroll}) · 동그라미 ${mark.at}`);
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  let n = 0;
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {w:844, h:340, tier:0, shots:true},
      {w:844, h:390, tier:0},
      {w:568, h:320, tier:0},
      {w:844, h:340, tier:1},
      {w:844, h:390, tier:1},
      {w:568, h:320, tier:2},
      {w:360, h:740, tier:0}
    ]) { await play(browser, origin, plan); n++; }
  } finally { await browser.close(); }
  console.log(`광야 만나 관찰경 가로 화면에서 비교선·알갱이 동그라미가 창 안 · ${n}경우 · no errors`);
})().catch(e => { console.error(e); process.exit(1); });
