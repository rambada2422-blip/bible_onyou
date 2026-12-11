// 후반 원정 · 홍해 구간: 예전 10/10 저장으로 처음 화면에서 들어가, 물벽 사이의 길을 손가락으로 골라 건너고
// 건너편에서 미리암의 소고를 만난다. 바다 한가운데서 앱을 닫았다 열어도 그 자리에서 이어지는지,
// 고른 길에 따라 세 친구의 되짚는 걸음이 달라지는지, 본문의 사건은 어느 길에서나 같은지 본다.
// (새 게임에서 연구실까지의 완주는 road-complete.js가 맡는다. 여기서 심는 것은 '예전 저장' 한 가지뿐이다.)
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/road-sea');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const returned = '모세가 다시 손을 내밀자 물이 돌아와 바로의 군대를 덮었다. 그날 하나님이 이스라엘을 애굽 사람의 손에서 구원하셨다.';

// 이 작업 전의 10/10 저장: 원정 기록에 후반 칸이 없다.
async function oldSave(p, origin, departed) {
  await p.goto(origin + '/index.html');
  await p.evaluate(({ ids, departed }) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 0, sound: false, slots: { 0: { done, note: {}, at: 'passover', departed } } }));
    const tier = BO.content.tiers[0];
    localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: tier.id, char: tier.char, done: {}, cards: [], notes: {}, routed: false }));
  }, { ids: TEN, departed });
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
  const road = () => p.evaluate(() => window.OnyouCampaign.roadStatus(0));
  try {
    p = await context.newPage();
    await oldSave(p, origin, true);
    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 홍해', '예전 10/10 저장도 후반 원정으로 들어간다');
    await p.locator('#campaign-open').tap();
    assert.equal((await p.locator('#road-continue').innerText()).trim(), '탐험 시작 · 홍해 · 물벽 사이의 길');
    assert.equal((await p.locator('#campaign-rewards').innerText()).trim(), '타임머신 부속 조각 10/10 · 도감 기록 10/10');
    assert.equal((await p.locator('#road-rewards').innerText()).trim(), '후반 원정 · 여정 기록 0/5');
    assert.equal(await p.locator('[data-road-leg]').count(), 1, '아직 가지 않은 구간은 잠겨 있다');
    await p.locator('#road-continue').tap();
    await p.waitForURL(/#road-sea$/);
    await R.coast(p);
    assert.equal(await R.button(p, '앞으로 걷기').count(), 0, '원정에서는 마른 길을 여기서 한 번 더 걷지 않는다');
    await shot('바닷길-입구');
    await R.button(p, '물벽 사이 길로 들어서기').tap();
    await p.waitForURL(/expedition\.html#crossing-campaign$/);

    // 바다 한가운데서 앱을 닫는다.
    await R.crossing(p, { route: plan.route, brace: plan.brace, until: 58 });
    await shot('바다-한가운데');
    const middle = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.crossing.campaign.v1.0')));
    assert.equal(middle.route, plan.route, '갈림길에서 고른 길');
    assert(middle.z >= 57 && middle.z < 128 && !middle.ended);
    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 홍해');
    await p.locator('#campaign-open').tap();
    const note = (await p.locator('#campaign-note').innerText()).trim();
    assert.match(note, /^하던 일 · 물벽 사이 .+ · 건너편까지 \d+ m$/, '하던 일: ' + note);
    assert.match((await p.locator('#road-continue').innerText()).trim(), /^이어 하기 · 홍해/);
    await p.locator('#road-continue').tap();
    await p.waitForURL(/expedition\.html#crossing-campaign$/);
    assert.match((await p.locator('#cx-start').innerText()).trim(), /^바닷길 이어 걷기/);
    const resumed = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.crossing.campaign.v1.0')));
    assert(Math.abs(resumed.z - middle.z) < 2 && resumed.route === plan.route, '닫았던 자리와 고른 길이 그대로다');

    const walk = await R.crossing(p, { route: plan.route, brace: plan.brace });
    const far = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.crossing.campaign.v1.0')));
    assert.equal(far.ended, true);
    if (plan.brace) assert.equal(far.back || 0, 0, '몸을 낮추거나 바위 뒤에 서면 되짚지 않는다');
    else assert(far.back >= 5, '옆바람을 그대로 맞으면 되짚어 걷는다: ' + JSON.stringify(far));
    assert(walk.seen.some(line => line.includes('출 14:23')) || middle.z >= 99, '병거가 뒤따라 들어온 일은 길과 상관없이 본문대로 알려 준다');
    await shot('건너편-닿음');
    await R.button(p, '건너편 물가로 올라서기').tap();
    await p.waitForURL(/#road-sea$/);
    await p.getByRole('heading', { name: '건너편 물가' }).waitFor();
    const lines = await p.locator('.rs-trip li').allInnerTexts();
    assert(lines[0].includes(plan.route === 'shelf' ? '바위 그늘길' : '트인 모랫길'), lines.join(' / '));
    // 이 시험은 두 화면 모두 8~10세로 걷는다. 8~10세에게는 '되짚어' 대신 '되돌아가'로 보인다.
    assert(lines[1].includes(plan.brace ? R.words(0).still : R.words(0).back(far.back)), lines.join(' / '));
    await R.plainWords(p, 0);

    // 건너편에서 닫았다 열어도 바다를 다시 건너지 않는다.
    await p.reload();
    await p.getByRole('heading', { name: '건너편 물가' }).waitFor();
    assert.equal(await R.button(p, '물벽 사이 길로 들어서기').isVisible(), false);
    await R.button(p, '건너온 바다 돌아보기').tap();
    assert.equal((await p.locator('.rs-story .rs-note p').first().innerText()).trim(), returned, '물이 돌아온 일은 고른 길과 상관없이 본문대로다');
    await R.button(p, '노랫소리를 따라가기').tap();
    await p.getByRole('heading', { name: '미리암의 소고' }).waitFor();
    assert.equal(await R.button(p, '홍해 탐험 일지 열기').isVisible(), false, '소고를 두드린 뒤에 일지가 열린다');
    await shot('미리암의-소고');
    for (const name of ['가운데 치기', '가장자리 치기', '가운데 치기']) await R.button(p, name).tap();
    // 완료를 빠르게 두 번 누른다.
    await R.button(p, '홍해 탐험 일지 열기').evaluate(node => { node.click(); node.click(); });
    await p.locator('#road-reward').waitFor();
    assert.equal(await p.locator('#road-reward').getAttribute('data-first'), 'true');
    assert.equal((await p.locator('#road-reward').innerText()).trim(), '여정 기록 한 장을 얻었어요. 후반 원정 · 여정 기록 1/5');
    let status = await road();
    assert.deepEqual(Object.keys(status.done), ['sea']);
    assert.equal(status.marks.sea.route, plan.route);
    await shot('홍해-일지');

    // 마친 곳을 다시 본다: 기록은 늘지 않고, 처음 걸은 길의 기록도 그대로다.
    await R.button(p, '홍해 다시 목격하기').tap();
    await R.coast(p);
    await p.getByRole('heading', { name: '건너편 물가' }).waitFor();
    await R.farBank(p);
    await R.button(p, '홍해 탐험 일지 열기').tap();
    assert.equal(await p.locator('#road-reward').getAttribute('data-first'), 'false');
    assert.equal((await p.locator('#road-reward').innerText()).trim(), '이 구간의 여정 기록은 이미 받았어요. 후반 원정 · 여정 기록 1/5');
    status = await road();
    assert.equal(status.count, 1);
    assert.equal(status.marks.sea.back, far.back || 0);

    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 광야', '다음 장소를 메뉴에서 찾지 않는다');
    await p.locator('#campaign-open').tap();
    assert.equal((await p.locator('#road-rewards').innerText()).trim(), '후반 원정 · 여정 기록 1/5');
    assert.equal((await p.locator('#campaign-rewards').innerText()).trim(), '타임머신 부속 조각 10/10 · 도감 기록 10/10');
    assert.equal(await p.locator('[data-road-leg]').count(), 2);
    await shot('원정-화면');
    assert.deepEqual(errors, []);
    return far;
  } catch (error) {
    await shot('실패').catch(() => {});
    error.message = plan.name + ': ' + error.message;
    throw error;
  } finally { await context.close(); }
}

// 아직 출발하지 않은 예전 10/10 저장은 '떠나는 길로'부터 이어 간다.
async function notDeparted(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await context.newPage();
  try {
    await oldSave(p, origin, false);
    await p.reload();
    // 처음 화면의 큰 단추는 하나다 (2차-02). 원정 단추가 '다른 탐험' 접기 안에 있으면 접기를 연다.
    await p.locator('#title-more').waitFor({ state: 'attached' });
    if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '열 재앙 원정 · 탐험 기록');
    await p.locator('#campaign-open').tap();
    assert.equal((await p.locator('#campaign-continue').innerText()).trim(), '떠나는 길로');
    assert.equal(await p.locator('#road-list').count(), 0);
    // 후반 주소를 바로 열어도 앞 구간을 건너뛰지 못한다.
    await p.goto(origin + '/index.html#road-sea');
    await p.locator('#campaign-continue').waitFor();
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    const open = await run(browser, origin, { name: '휴대폰-트인길', viewport: { width: 390, height: 844 }, route: 'open', brace: false });
    const shelf = await run(browser, origin, { name: '태블릿-그늘길', viewport: { width: 820, height: 1180 }, route: 'shelf', brace: true });
    assert(open.back > (shelf.back || 0), '고른 길과 바람 대처에 따라 되짚는 걸음이 달라야 함');
    await notDeparted(browser, origin);
    console.log('후반 원정 · 홍해 · 트인 모랫길 되짚음 ' + open.back + ' m / 바위 그늘길 되짚음 ' + (shelf.back || 0) + ' m');
    console.log('후반 원정 · 홍해 · 바닷길 고르기, 바다 한가운데 닫았다 열기, 소고, 두 번 누르기, 다시 보기, 예전 저장 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
