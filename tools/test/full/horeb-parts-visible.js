// 동시10-03: 호렙 3D에서 사진과 부품이 아이 눈에 보이는지 본다 (8~10세 고칠 곳 9·11·12·21과 8의 3D 한 줄, GPT 통과 기준).
// 11 양 떼: 너무 가까우면 '조금 뒤로 물러나 볼까?'와 아래쪽 뒤로 화살표. 한 번 뒤로 물러나면 모서리가 뜨고 담긴다.
//    적당한 거리에서는 바로 담기고, 양이 없는 쪽에서는 '담긴 것이 없어요'가 뜬다.
// 12 부품 셋: 멀리서 다가가는 동안 5m 안에서는 손 표식이 늘 보인다. 옆으로 돌아서면 가장자리 표시가 돌아볼 쪽을 알려 준다.
//    손 표식을 눌러 줍고, 여러 번 눌러도 다시 불러와도 한 번만 센다.
// 9  부품 2를 다른 쪽을 보고 주우면 불 이야기가 먼저 뜨지 않는다. 떨기나무 쪽을 보면 '말씀 조각 2 / 3'이 뜬다. 그 사이에 닫았다 열면 부품 2를 다시 줍는다 (한 번만 센다).
// 21 가장 높은 봉우리: 다른 능선과 빈 하늘은 담기지 않고, 꼭대기를 가운데 두면 흰 모서리가 뜨고 담긴다 (세로·가로).
// 5  탐험을 마친 화면에 감수 일정 안내가 없다.
// node tools/build3d.js && node tools/test/full/horeb-parts-visible.js dist/check/horeb-parts-visible
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/horeb-parts-visible');
const PORTRAIT = { width: 390, height: 844 }, LANDSCAPE = { width: 844, height: 390 };
const TIERS = [['t1', 'choeon'], ['t3', 'onwoo']];
const NOTHING = '사진에 담긴 것이 없어요';
const BACK = '조금 뒤로 물러나 볼까?';

// 저장을 한 번만 넣는다. 같은 탭에서 다시 불러오면 게임이 남긴 저장으로 이어 간다.
async function open(browser, url, saved, viewport = PORTRAIT) {
  const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(saved => {
    window.BO3D_TEST = true;
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('bo3d.save.v1', JSON.stringify(saved));
    }
  }, saved);
  await page.goto(url);
  await enter(page);
  return { page, errors };
}
async function enter(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
}
const explore = page => page.waitForFunction(() => BO3D.debug.state().state === 'explore');
const save = (tier, ch, more) => Object.assign({ stage: 'horeb', parts: 0, tier, ch, route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true }, more);

// 사진기를 누르고 그때 뜬 알림을 읽는다.
async function shoot(page) {
  await page.evaluate(() => { const t = document.querySelector('.toast3'); if (t) t.textContent = ''; });
  await page.locator('.cam3').tap({ timeout: 5000 });
  await page.waitForTimeout(450);
  return (await page.locator('.toast3').textContent().catch(() => '')) || '';
}
const cue = page => page.evaluate(() => {
  const c = document.querySelector('.part-cue3');
  return { shown: !!c && !c.hidden, edge: !!c && c.classList.contains('edge'), label: c ? c.getAttribute('aria-label') : '' };
});
const ui = page => page.evaluate(() => ({
  state: BO3D.debug.state().state, found: BO3D.debug.parts().found,
  objective: document.querySelector('.hud3 .obj span').textContent,
  track: (document.querySelector('.track3 span') || {}).textContent || '',
  panel: document.querySelector('.panel3').hidden ? '' : document.querySelector('.panel3').innerText
}));
const face = (page, x, z, turn = 0) => page.evaluate(([x, z, turn]) => {
  const s = BO3D.debug.state();
  BO3D.debug.yaw(Math.atan2(x - s.x, z - s.z) + turn);
}, [x, z, turn]);

