// 2차-07 · 후반 원정의 홍해(바닷가 → 물벽 사이 → 건너편 → 소고)와 수르 광야 그늘 지도를 세 나이로 끝까지 돈다.
// 광야는 정해 둔 길(SUN_PATH·SHADE_PATH)을 쓰지 않는다. 화면에 보이는 것만 쓴다:
//   · 목표 물가까지 남은 방향(판 위의 물가 이름표와 같은 내용을 지도의 읽어 주기 글에서 읽는다)
//   · 막힌 쪽 방향 단추가 흐린지(.rd-shut)
//   · 물이 떨어지면 나오는 '마지막 걸음 되돌리기'와 '그늘 기다리기'
// 이렇게 몇 번 눌러 풀리는지 재고, 40번 안에 풀려야 통과한다 (8~10세 손으로 5분 안 = 한 번에 7초 넘게 여유).
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/road-sea-desert-ages');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const PLANS = [
  { name: '8-10세', age: 0, route: 'open', brace: false },
  { name: '11-13세', age: 1, route: 'shelf', brace: true },
  { name: '14-19세', age: 2, route: 'open', brace: true }
];
const LIMIT = 40;   // 손 조작 40번 = 8~10세가 한 번에 7초씩 생각해도 5분 안

// 화면 정보만으로 그늘 지도를 푼다. 아이가 판에서 보는 것만 쓴다:
//   판의 바위·종려·차양 자리(그림), 지금 자리와 물가까지의 방향·옆의 그늘 칸(지도의 읽어 주기 글 = 판 위 표시),
//   물·볕 눈금(#rd-env), 행동 단추 글. 아이의 방법: 바위를 돌아 물가로 가는 가장 짧은 길을 고르되, 그늘 칸이 있으면 그쪽,
//   차양에 서면 한 번 쉬고, 물이 1모금이고 볕이 쌓였으면 그늘에서 기다린다. 물이 떨어지면 한 걸음 되돌리고 기다린다.
async function solveByScreen(p, shot) {
  let presses = 0, undos = 0, sawShut = false, sawGoal = false;
  const rested = new Set();
  const rows = await p.evaluate(() => roadMaps.find(m => m.id === 'desert').rows);
  const D = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }, NAME = { 북쪽: 'n', 동쪽: 'e', 남쪽: 's', 서쪽: 'w' };
  const open = (x, y) => !'#^P~Br'.includes(rows[y]?.[x] ?? '#');
  let goal = null, dist = null;
  for (;;) {
    assert(presses <= LIMIT, '그늘 지도를 화면 정보로 ' + LIMIT + '번 안에 못 풀었다');
    if (await p.locator('#rd-dialog').getByRole('heading', { name: '발걸음이 멎었다' }).isVisible()) {
      await R.button(p, '마지막 걸음 되돌리기').tap(); presses++; undos++;
      await p.locator('.rd-wait').tap(); presses++;
      continue;
    }
    const act = (await p.locator('#rd-act').innerText()).trim();
    if (act === '물가에 닿기') break;
    const label = await p.locator('#rd-world').getAttribute('aria-label');
    const at = /(\d+)열 (\d+)행/.exec(label), m = /마라의 물가까지 ([^.]+)\./.exec(label);
    assert(at && m, '지도 글에 자리와 물가까지의 방향이 있다: ' + label);
    sawGoal = true;
    const x = +at[1] - 1, y = +at[2] - 1;
    if (!goal) {
      goal = { x, y };
      for (const part of m[1].split(', ')) {
        const [dir, n] = part.split(' '), [dx, dy] = D[NAME[dir]];
        goal.x += dx * parseInt(n, 10); goal.y += dy * parseInt(n, 10);
      }
      // 판 그림을 보고 물가 곁까지의 걸음 수를 칸마다 센다.
      dist = new Map(); const q = [];
      for (const [dx, dy] of Object.values(D)) if (open(goal.x + dx, goal.y + dy)) { dist.set((goal.x + dx) + ',' + (goal.y + dy), 0); q.push([goal.x + dx, goal.y + dy]); }
      while (q.length) {
        const [cx, cy] = q.shift();
        for (const [dx, dy] of Object.values(D)) {
          const k = (cx + dx) + ',' + (cy + dy);
          if (open(cx + dx, cy + dy) && !dist.has(k)) { dist.set(k, dist.get(cx + ',' + cy) + 1); q.push([cx + dx, cy + dy]); }
        }
      }
    }
    const shady = new Set((/그늘 칸: ([^.]+)\./.exec(label)?.[1] || '').split(', ').filter(Boolean).map(n => NAME[n]));
    const env = (await p.locator('#rd-env').innerText()).trim();
    const water = parseInt(/물 (-?\d+)/.exec(env)[1], 10), heat = parseInt(/볕 (\d)\/3/.exec(env)?.[1] || '0', 10);
    const inShade = / · 그늘 · /.test(env);
    const shut = await p.locator('[data-go]').evaluateAll(bs => bs.some(b => b.classList.contains('rd-shut')));
    if (shut) sawShut = true;
    if (presses === 0) await shot('광야-첫-화면');
    if (act === '차양에서 쉬기' && water < 3 && !rested.has(x + ',' + y)) {
      rested.add(x + ',' + y);
      await p.locator('#rd-act').tap(); presses++;
      continue;
    }
    const here = dist.get(x + ',' + y);
    let ways = Object.keys(D).filter(d => dist.get((x + D[d][0]) + ',' + (y + D[d][1])) === here - 1);
    const cool = ways.filter(d => shady.has(d));
    if (cool.length) ways = cool;
    else if (water <= 1 && heat >= 2 && inShade) { await p.locator('.rd-wait').tap(); presses++; continue; }
    assert(ways.length, '물가로 가는 길이 있다: ' + label);
    await p.locator('[data-go="' + ways[0] + '"]').tap();
    presses++;
    await p.waitForTimeout(80);
  }
  return { presses, undos, sawShut, sawGoal };
}

