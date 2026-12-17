// 크리스마스 최종판 (12-18, 고침 67) · 여섯째 재앙 작업장 바깥: 11세 이상은 거점·뜰 쪽 화살표가 가만히 25초 (14~19세 30초)
// 있어야 떴는데, 알림만 띄우는 '살피기'를 누르거나 휴의 수첩·샤론 창을 닫으면 기다린 시간이 0으로 돌아갔다. 14~19세 봇은
// '살피기'와 수첩만 거듭 열고 닫다가 경계 쪽 거점 앞에서 같은 화면 10번에 멈췄다 (아이 흉내 66판). 이제 그 단추를 누르거나
// 두 창을 닫으면 6초 동안 갈 곳 쪽 화살표가 뜬다 (개구리 현장·흙마당 고침 63~65와 같은 방식). 새 문구 없음.
// 1) 11~13세 390×844 거점 단계: 처음 화살표 없음 → '살피기' → 알림 '경계 쪽 거점으로'와 화살표 '… 경계 쪽 거점' → 사라짐
//    → 휴의 수첩 → 현장으로 → 화살표 → 사라짐 → 샤론 → 현장으로 → 화살표 → 그 화살표만 따라 밀어 거점에 닿고
//    '거점 살피기' → 전망 단계.
// 2) 14~19세 360×740 뜰 단계: 처음 화살표 없음 → '살피기' → 알림 '작업자가 가리킨 뜰로'와 화살표 '… 작업장 뜰' → 사라짐
//    → 수첩 → 화살표 → 사라짐 → 샤론 (현장 단서) → 화살표 → 화살표만 따라 뜰에 닿고 '뜰 관측틀 펼치기' → 뜰 사진 단계.
// 3) 8~10세 390×844 거점 단계: 처음부터 화살표가 떠 있고 창을 닫은 뒤에도 그대로다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/kiln-camp-guide');
const KEYS = {'→':['ArrowRight'], '↘':['ArrowRight', 'ArrowDown'], '↓':['ArrowDown'], '↙':['ArrowLeft', 'ArrowDown'],
  '←':['ArrowLeft'], '↖':['ArrowLeft', 'ArrowUp'], '↑':['ArrowUp'], '↗':['ArrowRight', 'ArrowUp']};