// 11 · 양 떼를 너무 가까이, 적당히, 없는 쪽에서 찍는다.
async function flock(browser, url, tier, ch, results) {
  const cases = [['가까움', -5], ['적당함', 11], ['양 없음', null]];
  for (const [label, d] of cases) {
    const { page, errors } = await open(browser, url, save(tier, ch, { dex: {} }));
    await explore(page);
    const P = await page.evaluate(() => BO3D.world.P);
    const dx = P.flock[0] - P.start[0], dz = P.flock[1] - P.start[1], L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
    if (d === null) await page.evaluate(([x, z, yaw]) => { BO3D.debug.goto(x, z); BO3D.debug.yaw(yaw); }, [P.start[0], P.start[1], yaw + Math.PI]);
    else await page.evaluate(([x, z, yaw]) => { BO3D.debug.goto(x, z); BO3D.debug.yaw(yaw); }, [P.flock[0] - dx / L * d, P.flock[1] - dz / L * d, yaw]);
    await page.waitForTimeout(2000);
    const toast = await shoot(page);
    const back = await page.locator('.back-cue3').isVisible();
    const row = { tier, label, toast, back };
    if (label === '가까움') {
      assert.equal(toast, BACK, tier + ' 너무 가까운 양 떼: ' + toast);
      assert.ok(back, tier + ' 너무 가까운 양 떼에 뒤로 화살표가 없다');
      if (tier === 't1') await page.screenshot({ path: path.join(output, 'flock-back.png') });
      // 한 번의 위치 조정: 모서리가 뜰 때까지 조이스틱을 뒤로 민다 (최대 3초).
      const walked = await page.evaluate(() => new Promise(done => {
        const s0 = BO3D.debug.state(), t0 = performance.now();
        BO3D.debug.stick(0, -1);
        const timer = setInterval(() => {
          const frame = document.querySelector('.photo-focus3'), s = BO3D.debug.state();
          if ((frame && !frame.hidden) || performance.now() - t0 > 3000) {
            BO3D.debug.stick(0, 0); clearInterval(timer);
            done({ meters: +Math.hypot(s.x - s0.x, s.z - s0.z).toFixed(1), frame: !!frame && !frame.hidden });
          }
        }, 60);
      }));
      row.walkedBack = walked.meters;
      assert.ok(walked.frame, tier + ' 뒤로 물러나도 모서리가 뜨지 않았다 (' + walked.meters + 'm)');
      await page.waitForTimeout(300);
      row.after = await shoot(page);
      assert.ok(!(await page.locator('.back-cue3').isVisible()), tier + ' 담긴 뒤에도 뒤로 화살표가 남았다');
    }
    if (label === '양 없음') {
      // 양이 없는 쪽에서는 양 떼 안내(뒤로·거리·방향)가 아니라 다른 결과가 뜬다 (그쪽의 타임머신이 담길 수 있다).
      assert.ok(toast && toast !== BACK && !toast.includes('움직이는 무리'), tier + ' 양 없는 쪽: ' + toast);
      assert.ok(!back, tier + ' 양 없는 쪽에 뒤로 화살표가 떴다');
      assert.ok(!(await page.evaluate(() => BO3D.debug.dex())).includes('sheep'), tier + ' 양 없는 쪽에서 양 떼가 담겼다');
    } else {
      const dex = await page.evaluate(() => BO3D.debug.dex());
      assert.ok(dex.includes('sheep'), tier + ' ' + label + ' 양 떼가 담기지 않았다: ' + (row.after || toast));
      assert.ok(!(row.after || toast).includes(NOTHING), tier + ' ' + label + ' 양이 보이는데 담긴 것이 없다고 했다');
    }
    assert.deepEqual(errors, []);
    results.push(row);
    await page.close();
  }
}

