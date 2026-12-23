// 크리스마스 최종판 (12-17) · 최현 박사에게 사진을 건넨 뒤의 연구실과 '사진 건넨 순간' 영상 창: 8~10세는 지금 할 일 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 39판에서 찾음: 건넨 뒤 금빛이 없어 '사진 건넨 순간 보기'를 열었고, 영상이 끝난 뒤에도 금빛 밀대와 옅은 금빛 '다시 보기'·'멈추기'·'이어 보기'만
// 거듭 누르다 같은 화면 10번으로 멈췄다 (205.5초). 나가는 '연구실로'는 창 위 구석의 보통 단추였고, '수첩에 남은 사진 보기'는 연구실 그림 아래 화면 밖이었다.
// 1) 8~10세 원정 (390×844, 320×568): 건넨 그때 '수첩에 남은 사진 보기'만 금빛이고 화면 안에 들어온다. 바로 아래 사진첩 단추는 보통 색.
//    영상 창은 재생하는 동안 금빛이 없고, 끝까지 보면 '연구실로'만 금빛 ('다시 보기'는 보통 색). 다시 재생하면 금빛을 거둔다.
//    '연구실로'로 닫으면 초점은 영상 단추에 돌아가고, 금빛 수첩 단추가 화면 안에 있다. 새로 고치면 연구실은 맨 위에서 시작하고 금빛은 그대로다.
//    금빛 단추를 누르면 원정 화면의 '수첩에 남은 사진'으로 간다.
// 2) 11~13세 원정 (390×844): 금빛 표시 없음 (원래 색), 창은 맨 위 그대로, 영상이 끝나도 '연구실로'·'다시 보기'는 원래 색.
//    같은 단추는 나이와 상관없이 같은 크기·테·굵기 (색만 바뀐다).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/lab-handed-young');
const GOLD = 'rgb(246, 189, 91)', PLAIN = 'rgb(36, 84, 77)', ALBUM = 'rgb(247, 207, 133)', ALBUM_PLAIN = 'rgb(255, 250, 240)';
const FILM_PLAIN = 'rgb(38, 62, 64)', TOGGLE = 'rgb(252, 226, 165)';
const BOOK = '수첩에 남은 사진 보기';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const sizes = new Map();

