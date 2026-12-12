/* 후반 원정(홍해에서 연구실까지)을 아이처럼 손가락으로 지나가는 걸음들.
 * 저장을 고치거나 완료 상태를 넣지 않는다. 화면에 뜬 글과 단추만 보고 누른다. */
'use strict';
const assert = require('node:assert/strict');
const button = (p, name) => p.getByRole('button', { name, exact: true });
// 8~10세(age 0) 화면은 '되짚어·견주기·귀환'을 쉬운 말로 보여 준다 (대표 결정 2026-12-08). 다른 나이는 원래 낱말이다.
// 단추 이름을 정확히 맞춰 누르므로, 나이에 맞지 않는 낱말이 뜨면 시험이 멈춘다.
const words = age => age === 0
  ? { compare: '광야 기록 비교하기', ready: '타임머신 타고 돌아갈 준비', again: '연구실 다시 가 보기', carry: '이 사진을 들고 연구실로 돌아가기',
      lab: '돌아가는 길', back: m => m + ' m를 되돌아가 다시 걸었다', still: '한 번도 되돌아가지 않았다' }
  : { compare: '광야 기록 견주기', ready: '타임머신 귀환 준비', again: '귀환한 연구실 다시 열기', carry: '이 사진을 들고 귀환하기',
      lab: '귀환', back: m => m + ' m를 되짚어 걸었다', still: '되짚은 걸음이 없었다' };
// 지금 화면이 쓰는 나이를 읽기만 한다 (저장을 고치지 않는다).
const ageOf = p => p.evaluate(() => ['t1', 't2', 't3'].indexOf(BO.app2d.state.tier));
// 8~10세 화면에는 어려운 낱말 셋이 보이지 않아야 한다.
async function plainWords(p, age) {
  if (age !== 0) return;
  const hard = (await p.evaluate(() => document.body.innerText)).match(/[^\n]*(되짚|견주|귀환)[^\n]*/);
  assert.equal(hard, null, '8~10세 화면에 어려운 낱말이 남아 있다: ' + (hard && hard[0]));
}

