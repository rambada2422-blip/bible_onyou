// 후반 원정 · 광야 구간: 수르 광야의 그늘 지도에서 볕길로 곧장 간 아이와 그늘을 기다린 아이가
// 마라에서 서로 다른 수고(세 친구가 쉬는 자리, 걷는 칸 수)를 겪는지, 그늘을 고른 직후 닫았다 열어도 이어지는지,
// 마라 → 엘림 → 만나 → 안식일 → 반석 → 기록 견주기로 메뉴 없이 이어지는지 손가락 조작으로 본다.
// (구간 시험이라 '홍해까지 마친 저장'을 심고 시작한다. 새 게임에서 연구실까지의 완주는 road-complete.js가 맡는다.)
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/road-desert');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const STOPS = [['marah', '마라의 물가'], ['elim', '엘림의 샘'], ['manna', '만나를 거두는 아침'], ['sabbath', '여섯째 날과 일곱째 날'], ['rock', '반석에서 흐른 물']];

async function seaDone(p, origin, age) {
  await p.goto(origin + '/index.html');
  await p.evaluate(({ ids, age }) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    const slot = { done, note: {}, at: 'passover', departed: true, road: { done: { sea: true }, note: {}, marks: { sea: { route: 'shelf', light: true, traveler: true, back: 0, slips: 0 } } } };
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: age, sound: false, slots: { [age]: slot } }));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: tier.id, char: tier.char, done: {}, cards: [], notes: {}, routed: false }));
  }, { ids: TEN, age });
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
    await seaDone(p, origin, plan.age);
    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 광야');
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await p.locator('#road-gate').waitFor();
    await shot('수르-광야-문');
    await p.locator('#road-gate-go').tap();
    await p.waitForURL(/expedition\.html#desert-campaign$/);

    if (plan.wait) {
      // 그늘을 고른 직후에 앱을 닫는다.
      const cut = R.SHADE_PATH.indexOf('T') + 1;
      const before = await R.desertSteps(p, R.SHADE_PATH.slice(0, cut));
      await shot('그늘-기다리기');
      const saved = await p.evaluate(age => JSON.parse(localStorage.getItem('onyou.desert.campaign.v1.' + age)).s, plan.age);
      assert.equal(saved.waits, 1);
      await openApp();
      assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 광야');
      await p.locator('#campaign-open').tap();
      assert.match((await p.locator('#campaign-note').innerText()).trim(), /^하던 일 · 수르 광야 · 물 \d모금 · 그늘 기다림 1번$/);
      await p.locator('#road-continue').tap();
      await p.waitForURL(/expedition\.html#desert-campaign$/);
      await p.locator('#rd-act').waitFor();
      assert.equal((await p.locator('#rd-env').innerText()).trim(), before, '닫았던 자리의 물·볕·그늘 방향이 그대로다');
      const resumed = await p.evaluate(age => JSON.parse(localStorage.getItem('onyou.desert.campaign.v1.' + age)).s, plan.age);
      assert.deepEqual([resumed.x, resumed.y, resumed.turn, resumed.water, resumed.waits], [saved.x, saved.y, saved.turn, saved.water, 1]);
      await R.desertSteps(p, R.SHADE_PATH.slice(cut));
    } else {
      // 볕길에서 헤매다 물이 떨어져도 멈추는 것은 세 친구의 걸음뿐이다. 되돌리거나 다시 걸을 수 있다.
      await R.desertSteps(p, 'wewewewewewe');
      await p.locator('#rd-dialog').getByRole('heading', { name: '발걸음이 멎었다' }).waitFor();
      await R.button(p, '현장 다시 걷기').tap();
      await R.desertSteps(p, R.SUN_PATH);
    }
    await shot('마라가-보인다');
    const lines = await R.desertArrive(p);
    await p.waitForURL(/#road-desert$/);
    let status = await road();
    assert.equal(status.marks.desert.tired, !plan.wait, JSON.stringify(status.marks.desert));
    assert.equal(status.marks.desert.waits, plan.wait ? 2 : 0);
    assert(lines.some(line => line.includes(plan.wait ? '2번 기다렸다' : '볕길로 곧장 걸었다')), lines.join(' / '));

    // 마라: 지친 세 친구는 진영 끝 그늘막에서 쉬고, 기운이 남은 세 친구는 물가 가까이에서 시작한다.
    await p.getByRole('heading', { name: '마라의 물가', level: 1 }).waitFor();
    const friends = await p.locator('.wf-friend:visible').evaluateAll(nodes => nodes.map(n => parseFloat(n.style.left)));
    const start = (await R.stopState(p, 'marah')).pos;
    assert.equal(await R.button(p, '접사 렌즈로 살펴보기').isVisible(), false);
    if (plan.wait) { assert.equal(start, 2); assert(friends.every(x => x > 40), '물가 가까이: ' + friends); }
    else { assert.equal(start, 1); assert(friends.every(x => x < 20), '진영 끝 그늘막: ' + friends); }
    await shot('마라-도착');
    // 마라에서 닫았다 열어도 쉬는 자리가 그대로다.
    await p.reload();
    await p.getByRole('heading', { name: '마라의 물가', level: 1 }).waitFor();
    const marah = await R.fieldStop(p, 'marah', { rest: !plan.wait });
    const steps = Number(await p.locator('#road-marah-steps').getAttribute('data-steps'));
    assert.equal(steps, marah.steps);
    const card = (await p.locator('.wf-prize').innerText()).split('\n').slice(0, 3).join(' / ');
    await shot('마라-기록');
    for (let i = 1; i < 4; i++) { await R.nextStop(p, STOPS[i][1]); await R.fieldStop(p, STOPS[i][0]); }
    await R.nextStop(p, STOPS[4][1]);
    await R.rock(p);
    assert.equal(await R.button(p, '시내산 본편으로').count(), 0, '원정에서는 기록을 견준 뒤에 다음 곳으로 간다');
    const result = await R.compare(p, { slip: true });
    assert.equal(result.first, 'true');
    assert.equal(result.text, '여정 기록 한 장을 얻었어요. 후반 원정 · 여정 기록 2/5');
    assert.match(result.hint, /두 줄을 다시 읽어 봐요/);
    assert.equal(result.summary[0], '물을 본 곳 · 마라의 물가 → 엘림의 샘 → 반석에서 흐른 물');
    assert.equal(result.summary[1], '만나를 거둔 날과 쉰 날 · 거둔 뒤에 잰 양(출 16:18) → 두 배를 거둔 날(출 16:22) → 백성이 쉰 날(출 16:30)');
    await shot('기록-견주기');
    // 견주기를 닫았다 다시 열어도 기록은 한 장이다.
    await p.getByRole('dialog', { name: R.words(plan.age).compare }).getByRole('button', { name: '닫기', exact: true }).tap();
    const again = await R.compare(p);
    assert.equal(again.first, 'false');
    assert.equal(again.text, '이 구간의 여정 기록은 이미 받았어요. 후반 원정 · 여정 기록 2/5');
    await R.button(p, '시내산으로 떠나기').tap();
    await p.getByRole('heading', { name: '시내산 앞의 진영', level: 1 }).waitFor();

    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 시내산');
    await p.locator('#campaign-open').tap();
    assert.equal((await p.locator('#road-rewards').innerText()).trim(), '후반 원정 · 여정 기록 2/5');
    // 마친 광야를 다시 보면 그늘 지도를 또 걷지 않고 답사 기록이 열린다.
    await p.locator('[data-road-leg="desert"]').tap();
    await p.locator('.wf-heading h1').waitFor();
    assert.equal((await road()).count, 2);
    assert.deepEqual(errors, []);
    return { steps, card, mark: status.marks.desert };
  } catch (error) {
    await shot('실패').catch(() => {});
    error.message = plan.name + ': ' + error.message;
    throw error;
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    const sun = await run(browser, origin, { name: '휴대폰-볕길', age: 0, viewport: { width: 390, height: 844 }, wait: false });
    const shade = await run(browser, origin, { name: '태블릿-그늘', age: 2, viewport: { width: 820, height: 1180 }, wait: true });
    const small = await run(browser, origin, { name: '작은휴대폰-그늘', age: 1, viewport: { width: 360, height: 740 }, wait: true });
    assert.equal(small.steps, shade.steps, '화면 크기가 달라도 같은 길의 수고는 같다');
    assert(sun.mark.turns < shade.mark.turns && sun.mark.water < shade.mark.water, '볕길은 빠르지만 물이 적고, 그늘 길은 늦지만 물이 남는다');
    assert(sun.steps > shade.steps, '볕길로 온 세 친구가 마라에서 더 많이 걷는다: ' + sun.steps + ' / ' + shade.steps);
    assert.equal(sun.card.split(' / ')[1], shade.card.split(' / ')[1], '마라의 관찰 카드는 어느 길로 와도 같다');
    console.log('후반 원정 · 광야 · 볕길 ' + sun.mark.turns + '걸음·물 ' + sun.mark.water + '·마라 ' + sun.steps + '칸 / 그늘 ' + shade.mark.turns + '걸음·물 ' + shade.mark.water + '·마라 ' + shade.steps + '칸');
    console.log('후반 원정 · 광야 · 그늘 고른 직후 닫았다 열기, 물이 떨어진 뒤 다시 걷기, 마라~반석, 기록 견주기, 다시 보기 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
