// 크리스마스 최종판 (12-20, 고침 117) · 출 32 금송아지 현장: 손가락으로 한 기록을 마친 그때 다음 기록의 할 일이 보이는 칸 안. 새 문구 없음.
// 아이 흉내 157판 여섯째·158판 여섯째 (봇 기록 폴더 run212·213, 11~13세·14~19세 844×390, 원정 광야부터)에서 찾음: '기록하고 휴 부르기'로
// 첫 기록을 마친 그때 화면을 맨 위(장면 탭과 현장 그림)부터 다시 그려, 둘째 기록 '산 아래 깨진 두 돌판'의 안내 글·필름 세 칸·고정 단추가
// 그림 아래 화면 밖이었다 (844×390에서 보이는 칸 45~390에 필름 820~1276). 봇 둘은 진한 장면 탭 '진영에서'·'산기슭에서'만 세 번씩 누르다
// 위 메뉴 '원정 화면'으로 나가 본편 길에 빠졌다. 필름을 고정한 그때 셋째 기록의 장절 칸·사진과, '⌕'를 누른 그때 펼친 관찰지도 같았다.
// 고치기 전 측정 (화면 크기 13가지 × 세 나이 = 39경우): 둘째 기록 안내 글·필름 불합 38/39, 셋째 기록 장절 칸·사진 밖 34/39,
// '⌕'를 누른 그때 관찰지 밖 30/39, 셋째 창을 문지른 그때 '기록하고 휴 부르기' 밖 10/39. 고친 뒤 모두 0/39 (페이지 오류 0).
// 처음 들어선 그때의 맨 위 (장면 제목과 그림, 확인표 108번)와 다시 열거나 새로 고친 때는 그대로 둔다.
// 1) 11~13세 원정 (#road-sinai → 금송아지 사건으로) 844×390: 들어선 그때 맨 위 → '⌕'를 짚은 그때 안내 글과 세 창이 칸 안 → 손으로 밀지
//    않고 세 창을 짚으면 금빛 '기록하고 휴 부르기'가 칸 안 → 짚은 그때 둘째 기록 안내 글이 칸 안이고 필름이 칸의 반 넘게 보임 → 보이는
//    필름을 짚어 이으면 고정 단추가 칸 안 (고침 92) → 짚은 그때 장절 칸·사진 띠·첫 사진이 칸 안 → 세 장을 끼워 보관까지.
// 2) 8~10세 본편 (#calf) 844×340: 같은 길. 둘째 기록의 금빛 필름과 셋째 기록의 금빛 사진 ('백성이 가져온 금고리')을 손으로 밀지 않고 짚는다.
// 3) 14~19세 본편 568×320: 같은 길.
// 4) 14~19세 본편 세로 390×844: 할 일이 처음부터 다 보이는 기록은 화면을 움직이지 않는다 (둘째·셋째 기록 모두 맨 위 그대로).
// 5) 11~13세 본편 568×320 키보드: '⌕'·셋째 창·'기록하고 휴 부르기'를 Enter로 누른 때는 화면을 움직이지 않는다 (새 제목에 초점, 맨 위.
//    고침 90·92와 같다: 키보드로는 Tab으로 가는 단추가 그때 화면 안으로 들어온다).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/calf-landscape');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const AGES = ['8~10세', '11~13세', '14~19세'];
// 본문 순서: 금고리(32:3) → 깨진 두 돌판(32:19) → 다시 나아가는 모세(32:30)
const ORDER = ['백성이 가져온 금고리', '산 아래 깨진 두 돌판', '다시 나아가는 모세'];

async function start(browser, origin, {tier, tour, width, height, keyboard = false}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:!keyboard, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  if (tour) {
    // 원정 구간 (sinai-pick-landscape.js와 같은 심기): 광야까지 마친 저장으로 시내산을 열고 관찰 기록을 마친 뒤 금송아지로 간다.
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, age}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const road = {done:{sea:true, desert:true}, note:{}, marks:{
        sea:{route:'shelf', light:true, traveler:true, back:0, slips:0},
        desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
      const t = BO.content.tiers[age];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
    }, {ids:TEN, age:tier});
    await p.goto(origin + '/index.html#road-sinai');
    await p.locator('.sf-task-title', {hasText:'백성이 처음 장막을 친 곳'}).waitFor();
    await R.sinai(p, {});
    await p.getByRole('button', {name:'금송아지 사건으로', exact:true}).tap();
  } else {
    // 본편 금송아지 (calf-lock-visible.js와 같은 길)
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
    await p.goto(origin + '/index.html#calf');
  }
  await p.locator('.cf-game').waitFor();
  await settle(p);
  return {p, errors};
}

