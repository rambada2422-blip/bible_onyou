// 크리스마스 최종판 (12-18, 고침 89) · 연구실 '사진 건넨 순간' 영상 창: 11세 이상은 처음에는 원래 색이고, 영상을 끝까지 본 뒤 재생 단추
// ('재생'·'멈추기'·'이어 보기'·'다시 보기'·'처음부터'·멈춰서 살펴보기 세 단추)만 세 번 누르면 8~10세와 같은 할 일 표시를 켠다.
// 끝에 오면 '연구실로'만 금빛이고, 닫으면 연구실의 '수첩에 남은 사진 보기'가 금빛으로 화면 안에 온다 (사진첩 단추는 보통 색). 새 문구 없음.
// 아이 흉내 103판 (11~13세)에서 찾음: 사진을 건넨 뒤 영상을 끝까지 보고 '다시 보기'·'멈추기'·'이어 보기'만 거듭 누르다 같은 화면 10번으로 멈췄다 (235.6초).
// 1) 11~13세 원정 (390×844): 처음 재생하는 동안 누른 것은 세지 않고, 끝까지 본 뒤 두 번까지는 원래 색 (4-44 lab-handed-young과 같은 흐름).
//    창을 닫았다 다시 열어 끝까지 본 뒤 세 번 누르면, 재생하는 동안은 금빛이 없고 끝에 오면 '연구실로'만 금빛. 닫으면 수첩 단추가 금빛으로 화면 안.
//    다시 열어도 끝에서 금빛 (연구실을 떠날 때까지). 새로 고치면 원래 색 (저장하지 않음). 수첩 단추를 누르면 원정 화면의 '수첩에 남은 사진'.
// 2) 14~19세 원정 (390×844): 끝까지 본 뒤 멈춰서 살펴보기 세 단추를 하나씩 → 끝이 아니면 원래 색, 밀대를 끝으로 → 금빛. 금빛 수첩 단추로 마친다.
// 3) 11~13세 원정 작은 화면 (320×568): 끝까지 본 뒤 '처음부터' 세 번 → 끝에서 금빛, 닫으면 금빛 수첩 단추가 화면 안.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/lab-film-older-cue');
const GOLD = 'rgb(246, 189, 91)', PLAIN = 'rgb(36, 84, 77)', ALBUM = 'rgb(247, 207, 133)', ALBUM_PLAIN = 'rgb(255, 250, 240)';
const FILM_PLAIN = 'rgb(38, 62, 64)', TOGGLE = 'rgb(252, 226, 165)';
const BOOK = '수첩에 남은 사진 보기';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const only = process.env.CASE ? new RegExp(process.env.CASE) : null;

