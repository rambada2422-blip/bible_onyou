// 크리스마스 최종판 (12-17) · 일곱 현장을 다 마친 '길 끝의 기록' 8~10세: 메뉴의 '탐험 입구'를 창에 금빛으로 (고침 54).
// 아이 흉내 50판의 측정(run71)에서 찾음: 봇이 3D 고센 마을부터 일곱 현장을 다 걸은 뒤(333초) '길 끝의 기록'에는 금빛 '지도 돌아가기'만 있고,
// 지도에서는 금빛 '여정 기록 열기'가 같은 창을 다시 열어 둘 사이를 맴돌다 '같은 화면 10번'으로 멈췄다. 나가는 길은 ☰ 메뉴 안의 '탐험 입구'뿐이었다.
// 고친 뒤 (새 문구 없음, 메뉴에 있던 단추를 꺼내 둠, 8~10세만):
//   1) 8~10세: '길 끝의 기록'에 '탐험 입구'(금빛, 처음 초점, 화면 안) 다음에 '지도 돌아가기'(보통 색). 기록 일곱 칸과 비밀 그림 줄은 그대로.
//   2) 지도로 돌아가 '여정 기록 열기'로 다시 열어도 같다. '탐험 입구'는 원정 기록을 그대로 두고 시간표 첫 화면으로 나간다
//      (시간표의 단추는 여전히 '일곱 현장 · 길 끝의 기록 보기').
//   3) 아직 걷는 중의 '길에서 남긴 기록'(머리의 '기록' 단추)은 나이와 상관없이 예전처럼 '지도 돌아가기' 하나.
//   4) 11~13세·14~19세·나이를 고르지 않았을 때는 예전 그대로 ('지도 돌아가기' 하나). 메뉴의 '탐험 입구'는 모든 나이에서 예전처럼 시간표로 나간다.
// 원정 기록은 시험 도구가 실제로 일곱 현장을 걸어 남긴 저장(tools/test/fixtures/road-finished.json, exodus-road.js와 같은 길)을 쓴다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/road-end-entrance-young');
const KEY = 'onyou.exodus.road.v1';
const FINISHED = require('../fixtures/road-finished.json');
const GOLD = 'rgb(237, 203, 142)', MINOR = 'rgb(51, 67, 68)';
const PLANS = [
  {name:'8~10세 390', tier:0, size:{width:390, height:844}, hub:true, shot:true},
  {name:'8~10세 320', tier:0, size:{width:320, height:568}, hub:true},
  {name:'11~13세', tier:1, size:{width:390, height:844}},
  {name:'14~19세', tier:2, size:{width:390, height:844}},
  {name:'나이 없음', tier:null, size:{width:390, height:844}}
];

