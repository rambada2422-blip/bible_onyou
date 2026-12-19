// 고침 125 (12-20): 원정 유월절 방 (열째 재앙) — 세 단서를 다 찾고 관찰경을 닫은 그때 '그 밤의 기록으로'가 창 안.
// 봇 227판 (11~13세 280×520, 첫 화면부터)에서 찾았다. 고치기 전에는 셋째 단서를 짚고 '방 전체 보기'로 나오면
// '그 밤의 기록으로'가 280×520에서 위 10px만 보였고 568×320에서 아래 8px이 잘렸다 (모든 나이 같음).
// 1) 11~13세 280×520 손가락: 방에 온 그때와 두 단서만 찾고 닫은 때는 창이 그대로 (단서가 남았으면 옮기지 않음),
//    문 그림에서 짚을 자리 셋이 창 안이고 문 위쪽을 짚으면 기록, 닫은 그때 '그 밤의 기록으로'가 켜지고 다 창 안,
//    누르면 그 밤 (궁전)으로 간다.
// 2) 8~10세 280×520 손가락, 3) 14~19세 568×320 가로 손가락: 닫은 그때 '그 밤의 기록으로'가 다 창 안.
// 4) 11~13세 280×520 키보드: 마지막 단서를 Enter로 짚고 Esc로 닫아도 '그 밤의 기록으로'가 다 창 안.
// 5) 11~13세 360×740: 이미 창 안이면 창은 그대로 (가까운 쪽으로만 옮김).
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/passover-room-narrow');
// 관찰경 그림에서 짚는 자리 (그림 틀 비율): 문 위쪽 가로대, 식탁의 구운 양, 화면 왼쪽 발의 신 (passover-room-young.js와 같음).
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

