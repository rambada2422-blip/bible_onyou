// 열 재앙 원정 완주: 새 저장으로 게임의 처음 화면을 열고, 손가락 조작만으로 첫째 재앙부터 유월절의 출발까지 간다.
// 장면 주소를 직접 열거나 완료 상태를 심지 않는다. 앱을 닫았다 여는 일도 언제나 처음 화면(index.html)으로 돌아온다.
// 예전 저장을 읽는지는 맨 끝의 따로 떨어진 검사(oldSaves)에서만 저장을 심어 확인한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const S = require('../campaign/scenes');

const helpers = path.resolve(__dirname, '../../../docs/시안/크리스마스_최종품질검증_GPT');
const {observe,timedWalk} = require(path.join(helpers,'verify.cjs'));
const paperMode = process.env.PLAY_NO_GL==='1';
const {paperVillage,riverPictures}=require(path.join(helpers,'native-photo-path.cjs'));
const out = path.resolve(process.argv[2] || 'dist/check/plague-campaign');
const ORDER = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const ORDINAL = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째', '열째'];
const leaving = '백성은 아직 부풀지 않은 반죽을 싸서 멨어요. 아이들과 여러 무리, 양과 소도 함께 라암셋을 떠나 숙곳으로 갔어요.';

// 나이마다 화면 크기와, 아이가 도중에 하는 일(앱 닫기, 두 번 누르기, 실수)을 다르게 둔다.
const PLANS = [
  { age: 0, name: '8~10세', viewport: { width: 390, height: 844 }, device: '휴대폰 390×844' },
  { age: 1, name: '11~13세', viewport: { width: 820, height: 1180 }, device: '태블릿 820×1180' },
  { age: 2, name: '14~19세', viewport: { width: 360, height: 740 }, device: '작은 휴대폰 360×740' }
];

