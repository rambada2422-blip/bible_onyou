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
const SIX = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils'];
const CLUES = ['문', '식탁', '떠날 차림'];
const KIT_KEYS = ['hailVisit', 'locustVisit', 'darknessVisit', 'midnightVisit', 'hailShade', 'hailMarks', 'locustMarks', 'darknessMarks',
  'midnightMarks', 'midnightPack'];
const TEN = '타임머신 부속 조각 10/10 · 도감 기록 10/10';
const tablet = { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };

// 앞선 여섯 재앙까지 마친 저장 (나이마다): 원정 기록과, 셋째 재앙에서 만든 기름 등불. 일곱째 재앙부터는 아무것도 심지 않는다.
function sixDone(ages) {
  const slots = {};
  for (const age of ages) slots[age] = { done: Object.fromEntries(SIX.map(id => [id, true])), note: {}, at: 'hail', departed: false };
  return { v: 1, tier: ages[0], sound: false, slots };
}
async function seed(page, ages) {
  await page.evaluate(([ledger, list]) => {
    localStorage.setItem('onyou.campaign.v1', JSON.stringify(ledger));
    for (const age of list) localStorage.setItem('onyou.dust-yard.v1.' + age,
      JSON.stringify({ started: true, completed: true, step: 'family', wick: true, lamp: true }));
  }, [sixDone(ages), ages]);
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
  // 원정 화면의 '나이 바꾸기' 단추로 바꾼다. 다른 화면으로 가지 않고 그 자리에서 바뀐다.
  async function pickAge(age) {
    await p.locator('#campaign-age').tap();
    await p.locator('#campaign-age-dialog').waitFor();
    await p.locator('.age-pick[data-age="' + age + '"]').tap();
    await p.waitForFunction(a => !document.querySelector('#campaign-age-dialog') && window.OnyouCampaign.tier() === a, age);
    assert.match(await p.locator('.hub-head .who').innerText(), new RegExp(AGES[age] + ' 탐험대'));
    mark(AGES[age] + '로 바꿈 (원정 화면의 단추)');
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
    // 떠날 차림은 관찰경에 열린 그림에서 직접 짚어 찾는다 (2026-12-08 본편).
    if (name === '떠날 차림') await S.attireFoot(p);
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
  // '함께 관찰하기' 수첩: 사진에서 흔적 하나를 고르고, 예상을 고르고, 앞뒤 기록을 읽어 일지에 잇는다.
  const watchLabel = async () => (await p.locator('.watch-launch').innerText()).replace(/\s+/g, ' ').trim();
  async function watchTogether(pick) {
    const dialog = p.locator('.watch-dialog');
    await p.locator('.watch-launch').tap();
    await dialog.locator('.watch-photo img').evaluate(image => image.decode());
    await dialog.locator('.watch-spot').nth(pick).tap();
    await dialog.getByRole('button', { name: '다음 일 예상하기', exact: true }).tap();
    await dialog.locator('.watch-guess').nth(1 - pick).tap();
    await dialog.getByRole('button', { name: '그 뒤의 기록', exact: true }).tap();
    await dialog.getByRole('button', { name: '두 장면을 일지에 잇기', exact: true }).tap();
    const page = await dialog.locator('.watch-entry').innerText();
    await dialog.getByRole('button', { name: '왕궁으로', exact: true }).tap();
    // 수첩이 닫힌 뒤에 단추의 글이 바뀐다.
    await p.waitForFunction(() => !document.querySelector('.watch-dialog[open]') &&
      /발견 다시 보기/.test(document.querySelector('.watch-launch').textContent));
    return page;
  }
  // 지금 끼워져 있는 장비 칸 (하던 자리·장비·관찰 기록·방의 단서). 열려 있는지와 들어온 길은 화면을 열 때마다 바뀌므로 뺀다.
  async function kit() {
    const state = await saved(), palace = state.palace || {};
    const pick = { owner: state.campaignTier };
    for (const key of KIT_KEYS) if (palace[key] !== undefined) pick[key] = palace[key];
    if (state.passover && state.passover.tourRoom !== undefined) pick.tourRoom = state.passover.tourRoom;
    const watch = (palace.watchNotes || []).slice(6, 10);
    if (watch.some(Boolean)) pick.watch = watch.map(note => note || null);
    return JSON.parse(JSON.stringify(pick, (key, value) => key === 'active' || key === 'from' ? undefined : value));
  }
  return { errors, log, mark, shot, saved, status, kit, watchLabel, watchTogether, pickAge, openApp, openCampaign, switchAge, openMission, roomClues, findClue, leaveRoom, throughDarkness,
    page: () => p };
}

// 이미 마친 재앙을 다시 본다. 찍어 둔 표식과 꾸린 짐이 남아 있으므로, 물음에만 다시 답하며 다음 단추로 끝까지 간다.
async function replay(p, id, title) {
  await S.chapterTitle(p, title);
  const reward = p.locator('#campaign-reward[data-mission="' + id + '"]');
  for (let i = 0; i < 40 && !(await reward.count()); i++) {
    const before = await p.locator('.palace-screen').innerText();
    const need = p.locator('.palace-tour-need:not([hidden])');
    assert.equal(await need.count(), 0, '다시 볼 때 표식을 또 찾으라고 하지 않아야 함: ' + (await need.allInnerTexts()).join(' '));
    // 물음은 다시 답해야 다음으로 간다.
    const options = p.locator('.palace-panel .palace-option:visible');
    for (let j = 0; j < await options.count() && !(await S.palaceNext(p).isEnabled()); j++) await options.nth(j).tap();
    await S.palaceNext(p).tap();
    await p.waitForFunction(text => document.querySelector('#campaign-reward') ||
      document.querySelector('.palace-screen')?.innerText !== text, before);
  }
  return S.reward(p, id);
}

/* 합격 조건: 8~10세가 문과 식탁을 보고, 11~13세가 다른 단서를 찾고 앱을 닫는다. 다시 열면 저마다 자기 단서만 남아 있다. */
async function roomRoundTrip(browser, origin) {
  const context = await browser.newContext(tablet);
  const d = device(context, origin, '왕복');
  try {
    await d.openApp();
    await seed(d.page(), [0, 1, 2]);
    await d.openApp(); await d.openCampaign();

    // 8~10세: 등불 가리개를 만들고, 유월절 방에서 문과 식탁을 살핀다.
    let dark = await d.throughDarkness(0, { shade: true });
    assert.match(dark.kit, /가리개 맞추기/, '직접 만든 가리개를 아홉째 재앙의 장비함에서 쓴다');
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
    dark = await d.throughDarkness(1);
    assert.equal(dark.kit, '', '가리개를 만들지 않은 11~13세에게는 다른 아이의 가리개가 든 장비함이 열리지 않는다');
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

    // 완료 직후 다시 보기: 탐험 기록에서 원정 화면으로 나와 열째 재앙을 곧바로 다시 연다. 보상은 늘지 않는다.
    const p = () => d.page();
    await S.button(p(), '원정 화면으로').tap();
    await p().locator('#campaign-list').waitFor();
    await d.openMission('passover');
    card = await replay(p(), 'passover', '떠나라고 한 밤');
    assert.equal(card.first, 'false', '다시 본 열째 재앙은 보상을 또 주지 않는다');
    assert.equal(card.total, TEN);
    // 앱을 닫았다 열어 한 번 더 본다.
    await d.openApp(); await d.openCampaign();
    await d.openMission('passover');
    card = await replay(p(), 'passover', '떠나라고 한 밤');
    assert.equal(card.first, 'false'); assert.equal(card.total, TEN);
    assert.equal((await d.status(1)).count, 10);
    // 떠나는 길: 방에서 찾은 세 단서는 그대로다.
    await p().locator('#campaign-next').tap();
    await p().locator('.po-journey').waitFor();
    await S.depart(p());
    assert.equal((await d.status(1)).departed, true);
    assert.equal((await d.status(0)).departed, false, '다른 나이는 아직 떠나지 않았다');
    d.mark('11~13세 · 보상 한 번, 다시 보기 두 번 뒤에도 조각 10 · 도감 10');

    // 첫 나이가 돌아와 자기 방에서 마지막 단서를 찾는다. 이 아이의 보상도 한 번이다.
    await d.switchAge(0);
    assert.equal((await d.status(0)).count, 9);
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), ['문', '식탁'], '다른 나이가 원정을 마친 뒤에도 8~10세의 단서는 그대로');
    await d.findClue('떠날 차림');
    await S.button(p(), '그 밤의 기록으로').tap();
    card = await S.midnight(p());
    assert.equal(card.first, 'true', '8~10세도 자기 보상을 한 번 받는다');
    assert.equal(card.total, TEN);
    await S.button(p(), '원정 화면으로').tap();
    await d.openMission('passover');
    card = await replay(p(), 'passover', '떠나라고 한 밤');
    assert.equal(card.first, 'false'); assert.equal(card.total, TEN);
    assert.equal((await d.status(0)).count, 10); assert.equal((await d.status(1)).count, 10);
    assert.equal((await d.status(2)).count, 6, '원정을 하지 않은 나이의 기록은 그대로');
    d.mark('8~10세 · 자기 단서로 마치고 보상 한 번');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '유월절 방 왕복: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

/* 세 나이가 번갈아 쓴다. 재앙 한가운데서 멈춘 자리, 만든 장비, 찍은 흔적이 앱을 닫았다 열어도 나이마다 그대로다. */
async function threeAges(browser, origin) {
  const context = await browser.newContext(tablet);
  const d = device(context, origin, '세나이');
  const p = () => d.page();
  try {
    await d.openApp();
    await seed(p(), [2, 0, 1]);
    await d.openApp(); await d.openCampaign();

    // 14~19세: 일곱째 재앙의 우박 맞은 밭에서 흔적을 찍다가 앱을 닫는다.
    await d.openMission('hail');
    assert.equal(await S.hail(p(), { stop: true }), null);
    // 세 친구와 '함께 관찰하기'로 사진 속 흔적 하나와 예상을 일지에 남긴다.
    assert.match(await d.watchLabel(), /함께 관찰하기/);
    const olderPage = await d.watchTogether(1);
    assert.match(await d.watchLabel(), /발견 다시 보기/);
    const olderLeft = await d.kit();
    assert.equal(olderLeft.owner, 't3'); assert(olderLeft.hailVisit && olderLeft.hailMarks, '14~19세의 하던 자리와 흔적');
    assert.deepEqual(olderLeft.watch[0] && [olderLeft.watch[0].pick, olderLeft.watch[0].guess, olderLeft.watch[0].done], [1, 0, true]);
    d.mark('14~19세 · 우박 맞은 밭에서 멈춤');

    // 8~10세: 등불 가리개를 만들고 일곱째를 마친 뒤, 여덟째 재앙의 동풍을 두 칸 따라가다 멈춘다.
    await d.switchAge(0);
    await d.openMission('hail');
    await S.chapterTitle(p(), '들판을 때린 우박');
    assert.match(await d.watchLabel(), /함께 관찰하기/, '8~10세의 수첩에는 다른 나이가 남긴 관찰이 보이지 않아야 함');
    const youngPage = await d.watchTogether(0);
    assert.notEqual(youngPage, olderPage, '두 아이는 서로 다른 흔적을 골랐다');
    let card = await S.hail(p(), { shade: true });
    assert.equal(card.first, 'true');
    await p().locator('#campaign-next').tap();
    await S.chapterTitle(p(), '해를 가린 메뚜기 떼');
    for (let i = 0; i < 3; i++) await S.turn(p());
    await p().locator('.palace-panel .palace-option').first().tap();
    await S.palaceNext(p()).tap();
    await p().locator('[data-locust-view=field]').waitFor();
    await S.button(p(), '날아온 떼').tap(); await p().locator('[data-locust-view=east]').waitFor();
    for (let i = 0; i < 2; i++) await S.button(p(), '한 칸 따라가기').tap();
    const youngLeft = await d.kit();
    assert.equal(youngLeft.owner, 't1'); assert.equal(youngLeft.hailShade, 'crafted');
    assert.equal(youngLeft.locustVisit.locustEastDial, 2, '동풍을 두 칸 따라간 자리');
    await d.shot('01-8~10세-동풍두칸');
    d.mark('8~10세 · 가리개를 만들고 동풍 두 칸에서 멈춤');

    // 11~13세: 일곱째~아홉째를 마치고 유월절 방에서 식탁만 본다.
    await d.switchAge(1);
    await d.throughDarkness(1);
    assert.equal((await d.kit()).watch, undefined, '11~13세는 함께 관찰하기를 하지 않았다');
    await d.findClue('식탁');
    await d.leaveRoom();
    const middleLeft = await d.kit();
    assert.equal(middleLeft.owner, 't2'); assert.equal(middleLeft.tourRoom.seen, 2);
    assert.equal(middleLeft.hailShade, undefined, '11~13세는 가리개를 만들지 않았다');

    // 두 바퀴 돈다. 돌아올 때마다 저마다 멈춘 자리에서 열린다.
    for (let round = 1; round <= 2; round++) {
      await d.switchAge(2);
      assert.match(await p().locator('#campaign-note').innerText(), /^하던 일 · \S/);
      await d.openMission('hail');
      await S.chapterTitle(p(), '들판을 때린 우박');
      await p().locator('[data-hail-view=field]').waitFor();
      assert.deepEqual(await d.kit(), olderLeft, round + '바퀴 · 14~19세의 자리와 흔적');
      assert.match(await d.watchLabel(), /발견 다시 보기/, round + '바퀴 · 14~19세가 일지에 이은 관찰');
      if (round === 1) await d.shot('02-14~19세-우박밭-돌아옴');

      await d.switchAge(0);
      await d.openMission('locusts');
      await S.chapterTitle(p(), '해를 가린 메뚜기 떼');
      await p().locator('[data-locust-view=east]').waitFor();
      assert.deepEqual(await d.kit(), youngLeft, round + '바퀴 · 8~10세의 자리와 장비');
      if (round === 1) await d.shot('03-8~10세-동풍-돌아옴');

      await d.switchAge(1);
      await d.openMission('passover');
      assert.deepEqual(await d.roomClues(), ['식탁'], round + '바퀴 · 11~13세의 단서');
      await d.leaveRoom();
      assert.deepEqual(await d.kit(), middleLeft, round + '바퀴 · 11~13세의 기록');
      d.mark(round + '바퀴 · 세 나이가 저마다 멈춘 자리에서 다시 열림');
    }

    // 멈춘 자리에서 이어서 끝낼 수 있다.
    await d.switchAge(2);
    await d.openMission('hail');
    card = await S.hail(p(), { resume: true });
    assert.equal(card.first, 'true'); assert.equal((await d.status(2)).count, 7);
    await d.switchAge(0);
    await d.openMission('locusts');
    await p().locator('[data-locust-view=east]').waitFor();
    for (let i = 0; i < 2; i++) await S.button(p(), '한 칸 따라가기').tap();
    await S.button(p(), '지나간 밭').tap(); await p().locator('[data-locust-view=field]').waitFor();
    await S.button(p(), '잎이 사라진 줄기').tap(); await S.button(p(), '빈 수확 바구니').tap();
    await S.palaceNext(p()).tap(); await p().locator('[data-locust-view=west]').waitFor();
    for (let i = 0; i < 4; i++) await S.button(p(), '한 칸 따라가기').tap();
    await S.turn(p()); await S.turn(p());
    card = await S.reward(p(), 'locusts');
    assert.equal(card.first, 'true'); assert.equal((await d.status(0)).count, 8);
    // 8~10세가 만든 가리개는 아홉째 재앙의 장비함까지 간다.
    await p().locator('#campaign-next').tap();
    card = await S.darkness(p());
    assert.match(card.kit, /가리개 맞추기/, '8~10세의 등불 가리개가 장비함에 있어야 함');
    assert.equal((await d.status(1)).count, 9); assert.equal((await d.status(2)).count, 7);
    d.mark('멈춘 자리에서 이어서 마침 · 가리개가 아홉째 재앙까지 감');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '세 나이 전환: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

/* 원정 화면의 '나이 바꾸기' 단추. 화면을 떠나지 않고 나이를 바꾸고, 그 나이의 방과 장비가 열린다. */
async function ageButton(browser, origin) {
  const context = await browser.newContext(tablet);
  const d = device(context, origin, '나이단추');
  const p = () => d.page();
  try {
    await d.openApp();
    // 나이를 아직 고르지 않은 새 기기에는 단추가 없다 (나이는 첫째 재앙에서 고른다).
    await d.openCampaign();
    assert.equal(await p().locator('#campaign-age').count(), 0);
    await seed(p(), [0, 1, 2]);
    await d.openApp(); await d.openCampaign();

    await d.throughDarkness(0, { shade: true });
    await d.findClue('문'); await d.findClue('식탁');
    await d.leaveRoom();
    const youngLeft = await d.kit();

    // 창: 세 나이와 저마다 어디까지 했는지가 보이고, 지금 나이가 눌려 있다. 단추는 손가락으로 누를 만큼 크다.
    const age = p().locator('#campaign-age');
    assert.equal((await age.innerText()).trim(), '나이 바꾸기');
    const size = await age.boundingBox();
    assert(size.width >= 44 && size.height >= 44, '나이 바꾸기 단추의 크기');
    await age.tap();
    const dialog = p().locator('#campaign-age-dialog');
    await dialog.waitFor();
    const picks = dialog.locator('.age-pick');
    assert.deepEqual((await picks.allInnerTexts()).map(text => text.replace(/\s*\n\s*/g, ' | ')), [
      '8~10세 · 지금 | 열 재앙 9/10 · 다음은 열째 재앙',
      '11~13세 | 열 재앙 6/10 · 다음은 일곱째 재앙',
      '14~19세 | 열 재앙 6/10 · 다음은 일곱째 재앙']);
    assert.deepEqual(await picks.evaluateAll(list => list.map(b => b.getAttribute('aria-pressed'))), ['true', 'false', 'false']);
    for (const box of await picks.evaluateAll(list => list.map(b => b.getBoundingClientRect().height))) assert(box >= 44);
    const fits = await dialog.evaluate(node => { const r = node.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; });
    assert(fits, '창이 화면 안에 들어와야 함');
    await d.shot('01-나이바꾸기-창');
    // 그대로 두기: 아무것도 바뀌지 않는다.
    await S.button(p(), '그대로 두기').tap();
    await p().waitForFunction(() => !document.querySelector('#campaign-age-dialog'));
    assert.equal(await p().evaluate(() => window.OnyouCampaign.tier()), 0);
    assert.equal(await p().evaluate(() => document.activeElement && document.activeElement.id), 'campaign-age', '창을 닫으면 누른 단추로 돌아온다');
    // 지금 나이를 다시 골라도 그대로다.
    await d.pickAge(0);
    assert.deepEqual(await d.kit(), youngLeft);

    // 11~13세로 바꾼다. 화면은 원정 화면 그대로이고, 이 아이의 다음 재앙이 보인다.
    await d.pickAge(1);
    assert.match(p().url(), /index\.html#campaign$/);
    assert.equal((await p().locator('#campaign-continue').innerText()).trim(), '이어 하기 · 일곱째 재앙 · 우박과 두 밭');
    assert.equal((await p().locator('#campaign-rewards').innerText()).trim(), '타임머신 부속 조각 6/10 · 도감 기록 6/10');
    const dark = await d.throughDarkness(1);
    assert.equal(dark.kit, '', '가리개를 만들지 않은 11~13세에게는 장비함이 열리지 않는다');
    assert.deepEqual(await d.roomClues(), [], '11~13세의 방에는 다른 아이의 단서가 보이지 않아야 함');
    await d.findClue('떠날 차림');
    await d.leaveRoom();

    // 앱을 닫지 않고 단추만으로 오간다.
    await d.pickAge(0);
    assert.equal((await p().locator('#campaign-continue').innerText()).trim(), '이어 하기 · 열째 재앙 · 유월절의 밤과 출발');
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), ['문', '식탁'], '단추로 돌아온 8~10세의 단서');
    await d.shot('02-8~10세-단추로-돌아옴');
    await d.leaveRoom();
    assert.deepEqual(await d.kit(), youngLeft, '8~10세의 장비와 관찰 기록이 그대로');
    await d.pickAge(1);
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), ['떠날 차림'], '단추로 돌아온 11~13세의 단서');
    // 앱을 닫았다 열어도 고른 나이와 그 방이 그대로다.
    await d.openApp(); await d.openCampaign();
    assert.match(await p().locator('.hub-head .who').innerText(), /11~13세 탐험대/);
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), ['떠날 차림']);
    await d.leaveRoom();
    // 창을 뒤로 가기 글쇠(Esc)로 닫아도 바뀌지 않는다.
    await p().locator('#campaign-age').tap();
    await p().locator('#campaign-age-dialog').waitFor();
    await p().keyboard.press('Escape');
    await p().waitForFunction(() => !document.querySelector('#campaign-age-dialog'));
    assert.equal(await p().evaluate(() => window.OnyouCampaign.tier()), 1);
    d.mark('나이 바꾸기 단추 · 화면을 떠나지 않고 오가도 나이마다 자기 방과 장비');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '나이 바꾸기 단추: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

