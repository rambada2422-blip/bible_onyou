// 손질-03: 3D 요단 8~10세 견주기 (등록 tools/check.d/3-03_3D요단견주기.json).
// ① 2D 견주기(web/js/app-questions.js pairBlock)를 같은 자료로 그려, 물음·보기·오답 안내·맞힌 글을 받아 둔다.
// ② 3D 요단을 8~10세로 단서 다섯 장을 가진 채 추리부터 연다 → 증거 둘 → 강 이름 → 견주기 (틀린 쪽 먼저) → 맞힘
//    → 2D와 글이 한 글자도 다르지 않은지 → 추리 결과와 추리 수첩에 2D 일지와 같은 기록 → 새로 열어도 기록이 남는지.
// ③ 11~13세·14~19세는 견주기가 없다 (추리 단계 수와 마지막 추리의 물음이 전과 같다).
// ④ 3D 요단 인물 방향 단서는 세 나이 모두 '강바닥으로' 내려가는 곳이다 (수 3:17 마른 땅).
// node tools/build.js && node tools/build3d.js && node tools/test/full/jordan-pair3d.js dist/check/jordan-pair3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const out = path.resolve(process.argv[2] || 'dist/check/jordan-pair3d');
const key = 'bo3d.save.v1';
const shotTo = process.env.BO_PAIR_SHOT; // 인계 사진을 남길 때만 경로를 준다

