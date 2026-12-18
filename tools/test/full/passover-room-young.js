// 크리스마스 최종판 (12-17) · 열째 재앙 유월절 방 (원정, 8~10세): 휴의 관찰경에서 지금 그림의 단서를 찾고 나면 아직 찾지 않은
// 단서 이름이 금빛으로 빛나고(찾는 동안에는 그 그림에 집중하게 빛내지 않음), 선택 놀이 '휴와 차림 맞춰 보기'는 옅다.
// 세 단서를 다 찾으면 '방 전체 보기'가 진하다.
// 차림 수첩에서 세 그림을 다 맞추면 '관찰경으로'가 진하다. '가족이 기다리는 밤'이 끝나면 '방으로'가 진하고 '다시 보기'는 옅다.
// 아이 흉내 15판에서 찾음: 한 단서를 찾은 뒤 진한 '휴와 차림 맞춰 보기'만 거듭 누르고, 옅은 '문'·'식탁'은 누르지 않았다.
// 고치기 전에는 수첩 단추가 언제나 진하고, 남은 단서 이름에는 표시가 없었다. 새 문구 없음.
// 1) 8~10세 360×740: 가족 이야기를 끝까지 본다 → '방으로' 진함 → 방. 셋째 원(떠날 차림) → 관찰경: 짚기 전에는 금빛 이름 없음.
//    신을 짚으면 '문'·'식탁'이 금빛·빛남, 수첩 단추가 보이되 옅다. 수첩에서 세 그림을 맞추면 '관찰경으로' 진함.
//    '문'을 열면 짚기 전까지 금빛 없음, 문 위쪽 자국을 짚으면 '식탁'만 금빛. 식탁의 구운 양을 짚으면 금빛이 다 꺼지고
//    '방 전체 보기' 진함.
//    방으로 돌아오면 '그 밤의 기록으로'를 누를 수 있다.
// 2) 8~10세 320×568 동작 줄이기: 이야기는 멈춘 그림으로 열리고 '방으로'가 진하다. 관찰경의 남은 단서는 금빛이되 깜빡이지 않는다.
// 3) 11~13세 360×740: 처음 모양은 그대로다 (금빛 테 없음, 수첩 단추 진함, '방 전체 보기' 옅음, 이야기 끝에도 '다시 보기' 진함).
//    12-18 고침 72: 세 단서를 다 찾은 뒤에만 '방 전체 보기'가 진하고 수첩 단추는 옅다 (금빛 테는 끝까지 없음).
//    수첩의 세 그림을 다 맞추면 '관찰경으로'가 진하고, 돌아온 뒤 '휴의 차림 수첩 다시 보기'도 옅다.
//    아이 흉내 75판 (11~13세)이 세 단서를 찾은 뒤 진한 수첩 단추만 따라 수첩에서 약 110초 맴돌았다.
//    (12-17에는 '다 찾아도 바뀌지 않는다'를 보았다. 고침 72로 끝 모양만 새 설계에 맞게 바꾸고, 처음 모양은 그대로 본다.)
// 4) 14~19세 390×844: 3)과 같다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/passover-room-young');
const GOLD = 'rgb(255, 207, 92)', DARK = 'rgb(36, 72, 62)', PAPER = 'rgb(255, 249, 232)';
const STORY_DARK = 'rgb(32, 73, 72)', STORY_PAPER = 'rgb(255, 250, 240)';
// 관찰경 그림에서 짚는 자리 (그림 틀 비율): 문 위쪽 가로대, 식탁의 구운 양, 화면 왼쪽 발의 신.
const TAPS = {0:[.51, .26], 1:[.60, .35], 2:[.32, .87]};

async function seed(p, origin, age) {
  await p.goto(origin + '/index.html');
  await p.evaluate(age => {
    const done = {blood:true, frogs:true, gnats:true, flies:true, livestock:true, boils:true, hail:true, locusts:true, darkness:true};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:false}}}));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:false}));
  }, age);
  await p.reload();
  await p.locator('#campaign-open').tap();
  await p.locator('#campaign-continue').tap();
  await p.locator('.po-meal').waitFor();
}