async function run(browser, origin, plan) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errors = [];
  const p = await context.newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', error => errors.push(error.message));
  const shot = name => p.screenshot({ path: path.join(out, plan.name + '-' + name + '.jpg'), quality: 80 });
  try {
    await p.goto(origin + '/index.html');
    await p.evaluate(({ ids, age }) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: age, sound: false, slots: { [age]: { done, note: {}, at: 'passover', departed: true } } }));
      const tier = BO.content.tiers[age];
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: tier.id, char: tier.char, done: {}, cards: [], notes: {}, routed: false }));
    }, { ids: TEN, age: plan.age });
    await p.reload();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 홍해');
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();

    /* 홍해 */
    await R.coast(p);
    await R.button(p, '물벽 사이 길로 들어서기').tap();
    await p.waitForURL(/expedition\.html#crossing-campaign$/);
    await R.crossing(p, { route: plan.route, brace: plan.brace });
    await shot('물벽-건너편');
    await R.button(p, '건너편 물가로 올라서기').tap();
    await p.waitForURL(/#road-sea$/);
    await p.getByRole('heading', { name: '건너편 물가' }).waitFor();
    await R.farBank(p);
    const sea = await R.drum(p);
    assert.equal(sea.first, 'true');

    /* 광야: 그늘 지도 */
    await R.button(p, '수르 광야로 떠나기').tap();
    await p.locator('#road-gate-go').tap();
    await p.waitForURL(/expedition\.html#desert-campaign$/);
    await p.locator('#rd-act').waitFor();
    // 막힌 쪽 단추는 흐리지만 눌리기는 한다. 누르면 '길이 끊겼다'와 막힌 칸 표시가 뜬다 (걸음은 쓰지 않는다).
    const solved = await solveByScreen(p, shot);
    assert(solved.sawGoal, JSON.stringify(solved));
    await shot('물가-앞');
    await p.locator('#rd-act').tap();
    await p.locator('#rd-dialog').getByRole('heading', { name: '마라의 물가가 보인다' }).waitFor();
    const record = (await p.locator('#rd-dialog .rd-record').innerText()).trim();
    assert.match(record, /^물통에 남은 물 \d모금/);
    await shot('물가-기록');
    await R.button(p, '마라의 물가로').tap();
    await p.waitForURL(/#road-desert$/);
    await p.getByRole('heading', { name: '마라의 물가', level: 1 }).waitFor();
    assert.deepEqual(errors, []);
    return { ...solved, record };
  } catch (error) {
    await shot('실패').catch(() => {});
    error.message = plan.name + ': ' + error.message;
    throw error;
  } finally { await context.close(); }
}

// 막힌 칸: 그늘 지도의 (4,2)에서는 동쪽·남쪽이 바위다. 단추가 흐리고, 눌러도 자리가 그대로이고, 안내가 뜬다.
async function shutCheck(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const p = await context.newPage();
  try {
    await p.goto(origin + '/index.html');
    await p.evaluate(ids => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const slot = { done, note: {}, at: 'passover', departed: true, road: { done: { sea: true }, note: {}, marks: { sea: { route: 'shelf', light: true, traveler: true, back: 0, slips: 0 } } } };
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 0, sound: false, slots: { 0: slot } }));
      const tier = BO.content.tiers[0];
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: tier.id, char: tier.char, done: {}, cards: [], notes: {}, routed: false }));
    }, TEN);
    await p.reload();
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await p.locator('#road-gate-go').tap();
    await p.waitForURL(/expedition\.html#desert-campaign$/);
    await R.desertSteps(p, 'nnnneee');
    const where = () => p.locator('#rd-world').getAttribute('aria-label');
    const before = await where();
    assert.match(before, /5열 3행/);
    assert.equal(await p.locator('[data-go="e"]').evaluate(b => b.classList.contains('rd-shut')), true);
    assert.equal(await p.locator('[data-go="s"]').evaluate(b => b.classList.contains('rd-shut')), true);
    assert.equal(await p.locator('[data-go="n"]').evaluate(b => b.classList.contains('rd-shut')), false);
    assert.match(await p.locator('[data-go="e"]').getAttribute('aria-label'), /막힘/);
    await p.screenshot({ path: path.join(out, '막힌-칸.jpg'), quality: 80 });
    await p.locator('[data-go="e"]').tap();
    assert.equal(await where(), before);
    assert.match(await p.locator('#rd-toast').innerText(), /길이 끊겼다/);
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    await shutCheck(browser, origin);
    console.log('광야 그늘 지도 · 막힌 쪽 단추가 흐리고, 눌러도 걸음을 쓰지 않고 안내가 뜬다');
    for (const plan of PLANS) {
      const r = await run(browser, origin, plan);
      console.log(plan.name + ' · 홍해 ' + (plan.route === 'shelf' ? '바위 그늘길' : '트인 모랫길') + ' → 소고 → 광야 그늘 지도를 화면 정보만으로 ' + r.presses + '번 눌러 풂 (되돌림 ' + r.undos + ') · ' + r.record);
    }
    console.log('홍해와 광야 그늘 지도 · 세 나이 끝까지 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
