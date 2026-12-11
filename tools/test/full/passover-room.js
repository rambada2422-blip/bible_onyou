// 유월절 방의 관찰, 원문, 음악, 독립 방문 저장을 실제 화면에서 확인한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const {attachScoreMeter, waitForAudibleCue} = require('../scene-music');

async function play(browser, url, output, sideVisit) {
  const page = await browser.newPage({viewport:{width:360,height:740},hasTouch:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await attachScoreMeter(page);
  page.setDefaultTimeout(11000);
  const button = name => page.getByRole('button',{name,exact:true});
  const tap = name => button(name).tap();
  const quiet = () => page.waitForFunction(() => readScore().every(t => t.ended || t.state !== 'running'));
  const hear = seconds => waitForAudibleCue(page,seconds);
  // 떠날 차림은 그림이 크게 열린다 (대표 승인 2026-12-08). 이름만으로는 기록되지 않고, 그림 속 신 한 짝을 짚어야 한다.
  async function attireFoot(keyboard) {
    const picture = page.locator('dialog.po-lens[open] .po-attire img');
    await page.waitForFunction(() => { const i = document.querySelector('dialog.po-lens[open] .po-attire img'); return i && i.complete && i.naturalWidth > 0; });
    assert.equal(await page.locator('.po-mark').count(),0);
    if (keyboard) { await button('왼발 살펴보기').focus(); await page.keyboard.press('Enter'); }
    else { const box = await picture.boundingBox(); await page.touchscreen.tap(box.x+box.width*.32, box.y+box.height*.87); }
    await page.locator('dialog.po-lens[open] .po-mark[data-part="foot"]').waitFor();
  }
  async function verse(name, id) {
    await tap(name); await quiet();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.verse),id);
    const lines = page.locator('.by-scroll .wf-verse span');
    assert.equal(await lines.count(),30);
    assert((await lines.allTextContents()).every(s => s.trim()));
    await tap('닫기');
  }
  try {
    if (sideVisit) {
      await page.goto(url+'#passover');
      await tap('강가');
    }
    await page.goto(url+'#passover-room');
    await button('휴의 관찰경').waitFor();
    assert.deepEqual(await page.evaluate(() => readScore()),[]);
    const start = Date.now();
    // 아직 찾지 않은 문의 핀은 관찰경에서 문 그림을 연다. 문 위쪽의 자국을 짚어야 한 칸이 기록된다 (동시10-09).
    await tap('왼쪽 단서 살펴보기');
    const lens = page.getByRole('dialog',{name:'휴의 관찰경'});
    await lens.waitFor();
    assert.equal(await page.locator('.po-chips .found').count(),0);
    assert.equal(await page.locator('.po-lens-name').innerText(),'문에서 표시가 있는 곳을 짚어 보세요.');
    const frame = await page.locator('dialog.po-lens[open] .po-lens-frame').boundingBox();
    await page.touchscreen.tap(frame.x+frame.width*.51, frame.y+frame.height*.26);
    assert.equal(await page.locator('.po-lens-name').innerText(),'가족들은 어린 양의 피를 문 위쪽 가로대에 발랐어요.');
    await tap('방 전체 보기'); await lens.waitFor({state:'detached'});
    assert.equal(await page.locator('.po-chips .found').count(),1);
    assert(Date.now()-start<30000); await hear(21.12);
    await tap('휴의 관찰경');
    await button('식탁').focus(); await page.keyboard.press('Enter');
    assert.equal(await page.locator('.po-chips .found').count(),1,'식탁 이름만으로는 기록하지 않는다');
    await button('뒤쪽 접시 살펴보기').focus(); await page.keyboard.press('Enter'); await hear(17.28);
    assert.equal(await page.locator('.po-lens-name').innerText(),'어린 양 고기를 불에 구웠어요.');
    await verse('이 단서의 말씀 · 출 12:8','12:8'); await hear(17.28);
    if (output) await page.screenshot({path:path.join(output,'table.png')});
    await page.reload(); await lens.waitFor();
    assert.equal(await button('식탁').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await page.evaluate(() => readScore()),[]);
    if (sideVisit) {
      await page.keyboard.press('ArrowRight');
      await attireFoot(true);
    } else {
      await page.setViewportSize({width:740,height:360});
      await tap('떠날 차림');
      assert.equal(await button('떠날 차림').getAttribute('aria-pressed'),'true');
      await attireFoot(false);
      await page.setViewportSize({width:360,height:740});
    }
    await hear(16.08);
    await verse('이 단서의 말씀 · 출 12:11','12:11');
    await tap('방 전체 보기');
    assert.equal(await page.locator('.po-chips .found').count(),3);
    await tap('음악 끄기'); await quiet(); await page.reload();
    await tap('식탁 단서 다시 보기');
    assert(await button('음악 켜기').isVisible());
    assert.deepEqual(await page.evaluate(() => readScore()),[]);
    await tap('음악 켜기'); await hear(17.28);
    await tap('그 밤의 기록으로'); await hear(21.12);
    await tap('애굽의 가족'); await quiet(); await verse('이 장면의 말씀 · 출 12:30','12:30');
    await tap('닫힌 문'); await hear(21.12); await tap('애굽의 가족');
    await page.reload(); assert.equal(await button('애굽의 가족').getAttribute('aria-pressed'),'true');
    await tap('바로의 소식 읽기'); await quiet(); await verse('바로의 명령 원문 · 출 12:31–32','12:31');
    await tap('떠나는 길 살펴보기'); await hear(16.08);
    await tap('떠나는 행렬'); await hear(18.88); await verse('이 장면의 말씀 · 출 12:37','12:37');
    if (output) {
      await page.locator('.po-scroll').evaluate(n => n.scrollTop=0);
      await page.screenshot({path:path.join(output,'departure.png')});
    }
    await page.reload(); assert.equal(await button('떠나는 행렬').getAttribute('aria-pressed'),'true');
    await tap('떠나는 행렬'); await hear(18.88);
    await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await quiet();
    await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await hear(18.88);
    if (sideVisit) {
      await tap('탐험 기록 다시 읽기'); await quiet();
      assert.equal(await page.locator('.po-record').count(),14);
      await verse('말씀 인장 · 출 12:7–11','12:7');
      await tap('하던 재앙 기록으로');
      assert.equal(await button('✓ 강가').getAttribute('aria-pressed'),'true');
      assert(await button('다음 재앙 살펴보기').isDisabled());
    } else {
      await tap('홍해 본편으로'); await page.waitForURL('**#redsea');
      await quiet();
    }
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const out = path.resolve(process.argv[2] || 'dist/passover-room-proof');
    await fs.mkdir(out,{recursive:true});
    await play(browser,origin+'/index.html',out,false);
    await play(browser,origin+'/preview.html',null,true);
    console.log('유월절 방 · 세 단서와 말씀 30절 · 두 집과 출발 행렬 · 네 곡과 정적 · 기존 진도 복원 · no errors');
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
