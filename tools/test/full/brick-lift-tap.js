// 크리스마스 최종판 (12-17) · 성 아래 벽돌 일터 '탐험대 이야기 · 모형 벽돌' (본편 첫 현장): 마지막 짐 앞 '함께 들기'.
// 3차 field.js가 기계가 바쁠 때 (다른 시험이나 전체 점검과 함께) 11~13세 판의 같은 곳에서 세 번 실패했다: 다섯째 짐을 끌어 놓은 바로 뒤
// '함께 들기'를 눌러도 '짐이 기울었어요'가 뜨지 않았다 (오류 사진: 막대 0칸, 처음 안내 글 그대로 = 누름이 단추에 닿지 않음).
// 브라우저는 드래그 바로 뒤의 탭에서 click을 생략할 수 있다. 같은 놀이의 바구니·고르기 칸은 그래서 app.tapAfterDrag로
// 손가락을 뗀 그 자리에서 click을 직접 부르는데, 드래그 뒤에 새로 그려지는 '함께 들기'만 빠져 있었다 (고침 55).
// 다 놓은 바로 뒤에 누를 수 있는 '다시 만들기'·휴의 관찰지 두 칸·'부르짖음의 기록으로'도 같은 까닭으로 감쌌다 (고침 56).
// 이 시험은 브라우저가 click을 만들지 않는 합성 터치(touchstart·touchend)로 누른다. 고치기 전 코드는 여기서 실패한다.
// 1) 8~10세 390×844: 짐 다섯 개를 탭으로 옮김 → 6 / 6 '함께 들기' → 합성 터치 한 번 → '짐이 기울었어요' (막대에 초점)
//    → 손가락이 10px 넘게 미끄러진 합성 터치는 누름이 아님 (글 그대로) → 막대 두 칸 → '두 손이 나란해요'
//    → 실제 터치(CDP) 탭 한 번 → 함께 들어 '벽돌 짐 잡기'가 나옴 (두 번 눌린 것처럼 넘어가지 않음) → 말림터에 놓아 '함께 완성'.
//    → 다 놓은 바로 뒤 (고침 56): 합성 터치로 '다시 만들기' → 1 / 6, 관찰지 두 칸 → 둘 다 기록함, '부르짖음의 기록으로' → 다음 장면.
// 2) 같은 판에서 마우스로 누르는 길도 그대로 (기울었어요 → 나란해요 → 함께 들기 → 함께 완성 → 다시 만들기 → 관찰지 두 칸 → 다음 장면).
// 페이지 오류 0. 새 문구 없음 (단추·글은 원래 그대로).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/brick-lift-tap');

// 브라우저가 click을 만들지 않는 합성 터치. target은 단추 글 또는 {css, nth}. moved는 손가락이 뗄 때까지 미끄러진 거리(px).
async function synthTap(page, target, moved = 0) {
  return page.evaluate(([target, moved]) => {
    const b = typeof target === 'string'
      ? [...document.querySelectorAll('button')].find(x => x.textContent.trim() === target && x.getClientRects().length)
      : document.querySelectorAll(target.css)[target.nth];
    if (!b) return 'no button';
    b.scrollIntoView({block: 'center'});
    const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    const down = new Touch({identifier: 41, target: b, clientX: x, clientY: y});
    const up = new Touch({identifier: 41, target: b, clientX: x + moved, clientY: y});
    b.dispatchEvent(new TouchEvent('touchstart', {touches: [down], targetTouches: [down], changedTouches: [down], bubbles: true, cancelable: true}));
    b.dispatchEvent(new TouchEvent('touchend', {touches: [], targetTouches: [], changedTouches: [up], bubbles: true, cancelable: true}));
    return 'ok';
  }, [target, moved]);
}

async function toLift(page, origin, mouse) {
  const find = name => page.getByRole('button', {name, exact: true});
  const press = loc => mouse ? loc.click() : loc.tap();
  await page.goto(origin + '/index.html');
  await press(find('탐험 시작'));
  await press(page.locator('.tier').nth(0));
  await press(find('출발 준비 완료'));
  await press(page.locator('.node.play').first());
  await find('짓고 있는 성 살펴보기').waitFor();
  await page.waitForTimeout(320);
  await press(find('짓고 있는 성 살펴보기'));
  await page.waitForTimeout(350);
  await press(find('운반 중인 벽돌 바구니 살펴보기'));
  await page.waitForTimeout(350);
  await press(find('성으로 오르는 운반길 살펴보기'));
  await press(page.getByText('흙을 이기고', {exact: true}));
  await press(page.getByText('벽돌을 굽는', {exact: true}));
  const source = page.locator('.by-table .by-take'), dest = page.locator('.by-put');
  const counter = page.locator('.by-work-head b');
  for (let i = 0; i < 5; i++) {
    await source.waitFor();
    await source.scrollIntoViewIfNeeded();
    await press(source);
    await press(dest);
    await page.waitForTimeout(120);
  }
  assert.equal(await counter.innerText(), '6 / 6', '다섯 짐 뒤 6 / 6');
  await page.getByRole('slider', {name: '내 손 높이'}).waitFor();
  return {find, source, dest, counter, line: page.locator('.by-invite [role=status]')};
}

