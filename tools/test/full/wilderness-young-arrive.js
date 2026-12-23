// 크리스마스 최종판 (12-19, 고침 114) · 광야 답사 (8~10세): 그림의 표시를 눌러 자리에 닿은 그때, 할 일 단추가 보이는 칸 안에 있다.
// 아이 흉내 148판 다섯째 (8~10세, 가로 844×340, 원정 광야)에서 찾음: 마라에서 '그늘막'을 눌러 쉬고 '물가의 좁은 홈'을 눌러 자리에 닿았는데,
// 할 일 단추 '접사 렌즈로 살펴보기'가 보이는 칸 아래 (432~476px, 칸 아래 끝 340px)에 있었다. 봇에게 보이는 단추는 위 메뉴뿐이라
// '원정 화면'으로 나갔다가 '이어 하기'로 다시 들어왔지만 같은 화면이었고 (세 번), 결국 마라를 하지 못하고 다른 곳으로 갔다.
// 고치기 전 측정 (원정 길 그대로 걸어 네 곳, 11 크기): 44경우 가운데 23경우 가려짐 — 가로 844×340·800×360·740×360·667×375·568×320은
// 네 곳 모두, 844×390은 마라, 926×428 마라는 반쯤, 세로 375×553 마라. 740×360·667×375에서는 그늘막에 닿은 그때 '그늘막에서 쉬어 가기'도 칸 밖.
// 새 문구 없음. 화면이 할 일 단추까지 내려갈 뿐이고, 이미 보이면 옮기지 않는다. 11세 이상은 고치지 않았다 (고침 78: 선 자리 표시를 누르면 할 일로).
// 1) 원정 길 844×340: '그늘막' → '그늘막에서 쉬어 가기'가 칸 안 → 쉬고 '물가의 좁은 홈' → '접사 렌즈로 살펴보기'가 칸 안 (위 띠에도 가리지 않음).
// 2) 같은 판에서 '원정 화면'으로 나갔다가 '이어 하기 · 광야'로 다시 들어와도 '접사 렌즈로 살펴보기'가 칸 안.
// 3) 그 단추로 마라를 마치고 엘림: '종려 그늘' → '접사 렌즈로 살펴보기'가 칸 안 (고치기 전에는 반쯤 밖).
// 4) 원정 길 667×375: '그늘막에서 쉬어 가기'와 '접사 렌즈로 살펴보기'가 칸 안 (고치기 전에는 둘 다 밖).
// 5) 휴로 다시 하는 마라 (바로 들어감, 844×340): '물가의 좁은 홈' → 눈금 밀대와 '장비 고정'이 칸 안.
// 6) 온우로 다시 하는 만나 (바로 들어감, 740×360): '그릇 관찰대' → 그림 속 찾을 표시 '⌖'가 칸 안 (고치기 전에는 칸 밖).
// 7) 세로 390×844 원정 길: 이미 보이므로 화면을 옮기지 않는다 (전과 같음).
// 다른 친구로 다시 하는 판의 측정 (바로 들어간 네 곳, 844×340·740×360·667×375·568×320·390×844): 휴의 '장비 고정'은 가로 16경우 모두,
// 온우의 찾을 표시는 10경우가 칸 밖이거나 반쯤 밖이었다 (고친 뒤 0).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/wilderness-young-arrive');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function page(browser, size) {
  const ctx = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  return {ctx, p, errors};
}

// 단추가 광야 화면의 스크롤 상자(.wf-scroll) 보이는 칸 안에 다 들어 있고, 가운데를 누르면 그 단추가 잡히는지
function place(p, label, selector) {
  return p.evaluate(({label, selector}) => {
    const sc = document.querySelector('.wf-scroll');
    const v = sc.getBoundingClientRect(), top = Math.max(v.top, 0), bottom = Math.min(v.bottom, innerHeight);
    const pool = selector ? [...document.querySelectorAll(selector)] : [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === label);
    const b = pool.find(e => !e.hidden && e.getClientRects().length);
    if (!b) return {found:false, scroll:Math.round(sc.scrollTop)};
    const r = b.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {found:true, inside:r.top >= top - 0.5 && r.bottom <= bottom + 0.5, shown:!!hit && b.contains(hit),
      at:Math.round(r.top) + '~' + Math.round(r.bottom), box:Math.round(top) + '~' + Math.round(bottom), scroll:Math.round(sc.scrollTop)};
  }, {label, selector});
}