// 두 프레임과 조금 더 기다린 뒤, 화면 글 칸이 멈출 때까지 (최대 1초).
async function settle(p) {
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 150)))));
  let last = -1;
  for (let i = 0; i < 10; i++) {
    const now = await p.evaluate(() => document.querySelector('.cf-game')?.closest('.wf-scroll')?.scrollTop ?? 0);
    if (now === last) return;
    last = now;
    await p.waitForTimeout(100);
  }
}

// 보이는 칸 (화면 글 칸 .wf-scroll, 위 메뉴 아래) 안이고 그 가운데를 누르면 그것이 눌리는가. tap: 보이는 부분의 가운데 (손가락으로 짚을 곳).
const look = p => p.evaluate(firstCard => {
  const sc = document.querySelector('.cf-game').closest('.wf-scroll'), b0 = sc.getBoundingClientRect();
  const box = [Math.max(b0.top, 0), Math.min(b0.bottom, innerHeight)];
  const part = e => {
    if (!e || e.hidden || !e.checkVisibility()) return {in:false, why:'없음', shown:0, tap:null};
    const r = e.getBoundingClientRect();
    const top = Math.max(r.top, box[0]), bottom = Math.min(r.bottom, box[1]), shown = Math.max(0, bottom - top);
    const cx = r.left + r.width / 2, cy = (top + bottom) / 2;
    const hit = shown > 0 ? document.elementFromPoint(cx, cy) : null;
    const ok = !!hit && e.contains(hit);
    return {in:r.top >= box[0] - 1 && r.bottom <= box[1] + 1 && ok, y:[Math.round(r.top), Math.round(r.bottom)], shown:Math.round(shown),
      tap:ok ? [Math.round(cx), Math.round(cy)] : null};
  };
  const q = s => document.querySelector(s);
  const named = t => Array.from(document.querySelectorAll('.cf-game button')).find(b => !b.hidden && b.textContent.trim() === t);
  const card = t => Array.from(document.querySelectorAll('.cf-card')).find(b => b.querySelector('span')?.textContent === t);
  const active = document.activeElement;
  return {box:box.map(Math.round), port:Math.round(box[1] - box[0]), scroll:Math.round(sc.scrollTop),
    title:q('.sf-scene-title strong')?.textContent || '', lead:part(q('.cf-bar > strong')), rub:part(q('.cf-rub')),
    cells:Array.from(document.querySelectorAll('.cf-paper'), part), record:part(named('기록하고 휴 부르기')),
    strips:part(q('.cf-strips')), strip:Array.from(document.querySelectorAll('.cf-strip'), part), todo:part(q('.cf-strip[data-todo]')),
    lock:part(named('필름 고정하고 온우 부르기')), drop:part(q('.cf-drop')), rail:part(q('.cf-rail')),
    gold:part(q('.cf-card[data-todo]')), first:part(card(firstCard)),
    focus:active?.getAttribute('aria-label') || (active?.matches('.sf-task-title') ? '제목:' + active.textContent : active?.tagName || '')};
}, ORDER[0]);

// 손가락으로 보이는 곳을 짚는다 (손으로 밀지 않는다).
async function touch(p, part, what) {
  assert.ok(part && part.tap, what + '이 보이는 칸 안에 있어 짚을 수 있음 ' + JSON.stringify(part));
  await p.touchscreen.tap(part.tap[0], part.tap[1]);
  await settle(p);
}

const stop = p => p.evaluate(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index]; });

// 둘째 기록: 할 일 (안내 글부터 고정 단추까지)이 한 칸에 들면 다 안, 아니면 안내 글이 안이고 필름이 칸의 반 넘게 보인다.
function filmsReady(v) {
  const region = v.lead.y && v.lock.y ? v.lock.y[1] - v.lead.y[0] : Infinity;
  return region <= v.port ? v.lead.in && v.strips.in && v.lock.in : v.lead.in && v.strips.shown >= v.port * 0.5;
}

