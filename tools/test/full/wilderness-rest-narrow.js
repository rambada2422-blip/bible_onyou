// 크리스마스 최종판 (12-20, 고침 126) · 원정 광야 마라 (11세 이상): 볕길로 와서 지친 세 친구가 그늘막에 닿은 그때,
// 그늘막 표시나 친구를 다시 누른 그때, 원정 화면에 나갔다가 이어 하기로 다시 그린 화면에서 '그늘막에서 쉬어 가기'가 보이는 칸 안에 있다.
// 아이 흉내 228판 (14~19세, 세로 280×520, 첫 화면부터)에서 찾음: 마라에서 관찰경을 오래 본 뒤 '그늘막' 표시를 눌러 그늘막에 닿았는데,
// 그때 나타난 '그늘막에서 쉬어 가기'가 그림·관찰경·지친 이야기 글 아래라 보이는 칸 아래 밖이었다 (522~566px, 칸 88~520px).
// 이미 선 자리라 표시를 다시 눌러도 (89.8~94.4초에 네 번) 아무 일이 없었고, 봇은 원정 화면으로 나가 마라를 하지 않은 채 홍해 쪽으로 갔다.
// 새 문구 없음. 화면이 그 단추까지 내려갈 뿐이고, 이미 보이면 옮기지 않는다. 금빛과 테는 고침 80대로 둔다
// (쉬어 가야 하는 동안 금빛은 최온 단추, 테는 그늘막 표시 — wilderness-away-hint.js 3번). 8~10세는 고침 114가 이미 올린다.
// 1) 14~19세 280×520: '그늘막' → 칸 안 → 맨 위로 올리고 표시를 다시 누름 → 칸 안·안내 글 그대로 → 원정 화면에 나갔다가 이어 하기 → 칸 안 → 쉬어 감.
// 2) 11~13세 280×520: 키보드로 표시를 골라 Enter → 칸 안. 맨 위로 올린 뒤 표시를 다시 누름 → 칸 안. 쉬어 가면 '물가의 좁은 홈'.
// 3) 11~13세 가로 568×320: 그늘막에 닿은 그때 칸 안 (고치기 전에는 칸 아래 밖 554~598px, 칸 44~320px). 친구 단추 줄을 상자 맨 위에 둔 채
//    최온을 부름 → 칸 안 (고치기 전에는 칸 위 밖).
// 4) 8~10세 280×520: 그늘막에 닿은 그때 칸 안 (고침 114, 전과 같음).
// 5) 11~13세 390×844: 이미 칸 안이라 화면을 옮기지 않음 (전과 같음).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/wilderness-rest-narrow');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const REST = '그늘막에서 쉬어 가기';

async function page(browser, size) {
  const ctx = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  return {ctx, p, errors};
}

// 단추가 광야 화면의 스크롤 상자(.wf-scroll) 보이는 칸 안에 다 들어 있고, 가운데를 누르면 그 단추가 잡히는지
function place(p, label) {
  return p.evaluate(label => {
    const sc = document.querySelector('.wf-scroll');
    const v = sc.getBoundingClientRect(), top = Math.max(v.top, 0), bottom = Math.min(v.bottom, innerHeight);
    const b = [...document.querySelectorAll('button')].find(e => e.textContent.trim() === label && !e.hidden && e.getClientRects().length);
    if (!b) return {found:false, scroll:Math.round(sc.scrollTop)};
    const r = b.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {found:true, inside:r.top >= top - 0.5 && r.bottom <= bottom + 0.5, shown:!!hit && b.contains(hit),
      at:Math.round(r.top) + '~' + Math.round(r.bottom), box:Math.round(top) + '~' + Math.round(bottom), scroll:Math.round(sc.scrollTop)};
  }, label);
}

