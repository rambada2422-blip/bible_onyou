// 크리스마스 최종판 고침 124 (12-20) · 연구실 '촬영 위치 짚기'의 가로 화면.
// 가로 봇 221판 (8~10세 844×340)·222판 (11~13세 844×390)·223판 (14~19세 844×390)·224판 (8~10세 568×320), 원정 광야부터에서 찾음:
// 연구실을 연 그때 가로 화면에는 친구 셋만 보이고 아홉 칸과 친구가 건넨 도움 글 (창 아래 .rv-feedback)은 창 아래 밖이라, 봇은 친구 단추만
// 11~22번 누르다 화면을 밀고서야 칸을 짚었다.
// 고친 뒤 (새 문구 없음. 연구실을 연 그때와 키보드로 누른 때는 그대로 맨 위다. 맞는 칸은 알리지 않는다):
// 사진을 건넨 뒤 11세 이상의 창은 전처럼 맨 위다 (4-44 lab-handed-young·고침 95 lab-filed-older·4-86이 정해 둔 대로. 고침 124는 이것을 바꾸지 않는다).
// 1) 8~10세 844×340: 손가락으로 친구 (최온)를 누른 그때 도움 글과 아홉 칸이 다 창 안, 금빛 칸은 아직 없다. 칸을 두 번 빗나가도 아홉 칸은
//    움직이지 않고 (3차 '오답 뒤 고정') 맞는 칸이 금빛 (고침 121). 맞는 칸 → 금빛 건네기 → 금빛 수첩 단추가 창 안 (고침 39 그대로).
// 2) 11~13세 844×390: 키보드로 친구를 누르면 도움 글만 바뀌고 창은 그대로. 손가락으로 다른 친구 (휴)를 누른 그때 도움 글·아홉 칸이 창 안.
//    빗나가도 아홉 칸 그대로, 맞는 칸 → 건네기 창 안 (고침 95), 손가락으로 건넨 그때 창은 맨 위 그대로, 수첩 단추는 원래 색·글 그대로.
// 3) 14~19세 568×320: 마우스로 친구 (온우)를 누른 그때 도움 글·아홉 칸이 창 안. 키보드로 건네면 창은 맨 위 그대로 (수첩 단추는 창 아래).
// 4) 8~10세 568×320: 손가락으로 친구를 누른 그때 도움 글·아홉 칸이 창 안.
// 5) 11~13세 844×300 (창이 아홉 칸과 도움 글을 함께 담지 못하는 낮은 가로 창): 친구를 누른 그때 아홉 칸이 먼저 다 창 안.
// 6) 11~13세 390×844 세로: 다 보이니 친구를 눌러도 창은 그대로. 손가락으로 건넨 그때 창은 맨 위 그대로.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/lab-helper-landscape');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const FRIENDS = ['최온', '휴', '온우'];
const ROWS = ['위', '가운데', '아래'], COLUMNS = ['왼쪽', '가운데', '오른쪽'];

