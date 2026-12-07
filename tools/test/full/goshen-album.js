// 휴의 두 장 사진첩 (넷째 재앙 · 고센 담길).
// 작은 휴대폰·소리 끔·움직임 줄임으로 시작해도 끝까지 조작되는지, 닫았다 열어도 사진이 남는지,
// 다시 해도 부속 조각과 도감이 하나씩인지, 예전 수첩 저장이 새 사진첩으로 이어지는지 본다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/goshen-album');
const bundle = path.resolve(process.argv[3] || 'dist/goshen.html');
const root = path.join(__dirname, '../../..');
const key = 'bo_goshen_v1';
const nearField = {x:4.4, z:0};
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const button = (page, name) => page.getByRole('button', {name, exact:true});
const campaignCount = (page, tier) => page.evaluate(t => window.OnyouCampaign.status(t).count, tier);

function run(phase, extra = {}) {
  return {phase, pos:{...nearField}, checkpoint:{x:-3.9,z:1.45}, seen:{house:true,field:true}, elapsedMs:60000,
    timeMs:{explore:60000,puzzle:0,reading:0,other:0}, events:[{key:'start',atMs:0}], visited:[], misses:0,
    translated:true, album:null, ...extra};
}

// 소리를 낼 수 있는 모든 길을 센다. 게임의 판단은 바꾸지 않는다.
function probe() {
  const heard = window.albumProbe = {plays:0, speaks:0, contexts:[]};
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) { heard.plays++; return play.apply(this, args); };
  if (window.speechSynthesis) {
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = line => { heard.speaks++; return speak(line); };
  }
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Original = window[name];
    if (!Original) continue;
    window[name] = class extends Original { constructor(...args) { super(...args); heard.contexts.push(this); } };
  }
}

async function open(browser, origin, {viewport = {width:390,height:844}, reducedMotion = 'no-preference', query = '', seed = null} = {}) {
  const context = await browser.newContext({viewport, hasTouch:true, isMobile:true, deviceScaleFactor:1, reducedMotion});
  context.errors = [];
  context.origin = origin;
  context.query = query;
  if (seed) await context.addInitScript(([k, value]) => {
    // 처음 열 때만 심는다. 닫았다 다시 열면 게임이 남긴 기록을 그대로 읽는다.
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(value));
  }, [key, seed]);
  await context.addInitScript(probe);
  await context.route(/\/goshen\.html(\?|$)/, r => r.fulfill({path:bundle, contentType:'text/html;charset=utf-8'}));
  return visit(context);
}
async function visit(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', e => context.errors.push(e.message));
  await page.goto(context.origin + '/goshen.html' + context.query, {waitUntil:'domcontentloaded'});
  return page;
}
// 휴대폰에서 앱을 닫았다가 다시 연다. 같은 기기라 저장소는 그대로다.
async function reopen(page) {
  const context = page.context();
  await page.close();
  context.query = '';
  return visit(context);
}

async function pairUrls(page, which = 0) {
  const pair = page.locator('#gs-panel .ga-pair').nth(which);
  await pair.locator('img').first().waitFor();
  return pair.locator('img').evaluateAll(nodes => Promise.all(nodes.map(async n => {
    await n.decode();
    if (n.naturalWidth < 120 || n.naturalHeight < 80) throw new Error('사진이 작거나 해독되지 않음');
    return n.getAttribute('src');
  })));
}
const byPlace = photos => ['egypt', 'goshen'].map(place => photos.find(p => p.place === place).url);

// 화면 안에서 손가락 하나로 짚을 수 있는지 (스크롤 없이 보이는지) 본다.
async function inView(page, locator, label) {
  const box = await locator.boundingBox(), size = page.viewportSize();
  assert(box && box.y >= 0 && box.y + box.height <= size.height + .5 && box.x >= 0 && box.x + box.width <= size.width + .5,
    label + ' 단추가 화면 밖 ' + JSON.stringify({box, size}));
  assert(box.height >= 40, label + ' 단추가 손가락보다 작음 ' + box.height);
}

async function swipe(page, locator) {
  const box = await locator.boundingBox(), y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:box.x + box.width * .5, y}]});
    for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:box.x + box.width * (.5 - .4 * i / 10), y}]});
    await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  } finally { await cdp.detach(); }
}

