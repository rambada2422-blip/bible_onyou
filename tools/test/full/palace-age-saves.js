// 한 태블릿을 세 나이가 번갈아 쓸 때: 일곱째~열째 재앙의 하던 자리·장비·관찰 기록과 유월절 방의 단서가 나이마다 따로 남는다.
// 앞선 여섯 재앙은 마친 저장으로 시작한다. 검사하는 단서와 흔적은 모두 화면에서 손가락으로 찾는다.
// 나이는 아이가 실제로 바꾸는 길로 바꾼다: 원정 화면 → 둘째 재앙 다시 보기 → 부두 첫 화면의 나이 단추 → 앱을 닫았다 열기.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-age-saves');
const AGES = ['8~10세', '11~13세', '14~19세'];
const ORDINAL = { hail: '일곱째', locusts: '여덟째', darkness: '아홉째', passover: '열째' };
const SIX = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils'];
const CLUES = ['문', '식탁', '떠날 차림'];
const tablet = { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };

// 앞선 여섯 재앙까지 마친 원정 기록 (나이마다). 일곱째 재앙부터는 아무것도 심지 않는다.
function sixDone(ages) {
  const slots = {};
  for (const age of ages) slots[age] = { done: Object.fromEntries(SIX.map(id => [id, true])), note: {}, at: 'hail', departed: false };
  return { v: 1, tier: ages[0], sound: false, slots };
}

