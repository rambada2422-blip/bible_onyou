/* 왕궁에서 유월절을 거쳐 성막까지. 실제 단추와 선의 방향으로 모든 판을 맞춘다. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin } = require('./game-server');

async function walk(page, origin, output) {
  const { attachScoreMeter, waitForAudibleCue } = require('./scene-music');
  await attachScoreMeter(page);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button', {name, exact:true});
  const tap = name => button(name).click();
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')));
  await page.goto(origin + '/preview.html#palace');
  // 기존 저장에서 출발한다. 마지막 단서는 플레이어가 직접 답해야 한다.
  await page.evaluate(() => {
    const s = BO.app2d.state;
    s.palace.chapter = 9; s.palace.beat = 3;
    s.passover = {step:2, seen:0, active:false};
    BO.app2d.save();
  });
  await page.reload();
  await page.locator('.palace-option').first().click();
  await page.locator('.palace-foot .onpaper').click();
  await tap('유월절을 준비한 집 살펴보기');
  assert.equal((await save()).passover.step, 9);
  // 문·식탁은 핀을 누르면 관찰경이 열리고, 그림 속 자리를 짚어야 기록된다 (동시10-09). 키보드 자리 단추로 짚는다.
  async function spot(i, name) {
    await page.locator('.po-pin').nth(i).click();
    await page.getByRole('button', {name, exact:true}).press('Enter');
    await tap('방 전체 보기');
    await page.locator('dialog.po-lens').waitFor({state:'detached'});
  }
  await spot(0, '문 위쪽 살펴보기');
  await page.reload();
  assert.equal((await save()).passover.seen, 1);
  await spot(1, '뒤쪽 접시 살펴보기');
  await page.locator('.po-pin').nth(2).click();
  // 오른쪽 핀(떠날 차림)은 그림이 크게 열린다. 그림 속 신 한 짝을 짚고 방으로 돌아온다 (대표 승인 2026-12-08).
  await page.locator('dialog.po-lens[open] .po-attire img').waitFor();
  await page.getByRole('button', {name:'왼발 살펴보기', exact:true}).focus(); await page.keyboard.press('Enter');
  await page.locator('dialog.po-lens[open] .po-mark[data-part="foot"]').waitFor();
  await tap('방 전체 보기');
  await tap('그 밤의 기록으로'); await tap('바로의 소식 읽기'); await tap('떠나는 길 살펴보기');
  await tap('길 잇기 수첩 바로 열기');
  assert.equal((await save()).passover.recorded, true);

  const titles = ['홍해 건너편', '광야의 샘', '시내산의 기록', '성막의 마지막 장'];
  const routes = [[4,5,1,2,6,7], [8,4,5,9,10,6,2,3], [0,4,8,9,5,6,10,11], [8,9,5,4,0,1,2,6,10,11]];
  const sides = ['위', '오른쪽', '아래', '왼쪽'];
  const firstSide = {위:'위와', 오른쪽:'오른쪽과', 아래:'아래와', 왼쪽:'왼쪽과'};
  async function solve(route, i) {
    for (const [n, cell] of route.entries()) {
      const tile = page.locator('.xt-grid > *').nth(cell);
      const direction = (other) => sides[[-4,1,4,-1].indexOf(other - cell)];
      const incoming = n ? direction(route[n - 1]) : '왼쪽';
      const outgoing = n + 1 < route.length ? direction(route[n + 1]) : '오른쪽';
      for (let k = 0; k < 4; k++) {
        const label = await tile.getAttribute('aria-label');
        assert.match(label, /, (위와|아래와|오른쪽과|왼쪽과) (위|아래|오른쪽|왼쪽) 연결,/);
        if (label.includes(firstSide[incoming] + ' ' + outgoing + ' 연결') || label.includes(firstSide[outgoing] + ' ' + incoming + ' 연결')) break;
        await tile.focus(); await page.keyboard.press('Enter');
      }
      if (i === 0 && n === 2) {
        const position = (await save()).exodusTrail;
        await page.setViewportSize({width:640,height:320}); await page.reload();
        assert.deepEqual((await save()).exodusTrail, position);
        await page.setViewportSize({width:360,height:640});
        await page.screenshot({path:path.join(output,'홍해_길잇기.png')});
      }
    }
  }
  // 같은 인장을 놀이판, 완성 일지, 순서 복원에서 열어도 제자리로 돌아온다.
  async function readCovenant(source, initial, mark) {
    const seal = button('출 24:3–8 두루마리 열기');
    const detail = page.locator(source + ' details').filter({has:page.locator('.xt-covenant-seal')});
    if (!(await detail.evaluate(node=>node.open))) await detail.locator('summary').click();
    const old = (await save()).exodusTrail;
    await seal.click();
    const scroll = page.getByRole('dialog',{name:'말씀 두루마리'});
    assert.equal(await scroll.locator('.wf-verse').count(),6);
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.verse),'24:'+initial);
    await button(mark+'절에 책갈피 꽂기').click();
    assert.equal(await button(mark+'절에 책갈피 꽂기').getAttribute('aria-pressed'),'true');
    await page.reload();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.verse),'24:'+mark);
    assert.equal(await scroll.locator('[aria-pressed=true]').count(),1);
    await page.keyboard.press('Escape');
    await scroll.waitFor({state:'detached'});
    assert(await seal.evaluate(node=>node===document.activeElement && node.closest('details').open));
    const saved = (await save()).exodusTrail;
    assert.equal(saved.covenantVerse,'24:'+mark);
    assert.equal(saved.covenantReading,undefined);
    assert.deepEqual(saved.pages,old.pages);
    assert.deepEqual(saved.best,old.best);
    assert.equal(saved.review,old.review);
    assert.equal(saved.index,old.index);
  }
  async function inspectTablets(section, name, ref, expected) {
    const link=button('두 돌판 그림 살펴보기');
    const detail=page.locator(section+' details').filter({has:page.locator('.ts-entry')});
    if(!await detail.evaluate(n=>n.open))await detail.locator('summary').click();
    const before=(await save()).exodusTrail;
    await link.click();
    if(expected===1) {
      const picture=page.locator('.ts-picture');
      await picture.scrollIntoViewIfNeeded();
      const box=await picture.boundingBox();
      const touch=await page.context().newCDPSession(page);
      for(const [type,x,y] of [['touchStart',.51,.48],['touchMove',.43,.46],['touchMove',.346,.43],['touchEnd',0,0]]) {
        await touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:box.x+box.width*x,y:box.y+box.height*y}]});
      }
      await touch.detach();
      await button(name+' 수첩에 찍기').tap();
    } else {
      await tap(name);await tap(name+' 수첩에 찍기');
    }
    assert.equal(await page.locator('.ts-count').innerText(),'내 관찰 '+expected+' / 3');
    await tap('말씀 펼치기 · 출 '+ref);
    await page.reload();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.verse),ref);
    assert.equal(await page.locator('.wf-verse').count(),3);
    await tap('닫기');await tap('기록으로 돌아가기');
    await page.locator('.ts-dialog').waitFor({state:'detached'});
    assert(await link.evaluate(n=>n===document.activeElement && n.closest('details').open));
    const after=(await save()).exodusTrail;
    assert.deepEqual(after.pages,before.pages);assert.deepEqual(after.best,before.best);
    assert.equal(after.review,before.review);assert.equal(after.tabletOrigin,undefined);
  }
  async function inspectCloud(section, firstVisit=false) {
    const link=page.locator(section+' .tent-entry');
    const details=page.locator(section+' details').filter({has:page.locator('.tent-entry')});
    if (!await details.evaluate(n=>n.open)) await details.locator('summary').click();
    const before=await save();
    await link.tap();
    const scene=page.locator('.tent-ending');
    await scene.waitFor();
    if (firstVisit) {
      assert(await button('머문 진영 · 출 40:37').isHidden());
      await button('머문 진영에 표식 찍기').tap();
      await waitForAudibleCue(page,22.86);
      const board=scene.locator('.tent-map');
      await board.scrollIntoViewIfNeeded();
      const rect=await board.boundingBox(),touch=await page.context().newCDPSession(page);
      for (const [type,x] of [['touchStart',.12],['touchMove',.49],['touchMove',.93],['touchEnd',0]])
        await touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:
          [{x:rect.x+rect.width*x,y:rect.y+rect.height*.34}]});
      await touch.detach();
      await button('길 위의 행렬에 표식 찍기').tap();
      await waitForAudibleCue(page,18.7);
      assert.equal(await scene.locator('.tent-print:visible').count(),2);
      await tap('머문 때'); await waitForAudibleCue(page,22.86);
    }
    if (firstVisit) {
      await tap('타임머신 귀환 준비');
      await waitForAudibleCue(page,7.83);
      await tap('최온의 톱니바퀴'); await tap('등불 유리 홈');
      assert.equal(await page.locator('.rv-counter').textContent(),'끼운 부품 0 / 3');
      await tap('톱니바퀴 홈'); await page.reload();
      assert(await button('톱니바퀴 조립됨').isDisabled());
      await tap('온우의 등불 유리'); await tap('등불 유리 홈');
      await tap('휴의 나침반 바늘'); await tap('나침반 바늘 홈');
      const oldPhoto=(await save()).exodusTrail.sinaiNotes.record;
      await tap('시내산에서 찍은 내 사진으로 귀환하기'); await waitForAudibleCue(page,13.33);
      const shot=(await save()).exodusTrail.tentRecord.trip.photo;
      assert.deepEqual(shot,{scene:'witness',xy:oldPhoto});
      await page.reload();
      const cell=Math.min(2,Math.floor(shot.xy[1]*.03))*3+Math.min(2,Math.floor(shot.xy[0]*.03));
      await page.locator('.rv-cell').nth((cell+1)%9).tap();
      assert.equal(await page.locator('.rv-pinned').count(),0);
      await page.locator('.rv-cell').nth(cell).tap();
      assert.equal(await page.locator('.rv-pinned').count(),1);
      await tap('최현 박사에게 사진 건네기');
      assert.equal((await save()).exodusTrail.tentRecord.trip.delivered,true);
      await tap('성막으로'); await page.locator('.rv-dialog').waitFor({state:'detached'});
      assert(await button('귀환한 연구실 다시 열기').evaluate(n=>n===document.activeElement));
    }
    const selected=section==='.xt-entry'?'떠난 행렬 · 출 40:36':'머문 진영 · 출 40:37';
    await button(selected).tap();
    assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),selected.slice(-5));
    assert.equal(await page.locator('.wf-verse').count(),5);
    await tap('38절에 책갈피 꽂기'); await page.reload();
    assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),'40:38');
    await tap('닫기'); await page.locator('.by-scroll').waitFor({state:'detached'});
    assert(await button(selected).evaluate(n=>n===document.activeElement));
    await tap('기록으로 돌아가기');
    assert(await link.evaluate(n=>n===document.activeElement && n.closest('details').open));
    const after=await save();
    assert.equal(after.exodusTrail.endingOrigin,undefined);assert.equal(after.exodusTrail.endingOpen,undefined);
    for (const key of ['index','book','pages','best','review','restored'])
      assert.deepEqual(after.exodusTrail[key],before.exodusTrail[key]);
    assert.deepEqual(after.wilderness,before.wilderness);
  }
  async function inspectCurtains(section, view, ref) {
    const link = button('천 가장자리 살펴보기');
    const detail = page.locator(section + ' details').filter({has:page.locator('.cs-entry')});
    if (!await detail.evaluate(node => node.open)) await detail.locator('summary').click();
    const before = (await save()).exodusTrail;
    await link.click();
    const frame = page.locator('.cs-frame');
    if (view === 'joined') {
      await tap('고리 있는 가장자리 확대');
      await frame.scrollIntoViewIfNeeded();
      const rect = await frame.boundingBox();
      const touch = await page.context().newCDPSession(page);
      for (const [type, y] of [['touchStart', .42], ['touchMove', .49], ['touchMove', .42 + 54 / 420], ['touchEnd', 0]]) {
        await touch.send('Input.dispatchTouchEvent', {type, touchPoints:type === 'touchEnd' ? [] :
          [{x:rect.x + rect.width * .68, y:rect.y + rect.height * y}]});
      }
      await touch.detach();
      assert.equal(await frame.getAttribute('data-aligned'), 'true');
      await button('연결된 자리 펼치기').tap();
    } else if (view === 'spread') {
      assert.equal(await frame.getAttribute('data-view'), 'joined');
      await tap('전체 그림');
    } else {
      await tap('고리 있는 가장자리 확대');
    }
    assert.equal(await frame.getAttribute('data-view'), view);
    await tap('말씀 펼치기 · 출 ' + ref);
    await page.reload();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.verse), ref);
    assert.equal(await page.locator('.wf-verse').count(), 6);
    await tap('닫기'); await tap('기록으로 돌아가기');
    await page.locator('.cs-dialog').waitFor({state:'detached'});
    assert(await link.evaluate(node => node === document.activeElement && node.closest('details').open));
    const after = (await save()).exodusTrail;
    for (const key of ['pages','best','review','index']) assert.deepEqual(after[key], before[key]);
    assert.equal(after.curtainOrigin, undefined);
  }
  async function inspectElim(section, explore = false) {
    const link = button('엘림 물샘 다시 찾기');
    const detail = page.locator(section+' details').filter({has:page.locator('.elim-entry')});
    if (!await detail.evaluate(node => node.open)) await detail.locator('summary').click();
    const before = await save();
    await link.tap();
    const dialog = page.getByRole('dialog', {name:'엘림의 샘과 종려나무'});
    const picture = dialog.locator('canvas');
    const slider = dialog.getByRole('slider');
    if (explore) {
      await picture.scrollIntoViewIfNeeded();
      const box = await picture.boundingBox();
      const touch = (x,y) => page.touchscreen.tap(box.x+box.width*x/800, box.y+box.height*y/396);
      await touch(281,98);
      assert.equal(await dialog.locator('figcaption').innerText(), '관찰한 자리 0 / 2');
      await touch(211,264);
      await waitForAudibleCue(page,16.2);
      assert.equal(await dialog.locator('figcaption').innerText(), '관찰한 자리 1 / 2 · 물샘');
      await slider.focus(); await page.keyboard.press('End');
      await waitForAudibleCue(page,22.86);
      await page.keyboard.press('Home'); await waitForAudibleCue(page,16.2);
      await page.keyboard.press('End'); await waitForAudibleCue(page,22.86);
      await page.reload();
      assert.equal(await slider.inputValue(), '100');
      assert.deepEqual(await page.evaluate(() => readScore()), []);
      await button('물가의 장막 짚기').tap();
      await waitForAudibleCue(page,22.86);
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await page.waitForFunction(() => readScore().every(t => t.ended || t.state !== 'running'));
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await waitForAudibleCue(page,22.86);
      await page.screenshot({path:path.join(output,'엘림_물샘과장막.png')});
    }
    assert.equal(await dialog.locator('figcaption').innerText(), '관찰한 자리 2 / 2 · 물샘과 장막');
    await tap('말씀 펼치기 · 출 15:27');
    await page.reload();
    assert.equal(await page.locator('.wf-verse span').innerText(),
      await page.evaluate(() => BO.wildScripture.verses['15:27']));
    assert.equal(await page.evaluate(() => document.activeElement.dataset.verse), '15:27');
    await tap('닫기'); await tap('기록으로 돌아가기');
    await dialog.waitFor({state:'detached'});
    assert(await link.evaluate(node => node === document.activeElement && node.closest('details').open));
    const after = await save();
    for (const key of ['pages','best','index','book','review'])
      assert.deepEqual(after.exodusTrail[key], before.exodusTrail[key]);
    assert.deepEqual(after.wilderness, before.wilderness);
    assert.equal(after.exodusTrail.elimOrigin, undefined);
  }
  async function inspectManna(section, firstVisit = false) {
    const link = button('만나 들판 다시 살피기');
    const details = page.locator(section+' details').filter({has:page.locator('.manna-entry')});
    if (!await details.evaluate(n=>n.open)) await details.locator('summary').click();
    const before = await save();
    await link.tap();
    const dialog = page.getByRole('dialog',{name:'아침에 거두는 만나'});
    const lens = dialog.locator('.mr-lens');
    if (firstVisit) {
      assert(await lens.isHidden());
      await button('풀잎 곁 이슬 확대').tap();
      await waitForAudibleCue(page,20);
      const slider = lens.getByRole('slider');
      assert(await button('알갱이 위치 기록').isHidden());
      assert(await button('거두는 백성').isHidden());
      await slider.scrollIntoViewIfNeeded();
      const box = await slider.boundingBox();
      await page.touchscreen.tap(box.x+box.width*.72,box.y+box.height/2);
      const split = await slider.inputValue();
      assert(Number(split)>50 && Number(split)<100);
      await waitForAudibleCue(page,15);
      await page.screenshot({path:path.join(output,'만나_수첩_이슬과알갱이.png')});
      await page.reload();
      assert.equal(await slider.inputValue(),split);
      assert.deepEqual(await page.evaluate(()=>readScore()),[]);
      await slider.focus(); await page.keyboard.press('Home');
      await waitForAudibleCue(page,20);
      await page.keyboard.press('End'); await waitForAudibleCue(page,15);
      await button('알갱이 위치 기록').tap();
      await button('거두는 백성').tap(); await waitForAudibleCue(page,18.113);
      await button('거둔 뒤의 양').tap(); await waitForAudibleCue(page,16.875);
      await page.screenshot({path:path.join(output,'만나_수첩_거둔뒤.png')});
      await button('들판 전체 보기').tap(); await waitForAudibleCue(page,20);
      await button('풀잎 곁 이슬 확대').tap(); await waitForAudibleCue(page,16.875);
    }
    await button('두루마리 열기 · 출 16:18').tap();
    await page.reload();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.verse),'16:18');
    const verses = page.locator('.wf-verse');
    assert.equal(await verses.count(),6);
    assert.deepEqual(await verses.locator('span').allTextContents(),await page.evaluate(()=>
      ['16:13','16:14','16:15','16:16','16:17','16:18'].map(k=>BO.wildScripture.verses[k])));
    await button('닫기').tap();
    await button('기록으로 돌아가기').tap();
    await page.locator('.mr-dialog').waitFor({state:'detached'});
    assert(await link.evaluate(n=>n===document.activeElement && n.closest('details').open));
    const after = await save();
    assert.deepEqual(after.wilderness,before.wilderness);
    for (const key of ['pages','best','index','book','review','elimNotes'])
      assert.deepEqual(after.exodusTrail[key],before.exodusTrail[key]);
    assert.equal(after.exodusTrail.mannaOrigin,undefined);
  }
  async function inspectCalf(section, firstVisit = false) {
    const link = page.locator(section+' .calf-entry');
    const details = page.locator(section+' details').filter({has:page.locator('.calf-entry')});
    if (!await details.evaluate(n=>n.open)) await details.locator('summary').click();
    const before = await save();
    await link.tap();
    const dialog = page.locator('.cf-record');
    if (firstVisit) {
      await button('금고리가 모인 자리 확대').tap();
      await waitForAudibleCue(page,21);
      await button('왼쪽 관찰창 문지르기').tap();
      await page.reload();
      assert.equal(await dialog.locator('.cf-paper[aria-pressed=true]').count(),1);
      const paper = dialog.locator('.cf-rub');
      await paper.scrollIntoViewIfNeeded();
      const box = await paper.boundingBox();
      const touch = await page.context().newCDPSession(page);
      for (const [type,x] of [['touchStart',.14],['touchMove',.5],['touchMove',.85],['touchEnd',0]]) {
        await touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:
          [{x:box.x+box.width*x,y:box.y+box.height/2}]});
      }
      await touch.detach();
      assert.equal(await dialog.locator('.cf-clear').count(),3);
      await button('기록하고 휴 부르기').tap();
      await dialog.locator('.cf-strip').first().waitFor();
      await waitForAudibleCue(page,20);
      const strips = dialog.locator('.cf-strip');
      await tap('필름 고정하고 온우 부르기');
      assert.match(await dialog.locator('.cf-feedback').innerText(),/능선/);
      await strips.nth(0).tap();
      await tap('진영에서'); await waitForAudibleCue(page,21);
      await page.reload(); await tap('필름 맞추기로 돌아가기');
      assert.equal(await strips.nth(0).getAttribute('aria-pressed'),'true');
      await strips.nth(2).tap(); await strips.nth(1).tap(); await strips.nth(2).tap();
      await tap('필름 고정하고 온우 부르기'); await waitForAudibleCue(page,21.6);
      await tap('다시 나아가는 모세');
      assert.equal((await save()).exodusTrail.calfNotes.mapped,0);
      for (const label of ['백성이 가져온 금고리','산 아래 깨진 두 돌판','다시 나아가는 모세'])
        await button(label).tap();
      await tap('현장 수첩에 보관');
    }
    assert.equal(await dialog.locator('.sf-saved, blockquote').count(),0);
    const reading = button('모세의 간구 · 출 32:32');
    await reading.tap();
    assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),'32:32');
    assert.equal(await page.locator('.wf-verse').count(),35);
    await tap('35절에 책갈피 꽂기'); await page.reload();
    assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),'32:35');
    await tap('닫기'); assert(await reading.evaluate(n=>n===document.activeElement));
    await tap('답사 마치기'); await dialog.waitFor({state:'detached'});
    assert(await link.evaluate(n=>n===document.activeElement && n.closest('details').open));
    const after = await save();
    assert.equal(after.exodusTrail.calfOrigin,undefined);
    assert.equal(after.exodusTrail.calfNotes.phase,3);
    for (const key of ['wilderness','redSea']) assert.deepEqual(after[key],before[key]);
    for (const key of ['index','best','pages','book','review','sinaiNotes'])
      assert.deepEqual(after.exodusTrail[key],before.exodusTrail[key]);
  }
  async function inspectSinai(section, firstVisit=false) {
    const link=page.locator(section+' .sinai-entry');
    const details=page.locator(section+' details').filter({has:page.locator('.sinai-entry')});
    if (!await details.evaluate(n=>n.open)) await details.locator('summary').click();
    const before=await save();
    await link.tap();
    const dialog=page.locator('.sr-dialog'), board=dialog.locator('.sf-board');
    async function mark(x,y) {
      await board.scrollIntoViewIfNeeded();
      const box=await board.boundingBox();
      await page.touchscreen.tap(box.x+x*box.width,box.y+y*box.height);
    }
    const evidence=button('백성 사진과 말씀 · 출 20:18');
    if(firstVisit) {
      assert(await evidence.isHidden());
      await tap('장막을 친 때'); await waitForAudibleCue(page,22.86);
      await mark(.51,.26); await waitForAudibleCue(page,30);
      assert.equal(await board.getAttribute('data-view'),'witness');
      await mark(.51,.26); assert.equal(await dialog.locator('.sr-pair figure').count(),2);
      assert(await evidence.isHidden());
      await mark(.84,.69); assert(await evidence.isVisible());
      await tap('장막을 친 때'); await waitForAudibleCue(page,22.86);
      await tap('구름이 덮인 때'); await waitForAudibleCue(page,30);
      await mark(.51,.26); await page.reload();
      assert.equal(await dialog.locator('.sf-board').getAttribute('data-view'),'witness');
      assert(await evidence.isVisible());
    }
    await evidence.tap();
    assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),'20:18');
    assert.equal(await page.locator('.wf-verse').count(),21);
    await page.waitForFunction(()=>readScore().every(t=>t.ended||t.state!=='running'));
    await tap('21절에 책갈피 꽂기'); await page.reload();
    assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),'20:21');
    await tap('닫기');assert(await evidence.evaluate(n=>n===document.activeElement));
    assert.match(await dialog.locator('.sr-feedback').innerText(),/멀리 선 백성을 찾았어요/);
    await tap('기록으로 돌아가기'); await dialog.waitFor({state:'detached'});
    assert(await link.evaluate(n=>n===document.activeElement && n.closest('details').open));
    const after=await save(); assert.deepEqual(after.wilderness,before.wilderness);
    for(const key of ['pages','best','index','book','review','miriamNotes'])
      assert.deepEqual(after.exodusTrail[key],before.exodusTrail[key]);
    assert.equal(after.exodusTrail.sinaiOrigin,undefined);
  }
  async function inspectMiriam(section, firstVisit=false) {
    const link=page.locator(section+' .miriam-entry');
    const details=page.locator(section+' details').filter({has:page.locator('.miriam-entry')});
    if (!await details.evaluate(n=>n.open)) await details.locator('summary').click();
    const before=await save();
    await link.tap();
    const modal=page.locator('.mr-dialog'), image=modal.locator('.cr-image');
    const count=modal.locator('.cr-count');
    if (firstVisit) {
      assert.equal(await image.getAttribute('data-view'),'return');
      await tap('말씀 인장 · 출 14:30–31');
      assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),'14:30');
      await tap('닫기');await tap('미리암이 있는 물가로');await waitForAudibleCue(page,18.23);
      await tap('장단 들어 보기');
      await page.waitForFunction(()=>readScore().at(-1).level<.14);
      await page.waitForFunction(()=>readScore().at(-1).level>.39);
      await tap('가장자리 치기');assert.equal(await count.innerText(),'내 장단 0 / 3');
      await tap('가운데 치기');await page.reload();
      assert.equal(await count.innerText(),'내 장단 1 / 3');
      assert.deepEqual(await page.evaluate(()=>readScore()),[]);
      await tap('가장자리 치기');await tap('가운데 치기');
      await tap('메아리 장단 도전');await tap('가장자리 치기');
      await tap('건너온 바다 다시 보기');
      await page.waitForFunction(()=>readScore().every(t=>t.ended||t.state!=='running'));
      await tap('미리암이 있는 물가로');await waitForAudibleCue(page,18.23);
    }
    assert.equal(await image.getAttribute('data-view'),'song');
    assert.equal(await count.innerText(),'메아리 1 / 5');
    await tap('말씀 인장 · 출 15:20–21');await page.reload();
    assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),'15:20');
    await tap('닫기');await tap('기록으로 돌아가기');
    assert(await link.evaluate(n=>n===document.activeElement && n.closest('details').open));
    const after=await save();
    for (const key of ['pages','best','book','index','review','passageNotes'])
      assert.deepEqual(after.exodusTrail[key],before.exodusTrail[key]);
    assert.deepEqual(after.redSea,before.redSea);
    assert.equal(after.exodusTrail.miriamOrigin,undefined);
  }
  async function inspectPassage(section, firstVisit=false) {
    const link=page.locator(section+' .passage-entry');
    const details=page.locator(section+' details').filter({has:page.locator('.passage-entry')});
    if (!await details.evaluate(n=>n.open)) await details.locator('summary').click();
    const before=await save();
    await link.tap();
    const modal=page.locator('.pr-dialog'), picture=modal.locator('.cr-image');
    if (firstVisit) {
      await tap('길 안으로 걷기 · 그림'); await waitForAudibleCue(page,24.61);
      const stage=modal.locator('.pr-stage');
      await stage.scrollIntoViewIfNeeded();
      const box=await stage.boundingBox();
      await page.touchscreen.tap(box.x+box.width*.2,box.y+box.height*.22);
      assert.equal(await picture.getAttribute('data-gaze'),'water');
      await page.reload();
      assert.equal(await picture.getAttribute('data-gaze'),'water');
      await tap('마른 땅 살피기');
      assert.equal(await picture.getAttribute('data-gaze'),'ground');
      await tap('건너편으로 걷기'); await waitForAudibleCue(page,18.23);
      await tap('한 곳 뒤로'); await waitForAudibleCue(page,24.61);
      await tap('건너편으로 걷기'); await tap('건너온 바다 돌아보기 · 그림');
    }
    assert.equal(await picture.getAttribute('data-view'),'return');
    assert.equal(await modal.locator('.cr-count').innerText(),'휴의 기록 2 / 2');
    await tap('말씀 인장 · 출 14:30'); await page.reload();
    assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),'14:30');
    await tap('닫기'); await tap('기록으로 돌아가기');
    assert(await link.evaluate(n=>n===document.activeElement && n.closest('details').open));
    const after=await save();
    for (const key of ['pages','best','book','index','review','coastNotes'])
      assert.deepEqual(after.exodusTrail[key],before.exodusTrail[key]);
    assert.deepEqual(after.redSea,before.redSea);
    assert.equal(after.exodusTrail.passageOrigin,undefined);
  }
  async function inspectCoast(section, firstVisit=false) {
    const link=page.locator(section+' .coast-entry');
    const details=page.locator(section+' details').filter({has:page.locator('.coast-entry')});
    if (!await details.evaluate(n=>n.open)) await details.locator('summary').click();
    const before=await save();
    await link.tap();
    const modal=page.locator('.cr-dialog'), picture=modal.locator('.cr-image');
    const moses=button('모세가 전한 말 · 출 14:13–14');
    if (firstVisit) {
      assert(await moses.isHidden());
      await button('뒤쪽 길 가까이 보기').tap(); await waitForAudibleCue(page,20);
      assert.equal(await picture.getAttribute('data-view'),'rear');
      await button('선두 병거의 바퀴 표시').tap();
      assert.equal(await modal.locator('.cr-count').innerText(),'내 표식 1 / 2');
      await button('앞바다 보기').tap(); await waitForAudibleCue(page,29.09);
      await page.reload(); assert.equal(await picture.getAttribute('data-view'),'shore');
      assert.deepEqual(await page.evaluate(()=>readScore()),[]);
      await button('뒤쪽 길 보기').tap(); await waitForAudibleCue(page,20);
      await page.waitForFunction(()=>readScore().filter(t=>!t.ended).length===1);
      await button('앞바다 보기').tap(); await waitForAudibleCue(page,29.09);
      await page.waitForFunction(()=>readScore().filter(t=>!t.ended).length===1);
      await button('물가의 파도 표시').tap();
    }
    assert.equal(await modal.locator('.cr-count').innerText(),'내 표식 2 / 2');
    await moses.tap(); await page.reload();
    assert.equal(await page.locator('.wf-verse:focus').getAttribute('data-verse'),'14:13');
    assert.equal(await page.locator('.wf-verse').count(),14);
    await tap('닫기'); await tap('기록으로 돌아가기');
    await modal.waitFor({state:'detached'});
    assert(await link.evaluate(n=>n===document.activeElement && n.closest('details').open));
    const after=await save();
    for (const key of ['pages','best','book','index','review','rockNotes'])
      assert.deepEqual(after.exodusTrail[key],before.exodusTrail[key]);
    assert.deepEqual(after.redSea,before.redSea);
    assert.equal(after.exodusTrail.coastOrigin,undefined);
  }
  async function inspectRock(section, firstVisit = false) {
    const link = page.locator(section+' .rock-entry');
    const details = page.locator(section+' details').filter({has:page.locator('.rock-entry')});
    if (!await details.evaluate(n=>n.open)) await details.locator('summary').click();
    const before = await save();
    await link.tap();
    const dialog = page.locator('.rr-dialog');
    if (firstVisit) {
      await button('마른 물길 살피기').tap();
      assert(await button('기록하고 휴 부르기').isDisabled());
      await button('빈 항아리 살피기').tap();
      await waitForAudibleCue(page,20.88);
      await button('기록하고 휴 부르기').tap();
      await waitForAudibleCue(page,20.05);
      await button('녹음하고 온우 부르기').tap();
      assert(await dialog.getByRole('slider').isVisible());
      await button('르비딤 진영').tap(); await waitForAudibleCue(page,20.88);
      await button('물길 답사 이어가기').tap(); await waitForAudibleCue(page,20.05);
      const board = dialog.locator('.rp-board');
      await board.scrollIntoViewIfNeeded();
      const box = await board.boundingBox();
      await page.touchscreen.tap(box.x+box.width*.11,box.y+box.height*.22);
      assert.equal(await dialog.locator('.rp-bearing').innerText(),'반석의 물소리');
      await button('녹음하고 온우 부르기').tap();
      await button('반석의 물줄기 살피기').tap();
      assert(await button('물길을 수첩에 보관').isDisabled());
      await button('물을 뜨는 자리 살피기').tap();
      await page.reload();
      assert.equal(await button('물을 뜨는 자리 살피기').getAttribute('aria-pressed'),'true');
      assert.deepEqual(await page.evaluate(()=>readScore()),[]);
      await board.scrollIntoViewIfNeeded();
      const trace = await board.boundingBox();
      const finger = await page.context().newCDPSession(page);
      try {
        for (const [type,x,y] of [['touchStart',.46,.63],['touchMove',.11,.22],['touchEnd']]) {
          await finger.send('Input.dispatchTouchEvent',{type,touchPoints:type === 'touchEnd' ? [] :
            [{x:trace.x+trace.width*x,y:trace.y+trace.height*y}]});
        }
      } finally { await finger.detach(); }
      await button('물길을 수첩에 보관').tap();
      await button('물길 선 숨기기').tap(); await button('물길 선 보기').tap();
    }
    await button('말씀 인장 · 출 17:6').tap(); await page.reload();
    await page.locator('.wf-verse:focus').waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.verse),'17:6');
    assert.deepEqual(await page.locator('.wf-verse span').allTextContents(),await page.evaluate(()=>
      Array.from({length:7},(_,i)=>BO.wildScripture.verses['17:'+(i+1)])));
    await button('닫기').tap();
    await button('답사 마치기').tap(); await dialog.waitFor({state:'detached'});
    assert(await link.evaluate(n=>n===document.activeElement && n.closest('details').open));
    const after = await save();
    assert.deepEqual(after.wilderness,before.wilderness);
    for(const key of ['pages','best','index','book','review','mannaNotes','elimNotes'])
      assert.deepEqual(after.exodusTrail[key],before.exodusTrail[key]);
    assert.equal(after.exodusTrail.rockOrigin,undefined);
  }
  for (const [i, route] of routes.entries()) {
    assert.equal(await page.locator('.xt-head h1').innerText(), titles[i]);
    const cells = await page.locator('.xt-cell').evaluateAll(ns => ns.map(n => n.getBoundingClientRect().width));
    assert(cells.every(w => w >= 44));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await tap('끊긴 조각 찾기');
    assert.equal(await page.locator('.xt-hint:focus').count(), 1);
    await solve(route, i);
    assert.equal(await page.locator('.xt-stamps details').count(), 3);
    if (i===0) {
      await inspectCoast('.xt-stamps',true);
      await inspectPassage('.xt-stamps',true);
      await inspectMiriam('.xt-stamps',true);
    }
    if (i===1) { await inspectElim('.xt-stamps', true); await inspectManna('.xt-stamps',true); await inspectRock('.xt-stamps',true); }
    if (i===2) { await inspectSinai('.xt-stamps',true); await readCovenant('.xt-stamps',3,7); await inspectCalf('.xt-stamps',true); }
    if (i < 3) { await tap('다음 장 펼치기'); continue; }
    await inspectTablets('.xt-stamps','두 돌판','34:29',1);
    await inspectCurtains('.xt-stamps','joined','36:13');
    await inspectCloud('.xt-stamps',true);
    const best = (await save()).exodusTrail.best;
    await tap('성막의 두 기록 보기');
    await tap('머문 진영 표식 확인');
    await waitForAudibleCue(page,22.86);
    await page.screenshot({path:path.join(output,'성막_머문때.png')});
    await tap('떠난 때'); await tap('길 위의 행렬 표식 확인');
    await waitForAudibleCue(page,18.70);
    await page.screenshot({path:path.join(output,'성막_떠난때.png')});
    await tap('말씀 두루마리 열기');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.verse),'40:36');
    assert.equal(await page.locator('.wf-verse').count(),5);
    await page.waitForFunction(()=>readScore().every(t=>t.ended || t.state!=='running'));
    await tap('닫기'); await tap('머문 때'); await waitForAudibleCue(page,22.86);
    await tap('음악 끄기'); await page.reload();
    assert(await button('음악 켜기').isVisible());
    assert.equal(await button('머문 진영 표식 확인').getAttribute('aria-pressed'),'true');
    const slider = page.getByRole('slider'); await slider.focus(); await page.keyboard.press('End');
    assert.equal(await slider.inputValue(),'100');
    assert.equal(await button('길 위의 행렬 표식 확인').getAttribute('aria-pressed'),'true');
    await page.reload(); assert.equal(await slider.inputValue(),'100');
    assert.deepEqual((await save()).exodusTrail.best,best);
    await tap('완성한 수첩 열기');
  }
  assert.equal(await page.locator('.xt-entry details').count(), 12);
  await inspectCoast('.xt-entry');
  await inspectPassage('.xt-entry');
  await inspectMiriam('.xt-entry');
  await inspectSinai('.xt-entry');
  await inspectCalf('.xt-entry');
  await inspectElim('.xt-entry');
  await inspectManna('.xt-entry');
  await inspectRock('.xt-entry');
  await readCovenant('.xt-entry',7,4);
  await inspectTablets('.xt-entry','모세의 얼굴','34:29',2);
  await inspectCurtains('.xt-entry','spread','36:10');
  await inspectCloud('.xt-entry');
  await tap('성막의 두 기록 다시 보기'); await tap('완성한 수첩 열기');
  await page.getByText('장막 위에 머문 구름', {exact:true}).click();
  assert(await page.getByText('출 40:34–38',{exact:true}).isVisible());
  await page.getByText('장막 위에 머문 구름', {exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(output,'성막_수첩.png')});
  await page.reload();
  assert.equal(await page.locator('.xt-head h1').innerText(), '완성한 출애굽기 수첩');
  await button('이 판 다시 맞추기').first().click();
  await solve(routes[0].map(c => (2 - Math.floor(c / 4)) * 4 + c % 4), -1);
  await tap('내 수첩');
  assert.equal(await page.locator('.xt-entry details').count(),12);
  await tap('탐험 입구');
  await page.locator('#title-more > summary').click(); // 2차-02: 처음 화면의 다른 입구는 '다른 탐험' 접기 안에 있다.
  await tap('세 친구의 길 잇기 계속하기');
  assert.equal(await page.locator('.xt-entry details').count(),12);
  await tap('열두 기록 복원하기');
  await tap('소고를 든 미리암');
  assert((await page.locator('.xt-message').innerText()).includes('출 14:5–14'));
  const entries = [
    ['바다 앞에 갇히다','바다 사이의 마른 길','소고를 든 미리암'],
    ['엘림의 샘과 종려나무','아침에 거두는 만나','바위에서 흐른 물'],
    ['십계명을 듣는 백성','시내산에서 맺은 언약','금송아지'],
    ['두 돌판을 들고 내려오는 모세','성막을 짓는 손길','장막 위에 머문 구름']
  ];
  for (const i of entries.keys()) {
    for (const [j, label] of entries[i].entries()) {
      if (i===0 && j===0) await inspectCoast('.xt-picks');
      if (i===0 && j===1) await inspectPassage('.xt-picks');
      if (i===0 && j===2) await inspectMiriam('.xt-picks');
      if (i===1 && j===0) await inspectElim('.xt-picks');
      if (i===1 && j===1) await inspectManna('.xt-picks');
      if (i===1 && j===2) await inspectRock('.xt-picks');
      if (i===2 && j===2) await inspectCalf('.xt-picks');
      if (i===2 && j===0) await inspectSinai('.xt-picks');
      if (i===2 && j===1) await readCovenant('.xt-picks',4,8);
      if (i===3 && j===0) await inspectTablets('.xt-picks','산 아래 백성','34:30',3);
      if (i===3 && j===2) await inspectCloud('.xt-picks');
      if (i===3 && j===1) await inspectCurtains('.xt-picks','edge','36:12');
      await tap(label);
      if (i === 1 && j === 0) {
        await page.reload();
        assert.equal(await page.locator('.xt-placed li').innerText(),label);
      }
    }
  }
  assert(await page.getByText('열두 기록을 시간 순서로 복원했어요.').isVisible());
  // 중간 진입으로 광야를 고르면 나이·친구 선택 뒤 출 13장에 도착한다.
  await page.goto(origin + '/index.html#passover');
  await tap('구름 기둥과 불 기둥 따라가기');
  await page.locator('.tier').first().click(); await tap('출발 준비 완료');
  await tap('밤 풍경 보기');
  await page.reload();
  await tap('낮 풍경 보기');
  // 이미 마무리 대목까지 플레이한 옛 저장에서 새 연결 단추를 검사한다.
  async function resumeClosing(id) {
    await page.evaluate(scene => {
      const s = BO.app2d.state;
      s.journey = {id:scene,tier:s.tier,step:'close'}; BO.app2d.save();
    },id);
  }
  await resumeClosing('EX-09'); await page.reload();
  await tap('길 잇기 수첩 바로 열기');
  assert.equal((await save()).done['EX-09'],true);
  await resumeClosing('EX-01');
  await page.goto(origin + '/index.html');
  await tap('이어서 탐험하기'); await tap('모세를 따라 왕궁으로');
  assert.equal((await save()).done['EX-01'],true);
  assert(await page.locator('.palace-headline').isVisible());
  assert.deepEqual(errors, []);
}

(async () => {
  const output = path.resolve(process.argv[2] || 'dist/exodus-trail');
  await fs.mkdir(output,{recursive:true});
  const browser = await chromium.launch({args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'});
    await walk(page, await gameOrigin(browser), output);
    const freshPage = await browser.newPage();
    const tap = name => freshPage.getByRole('button',{name,exact:true}).click();
    await freshPage.goto(new URL('/index.html#tabernacle',page.url()).href);
    await tap('머문 진영에 표식 찍기'); await tap('떠난 때'); await tap('길 위의 행렬에 표식 찍기');
    await tap('타임머신 귀환 준비');
    for (const [who,part] of [['휴','나침반 바늘'],['온우','등불 유리'],['최온','톱니바퀴']]) {
      await tap(who+'의 '+part); await tap(part+' 홈');
    }
    await tap('떠난 행렬'); await tap('앞서 가는 사람들에 초점 맞추기');
    const dialog=freshPage.locator('.rv-dialog');
    const film=await dialog.locator('.rv-print canvas').evaluate(c=>c.toDataURL());
    await tap('사진 찍고 귀환하기'); await freshPage.reload();
    assert.equal(await dialog.locator('.rv-print canvas').evaluate(c=>c.toDataURL()),film);
    await tap('가운데 오른쪽 · 촬영 위치 짚기');await tap('최현 박사에게 사진 건네기');
    await dialog.getByRole('button',{name:'수첩 열기',exact:true}).click();
    await freshPage.getByText('모은 기록 0 / 12',{exact:true}).waitFor();
    await freshPage.goto(new URL('/index.html#covenant', page.url()).href);
    await tap('출 24:3–8 두루마리 열기'); await tap('6절에 책갈피 꽂기'); await tap('닫기');
    await tap('길 잇기 수첩');
    assert(await freshPage.getByText('모은 기록 0 / 12',{exact:true}).isVisible());
    await freshPage.goto(new URL('/index.html#tablets',page.url()).href);
    await tap('두 돌판');await tap('두 돌판 수첩에 찍기');await tap('길 잇기 수첩');
    await freshPage.getByText('모은 기록 0 / 12',{exact:true}).waitFor();
    await freshPage.goto(new URL('/index.html#curtains',page.url()).href);
    await tap('고리 있는 가장자리 확대'); await tap('길 잇기 수첩');
    await freshPage.getByText('모은 기록 0 / 12',{exact:true}).waitFor();
    await freshPage.goto(new URL('/index.html#manna-record',page.url()).href);
    await tap('풀잎 곁 이슬 확대'); await tap('작은 알갱이'); await tap('알갱이 위치 기록');
    await tap('길 잇기 수첩');
    await freshPage.getByText('모은 기록 0 / 12',{exact:true}).waitFor();
    await freshPage.goto(new URL('/index.html#elim-record',page.url()).href);
    await tap('물결이 보이는 샘 짚기');
    await freshPage.reload();
    assert.equal(await freshPage.locator('.elim-dialog figcaption').innerText(),'관찰한 자리 1 / 2 · 물샘');
    await tap('길 잇기 수첩');
    await freshPage.getByText('모은 기록 0 / 12',{exact:true}).waitFor();
    await tap('탐험 입구');
    await tap('탐험 시작'); await freshPage.locator('.tier').first().click(); await tap('출발 준비 완료');
    await tap('모세와 바로의 대화 · 열 재앙 영상'); await tap('모세와 아론의 말 읽기');
    const words = await freshPage.locator('.palace-words').innerText();
    await freshPage.reload();
    assert.equal(await freshPage.locator('.palace-words').innerText(), words);
    await tap('← 돌아가기'); await tap('구성 안내'); await tap('열 가지 재앙과 유월절 · 감수용 미리보기');
    await tap('강물'); await freshPage.reload();
    assert.equal(await freshPage.getByRole('button',{name:'✓ 강물',exact:true}).getAttribute('aria-pressed'),'true');
    console.log('왕궁 → 유월절 → 홍해 → 성막, 4판 12기록, 회전·복원·재도전: no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
