// 동시10-03. 호렙 3D에서 사진과 부품이 보이는지 확인한다 (8~10세 검증 고칠 곳 9·11·12·21, GPT 통과 기준).
// 8~10세는 세로 화면, 14~19세는 가로 화면으로 같은 조작을 한다.
//  11 · 양 떼: 양이 없는 곳 / 너무 가까운 곳 / 한 걸음 물러난 곳에서 찍어 안내를 비교한다.
//  12 · 부품: 세 부품마다 멀리서 다가가고 가까이서 멈춰도 빛기둥이나 윤곽·손 표식이 늘 보인다. 표식을 연타해도 한 번만 줍는다.
//   9 · 말씀 조각 2: 부품 2를 떨기나무 반대쪽을 보며 주워도 불 이야기가 먼저 뜨지 않는다. 시선을 돌리면 불붙은 떨기나무와 조각이 한 화면에 있다.
//  21 · 가장 높은 봉우리: 가운데 두고 찍으면 기록되고, 옆 하늘이나 다른 능선은 기록되지 않는다.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { passSharonIntro } = require('../photograph-flock');
const out = path.resolve(process.argv[2] || 'dist/check/horeb-parts-visible');
const photos = path.resolve(__dirname, '../../../docs/인계/사진');
const CLOSE = '너무 가까워요. 조금 뒤로 물러나 볼까?';
const NOTHING = '사진에 담긴 것이 없어요. 찍고 싶은 것을 화면 가운데에 놓고 다시 찍어 보세요.';
const WAIT = '오른쪽 화면을 밀어 언덕 위를 바라보세요.';

