// 크리스마스 최종판 (12-19) · 넷째 재앙 고센 담길 '휴의 두 장 사진첩'을 가로 화면에서 열면 사진은 왼쪽, 글과 단추는 오른쪽에 놓여
// 지금 누를 단추가 창을 밀지 않아도 화면 안에 다 보이고 손가락으로 짚힌다 (고침 100). 새 문구 없음.
// 아이 흉내 142~144판 (가로 844×390, 세 나이 모두)에서 찾음: 사진 아래에 단추를 쌓아 '◎ 사진 찍기'·'… →'·'반대쪽 보기 ↔'·도장·
// '수첩에 끼우기'가 창을 열었을 때 모두 화면 아래에 있었다. 봇은 보이는 '그릇에 초점 맞추기'만 12~22번 눌렀다 (한 번 찍는 데 약 18초).
// 1) 가로 844×390·740×360·667×375·568×320·932×430·844×340 (주소창이 보이는 가로) × 세 나이:
//    사진첩 여덟 단계 (처음 → 그릇 짚음 → 첫 사진 뒤 → 둘째 곳 그릇 짚음 → 겹쳐 보기 → 도장 고르기 → 사진에 콕 → 수첩에 끼우기)마다
//    지금 누를 단추가 화면 안에 다 있고, 창은 밀리지 않았고 (scrollTop 0), 그 가운데를 손가락으로 짚어 다음 단계로 넘어간다.
//    카메라 그림과 두 물건 자리도 화면 안이다. 11세 이상은 처음 창의 '애굽 집 앞부터'·'고센 밭길부터'도 화면 안이다.
//    두 장을 끼운 뒤 말씀 카드의 앞으로 가는 단추 ('가족 카드에 담기'·'사진에 장소 붙이기'·'근거를 사진에 붙이기')도 화면 안이다.
// 2) 844×390·667×375·932×430에서는 그 단추를 짚고 (11세 이상은 답까지 짚고) 나온 '고센 기록 완성' 카드의 '다섯째 재앙으로'도
//    화면 안이고, 저장은 끝남 (complete)이다. 740×360·568×320·844×340은 카드 글이 길어 아직 밀어야 보인다 (휴대폰 확인표 61번과 같다, 적어만 둔다).
// 3) 세로 390×844·360×640 × 세 나이: 사진첩은 예전 그대로 위아래로 쌓이고 (격자 아님, 창 폭 그대로), 여덟 단계 단추가 화면 안이다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/goshen-album-landscape');
const bundle = path.resolve(process.argv[3] || 'dist/goshen.html');
const key = 'bo_goshen_v1';
const AGES = {young:'8~10세', middle:'11~13세', older:'14~19세'};
const LANDSCAPE = [[844, 390], [740, 360], [667, 375], [568, 320], [932, 430], [844, 340]];
const PORTRAIT = [[390, 844], [360, 640]];
const THROUGH = new Set(['844×390', '667×375', '932×430']);
const NEXT = {young:'가족 카드에 담기', middle:'사진에 장소 붙이기', older:'근거를 사진에 붙이기'};
const ANSWER = {middle:'고센 밭길 사진', older:'나는 세상 중의 여호와인 줄을 네가 알게 될 것이라'};

function run() {
  return {phase:'carry', pos:{x:4.4, z:0}, checkpoint:{x:-3.9, z:1.45}, seen:{house:true, field:true}, elapsedMs:60000,
    timeMs:{explore:60000, puzzle:0, reading:0, other:0}, events:[{key:'start', atMs:0}], visited:[], misses:0,
    translated:true, album:null};
}

async function open(browser, origin, width, height, tier) {
  const context = await browser.newContext({viewport:{width, height}, hasTouch:true, isMobile:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  await context.addInitScript(([k, value]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(value)); },
    [key, {v:1, tier, run:run(), gear:{}, reward:null}]);
  await context.route(/\/goshen\.html(\?|$)/, r => r.fulfill({path:bundle, contentType:'text/html;charset=utf-8'}));
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(origin + '/goshen.html?tier=' + tier + '&sound=off', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => document.querySelector('#gs-action')?.textContent.includes('짐 내려놓기'));
  await page.locator('#gs-action').tap();
  await page.locator('.ga-scene canvas').waitFor();
  return {context, page, errors};
}

const settle = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 120)))));

