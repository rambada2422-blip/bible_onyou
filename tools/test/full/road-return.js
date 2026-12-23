// 후반 원정 · 시내산·성막·귀환 구간: 아이가 시내산에서 직접 찍은 사진 한 장이
// 성막과 타임머신을 거쳐 연구실의 최현 박사에게, 그리고 수첩까지 같은 사진으로 따라가는지 본다.
// 사진을 건네기 직전에 닫았다 열기, 건네기를 빠르게 두 번 누르기, 마친 구간 다시 보기도 손가락 조작으로 본다.
// (구간 시험이라 '광야까지 마친 저장'을 심고 시작한다. 새 게임에서 연구실까지의 완주는 road-complete.js가 맡는다.)
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/road-return');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function desertDone(p, origin, age, also = []) {
  await p.goto(origin + '/index.html');
  await p.evaluate(({ ids, age, also }) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    const road = { done: { sea: true, desert: true }, note: {}, marks: {
      sea: { route: 'shelf', light: true, traveler: true, back: 0, slips: 0 },
      desert: { turns: 14, waits: 2, sun: 6, water: 2, rests: 0, tired: false } } };
    const slot = { done, note: {}, at: 'passover', departed: true, road };
    const slots = { [age]: slot };
    for (const other of also) slots[other] = JSON.parse(JSON.stringify(slot));
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: age, sound: false, slots }));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: tier.id, char: tier.char, done: {}, cards: [], notes: {}, routed: false }));
  }, { ids: TEN, age, also });
}

// 시내산에서 성막까지, 그리고 성막에서 연구실의 '건네기 직전'까지. 완주 시험(road-complete.js)도 이 걸음을 쓴다.
async function sinaiToLab(p, plan, shot = async () => {}) {
  const road = () => p.evaluate(age => window.OnyouCampaign.roadStatus(age), plan.age);
  await p.getByRole('heading', { name: '시내산 앞의 진영', level: 1 }).waitFor();
  const sinai = await R.sinai(p, { free: plan.free });
  await shot('시내산-찍은-사진');
  await R.button(p, '금송아지 사건으로').tap();
  await p.getByRole('heading', { name: '금송아지 사건의 진영', level: 1 }).waitFor();
  assert.equal(await R.button(p, '성막으로 떠나기').count(), 0, '금송아지의 세 기록을 잇기 전에는 떠나지 않는다');
  await R.calf(p, { slip: true });
  await shot('금송아지-세-기록');
  await R.button(p, '성막으로 떠나기').tap();

  await p.locator('#road-sinai-card').waitFor();
  assert.equal(await p.locator('#road-reward').getAttribute('data-first'), 'true');
  assert.equal((await p.locator('#road-reward').innerText()).trim(), '여정 기록 한 장을 얻었어요. 후반 원정 · 여정 기록 3/5');
  assert.equal(await p.locator('#road-sinai-card .campaign-photo').count(), plan.free ? 3 : 2);
  await shot('시내산-사진-카드');
  await p.locator('#road-next').tap();

  await p.getByRole('heading', { name: '구름이 떠오르면', level: 1 }).waitFor();
  assert.equal(await R.button(p, R.words(plan.age).ready).isVisible(), false, '두 표식을 찍기 전에는 귀환하지 않는다');
  await R.tabernacle(p);
  assert.equal((await p.locator('#road-tent-reward').innerText()).trim(), '여정 기록 한 장을 얻었어요. 후반 원정 · 여정 기록 4/5');
  await shot('성막-두-표식');
  await R.plainWords(p, plan.age);
  await R.button(p, R.words(plan.age).ready).tap();
  await R.assemble(p);
  await p.getByRole('heading', { name: '가져갈 사진 한 장', level: 1 }).waitFor();
  assert.equal(await p.locator('.rv-use').count(), plan.free ? 3 : 2, '시내산에서 직접 찍은 사진만 고를 수 있다');
  await shot('가져갈-사진-고르기');
  // plan.pace: 녹화할 때 화면이 보이도록 쉬는 시간(ms). plan.log: 녹화에서 잘라 낼 자리를 적는다.
  const rest = () => plan.pace ? p.waitForTimeout(plan.pace) : null;
  if (plan.log) plan.log('pick');
  await rest();
  const chosen = await R.choosePhoto(p, plan.pick, { waver: plan.waver });
  await p.getByRole('heading', { name: '최현 박사의 연구실', level: 1 }).waitFor();
  assert.equal(await R.cropOf(p.locator('.rv-lab')), chosen, '연구실에 가져온 사진이 고른 사진과 같다');
  await rest();
  await R.labCell(p, { slip: true });
  await rest();
  const status = await road();
  assert.equal(status.count, 4);
  assert.equal(status.note, '연구실에서 최현 박사에게 사진 건네기');
  return { chosen, sinai };
}