// 날갯짓 도장을 애굽 사진에 찍는다. 애굽 사진이 보이는 쪽을 손가락으로 짚거나, 다 가려졌으면 글자 단추를 쓴다.
async function stampEgypt(page) {
  await page.locator('.ga-stickers button[data-mark="wing"]').tap();
  const split = (await saved(page)).run.album.split;
  if (split < 20) await button(page, '애굽 사진에 콕').tap();
  else {
    const layer = page.locator('.ga-ink'), r = await layer.boundingBox();
    await layer.tap({position:{x:r.width * split / 100 * .4, y:r.height * .45}});
  }
  await button(page, '수첩에 끼우기').waitFor();
}

async function shot(page, file) {
  await page.screenshot({path:path.join(out, file + '.png')});
}

// 1. 8~10세 · 320×568 · 원정에서 소리 끔으로 들어옴 · 움직임 줄임.
async function smallMuted(browser, origin) {
  const report = {name:'320×568 소리 끔·움직임 줄임'};
  let page = await open(browser, origin, {viewport:{width:320,height:568}, reducedMotion:'reduce', query:'?tier=young&sound=off',
    seed:{v:1, tier:'young', run:run('carry'), gear:{}, reward:null}});
  const context = page.context();
  try {
    const action = page.locator('#gs-action');
    await page.waitForFunction(() => document.querySelector('#gs-action')?.textContent.includes('짐 내려놓기'));
    assert.equal(await page.evaluate(() => localStorage.getItem('bo_goshen_sound_muted_v1')), 'off');
    await action.tap();
    await page.locator('.ga-scene canvas').waitFor();
    assert.equal((await saved(page)).run.phase, 'album');
    // 움직임 줄임: 숨쉬는 표시와 흔들기 대신 멈춘 테두리로 알린다.
    assert.equal(await page.locator('.ga-spot').first().evaluate(n => getComputedStyle(n, '::after').animationName), 'none');
    const shutter = button(page, '사진 찍기');
    await inView(page, shutter, '사진 찍기');
    await page.locator('.ga-spot[data-id="bowl"]').tap();
    await inView(page, page.locator('.ga-spot[data-id="bowl"]'), '그릇');
    await shutter.tap();
    await page.locator('.ga-thumb').waitFor();
    const first = (await saved(page)).run.album.photos[0];
    assert.equal(first.place, 'egypt');
    await inView(page, page.locator('.ga-tray .primary'), '고센으로 가기');
    await shot(page, '01-320-첫사진');

    // 첫 사진을 찍고 바로 닫았다 열어도 그 사진은 남고, 카메라가 그 자리에서 열린다.
    page = await reopen(page);
    await page.locator('.ga-thumb').waitFor();
    assert.equal(await page.locator('.ga-thumb').getAttribute('src'), first.url);
    assert.equal(await page.locator('.ga-scene').getAttribute('data-place'), 'egypt');

    await page.locator('.ga-tray .primary').tap();
    await page.locator('.ga-scene[data-place="goshen"]').waitFor();
    // 두 번째 장소에서 다른 물건을 짚어도 첫 사진은 그대로, 그 자리에서 다시 고른다.
    await page.locator('.ga-spot[data-id="cord"]').tap();
    await page.locator('.ga-feedback', {hasText:'첫 사진은'}).waitFor();
    assert.equal((await saved(page)).run.album.photos.length, 1);
    assert.equal(await page.locator('.ga-thumb').getAttribute('src'), first.url);
    await inView(page, page.locator('.ga-spot[data-id="bowl"]'), '다시 고를 그릇');
    await shot(page, '02-320-다른물건');
    await page.locator('.ga-spot[data-id="bowl"]').tap();
    await button(page, '사진 찍기').tap();
    const photos = page.locator('.ga-photos');
    await photos.waitFor();
    await inView(page, photos, '두 사진 겹쳐 보기');
    await swipe(page, photos);
    await page.locator('.ga-stickers').waitFor();
    assert((await saved(page)).run.album.compared);
    await stampEgypt(page);
    await shot(page, '03-320-도장');
    const album = (await saved(page)).run.album;
    const urls = byPlace(album.photos);
    await button(page, '수첩에 끼우기').tap();
    await page.getByRole('heading', {name:'출애굽기 8:22–24'}).waitFor();
    assert.deepEqual(await pairUrls(page), urls);

    // 완성 단추를 두 번 눌러도 한 번만 받는다.
    const done = page.locator('#gs-panel button', {hasText:'가족 카드에 담기'});
    await inView(page, done, '가족 카드에 담기');
    const before = await done.boundingBox();
    await done.evaluate(b => { b.click(); b.click(); });
    await page.getByRole('heading', {name:'고센 기록 완성'}).waitFor();
    report.secondTapLandsOn = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent?.trim().slice(0, 20) || null,
      [before.x + before.width / 2, before.y + before.height / 2]);
    const finished = await saved(page);
    assert.deepEqual(Object.keys(finished.reward.pages), ['bowl']);
    assert.deepEqual(byPlace(finished.reward.pages.bowl.photos), urls);
    assert.deepEqual(finished.reward.pages.bowl.stamp, album.stamp);
    assert.equal(finished.run.events.filter(e => e.key === 'completed').length, 1);
    assert.equal(await campaignCount(page, 'young'), 1);
    assert.match(await page.locator('#gs-panel').innerText(), /타임머신 부속 조각 1개와 도감 기록 1개를 얻었어요/);
    assert.equal(await page.locator('#gs-panel .ga-pair .ga-stamp').count(), 1);
    // 사진은 탐험대 이야기다. 말씀 곁에서도 본문과 구분되고 장절이 붙는다 (규칙서 12절).
    assert.equal(await page.locator('#gs-panel .ga-pair-label').innerText(), '『탐험대 이야기』 휴의 사진첩 · 출 8:21–24');
    // 가족 카드는 길어서 작은 화면에서는 아래로 밀어 본다. 밀면 다음 재앙 단추가 손에 닿는다.
    await button(page, '다섯째 재앙으로').scrollIntoViewIfNeeded();
    await inView(page, button(page, '다섯째 재앙으로'), '다섯째 재앙으로');
    await page.locator('#gs-panel .ga-pair').scrollIntoViewIfNeeded();
    await shot(page, '04-320-가족카드');

    // 소리를 끈 채로 시작했으면 끝까지 아무 소리도 내지 않는다 (쉬운 풀이 녹음도 저절로 틀지 않는다).
    const heard = await page.evaluate(() => ({plays:albumProbe.plays, speaks:albumProbe.speaks,
      running:albumProbe.contexts.filter(c => c.state === 'running').length}));
    assert.deepEqual(heard, {plays:0, speaks:0, running:0});
    report.heard = heard;

    // 완료 직후 닫았다 열기.
    page = await reopen(page);
    await page.locator('#gs-panel .ga-pair').waitFor();
    assert.deepEqual(await pairUrls(page), urls);
    assert.equal(await page.locator('#gs-panel .ga-pair .ga-stamp').count(), 1);
    assert.deepEqual((await saved(page)).reward, finished.reward);
    assert.equal(await campaignCount(page, 'young'), 1);

    // 같은 물건을 다시 찍어 '이번 사진'으로 바꾸면 그 펼침면만 바뀐다. 조각과 도감은 하나 그대로다.
    await button(page, '다른 물건도 찍기').tap();
    await page.locator('.ga-scene[data-place="egypt"]').waitFor();
    await page.locator('.ga-spot[data-id="bowl"]').tap({position:{x:12, y:12}});
    await button(page, '사진 찍기').tap();
    await page.locator('.ga-tray .primary').tap();
    await page.locator('.ga-spot[data-id="bowl"]').tap({position:{x:14, y:10}});
    await button(page, '사진 찍기').tap();
    await page.locator('.ga-photos').waitFor();
    await button(page, '반대쪽 보기 ↔').tap();
    await stampEgypt(page);
    const second = (await saved(page)).run.album;
    assert.notDeepEqual(second.photos.map(p => [p.x, p.y]), finished.reward.pages.bowl.photos.map(p => [p.x, p.y]));
    await button(page, '수첩에 끼우기').tap();
    await button(page, '가족 카드에 담기').tap();
    await page.getByRole('heading', {name:'같은 물건을 또 찍었어요'}).waitFor();
    assert.deepEqual(await page.locator('#gs-panel .ga-pair').evaluateAll(n => n.map(x => x.getAttribute('aria-label'))), ['지난 사진', '이번 사진']);
    await shot(page, '05-320-지난이번');
    await button(page, '이번 사진').tap();
    await page.getByRole('heading', {name:'고센 기록 완성'}).waitFor();
    const replaced = await saved(page);
    assert.deepEqual(Object.keys(replaced.reward.pages), ['bowl']);
    assert.deepEqual(replaced.reward.pages.bowl.photos.map(p => [p.x, p.y]), second.photos.map(p => [p.x, p.y]));
    assert.match(await page.locator('#gs-panel').innerText(), /이미 받았어요/);
    await button(page, '내 도감 열기').tap();
    assert.match(await page.locator('#gs-panel').innerText(), /부속 조각 1개 · 기본 도감 기록 1개/);
    assert.match(await page.locator('#gs-panel').innerText(), /사진첩 기록 1개 · 그릇/);
    assert.equal(await campaignCount(page, 'young'), 1);
    const campaign = await page.evaluate(() => JSON.parse(localStorage.getItem('onyou.campaign.v1')));
    assert.deepEqual(Object.keys(campaign.slots[0].done), ['flies']);
    assert.deepEqual(context.errors, []);
    return report;
  } catch (error) {
    await shot(page, 'small-실패').catch(() => {});
    console.error(JSON.stringify({run:(await saved(page).catch(() => null))?.run?.phase, ui:(await page.locator('body').innerText().catch(() => '')).slice(0, 600), errors:context.errors}));
    throw error;
  } finally { await context.close(); }
}

