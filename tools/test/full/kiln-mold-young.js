// 크리스마스 최종판 (12-17) · 고센 수첩 모형(수레 퍼즐)의 '틀에서 놓을 순간' (8~10세): 두 번 놓치면 '손으로 고르게 누르기'가 금빛.
// 아이 흉내 50판에서 찾음: 시간표 첫 화면의 '3D 고센 마을 걸어 보기'로 들어가 마당에서 모형을 펴면 처음 만나는 놀이다.
// 시간 맞추기를 놓쳐도 '다지기 시작'만 금빛이고, 시간 맞추기 없는 '손으로 고르게 누르기'는 어두운 보조 단추다.
// 봇은 금빛 '다지기 시작'과 '지금 놓기'만 네 번 거듭 누르다 다른 단추를 찾아 나섰다. 고침 47 (색만 바꿈, 새 문구 없음):
//   1) 처음과 한 번 놓친 뒤에는 예전 그대로다 ('다지기 시작' 금빛, '손으로 고르게 누르기' 보조 색).
//   2) 8~10세는 두 번 놓치면 '손으로 고르게 누르기'가 금빛이고 '다지기 시작'은 보조 색이다. 두 단추 모두 화면 안이다 (390×844, 320×568).
//      더 놓쳐도 그대로이고, 금빛 단추를 눌러 세 겹을 누르면 벽돌을 싣는다.
//   3) 바꾼 뒤에도 다지기는 그대로 된다: 표시가 황동 띠 안일 때 손을 떼면 싣는다.
//   4) 11~13세·14~19세는 몇 번 놓쳐도 예전 그대로다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/kiln-mold-young');
const GOLD = 'rgb(237, 203, 142)', MINOR = 'rgb(51, 67, 68)';
const PRESS = '다지기 시작', SLOW = '손으로 고르게 누르기', LAYER = '흙을 한 겹 누르기';