// 12 · 9 · 부품 셋을 멀리서 다가가 줍는다.
async function parts(browser, url, tier, ch, results) {
  for (let i = 0; i < 3; i++) {
    const { page, errors } = await open(browser, url, save(tier, ch, { parts: i, signal: { part: i, step: 'search' } }));
    await explore(page);
    const P = await page.evaluate(() => BO3D.world.P), at = await page.evaluate(i => BO3D.debug.parts().at[i], i);
    // 12m 떨어진 곳에서 부품을 보고 선다. 셋째 부품은 언덕(넘지 못하는 선 15.5)을 피해 북쪽에서 다가간다.
    const from = i === 0 ? P.start : i === 1 ? await page.evaluate(() => BO3D.debug.parts().at[0]) : [at[0], at[1] + 12];
    let ux = from[0] - at[0], uz = from[1] - at[1]; const l = Math.hypot(ux, uz); ux /= l; uz /= l;
    await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), [at[0] + ux * 12, at[1] + uz * 12]);
    await face(page, at[0], at[1]);
    await page.waitForTimeout(1200);
    const walk = await page.evaluate(i => new Promise(done => {
      const seen = [];
      BO3D.debug.stick(0, 1);
      const timer = setInterval(() => {
        const s = BO3D.debug.state(), a = BO3D.debug.parts().at[i], d = Math.hypot(s.x - a[0], s.z - a[1]);
        const c = document.querySelector('.part-cue3'), t = document.querySelector('.track3');
        seen.push({ d: +d.toFixed(2), hand: !!c && !c.hidden && !c.classList.contains('edge'), track: !!t && !t.hidden });
        if (d <= 3.2 || seen.length > 150) { BO3D.debug.stick(0, 0); clearInterval(timer); done(seen); }
      }, 80);
    }), i);
    const near = walk.filter(s => s.d <= 5), far = walk.filter(s => s.d > 5);
    assert.ok(walk.at(-1).d <= 3.2, tier + ' 부품 ' + (i + 1) + '에 다가가지 못했다 (' + walk.at(-1).d + 'm)');
    assert.ok(near.length >= 2, tier + ' 부품 ' + (i + 1) + ' 5m 안 표본이 적다');
    assert.ok(near.every(s => s.hand), tier + ' 부품 ' + (i + 1) + ' 5m 안에서 손 표식이 사라진 순간: ' + JSON.stringify(near.filter(s => !s.hand)));
    assert.ok(far.every(s => s.track), tier + ' 부품 ' + (i + 1) + ' 멀리서 부품 신호가 사라진 순간이 있다');
    // 조금 비스듬히 보면 부품 윤곽·고리·손 표식이 함께 보인다 (정면에서는 부품이 아이 몸에 가릴 수 있다).
    await face(page, at[0], at[1], 0.45);
    await page.waitForTimeout(900);
    const slant = await cue(page);
    assert.ok(slant.shown && !slant.edge, tier + ' 부품 ' + (i + 1) + ' 비스듬히 볼 때: ' + JSON.stringify(slant));
    if (tier === 't1' && i === 1) await page.screenshot({ path: path.join(output, 'part-hand.png') });
    // 옆으로 돌아서면 가장자리 표시가 돌아볼 쪽을 알려 주고, 누르면 부품 쪽으로 돈다.
    await face(page, at[0], at[1], 2.0);
    await page.waitForTimeout(900);
    const side = await cue(page);
    assert.ok(side.shown && side.edge && side.label.endsWith('쪽으로 돌아보기'), tier + ' 부품 ' + (i + 1) + ' 옆에 둘 때: ' + JSON.stringify(side));
    await page.locator('.part-cue3').tap();
    await page.waitForTimeout(1500);
    const hand = await cue(page);
    assert.ok(hand.shown && !hand.edge && hand.label.endsWith('줍기'), tier + ' 부품 ' + (i + 1) + ' 돌아본 뒤: ' + JSON.stringify(hand));
    if (tier === 't1' && i === 1) await page.screenshot({ path: path.join(output, 'part-edge-turned.png') });
    // 손 표식을 여러 번 눌러도 한 번만 줍는다.
    for (let k = 0; k < 4; k++) await page.locator('.part-cue3').tap({ timeout: 1500 }).catch(() => {});
    await page.waitForFunction(i => BO3D.debug.parts().found === i + 1, i, { timeout: 8000 }).catch(async error => {
      await page.screenshot({ path: path.join(output, 'fail-' + tier + '-part' + (i + 1) + '.png') });
      const s = await page.evaluate(() => BO3D.debug.state());
      throw new Error(tier + ' 부품 ' + (i + 1) + '을 손 표식으로 줍지 못했다: ' + JSON.stringify(Object.assign(s, await cue(page))) + ' ' + error.message);
    });
    await page.waitForTimeout(1500);
    const row = { tier, part: i + 1, nearSamples: near.length, minSeen: walk.at(-1).d };
    if (i === 1) {
      // 기계 쪽(떨기나무 반대쪽)을 보고 있으면 불 이야기가 먼저 뜨지 않는다.
      await face(page, P.machine[0], P.machine[1]);
      await page.waitForTimeout(2500);
      const away = await ui(page);
      assert.equal(away.found, 2);
      assert.equal(away.state, 'explore', tier + ' 부품 2를 줍자마자 이야기가 떴다: ' + away.panel);
      assert.equal(away.objective, '언덕 위를 바라보자');
      assert.equal(away.track, '언덕 위');
      // 떨기나무를 보기 전에 닫았다 열면 부품 2를 줍기 전으로 돌아간다 (말씀 조각 2를 건너뛰지 않게). 다시 주워도 하나만 센다.
      await page.reload();
      await enter(page);
      await explore(page);
      await page.waitForTimeout(800);
      const again = await ui(page);
      assert.equal(again.found, 1, tier + ' 떨기나무를 보기 전에 다시 불러온 뒤 부품 수');
      assert.equal(again.panel, '', tier + ' 다시 불러오자마자 이야기가 떴다: ' + again.panel);
      assert.ok((await cue(page)).shown || again.track.startsWith('부품 신호'), tier + ' 다시 불러온 뒤 부품 2를 찾을 표시가 없다');
      await page.evaluate(a => BO3D.debug.goto(a[0], a[1]), at);
      await page.waitForFunction(() => BO3D.debug.parts().found === 2, null, { timeout: 8000 });
      await face(page, P.machine[0], P.machine[1]);
      await page.waitForTimeout(2000);
      assert.equal((await ui(page)).state, 'explore', tier + ' 다시 주운 뒤 떨기나무를 보기 전에 이야기가 떴다');
      await face(page, P.bush[0], P.bush[1]);
      await page.waitForFunction(() => BO3D.debug.state().state === 'caption', null, { timeout: 8000 });
      // 말씀 조각 2가 열린 순간 시선이 떨기나무 쪽이어야 한다 (세로 화면의 좌우 시야는 약 ±15도).
      const off = await page.evaluate(B => {
        const s = BO3D.debug.state(), want = Math.atan2(B[0] - s.x, B[1] - s.z), yaw = BO3D.debug.view();
        return Math.abs(Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw))) * 180 / Math.PI;
      }, P.bush);
      assert.ok(off < 15, tier + ' 말씀 조각 2가 떨기나무를 보지 않을 때 열렸다 (' + off.toFixed(1) + '도)');
      await page.waitForTimeout(900);
      const seen = await ui(page);
      assert.ok(seen.panel.startsWith('말씀 조각 2 / 3') && seen.panel.includes('출 3:2-3'), tier + ' 떨기나무를 본 뒤: ' + seen.panel);
      assert.equal(seen.found, 2, tier + ' 부품 2를 두 번 셌다');
      if (tier === 't1') await page.screenshot({ path: path.join(output, 'bush-piece2.png') });
      // 말씀 조각 2를 본 뒤에 닫았다 열면 부품은 둘, 물음 3에서 이어진다.
      await page.reload();
      await enter(page);
      await page.locator('[data-detector-quiz="2"]').waitFor();
      assert.equal(await page.evaluate(() => BO3D.debug.parts().found), 2, tier + ' 말씀 조각 2 뒤 다시 불러온 부품 수');
      row.bush = '줍자마자 explore · 보기 전 다시 불러오면 부품 1개로 돌아가 다시 줍기 · 떨기나무를 보면 말씀 조각 2 (시선 차이 ' + off.toFixed(1) + '도) · 그 뒤 다시 불러오면 물음 3';
    } else {
      await page.reload();
      await enter(page);
      await page.waitForFunction(() => BO3D.debug.parts().found > 0);
      await page.waitForTimeout(1500);
      assert.equal(await page.evaluate(() => BO3D.debug.parts().found), i + 1, tier + ' 부품 ' + (i + 1) + ' 다시 불러온 뒤 두 번 셌다');
    }
    assert.deepEqual(errors, []);
    results.push(row);
    await page.close();
  }
}

