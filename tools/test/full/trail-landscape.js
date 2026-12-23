// 크리스마스 최종판 (12-19) 고침 112 · 『탐험대 이야기』 길 잇기 판 (시내산 수첩 '이 판 이어 맞추기', 원정 뒤 '출애굽기 수첩 열기'):
// 휴대폰을 가로로 눕힌 낮은 화면에서 판을 열면 판이 보이는 칸 안에 다 들어오고, 판을 다 이은 그때 '다음 장 펼치기'도 보이는 칸 안이다.
// 가로 봇 148판 넷째 (8~10세 844×340)에서 찾음: 판을 열면 첫 줄만 보여 금빛 조각 ('광야의 샘')이 화면 아래였고,
// 봇은 보이는 첫 줄 조각만 394번 돌렸다. 844×390 145판은 판을 다 이은 그때 '다음 장 펼치기'가 화면 아래라 위 메뉴로 빠졌다.
// 1) 가로 (844×390·844×340·800×360·667×375·568×320, 세 나이): 네 판 모두 열면 판 전체가 보이는 칸 안, 8~10세 금빛 조각도 안.
// 2) 세로 (375×553·390×664·360×740): 열 때 밀지 않는다 (판이 이미 보여 그대로).
// 3) 다 이은 그때 (844×340 8~10세·11~13세, 568×320 14~19세, 844×390 8~10세, 세로 375×553 8~10세):
//    금빛 '다음 장 펼치기'가 보이는 칸 안. 그 판에 머문다 (마지막 조각을 누른 손가락의 click이 밀려온 단추에 떨어져
//    저절로 다음 장으로 넘어가지 않음). 새 문구 없음, 판과 조각 크기 그대로.
//    (손가락으로 누르면 조각은 손을 뗄 때 돌고, 다 이은 판의 조각은 눌리지 않게 바뀌므로 포커스는 보지 않는다. 고치기 전과 같음.)
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/trail-landscape');
const titles = ['홍해 건너편', '광야의 샘', '시내산의 기록', '성막의 마지막 장'];

async function open(browser, size, origin, age, index) {
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(age).tap();
  await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
  await p.evaluate(i => { BO.app2d.state.exodusTrail = {index:i, pages:[], book:false}; BO.app2d.save(); }, index);
  await p.goto('about:blank');
  await p.goto(origin + '/index.html#exodus');
  await p.locator('.xt-grid .xt-cell').first().waitFor();
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  return {context, p, errors};
}

// 보이는 칸: 판 화면의 스크롤 칸과 창 높이가 겹치는 곳.
const view = p => p.evaluate(() => {
  const box = document.querySelector('.xt-screen .xt-scroll'), v = box.getBoundingClientRect();
  const top = Math.max(v.top, 0), bottom = Math.min(v.bottom, innerHeight);
  const inside = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.top >= top - 1 && r.bottom <= bottom + 1 && r.height > 0; };
  const grid = document.querySelector('.xt-grid'), todo = document.querySelector('.xt-cell[data-todo]'), next = document.querySelector('.xt-actions .xt-primary');
  const g = grid.getBoundingClientRect();
  return {title:document.querySelector('.xt-head h1').textContent, scrollTop:Math.round(box.scrollTop), top:Math.round(top), bottom:Math.round(bottom),
    grid:[Math.round(g.top), Math.round(g.bottom), Math.round(g.width)], gridIn:inside(grid), todo:!!todo, todoIn:inside(todo),
    next:next ? next.textContent.trim() : null, nextIn:inside(next), nextFocused:!!next && document.activeElement === next,
    cell:Math.round(document.querySelector('.xt-grid .xt-cell').getBoundingClientRect().width),
    message:document.querySelector('.xt-message')?.textContent || ''};
});

