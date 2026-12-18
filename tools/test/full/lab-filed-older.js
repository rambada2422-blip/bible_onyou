// 크리스마스 최종판 (12-18, 고침 95) · 연구실 '촬영 위치 짚기' (11세 이상, 작은 휴대폰): 가져온 사진을 찍은 자리를 맞힌 그때,
// 다음 할 일인 '최현 박사에게 사진 건네기' 단추가 화면 안에 들어오도록 창을 그만큼만 내린다. 8~10세(금빛 단추)에만 있던 것을
// 11세 이상(금빛 없는 원래 색)에도 똑같이 한다. 색과 글은 그대로, 새 문구 없음.
// 아이 흉내 125판 (11~13세 375×667, 원정 광야부터)에서 찾음: '한가운데'로 자리를 맞혔지만 건네기 단추가 연구실 그림과 풍경 칸 아래
// 화면 밖이라, 보이는 위 띠의 '성막으로'를 눌러 나갔다. 금빛 '귀환한 연구실 다시 열기'로 돌아와서도 '성막으로'를 되풀이하다 원정 화면으로 나갔다.
// 1) 11~13세 375×667 (125판): 맞힌 그때 건네기 단추가 화면 안 (전처럼 창 맨 위였다면 화면 밖), 금빛·할 일 표시 없음, 짚은 칸의 ✓도 화면 안.
//    눌러 건네면 창은 맨 위 (4-44 lab-handed-young의 11~13세와 같음).
// 2) 14~19세 360×740 (126판·127판의 화면 크기): 같다.
// 3) 11~13세 568×320 가로: 건네기 단추가 화면 안 (화면 높이가 320이라 위쪽 ✓ 칸은 함께 담지 못한다. 8~10세도 같은 움직임).
// 4) 8~10세 375×667: 전과 같이 금빛 건네기 단추가 화면 안.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/lab-filed-older');
const GOLD = 'rgb(246, 189, 91)';
const GIVE = '최현 박사에게 사진 건네기';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function play(browser, origin, plan) {
  const {name, age, size} = plan;
  const young = age === 0, words = R.words(age);
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, plan.key + '-' + file), quality:86}); };
  // 광야까지 마친 원정 저장을 심고 (4-44와 같다), 시내산부터 손가락으로 지나 연구실까지 간다.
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
  await R.button(p, '금송아지 사건으로').tap();
  await p.getByRole('heading', {name:'금송아지 사건의 진영', level:1}).waitFor();
  await R.calf(p, {});
  await R.button(p, '성막으로 떠나기').tap();
  await p.locator('#road-next').tap();
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await R.tabernacle(p);
  await R.button(p, words.ready).tap();
  await R.assemble(p);
  await p.locator('#rv-title').filter({hasText:'가져갈 사진 한 장'}).waitFor();
  await R.button(p, words.carry).tap();
  await p.locator('#rv-title').filter({hasText:'최현 박사의 연구실'}).waitFor();

  // 창의 스크롤, 건네기 단추(화면 안인지·색·할 일 표시), 짚은 칸 ✓, 금빛 단추들
  const look = () => p.evaluate(async GIVE => {
    await document.fonts.ready;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const d = document.querySelector('.rv-dialog'), q = d.getBoundingClientRect();
    // 스크롤은 화면 점 단위로 맞춰지므로 1px 안쪽의 어긋남은 보이는 것으로 친다 (4-44와 같은 잣대).
    const seen = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= Math.max(0, q.top) - 1 && r.bottom <= Math.min(innerHeight, q.bottom) + 1; };
    const give = [...d.querySelectorAll('button')].find(b => b.textContent.trim() === GIVE);
    return {
      scroll: Math.round(d.scrollTop),
      give: seen(give), giveColor: give ? getComputedStyle(give).backgroundColor : null, giveTodo: !!give?.hasAttribute('data-todo'),
      mark: seen(d.querySelector('.rv-pinned')),
      golds: [...d.querySelectorAll('button')].filter(b => b.checkVisibility() && getComputedStyle(b).backgroundColor === 'rgb(246, 189, 91)').map(b => b.textContent.trim()),
      instruction: (document.querySelector('.rv-dialog p')?.textContent || '').trim(),
      reward: !!document.querySelector('#road-reward')
    };
  }, GIVE);

  // 찍은 자리를 맞힌다 (125판의 손: 한 칸 빗나간 뒤 맞힘).
  const xy = await p.evaluate(() => BO.app2d.state.exodusTrail.tentRecord.trip.photo.xy);
  const rows = ['위', '가운데', '아래'], columns = ['왼쪽', '가운데', '오른쪽'];
  const row = Math.min(2, Math.floor(xy[1] * 3 / 100)), column = Math.min(2, Math.floor(xy[0] * 3 / 100));
  const cell = (r, c) => (r===1 && c===1 ? '한가운데' : rows[r] + ' ' + columns[c]) + ' · 촬영 위치 짚기';
  await R.button(p, cell((row + 1) % 3, column)).tap();
  assert.equal(await R.button(p, GIVE).count(), 0, name + ': 다른 칸을 짚으면 넘어가지 않는다');
  await R.button(p, cell(row, column)).tap();
  await R.button(p, GIVE).waitFor();
  let v = await look();
  const tag = name + ' 맞힌 그때: ';
  console.log(tag + JSON.stringify(v));
  assert.equal(v.give, true, tag + '건네기 단추가 화면 안 ' + JSON.stringify(v));
  if (!plan.landscape) assert.equal(v.mark, true, tag + '짚은 칸 ✓도 화면 안 ' + JSON.stringify(v));
  assert.equal(v.giveTodo, young, tag + '할 일 표시는 8~10세만');
  assert.deepEqual(v.golds, young ? [GIVE] : [], tag + '금빛은 8~10세 건네기 단추만 ' + JSON.stringify(v.golds));
  if (!young) assert.notEqual(v.giveColor, GOLD, tag + '11세 이상 건네기 단추는 원래 색');
  // 전처럼 창이 맨 위였다면 건네기 단추는 화면 밖이었다 (125판의 화면).
  const now = v.scroll;
  await p.evaluate(() => { document.querySelector('.rv-dialog').scrollTop = 0; });
  const old = await look();
  assert.equal(old.give, false, tag + '창이 맨 위라면 건네기 단추는 화면 밖 (125판) ' + JSON.stringify(old));
  await p.evaluate(at => { document.querySelector('.rv-dialog').scrollTop = at; }, now);
  await shot('filed.jpg');

  // 보이는 건네기 단추를 누르면 사진을 건넨다. 11세 이상 창은 맨 위 (4-44와 같다), 8~10세는 금빛 수첩 단추가 화면 안.
  const box = await R.button(p, GIVE).boundingBox();
  await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await p.locator('#road-reward').waitFor();
  v = await look();
  if (young) assert.deepEqual(v.golds, ['수첩에 남은 사진 보기'], name + ' 건넨 뒤: 금빛 수첩 단추 ' + JSON.stringify(v));
  else assert.equal(v.scroll, 0, name + ' 건넨 뒤: 11세 이상 창은 맨 위 ' + JSON.stringify(v));
  await shot('handed.jpg');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const plans = [
    {name:'11~13세 375×667 (125판)', key:'t1-375', age:1, size:{width:375, height:667}, shots:true},
    {name:'14~19세 360×740', key:'t2-360', age:2, size:{width:360, height:740}, shots:true},
    {name:'11~13세 568×320 가로', key:'t1-568', age:1, size:{width:568, height:320}, landscape:true, shots:true},
    {name:'8~10세 375×667 (전과 같음)', key:'t0-375', age:0, size:{width:375, height:667}}
  ];
  try {
    const origin = await gameOrigin(browser);
    for (const plan of plans) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log("연구실 '촬영 위치 짚기' 자리를 맞힌 그때 11세 이상도 건네기 단추가 화면 안 (고침 95) · " + plans.length + '건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