async function play(browser, origin, {age, width, height, reduced, name}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR',
    reducedMotion:reduced ? 'reduce' : 'no-preference'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const what = name, young = age === 0;
  const bg = loc => loc.evaluate(n => getComputedStyle(n).backgroundColor);
  const settle = () => p.waitForTimeout(250);
  const lens = p.locator('dialog.po-lens[open]');
  const tab = label => lens.locator('.po-lens-choices').getByRole('button', {name:label, exact:true});
  const exit = lens.locator('header').getByRole('button', {name:'방 전체 보기', exact:true});
  const kit = lens.locator('.po-kit-enter button');
  const look = loc => loc.evaluate(n => ({border:getComputedStyle(n).borderTopColor, glow:getComputedStyle(n).animationName,
    todo:n.hasAttribute('data-todo'), pressed:n.getAttribute('aria-pressed') === 'true'}));
  // 금빛이어야 할 단서 이름과 아니어야 할 이름을 함께 본다.
  async function tabs(goldOnes, where) {
    for (const label of ['문', '식탁', '떠날 차림']) {
      const t = await look(tab(label));
      if (goldOnes.includes(label)) {
        assert.equal(t.border, GOLD, where + ": '" + label + "'이 금빛이 아님 " + t.border);
        assert.equal(t.glow, reduced ? 'none' : 'young-tab', where + ": '" + label + "' 빛남 " + t.glow);
      } else {
        assert.notEqual(t.border, GOLD, where + ": '" + label + "'이 금빛");
      }
    }
  }
  async function find(i, where) {
    const target = i === 2 ? lens.locator('.po-attire img') : lens.locator('.po-lens-frame');
    await target.waitFor();
    const box = await target.boundingBox();
    await p.touchscreen.tap(box.x + box.width * TAPS[i][0], box.y + box.height * TAPS[i][1]);
    await lens.locator(i === 2 ? '.po-mark[data-part="foot"]' : '.po-spot-marks .po-mark').first().waitFor()
      .catch(() => { throw new Error(where + ': 그림에서 짚지 못함'); });
    await settle();
  }
  await seed(p, origin, age);
  const shot = async file => { if (young && !reduced) await p.screenshot({path:path.join(out, file), quality:86}); };
  const older = async file => p.screenshot({path:path.join(out, (age === 1 ? '11-13세-' : '14-19세-') + file), quality:86});

  // 가족이 기다리는 밤 (선택 이야기)
  await p.locator('.po-night-open').tap();
  const story = p.locator('dialog.po-night[open]');
  await story.waitFor();
  const toggle = story.locator('.night-toggle'), home = story.getByRole('button', {name:'방으로', exact:true});
  if (!reduced) {
    assert.equal(await story.evaluate(d => d.hasAttribute('data-ended')), false, what + ' 이야기: 보는 중인데 끝 표시');
    assert.equal(await bg(toggle), STORY_DARK, what + " 이야기: 보는 중 '잠깐 멈춤'이 진하지 않음");
    assert.equal(await bg(home), STORY_PAPER, what + " 이야기: 보는 중 '방으로'가 진함");
  }
  await p.locator('dialog.po-night[open][data-ended]').waitFor({timeout:20000});
  assert.equal((await toggle.innerText()).trim(), '다시 보기', what + ' 이야기 끝: 단추 이름');
  if (young) {
    assert.equal(await story.evaluate(d => d.hasAttribute('data-young')), true, what + ' 이야기: 8~10세 표시가 없음');
    assert.equal(await bg(home), STORY_DARK, what + " 이야기 끝: '방으로'가 진하지 않음");
    assert.equal(await bg(toggle), STORY_PAPER, what + " 이야기 끝: '다시 보기'가 아직 진함");
  } else {
    assert.equal(await story.evaluate(d => d.hasAttribute('data-young')), false, what + ' 이야기: 8~10세 표시가 붙음');
    assert.equal(await bg(toggle), STORY_DARK, what + " 이야기 끝: '다시 보기'가 바뀜");
    assert.equal(await bg(home), STORY_PAPER, what + " 이야기 끝: '방으로'가 바뀜");
  }
  await shot('1-가족이야기-끝.jpg');
  await home.tap();
  await p.locator('dialog.po-night').waitFor({state:'detached'});

  // 관찰경: 셋째 원 (떠날 차림)
  await p.locator('.po-pin').nth(2).tap();
  await lens.waitFor(); await settle();
  assert.equal(await lens.evaluate(d => d.hasAttribute('data-young')), young, what + ' 관찰경: 8~10세 표시');
  if (!young) {
    assert.equal(await lens.locator('[data-todo]').count(), 0, what + ' 관찰경: 표시가 붙음');
    await tabs([], what + ' 관찰경');
    await find(2, what + ' 떠날 차림');
    assert.equal(await bg(kit), DARK, what + ": '휴와 차림 맞춰 보기'가 바뀜");
    assert.equal(await bg(exit), PAPER, what + ": 단서가 남았는데 '방 전체 보기'가 바뀜");
    await older('1-신을짚은뒤.jpg');
    await tab('문').tap(); await settle(); await find(0, what + ' 문');
    assert.equal(await lens.evaluate(d => d.hasAttribute('data-done')), false, what + ': 식탁이 남았는데 다 찾음 표시가 붙음');
    assert.equal(await bg(exit), PAPER, what + ": 식탁이 남았는데 '방 전체 보기'가 진함");
    await tabs([], what + ' 문 자국을 짚은 뒤');
    await tab('식탁').tap(); await settle(); await find(1, what + ' 식탁');
    // 12-18 고침 72: 세 단서를 다 찾으면 '방 전체 보기'가 진하고 수첩 단추는 옅다. 금빛 테는 끝까지 붙이지 않는다.
    assert.equal(await lens.evaluate(d => d.hasAttribute('data-done')), true, what + ': 세 단서를 다 찾았는데 다 찾음 표시가 없음');
    assert.equal(await lens.locator('[data-todo]').count(), 0, what + ' 세 단서를 다 찾은 뒤: 금빛 테 표시가 붙음');
    await tabs([], what + ' 세 단서를 다 찾은 뒤');
    assert.equal(await bg(exit), DARK, what + ": 세 단서를 다 찾은 뒤 '방 전체 보기'가 진하지 않음");
    await tab('떠날 차림').tap(); await settle();
    assert.equal(await kit.isVisible(), true, what + " 다 찾은 뒤 '떠날 차림': 수첩 단추가 없음");
    assert.equal(await bg(kit), PAPER, what + " 세 단서를 다 찾은 뒤: '휴와 차림 맞춰 보기'가 옅지 않음");
    assert.equal(await bg(exit), DARK, what + " 다 찾은 뒤 '떠날 차림': '방 전체 보기'가 진하지 않음");
    await older('2-세단서-다찾음.jpg');
    if (!reduced) {
      // 차림 수첩: 다 맞추기 전에는 '관찰경으로' 옅음, 세 그림을 다 맞추면 진함.
      await kit.tap();
      const book = p.locator('dialog.po-kit[open]');
      await book.waitFor();
      const back = book.getByRole('button', {name:'관찰경으로', exact:true});
      assert.equal(await book.evaluate(d => d.hasAttribute('data-young')), false, what + ' 차림 수첩: 8~10세 표시가 붙음');
      assert.equal(await book.locator('.kit-help').count(), 0, what + ' 차림 수첩: 맞출 자리를 밝혀 줌');
      assert.equal(await bg(back), PAPER, what + " 차림 수첩: 맞추기 전 '관찰경으로'가 진함");
      for (const [card, spot] of [['신', '발에 놓기'], ['지팡이', '손에 놓기'], ['띠', '허리에 놓기']]) {
        assert.equal(await bg(back), PAPER, what + " 차림 수첩: '" + card + "' 전에 '관찰경으로'가 진함");
        await book.getByRole('button', {name:card, exact:true}).tap();
        await book.getByRole('button', {name:spot, exact:true}).tap();
        await settle();
      }
      assert.equal(await book.evaluate(d => d.hasAttribute('data-done')), true, what + ' 차림 수첩: 세 그림을 맞췄는데 표시가 없음');
      assert.equal(await bg(back), DARK, what + " 차림 수첩: 세 그림을 맞춘 뒤 '관찰경으로'가 진하지 않음");
      await older('3-차림수첩-다맞춤.jpg');
      await back.tap();
      await book.waitFor({state:'detached'});
      assert.equal((await kit.innerText()).trim(), '휴의 차림 수첩 다시 보기');
      assert.equal(await bg(kit), PAPER, what + " 수첩에서 돌아온 뒤: '휴의 차림 수첩 다시 보기'가 진함");
      assert.equal(await bg(exit), DARK, what + " 수첩에서 돌아온 뒤: '방 전체 보기'가 진하지 않음");
    }
    await exit.tap(); await lens.waitFor({state:'detached'});
    assert.equal(await p.getByRole('button', {name:'그 밤의 기록으로', exact:true}).isEnabled(), true);
    assert.deepEqual(errors, []);
    await p.close();
    return what + " 처음 그대로 (금빛 테 없음·수첩 단추 진함) → 세 단서를 다 찾으면 '방 전체 보기' 진함·수첩 단추 옅음 → 수첩 다 맞추면 '관찰경으로' 진함";
  }
  await tabs([], what + ' 관찰경 처음 (짚기 전)');
  assert.equal(await lens.locator('[data-todo]').count(), 3, what + ' 관찰경 처음: 남은 단서 표시가 셋이 아님');
  assert.equal((await look(tab('떠날 차림'))).pressed, true, what + " 관찰경 처음: '떠날 차림'을 보고 있지 않음");
  assert.equal(await kit.isVisible(), false, what + ' 관찰경 처음: 짚기 전에 수첩 단추가 보임');
  await shot('2-관찰경-처음.jpg');
  await find(2, what + ' 떠날 차림');
  assert.equal((await look(tab('떠날 차림'))).todo, false, what + " 신을 짚은 뒤: '떠날 차림'에 표시가 남음");
  await tabs(['문', '식탁'], what + ' 신을 짚은 뒤');
  assert.equal(await kit.isVisible(), true, what + ' 신을 짚은 뒤: 수첩 단추가 없음');
  assert.equal(await bg(kit), PAPER, what + " 신을 짚은 뒤: '휴와 차림 맞춰 보기'가 옅지 않음");
  assert.equal(await bg(exit), PAPER, what + " 신을 짚은 뒤: '방 전체 보기'가 진함");
  await shot('3-신을짚은뒤.jpg');

  // 차림 수첩: 세 그림을 맞춘다
  if (!reduced) {
    await kit.tap();
    const book = p.locator('dialog.po-kit[open]');
    await book.waitFor();
    const back = book.getByRole('button', {name:'관찰경으로', exact:true});
    assert.equal(await book.evaluate(d => d.hasAttribute('data-young')), true, '차림 수첩: 8~10세 표시가 없음');
    assert.equal(await bg(back), PAPER, "차림 수첩: 맞추기 전 '관찰경으로'가 진함");
    for (const [card, spot] of [['신', '발에 놓기'], ['지팡이', '손에 놓기'], ['띠', '허리에 놓기']]) {
      await book.getByRole('button', {name:card, exact:true}).tap();
      await book.getByRole('button', {name:spot, exact:true}).tap();
      await settle();
    }
    assert.equal(await book.evaluate(d => d.hasAttribute('data-done')), true, '차림 수첩: 세 그림을 맞췄는데 표시가 없음');
    assert.equal(await bg(back), DARK, "차림 수첩: 세 그림을 맞춘 뒤 '관찰경으로'가 진하지 않음");
    await shot('4-차림수첩-다맞춤.jpg');
    await back.tap();
    await book.waitFor({state:'detached'});
    assert.equal((await kit.innerText()).trim(), '휴의 차림 수첩 다시 보기');
    assert.equal(await bg(kit), PAPER, "수첩에서 돌아온 뒤: '휴의 차림 수첩 다시 보기'가 진함");
  }

  // 문과 식탁
  await tab('문').tap(); await settle();
  assert.equal((await look(tab('문'))).pressed, true, what + " '문'을 연 뒤: 문을 보고 있지 않음");
  await tabs([], what + " '문'을 연 뒤 (짚기 전)");
  await find(0, what + ' 문');
  assert.equal((await look(tab('문'))).todo, false, what + " 문 자국을 짚은 뒤: '문'에 표시가 남음");
  await tabs(['식탁'], what + ' 문 자국을 짚은 뒤');
  assert.equal(await bg(exit), PAPER, what + " 문 자국을 짚은 뒤: '방 전체 보기'가 벌써 진함");
  await tab('식탁').tap(); await settle();
  await tabs([], what + " '식탁'을 연 뒤");
  await find(1, what + ' 식탁');
  assert.equal(await lens.locator('[data-todo]').count(), 0, what + ' 세 단서를 다 찾은 뒤: 표시가 남음');
  assert.equal(await lens.evaluate(d => d.hasAttribute('data-done')), true, what + ' 세 단서를 다 찾은 뒤: 다 찾음 표시가 없음');
  assert.equal(await bg(exit), DARK, what + " 세 단서를 다 찾은 뒤: '방 전체 보기'가 진하지 않음");
  assert.equal(await bg(kit), PAPER, what + " 세 단서를 다 찾은 뒤: 수첩 단추가 진함");
  await shot('5-세단서-다찾음.jpg');
  await exit.tap(); await lens.waitFor({state:'detached'});
  const night = p.getByRole('button', {name:'그 밤의 기록으로', exact:true});
  assert.equal(await night.isEnabled(), true, what + " 방: '그 밤의 기록으로'를 누를 수 없음");
  await shot('6-방-그밤으로.jpg');
  assert.deepEqual(errors, []);
  await p.close();
  return what + (reduced ? " 멈춘 이야기 '방으로' 진함, 남은 단서 금빛(깜빡임 없음) → 다 찾으면 '방 전체 보기' 진함"
    : " 이야기 끝 '방으로' 진함 → 남은 단서 금빛·수첩 단추 옅음 → 수첩 다 맞추면 '관찰경으로' 진함 → 다 찾으면 '방 전체 보기' 진함");
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const c of [
      {age:0, width:360, height:740, reduced:false, name:'8~10세 360'},
      {age:0, width:320, height:568, reduced:true, name:'8~10세 320 동작 줄이기'},
      {age:1, width:360, height:740, reduced:false, name:'11~13세 360'},
      {age:2, width:390, height:844, reduced:false, name:'14~19세 390'},
    ]) lines.push(await play(browser, origin, c));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('열째 재앙 유월절 방 8~10세 남은 단서 금빛·선택 놀이 옅게·끝나면 나가는 단추 진하게, 11세 이상은 다 찾은 뒤에만 나가는 단추 진하게 · 4건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