// 2. 예전 수첩에 한 장만 남은 11~13세: 그 한 장을 지키고, 빈칸을 채우면 두 장 펼침면이 생긴다.
async function legacyPhoto(browser, origin, picture) {
  const reward = {part:'goshen', entry:'goshen', tier:'middle', bonus:false, photo:picture};
  let page = await open(browser, origin, {seed:{v:1, tier:'middle', run:run('complete'), gear:{}, reward}});
  const context = page.context();
  try {
    await page.getByRole('heading', {name:'고센에서 찍은 한 장'}).waitFor();
    const pair = page.locator('#gs-panel .ga-pair');
    assert.equal(await pair.locator('img').count(), 1);
    assert.equal(await pair.locator('img').getAttribute('src'), picture);
    assert.match(await pair.innerText(), /빈칸/);
    assert.match(await page.locator('#gs-panel').innerText(), /애굽 쪽 칸은 비어 있어요/);
    assert.equal(await campaignCount(page, 'middle'), 1, '예전에 마친 고센도 마친 것으로 센다');
    await shot(page, '06-예전한장');
    await button(page, '두 장 새로 찍기').tap();
    await page.locator('.ga-scene[data-place="goshen"]').waitFor();
    await page.locator('.ga-spot[data-id="cord"]').tap();
    await button(page, '사진 찍기').tap();
    await page.locator('.ga-tray .primary').tap();
    await page.locator('.ga-spot[data-id="cord"]').tap();
    await button(page, '사진 찍기').tap();
    await swipe(page, page.locator('.ga-photos'));
    await stampEgypt(page);
    await button(page, '수첩에 끼우기').tap();
    await button(page, '사진에 장소 붙이기').tap();
    await button(page, '고센 밭길 사진').tap();
    await page.getByRole('heading', {name:'고센 기록 완성'}).waitFor();
    assert.match(await page.locator('#gs-panel').innerText(), /이미 받았어요/);
    const next = await saved(page);
    assert.equal(next.reward.photo, picture, '예전 한 장은 지운 적 없이 남는다');
    assert.deepEqual(Object.keys(next.reward.pages), ['cord']);
    assert.equal(await campaignCount(page, 'middle'), 1);
    page = await reopen(page);
    await page.locator('#gs-panel .ga-pair img').nth(1).waitFor();
    assert.equal(await page.locator('#gs-panel .ga-pair img').count(), 2);
    assert.deepEqual(context.errors, []);
  } finally { await context.close(); }
}