async function play(browser, origin, plan) {
  const {name, age, size} = plan;
  const words = R.words(age);
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  // 광야까지 마친 원정 저장을 심고, 시내산부터 손가락으로 지나 연구실에서 사진을 건넨다 (lab-handed-young과 같은 길).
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

  // 연구실 창: 금빛 단추와 할 일 표시, 수첩·사진첩 단추 색, 수첩 단추가 창 안에 보이는지, 창의 스크롤, 초점.
  const look = () => p.evaluate(async GOLD => {
    await document.fonts.ready;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const d = document.querySelector('.rv-dialog');
    const name = e => (e.getAttribute('aria-label') || e.textContent).trim();
    const seen = e => {
      const r = e.getBoundingClientRect(), q = d.getBoundingClientRect();
      if (!(r.height > 0 && r.top >= Math.max(0, q.top) - 1 && r.bottom <= Math.min(innerHeight, q.bottom) + 1)) return false;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && (hit === e || e.contains(hit));
    };
    const book = d.querySelector('.rv-primary'), album = d.querySelector('.rp-open');
    return {
      golds: Array.from(d.querySelectorAll('button')).filter(b => b.checkVisibility() && getComputedStyle(b).backgroundColor === GOLD).map(name),
      marked: Array.from(d.querySelectorAll('[data-todo]'), name),
      book: {text: name(book), color: getComputedStyle(book).backgroundColor, seen: seen(book)},
      album: album && getComputedStyle(album).backgroundColor,
      focus: document.activeElement?.className || '',
      scroll: Math.round(d.scrollTop),
      words: d.innerText.replace(/\s+/g, ' ').trim()
    };
  }, GOLD);
  async function lab(where, cue, {scroll} = {}) {
    const v = await look(), tag = name + ' 연구실 ' + where + ': ';
    assert.deepEqual(v.golds, cue ? [BOOK] : [], tag + '금빛 ' + JSON.stringify(v.golds));
    assert.deepEqual(v.marked, cue ? [BOOK] : [], tag + '할 일 표시 ' + JSON.stringify(v.marked));
    assert.equal(v.book.text, BOOK, tag + '수첩 단추');
    assert.equal(v.book.color, cue ? GOLD : PLAIN, tag + '수첩 단추 색');
    assert.equal(v.album, cue ? ALBUM_PLAIN : ALBUM, tag + '사진첩 단추 색');
    if (cue) assert.equal(v.book.seen, true, tag + '금빛 수첩 단추가 화면 안에 보이고 가리지 않음 ' + JSON.stringify(v.book));
    if (scroll === 'top') assert.equal(v.scroll, 0, tag + '창은 맨 위 ' + JSON.stringify(v.scroll));
    return v;
  }

  // 영상 창: 할 일 표시, '연구실로'·재생 단추 색, 안내 글, 단추 이름 (문구가 늘지 않는지).
  const view = p.locator('.n7-view'), toggle = p.locator('.n7-toggle'), slider = p.locator('.n7-line input');
  const film = () => view.evaluate(d => {
    const name = e => (e.getAttribute('aria-label') || e.textContent).trim();
    return {marked: Array.from(d.querySelectorAll('button[data-todo]'), name), view: d.hasAttribute('data-todo'),
      exit: getComputedStyle(d.querySelector('.n7-exit')).backgroundColor,
      toggle: {text: d.querySelector('.n7-toggle').textContent, color: getComputedStyle(d.querySelector('.n7-toggle')).backgroundColor},
      info: d.querySelector('#n7-action').textContent, buttons: Array.from(d.querySelectorAll('button:not(.n7-toggle)'), name)};
  });
  // 단추 이름과 끝의 안내 글은 표시가 있든 없든 같다 (새 문구 없음).
  let names = null, endInfo = null;
  async function filmCheck(where, cue) {
    // 터치 직후의 누름색이 풀린 다음 재생·종료 상태의 안내색을 확인한다.
    await view.locator('.n7-toggle:not(:active)').waitFor();
    const f = await film(), tag = name + ' 영상 ' + where + ': ';
    assert.deepEqual(f.marked, cue ? ['연구실로'] : [], tag + '할 일 표시 ' + JSON.stringify(f));
    assert.equal(f.view, cue, tag + '창 표시');
    assert.equal(f.exit, cue ? GOLD : FILM_PLAIN, tag + "'연구실로' 색");
    assert.equal(f.toggle.color, cue ? FILM_PLAIN : TOGGLE, tag + "'" + f.toggle.text + "' 색");
    if (names === null) names = f.buttons.join('/');
    assert.equal(f.buttons.join('/'), names, tag + '단추 이름 그대로');
    if (f.toggle.text === '다시 보기') {
      if (endInfo === null) endInfo = f.info;
      assert.equal(f.info, endInfo, tag + '끝의 안내 글 그대로');
    }
    return f;
  }
  const opened = async () => {
    await p.locator('.n7-enter').tap();
    await p.waitForSelector('.n7-view[open] .n7-toggle:enabled');
  };
  const ended = async () => { await toggle.filter({hasText:'다시 보기'}).waitFor({timeout:15000}); };
  const playing = async () => { await p.waitForFunction(() => document.querySelector('.n7-toggle')?.textContent === '멈추기'); };
  const close = async () => {
    await R.button(p, '연구실로').tap();
    await view.waitFor({state:'detached'});
  };

  let v = await lab('건넨 그때', false, {scroll:'top'});

  if (plan.flow === 'toggle') {
    // 1-가) 처음 재생하는 동안 누른 것은 세지 않는다. 끝까지 본 뒤 두 번까지는 원래 색.
    await opened();
    await playing();
    for (let k = 0; k < 2; k++) {
      await toggle.tap(); await toggle.filter({hasText:'이어 보기'}).waitFor();
      await toggle.tap(); await playing();
    }
    await filmCheck('처음 재생 중 네 번 누른 뒤', false);
    await ended();
    await filmCheck('처음 끝', false);
    await toggle.tap(); await playing();                 // 끝 뒤 1
    await filmCheck('끝 뒤 한 번 (다시 보기)', false);
    await slider.press('End');
    await filmCheck('밀대 끝', false);
    await R.button(p, '처음부터').tap(); await playing(); // 끝 뒤 2
    await slider.press('End');
    await filmCheck('끝 뒤 두 번 다음 끝', false);
    const kept = (await look()).scroll;
    await close();
    v = await lab('끝 뒤 두 번 누르고 닫은 뒤', false);
    assert.equal(v.scroll, kept, name + ' 표시가 없으면 영상을 닫아도 창은 그대로');
    assert.match(v.focus, /n7-enter/, name + ' 초점은 영상 단추로 돌아간다');
    const plainWords = v.words;
    await shot('1-두번까지-원래색.jpg');
    console.log(name + ' 가) 처음 재생 중 네 번·끝 뒤 두 번까지 원래 색 통과');

    // 1-나) 창을 다시 열면 처음부터 센다: 밀대로 끝 → '다시 보기'·'멈추기'·'이어 보기' (세 번) → 재생하는 동안은 원래 색, 끝에 오면 금빛.
    await opened();
    await slider.press('End');
    await filmCheck('다시 연 창 밀대 끝', false);
    await toggle.tap(); await playing();                 // 1 다시 보기
    await toggle.tap(); await toggle.filter({hasText:'이어 보기'}).waitFor(); // 2 멈추기
    await filmCheck('끝 뒤 두 번 (멈춤)', false);
    await toggle.tap(); await playing();                 // 3 이어 보기
    await filmCheck('끝 뒤 세 번 (재생 중)', false);
    await ended();
    let f = await filmCheck('끝 뒤 세 번 다음 끝', true);
    assert.equal(f.toggle.text, '다시 보기', name + ' 끝에 온 재생 단추');
    await shot('2-세번-뒤-끝.jpg');
    await toggle.tap(); await playing();
    await filmCheck('표시를 켠 뒤 다시 재생', false);
    await slider.press('End');
    await filmCheck('표시를 켠 뒤 밀대 끝', true);
    await slider.press('ArrowLeft');
    await filmCheck('표시를 켠 뒤 밀대 한 칸 앞', false);
    await slider.press('End');
    await filmCheck('표시를 켠 뒤 밀대 다시 끝', true);
    await close();
    v = await lab('표시를 켜고 닫은 뒤', true);
    assert.match(v.focus, /n7-enter/, name + ' 초점은 영상 단추로 돌아간다');
    assert.equal(v.words, plainWords, name + ' 연구실 글은 표시가 있든 없든 같다');
    await shot('3-닫은-뒤-수첩-금빛.jpg');

    // 1-다) 다시 열어도 끝에서 금빛 (연구실을 떠날 때까지).
    await opened();
    await slider.press('End');
    await filmCheck('표시를 켠 뒤 다시 연 창 끝', true);
    await close();
    await lab('다시 닫은 뒤', true);

    // 1-라) 새로 고치면 원래 색 (저장하지 않음).
    await p.reload();
    await p.locator('#road-reward').waitFor();
    await lab('새로 고친 뒤', false, {scroll:'top'});
    await opened();
    await slider.press('End');
    await filmCheck('새로 고친 뒤 끝', false);
    await close();
    await lab('새로 고친 뒤 닫은 뒤', false);
  } else {
    await opened();
    await slider.press('End');
    await filmCheck('밀대 끝', false);
    if (plan.flow === 'marks') {
      // 2) 멈춰서 살펴보기 세 단추를 하나씩: 끝이 아닌 자리에서는 원래 색, 밀대를 끝으로 → 금빛.
      for (const [k, mark] of ['세 부품', '건넨 순간', '내 사진'].entries()) {
        await R.button(p, mark).tap();
        await filmCheck(mark + ' (끝 뒤 ' + (k + 1) + '번)', false);
      }
    } else {
      // 3) '처음부터' 세 번.
      for (let k = 1; k <= 3; k++) {
        await R.button(p, '처음부터').tap(); await playing();
        await filmCheck("'처음부터' 끝 뒤 " + k + '번 (재생 중)', false);
      }
    }
    await slider.press('End');
    await filmCheck('세 번 뒤 밀대 끝', true);
    await shot('2-세번-뒤-끝.jpg');
    await close();
    await lab('표시를 켜고 닫은 뒤', true);
    await shot('3-닫은-뒤-수첩-금빛.jpg');
  }

  // 수첩 단추를 누르면 원정 화면의 '수첩에 남은 사진'.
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
    const plans = [
      {name:'11~13세 원정 재생 단추', age:1, size:phone, flow:'toggle', shots:true},
      {name:'14~19세 원정 멈춰서 살펴보기', age:2, size:phone, flow:'marks'},
      {name:'11~13세 원정 작은 화면 처음부터', age:1, size:small, flow:'replay', shots:true}
    ].filter(plan => !only || only.test(plan.name));
    const failed = [];
    for (const plan of plans) {
      try { await play(browser, origin, plan); }
      catch (e) { failed.push(plan.name); console.error(plan.name + ' 실패: ' + (e.message || e).split('\n')[0]); }
    }
    if (failed.length) throw new Error('불합격 ' + failed.length + '/' + plans.length + ': ' + failed.join(', '));
    console.log("연구실 '사진 건넨 순간' 11세 이상 끝까지 본 뒤 재생 단추만 세 번 누르면 할 일 표시 (고침 89) · " + plans.length + '건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
