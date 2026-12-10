// 동시10-07 · 8~10세 검증 고칠 곳 4·8·17: 2D 시간표의 첫 행동, 잠긴 칸, 8~10세 일지의 빈 자리.
// 통과 기준 (GPT 수정안 검토 docs/인계/검증21_수정안검토_GPT.md 4·8·17행):
//  4  새 8~10세가 첫 탐험을 한 번에 찾는다. 어른은 구성 안내에서 감수용 미리보기를 찾는다.
//  8  열린 칸은 같은 게임 안의 해당 장면으로 간다. 잠긴 칸은 기록을 그대로 두고 시간표로 돌아온다.
//     아이 화면에 감수 업무 문구나 동작 없는 출발 단추가 남지 않는다.
//  17 나이를 바꿔도 기존 기록을 덮지 않는다. 첫 장을 마친 8~10세가 얻은 카드와 다음 빈 칸을 구분한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/hub-timeline2d');
const KEY = 'bo_demo_v1';
const PREVIEW = '열 가지 재앙과 유월절 · 감수용 미리보기';
const CARD_EX00 = { ref: '출 2:24', title: '언약을 기억하심', scene: '애굽의 종살이와 부르짖음', bonus: false };
// 8~10세(원정의 나이 0)가 열 재앙 열 가지를 다 마치고 떠나는 길까지 간 원정 저장.
const PLAGUES = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const DEPARTED = { v: 1, tier: 0, sound: false, slots: { 0: { done: Object.fromEntries(PLAGUES.map((id) => [id, true])), note: {}, at: null, departed: true } } };