/* ── 홍해 ── */
async function coast(p) {
  await button(p, '앞바다 보기').tap();
  await button(p, '뒤쪽 길 보기').tap();
  await button(p, '모세가 전한 말 살피기').tap();
  await button(p, '바다 가운데로').tap();
}
// 물벽 사이의 길. route: 'shelf'(왼쪽 바위 그늘길) | 'open'(오른쪽 트인 모랫길). brace: 옆바람이 올 때 몸을 낮출지.
// until: 그 거리(m)까지만 걷고 멈춘다 (닫았다 열기 시험용). fast: 화면 시계를 빨리 돌린다 (조작은 그대로 손가락이다).
async function crossing(p, { route = 'shelf', brace = true, until = Infinity, fast = true, log = () => {} } = {}) {
  const cdp = await p.context().newCDPSession(p);
  if (fast) await p.clock.install();
  const wait = async ms => { if (fast) await p.clock.runFor(ms); else await p.waitForTimeout(ms); };
  const text = id => p.locator('#cx-' + id).innerText();
  const hold = async (id, ms) => {
    const box = await p.locator('#cx-' + id).boundingBox();
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    try { await wait(ms); } finally { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    await wait(60);
  };
  await p.locator('#cx-start').tap();
  await p.locator('#cx-use').waitFor();
  const side = route === 'shelf' ? 'left' : 'right';
  let chose = false, guard = 0, braced = 0;
  const seen = [];
  try {
    for (;;) {
      if (++guard > 1500) throw new Error('물벽 사이 길이 끝나지 않음: ' + await text('message') + ' · ' + await text('metres'));
      if (await p.locator('#cx-panel').isVisible()) {
        const head = await text('heading');
        if (head.includes('건너편')) break;
        await p.locator('#cx-choices button').first().tap();   // 잠시 멈춘 길 → 계속 걷기
        await wait(100);
        continue;
      }
      const z = 128 - parseInt(await text('metres'), 10);
      if (z >= until) break;
      const message = await text('message'), use = await text('use');
      if (message && seen[seen.length - 1] !== message) seen.push(message);
      if (use === '등불에 답하기') { await hold('use', 120); await wait(300); continue; }
      if (use === '짐 함께 들기' || use.startsWith('들어 올리기')) { await hold('use', 1500); continue; }
      if (message.includes('오른쪽에 멈춘 사람')) { await hold('right', 500); continue; }
      if (message.includes('왼쪽 모래')) { await hold('left', 380); continue; }
      if (message.includes('오른쪽 모래')) { await hold('right', 380); continue; }
      if (brace && message.includes('팽팽')) { braced++; await hold('use', 4600); continue; }
      if (!chose && z >= 22) { log('fork'); await hold(side, 1100); chose = z >= 30; continue; }
      await wait(250);
    }
  } finally { await cdp.detach().catch(() => {}); }
  return { seen, braced };
}
async function farBank(p) {
  await button(p, '건너온 바다 돌아보기').tap();
  await button(p, '노랫소리를 따라가기').tap();
}
async function drum(p) {
  for (const name of ['가운데 치기', '가장자리 치기', '가운데 치기']) await button(p, name).tap();
  await button(p, '홍해 탐험 일지 열기').tap();
  await p.locator('#road-reward').waitFor();
  return { first: await p.locator('#road-reward').getAttribute('data-first'), text: (await p.locator('#road-reward').innerText()).trim() };
}


/* ── 광야 ── */
const SUN_PATH = 'nnnneeneeene';      // 그늘을 기다리지 않고 볕길로 곧장 (12걸음)
const SHADE_PATH = 'neeeTTeenennnn';  // 바위 그늘이 옮겨 오기를 두 번 기다린다 (14걸음)
// 수르 광야의 그늘 지도. path: n·e·s·w 한 걸음, T 그늘 기다리기, A 행동 단추.
async function desertSteps(p, path, { pace = 60, log = () => {} } = {}) {
  await p.locator('#rd-act').waitFor();
  for (const step of path) {
    if (step === 'T') { log('wait'); await p.locator('.rd-wait').tap(); }
    else if (step === 'A') await p.locator('#rd-act').tap();
    else await p.locator('[data-go="' + step + '"]').tap();
    await p.waitForTimeout(step === 'T' ? pace * 3 : pace);
  }
  return (await p.locator('#rd-env').innerText()).trim();
}
async function desertArrive(p) {
  await p.locator('#rd-act').tap();
  await p.locator('#rd-dialog').getByRole('heading', { name: '마라의 물가가 보인다' }).waitFor();
  const lines = await p.locator('#rd-dialog .rd-personal').allInnerTexts();
  await button(p, '마라의 물가로').tap();
  return lines;
}
const field = p => p.evaluate(() => window.BO.wildField.stages);
const stopState = (p, id) => p.evaluate(id => { const s = window.BO.app2d.state.wilderness; return s.stops[s.stageIds.indexOf(id)]; }, id);
async function slide(p, locator, fraction) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  await p.touchscreen.tap(box.x + 3 + (box.width - 6) * fraction, box.y + box.height / 2);
}
// 눈금을 원하는 값에 맞춘다. 좁은 화면에서는 한 번 짚어 옆 눈금에 떨어질 수 있어, 아이처럼 값을 보고 다시 짚는다.
async function slideTo(p, locator, value) {
  const range = await locator.evaluate(node => ({ min: Number(node.min) || 0, max: Number(node.max) || 100 }));
  await locator.scrollIntoViewIfNeeded();   // 작은 화면에서는 눈금이 화면 아래에 있다. 아이도 내려서 본다.
  const box = await locator.boundingBox();
  let x = box.x + 3 + (box.width - 6) * (value - range.min) / (range.max - range.min);
  for (let i = 0; i < 8; i++) {
    await p.touchscreen.tap(Math.max(box.x + 1, Math.min(box.x + box.width - 1, x)), box.y + box.height / 2);
    const now = Number(await locator.inputValue());
    if (now === value) return;
    x += (value - now) * (box.width - 6) / (range.max - range.min) * .8;
  }
  throw new Error('눈금을 ' + value + '에 맞추지 못함: ' + await locator.inputValue());
}
// 마라·엘림·만나·안식일: 걸어가 살피고, 장비를 맞추고, 두 기록을 대조한다.
async function fieldStop(p, id, { rest = false } = {}) {
  const stage = (await field(p)).find(st => st.id === id);
  await p.getByRole('heading', { name: stage.title, level: 1 }).waitFor();
  if (rest) {
    await p.locator('.wf-pin').tap();
    await button(p, '그늘막에서 쉬어 가기').tap();
  }
  // 2차-06: 8~10세는 최온의 접사 렌즈만 직접 하고, 휴·온우의 기록은 저절로 채워진다.
  const young = (await ageOf(p)) === 0;
  if (await p.locator('.wf-pin').isVisible()) await p.locator('.wf-pin').tap();
  if (!young) await p.locator('.wf-role').nth(0).tap();
  await button(p, '접사 렌즈로 살펴보기').tap();
  if (stage.groundPoint) {
    await slide(p, p.getByRole('slider', { name: '이슬 전후 사진 비교선', exact: true }), 1);
    await button(p, '알갱이 위치 기록').tap();
    await p.locator('.wf-dialog').waitFor({ state: 'detached' });
  }
  if (young) {
    await p.getByText(stage.card + ' 관찰 카드', { exact: true }).first().waitFor();
    assert.equal(await p.locator('.wf-relay li').count(), 3);
    return stopState(p, id);
  }
  await p.locator('.wf-role').nth(1).tap();
  await slideTo(p, p.getByRole('slider'), stage.aim);
  await button(p, '장비 고정').tap();
  await p.locator('.wf-pin').tap();
  await p.locator('.wf-role').nth(2).tap();
  if (stage.frames) {
    for (const frame of [0, 1]) {
      await button(p, stage.frames[frame]).tap();
      await button(p, stage.trail[frame][0] + ' 관찰').tap();
    }
  } else for (const landmark of stage.trail) await button(p, landmark[0] + ' 관찰').tap();
  await button(p, stage.choices[stage.match]).tap();
  await p.getByText(stage.card + ' 관찰 카드', { exact: true }).first().waitFor();
  return stopState(p, id);
}
async function nextStop(p, title) { await button(p, title + ' 답사하기').tap(); }
// 반석의 물: 진영을 살피고, 집음기를 맞추고, 물길을 손가락으로 잇는다.
async function rock(p) {
  const cdp = await p.context().newCDPSession(p);
  try {
    await p.getByRole('heading', { name: '반석에서 흐른 물', level: 1 }).waitFor();
    await button(p, '마른 물길 살피기').tap();
    await button(p, '빈 항아리 살피기').tap();
    await button(p, '기록하고 휴 부르기').tap();
    if ((await ageOf(p)) === 0) { await p.getByText('반석 아래 물길 관찰 카드', { exact: true }).first().waitFor(); return; }
    const dial = p.getByRole('slider', { name: '집음기 방향' });
    const max = Number(await dial.getAttribute('max')), min = Number(await dial.getAttribute('min') || 0);
    await slide(p, dial, (11 - min) / (max - min));
    for (let i = 0; i < 30 && Number(await dial.inputValue()) !== 11; i++) {
      await dial.focus();
      await p.keyboard.press(Number(await dial.inputValue()) < 11 ? 'ArrowRight' : 'ArrowLeft');
    }
    await button(p, '녹음하고 온우 부르기').tap();
    await button(p, '물을 뜨는 자리 살피기').tap();
    await p.locator('.rp-board').scrollIntoViewIfNeeded();
    const at = async name => { const r = await button(p, name + ' 살피기').boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const a = await at('자갈 사이 여울'), b = await at('반석의 물줄기');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
    for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove',
      touchPoints: [{ x: a.x + (b.x - a.x) * i / 12, y: a.y + (b.y - a.y) * i / 12 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await button(p, '물길을 수첩에 보관').tap();
    await p.getByText('반석 아래 물길 관찰 카드', { exact: true }).first().waitFor();
  } finally { await cdp.detach().catch(() => {}); }
}
// 광야 기록 견주기: 다섯 카드를 물의 기록과 양식의 기록으로 나눈다. slip: 한 번은 다른 쪽에 놓아 본다.
async function compare(p, { slip = false } = {}) {
  const age = await ageOf(p), label = words(age).compare;
  await button(p, label).tap();
  const dialog = p.getByRole('dialog', { name: label });
  await dialog.waitFor();
  await plainWords(p, age);
  const kinds = { marah: '물을 본 기록', elim: '물을 본 기록', manna: '백성이 양식을 거둔 기록', sabbath: '백성이 양식을 거둔 기록', rock: '물을 본 기록' };
  let hint = '';
  for (const [id, kind] of Object.entries(kinds)) {
    const card = dialog.locator('[data-card="' + id + '"]');
    if (slip && id === 'manna') {
      await card.getByRole('button', { name: '물을 본 기록', exact: true }).tap();
      hint = (await dialog.locator('.wf-status').innerText()).trim();
      assertEqual(await card.getAttribute('data-sorted'), 'false');
    }
    if (await card.getAttribute('data-sorted') !== 'true') await card.getByRole('button', { name: kind, exact: true }).tap();
  }
  await dialog.locator('#road-reward').waitFor();
  return { first: await dialog.locator('#road-reward').getAttribute('data-first'), text: (await dialog.locator('#road-reward').innerText()).trim(),
    summary: await dialog.locator('.wf-compare-done p').allInnerTexts(), hint };
}
function assertEqual(a, b) { if (a !== b) throw new Error('기대 ' + b + ' · 실제 ' + a); }

// ── 시내산: 아이가 고른 풍경 한 장, 큰 장막, 어긋난 필름, 멀리 선 백성 ──
async function sinai(p, { free = [.52, .3] } = {}) {
  const board = p.locator('.sf-board');
  const stop = () => p.evaluate(() => { const s = BO.app2d.state.wilderness; return s.stops[s.index]; });
  const aim = async (x, y) => {
    await board.scrollIntoViewIfNeeded();
    const r = await board.boundingBox();
    await p.touchscreen.tap(r.x + r.width * x, r.y + r.height * y);
  };
  await board.waitFor();
  if (free) {
    await aim(free[0], free[1]);
    await button(p, '사진 찍기').tap();
    assert.equal((await stop()).phase, 0, '자유롭게 찍은 풍경은 과제를 넘기지 않는다');
  }
  await aim(.14, .62);
  await button(p, '사진 찍기').tap();
  assert.equal((await stop()).phase, 1);
  for (let i = 0; i < 7; i++) await button(p, '필름 왼쪽').click();
  await button(p, '관측창 고정').tap();
  assert.equal((await stop()).phase, 2);
  await aim(.84, .69);
  await button(p, '사진 찍기').tap();
  await button(p, '멀리 선 백성 사진 붙이기').click();
  const done = await stop();
  assert.equal(done.phase, 3);
  return done;
}

// ── 금송아지: 금고리 → 깨진 돌판(필름) → 다시 나아가는 모세, 본문 순서대로 ──
async function calf(p, { slip } = {}) {
  const stop = () => p.evaluate(() => BO.app2d.state.wilderness.stops.at(-1));
  await button(p, '금고리가 모인 자리 확대').tap();
  for (const side of ['왼쪽', '가운데', '오른쪽']) await button(p, side + ' 관찰창 문지르기').click();
  await button(p, '기록하고 휴 부르기').click();
  const strips = p.locator('.cf-strip');
  await strips.first().waitFor();
  const frames = ['왼쪽 풍경', '가운데 풍경', '오른쪽 풍경'];
  for (let i = 0; i < 3; i++) {
    const labels = await strips.evaluateAll(list => list.map(b => b.getAttribute('aria-label')));
    if (labels[i].endsWith(frames[i])) continue;
    const from = labels.findIndex(text => text.endsWith(frames[i]));
    await strips.nth(i).tap();
    await strips.nth(from).tap();
  }
  await button(p, '필름 고정하고 온우 부르기').click();
  // 본문 순서: 금고리(32:3) → 깨진 두 돌판(32:19) → 다시 나아가는 모세(32:30)
  if (slip) {
    // 순서를 틀리게 짚어도 사건의 순서는 바뀌지 않는다. 열려 있는 칸의 말씀을 다시 보라고 알려 줄 뿐이다.
    await button(p, '다시 나아가는 모세').tap();
    assert.equal((await stop()).mapped, 0);
  }
  for (const title of ['백성이 가져온 금고리', '산 아래 깨진 두 돌판', '다시 나아가는 모세']) await button(p, title).tap();
  assert.equal((await stop()).mapped, 3);
  await button(p, '현장 수첩에 보관').tap();
  assert.equal((await stop()).phase, 3);
  return stop();
}

// ── 성막: 구름이 머문 때와 떠오른 때에 표식을 찍는다 ──
async function tabernacle(p) {
  await button(p, '머문 때').tap();
  await button(p, '머문 진영에 표식 찍기').tap();
  await button(p, '떠난 때').tap();
  await button(p, '길 위의 행렬에 표식 찍기').tap();
}

// ── 귀환: 부속 세 개를 끼우고, 시내산에서 직접 찍은 사진 한 장을 고른다 ──
async function assemble(p) {
  for (const [part, socket] of [['최온의 톱니바퀴', '톱니바퀴 홈'], ['휴의 나침반 바늘', '나침반 바늘 홈'], ['온우의 등불 유리', '등불 유리 홈']]) {
    await button(p, part).tap();
    await button(p, socket).tap();
  }
}
const cropOf = locator => locator.evaluate(node => {
  const crop = node.matches('.sf-crop') ? node : node.querySelector('.sf-crop');
  return crop ? crop.style.backgroundImage + ' @ ' + crop.style.backgroundPosition : '';
});
async function choosePhoto(p, label, { waver } = {}) {
  const cards = p.locator('.rv-use');
  await cards.first().waitFor();
  // 마음을 바꿔 다른 사진을 눌렀다가 다시 고른다. 가져가는 것은 마지막에 고른 한 장이다.
  if (waver) await cards.filter({ hasText: waver }).tap();
  const card = cards.filter({ hasText: label });
  await card.tap();
  assert.equal(await card.getAttribute('aria-pressed'), 'true');
  const picture = await cropOf(card);
  const age = await ageOf(p);
  await plainWords(p, age);
  await button(p, words(age).carry).tap();
  return picture;
}
async function labCell(p, { slip } = {}) {
  const xy = await p.evaluate(() => BO.app2d.state.exodusTrail.tentRecord.trip.photo.xy);
  const rows = ['위', '가운데', '아래'], columns = ['왼쪽', '가운데', '오른쪽'];
  const row = Math.min(2, Math.floor(xy[1] * 3 / 100)), column = Math.min(2, Math.floor(xy[0] * 3 / 100));
  const name = (r, c) => (r===1 && c===1 ? '한가운데' : rows[r] + ' ' + columns[c]) + ' · 촬영 위치 짚기';
  assert.equal(await button(p, '가운데 가운데 · 촬영 위치 짚기').count(), 0, '중앙 칸의 중복 낱말이 없어야 한다');
  assert.equal(await button(p, name(1,1)).count(), 1, '한가운데 촬영 칸은 하나다');
  if (slip) {
    await button(p, name((row + 1) % 3, column)).tap();
    assert.equal(await button(p, '최현 박사에게 사진 건네기').count(), 0, '다른 칸을 짚으면 넘어가지 않는다');
  }
  await button(p, name(row, column)).tap();
  await button(p, '최현 박사에게 사진 건네기').waitFor();
  return name(row, column);
}

module.exports = { button, words, ageOf, plainWords, coast, crossing, farBank, drum, SUN_PATH, SHADE_PATH, desertSteps, desertArrive, fieldStop, nextStop, rock, compare, stopState,
  sinai, calf, tabernacle, assemble, cropOf, choosePhoto, labCell };
