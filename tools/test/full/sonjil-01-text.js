/* 손질-01 · 2D 문구 손질의 지킴 시험.
   1) 홍해 직전 원정 화면: 8~10세는 보이는 글 200자 이하(띄어쓰기 뺌)와 '읽어 줘', 목록은 접기 안(보상 두 줄은 밖). 11~13세는 예전 그대로.
   2) EX-09 t1~t3에 '낮에도 밤에도'가 없다 (출 13:22는 낮에는 구름 기둥, 밤에는 불 기둥으로 나눈다).
   3) ALT-02 맞힌 뒤 글에 수 3:7이 있다. 4) 광야 원문 출 17:5가 개역한글 그대로다. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin } = require('../game-server');

const LIMIT = 200;
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function preSea(browser, origin, age, out) {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(origin + '/index.html');
  await p.evaluate(({ ids, age }) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: age, sound: false, slots: { [age]: { done, note: {}, at: 'passover', departed: true } } }));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: tier.id, char: tier.char, done: {}, cards: [], notes: {}, routed: false }));
  }, { ids: TEN, age });
  await p.goto(origin + '/index.html#campaign');
  await p.locator('#road-continue').waitFor();
  assert.equal((await p.locator('#road-continue').innerText()).trim(), '탐험 시작 · 홍해 · 물벽 사이의 길');
  const seen = await p.locator('.screen.campaign').evaluate(e => e.innerText.replace(/\s/g, '').length);
  const result = { age, seen };
  if (age === 0) {
    assert(seen <= LIMIT, '8~10세 홍해 직전 화면 글 ' + seen + '자');
    assert.equal(await p.locator('#campaign-more').getAttribute('open'), null, '지난 기록은 접혀 있다');
    assert(await p.locator('#campaign-list').isHidden());
    if (await p.evaluate(() => BO.app2d.canReadAloud)) assert(await p.getByRole('button', { name: '읽어 줘' }).isVisible());
    await p.screenshot({ path: path.join(out, '손질-01_홍해직전_8-10세.png') });
    // 보상 두 줄은 접기 밖에 보이고, 접기를 열면 예전 목록이 그대로 있다.
    assert.equal((await p.locator('#campaign-rewards').innerText()).trim(), '타임머신 부속 조각 10/10 · 도감 기록 10/10');
    assert.equal((await p.locator('#road-rewards').innerText()).trim(), '후반 원정 · 여정 기록 0/5');
    await p.locator('#campaign-more > summary').tap();
    assert(await p.locator('[data-campaign-mission="hail"]').isVisible());
  } else {
    assert.equal(await p.locator('#campaign-more').count(), 0, '11~19세는 접기 없이 예전 그대로');
    assert(await p.locator('#campaign-list').isVisible());
  }
  assert.deepEqual(errors, []);
  await context.close();
  return result;
}

(async () => {
  const out = process.argv[2] || path.join(__dirname, '../../dist/sonjil-01');
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch();
  try {
    const origin = await gameOrigin(browser);
    const page = await browser.newPage();
    await page.goto(origin + '/index.html');
    const data = await page.evaluate(() => {
      const ex09 = BO.content.scenes['EX-09'];
      return {
        ex09: JSON.stringify([ex09.beats.map(b => b.text), ex09.gates]),
        last: ex09.beats.at(-1).text,
        alt02: BO.content.scenes['ALT-02'].back.confirm.done,
        verse: BO.wildScripture.verses['17:5']
      };
    });
    await page.close();
    assert(!data.ex09.includes('낮에도 밤에도'), "EX-09에 '낮에도 밤에도'가 남아 있다");
    for (const t of ['t1', 't2', 't3']) assert(/^낮에는 구름 기둥.*밤에는 불 기둥/.test(data.last[t]), 'EX-09 마지막 대목 ' + t);
    assert(data.alt02.includes('알게 하겠다고') && data.alt02.includes('(수 3:7)'), 'ALT-02 맞힌 뒤 글');
    assert.equal(data.verse, '여호와께서 모세에게 이르시되 백성 앞을 지나가서 이스라엘 장로들을 데리고 하수를 치던 네 지팡이를 손에 잡고 가라');
    const young = await preSea(browser, origin, 0, out);
    const middle = await preSea(browser, origin, 1, out);
    console.log('손질-01 · 홍해 직전 원정 화면 8~10세 ' + young.seen + '자 (11~13세 ' + middle.seen + '자 그대로) · EX-09 낮/밤 나눔 · ALT-02 수 3:7 · 출 17:5 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
