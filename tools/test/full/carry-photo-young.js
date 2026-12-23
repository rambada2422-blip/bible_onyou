// 크리스마스 최종판 (12-17) · 시간 나침반 조립 뒤 '가져갈 사진 한 장'과 '최현 박사의 연구실': 8~10세는 지금 누를 단추 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 37판에서 찾음: 사진 고르기 창에 금빛이 없어 사진 카드만 거듭 누르고 '성막으로'와 오가다 같은 화면 10번으로 멈췄다 (335.7초).
// 사진은 처음부터 한 장이 골라져 있고(주황 테), 할 일은 그 사진을 들고 돌아가는 진한 단추다.
// 1) 8~10세 원정 (시내산에서 직접 찍은 사진이 있을 때, 360×740): 사진 고르기 창은 '이 사진을 들고 연구실로 돌아가기'만 금빛.
//    다른 사진을 골라도, 새로 고쳐도 같다. 연구실에서 칸을 찾기 전에는 금빛이 없다 (칸을 알려 주지 않는다).
//    칸을 찾으면 '최현 박사에게 사진 건네기'만 금빛이고, 그때 그 단추가 화면 안에 들어온다 (작은 화면에서는 연구실 그림 아래 화면 밖이었다).
//    건넨 뒤에는 '수첩에 남은 사진 보기'만 금빛이고 그 단추가 화면 안에 들어온다 (고침 39, lab-handed-young.js).
// 2) 8~10세 원정 (시내산 사진 없이 성막부터): 셔터 단추 '사진 찍고 연구실로 돌아가기'만 금빛. 풍경을 바꾸거나 자리를 짚어도 같다.
// 3) 11~13세 (같은 두 길): 금빛 표시 없음 (원래 색). 칸을 찾은 그때 원래 색 건네기 단추가 화면 안에 들어온다 (고침 95).
//    고침 95 전에는 여기서 '칸을 찾은 뒤에도 창은 맨 위 그대로 (scrollTop 0)'를 확인했다. 그 자리에서 360×740·375×667은
//    건네기 단추가 화면 밖이라, 아이 흉내 125판 (11~13세)·127판 (14~19세)이 위의 '성막으로'를 눌러 나가 맴돌았다.
//    연구실은 어느 나이든 맨 위에서 시작한다 (칸을 찾기 전에는 창을 옮기지 않는다).
//    같은 단추는 나이와 상관없이 같은 크기·테·굵기 (색만 바뀐다).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/carry-photo-young');
const GOLD = 'rgb(246, 189, 91)', PLAIN = 'rgb(36, 84, 77)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const sizes = new Map();