/* 예전 저장. 예전 판(나이가 바뀌면 지우던 때)의 화면을 손가락으로 조작해 저장을 만들고, 지금 판으로 두 번 연다.
 * oldKit: 예전 판에서 이 자리에 있던 함수. 지금 판의 app.js에서 adoptKitTier만 이것으로 바꿔 끼워 예전 판을 되살린다. */
const WIPING = `function adoptKitTier() {
    var tier = app.state.tier;
    if (app.state.campaignTier && app.state.campaignTier !== tier) {
      var palace = app.state.palace;
      if (palace) ['hailVisit', 'locustVisit', 'darknessVisit', 'midnightVisit', 'hailShade', 'hailMarks', 'locustMarks',
        'darknessMarks', 'midnightMarks', 'midnightPack'].forEach(function (key) { delete palace[key]; });
      if (app.state.passover) delete app.state.passover.tourRoom;
    }
    app.state.campaignTier = tier;
    save();
  }
`;
// 그보다 앞선 판: 장비의 주인을 적지 않았다.
const OWNERLESS = 'function adoptKitTier() {}\n';
async function oldBuild(context, body) {
  const source = await fs.readFile(path.join(__dirname, '../../../web/js/app.js'), 'utf8');
  const from = source.indexOf('  function adoptKitTier(before) {'), to = source.indexOf('  function passoverRoomSeen() {');
  assert(from > 0 && to > from, 'app.js에서 adoptKitTier를 찾지 못했습니다. 예전 판을 되살리는 자리를 고쳐 주세요');
  const old = source.slice(0, from) + '  ' + body + source.slice(to);
  await context.route('**/js/app.js', route => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: old }));
  return () => context.unroute('**/js/app.js');
}

