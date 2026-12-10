// 동시10-05 · 2D 애굽의 종살이 (EX-00) 벽돌 일터 대목 (출 1:13-14)의 8~10세 '글에서 찾기'를 시험한다.
// - 아래 단추('다음' 자리)만 눌러서는 지나갈 수 없다. 물음 말풍선을 연타해도 답이나 다음 화면이 열리지 않는다.
// - 아이가 글에서 직접 고른 말이 관찰경 그림의 같은 자리(흙과 나무틀, 줄지어 놓인 벽돌)를 연다.
// - 틀리면 다시 읽을 문장만 표시하고, 같은 자리에서 다시 할 수 있다. 읽어 주기를 들어도 답은 표시하지 않는다.
// - 11~13세, 14~19세 화면은 그대로다. 360×640, 390×844, 소리(읽어 주기) 없는 기기에서 본다.
// node tools/build.js && node tools/test/full/ex00-find2d.js [화면 사진 폴더]
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const layoutIssues = require('../layout-issues');

const out = path.resolve(process.argv[2] || 'dist/check/ex00-find2d');
const key = 'bo_demo_v1';

function withVoice() {
  const voice = { current: null };
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(text) { this.text = text; } }, configurable: true });
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    speak(utterance) { voice.current = utterance; }, cancel() { voice.current = null; }
  } });
  window.testVoice = voice;
}
// 읽어 주기를 낼 수 없는 기기 (소리 끔과 같은 조건). 게임은 SpeechSynthesisUtterance가 없으면 읽어 주기 단추를 두지 않는다.
function withoutVoice() {
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: undefined, configurable: true });
}

async function open(page, origin, tier, journey) {
  await page.goto(origin + '/web/index.html');
  await page.evaluate(([key, record]) => localStorage.setItem(key, JSON.stringify(record)), [key, {
    v: 1, tier, char: 'choeon', done: {}, cards: [], notes: {}, routed: false, ...(journey ? { journey: { id: 'EX-00', tier, ...journey } } : {})
  }]);
  await page.reload();
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).click();
  await page.locator('.by-picture img').waitFor();
}
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);