// 지금 누를 단추 (CSS 또는 글자): 화면 안에 다 있는가, 가운데를 짚으면 그 단추인가, 창이 밀리지 않았는가
async function measure(page, target) {
  await settle(page);
  return page.evaluate(target => {
    const panel = document.querySelector('#gs-panel');
    const node = target.css ? panel.querySelector(target.css)
      : [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === target.text);
    if (!node) return {missing:true};
    const r = node.getBoundingClientRect(), sheet = panel.querySelector('.gs-sheet');
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = y >= 0 && y < innerHeight && x >= 0 && x < innerWidth ? document.elementFromPoint(x, y) : null;
    return {label:(node.textContent.trim() || node.getAttribute('aria-label') || '').slice(0, 26), top:Math.round(r.top), bottom:Math.round(r.bottom),
      inside:r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1, topmost:!!hit && (hit === node || node.contains(hit)),
      scroll:Math.round(sheet.scrollTop), x, y};
  }, target);
}

async function step(page, tag, name, target, {tap = true, must = true} = {}) {
  const m = await measure(page, target);
  if (must) {
    assert(!m.missing, `${tag} ${name}: 단추가 있다 (${target.css || target.text})`);
    assert(m.inside, `${tag} ${name}: '${m.label}'가 창을 열자마자 화면 안 (${m.top}~${m.bottom}, 화면 ${page.viewportSize().height})`);
    assert(m.topmost, `${tag} ${name}: '${m.label}' 가운데를 짚으면 그 단추 (다른 것이 덮지 않음)`);
    assert.equal(m.scroll, 0, `${tag} ${name}: 창을 밀지 않았다`);
  }
  if (tap) await page.touchscreen.tap(m.x, m.y);
  return m;
}

const layout = page => page.evaluate(() => {
  const box = document.querySelector('#gs-panel .ga-box'), panel = document.querySelector('#gs-panel');
  const pic = box.querySelector('.ga-camera, .ga-album').getBoundingClientRect(), tray = box.querySelector('.ga-tray, .ga-controls').getBoundingClientRect();
  const scene = box.querySelector('.ga-scene, .ga-photos').getBoundingClientRect();
  return {display:getComputedStyle(box).display, panelWidth:Math.round(panel.getBoundingClientRect().width), picRight:Math.round(pic.right), trayLeft:Math.round(tray.left),
    picBottom:Math.round(pic.bottom), trayTop:Math.round(tray.top),
    sceneInside:scene.top >= -1 && scene.bottom <= innerHeight + 1 && scene.left >= -1 && scene.right <= innerWidth + 1};
});