async function oldSave(browser, origin) {
  const context = await browser.newContext(tablet);
  const d = device(context, origin, '예전저장');
  const p = () => d.page();
  try {
    const newBuild = await oldBuild(context, WIPING);
    await d.openApp();
    await seed(p(), [1, 0, 2]);
    await d.openApp(); await d.openCampaign();
    // 예전 판: 11~13세가 방에서 떠날 차림을 찾았다. 그 뒤 8~10세가 원정을 이어 가자 그 기록은 지워졌다.
    await d.throughDarkness(1);
    await d.findClue('떠날 차림');
    await d.switchAge(0);
    await d.throughDarkness(0, { shade: true });
    assert.deepEqual(await d.roomClues(), []);
    await d.findClue('문'); await d.findClue('식탁');
    await d.leaveRoom();
    const old = await d.saved();
    assert.equal(old.campaignTier, 't1'); assert.equal(old.kitStash, undefined, '예전 저장에는 간직한 칸이 없다');
    assert.equal(old.passover.tourRoom.seen, 3);
    const oldKit = await d.kit();
    d.mark('예전 판으로 저장을 만듦 · 8~10세의 문과 식탁, 11~13세의 기록은 지워진 상태');

    // 지금 판으로 두 번 연다. 원래 나이(8~10세)에서 그대로 이어진다.
    await newBuild();
    for (let time = 1; time <= 2; time++) {
      await d.openApp(); await d.openCampaign();
      assert.equal((await d.status(0)).current.id, 'passover');
      await d.openMission('passover');
      assert.deepEqual(await d.roomClues(), ['문', '식탁'], time + '번째로 연 예전 저장 · 8~10세의 단서');
      await d.leaveRoom();
      assert.deepEqual(await d.kit(), oldKit, time + '번째로 연 예전 저장 · 장비와 관찰 기록이 그대로');
      assert.equal((await d.saved()).kitStash, undefined, '같은 나이로 열기만 하면 저장 모양이 바뀌지 않는다');
      if (time === 1) await d.shot('01-처음열기-8~10세');
    }
    // 예전에 지워진 11~13세의 발견은 지어내지 않는다. 그 아이의 방은 빈 채로 열리고, 마친 재앙의 수는 그대로다.
    await d.switchAge(1);
    assert.equal((await d.status(1)).count, 9);
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), [], '지워진 발견을 채워 넣지 않는다');
    const blank = await d.kit();
    assert.deepEqual(Object.keys(blank).sort(), ['owner', 'tourRoom']);
    assert.equal(blank.tourRoom.seen, 0);
    await d.shot('02-11~13세-빈방');
    await d.findClue('식탁');
    // 다시 8~10세. 이제는 나이마다 남는다.
    await d.switchAge(0);
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), ['문', '식탁']);
    await d.leaveRoom();
    assert.deepEqual(await d.kit(), oldKit);
    await d.switchAge(1);
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), ['식탁']);
    d.mark('예전 저장을 두 번 열고, 나이를 오가도 원래 나이의 기록이 그대로');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '예전 저장: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

