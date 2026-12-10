// 구름 기둥과 불 기둥 · 휴의 관찰 일지의 낮 칸·밤 칸 도장 (8~10세 놀이 검증 1·13번, GPT 검토 통과 기준 셋, 동시10-06).
// ① 어느 기록부터 봐도 낮·밤 칸이 맞게 찬다. ② 같은 곳을 연타해 두 칸을 채울 수 없다.
// ③ 기록 전에도 두 풍경에 각각 해당 기둥이 이미 보인다 (도장이 기둥을 나타나게 하지 않는다).
// 8~10세 관문은 같은 답(낮 구름·밤 불)을 다시 묻지 않는다. 11~13세·14~19세 관문도 끝까지 풀린다.
// 8~10세 관문 보기는 그림 고르기다. GPT 그림이 icons.js에 같은 이름으로 들어오면 자리 그림 대신 그 그림이 나온다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const layoutIssues = require('../layout-issues');

const output = path.resolve(process.argv[2] || 'dist/check/pillar-stamps');
const button = (page, name) => page.getByRole('button', {name, exact: true});
const chip = page => page.getByRole('button', {name: /^휴의 관찰 일지 · /});
const log = page => page.locator('dialog.pillar-log[open]');
const report = page => log(page).locator('.pillar-report').innerText();
const stamps = page => page.evaluate(() => BO.app2d.state.pillarStamps || [false, false]);
const slotLabel = (page, i) => log(page).locator('.pillar-log-slot').nth(i).getAttribute('aria-label');
const pressed = (page, i) => log(page).locator('.pillar-log-slot').nth(i).getAttribute('aria-pressed');