async function run(browser, url, tierIndex, viewport, keepPhotos) {
  const tag = ['t1', 't2', 't3'][tierIndex] + '-' + viewport.width + 'x' + viewport.height;
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const panel = page.locator('.panel3');
  const button = name => page.getByRole('button', { name, exact: true });
  const state = () => page.evaluate(() => BO3D.debug.state());
  const waitState = want => page.waitForFunction(w => BO3D.debug.state().state === w, want);
  const toast = () => page.locator('.toast3').innerText();
  const dex = () => page.evaluate(() => BO3D.debug.dex());
  const found = async () => (await page.evaluate(() => BO3D.debug.parts())).found;
  const shot = async name => {
    await page.screenshot({ path: path.join(out, tag + '-' + name + '.png') });
    if (keepPhotos && keepPhotos[name]) fs.copyFileSync(path.join(out, tag + '-' + name + '.png'), path.join(photos, keepPhotos[name]));
  };
  // 사진기 단추를 누른 뒤 새 알림이 뜰 때까지 기다린다 (같은 글이 다시 떠도 읽을 수 있게 먼저 지운다).
  async function snap() {
    await page.evaluate(() => document.querySelectorAll('.toast3').forEach(t => { t.hidden = true; t.textContent = ''; }));
    await button('사진 찍기').click();
    await page.waitForFunction(() => [...document.querySelectorAll('.toast3')].some(t => !t.hidden && t.textContent) ||
      BO3D.debug.state().state !== 'explore');
  }
  const face = (x, z, off = 0) => page.evaluate(([x, z, off]) => {
    const s = BO3D.debug.state(); BO3D.debug.yaw(Math.atan2(x - s.x, z - s.z) + off);
  }, [x, z, off]);
  try {
    await page.goto(url);
    await button('탐험 시작').waitFor();
    const { P, H } = await page.evaluate(() => ({ P: BO3D.world.P, H: BO.content3d.horeb }));
    const tier = ['t1', 't2', 't3'][tierIndex];
    await page.locator('.tier').nth(tierIndex).click();
    await button('탐험 시작').click();
    await page.locator('.route-opts .btn').filter({ hasText: '모세' }).click();
    await waitState('explore');

    // ── 11 · 양이 없는 곳: 출발 자리에서 양 떼 반대쪽 빈 들을 찍는다.
    await page.evaluate(() => BO3D.debug.yaw(-0.9)); // 타임머신·양 떼·산이 모두 화면 밖인 쪽
    await page.waitForTimeout(1200);
    await snap();
    assert.equal(await toast(), NOTHING, 'empty field');
    assert.equal((await state()).state, 'explore');

    // ── 11 · 너무 가까운 곳: 양 떼 안팎을 돌며 양이 화면을 가득 채운 자리를 찾는다 (양은 움직이므로 찾아서 찍는다).
    // 찍은 직후 양이 걸어 들어와 화면이 '알맞음'으로 바뀌면 화살표가 꺼지는 것이 맞으므로, 그때는 자리를 다시 찾는다 (최대 3번).
    let closeToast = '', arrow = null;
    for (let attempt = 0; attempt < 3 && !(arrow && arrow.visible); attempt++) {
      let close = false;
      search: for (const d of [4, 5, 3, 6, 2]) for (const ang of [0, 1, 2, 3, 4, 5]) for (const off of [2.4, 1.8, 3.1, 1.2]) {
        const ok = await page.evaluate(([d, ang, off]) => {
          const [fx, fz] = BO3D.world.P.flock, x = fx + d * Math.sin(ang), z = fz + d * Math.cos(ang);
          if (!BO3D.world.walkable(x, z)) return false;
          BO3D.debug.goto(x, z); BO3D.debug.yaw(Math.atan2(fx - x, fz - z) + off); return true;
        }, [d, ang, off]);
        if (!ok) continue;
        await page.waitForTimeout(450);
        // 양이 움직이므로, 느린 기기에서는 '너무 가까움'을 읽고 시험 도구가 단추를 누르는 사이에 양이 비켜 간다 (2차-10).
        // 그래서 페이지 안에서 매 화면 판정을 읽다가 '너무 가까움'이 세 화면 이어지면 그 자리에서 바로 사진 단추를 누른다.
        // 단추는 다음 화면에서 찍으므로, 판정과 찍는 순간 사이는 한 화면뿐이다.
        close = await page.evaluate(() => new Promise(done => {
          let streak = 0;
          const until = performance.now() + 2500;
          (function look() {
            streak = BO3D.horebCheck.flock() === 'close' ? streak + 1 : 0;
            if (streak >= 3) {
              document.querySelectorAll('.toast3').forEach(t => { t.hidden = true; t.textContent = ''; });
              document.querySelector('.cam3').click();
              return done(true);
            }
            if (performance.now() > until) return done(false);
            requestAnimationFrame(look);
          })();
        }));
        if (close) break search;
      }
      assert(close, 'a too-close spot near the flock must exist');
      await page.waitForFunction(() => [...document.querySelectorAll('.toast3')].some(t => !t.hidden && t.textContent) ||
        BO3D.debug.state().state !== 'explore');
      arrow = await page.evaluate(() => ({ visible: !document.querySelector('.photo-back3').hidden, flock: BO3D.horebCheck.flock() }));
      closeToast = await toast();
      // 단추를 누른 다음 화면에서 찍는 사이에 양이 걸어 들어와 무리가 사진에 알맞게 담기면 물음 1이 열리는 것이 맞다.
      // 그때는 판정이 틀린 것이 아니므로 화면을 새로 열어 처음부터 다시 한다 (아래 runFresh, 최대 3번).
      // 너무 가까운 사진에 물음이 열리는 잘못이라면 세 번 모두 여기서 떨어진다.
      if ((await state()).state !== 'explore' && (await dex()).includes('sheep'))
        throw Object.assign(new Error('flock walked into a fitting frame between the check and the shot'), { race: true });
      assert.equal((await state()).state, 'explore', 'a too-close photo must not open question 1');
      assert(arrow.visible || arrow.flock === 'ok', 'back arrow must show unless the flock already fits: ' + JSON.stringify(arrow));
    }
    assert(arrow.visible, 'back arrow at the bottom');
    {
      assert(closeToast.endsWith(CLOSE), 'too close: step back instead of "nothing": ' + closeToast);
      assert(!closeToast.includes('양'), 'the answer of question 1 must not be told');
      assert(!(await dex()).includes('sheep'));
      await shot('too-close');
      // ── 한 번의 위치 조정: 왼쪽 손가락을 아래로 밀어 뒤로 걷다가 흰 모서리가 뜨면 멈춘다.
      await page.evaluate(() => BO3D.debug.stick(0, -1));
      await page.waitForFunction(() => BO3D.horebCheck.flock() === 'ok', null, { timeout: 4000 });
      await page.evaluate(() => BO3D.debug.stick(0, 0));
      await page.locator('.photo-focus3:not(.wide)').waitFor({ state: 'visible' });
      assert.equal(await page.locator('.photo-back3').isVisible(), false);
      await shot('step-back');
      // 물러선 자리에서 찍는다. 느린 기기에서는 '알맞음'을 보고 단추를 누르는 사이에 양이 움직여 사진에 양 떼가 담기지 않는다
      // (전체 점검 안에서 이 다음 'detector'를 30초 기다리다 떨어진 까닭, 2차-10). 그래서 페이지 안에서 '알맞음'이 세 화면
      // 이어지는 순간 단추를 누르고, 그래도 안 찍히면 반 걸음 더 물러나 다시 찍는다 (아이도 그렇게 한다).
      for (let tries = 0; tries < 5 && (await state()).state === 'explore'; tries++) {
        const pressed = await page.evaluate(() => new Promise(done => {
          let streak = 0;
          const until = performance.now() + 3000;
          (function look() {
            streak = BO3D.horebCheck.flock() === 'ok' ? streak + 1 : 0;
            if (streak >= 3) {
              document.querySelectorAll('.toast3').forEach(t => { t.hidden = true; t.textContent = ''; });
              document.querySelector('.cam3').click();
              return done(true);
            }
            if (performance.now() > until) return done(false);
            requestAnimationFrame(look);
          })();
        }));
        if (pressed) await page.waitForFunction(() => [...document.querySelectorAll('.toast3')].some(t => !t.hidden && t.textContent) ||
          BO3D.debug.state().state !== 'explore');
        if ((await state()).state !== 'explore') break;
        await page.evaluate(() => BO3D.debug.stick(0, -1));
        await page.waitForTimeout(250);
        await page.evaluate(() => BO3D.debug.stick(0, 0));
        await page.waitForTimeout(300);
      }
    }
    await waitState('detector');
    assert((await dex()).includes('sheep'), 'flock photo after stepping back');
    await passSharonIntro(page);

    // ── 12 · 부품 셋. 9 · 부품 2와 말씀 조각 2.
    for (const [i, item] of H.quiz.entries()) {
      await panel.locator('[data-detector-quiz="' + i + '"]').waitFor();
      await button(item.q[tier].options.find(o => o.ok).label).click();
      await button('다음').click(); await button('계속 탐험하기').click();
      await waitState('explore');
      const [px, pz] = item.at;
      // 부품 2는 떨기나무 반대쪽(남쪽)을 보며 다가간다. 나머지는 탐험 길 쪽에서 다가간다.
      // dir은 다가가는 방향. 부품 2는 북쪽에서 남쪽을 보며 다가가 떨기나무(북쪽)를 등진다.
      const dir = [[0.3, -1], [-0.2, 1], [0.6, 0.8]][i];
      for (const d of [14, 10, 7, 5.5, 4.5, 3, 2.2]) {
        const n = Math.hypot(dir[0], dir[1]), x = px - dir[0] / n * d, z = pz - dir[1] / n * d;
        await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), [x, z]);
        await face(px, pz);
        await page.waitForTimeout(700);
        const cue = await page.evaluate(() => BO3D.horebCheck.part());
        assert(cue && cue.index === i, 'searching part ' + i);
        const marker = page.locator('.part-cue3');
        if (cue.dist > 5) {
          assert(cue.beamOnScreen, 'part ' + (i + 1) + ' light beam on screen at ' + d + 'm');
          assert.equal(await marker.isVisible(), false);
        } else {
          assert(cue.ghost, 'part ' + (i + 1) + ' outline at ' + d + 'm');
          assert(await marker.isVisible(), 'part ' + (i + 1) + ' hand marker at ' + d + 'm');
          const box = await marker.boundingBox();
          assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height, 'marker inside the screen');
          assert.equal(await marker.getAttribute('aria-label'), (await page.evaluate(i => ['톱니바퀴', '나침반 바늘', '등불 유리'][i], i)) + ' 줍기');
        }
        if (d === 3) await shot('part' + (i + 1) + '-3m');
        assert.equal(await found(), i, 'not collected before tapping or stepping on it');
      }
      // 가까이 멈춘 채 표식을 두 번 누른다. 한 번만 줍는다.
      await page.locator('.part-cue3').dblclick();
      await page.waitForTimeout(300);
      assert.equal(await found(), i + 1, 'tapping the marker collects the part once');
      assert.equal(await page.locator('.part-cue3').isVisible(), false);
      if (i === 1) {
        // 불은 이미 붙어 있다. 부품을 주운 순간에는 불 이야기가 뜨지 않는다.
        assert.equal((await state()).state, 'explore');
        assert.equal(await panel.isVisible(), false, 'fragment 2 must wait');
        assert(!(await page.locator('#game').innerText()).includes('불이 붙었'), 'no fire story before the bush is in view');
        assert.equal(await page.locator('.hud3 .obj span').innerText(), WAIT);
        assert(await page.locator('.track3').isVisible(), 'arrow toward the hill');
        await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), item.at); // 같은 자리를 밟아도 두 번 쌓이지 않는다
        await page.waitForTimeout(2000);
        assert.equal(await found(), 2); assert.equal((await state()).state, 'explore');
        await shot('part2-picked');
        // 조각 2를 보기 전에 다시 들어오면 부품 2 찾기부터 이어 간다. 다시 주워도 부품은 2개이고 조각 2를 놓치지 않는다.
        await page.reload(); await button('이어서 탐험하기').click();
        await waitState('explore');
        assert.equal(await found(), 1, 're-entry resumes the part 2 search');
        assert.equal(await page.locator('.hud3 .count').first().innerText(), '말씀 조각 1 / 3');
        await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), item.at);
        await page.waitForTimeout(400);
        await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), item.at);
        await page.waitForTimeout(600);
        assert.equal(await found(), 2, 'picked again once');
        assert(await page.evaluate(() => BO3D.horebCheck.waitingForBush()));
        await face(P.bush[0], P.bush[1]);
        await waitState('caption');
        assert.equal(await panel.locator('.q-kicker').innerText(), '말씀 조각 2 / 3');
        const bush = await page.evaluate(() => BO3D.horebCheck.bushOnScreen());
        const top = (await panel.boundingBox()).y;
        const hud = await page.locator('.hud3 .count').first().boundingBox();
        assert(bush.base.front && bush.top.front, 'bush in front');
        assert(bush.base.y < top - 10 && bush.top.y > hud.y + hud.height - 40, 'bush between HUD and fragment: ' + JSON.stringify(bush) + ' panel ' + top);
        assert(bush.base.x > 0 && bush.base.x < viewport.width);
        await page.waitForTimeout(500);
        await shot('fragment2-bush');
        await button('계속 탐험하기').click();
      } else if (i === 0) {
        await waitState('caption');
        await button('계속 탐험하기').click();
        if (await panel.locator('[data-sharon-gloss]').count()) await button('계속 탐험하기').click();
        // ── 21 · 가장 높은 봉우리. 물음 2로 가기 전, 산이 보이는 첫 부품 자리에서 찍는다.
        await panel.locator('[data-detector-quiz="1"]').waitFor();
      } else {
        await waitState('caption');
        assert.equal(await found(), 3);
      }
    }
    console.log(tag, '11 flock close/step-back, 12 three parts visible from 14m to 2.2m, 9 fragment 2 with bush · ok');
  } finally {
    assert.deepEqual(errors, [], 'browser errors');
    await page.close();
  }
}

