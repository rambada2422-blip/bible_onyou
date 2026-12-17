// 크리스마스 최종판 (12-17) · 출 40:34–38 성막 위의 구름 관찰경: 8~10세는 지금 할 일 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 47판에서 찾음: 첫 사진(구름이 머물 때)을 찍은 뒤에도 '지금 찍기'가 늘 금빛이라, 봇은 구름이 뜨기 전에
// '지금 찍기'를 거듭 눌렀다. 누를 때마다 영상이 멈춰 구름이 떠오르는 때(3초 뒤)에 닿지 못했고, 두 번째 사진까지 96초를 맴돌았다.
// 1) 8~10세: 처음(0초, 구름이 머문 때)은 '지금 찍기'가 금빛. 끝으로 옮기면 '지금 찍기'는 보통 단추 색이고 '1초 전'이 금빛,
//    1초 전을 거듭 눌러 머문 때로 돌아오면 다시 '지금 찍기'. 찍은 뒤에는 '재생'이 금빛이고 '지금 찍기'는 보통 색
//    (눌러도 사진은 그대로, 새로 고쳐도 같음). 영상이 흐르는 동안 구름이 뜨기 전에는 금빛이 없고, 3초를 지나면 '지금 찍기'가 금빛.
//    찍으면 두 장이 되고 '지도에서 두 때 찾기'가 금빛. 단추는 색만 바뀐다 (크기 그대로).
// 2) 11~13세: 금빛 표시 없음. '지금 찍기'는 늘 금빛, '재생'·'1초 전'은 원래 색.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/cloud-scope-young');
const GOLD = 'rgb(246, 189, 91)', PLAIN = 'rgb(229, 219, 192)', PLAY = 'rgb(32, 82, 75)';