// 21 · 가장 높은 봉우리를 세로·가로 화면에서 찍는다.
async function mountain(browser, url, tier, ch, viewport, results) {
  const { page, errors } = await open(browser, url, save(tier, ch, { parts: 1, signal: { part: 1, step: 'search' } }), viewport);
  await explore(page);
  const summit = await page.evaluate(() => {
    const W = BO3D.world, [cx, cz] = W.P.mountain;
    let best = null;
    for (let x = cx - 24; x <= cx + 24; x++) for (let z = cz - 24; z <= cz + 24; z++) {
      const h = W.height(x, z); if (!best || h > best[2]) best = [x, z, h];
    }
    return best;
  });
  await page.evaluate(() => { const a = BO3D.debug.parts().at[0]; BO3D.debug.goto(a[0], a[1]); });
  const size = viewport.width > viewport.height ? '가로' : '세로', row = { tier, size };
  for (const [label, turn] of [['다른 능선', 25 * Math.PI / 180], ['빈 하늘', Math.PI]]) {
    await face(page, summit[0], summit[1], turn);
    await page.waitForTimeout(1500);
    assert.ok(!(await page.locator('.photo-focus3.wide').isVisible()), tier + ' ' + size + ' ' + label + '에 봉우리 모서리가 떴다');
    row[label] = await shoot(page);
    assert.ok(!(await page.evaluate(() => BO3D.debug.dex())).includes('horeb'), tier + ' ' + size + ' ' + label + '이 봉우리 칸을 열었다: ' + row[label]);
    await page.waitForTimeout(600);
  }
  await face(page, summit[0], summit[1]);
  await page.waitForTimeout(1500);
  assert.ok(await page.locator('.photo-focus3.wide').isVisible(), tier + ' ' + size + ' 꼭대기를 가운데 두었는데 모서리가 없다');
  // 흰 모서리 두 개가 위쪽 안내 글(이름표·할 일·부품 신호)에 가리지 않아야 한다.
  const covered = await page.evaluate(() => {
    const r = document.querySelector('.photo-focus3').getBoundingClientRect(), hud = document.querySelector('.hud3');
    return [[r.left + 6, r.top + 6], [r.right - 6, r.bottom - 6]].filter(([x, y]) => hud.contains(document.elementFromPoint(x, y)));
  });
  assert.deepEqual(covered, [], tier + ' ' + size + ' 봉우리 모서리가 위쪽 안내 글에 가렸다');
  await page.waitForFunction(() => { const t = document.querySelector('.toast3'); return !t || t.hidden; }, null, { timeout: 6000 }).catch(() => {});
  if (tier === 't1') await page.screenshot({ path: path.join(output, 'summit-' + (size === '가로' ? 'landscape' : 'portrait') + '.png') });
  row['꼭대기'] = await shoot(page);
  assert.ok((await page.evaluate(() => BO3D.debug.dex())).includes('horeb'), tier + ' ' + size + ' 꼭대기를 담지 못했다: ' + row['꼭대기']);
  assert.ok(row['꼭대기'].includes('하나님의 산 호렙'), row['꼭대기']);
  assert.deepEqual(errors, []);
  results.push(row);
  await page.close();
}

