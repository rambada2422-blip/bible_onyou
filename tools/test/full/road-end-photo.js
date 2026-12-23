/* 원정을 마친 뒤 다시 열 때 내 사진 (GPT 최종 품질 검증 P2-5, 12-17).
 * 원정 화면의 '수첩에 남은 사진 보기' 단추에 연구실에 건넨 사진을 작게 보여 준다.
 *   1. 390×844 · 11~13세: 마친 원정 기록(건넨 사진 '멀리 선 백성')을 열면 단추 안에 사진이 보이고, 누르면 열리는 사진과 같은 구도다.
 *      화면 읽기 이름은 예전 그대로 '수첩에 남은 사진 보기' 하나다. 단추를 세 번 오가도 조각 10/10·여정 5/5와 저장이 그대로다.
 *      앱을 다시 열어도 같은 구도다.
 *   2. 320×568 · 8~10세 · '산 앞에 친 장막': 사진과 글이 단추 안에 들어가고 잘리지 않는다.
 *   3. 사진이 없는 예전 기록: 단추는 글만 있고, 누르면 예전처럼 사진 없이 기록이 열린다.
 * 실제로 시내산에서 찍고 건넨 사진의 같은 확인은 road-return.js가 한다 (건넨 뒤 다시 연 원정 화면). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/road-end-photo');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const LEGS = ['sea', 'desert', 'sinai', 'tent', 'lab'];
fs.mkdirSync(out, { recursive: true });

// 열 재앙과 후반 원정 다섯 구간을 마친 기록. photo가 없으면 사진 기능 전의 예전 기록이다.
async function finished(p, origin, age, photo) {
  await p.goto(origin + '/index.html');
  await p.evaluate(({ ids, legs, age, photo }) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    const legDone = {}; legs.forEach(id => { legDone[id] = true; });
    const marks = {
      sea: { route: 'shelf', light: true, traveler: true, back: 0, slips: 0 },
      desert: { turns: 14, waits: 2, sun: 6, water: 2, rests: 0, tired: false } };
    if (photo) marks.photo = photo;
    const slot = { done, note: {}, at: 'passover', departed: true, road: { done: legDone, note: {}, marks } };
    localStorage.clear();
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: age, sound: false, slots: { [age]: slot } }));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: tier.id, char: tier.char, done: {}, cards: [], notes: {}, routed: false }));
  }, { ids: TEN, legs: LEGS, age, photo });
}

async function openCampaign(p, origin) {
  await p.goto(origin + '/index.html');
  await p.locator('#title-more').waitFor({ state: 'attached' });
  if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
  assert.equal((await p.locator('#campaign-open').innerText()).trim(), '출애굽 원정 · 탐험 기록');
  await p.locator('#campaign-open').tap();
  await p.locator('#road-album').waitFor();
  assert.equal(await p.locator('#road-continue').count(), 0, '마친 원정에는 이어 할 구간이 없다');
}

// 단추 속 사진과 글이 단추 안에 있고 잘리지 않는지, 화면 읽기 이름이 하나인지.
async function albumButton(p) {
  return p.locator('#road-album').evaluate(button => {
    const box = el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const crop = button.querySelector('.sf-crop'), word = button.querySelector('span:not(.sf-crop)');
    return {
      crop: crop ? { box: box(crop), hidden: crop.getAttribute('aria-hidden'), role: crop.getAttribute('role'), bg: getComputedStyle(crop).backgroundImage } : null,
      word: word ? { box: box(word), text: word.textContent, clipped: word.scrollWidth > word.clientWidth + 1 } : null,
      button: box(button), text: button.innerText.trim(), scene: button.dataset.scene || null, xy: button.dataset.xy || null,
      overflow: button.scrollWidth > button.clientWidth + 1, view: { w: innerWidth, h: innerHeight }
    };
  });
}
const within = (a, b) => a.l >= b.l - 0.5 && a.t >= b.t - 2 && a.r <= b.r + 0.5 && a.b <= b.b + 2;

async function rewards(p) {
  return {
    road: (await p.locator('#road-end #road-reward').innerText()).trim(),
    parts: (await p.locator('#campaign-rewards').innerText()).trim()
  };
}

async function withPhoto(browser, origin, plan) {
  const context = await browser.newContext({ viewport: plan.viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errors = [];
  const p = await context.newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', e => errors.push(e.message));
  const shot = name => p.screenshot({ path: path.join(out, plan.name + '-' + name + '.jpg'), quality: 82 });
  try {
    await finished(p, origin, plan.age, plan.photo);
    await openCampaign(p, origin);
    const first = await albumButton(p);
    assert(first.crop, plan.name + ': 단추 안에 건넨 사진이 있다');
    assert.notEqual(first.crop.bg, 'none', '사진 그림이 실제로 그려진다');
    assert.equal(first.crop.hidden, 'true', '사진은 꾸밈이라 화면 읽기에서 빠진다');
    assert.equal(first.crop.role, null);
    assert.equal(first.scene, plan.photo.scene);
    assert.equal(first.xy, plan.photo.xy.join(','));
    assert.equal(first.text, '수첩에 남은 사진 보기');
    assert.equal(await R.button(p, '수첩에 남은 사진 보기').count(), 1, '화면 읽기 이름은 예전 그대로다');
    assert(first.crop.box.w >= 60 && first.crop.box.h >= 30, '사진이 알아볼 만한 크기다 ' + JSON.stringify(first.crop.box));
    assert(within(first.crop.box, first.button), '사진이 단추 안에 있다 ' + JSON.stringify([first.crop.box, first.button]));
    assert(first.word && within(first.word.box, first.button) && !first.word.clipped, '글이 단추 안에서 잘리지 않는다 ' + JSON.stringify(first.word));
    assert(!first.overflow, '단추 안의 것이 넘치지 않는다');
    assert(first.button.r <= first.view.w + 0.5 && first.button.l >= -0.5, '단추가 화면 안이다');
    assert(first.button.h >= 44, '단추를 누를 수 있는 높이다 ' + first.button.h);
    const thumb = await R.cropOf(p.locator('#road-album'));
    await shot('원정-화면');
    // 누르면 같은 구도의 사진이 열린다. 세 번 오가도 기록과 저장이 바뀌지 않는다.
    const before = await p.evaluate(() => localStorage.getItem('onyou.campaign.v1'));
    for (let i = 0; i < 3; i++) {
      await p.locator('#road-album').tap();
      await p.locator('#road-end').waitFor();
      assert.equal(await R.cropOf(p.locator('#road-photo')), thumb, '단추의 사진과 열린 사진이 같은 구도다');
      assert.equal(await p.locator('#road-photo').getAttribute('data-xy'), plan.photo.xy.join(','));
      assert.deepEqual(await rewards(p), { road: '후반 원정 · 여정 기록 5/5', parts: '타임머신 부속 조각 10/10 · 도감 기록 10/10' });
      if (!i) await shot('수첩에-남은-사진');
      await R.button(p, '원정 화면으로').tap();
      await p.locator('#road-album').waitFor();
      assert.equal(await R.cropOf(p.locator('#road-album')), thumb);
    }
    assert.equal(await p.evaluate(() => localStorage.getItem('onyou.campaign.v1')), before, '오가기만 해서는 원정 기록이 바뀌지 않는다');
    // 앱을 다시 열어도 같은 구도다.
    await openCampaign(p, origin);
    assert.equal(await R.cropOf(p.locator('#road-album')), thumb, '다시 열어도 같은 사진');
    assert.equal((await albumButton(p)).xy, plan.photo.xy.join(','));
    assert.deepEqual(errors, []);
    return plan.name + ' ' + first.crop.box.w.toFixed(0) + '×' + first.crop.box.h.toFixed(0) + ' 사진 · 단추 높이 ' + first.button.h.toFixed(0);
  } catch (error) {
    await shot('실패').catch(() => {});
    error.message = plan.name + ': ' + error.message;
    throw error;
  } finally { await context.close(); }
}

async function oldSave(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errors = [];
  const p = await context.newPage();
  p.setDefaultTimeout(20000);
  p.on('pageerror', e => errors.push(e.message));
  try {
    await finished(p, origin, 1, null);
    await openCampaign(p, origin);
    const b = await albumButton(p);
    assert.equal(b.crop, null, '사진 없는 예전 기록은 그림 없이 글만');
    assert.equal(b.text, '수첩에 남은 사진 보기');
    assert.equal(b.scene, null);
    assert.equal(await p.locator('#road-album.road-album-photo').count(), 0);
    const before = await p.evaluate(() => localStorage.getItem('onyou.campaign.v1'));
    await p.locator('#road-album').tap();
    await p.locator('#road-end').waitFor();
    assert.equal(await p.locator('#road-photo').count(), 0, '예전처럼 사진 칸 없이 열린다');
    assert.deepEqual(await rewards(p), { road: '후반 원정 · 여정 기록 5/5', parts: '타임머신 부속 조각 10/10 · 도감 기록 10/10' });
    await p.screenshot({ path: path.join(out, '예전기록-수첩.jpg'), quality: 82 });
    await R.button(p, '원정 화면으로').tap();
    await p.locator('#road-album').waitFor();
    assert.equal(await p.evaluate(() => localStorage.getItem('onyou.campaign.v1')), before);
    assert.deepEqual(errors, []);
    return '예전 기록: 글만 · 사진 칸 없이 열림';
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    const lines = [];
    lines.push(await withPhoto(browser, origin, { name: '390-멀리선백성', age: 1, viewport: { width: 390, height: 844 }, photo: { scene: 'witness', xy: [84, 69] } }));
    lines.push(await withPhoto(browser, origin, { name: '320-산앞장막', age: 0, viewport: { width: 320, height: 568 }, photo: { scene: 'arrival', xy: [14, 62] } }));
    lines.push(await oldSave(browser, origin));
    console.log(lines.join('\n'));
    console.log('원정을 마친 뒤 다시 열 때 내 사진 · 3건 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error('FAIL', error); process.exitCode = 1; });