async function start(browser, url, {width = 390, height = 844, age = 0} = {}) {
  const page = await browser.newPage({viewport: {width, height}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(10000);
  await page.goto(url);
  await button(page, '탐험 시작').tap();
  await page.locator('.tier').nth(age).tap();
  await button(page, '출발 준비 완료').tap();
  await page.locator('.node.play').filter({hasText: '구름 기둥과 불 기둥'}).tap();
  await button(page, '광야 길 따라가기').waitFor();
  return {page, errors};
}

// 그림 자료(ex09.meta.json)의 자리를 일지 그림 위 손가락 위치로 바꿔 짚는다.
async function tapAt(page, x, y) {
  const box = await log(page).locator('.pillar-log-page img').boundingBox();
  await page.touchscreen.tap(box.x + x / 900 * box.width, box.y + y / 1200 * box.height);
}
async function tapRegion(page, id, fx = .5, fy = .5) {
  const r = await page.evaluate(id => BO.artMeta.ex09.regions.find(x => x.id === id), id);
  await tapAt(page, r.x + r.w * fx, r.y + r.h * fy);
}
async function openLog(page) {
  await chip(page).tap();
  await log(page).waitFor();
}
async function closeLog(page) {
  await button(page, '일지 덮기').tap();
  await log(page).waitFor({state: 'detached'});
}
// 새로 접속하면 첫 화면의 '이어서 탐험하기'로 같은 자리에 돌아온다.
async function resume(page) {
  await page.reload();
  await button(page, '이어서 탐험하기').tap();
}
const pageSource = page => log(page).locator('.pillar-log-page img').evaluate(img => decodeURIComponent(img.src));
// 관문 보기 셋이 모두 그림을 가진 그림 보기인지, 그림마다 자리 그림인지 GPT 그림인지를 센다.
const optionPictures = page => page.locator('.opts .opt').evaluateAll(list => list.map(b => ({
  pics: b.parentElement.classList.contains('pics'),
  art: b.querySelector('svg') ? (b.querySelector('svg').dataset.final ? 'final' : b.querySelector('svg').dataset.standIn ? 'stand-in' : 'icon') : 'none'
})));
// 8~10세로 들어와 관문 첫 물음까지 간다.
async function toGate(page) {
  // 관찰경·일지의 닫힘 처리(위치 저장)가 끝난 뒤에 단계를 정해야 덮어쓰이지 않는다.
  await page.locator('dialog[open]').waitFor({state: 'detached'});
  await page.waitForFunction(() => !document.querySelector('dialog'));
  await page.evaluate(() => {
    const s = BO.app2d.state;
    s.journey = {id: 'EX-09', tier: s.tier, step: 'beat-4'}; BO.app2d.save();
  });
  await resume(page);
  await button(page, '다음으로 가는 관문').tap();
}

// ③과 ②, 그리고 낮부터 보는 순서의 ①
async function dayFirst(browser, origin) {
  const {page, errors} = await start(browser, origin + '/index.html');
  try {
    assert(await page.locator('#ex09-cloud').isVisible(), '도장 전에도 도착 풍경에 구름 기둥이 보인다');
    assert.match(await chip(page).getAttribute('aria-label'), /낮 칸 비어 있음 · 밤 칸 비어 있음/);
    assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
    await openLog(page);
    assert.equal(await pressed(page, 0), 'true', '낮 풍경에서 열면 낮 기록부터 보인다');
    const dayBefore = await pageSource(page);
    assert(dayBefore.includes('id="ex09-cloud"') && !dayBefore.includes('id="ex09-fire"'), '도장 전 낮 기록에 구름 기둥이 그려져 있다');
    await button(page, '밤 칸 · 비어 있음').tap();
    const nightBefore = await pageSource(page);
    assert(nightBefore.includes('id="ex09-fire"') && !nightBefore.includes('id="ex09-cloud"'), '도장 전 밤 기록에 불 기둥이 그려져 있다');
    await button(page, '낮 칸 · 비어 있음').tap();
    assert.deepEqual(await page.evaluate(layoutIssues, 'dialog.pillar-log'), []);

    // 기둥이 아닌 곳은 무엇을 짚었는지만 알려 주고 도장을 찍지 않는다.
    await tapRegion(page, 'people', .5, .6);
    assert.equal(await report(page), '길을 걷는 백성이에요. 하나님이 무엇으로 길을 인도하셨는지 짚어 보세요.');
    await tapAt(page, 200, 250);
    assert.equal(await report(page), '그곳에는 찾는 것이 없어요. 하나님이 무엇으로 길을 인도하셨는지 짚어 보세요.');
    // 8~10세 일지 글은 두 문장을 넘지 않고, 읽어 주기 단추가 지금 알림을 읽는다.
    if (await page.evaluate(() => BO.app2d.canReadAloud)) assert(await log(page).getByRole('button', {name: '읽어 줘'}).isVisible());
    assert.deepEqual(await stamps(page), [false, false]);

    // 같은 곳을 다섯 번 연타해도 낮 칸 하나만 찬다.
    for (let k = 0; k < 5; k++) await tapRegion(page, 'pillar');
    assert.deepEqual(await stamps(page), [true, false]);
    assert.equal(await slotLabel(page, 0), '낮 칸 · 구름 기둥 도장');
    assert.equal(await slotLabel(page, 1), '밤 칸 · 비어 있음');
    assert.equal(await report(page), '낮 칸에는 이미 도장이 있어요. 이제 밤 칸을 눌러 보세요.');
    assert.equal(await pageSource(page), dayBefore, '도장은 그림을 바꾸지 않는다');
    await page.screenshot({path: path.join(output, 'repeat-one-slot.png')});

    // 칸 단추를 연타하는 것도 도장이 아니다.
    for (let k = 0; k < 3; k++) await button(page, '밤 칸 · 비어 있음').tap();
    assert.deepEqual(await stamps(page), [true, false]);
    assert.equal(await pressed(page, 1), 'true');
    assert.equal(await pageSource(page), nightBefore);
    await tapRegion(page, 'tents', .3, .5);
    assert.equal(await report(page), '백성이 친 장막이에요. 하나님이 무엇으로 빛을 비추셨는지 짚어 보세요.');
    await tapRegion(page, 'pillar');
    assert.deepEqual(await stamps(page), [true, true]);
    assert.equal(await slotLabel(page, 1), '밤 칸 · 불 기둥 도장');
    assert.equal(await report(page), '두 칸이 다 찼어요. 두루마리에서 출애굽기 13장 21절을 읽어 보세요.');
    await tapRegion(page, 'tents', .3, .5);
    assert.equal(await report(page), '백성이 친 장막이에요.', '찍은 칸에서는 찾으라는 말을 되풀이하지 않는다');
    assert.equal(await pageSource(page), nightBefore, '도장은 그림을 바꾸지 않는다');
    await page.screenshot({path: path.join(output, 'day-night-stamps.png')});

    // 일지의 두루마리는 같은 본문(출 13:17–22)의 13:21에서 펼쳐진다.
    await button(page, '두루마리 · 출 13:21').tap();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.verse), '13:21');
    assert.equal(await page.locator('.wf-verse').count(), 6);
    await button(page, '닫기').tap();
    await closeLog(page);
    assert.match(await chip(page).getAttribute('aria-label'), /낮 칸 구름 기둥 도장 · 밤 칸 불 기둥 도장/);

    // 새로고침 뒤에도 두 칸이 남는다.
    await resume(page);
    await button(page, '광야 길 따라가기').waitFor();
    assert.match(await chip(page).getAttribute('aria-label'), /낮 칸 구름 기둥 도장 · 밤 칸 불 기둥 도장/);
    await openLog(page);
    assert.equal(await slotLabel(page, 0), '낮 칸 · 구름 기둥 도장');
    assert.equal(await slotLabel(page, 1), '밤 칸 · 불 기둥 도장');
    await closeLog(page);

    // 관찰경 안에서도 같은 일지를 연다.
    await button(page, '휴의 관찰경 열기').tap();
    await button(page, '휴의 관찰 일지 열기').tap();
    await log(page).waitFor();
    await closeLog(page);
    await button(page, '광야로 돌아가기').tap();

    // 8~10세 관문: 낮 구름·밤 불을 다시 묻지 않는다. 길(13:17–18)과 떠나지 않음(13:22)을 묻는다.
    const gates = await page.evaluate(() => BO.content.scenes['EX-09'].gates.t1);
    assert(gates.every(g => !g.options.some(o => /구름 기둥|불 기둥/.test(o.label))), '도장과 같은 답을 묻는 관문이 남아 있지 않다');
    await toGate(page);
    assert.equal(await page.locator('.q-prompt').innerText(), '하나님은 백성을 어느 길로 이끄셨나요?');
    assert.deepEqual(await optionPictures(page), Array(3).fill({pics: true, art: 'stand-in'}), '길 보기 셋이 그림 보기다');
    const onward = page.locator('.sheet-foot .btn.onpaper');
    await button(page, '가까운 블레셋 땅의 길').tap();
    assert(await page.getByText('성경에서 확인해 볼까요?').isVisible());
    assert(await onward.isDisabled());
    await button(page, '홍해 쪽 광야 길').tap();
    assert(await page.getByText('성경에 그렇게 기록되어 있어요.').isVisible());
    assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
    await page.screenshot({path: path.join(output, 'gate-road.png')});
    await button(page, '다음 관문').tap();
    assert.equal(await page.locator('.q-prompt').innerText(), '백성 앞에 구름 기둥이나 불 기둥이 있던 때는 언제인가요?');
    assert.deepEqual((await optionPictures(page)).map(o => o.pics && o.art !== 'none'), [true, true, true], '때 보기 셋이 그림 보기다');
    assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), []);
    await page.screenshot({path: path.join(output, 'gate-time.png')});
    await button(page, '낮에만').tap();
    assert(await onward.isDisabled());
    await button(page, '낮에도 밤에도 늘').tap();
    await button(page, '관문 통과').tap();
    await page.locator('.vcard').first().waitFor();
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