// 다음에 이을 조각 (발자국 표시가 보이는 조각. 8~10세·11~13세는 처음부터 보이고, 14~19세는 '끊긴 조각 찾기'를 누르면 보인다)을
// 이어질 때까지 손가락으로 누른다.
const NEXT = '.xt-grid .xt-cell:has(.xt-mark:not([hidden]))';
async function finish(p, name) {
  const index = await p.evaluate(() => BO.app2d.state.exodusTrail.index);
  if (await p.locator(NEXT).count() === 0) await p.getByRole('button', {name:'끊긴 조각 찾기', exact:true}).tap();
  for (let guard = 0; guard < 40; guard++) {
    const next = p.locator(NEXT);
    if (await next.count() === 0) break;
    assert.equal(await next.count(), 1, name + ': 다음 조각 하나');
    const where = (await next.getAttribute('aria-label')).split(',')[0];
    for (let k = 0; k < 4; k++) {
      await next.tap();
      await p.waitForTimeout(80);
      assert.equal(await p.evaluate(() => BO.app2d.state.exodusTrail.index), index, name + ': 조각을 누른 손가락 때문에 저절로 다음 장으로 넘어가면 안 된다');
      const now = p.locator(NEXT);
      if (await now.count() === 0 || !(await now.getAttribute('aria-label')).startsWith(where + ',')) break;
      if (k === 3) throw new Error(name + ': ' + where + ' 조각을 네 번 눌러도 이어지지 않음');
    }
  }
  await p.locator('.xt-actions .xt-primary').waitFor();
  // 게임은 마지막 조각을 누른 손가락의 click이 지나간 뒤에 민다 (click이 없으면 0.45초 뒤).
  await p.waitForTimeout(700);
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const origin = await gameOrigin(browser);
  const lines = [];
  let checked = 0;
  try {
    // 1) 가로 화면에서 열기: 판 전체와 8~10세 금빛 조각이 보이는 칸 안.
    const landscape = [
      [{width:844, height:340}, [0, 1, 2]],
      [{width:844, height:390}, [0, 2]],
      [{width:800, height:360}, [1]],
      [{width:667, height:375}, [0]],
      [{width:568, height:320}, [0, 2]],
    ];
    for (const [size, ages] of landscape) for (const age of ages) {
      for (let index = 0; index < 4; index++) {
        const name = size.width + '×' + size.height + ' ' + ['8~10', '11~13', '14~19'][age] + '세 ' + titles[index];
        const {context, p, errors} = await open(browser, size, origin, age, index);
        const v = await view(p);
        assert.equal(v.title, titles[index], name + ' 판 이름');
        assert.ok(v.gridIn, name + ': 판을 열면 판 전체가 보이는 칸 안 ' + JSON.stringify(v));
        if (age === 0) assert.ok(v.todo && v.todoIn, name + ': 8~10세 금빛 조각이 보이는 칸 안 ' + JSON.stringify(v));
        else assert.ok(!v.todo, name + ': 11세 이상은 금빛 조각 없음 (원래대로)');
        assert.ok(v.scrollTop > 0, name + ': 낮은 가로 화면은 판 쪽으로 밀려 있다 ' + JSON.stringify(v));
        if (size.width === 844 && size.height === 340 && age === 0 && index === 1) await p.screenshot({path:path.join(out, '844x340-8~10세-광야의샘-열기.jpg'), quality:80, type:'jpeg'});
        assert.deepEqual(errors, [], name + ' 오류');
        await context.close();
        checked++;
      }
      lines.push(size.width + '×' + size.height + ' ' + ['8~10', '11~13', '14~19'][age] + '세: 네 판 모두 판 전체 화면 안');
    }
    // 2) 세로 화면에서 열기: 밀지 않는다 (판이 이미 보인다).
    for (const [size, age] of [[{width:375, height:553}, 0], [{width:390, height:664}, 1], [{width:360, height:740}, 2]]) {
      for (const index of [0, 1, 3]) {
        const name = size.width + '×' + size.height + ' ' + ['8~10', '11~13', '14~19'][age] + '세 ' + titles[index];
        const {context, p, errors} = await open(browser, size, origin, age, index);
        const v = await view(p);
        assert.ok(v.gridIn, name + ': 세로 화면은 판이 이미 보인다 ' + JSON.stringify(v));
        assert.equal(v.scrollTop, 0, name + ': 세로 화면은 열 때 밀지 않는다 ' + JSON.stringify(v));
        if (age === 0) assert.ok(v.todoIn, name + ': 8~10세 금빛 조각 화면 안');
        assert.deepEqual(errors, [], name + ' 오류');
        await context.close();
        checked++;
      }
      lines.push(size.width + '×' + size.height + ' ' + ['8~10', '11~13', '14~19'][age] + '세: 세로는 열 때 밀지 않음');
    }
    // 3) 판을 다 이은 그때 금빛 '다음 장 펼치기'가 보이는 칸 안.
    const finishes = [
      [{width:844, height:340}, 0, 1], [{width:844, height:340}, 1, 0], [{width:568, height:320}, 2, 1],
      [{width:844, height:390}, 0, 2], [{width:375, height:553}, 0, 1],
    ];
    for (const [size, age, index] of finishes) {
      const name = size.width + '×' + size.height + ' ' + ['8~10', '11~13', '14~19'][age] + '세 ' + titles[index] + ' 다 이음';
      const {context, p, errors} = await open(browser, size, origin, age, index);
      const before = await view(p);
      await finish(p, name);
      const v = await view(p);
      // 화면을 민 뒤에 손가락의 click이 밀려온 '다음 장 펼치기'에 떨어져 저절로 다음 장으로 넘어가면 안 된다.
      assert.equal(v.title, titles[index], name + ': 다 이은 판에 머문다 (저절로 다음 장으로 넘어가지 않음) ' + JSON.stringify(v));
      assert.equal(await p.evaluate(() => BO.app2d.state.exodusTrail.index), index, name + ': 저장된 판 번호 그대로');
      assert.equal(v.next, '다음 장 펼치기', name + ': 다 이으면 다음 장 펼치기 ' + JSON.stringify(v));
      assert.ok(v.nextIn, name + ': 다 이은 그때 다음 장 펼치기가 보이는 칸 안 ' + JSON.stringify(v));
      assert.equal(v.message, '온우 · 세 기록이 이어졌어! 수첩에 붙여 둘게.', name + ': 문구 그대로');
      // 판과 조각 크기는 그대로 (밀기만 한다).
      assert.equal(v.grid[2], before.grid[2], name + ': 판 폭 그대로');
      assert.equal(v.cell, before.cell, name + ': 조각 크기 그대로');
      if (size.width === 844 && size.height === 340 && age === 0) await p.screenshot({path:path.join(out, '844x340-8~10세-광야의샘-다이음.jpg'), quality:80, type:'jpeg'});
      assert.deepEqual(errors, [], name + ' 오류');
      await context.close();
      checked++;
      lines.push(name + ': 다음 장 펼치기 화면 안');
    }
  } finally { await browser.close(); }
  for (const line of lines) console.log(line);
  console.log('가로 화면 수첩 길 잇기 판·다음 장 펼치기 화면 안 · ' + checked + '경우 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
