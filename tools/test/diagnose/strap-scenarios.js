// 진단 도구 (전체 점검에는 들어가지 않는다). 넷째 재앙 끈 당기기의 네 가지 경우를 정상 터치로 확인한다:
// 일부러 놓친 뒤 다시 묶어 다섯째 재앙으로 (세 나이), 묶는 도중 앱을 닫았다 이어 하기, 밝은 칸 폭, 보상 한 번.
// 조작은 원정 시험의 걸음(tools/test/campaign/scenes.js)을 그대로 쓰고, 옆에서 읽기만 한다.
// 쓰기: node tools/test/diagnose/strap-scenarios.js   (느린 조건: THROTTLE=4, 하나만: ONLY=닫기)
const assert = require('node:assert/strict');
const path = require('node:path');
const repo = process.env.REPO || path.resolve(__dirname, '../../..');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require(path.join(repo, 'tools/test/game-server'));
const { joystick, walkTo } = require(path.join(repo, 'tools/test/mobile-stick'));
const S = require(path.join(repo, 'tools/test/campaign/scenes'));
const THROTTLE = Number(process.env.THROTTLE || 1);
const ONLY = process.env.ONLY;
const TIERS = ['young', 'middle', 'older'], WINDOW = { young: .66, middle: .46, older: .30 };
const DEVICE = [{ width: 390, height: 844 }, { width: 820, height: 1180 }, { width: 360, height: 740 }];