// 창 안에 다 보이는가 (창과 화면이 겹친 곳 안).
const inside = (p, sel) => p.evaluate(sel => {
  const d = document.querySelector('.rv-dialog'), e = d.querySelector(sel);
  if (!e) return null;
  const r = e.getBoundingClientRect(), q = d.getBoundingClientRect();
  const top = Math.max(0, q.top), bottom = Math.min(innerHeight, q.bottom);
  return {seen: r.height > 0 && r.top >= top - 1 && r.bottom <= bottom + 1, top: Math.round(r.top), bottom: Math.round(r.bottom),
    window: [Math.round(top), Math.round(bottom)], scroll: Math.round(d.scrollTop), gold: getComputedStyle(e).backgroundColor === 'rgb(246, 189, 91)',
    todo: e.hasAttribute('data-todo')};
}, sel);
const cellsInside = p => p.evaluate(() => {
  const d = document.querySelector('.rv-dialog'), q = d.getBoundingClientRect();
  const top = Math.max(0, q.top), bottom = Math.min(innerHeight, q.bottom);
  return [...d.querySelectorAll('.rv-cell')].filter(c => { const r = c.getBoundingClientRect(); return r.top >= top - 1 && r.bottom <= bottom + 1; }).length;
});
const boardBox = p => p.locator('.rv-dialog .rv-lab .rv-frame').evaluate(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; });
const scrollOf = p => p.evaluate(() => Math.round(document.querySelector('.rv-dialog').scrollTop));
// 키보드로 그 단추에 초점을 두고 (앞 단추로 갔다가 돌아와 :focus-visible) Enter. 그사이 창이 옮겨 가지 않아야 한다.
const keyPress = async (p, locator, cls, name, what) => {
  await locator.focus();
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Tab');
  const focused = await p.evaluate(cls => document.activeElement?.classList.contains(cls) && document.activeElement.matches(':focus-visible'), cls);
  assert(focused, name + ': 키보드 초점이 ' + what + '에 있다');
  const kept = await scrollOf(p);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);
  return kept;
};
const tapCenter = async (p, locator) => {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
};
const clickCenter = async (p, locator) => {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
};
const helperOf = (p, i) => p.locator('.rv-dialog .rv-helper').nth(i);

async function openLab(browser, origin, {age, size}) {
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(25000);
  // 광야까지 마친 원정 저장을 심고 성막부터 (4-117과 같다). 사진은 성막 풍경에서 셔터로 찍는다.
  await p.goto(origin + '/index.html');
  await p.evaluate(({ids, age}) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    const road = {done:{sea:true, desert:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}, desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
    const t = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
  }, {ids:TEN, age});
  await p.goto(origin + '/index.html#road-tent');
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await R.tabernacle(p);
  await R.button(p, R.words(age).ready).tap();
  await p.locator('#rv-title').filter({hasText:'시간 나침반 조립'}).waitFor();
  await R.assemble(p);
  await p.locator('#rv-title').filter({hasText:'가져갈 사진 한 장'}).waitFor();
  await R.button(p, '사진 찍고 ' + (age === 0 ? '연구실로 돌아가기' : '귀환하기')).tap();
  await p.locator('#rv-title').filter({hasText:'최현 박사의 연구실'}).waitFor();
  await p.waitForTimeout(700);
  const position = await p.evaluate(() => {
    const xy = BO.app2d.state.exodusTrail.tentRecord.trip.photo.xy;
    return Math.min(2, Math.floor(xy[1] * 3 / 100)) * 3 + Math.min(2, Math.floor(xy[0] * 3 / 100));
  });
  return {context, p, errors, position};
}

const hintOf = (i, position) => FRIENDS[i] + ' · ' + ['두 사진의 가장자리와 닮은 곳을 찾아보자.',
  '사진을 찍을 때 렌즈는 ' + ROWS[Math.floor(position / 3)] + ' 줄을 향했어.',
  '수첩에 그려 둔 건 ' + COLUMNS[position % 3] + ' 세로줄이야.'][i];

// 연구실을 연 그때: 맨 위, 친구 셋은 창 안. 가로 화면 (wide)이면 아홉 칸과 도움 글은 창 아래 밖 (이 시험의 전제).
async function landing(p, name, wide) {
  assert.equal(await scrollOf(p), 0, name + ': 연구실은 맨 위에서 연다');
  for (let i = 0; i < 3; i++) assert((await inside(p, '.rv-helper:nth-child(' + (i + 1) + ')')).seen, name + ': 친구 ' + FRIENDS[i] + ' 단추가 창 안');
  if (wide) {
    const board = await inside(p, '.rv-lab .rv-frame');
    assert.equal(board.seen, false, name + ': 연 그때 아홉 칸은 창 밖 (이 시험의 전제) ' + JSON.stringify(board));
    assert.equal(await cellsInside(p), 0, name + ': 연 그때 창 안의 칸 0 (이 시험의 전제)');
  }
}

