// 크리스마스 최종판 고침 110 (12-19) · 출 17 르비딤 반석 현장: 할 일을 마친 그때 켜지는 다음 단추가 화면 안에 보인다. 새 문구 없음.
// 아이 흉내 148판 셋째 (8~10세, 가로 844×340)에서 찾음: 가로 화면에서는 그림이 화면보다 커서, '빈 항아리'를 맞게 누른 그때 켜지는
// '기록하고 휴 부르기'가 그림 아래 화면 밖(427~471, 보이는 칸 45~340)에 남았다. 봇은 단추를 못 보고 다른 두 곳을 눌러 단추를 다시 끈 뒤
// '관측대'만 100번 넘게 되풀이했다.
// 측정 (고치기 전): 가로 844×390·844×340·800×360·667×375·568×320 다섯 크기 × 세 나이 × 세 단계 45곳과 375×553 집음기 2곳이 밖 (47/81).
// 1) 그림의 '빈 항아리'를 누른 그때 '기록하고 휴 부르기'가 스크롤 상자 안에 보이고, 누르면 다음 차례로 간다.
// 2) 집음기 밀대를 손가락으로 물소리 자리까지 끌어 놓은 그때 '녹음하고 온우 부르기'가 보이고, 누르면 다음 차례로 간다.
//    (물소리 자리가 아닌 곳에 놓으면 굴리지 않는다.)
// 3) 물길 세 곳을 차례로 누른 그때 '물길을 수첩에 보관'이 보이고, 누르면 현장 기록이 끝난다.
// 4) 세로 화면(360×740)은 단추가 처음부터 보여 화면을 굴리지 않는다.
// 8~10세는 한 판에 한 친구의 일만 하므로 '다른 친구로 다시 하기'로 휴와 온우의 일을 차례로 한다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/rock-landscape');