/* 주인이 적히지 않은 예전 저장: 장비는 그때 이 화면이 쓰던 나이의 것이다. 다른 나이가 원정을 이어도 섞이지 않는다. */
async function ownerlessSave(browser, origin) {
  const context = await browser.newContext(tablet);
  const d = device(context, origin, '주인없는저장');
  const p = () => d.page();
  try {
    const newBuild = await oldBuild(context, OWNERLESS);
    await d.openApp();
    await seed(p(), [1, 0, 2]);
    await d.openApp(); await d.openCampaign();
    await d.throughDarkness(1);
    await d.findClue('문');
    await d.leaveRoom();
    const old = await d.saved();
    assert.equal(old.campaignTier, undefined); assert.equal(old.tier, 't2');
    const oldKit = { ...await d.kit(), owner: 't2' };
    // 그 뒤 원정의 나이만 8~10세로 바뀌었다.
    await d.switchAge(0);
    await newBuild();
    await d.openApp(); await d.openCampaign();
    assert.equal((await d.status(0)).current.id, 'hail');
    await d.openMission('hail');
    await S.chapterTitle(p(), '들판을 때린 우박');
    const young = await d.kit();
    assert.equal(young.owner, 't1'); assert.equal(young.hailMarks, undefined, '8~10세는 다른 나이의 흔적을 물려받지 않는다');
    assert.equal(young.tourRoom, undefined);
    // 원래 나이로 돌아오면 그대로 이어진다.
    await d.switchAge(1);
    await d.openMission('passover');
    assert.deepEqual(await d.roomClues(), ['문'], '원래 나이에서 이어져야 함');
    await d.leaveRoom();
    assert.deepEqual(await d.kit(), oldKit);
    d.mark('주인이 적히지 않은 예전 저장도 원래 나이에서 이어짐');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '주인 없는 예전 저장: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

module.exports = { device, sixDone, tablet, AGES, CLUES };

if (require.main === module) (async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    const only = process.env.AGE_SAVES;
    const parts = { room: roomRoundTrip, ages: threeAges, button: ageButton, old: oldSave, ownerless: ownerlessSave };
    for (const [name, part] of Object.entries(parts)) if (!only || only === name) await part(browser, origin);
    console.log('나이별 저장 · 유월절 방 왕복과 보상 한 번, 세 나이 전환, 나이 바꾸기 단추, 앱 재실행, 예전 저장 두 번 열기 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