// 친구를 누른 그때: 그 친구의 도움 글 그대로, 도움 글과 아홉 칸이 창 안 (both) 또는 아홉 칸만 먼저 창 안 (board), 금빛 칸 없음.
async function afterHelper(p, name, i, position, expect) {
  assert.equal(await p.locator('.rv-feedback').innerText(), hintOf(i, position), name + ': ' + FRIENDS[i] + '의 도움 글 그대로');
  assert.equal(await helperOf(p, i).getAttribute('aria-pressed'), 'true', name + ': 누른 친구');
  const note = await inside(p, '.rv-feedback'), board = await inside(p, '.rv-lab .rv-frame');
  assert(board.seen, name + ': 친구를 누른 그때 아홉 칸이 다 창 안 (고침 124) ' + JSON.stringify(board));
  assert.equal(await cellsInside(p), 9, name + ': 창 안의 칸 9');
  if (expect === 'both') assert(note.seen, name + ': 친구를 누른 그때 도움 글이 창 안 (고침 124) ' + JSON.stringify(note));
  else assert.equal(note.seen, false, name + ': 낮은 창에서는 아홉 칸이 먼저 (도움 글은 다 들어가지 않는다) ' + JSON.stringify(note));
  assert.equal(await p.locator('.rv-cell[data-todo]').count(), 0, name + ': 맞는 칸은 알리지 않는다 (금빛 칸 없음)');
  return {note, board};
}

// 빗나간 칸: 아홉 칸은 움직이지 않는다 (3차 return-photo '오답 뒤 고정').
async function miss(p, name, cell) {
  const before = await boardBox(p), kept = await scrollOf(p);
  await tapCenter(p, p.locator('.rv-cell').nth(cell));
  await p.waitForTimeout(400);
  assert.deepEqual(await boardBox(p), before, name + ': 빗나간 뒤 아홉 칸 그대로');
  assert.equal(await scrollOf(p), kept, name + ': 빗나간 뒤 창 그대로');
  assert.match(await p.locator('.rv-feedback').innerText(), /풍경은 어떨까\?$/, name + ': 빗나간 칸의 방향 도움 글 그대로');
}

async function eight844(browser, origin, lines) {
  const name = '8~10세 844×340 (221판)';
  const {context, p, errors, position} = await openLab(browser, origin, {age:0, size:{width:844, height:340}});
  await landing(p, name, true);
  await tapCenter(p, helperOf(p, 0));
  await p.waitForTimeout(500);
  const {note, board} = await afterHelper(p, name, 0, position, 'both');
  await p.screenshot({path:path.join(out, 't0-844x340-친구누른뒤.jpg'), quality:86});
  const wrong = [(position + 3) % 9, (position + 6) % 9];
  await miss(p, name, wrong[0]);
  await miss(p, name, wrong[1]);
  const gold = await inside(p, '.rv-cell[data-todo]');
  assert(gold && gold.seen, name + ': 두 번 빗나간 뒤 맞는 칸이 금빛 테로 창 안 (고침 121) ' + JSON.stringify(gold));
  await tapCenter(p, p.locator('.rv-cell').nth(position));
  await p.waitForTimeout(500);
  const give = await inside(p, '.rv-primary');
  assert(give.seen && give.gold, name + ': 맞는 칸 뒤 금빛 건네기 창 안 ' + JSON.stringify(give));
  await tapCenter(p, p.locator('.rv-primary'));
  await p.waitForTimeout(600);
  const book = await inside(p, '.rv-primary');
  assert(book.seen && book.gold, name + ': 건넨 뒤 금빛 수첩 단추 창 안 (고침 39) ' + JSON.stringify(book));
  assert.equal(await p.locator('.rv-primary').innerText(), '수첩에 남은 사진 보기', name + ': 수첩 단추 글 그대로');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 손가락으로 최온 → 도움 글 (' + note.top + '~' + note.bottom + ')·아홉 칸 (' + board.top + '~' + board.bottom + ') 창 ' + board.window.join('~') + ' 안, 금빛 칸 없음, 두 번 빗나가도 칸 그대로 → 금빛 칸, 건넨 뒤 금빛 수첩 단추 창 안');
}