async function probe(context) {
  await S.watchGoshenFrames(context);
  await context.addInitScript(() => {
    const log = window.strapProbe = { paints: [], taps: [] };
    const state = () => { try { const s = JSON.parse(localStorage.getItem('bo_goshen_v1')); return { phase: s.run.phase, loose: s.run.events.filter(e => e.key === 'looseStrap').length, misses: s.run.misses || 0 }; } catch (_) { return null; } };
    document.addEventListener('DOMContentLoaded', () => {
      const needle = document.querySelector('.gs-needle'), target = document.querySelector('.gs-target'), bar = document.querySelector('#gs-timing');
      if (!needle) return;
      new MutationObserver(() => log.paints.push([performance.now(), parseFloat(needle.style.left) / 100]))
        .observe(needle, { attributes: true, attributeFilter: ['style'] });
      let down = null;
      const button = document.querySelector('#gs-action');
      button.addEventListener('pointerdown', e => { down = e.timeStamp; }, true);
      button.addEventListener('click', e => {
        if (bar.hidden || button.querySelector('span').textContent !== '끈 당기기') return;
        const made = down ?? e.timeStamp, before = state();
        let seen = null; for (const [t, v] of log.paints) { if (t > made) break; seen = v; }
        const width = parseFloat(target.style.width) / 100, atArrival = parseFloat(needle.style.left) / 100;
        setTimeout(() => { const after = state(); log.taps.push({ 닿은때_보인_바늘: seen, 도착때_바늘: atArrival, 밝은칸폭: width, 지연_ms: Math.round(performance.now() - made),
          기대: Math.abs(seen - .5) <= width / 2 ? '성공' : '실패', 결과: after.phase === 'carry' ? '성공' : after.loose > before.loose ? '실패' : '판정 없음' }); }, 0);
      }, true);
    });
  });
}
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('bo_goshen_v1')));
const taps = p => p.evaluate(() => strapProbe.taps);
function consistent(list, label) {
  for (const t of list) assert.equal(t.결과, t.기대, label + ': 닿은 때 보인 눈금과 판정이 달라요 ' + JSON.stringify(t));
}
async function open(context, origin, tier) {
  const p = await context.newPage();
  p.setDefaultTimeout(30000);
  const errors = []; p.on('pageerror', e => errors.push(e.message)); p.errors = errors;
  await p.goto(origin + '/goshen/index.html?tier=' + tier + '&sound=off');
  await p.waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
  if (THROTTLE > 1) await (await context.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  return p;
}

// 1·3: 일부러 한 번 놓친 뒤 다시 묶고, 끝까지 가서 다섯째 재앙으로. 보상은 한 번.
async function looseThenOnward(browser, origin, age) {
  const tier = TIERS[age];
  const context = await browser.newContext({ viewport: DEVICE[age], hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await probe(context);
  try {
    let p = await open(context, origin, tier);
    await S.goshen(p, age, { loose: true });
    const list = await taps(p);
    const state = await saved(p);
    assert(list.length >= 2, '놓친 누름과 다시 묶은 누름이 있어야 함');
    assert.equal(list[0].결과, '실패', '밝은 칸 밖에서 누르면 느슨해져야 함');
    assert.equal(list.at(-1).결과, '성공');
    consistent(list, tier);
    assert(Math.abs(list[0].밝은칸폭 - WINDOW[tier]) < .001, tier + ' 밝은 칸 폭 ' + list[0].밝은칸폭);
    assert(state.run.misses >= 1); assert.equal(state.run.phase, 'complete');
    assert.equal(state.run.events.filter(e => e.key === 'completed').length, 1, '완료 기록은 한 번');
    assert.equal(state.reward.part, 'goshen'); assert.equal(state.reward.tier, tier);
    const status = await p.evaluate(a => window.OnyouCampaign.status(a), age);
    assert.equal(status.done.flies !== undefined, true); assert.equal(status.parts, 1); assert.equal(status.entries, 1);
    // 가족 카드를 다시 열어도 보상은 그대로 하나다.
    await p.reload(); await p.getByRole('heading', { name: '고센에서 남긴 한 장' }).waitFor();
    const again = await p.evaluate(a => window.OnyouCampaign.status(a), age);
    assert.equal(again.parts, 1); assert.equal(again.entries, 1);
    assert.equal((await saved(p)).run.events.filter(e => e.key === 'completed').length, 1);
    await S.button(p, '다섯째 재앙으로').tap().catch(async () => {
      // 다시 연 카드에는 '다섯째 재앙으로'가 맨 위가 아닐 수 있다. 단추 목록을 적어 둔다.
      throw Error('다섯째 재앙으로 단추 없음: ' + await p.locator('.gs-choices').innerText());
    });
    await p.waitForURL(/river-quay.*#pasture9/);
    assert.deepEqual(p.errors, []);
    console.log('✅', tier, DEVICE[age].width + '×' + DEVICE[age].height, 'x' + THROTTLE, '놓친 뒤 다시 묶어 다섯째 재앙으로 · 누름', list.map(t => t.결과 + '(바늘 ' + t.닿은때_보인_바늘.toFixed(2) + ', 칸 ' + t.밝은칸폭 + ', 지연 ' + t.지연_ms + 'ms)').join(' → '), '· 보상 1회');
  } finally { await context.close(); }
}

// 2: 묶는 도중 앱을 닫았다가 이어 한다.
async function closeWhileTying(browser, origin) {
  const age = 1, tier = 'middle';
  const context = await browser.newContext({ viewport: DEVICE[age], hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await probe(context);
  try {
    let p = await open(context, origin, tier);
    let stick = await joystick(p);
    const action = () => p.locator('#gs-action');
    await walkTo(p, stick, -4.8, 0); await action().tap();
    await walkTo(p, stick, 4.5, 0); await action().tap();
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('bo_goshen_v1')).run.phase === 'load');
    await walkTo(p, stick, 0, 1.4); await action().tap();
    await p.locator('#gs-timing').waitFor({ state: 'visible' });
    await stick.dispose();
    await p.close();                       // 끈을 당기는 도중 앱을 닫는다.
    p = await open(context, origin, tier); // 다시 연다 (원정 화면이 여는 주소와 같다).
    const back = await saved(p);
    assert.equal(back.run.phase, 'load', '닫기 전의 단계로 돌아와야 함');
    assert.equal(await p.locator('#gs-timing').isVisible(), false, '다시 열면 눈금은 닫혀 있어야 함');
    assert.equal(back.reward, null);
    // 그 자리에서 다시 짐을 들고 끈을 당긴다. 기존 시험의 걸음(tightenStrap과 같은 조작)이다.
    stick = await joystick(p);
    await walkTo(p, stick, 0, 1.4); await action().tap();
    const bar = p.locator('#gs-timing'); await bar.waitFor({ state: 'visible' });
    const rect = await action().boundingBox();
    for (let attempt = 0; attempt < 8 && await bar.isVisible(); attempt++) {
      await p.waitForFunction(() => {
        const needle = document.querySelector('.gs-needle').getBoundingClientRect(), target = document.querySelector('.gs-target').getBoundingClientRect();
        const x = needle.x + needle.width / 2;
        return x > target.x + target.width * .30 && x < target.x + target.width * .70;
      }, null, { polling: 'raf', timeout: 10000 });
      await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
    }
    await bar.waitFor({ state: 'hidden' });
    await stick.dispose();
    const list = await taps(p);
    consistent(list, '닫았다 이어 하기');
    assert.equal(list.length, 1, '이어 한 뒤 첫 누름에 묶여야 함: ' + JSON.stringify(list));
    await S.goshen(p, age, { resume: true });
    const end = await saved(p);
    assert.equal(end.run.events.filter(e => e.key === 'completed').length, 1);
    assert.equal((await p.evaluate(a => window.OnyouCampaign.status(a), age)).parts, 1);
    assert.deepEqual(p.errors, []);
    console.log('✅ middle 820×1180 x' + THROTTLE, '묶는 도중 닫았다 이어 하기 · 이어 한 뒤 누름', list.map(t => t.결과 + '(바늘 ' + t.닿은때_보인_바늘.toFixed(2) + ', 지연 ' + t.지연_ms + 'ms)').join(' → '), '· 보상 1회');
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  let failed = 0;
  try {
    const origin = await gameOrigin(browser);
    const jobs = [['놓침-11~13', () => looseThenOnward(browser, origin, 1)], ['닫기', () => closeWhileTying(browser, origin)],
      ['놓침-8~10', () => looseThenOnward(browser, origin, 0)], ['놓침-14~19', () => looseThenOnward(browser, origin, 2)]];
    for (const [name, job] of jobs) {
      if (ONLY && !name.includes(ONLY)) continue;
      try { await job(); } catch (error) { failed++; console.log('❌', name, 'x' + THROTTLE, String(error.message).split('\n').slice(0, 3).join(' | ')); }
    }
  } finally { await browser.close(); }
  console.log('요약 확인 x' + THROTTLE, failed ? '실패 ' + failed : '모두 통과');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
