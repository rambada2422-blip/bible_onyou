// 2차-03: 원정 장면 넷 (둘째 개구리 · 셋째 티끌 · 다섯째 두 목장 · 여섯째 작업장 바깥)을 세 나이로 이어서 끝까지 한다.
// 나일강 부두 첫 화면에서 나이를 고르고, 장면 끝의 '다음 재앙' 단추로만 다음 장면에 들어간다 (주소를 직접 열지 않는다).
// 함께 재는 것 (검증2-3·11·14, 검증_원정놀이_2차):
//  1. 카드가 떠 있는 동안 뒤의 큰 행동 단추나 조이스틱이 보이면 안 된다 (모달 뒤라 눌러도 아무 일이 없다).
//  2. 현장 사진을 찍은 뒤 다음 놀이까지 누르는 넘김 단추('계속'·'현장으로' 같은 것)가 3번 이하.
//  3. 수첩 칸에 조각을 놓아도 그 아래 조각 줄이 밀려 내려가지 않는다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/expedition-scenes');
const PLANS = [
  { age: 0, name: '8~10세', viewport: { width: 390, height: 844 } },
  { age: 1, name: '11~13세', viewport: { width: 820, height: 1180 } },
  { age: 2, name: '14~19세', viewport: { width: 360, height: 740 } }
];
// 사진을 찍은 단계부터 다음 놀이 앞까지. 이 단계들에서 누른 넘김 단추를 센다.
const AFTER_PHOTO = {
  frog: ['photoResult', 'warning', 'film', 'court8', 'court9', 'court10'],
  dust: ['found', 'film', 'reading', 'compare'],
  pasture: ['found', 'warning', 'film', 'reading', 'witness']
};

// 게임에는 손대지 않는 관찰 창. 카드·단추·조각 줄의 상태를 읽어 시험 쪽으로 알린다.
function watcher() {
  const scenes = ['frog', 'dust', 'pasture', 'kiln'];
  const report = (kind, detail) => { try { window.__expeditionWatch(kind, detail); } catch (_) { /* 닫히는 창 */ } };
  const fieldOf = k => document.getElementById(k + 'Field');
  const stageOf = k => { const f = fieldOf(k); return f ? f.dataset.stage || f.dataset.step || '' : ''; };
  const seen = (el) => Boolean(el && el.isConnected && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  setInterval(() => {
    for (const k of scenes) {
      const panel = document.getElementById(k + 'Panel');
      if (!panel || !panel.open) continue;
      for (const id of [k + 'Act', k + 'Stick', k + 'Hide']) {
        if (seen(document.getElementById(id))) report('dead', { scene: k, stage: stageOf(k), id, title: document.getElementById(k + 'Title')?.textContent || '' });
      }
    }
  }, 120);
  addEventListener('click', e => {
    const b = e.target.closest?.('button');
    if (!b) return;
    const k = scenes.find(name => fieldOf(name)?.contains(b));
    if (!k) return;
    const next = Object.keys(b.dataset).some(key => /Next$/.test(key)) || (b.id === k + 'Act' && b.textContent.trim() === '계속');
    report('click', { scene: k, stage: stageOf(k), label: b.textContent.trim(), next });
    const chip = Object.keys(b.dataset).find(key => /Fragment$/.test(key));
    if (chip) {
      const row = b.parentElement, before = row.getBoundingClientRect().top, from = stageOf(k);
      const selector = '.' + [...row.classList].join('.');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const again = document.getElementById(k + 'Panel')?.querySelector(selector);
        // 마지막 조각은 다음 화면으로 넘어간다. 같은 화면에 머문 때만 견준다.
        if (again && again.isConnected && stageOf(k) === from) report('row', { scene: k, stage: stageOf(k), before, after: again.getBoundingClientRect().top, chip: b.dataset[chip] });
      }));
    }
  }, true);
}

async function run(browser, origin, plan) {
  const { age } = plan;
  const context = await browser.newContext({ viewport: plan.viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const dead = [], clicks = [], rows = [], errors = [];
  await context.exposeBinding('__expeditionWatch', (_, kind, detail) => {
    if (kind === 'dead') dead.push(detail);
    if (kind === 'click') clicks.push(detail);
    if (kind === 'row') rows.push(detail);
  });
  await context.addInitScript(watcher);
  const p = await context.newPage();
  p.setDefaultTimeout(30000);
  p.on('pageerror', error => errors.push(error.message));
  const cdp = await context.newCDPSession(p);
  const started = Date.now();
  const mark = text => console.log(plan.name, Math.round((Date.now() - started) / 1000) + '초', text);
  const shot = name => p.screenshot({ path: path.join(out, plan.name + '-' + name + '.png') });
  try {
    await p.goto(origin + '/river-quay.html');
    await p.locator('#age' + age).tap();
    await S.frogs(p, cdp, age); mark('둘째 재앙 끝');
    await p.locator('#dustContinue').tap();
    await S.dust(p, cdp, age); mark('셋째 재앙 끝');
    // 셋째 재앙 뒤 '다음' 단추는 넷째 재앙(고센)으로 간다. 부두 첫 화면으로 돌아가 다섯째 재앙 입구로 들어간다.
    await p.locator('#dustPanel [data-dust-next]').filter({ hasText: '첫 화면' }).tap();
    await p.locator('#pastureOpen').tap();
    // 다섯째 재앙의 결말 카드에서 화면 사진을 남긴다 (예전에는 이 카드 뒤에 눌러도 안 되는 '계속'이 보였다).
    const pastures = S.pastures(p, cdp, age);
    await p.waitForFunction(() => document.querySelector('#pastureField')?.dataset.stage === 'ending', null, { timeout: 300000 });
    await p.locator('#pastureTitle').filter({ hasText: '두 목장의 기록' }).waitFor();
    await shot('목장-결말');
    await pastures; mark('다섯째 재앙 끝');
    await S.button(p, '여섯째 재앙 · 작업장 바깥').tap();
    await S.kiln(p, cdp, age); mark('여섯째 재앙 끝');

    assert.deepEqual(errors, [], '페이지 오류');
    assert.deepEqual(dead.slice(0, 5), [], '카드가 떠 있는 동안 보이는 큰 단추·조이스틱');
    for (const [scene, stages] of Object.entries(AFTER_PHOTO)) {
      const nexts = clicks.filter(c => c.scene === scene && c.next && stages.includes(c.stage));
      mark(scene + ' 사진 뒤 넘김 ' + nexts.length + '번 · ' + nexts.map(c => c.label).join(' → '));
      assert(nexts.length >= 1 && nexts.length <= 3, scene + ' 사진 뒤 넘김 단추는 1~3번이어야 함: ' + nexts.length);
    }
    const moved = rows.filter(r => Math.abs(r.after - r.before) > 1);
    for (const r of rows) mark(r.scene + ' ' + r.stage + ' 조각 줄 ' + r.before.toFixed(1) + ' → ' + r.after.toFixed(1));
    if (age > 0) assert(rows.length >= 1, '조각을 놓는 칸을 지나야 함');
    assert.deepEqual(moved, [], '조각을 놓아도 아래 조각 줄이 그대로여야 함');
  } finally {
    await context.close();
  }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    const only = process.env.AGE ? [Number(process.env.AGE)] : [0, 1, 2];
    for (const plan of PLANS.filter(x => only.includes(x.age))) await run(browser, origin, plan);
    console.log('원정 장면 넷 · 세 나이 완주 · 카드 뒤 큰 단추 없음 · 사진 뒤 넘김 3번 이하 · 조각 칸 높이 그대로 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