// 3. 예전 판의 한 장 촬영 중(photo)이나 말씀 읽기(read)에서 멈춘 저장은 새 카메라에서 다시 시작한다.
async function oldPhase(browser, origin, tier, phase, picture) {
  const old = run(phase, {draft:{place:'goshen', url:picture}});
  const page = await open(browser, origin, {seed:{v:1, tier, run:old, gear:{}, reward:null}});
  const context = page.context();
  try {
    await page.locator('.ga-scene canvas').waitFor();
    assert.equal(await page.locator('.ga-thumb').count(), 0);
    // 예전 한 장은 이어 쓰지 않는다. 첫 조작에서 새 사진첩으로 저장된다.
    await page.locator('.ga-spot[data-id="cord"]').tap();
    await page.locator('.ga-spot[data-id="cord"][aria-pressed="true"]').waitFor();
    const state = await saved(page);
    assert.equal(state.run.phase, 'album');
    assert.equal(state.run.draft, undefined);
    assert.equal(state.run.album.photos.length, 0);
    assert.equal(state.run.album.focus.id, 'cord');
    assert.deepEqual(context.errors, []);
  } finally { await context.close(); }
}

// 4. 같은 기기에서 두 창을 열고 한쪽에서 먼저 마치면, 다른 창은 덮어쓰지 않고 새 기록을 다시 연다 (두 번 지급 없음).
async function twoTabs(browser, origin, picture) {
  const photos = [{place:'egypt', id:'bowl', x:.27, y:.75, url:picture}, {place:'goshen', id:'bowl', x:.27, y:.75, url:picture}];
  const album = {v:1, place:'goshen', focus:null, photos, split:30, compared:true, mark:'wing', inking:false,
    stamp:{kind:'wing', place:'egypt', x:.3, y:.4}, wrong:0, replay:false};
  const first = await open(browser, origin, {seed:{v:1, tier:'young', run:run('read', {album}), gear:{}, reward:null}});
  const context = first.context();
  try {
    await first.getByRole('heading', {name:'출애굽기 8:22–24'}).waitFor();
    const second = await visit(context);
    await second.getByRole('heading', {name:'출애굽기 8:22–24'}).waitFor();
    await button(first, '가족 카드에 담기').tap();
    await first.getByRole('heading', {name:'고센 기록 완성'}).waitFor();
    const kept = await saved(first);
    // 늦은 창은 누르기 전에 바뀐 저장을 알아채고, 덮어쓰지 않고 새 기록을 다시 열게 한다.
    await second.getByRole('heading', {name:'다른 창에 새 기록이 있어요'}).waitFor();
    assert.equal(await second.locator('#gs-panel button', {hasText:'가족 카드에 담기'}).count(), 0);
    assert.deepEqual(await saved(second), kept, '늦게 누른 창이 저장을 덮지 않는다');
    assert.equal(await campaignCount(second, 'young'), 1);
    await button(second, '새 기록으로 이어가기').tap();
    await second.getByRole('heading', {name:'두 곳에서 찍은 두 장'}).waitFor();
    assert.equal(await second.locator('#gs-panel .ga-pair img').count(), 2);
    assert.equal(kept.run.events.filter(e => e.key === 'completed').length, 1);
    assert.deepEqual(context.errors, []);
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  await fs.access(bundle);
  const picture = 'data:image/jpeg;base64,' + (await fs.readFile(path.join(root, 'web/assets/goshen-album/goshen.jpg'))).toString('base64');
  const browser = await chromium.launch({proxy, args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl']});
  try {
    const origin = await gameOrigin(browser), reports = [];
    reports.push(await smallMuted(browser, origin));
    await legacyPhoto(browser, origin, picture);
    await oldPhase(browser, origin, 'older', 'photo', picture);
    await oldPhase(browser, origin, 'young', 'read', picture);
    await twoTabs(browser, origin, picture);
    await fs.writeFile(path.join(out, '사진첩.json'), JSON.stringify(reports, null, 2));
    console.log('휴의 두 장 사진첩 · 320 무음·움직임 줄임, 닫았다 열기, 두 번 누르기, 바꾸기, 예전 저장, 두 창 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
