/* 고센 수레 퍼즐 P1 · 3단계 도움과 막힘 복구 (고센 설계 8절, GPT 검토 4-2의 화면 흐름).
 * 배포한 한 파일(dist/expedition.html)을 휴대폰 크기 360×800에서 조작한다. 소리 없음, 동작 줄이기.
 *   작업대 전후 · 집 앞에서 방향 바꾸기 · 막힌 뒤 두 걸음 더 걷고 차례로 되돌리기 · 이력 소진 · 저장 재개 · 배달 · 도움 연타
 *   그리고 제목 아래와 흙 다지기 창의 '탐험대 이야기 · 수첩 속 모형' 표시, 나이별 글.
 *   흙 다지기 차례의 밀기 화살표 숨김, 낮은 가로 화면(844×390·667×375·568×320)의 단추 자리 (GPT 고센 B 3·5번, 12-16).
 * 모든 상태의 길 계산은 tools/test/kiln-hint.js가 따로 맞춰 본다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { openOfflineBundle } = require('../game-server');
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2] || path.resolve('dist/check/kiln-help'),
    file = process.argv[3] || path.resolve('dist/expedition.html');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, offline: true, reducedMotion: 'reduce' });
    const errors = [];
    context.on('weberror', (event) => errors.push(event.error().message));
    context.setDefaultTimeout(5000);
    const p = await openOfflineBundle(context, file, '#road');
    await p.evaluate(() => document.fonts.ready);
    // 8~10세로 놀고 있다고 둔다 (나이 칸만 쓴다. 원정 진행은 비워 둔다).
    const age = (tier) => p.evaluate((t) => localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: t, sound: false, slots: {} })), tier);
    await age(0);
    const keyDir = { n: 'ArrowUp', e: 'ArrowRight', s: 'ArrowDown', w: 'ArrowLeft' };
    const walk = async (str) => { for (const d of str) await p.keyboard.press(keyDir[d]); };
    const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1')));
    const hintButton = p.locator('#rd-hint');
    const view = async () => JSON.parse((await hintButton.getAttribute('data-view')) || 'null');
    const level = async () => Number(await hintButton.getAttribute('data-level'));
    const toast = () => p.locator('#rd-toast').innerText();
    const task = () => p.locator('#rd-task').innerText();
    const inv = async () => (await p.locator('#rd-inventory').innerText()).trim();
    const has = (sel, cls) => p.locator(sel).evaluate((el, c) => el.classList.contains(c), cls);
    const shot = async (name) => { await p.waitForTimeout(160); await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 84 }); };
    const press = async () => { await hintButton.click(); return view(); };
    // 지도에 그린 밀기 화살표가 가리키는 칸 ('x,y'). 화살표가 없으면 빈 글자.
    const push = async () => { await p.waitForTimeout(150); return (await p.locator('#rd-world').getAttribute('data-push')) ?? ''; };
    // 지도에 그린 이름표 두 개(목적지 이름표와 '빈 수레')가 겹치지 않는가 (12-16 GPT 총괄 지적: 320 화면에서 겹침)
    const tagsApart = async () => {
      await p.waitForTimeout(150);
      const t = JSON.parse((await p.locator('#rd-world').getAttribute('data-tags')) || 'null');
      assert(t && t.sign, '이름표 상자가 기록되어야 함');
      if (!t.cart) return true;
      const a = t.sign, b = t.cart;
      return a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
    };
    const menuRestart = async () => {
      await p.locator('#rd-menu').click();
      await p.getByRole('button', { name: '이 현장 다시 시작', exact: true }).click();
      await p.getByRole('button', { name: '다시 시작', exact: true }).click();
    };

    /* 1. 처음 자리: 모형 표시, 도움 1→2→3, 연타해도 3에 머묾 */
    assert.equal(await p.locator('#rd-model').innerText(), '탐험대 이야기 · 수첩 속 모형');
    assert(await p.locator('#rd-model').isVisible(), '제목 아래 모형 표시가 보인다');
    const fontSize = await p.locator('#rd-model').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    assert(fontSize >= 14, '모형 표시는 14px 이상 ' + fontSize);
    assert(await hintButton.isVisible());
    assert.equal(await hintButton.innerText(), '도움 ○○○');
    let v = await press();
    assert.equal(v.level, 1);
    assert.deepEqual(v.goal, { x: 4, y: 4 });
    assert.equal(v.stand, null, '1단계에서는 설 자리를 보여 주지 않는다');
    assert.match(await toast(), /빛나는 흙 작업대까지 빈 수레를 밀자/);
    assert(await has('#rd-toast', 'rd-sr-only'), '아랫줄에 같은 도움 글이 보이면 알림은 화면에 다시 띄우지 않는다 (화면 읽기 도구에만)');
    assert(await tagsApart(), '처음 자리에서 빈 수레와 흙 작업대 이름표가 겹치지 않는다');
    assert.equal(await inv(), '빛나는 흙 작업대까지 빈 수레를 밀자.', '알림이 사라져도 지금 할 일 아랫줄에 도움 글이 남는다');
    assert(await has('#rd-inventory', 'rd-hint-line'));
    v = await press();
    assert.equal(v.level, 2);
    assert.equal(v.block, null);
    assert.deepEqual(v.lane, [{ x: 4, y: 4 }], '막힘 없음 표시를 준다 (GPT 1-1)');
    assert.match(await toast(), /체크 표시 칸에는 수레를 막는 것이 없다\. 도움을 한 번 더 누르면 설 자리가 보인다/);
    assert.match(await inv(), /체크 표시 칸에는 수레를 막는 것이 없다/);
    v = await press();
    assert.equal(v.level, 3);
    assert.deepEqual(v.stand, { x: 2, y: 4, dx: 1, dy: 0 }, '지금 선 자리에서 동쪽');
    assert.match(await toast(), /지금 선 자리가 맞다/);
    assert.match(await p.locator('#rd-world').getAttribute('aria-label'), /도움 3단계: 지금 선 자리가 맞다/);
    await shot('01-start-help3');
    for (let i = 0; i < 6; i++) await hintButton.click();
    await p.keyboard.press('h');
    assert.equal(await level(), 3, '연타해도 3단계에 머문다');
    assert.equal(await hintButton.innerText(), '도움 ●●●');
    assert.deepEqual((await view()).stand, { x: 2, y: 4, dx: 1, dy: 0 });

    /* 2. 작업대: 밀면 1단계부터. 곁이면 흙 다지기 단추 강조, 멀면 곁의 한 칸 */
    assert.equal(await push(), '4,4', '처음 자리에서는 수레 곁이라 밀기 화살표가 보인다');
    await walk('e');
    assert.deepEqual((await st()).s.cart, { x: 4, y: 4 });
    assert.equal(await level(), 0, '수레를 밀면 도움은 처음부터');
    // 흙 다지기 차례에는 밀기 화살표를 그리지 않는다. 다음 할 일을 하나로 읽게 (GPT 고센 B 우선순위 5번, 12-16).
    assert.equal(await p.locator('#rd-act').innerText(), '흙 다지기');
    assert.equal(await push(), '', '빈 수레가 작업대에 닿아 흙 다지기 차례면 밀기 화살표를 숨긴다');
    assert.equal(await hintButton.innerText(), '도움 ○○○');
    assert.equal(await inv(), '‘흙 다지기’를 눌러 나무틀을 채우면 벽돌을 싣는다.', '작업대 곁에서는 수레를 밀라는 줄 대신 흙 다지기 (나무틀 창이 먼저 열린다)');
    assert(!(await has('#rd-inventory', 'rd-hint-line')));
    v = await press();
    assert.deepEqual(v.stand, { x: 3, y: 4, load: true }, '곁에 서 있으면 발밑 고리');
    assert(await has('#rd-act', 'rd-hint-act'), '흙 다지기 단추를 강조한다');
    assert.equal(await p.locator('#rd-act').innerText(), '흙 다지기');
    assert.match(await toast(), /빛나는 ‘흙 다지기’ 단추를 누르자/);
    assert.match(await inv(), /빛나는 ‘흙 다지기’ 단추를 누르자/);
    await shot('02-bench');
    await walk('w');
    assert(!(await has('#rd-act', 'rd-hint-act')), '멀어지면 단추 강조를 끈다');
    assert.equal(await level(), 1, '걷기는 단계를 그대로 둔다');
    v = await press();
    assert.equal(v.stand, null);
    assert.match(await toast(), /빈 수레는 흙 작업대에 있다\. 수레 바로 옆 칸에 서서 ‘흙 다지기’를 누르자/);
    v = await press();
    assert.deepEqual(v.stand, { x: 3, y: 4, load: true }, '멀면 3단계에서 곁의 한 칸');
    await walk('e');
    await p.locator('#rd-act').click();
    const clay = p.locator('#rd-dialog');
    assert.match(await clay.locator('.rd-model').innerText(), /탐험대 이야기 · 수첩 속 모형/, '흙 다지기 창에도 모형 표시');
    await shot('03-clay');
    await p.getByRole('button', { name: '손으로 고르게 누르기', exact: true }).click();
    for (let j = 0; j < 3; j++) await p.getByRole('button', { name: '흙을 한 겹 누르기', exact: true }).click();
    assert((await st()).s.loaded);
    // 실은 뒤에는 밀기 화살표가 다시 보이고, 되돌려 흙 다지기 차례로 오면 다시 숨는다. 걷기·밀기·판정은 그대로다.
    assert.equal(await push(), '5,4', '실은 수레 곁에서는 밀기 화살표가 다시 보인다');
    await p.locator('#rd-undo').click();
    assert(!(await st()).s.loaded, '되돌리면 싣기 전');
    assert.deepEqual((await st()).s.cart, { x: 4, y: 4 });
    assert.equal(await push(), '', '되돌려 흙 다지기 차례가 되면 밀기 화살표를 다시 숨긴다');
    await p.locator('#rd-act').click();
    await p.getByRole('button', { name: '손으로 고르게 누르기', exact: true }).click();
    for (let j = 0; j < 3; j++) await p.getByRole('button', { name: '흙을 한 겹 누르기', exact: true }).click();
    assert((await st()).s.loaded);
    assert.equal(await level(), 0, '실으면 앞의 도움을 지운다');
    v = await press();
    assert.deepEqual(v.goal, { x: 7, y: 3 }, '실은 뒤 목적지는 D');
    assert.match(await toast(), /이제 빛나는 말림터까지 수레를 밀자/);

    /* 3. 집 앞: 막는 칸은 집, 설 자리는 (5,5). 막힌 밀기와 걷기는 고리를 그대로 둔다 */
    await walk('e');
    assert.deepEqual((await st()).s.cart, { x: 5, y: 4 });
    await press();
    v = await press();
    assert.deepEqual(v.block, { x: 6, y: 4 }, '2단계 막는 칸은 집');
    assert.match(await toast(), /곧장 밀면 수레는 주황 테두리 칸 앞에서 멈춘다/);
    v = await press();
    assert.deepEqual(v.stand, { x: 5, y: 5, dx: 0, dy: -1 }, '3단계 설 자리는 (5,5), 북쪽으로');
    assert.match(await toast(), /민트색 고리가 있는 칸으로 걸어가서/);
    assert.equal(await inv(), '민트색 고리가 있는 칸으로 걸어가서 수레 쪽으로 밀자.');
    await shot('04-house-help3');
    const turn = (await st()).s.turn;
    await walk('e');
    assert.equal((await st()).s.turn, turn, '집에 막힌 밀기는 수를 쓰지 않는다');
    assert.equal(await level(), 3, '막힌 밀기는 단계를 그대로 둔다');
    await walk('s');
    assert.deepEqual((await view()).stand, { x: 5, y: 5, dx: 0, dy: -1 }, '걷는 동안 고리가 그대로다');
    await walk('e');
    assert.deepEqual((await view()).stand, { x: 5, y: 5, dx: 0, dy: -1 });
    assert.equal(await hintButton.innerText(), '도움 ●●●');
    assert.equal(await inv(), '지금 선 자리가 맞다. ‘수레 밀기’를 누르자.', '고리에 서면 아랫줄이 바로 바뀐다');
    assert.equal(await p.locator('#rd-act').innerText(), '수레 밀기');
    v = await press();
    assert.deepEqual(v.stand, { x: 5, y: 5, dx: 0, dy: -1 }, '고리에 서서 다시 눌러도 같은 고리');
    assert.match(await toast(), /지금 선 자리가 맞다/);

    /* 4. 배달: 도움 단추를 거두고, 점수와 기록은 도움과 상관없다 */
    await walk('nwnee');
    const done = await st();
    assert(done.s.delivered);
    assert(await hintButton.isHidden(), '배달하면 수레 도움을 끝낸다');
    assert.equal(done.s.pushes, 5);
    assert.deepEqual(Object.keys(done.s).filter((k) => /help|hint|stuck/i.test(k)), [], '도움은 저장하지 않는다');
    assert.equal(done.bestKiln.steps, done.s.steps);

    /* 5. 막힘: 한 번 알리고, 지금 할 일에 복구 행동, 되돌리기 강조. 두 걸음 더 걷고 차례로 되돌리기 */
    await menuRestart();
    assert.equal(await level(), 0);
    await walk('nes');
    await walk('s');
    assert(!(await has('#rd-undo', 'rd-hint-undo')), '아직은 풀 수 있다');
    await walk('s');
    assert.deepEqual((await st()).s.cart, { x: 3, y: 7 });
    assert.match(await toast(), /이 자리에서는 수레가 흙 작업대에 갈 수 없다/);
    assert.match(await task(), /↶ 되돌리기를 눌러 수레가 막히기 전으로 돌아가자/);
    assert(await has('#rd-undo', 'rd-hint-undo'), '되돌리기 단추를 강조한다');
    assert(!(await has('#rd-menu', 'rd-hint-menu')));
    assert.equal((await p.locator('#rd-inventory').innerText()).trim(), '', '막힌 동안 옆으로 돌아가자는 안내를 하지 않는다');
    v = await press();
    assert.deepEqual(v, { stuck: true, cart: { x: 3, y: 7 } }, '막힌 동안 도움은 수레만 가리킨다');
    assert.match(await toast(), /↶ 되돌리기를 눌러/);
    assert(!(await has('#rd-toast', 'rd-sr-only')), '막힌 동안에는 아랫줄이 비므로 알림을 화면에 띄운다');
    await press();
    v = await press();
    assert.deepEqual(v, { stuck: true, cart: { x: 3, y: 7 } }, '세 단계 모두 수레와 복구 행동만');
    await shot('05-stuck');
    await walk('wn');
    assert(await has('#rd-undo', 'rd-hint-undo'));
    await p.locator('#rd-undo').click();
    assert.match(await toast(), /아직 수레가 막힌 자리다/);
    await p.locator('#rd-undo').click();
    assert.match(await toast(), /아직 수레가 막힌 자리다/);
    await p.locator('#rd-undo').click();
    assert.deepEqual((await st()).s.cart, { x: 3, y: 6 });
    assert.match(await toast(), /이제 다시 수레가 흙 작업대에 갈 수 있다/);
    assert(!(await has('#rd-undo', 'rd-hint-undo')), '풀리면 강조를 지운다');
    assert.equal(await task(), '빈 수레를 흙 작업대 옆 표시까지 밀어라.');
    assert.equal(await view(), null);

    /* 6. 이력 소진: 되돌려도 풀 수 있는 자리가 없으면 다시 시작을 안내한다 (자동으로 하지 않는다) */
    await walk('s');
    for (let i = 0; i < 17; i++) await walk('we');
    assert.equal((await st()).undo.length, 32, '되돌리기 이력은 32개까지');
    assert.match(await task(), /되돌려도 수레가 막히기 전으로 못 간다\. 메뉴 ☰의 ‘이 현장 다시 시작’을 누르자/);
    assert(await has('#rd-menu', 'rd-hint-menu'), '메뉴 단추를 강조한다');
    assert(!(await has('#rd-undo', 'rd-hint-undo')), '풀 수 없는 이력만 남으면 되돌리기를 권하지 않는다');
    await press();
    assert.match(await toast(), /메뉴 ☰의 ‘이 현장 다시 시작’/);

    /* 7. 저장 재개: 다시 열어도 막힌 상태를 확인한다 */
    await p.reload();
    await p.evaluate(() => document.fonts.ready);
    assert.match(await task(), /메뉴 ☰의 ‘이 현장 다시 시작’/);
    assert(await has('#rd-menu', 'rd-hint-menu'));
    assert.equal(await level(), 0, '도움 단계는 저장하지 않는다');
    for (let i = 0; i < 32; i++) await p.locator('#rd-undo').click();
    assert(await p.locator('#rd-undo').isDisabled(), '이력이 끝나면 되돌리기는 꺼진다');
    assert.match(await task(), /이 현장 다시 시작/, '꺼진 단추를 권하지 않는다');
    assert.deepEqual((await st()).s.cart, { x: 3, y: 7 }, '자동으로 다시 시작하지 않는다');
    await menuRestart();
    assert.equal(await task(), '빈 수레를 흙 작업대 옆 표시까지 밀어라.');
    assert(!(await has('#rd-menu', 'rd-hint-menu')));

    /* 8. 나이별 글: 14~19세와 나이를 고르지 않은 때 */
    await age(2);
    await press();
    assert.match(await toast(), /첫 목적지는 빛나는 흙 작업대다\. 빈 수레를 그 칸까지 옮길 순서를 생각해 보자/);
    await p.evaluate(() => localStorage.removeItem('onyou.campaign.v1'));
    await press();
    assert.match(await toast(), /목적지 쪽으로 곧장 미는 길은 비어 있다/);
    await shot('06-older-help2');

    /* 9. 다시 시작하면 도움 단계도 처음부터 (수레가 같은 자리로 돌아와도) */
    assert.equal(await level(), 2);
    await menuRestart();
    assert.equal(await level(), 0, '다시 시작하면 도움 단계를 지운다');
    assert.equal((await press()).level, 1);

    /* 10. 수레 동선 다시 풀기(연습): 도움은 처음부터, 지난 최단 동선 잔상 위에 도움 표식을 그린다 (GPT 검토 2-4) */
    await p.locator('#rd-menu').click();
    await p.getByRole('button', { name: '수레 동선 다시 풀기', exact: true }).click();
    assert((await st()).practice, '연습으로 들어왔다');
    assert.equal(await level(), 0, '연습으로 들어가면 도움은 처음부터');
    await press();
    await press();
    v = await press();
    assert.deepEqual(v.stand, { x: 2, y: 4, dx: 1, dy: 0 }, '연습에서도 같은 도움');
    await shot('07-practice-help3');
    await p.locator('#rd-menu').click();
    await p.getByRole('button', { name: '원정 복귀', exact: true }).click();
    assert(!(await st()).practice);
    assert.equal(await level(), 0, '원정으로 돌아오면 도움은 처음부터');

    /* 11. 가장 작은 세로 화면 320×568: 두 줄 도움 글이 와도 아랫줄과 되돌리기 단추가 화면 안에 있다 (알림은 화면 아래로 잘릴 수 있다) */
    await age(0);
    await p.setViewportSize({ width: 320, height: 568 });
    await press();
    await press();
    assert.match(await inv(), /체크 표시 칸에는 수레를 막는 것이 없다/);
    assert(await tagsApart(), '320×568 처음 자리에서 이름표가 겹치지 않는다');
    for (const sel of ['#rd-inventory', '#rd-undo', '#rd-hint', '#rd-act']) {
      const box = await p.locator(sel).boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= 568, sel + ' 가 320×568 화면 안에 있다 ' + JSON.stringify(box));
    }
    await shot('08-320-help2');
    // 작업대 곁 아랫줄도 이 크기에서 되돌리기 단추를 화면 밖으로 밀지 않는다.
    await walk('e');
    assert.equal(await inv(), '‘흙 다지기’를 눌러 나무틀을 채우면 벽돌을 싣는다.');
    assert(await tagsApart(), '320×568 작업대 곁에서도 이름표가 겹치지 않는다 (수레가 작업대 칸에 있을 때)');
    for (const sel of ['#rd-inventory', '#rd-undo', '#rd-hint', '#rd-act']) {
      const box = await p.locator(sel).boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= 568, sel + ' 가 작업대 곁에서도 320×568 화면 안에 있다 ' + JSON.stringify(box));
    }
    await shot('09-320-bench');

    /* 12. 낮은 가로 화면: 도움 3단계와 막힘에서 '도움'·'되돌리기'·동작 단추가 첫 화면 안 (44px)
       GPT 고센 B 우선순위 3번 (12-16): 예전에는 844×390 도움 3단계에서 되돌리기 아래 9px가 잘렸다. */
    for (const [w, h] of [[844, 390], [667, 375], [568, 320]]) {
      await p.setViewportSize({ width: w, height: h });
      await menuRestart();
      for (let i = 0; i < 3; i++) await hintButton.click();
      assert.equal(await level(), 3);
      const firstScreen = async (label) => {
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.waitForTimeout(120);
        for (const sel of ['#rd-hint', '#rd-undo', '#rd-act']) {
          const box = await p.locator(sel).boundingBox();
          assert(box && box.y >= 0 && box.y + box.height <= h && box.height >= 44, `${sel} 가 ${w}×${h} ${label}에서 첫 화면 안에 44px로 있다 ${JSON.stringify(box)}`);
        }
      };
      await firstScreen('도움 3단계');
      await shot(`10-${w}x${h}-help3`);
      await walk('nesss');
      assert.deepEqual((await st()).s.cart, { x: 3, y: 7 });
      assert(await has('#rd-undo', 'rd-hint-undo'), '막히면 되돌리기를 강조한다');
      await firstScreen('막힘');
    }

    assert.deepEqual(errors, []);
    console.log('수레 도움 1→2→3·연타 3 유지 · 작업대 곁/멀리 · 집 앞 막힌 밀기·걷기에 고리 유지 · 배달 뒤 도움 끝');
    console.log('막힘 알림 한 번·복구 행동 줄·되돌리기 강조 · 두 걸음 뒤 세 번 되돌려 풀림 · 이력 32개 소진·저장 재개·다시 시작 안내 · 세 나이 글');
    console.log('흙 다지기 차례에는 밀기 화살표 숨김 (실은 뒤·되돌린 뒤 확인) · 낮은 가로 844×390·667×375·568×320에서 도움 3단계·막힘의 단추가 첫 화면 안');
    console.log('지금 할 일 아랫줄에 도움 글 (알림은 화면 읽기에만) · 다시 시작·연습 오가기에 단계 초기화 · 320×568에서 아랫줄과 단추가 화면 안, 이름표 겹침 0 (도움 2단계·작업대 곁) · no errors');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