// onward: 떠난 뒤에도 같은 저장(같은 기기)으로 이어서 할 일. 후반 원정 완주 시험(road-complete.js)이 쓴다.
async function run(browser, origin, plan, onward) {
  const { age } = plan;
  // plan.video: 화면을 녹화할 폴더. 녹화할 때만 손가락이 닿은 자리에 동그라미를 그린다 (놀이에는 닿지 않는 표시).
  const context = await browser.newContext({ viewport: plan.viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1,
    ...(plan.video ? { recordVideo: { dir: plan.video, size: plan.viewport } } : {}) });
  if (plan.video) await context.addInitScript(() => {
    let dot;
    const show = (touch, down) => {
      if (!dot) {
        dot = document.createElement('div');
        dot.style.cssText = 'position:fixed;z-index:2147483647;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:3px solid #fff;background:rgba(255,96,64,.6);box-shadow:0 0 0 2px rgba(0,0,0,.35);pointer-events:none;opacity:0';
      }
      const modal = [...document.querySelectorAll('dialog[open]')].filter(d => d.matches(':modal')).pop();
      const host = modal || document.documentElement;
      if (dot.parentNode !== host) host.appendChild(dot);
      if (touch) { dot.style.left = touch.clientX + 'px'; dot.style.top = touch.clientY + 'px'; }
      dot.style.transition = down ? 'none' : 'opacity .7s';
      dot.style.opacity = down ? '1' : '0';
    };
    addEventListener('touchstart', e => show(e.touches[0], true), { capture: true, passive: true });
    addEventListener('touchmove', e => show(e.touches[0], true), { capture: true, passive: true });
    addEventListener('touchend', () => show(null, false), { capture: true, passive: true });
  });
  const publicNetwork = require('../deployed/public-play-network.cjs')(context,origin,out);
  await S.watchGoshenFrames(context);
  const errors = [], log = [];
  let p, cdp;
  const started = Date.now();
  const mark = text => { log.push(text); console.log(plan.name, Math.round((Date.now() - started) / 1000) + '초', text); };
  const shot = name => p.screenshot({ path: path.join(out, plan.name + '-' + name + '.jpg'), quality: 82 });
  const status = () => p.evaluate(a => window.OnyouCampaign.status(a), age);
  const count = async () => (await status()).count;
  // 앱을 켠다. 언제나 게임의 처음 화면이다.
  async function openApp(begin=false) {
    if (p) await p.close();
    p = await context.newPage();
    p.openedAt = Date.now();
    p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(60000);
    p.on('pageerror', error => errors.push(error.message));
    cdp = await context.newCDPSession(p);
    if(begin) await p.addInitScript({content:'if (new URL(location.href).searchParams.get("mission")==="village")('+observe.toString()+')();'});
    const response = await p.goto(origin, {waitUntil:'domcontentloaded'});
    assert.ok(response && response.ok(), '가족 링크가 열려야 한다');
    assert.equal(new URL(response.url()).pathname,new URL(origin).pathname);
    if(begin) {
      await p.locator('#title-main').waitFor();
      await shot('00-공개-첫화면');
      console.log('공개 첫주소',response.url(),response.status(),'게임 화면',p.url());
    }
    if(begin){
      if(paperMode){
        const gl=await p.evaluate(()=>['webgl','webgl2'].map(n=>Boolean(document.createElement('canvas').getContext(n))));
        assert.deepEqual(gl,[false,false]); mark('빈 저장으로 시작, WebGL1·2 둘 다 꺼짐');
      }
      await p.locator('#title-main').tap();
      await p.locator('.tier').first().tap();
      await p.locator('[data-friend="choeon"]').tap();
      await shot('00a-나이와친구');
      await p.getByRole('button',{name:'출발 준비 완료',exact:true}).tap();
      await shot('00b-시간표');
      await p.locator('.hub #hub-goshen').tap();
      if(paperMode) await paperVillage(p); else await timedWalk(p,true);
      const own=await p.evaluate(()=>({ village: JSON.parse(localStorage.getItem('onyou.goshen-village.v1'))?.step,
        next: JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).i, campaign:OnyouCampaign.status(0).count }));
      assert.equal(own.next,1); assert.equal(own.campaign,0); if(!paperMode) assert.equal(own.village,'done');
      await shot('00c-고센과수첩');
      await p.getByRole('button',{name:'출애굽 이야기 계속하기',exact:true}).tap();
      await p.locator('#campaign-continue').waitFor();
      assert.equal(new URL(p.url()).hash,'#campaign');
      mark((paperMode ? '고센 2D 대체' : '고센 3D 마을')+' → 수첩 퍼즐 → 관찰 렌즈 → 이야기 계속하기');
      return;
    }
    // 처음 화면의 큰 단추는 하나다 (2차-02). 원정을 시작하기 전에는 원정 단추가 '다른 탐험' 접기 안에 있다.
    await p.locator('#title-more').waitFor({ state: 'attached' });
    if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
    await p.locator('#campaign-open').waitFor();
  }
  // 앱을 닫았다가 다시 켜고, 원정 화면에서 이어 한다. 하던 일이 있었으면 그 한 줄이 보여야 한다.
  async function comeBack(index, midway) {
    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '열 재앙 원정 이어 하기 · ' + ORDINAL[index] + ' 재앙');
    await p.locator('#campaign-open').tap();
    const note = (await p.locator('#campaign-note').innerText()).trim();
    if (midway) assert.match(note, /^하던 일 · \S/, ORDINAL[index] + ' 재앙에서 하던 일이 보여야 함: ' + note);
    assert.equal((await status()).current.id, ORDER[index]);
    await shot('복귀-' + ORDINAL[index]);
    await p.locator('#campaign-continue').tap();
    mark('앱을 닫았다 열고 ' + ORDINAL[index] + ' 재앙으로 복귀' + (midway ? ' · ' + note : ''));
  }
  // 재앙 하나를 마칠 때마다 조각과 도감이 정확히 하나씩 는다.
  async function earned(index) {
    const now = await status();
    assert.equal(now.count, index + 1, ORDINAL[index] + ' 재앙 뒤 마친 재앙 수');
    assert.deepEqual(Object.keys(now.done).sort(), ORDER.slice(0, index + 1).sort(), '재앙을 건너뛰지 않아야 함');
    assert.equal(now.parts, index + 1); assert.equal(now.entries, index + 1);
    mark(ORDINAL[index] + ' 재앙 완료 · 조각 ' + now.parts + ' · 도감 ' + now.entries);
  }
  try {
    await openApp(true);
    assert.equal(await p.locator('[data-campaign-mission]').count(), 1, '새 저장에서는 첫째 재앙만 열려 있어야 함');
    if (age === 0) await shot('01-원정화면');
    await p.locator('#campaign-continue').tap();

    /* 1 피 · 강기슭 → 나일강 부두 (2차-02: 부두를 마쳐야 둘째 재앙이 열린다) */
    if(paperMode) await riverPictures(p,out); else await S.riverbank(p,age);
    assert.equal(await count(), 0, '강기슭만 마치면 첫째 재앙은 아직 끝나지 않는다');
    assert.equal((await status()).firstStage, 'quay');
    if (age === 0) {
      // 강기슭의 보상을 받은 순간 앱을 닫는다. 원정 화면은 부두가 남았다고 알려 준다.
      await comeBack(0, true);
    } else {
      await S.button(p, '그 뒤 바로의 반응').tap();
      await p.getByRole('button',{name:/^(나일강 부두로|둘째 재앙으로)$/}) /* 2차-01: 부두가 남았으면 '나일강 부두로' */.tap();
    }
    await S.quay(p, cdp, age); await earned(0);
    if (age === 0) await shot('01b-부두가족카드');
    await p.locator('#frogContinue').tap();

    /* 2 개구리 */
    await S.frogs(p, cdp, age, { double: age === 1, opened: true }); await earned(1);
    assert.equal(await p.evaluate(a => JSON.parse(localStorage.getItem('onyou.frog-court.v2.' + a)).completed, age), true);
    await p.locator('#dustContinue').tap();

    /* 3 이 */
    if (age === 0) {
      await S.dust(p, cdp, age, { lamp: true, stop: true });
      assert.equal(await count(), 2, '도중에 닫으면 아직 보상이 없어야 함');
      await comeBack(2, true);
      await p.locator('#dustOpen').tap();
      await S.dust(p, cdp, age, { resume: true });
    } else await S.dust(p, cdp, age, { lamp: false });
    await earned(2);
    assert.equal((await p.locator('#goshenContinue').innerText()).trim(), '넷째 재앙 · 고센 담길로');
    assert.equal(await p.locator('#pastureContinue').count(), 0, '셋째 재앙에서 넷째를 건너뛰는 단추가 없어야 함');
    if (age === 0) await shot('03-셋째가족카드');
    await p.locator('#goshenContinue').tap();

    /* 4 파리 · 고센 */
    if (age === 1) {
      await S.goshen(p, age, { stop: true });
      assert.equal(await count(), 3);
      await comeBack(3, true);
      await S.goshen(p, age, { resume: true });
    } else await S.goshen(p, age, { loose: age === 2 });
    await earned(3);
    if (age === 2) assert((await p.evaluate(() => JSON.parse(localStorage.getItem('bo_goshen_v1')).run.misses)) >= 1,
      '느슨하게 당긴 끈은 세 친구의 준비 기록에만 남는다');
    if (age === 0) await shot('04-넷째가족카드');
    await S.button(p, '다섯째 재앙으로').tap();
    await p.waitForURL(/river-quay.*#pasture9/);

    /* 5 가축 */
    await p.locator('#pastureOpen').tap();
    await S.pastures(p, cdp, age, { wrongHoist: age === 1, stopAtReward: age === 2 });
    await earned(4);
    if (age === 2) await comeBack(5, false);
    else await S.button(p, '여섯째 재앙 · 작업장 바깥').tap();

    /* 6 독종 */
    await S.kiln(p, cdp, age, { stopAtReward: age === 1 }); await earned(5);
    if (age === 1) await comeBack(6, false);
    else {
      if (age === 0) await shot('06-여섯째가족카드');
      await p.locator('#kilnContinue').tap();
    }

    /* 7 우박 */
    let card;
    if (age === 2) {
      await S.hail(p, { stop: true });
      assert.equal(await count(), 6);
      await comeBack(6, true);
      card = await S.hail(p, { resume: true });
    } else card = await S.hail(p, { shade: age === 0, double: age === 0 });
    assert.equal(card.first, 'true'); await earned(6);
    // 두 번 누른 손가락이 다음 재앙까지 넘기지 않고 탐험 기록에 머문다.
    await p.locator('#campaign-reward[data-mission="hail"]').waitFor();
    if (age === 0) await shot('07-일곱째탐험기록');
    if (age === 0) {
      // 보상 화면에서 앱을 닫는다.
      await comeBack(7, false);
    } else await p.locator('#campaign-next').tap();

    /* 8 메뚜기 */
    card = await S.locusts(p, { double: age === 2 });
    assert.equal(card.first, 'true'); await earned(7);
    await p.locator('#campaign-next').tap();

    /* 9 흑암 */
    card = await S.darkness(p);
    assert.equal(card.first, 'true'); await earned(8);
    if (age === 0) {
      // 셋째 재앙의 등불과 일곱째 재앙의 가리개를 밝은 집 옆 장비함에서 다시 만난다.
      assert.match(card.kit, /기름 등불 맞대기/); assert.match(card.kit, /가리개 맞추기/);
      assert.match(card.kit, /밝은 집 옆에서 등불과 가리개로 장비함 안의 새긴 글을 읽었어요/);
    }
    await p.locator('#campaign-family').tap();
    const family = p.locator('#campaign-family-card');
    await family.waitFor();
    const childCard = await family.innerText();
    assert.match(childCard, /흑암이 있는 동안 어디에 빛이 있었나요\?/);
    if (age === 0) { assert.match(childCard, /이스라엘 자손이 사는 곳에는 빛이 있었어요\./); assert.doesNotMatch(childCard, /광명이 있었더라/); }
    else assert.match(childCard, /이스라엘 자손의 거하는 곳에는 광명이 있었더라/);
    await shot('09-아홉째가족카드');
    await p.locator('#campaign-family-turn').tap();
    await p.locator('#campaign-family-card[data-view="parent"]').waitFor();
    const parentCard = await family.innerText();
    assert.match(parentCard, /성경은 그 빛이 어디에서 왔는지는 말하지 않습니다/);
    assert.match(parentCard, /보호자 해설 · 출 10:21–29/, '보호자 해설에는 그 해설이 다루는 장절이 붙는다');
    assert.equal(/캄캄한 흑암이 삼일 동안/.test(parentCard), age === 1, '출 10:22는 11~13세의 보호자 화면에서 함께 보인다');
    await p.locator('#campaign-next').tap();

    /* 10 유월절 · 준비한 집 → 그 밤 → 출발 */
    await p.locator('.po-meal').waitFor();
    // 관찰경은 아이가 볼 곳을 고르기 전에는 단서의 설명을 보여 주지 않는다.
    await S.button(p, '휴의 관찰경').tap();
    const lens = p.locator('.po-lens');
    await lens.waitFor();
    assert.match(await lens.innerText(), /가까이 볼 곳을 골라 보세요/);
    assert.doesNotMatch(await lens.innerText(), /짙은 붉은 자국|무교병|지팡이/);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')).passover.tourRoom.seen), 0);
    if (age === 0) await shot('10-관찰경-고르기전');
    await S.button(p, '방 전체 보기').tap();
    if (age === 1) {
      await S.passoverRoom(p, { stop: true });
      assert.equal(await count(), 9);
      await comeBack(9, true);
      await p.locator('.po-meal').waitFor();
      assert.equal(await p.locator('.po-chips .found').count(), 1, '찾아 둔 단서가 남아 있어야 함');
      await S.passoverRoom(p, { resume: true });
    } else await S.passoverRoom(p);
    card = await S.midnight(p, { late: age === 2 });
    assert.equal(card.first, 'true'); await earned(9);
    assert.equal(card.route, age === 2 ? 'long' : 'near', '짐끈을 서둘러 묶으면 세 친구의 길만 길어진다');
    await p.locator('#campaign-next').tap();
    await p.locator('.po-journey').waitFor();
    // 짐을 늦게 꾸려도 백성의 출발은 본문대로다.
    assert((await p.locator('.po-body').innerText()).includes(leaving));
    await shot('11-떠나는길');
    await S.depart(p);
    const end = await status();
    assert.equal(end.departed, true); assert.equal(end.finished, true); assert.equal(end.count, 10);
    assert.equal((await p.locator('#campaign-rewards').innerText()).trim(), '타임머신 부속 조각 10/10 · 도감 기록 10/10');
    await shot('12-애굽을떠나다');
    mark('유월절의 밤을 지나 출발');

    /* 다시 보기: 마친 재앙을 다시 열어도 기록은 그대로이고, 본편의 다음 길이 남아 있다. */
    // 손질-01: 8~10세 홍해 직전 원정 화면은 목록을 '지난 기록 보기' 접기 안에 둔다.
    if (!await p.locator('[data-campaign-mission="frogs"]').isVisible()) await p.locator('#campaign-more > summary').tap();
    await p.locator('[data-campaign-mission="frogs"]').tap();
    await p.waitForURL(/river-quay.*#frogs/);
    await p.locator('#frogsOpen').tap();
    await p.waitForFunction(() => document.querySelector('#frogField')?.dataset.stage === 'family');
    assert.equal(await p.locator('#dustContinue').count(), 1, '다시 본 가족 카드에서도 다음 재앙으로 갈 수 있어야 함');
    assert.equal(await count(), 10);
    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '원정 이어 하기 · 홍해', '떠난 뒤에는 후반 원정으로 이어진다');
    await p.locator('#campaign-open').tap();
    await p.locator('#campaign-departed').waitFor();
    if (age === 0) {
      // 손질-01: 8~10세 홍해 직전 원정 화면은 지난 기록을 '지난 기록 보기' 접기 안에 둔다.
      if (!await p.locator('[data-campaign-mission="hail"]').isVisible()) await p.locator('#campaign-more > summary').tap();
      await p.locator('[data-campaign-mission="hail"]').tap();
      card = await S.hail(p);
      assert.equal(card.first, 'false', '다시 본 재앙은 보상을 또 주지 않는다');
      assert.equal(card.total, '타임머신 부속 조각 10/10 · 도감 기록 10/10');
    }
    assert.equal(await count(), 10);
    const saves = await p.evaluate(a => ({
      river: JSON.parse(localStorage.getItem('bo_riverbank_v1')),
      quay: JSON.parse(localStorage.getItem('onyou.nile-quay.v1')).slots[a],
      frogs: JSON.parse(localStorage.getItem('onyou.frog-court.v2.' + a)),
      dust: JSON.parse(localStorage.getItem('onyou.dust-yard.v1.' + a)),
      goshen: JSON.parse(localStorage.getItem('bo_goshen_v1')),
      pasture: JSON.parse(localStorage.getItem('onyou.two-pastures.v1.' + a)),
      kiln: JSON.parse(localStorage.getItem('onyou.kiln-lookout.v1.' + a)),
      ledger: JSON.parse(localStorage.getItem('onyou.campaign.v1')).slots[a]
    }), age);
    assert(saves.river.reward && saves.goshen.reward, '첫째·넷째 재앙의 보상 기록');
    assert.equal(saves.quay.completed, true, '첫째 재앙 나일강 부두의 완료 기록');
    for (const key of ['frogs', 'dust', 'pasture', 'kiln']) assert.equal(saves[key].completed, true, key + ' 장면의 완료 기록');
    if (age === 0) assert.equal(saves.dust.lamp, true, '8~10세가 만든 등불이 남아 있어야 함');
    assert.deepEqual(Object.keys(saves.ledger.done).sort(), [...ORDER].sort());
    assert.deepEqual(errors, []);
    mark('다시 보기 뒤에도 조각 10 · 도감 10');
    if (onward) {
      await onward({ context, page: () => p, openApp, shot, mark, errors, status });
      assert.deepEqual(errors, []);
    }
    return { plan, seconds: Math.round((Date.now() - started) / 1000), log };
  } catch (error) {
    console.error('AT',p.url(),await p.locator('body').innerText().catch(()=>'')); console.error(error.stack);
    await shot('실패').catch(() => {});
    error.message = plan.name + ' (' + plan.device + '): ' + error.message + '\n지나온 길: ' + log.join(' → ');
    throw error;
  } finally { await context.close(); await publicNetwork.finish(); }
}