async function play(browser, origin, plan) {
  const {name, tier, size} = plan;
  const young = tier === 0;
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR', reducedMotion:'reduce'});
  const errors = [];
  context.on('weberror', (event) => errors.push(event.error().message));
  context.setDefaultTimeout(20000);
  const p = await context.newPage();
  const dialog = p.locator('#rd-dialog');
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const hubLabel = () => p.locator('#hub-goshen').evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim());
  async function backToHub() {
    await p.goto(origin + '/index.html');
    await p.locator('#title-main').tap();
    await p.locator('.hub').waitFor();
  }
  if (plan.hub) {
    // 새 기기에서 8~10세로 시작한 아이 (hub-goshen.js와 같은 첫 단계). 그 뒤 일곱 현장을 마친 원정 기록을 넣는다.
    await p.goto(origin + '/index.html');
    await p.locator('#title-main').tap();
    await p.locator('.tier').first().tap();
    await p.locator('.char').first().tap();
    await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
    await p.locator('.hub').waitFor();
    assert.equal(await p.evaluate(() => window.OnyouCampaign?.tier?.()), 0, name + ' 시간표의 나이');
    await p.evaluate(([k, g]) => localStorage.setItem(k, JSON.stringify(g)), [KEY, FINISHED]);
    await backToHub();
    assert.equal(await hubLabel(), '일곱 현장 · 길 끝의 기록 보기', name + ' 시간표 단추');
    await p.locator('#hub-goshen').tap();
    await p.waitForURL(/expedition\.html#road-goshen$/);
  } else {
    await p.goto(origin + '/expedition.html#seed');
    await p.evaluate(([g, t, k]) => {
      localStorage.clear();
      localStorage.setItem('onyou.campaign.v1', JSON.stringify(t === null ? {v:1, sound:false, slots:{}} : {v:1, tier:t, sound:false, slots:{}}));
      localStorage.setItem(k, JSON.stringify(g));
    }, [FINISHED, tier, KEY]);
    await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road-goshen'; })]);
  }
  assert.equal(await p.evaluate(() => window.OnyouCampaign?.tier?.() ?? null), tier, name + ' 원정의 나이');
  await p.evaluate(() => document.fonts.ready);

  const look = () => p.evaluate(() => {
    const body = document.getElementById('rd-dialog-body');
    const buttons = [...body.querySelectorAll('.rd-opts button')];
    return {
      open:document.getElementById('rd-dialog').open,
      title:body.querySelector('h2')?.textContent.trim(),
      details:body.querySelectorAll('details').length,
      found:body.querySelector('.rd-discovery')?.textContent.trim(),
      focus:document.activeElement?.textContent.trim(),
      buttons:buttons.map((b) => {
        const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {t:b.textContent.trim(), minor:b.classList.contains('minor'), bg:getComputedStyle(b).backgroundColor, h:Math.round(r.height),
          inView:r.top >= 0 && r.bottom <= innerHeight + .5 && r.left >= 0 && r.right <= innerWidth + .5, top:!!hit && (hit === b || b.contains(hit))};
      })
    };
  });
  async function expectRecord(when) {
    await dialog.getByRole('heading', {name:'길 끝의 기록'}).waitFor();
    await p.waitForTimeout(150);
    const v = await look();
    const tag = name + ' ' + when + ': ' + JSON.stringify(v);
    assert.equal(v.open, true, tag);
    assert.equal(v.details, 7, tag + ' 일곱 현장 기록');
    assert.match(v.found || '', /^탐험대 비밀 그림 \d \/ 7$/, tag);
    assert.deepEqual(v.buttons.map((b) => b.t), young ? ['탐험 입구', '지도 돌아가기'] : ['지도 돌아가기'], tag + ' 단추 차례');
    const lead = v.buttons[0];
    assert.equal(lead.minor, false, tag);
    assert.equal(lead.bg, GOLD, tag + ' 첫 단추 금빛');
    assert.equal(v.focus, lead.t, tag + ' 처음 초점');
    assert(lead.inView && lead.top, tag + ' 금빛 단추가 화면 안, 가리는 것 없음');
    if (young) assert.equal(v.buttons[1].minor && v.buttons[1].bg === MINOR, true, tag + ' 지도 돌아가기 보통 색');
    for (const b of v.buttons) assert(b.h >= 44, tag + ' 높이 ' + b.t);
  }
  const before = await stored();
  assert.equal(before.finished, true);
  await expectRecord('처음 열림');
  if (plan.shot) await p.screenshot({path:path.join(out, 'young-end-entrance.jpg'), quality:84});

  // 지도로 돌아갔다가 '여정 기록 열기'로 다시 열기
  await dialog.getByRole('button', {name:'지도 돌아가기', exact:true}).tap();
  await p.waitForFunction(() => !document.getElementById('rd-dialog').open);
  assert.equal((await p.locator('#rd-act').innerText()).trim(), '여정 기록 열기');
  await p.locator('#rd-act').tap();
  await expectRecord('다시 열림');

  // 메뉴의 '탐험 입구'와 '다른 장비로 다시 걷기'는 모든 나이에서 예전처럼 메뉴에 있다.
  await dialog.getByRole('button', {name:'지도 돌아가기', exact:true}).tap();
  await p.waitForFunction(() => !document.getElementById('rd-dialog').open);
  await p.getByRole('button', {name:'원정 메뉴', exact:true}).tap();
  await dialog.getByRole('heading', {name:'원정 메뉴'}).waitFor();
  const menu = await look();
  assert(menu.buttons.some((b) => b.t === '탐험 입구' && b.minor), name + ' 메뉴: ' + JSON.stringify(menu.buttons));
  assert(menu.buttons.some((b) => b.t === '다른 장비로 다시 걷기'), name + ' 메뉴');
  const exit = young
    ? async () => {
      await dialog.getByRole('button', {name:'지도 돌아가기', exact:true}).tap();
      await p.waitForFunction(() => !document.getElementById('rd-dialog').open);
      await p.locator('#rd-act').tap();
      await expectRecord('나가기 전');
      await dialog.getByRole('button', {name:'탐험 입구', exact:true}).tap();
    }
    : () => dialog.getByRole('button', {name:'탐험 입구', exact:true}).tap();
  await exit();
  await p.waitForURL(/\/index\.html#home$/);
  const after = await stored();
  assert.equal(after.finished, true, name + ' 나간 뒤 원정 기록');
  assert.equal(after.i, before.i);
  assert.deepEqual(after.entries, before.entries, name + ' 일곱 현장 기록 그대로');
  if (plan.hub) {
    await p.locator('.hub').waitFor();
    assert.equal(await hubLabel(), '일곱 현장 · 길 끝의 기록 보기', name + ' 돌아온 시간표 단추');
  }

  // 아직 걷는 중의 기록 창은 나이와 상관없이 예전 그대로 '지도 돌아가기' 하나다.
  const walking = {...FINISHED, finished:false, i:3, entries:FINISHED.entries.slice(0, 3), s:{...FINISHED.s, flags:{}, notes:[], shots:[], turn:0}};
  await p.goto(origin + '/expedition.html#seed');
  await p.evaluate(([k, g]) => localStorage.setItem(k, JSON.stringify(g)), [KEY, walking]);
  await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road'; })]);
  await p.locator('#rd-book').tap();
  await dialog.getByRole('heading', {name:'길에서 남긴 기록'}).waitFor();
  const mid = await look();
  assert.deepEqual(mid.buttons.map((b) => b.t), ['지도 돌아가기'], name + ' 걷는 중의 기록: ' + JSON.stringify(mid.buttons));
  assert.equal(mid.buttons[0].bg, GOLD, name + ' 걷는 중의 기록 금빛');
  assert.equal(mid.details, 3, name + ' 걷는 중의 기록 칸');

  assert.deepEqual(errors, [], name + ' 페이지 오류');
  await context.close();
  return name;
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const done = [];
  try {
    const origin = await gameOrigin(browser);
    for (const plan of PLANS) done.push(await play(browser, origin, plan));
  } finally {
    await browser.close();
  }
  console.log('일곱 현장 길 끝의 기록 8~10세: 탐험 입구 금빛·처음 초점·화면 안 · 다시 열어도 같음 · 나가도 원정 기록 그대로 · 걷는 중 기록과 11세 이상은 그대로 · ' + done.join(', '));
  console.log('road-end-entrance-young: ' + done.length + '/' + PLANS.length + ' no errors');
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
