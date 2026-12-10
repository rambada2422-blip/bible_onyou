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
const shelfKeys = (p, key) => p.evaluate(k => Object.keys(localStorage).filter(name => name.startsWith(k + '.')).sort(), key);

// 예전 판(수첩을 나이별로 나누기 전)을 되살린다. 지금의 campaign.js에서 바꿔 끼우는 기능만 빼면 두 장면은 예전대로 움직인다.
async function oldBuild(context) {
  const source = await fs.readFile(path.join(__dirname, '../../../web/js/campaign.js'), 'utf8');
  const lines = '    shelve: shelve,\n    shelved: shelved,\n';
  assert(source.includes(lines), 'campaign.js에서 shelve를 내보내는 줄을 찾지 못했습니다. 예전 판을 되살리는 자리를 고쳐 주세요');
  const old = source.replace(lines, '');
  await context.route('**/js/campaign.js', route => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: old }));
  return () => context.unroute('**/js/campaign.js');
}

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
    assert.deepEqual(await shelfKeys(p(), RIVER), [], '한 나이만 쓰는 동안에는 저장 모양이 예전과 같다');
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
    // 넣어 둔 수첩은 '<저장 이름>.<나이>'에 있다. 지금 쓰는 나이의 것은 넣어 둔 칸에 남지 않는다.
    assert.deepEqual(await shelfKeys(p(), RIVER), [RIVER + '.middle']);
    assert.deepEqual((await read(p(), RIVER + '.middle')).photo, middleBook.photo);
    // 원정 기록이 없던 예전 기기처럼 수첩만 남아 있어도, 두 나이 모두 첫째 재앙을 마친 것으로 센다.
    const counted = await p().evaluate(() => {
      const ledger = localStorage.getItem('onyou.campaign.v1');
      localStorage.removeItem('onyou.campaign.v1');
      const done = [0, 1, 2].map(age => window.OnyouCampaign.status(age).done.blood === true);
      localStorage.setItem('onyou.campaign.v1', ledger);
      return done;
    });
    assert.deepEqual(counted, [true, true, false], '넣어 둔 수첩의 보상도 세어야 함');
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

/* 예전 저장. 예전 판에서는 8~10세가 넷째 재앙을 마친 뒤 11~13세가 들어오면 한 칸에 두 아이 것이 섞였다
 * (11~13세의 걸음 + 8~10세의 가족 카드). 지금 판으로 열면 저마다 자기 것을 받는다. */