const stop = p => p.evaluate(() => { const w = BO.app2d.state.wilderness; const s = w.stops[w.index]; return {id:BO.wildField.stages[w.index].id, phase:s.phase, pos:s.pos}; });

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

// 원정 화면에서 광야로: 수르 광야 길을 금빛대로 걸어 마라의 물가까지 (또는 '이어 하기 · 광야'로 다시 들어감)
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

async function tapPin(p, name, label) {
  const pin = p.locator('.wf-pin');
  assert.equal((await pin.textContent()).trim(), label, name + ': 그림의 표시');
  await pin.tap(); await p.waitForTimeout(600);
}

async function tour(browser, origin, plan) {
  const {name, size} = plan;
  const {ctx, p, errors} = await page(browser, size);
  await seedTour(p, origin, 0);
  await enterDesert(p, name);
  await p.locator('.wf-screen').first().waitFor();
  assert.equal((await stop(p)).id, 'marah', name + ': 마라');
  const still = [];
  // 그늘막에 닿은 그때 '그늘막에서 쉬어 가기'
  await tapPin(p, name, '그늘막');
  const rest = await place(p, '그늘막에서 쉬어 가기');
  assert(rest.found, name + ': 그늘막에 닿으면 쉬어 가기 단추');
  assert(rest.inside && rest.shown, name + ': 그늘막에 닿은 그때 \'그늘막에서 쉬어 가기\'가 보이는 칸 안 ' + JSON.stringify(rest));
  still.push(rest.scroll);
  await p.getByRole('button', {name:'그늘막에서 쉬어 가기', exact:true}).tap(); await p.waitForTimeout(600);
  // 물가의 좁은 홈에 닿은 그때 '접사 렌즈로 살펴보기'
  await tapPin(p, name, '물가의 좁은 홈');
  const s1 = await stop(p);
  assert.equal(s1.phase, 0, name + ': 아직 최온의 일');
  const lens = await place(p, '', '.wf-tool .wf-primary');
  assert(lens.found, name + ': 자리에 닿으면 장비 창의 할 일 단추');
  assert(lens.inside && lens.shown, name + ': 자리에 닿은 그때 \'접사 렌즈로 살펴보기\'가 보이는 칸 안 ' + JSON.stringify(lens));
  still.push(lens.scroll);
  if (plan.shots) await p.screenshot({path:path.join(out, 'young-arrive-' + plan.key + '.jpg'), quality:86});
  if (plan.still) assert.deepEqual(still, [0, 0], name + ': 이미 화면 안이라 화면을 옮기지 않음');
  if (plan.reenter) {
    // 원정 화면에 나갔다가 이어 하기 → 같은 자리에 선 채 다시 그린 화면에서도 할 일 단추가 칸 안
    await p.getByRole('button', {name:'원정 화면', exact:true}).tap(); await p.waitForTimeout(700);
    assert.equal(await p.locator('.wf-screen').count(), 0, name + ': 원정 화면으로 나감');
    await enterDesert(p, name);
    await p.locator('.wf-screen').first().waitFor(); await p.waitForTimeout(500);
    const back = await stop(p);
    assert.deepEqual([back.id, back.phase], ['marah', 0], name + ': 다시 들어온 마라');
    const again = await place(p, '', '.wf-tool .wf-primary');
    assert(again.found && again.inside && again.shown, name + ': 다시 들어온 그때 \'접사 렌즈로 살펴보기\'가 보이는 칸 안 ' + JSON.stringify(again));
  }
  if (plan.elim) {
    await p.locator('.wf-tool .wf-primary').tap(); await p.waitForTimeout(700);
    assert.equal((await stop(p)).phase, 3, name + ': 마라를 마침');
    await p.getByRole('button', {name:'엘림의 샘 답사하기', exact:true}).tap(); await p.waitForTimeout(700);
    assert.equal((await stop(p)).id, 'elim', name + ': 엘림');
    await tapPin(p, name, '종려 그늘');
    const elim = await place(p, '', '.wf-tool .wf-primary');
    assert(elim.found && elim.inside && elim.shown, name + ': 엘림 \'종려 그늘\'에 닿은 그때 \'접사 렌즈로 살펴보기\'가 보이는 칸 안 ' + JSON.stringify(elim));
    await p.locator('.wf-tool .wf-primary').tap(); await p.waitForTimeout(700);
    assert.equal((await stop(p)).phase, 3, name + ': 엘림을 마침');
  }
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close();
  console.log(name + ' 통과 · 쉬어 가기 ' + rest.at + ' / 접사 렌즈 ' + lens.at + ' (칸 ' + lens.box + ')');
}