async function check(browser, origin, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const url = origin + '/index.html';
  const size = width + 'x' + height;
  const button = (name) => page.getByRole('button', { name, exact: true });
  const shot = (name) => page.screenshot({ path: path.join(out, size + '-' + name + '.png') });
  const saved = () => page.evaluate((k) => localStorage.getItem(k), KEY);
  const screenText = () => page.locator('#app > .screen').innerText();
  // 아이가 보는 화면에는 감수 업무 문구가 없어야 한다.
  async function noReviewWords(where) {
    const text = await screenText();
    const found = text.match(/[^\n]{0,30}감수[^\n]{0,30}/);
    assert.equal(found, null, where + '에 감수 업무 문구가 남아 있습니다: ' + (found && found[0]));
    assert.equal(await button(PREVIEW).count(), 0, where + '에 감수용 미리보기 입구가 남아 있습니다.');
  }
  // camp: 열 재앙 원정의 저장 (campaign.js의 onyou.campaign.v1). 없으면 원정은 새것이다.
  async function seed(data, camp) {
    await page.goto(url);
    await page.evaluate(([k, v, c]) => {
      localStorage.clear(); localStorage.setItem(k, JSON.stringify(v));
      if (c) localStorage.setItem('onyou.campaign.v1', JSON.stringify(c));
    }, [KEY, data, camp || null]);
    // 하던 장면이 있으면 '이어서 탐험하기'는 그 장면으로 가므로, 시간표 주소(#home)로 바로 연다.
    await page.goto(url + '#home');
    await page.locator('.hub').waitFor();
    await page.evaluate(() => document.fonts.ready);
  }
  const base = (more) => Object.assign({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: {}, routed: false }, more);
  async function openJournal() {
    await page.locator('.hub-actions button').filter({ hasText: '일지' }).click();
    await page.locator('.page-head h2').filter({ hasText: '탐험 일지' }).waitFor();
  }
  async function nextText() { return (await page.locator('#hub-next').innerText()).replace(/\s*\n\s*/g, ' / '); }

  try {
    // ── 4 · 새 8~10세: 처음 화면 → 단계 고르기 → 시간표의 첫 행동 ──
    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await noReviewWords('처음 화면');
    await button('탐험 시작').click();
    await page.locator('.tier').first().click();
    await button('출발 준비 완료').click();
    await page.locator('.hub').waitFor();
    await noReviewWords('8~10세 시간표');
    const next = page.locator('#hub-next');
    assert.equal(await next.count(), 1, '시간표에 다음 탐험 단추가 하나 있어야 합니다.');
    const firstButton = await page.locator('.hub-body button:visible').first().getAttribute('id');
    assert.equal(firstButton, 'hub-next', '시간표 본문의 첫 단추가 다음 탐험이어야 합니다.');
    const box = await next.boundingBox();
    assert(box.y >= 0 && box.y + box.height <= height, '다음 탐험 단추가 첫 화면 안에 다 보여야 합니다: ' + JSON.stringify(box));
    assert(box.height >= 44);
    assert.equal(await nextText(), '다음 탐험 / 애굽의 종살이와 부르짖음 / 출 1:8-14, 2:23-25 / 출발');
    // 시간표의 노란 큰 단추는 다음 탐험 하나뿐이다 (다른 탐험은 테두리 단추).
    const yellow = await page.locator('.hub-body button:visible').evaluateAll((list) => list.filter((b) => {
      const c = getComputedStyle(b).backgroundColor;
      return c === 'rgb(233, 180, 76)' && b.getBoundingClientRect().height >= 48;
    }).map((b) => b.id || b.textContent.trim()));
    assert.deepEqual(yellow, ['hub-next'], '노란 큰 단추가 다음 탐험 하나여야 합니다: ' + yellow.join(', '));
    // 지금 걸어 들어갈 장면이 링으로 표시된다.
    assert.equal(await page.locator('.node.next').getAttribute('data-node'), 'EX-00');
    if (width === 390) await shot('01-새8-10세-시간표');

    // ── 8 · 모든 칸이 처음부터 보이고, 잠긴 칸을 누르면 준비 상태와 지금 갈 수 있는 곳 ──
    const timeline = await page.evaluate(() => BO.content.timeline);
    assert.equal(await page.locator('#journey-list li:visible').count(), timeline.length, '잠긴 칸도 처음부터 보여야 합니다.');
    assert.equal(await page.locator('#journey-list button').count(), timeline.length, '모든 칸이 눌려야 합니다 (동작 없는 칸이 없게).');
    assert.equal(await page.locator('#journey-list .node.play').count(), timeline.filter((n) => n.playable).length);
    const before = await saved();
    const lockedCase = { 'EX-02': '지금 갈 수 있는 곳: 애굽의 종살이와 부르짖음', 'EX-07': '열 재앙 원정으로 가기', 'EX-11': '홍해 바닷가로 가기' };
    for (const [id, go] of Object.entries(lockedCase)) {
      const cell = page.locator('[data-node="' + id + '"]');
      const scene = timeline.find((n) => n.id === id);
      await cell.click();
      const dialog = page.getByRole('dialog', { name: scene.title });
      await dialog.waitFor();
      assert(await dialog.evaluate((d) => d.open && d.matches(':modal')), id + ' 안내가 화면을 막는 창이어야 합니다.');
      const words = await dialog.innerText();
      assert(words.includes(scene.ref), id + ' 안내에 장절이 있어야 합니다.');
      assert(!/감수|곧 열려요/.test(words), id + ' 안내에 감수 문구나 약속이 있으면 안 됩니다: ' + words);
      assert.equal(await dialog.getByRole('button', { name: go, exact: true }).count(), 1, id + ' 안내에 지금 갈 수 있는 곳 단추가 있어야 합니다.');
      const d = await dialog.boundingBox();
      assert(d.x >= 0 && d.y >= 0 && d.x + d.width <= width && d.y + d.height <= height, id + ' 안내가 화면 안에 들어와야 합니다.');
      if (id === 'EX-02' && width === 390) await shot('02-잠긴칸-안내');
      if (id === 'EX-07') await page.keyboard.press('Escape');
      else await dialog.getByRole('button', { name: '시간표로 돌아가기', exact: true }).click();
      await dialog.waitFor({ state: 'detached' });
      assert(await cell.evaluate((b) => b === document.activeElement), id + ' 칸으로 초점이 돌아와야 합니다.');
      assert.equal(await saved(), before, id + ' 칸을 열고 닫았더니 기록이 바뀌었습니다.');
      assert(await page.locator('.hub').isVisible());
    }
    // 같은 때의 일을 따라가는 다른 탐험으로 실제로 간다.
    await page.locator('[data-node="EX-07"]').click();
    await button('열 재앙 원정으로 가기').click();
    await page.locator('#campaign-list').waitFor();
    assert.equal(await saved(), before, '원정 화면을 연 것만으로 기록이 바뀌면 안 됩니다.');
    await button('처음 화면').click();
    await button('이어서 탐험하기').click();
    await page.locator('.hub').waitFor();

    // ── 4 · 어른의 길: 구성 안내에서 감수용 미리보기를 찾는다 (시간표와 처음 화면 두 곳에서) ──
    await page.locator('.hub-links').getByRole('button', { name: '구성 안내', exact: true }).click();
    await button(PREVIEW).waitFor();
    if (width === 390) { await button(PREVIEW).scrollIntoViewIfNeeded(); await shot('03-구성안내-감수용미리보기'); }
    await button(PREVIEW).click();
    await page.locator('.po-body h3').waitFor();
    assert.match(await page.locator('.po-body h3').innerText(), /^1번째 재앙 · /, '어른 입구가 기존 감수용 미리보기의 처음을 열어야 합니다.');
    await button('← 구성 안내').click();
    await button(PREVIEW).waitFor();
    await page.locator('.page-head .iconbtn').click();
    await page.locator('.hub').waitFor();
    await page.goto(url);
    await button('구성 안내 (선생님·부모님용)').click();
    await button(PREVIEW).waitFor();

    // ── 8 · 열린 칸과 다음 탐험은 같은 게임 안의 그 장면으로 간다 ──
    await page.goto(url);
    await button('이어서 탐험하기').click();
    await page.locator('[data-node="EX-02"]').click();
    await button('지금 갈 수 있는 곳: 애굽의 종살이와 부르짖음').click();
    await page.locator('.screen.scene').waitFor({ timeout: 15000 });
    assert.equal(await page.evaluate(() => BO.app2d.state.journey && BO.app2d.state.journey.id), 'EX-00');
    await seed(base({}));
    await page.locator('#hub-next').click();
    await page.locator('.screen.scene').waitFor({ timeout: 15000 });
    assert.equal(await page.evaluate(() => BO.app2d.state.journey && BO.app2d.state.journey.id), 'EX-00', '다음 탐험은 애굽의 종살이 장면으로 가야 합니다.');
    await seed(base({}));
    await page.locator('#journey-list .node.play').filter({ hasText: '구름 기둥과 불 기둥' }).click();
    await page.locator('.screen.scene').waitFor({ timeout: 15000 });
    assert.equal(await page.evaluate(() => BO.app2d.state.journey && BO.app2d.state.journey.id), 'EX-09');

    // 하던 장면이 있으면 그 장면이 먼저다. 마친 장면 뒤에는 시간표 순서의 다음 곳.
    await seed(base({ journey: { id: 'EX-09', tier: 't1', step: 'beat-0' } }));
    assert.equal(await nextText(), '하던 탐험 / 구름 기둥과 불 기둥 / 출 13:17-22 / 이어서 탐험하기');
    await seed(base({ done: { 'EX-00': true }, cards: [CARD_EX00] }));
    assert.equal(await nextText(), '다음 탐험 / 불붙은 떨기나무와 부르심 / 출 3:1-12 / 출발');
    if (width === 390) await shot('04-첫장뒤-시간표');
    // 성경의 차례대로 권한다 (대표 결정 2026-12-10): 떨기나무(출 3장) 다음은 열 재앙 원정(7:14–12:42),
    // 떠나는 길까지 간 뒤에 구름 기둥(13:17-22), 그다음 출애굽 원정(14장~).
    await seed(base({ done: { 'EX-00': true, 'EX-01': true }, routed: true }));
    assert.match(await nextText(), /^다음 탐험 · 열 재앙 원정 \/ 첫째 재앙 · 강물과 강기슭 \/ 출 7:14–25 \/ 출발$/, '떨기나무 다음은 열 재앙 원정이어야 합니다.');
    assert.equal(await page.locator('.node.next').getAttribute('data-node'), 'EX-06');
    await openJournal();
    assert.equal(await page.locator('.vslot.next').count(), 0, '다음 탐험이 원정이면 일지의 빈자리에 다음 표시를 붙이지 않아야 합니다 (시간표와 일지가 다른 곳을 가리키지 않게).');
    assert.equal(await page.locator('.vslot[data-scene="EX-09"] b').innerText(), '아직 빈자리');
    await seed(base({ done: { 'EX-00': true, 'EX-01': true }, routed: true }), DEPARTED);
    assert.equal(await nextText(), '다음 탐험 / 구름 기둥과 불 기둥 / 출 13:17-22 / 출발', '원정에서 떠난 뒤에는 구름 기둥이어야 합니다.');
    assert.equal(await page.locator('.node.next').getAttribute('data-node'), 'EX-09');
    await openJournal();
    assert.equal(await page.locator('.vslot.next').getAttribute('data-scene'), 'EX-09', '일지의 다음 빈자리가 시간표의 다음 탐험과 같아야 합니다.');
    await seed(base({ done: { 'EX-00': true, 'EX-01': true, 'EX-09': true }, routed: true }), DEPARTED);
    assert.match(await nextText(), /^다음 탐험 · 출애굽 원정 \/ .+ \/ 출 14:1–15:21 \/ 출발$/, '구름 기둥 다음은 출애굽 원정의 홍해 구간이어야 합니다.');
    assert.equal(await page.locator('.node.next').count(), 0, '원정의 구간에는 시간표 칸 표시를 붙이지 않습니다.');
    // 구름 기둥을 먼저 걸어 본 아이도, 원정을 떠나지 않았으면 다음은 열 재앙 원정이다.
    await seed(base({ done: { 'EX-00': true, 'EX-01': true, 'EX-09': true }, routed: true }));
    assert.match(await nextText(), /^다음 탐험 · 열 재앙 원정 \/ 첫째 재앙 · 강물과 강기슭 \/ 출 7:14–25 \/ 출발$/);
    await page.locator('#hub-next').click();
    await page.locator('#campaign-list').waitFor();

    // ── 17 · 8~10세 일지: 서술란 없음, 말씀 카드의 빈 자리 ──
    await seed(base({}));
    await openJournal();
    let text = await screenText();
    assert(!/14~19세|내가 적은 기록/.test(text), '8~10세 일지에 14~19세 서술란이 보이면 안 됩니다.');
    assert.equal(await page.locator('.notes').count(), 0);
    assert.equal(await page.locator('.vcard').count(), 0);
    assert.equal(await page.locator('.vslot').count(), 4, '세 장면에서 얻을 말씀 카드 자리 넷이 보여야 합니다.');
    assert.equal(await page.locator('.vslot.next').getAttribute('data-scene'), 'EX-00');
    // 첫 장을 마친 8~10세
    await seed(base({ done: { 'EX-00': true }, cards: [CARD_EX00] }));
    assert.equal((await page.locator('.hub-actions button').filter({ hasText: '일지' }).innerText()).trim(), '일지 1');
    await openJournal();
    assert.equal(await page.locator('.vcard').count(), 1);
    assert.equal(await page.locator('.vcard .r').innerText(), '출 2:24', '얻은 카드에는 장절이 남아야 합니다.');
    assert.equal(await page.locator('.vslot').count(), 3);
    assert.equal(await page.locator('.vslot.next').count(), 1);
    assert.equal(await page.locator('.vslot.next').getAttribute('data-scene'), 'EX-01');
    const order = await page.locator('.card-slots .vcards > *').evaluateAll((list) => list.map((n) => n.className.split(' ')[0] + (n.classList.contains('next') ? '.next' : '')));
    assert.deepEqual(order, ['vcard', 'vslot.next', 'vslot', 'vslot'], '얻은 카드 → 다음 빈 칸 → 남은 빈 칸 순서여야 합니다.');
    assert.match(await page.locator('.vslot.next').innerText(), /다음에 찾을 말씀/);
    if (width === 390) await shot('05-8-10세-일지-빈자리');
    // 다른 길에서 찾은 말씀은 빈 칸 없이 뒤에 붙는다.
    await seed(base({ cards: [{ ref: '창 41:41', title: '요셉이 애굽 온 땅 위에 세워짐', scene: '요셉이 애굽을 다스리게 됨', bonus: true }] }));
    await openJournal();
    assert.equal(await page.locator('.vcard').count(), 1);
    assert.equal(await page.locator('.vslot').count(), 4);

    // ── 17 · 같은 기기에서 나이를 바꿔도 기록을 덮지 않는다 ──
    const note = '첫 장면을 마치며 적은 글';
    await seed(base({ tier: 't3', char: 'onwoo', done: { 'EX-00': true }, cards: [CARD_EX00], notes: { 'EX-00': note } }));
    assert.equal((await page.locator('.hub-actions button').filter({ hasText: '일지' }).innerText()).trim(), '일지 2');
    await button('단계').click();
    await page.locator('.tier').first().click();
    await button('출발 준비 완료').click();
    await page.locator('.hub').waitFor();
    assert.equal((await page.locator('.hub-actions button').filter({ hasText: '일지' }).innerText()).trim(), '일지 1');
    await openJournal();
    assert(!(await screenText()).includes(note), '8~10세 일지에는 14~19세 서술이 보이지 않아야 합니다.');
    assert.equal(await page.locator('.vcard .r').innerText(), '출 2:24');
    let data = JSON.parse(await saved());
    assert.equal(data.tier, 't1');
    assert.equal(data.notes['EX-00'], note, '나이를 바꿨더니 적은 글이 지워졌습니다.');
    assert.deepEqual(data.cards, [CARD_EX00], '나이를 바꿨더니 말씀 카드가 바뀌었습니다.');
    assert.deepEqual(data.done, { 'EX-00': true });
    await page.goto(url);
    await button('이어서 탐험하기').click();
    await button('단계').click();
    await page.locator('.tier').last().click();
    await button('출발 준비 완료').click();
    await openJournal();
    await page.getByText(note, { exact: true }).waitFor();
    assert.equal(await page.locator('.vslot').count(), 0, '14~19세 일지는 지금 모양 그대로입니다.');
    data = JSON.parse(await saved());
    assert.equal(data.notes['EX-00'], note);

    assert.deepEqual(errors, []);
    console.log(size, '· 첫 행동, 잠긴 칸 셋, 어른 길 둘, 다음 탐험 여섯, 일지 빈자리와 나이 바꾸기 통과');
  } finally {
    await context.close();
  }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    for (const [w, h] of [[360, 640], [390, 844]]) await check(browser, origin, w, h);
    console.log('시간표·일지 (동시10-07): no errors');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