async function eleven844(browser, origin, lines) {
  const name = '11~13세 844×390 (222판)';
  const {context, p, errors, position} = await openLab(browser, origin, {age:1, size:{width:844, height:390}});
  await landing(p, name, true);
  // 키보드로 최온을 누르면 도움 글만 바뀌고 창은 그대로.
  const kept = await keyPress(p, helperOf(p, 0), 'rv-helper', name, '친구 단추');
  assert.equal(await scrollOf(p), kept, name + ': 키보드로 친구를 누르면 창 그대로');
  assert.equal(await p.locator('.rv-feedback').innerText(), hintOf(0, position), name + ': 키보드로 누른 친구의 도움 글');
  assert.equal((await inside(p, '.rv-lab .rv-frame')).seen, false, name + ': 키보드로 누른 뒤에도 아홉 칸은 창 밖 (손가락 시험의 전제)');
  // 손가락으로 휴를 누른다.
  await tapCenter(p, helperOf(p, 1));
  await p.waitForTimeout(500);
  const {note, board} = await afterHelper(p, name, 1, position, 'both');
  await p.screenshot({path:path.join(out, 't1-844x390-휴누른뒤.jpg'), quality:86});
  await miss(p, name, (position + 3) % 9);
  await tapCenter(p, p.locator('.rv-cell').nth(position));
  await p.waitForTimeout(500);
  const give = await inside(p, '.rv-primary');
  assert(give.seen, name + ': 맞는 칸 뒤 건네기 창 안 (고침 95) ' + JSON.stringify(give));
  assert.equal(give.gold, false, name + ': 11세 이상 건네기는 원래 색');
  await tapCenter(p, p.locator('.rv-primary'));
  await p.locator('.rv-signed').waitFor();
  await p.waitForTimeout(600);
  // 11세 이상은 건넨 뒤 창이 맨 위 (4-44·4-86·고침 95 시험이 정해 둔 대로). 고침 124는 이것을 바꾸지 않는다.
  assert.equal(await scrollOf(p), 0, name + ': 손가락으로 건넨 그때 11세 이상 창은 맨 위 그대로');
  const book = await inside(p, '.rv-primary');
  assert.equal(book.gold, false, name + ': 수첩 단추는 원래 색 (금빛 아님)');
  assert.equal(book.todo, false, name + ': 할 일 표시 없음');
  assert.equal(await p.locator('.rv-primary').innerText(), '수첩에 남은 사진 보기', name + ': 수첩 단추 글 그대로');
  await p.screenshot({path:path.join(out, 't1-844x390-건넨뒤.jpg'), quality:86});
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 키보드로 친구를 누르면 창 그대로, 손가락으로 휴 → 도움 글 (' + note.top + '~' + note.bottom + ')·아홉 칸 (' + board.top + '~' + board.bottom + ') 창 안, 빗나가도 칸 그대로, 건넨 뒤 창 맨 위 그대로 (수첩 단추 원래 색)');
}

async function fourteen568(browser, origin, lines) {
  const name = '14~19세 568×320 (마우스)';
  const {context, p, errors, position} = await openLab(browser, origin, {age:2, size:{width:568, height:320}});
  await landing(p, name, true);
  await clickCenter(p, helperOf(p, 2));
  await p.waitForTimeout(500);
  const {note, board} = await afterHelper(p, name, 2, position, 'both');
  await clickCenter(p, p.locator('.rv-cell').nth(position));
  await p.waitForTimeout(500);
  assert((await inside(p, '.rv-primary')).seen, name + ': 맞는 칸 뒤 건네기 창 안 (고침 95)');
  // 키보드로 건네면 창은 맨 위 그대로 (제목에 초점), 수첩 단추는 창 아래.
  await keyPress(p, p.locator('.rv-primary'), 'rv-primary', name, '건네기 단추');
  await p.locator('.rv-signed').waitFor();
  assert.equal(await scrollOf(p), 0, name + ': 키보드로 건네면 창은 맨 위 그대로');
  const book = await inside(p, '.rv-primary');
  assert.equal(book.seen, false, name + ': 키보드로 건넨 뒤 수첩 단추는 창 아래 그대로 ' + JSON.stringify(book));
  assert.equal(await p.locator('.rv-primary').innerText(), '수첩에 남은 사진 보기', name + ': 수첩 단추 글 그대로');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 마우스로 온우 → 도움 글 (' + note.top + '~' + note.bottom + ')·아홉 칸 (' + board.top + '~' + board.bottom + ') 창 ' + board.window.join('~') + ' 안, 키보드로 건네면 창 맨 위 그대로');
}