// 다른 친구로 다시 하는 판 (탐험 지도에서 바로 들어감): 휴는 눈금 밀대와 '장비 고정', 온우는 그림 속 찾을 표시
async function replay(browser, origin, plan) {
  const {name, size, stage, role, pinLabel} = plan;
  const {ctx, p, errors} = await page(browser, size);
  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(0).tap();
  await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
  const open = async () => { await p.goto('about:blank'); await p.goto(origin + '/index.html#' + stage); await p.locator('.wf-pin').first().waitFor({state:'attached'}); };
  await open();
  // '다른 친구로 다시 하기'에서 그 친구를 고른 것과 같은 저장
  await p.evaluate(({stage, role}) => { const w = BO.app2d.state.wilderness, i = BO.wildField.stages.findIndex(s => s.id === stage); w.stops[i] = Object.assign(w.stops[i] || {}, {role}); BO.app2d.save(); }, {stage, role});
  await open();
  assert.equal((await stop(p)).phase, role, name + ': 맡은 친구의 일부터');
  await tapPin(p, name, pinLabel);
  const seen = [];
  if (role === 1) {
    const dial = await place(p, '', '.wf-tool .wf-adjust input[type=range]');
    const fix = await place(p, '장비 고정');
    assert(dial.found && dial.inside && dial.shown, name + ': 자리에 닿은 그때 눈금 밀대가 보이는 칸 안 ' + JSON.stringify(dial));
    assert(fix.found && fix.inside && fix.shown, name + ': 자리에 닿은 그때 \'장비 고정\'이 보이는 칸 안 ' + JSON.stringify(fix));
    seen.push('밀대 ' + dial.at, '장비 고정 ' + fix.at + ' (칸 ' + fix.box + ')');
  } else {
    const mark = await place(p, '', '.wf-landmark');
    assert(mark.found && mark.inside && mark.shown, name + ': 자리에 닿은 그때 그림 속 찾을 표시가 보이는 칸 안 ' + JSON.stringify(mark));
    seen.push('찾을 표시 ' + mark.at + ' (칸 ' + mark.box + ')');
  }
  if (plan.shots) await p.screenshot({path:path.join(out, 'young-arrive-' + plan.key + '.jpg'), quality:86});
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close();
  console.log(name + ' 통과 · ' + seen.join(' / '));
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await tour(browser, origin, {name:'8~10세 원정 마라·엘림 가로 844×340', key:'844x340', size:{width:844, height:340}, reenter:true, elim:true, shots:true});
    await tour(browser, origin, {name:'8~10세 원정 마라 가로 667×375', key:'667x375', size:{width:667, height:375}});
    await replay(browser, origin, {name:'8~10세 휴로 다시 하는 마라 가로 844×340', key:'hur-844x340', size:{width:844, height:340}, stage:'marah', role:1, pinLabel:'물가의 좁은 홈', shots:true});
    await replay(browser, origin, {name:'8~10세 온우로 다시 하는 만나 가로 740×360', key:'onwoo-740x360', size:{width:740, height:360}, stage:'manna', role:2, pinLabel:'그릇 관찰대'});
    await tour(browser, origin, {name:'8~10세 원정 마라 세로 390×844', key:'390x844', size:{width:390, height:844}, still:true});
  } finally { await browser.close(); }
  console.log('광야 8~10세 자리에 닿은 그때 할 일 단추가 보이는 칸 안 (고침 114, 가로 844×340·667×375·740×360, 휴·온우로 다시 하기, 원정 화면에서 이어 하기, 세로는 그대로) · 5판 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