// 5 · 탐험을 마친 화면에 감수 일정 안내가 없다.
async function ending(browser, url, tier, ch, results) {
  const { page, errors } = await open(browser, url, save(tier, ch, { stage: 'reward', parts: 3 }));
  await page.locator('.overlay3').getByText('탐험을 마치며').waitFor();
  const text = await page.locator('.overlay3').innerText();
  for (const bad of ['감수', '곧 열려', '이 자리에 열립니다']) assert.ok(!text.includes(bad), tier + ' 끝 화면에 "' + bad + '"');
  if (tier === 't3') {
    assert.ok(text.includes('탐험 기록'), 't3 끝 화면에 탐험 기록 칸이 없다');
    await page.locator('#g-note').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(output, 'ending-t3.png') });
  }
  assert.deepEqual(errors, []);
  results.push({ tier, ending: '감수 안내 없음' });
  await page.close();
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const results = [];
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html';
    for (const [tier, ch] of TIERS) {
      await flock(browser, url, tier, ch, results);
      await parts(browser, url, tier, ch, results);
      await mountain(browser, url, tier, ch, PORTRAIT, results);
      await mountain(browser, url, tier, ch, LANDSCAPE, results);
      await ending(browser, url, tier, ch, results);
    }
    await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
    console.log('호렙 사진과 부품 ' + results.length + '가지 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