const stop = p => p.evaluate(() => { const w = BO.app2d.state.wilderness; const s = w.stops[w.index]; return {id:BO.wildField.stages[w.index].id, phase:s.phase, pos:s.pos, rested:!!s.rested}; });
const status = p => p.evaluate(() => (document.querySelector('.wf-status')?.textContent || '').trim());
const marks = p => p.evaluate(() => ({glow:[...document.querySelectorAll('.wf-glow')].map(e => e.textContent.trim()), ring:[...document.querySelectorAll('.wf-ring')].map(e => e.textContent.trim())}));
const toTop = p => p.evaluate(() => { document.querySelector('.wf-scroll').scrollTop = 0; scrollTo(0, 0); });

async function seedTour(p, origin, tier) {
  await p.goto(origin + '/index.html');
  await p.getByRole('button', {name:'탐험 시작', exact:true}).first().tap();
  await p.getByRole('heading', {name:'몇 살 탐험대인가요?'}).waitFor();
  await p.locator('.tier').nth(tier).tap(); await p.waitForTimeout(200);
  await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
  await p.locator('#campaign-open').waitFor({state:'attached'});
  // 열 가지 재앙과 홍해를 마친 원정 저장 (후반 원정 수르 광야 앞)
  await p.evaluate(({ids, tier}) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    const sea = {route:'shelf', light:true, traveler:true, back:0, slips:0};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier, sound:false, slots:{[tier]:{done, note:{}, at:'passover', departed:true, road:{done:{sea:true}, note:{}, marks:{sea}}}}}));
  }, {ids:TEN, tier});
  await p.goto(origin + '/index.html'); await p.waitForTimeout(800);
  if (!(await p.locator('#campaign-open').isVisible().catch(() => false))) await p.locator('#title-more > summary').tap().catch(() => {});
  await p.locator('#campaign-open').tap(); await p.waitForTimeout(800);
}

// 원정 화면에서 광야로: 수르 광야 길을 금빛대로 걸어 마라의 물가까지 (볕길로 곧장 와서 물이 바닥난 세 친구), 또는 '이어 하기 · 광야'로 다시 들어감
async function enterDesert(p, name) {
  const tapText = async t => { const b = p.getByRole('button', {name:t, exact:true}).filter({visible:true}).first(); await b.scrollIntoViewIfNeeded(); await b.tap(); await p.waitForTimeout(450); };
  for (let k = 0, idle = 0; k < 40; k++) {
    if (await p.locator('.wf-screen').count()) return;
    const labels = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.getClientRects().length && !b.disabled).map(b => b.textContent.trim()));
    const want = ['마라의 물가로', '물가에 닿기', '이어 걷기', '길 살피기', '수르 광야로 들어서기'].find(t => labels.includes(t)) || labels.find(t => /^이어 하기 · 광야/.test(t));
    if (!want) { assert(++idle <= 12, name + ': 수르 광야 길에서 누를 단추 없음 · ' + labels.slice(0, 8).join('|')); await p.waitForTimeout(700); continue; }
    idle = 0; await tapText(want);
  }
  assert.fail(name + ': 광야 답사 화면이 열리지 않음');
}

// 손가락으로 보이는 그대로 누른다 (화면을 먼저 옮기지 않음)
async function touch(p, loc) {
  const b = await loc.boundingBox();
  assert(b, '누를 곳이 없음');
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(700);
}

async function arrive(browser, origin, plan) {
  const {name, size, tier} = plan;
  const {ctx, p, errors} = await page(browser, size);
  await seedTour(p, origin, tier);
  await enterDesert(p, name);
  await p.locator('.wf-screen').first().waitFor(); await p.waitForTimeout(600);
  const first = await stop(p);
  assert.deepEqual([first.id, first.phase, first.pos, first.rested], ['marah', 0, 1, false], name + ': 지쳐서 마라에 닿음 (진영 끝 그늘막 곁)');
  const pin = p.locator('.wf-pin');
  assert.equal((await pin.textContent()).trim(), '그늘막', name + ': 먼저 그늘막');
  assert.equal((await place(p, REST)).found, false, name + ': 그늘막에 닿기 전에는 쉬어 가기 단추 없음');
  return {ctx, p, errors, pin};
}