async function play(browser, home, {age, width, height, save, place, label}) {
  const p = await browser.newPage({viewport:{width, height}, hasTouch:true, isMobile:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(30000);
  await p.goto(home);
  await p.locator('[data-age="' + age + '"]').tap();
  if (await p.locator('#kilnSound').getAttribute('aria-pressed') === 'true') await p.locator('#kilnSound').tap();
  await p.evaluate(([a, value]) => localStorage.setItem('onyou.kiln-lookout.v1.' + a, JSON.stringify(value)), [age, save]);
  await p.locator('#kilnStart').tap();
  const panel = p.locator('#kilnPanel'), act = p.locator('#kilnAct');
  const field = () => p.evaluate(() => ({...document.querySelector('#kilnField').dataset}));
  const hint = () => p.evaluate(() => { const h = document.querySelector('#kilnHint'); return h.hidden ? '' : h.textContent; });
  const pattern = new RegExp('^[→↘↓↙←↖↑↗]　' + place.name + '$');
  const hintShown = async (what) => {
    await p.waitForFunction(() => !document.querySelector('#kilnHint').hidden, null, {timeout:3000})
      .catch(() => { throw new Error(label + ' ' + what + ': 화살표가 뜨지 않음'); });
    const shown = await hint();
    assert.match(shown, pattern, label + ' ' + what + ': 화살표 글자');
    return shown;
  };
  const hintGone = (what) => p.waitForFunction(() => document.querySelector('#kilnHint').hidden, null, {timeout:12000})
    .catch(() => { throw new Error(label + ' ' + what + ': 6초가 지나도 화살표가 사라지지 않음'); });
  // 창 단추를 누르고 창이 닫힌 뒤 (뒤의 단추가 다시 보일 때까지) 기다린다.
  const close = async (name) => {
    await panel.getByRole('button', {name, exact:true}).tap();
    await p.waitForFunction(() => !document.querySelector('#kilnPanel').open && !('panel' in document.querySelector('#kilnField').dataset));
  };
  const card = async (title) => {
    await p.waitForFunction(() => document.querySelector('#kilnPanel').open);
    assert.equal((await p.locator('#kilnTitle').innerText()).trim(), title, label + ' 창 제목');
  };
  const shot = name => p.screenshot({path:path.join(out, name + '.jpg'), quality:84});
  try {
    await p.waitForFunction(() => !document.querySelector('#kilnPanel').open && document.querySelector('#kilnField')?.dataset.x !== undefined);
    assert.equal((await field()).step, save.step, label + ' 시작 단계');
    await p.waitForTimeout(1500);
    if (age === 0) {
      await hintShown('처음');
      await p.locator('#kilnGoal').tap();
      await card('휴의 현장 수첩');
      await close('현장으로');
      await p.waitForTimeout(7000);
      await hintShown('수첩을 덮고 7초 뒤');
      await shot('3-8-10세-거점-수첩-덮고-7초');
    } else {
      assert.equal(await hint(), '', label + ' 처음에는 화살표가 없음');
      // 알림만 띄우는 '살피기'
      assert.equal((await act.innerText()).trim(), '살피기', label + ' 멀리서 동작 단추');
      await act.tap();
      await hintShown("'살피기'를 누른 뒤");
      assert.equal((await p.locator('#kilnNote').innerText()).trim(), place.note, label + ' 알림');
      await shot(age + '-' + label + '-살피기-누른-뒤');
      await hintGone("'살피기' 뒤");
      // 휴의 현장 수첩
      await p.locator('#kilnGoal').tap();
      await card('휴의 현장 수첩');
      await close('현장으로');
      await hintShown('휴의 현장 수첩을 덮은 뒤');
      await shot(age + '-' + label + '-수첩-덮은-뒤');
      await hintGone('수첩 뒤');
      // 샤론의 가방
      await p.locator('#kilnBag').tap();
      await card(place.bag);
      await close('현장으로');
      await hintShown('샤론의 창을 닫은 뒤');
    }
    // 화살표만 따라 밀어 그곳에 닿는다 (화살표가 바뀌면 그 쪽으로, 사라지면 손을 뗀다).
    let label2 = await hint(), held = [], turns = 0;
    const t0 = Date.now();
    while (KEYS[label2[0]]) {
      assert(++turns <= 200 && Date.now() - t0 < 20000, label + ': 화살표를 따라 20초 밀어도 닿지 않음 ' + JSON.stringify(await field()));
      const keys = KEYS[label2[0]];
      for (const k of held) if (!keys.includes(k)) await p.keyboard.up(k);
      for (const k of keys) if (!held.includes(k)) await p.keyboard.down(k);
      held = keys;
      const changed = await p.waitForFunction(prev => {
        const h = document.querySelector('#kilnHint');
        return (h.hidden ? '' : h.textContent) !== prev;
      }, label2, {timeout:4000, polling:'raf'}).then(() => true, () => false);
      if (!changed) for (const k of held) await p.keyboard.up(k);
      assert(changed, label + ': \'' + label2 + '\' 쪽으로 4초 밀어도 화살표가 그대로 ' + JSON.stringify(await field()));
      label2 = await hint();
    }
    for (const k of held) await p.keyboard.up(k);
    await p.waitForTimeout(300);
    const at = await field();
    assert.equal(at.near, place.key, label + ': 화살표가 사라진 곳 ' + JSON.stringify(at) + ' \'' + label2 + '\'');
    assert.equal((await act.innerText()).trim(), place.act, label + ': 닿은 곳 단추');
    await act.tap();
    if (place.key === 'camp') {
      await card('경계 쪽 거점');
      await close('현장으로');
      assert.equal((await field()).step, 'lookout', label + ' 거점을 기록한 뒤 단계');
    } else {
      await p.waitForFunction(() => document.querySelector('#kilnField').dataset.step === 'yardPhoto');
    }
    assert.deepEqual(errors, [], label + ' 페이지 오류');
    return label + ' ' + width + '×' + height + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + '초 ' + turns + '번 꺾음';
  } finally {
    await p.close();
  }
}

(async () => {
  await fs.rm(out, {recursive:true, force:true});
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy, args:['--disable-webgl']});
  const result = [];
  try {
    const home = await gameOrigin(browser) + '/web/kiln-lookout.html';
    const camp = {key:'camp', name:'경계 쪽 거점', note:'경계 쪽 거점으로', act:'거점 살피기', bag:'다음 단서'};
    const yard = {key:'yard', name:'작업장 뜰', note:'작업자가 가리킨 뜰로', act:'뜰 관측틀 펼치기', bag:'현장 단서'};
    result.push(await play(browser, home, {age:1, width:390, height:844, label:'11~13세', place:camp,
      save:{started:true, step:'camp', x:-4.8, z:4}}));
    result.push(await play(browser, home, {age:2, width:360, height:740, label:'14~19세', place:yard,
      save:{started:true, camp:true, observed:true, answer:true, step:'yard', x:3.9, z:-1.9}}));
    result.push(await play(browser, home, {age:0, width:390, height:844, label:'8~10세', place:camp,
      save:{started:true, step:'camp', x:-4.8, z:4}}));
  } finally {
    await browser.close();
  }
  console.log('화살표만 따라 닿음: ' + result.join(' · '));
  console.log('여섯째 재앙 작업장 바깥 11세 이상: 살피기·휴의 수첩·샤론 창 뒤 갈 곳 화살표 6초 · 3건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