async function play(browser, origin, mouse) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, deviceScaleFactor: 1});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(15000);
  const tag = mouse ? '마우스' : '터치';
  try {
    const {find, source, dest, counter, line} = await toLift(page, origin, mouse);
    const level = page.getByRole('slider', {name: '내 손 높이'});
    const first = await line.innerText();
    assert.doesNotMatch(first, /기울었어요/, '처음에는 기울었다는 말이 없음');
    if (mouse) {
      await find('함께 들기').click();
    } else {
      // 미끄러진 손가락은 누름이 아니다 (tapAfterDrag는 10px 넘게 움직이면 click을 부르지 않는다).
      assert.equal(await synthTap(page, '함께 들기', 24), 'ok');
      await page.waitForTimeout(400);
      assert.equal(await line.innerText(), first, '24px 미끄러진 합성 터치는 누름이 아님');
      // 브라우저가 click을 만들지 않는 한 번의 가벼운 탭.
      assert.equal(await synthTap(page, '함께 들기'), 'ok');
    }
    await page.getByText(/짐이 기울었어요/).waitFor({timeout: 3000});
    await page.screenshot({path: path.join(out, tag + '-1-기울었어요.png')});
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '내 손 높이', '막대에 초점');
    for (let n = 0; n < 2; n++) await level.press('ArrowRight');
    await page.getByText(/두 손이 나란해요/).waitFor({timeout: 3000});
    if (mouse) await find('함께 들기').click();
    else await find('함께 들기').tap();
    const loaded = find('벽돌 짐 잡기');
    await loaded.waitFor({timeout: 5000});
    assert.equal(await counter.innerText(), '6 / 6', '함께 든 뒤에도 6 / 6 (한 번만 넘어감)');
    assert.equal(await level.count(), 0, '막대는 사라짐');
    await page.screenshot({path: path.join(out, tag + '-2-함께들기.png')});
    await source.scrollIntoViewIfNeeded();
    if (mouse) { await source.click(); await dest.click(); }
    else { await source.tap(); await dest.tap(); }
    await page.waitForFunction(() => document.querySelector('.by-work-head b')?.textContent === '함께 완성');
    await page.screenshot({path: path.join(out, tag + '-3-완성.png')});
    // 고침 56: 다 놓은 바로 뒤에 누르는 단추들도 click 없는 한 번의 탭을 받는다.
    const hit = async (target, label) => {
      if (mouse) return typeof target === 'string' ? find(target).click() : page.locator(target.css).nth(target.nth).click();
      assert.equal(await synthTap(page, target), 'ok', label);
    };
    await hit('다시 만들기', '다시 만들기 단추');
    await page.waitForFunction(() => document.querySelector('.by-work-head b')?.textContent === '1 / 6', null, {timeout: 3000});
    const prints = page.locator('.by-print');
    assert.equal(await prints.count(), 2, '관찰지 두 칸');
    for (let k = 0; k < 2; k++) {
      assert.equal(await prints.nth(k).getAttribute('aria-pressed'), 'false', '관찰지 ' + (k + 1) + ' 처음에는 기록 전');
      await hit({css: '.by-print', nth: k}, '관찰지 ' + (k + 1));
      await page.waitForFunction(k => document.querySelectorAll('.by-print')[k]?.getAttribute('aria-pressed') === 'true', k, {timeout: 3000});
    }
    const advance = find('부르짖음의 기록으로');
    assert.equal(await advance.isEnabled(), true, '두 칸을 기록하면 다음 단추가 열림');
    await page.screenshot({path: path.join(out, tag + '-4-관찰지.png')});
    await hit('부르짖음의 기록으로', '다음 단추');
    await page.waitForFunction(() => ![...document.querySelectorAll('button')].some(b => b.textContent.trim() === '부르짖음의 기록으로'), null, {timeout: 5000});
    await page.screenshot({path: path.join(out, tag + '-5-다음장면.png')});
    assert.deepEqual(errors, []);
    return tag + ' 기울었어요 → 나란해요 → 함께 완성 → 다시 만들기 → 관찰지 두 칸 → 다음 장면';
  } catch (e) {
    await page.screenshot({path: path.join(out, tag + '-오류.png')}).catch(() => {});
    throw e;
  } finally {
    await page.close();
  }
}

(async () => {
  await fs.mkdir(out, {recursive: true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    lines.push(await play(browser, origin, false));
    lines.push(await play(browser, origin, true));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log("벽돌 일터 '함께 들기'·'다시 만들기'·관찰지 두 칸·'부르짖음의 기록으로' 드래그 뒤 한 번의 탭 · 2건 · no errors");
})().catch(e => { console.error(e); process.exitCode = 1; });
