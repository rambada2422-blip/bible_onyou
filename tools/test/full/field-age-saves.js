// 한 태블릿을 여러 나이가 번갈아 쓸 때: 첫째 재앙(강기슭)과 넷째 재앙(고센 담길)의 수첩이 나이마다 따로 남는다.
// 두 장면의 저장은 한 칸뿐이었다. 다른 나이가 들어오면 앞 아이의 수첩이 열리거나(첫째), 하던 걸음이 덮였다(넷째).
// 나이는 원정 화면의 '나이 바꾸기' 단추로 바꾸고, 검사하는 발견은 모두 화면에서 손가락으로 찾는다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const S = require('../campaign/scenes');
const { joystick, walkTo } = require('../mobile-stick');
const { device, sixDone, tablet, AGES } = require('./palace-age-saves');

const out = path.resolve(process.argv[2] || 'dist/check/field-age-saves');
const NAMES = ['young', 'middle', 'older'];
const RIVER = 'bo_riverbank_v1', GOSHEN = 'bo_goshen_v1';
const read = (p, key) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const tierNow = p => p.evaluate(() => window.OnyouCampaign.tier());

/* 첫째 재앙의 손가락 조작. menu: 처음 들어와 나이를 고른다. only: 이 곳들만 살피고 멈춘다. */
async function river(p, age, { menu = true, only = null } = {}) {
  await p.waitForURL(/mission=riverbank/);
  if (menu) await S.button(p, AGES[age]).tap();
  await p.waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
  const stick = await joystick(p);
  try {
    const go = place => {
      const [x, z] = { river: [-4, .5], bank: [4, .5], potter: [0, -1.3] }[place];
      return walkTo(p, stick, x, z, .4, place);
    };
    const seen = (await read(p, RIVER))?.seen || [];
    for (const place of only || ['river', 'bank']) {
      if (seen.includes(place)) continue;
      await go(place);
      await S.button(p, place === 'river' ? '강물 바라보기' : '파낸 땅 살피기').tap();
      await S.button(p, '다시 걷기').tap();
      await p.waitForFunction(([key, name]) => JSON.parse(localStorage.getItem(key))?.seen?.includes(name), [RIVER, place]);
    }
    if (only) return;
    if (age === 1) {
      await go('potter'); await S.button(p, '토기장이의 손짓 보기').tap();
      await S.button(p, '손짓을 따라가기').tap();
    }
    await go('bank'); await S.button(p, '강기슭 사진 찍기').tap();
    const shot = (await read(p, RIVER)).photo;
    if (age === 0) {
      const photo = S.button(p, '내 사진에서 사람들이 판 땅 짚기');
      const x = shot.outline.reduce((s, v) => s + v[0], 0) / shot.outline.length;
      const y = shot.outline.reduce((s, v) => s + v[1], 0) / shot.outline.length;
      const r = await photo.boundingBox(); await photo.tap({ position: { x: r.width * x, y: r.height * y } });
    } else {
      await S.button(p, '출 ' + (age === 1 ? '7:17' : '7:21') + ' 읽기').tap();
      await S.button(p, '이 말씀을 사진에 연결').tap(); await S.button(p, '사진과 말씀으로').tap();
      for (const ref of age === 1 ? ['7:24', '7:21'] : ['7:17']) {
        await S.button(p, '출 ' + ref + ' 읽기').tap(); await S.button(p, '이 말씀을 사진에 연결').tap();
      }
    }
    await p.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
  } finally { await stick.dispose(); }
}

