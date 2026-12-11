// 동시10-06 · 구름 기둥과 불 기둥: 관찰 일지의 낮 칸·밤 칸 도장 (검증21 1·13행, GPT 통과 기준 세 가지)
// 1. 어느 기록부터 봐도 낮·밤 칸이 맞게 찬다.  2. 같은 곳을 연타해 두 칸을 채울 수 없다.
// 3. 기록 전에도 두 풍경에 각각 해당 기둥이 이미 보인다.  그리고 세 나이 단계의 관문이 끝까지 열린다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const layoutIssues = require('../layout-issues');

const output = path.resolve(process.argv[2] || 'dist/check/pillar-stamps');

async function play(browser, url, age, order) {
  const context = await browser.newContext({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(10000);
  const button = name => page.getByRole('button', {name, exact:true});
  const cloud = page.locator('#ex09-cloud'), fire = page.locator('#ex09-fire');
  const cells = () => page.locator('.pillar-stamp-cell').allInnerTexts();
  const saved = () => page.evaluate(() => BO.app2d.state.pillarStamps || null);
  const shot = name => age === 0 && order === 'night' ? page.screenshot({path:path.join(output, name + '.png')}) : null;
  async function tapPicture(group, x, y) {
    const point = await page.locator(group).evaluate((drawing, coords) => {
      const p = new DOMPoint(...coords).matrixTransform(drawing.getScreenCTM());
      return {x:p.x, y:p.y};
    }, [x, y]);
    await page.touchscreen.tap(point.x, point.y);
  }
  try {
    await page.goto(url);
    await button('탐험 시작').tap();
    await page.locator('.tier').nth(age).tap();
    await button('출발 준비 완료').tap();
    await page.locator('.node.play').filter({hasText:'구름 기둥과 불 기둥'}).tap();
    await button('광야 길 따라가기').waitFor();

    // 3. 도장을 찍기 전에도 낮에는 구름 기둥, 밤에는 불 기둥이 이미 서 있다.
    assert.deepEqual(await cells(), ['낮 칸 · 빈 칸', '밤 칸 · 빈 칸']);
    assert(await cloud.isVisible(), '기록 전 낮 풍경에 구름 기둥이 보인다');
    await button('밤 풍경 보기').tap();
    assert(await fire.isVisible(), '기록 전 밤 풍경에 불 기둥이 보인다');
    assert(!(await cloud.isVisible()));
    assert.deepEqual(await cells(), ['낮 칸 · 빈 칸', '밤 칸 · 빈 칸'], '보는 때만 바꿔서는 칸이 차지 않는다');
    assert.equal(await saved(), null);

    if (order === 'day') {
      await button('낮 풍경 보기').tap();
      // 낮·밤을 바꾸지 않고 처음 낮 그대로 찍어도 이어서 하면 남는다.
      await page.reload();
      await button('이어서 탐험하기').tap();
      await button('광야 길 따라가기').waitFor();
    }
    const first = order === 'day' ? 0 : 1;
    if (order === 'lens') {
      // 손가락 대신 자판으로: 관찰경에서 밤의 기둥을 찍으면 밤 칸이 찬다.
      await button('휴의 관찰경 열기').tap();
      await page.getByRole('slider').focus();
      await page.keyboard.press('End');
      await button('사진 찍기').focus();
      await page.keyboard.press('Enter');
      await button('광야로 돌아가기').tap();
    } else {
      // 2. 같은 기둥을 여러 번 눌러도 지금 보는 때의 칸 하나만 찬다.
      const group = first ? '#ex09-fire' : '#ex09-cloud';
      for (let k = 0; k < 6; k++) await tapPicture(group, 540, 420);
    }
    assert(await (first ? fire : cloud).isVisible(), '기둥을 눌러도 보는 때가 바뀌지 않는다');
    const one = [['낮 칸 · 구름 기둥', '밤 칸 · 빈 칸'], ['낮 칸 · 빈 칸', '밤 칸 · 불 기둥']][first];
    assert.deepEqual(await cells(), one);
    assert.deepEqual(await saved(), [first === 0, first === 1]);
    assert.match(await page.locator('.look-prompt').innerText(), new RegExp((first ? '낮' : '밤') + ' 풍경'));
    await shot('one-cell-after-repeated-taps');

    // 빈 하늘을 누르면 도장은 찍히지 않고 기둥을 찾으라는 말이 나온다.
    if (order !== 'lens') {
      await tapPicture(first ? '#ex09-fire' : '#ex09-cloud', 170, 460);
      assert.deepEqual(await cells(), one);
    }
    // 새로 열어도 찍은 칸이 남아 있다.
    await page.reload();
    await button('이어서 탐험하기').tap();
    await button('광야 길 따라가기').waitFor();
    assert.deepEqual(await cells(), one);

    // 1. 다른 때로 바꿔 나머지 칸을 채운다.
    await button(first ? '낮 풍경 보기' : '밤 풍경 보기').tap();
    for (let k = 0; k < 3; k++) await tapPicture(first ? '#ex09-cloud' : '#ex09-fire', 540, 420);
    assert.deepEqual(await cells(), ['낮 칸 · 구름 기둥', '밤 칸 · 불 기둥']);
    assert.deepEqual(await saved(), [true, true]);
    assert.match(await page.locator('.look-prompt').innerText(), /두 칸이 다 찼어요/);
    assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
    await shot('both-cells');

    // 관문: 8~10세는 도장과 같은 답(낮=구름, 밤=불)을 두 번 더 묻지 않는다. 세 단계 모두 끝까지 열린다.
    const tier = await page.evaluate(() => BO.app2d.state.tier);
    const gates = await page.evaluate(t => BO.content.scenes['EX-09'].gates[t], tier);
    if (tier === 't1') {
      for (const g of gates) assert(!['구름 기둥', '불 기둥'].includes(g.options.find(o => o.ok).label), '도장과 같은 답을 다시 묻는 관문이 없다');
    }
    await button('광야 길 따라가기').tap();
    const next = page.locator('.sheet-foot .btn.onpaper').last();
    while (await page.locator('.sheet .narr').count()) await next.tap();
    for (const [i, g] of gates.entries()) {
      assert.match(await page.locator('.q-kicker').innerText(), new RegExp('관문 ' + (i + 1) + ' / ' + gates.length));
      if (g.type === 'choice') {
        const wrong = g.options.find(o => !o.ok);
        await page.locator('.opt', {hasText:wrong.label}).tap();
        assert(await button(i === gates.length - 1 ? '관문 통과' : '다음 관문').isDisabled(), '틀린 답으로는 관문이 열리지 않는다');
        await page.locator('.opt', {hasText:g.options.find(o => o.ok).label}).tap();
      } else if (g.type === 'find') {
        await button('찾아서 읽었어요').tap();
        await page.locator('.opt', {hasText:g.confirm.options.find(o => o.ok).label}).tap();
      } else if (g.type === 'findref') {
        const [ch, vs] = g.accept[0].split(':');
        const inputs = page.locator('.refin input');
        await inputs.nth(0).fill(ch); await inputs.nth(1).fill(vs);
        await page.locator('.refin .btn').tap();
      } else throw new Error('모르는 관문 ' + g.type);
      await button(i === gates.length - 1 ? '관문 통과' : '다음 관문').tap();
    }
    assert.match(await page.locator('.q-kicker').innerText(), /말씀 카드/);
    if (order === 'night') {
      // 장면을 마치고 새로 시작하면 두 칸이 비어 있다 (대표 2026-12-10).
      await page.locator('.sheet-foot .btn.onpaper').last().tap();
      await page.locator('.sheet-foot .btn.onpaper', {hasText:'시간표로 돌아가기'}).tap();
      await page.locator('.node.play').filter({hasText:'구름 기둥과 불 기둥'}).tap();
      await button('광야 길 따라가기').waitFor();
      assert.deepEqual(await cells(), ['낮 칸 · 빈 칸', '밤 칸 · 빈 칸'], '새로 시작하면 도장 칸을 비운다');
      assert.equal(await saved(), null);
    }
    assert.deepEqual(errors, []);
    console.log(new URL(url).pathname, tier, order === 'lens' ? '관찰경 사진(자판)부터' : order === 'day' ? '낮 칸부터' : '밤 칸부터',
      '· 기록 전 두 기둥 · 연타해도 한 칸 · 두 칸 · 관문 ' + gates.length + '개 통과');
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({proxy});
  try {
    await fs.mkdir(output, {recursive:true});
    const origin = await gameOrigin(browser);
    await play(browser, origin + '/web/index.html', 0, 'night');
    await play(browser, origin + '/web/index.html', 0, 'day');
    await play(browser, origin + '/web/index.html', 0, 'lens');
    await play(browser, origin + '/web/index.html', 1, 'day');
    await play(browser, origin + '/web/index.html', 2, 'night');
    await play(browser, origin + '/preview.html', 0, 'day');
    console.log('구름 기둥 낮·밤 도장 · 세 나이 · no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
