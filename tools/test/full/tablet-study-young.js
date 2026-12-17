// 크리스마스 최종판 (12-17) · 출 34:28–30 '두 돌판을 들고 내려오는 모세' 관찰경 (성막의 마지막 장 '두 돌판 살펴보기'):
// 8~10세는 지금 할 일 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 33판에서 찾음: 사진을 찍기 전에 옅은 금빛 '온우의 빈칸'부터 열어 빈칸의 ＋만 거듭 눌렀다 (사진을 먼저 골라야 붙는다).
// 세 사진을 잇기까지 170초를 맴돌다 같은 화면 10번으로 멈췄다.
// 1) 8~10세 본 화면: 렌즈가 단서 밖이면 다음에 찾을 곳 단추 (말풍선의 '다음에 찾을 곳'과 같은 곳), 렌즈가 아직 안 찍은 단서에
//    있으면 '… 수첩에 찍기', 세 장을 다 찍으면 '온우의 빈칸'. 그동안 '온우의 빈칸'은 흰 단추다.
// 2) 8~10세 빈칸 창: 사진이 없으면 맨 앞의 '… 찍으러 가기' (누르면 그곳으로 렌즈가 간다), 사진이 있으면 고를 사진,
//    사진을 고르면 그 사진의 빈칸 (다른 칸을 눌러도 그대로). 새로 고쳐도 같다.
// 34판에서 찾음 (고침 35): 세 칸을 다 채운 뒤 금빛이 없어 사진 칸과 '백성의 눈길 따라가기'만 거듭 누르다 509초에 멈췄다.
//    8~10세는 세 칸을 다 채우면 빈칸 창의 '관찰경으로'만 금빛, 관찰경으로 돌아오면 나가는 단추 ('구름 기록으로')만 금빛
//    ('온우의 빈칸 · 3 / 3'은 흰 단추). 새로 고쳐도 같고, 그 단추로 성막 화면에 돌아간다.
// 3) 11~13세: 금빛 표시 없음 (원래 색). 단추는 색만 바뀐다 (나이와 상관없이 같은 단추는 같은 크기·테·굵기).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/tablet-study-young');
const GOLD = 'rgb(246, 189, 91)', CAPTURE = 'rgb(243, 198, 110)', GREY = 'rgb(228, 222, 206)';
const WRITE = 'rgb(255, 223, 151)', WHITE = 'rgb(255, 252, 245)', AIMED = 'rgb(220, 230, 217)';
const PIECE = 'rgb(249, 231, 190)', BLANK = 'rgb(241, 232, 213)', FILLED = 'rgb(220, 235, 217)';
const GOLDS = [GOLD, CAPTURE, WRITE];
const CLUES = ['두 돌판', '모세의 얼굴', '산 아래 백성'];
const sizes = new Map();

