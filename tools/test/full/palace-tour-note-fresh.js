// 크리스마스 최종판 (12-17) · 원정 궁전 장면 아래 안내 글 (.palace-tour-need): 할 일을 마치면 옛 할 일 글이 남지 않는다.
// 아이 흉내 12~17판에서 찾음: 흑암 어두운 방 사진을 남긴 뒤에도 "어두운 방 쪽도 사진으로 한 장 남겨요."가 그대로 남았다.
// 누르고 나면 보이는 안내 글만 지금 남은 할 일로 고치거나 숨긴다. 숨은 글은 지금처럼 '다음'을 누를 때만 나온다. 새 문구 없음.
// 1) 흑암 8~10세 360: 어두운 방 원을 먼저 짚어도 숨은 글은 숨은 채 → 옅은 '다음'으로 글이 보임 → 사진을 남기면 글이 사라짐.
//    빛이 있는 거처: 옅은 '다음'으로 '사진을 한 장 남겨요' → 원만 짚으면 그대로 → 사진을 남기면 '밝은 집에 표식을 놓아요'로 바뀜 → 표식을 놓으면 사라짐.
// 2) 흑암 11~13세 360: 어두운 방에서 '다음'을 누르면 글이 보임 → 사진을 남기면 사라짐.
// 3) 우박 8~10세 360: 우박 맞은 밭과 고센 밭에서 옅은 '다음'으로 글이 보임 → 흔적을 찍으면 사라짐.
// 4) 떠나라고 한 밤 8~10세 360: 문은 셋을 다 짚어야, 행렬은 가축과 아이들을 다 짚어야 글이 사라짐 (하나만 짚으면 그대로).
//    아이들은 밀기 직후처럼 합성 click 없이 짧은 터치(pointerdown·pointerup)만으로 짚는다 (palace-midnight.js가 pointerup으로 기록하는 길).
// 5) 메뚜기 8~10세 360: 동풍 칸에서 옅은 '다음'으로 글이 보임 → 손잡이를 자판(Home)으로 옮겨 기록하면 사라짐.
// 장면마다 끝에서 문서에 붙은 안내 글 듣기가 하나뿐인지 본다 (지난 화면의 듣기는 스스로 떨어진다).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-tour-note-fresh');
const ORDER = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const DOOR = ['왼쪽 문설주의 표식', '문 위의 표식', '오른쪽 문설주의 표식'];

async function seed(p, origin, age, at) {
  await p.goto(origin + '/index.html');
  await p.evaluate(({age, at, order}) => {
    const done = Object.fromEntries(order.slice(0, order.indexOf(at)).map(k => [k, true]));
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at, departed:false}}}));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:false}));
  }, {age, at, order:ORDER});
  await p.reload();
  await p.locator('#campaign-open').tap();
  await p.locator('#campaign-continue').tap();
}
// 재앙 장면: 예상을 고르고 현장으로 (campaign/scenes.js의 enterScene과 같다).
async function enterScene(p, view) {
  if (await p.locator(view).count()) return;
  await p.locator('.palace-panel .palace-option').first().tap();
  await S.palaceNext(p).tap();
  await p.locator(view).waitFor();
}
// 세 친구 짐 꾸리기 (campaign/scenes.js의 pack과 같다).
async function pack(p) {
  await S.button(p, '세 친구 짐 꾸리기').tap();
  await p.locator('[data-pack-start]').tap();
  const tie = p.locator('[data-pack-tie]'), box = p.locator('[data-pack-route]');
  await p.locator('[data-pack-tie][data-pack-window="open"]').waitFor({timeout:20000}); await tie.tap();
  for (let i = 0; i < 6 && !(await box.count()); i++) {
    await p.locator('[data-pack-tie][data-pack-window="open"]').waitFor({timeout:20000}).catch(() => {});
    if (!(await box.count()) && await tie.isEnabled()) await tie.tap();
    await p.waitForTimeout(300);
  }
}
// 문서에 붙은 안내 글 듣기 수 (누름 듣기 기준). 지금 화면의 것 하나만 남아야 한다.
async function noteListeners(p) {
  const cdp = await p.context().newCDPSession(p);
  try {
    const {result} = await cdp.send('Runtime.evaluate', {expression:'document', objectGroup:'tour-note'}); // 무리 이름이 있어야 듣기 함수가 함께 온다
    const {listeners} = await cdp.send('DOMDebugger.getEventListeners', {objectId:result.objectId});
    return listeners.filter(l => l.type === 'click' && l.useCapture && /tourNote/.test(l.handler?.description || '')).length;
  } finally { await cdp.detach(); }
}

