/* 후반 원정(홍해에서 연구실까지)을 아이처럼 손가락으로 지나가는 걸음들.
 * 저장을 고치거나 완료 상태를 넣지 않는다. 화면에 뜬 글과 단추만 보고 누른다. */
'use strict';
const button = (p, name) => p.getByRole('button', { name, exact: true });

/* ── 홍해 ── */
async function coast(p) {
  await button(p, '앞바다 보기').tap();
  await button(p, '뒤쪽 길 보기').tap();
  await button(p, '모세가 전한 말 살피기').tap();
  await button(p, '바다 가운데로').tap();
}
// 물벽 사이의 길. route: 'shelf'(왼쪽 바위 그늘길) | 'open'(오른쪽 트인 모랫길). brace: 옆바람이 올 때 몸을 낮출지.
// until: 그 거리(m)까지만 걷고 멈춘다 (닫았다 열기 시험용). fast: 화면 시계를 빨리 돌린다 (조작은 그대로 손가락이다).
async function crossing(p, { route = 'shelf', brace = true, until = Infinity, fast = true } = {}) {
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
      if (!chose && z >= 22) { await hold(side, 1100); chose = z >= 30; continue; }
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
async function desertSteps(p, path) {
  await p.locator('#rd-act').waitFor();
  for (const step of path) {
    if (step === 'T') await p.locator('.rd-wait').tap();
    else if (step === 'A') await p.locator('#rd-act').tap();
    else await p.locator('[data-go="' + step + '"]').tap();
    await p.waitForTimeout(60);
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
  const box = await locator.boundingBox();
  await p.touchscreen.tap(box.x + 3 + (box.width - 6) * fraction, box.y + box.height / 2);
}
// 마라·엘림·만나·안식일: 걸어가 살피고, 장비를 맞추고, 두 기록을 대조한다.
async function fieldStop(p, id, { rest = false } = {}) {
  const stage = (await field(p)).find(st => st.id === id);
  await p.getByRole('heading', { name: stage.title, level: 1 }).waitFor();
  if (rest) {
    await p.locator('.wf-pin').tap();
    await button(p, '그늘막에서 쉬어 가기').tap();
  }
  await p.locator('.wf-pin').tap();
  await p.locator('.wf-role').nth(0).tap();
  await button(p, '접사 렌즈로 살펴보기').tap();
  if (stage.groundPoint) {
    await slide(p, p.getByRole('slider', { name: '이슬 전후 사진 비교선', exact: true }), 1);
    await button(p, '알갱이 위치 기록').tap();
    await p.locator('.wf-dialog').waitFor({ state: 'detached' });
  }
  await p.locator('.wf-role').nth(1).tap();
  await slide(p, p.getByRole('slider'), stage.aim / 2);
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
  await button(p, '광야 기록 견주기').tap();
  const dialog = p.getByRole('dialog', { name: '광야 기록 견주기' });
  await dialog.waitFor();
  const kinds = { marah: '물을 본 기록', elim: '물을 본 기록', manna: '양식을 거둔 기록', sabbath: '양식을 거둔 기록', rock: '물을 본 기록' };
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

module.exports = { button, coast, crossing, farBank, drum, SUN_PATH, SHADE_PATH, desertSteps, desertArrive, fieldStop, nextStop, rock, compare, stopState };
