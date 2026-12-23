// 크리스마스 최종판 (12-17) · 출 15:22–23 후반 원정 수르 광야 '그늘이 사라지기 전에' (8~10세): 금빛이 앞으로 가는 단추에 있다.
// 아이 흉내 44·45판에서 찾음: 금빛 동작 단추는 '그늘 살피기'인데, 누르면 '볕이 든 자리다' 알림만 뜬다. 금빛을 따라가는 봇은
// '그늘 살피기'와 '그늘 기다리기'·'되돌리기'만 거듭 눌렀다 (44판 14초, 45판 4분). 물가로 가는 길은 위 줄의 '길 살피기'
// (→ 금빛 '이어 걷기')였다. 고침 44 (색만 바꿈, 새 문구 없음):
//   1) 동작 단추가 알림만 띄우는 '그늘 살피기'이면 금빛은 '길 살피기' 하나다. 동작 단추는 보통 단추 색이고 크기는 그대로다.
//   2) 길 살피기 → 금빛 '이어 걷기' 하나. 걷는 동안에는 금빛 단추가 없다 ('걷기 멈춤'은 보통 색).
//   3) 물가에 닿으면 금빛은 동작 단추 '물가에 닿기'. 차양에 서면 '차양에서 쉬기'가 금빛이고 '함께 쉬기'는 보통 색이다.
//   4) 걷다가 '걷기 멈춤'을 누르면 살피기 판의 금빛 '이어 걷기', '직접 걷기'로 닫으면 다시 금빛 '길 살피기'.
//   5) 320×568에서도 금빛 단추가 화면 안. 11~13세는 처음에는 예전 그대로(동작 단추 금빛, 길 살피기 보통 색), 단추 크기는 8~10세와 같다.
// 금빛만 따라 누르면 길 살피기 → 이어 걷기 → 물가에 닿기 → 마라의 물가로, 네 번에 마라의 물가(본편)로 간다.
// 고침 76 (12-18, 아이 흉내 83판): 11~13세 봇도 금빛 '그늘 살피기'(알림만)와 '그늘 기다리기'·'되돌리기'만 약 3분 반 오갔다. 11세 이상은
// 처음 모양을 그대로 두고 (동작 단추 금빛), 알림만 띄우는 '그늘 살피기'를 한 번 누른 뒤에만 8~10세처럼 금빛을 '길 살피기'로 옮긴다.
//   6) 11~13세 390·14~19세 360: 처음에는 '그늘 살피기' 금빛 → 한 번 누르면 알림이 뜨고 금빛은 '길 살피기' 하나 → 금빛만 따라 네 번에 마라의 물가로.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/desert-lead-young');
const GOLD = 'rgb(236, 199, 131)', ACT_PLAIN = 'rgb(38, 54, 56)', PLAN_PLAIN = 'rgb(55, 54, 44)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const boxes = {};