async function play(browser, origin, plan) {
  const {name, tier} = plan;
  const young = tier === 0;
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const dialog = p.locator('.cl-view');
  const shot = async file => { if (plan.shots) await dialog.screenshot({path:path.join(out, file), quality:86}); };
  const ready = () => p.locator('.cl-snap:enabled').waitFor();
  const cuts = () => p.evaluate(() => JSON.parse(localStorage.bo_demo_v1).exodusTrail.tentRecord.cloudCuts || [null, null]);
  const open = async () => { await p.locator('.cl-open').tap(); await dialog.waitFor(); await ready(); };
  const sizes = new Map();
  // 지금 무엇이 금빛인가: 할 일 표시, '지금 찍기', '재생'(또는 '멈춤'·'다시 보기'), '1초 전', '1초 뒤'.
  const look = () => p.evaluate(async () => {
    await document.fonts.ready;
    const d = document.querySelector('.cl-view'), video = d.querySelector('video');
    const snap = d.querySelector('.cl-snap'), play = d.querySelector('.cl-play');
    const [earlier, , later] = d.querySelectorAll('.cl-control button');
    const color = b => getComputedStyle(b).backgroundColor;
    return {
      todo: d.dataset.todo || null, time: video.currentTime, paused: video.paused,
      snap: color(snap), snapText: snap.textContent.trim(),
      snapSize: ['width', 'height'].map(k => Math.round(snap.getBoundingClientRect()[k])),
      snapBox: ['borderTopWidth', 'paddingLeft', 'fontWeight'].map(k => getComputedStyle(snap)[k]).join(' '),
      play: color(play), playText: play.textContent.trim(), earlier: color(earlier), later: color(later),
      marked: Array.from(d.querySelectorAll('.cl-control [data-todo]'), b => b.textContent.trim())
    };
  });
  // want: snap('지금 찍기'), play('재생'), back('1초 전'), wait(영상이 흐르는 동안 금빛 없음).
  async function only(want, where) {
    const v = await look(), tag = name + ' ' + where + ': ';
    assert.equal(v.todo, young ? want : null, tag + '할 일 표시 ' + v.todo + ' (' + v.time.toFixed(2) + '초)');
    assert.equal(v.snap, !young || want === 'snap' ? GOLD : PLAIN, tag + v.snapText + ' 색');
    assert.equal(v.play, young && want === 'play' ? GOLD : PLAY, tag + v.playText + ' 색');
    assert.equal(v.earlier, young && want === 'back' ? GOLD : PLAIN, tag + '1초 전 색');
    assert.equal(v.later, PLAIN, tag + '1초 뒤 색');
    assert.deepEqual(v.marked, young && want === 'play' ? [v.playText] : young && want === 'back' ? ['1초 전'] : [], tag + '금빛 표시');
    // 색만 바뀌고 단추 크기는 그대로다.
    if (!sizes.has(v.snapText)) sizes.set(v.snapText, v.snapSize);
    else assert.deepEqual(v.snapSize, sizes.get(v.snapText), tag + v.snapText + ' 단추 크기 그대로');
    assert.equal(v.snapBox, '1px 9px 700', tag + '지금 찍기 테·여백·굵기 그대로');
    return v;
  }
  try {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.goto(origin + '/index.html#tabernacle');
    await p.locator('.cl-open').waitFor();
    await open();

    // 처음(0초)은 구름이 지붕에 머문 때: '지금 찍기'만 금빛.
    await only('snap', '처음');
    await shot('1-처음-지금찍기.jpg');
    // 끝으로 옮기면(떠오른 뒤) 아직 머문 때 사진이 없으니 '1초 전'이 금빛. 1초 전을 거듭 눌러 머문 때로 돌아온다.
    await p.locator('.cl-view input').press('End');
    await ready();
    await only('back', '끝으로 옮김');
    await shot('2-끝-1초전금빛.jpg');
    let back = 0;
    while ((await look()).todo !== 'snap' && young || !young && back < 5) {
      assert.ok(++back <= 5, name + ' 1초 전을 다섯 번 안에 머문 때로');
      await btn('1초 전').tap();
      await ready();
      const v = await look();
      if (v.time >= 1.8) await only('back', '1초 전 ' + back + '번');
    }
    await only('snap', '머문 때로 돌아옴');
    await btn('지금 찍기').tap();
    await p.waitForFunction(() => JSON.parse(localStorage.bo_demo_v1).exodusTrail.tentRecord.cloudCuts?.[0] != null);
    const first = await cuts();
    assert.ok(first[0] < 1.8 && first[1] === null, name + ' 머물 때 사진 ' + JSON.stringify(first));

    // 머문 때를 찍은 뒤: 남은 사진(떠오른 뒤)은 뒤에 있으니 '재생'이 금빛, '지금 찍기'는 보통 색. 눌러도 사진은 그대로.
    await only('play', '머문 때를 찍은 뒤');
    await shot('3-첫사진뒤-재생금빛.jpg');
    await btn('지금 찍기').tap();
    assert.match(await p.locator('.cl-prompt').innerText(), /같은 때를 이미 찍었어요/);
    assert.deepEqual(await cuts(), first, name + ' 같은 때를 또 찍어도 그대로');
    await only('play', '같은 때를 또 누름');
    // 새로 고쳐도 같다.
    await p.reload();
    await p.locator('.cl-open').waitFor();
    await open();
    await only('play', '새로 고친 뒤');

    // 재생하면 구름이 뜨기 전에는 금빛이 없다 (기다림). 3초를 지나면 '지금 찍기'가 금빛.
    await btn('재생').tap();
    await p.waitForFunction(() => !document.querySelector('.cl-view video').paused);
    const early = await look();
    assert.ok(early.time < 2.6, name + ' 재생 직후 ' + early.time);
    await only(young ? 'wait' : 'snap', '영상이 흐르는 동안 (구름이 뜨기 전)');
    await shot('4-흐르는동안-기다림.jpg');
    await p.waitForFunction(() => document.querySelector('.cl-view video').currentTime > 3.3);
    await p.waitForFunction(() => document.querySelector('.cl-view').dataset.todo === 'snap' || !document.querySelector('.cl-view').dataset.todo);
    await only('snap', '구름이 뜬 뒤 (영상이 흐름)');
    await shot('5-구름뜸-지금찍기.jpg');
    await btn('지금 찍기').tap();
    await p.waitForFunction(() => JSON.parse(localStorage.bo_demo_v1).exodusTrail.tentRecord.cloudCuts?.[1] != null);
    const both = await cuts();
    assert.ok(both[0] === first[0] && both[1] >= 3, name + ' 두 사진 ' + JSON.stringify(both));
    const done = await only('snap', '두 장을 찍음');
    assert.equal(done.snapText, '지도에서 두 때 찾기');
    await btn('지도에서 두 때 찾기').tap();
    await dialog.waitFor({state:'detached'});
    assert.match(await p.locator('.cl-open').innerText(), /사진 2\/2/);
    assert.deepEqual(errors, [], name + ' 오류');
    console.log(name, '처음 지금 찍기 → 끝에서 1초 전 ' + back + '번 → 머문 때 → 재생 → 구름이 뜬 뒤 지금 찍기, 금빛 한 곳씩');
  } finally {
    await p.close();
  }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await play(browser, origin, {name:'8~10세', tier:0, shots:true});
    await play(browser, origin, {name:'11~13세', tier:1});
  } finally {
    await browser.close();
  }
  console.log('성막 구름 관찰경 8~10세 지금 할 일 하나만 금빛 · 2건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
