// 크리스마스 최종판 (12-17) · 출 32 금송아지 사건의 셋째 현장 '장절에 현장 기록 끼우기': 8~10세는 지금 칸에 끼울 사진 하나만 금빛이다.
// 새 문구 없음. 고침 28은 첫째·둘째 현장(돋보기 원·관찰지·필름)만 다뤘다.
// 아이 흉내 36~40판에서 찾음: 필름을 고정한 뒤 장절 칸 퍼즐에는 금빛이 없고 사진 카드는 크림색이라, 봇은 진한 장면 탭
// ('진영에서'·'산기슭에서'·'다음 날')만 오가며 약 33초를 보냈다 (다섯 판 모두). 셋을 다 끼운 뒤 '현장 수첩에 보관'은 끼운 사진들 아래 화면 밖이었다.
// 1) 8~10세 (입구 390×844·360×740, 원정 390×844): 출 32:3 → 32:19 → 32:30 칸마다 들어갈 사진 하나만 금빛 (색만 바꾼다. 크기 그대로).
//    틀린 사진을 짚으면 끼우지 않고 금빛도 그대로다. 새로 고쳐도 같다. 셋을 다 끼운 그때 금빛 '현장 수첩에 보관'이 화면 안.
// 2) 11~13세: 금빛 표시 없음. 셋을 다 끼운 그때 금빛 '현장 수첩에 보관'이 화면 안 (고침 96). 카드 크기는 나이와 상관없이 같다.
//    고침 96 전에는 여기서 '11세 이상은 셋을 다 끼워도 화면을 옮기지 않는다'를 확인했는데, 그 자리에서 보관 단추는 390×844에서도
//    화면 아래 밖 (862~906)이었다. 작은 화면 셋과 14~19세는 calf-keep-older.js (4-92).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/calf-verse-young');
const GOLD = 'rgb(246, 189, 91)', CREAM = 'rgb(222, 208, 177)', KEEP = 'rgb(244, 203, 134)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
// 본문 순서: 금고리(32:3) → 깨진 두 돌판(32:19) → 다시 나아가는 모세(32:30)
const ORDER = ['백성이 가져온 금고리', '산 아래 깨진 두 돌판', '다시 나아가는 모세'];
const sizes = {};

