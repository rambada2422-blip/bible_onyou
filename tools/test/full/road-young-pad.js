// 크리스마스 최종판 (12-17) · 일곱 현장 원정 8~10세: 걸어가야 할 때는 갈 쪽 방향 단추 하나만 금빛 (고침 49),
// 고갯마루 '세 기록 재구성'은 한 번 틀린 뒤 다음 칸에 맞는 조각만 금빛 (고침 50).
// 아이 흉내 50판에서 찾음: 수레 퍼즐 다음 현장 '누이가 보던 강둑'에서 금빛 '시야 살피기'는 알림만 띄워 봇이 이 단추만 거듭 누르다
// 77초에 멈췄다. 같은 측정으로 개구리('셔터'), 광야('그늘 살피기'), 고갯마루('주변 살피기'·'증언 기록'), 행군('하늘 살피기'·'떠난 자리')도
// 멀리서 누르면 알림만 뜨는 금빛이었고, '세 기록 재구성'은 조각 셋이 같은 금빛이라 첫 단추만 누르면 영원히 틀렸다.
// 고친 뒤 (색만 바꿈, 새 문구 없음, 8~10세만):
//   1) 강둑·개구리·고갯마루·행군: 아직 기록하지 않은 자리가 손에 닿지 않으면 동작 단추는 보통 색, 가장 짧은 길의 첫 방향 단추 하나만 금빛.
//      닿으면 동작 단추가 다시 금빛이고 방향 단추는 보통 색이다. 금빛만 따라 걸으면 그 현장을 마친다.
//   2) 홍해: '발자국 살피기'로 찍힌 자국이 남아 있으면 다음 자국 쪽 방향 단추가 금빛 (예전의 자국 표시는 그대로).
//   3) 일곱 현장 길의 광야도 후반 원정처럼 알림만 띄우는 '그늘 살피기'일 때 금빛은 '길 살피기'.
//   4) '세 기록 재구성': 처음에는 조각 셋이 예전처럼 같은 색. 한 번 틀린 뒤에는 다음 칸에 맞는 조각만 금빛, 나머지는 보통 색. 크기는 그대로.
//      초점도 금빛 조각에 간다 (맞은 칸이 남은 채 창을 닫았다 다시 열어도 같음). 다른 나이는 예전처럼 첫 조각.
//   5) 11~13세·14~19세·나이를 고르지 않았을 때는 예전 그대로 (방향 단추 금빛 없음, 동작 단추 늘 금빛, 조각은 같은 색).
// 수레 퍼즐 도움 3단계의 걷기 안내는 kiln-push-young.js에서 본다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/road-young-pad');
const GOLD = 'rgb(236, 199, 131)', PLAIN = 'rgb(38, 54, 56)', ARROW_DARK = 'rgb(34, 46, 44)', ARROW = 'rgb(231, 219, 192)';
const PIECE = 'rgb(237, 203, 142)', DIM = 'rgb(51, 67, 68)';
const KEY = 'onyou.exodus.road.v1';
const keyOf = {n:'ArrowUp', e:'ArrowRight', s:'ArrowDown', w:'ArrowLeft'};

function save(i, at, extra = {}) {
  return {v:1, i, gear:'lens', sound:false, practice:false, finished:false, rewinds:0,
    s:{x:at[0], y:at[1], turn:0, face:1, cart:null, loaded:false, delivered:false, flags:{}, notes:[], shots:[], sequence:[], used:{}, water:3, heat:0, ...extra},
    entries:[], undo:[]};
}