async function play(browser, origin, plan) {
  const {name, age, own} = plan;
  const young = age === 0, words = R.words(age);
  const context = await browser.newContext({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const dialog = p.locator('.rv-dialog');
  const shot = async file => { if (plan.shots) await dialog.screenshot({path:path.join(out, file), quality:86}); };
  // 광야까지 마친 원정 저장을 심는다 (나머지는 손가락으로 지나간다).
  await p.goto(origin + '/index.html');
  await p.evaluate(({ids, age}) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    const road = {done:{sea:true, desert:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}, desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
    const t = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
  }, {ids:TEN, age});
  if (own) {
    // 시내산에서 직접 찍은 사진 셋 (자유롭게 고른 풍경, 산 앞에 친 장막, 멀리 선 백성)을 들고 성막까지.
    await p.goto(origin + '/index.html');
    await p.locator('#title-more').waitFor({state:'attached'});
    if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await p.getByRole('heading', {name:'시내산 앞의 진영', level:1}).waitFor();
    await R.sinai(p, {});
    await R.button(p, '금송아지 사건으로').tap();
    await p.getByRole('heading', {name:'금송아지 사건의 진영', level:1}).waitFor();
    await R.calf(p, {});
    await R.button(p, '성막으로 떠나기').tap();
    await p.locator('#road-next').tap();
  } else {
    await p.goto(origin + '/index.html#road-tent');
  }
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await R.tabernacle(p);
  await R.button(p, words.ready).tap();
  await R.assemble(p);
  const heading = p.locator('#rv-title');
  await heading.filter({hasText:'가져갈 사진 한 장'}).waitFor();

  // 지금 창의 금빛 단추, 할 일 표시, 주 단추 (색·크기·테, 창 안에 보이는지), 창의 스크롤.
  const look = () => p.evaluate(async GOLD => {
    await document.fonts.ready;
    const d = document.querySelector('.rv-dialog');
    const name = e => e.getAttribute('aria-label') || e.textContent.trim();
    const seen = e => {
      const r = e.getBoundingClientRect(), q = d.getBoundingClientRect();
      return r.height > 0 && r.top >= Math.max(0, q.top) && r.bottom <= Math.min(innerHeight, q.bottom);
    };
    return {
      title: d.querySelector('#rv-title').textContent,
      golds: Array.from(d.querySelectorAll('button')).filter(b => b.checkVisibility() && getComputedStyle(b).backgroundColor === GOLD).map(name),
      marked: Array.from(d.querySelectorAll('[data-todo]'), name),
      primary: Array.from(d.querySelectorAll('.rv-primary'), b => ({
        text: name(b), color: getComputedStyle(b).backgroundColor, seen: seen(b),
        size: b.offsetWidth + 'x' + b.offsetHeight,
        box: ['borderTopWidth', 'borderTopStyle', 'paddingLeft', 'fontWeight'].map(k => getComputedStyle(b)[k]).join(' ')
      })),
      pressed: Array.from(d.querySelectorAll('.rv-use[aria-pressed=true]'), b => ({text: b.textContent.trim(), color: getComputedStyle(b).backgroundColor})),
      scroll: d.scrollTop
    };
  }, GOLD);
  // want: 지금 금빛이어야 할 단추 이름 (없으면 null). 나머지 주 단추는 원래 색.
  async function check(want, where) {
    const v = await look(), tag = name + ' ' + where + ': ';
    const cue = young ? want : null;
    assert.deepEqual(v.golds, cue ? [cue] : [], tag + '금빛 ' + JSON.stringify(v.golds));
    assert.deepEqual(v.marked, cue ? [cue] : [], tag + '금빛 표시 ' + JSON.stringify(v.marked));
    for (const b of v.primary) {
      assert.equal(b.color, b.text === cue ? GOLD : PLAIN, tag + b.text + ' 색');
      const now = b.size + ' / ' + b.box;
      if (!sizes.has(b.text)) sizes.set(b.text, now);
      else assert.equal(now, sizes.get(b.text), tag + b.text + ' 단추 크기·테·굵기 그대로');
    }
    for (const c of v.pressed) assert.notEqual(c.color, GOLD, tag + '고른 사진 카드는 금빛이 아니다');
    if (cue) assert(v.primary.find(b => b.text === cue).seen, tag + cue + ' 단추가 화면 안에 보인다');
    return v;
  }
  const lab = heading.filter({hasText:'최현 박사의 연구실'});
  if (own) {
    assert.equal(await p.locator('.rv-use').count(), 3, name + ' 시내산에서 찍은 사진 셋');
    let v = await check(words.carry, '사진 고르기');
    assert.equal(v.pressed.length, 1, name + ' 처음부터 한 장이 골라져 있다');
    await shot('1-사진-고르기.jpg');
    // 다른 사진을 골라도 금빛은 들고 돌아가는 단추 하나.
    const cards = p.locator('.rv-use');
    await cards.filter({hasText:'멀리 선 백성'}).tap();
    v = await check(words.carry, '다른 사진을 고른 뒤');
    assert.match(v.pressed[0].text, /멀리 선 백성/, name + ' 고른 사진');
    // 새로 고쳐도 같다.
    await p.reload();
    await heading.filter({hasText:'가져갈 사진 한 장'}).waitFor();
    v = await check(words.carry, '새로 고친 뒤');
    assert.match(v.pressed[0].text, /멀리 선 백성/, name + ' 새로 고친 뒤 고른 사진');
    await R.button(p, words.carry).tap();
  } else {
    assert.equal(await p.locator('.rv-use').count(), 0, name + ' 시내산 사진 없음');
    const shoot = '사진 찍고 ' + (young ? '연구실로 돌아가기' : '귀환하기');
    await check(shoot, '셔터');
    // 풍경을 바꾸거나 담을 자리를 짚어도 금빛은 셔터 하나.
    await R.button(p, '떠난 행렬').tap();
    await check(shoot, '떠난 행렬로 바꾼 뒤');
    await p.locator('.rv-focus').first().tap();
    await check(shoot, '자리를 짚은 뒤');
    await R.button(p, shoot).tap();
  }
  await lab.waitFor();
  // 연구실: 칸을 찾기 전에는 금빛이 없다. 다른 칸을 짚어도 그대로.
  const first = await check(null, '연구실 처음');
  assert.equal(first.scroll, 0, name + ' 연구실은 맨 위에서 시작 (칸을 찾기 전에는 창을 옮기지 않는다)');
  const give = '최현 박사에게 사진 건네기';
  await R.labCell(p, {slip:true});
  const v = await check(give, '칸을 찾은 뒤');
  // 고침 95: 11세 이상도 칸을 찾은 그때 건네기 단추가 화면 안 (금빛·할 일 표시 없이 원래 색인 것은 위 check가 본다).
  if (!young) assert(v.primary.find(b => b.text === give).seen, name + ' 칸을 찾은 그때 건네기 단추가 화면 안 (원래 색, 고침 95) · 창 스크롤 ' + v.scroll);
  console.log(name + ' 칸을 찾은 뒤 창 스크롤 ' + v.scroll);
  if (own) await shot('2-칸을-찾은-뒤.jpg');
  // 새로 고쳐도 같다 (단추를 화면 안으로 옮기는 것은 칸을 찾은 그때뿐).
  await p.reload();
  await lab.waitFor();
  await R.button(p, give).scrollIntoViewIfNeeded();
  await check(give, '칸을 찾고 새로 고친 뒤');
  await R.button(p, give).tap();
  await p.locator('#road-reward').waitFor();
  await check('수첩에 남은 사진 보기', '건넨 뒤');
  assert.deepEqual(errors, [], name + ' 페이지 오류');
  await context.close();
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await play(browser, origin, {name:'8~10세 원정', age:0, own:true, shots:true});
    await play(browser, origin, {name:'8~10세 원정 사진 없이', age:0, own:false});
    await play(browser, origin, {name:'11~13세 원정', age:1, own:true});
    await play(browser, origin, {name:'11~13세 원정 사진 없이', age:1, own:false});
    console.log('가져갈 사진과 연구실 8~10세 지금 누를 단추 하나만 금빛 · 11세 이상도 칸을 찾은 그때 건네기 단추가 화면 안 (고침 95) · 4건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