function device(context, origin, label) {
  const errors = [], log = [];
  let p;
  const started = Date.now();
  const mark = text => { log.push(text); console.log(label, Math.round((Date.now() - started) / 1000) + '초', text); };
  const shot = name => p.screenshot({ path: path.join(out, label + '-' + name + '.jpg'), quality: 82 });
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')));
  const status = age => p.evaluate(a => window.OnyouCampaign.status(a), age);
  // 앱을 켠다 (닫았다가 다시 켜는 것도 같다). 언제나 게임의 처음 화면이다.
  async function openApp() {
    if (p) await p.close();
    p = await context.newPage();
    p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(60000);
    p.on('pageerror', error => errors.push(error.message));
    await p.goto(origin + '/index.html');
    await p.locator('#campaign-open').waitFor();
  }
  async function openCampaign() {
    await p.locator('#campaign-open').tap();
    await p.locator('#campaign-list').waitFor();
  }
  // 나이 바꾸기: 둘째 재앙을 다시 열어 부두 첫 화면에서 나이 단추를 누른다. 그리고 앱을 닫았다 연다.
  async function switchAge(age) {
    if (!(await p.locator('#campaign-list').count())) { await openApp(); await openCampaign(); }
    await p.locator('[data-campaign-mission="frogs"]').tap();
    await p.waitForURL(/river-quay.*#frogs/);
    await p.locator('#age' + age).tap();
    await p.locator('#frogsOpen').tap();
    await p.waitForFunction(a => window.OnyouCampaign.tier() === a, age);
    await openApp(); await openCampaign();
    assert.match(await p.locator('.hub-head .who').innerText(), new RegExp(AGES[age] + ' 탐험대'));
    mark(AGES[age] + '로 바꿈');
  }
  // 원정 화면에서 그 재앙을 연다 (하던 재앙이면 이어 하기, 마친 재앙이면 다시 보기).
  async function openMission(id) {
    await p.locator('[data-campaign-mission="' + id + '"]').tap();
  }
  // 유월절 방에서 보이는 단서 이름들.
  async function roomClues() {
    await p.locator('.po-meal').waitFor();
    return (await p.locator('.po-chips .found').allInnerTexts()).map(text => text.replace('✓ ', '').trim());
  }
  async function findClue(name) {
    await p.locator('.po-pin').nth(CLUES.indexOf(name)).tap();
    await p.waitForFunction(n => [...document.querySelectorAll('.po-chips .found')].some(c => c.textContent.includes(n)), name);
  }
  async function leaveRoom() {
    await S.button(p, '← 원정 화면').tap();
    await p.locator('#campaign-list').waitFor();
  }
  // 일곱째~아홉째 재앙을 차례로 마치고 유월절 방 앞까지 간다.
  async function throughDarkness(age, { shade = false } = {}) {
    await openMission('hail');
    let card = await S.hail(p, { shade });
    assert.equal(card.first, 'true');
    await p.locator('#campaign-next').tap();
    card = await S.locusts(p); assert.equal(card.first, 'true');
    await p.locator('#campaign-next').tap();
    card = await S.darkness(p); assert.equal(card.first, 'true');
    assert.equal((await status(age)).count, 9);
    await p.locator('#campaign-family').tap();
    await p.locator('#campaign-family-card').waitFor();
    await p.locator('#campaign-next').tap();
    await p.locator('.po-meal').waitFor();
    mark(AGES[age] + ' · 일곱째~아홉째 재앙을 마치고 유월절 방에 들어섬');
    return card;
  }
  return { errors, log, mark, shot, saved, status, openApp, openCampaign, switchAge, openMission, roomClues, findClue, leaveRoom, throughDarkness,
    page: () => p };
}

/* 합격 조건: 8~10세가 문과 식탁을 보고, 11~13세가 다른 단서를 찾고 앱을 닫는다. 다시 열면 저마다 자기 단서만 남아 있다. */
async function roomRoundTrip(browser, origin) {
  const context = await browser.newContext(tablet);
  const d = device(context, origin, '왕복');
  try {
    await d.openApp();
    await d.page().evaluate(data => localStorage.setItem('onyou.campaign.v1', JSON.stringify(data)), sixDone([0, 1, 2]));
    await d.openApp(); await d.openCampaign();

    // 8~10세: 등불 가리개를 만들고, 유월절 방에서 문과 식탁을 살핀다.
    await d.throughDarkness(0, { shade: true });
    assert.deepEqual(await d.roomClues(), []);
    await d.findClue('문'); await d.findClue('식탁');
    assert.deepEqual(await d.roomClues(), ['문', '식탁']);
    await d.shot('01-8~10세-문과식탁');
    await d.leaveRoom();
    const youngKit = (await d.saved()).palace;
    assert.equal(youngKit.hailShade, 'crafted', '8~10세가 만든 등불 가리개');

    // 11~13세로 바꾼다. 이 아이는 아직 일곱째 재앙부터다.
    await d.switchAge(1);
    assert.equal((await d.status(1)).current.id, 'hail');
    await d.throughDarkness(1);
    assert.deepEqual(await d.roomClues(), [], '11~13세의 방에는 다른 아이가 찾은 단서가 보이지 않아야 함');
    await d.findClue('떠날 차림');
    assert.deepEqual(await d.roomClues(), ['떠날 차림']);
    await d.shot('02-11~13세-떠날차림');

    // 앱을 닫았다 열고 첫 나이로 돌아온다. 문과 식탁이 그대로 남아 있어야 한다.
    await d.switchAge(0);
    assert.equal((await d.status(0)).current.id, 'passover');
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), ['문', '식탁'], '8~10세가 찾아 둔 문과 식탁이 남아 있어야 함');
    await d.shot('03-8~10세-돌아옴');
    const back = (await d.saved()).palace;
    assert.equal(back.hailShade, 'crafted', '8~10세의 등불 가리개가 남아 있어야 함');
    for (const key of ['hailMarks', 'locustMarks', 'darknessMarks'])
      assert.deepEqual(back[key], youngKit[key], '8~10세의 관찰 기록(' + key + ')이 그대로여야 함');
    await d.leaveRoom();

    // 둘째 나이로 돌아가면 그 아이가 찾은 단서만 보인다.
    await d.switchAge(1);
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), ['떠날 차림'], '11~13세에게는 그 아이가 찾은 단서만 보여야 함');
    assert.notEqual((await d.saved()).palace.hailShade, 'crafted', '11~13세는 등불 가리개를 만들지 않았다');
    await d.shot('04-11~13세-돌아옴');
    d.mark('유월절 방 왕복 · 나이마다 자기 단서만 남음');

    // 마지막 단서를 찾아 열째 재앙을 마친다. 보상은 한 번만.
    await d.findClue('문'); await d.findClue('식탁');
    await S.button(d.page(), '그 밤의 기록으로').tap();
    let card = await S.midnight(d.page());
    assert.equal(card.first, 'true', '열째 재앙의 보상은 처음 한 번');
    assert.equal(card.total, '타임머신 부속 조각 10/10 · 도감 기록 10/10');
    assert.equal((await d.status(1)).count, 10);
    assert.equal((await d.status(0)).count, 9, '다른 나이의 기록은 늘지 않는다');
    await d.shot('05-11~13세-완료');
    return { context, d };
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '유월절 방 왕복: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    await context.close();
    throw error;
  }
}

module.exports = { device, sixDone, tablet, AGES, CLUES, ORDINAL };

if (require.main === module) (async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    const { context, d } = await roomRoundTrip(browser, origin);
    assert.deepEqual(d.errors, []);
    await context.close();
    console.log('나이별 저장 · 유월절 방 왕복 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