// 예전 저장: 원정 기록이 생기기 전에 마친 재앙도 마친 것으로 세고, 다음 재앙부터 이어 간다.
async function oldSaves(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await context.newPage();
  try {
    await p.goto(origin + '/index.html');
    await p.evaluate(() => {
      localStorage.setItem('bo_riverbank_v1', JSON.stringify({ tier: 'young', seen: ['river', 'bank'], phase: 'complete', reward: { part: 'riverbank', entry: 'riverbank' } }));
      localStorage.setItem('onyou.frog-court.v2.0', JSON.stringify({ step: 'family', completed: true }));
      localStorage.setItem('onyou.dust-yard.v1.0', JSON.stringify({ started: true, completed: true, step: 'family', wick: true, lamp: true }));
      localStorage.setItem('onyou.nile-quay.v1', JSON.stringify({ age: 0, sound: false }));
      const tier = BO.content.tiers[1];
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: tier.id, char: tier.char, done: {}, cards: [], notes: {}, routed: false,
        palace: { chapter: 9, beat: 2 }, passover: { step: 12, seen: 7, recorded: true } }));
    });
    await p.reload();
    const status = await p.evaluate(() => [0, 1, 2].map(a => window.OnyouCampaign.status(a)));
    assert.deepEqual(Object.keys(status[0].done).sort(), ['blood', 'frogs', 'gnats']);
    assert.equal(status[0].current.id, 'flies');
    assert.deepEqual(Object.keys(status[1].done).sort(), ['darkness', 'hail', 'locusts', 'passover']);
    assert.equal(status[1].current.id, 'blood', '앞의 현장을 아직 가지 않았으면 첫째 재앙부터 안내한다');
    assert.equal(status[2].count, 0);
    // 원정 기록에 나이가 아직 없으면 첫째 재앙에서 나이를 고르며 시작한다.
    await p.locator('#title-more > summary').tap();
    await p.locator('#campaign-open').tap();
    assert.equal(await p.evaluate(() => window.OnyouCampaign.tier()), null);
    // 예전 장면의 저장은 그대로다.
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.dust-yard.v1.0')).lamp), true);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')).palace.chapter), 9);
  } finally { await context.close(); }
}