// 연구실에서 사진을 건네고, 수첩에 남은 사진을 확인한다.
async function handOver(p, plan, chosen, shot = async () => {}) {
  const road = () => p.evaluate(age => window.OnyouCampaign.roadStatus(age), plan.age);
  const give = R.button(p, '최현 박사에게 사진 건네기');
  await give.waitFor();
  assert.equal(await R.cropOf(p.locator('.rv-lab')), chosen, '건네기 직전의 사진이 고른 사진과 같다');
  await shot('건네기-직전');
  const rest = () => plan.pace ? p.waitForTimeout(plan.pace) : null;
  if (plan.log) plan.log('give');
  await give.scrollIntoViewIfNeeded();
  await rest();
  if (plan.pace) await give.tap(); else await give.dblclick();
  await p.locator('#road-reward').waitFor();
  await rest();
  assert.equal(await p.locator('#road-reward').getAttribute('data-first'), 'true');
  assert.equal((await p.locator('#road-reward').innerText()).trim(), '여정 기록 한 장을 얻었어요. 후반 원정 · 여정 기록 5/5');
  await shot('사진을-건넸다');
  const saved = await p.evaluate(() => {
    const wild = BO.app2d.state.wilderness, stop = wild.stops[wild.stageIds.indexOf('sinai')];
    return { trip: BO.app2d.state.exodusTrail.tentRecord.trip, stop };
  });
  const status = await road();
  assert.equal(status.count, 5);
  assert.equal(status.finished, true);
  assert.deepEqual(status.marks.photo, saved.trip.photo, '수첩(원정 기록)에 남은 사진이 건넨 사진과 같다');
  const taken = [saved.stop.personalPhoto && saved.stop.personalPhoto.xy, saved.stop.crowdPhoto, saved.stop.tentPhoto].filter(Boolean).map(String);
  assert(taken.includes(String(saved.trip.photo.xy)), '건넨 사진은 시내산에서 직접 찍은 자리다');
  await R.button(p, '수첩에 남은 사진 보기').tap();
  await p.locator('#road-end').waitFor();
  assert.equal(await R.cropOf(p.locator('#road-photo')), chosen, '수첩에 남은 사진이 고른 사진과 같다');
  assert.equal(await p.locator('#road-photo').getAttribute('data-xy'), saved.trip.photo.xy.join(','));
  assert.equal((await p.locator('#road-end #road-reward').innerText()).trim(), '후반 원정 · 여정 기록 5/5');
  assert.equal((await p.locator('#campaign-rewards').innerText()).trim(), '타임머신 부속 조각 10/10 · 도감 기록 10/10');
  await shot('수첩에-남은-사진');
  if (plan.log) plan.log('book');
  if (plan.pace) await p.waitForTimeout(plan.pace * 4);
  return saved.trip.photo;
}