async function play(browser, origin, plan) {
  const {name, tier, size} = plan;
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const act = p.locator('#rd-act'), look = p.locator('.rd-plan-button'), follow = p.locator('.rd-plan button.rd-follow');
  const paint = x => x.evaluate(e => getComputedStyle(e).backgroundColor);
  const text = async x => (await x.innerText()).trim();
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  // 화면에 보이는 단추 가운데 금빛인 것 (글 그대로)
  const golds = () => p.evaluate(gold => [...document.querySelectorAll('#road button')]
    .filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden' && getComputedStyle(b).backgroundColor === gold)
    .map(b => b.textContent.trim()), GOLD);
  const inView = x => x.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + .5 && r.right <= innerWidth + .5 && r.height > 0; });
  const box = x => x.evaluate(e => { const r = e.getBoundingClientRect(); return [r.width, r.height].map(v => Math.round(v * 10) / 10).join('×'); });
  const font = x => x.evaluate(e => { const c = getComputedStyle(e); return [c.fontSize, c.fontWeight, c.borderTopWidth, c.paddingTop, c.paddingLeft].join(' '); });
  const where = () => p.locator('#rd-world').getAttribute('aria-label').then(l => /(\d+열 \d+행)/.exec(l)[1]);
  const steps = async route => { for (const d of route) { await p.locator('[data-go="' + d + '"]').tap(); await p.waitForTimeout(90); } };
  const leadsLook = async where => {
    assert.equal(await text(act), '그늘 살피기', name + ' ' + where + ': 동작 단추 글 그대로');
    assert.equal(await paint(act), ACT_PLAIN, name + ' ' + where + ': 알림만 띄우는 그늘 살피기는 보통 단추 색');
    assert.equal(await text(look), '길 살피기', name + ' ' + where);
    assert.deepEqual(await golds(), ['길 살피기'], name + ' ' + where + ': 금빛은 길 살피기 하나');
    assert(await inView(look), name + ' ' + where + ': 길 살피기가 화면 안');
  };
  try {
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, tier}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const slot = {done, note:{}, at:'passover', departed:true, road:{done:{sea:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}}}};
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier, sound:false, slots:{[tier]:slot}}));
      const t = BO.content.tiers[tier];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
    }, {ids:TEN, tier});
    await p.reload();
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await p.locator('#road-gate-go').tap();
    await p.waitForURL(/expedition\.html#desert-campaign$/);
    await act.waitFor();
    await p.waitForTimeout(250);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ': 가로 넘침 없음');

    if (tier !== 0 && plan.then !== 'asked') {
      // 11~13세: 처음에는 예전 그대로 (그늘 살피기를 누르지 않고 차양까지)
      assert.equal(await text(act), '그늘 살피기', name);
      assert.equal(await paint(act), GOLD, name + ': 동작 단추 금빛 그대로');
      assert.equal(await paint(look), PLAN_PLAIN, name + ': 길 살피기 색 그대로');
      assert.deepEqual(await golds(), ['그늘 살피기'], name);
      assert.equal(await box(act), boxes.act, name + ': 동작 단추 크기가 8~10세와 같다');
      assert.equal(await box(look), boxes.look, name + ': 길 살피기 크기가 8~10세와 같다');
      assert.equal(await font(act), boxes.font, name + ': 동작 단추 글자 크기·굵기·테·안쪽 여백이 8~10세와 같다 (색만 다르다)');
      await steps('eeen');
      assert.equal(await text(act), '차양에서 쉬기', name);
      assert.equal(await paint(act), GOLD, name);
      assert.equal(await paint(look), PLAN_PLAIN, name);
    } else if (plan.then === 'asked') {
      // 고침 76: 11세 이상도 처음에는 예전 그대로 (동작 단추 '그늘 살피기' 금빛, 길 살피기 보통 색)
      assert.equal(await text(act), '그늘 살피기', name);
      assert.equal(await paint(act), GOLD, name + ': 처음에는 동작 단추 금빛 그대로');
      assert.equal(await paint(look), PLAN_PLAIN, name + ': 처음에는 길 살피기 보통 색');
      assert.deepEqual(await golds(), ['그늘 살피기'], name + ': 처음 모양 그대로');
      await shot('desert-lead-t' + tier + '-start-' + size.width + '.jpg');
      // 알림만 띄우는 그 단추를 한 번 누르면 알림은 그대로 뜨고, 그 뒤로는 8~10세처럼 금빛이 '길 살피기' 하나
      await act.tap();
      await p.waitForFunction(() => /볕이 든 자리|그늘에 서 있다/.test(document.querySelector('#rd-toast').textContent));
      await leadsLook('그늘 살피기를 한 번 누른 뒤 (고침 76)');
      await shot('desert-lead-t' + tier + '-asked-' + size.width + '.jpg');
      // 금빛만 따라 누른다: 길 살피기 → 이어 걷기 → 물가에 닿기 → 마라의 물가로
      let presses = 0;
      await look.tap(); presses++;
      await follow.waitFor();
      assert.equal(await text(look), '살피기 닫기', name);
      assert.deepEqual(await golds(), ['이어 걷기'], name + ': 살피기 판의 금빛은 이어 걷기 하나');
      assert(await inView(follow), name + ': 이어 걷기가 화면 안');
      await follow.tap(); presses++;
      await p.waitForFunction(() => document.querySelector('.rd-plan-button').textContent === '걷기 멈춤');
      assert.deepEqual(await golds(), [], name + ': 걷는 동안 금빛 단추 없음');
      await p.waitForFunction(() => document.querySelector('#rd-act').textContent === '물가에 닿기', null, {timeout:12000});
      await p.waitForTimeout(250);
      assert.deepEqual(await golds(), ['물가에 닿기'], name + ': 물가에서는 동작 단추가 금빛');
      assert(await inView(act), name + ': 물가에 닿기가 화면 안');
      await act.tap(); presses++;
      await p.locator('#rd-dialog').getByRole('heading', {name:'마라의 물가가 보인다'}).waitFor();
      await p.getByRole('button', {name:'마라의 물가로', exact:true}).tap(); presses++;
      await p.waitForURL(/#road-desert$/);
      await p.getByRole('heading', {name:'마라의 물가', level:1}).waitFor();
      assert.equal(presses, 4, name);
    } else if (plan.then === 'rest') {
      await leadsLook('처음');
      // 차양에 서면 동작 단추 '차양에서 쉬기'가 금빛 (쓸모 있는 동작), '함께 쉬기'는 보통 색
      await steps('eeen');
      assert.equal(await text(act), '차양에서 쉬기', name);
      assert.equal(await text(look), '함께 쉬기', name);
      assert.equal(await paint(act), GOLD, name + ': 차양에서 쉬기 금빛');
      assert.equal(await paint(look), PLAN_PLAIN, name + ': 함께 쉬기 보통 색');
      assert.deepEqual(await golds(), ['차양에서 쉬기'], name + ': 차양');
      await shot('desert-lead-awning-390.jpg');
      await steps('w');
      await leadsLook('차양을 떠난 뒤');
    } else if (plan.then === 'stop') {
      await leadsLook('처음');
      await look.tap();
      await follow.waitFor();
      await follow.tap();
      await p.waitForFunction(() => document.querySelector('.rd-plan-button').textContent === '걷기 멈춤');
      await look.tap();   // 걷기 멈춤 → 그 자리에서 살피기 판이 다시 열린다
      await follow.waitFor();
      const here = await where();
      await p.waitForTimeout(500);
      assert.equal(await where(), here, name + ': 걷기 멈춤 뒤 그 자리');
      assert.equal(await text(look), '살피기 닫기', name);
      assert.deepEqual(await golds(), ['이어 걷기'], name + ': 걷기 멈춤 뒤 금빛은 이어 걷기 하나');
      await p.getByRole('button', {name:'직접 걷기', exact:true}).tap();
      await p.waitForTimeout(150);
      await leadsLook('직접 걷기로 닫은 뒤');
    } else {
      // 처음: 금빛은 길 살피기. 그늘 살피기는 그대로 알림을 띄운다.
      await leadsLook('처음');
      if (size.width === 390) { boxes.act = await box(act); boxes.look = await box(look); boxes.font = await font(act); }   // 11~13세와 같은 화면에서 견준다
      await shot('desert-lead-start-' + size.width + '.jpg');
      await act.tap();
      await p.waitForFunction(() => /볕이 든 자리|그늘에 서 있다/.test(document.querySelector('#rd-toast').textContent));
      await leadsLook('그늘 살피기를 누른 뒤');
      // 금빛만 따라 누른다: 길 살피기 → 이어 걷기 → 물가에 닿기 → 마라의 물가로
      let presses = 0;
      await look.tap(); presses++;
      await follow.waitFor();
      assert.equal(await text(look), '살피기 닫기', name);
      assert.equal(await paint(look), PLAN_PLAIN, name + ': 살피기 닫기 보통 색');
      assert.deepEqual(await golds(), ['이어 걷기'], name + ': 살피기 판의 금빛은 이어 걷기 하나');
      assert(await inView(follow), name + ': 이어 걷기가 화면 안');
      await shot('desert-lead-plan-' + size.width + '.jpg');
      await follow.tap(); presses++;
      await p.waitForFunction(() => document.querySelector('.rd-plan-button').textContent === '걷기 멈춤');
      assert.deepEqual(await golds(), [], name + ': 걷는 동안 금빛 단추 없음');
      assert.equal(await paint(look), PLAN_PLAIN, name + ': 걷기 멈춤 보통 색');
      await p.waitForFunction(() => document.querySelector('#rd-act').textContent === '물가에 닿기', null, {timeout:12000});
      await p.waitForTimeout(250);
      assert.deepEqual(await golds(), ['물가에 닿기'], name + ': 물가에서는 동작 단추가 금빛');
      assert.equal(await paint(look), PLAN_PLAIN, name + ': 물가에서 길 살피기 보통 색');
      assert(await inView(act), name + ': 물가에 닿기가 화면 안');
      await shot('desert-lead-arrive-' + size.width + '.jpg');
      await act.tap(); presses++;
      await p.locator('#rd-dialog').getByRole('heading', {name:'마라의 물가가 보인다'}).waitFor();
      await p.getByRole('button', {name:'마라의 물가로', exact:true}).tap(); presses++;
      await p.waitForURL(/#road-desert$/);
      await p.getByRole('heading', {name:'마라의 물가', level:1}).waitFor();
      assert.equal(presses, 4, name);
    }
    assert.deepEqual(errors, [], name + ': 페이지 오류');
  } catch (error) {
    await p.screenshot({path:path.join(out, 'fail-' + name.replace(/[^\w가-힣~×]+/g, '-') + '.jpg'), quality:80}).catch(() => {});
    throw error;
  } finally { await p.close(); }
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'8~10세 금빛 따라 물가까지 390', tier:0, size:{width:390, height:844}, shots:true},
      {name:'8~10세 차양 390', tier:0, size:{width:390, height:844}, then:'rest', shots:true},
      {name:'8~10세 걷기 멈춤 360', tier:0, size:{width:360, height:740}, then:'stop'},
      {name:'8~10세 금빛 따라 물가까지 320', tier:0, size:{width:320, height:568}, shots:true},
      {name:'11~13세 390', tier:1, size:{width:390, height:844}},
      {name:'11~13세 그늘 살피기를 누른 뒤 390', tier:1, size:{width:390, height:844}, then:'asked', shots:true},
      {name:'14~19세 그늘 살피기를 누른 뒤 360', tier:2, size:{width:360, height:740}, then:'asked'}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('수르 광야 그늘 지도 8~10세 금빛이 길 살피기 → 이어 걷기 → 물가에 닿기로, 11세 이상은 그늘 살피기를 한 번 누른 뒤 같게 (고침 76) · 7건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
