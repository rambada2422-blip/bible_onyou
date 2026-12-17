// 크리스마스 최종판 (12-17) · 출 14 홍해 본편: 8~10세는 지금 할 일 단추 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 37판에서 찾음: 고침 22·23 뒤 봇이 가족 사진과 행렬을 마치고 홍해 본편으로 돌아왔지만, 바닷가(1/3)와 마른 길(2/3)에
// 금빛 할 일이 없어 금빛 글자의 '홍해 횡단 영상 보기'와 본편만 오가다 '같은 화면 10번'에서 멈췄다.
// 1) 8~10세: 바닷가에서 '앞바다 보기'만 금빛 → '뒤쪽 길 보기'를 먼저 눌러도 남은 '앞바다 보기'가 금빛 → 두 방향을 다 보면
//    '모세가 전한 말 살피기'가 금빛 → 누르면 표시 없이 원래 금빛 '바다 가운데로' → 마른 길에서 '앞으로 걷기'만 금빛.
//    영상 단추는 금빛 글자를 거둔다. 새로 고쳐도, 영상을 보고 돌아와도 같다. 건너편에 닿으면 표시가 사라지고 원래 금빛
//    '건너온 바다 돌아보기'만 남는다. 다른 곳에서 바닷가를 다시 열면(재관람) 원래 금빛 '보던 탐험으로 돌아가기'만 금빛이다.
// 2) 11~13세: 표시 없음, 영상 단추 글자는 원래 금빛.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sea-main-young');
const GOLD = 'rgb(244, 197, 111)', PLAIN = 'rgb(32, 69, 78)', FILM_TEXT_GOLD = 'rgb(255, 220, 150)';

