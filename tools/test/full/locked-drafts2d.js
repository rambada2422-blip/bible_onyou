// 손질-04 · EX-02·EX-03 잠긴 초안과 어른용 '감수용 미리보기'.
// ① 아이 시간표에서 EX-02·EX-03은 여전히 잠김 (준비 중, 미리보기 단추 없음)
// ② 구성 안내의 미리보기 단추로 EX-02를 세 나이로 끝까지
// ③ 주소 #preview-EX-03으로 EX-03을 세 나이로 끝까지 (단계를 안 골랐으면 단계 고르기부터)
// ④ 끝난 뒤 구성 안내로 돌아오고, 아이의 진행(완료 표시·이어 하기·말씀 카드·기록)이 바뀌지 않음
// ⑤ 한 파일 묶음 dist/preview.html에서도 #preview-EX-02가 열린다 (tools/build.js를 먼저 돌린 뒤)
// 사용: node tools/test/full/locked-drafts2d.js <결과 폴더>
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { passFindWords } = require('../find-words2d');

const out = path.resolve(process.argv[2] || 'dist/check/locked-drafts2d');
const key = 'bo_demo_v1';
// 개발 중에는 셋째 인자로 나이를 고를 수 있다 (예: t2,t3). 점검에서는 세 나이 모두.
const tiers = (process.argv[3] || 't1,t2,t3').split(',');
const debug = !!process.env.DEBUG;

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  const origin = await gameOrigin(browser);
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    const shot = name => page.screenshot({ path: path.join(out, name + '.png') });
    const open = async (url) => { await page.goto('about:blank'); await page.goto(url); await page.evaluate(() => document.fonts.ready); };
    const progress = () => page.evaluate(k => {
      const s = JSON.parse(localStorage.getItem(k) || 'null');
      return s && JSON.stringify({ done: s.done, cards: s.cards, notes: s.notes, journey: s.journey || null, paused: s.pausedJourneys || null, routed: s.routed });
    }, key);

    async function newChild(url, tierIndex) {
      await open(url);
      await page.evaluate(k => localStorage.removeItem(k), key);
      await open(url);
      await page.getByRole('button', { name: '탐험 시작', exact: true }).click();
      await page.locator('.tier').nth(tierIndex).click();
      await page.getByRole('button', { name: '출발 준비 완료', exact: true }).click();
      await page.locator('.hub').waitFor();
      // 아이가 떨기나무 이야기를 하던 중이라고 둔다. 미리보기가 이 '이어 하기'를 지우면 안 된다.
      await page.evaluate(k => {
        const s = JSON.parse(localStorage.getItem(k));
        s.journey = { id: 'EX-01', tier: s.tier, step: 'beat-2' };
        s.notes = { 'EX-01': '아이가 적은 기록' };
        s.done = { 'EX-00': true };
        s.cards = [{ ref: '출 2:24', title: '언약을 기억하심', scene: '애굽의 종살이와 부르짖음', bonus: false }];
        localStorage.setItem(k, JSON.stringify(s));
      }, key);
    }

    async function checkHubLocked(label) {
      await open(origin + '/index.html#home');
      await page.locator('.hub').waitFor();
      for (const id of ['EX-02', 'EX-03']) {
        const node = page.locator('[data-locked="' + id + '"]');
        assert.equal(await node.count(), 1, label + ': ' + id + '가 아이 시간표에서 잠긴 칸이 아니다');
        assert.match(await node.innerText(), /준비 중/, label + ': ' + id + ' 칸이 준비 중이 아니다');
      }
      const hubText = await page.locator('.hub').innerText();
      assert(!/감수용 미리보기/.test(hubText), label + ': 아이 시간표에 감수용 미리보기가 보인다');
      const status = await page.locator('#journey-list li').nth(1).innerText();
      assert.match(status, /이어서 탐험하기/, label + ': 떨기나무 이어 하기가 사라졌다');
      const timeline = await page.evaluate(() => BO.content.timeline.filter(n => n.id === 'EX-02' || n.id === 'EX-03').map(n => !!n.playable));
      assert.deepEqual(timeline, [false, false], 'content.js 시간표에서 EX-02·EX-03이 열렸다');
    }

    async function solveGate(q) {
      const choose = async (opts) => {
        const wrong = opts.find(o => !o.ok);
        if (wrong) { await page.locator('.opt', { hasText: wrong.label }).first().click(); await page.waitForTimeout(150); }
        await page.locator('.opt:not([disabled])', { hasText: opts.find(o => o.ok).label }).first().click();
      };
      if (q.type === 'choice') await choose(q.options);
      else if (q.type === 'find') {
        await page.getByRole('button', { name: '찾아서 읽었어요' }).click();
        await choose(q.confirm.options);
      } else if (q.type === 'order') {
        for (const it of q.items) await page.locator('.opt', { hasText: it }).first().click();
      } else if (q.type === 'findref') {
        const [ch, vs] = q.accept[0].split(':');
        const ins = page.locator('.refin input');
        await ins.nth(0).fill(ch); await ins.nth(1).fill(vs);
        await page.locator('.refin .btn').click();
      } else throw new Error('모르는 관문: ' + q.type);
    }

    // 장면 하나를 도착부터 끝까지. 대목 수·관문 수·카드 수를 자료와 맞춰 본다.
    async function playScene(id, tier, label) {
      const sc = await page.evaluate(id => BO.content.scenes[id], id);
      const gates = sc.gates[tier];
      await page.locator('.screen.scene').waitFor({ timeout: 10000 });
      let beats = 0, gateNo = 0, sawCards = false, sawClose = false;
      for (let guard = 0; guard < 80; guard++) {
        if (!(await page.locator('.screen.scene').count())) break;
        if (debug) console.log(id, tier, guard, beats, gateNo, await page.locator('.sheet-body').innerText().catch(() => '').then(t => t.slice(0, 60).replace(/\n/g, ' ')));
        if (await page.locator('.narr.findtext').count()) {
          if (beats === 4 && label) await shot(label + '-find');
          await passFindWords(page); continue;
        }
        const kicker = await page.$$eval('.sheet-body .q-kicker, .sheet-body .kicker', els => els.length ? els[0].textContent : '');
        const btn = page.locator('.sheet-foot .btn.onpaper').last();
        if (/관문/.test(kicker) && await btn.isDisabled()) { await solveGate(gates[gateNo++]); continue; }
        if (!kicker) {
          beats++;
          const text = await page.locator('.sheet-body .narr').innerText();
          assert(text.length > 10, id + ' ' + tier + ': 대목 글이 비었다');
          if (label && beats === 1) await shot(label + '-beat1');
        }
        if (/말씀 카드/.test(kicker)) {
          sawCards = true;
          assert.equal(await page.locator('.vcards .vcard').count(), sc.cards.length);
        }
        if (/탐험을 마치며/.test(kicker)) {
          sawClose = true;
          if (label) await shot(label + '-close');
          if (tier === 't3') await page.locator('textarea').fill('미리보기에서 적은 글');
          assert.equal(await btn.innerText(), '구성 안내로 돌아가기', id + ': 미리보기 끝 단추가 구성 안내로 가지 않는다');
        }
        await btn.click();
        await page.waitForTimeout(120);
      }
      assert.equal(beats, sc.beats.length, id + ' ' + tier + ': 대목 수가 다르다');
      assert.equal(gateNo, gates.length, id + ' ' + tier + ': 관문 수가 다르다');
      assert(sawCards && sawClose, id + ' ' + tier + ': 카드나 마치는 화면을 못 봤다');
      await page.locator('.page-head, .screen.page').first().waitFor();
      assert(await page.locator('[data-review="' + id + '"]').isVisible(), id + ': 끝난 뒤 구성 안내로 돌아오지 않았다');
    }

    for (const tier of tiers) {
      const i = ['t1', 't2', 't3'].indexOf(tier);
      await newChild(origin + '/index.html', i);
      const before = await progress();
      /* ① */
      await checkHubLocked(tier + ' 처음');
      /* ② 구성 안내의 단추로 EX-02 */
      await open(origin + '/index.html');
      await page.getByRole('button', { name: '보호자용 구성 안내', exact: true }).click();
      const buttons = await page.locator('[data-review]').evaluateAll(bs => bs.map(b => b.dataset.review + '|' + b.textContent));
      const expected = await page.evaluate(() => BO.content.timeline.filter(n => !n.playable && BO.content.scenes[n.id]).map(n => n.id));
      assert.deepEqual(buttons.map(b => b.split('|')[0]), expected, '미리보기 단추가 자료 있는 잠긴 장면과 다르다');
      assert(buttons.some(b => b === 'EX-02|EX-02 하나님의 이름과 세 가지 표징 · 감수용 미리보기'), buttons.join(', '));
      if (i === 0) { await page.locator('[data-review="EX-02"]').scrollIntoViewIfNeeded(); await shot('손질-04_미리보기단추'); }
      await page.locator('[data-review="EX-02"]').click();
      await playScene('EX-02', tier, i === 0 ? 'ex02-' + tier : null);
      assert.equal(await progress(), before, tier + ': EX-02 미리보기 뒤 아이 진행이 바뀌었다');
      /* ③ 주소로 EX-03 */
      await open(origin + '/index.html#preview-EX-03');
      await playScene('EX-03', tier, i === 0 ? 'ex03-' + tier : null);
      assert.equal(await progress(), before, tier + ': EX-03 미리보기 뒤 아이 진행이 바뀌었다');
      /* ④ */
      await checkHubLocked(tier + ' 미리보기 뒤');
    }

    // 단계를 고르지 않은 새 기기에서 주소로 열면 단계 고르기부터 하고 그 장면으로 간다.
    await open(origin + '/index.html');
    await page.evaluate(k => localStorage.removeItem(k), key);
    await open(origin + '/index.html#preview-EX-03');
    await page.locator('.tier').first().waitFor();
    await page.locator('.tier').first().click();
    await page.getByRole('button', { name: '출발 준비 완료', exact: true }).click();
    await page.locator('.screen.scene').waitFor({ timeout: 10000 });
    assert.match(await page.locator('.hud .place').innerText(), /미디안에서 애굽으로/);
    // 없는 장면 번호는 입구로 간다.
    await open(origin + '/index.html#preview-EX-12');
    await page.locator('.hub, .title, .screen').first().waitFor();
    assert.equal(await page.locator('.screen.scene').count(), 0, '자료 없는 장면이 열렸다');

    /* ⑤ 한 파일 묶음 */
    await open(origin + '/preview.html');
    await page.evaluate(k => localStorage.removeItem(k), key);
    await open(origin + '/preview.html#preview-EX-02');
    await page.locator('.tier').first().click();
    await page.getByRole('button', { name: '출발 준비 완료', exact: true }).click();
    await page.locator('.screen.scene').waitFor({ timeout: 10000 });
    assert.match(await page.locator('.hud .place').innerText(), /호렙/);
    await shot('preview-html-ex02');

    await context.close();
    assert.deepEqual(errors, []);
    console.log('no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