async function eight568(browser, origin, lines) {
  const name = '8~10세 568×320 (224판)';
  const {context, p, errors, position} = await openLab(browser, origin, {age:0, size:{width:568, height:320}});
  await landing(p, name, true);
  await tapCenter(p, helperOf(p, 1));
  await p.waitForTimeout(500);
  const {note, board} = await afterHelper(p, name, 1, position, 'both');
  await p.screenshot({path:path.join(out, 't0-568x320-휴누른뒤.jpg'), quality:86});
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 손가락으로 휴 → 도움 글 (' + note.top + '~' + note.bottom + ')·아홉 칸 (' + board.top + '~' + board.bottom + ') 창 ' + board.window.join('~') + ' 안');
}

async function elevenLow(browser, origin, lines) {
  const name = '11~13세 844×300 (낮은 가로 창)';
  const {context, p, errors, position} = await openLab(browser, origin, {age:1, size:{width:844, height:300}});
  await landing(p, name, true);
  await tapCenter(p, helperOf(p, 2));
  await p.waitForTimeout(500);
  const {note, board} = await afterHelper(p, name, 2, position, 'board');
  assert(note.top < board.window[1], name + ': 도움 글은 창 아래 끝에 걸쳐 시작한다 ' + JSON.stringify(note));
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 손가락으로 온우 → 아홉 칸 (' + board.top + '~' + board.bottom + ') 창 ' + board.window.join('~') + ' 안이 먼저, 도움 글은 ' + note.top + '부터');
}

async function elevenPortrait(browser, origin, lines) {
  const name = '11~13세 390×844 세로';
  const {context, p, errors, position} = await openLab(browser, origin, {age:1, size:{width:390, height:844}});
  await landing(p, name, false);
  assert((await inside(p, '.rv-lab .rv-frame')).seen, name + ': 세로에서는 연 그때 아홉 칸이 창 안');
  await tapCenter(p, helperOf(p, 1));
  await p.waitForTimeout(500);
  assert.equal(await scrollOf(p), 0, name + ': 다 보이니 친구를 눌러도 창 그대로');
  await afterHelper(p, name, 1, position, 'both');
  await tapCenter(p, p.locator('.rv-cell').nth(position));
  await p.waitForTimeout(500);
  await tapCenter(p, p.locator('.rv-primary'));
  await p.locator('.rv-signed').waitFor();
  await p.waitForTimeout(600);
  assert.equal(await scrollOf(p), 0, name + ': 손가락으로 건넨 그때 11세 이상 창은 맨 위 그대로');
  assert.equal((await inside(p, '.rv-primary')).gold, false, name + ': 수첩 단추는 원래 색');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 친구를 눌러도 창 그대로 (다 보임), 건넨 뒤 창 맨 위 그대로');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    await eight844(browser, origin, lines);
    await eleven844(browser, origin, lines);
    await fourteen568(browser, origin, lines);
    await eight568(browser, origin, lines);
    await elevenLow(browser, origin, lines);
    await elevenPortrait(browser, origin, lines);
  } finally { await browser.close(); }
  for (const line of lines) console.log(line);
  console.log("연구실 '촬영 위치 짚기' 가로 화면: 친구를 손가락·마우스로 누른 그때 도움 글·아홉 칸이 창 안 (고침 124) · " + lines.length + '경우 · no errors');
})().catch(e => { console.error('FAIL', e.stack || e); process.exit(1); });
