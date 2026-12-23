// 크리스마스 최종판 (12-17) · 출 14:22 홍해 · '홍해를 건너는 대행렬'과 '홍해를 건너다' 영상 화면: 8~10세가 행렬에서 할 일
// (아이·소·양 찾기와 '한 가족을 따라 찍기')을 다 마치면 금빛은 나가는 단추 하나에만 남는다 (행렬 → 홍해 영상 → 홍해 본편).
// 다 마친 가족 사진 단추와 '건너는 행렬 자세히 보기'는 보통 단추 색, '처음부터 다시 보기' 글자는 금빛을 거둔다. 새 문구 없음.
// 아이 흉내 22판에서 찾음: 찾기를 다 마친 뒤 행렬 화면에서 진한 장면 칩과 재생만 거듭 누르다 '같은 화면 10번'에서 멈췄다.
// 1) 8~10세: 찾기 셋은 마침, 가족 사진은 두 장 모아 한 장만 이음 → 다 마치기 전은 원래 색 → 사진판에서 마저 이어 닫으면
//    행렬의 '홍해 영상으로 돌아가기'만 금빛 → 누르면 영상 화면의 '홍해 본편으로 돌아가기'만 금빛 → 누르면 홍해 본편.
// 2) 8~10세: 가족 사진은 마침, 찾기는 둘만 → '양 찾기'로 마지막을 찾아 돌아오면 금빛이 나가는 단추로. 새로 고쳐 다시 들어와도 같다.
// 3) 11~13세 (고침 75, 12-18): 가족 사진 세 장 중 두 장만 이은 기록 → 다 마치기 전은 원래 색 → 사진판에서 마저 이어 닫으면
//    1)과 같이 나가는 단추만 금빛 (아이 흉내 79·80판은 다 마친 뒤에도 금빛으로 남은 가족 사진 단추를 거듭 열었다).
// 4) 14~19세 (고침 75): 네 장 중 세 장만 이은 기록으로 3)과 같은 길.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sea-crowd-finished');
const GOLD = 'rgb(244, 197, 111)', FAMILY_GOLD = 'rgb(247, 218, 153)', PLAIN = 'rgb(32, 69, 78)';
const REPLAY_GOLD = 'rgb(255, 218, 136)';
// 나이별 가족 사진 (영상 프레임 번호): 8~10세 두 장, 11~13세 세 장
const FAMILY = {0:{photos:[10, null, null, 240], n:2}, 1:{photos:[10, 90, null, 240], n:3}, 2:{photos:[10, 90, 150, 240], n:4}};