// 21 · 봉우리: 양 떼 사진 뒤에 자유롭게 찍는다. 세로와 가로 화면 모두.
async function peak(browser, url, tierIndex, viewport, keepPhotos) {
  const tag = ['t1', 't2', 't3'][tierIndex] + '-' + viewport.width + 'x' + viewport.height;
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button', { name, exact: true });
  const dex = () => page.evaluate(() => BO3D.debug.dex());
  try {
    await page.goto(url);
    await page.locator('.tier').nth(tierIndex).click();
    await button('탐험 시작').click();
    await page.locator('.route-opts .btn').filter({ hasText: '모세' }).click();
    await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
    const s = await page.evaluate(() => BO3D.horebCheck.summit());
    const quiz = await page.evaluate(t => BO.content3d.horeb.quiz[0].q[t].options.find(o => o.ok).label, ['t1', 't2', 't3'][tierIndex]);
    await page.evaluate(() => { const [x, z] = BO3D.world.P.flock; BO3D.debug.goto(x + 6, z + 6); BO3D.debug.yaw(-3 * Math.PI / 4); });
    await page.waitForTimeout(2200);
    await button('사진 찍기').click();
    await passSharonIntro(page);
    await button(quiz).click(); await button('다음').click(); await button('계속 탐험하기').click();
    await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
    for (const [x, z] of [[3, 31], [-12, -6]]) {
      await page.evaluate(([x, z]) => BO3D.debug.goto(x, z), [x, z]);
      for (const [off, want] of [[0.6, false], [-0.6, false], [Math.PI, false], [1.6, false], [0, true]]) {
        await page.evaluate(([x, z, s, off]) => BO3D.debug.yaw(Math.atan2(s[0] - x, s[2] - z) + off), [x, z, s, off]);
        await page.waitForTimeout(900);
        const frame = page.locator('.photo-focus3.wide');
        assert.equal(await page.evaluate(() => BO3D.horebCheck.peak()), want, 'peak judgement ' + off);
        assert.equal(await frame.isVisible(), want, 'wide corners ' + off);
        if (want && x === 3) {
          await page.screenshot({ path: path.join(out, tag + '-peak.png') });
          if (keepPhotos) fs.copyFileSync(path.join(out, tag + '-peak.png'), path.join(photos, keepPhotos));
        }
        await button('사진 찍기').click();
        await page.waitForTimeout(500);
        assert.equal((await dex()).includes('horeb'), want, 'dex cell for the peak after shot at ' + off);
        if (want) break;
      }
      if (x === 3) {
        // 두 번째 자리(언덕 아래, 산에 더 가까움)에서도 같은 판정인지 새 도감으로 본다.
        await page.evaluate(() => localStorage.clear());
        await page.reload();
        await page.locator('.tier').nth(tierIndex).click();
        await button('탐험 시작').click();
        await page.locator('.route-opts .btn').filter({ hasText: '모세' }).click();
        await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
        await page.evaluate(() => { const [x, z] = BO3D.world.P.flock; BO3D.debug.goto(x + 6, z + 6); BO3D.debug.yaw(-3 * Math.PI / 4); });
        await page.waitForTimeout(2200);
        await button('사진 찍기').click();
        await passSharonIntro(page);
        await button(quiz).click(); await button('다음').click(); await button('계속 탐험하기').click();
        await page.waitForFunction(() => BO3D.debug.state().state === 'explore');
      }
    }
    // 도감의 안내는 게임 풍경을 찾는 말이다.
    await page.locator('.dex3').click();
    const cell = page.locator('.dexcell').filter({ hasText: '하나님의 산 호렙' });
    assert.equal(await cell.count(), 1);
    await button('닫기').click();
    console.log(tag, '21 peak: centred shot recorded, side sky and other ridges not · ok');
  } finally {
    assert.deepEqual(errors, [], 'browser errors');
    await page.close();
  }
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const save = process.env.SAVE_PHOTOS === '1';
  const browser = await chromium.launch({ proxy, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  try {
    const url = (await gameOrigin(browser)) + '/preview3d.html?q=low';
    // 양이 움직여 생기는 찍는 순간의 엇갈림만 화면을 새로 열어 다시 한다 (2차-10).
    const runFresh = async (...a) => {
      for (let i = 1; ; i++) {
        try { return await run(browser, ...a); }
        catch (e) { if (!e.race || i >= 3) throw e; console.log('race ' + i + ': ' + e.message + ' · reopen page'); }
      }
    };
    await runFresh(url, 0, { width: 390, height: 844 }, save && {
      'too-close': '동시10-03_뒤로물러나기.png', 'part1-3m': '동시10-03_부품윤곽_손표식.png', 'fragment2-bush': '동시10-03_떨기나무와_말씀조각2.png' });
    await runFresh(url, 2, { width: 844, height: 390 });
    await peak(browser, url, 0, { width: 390, height: 844 }, save && '동시10-03_봉우리_모서리.png');
    await peak(browser, url, 2, { width: 844, height: 390 });
    console.log('호렙 사진과 부품 · 세로 8~10세·가로 14~19세 · no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