async function play(browser, origin, {w, h, tier, shots}) {
  const name = `${['8~10', '11~13', '14~19'][tier]}세 ${w}×${h}`;
  const p = await browser.newPage({viewport:{width:w, height:h}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const portrait = h > w;
  // 단추가 위 띠 아래 스크롤 상자(.wf-scroll)의 보이는 칸 안에 있는가.
  const where = label => p.evaluate(label => {
    const e = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === label && b.getClientRects().length);
    if (!e) return {missing:true};
    const scroller = e.closest('.wf-scroll'), box = scroller.getBoundingClientRect(), r = e.getBoundingClientRect();
    return {inside: r.top >= box.top - 0.5 && r.bottom <= Math.min(box.bottom, innerHeight) + 0.5, disabled: e.disabled,
      at: [Math.round(r.top), Math.round(r.bottom)], view: [Math.round(box.top), Math.round(Math.min(box.bottom, innerHeight))]};
  }, label);
  const scrollTop = () => p.evaluate(() => Math.round(document.querySelector('.wf-scroll').scrollTop));
  const stop = () => p.evaluate(() => { const s = BO.app2d.state.wilderness, st = s.stops[s.index]; return {phase: st.phase, role: st.role ?? 0}; });
  // 아이가 누를 곳이 보이도록 그만큼만 굴린다.
  const bring = async locator => { await locator.evaluate(e => e.scrollIntoView({block:'nearest'})); return locator; };
  const check = async (label, step) => {
    const r = await where(label);
    assert(!r.missing, `${name} ${step}: '${label}' 단추가 있음`);
    assert.equal(r.disabled, false, `${name} ${step}: '${label}' 단추가 켜짐`);
    assert(r.inside, `${name} ${step}: 할 일을 마친 그때 '${label}' 단추가 화면 안 ` + JSON.stringify(r));
    return r;
  };
  // 8~10세: 한 친구의 일을 마치면 '다른 친구로 다시 하기'를 누르고 다음 친구를 고른다.
  const nextFriend = async role => {
    await (await bring(btn('다른 친구로 다시 하기'))).tap();
    await (await bring(btn(['', '휴 · 물소리 듣기', '온우 · 물길 그리기'][role]))).tap();
    await p.locator('.rp-board').waitFor();
    assert.equal((await stop()).role, role, name + ': 다음 친구 차례');
  };

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await p.goto('about:blank'); await p.goto(origin + '/index.html#rock');
  await p.locator('.rp-board').waitFor();
  assert.equal((await stop()).phase, 0, name + ': 첫 차례는 진영의 물 흔적');

  // 1) 최온: 빈 항아리 → '기록하고 휴 부르기'
  // 굴림은 아이가 누를 곳을 보려고 굴린 뒤부터 센다 (게임이 단추까지 굴린 만큼).
  const pin = await bring(btn('빈 항아리 살피기'));
  let before = await scrollTop();
  await pin.tap();
  if (shots) await p.screenshot({path:path.join(out, `1-${w}x${h}-항아리.jpg`), quality:86});
  const s1 = await check('기록하고 휴 부르기', '항아리');
  const moved1 = await scrollTop() - before;
  await btn('기록하고 휴 부르기').tap();
  if (tier === 0) { assert.equal((await stop()).phase, 3, name + ': 8~10세는 최온의 일로 현장 기록 끝'); await nextFriend(1); }
  assert.equal((await stop()).phase, 1, name + ': 휴의 차례');

  // 2) 휴: 집음기 밀대를 손가락으로 끈다. 먼저 자갈밭 쪽에 놓으면 굴리지 않고, 물소리 자리에 놓은 그때 단추를 보인다.
  const slider = await bring(p.getByRole('slider', {name:'집음기 방향'}));
  const drag = async to => {
    const box = await slider.boundingBox(), from = Number(await slider.inputValue());
    const x = v => box.x + 10 + (box.width - 20) * v / 100, y = box.y + box.height / 2;
    await p.mouse.move(x(from), y); await p.mouse.down();
    for (let k = 1; k <= 6; k++) await p.mouse.move(x(from + (to - from) * k / 6), y);
    await p.mouse.up();
    return Number(await slider.inputValue());
  };
  before = await scrollTop();
  const far = await drag(60);
  assert(Math.abs(far - 11) > 9, name + ': 자갈밭 쪽에 놓음 ' + far);
  assert.equal(await scrollTop(), before, name + ': 물소리 자리가 아니면 화면을 굴리지 않음');
  const tuned = await drag(11);
  assert(Math.abs(tuned - 11) <= 9, name + ': 물소리 자리에 놓음 ' + tuned);
  if (shots) await p.screenshot({path:path.join(out, `2-${w}x${h}-집음기.jpg`), quality:86});
  const s2 = await check('녹음하고 온우 부르기', '집음기');
  const moved2 = await scrollTop() - before;
  await btn('녹음하고 온우 부르기').tap();
  if (tier === 0) { assert.equal((await stop()).phase, 3, name + ': 8~10세는 휴의 일로 현장 기록 끝'); await nextFriend(2); }
  assert.equal((await stop()).phase, 2, name + ': 온우의 차례');

  // 3) 온우: 물을 뜨는 자리 → 여울 → 반석의 물줄기 → '물길을 수첩에 보관'
  for (const spot of ['물을 뜨는 자리', '자갈 사이 여울', '반석의 물줄기']) {
    const pin = await bring(btn(spot + ' 살피기'));
    before = await scrollTop();
    await pin.tap();
  }
  await p.waitForTimeout(200);
  if (shots) await p.screenshot({path:path.join(out, `3-${w}x${h}-물길.jpg`), quality:86});
  const s3 = await check('물길을 수첩에 보관', '물길');
  const moved3 = await scrollTop() - before;
  await btn('물길을 수첩에 보관').tap();
  assert.equal((await stop()).phase, 3, name + ': 현장 기록 끝');

  if (portrait) assert.deepEqual([moved1, moved2, moved3], [0, 0, 0], name + ': 세로 화면은 굴리지 않음');
  else assert(moved1 > 0 && moved2 > 0 && moved3 > 0, name + ': 가로 화면은 단추까지 굴림 ' + [moved1, moved2, moved3]);
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await p.close();
  console.log(`${name} 통과 · 기록 ${s1.at} · 녹음 ${s2.at} · 보관 ${s3.at} (보이는 칸 ${s1.view}, 굴림 ${moved1}/${moved2}/${moved3})`);
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  let n = 0;
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {w:844, h:340, tier:0, shots:true},
      {w:844, h:390, tier:1},
      {w:568, h:320, tier:2},
      {w:800, h:360, tier:0},
      {w:667, h:375, tier:1},
      {w:844, h:340, tier:2},
      {w:360, h:740, tier:0},
      {w:360, h:740, tier:2}
    ]) { await play(browser, origin, plan); n++; }
  } finally { await browser.close(); }
  console.log(`르비딤 반석 현장 가로 화면에서 할 일을 마친 그때 다음 단추가 화면 안 · ${n}경우 · no errors`);
})().catch(e => { console.error(e); process.exit(1); });