async function play(browser, origin, tier) {
  const name = ['8~10세', '11~13세'][tier];
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const paint = (x, prop = 'backgroundColor') => x.evaluate((e, prop) => getComputedStyle(e)[prop], prop);
  const shot = async file => { if (tier === 0) await p.screenshot({path:path.join(out, file), quality:86}); };
  const marked = () => p.evaluate(() => Array.from(document.querySelectorAll('[data-rs-todo]'), b => b.getAttribute('aria-label') || b.textContent.trim()));
  // 지금 금빛 표시가 붙은 단추가 이것 하나뿐이고, 정말 금빛으로 칠해졌는가
  async function only(label, where) {
    assert.deepEqual(await marked(), label ? [label] : [], name + ' ' + where + ': 금빛 표시');
    if (label) assert.equal(await paint(btn(label)), GOLD, name + ' ' + where + ': ' + label + ' 금빛');
  }
  async function filmText(where) {
    const film = p.locator('.rs-footer .rs-film-entry');
    assert.equal(await paint(film, 'color') === FILM_TEXT_GOLD, tier !== 0, name + ' ' + where + ': 영상 단추 글자 금빛');
  }
  async function reopen(hash) {
    await p.goto('about:blank'); await p.goto(origin + '/index.html' + hash);
    await p.locator('.rs-screen').waitFor();
  }

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await p.evaluate(() => BO.app2d.save());
  await reopen('#redsea');
  const mute = p.locator('.rs-nav [data-muted]').first();
  if (await mute.getAttribute('data-muted') !== 'true') await mute.tap();
  assert.equal(await p.locator('.rs-screen').evaluate(s => s.hasAttribute('data-young')), tier === 0, name + ': 8~10세 표시');
  await btn('앞바다 보기').waitFor();
  await filmText('바닷가 처음');
  if (tier === 1) {
    await only(null, '바닷가 처음');
    assert.equal(await paint(btn('앞바다 보기')), PLAIN);
    await btn('앞바다 보기').tap(); await btn('뒤쪽 길 보기').tap();
    await only(null, '두 방향을 본 뒤');
    await btn('모세가 전한 말 살피기').tap(); await btn('바다 가운데로').tap();
    await btn('앞으로 걷기').waitFor();
    await only(null, '마른 길 처음'); await filmText('마른 길 처음');
    assert.equal(await paint(btn('앞으로 걷기')), PLAIN);
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await p.close(); console.log(name + ' 통과');
    return;
  }

  await only('앞바다 보기', '바닷가 처음');
  assert.equal(await paint(btn('뒤쪽 길 보기')), PLAIN, name + ' 바닷가 처음: 뒤쪽 길 보기 색');
  assert(await btn('모세가 전한 말 살피기').isHidden() && await btn('바다 가운데로').isHidden());
  await shot('1-바닷가-처음.jpg');
  // 순서를 거꾸로 눌러도 남은 방향이 금빛
  await btn('뒤쪽 길 보기').tap();
  await only('앞바다 보기', '뒤쪽 길을 먼저 본 뒤');
  assert.equal(await paint(btn('뒤쪽 길 보기')), PLAIN, name + ' 뒤쪽 길을 먼저 본 뒤: 본 방향 색');
  await reopen('#redsea');
  await only('앞바다 보기', '새로 고친 뒤');
  await btn('앞바다 보기').tap();
  await only('모세가 전한 말 살피기', '두 방향을 본 뒤');
  assert.equal(await paint(btn('앞바다 보기')), PLAIN, name + ' 두 방향을 본 뒤: 앞바다 보기 색');
  await shot('2-두방향-본뒤.jpg');
  await btn('모세가 전한 말 살피기').tap();
  await btn('바다 가운데로').waitFor();
  await only(null, '모세가 전한 말을 본 뒤');
  assert.equal(await paint(btn('바다 가운데로')), GOLD, name + ' 모세가 전한 말을 본 뒤: 바다 가운데로 금빛');
  await btn('바다 가운데로').tap();

  await btn('앞으로 걷기').waitFor();
  await only('앞으로 걷기', '마른 길 처음');
  await filmText('마른 길 처음');
  assert.equal(await paint(btn('친구 따라 걷기')), PLAIN, name + ' 마른 길 처음: 친구 따라 걷기 색');
  await btn('앞으로 걷기').tap();
  await p.waitForFunction(() => document.querySelector('.rs-range')?.value === '5');
  await shot('3-마른길-한걸음.jpg');
  await reopen('#redsea');
  await only('앞으로 걷기', '마른 길 새로 고친 뒤');
  // 영상을 보고 돌아와도 같은 단추가 금빛
  await btn('홍해 횡단 영상 보기').tap();
  await p.locator('.rs-film-screen.sea-screen').waitFor();
  await btn('홍해 본편으로 돌아가기').tap();
  await btn('앞으로 걷기').waitFor();
  await only('앞으로 걷기', '영상에서 돌아온 뒤');
  await filmText('영상에서 돌아온 뒤');
  // 건너편에 닿으면 표시가 사라지고 원래 금빛 '건너온 바다 돌아보기'
  await p.locator('.rs-range').evaluate(r => { r.value = '100'; r.dispatchEvent(new Event('input', {bubbles:true})); });
  await btn('건너온 바다 돌아보기').waitFor();
  await only(null, '건너편에 닿은 뒤');
  assert.equal(await paint(btn('건너온 바다 돌아보기')), GOLD, name + ' 건너편에 닿은 뒤: 돌아보기 금빛');
  assert(await btn('앞으로 걷기').isDisabled());
  await shot('4-건너편.jpg');
  // 바닷가 재관람: 원래 금빛 '보던 탐험으로 돌아가기'만 금빛이고 표시는 없다
  await reopen('#redsea-coast');
  await btn('보던 탐험으로 돌아가기').waitFor();
  await only(null, '바닷가 재관람');
  assert.equal(await paint(btn('보던 탐험으로 돌아가기')), GOLD, name + ' 바닷가 재관람: 돌아가기 금빛');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await p.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const tier of [0, 1]) await play(browser, origin, tier);
  } finally { await browser.close(); }
  console.log('홍해 본편 8~10세 지금 할 일 단추 하나만 금빛 · 2건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