async function play(browser, origin, {scene, age, name}) {
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const what = name;
  const next = S.palaceNext(p), note = p.locator('.palace-tour-need');
  const settle = () => p.waitForTimeout(300);
  const shot = file => p.screenshot({path:path.join(out, file), quality:86});
  const shows = async (want, where) => {
    assert.equal(await note.isVisible(), true, where + ': 안내 글이 안 보임');
    assert.match(await note.innerText(), want, where + ': 안내 글');
  };
  const gone = async where => {
    assert.equal(await note.isVisible(), false, where + ': 옛 안내 글이 남음 (' + (await note.textContent()) + ')');
    assert.equal(await note.textContent(), '', where + ': 숨은 안내 글에 옛 글이 남음');
  };
  const listening = async where => {
    const n = await noteListeners(p);
    assert.equal(n, 1, where + ': 안내 글 듣기가 ' + n + '개');
  };
  let line;
  if (scene === 'darkness') {
    const take = p.locator('.pf-tools').getByRole('button', {name:'사진 남기기', exact:true});
    const pins = p.locator('.palace-picture .pf-pin');
    await seed(p, origin, age, 'darkness');
    await S.chapterTitle(p, '사흘 동안의 어둠');
    await p.locator('.palace-panel .palace-option').first().tap(); await next.tap();
    await p.locator('[data-darkness-view=room]').waitFor(); await settle();
    assert.equal(await note.isVisible(), false, what + ' 어두운 방 들어옴: 안내 글이 보임');
    await pins.first().tap(); await settle();
    assert.equal(await note.isVisible(), false, what + ' 어두운 방 원을 먼저 짚음: 숨은 안내 글이 나타남');
    await next.tap(); await settle();
    assert.equal(await p.locator('[data-darkness-view=room]').count(), 1, what + " 어두운 방: 남기기 전 '다음'으로 방을 떠남");
    await shows(/어두운 방 쪽도 사진으로 한 장 남겨요/, what + " 어두운 방 '다음'");
    if (age === 0) await shot('1-어두운방-다음.jpg');
    await take.tap(); await settle();
    await gone(what + ' 어두운 방 사진을 남긴 뒤');
    if (age === 0) await shot('1-어두운방-남긴뒤.jpg');
    if (age !== 0) {
      await listening(what + ' 어두운 방');
      line = what + " 어두운 방 '다음'으로 글 → 사진을 남기면 사라짐";
    } else {
      await next.tap(); await p.locator('[data-darkness-view=light]').waitFor(); await settle();
      assert.equal(await note.isVisible(), false, what + ' 빛이 있는 거처 들어옴: 안내 글이 보임');
      await next.tap(); await settle();
      await shows(/빛이 있는 거처에서 사진을 한 장 남겨요/, what + " 빛이 있는 거처 '다음'");
      await p.locator('.pf-tools, .palace-picture').getByRole('button', {name:'아이를 바라보는 여인'}).first().tap(); await settle();
      await shows(/빛이 있는 거처에서 사진을 한 장 남겨요/, what + ' 빛이 있는 거처 원만 짚음');
      await take.tap(); await settle();
      await shows(/밝은 집에 표식을 놓아요/, what + ' 빛이 있는 거처 사진을 남긴 뒤 (남은 할 일)');
      await p.locator('[data-mark-bright-home]').tap(); await settle();
      await gone(what + ' 표식을 놓은 뒤');
      await shot('2-표식뒤.jpg');
      const before = await p.locator('.palace-panel').evaluate(n => n.textContent);
      await next.tap();
      await p.waitForFunction(text => document.querySelector('.palace-panel')?.textContent !== text, before);
      await settle();
      await gone(what + ' 다음 이야기');
      await listening(what + ' 다음 이야기');
      line = what + " 어두운 방 사진 → 글 사라짐, 빛이 있는 거처 사진 → '표식' 글로 바뀜 → 표식 → 사라짐";
    }
  } else if (scene === 'hail') {
    const tool = label => p.locator('.pf-tools').getByRole('button', {name:label, exact:true});
    await seed(p, origin, age, 'hail');
    await S.chapterTitle(p, '들판을 때린 우박');
    await S.turn(p);
    await enterScene(p, '[data-hail-view=field]');
    await p.locator('.hail-loupe').waitFor(); await settle();
    assert.equal(await note.isVisible(), false, what + ' 우박 밭 들어옴: 안내 글이 보임');
    await next.tap(); await settle();
    await shows(/확대경으로 우박 맞은 밭의 흔적을 찾아 찍어요/, what + " 우박 밭 '고센 밭으로'");
    await tool('찾아 줘').tap(); await settle();
    await shows(/확대경으로 우박 맞은 밭의 흔적을 찾아 찍어요/, what + " 우박 밭 '찾아 줘'만 누름");
    await tool('흔적 찍기').tap(); await settle();
    await gone(what + ' 우박 밭 흔적을 찍은 뒤');
    await shot('3-우박밭-찍은뒤.jpg');
    await next.tap(); await p.locator('[data-hail-view=goshen]').waitFor(); await settle();
    assert.equal(await note.isVisible(), false, what + ' 고센 밭 들어옴: 안내 글이 보임');
    await next.tap(); await settle();
    await shows(/확대경을 옮겨 고센의 밭을 찍어요/, what + " 고센 밭 '다음'");
    await tool('찾아 줘').tap(); await settle();
    await tool('흔적 찍기').tap(); await settle();
    await gone(what + ' 고센 밭을 찍은 뒤');
    await listening(what + ' 고센 밭');
    line = what + " 우박 밭·고센 밭 '다음'으로 글 → 흔적을 찍으면 사라짐";
  } else if (scene === 'midnight') {
    await seed(p, origin, age, 'passover');
    await S.passoverRoom(p);
    await S.chapterTitle(p, '떠나라고 한 밤');
    await p.locator('[data-midnight-view=door]').waitFor(); await settle();
    await next.tap(); await settle();
    await shows(/문에서 표식이 있는 세 곳을 모두 짚어요/, what + " 문 '다음'");
    await S.button(p, DOOR[0]).tap(); await settle();
    await shows(/문에서 표식이 있는 세 곳을 모두 짚어요/, what + ' 문 하나 짚은 뒤');
    for (const label of DOOR.slice(1)) await S.button(p, label).tap();
    await settle();
    await gone(what + ' 문 셋 다 짚은 뒤');
    await S.turn(p);
    await enterScene(p, '[data-midnight-view=mourn]');
    await next.tap(); await p.locator('[data-midnight-view=sheltered]').waitFor();
    await S.turn(p); await S.turn(p);
    await p.locator('.palace-panel .palace-option').first().tap();
    await p.locator('[data-midnight-view=family]').waitFor();
    await pack(p);
    await S.turn(p);
    await p.locator('[data-midnight-view=road]').waitFor(); await settle();
    assert.equal(await note.isVisible(), false, what + ' 행렬 들어옴: 안내 글이 보임');
    await next.tap(); await settle();
    await shows(/행렬에서 아이들과 가축을 찾아 짚어요/, what + " 행렬 '다음'");
    await S.button(p, '사람들 곁의 가축').tap(); await settle();
    await shows(/행렬에서 아이들과 가축을 찾아 짚어요/, what + ' 가축만 짚은 뒤');
    await S.button(p, '오른쪽 살피기').tap(); await settle();
    // 합성 click 없이 짧은 터치만 (pointerType touch, 움직임 0)
    await S.button(p, '어른과 함께 걷는 아이들').evaluate(n => {
      const r = n.getBoundingClientRect();
      const o = {pointerId:41, pointerType:'touch', isPrimary:true, button:0, clientX:r.left + r.width / 2, clientY:r.top + r.height / 2, bubbles:true, cancelable:true, composed:true};
      n.dispatchEvent(new PointerEvent('pointerdown', o)); n.dispatchEvent(new PointerEvent('pointerup', o));
    });
    await settle();
    assert.equal(await p.locator('[data-midnight-todo]').count(), 0, what + ' 아이들을 짧은 터치로 짚은 뒤: 기록되지 않음');
    await gone(what + ' 아이들까지 짚은 뒤 (짧은 터치)');
    await shot('4-행렬-다짚음.jpg');
    await listening(what + ' 행렬');
    line = what + ' 문 셋·행렬 가축과 아이들(짧은 터치)을 다 짚으면 글이 사라짐 (하나만 짚으면 그대로)';
  } else if (scene === 'locust') {
    await seed(p, origin, age, 'locusts');
    await S.chapterTitle(p, '해를 가린 메뚜기 떼');
    for (let i = 0; i < 3; i++) await S.turn(p);
    await enterScene(p, '[data-locust-view=east]'); await settle();
    assert.equal(await note.isVisible(), false, what + ' 동풍 칸 들어옴: 안내 글이 보임');
    await next.tap(); await settle();
    await shows(/손잡이를 옮겨 동풍의 방향을 기록해요/, what + " 동풍 칸 '다음'");
    const slider = p.locator('.locust-track input[type=range]');
    await slider.focus(); await p.keyboard.press('Home'); await settle();
    assert.equal(await p.locator('[data-locust-todo]').count(), 0, what + ' 손잡이를 자판으로 옮긴 뒤: 기록되지 않음');
    await gone(what + ' 손잡이를 자판으로 옮겨 기록한 뒤');
    await listening(what + ' 동풍 칸');
    line = what + " 동풍 칸 '다음'으로 글 → 손잡이를 자판으로 옮겨 기록하면 사라짐";
  }
  assert.deepEqual(errors, []);
  await p.close();
  return line;
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const c of [
      {scene:'darkness', age:0, name:'흑암 8~10세'},
      {scene:'darkness', age:1, name:'흑암 11~13세'},
      {scene:'hail', age:0, name:'우박 8~10세'},
      {scene:'midnight', age:0, name:'떠나라고 한 밤 8~10세'},
      {scene:'locust', age:0, name:'메뚜기 8~10세'},
    ]) lines.push(await play(browser, origin, c));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('원정 궁전 장면 안내 글이 할 일을 마치면 사라짐 · 5건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
