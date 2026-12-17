// 크리스마스 최종판 (12-17) · 일곱 현장 원정의 바다 건너기 끝 '건너편의 노래' 8~10세: 소고 장단을 마치면 진한 단추가 '원정에서 계속'으로 (고침 53).
// 아이 흉내 50판의 마지막 측정(run70)에서 찾음: 봇이 진한 '소고 두드리기'를 세 번 쳐 장단을 마친 뒤 다른 단추를 찾다 '다른 길로 건너기'를 골라
// 바다를 처음부터 다시 건넜다 (앞으로 가는 '원정에서 계속'은 밑줄 글 단추 다섯 개 가운데 하나였다).
// 고친 뒤 (진한 단추 자리만 옮김, 새 문구·차례·동작은 그대로, 8~10세만):
//   1) 처음에는 예전처럼 '소고 두드리기'가 진하고 초점도 거기. 두 번 쳐도 그대로.
//   2) 세 번 쳐 장단을 마치면 진한 단추가 '원정에서 계속'으로 옮겨 가고 화면 안에 보인다. 치던 단추에서 초점은 옮기지 않는다 (네 번째도 소고).
//   3) 장단을 마친 뒤 창을 다시 열거나 '본문 단서'에서 돌아오면 처음부터 '원정에서 계속'이 진하고 초점도 거기.
//   4) 원정에서 오지 않고 바로 연 바다 건너기는 같은 자리의 '일곱 현장 원정'이 진해진다. '원정에서 계속'을 누르면 원정 지도로 간다.
//   5) 11~13세·14~19세·나이를 고르지 않았을 때는 예전 그대로 ('소고 두드리기'만 진함).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/crossing-song-young');
const KEY = 'onyou.crossing.v1';
const ENDED = {v:1, z:128, x:0, light:true, traveler:true, route:'shelf', gusts:0, ended:true, started:true, sound:false, sharedSound:true, friend:0, track:[], trails:{}, sync:0, signals:[]};

async function play(browser, origin, plan) {
  const {name, tier, size, journey = true} = plan;
  const young = tier === 0;
  const next = journey ? '원정에서 계속' : '일곱 현장 원정';
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  async function open(seed) {
    await p.goto('about:blank');
    await p.goto(origin + '/expedition.html#seed');
    if (seed) await p.evaluate(([g, t, k]) => {
      localStorage.clear();
      localStorage.setItem('onyou.campaign.v1', JSON.stringify(t === null ? {v:1, sound:false, slots:{}} : {v:1, tier:t, sound:false, slots:{}}));
      localStorage.setItem(k, JSON.stringify(g));
    }, [ENDED, tier, KEY]);
    await p.goto('about:blank');
    await p.goto(origin + '/expedition.html#' + (journey ? 'crossing-journey' : 'crossing'));
    await p.getByRole('button', {name:'건너편 다시 보기', exact:true}).click();
    await p.locator('#cx-heading', {hasText:'건너편의 노래'}).waitFor();
    await p.waitForTimeout(200);
  }
  const look = () => p.evaluate(() => [...document.querySelectorAll('#cx-choices button')].map(b => {
    const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {t:b.textContent, primary:b.classList.contains('cx-primary'), focus:document.activeElement === b, h:Math.round(r.height),
      inView:r.top >= 0 && r.bottom <= innerHeight + .5 && r.left >= 0 && r.right <= innerWidth + .5, hit:hit === b || b.contains(hit)};
  }));
  async function expect(when, lead, focus) {
    const v = await look();
    const tag = name + ' ' + when + ': ' + JSON.stringify(v);
    assert.deepEqual(v.map(b => b.t), ['소고 두드리기', '테두리 치기', '걸어온 길 보기', next, '다른 길로 건너기', '본문 단서'], tag + ' 단추 글과 차례 그대로');
    assert.deepEqual(v.filter(b => b.primary).map(b => b.t), [lead], tag + ' 진한 단추 하나');
    const b = v.find(x => x.t === lead);
    assert(b.inView && b.hit, tag + ' 진한 단추가 화면 안에 보이고 가려지지 않음');
    v.forEach(x => assert(x.h >= 44, tag + ' 단추 높이 44 이상'));
    assert.deepEqual(v.filter(x => x.focus).map(x => x.t), [focus], tag + ' 초점');
    return v;
  }
  const song = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null')?.song || null, KEY);
  const tap = async (text) => { await p.locator('#cx-choices').getByRole('button', {name:text, exact:true}).click(); await p.waitForTimeout(250); };
  try {
    await open(true);
    await expect('처음', '소고 두드리기', '소고 두드리기');
    await tap('소고 두드리기');
    await tap('소고 두드리기');
    await expect('두 번 친 뒤', '소고 두드리기', '소고 두드리기');
    assert.equal(await song(), null, name + ': 두 번으로는 장단이 아직 남지 않음');
    await tap('소고 두드리기');
    const done = await song();
    assert.equal(done?.length, 3, name + ': 세 번 쳐 장단이 저장됨 ' + JSON.stringify(done));
    await expect('장단을 마친 뒤', young ? next : '소고 두드리기', '소고 두드리기');
    if (plan.shot) await p.screenshot({path:path.join(out, 'young-song-next.jpg'), quality:86});
    await tap('소고 두드리기');
    await expect('네 번째 소고', young ? next : '소고 두드리기', '소고 두드리기');
    // 본문 단서에서 돌아와도 같다 (장단은 저장되어 있다)
    await tap('본문 단서');
    await p.locator('#cx-heading', {hasText:'바다와 건너편'}).waitFor();
    await tap('건너편으로 돌아가기');
    await p.locator('#cx-heading', {hasText:'건너편의 노래'}).waitFor();
    await expect('본문 단서에서 돌아옴', young ? next : '소고 두드리기', young ? next : '소고 두드리기');
    // 다시 열어도 같다
    await open(false);
    await expect('다시 연 창', young ? next : '소고 두드리기', young ? next : '소고 두드리기');
    if (young && journey) {
      await tap(next);
      await p.waitForFunction(() => location.hash === '#road-arrival');
      await p.locator('#road').waitFor();
    }
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    return name;
  } finally { await p.close(); }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const plans = [
      {name:'8~10세 390 원정', tier:0, size:{width:390, height:844}, shot:true},
      {name:'8~10세 320 원정', tier:0, size:{width:320, height:568}},
      {name:'8~10세 390 바로 연 바다 건너기', tier:0, size:{width:390, height:844}, journey:false},
      {name:'11~13세 390 원정', tier:1, size:{width:390, height:844}},
      {name:'14~19세 390 원정', tier:2, size:{width:390, height:844}},
      {name:'나이 고르지 않음 390 원정', tier:null, size:{width:390, height:844}}
    ];
    const results = [];
    for (const plan of plans) {
      results.push(await play(browser, origin, plan));
      console.log('PASS', plan.name);
    }
    await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(results, null, 2));
    console.log('crossing-song-young: ' + results.length + '/6 no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