async function play(browser, origin, [width, height], voice, label) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  await context.addInitScript(voice ? withVoice : withoutVoice);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const pin = (spot) => page.locator(`.by-pin[data-spot="${spot}"]`);
  const advance = button('부르짖음의 기록으로');
  const shot = async (name) => {
    assert.deepEqual(await page.evaluate(layoutIssues, '#app > .screen'), [], `${label} ${name} 화면 배치`);
    await page.screenshot({ path: path.join(out, `${label}-${name}.png`) });
  };
  try {
    await page.goto(origin + '/web/index.html');
    const beat = await page.evaluate(() => BO.content.scenes['EX-00'].beats[2]);
    const fw = beat.find.t1;
    assert.deepEqual(Object.keys(beat.find), ['t1'], '글에서 찾기는 8~10세에만 있다');
    assert.equal(beat.ref, '출 1:13-14');
    for (const word of fw.words) assert.equal(beat.text.t1.split(word).length - 1, 1, `찾을 말 '${word}'은 글에 한 번 있다`);

    // ① 처음부터 들어가 벽돌 일터 대목까지 간다 (앞의 세 자리는 전처럼 그림을 눌러 연다).
    await open(page, origin, 't1', { step: 'arrive' });
    await button('짓고 있는 성 살펴보기').tap();
    await button('운반 중인 벽돌 바구니 살펴보기').tap();
    await button('성으로 오르는 운반길 살펴보기').tap();
    await page.locator('.by-caption.findtext').waitFor();
    assert.equal(await page.locator('.by-caption.findtext').innerText(), beat.text.t1, '대목 글은 그대로 보인다');
    assert.equal(await advance.isDisabled(), true);
    assert.equal(await pin('mold').isVisible(), false, '글에서 찾기 전에는 그림의 자리가 열리지 않는다');
    assert.equal(await pin('bricks').isVisible(), false);
    assert.equal(await page.locator('.by-print:not([disabled])').count(), 0, '관찰창도 잠겨 있다');
    assert.match(await page.locator('.by-desk .find-ask .ask-bubble').innerText(), /이스라엘 사람들이 한 힘든 일 두 가지를 글에서 찾아 눌러 보세요\.$/);
    assert.equal(await page.locator('.find-ask button').count(), 0, '물음 칸은 단추가 아니다');
    for (const box of await page.locator('.by-caption .find-word').evaluateAll((words) => words.map((w) => {
      const r = w.getBoundingClientRect(); return { w: r.width, h: r.height };
    }))) assert(box.w >= 44 && box.h >= 44, `찾을 말을 누르는 영역 ${box.w}×${box.h}`);
    await shot('01-ask');

    // ② 말풍선과 아래 단추를 연타해도 답이 반짝이거나 다음 화면이 열리지 않는다.
    for (let i = 0; i < 10; i++) await page.locator('.find-ask').tap({ force: true });
    for (let i = 0; i < 5; i++) await advance.tap({ force: true });
    for (let i = 0; i < 6; i++) await page.locator('.find-clue').tap();
    assert.equal(await page.locator('.find-word.nudge').count(), 0, '연타로 답이 반짝이지 않는다');
    assert.equal(await page.locator('.find-word.found').count(), 0);
    assert.equal((await saved(page)).journey.step, 'beat-2', '연타로 다음 화면이 열리지 않는다');
    assert.equal(await page.locator('.find-note').innerText(), '표시한 문장을 먼저 끝까지 읽어 보세요.');

    // ③ 읽어 주기를 들어도 답을 표시하지 않는다 (소리를 낼 수 있는 기기에서만 단추가 있다).
    if (voice) {
      await button('읽어 줘').tap();
      assert.equal(await page.evaluate(() => window.testVoice.current?.text), beat.text.t1 + ' ' + fw.prompt);
      await button('그만 듣기').tap();
      assert.equal(await page.locator('.find-word.nudge, .find-word.found').count(), 0, '읽어 주기 뒤에도 답은 아이가 직접 고른다');
    } else assert.equal(await button('읽어 줘').count(), 0, '소리 없는 기기에는 읽어 주기 단추가 없다');

    // ④ 틀린 말을 고르면 다시 읽을 문장을 표시하고, 같은 자리에서 다시 고를 수 있다.
    await page.locator('.by-caption.findtext span.w', { hasText: '힘든' }).tap();
    assert.equal(await page.locator('.find-note').innerText(), '표시한 문장을 다시 읽어 보세요.');
    assert(await page.locator('.by-caption .find-zone').count() >= 4, '읽을 문장을 표시한다');
    assert.equal(await page.locator('.find-word.nudge').count(), 0, '틀려도 답은 반짝이지 않는다');
    assert.equal(await pin('mold').isVisible(), false);
    await shot('02-wrong');

    // ⑤ '흙을 이기고'를 찾으면 그림의 흙과 나무틀 자리가 열리고, 찾은 말이 그 자리에 붙는다.
    await page.locator('.by-caption .find-word', { hasText: fw.words[0] }).tap();
    await pin('mold').waitFor();
    assert.equal(await pin('mold').locator('.by-tag').innerText(), fw.words[0]);
    assert.equal(await pin('bricks').isVisible(), false, '아직 찾지 않은 일의 자리는 닫혀 있다');
    assert.equal(await advance.isDisabled(), true);
    assert.equal(await page.locator('.by-status').innerText(), '그림에 생긴 표식을 눌러 같은 자리를 확인해 보세요.');
    await pin('mold').tap();
    assert.equal(await pin('mold').getAttribute('aria-pressed'), 'true');
    assert.equal(await advance.isDisabled(), true);
    assert.deepEqual((await saved(page)).journey.partialWords, { 2: [0] });

    // 새로 열어도 찾은 말과 기록이 남아 있다.
    await page.reload();
    await button('이어서 탐험하기').click();
    await pin('mold').waitFor();
    assert.equal(await page.locator('.by-caption .find-word.found').innerText(), fw.words[0]);
    assert.equal(await pin('mold').getAttribute('aria-pressed'), 'true');
    assert.equal(await pin('bricks').isVisible(), false);

    // ⑥ '벽돌을 굽는'을 찾으면 줄지어 놓인 벽돌 자리가 열린다. 두 자리를 확인해야 다음 현장이 열린다.
    await page.locator('.by-caption .find-word', { hasText: fw.words[1] }).tap();
    await page.locator('.by-caption.findtext').waitFor({ state: 'detached' });
    assert.deepEqual(await page.locator('.by-caption mark.found-word').allInnerTexts(), fw.words, '찾은 말이 표시된다');
    assert.equal(await pin('bricks').locator('.by-tag').innerText(), fw.words[1]);
    assert.equal(await advance.isDisabled(), true);
    await page.locator('.by-print', { hasText: '글에서 찾을 일' }).count().then((n) => assert.equal(n, 0));
    await pin('bricks').tap();
    assert.equal(await advance.isDisabled(), false);
    await shot('03-linked');
    let state = (await saved(page)).journey;
    assert.deepEqual(state.marks, [2]);
    assert.equal(state.brickMarks, 3);
    await advance.tap();
    await page.locator('.by-seal').waitFor();
    assert.equal((await saved(page)).journey.step, 'beat-3');
    await button('이전').tap();
    await page.locator('.by-caption mark.found-word').first().waitFor();
    assert.equal(await page.locator('.by-caption.findtext').count(), 0, '되돌아와도 다시 찾게 하지 않는다');
    assert.equal(await advance.isDisabled(), false);

    // ⑦ 예전 저장 (두 자리 기록만 있고 글에서 찾지 않음)으로도 건너뛰지 못한다.
    await open(page, origin, 't1', { step: 'beat-2', brickMarks: 3 });
    await page.locator('.by-caption.findtext').waitFor();
    assert.equal(await advance.isDisabled(), true, '찾지 않은 일의 기록은 세지 않는다');
    assert.equal(await pin('mold').isVisible(), false);

    // ⑧ 11~13세, 14~19세는 바뀌지 않았다.
    for (const tier of ['t2', 't3']) {
      await open(page, origin, tier, { step: 'beat-2' });
      assert.equal(await page.locator('.by-caption.findtext, .find-ask, .find-clue').count(), 0, `${tier}에는 글에서 찾기가 없다`);
      assert.equal(await pin('mold').isVisible(), true);
      assert.equal(await pin('bricks').isVisible(), true);
      assert.equal(await button('동료에게 묻기').count(), 1);
      await pin('mold').tap(); await pin('bricks').tap();
      assert.equal(await advance.isDisabled(), false);
    }
    assert.deepEqual(errors, []);
    return `${label} · 연타로 못 지남, 찾은 말과 그림 자리 연결, 틀린 뒤 다시, 이어하기, 다른 나이 그대로 · no errors`;
  } finally {
    await context.close();
  }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    for (const [size, voice, label] of [
      [[390, 844], true, '390x844'],
      [[360, 640], true, '360x640'],
      [[360, 640], false, '360x640-소리없음']
    ]) console.log(await play(browser, origin, size, voice, label));
    console.log('EX-00 글에서 찾기 · no errors');
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