async function restAt(p, name, what) {
  const rest = await place(p, REST);
  assert(rest.found, name + ': ' + what + ' 쉬어 가기 단추');
  assert(rest.inside && rest.shown, name + ': ' + what + ' \'' + REST + '\'가 보이는 칸 안 ' + JSON.stringify(rest));
  return rest;
}

async function finishRest(p, name, ctx, errors) {
  await p.getByRole('button', {name:REST, exact:true}).tap(); await p.waitForTimeout(600);
  const s = await stop(p);
  assert(s.rested, name + ': 그늘막에서 쉼');
  assert.equal((await p.locator('.wf-pin').textContent()).trim(), '물가의 좁은 홈', name + ': 쉰 뒤 다음 자리는 물가의 좁은 홈');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close();
}

// 1) 14~19세 280×520: 228판과 같은 화면
async function older(browser, origin, plan) {
  const {name} = plan;
  const {ctx, p, errors, pin} = await arrive(browser, origin, plan);
  const seen = [];
  await touch(p, pin);
  assert.equal((await stop(p)).pos, 0, name + ': 그늘막으로 걸음');
  seen.push('닿은 그때 ' + (await restAt(p, name, '그늘막에 닿은 그때')).at);
  if (plan.shots) await p.screenshot({path:path.join(out, 'rest-' + plan.key + '-arrive.jpg'), quality:86});
  // 그림을 다시 보려고 맨 위로 올린 뒤 표시를 한 번 더 누른다 (이미 선 자리)
  await toTop(p); await p.waitForTimeout(300);
  assert.equal((await place(p, REST)).inside, false, name + ': 맨 위로 올리면 쉬어 가기 단추는 칸 밖 (이 크기에서 가려지는 그 단추)');
  const said = await status(p), lit = await marks(p);
  await touch(p, pin);
  assert.equal((await stop(p)).pos, 0, name + ': 이미 선 자리라 걷지 않음');
  seen.push('표시 다시 ' + (await restAt(p, name, '표시를 다시 누른 그때')).at);
  assert.equal(await status(p), said, name + ': 안내 글 그대로 (새 문구 없음)');
  assert.deepEqual(await marks(p), lit, name + ': 금빛·테 그대로 (고침 80대로)');
  // 원정 화면으로 나갔다가 이어 하기 → 같은 자리에 선 채 다시 그린 화면 (맨 위에서 열림)
  await toTop(p);
  await p.getByRole('button', {name:'원정 화면', exact:true}).tap(); await p.waitForTimeout(700);
  assert.equal(await p.locator('.wf-screen').count(), 0, name + ': 원정 화면으로 나감');
  await enterDesert(p, name);
  await p.locator('.wf-screen').first().waitFor(); await p.waitForTimeout(700);
  const back = await stop(p);
  assert.deepEqual([back.id, back.phase, back.pos, back.rested], ['marah', 0, 0, false], name + ': 다시 들어온 마라 그늘막');
  seen.push('다시 들어옴 ' + (await restAt(p, name, '다시 들어온 그때')).at);
  if (plan.shots) await p.screenshot({path:path.join(out, 'rest-' + plan.key + '-reenter.jpg'), quality:86});
  await finishRest(p, name, ctx, errors);
  console.log(name + ' 통과 · ' + seen.join(' / '));
}

