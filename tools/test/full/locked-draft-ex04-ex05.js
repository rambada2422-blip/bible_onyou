// 손질-05 · EX-04 (출 5:1-6:13)·EX-05 (출 7:1-13) 잠긴 초안.
// ① 아이 시간표에서 EX-04·EX-05가 여전히 잠겨 있다 (playable 없음, '준비 중').
// ② 두 장면을 세 나이로 처음부터 끝까지 지나간다. 손질-04의 '#preview-EX-04' 주소가 있으면 그 길로,
//    없으면 BO.app2d.runScene으로 직접 연다 (이 흐름에 기댄다: 미리보기 입구는 손질-04가 만든다).
// ③ 모든 대목 글이 8~10세 길이 규칙 안 (한 화면 1~2문장, 띄어쓰기 빼고 60자 이하). 찾을 말은 글에 글자 그대로 있다.
//    감수 필수 대목 (review)은 성경책 열기(open)가 있다.
// 사용: node tools/test/full/locked-draft-ex04-ex05.js <결과 폴더>
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { passFindWords } = require('../find-words2d');

const out = path.resolve(process.argv[2] || 'dist/check/locked-draft-ex04-ex05');
const key = 'bo_demo_v1';
const ids = ['EX-04', 'EX-05'];
const tiers = [['t1', 'choeon'], ['t2', 'hyu'], ['t3', 'onwoo']];
const sentences = t => (t.match(/[.!?](?=\s|$)/g) || []).length;

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  const origin = await gameOrigin(browser);
  const url = origin + '/index.html';
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    const open = async hash => { await page.goto('about:blank'); await page.goto(url + hash); await page.evaluate(() => document.fonts.ready); };
    const seed = async (tier, char) => {
      await open('');
      await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), {
        k: key, v: { v: 1, tier, char, done: { 'EX-00': true, 'EX-01': true }, cards: [], notes: {}, routed: true }
      });
    };

    /* ── ③ 자료 ── */
    await open('');
    const data = await page.evaluate(ids => ids.map(id => BO.content.scenes[id]), ids);
    for (const sc of data) {
      assert(sc && sc.draft === true, sc.id + ': 잠긴 초안 표시(draft)가 없다');
      sc.beats.forEach((b, i) => {
        const t = b.text.t1, n = t.replace(/\s/g, '').length;
        assert(sentences(t) >= 1 && sentences(t) <= 2, sc.id + ' 대목 ' + (i + 1) + ': 8~10세 글이 1~2문장이 아니다: ' + t);
        assert(n <= 60, sc.id + ' 대목 ' + (i + 1) + ': 8~10세 글이 ' + n + '자다 (60자 이하): ' + t);
        for (const tier of ['t1', 't2', 't3']) assert(b.text[tier] && b.text[tier].length, sc.id + ' 대목 ' + (i + 1) + ': ' + tier + ' 글이 없다');
        const f = b.find && b.find.t1;
        if (f) for (const w of f.words) assert(t.includes(w), sc.id + ' 대목 ' + (i + 1) + ': 찾을 말 "' + w + '"이 글에 없다');
        if (b.review) assert(b.open, sc.id + ' 대목 ' + (i + 1) + ': 감수 필수 대목에 성경책 열기(open)가 없다');
      });
      for (const tier of ['t1', 't2', 't3']) assert(sc.gates[tier].length >= 1 && sc.close[tier], sc.id + ': ' + tier + ' 관문이나 마침이 없다');
    }
    const ages = data[1].beats[0].find.t1.words;
    assert.deepEqual(ages, ['80세', '83세'], 'EX-05 8~10세는 두 나이(80·83)를 찾아 누른다');
    assert.equal(data[1].gates.t1[0].options.find(o => o.ok).label, '아론의 지팡이', 'EX-05 8~10세 관문은 누구의 지팡이가 남았는가');

    /* ── ① 아이 시간표에서 잠김 ── */
    await seed('t1', 'choeon');
    await open('#home');
    await page.locator('.hub').waitFor();
    const timeline = await page.evaluate(() => BO.content.timeline.filter(n => ['EX-04', 'EX-05'].includes(n.id)).map(n => ({ id: n.id, playable: !!n.playable })));
    assert.deepEqual(timeline, [{ id: 'EX-04', playable: false }, { id: 'EX-05', playable: false }], '시간표에서 EX-04·EX-05가 열려 있다');
    for (const id of ids) {
      const node = page.locator('[data-locked="' + id + '"]');
      assert.equal(await node.count(), 1, id + ': 아이 시간표에 잠긴 칸이 아니다');
      assert.match(await node.innerText(), /준비 중/, id + ': 준비 중이 아니다');
      await node.click();
      await page.locator('#locked-dialog').waitFor();
      assert.match(await page.locator('#locked-dialog').innerText(), /아직 준비 중이에요/);
      await page.keyboard.press('Escape');
      await page.locator('#locked-dialog').waitFor({ state: 'detached' });
    }
    assert.equal(await page.locator('.screen.scene').count(), 0, '잠긴 칸을 눌렀는데 장면이 열렸다');

    /* ── ② 세 나이로 끝까지 ── */
    let route = null;
    for (const [tier, char] of tiers) {
      for (const sc of data) {
        await seed(tier, char);
        await open('#preview-' + sc.id);
        const viaHash = await page.locator('.screen.scene').waitFor({ timeout: 3000 }).then(() => true, () => false);
        if (!viaHash) {
          await open('#home');
          await page.locator('.hub').waitFor();
          await page.evaluate(id => {
            window.__draftEnded = false;
            BO.app2d.runScene(id, () => { window.__draftEnded = true; }, () => {}, null, () => {});
          }, sc.id);
          await page.locator('.screen.scene').waitFor();
        }
        route = route || (viaHash ? '#preview 주소' : 'runScene 직접');
        const gates = sc.gates[tier];
        let gi = 0, findBeats = 0, beats = 0, shotTaken = false;
        for (let guard = 0; guard < 80; guard++) {
          if (!(await page.locator('.screen.scene').count())) break;
          if (await page.locator('.narr.findtext').count()) {
            if (tier === 't1' && sc.id === 'EX-05' && !shotTaken) {
              await page.waitForTimeout(400);
              await page.screenshot({ path: path.join(out, 'EX05-t1-find.png') });
              shotTaken = true;
            }
            findBeats += await passFindWords(page);
            continue;
          }
          const btn = page.locator('.sheet-foot .btn.onpaper');
          if (await btn.isDisabled()) {
            const q = gates[gi++];
            assert(q, sc.id + ' ' + tier + ': 관문이 자료보다 많다');
            assert.match(await page.locator('.sheet-body').innerText(), new RegExp((q.prompt || '').slice(0, 12).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
            if (q.type === 'choice') await page.locator('.opt', { hasText: q.options.find(o => o.ok).label }).click();
            else if (q.type === 'find') {
              const read = page.getByRole('button', { name: '찾아서 읽었어요' });
              if (await read.count()) await read.click();
              await page.locator('.opt', { hasText: q.confirm.options.find(o => o.ok).label }).click();
            } else if (q.type === 'order') {
              for (const it of q.items) await page.locator('.opt', { hasText: it }).click();
            } else if (q.type === 'findref') {
              const [c, v] = q.accept[0].split(':');
              const ins = page.locator('.refin input');
              await ins.nth(0).fill(c); await ins.nth(1).fill(v);
              await page.locator('.refin .btn').click();
            } else throw new Error('모르는 관문: ' + q.type);
            await page.waitForFunction(() => !document.querySelector('.sheet-foot .btn.onpaper').disabled);
            continue;
          }
          const label = (await btn.innerText()).trim();
          if (!(await page.locator('.q-kicker, .kicker').count())) beats++;
          await btn.click();
          if (/시간표로/.test(label)) break;
        }
        assert.equal(gi, gates.length, sc.id + ' ' + tier + ': 관문을 다 지나지 않았다 (' + gi + '/' + gates.length + ')');
        assert(beats >= sc.beats.length - findBeats, sc.id + ' ' + tier + ': 대목을 다 보지 않았다');
        if (tier === 't1') assert.equal(findBeats, sc.beats.filter(b => b.find && b.find.t1).length, sc.id + ': 8~10세 글에서 찾기를 다 하지 않았다');
        if (!viaHash) assert(await page.evaluate(() => window.__draftEnded), sc.id + ' ' + tier + ': 끝까지 가지 않았다');
        console.log(sc.id, tier, '끝까지 · 관문', gi, '· 글에서 찾기', findBeats);
      }
    }
    // 미리보기로 끝까지 본 뒤에도 아이 시간표는 그대로 잠겨 있다.
    await open('#home');
    await page.locator('.hub').waitFor();
    for (const id of ids) assert.equal(await page.locator('[data-locked="' + id + '"]').count(), 1, id + ': 끝까지 본 뒤 잠김이 풀렸다');

    assert.deepEqual(errors, [], errors.join('\n'));
    console.log('잠긴 초안 EX-04·EX-05 · 연 길: ' + route);
    console.log('locked-draft-ex04-ex05: no errors');
    await context.close();
  } finally { await browser.close(); }
})().catch(e => { console.error('FAIL', e && e.stack || e); process.exit(1); });
