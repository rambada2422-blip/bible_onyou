// 크리스마스 최종판 (12-18, 고침 81) · 광야 답사 일곱 곳 (11세 이상): 답사를 마친 그때 다음 장소 단추 (반석·시내산·금송아지는 나가는 단추)가
// 화면 아래에 가려져 있으면 보이게 올린다. 새 문구 없음 (화면이 단추까지 내려갈 뿐이다).
// 아이 흉내 95판 (11~13세, 원정 길, 고침 79·80 판)에서 찾음: '여섯째 날과 일곱째 날'을 마친 뒤 '반석에서 흐른 물 답사하기'가 화면 아래
// (390×844에서 984px)에 가려져, 봇이 '처음/나중 기록 다시 보기'와 선택 놀이 '두 날의 기록'만 오가다 원정 화면으로 나갔다 (529~572초).
// 고치기 전 측정 (고침 80 판): 안식일·반석·시내산·금송아지는 11세 이상 모든 화면 크기 (390×844·360×740·412×915·844×390)에서,
// 마라·엘림·만나는 360×740과 가로 844×390에서 단추가 화면 밖이었다. 8~10세는 시내산·금송아지에서 이미 보였다 (고침 38·40).
// 1) 11~13세 바로 들어간 안식일 390×844: 맞는 이름표를 고르면 '반석에서 흐른 물 답사하기'가 화면 안, '현장 기록 보관 완료' 제목도 화면 안.
// 2) 14~19세 마라 360×740: '엘림의 샘 답사하기'가 화면 안.
// 3) 11~13세 만나 가로 844×390: '여섯째 날과 일곱째 날 답사하기'가 화면 안.
// 4) 14~19세 반석 390×844: '물길을 수첩에 보관' 뒤 '시내산 본편으로'가 화면 안.
// 5) 11~13세 시내산 360×740: 구름이 덮인 때의 사진을 붙인 뒤 '금송아지 사건으로'가 화면 안.
// 6) 14~19세 금송아지 412×915: '현장 수첩에 보관' 뒤 '시내산 수첩으로'가 화면 안.
// 7) 8~10세 시내산 390×844: 전과 같다 (고침 40, '금송아지 사건으로'가 화면 안).
// 고침 82 (12-18): 8~10세도 같게 했다. 고치기 전 측정 (고침 81 판): 8~10세는 세로 세 크기에서 이미 화면 안이었고, 가로 844×390에서
// 마라·엘림·만나·안식일의 다음 장소 단추 (위 끝 409~475px)와 반석 '시내산 본편으로' (380px)가 화면 밖이었다.
// 8) 8~10세 마라 가로 844×390: '엘림의 샘 답사하기'가 화면 안, 상 기록 제목도 화면 안.
// 9) 8~10세 반석 가로 844×390: '시내산 본편으로'가 화면 안.
// 10) 8~10세 안식일 390×844: 이미 화면 안이므로 화면을 옮기지 않는다 (전과 같음).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/wilderness-next-reveal');
const HASH = {marah:'#marah', elim:'#elim', manna:'#manna', sabbath:'#manna-rest', rock:'#rock', sinai:'#sinai-camp', calf:'#calf'};