async function oldGoshen(browser, origin) {
  const context = await browser.newContext(tablet);
  await S.watchGoshenFrames(context);
  const d = device(context, origin, '예전넷째');
  const p = () => d.page();
  const steady = book => book && { tier: book.tier, phase: book.run.phase, seen: book.run.seen, misses: book.run.misses };
  try {
    const newBuild = await oldBuild(context);
    await d.openApp();
    assert.equal(await p().evaluate(() => typeof window.OnyouCampaign.shelve), 'undefined');
    await p().evaluate(ledger => localStorage.setItem('onyou.campaign.v1', JSON.stringify(ledger)), sixDone([0, 1, 2]));
    await d.openApp(); await d.openCampaign();
    await d.openMission('flies');
    await S.goshen(p(), 0);
    const youngCard = (await read(p(), GOSHEN)).reward;
    assert.equal(youngCard.tier, 'young');
    await d.openApp(); await d.openCampaign();
    await d.pickAge(1);
    await d.openMission('flies');
    await S.goshen(p(), 1, { stop: true });
    const mixed = await read(p(), GOSHEN);
    assert.equal(mixed.tier, 'middle'); assert.equal(mixed.run.phase, 'carry');
    assert.equal(mixed.reward.tier, 'young', '예전 판의 저장: 11~13세의 걸음과 8~10세의 가족 카드가 한 칸에 있다');
    assert.deepEqual(await shelfKeys(p(), GOSHEN), []);
    d.mark('예전 판으로 저장을 만듦 · 한 칸에 두 아이 것이 섞임');

    await newBuild();
    // 원래 나이(11~13세)로 두 번 연다. 하던 걸음 그대로이고 저장 모양도 바뀌지 않는다.
    for (let time = 1; time <= 2; time++) {
      await d.openApp(); await d.openCampaign();
      await d.openMission('flies');
      await p().waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
      assert.equal(await tierNow(p()), 1);
      const now = await read(p(), GOSHEN);
      assert.deepEqual(steady(now), steady(mixed), time + '번째로 연 예전 저장 · 11~13세의 걸음');
      assert.deepEqual(now.reward, mixed.reward);
      assert.deepEqual(await shelfKeys(p(), GOSHEN), [], '같은 나이로 열기만 하면 저장 모양이 바뀌지 않는다');
    }
    // 8~10세가 들어오면 자기 가족 카드(반죽 그릇 두 장)를 받는다. 새로 시작하지 않는다.
    await d.openApp(); await d.openCampaign();
    await d.pickAge(0);
    await d.openMission('flies');
    await p().getByRole('heading', { name: '두 곳에서 찍은 두 장' }).waitFor({ timeout: 60000 });
    assert.doesNotMatch(await p().locator('#gs-panel').innerText(), /가방끈 두 장/);
    assert.equal(await tierNow(p()), 0);
    const youngBook = await read(p(), GOSHEN);
    assert.equal(youngBook.tier, 'young'); assert.deepEqual(youngBook.reward, youngCard, '8~10세의 가족 카드가 그대로');
    assert.deepEqual(await shelfKeys(p(), GOSHEN), [GOSHEN + '.middle']);
    assert.equal((await read(p(), GOSHEN + '.middle')).reward, null, '11~13세의 수첩에는 다른 아이의 카드가 남지 않는다');
    await d.shot('01-예전저장-8~10세-가족카드');
    // 11~13세가 돌아와 짐을 든 자리에서 이어 끝낸다.
    await d.openApp(); await d.openCampaign();
    await d.pickAge(1);
    await d.openMission('flies');
    await p().waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
    assert.deepEqual(steady(await read(p(), GOSHEN)), steady(mixed), '11~13세가 하던 걸음');
    await S.goshen(p(), 1, { resume: true });
    assert.equal((await read(p(), GOSHEN)).reward.tier, 'middle');
    assert.deepEqual((await read(p(), GOSHEN + '.young')).reward, youngCard);
    d.mark('예전 저장 · 섞여 있던 걸음과 가족 카드를 저마다 자기 것으로 받음');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '예전 넷째 재앙 저장: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

/* 넣어 둘 저장 공간이 모자랄 때: 아무것도 덮지 않는다. 앞 아이의 수첩이 그대로 열린다. */
async function noRoom(browser, origin) {
  const context = await browser.newContext(tablet);
  await S.watchGoshenFrames(context);
  // 'test.full' 표시가 있으면 넣어 두는 칸(…v1.<나이>)에 쓰지 못하게 한다. 가득 찬 저장 공간을 흉내 낸다.
  await context.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      const full = this.getItem('test.full');
      if (full === 'shelf' && /_v1\.(young|middle|older)$/.test(key)) throw new DOMException('가득 참', 'QuotaExceededError');
      // 'main': 넣어 두는 데까지는 되고, 꺼낸 수첩을 펼치는 칸에 쓰다가 막힌다.
      if (full === 'main' && key === 'bo_riverbank_v1') throw new DOMException('가득 참', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  });
  const d = device(context, origin, '자리없음');
  const p = () => d.page();
  try {
    await d.openApp(); await d.openCampaign();
    await p().locator('#campaign-continue').tap();
    await river(p(), 0);
    const youngBook = await read(p(), RIVER);
    await d.openApp();
    await p().evaluate(() => localStorage.setItem('test.full', 'shelf'));
    await d.openCampaign();
    await d.pickAge(1);
    await p().locator('#campaign-continue').tap();
    await p().waitForURL(/mission=riverbank/);
    // 바꿔 끼우지 못했으므로 8~10세의 수첩이 그대로 열린다. 지워지거나 덮인 것이 없다.
    await p().getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor({ timeout: 60000 });
    assert.deepEqual(await read(p(), RIVER), youngBook, '8~10세의 수첩이 그대로여야 함');
    assert.deepEqual(await shelfKeys(p(), RIVER), []);
    assert.equal((await d.status(0)).count, 1);
    d.mark('저장 공간이 모자라면 앞 아이의 수첩을 덮지 않고 그대로 엶');

    // 바꿔 끼우다 도중에 막히면 쓴 것을 되돌린다. 11~13세가 강물만 살핀 뒤, 8~10세가 돌아올 때 펼치는 칸에 쓰지 못하게 한다.
    await d.openApp();
    await p().evaluate(() => localStorage.removeItem('test.full'));
    await d.openCampaign();
    await d.pickAge(1);
    await p().locator('#campaign-continue').tap();
    await river(p(), 1, { only: ['river'] });
    const middleLeft = await read(p(), RIVER);
    assert.deepEqual(await shelfKeys(p(), RIVER), [RIVER + '.young']);
    await d.openApp();
    await p().evaluate(() => localStorage.setItem('test.full', 'main'));
    await d.openCampaign();
    await d.pickAge(0);
    await d.openMission('blood');
    await p().waitForURL(/mission=riverbank/);
    await p().waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
    assert.deepEqual(await read(p(), RIVER), middleLeft, '펼쳐져 있던 11~13세의 수첩이 그대로여야 함');
    assert.deepEqual(await shelfKeys(p(), RIVER), [RIVER + '.young'], '도중에 넣어 둔 것은 되돌려, 같은 수첩이 두 곳에 남지 않는다');
    assert.deepEqual(await read(p(), RIVER + '.young'), youngBook, '넣어 둔 8~10세의 수첩도 그대로여야 함');
    d.mark('바꿔 끼우다 막히면 쓴 것을 되돌림');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '저장 공간 모자람: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

/* 장면 안의 나이 고르기 창을 거쳐도 넣어 둔 수첩이 덮이지 않는다 (별도 검토가 짚은 길). */
// 첫째 재앙: 다른 나이가 들어와 수첩이 넣어진 뒤, 처음 화면의 단추(나이 없이 여는 길)로 들어가 나이를 고른다.
async function riverMenu(browser, origin) {
  const context = await browser.newContext(tablet);
  await S.watchGoshenFrames(context);
  const d = device(context, origin, '첫째재앙-나이창');
  const p = () => d.page();
  try {
    await d.openApp(); await d.openCampaign();
    await p().locator('#campaign-continue').tap();
    await river(p(), 0);
    const youngBook = await read(p(), RIVER);
    // 11~13세가 들어왔다가 시작하지 않고 나간다. 8~10세의 수첩은 넣어 둔 칸에 있다.
    await d.openApp(); await d.openCampaign();
    await d.pickAge(1);
    await p().locator('#campaign-continue').tap();
    await p().waitForURL(/mission=riverbank/);
    await S.button(p(), AGES[1]).waitFor({ timeout: 60000 });
    assert.deepEqual(await shelfKeys(p(), RIVER), [RIVER + '.young']);
    // 처음 화면의 단추로 첫째 재앙을 연다 (주소에 나이가 없다). 세 나이가 보이고, 8~10세를 고른다.
    await d.openApp();
    await S.button(p(), '첫째 재앙 · 강물과 강기슭 탐사').tap();
    await p().waitForURL(/mission=riverbank/);
    for (const age of AGES) await S.button(p(), age).waitFor({ timeout: 60000 });
    await S.button(p(), AGES[0]).tap();
    // 빈 수첩이 아니라 넣어 둔 8~10세의 수첩이 열려야 한다.
    await p().getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor({ timeout: 60000 });
    assert.deepEqual(await read(p(), RIVER), youngBook, '넣어 둔 8~10세의 수첩이 빈 수첩으로 바뀌면 안 됨');
    assert.deepEqual(await shelfKeys(p(), RIVER), []);
    // 다른 나이가 다시 들어왔다 나가도 그대로다.
    await d.openApp(); await d.openCampaign();
    await d.pickAge(2);
    await p().locator('#campaign-continue').tap();
    await p().waitForURL(/mission=riverbank/);
    await S.button(p(), AGES[2]).waitFor({ timeout: 60000 });
    assert.deepEqual(await read(p(), RIVER + '.young'), youngBook);
    await d.openApp(); await d.openCampaign();
    await d.pickAge(0);
    await d.openMission('blood');
    await p().getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor({ timeout: 60000 });
    assert.deepEqual(await read(p(), RIVER), youngBook);
    assert.equal((await d.status(0)).count, 1);
    d.mark('첫째 재앙 · 나이 없이 열어 나이를 골라도 넣어 둔 수첩이 열림');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '첫째 재앙의 나이 고르기 창: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}
// 넷째 재앙: 가족 카드의 '다시 탐사하기'에서 다른 나이를 고른다.
async function goshenMenu(browser, origin) {
  const context = await browser.newContext(tablet);
  await S.watchGoshenFrames(context);
  const d = device(context, origin, '넷째재앙-나이창');
  const p = () => d.page();
  const steady = book => book && { tier: book.tier, phase: book.run.phase, seen: book.run.seen, misses: book.run.misses, reward: book.reward };
  try {
    await d.openApp();
    await p().evaluate(ledger => localStorage.setItem('onyou.campaign.v1', JSON.stringify(ledger)), sixDone([1, 0, 2]));
    await d.openApp(); await d.openCampaign();
    await d.openMission('flies');
    await S.goshen(p(), 1, { stop: true });
    const middleLeft = await read(p(), GOSHEN);
    await d.openApp(); await d.openCampaign();
    await d.pickAge(0);
    await d.openMission('flies');
    await S.goshen(p(), 0);
    const youngCard = (await read(p(), GOSHEN)).reward;
    // 8~10세의 가족 카드에서 '다시 탐사하기'를 눌러 11~13세를 고른다. 11~13세가 하던 걸음이 열려야 한다.
    await S.button(p(), '다시 탐사하기').tap();
    await S.button(p(), AGES[1]).tap();
    await p().waitForFunction(key => JSON.parse(localStorage.getItem(key))?.tier === 'middle', GOSHEN, { timeout: 60000 });
    await p().waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
    assert.deepEqual(steady(await read(p(), GOSHEN)), steady(middleLeft), '11~13세가 하던 걸음이 새 걸음으로 바뀌면 안 됨');
    assert.deepEqual(await shelfKeys(p(), GOSHEN), [GOSHEN + '.young']);
    assert.deepEqual((await read(p(), GOSHEN + '.young')).reward, youngCard, '8~10세의 가족 카드는 그 아이의 수첩에 남는다');
    assert.equal(await tierNow(p()), 1);
    await S.goshen(p(), 1, { resume: true });
    assert.equal((await read(p(), GOSHEN)).reward.tier, 'middle');
    // 같은 나이로 '다시 탐사하기'는 예전처럼 그 자리에서 새 걸음을 시작한다. 가족 카드는 남는다.
    await S.button(p(), '다시 탐사하기').tap();
    await S.button(p(), AGES[1]).tap();
    await p().waitForFunction(key => JSON.parse(localStorage.getItem(key))?.run?.phase === 'scout', GOSHEN);
    assert.equal((await read(p(), GOSHEN)).reward.tier, 'middle');
    await d.openApp(); await d.openCampaign();
    await d.pickAge(0);
    await d.openMission('flies');
    await p().getByRole('heading', { name: '두 곳에서 찍은 두 장' }).waitFor({ timeout: 60000 });
    assert.deepEqual((await read(p(), GOSHEN)).reward, youngCard);
    d.mark('넷째 재앙 · 다시 탐사하기에서 다른 나이를 골라도 그 나이의 수첩이 열림');
    assert.deepEqual(d.errors, []);
  } catch (error) {
    await d.shot('실패').catch(() => {});
    error.message = '넷째 재앙의 나이 고르기 창: ' + error.message + '\n지나온 길: ' + d.log.join(' → ');
    throw error;
  } finally { await context.close(); }
}

if (require.main === module) (async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const origin = await gameOrigin(browser);
    const only = process.env.AGE_SAVES;
    const parts = { first: firstPlague, fourth: fourthPlague, menu1: riverMenu, menu4: goshenMenu, old: oldGoshen, full: noRoom };
    for (const [name, part] of Object.entries(parts)) if (!only || only === name) await part(browser, origin);
    console.log('나이별 저장 · 첫째·넷째 재앙의 수첩, 장면 안의 나이 고르기, 예전 저장, 저장 공간이 모자랄 때 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