async function play(browser, origin, plan) {
  const {name, age, size} = plan;
  const young = age === 0, words = R.words(age);
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  // 광야까지 마친 원정 저장을 심고, 시내산부터 손가락으로 지나 연구실에서 사진을 건넨다.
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
  await R.labCell(p, {});
  await R.button(p, '최현 박사에게 사진 건네기').tap();
  await p.locator('#road-reward').waitFor();

  // 연구실 창: 금빛 단추, 할 일 표시, 수첩·사진첩·영상 단추 (색·크기·테, 창 안에 보이는지), 창의 스크롤, 초점.
  const look = () => p.evaluate(async GOLD => {
    await document.fonts.ready;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const d = document.querySelector('.rv-dialog');
    const name = e => (e.getAttribute('aria-label') || e.textContent).trim();
    // 스크롤은 화면 점 단위로 맞춰지므로 1px 안쪽의 어긋남은 보이는 것으로 친다.
    const seen = e => {
      const r = e.getBoundingClientRect(), q = d.getBoundingClientRect();
      return r.height > 0 && r.top >= Math.max(0, q.top) - 1 && r.bottom <= Math.min(innerHeight, q.bottom) + 1;
    };
    const box = b => b && {text: name(b), color: getComputedStyle(b).backgroundColor, seen: seen(b),
      size: b.offsetWidth + 'x' + b.offsetHeight,
      frame: ['borderTopWidth', 'borderTopStyle', 'paddingLeft', 'fontWeight'].map(k => getComputedStyle(b)[k]).join(' ')};
    return {
      golds: Array.from(d.querySelectorAll('button')).filter(b => b.checkVisibility() && getComputedStyle(b).backgroundColor === GOLD).map(name),
      marked: Array.from(d.querySelectorAll('[data-todo]'), name),
      book: box(d.querySelector('.rv-primary')),
      album: box(d.querySelector('.rp-open')),
      film: box(d.querySelector('.n7-enter')),
      focus: document.activeElement?.className || '',
      scroll: Math.round(d.scrollTop)
    };
  }, GOLD);
  const same = (tag, key, b) => {
    const now = b.size + ' / ' + b.frame, k = size.width + ' ' + key;
    if (!sizes.has(k)) sizes.set(k, now);
    else assert.equal(now, sizes.get(k), tag + key + ' 단추 크기·테·굵기 그대로');
  };
  async function lab(where, {scroll} = {}) {
    const v = await look(), tag = name + ' ' + where + ': ';
    assert.deepEqual(v.golds, young ? [BOOK] : [], tag + '금빛 ' + JSON.stringify(v.golds));
    assert.deepEqual(v.marked, young ? [BOOK] : [], tag + '금빛 표시 ' + JSON.stringify(v.marked));
    assert.equal(v.book.text, BOOK, tag + '수첩 단추');
    assert.equal(v.book.color, young ? GOLD : PLAIN, tag + '수첩 단추 색');
    assert.equal(v.album.color, young ? ALBUM_PLAIN : ALBUM, tag + '사진첩 단추 색');
    for (const [key, b] of [['수첩', v.book], ['사진첩', v.album], ['영상', v.film]]) same(tag, key, b);
    if (scroll === 'top') assert.equal(v.scroll, 0, tag + '창은 맨 위 ' + JSON.stringify(v));
    if (scroll === 'book') assert.equal(v.book.seen, true, tag + '금빛 수첩 단추가 화면 안 ' + JSON.stringify(v));
    return v;
  }

  // 1) 건넨 그때.
  let v = await lab('건넨 그때', {scroll: young ? 'book' : 'top'});
  await shot('1-건넨-그때.jpg');

  // 2) 영상 창: 재생하는 동안은 금빛 없음, 끝까지 보면 8~10세는 '연구실로'만 금빛.
  const view = p.locator('.n7-view'), toggle = p.locator('.n7-toggle'), slider = p.locator('.n7-line input');
  await p.locator('.n7-enter').tap();
  await p.waitForSelector('.n7-view[open] .n7-toggle:enabled');
  const film = () => view.evaluate(d => {
    const name = e => (e.getAttribute('aria-label') || e.textContent).trim();
    const box = b => ({color: getComputedStyle(b).backgroundColor, size: b.offsetWidth + 'x' + b.offsetHeight,
      frame: ['borderTopWidth', 'borderTopStyle', 'paddingLeft', 'fontWeight'].map(k => getComputedStyle(b)[k]).join(' ')});
    return {marked: Array.from(d.querySelectorAll('button[data-todo]'), name), view: d.hasAttribute('data-todo'),
      exit: box(d.querySelector('.n7-exit')), toggle: {text: d.querySelector('.n7-toggle').textContent, ...box(d.querySelector('.n7-toggle'))}};
  });
  async function filmCheck(where, end) {
    // 터치 직후의 누름색이 풀린 다음 재생·종료 상태의 안내색을 확인한다.
    await view.locator('.n7-toggle:not(:active)').waitFor();
    const f = await film(), tag = name + ' 영상 ' + where + ': ';
    const cue = young && end;
    assert.deepEqual(f.marked, cue ? ['연구실로'] : [], tag + '금빛 표시 ' + JSON.stringify(f));
    assert.equal(f.view, cue, tag + '창 표시');
    assert.equal(f.exit.color, cue ? GOLD : FILM_PLAIN, tag + "'연구실로' 색");
    assert.equal(f.toggle.color, cue ? FILM_PLAIN : TOGGLE, tag + "'" + f.toggle.text + "' 색");
    same(tag, '연구실로', f.exit);
    same(tag, '재생 단추', f.toggle);
    return f;
  }
  if (plan.natural) {
    await p.waitForFunction(() => document.querySelector('.n7-toggle').textContent === '멈추기');
    await filmCheck('재생 중', false);
    await toggle.filter({hasText:'다시 보기'}).waitFor({timeout:15000});
  } else {
    await slider.press('End');
  }
  let f = await filmCheck('끝', true);
  assert.equal(f.toggle.text, '다시 보기', name + ' 끝까지 본 뒤 재생 단추');
  await shot('2-영상-끝.jpg');
  // 다시 재생하면 금빛을 거두고, 끝나면 다시 단다. 밀대로 끝에서 한 칸 물러서면 거둔다.
  await toggle.tap();
  await filmCheck('다시 재생', false);
  await slider.press('End');
  await filmCheck('밀대 끝', true);
  await slider.press('ArrowLeft');
  await filmCheck('밀대 한 칸 앞', false);
  await slider.press('End');
  await filmCheck('밀대 다시 끝', true);

  // 3) '연구실로'로 닫으면 초점은 영상 단추, 8~10세는 금빛 수첩 단추가 화면 안 (11세 이상은 창을 옮기지 않는다).
  const before = (await look()).scroll;
  await R.button(p, '연구실로').tap();
  await view.waitFor({state:'detached'});
  v = await lab('영상을 닫은 뒤', {scroll: young ? 'book' : null});
  assert.match(v.focus, /n7-enter/, name + ' 초점은 영상 단추로 돌아간다');
  if (!young) assert.equal(v.scroll, before, name + ' 영상을 닫아도 창은 그대로');
  await shot('3-영상을-닫은-뒤.jpg');

  // 4) 새로 고치면 연구실은 맨 위에서 시작하고 금빛은 그대로다 (화면을 옮기는 것은 건넨 그때와 영상을 닫은 그때뿐).
  await p.reload();
  await p.locator('#road-reward').waitFor();
  await lab('새로 고친 뒤', {scroll: 'top'});

  // 5) 수첩 단추를 누르면 원정 화면의 '수첩에 남은 사진'.
  await R.button(p, BOOK).tap();
  await p.locator('#road-end').waitFor();
  assert.deepEqual(errors, [], name + ' 페이지 오류');
  await context.close();
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const phone = {width:390, height:844}, small = {width:320, height:568};
    await play(browser, origin, {name:'8~10세 원정', age:0, size:phone, shots:true, natural:true});
    await play(browser, origin, {name:'8~10세 원정 작은 화면', age:0, size:small});
    await play(browser, origin, {name:'11~13세 원정', age:1, size:phone, natural:true});
    console.log('사진을 건넨 뒤 연구실과 영상 창 8~10세 지금 할 일 하나만 금빛 · 3건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