// 밤부터 보는 순서의 ①: 밤 풍경에서 연 일지는 밤 기록부터 보이고, 그 칸만 찬다.
async function nightFirst(browser, origin) {
  const {page, errors} = await start(browser, origin + '/index.html');
  try {
    await button(page, '밤 풍경 보기').tap();
    assert(await page.locator('#ex09-fire').isVisible(), '도장 전에도 밤 풍경에 불 기둥이 보인다');
    await openLog(page);
    assert.equal(await pressed(page, 1), 'true', '밤 풍경에서 열면 밤 기록부터 보인다');
    await tapRegion(page, 'pillar', .5, .4);
    assert.deepEqual(await stamps(page), [false, true]);
    assert.equal(await report(page), '밤 칸에 불 기둥 도장을 찍었어요. 이제 낮 칸을 눌러 보세요.');
    await button(page, '낮 칸 · 비어 있음').tap();
    await tapRegion(page, 'pillar', .5, .4);
    assert.deepEqual(await stamps(page), [true, true]);
    assert.equal(await slotLabel(page, 0), '낮 칸 · 구름 기둥 도장');
    assert.equal(await slotLabel(page, 1), '밤 칸 · 불 기둥 도장');
    await closeLog(page);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

// 이야기와 관문 중에도 일지를 연다. 밤 대목에서 열면 밤 기록부터 보인다.
async function fromStory(browser, origin) {
  const {page, errors} = await start(browser, origin + '/index.html');
  try {
    await button(page, '광야 길 따라가기').tap();
    for (let k = 0; k < 3; k++) await button(page, '다음').tap();
    await openLog(page);
    assert.equal(await pressed(page, 1), 'true', '밤 대목(13:21)에서는 밤 기록부터');
    await closeLog(page);
    await button(page, '이전').tap();
    await openLog(page);
    assert.equal(await pressed(page, 0), 'true', '낮 대목(13:20–21)에서는 낮 기록부터');
    await tapRegion(page, 'pillar');
    await closeLog(page);
    assert.match(await chip(page).getAttribute('aria-label'), /낮 칸 구름 기둥 도장 · 밤 칸 비어 있음/);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

// 다른 두 나이도 일지가 같고, 관문은 바뀌지 않은 채 끝까지 풀린다.
async function otherAge(browser, origin, age) {
  const {page, errors} = await start(browser, origin + '/index.html', {age});
  try {
    await openLog(page);
    await tapRegion(page, 'pillar');
    assert.deepEqual(await stamps(page), [true, false]);
    await closeLog(page);
    const tier = await page.evaluate(() => BO.app2d.state.tier);
    const gates = await page.evaluate(tier => BO.content.scenes['EX-09'].gates[tier], tier);
    await button(page, '광야 길 따라가기').tap();
    for (let k = 0; k < 4; k++) await button(page, '다음').tap();
    await button(page, '다음으로 가는 관문').tap();
    for (const [k, g] of gates.entries()) {
      if (g.type === 'choice') await button(page, g.options.find(o => o.ok).label).tap();
      else if (g.type === 'find') {
        await button(page, '찾아서 읽었어요').tap();
        await button(page, g.confirm.options.find(o => o.ok).label).tap();
      } else if (g.type === 'findref') {
        const [ch, vs] = g.accept[0].split(':');
        const inputs = page.locator('.refin input');
        await inputs.nth(0).fill(ch); await inputs.nth(1).fill(vs);
        await page.locator('.refin .btn').tap();
      } else throw new Error('모르는 관문 종류: ' + g.type);
      await button(page, k === gates.length - 1 ? '관문 통과' : '다음 관문').tap();
    }
    await page.locator('.vcard').first().waitFor();
    assert.deepEqual(errors, []);
    return tier;
  } finally { await page.close(); }
}

// GPT 그림이 icons.js에 같은 이름으로 들어오면 자리 그림이 아니라 그 그림이 보인다 (코드는 고치지 않아도 된다).
async function finalArt(browser, origin) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(10000);
  const names = ['ex09-road-near', 'ex09-road-around', 'ex09-road-forest', 'ex09-time-day', 'ex09-time-night', 'ex09-time-always'];
  await page.route('**/js/icons.js', async route => {
    const response = await route.fetch();
    const art = names.map(n => `BO.icons['${n}'] = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" data-final="${n}"><rect width="64" height="64" fill="#abc"/></svg>';`).join('\n');
    await route.fulfill({response, body: (await response.text()) + '\n' + art});
  });
  try {
    await page.goto(origin + '/index.html');
    await button(page, '탐험 시작').tap();
    await page.locator('.tier').first().tap();
    await button(page, '출발 준비 완료').tap();
    await page.locator('.node.play').filter({hasText: '구름 기둥과 불 기둥'}).tap();
    await button(page, '광야 길 따라가기').waitFor();
    await toGate(page);
    assert.deepEqual(await optionPictures(page), Array(3).fill({pics: true, art: 'final'}), '길 보기에 GPT 그림');
    await button(page, '홍해 쪽 광야 길').tap();
    await button(page, '다음 관문').tap();
    assert.deepEqual(await optionPictures(page), Array(3).fill({pics: true, art: 'final'}), '때 보기에 GPT 그림');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

// 작은 화면·가로 화면·큰 글씨에서 일지의 단추와 그림이 잘리거나 가려지지 않는다.
async function sizes(browser, origin) {
  const seen = [];
  for (const [width, height, large] of [[320, 568], [568, 320], [844, 390], [360, 640, true]]) {
    const {page, errors} = await start(browser, origin + '/index.html', {width, height});
    try {
      if (large) await page.addStyleTag({content: 'html { font-size:150% !important; }'});
      assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), [], width + '×' + height + ' 도착 화면');
      await openLog(page);
      assert.deepEqual(await page.evaluate(layoutIssues, 'dialog.pillar-log'), [], width + '×' + height + ' 일지');
      await log(page).locator('.pillar-log-page').scrollIntoViewIfNeeded();
      await tapRegion(page, 'pillar');
      assert.deepEqual(await stamps(page), [true, false], width + '×' + height + ' 기둥 짚기');
      if (width === 568) await page.screenshot({path: path.join(output, 'landscape.png')});
      await closeLog(page);
      await toGate(page);
      if (large) await page.addStyleTag({content: 'html { font-size:150% !important; }'});
      assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), [], width + '×' + height + ' 그림 보기 관문');
      if (width === 320) await page.screenshot({path: path.join(output, 'gate-320.png')});
      assert.deepEqual(errors, []);
      seen.push(width + '×' + height + (large ? ' 글자 150%' : ''));
    } finally { await page.close(); }
  }
  return seen;
}

// 단일 HTML 판에서도 도장과 새로고침이 같다.
async function bundle(browser, origin) {
  const {page, errors} = await start(browser, origin + '/preview.html');
  try {
    await openLog(page);
    await tapRegion(page, 'pillar');
    await closeLog(page);
    await resume(page);
    await chip(page).waitFor();
    assert.match(await chip(page).getAttribute('aria-label'), /낮 칸 구름 기둥 도장 · 밤 칸 비어 있음/);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

(async () => {
  await fs.mkdir(output, {recursive: true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await dayFirst(browser, origin);
    await nightFirst(browser, origin);
    await fromStory(browser, origin);
    const tiers = [await otherAge(browser, origin, 1), await otherAge(browser, origin, 2)];
    await finalArt(browser, origin);
    const seen = await sizes(browser, origin);
    await bundle(browser, origin);
    console.log('관찰 일지 도장 · 낮부터·밤부터·이야기 중 · 연타 한 칸 · 도장 전 두 기둥 · 새로고침 · 8~10세 새 관문(그림 보기, GPT 그림 교체) · ' +
      tiers.join('·') + ' 관문 완주 · ' + seen.join(', ') + ' · 단일 HTML · no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
