// 2차-02 · 처음 화면과 첫째 재앙 두 입구 (원정 놀이 검증 2차 8·9번).
// 9  열 가지 모험 옆의 이야기 단추는 저장이 없으면 '이야기 모드', 원정을 시작했으면 '열 재앙 원정 이어 하기 · ○째 재앙',
//    2D 저장만 있으면 '이어서 탐험하기' + '어디까지' 한 줄. 나머지 입구는 '다른 탐험' 접기 안에 있다.
// 8  원정의 첫째 재앙은 '강기슭 → 나일강 부두'로 이어진다. 강기슭을 마치면 부두로 가고, 부두를 마쳐야 둘째 재앙이 열린다.
// 3  예전 저장(1차 전)으로 들어와도 막히지 않는다. 부두를 이미 마친 저장은 그대로 인정한다.
// 세 나이 모두 새 게임의 처음 화면에서 손가락으로만 둘째 재앙(개구리가 들어온 집)까지 간다.
// 강기슭 안쪽 조작은 tools/test/campaign/scenes.js의 riverbank를 쓴다 (2차-01이 강기슭을 바꾸면 그 도우미도 함께 바뀐다).
// 사용: node tools/test/full/title-two-gates.js <결과 폴더>   (AGES=0,2 처럼 나이 일부만 돌릴 수 있다)
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/title-two-gates');
const PLANS = [
  { age: 0, name: '8~10세', viewport: { width: 390, height: 844 } },
  { age: 1, name: '11~13세', viewport: { width: 820, height: 1180 } },
  { age: 2, name: '14~19세', viewport: { width: 360, height: 740 } }
];

async function newPage(browser, viewport, errors) {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const p = await context.newPage();
  p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(60000);
  p.on('pageerror', e => errors.push(e.message));
  return { context, p };
}
// 열 가지 모험 입구를 확인하고 기존 이야기로 가는 단추의 수와 이름을 검사한다.
async function bigButtons(p) {
  await p.locator('#title-more').waitFor({ state: 'attached' });
  const gate=p.locator('.title-actions > #ex-open');
  assert.equal(await gate.count(),1);
  assert.equal(await gate.isVisible(),true);
  assert.match(await gate.textContent(),/10가지 모험 시작.*한 판 10분/);
  const box=await gate.boundingBox();
  assert(box.y>=0&&box.y+box.height<=p.viewportSize().height,'열 가지 모험이 첫 화면에 나타난다');
  return p.locator('.title-actions > button.ex-story').evaluateAll(list => list.filter(b => b.offsetParent).map(b => b.textContent.trim()));
}

/* ── 9 · 처음 화면 ── */
async function titleStates(browser, origin, errors) {
  for (const viewport of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
    const { context, p } = await newPage(browser, viewport, errors);
    const tag = viewport.width + 'x' + viewport.height;
    try {
      await p.goto(origin + '/index.html');
      assert.deepEqual(await bigButtons(p), ['이야기 모드'], '새 저장의 큰 단추');
      assert.equal(await p.locator('#title-more').getAttribute('open'), null, '다른 탐험은 접힌 채 시작한다');
      for (const name of ['열 재앙 원정 · 첫째 재앙부터', '프롤로그 · 휴와 호렙 첫 탐사', '첫째 재앙 · 강물과 강기슭 탐사', '휴와 담길 탐사 · 넷째 재앙', '구름을 따라 · 출애굽기 원정'])
        assert.equal(await S.button(p, name).isVisible(), false, name + ' 단추는 접기 안에 있어야 한다');
      const main = await p.locator('#title-main').boundingBox();
      assert(main && main.y + main.height <= viewport.height, tag + ' 큰 단추가 스크롤 없이 첫 화면에 보여야 한다');
      await p.screenshot({ path: path.join(out, tag + '-01-새저장.png') });
      await p.locator('#title-more > summary').tap();
      for (const name of ['열 재앙 원정 · 첫째 재앙부터', '프롤로그 · 휴와 호렙 첫 탐사', '첫째 재앙 · 강물과 강기슭 탐사', '휴와 담길 탐사 · 넷째 재앙', '구름을 따라 · 출애굽기 원정'])
        await S.button(p, name).waitFor();
      await p.screenshot({ path: path.join(out, tag + '-02-다른탐험.png'), fullPage: true });
      await S.button(p, '보호자용 구성 안내').waitFor();

      // 2D 저장만 있는 아이: '이어서 탐험하기' + 어디까지 한 줄 → 시간표.
      await p.evaluate(() => { const t = BO.content.tiers[0]; localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: t.id, char: t.char, done: {}, cards: [], notes: {}, routed: false })); });
      await p.reload();
      assert.deepEqual(await bigButtons(p), ['이어서 탐험하기']);
      assert.equal((await p.locator('#title-where').innerText()).trim(), '지난번 · 출애굽기 시간표');
      assert.equal(await p.locator('#title-main').getAttribute('aria-describedby'), 'title-where');
      await p.screenshot({ path: path.join(out, tag + '-03-시간표저장.png') });
      await p.locator('#title-main').tap();
      await p.locator('.hub').waitFor();

      // 원정을 시작한 아이: 원정 단추 자체가 큰 단추이고 어디까지가 적혀 있다.
      await p.evaluate(() => localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 1, sound: true,
        slots: { 1: { done: { blood: true }, note: {}, at: 'frogs', departed: false } } })));
      await p.goto(origin + '/index.html');
      await p.locator('#title-more').waitFor({ state: 'attached' });
      await p.evaluate(() => localStorage.setItem('onyou.nile-quay.v1', JSON.stringify({ age: 1, sound: true, slots: [{}, { completed: true }, {}] })));
      await p.reload();
      assert.deepEqual(await bigButtons(p), ['열 재앙 원정 이어 하기 · 둘째 재앙']);
      assert.equal(await p.locator('#campaign-open').count(), 1, '원정 단추는 한 번만 있다');
      await p.screenshot({ path: path.join(out, tag + '-04-원정저장.png') });
    } finally { await context.close(); }
  }
}