async function play(browser, origin, plan) {
  const {name, tier} = plan;
  const young = tier === 0;
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const main = p.locator('.ts-dialog'), sheet = p.locator('.ts-sheet');
  const shot = async (file, part = main) => { if (plan.shots) await part.screenshot({path:path.join(out, file), quality:86}); };
  await p.goto(origin + '/index.html');
  await btn('소리 끄기').tap().catch(() => {});
  await btn('탐험 시작').tap();
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await p.locator('.entry-kit-start').waitFor();
  await p.goto(origin + '/index.html#tabernacle');
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await btn('두 돌판 살펴보기').tap();
  await p.getByRole('heading', {name:'두 돌판을 들고 내려오는 모세', level:1}).waitFor();

  // 지금 무엇이 금빛인가: 본 화면 (할 일 표시, 찾을 곳 단추 셋, 찍기, 온우의 빈칸) 또는 빈칸 창 (사진 셋, 빈칸 셋).
  const look = () => p.evaluate(async GOLDS => {
    await document.fonts.ready;
    const d = document.querySelector('.ts-dialog'), s = d.querySelector('.ts-sheet');
    const part = e => ({
      text: (e.getAttribute('aria-label') || e.textContent).trim(), color: getComputedStyle(e).backgroundColor,
      size: ['width', 'height'].map(k => Math.round(e.getBoundingClientRect()[k])).join('x'),
      box: ['borderTopWidth', 'paddingLeft', 'fontWeight'].map(k => getComputedStyle(e)[k]).join(' ')
    });
    const golds = root => Array.from(root.querySelectorAll('button')).filter(b => !b.hidden && b.checkVisibility() && !b.closest('[hidden]'))
      .filter(b => GOLDS.includes(getComputedStyle(b).backgroundColor)).map(b => (b.getAttribute('aria-label') || b.textContent).trim());
    const pageOnly = d.querySelector('.ts-page');
    return {
      todo: d.dataset.todo || null, exit: part(d.querySelector('.ts-nav .ts-back')),
      locations: Array.from(d.querySelectorAll('.ts-location'), part),
      capture: part(d.querySelector('.ts-capture')), write: part(d.querySelector('.ts-write')),
      marked: Array.from(pageOnly.querySelectorAll('[data-todo]'), e => (e.getAttribute('aria-label') || e.textContent).trim()),
      golds: golds(pageOnly),
      sheet: s && {
        todo: s.dataset.todo || null,
        pieces: Array.from(s.querySelectorAll('.ts-piece'), part), blanks: Array.from(s.querySelectorAll('.ts-blank'), part),
        back: part(s.querySelector('header .ts-back')),
        marked: Array.from(s.querySelectorAll('[data-todo]'), e => (e.getAttribute('aria-label') || e.textContent).trim()),
        golds: golds(s), result: s.querySelector('.ts-result').textContent
      }
    };
  }, GOLDS);
  const keep = (list, tag) => {
    for (const e of list) {
      if (e.size === '0x0') continue; // 다 채운 뒤에는 사진 칸이 숨는다.
      const now = e.size + ' / ' + e.box;
      if (!sizes.has(e.text)) sizes.set(e.text, now);
      else assert.equal(now, sizes.get(e.text), tag + e.text + ' 단추 크기·테·굵기 그대로');
    }
  };
  // 본 화면. want: 'find'(찾을 곳 단추 at), 'capture'(찍기), 'write'(온우의 빈칸), 'leave'(다 마침: 나가는 단추).
  async function view(want, where, at = -1) {
    const v = await look(), tag = name + ' ' + where + ': ', cue = young && want ? want : null;
    assert.equal(v.sheet, null, tag + '빈칸 창이 닫혀 있다');
    assert.equal(v.todo, cue, tag + '할 일 표시 ' + v.todo);
    v.locations.forEach((b, i) => {
      const aimed = b.color === AIMED;
      assert.equal(b.color, cue === 'find' && i === at ? GOLD : aimed ? AIMED : WHITE, tag + b.text + ' 색');
    });
    const ready = !!want && want === 'capture' || !young && want === 'capture';
    assert.equal(v.capture.color, ready ? CAPTURE : GREY, tag + v.capture.text + ' 색');
    assert.equal(v.write.color, cue === 'write' ? GOLD : cue ? WHITE : WRITE, tag + v.write.text + ' 색');
    assert.equal(v.exit.color, cue === 'leave' ? GOLD : WHITE, tag + v.exit.text + ' 색');
    if (cue) {
      const label = {find:v.locations[at]?.text, capture:v.capture.text, write:v.write.text, leave:v.exit.text}[cue];
      assert.deepEqual(v.golds, [label], tag + '금빛은 하나 ' + JSON.stringify(v.golds));
      assert.deepEqual(v.marked, cue === 'find' || cue === 'leave' ? [label] : [], tag + '금빛 표시');
    } else assert.deepEqual(v.marked, [], tag + '금빛 표시 없음');
    keep([...v.locations, v.write, v.exit], tag);
    return v;
  }
  // 빈칸 창. want: 'go'(찍으러 가기 at), 'pick'(사진 at), 'place'(빈칸 at), 'back'(다 채움: 관찰경으로).
  async function page(want, where, at = -1) {
    const v = await look(), s = v.sheet, tag = name + ' 빈칸 창 ' + where + ': ', cue = young && want ? want : null;
    assert(s, tag + '빈칸 창이 열려 있다');
    assert.equal(s.todo, cue, tag + '할 일 표시 ' + s.todo);
    s.pieces.forEach((b, i) => assert.equal(b.color, (cue === 'go' || cue === 'pick') && i === at ? GOLD : PIECE, tag + b.text + ' 색'));
    s.blanks.forEach((b, i) => {
      const filled = b.text.endsWith(CLUES[i]);
      assert.equal(b.color, cue === 'place' && i === at ? GOLD : filled ? FILLED : BLANK, tag + b.text + ' 색');
    });
    assert.equal(s.back.color, cue === 'back' ? GOLD : WHITE, tag + s.back.text + ' 색');
    if (cue) {
      const label = cue === 'back' ? s.back.text : (cue === 'place' ? s.blanks : s.pieces)[at].text;
      assert.deepEqual(s.golds, [label], tag + '금빛은 하나 ' + JSON.stringify(s.golds));
      assert.deepEqual(s.marked, [label], tag + '금빛 표시');
    } else assert.deepEqual(s.marked, [], tag + '금빛 표시 없음');
    keep([...s.pieces, ...s.blanks, s.back], tag);
    return s;
  }
  const location = i => main.locator('.ts-location').nth(i);
  const capture = () => main.locator('.ts-capture');
  const write = () => main.locator('.ts-write');
  const piece = i => sheet.locator('.ts-piece').nth(i);
  const blank = i => sheet.locator('.ts-blank').nth(i);

  await view('find', '처음 (렌즈가 단서 밖)', 0);
  await shot('1-찾을-곳.jpg');
  // 사진을 찍기 전에 빈칸 창부터 열면: 맨 앞의 '찍으러 가기'.
  await write().tap();
  await sheet.waitFor();
  await page('go', '사진이 없을 때', 0);
  await blank(0).tap();
  assert.match((await look()).sheet.result, /사진을 먼저 고르세요/, name + ' 사진 없이 빈칸');
  await page('go', '사진 없이 빈칸을 누른 뒤', 0);
  await shot('2-찍으러-가기.jpg', sheet);
  await piece(0).tap();
  await sheet.waitFor({state:'detached'});
  await view('capture', '찍으러 가기로 렌즈가 간 뒤');
  await shot('3-찍기.jpg');
  for (const [i, clue] of CLUES.entries()) {
    if (i) {
      await view('find', clue + ' 찾기 전', i);
      await location(i).tap();
      await view('capture', clue + '에 렌즈');
    }
    assert.equal((await capture().textContent()).trim(), clue + ' 수첩에 찍기', name + ' ' + clue + ' 찍기 단추');
    await capture().tap();
  }
  await view('write', '세 장을 다 찍은 뒤');
  await shot('4-온우의-빈칸.jpg');
  // 새로 고쳐도 같은 할 일이다 (성막 화면이 두 돌판 관찰경을 다시 연다).
  await p.reload();
  await p.getByRole('heading', {name:'두 돌판을 들고 내려오는 모세', level:1}).waitFor();
  await view('write', '새로 고친 뒤');
  await write().tap();
  await sheet.waitFor();
  for (const [i, clue] of CLUES.entries()) {
    await page('pick', clue + ' 고르기 전', i);
    if (i === 0) {
      await blank(1).tap();
      assert.match((await look()).sheet.result, /사진을 먼저 고르세요/, name + ' 고르기 전 빈칸');
      await page('pick', '고르기 전에 빈칸을 누른 뒤', 0);
    }
    await piece(i).tap();
    await page('place', clue + ' 고른 뒤', i);
    if (i === 0) {
      await shot('5-고른-사진의-빈칸.jpg', sheet);
      await blank(2).tap();
      assert.match((await look()).sheet.result, /다른 사진이에요/, name + ' 다른 칸');
      await page('place', '다른 칸을 누른 뒤', 0);
    }
    await blank(i).tap();
  }
  await page('back', '세 칸을 다 채운 뒤');
  await shot('6-다-채움-관찰경으로.jpg', sheet);
  await btn('관찰경으로').tap();
  await sheet.waitFor({state:'detached'});
  await view('leave', '다 마친 뒤');
  const saved = await p.evaluate(() => JSON.parse(localStorage.bo_demo_v1).exodusTrail.tabletNotes);
  assert.deepEqual([saved.marks.length, saved.fields.length], [3, 3], name + ' 세 사진과 세 칸 저장');
  // 새로 고쳐도 같고, 그 단추로 성막 화면에 돌아간다.
  await p.reload();
  await p.getByRole('heading', {name:'두 돌판을 들고 내려오는 모세', level:1}).waitFor();
  const done = await view('leave', '다 마친 뒤 새로 고친 뒤');
  await shot('7-다-마침-나가기.jpg');
  assert.equal(done.exit.text, '구름 기록으로', name + ' 나가는 단추');
  await main.locator('.ts-nav .ts-back').tap();
  await main.waitFor({state:'detached'});
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  assert.deepEqual(errors, [], name + ' 페이지 오류');
  await p.close();
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await play(browser, origin, {name:'8~10세', tier:0, shots:true});
    await play(browser, origin, {name:'11~13세', tier:1});
    console.log('두 돌판 관찰경 8~10세 지금 할 일 하나만 금빛 · 2건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
