// 동시10-07 · 8~10세 놀이 검증 4·8·17번: 2D 시간표의 첫 단추, 잠긴 칸, 어린이 일지의 빈 카드 자리.
// 4  새 8~10세가 시간표에서 첫 탐험을 한 번에 찾는다. 감수용 미리보기는 아이 시간표에 없고, 어른은 구성 안내에서 찾는다.
// 8  잠긴 칸이 처음부터 보이고, 누르면 준비 중과 지금 갈 수 있는 곳을 알려 준다. 닫으면 기록 그대로 시간표에 남는다.
//    열린 칸은 같은 게임의 해당 장면으로 간다. 아이 화면에 감수 업무 문구나 공개 약속('곧 열려요')이 없다.
// 17 8~10세 일지에 14~19세 서술란이 없고, 얻은 카드(장절)와 빈 자리가 구분된다. 나이를 바꿔도 기록이 그대로다.
// 사용: node tools/test/full/hub-timeline2d.js <결과 폴더>
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/hub-timeline2d');
const key = 'bo_demo_v1';
const sizes = [[360, 640], [390, 844]];

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  const origin = await gameOrigin(browser);
  const url = origin + '/index.html';
  try {
    for (const [width, height] of sizes) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
      const button = name => page.getByRole('button', { name, exact: true });
      const saved = () => page.evaluate(k => localStorage.getItem(k), key);
      const shot = name => page.screenshot({ path: path.join(out, width + '-' + name + '.png') });
      // 같은 문서 안의 주소 바꾸기는 게임이 새로고침으로 받으므로, 빈 문서를 거쳐 새로 연다.
      const open = async hash => { await page.goto('about:blank'); await page.goto(url + hash); await page.evaluate(() => document.fonts.ready); };
      const home = async () => { await open('#home'); await page.locator('.hub').waitFor(); };
      const fresh = async () => {
        await open('');
        await page.evaluate(k => localStorage.removeItem(k), key);
        await open('');
      };
      const newChild = async () => {
        await fresh();
        await button('탐험 시작').click();
        await page.locator('.tier').first().click();
        await button('출발 준비 완료').click();
        await page.locator('.hub').waitFor();
      };

      /* ── 4 · 첫 단추 ── */
      await newChild();
      const firstInBody = page.locator('.hub-body button').first();
      assert.equal(await firstInBody.getAttribute('id'), 'campaign-open', '시간표의 첫 단추가 지금 열린 원정이어야 한다');
      assert.equal(await page.locator('.hub .hub-first').count(), 1, '크게 보이는 첫 단추는 하나뿐이어야 한다');
      assert.match(await firstInBody.getAttribute('class'), /hub-first/);
      const box = await firstInBody.boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= height, width + ': 첫 단추가 스크롤 없이 첫 화면에 보여야 한다');
      // 첫 단추보다 위에 다른 탐험 단추가 없다 (머리의 원정·일지·단계 알약 단추는 화면 맨 위 도구 줄).
      const above = await page.$$eval('.hub-body .btn', (bs, top) => bs.filter(b => b.getBoundingClientRect().top < top - 1).length, box.y);
      assert.equal(above, 0, '첫 단추 위에 다른 큰 단추가 있으면 안 된다');
      const hubText = await page.locator('.hub').innerText();
      assert(!/감수/.test(hubText), width + ': 아이 시간표에 감수 문구가 남아 있다: ' + (hubText.match(/.*감수.*/) || [''])[0]);
      assert(!/곧 열려요/.test(hubText));
      assert.equal(await button('열 가지 재앙과 유월절 · 감수용 미리보기').count(), 0, '감수용 미리보기는 아이 시간표에 없어야 한다');
      await shot('01-hub');
      await firstInBody.click();
      await page.locator('#campaign-open, [data-campaign-mission]').first().waitFor();
      assert.equal(new URL(page.url()).hash, '#campaign', '첫 단추는 열 재앙 원정 화면으로 가야 한다');

      /* ── 8 · 잠긴 칸 ── */
      await home();
      const timeline = await page.evaluate(() => BO.content.timeline.map(n => ({ id: n.id, playable: !!n.playable, title: n.title })));
      assert.equal(await page.locator('#journey-list li:visible').count(), timeline.length, '잠긴 칸도 처음부터 보여야 한다');
      const locked = timeline.filter(n => !n.playable);
      assert.equal(await page.locator('#journey-list button[data-locked]').count(), locked.length, '잠긴 칸은 누를 수 있어야 한다');
      for (const n of locked) {
        const before = await saved();
        await page.locator('[data-locked="' + n.id + '"]').click();
        const dialog = page.locator('#locked-dialog');
        await dialog.waitFor();
        assert(await dialog.evaluate(d => d.open && d.matches(':modal')));
        const text = await dialog.innerText();
        assert(text.includes(n.title) && text.includes('아직 준비 중이에요'), n.id + ': 준비 중 안내가 없다');
        assert(!/감수|곧 열려요|열릴 예정|공개/.test(text), n.id + ': 감수 업무 문구나 공개 약속이 있다: ' + text);
        assert.equal(await dialog.locator('#locked-go').count(), 1, n.id + ': 지금 갈 수 있는 곳 단추가 없다');
        if (width === 360 && n.id === 'EX-06') await shot('02-locked');
        await dialog.getByRole('button', { name: '시간표로 돌아가기', exact: true }).click();
        await dialog.waitFor({ state: 'detached' });
        assert.equal(await saved(), before, n.id + ': 잠긴 칸을 열고 닫으니 기록이 바뀌었다');
        assert(await page.locator('.hub').isVisible(), n.id + ': 시간표로 돌아오지 않았다');
      }
      // Esc로 닫아도 같은 시간표, 같은 기록이다.
      const kept = await saved();
      await page.locator('[data-locked="EX-02"]').click();
      await page.keyboard.press('Escape');
      await page.locator('#locked-dialog').waitFor({ state: 'detached' });
      assert.equal(await saved(), kept);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.locked), 'EX-02', '닫은 뒤 누른 칸으로 초점이 돌아와야 한다');
      // 본문이 이미 원정·홍해 본편에 있는 칸은 그곳으로, 아니면 다음에 걸어 들어갈 장면으로 안내한다.
      const goLabel = async id => {
        await page.locator('[data-locked="' + id + '"]').click();
        const label = await page.locator('#locked-go').innerText();
        return label;
      };
      assert.equal(await goLabel('EX-02'), '애굽의 종살이와 부르짖음 탐험하기');
      await page.locator('#locked-go').click();
      await page.getByRole('button', { name: '짓고 있는 성 살펴보기' }).waitFor();
      await home();
      assert.equal(await goLabel('EX-05'), '애굽의 종살이와 부르짖음 탐험하기', '출 7:1-13은 원정 범위(7:14~) 밖이다');
      await page.keyboard.press('Escape');
      for (const id of ['EX-06', 'EX-07', 'EX-08']) {
        assert.equal(await goLabel(id), '열 재앙 원정으로 가기');
        await page.keyboard.press('Escape');
      }
      for (const id of ['EX-10', 'EX-11', 'EX-12']) {
        assert.equal(await goLabel(id), '홍해 본편으로 가기');
        await page.keyboard.press('Escape');
      }
      await goLabel('EX-07');
      await page.locator('#locked-go').click();
      await page.locator('[data-campaign-mission]').first().waitFor();
      assert.equal(new URL(page.url()).hash, '#campaign');
      // 열린 칸은 같은 게임 안의 해당 장면으로 간다.
      await home();
      await page.locator('#journey-list .node.play').first().click();
      await page.getByRole('button', { name: '짓고 있는 성 살펴보기' }).waitFor();

      /* ── 4 · 어른은 구성 안내에서 감수용 미리보기를 찾는다 ── */
      await home();
      await button('구성 안내').click();
      const preview = button('열 가지 재앙과 유월절 · 감수용 미리보기');
      await preview.scrollIntoViewIfNeeded();
      assert(await preview.isVisible(), '어른용 구성 안내에 감수용 미리보기 입구가 있어야 한다');
      if (width === 390) await shot('03-guide-preview');
      await preview.click();
      await page.locator('.po-body h3').waitFor();
      assert.match(await page.locator('.po-body h3').innerText(), /^1번째 재앙 · /);
      await page.getByRole('button', { name: /^← (시간표|탐험 입구)$/ }).click();
      await page.locator('.hub').waitFor();
      // 단계를 고르기 전의 구성 안내에는 단추 대신 안내만 있다.
      await fresh();
      await button('구성 안내 (선생님·부모님용)').click();
      assert.equal(await preview.count(), 0);
      assert.match(await page.locator('.page-body').innerText(), /단계를 고르면 이 자리에 미리보기 단추가 생깁니다/);

      /* ── 17 · 어린이 일지 ── */
      await newChild();
      await button('일지 0').click();
      assert.equal(await page.locator('.vcard').count(), 0);
      assert.equal(await page.locator('.vslot').count(), 4, '본편 세 장면의 말씀 카드 네 자리가 빈 칸으로 보여야 한다');
      const childJournal = await page.locator('.page-body').innerText();
      assert(!/14~19세/.test(childJournal) && !/내가 적은 기록/.test(childJournal), '8~10세 일지에 14~19세 서술란이 보인다');
      // 첫 장을 마친 8~10세: 얻은 카드(장절)와 다음 빈 칸이 구분된다.
      const seed = await page.evaluate(() => ({
        v: 1, tier: 't1', char: 'choeon', done: { 'EX-00': true }, routed: false, notes: {},
        cards: [{ ref: '출 2:24', title: BO.content.scenes['EX-00'].cards[0].title, scene: BO.content.scenes['EX-00'].title, bonus: false }]
      }));
      await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: key, v: seed });
      await home();
      await button('일지 1').click();
      const shelf = page.locator('.journal-cards .vcards > *');
      assert.equal(await shelf.count(), 4);
      assert.match(await shelf.nth(0).getAttribute('class'), /vcard/);
      assert.equal(await shelf.nth(0).locator('.r').innerText(), '출 2:24', '얻은 카드에 장절이 남아야 한다');
      for (let i = 1; i < 4; i++) assert.match(await shelf.nth(i).getAttribute('class'), /vslot/);
      assert.match(await page.locator('.vslot-count').innerText(), /빈자리 3곳/);
      await shot('04-journal-child');
      // 같은 기기에서 14~19세가 글을 쓰고 8~10세로 바꿔도, 기록은 지워지지도 덮이지도 않는다.
      const older = { ...seed, tier: 't3', char: 'onwoo', notes: { 'EX-00': '벽돌을 세어 보았다' } };
      await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: key, v: older });
      await home();
      await button('단계').click();
      await page.locator('.tier').first().click();
      await button('출발 준비 완료').click();
      await page.locator('.hub').waitFor();
      const after = JSON.parse(await saved());
      assert.equal(after.tier, 't1');
      assert.deepEqual(after.notes, older.notes, '나이를 바꾸니 적은 글이 바뀌었다');
      assert.deepEqual(after.cards, older.cards, '나이를 바꾸니 말씀 카드가 바뀌었다');
      await page.locator('.pillbtn', { hasText: '일지' }).click();
      assert.match(await page.locator('.notes').innerText(), /벽돌을 세어 보았다/, '다른 나이가 적은 글은 가리지 않고 남겨야 한다');
      assert.equal(await page.locator('.vcard').count(), 1);
      await page.locator('.page-head .iconbtn').click();
      await button('단계').click();
      await page.locator('.tier').nth(2).click();
      await button('출발 준비 완료').click();
      await page.locator('.pillbtn', { hasText: '일지' }).click();
      assert.match(await page.locator('.notes').innerText(), /벽돌을 세어 보았다/);
      // 14~19세 일지에는 예전처럼 서술란 안내가 있다 (글이 없을 때).
      await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: key, v: { ...older, notes: {} } });
      await home();
      await page.locator('.pillbtn', { hasText: '일지' }).click();
      assert.match(await page.locator('.notes').innerText(), /14~19세 단계에서/);

      assert.deepEqual(errors, [], errors.join('\n'));
      console.log(width + '×' + height, '시간표 첫 단추 · 잠긴 칸 ' + locked.length + '개 · 어른 입구 · 어린이 일지 통과');
      await context.close();
    }
    console.log('hub-timeline2d: no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error('FAIL', e && e.stack || e); process.exit(1); });
