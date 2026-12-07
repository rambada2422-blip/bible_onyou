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

module.exports = { button, coast, crossing, farBank, drum };