async function run(browser, origin, plan) {
  const context = await browser.newContext({ viewport: plan.viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errors = [];
  let p;
  async function openApp() {
    if (p) await p.close();
    p = await context.newPage();
    p.setDefaultTimeout(20000);
    p.on('pageerror', error => errors.push(error.message));
    await p.goto(origin + '/index.html');
    // 처음 화면의 큰 단추는 하나다 (2차-02). 원정 단추가 '다른 탐험' 접기 안에 있으면 접기를 연다.
    await p.locator('#title-more').waitFor({ state: 'attached' });
    if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
    await p.locator('#campaign-open').waitFor();
  }
  const shot = name => p.screenshot({ path: path.join(out, plan.name + '-' + name + '.jpg'), quality: 82 });
  const road = () => p.evaluate(age => window.OnyouCampaign.roadStatus(age), plan.age);
  try {
    p = await context.newPage();
    await desertDone(p, origin, plan.age);
    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 시내산');
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    const { chosen } = await sinaiToLab(p, plan, shot);

    // 사진을 건네기 직전에 앱을 닫는다. 처음 화면의 '이어 하기'로 같은 자리, 같은 사진으로 돌아온다.
    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · ' + R.words(plan.age).lab);
    await p.locator('#campaign-open').tap();
    assert.equal((await p.locator('#campaign-note').innerText()).trim(), '하던 일 · 연구실에서 최현 박사에게 사진 건네기');
    assert.equal((await p.locator('#road-rewards').innerText()).trim(), '후반 원정 · 여정 기록 4/5');
    await p.locator('#road-continue').tap();
    const photo = await handOver(p, plan, chosen, shot);
    assert.equal(photo.scene, plan.scene);

    // 다시 열면 원정은 끝난 상태이고, 수첩의 사진은 그대로다.
    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '출애굽 원정 · 탐험 기록');
    await p.locator('#campaign-open').tap();
    assert.equal(await p.locator('#road-continue').count(), 0);
    // GPT P2-5: 다시 연 원정 화면의 단추에 건넨 사진이 같은 구도로 작게 보인다.
    assert.equal(await R.cropOf(p.locator('#road-album')), chosen, '원정 화면 단추의 작은 사진이 건넨 사진과 같다');
    await p.locator('#road-album').tap();
    assert.equal(await R.cropOf(p.locator('#road-photo')), chosen);
    await R.button(p, '원정 화면으로').tap();
    // 마친 귀환을 다시 보아도 기록이 늘거나 사진이 바뀌지 않는다.
    await p.locator('[data-road-leg="lab"]').tap();
    await p.getByRole('heading', { name: '최현 박사의 연구실', level: 1 }).waitFor();
    assert.equal(await R.button(p, '최현 박사에게 사진 건네기').count(), 0);
    assert.equal(await R.cropOf(p.locator('.rv-lab')), chosen);
    assert.equal(await p.locator('#road-reward').getAttribute('data-first'), 'false');
    assert.equal((await p.locator('#road-reward').innerText()).trim(), '후반 원정 · 여정 기록 5/5');
    await R.button(p, '수첩에 남은 사진 보기').tap();
    await p.locator('#road-end').waitFor();
    await p.locator('#road-book').tap();
    await p.locator('.xt-screen h1').first().waitFor();
    // 마친 시내산을 다시 보아도 건넨 사진의 기록은 그대로다.
    await openApp();
    await p.locator('#campaign-open').tap();
    await p.locator('[data-road-leg="sinai"]').tap();
    await p.locator('.wf-heading h1').waitFor();
    await openApp();
    await p.locator('#campaign-open').tap();
    await p.locator('[data-road-leg="tent"]').tap();
    await p.getByRole('heading', { name: '구름이 떠오르면', level: 1 }).waitFor();
    assert.equal((await p.locator('#road-tent-reward').innerText()).trim(), '후반 원정 · 여정 기록 5/5');
    const end = await road();
    assert.equal(end.count, 5);
    assert.deepEqual(end.marks.photo, photo);
    assert.deepEqual(errors, []);
    return { chosen, photo };
  } catch (error) {
    await shot('실패').catch(() => {});
    error.message = plan.name + ': ' + error.message;
    throw error;
  } finally { await context.close(); }
}

// 한 기기를 두 나이가 번갈아 쓴다 (둘 다 후반 원정 중). 나이를 바꾸면 그 나이의 시내산 사진으로 바꿔 끼워지고,
// 돌아오면 먼저 찍은 사진이 그대로 있다. (나이 바꾸기 호환 시험이라 두 나이의 '광야까지 마친 저장'을 심는다.)
async function twoAges(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errors = [];
  let p;
  async function openApp() {
    if (p) await p.close();
    p = await context.newPage();
    p.setDefaultTimeout(20000);
    p.on('pageerror', error => errors.push(error.message));
    await p.goto(origin + '/index.html');
    // 처음 화면의 큰 단추는 하나다 (2차-02). 원정 단추가 '다른 탐험' 접기 안에 있으면 접기를 연다.
    await p.locator('#title-more').waitFor({ state: 'attached' });
    if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
    await p.locator('#campaign-open').waitFor();
  }
  // 아이가 나이를 바꾸는 길: 원정 화면 → 마친 둘째 재앙 다시 보기 → 부두 첫 화면에서 나이 고르기.
  async function switchAge(to) {
    await openApp();
    await p.locator('#campaign-open').tap();
    await p.locator('[data-campaign-mission="frogs"]').tap();
    await p.waitForURL(/river-quay.*#frogs/);
    await p.locator('#age' + to).tap();
    await p.locator('#frogsOpen').tap();
    await p.waitForFunction(a => window.OnyouCampaign.tier() === a, to);
    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 시내산');
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await p.getByRole('heading', { name: '시내산 앞의 진영', level: 1 }).waitFor();
  }
  const photos = () => p.evaluate(() => BO.returnVoyage.ownPhotos());
  try {
    p = await context.newPage();
    await desertDone(p, origin, 1, [2]);
    await openApp();
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await R.sinai(p, { free: [.3, .2] });
    const mine = await photos();
    assert.equal(mine.length, 3);
    await switchAge(2);
    assert.deepEqual(await photos(), [], '다른 나이는 자기 사진이 아직 없다');
    await R.sinai(p, { free: null });
    const theirs = await photos();
    assert.equal(theirs.length, 2);
    await switchAge(1);
    assert.deepEqual(await photos(), mine, '나이를 바꿨다 돌아오면 먼저 찍은 사진이 그대로다');
    assert.equal(await R.button(p, '금송아지 사건으로').isVisible(), true);
    await switchAge(2);
    assert.deepEqual(await photos(), theirs);
    assert.deepEqual(await p.evaluate(() => [1, 2].map(a => window.OnyouCampaign.roadStatus(a).count)), [2, 2]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

module.exports = { sinaiToLab, handOver };

if (require.main === module) (async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    const own = await run(browser, origin, { name: '휴대폰-내가-고른-풍경', age: 1, viewport: { width: 390, height: 844 },
      free: [.52, .3], pick: '내가 고른 풍경', waver: '멀리 선 백성', scene: 'arrival' });
    const tent = await run(browser, origin, { name: '태블릿-멀리-선-백성', age: 0, viewport: { width: 820, height: 1180 },
      free: null, pick: '멀리 선 백성', scene: 'witness' });
    assert.notEqual(own.chosen, tent.chosen, '아이마다 고른 사진이 다르면 남는 사진도 다르다');
    await twoAges(browser, origin);
    console.log('후반 원정 · 귀환 · 휴대폰 ' + own.photo.scene + ' ' + own.photo.xy.map(Math.round).join(',') + ' / 태블릿 ' + tent.photo.scene + ' ' + tent.photo.xy.map(Math.round).join(','));
    console.log('후반 원정 · 귀환 · 고른 사진=연구실 사진=수첩 사진, 건네기 직전 닫았다 열기, 두 번 누르기, 다시 보기, 두 나이 번갈아 쓰기 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