/* 첫째 재앙: 8~10세가 마친 기기에서 11~13세가 자기 나이로 처음부터 한다. 돌아온 8~10세의 사진과 보상은 그대로다. */
async function firstPlague(browser, origin) {
  const context = await browser.newContext(tablet);
  await S.watchGoshenFrames(context);
  const d = device(context, origin, '첫째재앙');
  const p = () => d.page();
  try {
    // 새 기기. 8~10세가 첫째 재앙에서 나이를 고르고 끝까지 한다.
    await d.openApp(); await d.openCampaign();
    await p().locator('#campaign-continue').tap();
    await river(p(), 0);
    const youngBook = await read(p(), RIVER);
    assert.equal(youngBook.tier, 'young'); assert(youngBook.reward && youngBook.photo, '8~10세의 사진과 보상');
    assert.equal((await d.status(0)).count, 1);
    d.mark('8~10세 · 첫째 재앙을 마침 (수첩 ' + Math.round(JSON.stringify(youngBook).length / 1024) + 'KB)');

    // 11~13세로 바꾸고 첫째 재앙을 연다. 이 아이의 새 수첩이 열려야 한다.
    await d.openApp(); await d.openCampaign();
    await d.pickAge(1);
    assert.equal((await p().locator('#campaign-continue').innerText()).trim(), '탐험 시작 · 첫째 재앙 · 강물과 강기슭');
    await p().locator('#campaign-continue').tap();
    await p().waitForURL(/mission=riverbank/);
    await p().waitForFunction(() => window.RiverMission && document.querySelector('#gs-panel:not([hidden]) button'), null, { timeout: 60000 });
    assert.equal(await p().getByRole('heading', { name: '강기슭에 남긴 한 장' }).count(), 0, '다른 아이의 가족 카드가 열리면 안 됨');
    assert.equal(await tierNow(p()), 1, '원정의 나이가 앞 아이의 것으로 되돌아가면 안 됨');
    await d.shot('01-11~13세-첫째재앙-처음');
    // 강물만 살피고 앱을 닫는다.
    await river(p(), 1, { only: ['river'] });
    const middleLeft = await read(p(), RIVER);
    assert.equal(middleLeft.tier, 'middle'); assert.deepEqual(middleLeft.seen, ['river']);
    assert.equal((await d.status(1)).count, 0);
    d.mark('11~13세 · 자기 수첩으로 강물만 살피고 멈춤');

    // 8~10세가 돌아와 다시 본다. 사진과 보상이 그대로다.
    await d.openApp(); await d.openCampaign();
    assert.match(await p().locator('#campaign-note').innerText(), /^하던 일 · \S/, '11~13세의 하던 일 한 줄');
    await d.pickAge(0);
    await d.openMission('blood');
    await p().getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor({ timeout: 60000 });
    assert.equal(await tierNow(p()), 0);
    assert.deepEqual(await read(p(), RIVER), youngBook, '8~10세의 수첩(사진·보상)이 그대로여야 함');
    await d.shot('02-8~10세-돌아옴-가족카드');
    assert.equal((await d.status(0)).count, 1); assert.equal((await d.status(1)).count, 0);

    // 11~13세가 돌아와 멈춘 곳에서 이어 끝낸다.
    await d.openApp(); await d.openCampaign();
    await d.pickAge(1);
    await p().locator('#campaign-continue').tap();
    await p().waitForURL(/mission=riverbank/);
    await p().waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
    assert.deepEqual((await read(p(), RIVER)).seen, ['river'], '11~13세가 살핀 곳이 남아 있어야 함');
    await river(p(), 1, { menu: false });
    const middleBook = await read(p(), RIVER);
    assert.equal(middleBook.tier, 'middle'); assert(middleBook.reward);
    assert.equal((await d.status(1)).count, 1); assert.equal((await d.status(0)).count, 1);
    assert.notEqual(middleBook.photo.image, youngBook.photo.image, '저마다 자기가 찍은 사진');

    // 한 번 더 오가도 그대로다. 14~19세는 아직 아무것도 없다.
    await d.openApp(); await d.openCampaign();
    await d.pickAge(0);
    await d.openMission('blood');
    await p().getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor({ timeout: 60000 });
    assert.deepEqual(await read(p(), RIVER), youngBook);
    assert.equal((await d.status(2)).count, 0);
    d.mark('첫째 재앙 · 두 나이가 저마다 자기 수첩으로 마치고, 오가도 그대로');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '첫째 재앙: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

/* 넷째 재앙: 8~10세가 짐을 든 채 멈춘 뒤 11~13세가 끝까지 해도, 8~10세는 멈춘 자리에서 이어 한다. */
async function fourthPlague(browser, origin) {
  const context = await browser.newContext(tablet);
  await S.watchGoshenFrames(context);
  const d = device(context, origin, '넷째재앙');
  const p = () => d.page();
  // 걸은 시간처럼 화면을 열 때마다 달라지는 값은 빼고 견준다.
  const steady = book => book && { tier: book.tier, phase: book.run.phase, seen: book.run.seen, misses: book.run.misses, reward: book.reward };
  try {
    await d.openApp();
    // 앞선 여섯 재앙까지 마친 원정 기록만 둔다. 넷째 재앙의 수첩은 없다 (저마다 화면에서 새로 한다).
    await p().evaluate(ledger => localStorage.setItem('onyou.campaign.v1', JSON.stringify(ledger)), sixDone([0, 1, 2]));
    await d.openApp(); await d.openCampaign();

    await d.openMission('flies');
    await S.goshen(p(), 0, { stop: true });
    const youngLeft = await read(p(), GOSHEN);
    assert.equal(youngLeft.tier, 'young'); assert.equal(youngLeft.run.phase, 'carry');
    d.mark('8~10세 · 짐을 든 채 멈춤');

    await d.openApp(); await d.openCampaign();
    await d.pickAge(1);
    await d.openMission('flies');
    await S.goshen(p(), 1);
    const middleBook = await read(p(), GOSHEN);
    assert.equal(middleBook.tier, 'middle'); assert.equal(middleBook.reward.tier, 'middle');
    d.mark('11~13세 · 넷째 재앙을 마침 (수첩 ' + Math.round(JSON.stringify(middleBook).length / 1024) + 'KB)');

    // 8~10세가 돌아온다. 짐을 든 자리 그대로여야 한다.
    await d.openApp(); await d.openCampaign();
    await d.pickAge(0);
    await d.openMission('flies');
    await p().waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
    assert.equal(await tierNow(p()), 0);
    assert.deepEqual(steady(await read(p(), GOSHEN)), steady(youngLeft), '8~10세가 하던 걸음이 덮이면 안 됨');
    await d.shot('01-8~10세-돌아옴-짐든자리');
    await S.goshen(p(), 0, { resume: true });
    const youngBook = await read(p(), GOSHEN);
    assert.equal(youngBook.reward.tier, 'young');

    // 11~13세가 돌아오면 그 아이의 가족 카드가 열린다.
    await d.openApp(); await d.openCampaign();
    await d.pickAge(1);
    await d.openMission('flies');
    await p().getByRole('heading', { name: '두 곳에서 찍은 두 장' }).waitFor({ timeout: 60000 });
    assert.match(await p().locator('#gs-panel').innerText(), /가방끈 두 장/, '11~13세가 찍은 가방끈 두 장');
    assert.equal(await tierNow(p()), 1);
    assert.deepEqual(steady(await read(p(), GOSHEN)), steady(middleBook), '11~13세의 가족 카드가 그대로여야 함');
    await d.openApp(); await d.openCampaign();
    await d.pickAge(0);
    await d.openMission('flies');
    await p().getByRole('heading', { name: '두 곳에서 찍은 두 장' }).waitFor({ timeout: 60000 });
    assert.doesNotMatch(await p().locator('#gs-panel').innerText(), /가방끈 두 장/, '8~10세는 반죽 그릇을 찍었다');
    assert.equal(await tierNow(p()), 0);
    assert.deepEqual(steady(await read(p(), GOSHEN)), steady(youngBook));
    d.mark('넷째 재앙 · 두 나이가 저마다 하던 자리에서 잇고, 가족 카드도 따로');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '넷째 재앙: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

if (require.main === module) (async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    const only = process.env.AGE_SAVES;
    const parts = { first: firstPlague, fourth: fourthPlague };
    for (const [name, part] of Object.entries(parts)) if (!only || only === name) await part(browser, origin);
    console.log('나이별 저장 · 첫째 재앙과 넷째 재앙의 수첩 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