async function play(browser, origin, {tier, finds, linked, name}) {
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const loc = s => p.locator(s);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const paint = (x, prop = 'backgroundColor') => x.evaluate((e, prop) => getComputedStyle(e)[prop], prop);
  const shot = async file => { await p.screenshot({path:path.join(out, (tier ? 't' + tier + '-' : '') + file), quality:86}); };
  const film = loc('.rs-film-screen.sea-screen'), crowd = loc('.rs-film-screen.crowd-screen');
  const filmReady = () => p.waitForFunction(() => document.querySelector('.sea-film')?.readyState >= 1);
  // 영상 화면: 나가는 단추·'건너는 행렬 자세히 보기'·'처음부터 다시 보기' 글자
  async function filmColors(where, finished) {
    await film.waitFor();
    assert.equal(await film.evaluate(s => s.hasAttribute('data-finished')), finished, name + ' ' + where + ': 다 마침 표시');
    const exit = film.locator('.rs-film-back'), go = film.locator('.rs-primary'), replay = film.locator('.rs-replay');
    assert.equal(await exit.innerText(), '홍해 본편으로 돌아가기');
    assert.equal(await paint(exit) === GOLD, finished, name + ' ' + where + ': 나가는 단추 금빛');
    assert.equal(await paint(go), finished ? PLAIN : GOLD, name + ' ' + where + ': 행렬 단추 색');
    assert.equal(await paint(replay, 'color') === REPLAY_GOLD, !finished, name + ' ' + where + ': 다시 보기 글자 금빛');
  }
  async function crowdColors(where, finished) {
    await crowd.waitFor();
    assert.equal(await crowd.evaluate(s => s.hasAttribute('data-finished')), finished, name + ' ' + where + ': 다 마침 표시');
    const exit = crowd.locator('.rs-film-back'), family = crowd.locator('.sf-enter'), replay = crowd.locator('.rs-replay');
    assert.equal(await exit.innerText(), '홍해 영상으로 돌아가기');
    assert.equal(await paint(exit) === GOLD, finished, name + ' ' + where + ': 나가는 단추 금빛');
    assert.equal(await paint(family), finished ? PLAIN : FAMILY_GOLD, name + ' ' + where + ': 가족 사진 단추 색');
    assert.equal(await paint(replay, 'color') === REPLAY_GOLD, !finished, name + ' ' + where + ': 다시 보기 글자 금빛');
  }
  async function enterFilm() {
    const mute = loc('.rs-nav [data-muted]').first();
    if (await mute.getAttribute('data-muted') !== 'true') await mute.tap();
    await btn('홍해 횡단 영상 보기').tap(); await filmReady();
  }

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  // 저장에 이미 해 둔 일을 심는다 (게임 안 상태에 넣고 저장한 뒤 새로 연다).
  await p.evaluate(([finds, family, k, linked]) => {
    const app = BO.app2d;
    app.state.redSeaPhotos = finds;
    const snaps = [];
    snaps[k] = {photos:family.photos, at:family.photos[3], index:linked};
    app.state.seaSnapshots = snaps;
    app.save();
  }, [finds, FAMILY[tier], tier, linked]);
  await p.goto('about:blank'); await p.goto(origin + '/index.html#redsea-drum');
  await enterFilm();
  const all = finds === 7 && linked === FAMILY[tier].n;
  await filmColors('영상 화면 처음', all);
  await btn('건너는 행렬 자세히 보기').tap(); await crowd.waitFor();
  await crowdColors('행렬 처음', all);

  if (name.endsWith('가족 사진으로 마침')) {
    await shot('1-행렬-마치기전.jpg');
    await crowd.locator('.sf-enter').tap();
    await loc('.sf-dialog .sf-snap:enabled').waitFor();
    await btn('이어 보기').tap();
    await loc('.sf-photo[data-shot="3"]').tap();
    assert.match(await loc('.sf-dialog .sf-tip').innerText(), /^출 14:22/);
    await btn('닫기').tap(); await loc('.sf-dialog').waitFor({state:'detached'});
    await crowdColors('가족 사진을 다 이은 뒤', true);
    await shot('1-행렬-다마침.jpg');
    await btn('홍해 영상으로 돌아가기').tap();
    await filmColors('행렬에서 돌아온 영상 화면', true);
    await shot('1-영상-다마침.jpg');
    await btn('홍해 본편으로 돌아가기').tap();
    await film.waitFor({state:'detached'});
    await btn('홍해 횡단 영상 보기').waitFor();
  } else if (name.endsWith('찾기로 마침')) {
    await btn('양 찾기').tap();
    await btn('양 사진 찍기').tap();
    await btn('행렬로 돌아가기').tap();
    await crowdColors('마지막 찾기 뒤', true);
    await btn('홍해 영상으로 돌아가기').tap();
    await filmColors('행렬에서 돌아온 영상 화면', true);
    await p.goto('about:blank'); await p.goto(origin + '/index.html#redsea-drum');
    await enterFilm();
    await filmColors('새로 고친 뒤 영상 화면', true);
    await btn('건너는 행렬 자세히 보기').tap();
    await crowdColors('새로 고친 뒤 행렬', true);
  }
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await p.close();
  return name;
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const c of [
      {tier:0, finds:7, linked:1, name:'8~10세 가족 사진으로 마침'},
      {tier:0, finds:3, linked:2, name:'8~10세 찾기로 마침'},
      {tier:1, finds:7, linked:2, name:'11~13세 가족 사진으로 마침'},
      {tier:2, finds:7, linked:3, name:'14~19세 가족 사진으로 마침'},
    ]) lines.push(await play(browser, origin, c));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('홍해 대행렬과 영상 화면 다 마친 뒤 나가는 단추만 금빛 (8~10세, 고침 75로 11세 이상도) · 4건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