async function play(browser, origin, plan) {
  const {name, tier, size, stage, exit} = plan;
  const ctx = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const open = async () => { await p.goto('about:blank'); await p.goto(origin + '/index.html' + HASH[stage]); };

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await open();
  await p.locator(stage === 'rock' ? '.rp-screen' : ['sinai', 'calf'].includes(stage) ? '.sf-screen' : '.wf-pin').first().waitFor();
  // 마지막 할 일 바로 앞 저장: 이름표 고르기 / 물길 세 곳을 이은 뒤 / 두 사진을 찍은 뒤 / 세 사진을 끼운 뒤
  const right = await p.evaluate(id => {
    const w = BO.app2d.state.wilderness, stages = BO.wildField.stages;
    const st = stages.find(s => s.id === id), stop = w.stops[stages.indexOf(st)];
    if (!stop) return null;
    stop.phase = 2; w.actor = 2;
    if (id === 'rock') stop.mapped = 3;
    else if (id === 'sinai') { stop.tentPhoto = [50, 50]; stop.crowdPhoto = [50, 50]; }
    else if (id === 'calf') stop.mapped = 3;
    else {
      stop.pos = st.spots[1]; stop.dial = st.aim;
      if (st.frames) Object.assign(stop, {observed:3, mapped:2, frame:1}); else stop.mapped = st.trail.length;
    }
    BO.app2d.save();
    return st.choices ? st.choices[st.match] : '';
  }, stage);
  assert.notEqual(right, null, name + ': 저장에 그 장소의 칸이 있음');
  await open();
  if (stage === 'rock') await btn('물길을 수첩에 보관').tap();
  else if (stage === 'sinai') await p.locator('.sf-pick').nth(1).tap();
  else if (stage === 'calf') await btn('현장 수첩에 보관').tap();
  else await p.locator('.wf-tags:not([hidden])').getByRole('button', {name:right, exact:true}).tap();
  await p.waitForFunction(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index].phase === 3; });
  await p.waitForTimeout(600);
  const v = await p.evaluate(({exit, generic}) => {
    const box = e => { if (!e) return null; const r = e.getBoundingClientRect(); return {top:Math.round(r.top), bottom:Math.round(r.bottom)}; };
    const inView = e => { const r = e.getBoundingClientRect(); return r.top >= -0.5 && r.bottom <= innerHeight + 0.5; };
    // 위 메뉴 띠 같은 다른 것에 가리지 않고 실제로 보이는지 (제목의 왼쪽 위 글자 자리를 누르면 그 제목이 잡히는지)
    const shown = e => { if (!e || !inView(e)) return false; const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + Math.min(8, r.width / 2), r.top + Math.min(6, r.height / 2)); return !!hit && e.contains(hit); };
    const target = generic ? [...document.querySelectorAll('button.wf-primary')].find(b => b.textContent.trim() === exit)
      : document.querySelector('.sf-desk button.sf-shutter');
    const prize = document.querySelector('.wf-prize h2');
    return {label: target && target.textContent.trim(), box: box(target), inView: !!target && inView(target),
      prize: prize && prize.textContent.trim(), prizeInView: shown(prize), prizeBox: box(prize), h: innerHeight,
      scrolled: [...document.querySelectorAll('*')].some(e => e.scrollTop > 0) || scrollY > 0};
  }, {exit, generic: !['rock', 'sinai', 'calf'].includes(stage)});
  if (plan.shots) await p.screenshot({path:path.join(out, 'wild-next-' + plan.key + '.jpg'), quality:86});
  assert.equal(v.label, exit, name + ': 마친 뒤 나가는 단추 ' + JSON.stringify(v));
  assert.equal(v.inView, true, name + ': 마친 그때 \'' + exit + '\'가 화면 안 ' + JSON.stringify(v.box) + ' / ' + v.h);
  if (plan.prize) {
    assert.equal(v.prize, plan.prize, name + ': 보관 완료 제목');
    assert.equal(v.prizeInView, true, name + ': \'' + plan.prize + '\' 제목도 화면 안');
  }
  if (plan.prizeSeen) assert.equal(v.prizeInView, true, name + ': 상 기록 제목 \'' + v.prize + '\'도 화면 안');
  if (plan.still) assert.equal(v.scrolled, false, name + ': 이미 화면 안이라 화면을 옮기지 않음');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close(); console.log(name + ' 통과 · ' + exit + ' ' + JSON.stringify(v.box));
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'11~13세 안식일 390', key:'t1-sabbath-390', tier:1, size:{width:390, height:844}, stage:'sabbath', exit:'반석에서 흐른 물 답사하기', prize:'현장 기록 보관 완료', shots:true},
      {name:'14~19세 마라 360', key:'t2-marah-360', tier:2, size:{width:360, height:740}, stage:'marah', exit:'엘림의 샘 답사하기'},
      {name:'11~13세 만나 가로 844', key:'t1-manna-844', tier:1, size:{width:844, height:390}, stage:'manna', exit:'여섯째 날과 일곱째 날 답사하기'},
      {name:'14~19세 반석 390', key:'t2-rock-390', tier:2, size:{width:390, height:844}, stage:'rock', exit:'시내산 본편으로', shots:true},
      {name:'11~13세 시내산 360', key:'t1-sinai-360', tier:1, size:{width:360, height:740}, stage:'sinai', exit:'금송아지 사건으로'},
      {name:'14~19세 금송아지 412', key:'t2-calf-412', tier:2, size:{width:412, height:915}, stage:'calf', exit:'시내산 수첩으로'},
      {name:'8~10세 시내산 390', key:'t0-sinai-390', tier:0, size:{width:390, height:844}, stage:'sinai', exit:'금송아지 사건으로'},
      {name:'8~10세 마라 가로 844', key:'t0-marah-844', tier:0, size:{width:844, height:390}, stage:'marah', exit:'엘림의 샘 답사하기', prizeSeen:true, shots:true},
      {name:'8~10세 반석 가로 844', key:'t0-rock-844', tier:0, size:{width:844, height:390}, stage:'rock', exit:'시내산 본편으로'},
      {name:'8~10세 안식일 390', key:'t0-sabbath-390', tier:0, size:{width:390, height:844}, stage:'sabbath', exit:'반석에서 흐른 물 답사하기', prizeSeen:true, still:true}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('광야 일곱 곳 답사를 마친 그때 다음 장소·나가는 단추가 화면 안 (고침 81 11세 이상 · 고침 82 8~10세 가로 화면) · 10건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