// '⌕'부터 보관까지 손가락으로 한다. checks: 기록마다 부르는 확인 (화면을 보고 짚기 전에).
async function playByTouch(p, name, checks) {
  const btn = label => p.getByRole('button', {name:label, exact:true});
  // '⌕'는 아이가 화면을 밀어 찾는다 (Playwright가 밀어 짚는다. 봇 212·213판도 234px 밀고 짚음).
  await btn('금고리가 모인 자리 확대').tap();
  await settle(p);
  await checks.lens?.(await look(p));
  for (let i = 0; i < 3; i++) await touch(p, (await look(p)).cells[i], name + ' ' + (i + 1) + '번째 관찰창');
  const b = await look(p);
  await checks.rubbed?.(b);
  await touch(p, b.record, name + ' \'기록하고 휴 부르기\'');
  await p.locator('.sf-scene-title strong', {hasText:ORDER[1]}).waitFor();
  await settle(p);
  await checks.films(await look(p));
  // 처음 [1,2,0] → 0과 2를 바꾸고 1과 2를 바꿔 [0,1,2] (road-scenes.js calf와 같은 차례). 보이는 부분을 짚는다.
  assert.deepEqual((await stop(p)).filmOrder ?? [1, 2, 0], [1, 2, 0], name + ' 처음 필름 순서');
  for (const i of [0, 2, 1, 2]) await touch(p, (await look(p)).strip[i], name + ' ' + (i + 1) + '번째 필름');
  assert.deepEqual((await stop(p)).filmOrder, [0, 1, 2], name + ' 필름이 다 이어짐');
  const l = await look(p);
  assert.ok(l.lock.in, name + ' 다 이은 그때 고정 단추가 칸 안 (고침 92) ' + JSON.stringify(l.lock));
  await touch(p, l.lock, name + ' 고정 단추');
  await p.locator('.sf-scene-title strong', {hasText:ORDER[2]}).waitFor();
  await settle(p);
  const d = await look(p);
  await checks.cards(d);
  await touch(p, d.first, name + ' 첫 사진 \'' + ORDER[0] + '\'');
  assert.equal((await stop(p)).mapped, 1, name + ' 첫 사진을 끼움');
  for (const title of ORDER.slice(1)) await btn(title).tap();
  await settle(p);
  assert.equal((await stop(p)).mapped, 3, name + ' 세 장을 다 끼움');
  await btn('현장 수첩에 보관').tap();
  await settle(p);
  assert.equal((await stop(p)).phase, 3, name + ' 세 기록을 마침');
}