async function play(browser, origin, plan) {
  const {name, age, tour, size} = plan;
  const young = age === 0;
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const stop = () => p.evaluate(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index]; });
  if (tour) {
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, age}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const road = {done:{sea:true, desert:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}, desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
      const t = BO.content.tiers[age];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
    }, {ids:TEN, age});
    await p.goto(origin + '/index.html');
    await p.locator('#title-more').waitFor({state:'attached'});
    if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await p.getByRole('heading', {name:'시내산 앞의 진영', level:1}).waitFor();
    await R.sinai(p, {});
    await btn('금송아지 사건으로').tap();
  } else {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(age).tap();
    await btn('출발 준비 완료').tap();
    await p.goto(origin + '/index.html#calf');
  }
  await p.locator('.cf-game').waitFor();
  // 사진 카드 셋과 '현장 수첩에 보관'의 표시·색·크기·화면 안 여부, 화면이 얼마나 내려가 있는지.
  const look = () => p.evaluate(async () => {
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const inView = b => {
      const r = b.getBoundingClientRect();
      let seen = r.height > 0 && r.top >= -1 && r.bottom <= innerHeight + 1;
      for (let a = b.parentElement; a; a = a.parentElement) {
        if (a.scrollHeight > a.clientHeight && /(auto|scroll)/.test(getComputedStyle(a).overflowY)) {
          const q = a.getBoundingClientRect();
          if (r.top < q.top - 1 || r.bottom > q.bottom + 1) seen = false;
        }
      }
      return seen;
    };
    const cards = Array.from(document.querySelectorAll('.cf-card')).map(b => {
      const cs = getComputedStyle(b), r = b.getBoundingClientRect();
      return {text:b.textContent.trim(), todo:b.hasAttribute('data-todo'), bg:cs.backgroundColor, border:cs.borderTopColor,
        borderWidth:cs.borderTopWidth, weight:getComputedStyle(b.querySelector('span')).fontWeight,
        w:Math.round(r.width), h:Math.round(r.height), disabled:b.disabled, seen:inView(b)};
    });
    const keep = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === '현장 수첩에 보관');
    const box = document.querySelector('.sf-scroll');
    return {todo:document.querySelector('.cf-game')?.dataset.todo || null, cards,
      keep:keep && !keep.hidden ? {color:getComputedStyle(keep).backgroundColor, seen:inView(keep)} : null,
      scroll:Math.round(scrollY) + Math.round(box ? box.scrollTop : 0)};
  });
  const gold = v => v.cards.filter(c => c.todo).map(c => c.text);

  // 금고리 → 깨진 두 돌판(필름) → 셋째 현장.
  await btn('금고리가 모인 자리 확대').tap();
  for (const side of ['왼쪽', '가운데', '오른쪽']) await btn(side + ' 관찰창 문지르기').click();
  await btn('기록하고 휴 부르기').click();
  const strips = p.locator('.cf-strip');
  await strips.first().waitFor();
  const frames = ['왼쪽 풍경', '가운데 풍경', '오른쪽 풍경'];
  for (let i = 0; i < 3; i++) {
    const labels = await strips.evaluateAll(list => list.map(b => b.getAttribute('aria-label')));
    if (labels[i].endsWith(frames[i])) continue;
    const from = labels.findIndex(text => text.endsWith(frames[i]));
    await strips.nth(i).tap();
    await strips.nth(from).tap();
  }
  await btn('필름 고정하고 온우 부르기').click();
  await p.locator('.sf-scene-title strong', {hasText:'다시 나아가는 모세'}).waitFor();
  assert.equal((await stop()).phase, 2, name + ' 셋째 현장');
  let v = await look();
  console.log(name, '셋째 현장에 들어선 그때', JSON.stringify({todo:v.todo, scroll:v.scroll, cards:v.cards.map(c => [c.text, c.todo, c.seen])}));
  sizes[name] = v.cards.map(c => [c.text, c.w, c.h, c.borderWidth, c.weight]);
  const expect = async (k, when) => {
    v = await look();
    if (young) {
      assert.equal(v.todo, 'card', name + ' ' + when + ': 할 일은 사진 끼우기');
      assert.deepEqual(gold(v), [ORDER[k]], name + ' ' + when + ': 금빛은 출 ' + ['32:3', '32:19', '32:30'][k] + '에 들어갈 사진 하나');
    } else {
      assert.equal(v.todo, null, name + ' ' + when + ': 할 일 표시 없음');
      assert.deepEqual(gold(v), [], name + ' ' + when + ': 금빛 없음');
    }
    for (const c of v.cards) {
      assert.equal(c.bg, c.todo ? GOLD : CREAM, name + ' ' + when + ' ' + c.text + ' 색 ' + JSON.stringify(c));
    }
    assert.equal(v.keep, null, name + ' ' + when + ': 보관 단추는 아직 없다');
  };
  await expect(0, '처음');
  if (plan.shots) await p.screenshot({path:path.join(out, '1-셋째-현장-처음.jpg'), quality:86});
  // 틀린 사진: 끼우지 않고 금빛도 그대로.
  await btn('다시 나아가는 모세').tap();
  assert.equal((await stop()).mapped, 0, name + ' 틀린 사진은 끼우지 않는다');
  await expect(0, '틀린 사진 뒤');
  await btn(ORDER[0]).tap();
  assert.equal((await stop()).mapped, 1);
  await expect(1, '첫 칸 뒤');
  // 새로 고쳐도 같은 사진이 금빛이다.
  await p.reload();
  await p.locator('.cf-game').waitFor();
  await expect(1, '새로 고친 뒤');
  await btn(ORDER[1]).tap();
  await expect(2, '둘째 칸 뒤');
  if (plan.shots) await p.screenshot({path:path.join(out, '2-셋째-칸.jpg'), quality:86});
  // 셋째 사진을 끼우는 그때: 나이와 상관없이 금빛 '현장 수첩에 보관'이 화면 안 (11세 이상은 고침 96).
  const third = btn(ORDER[2]);
  await third.scrollIntoViewIfNeeded();
  const before = (await look()).scroll;
  await third.tap();
  assert.equal((await stop()).mapped, 3);
  v = await look();
  assert.equal(v.todo, young ? 'keep' : null, name + ' 다 끼운 뒤 할 일 ' + v.todo);
  assert.deepEqual(gold(v), [], name + ' 다 끼운 뒤 금빛 사진 없음');
  assert(v.keep, name + ' 보관 단추가 나타남');
  assert.equal(v.keep.color, KEEP, name + ' 보관 단추 금빛 그대로');
  assert.equal(v.keep.seen, true, name + ' 다 끼운 그때 보관 단추가 화면 안' + (young ? '' : ' (고침 96)') + ' ' + JSON.stringify({keep:v.keep, before, after:v.scroll}));
  console.log(name, '셋째 사진을 끼운 그때 화면', JSON.stringify({before, after:v.scroll}));
  if (plan.shots) await p.screenshot({path:path.join(out, '3-다-끼운-그때.jpg'), quality:86});
  await btn('현장 수첩에 보관').tap();
  await p.locator('.sf-task-title', {hasText:'모은 세 장의 기록'}).waitFor();
  assert.equal((await stop()).phase, 3);
  assert.deepEqual(errors, [], name + ' 페이지 오류');
  await context.close();
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const phone = {width:390, height:844}, small = {width:360, height:740};
    await play(browser, origin, {name:'8~10세 입구', age:0, tour:false, size:phone, shots:true});
    await play(browser, origin, {name:'8~10세 입구 작은 화면', age:0, tour:false, size:small});
    await play(browser, origin, {name:'8~10세 원정', age:0, tour:true, size:phone});
    await play(browser, origin, {name:'11~13세 입구', age:1, tour:false, size:phone});
    // 색만 바꾼다: 같은 화면 크기에서 카드의 크기·테 굵기·글자 굵기는 나이와 상관없이 같다.
    assert.deepEqual(sizes['8~10세 입구'], sizes['11~13세 입구'], '카드 크기는 나이와 상관없이 같다');
    console.log('금송아지 장절 칸 8~10세 지금 끼울 사진 하나만 금빛 · 셋을 다 끼운 그때 보관 단추는 나이와 상관없이 화면 안 (고침 96) · 4건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