async function album(browser, origin, width, height, tier, landscape) {
  const tag = `${width}×${height} ${AGES[tier]}`;
  const {context, page, errors} = await open(browser, origin, width, height, tier);
  const line = [];
  try {
    // 먼저 아이가 겪는 것 (지금 누를 단추가 화면 안인가)을 보고, 그다음 배치를 본다.
    if (tier !== 'young') for (const chip of ['애굽 집 앞부터', '고센 밭길부터']) await step(page, tag, '처음 순서 고르기', {text:chip}, {tap:false});
    line.push(await step(page, tag, '1 처음 (사진 찍기)', {css:'.ga-tray .primary'}, {tap:false}));
    let view = await layout(page);
    if (landscape) {
      assert.equal(view.display, 'grid', `${tag}: 가로 화면 카메라 창은 사진 왼쪽·단추 오른쪽 격자`);
      assert(view.picRight <= view.trayLeft, `${tag}: 카메라 그림(오른쪽 끝 ${view.picRight})이 단추 줄(왼쪽 끝 ${view.trayLeft})보다 왼쪽`);
      assert(view.sceneInside, `${tag}: 카메라 그림 전체가 화면 안`);
    } else {
      assert.notEqual(view.display, 'grid', `${tag}: 세로 화면 카메라 창은 예전처럼 위아래로 쌓임`);
      assert(view.picBottom <= view.trayTop, `${tag}: 세로 화면에서 단추 줄은 그림 아래`);
      // 세로 창 폭은 예전 그대로: min(94%, 29rem)과 열린 대화창의 기본 최대 폭 (100% - 6px - 2em) 가운데 작은 것.
      assert.equal(view.panelWidth, Math.round(Math.min(width * .94, 29 * 16, width - 6 - 32)), `${tag}: 세로 화면 창 폭 그대로`);
    }
    await step(page, tag, '1 그릇 자리', {css:'.ga-spot[data-id="bowl"]'});
    await page.locator('#gs-panel .ga-spot[data-id="bowl"].selected').waitFor();
    line.push(await step(page, tag, '2 그릇 짚은 뒤 사진 찍기', {css:'.ga-tray .primary'}));
    await page.locator('#gs-panel .ga-thumb').waitFor();
    line.push(await step(page, tag, '3 첫 사진 뒤 다음 곳으로', {css:'.ga-tray .primary'}));
    await page.waitForFunction(() => document.querySelector('#gs-panel .ga-thumb') && !document.querySelector('#gs-panel .ga-tray button:not(.primary)'));
    await step(page, tag, '4 둘째 곳 그릇 자리', {css:'.ga-spot[data-id="bowl"]'});
    await page.locator('#gs-panel .ga-spot[data-id="bowl"].selected').waitFor();
    line.push(await step(page, tag, '4 둘째 곳 사진 찍기', {css:'.ga-tray .primary'}));
    await page.locator('#gs-panel .ga-photos').waitFor();
    view = await layout(page);
    if (landscape) {
      assert.equal(view.display, 'grid', `${tag}: 겹쳐 보기 창도 사진 왼쪽·단추 오른쪽`);
      assert(view.picRight <= view.trayLeft && view.sceneInside, `${tag}: 겹쳐 보는 두 장 전체가 화면 안, 단추 줄 왼쪽`);
    } else assert.notEqual(view.display, 'grid', `${tag}: 세로 겹쳐 보기는 예전 그대로`);
    line.push(await step(page, tag, '5 겹쳐 보기', {text:'반대쪽 보기 ↔'}));
    await page.locator('#gs-panel .ga-stickers').waitFor();
    line.push(await step(page, tag, '6 도장 고르기', {css:'.ga-stickers button[data-mark="wing"]'}));
    await page.locator('#gs-panel .ga-stickers button[data-mark="wing"][aria-pressed="true"]').waitFor();
    line.push(await step(page, tag, '7 애굽 사진에 콕', {text:'애굽 사진에 콕'}));
    await page.waitForFunction(() => [...document.querySelectorAll('#gs-panel button')].some(b => b.textContent.trim() === '수첩에 끼우기'));
    line.push(await step(page, tag, '8 수첩에 끼우기', {text:'수첩에 끼우기'}));
    await page.waitForFunction(t => [...document.querySelectorAll('#gs-panel button')].some(b => b.textContent.trim() === t), NEXT[tier]);
    const through = landscape && THROUGH.has(`${width}×${height}`);
    line.push(await step(page, tag, '9 말씀 카드', {text:NEXT[tier]}, {tap:through}));
    if (through) {
      if (tier !== 'young') {
        await page.waitForFunction(t => [...document.querySelectorAll('#gs-panel button')].some(b => b.textContent.trim() === t), ANSWER[tier]);
        line.push(await step(page, tag, '9 답 고르기', {text:ANSWER[tier]}));
      }
      await page.getByRole('heading', {name:'고센 기록 완성'}).waitFor();
      line.push(await step(page, tag, '10 고센 기록 완성', {text:'다섯째 재앙으로'}, {tap:false}));
      const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      assert.equal(saved.run.phase, 'complete', `${tag}: 두 장을 끼운 기록이 끝남으로 저장`);
    } else if (landscape) {
      await page.touchscreen.tap(line.at(-1).x, line.at(-1).y);
      if (tier !== 'young') {
        await page.waitForFunction(t => [...document.querySelectorAll('#gs-panel button')].some(b => b.textContent.trim() === t), ANSWER[tier]);
        const m = await step(page, tag, '9 답 고르기', {text:ANSWER[tier]}, {must:false, tap:false});
        line.push({...m, note:'답 (적어만 둠)'});
      } else {
        await page.getByRole('heading', {name:'고센 기록 완성'}).waitFor();
        const m = await step(page, tag, '10 고센 기록 완성', {text:'다섯째 재앙으로'}, {must:false, tap:false});
        line.push({...m, note:'다섯째 재앙으로 (적어만 둠)'});
      }
    }
    if (landscape && width === 844 && height === 390) await page.screenshot({path:path.join(out, `${width}x${height}-${tier}-끝.png`)});
    assert.deepEqual(errors, [], `${tag}: 페이지 오류 없음`);
    console.log(`✓ ${tag.padEnd(16)} ${line.map(m => `${m.note ? '(' : ''}${m.label.slice(0, 9)} ${m.top}~${m.bottom}${m.note ? (m.inside ? ' 안' : ' 밖') + ')' : ''}`).join(' · ')}`);
    return line.length;
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  await fs.access(bundle);
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    let cases = 0, buttons = 0;
    for (const [width, height] of LANDSCAPE) for (const tier of Object.keys(AGES)) { buttons += await album(browser, origin, width, height, tier, true); cases++; }
    for (const [width, height] of PORTRAIT) for (const tier of Object.keys(AGES)) { buttons += await album(browser, origin, width, height, tier, false); cases++; }
    console.log(`넷째 재앙 사진첩 · 가로 ${LANDSCAPE.length}크기·세로 ${PORTRAIT.length}크기 × 세 나이 ${cases}경우, 단추 ${buttons}곳 · no errors`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