// 2) 11~13세 280×520: 키보드로 표시를 골라 Enter
async function keys(browser, origin, plan) {
  const {name} = plan;
  const {ctx, p, errors, pin} = await arrive(browser, origin, plan);
  const seen = [];
  await pin.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
  assert.equal((await stop(p)).pos, 0, name + ': Enter로 그늘막에 감');
  seen.push('Enter ' + (await restAt(p, name, 'Enter로 닿은 그때')).at);
  await toTop(p); await p.waitForTimeout(300);
  assert.equal((await place(p, REST)).inside, false, name + ': 맨 위로 올리면 쉬어 가기 단추는 칸 밖');
  await touch(p, pin);
  seen.push('표시 다시 ' + (await restAt(p, name, '표시를 다시 누른 그때')).at);
  await finishRest(p, name, ctx, errors);
  console.log(name + ' 통과 · ' + seen.join(' / '));
}

// 3) 11~13세 가로: 그늘막에 닿은 그때 칸 안, 친구 단추 줄을 상자 맨 위에 둔 채 최온을 부른다 (쉬기 전이라 장비 창은 열리지 않는다)
async function call(browser, origin, plan) {
  const {name} = plan;
  const {ctx, p, errors, pin} = await arrive(browser, origin, plan);
  await touch(p, pin);
  assert.equal((await stop(p)).pos, 0, name + ': 그늘막으로 걸음');
  await restAt(p, name, '그늘막에 닿은 그때');
  const role = p.locator('.wf-role', {hasText:'최온'});
  await role.evaluate(e => e.scrollIntoView({block:'start'})); await p.waitForTimeout(300);
  const hidden = await place(p, REST);
  assert.equal(hidden.inside, false, name + ': 친구 줄을 맨 위에 두면 쉬어 가기 단추는 칸 위 밖 ' + JSON.stringify(hidden));
  await touch(p, role);
  assert.equal(await p.locator('.wf-tool:not([hidden])').count(), 0, name + ': 쉬기 전이라 장비 창은 열리지 않음');
  const rest = await restAt(p, name, '최온을 부른 그때');
  await finishRest(p, name, ctx, errors);
  console.log(name + ' 통과 · 부르기 전 ' + hidden.at + ' → 부른 뒤 ' + rest.at + ' (칸 ' + rest.box + ')');
}

// 4)·5) 그늘막에 닿은 그때 칸 안. still이면 이미 보여 화면을 옮기지 않는다.
async function plain(browser, origin, plan) {
  const {name} = plan;
  const {ctx, p, errors, pin} = await arrive(browser, origin, plan);
  if (plan.tier === 0) {
    await pin.tap(); await p.waitForTimeout(700);
  } else await touch(p, pin);
  assert.equal((await stop(p)).pos, 0, name + ': 그늘막으로 걸음');
  const rest = await restAt(p, name, '그늘막에 닿은 그때');
  if (plan.still) assert.equal(rest.scroll, 0, name + ': 이미 칸 안이라 화면을 옮기지 않음');
  await finishRest(p, name, ctx, errors);
  console.log(name + ' 통과 · 쉬어 가기 ' + rest.at + ' (칸 ' + rest.box + ', 스크롤 ' + rest.scroll + ')');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await older(browser, origin, {name:'14~19세 원정 마라 세로 280×520', key:'280x520', tier:2, size:{width:280, height:520}, shots:true});
    await keys(browser, origin, {name:'11~13세 원정 마라 세로 280×520 키보드', tier:1, size:{width:280, height:520}});
    await call(browser, origin, {name:'11~13세 원정 마라 가로 568×320 최온 부르기', tier:1, size:{width:568, height:320}});
    await plain(browser, origin, {name:'8~10세 원정 마라 세로 280×520', tier:0, size:{width:280, height:520}});
    await plain(browser, origin, {name:'11~13세 원정 마라 세로 390×844', tier:1, size:{width:390, height:844}, still:true});
  } finally { await browser.close(); }
  console.log('광야 마라 그늘막에 닿은 그때·표시와 친구를 다시 누른 그때·다시 들어온 그때 \'그늘막에서 쉬어 가기\'가 보이는 칸 안 (고침 126, 280×520 세 나이·키보드·가로 568×320, 이미 보이면 그대로) · 5판 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