async function play(browser, origin, plan) {
  const {name, tier, size} = plan;
  const young = tier === 0;
  const counts = {pad:0, act:0};
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  const road = () => p.evaluate((k) => (JSON.parse(localStorage.getItem(k) || 'null') || {}).s || null, KEY);
  async function open(game) {
    // 같은 문서에서 해시만 바꾸면 게임이 스스로 다시 읽어 들이므로, 매번 빈 쪽을 거쳐 새로 연다.
    await p.goto('about:blank');
    await p.goto(origin + '/expedition.html#seed');
    await p.evaluate(([g, t, k]) => {
      localStorage.clear();
      localStorage.setItem('onyou.campaign.v1', JSON.stringify(t === null ? {v:1, sound:false, slots:{}} : {v:1, tier:t, sound:false, slots:{}}));
      localStorage.setItem(k, JSON.stringify(g));
    }, [game, tier, KEY]);
    await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road'; })]);
    await p.locator('#road').waitFor();
    await p.waitForFunction(() => document.getElementById('rd-act').textContent.trim());
    await p.waitForTimeout(250);
  }
  const look = () => p.evaluate(() => {
    const act = document.getElementById('rd-act'), ar = act.getBoundingClientRect(), plan = document.querySelector('.rd-plan-button');
    const pads = [...document.querySelectorAll('[data-go]')].map(b => {
      const r = b.getBoundingClientRect();
      return {go:b.dataset.go, todo:b.hasAttribute('data-todo'), bg:getComputedStyle(b).backgroundColor, arrow:getComputedStyle(b.querySelector('i')).backgroundColor,
        guide:b.classList.contains('rd-guide-next'), w:Math.round(r.width), h:Math.round(r.height), inView:r.top >= 0 && r.bottom <= innerHeight + .5};
    });
    return {title:document.getElementById('rd-title').textContent, act:act.textContent.trim(), actBg:getComputedStyle(act).backgroundColor, plain:act.hasAttribute('data-plain'), actInView:ar.top >= 0 && ar.bottom <= innerHeight + .5,
      actSize:[Math.round(ar.width), Math.round(ar.height)], pads, planTodo:!!plan && !plan.hidden && plan.hasAttribute('data-todo'), planBg:plan && !plan.hidden ? getComputedStyle(plan).backgroundColor : null};
  });
  // 방향 단추는 늘 같은 크기. 동작 단추는 현장마다 곁 단추 수와 글 길이에 따라 다르므로 같은 현장·같은 글끼리 견준다.
  const padSizes = new Set(), actSizes = new Map();
  // go: 금빛이어야 할 방향 (없으면 null). label: 동작 단추 글
  async function expect(when, {label, go = null}) {
    const v = await look();
    const tag = name + ' ' + when + ': ' + JSON.stringify(v);
    assert.equal(v.act, label, tag);
    v.pads.forEach(b => padSizes.add(b.w + 'x' + b.h));
    const sameAct = v.title + '|' + v.act;
    actSizes.set(sameAct, (actSizes.get(sameAct) || new Set()).add(v.actSize.join('x')));
    const gold = v.pads.filter(b => b.todo);
    if (young && go) {
      assert.deepEqual(gold.map(b => b.go), [go], tag + ' 금빛 방향 하나');
      assert.equal(gold[0].bg, GOLD, tag + ' 방향 단추 금빛');
      assert.equal(gold[0].arrow, ARROW_DARK, tag + ' 금빛 위 화살표는 진하게');
      assert(gold[0].inView, tag + ' 금빛 방향 단추가 화면 안');
      v.pads.filter(b => !b.todo).forEach(b => assert.notEqual(b.bg, GOLD, tag + ' 다른 방향은 금빛 아님'));
      assert.equal(v.plain, true, tag + ' 동작 단추 보통 색');
      assert.equal(v.actBg, PLAIN, tag);
      counts.pad++;
    } else {
      assert.deepEqual(gold.map(b => b.go), [], tag + ' 방향 단추 금빛 없음');
      v.pads.forEach(b => { assert.notEqual(b.bg, GOLD, tag); assert.equal(b.arrow, ARROW, tag + ' 화살표 예전 색'); });
      assert.equal(v.plain, false, tag + ' 동작 단추 금빛');
      assert.equal(v.actBg, GOLD, tag);
      counts.act++;
    }
    assert(v.actInView, tag + ' 동작 단추가 화면 안');
    return v;
  }
  async function step(go) {
    const before = JSON.stringify(await road());
    await p.keyboard.press(keyOf[go]);
    await p.waitForFunction(([k, b]) => JSON.stringify((JSON.parse(localStorage.getItem(k) || 'null') || {}).s || null) !== b, [KEY, before]);
    await p.waitForTimeout(200);
  }
  async function act() {
    await p.locator('#rd-act').click();
    await p.waitForTimeout(260);
  }
  // 금빛 방향만 따라 걷는다 (8~10세). 다른 나이는 같은 칸들을 정해진 길로 걷는다.
  async function walk(route, label, done) {
    for (const go of route) {
      await expect('걷는 중 ' + JSON.stringify((await road())?.x ?? '') , {label:await p.evaluate(() => document.getElementById('rd-act').textContent.trim()), go:young ? go : null});
      await step(go);
    }
    await expect(done, {label});
  }
  try {
    // 1) 누이가 보던 강둑 (2/7): 출발 (1,6) → 북 3칸이면 낮은 발판이 렌즈 거리 2 안 → 기록 → 높은 둑으로 → 기록 → 현장 마침
    await open(save(1, [1, 6]));
    await expect('강둑 출발', {label:'시야 살피기', go:'n'});
    if (plan.shot) await p.screenshot({path:path.join(out, 'young-reeds-start.jpg'), quality:86});
    if (young) {
      await act();
      const r = await road();
      assert.deepEqual({x:r.x, y:r.y, flags:r.flags}, {x:1, y:6, flags:{}}, name + ': 보통 색 시야 살피기도 누르면 예전처럼 알림만 (저장 그대로)');
    }
    await step('n'); await step('n');
    await expect('강둑 두 걸음', {label:'시야 살피기', go:'n'});
    await step('n');
    await expect('낮은 발판 거리 안', {label:'물결 바로 기록'});
    await act();
    assert.equal((await road()).flags.J, true, name + ': 낮은 발판 기록');
    await walk(['n', 'e', 'e', 'e', 'e', 'e'], '둑 바로 기록', '높은 둑 거리 안');
    await act();
    const reeds = await road();
    assert.equal(reeds.flags.S, true, name + ': 높은 둑 기록');
    assert.notEqual(reeds.wrap, undefined, name + ': 강둑 현장 마침');
    await expect('강둑 마침', {label:'현장 기록 열기'});

    // 2) 처마 밑에서 뛴 것 (3/7): 강가를 찍은 뒤 → 부엌 쪽 금빛. 부엌 개구리가 늘 셔터 거리 안인 칸에서 '셔터' 금빛
    await open(save(2, [1, 6]));
    await expect('개구리 출발', {label:'셔터', go:'n'});
    await step('n'); await step('n'); await step('n');
    await expect('강가 개구리 거리 안', {label:'셔터'});
    await open(save(2, [1, 3], {flags:{F:true}, shots:[{id:'F', url:''}]}));
    await walk(['n', 'e', 'e', 'e', 's', 'e', 'e'], '셔터', '부엌 개구리 거리 안');

    // 3) 뒤에 남은 발자국 (4/7): 출발 칸을 벗어나면 '발자국 살피기' 금빛 → 누른 뒤 자국 쪽 방향 금빛 (예전 자국 표시와 같은 쪽)
    await open(save(3, [2, 6]));
    await expect('홍해 자국 전', {label:'발자국 살피기'});
    await act();
    const sea = await expect('홍해 자국 뒤', {label:'발자국 살피기', go:'n'});
    assert.deepEqual(sea.pads.filter(b => b.guide).map(b => b.go), ['n'], name + ': 예전 자국 표시도 그대로 북쪽');
    if (plan.shot) await p.screenshot({path:path.join(out, 'young-sea-prints.jpg'), quality:86});
    await walk(['n', 'n', 'e', 'n'], '동료 부르기', '왼쪽 길 동료 곁');

    // 4) 그늘이 사라지기 전에 (5/7): 알림만 띄우는 '그늘 살피기'일 때 8~10세는 금빛 '길 살피기'
    await open(save(4, [1, 6]));
    const desert = await look();
    assert.equal(desert.act, '그늘 살피기', name);
    assert.equal(desert.planTodo, young, name + ': 길 살피기 금빛 표시 ' + JSON.stringify(desert));
    assert.equal(desert.planBg === GOLD, young, name + ': 길 살피기 색 ' + JSON.stringify(desert));
    assert.equal(desert.plain, young, name + ': 그늘 살피기 색 ' + JSON.stringify(desert));
    assert.deepEqual(desert.pads.filter(b => b.todo), [], name + ': 광야는 방향 단추 금빛 없음');

    // 5) 산 위에서 들은 것 (6/7): 고갯마루 곁 1칸 (그 칸 위에 서야 기록) → 남쪽 금빛 → 기록 → 세 기록 재구성
    await open(save(5, [8, 2], {flags:{R:true, T:true}, notes:['R', 'T']}));
    await expect('고갯마루 곁', {label:'증언 기록', go:'s'});
    if (young) { await act(); assert.equal((await road()).flags.V, undefined, name + ': 곁에서는 예전처럼 기록 안 됨'); }
    await step('s');
    await expect('고갯마루 위', {label:'증언 기록'});
    await act();
    assert.equal((await road()).flags.V, true, name + ': 고갯마루 기록');
    const box = p.locator('#rd-dialog[open]');
    await box.getByRole('button', {name:'세 기록 재구성', exact:true}).click();
    await box.locator('.rd-slots').waitFor();
    const pieces = () => box.locator('.rd-opts button').evaluateAll(bs => bs.map(b => {
      const r = b.getBoundingClientRect();
      return {text:b.textContent.trim(), bg:getComputedStyle(b).backgroundColor, dim:b.classList.contains('rd-dim'), minor:b.classList.contains('minor'), size:Math.round(r.width) + 'x' + Math.round(r.height)};
    }));
    const focused = () => p.evaluate(() => document.activeElement?.textContent.trim());
    const first = await pieces();
    assert.deepEqual(first.map(b => b.text), ['이튿날 다시 용서를 구함', '산 위에서 백성을 위해 간구', '송아지와 춤을 직접 봄'], name);
    first.forEach(b => assert.equal(b.bg, PIECE, name + ': 처음에는 조각 셋이 예전처럼 같은 색 ' + JSON.stringify(first)));
    const sizeOf = Object.fromEntries(first.map(b => [b.text, b.size]));
    assert.equal(await focused(), '이튿날 다시 용서를 구함', name + ': 처음 초점은 예전처럼 첫 조각');
    // 첫 단추만 차례로: 이튿날 → 산 위 → 송아지 (셋 다 틀린 자리) → 기록 대조
    for (let k = 0; k < 3; k++) await box.locator('.rd-opts button').first().click();
    await box.getByRole('button', {name:'기록 대조', exact:true}).click();
    await p.waitForTimeout(200);
    const after = await pieces();
    const left = after.filter(b => !b.minor);
    assert.deepEqual(left.map(b => b.text), ['이튿날 다시 용서를 구함', '산 위에서 백성을 위해 간구', '송아지와 춤을 직접 봄'], name + ': 틀린 세 칸은 지워짐');
    if (young) {
      assert.deepEqual(left.filter(b => !b.dim).map(b => b.text), ['산 위에서 백성을 위해 간구'], name + ': 틀린 뒤 첫 칸에 맞는 조각만 금빛 ' + JSON.stringify(after));
      left.forEach(b => assert.equal(b.bg, b.dim ? DIM : PIECE, name + ': 조각 색 ' + JSON.stringify(after)));
      assert.equal(await focused(), '산 위에서 백성을 위해 간구', name + ': 틀린 뒤 초점은 금빛 조각');
      if (plan.shot) await p.screenshot({path:path.join(out, 'young-retell-after-miss.jpg'), quality:86});
    } else {
      left.forEach(b => { assert.equal(b.dim, false, name + ': 다른 나이는 틀린 뒤에도 같은 색'); assert.equal(b.bg, PIECE, name); });
      assert.equal(await focused(), '이튿날 다시 용서를 구함', name + ': 다른 나이는 틀린 뒤에도 초점이 첫 조각');
    }
    left.forEach(b => assert.equal(b.size, sizeOf[b.text], name + ': 조각 크기 그대로 ' + JSON.stringify(after)));
    // 금빛(맞는) 조각을 차례로: 산 위 → 송아지 → 이튿날
    for (const [text, rest] of [['산 위에서 백성을 위해 간구', '송아지와 춤을 직접 봄'], ['송아지와 춤을 직접 봄', '이튿날 다시 용서를 구함']]) {
      await box.getByRole('button', {name:text, exact:true}).click();
      await p.waitForTimeout(120);
      const now = (await pieces()).filter(b => !b.minor && b.text !== '기록 대조');
      if (young) assert.deepEqual(now.filter(b => !b.dim).map(b => b.text), [rest], name + ': 다음 칸에 맞는 조각만 금빛 ' + JSON.stringify(now));
      else now.forEach(b => assert.equal(b.dim, false, name));
      assert.equal(await focused(), young ? rest : now[0].text, name + ': 초점 (8~10세는 금빛 조각, 다른 나이는 첫 조각)');
    }
    await box.getByRole('button', {name:'이튿날 다시 용서를 구함', exact:true}).click();
    await box.getByRole('button', {name:'기록 대조', exact:true}).click();
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).s.wrap !== undefined, KEY);
    // 맞은 첫 칸이 남은 채 창을 닫았다가 다시 연 때: 8~10세는 다음 칸에 맞는 조각만 금빛이고 초점도 그 조각
    await open(save(5, [8, 3], {flags:{R:true, T:true, V:true}, notes:['R', 'T', 'V'], sequence:['T', null, null], fixed:[0]}));
    await expect('다시 연 재구성', {label:'세 기록 재구성'});
    await act();
    await box.locator('.rd-slots').waitFor();
    assert.match(await box.locator('.rd-slots li').first().textContent(), /^✓ 산 위에서 백성을 위해 간구/, name + ': 맞은 첫 칸은 남음');
    const again = await pieces();
    assert.deepEqual(again.map(b => b.text), ['이튿날 다시 용서를 구함', '송아지와 춤을 직접 봄'], name + ': 다시 연 창의 조각');
    assert.deepEqual(again.filter(b => b.dim).map(b => b.text), young ? ['이튿날 다시 용서를 구함'] : [], name + ': 다시 연 창의 보통 색 조각 ' + JSON.stringify(again));
    again.forEach(b => assert.equal(b.bg, b.dim ? DIM : PIECE, name + ': 다시 연 창의 조각 색'));
    assert.equal(await focused(), young ? '송아지와 춤을 직접 봄' : '이튿날 다시 용서를 구함', name + ': 다시 연 창의 초점');

    // 6) 구름 아래, 긴 행군 (7/7): 첫 야영지를 떠난 자리 → 둘째 야영지 쪽 금빛
    await open(save(6, [1, 6]));
    await expect('행군 출발', {label:'하늘 살피기', go:'n'});
    await open(save(6, [2, 5], {flags:{Xrest:true, X:true}, notes:['X']}));
    await walk(['e', 'n', 'n', 'e', 'n', 'e', 'e'], '머물 때까지 기다리기', '둘째 야영지 곁');

    // 단추 크기는 그대로 (색만 바뀜)
    assert.equal(padSizes.size, 1, name + ': 방향 단추 크기 그대로 ' + [...padSizes]);
    for (const [k, set] of actSizes) assert.equal(set.size, 1, name + ': 동작 단추 크기 그대로 (금빛·보통 색) ' + k + ' ' + [...set]);
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    return {name, tier, size:size.width + '×' + size.height, counts};
  } finally { await p.close(); }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const plans = [
      {name:'8~10세 390', tier:0, size:{width:390, height:844}, shot:true},
      {name:'8~10세 320', tier:0, size:{width:320, height:568}},
      {name:'11~13세 390', tier:1, size:{width:390, height:844}},
      {name:'14~19세 390', tier:2, size:{width:390, height:844}},
      {name:'나이 고르지 않음 390', tier:null, size:{width:390, height:844}}
    ];
    const results = [];
    for (const plan of plans) {
      const r = await play(browser, origin, plan);
      results.push(r);
      console.log('PASS', r.name, '방향 금빛 ' + r.counts.pad + '곳 · 동작 금빛 ' + r.counts.act + '곳');
    }
    await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(results, null, 2));
    console.log('road-young-pad: ' + results.length + '/5 no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