(async () => {
  await fs.rm(out, {recursive:true, force:true});
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const done = [];
  try {
    const origin = await gameOrigin(browser);

    // 1)~3) 가로 화면
    for (const plan of [
      {tier:1, tour:true, width:844, height:390, first:true, shots:true},
      {tier:0, tour:false, width:844, height:340},
      {tier:2, tour:false, width:568, height:320}
    ]) {
      const name = AGES[plan.tier] + (plan.tour ? ' 원정' : ' 본편') + ' 가로 ' + plan.width + '×' + plan.height;
      const {p, errors} = await start(browser, origin, plan);
      const young = plan.tier === 0;
      const a = await look(p);
      assert.equal(a.title, ORDER[0], name + ' 첫 기록');
      assert.equal(a.scroll, 0, name + ' 들어선 그때는 맨 위 (장면 제목과 그림, 확인표 108번) ' + JSON.stringify({scroll:a.scroll, box:a.box}));
      await playByTouch(p, name, {
        lens(v) {
          assert.ok(v.lead.in && v.rub.in, name + ' \'⌕\'를 짚은 그때 안내 글과 세 창이 칸 안 (고침 117) ' + JSON.stringify({lead:v.lead, rub:v.rub, box:v.box}));
        },
        rubbed(v) {
          assert.ok(v.record.in, name + ' 셋째 창을 문지른 그때 \'기록하고 휴 부르기\'가 칸 안 (고침 117) ' + JSON.stringify({record:v.record, box:v.box}));
        },
        async films(v) {
          assert.equal(v.title, ORDER[1], name + ' 둘째 기록');
          assert.ok(filmsReady(v), name + ' 첫 기록을 마친 그때 안내 글이 칸 안이고 필름이 칸의 반 넘게 보임 (고침 117) ' +
            JSON.stringify({lead:v.lead, strips:v.strips, lock:v.lock, box:v.box, scroll:v.scroll}));
          if (young) assert.ok(v.todo.tap && v.todo.shown >= 60, name + ' 금빛 필름을 짚을 수 있음 ' + JSON.stringify(v.todo));
          if (plan.shots) await p.screenshot({path:path.join(out, '1-' + plan.width + 'x' + plan.height + '-둘째기록에막온때.jpg'), quality:84});
        },
        async cards(v) {
          assert.equal(v.title, ORDER[2], name + ' 셋째 기록');
          assert.ok(v.drop.in && v.rail.in && v.first.in, name + ' 필름을 고정한 그때 장절 칸·사진 띠·첫 사진이 칸 안 (고침 117) ' +
            JSON.stringify({drop:v.drop, rail:v.rail, first:v.first, box:v.box}));
          if (young) assert.ok(v.gold.in && v.gold.tap && v.first.tap && v.gold.tap.join() === v.first.tap.join(),
            name + ' 금빛 사진이 \'' + ORDER[0] + '\'이고 칸 안 (고침 41·117) ' + JSON.stringify({gold:v.gold, first:v.first}));
          if (plan.shots) await p.screenshot({path:path.join(out, '2-' + plan.width + 'x' + plan.height + '-셋째기록에막온때.jpg'), quality:84});
        }
      });
      assert.deepEqual(errors, [], name + ' 오류');
      await p.close(); done.push(name);
      console.log(name, '통과');
    }

    { // 4) 14~19세 본편 세로 390×844: 이미 다 보이면 그대로
      const name = '14~19세 본편 세로 390×844';
      const {p, errors} = await start(browser, origin, {tier:2, tour:false, width:390, height:844});
      await playByTouch(p, name, {
        films(v) {
          assert.ok(v.lead.in && v.strips.in && v.lock.in, name + ' 둘째 기록 할 일이 처음부터 다 보임 ' + JSON.stringify({lead:v.lead, strips:v.strips, lock:v.lock}));
          assert.equal(v.scroll, 0, name + ' 다 보이면 화면을 움직이지 않음 (맨 위 그대로) ' + JSON.stringify({scroll:v.scroll}));
        },
        cards(v) {
          assert.ok(v.drop.in && v.rail.in, name + ' 셋째 기록 할 일이 처음부터 다 보임 ' + JSON.stringify({drop:v.drop, rail:v.rail}));
          assert.equal(v.scroll, 0, name + ' 다 보이면 화면을 움직이지 않음 (맨 위 그대로) ' + JSON.stringify({scroll:v.scroll}));
        }
      });
      assert.deepEqual(errors, [], name + ' 오류');
      await p.close(); done.push(name);
      console.log(name, '통과');
    }

    { // 5) 11~13세 본편 568×320 키보드
      const name = '11~13세 본편 가로 568×320 키보드';
      const {p, errors} = await start(browser, origin, {tier:1, tour:false, width:568, height:320, keyboard:true});
      const btn = label => p.getByRole('button', {name:label, exact:true});
      const port = () => p.evaluate(() => Math.round(document.querySelector('.cf-game').closest('.wf-scroll').scrollTop));
      await btn('금고리가 모인 자리 확대').focus();
      await settle(p);
      const s0 = await port();
      await p.keyboard.press('Enter');
      await settle(p);
      const v0 = await look(p);
      assert.equal(v0.focus, '왼쪽 관찰창 문지르기', name + ' 관찰지를 펼치면 첫 창에 초점');
      assert.equal(v0.scroll, s0, name + ' Enter로 \'⌕\'를 누른 때는 화면을 움직이지 않음 ' + JSON.stringify({s0, now:v0.scroll}));
      await p.keyboard.press('Enter');
      await btn('가운데 관찰창 문지르기').focus();
      await p.keyboard.press('Enter');
      await btn('오른쪽 관찰창 문지르기').focus();
      await settle(p);
      const s1 = await port();
      await p.keyboard.press('Enter');
      await settle(p);
      assert.equal(await port(), s1, name + ' Enter로 셋째 창을 문지른 때는 화면을 움직이지 않음');
      await btn('기록하고 휴 부르기').focus();
      await p.keyboard.press('Enter');
      await p.locator('.sf-scene-title strong', {hasText:ORDER[1]}).waitFor();
      await settle(p);
      const v = await look(p);
      assert.equal(v.scroll, 0, name + ' Enter로 기록을 마친 때는 다시 그린 화면 맨 위 그대로 ' + JSON.stringify({scroll:v.scroll}));
      assert.ok(v.focus.startsWith('제목:'), name + ' 새 제목에 초점 ' + v.focus);
      assert.deepEqual(errors, [], name + ' 오류');
      await p.close(); done.push(name);
      console.log(name, '통과');
    }

    assert.equal(done.length, 5);
  } finally {
    await browser.close();
  }
  console.log('금송아지 현장: 손가락으로 한 기록을 마친 그때 다음 할 일이 보이는 칸 안, 처음 들어선 때·다 보인 때·키보드는 그대로 — no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