// 가족 카드의 글은 승인된 원고 파일과 같아야 한다.
async function familyText() {
  const json = JSON.parse(await fs.readFile(path.join(__dirname, '../../../web/expedition/darkness-family.json'), 'utf8'));
  const window = {};
  new Function('window', 'BO', await fs.readFile(path.join(__dirname, '../../../web/js/darkness-family.js'), 'utf8') + ';window.card=BO.darknessFamily;')(window, {});
  assert.deepEqual(window.card, json, 'darkness-family.js와 darkness-family.json의 글이 달라졌습니다');
}

module.exports = { run, PLANS };

if (require.main === module) (async () => {
  await fs.mkdir(out, { recursive: true });
  await familyText();
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    const only = process.env.CAMPAIGN_AGE;
    const plans = PLANS.filter(plan => only === undefined || String(plan.age) === only);
    const results = [];
    // 박자를 맞추는 조작(끈 당기기, 도르래, 짐끈)이 서로 느려지지 않게 한 나이씩 차례로 한다.
    for (const plan of plans) results.push(await run(browser, origin, plan));
    await oldSaves(browser, origin);
    for (const result of results) console.log(result.plan.name, result.plan.device, '새 게임 → 열 재앙 → 유월절 출발 ·', result.seconds + '초');
    console.log('열 재앙 원정 · ' + results.length + '개 나이 완주, 중단·복귀·두 번 누르기·다시 보기·예전 저장 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