/* ── 3 · 예전 저장 ── */
async function oldSaves(browser, origin, errors) {
  const { context, p } = await newPage(browser, { width: 390, height: 844 }, errors);
  const seed = items => p.evaluate(list => { localStorage.clear(); for (const [k, v] of list) localStorage.setItem(k, JSON.stringify(v)); }, items);
  const status = a => p.evaluate(t => window.OnyouCampaign.status(t), a);
  const riverOld = tier => ['bo_riverbank_v1', { tier, seen: ['river', 'bank'], phase: 'complete', reward: { part: 'riverbank', entry: 'riverbank' } }];
  try {
    await p.goto(origin + '/index.html');
    await p.locator('#title-more').waitFor({ state: 'attached' });

    // ① 1차 전: 강기슭만 마치고 원정 기록이 있던 8~10세. 첫째 재앙은 부두가 남은 상태로 이어지고, 막히지 않는다.
    await seed([riverOld('young'), ['onyou.campaign.v1', { v: 1, tier: 0, sound: false, slots: { 0: { done: { blood: true }, note: {}, at: 'frogs', departed: false } } }]]);
    await p.reload();
    let st = await status(0);
    assert.equal(st.current.id, 'blood'); assert.equal(st.firstStage, 'quay'); assert.equal(st.count, 0);
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '열 재앙 원정 이어 하기 · 첫째 재앙');
    await p.locator('#campaign-open').tap();
    assert.equal((await p.locator('#campaign-note').innerText()).trim(), '하던 일 · 나일강 부두에서 강물과 사람들이 판 자리 기록하기');
    await p.locator('#campaign-continue').tap();
    await p.waitForURL(/river-quay\.html\?tier=young&sound=off#quay$|river-quay\.html#quay$/);
    await p.locator('#enter').waitFor();
    assert.equal(await p.locator('#age0').getAttribute('aria-pressed'), 'true');
    assert.equal(await p.locator('#frogsOpen').isVisible(), false, '부두를 마치기 전에는 둘째 재앙 입구를 숨긴다');
    assert.match(await p.locator('#landing .lead').innerText(), /강기슭 다음은 나일강 부두/);
    await p.screenshot({ path: path.join(out, '05-예전저장-부두입구.png') });

    // ② 강기슭과 부두를 모두 마친 예전 저장: 첫째 재앙을 마친 것으로 인정하고 둘째 재앙으로.
    await p.goto(origin + '/index.html');
    await seed([riverOld('older'), ['onyou.nile-quay.v1', { age: 2, sound: true, slots: [{}, {}, { started: true, dock: true, bank: true, completed: true }] }]]);
    st = await status(2);
    assert.deepEqual(Object.keys(st.done), ['blood']); assert.equal(st.current.id, 'frogs');
    assert.match(await p.evaluate(() => window.OnyouCampaign.url('frogs', { tier: 2 })), /river-quay\.html\?tier=older&sound=on#frogs$/);

    // ③ 부두만 먼저 마친 저장: 부두는 인정하고, 강기슭부터 안내한다. 강기슭을 마치면 곧장 둘째 재앙.
    await seed([['onyou.nile-quay.v1', { age: 1, sound: true, slots: [{}, { completed: true }, {}] }]]);
    st = await status(1);
    assert.equal(st.current.id, 'blood'); assert.equal(st.firstStage, 'riverbank');
    assert.match(await p.evaluate(() => window.OnyouCampaign.url('blood', { tier: 1 })), /mission=riverbank/);
    await p.evaluate(() => { window.OnyouCampaign.enter('blood', { tier: 1 }); window.OnyouCampaign.complete('blood', 1); });
    st = await status(1);
    assert.equal(st.current.id, 'frogs', '부두를 이미 마쳤으면 강기슭 뒤 바로 둘째 재앙');
    assert.match(await p.evaluate(() => window.OnyouCampaign.url('frogs', { tier: 1 })), /#frogs$/);

    // ④ 1차 전에 강기슭 → 둘째·셋째 재앙까지 간 저장 (부두는 가지 않음): 뒤의 재앙을 되돌리지 않는다.
    await seed([riverOld('young'), ['onyou.frog-court.v2.0', { step: 'family', completed: true }],
      ['onyou.dust-yard.v1.0', { started: true, completed: true, step: 'family' }]]);
    st = await status(0);
    assert.deepEqual(Object.keys(st.done).sort(), ['blood', 'frogs', 'gnats']); assert.equal(st.current.id, 'flies');
    assert.match(await p.evaluate(() => window.OnyouCampaign.url('frogs', { tier: 0 })), /#frogs$/, '마친 둘째 재앙 다시 보기는 부두로 돌리지 않는다');

    // ⑤ 부두에서 하던 일 한 줄은 강기슭을 다시 걸어도 지워지지 않는다.
    await seed([riverOld('young'), ['onyou.campaign.v1', { v: 1, tier: 0, sound: true, slots: { 0: { done: { blood: true }, note: {}, at: 'blood', departed: false } } }]]);
    await p.evaluate(() => { const c = window.OnyouCampaign; c.quay.progress('부두 · 사람들이 물을 구한 자리 찾기', 0); c.note('blood', '', 0); });
    assert.equal((await status(0)).note, '부두 · 사람들이 물을 구한 자리 찾기');
  } finally { await context.close(); }
}

/* ── 8 · 세 나이 새 게임: 처음 화면 → 첫째 재앙 → 강기슭 → 부두 → 둘째 재앙 ── */
async function newGame(browser, origin, plan, errors) {
  const { age } = plan;
  const context = await browser.newContext({ viewport: plan.viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await S.watchGoshenFrames(context);
  const p = await context.newPage();
  p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(60000);
  p.on('pageerror', e => errors.push(plan.name + ' · ' + e.message));
  const cdp = await context.newCDPSession(p);
  const status = () => p.evaluate(a => window.OnyouCampaign.status(a), age);
  const shot = name => p.screenshot({ path: path.join(out, plan.name + '-' + name + '.png') });
  try {
    await p.goto(origin + '/index.html');
    assert.deepEqual(await bigButtons(p), ['이야기 모드']);
    await p.locator('#title-main').tap();
    await p.locator('.tier').nth(age).tap();
    await S.button(p, '출발 준비 완료').tap();
    await p.locator('.hub #campaign-open').tap();
    await p.locator('#campaign-continue').tap();

    await S.riverbank(p, age);
    let st = await status();
    assert.equal(st.count, 0, '강기슭만 마치면 첫째 재앙은 아직 끝나지 않는다');
    assert.equal(st.firstStage, 'quay');
    await S.button(p, '그 뒤 바로의 반응').tap();
    await p.getByRole('button',{name:/^(나일강 부두로|둘째 재앙으로)$/}) /* 2차-01: 부두가 남았으면 '나일강 부두로' */.tap();
    await S.quay(p, cdp, age);
    st = await status();
    assert.deepEqual(Object.keys(st.done), ['blood'], '부두를 마치면 첫째 재앙이 끝난다');
    assert.equal(st.current.id, 'frogs');
    await shot('부두-가족카드');
    await p.locator('#frogContinue').tap();
    await p.locator('#frogField').waitFor();
    assert.equal(await p.evaluate(() => window.OnyouCampaign.status().at), 'frogs');

    // 앱을 닫았다 열면 처음 화면의 큰 단추가 둘째 재앙을 가리킨다.
    await p.goto(origin + '/index.html');
    assert.deepEqual(await bigButtons(p), ['열 재앙 원정 이어 하기 · 둘째 재앙']);
    await shot('다시열기');
    console.log(plan.name, '처음 화면 → 강기슭 → 부두 → 둘째 재앙 통과');
  } catch (error) {
    await shot('실패').catch(() => {});
    error.message = plan.name + ': ' + error.message;
    throw error;
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const origin = await gameOrigin(browser);
    await titleStates(browser, origin, errors);
    console.log('처음 화면 (360·390): 큰 단추 1 + 접기 1 통과');
    await oldSaves(browser, origin, errors);
    console.log('예전 저장 5가지 통과');
    const only = process.env.AGES ? process.env.AGES.split(',').map(Number) : null;
    for (const plan of PLANS.filter(pl => !only || only.includes(pl.age))) await newGame(browser, origin, plan, errors);
    assert.deepEqual(errors, []);
    console.log('title-two-gates: no errors');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally { await browser.close(); }
})();