async function play(browser, origin, {age, width, height, keyboard, already, name}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const settle = () => p.waitForTimeout(300);
  const lens = p.locator('dialog.po-lens[open]');
  const exit = lens.locator('header').getByRole('button', {name:'방 전체 보기', exact:true});
  const night = p.getByRole('button', {name:'그 밤의 기록으로', exact:true});
  // 방 그림 (세 핀 자리)의 위치로 창이 움직였는지 본다. 문서 자체는 스크롤되지 않고 화면 안쪽 칸이 스크롤된다.
  const pinsTop = () => p.locator('.po-pins').evaluate(e => Math.round(e.getBoundingClientRect().top));
  const nextBox = () => p.evaluate(() => {
    const b = [...document.querySelectorAll('.po-screen button')].find(n => /그 밤의 기록으로|단서 \d개 더/.test(n.textContent));
    const r = b.getBoundingClientRect();
    return {text:b.textContent.trim(), disabled:b.disabled, top:Math.round(r.top), bottom:Math.round(r.bottom), win:innerHeight,
      full:r.height > 0 && r.top >= -1 && r.bottom <= innerHeight + 1};
  });
  async function find(i, where) {
    const target = i === 2 ? lens.locator('.po-attire img') : lens.locator('.po-lens-frame');
    await target.waitFor();
    const box = await target.boundingBox();
    await p.touchscreen.tap(box.x + box.width * TAPS[i][0], box.y + box.height * TAPS[i][1]);
    await lens.locator(i === 2 ? '.po-mark[data-part="foot"]' : '.po-spot-marks .po-mark').first().waitFor()
      .catch(() => { throw new Error(where + ': 그림에서 짚지 못함'); });
    await settle();
  }
  async function shut() { await exit.tap(); await lens.waitFor({state:'detached'}); await settle(); }
  try {
    await seed(p, origin, age);
    await settle();
    const land = await pinsTop();
    let box = await nextBox();
    assert.equal(box.disabled, true, name + ' 방에 온 그때: 다음 단추가 벌써 켜짐');
    assert.equal(box.text, '단서 3개 더 찾아보세요 · 0/3', name + ' 방에 온 그때: 다음 단추 글');
    // 떠날 차림 (셋째 핀) → 식탁 (둘째 핀). 단서가 남았으면 닫아도 창은 그대로다.
    await p.locator('.po-pin').nth(2).tap(); await lens.waitFor(); await settle();
    await find(2, name + ' 떠날 차림'); await shut();
    await p.locator('.po-pin').nth(1).tap(); await lens.waitFor(); await settle();
    await find(1, name + ' 식탁'); await shut();
    assert.equal(await pinsTop(), land, name + ' 두 단서만 찾고 닫은 뒤: 창이 움직임 (단서가 남았는데 옮김)');
    box = await nextBox();
    assert.equal(box.disabled, true, name + ' 두 단서 뒤: 다음 단추가 켜짐');
    assert.equal(box.text, '단서 1개 더 찾아보세요 · 2/3', name + ' 두 단서 뒤: 다음 단추 글');
    // 문 핀 → 관찰경 문 그림: 짚을 자리 셋이 창 안
    await p.locator('.po-pin').nth(0).tap(); await lens.waitFor(); await settle();
    assert.equal((await p.locator('.po-lens-name').innerText()).trim(), '문에서 표시가 있는 곳을 짚어 보세요.', name + ' 문 그림: 안내 글');
    const spots = await lens.evaluate(d => {
      const q = d.getBoundingClientRect(), top = Math.max(0, q.top), bottom = Math.min(innerHeight, q.bottom);
      return [...d.querySelectorAll('.po-spot-layer .po-attire-spot')].map(s => { const b = s.getBoundingClientRect();
        return {label:s.dataset.label, in:b.width >= 43 && b.height >= 43 && b.top >= top - 1 && b.bottom <= bottom + 1}; });
    });
    assert.deepEqual(spots.map(s => s.label), ['문 위쪽', '왼쪽 기둥', '오른쪽 기둥'], name + ' 문 그림: 짚을 자리');
    assert(spots.every(s => s.in), name + ' 문 그림: 짚을 자리가 창 밖이거나 44px보다 작음 ' + JSON.stringify(spots));
    const before = await pinsTop();
    if (keyboard) {
      await lens.locator('.po-spot-layer .po-attire-spot[data-label="문 위쪽"]').focus();
      await p.keyboard.press('Enter');
      await lens.locator('.po-spot-marks .po-mark').first().waitFor();
      await settle();
      await p.keyboard.press('Escape');
      await lens.waitFor({state:'detached'}); await settle();
    } else {
      await find(0, name + ' 문');
      await shut();
    }
    assert.equal(await p.locator('.po-chips .found').count(), 3, name + ': 세 단서가 기록되지 않음');
    box = await nextBox();
    assert.equal(box.disabled, false, name + " 세 단서 뒤: '그 밤의 기록으로'가 꺼져 있음");
    assert.equal(box.text, '그 밤의 기록으로', name + ' 세 단서 뒤: 다음 단추 글');
    assert(box.full, name + " 세 단서를 다 찾고 닫은 그때: '그 밤의 기록으로'가 창 밖 " + JSON.stringify(box));
    if (already) assert.equal(await pinsTop(), before, name + ': 이미 창 안인데 창이 움직임');
    await p.screenshot({path:path.join(out, name.replace(/[ ·×]+/g, '-') + '.jpg'), quality:80});
    if (!keyboard) {
      await night.tap();
      await p.locator('.po-meal').waitFor({state:'detached'});
    }
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    return name + (already ? ' 창 그대로' : ' 창 안') + ' (' + box.top + '–' + box.bottom + '/' + box.win + ')';
  } finally {
    await p.close();
  }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const c of [
      {age:1, width:280, height:520, name:'11~13세 280×520 손가락'},
      {age:0, width:280, height:520, name:'8~10세 280×520 손가락'},
      {age:2, width:568, height:320, name:'14~19세 568×320 손가락'},
      {age:1, width:280, height:520, keyboard:true, name:'11~13세 280×520 키보드'},
      {age:1, width:360, height:740, already:true, name:'11~13세 360×740 손가락'},
    ]) lines.push(await play(browser, origin, c));
  } finally {
    await browser.close();
  }
  for (const line of lines) console.log(line);
  console.log("유월절 방 세 단서를 다 찾고 관찰경을 닫은 그때 '그 밤의 기록으로'가 창 안 (고침 125) · " + lines.length + '경우 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