async function play(browser, origin, plan) {
  const {name, tier, size} = plan;
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  const dialog = p.locator('#rd-dialog[open]');
  const button = label => dialog.getByRole('button', {name:label, exact:true});
  // 두 단추의 색·보조 표시·화면 안 여부
  const look = () => dialog.evaluate((d, names) => Object.fromEntries(names.map(n => {
    const b = [...d.querySelectorAll('button')].find(x => x.textContent.trim() === n);
    if (!b) return [n, null];
    const r = b.getBoundingClientRect();
    return [n, {bg:getComputedStyle(b).backgroundColor, minor:b.classList.contains('minor'), inView:r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + .5 && !b.disabled}];
  })), [PRESS, SLOW]);
  const feedback = () => dialog.locator('.rd-feedback').innerText();
  const loaded = () => p.evaluate(() => JSON.parse(document.getElementById('rd-world').dataset.cart || 'null')?.loaded === true);
  // 한 번 놓치기: 스페이스를 눌렀다 바로 떼면 다지기가 시작되고, 곧바로 다시 누르면 표시가 띠에 닿기 전에 놓는다.
  async function miss() {
    await button(PRESS).press('Space', {delay:30});
    await button('지금 놓기').press('Space', {delay:30});
    await p.waitForFunction(() => document.querySelector('#rd-dialog .rd-feedback')?.textContent.includes('차지 않았다'));
    await button(PRESS).waitFor();
  }
  const expectOld = async (when) => {
    const v = await look();
    assert.equal(v[PRESS].bg, GOLD, name + ' ' + when + ': 다지기 시작은 금빛 ' + JSON.stringify(v));
    assert.equal(v[PRESS].minor, false, name + ' ' + when);
    assert.equal(v[SLOW].bg, MINOR, name + ' ' + when + ': 손으로 고르게 누르기는 보조 색 ' + JSON.stringify(v));
    assert.equal(v[SLOW].minor, true, name + ' ' + when);
    return v;
  };
  const expectNew = async (when) => {
    const v = await look();
    assert.equal(v[SLOW].bg, GOLD, name + ' ' + when + ': 손으로 고르게 누르기가 금빛 ' + JSON.stringify(v));
    assert.equal(v[SLOW].minor, false, name + ' ' + when);
    assert.equal(v[PRESS].bg, MINOR, name + ' ' + when + ': 다지기 시작은 보조 색 ' + JSON.stringify(v));
    assert.equal(v[PRESS].minor, true, name + ' ' + when);
    assert(v[SLOW].inView && v[PRESS].inView, name + ' ' + when + ': 두 단추 모두 화면 안 ' + JSON.stringify(v));
    return v;
  };
  try {
    // 마을에서 모형을 편 기록 → 원정 지도가 2D 수레 지도부터 연다 (kiln-cart-load.js와 같은 준비)
    await p.goto(origin + '/expedition.html#seed');
    await p.evaluate((tier) => {
      localStorage.clear();
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier, sound:false, slots:{}}));
      localStorage.setItem('onyou.goshen-village.v1', JSON.stringify({v:1, step:'puzzle', pos:{x:-7, z:-.2}, seen:['yard'], at:1}));
    }, tier);
    await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road-goshen'; })]);
    await p.locator('#road').waitFor();
    await p.waitForFunction(() => document.getElementById('rd-world').dataset.cart);
    assert(await p.locator('#village-shell').isHidden(), name + ': 모형을 편 기록은 수레 지도부터');
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => { const r = JSON.parse(localStorage.getItem('onyou.exodus.road.v1') || 'null'); return r && r.s.turn === 1; });
    await p.locator('#rd-act').click();
    await dialog.getByRole('heading', {name:'틀에서 놓을 순간'}).waitFor();
    assert.equal(await loaded(), false, name + ': 아직 빈 수레');
    const first = await expectOld('처음');
    const steps = [{when:'처음', ...first}];
    await miss();
    steps.push({when:'한 번 놓침', ...(await expectOld('한 번 놓친 뒤'))});
    await miss();
    if (tier === 0) {
      steps.push({when:'두 번 놓침', ...(await expectNew('두 번 놓친 뒤'))});
      if (plan.shot) await p.screenshot({path:path.join(out, plan.shot), quality:86});
      await miss();
      steps.push({when:'세 번 놓침', ...(await expectNew('세 번 놓친 뒤'))});
    } else {
      steps.push({when:'두 번 놓침', ...(await expectOld('두 번 놓친 뒤'))});
      await miss();
      steps.push({when:'세 번 놓침', ...(await expectOld('세 번 놓친 뒤'))});
    }
    assert.match(await feedback(), /흙이 틀 모서리까지 차지 않았다/, name + ': 놓친 안내 글은 그대로');
    let how;
    if (plan.finish === 'slow') {
      // 금빛(8~10세) 또는 보조(그 밖) '손으로 고르게 누르기' → 세 겹
      await button(SLOW).click();
      for (let j = 0; j < 3; j++) await button(LAYER).click();
      how = '손으로 세 겹';
    } else {
      // 표시가 황동 띠(0.47~0.82, 1.45초 기준) 안일 때 손을 뗀다: 0.9초 누르기
      await button(PRESS).press('Space', {delay:900});
      how = '다지기 0.9초';
    }
    await p.waitForFunction(() => JSON.parse(document.getElementById('rd-world').dataset.cart || 'null')?.loaded === true);
    assert.equal(await dialog.count(), 0, name + ': 실으면 창이 닫힌다');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    return {name, tier, size:size.width + '×' + size.height, steps, finish:how, loaded:true};
  } finally { await p.close(); }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const plans = [
      {name:'8~10세 390', tier:0, size:{width:390, height:844}, finish:'slow', shot:'young-two-misses.jpg'},
      {name:'8~10세 320', tier:0, size:{width:320, height:568}, finish:'press'},
      {name:'11~13세 390', tier:1, size:{width:390, height:844}, finish:'slow'},
      {name:'14~19세 390', tier:2, size:{width:390, height:844}, finish:'press'}
    ];
    const results = [];
    for (const plan of plans) {
      const r = await play(browser, origin, plan);
      results.push(r);
      console.log('PASS', r.name, r.steps.map(s => s.when + ' 금빛=' + (s[SLOW].bg === GOLD ? '손으로' : '다지기')).join(' · '), '→', r.finish, '실음');
    }
    await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(results, null, 2));
    console.log('kiln-mold-young: ' + results.length + '/4 no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