const pairTexts = (root) => {
  const q = root.querySelector('.q-prompt'), opts = [...root.querySelectorAll('.opts.pair .opt')];
  const note = root.querySelector('.note:not(.note-held)');
  return {
    prompt: q && q.innerText.trim(),
    options: opts.map((o) => o.innerText.replace(/\s+/g, ' ').trim()),
    note: note ? note.innerText.replace(/\s+/g, ' ').trim() : ''
  };
};

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const errors = [];
  try {
    const origin = await gameOrigin(browser);

    // ① 2D 견주기의 글
    const p2 = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p2.on('pageerror', (e) => errors.push('2D ' + e.message));
    await p2.goto(origin + '/preview.html');
    await p2.waitForFunction(() => window.BO && BO.app2d && BO.app2d.questions);
    const d2 = await p2.evaluate((pairTextsSrc) => {
      const read = eval('(' + pairTextsSrc + ')');
      const q = BO.content.scenes['ALT-02'].spot.t1.pair, box = document.createElement('div');
      box.className = 'pair-probe'; document.body.append(box);
      let solved = 0;
      BO.app2d.questions.blockFor(q, () => { solved++; }).forEach((n) => box.append(n));
      const opts = [...box.querySelectorAll('.opts.pair .opt')];
      const before = read(box);
      opts[q.options.findIndex((o) => !o.ok)].click();
      const wrong = read(box);
      opts[q.options.findIndex((o) => o.ok)].click();
      const right = read(box);
      return { before, wrong, right, solved, record: q.record };
    }, pairTexts.toString());
    assert.equal(d2.solved, 1, '2D 견주기가 맞힘을 알리지 않았다');
    assert(d2.before.prompt && d2.before.options.length === 2, '2D 견주기를 그리지 못했다 ' + JSON.stringify(d2.before));
    await p2.close();

    // ② 3D 8~10세
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    page.on('pageerror', (e) => errors.push('3D ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) errors.push('3D console: ' + m.text()); });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const next = page.locator('.overlay3 .sheet-foot .btn.onpaper');
    const kicker = () => page.locator('.overlay3 .q-kicker').first().innerText();
    await page.addInitScript(() => { window.BO3D_TEST = true; });
    await page.goto(origin + '/preview3d.html');
    const { JD, ALT } = await page.evaluate(() => ({ JD: BO.content3d.jordan, ALT: BO.content.scenes['ALT-02'] }));
    const pair = ALT.spot.t1.pair;
    const clues = Object.fromEntries(JD.clues.map((c) => [c.id, '']));
    const open = async (record) => {
      await page.evaluate(([k, r]) => localStorage.setItem(k, JSON.stringify(r)), [key, record]);
      await page.reload();
      await button('이어서 탐험하기').tap();
    };
    const base = { tier: 't1', ch: 'choeon', route: 'ALT-02', parts: 0, dex: {}, clues, muted: true };

    // ④ 방향 단서
    for (const t of ['t1', 't2', 't3']) assert.match(JD.clues.find((c) => c.id === 'leader').hint[t], /강바닥으로 내려/, t + ' 인물 방향 단서');

    await open({ ...base, stage: 'deduce', question: 0 });
    const evs = JD.evidence.filter((e) => e.tiers.includes('t1'));
    const total = evs.length + 2; // 증거들 + 강 이름 + 견주기
    assert.equal(await kicker(), '추리 1 / ' + total + ' · 증거 고르기');
    for (const e of evs) {
      await page.locator('.evi', { hasText: JD.clues.find((c) => e.ok.includes(c.id)).name }).tap();
      if (e.find) { await button('찾아서 읽었어요').tap(); await button(e.find.confirm.options.find((o) => o.ok).label).tap(); }
      await page.locator('.overlay3 .note.good').last().waitFor();
      await next.tap();
    }
    await button('찾아서 읽었어요').tap();
    await button(JD.river.confirm.options.find((o) => o.ok).label).tap();
    await next.tap();
    assert.equal(await kicker(), '추리 ' + total + ' / ' + total + ' · 마지막 추리');
    const sheet = page.locator('.overlay3 .sheet-body');
    const read3 = () => sheet.evaluate((root, src) => eval('(' + src + ')')(root), pairTexts.toString());
    const b3 = await read3();
    assert.deepEqual(b3, d2.before, '견주기 처음 화면이 2D와 다르다');
    assert(await next.isDisabled(), '견주기를 풀기 전에 넘어갈 수 있다');
    await page.locator('.overlay3 .opts.pair .opt').nth(pair.options.findIndex((o) => !o.ok)).tap();
    const w3 = await read3();
    assert.deepEqual(w3, d2.wrong, '틀린 쪽을 고른 뒤 글이 2D와 다르다');
    assert(await next.isDisabled(), '틀린 쪽을 골랐는데 넘어갈 수 있다');
    await page.locator('.overlay3 .opts.pair .opt').nth(pair.options.findIndex((o) => o.ok)).tap();
    const r3 = await read3();
    assert.deepEqual(r3, d2.right, '맞힌 뒤 글이 2D와 다르다');
    assert(r3.note.startsWith(pair.done), '맞힌 글이 자료의 done과 다르다');
    assert(!(await next.isDisabled()), '맞혔는데 넘어갈 수 없다');
    await page.screenshot({ path: path.join(out, 't1-pair.png') });
    if (shotTo) await page.screenshot({ path: shotTo });
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    assert.equal(saved.stage, 'return', '견주기를 맞힌 뒤 저장 단계');
    for (const k of Object.keys(saved)) assert(['stage', 'route', 'tier', 'ch', 'parts', 'flagColor', 'hatOn', 'dex', 'clues', 'muted', 'question', 'horebNote'].includes(k), '3D 저장에 새 칸 ' + k);

    // 추리 결과에 2D 일지와 같은 기록
    await next.tap();
    assert.equal(await kicker(), '추리 결과');
    const rec = page.locator('.overlay3 .pair-record');
    assert.equal(await rec.locator('b').innerText(), pair.record.text);
    assert.equal(await rec.locator('.ref').innerText(), pair.record.ref);
    await page.screenshot({ path: path.join(out, 't1-conclusion.png') });
    // 다시 맞추기 → 말씀 카드 → 추리 수첩 보기 → 닫기 → 말씀 카드로 돌아온다
    await next.tap();
    await button(ALT.back.confirm.options.find((o) => o.ok).label).tap();
    await next.tap();
    assert.equal(await kicker(), '돌아가는 길에 찾은 말씀');
    await button('추리 수첩 보기').tap();
    assert.match(await kicker(), /^추리 수첩/);
    assert.equal(await page.locator('.overlay3 .pair-record b').innerText(), pair.record.text);
    await page.screenshot({ path: path.join(out, 't1-notebook.png') });
    await button('닫기').tap();
    assert.equal(await kicker(), '돌아가는 길에 찾은 말씀');
    assert(await button('모세가 있는 곳으로').isVisible());

    // 맞힌 뒤 닫았다 열어도 (저장 단계 return) 기록이 남는다. 견주기 전 단계로 열면 기록이 없다.
    await open({ ...base, stage: 'return' });
    assert.equal(await kicker(), '추리 결과');
    assert.equal(await page.locator('.overlay3 .pair-record b').innerText(), pair.record.text);
    await open({ ...base, stage: 'deduce', question: total - 1 });
    assert.equal(await kicker(), '추리 ' + total + ' / ' + total + ' · 마지막 추리');
    assert.equal(await page.locator('.overlay3 .opts.pair .opt').count(), 2);
    assert.equal(await page.locator('.overlay3 .pair-record').count(), 0);

    // ③ 11~13세·14~19세는 견주기가 없다
    for (const t of ['t2', 't3']) {
      const n = JD.evidence.filter((e) => e.tiers.includes(t)).length + 2; // 증거들 + 강 이름 + 마지막 추리
      await open({ ...base, tier: t, stage: 'deduce', question: n - 1 });
      assert.equal(await kicker(), '추리 ' + n + ' / ' + n + ' · 마지막 추리', t + ' 추리 단계 수');
      assert.equal(await page.locator('.overlay3 .opts.pair').count(), 0, t + '에 견주기가 나왔다');
      await open({ ...base, tier: t, stage: 'return' });
      assert.equal(await page.locator('.overlay3 .pair-record').count(), 0, t + '에 견주기 기록이 나왔다');
    }
    await page.close();
    assert.deepEqual(errors, []);
    console.log('3D 요단 견주기 · 2D와 같은 글 · 추리 결과와 수첩 기록 · 11~19세 그대로 · no errors');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error('FAIL', e.stack || e.message); process.exit(1); });
