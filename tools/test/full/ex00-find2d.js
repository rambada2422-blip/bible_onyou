// 동시10-05 · 8~10세 EX-00(애굽의 종살이) 1:13-14 대목의 '글에서 찾기'와 그림 잇기를 시험한다.
// GPT 통과 기준 (docs/인계/검증21_수정안검토_GPT.md 1·15행):
//  - EX-00에서 '다음'만 눌러서는 관문을 지날 수 없다. 낭독 뒤 자기 힘으로 고른 낱말과 그림이 이어지고, 틀린 뒤에도 같은 곳에서 다시 할 수 있다.
//  - 안내(말풍선)를 연타해도 정답이나 다음 화면이 열리지 않는다. 읽어 준 아이와 눈으로 읽은 아이 모두 같은 낱말을 직접 골라야 그림이 반응한다.
// 11~13세·14~19세 화면은 그대로이고, 아이 화면에 감수 업무 문구가 없다.
// node tools/build.js && node tools/test/full/ex00-find2d.js [화면 사진 폴더]
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const layoutIssues = require('../layout-issues');

const out = path.resolve(process.argv[2] || 'dist/check/ex00-find2d');
const key = 'bo_demo_v1';
const mold = '짚 섞인 흙과 나무틀 살펴보기', bricks = '줄지어 놓인 벽돌 살펴보기', advanceName = '부르짖음의 기록으로';

function fakeSpeech() {
  const voice = { current: null };
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(text) { this.text = text; } }, configurable: true });
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    speak(utterance) { voice.current = utterance; }, cancel() { voice.current = null; }
  } });
  window.testVoice = voice;
}
// 소리 끔: 기기에 읽어 주기 기능이 없다 (읽어 줘 단추가 생기지 않는다).
function noSpeech() {
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: undefined, configurable: true });
}

async function play(browser, origin, entry, size, sound, label) {
  const [width, height] = size;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  await context.addInitScript(sound ? fakeSpeech : noSpeech);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
  const shot = async (name) => {
    const issues = await page.evaluate(layoutIssues, '#app > .screen');
    assert.deepEqual(issues, [], `${label} ${name} 화면 배치`);
    await page.screenshot({ path: path.join(out, `${label}-${name}.png`) });
  };
  const open = async (tier, step, extra, id = 'EX-00') => {
    await page.goto(origin + entry);
    await page.evaluate(([key, record]) => localStorage.setItem(key, JSON.stringify(record)), [key, {
      v: 1, tier, char: 'choeon', done: {}, cards: [], notes: {}, routed: id !== 'EX-00', journey: { id, tier, step, ...extra }
    }]);
    await page.reload();
    await button('이어서 탐험하기').click();
    await page.locator('.by-screen, .screen.scene').first().waitFor();
  };
  const caption = page.locator('.by-caption');
  const visiblePins = () => page.locator('.by-pin:visible').evaluateAll((pins) => pins.map((pin) => pin.getAttribute('aria-label')));
  const nothingOpened = async (why) => {
    assert.deepEqual(await visiblePins(), [], `${why}: 그림의 자리가 열리지 않는다`);
    assert.equal(await page.locator('.find-word.nudge, .find-word.found').count(), 0, `${why}: 답이 반짝이거나 저절로 찾아지지 않는다`);
    assert(await button(advanceName).isDisabled(), `${why}: 다음 단추가 열리지 않는다`);
    assert.equal((await saved()).journey.step, 'beat-2', `${why}: 같은 대목에 있다`);
  };
  try {
    await page.goto(origin + entry);
    const scene = await page.evaluate(() => BO.content.scenes['EX-00']);
    const beat = scene.beats[2], fw = beat.find.t1;
    assert.equal(beat.ref, '출 1:13-14');
    assert.deepEqual(Object.keys(beat.find), ['t1'], '글에서 찾기는 8~10세에만 있다');
    assert.equal(scene.beats.filter((b) => b.find).length, 1, 'EX-00에서는 한 대목만 찾는다');
    assert.deepEqual(fw.spots, ['mold', 'bricks']);
    for (const word of fw.words) assert.equal(beat.text.t1.split(word).length - 1, 1, `찾을 말 '${word}'은 글에 한 번 있다`);

    // ① '다음'만 누르며 들어온다: 도착·1:8-10·1:11은 아래 단추로 지나가지만 1:13-14에서 막힌다.
    await open('t1', 'arrive');
    for (const name of ['둘러보기', '짐을 나르는 사람 살피기', '벽돌 일터로 가까이 가기']) await button(name).click();
    await caption.and(page.locator('.findtext')).waitFor();
    assert.equal(await caption.innerText(), beat.text.t1, '대목 글은 그대로 보인다');
    assert.equal(await page.locator('.by-ask').innerText(), fw.prompt, '휴가 묻는 말풍선');
    assert.equal(await page.locator('.by-ask').evaluate((n) => n.closest('button,[role=button],[tabindex]')), null, '말풍선은 누를 수 있는 것이 아니다');
    assert.equal(await page.locator('.by-say').count(), 0, '동료의 말은 찾은 뒤에 나온다');
    assert.equal(await page.locator('.by-print:disabled').count(), 2, '관찰지 두 칸은 글에서 찾기 전에 잠겨 있다');
    for (const box of await caption.locator('.find-word').evaluateAll((words) => words.map((word) => {
      word.scrollIntoView({ block: 'nearest' });
      const r = word.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { text: word.textContent, w: r.width, h: r.height, hit: hit === word || word.contains(hit) };
    }))) {
      assert(box.w >= 44 && box.h >= 44, `${box.text} 누르는 영역 ${box.w}×${box.h}`);
      assert(box.hit, `${box.text}이 다른 것에 가리지 않는다`);
    }
    await nothingOpened('처음');
    await button(advanceName).click({ force: true }).catch(() => {});
    await nothingOpened('잠긴 다음 단추를 눌러도');
    await shot('01-ask');

    // ② 말풍선 연타: 아무것도 열리지 않는다.
    for (let k = 0; k < 8; k++) await page.locator('.by-ask').tap();
    await nothingOpened('말풍선을 8번 눌러도');
    assert.equal(await page.locator('.find-line.read-here').count(), 0);

    // ③ 읽어 주기를 끝까지 들어도 그림이 반응하지 않는다. 아이가 같은 낱말을 직접 골라야 한다.
    if (sound) {
      await button('읽어 줘').tap();
      assert.equal(await page.evaluate(() => window.testVoice.current?.text), beat.text.t1 + ' ' + fw.prompt, '대목 글과 휴의 물음을 읽어 준다');
      await page.evaluate(() => { const u = window.testVoice.current; window.testVoice.current = null; u.onend(); });
      await button('읽어 줘').waitFor();
      await nothingOpened('읽어 주기를 들은 뒤');
    } else {
      assert.equal(await page.locator('.readbtn').count(), 0, '소리 끔: 읽어 줘 단추가 없다');
    }

    // ④ 틀린 말: 읽을 구간을 알려 주고, 같은 곳에서 다시 고를 수 있다. 여러 번 틀려도 답이 반짝이지 않는다.
    const plain = caption.locator('span.w');
    await plain.filter({ hasText: '힘든' }).tap();
    assert.equal(await page.locator('.by-scene .find-note').innerText(), '글을 천천히 다시 읽어 볼까요?');
    assert.equal(await page.locator('.find-line.read-here').count(), 1, '읽을 구간이 표시된다');
    for (let k = 0; k < await plain.count(); k++) await plain.nth(k).tap();
    await nothingOpened('다른 말을 모두 눌러도');
    await shot('02-wrong');

    // ⑤ 동료에게 묻기 = 단서 청하기. 읽을 틈이 지나기 전에는 반짝이지 않고, 지난 뒤에 청하면 반짝인다. 반짝여도 그림은 아직 열리지 않는다.
    await button('동료에게 묻기').tap();
    assert.equal(await page.locator('.by-scene .find-note').innerText(), '표시한 문장을 먼저 끝까지 읽어 볼까요?');
    await nothingOpened('곧바로 단서를 청해도');
    await page.waitForTimeout(5100);
    await button('동료에게 묻기').tap();
    assert.equal(await page.locator('.find-word.nudge').count(), 2, '청한 뒤에만 남은 말이 반짝인다');
    assert.deepEqual(await visiblePins(), [], '반짝 힌트만으로는 그림이 반응하지 않는다');

    // ⑥ 아이가 직접 고른 낱말과 그림의 같은 자리가 이어진다.
    await caption.locator('.find-word', { hasText: fw.words[0] }).tap();
    assert.deepEqual(await visiblePins(), [mold], `'${fw.words[0]}'을 찾으면 흙과 나무틀 자리만 나타난다`);
    assert.equal(await page.locator('.by-pin-word:visible').innerText(), fw.words[0], '그림의 자리에 찾은 말이 붙는다');
    assert.equal(await page.locator('.by-print').first().locator('small').innerText(), fw.words[0], '관찰지 칸에도 찾은 말이 적힌다');
    assert.equal(await page.locator('.by-print:disabled').count(), 1);
    assert(await button(advanceName).isDisabled());
    assert.deepEqual((await saved()).journey.partialWords, { 2: [0] });
    await shot('03-one');

    // 새로 열어도 찾은 말과 열린 자리가 남는다.
    await page.reload();
    await button('이어서 탐험하기').click();
    await caption.and(page.locator('.findtext')).waitFor();
    assert.equal(await caption.locator('.find-word.found').innerText(), fw.words[0]);
    assert.deepEqual(await visiblePins(), [mold]);

    await caption.locator('.find-word:not(.found)').tap();
    await caption.and(page.locator('.findtext')).waitFor({ state: 'detached' });
    assert.deepEqual(await caption.locator('mark.found-word').allInnerTexts(), fw.words, '찾은 두 말이 표시된다');
    assert.deepEqual((await visiblePins()).sort(), [bricks, mold].sort(), '두 자리가 모두 나타난다');
    assert.equal(await page.locator('.by-ask').count(), 0);
    assert.match(await page.locator('.by-say').innerText(), new RegExp(beat.say.text));
    assert(await button(advanceName).isDisabled(), '찾은 뒤 그림의 두 자리를 담아야 다음이 열린다');
    assert.deepEqual((await saved()).journey.marks, [2]);

    // 그림의 같은 자리를 눌러 관찰지에 담는다.
    await button(mold).tap();
    await button(bricks).tap();
    assert.equal(await page.locator('.by-status').innerText(), '두 자리를 나란히 기록했어요.');
    assert.equal(await button(advanceName).isDisabled(), false);
    await page.waitForTimeout(400);
    await shot('04-linked');
    await button(advanceName).tap();
    await page.locator('.by-desk h2', { hasText: '부르짖음' }).waitFor();
    assert.equal((await saved()).journey.step, 'beat-3');

    // 이전으로 돌아와도 다시 찾게 하지 않는다.
    await button('이전').tap();
    await caption.locator('mark.found-word').first().waitFor();
    assert.equal(await page.locator('.by-caption.findtext').count(), 0);
    assert.equal(await button(advanceName).isDisabled(), false);
    await button(advanceName).tap();
    await button('다음으로 가는 관문').tap();
    await page.locator('.q-prompt').first().waitFor();

    // 지난 판의 그림 기록만 있고 글에서 찾지 않은 저장: 자리가 열리지 않는다.
    await open('t1', 'beat-2', { brickMarks: 3 });
    await caption.and(page.locator('.findtext')).waitFor();
    await nothingOpened('예전 저장의 그림 기록만으로는');

    // 11~13세·14~19세는 바뀌지 않았다: 글에서 찾기 없이 그림의 두 자리가 바로 보인다.
    for (const tier of ['t2', 't3']) {
      await open(tier, 'beat-2');
      await page.locator('.by-prints').waitFor();
      assert.equal(await page.locator('.by-caption.findtext, .by-ask, .find-word').count(), 0, `${tier}에는 글에서 찾기가 없다`);
      assert.equal(await caption.innerText(), beat.text[tier]);
      assert.deepEqual((await visiblePins()).sort(), [bricks, mold].sort());
      assert.equal(await page.locator('.by-print:disabled').count(), 0);
    }

    // 장면 끝 '탐험 기록' (14~19세): 감수 업무 문구와 날짜 없는 약속이 아이 화면에 없다.
    await open('t3', 'close');
    await page.locator('.closebox').waitFor();
    assert.equal(await page.locator('.pending').count(), 0);
    assert.doesNotMatch(await page.locator('#app').innerText(), /목사님 감수|곧 열려요/);

    // 2D 떨기나무 출 3:5 (고칠 곳 15): 아래 안내는 말풍선이다. 연타해도 답이 열리지 않고, 반짝 힌트는 아이가 청한 뒤에만 나온다.
    await open('t1', 'beat-3', {}, 'EX-01');
    await page.locator('.narr.findtext').waitFor();
    assert.deepEqual(await page.locator('.sheet-foot button').allInnerTexts(), ['이전'], '아래 칸의 단추는 이전 하나뿐이다');
    for (let k = 0; k < 8; k++) await page.locator('.sheet-foot .find-ask .bubble').tap();
    assert.equal(await page.locator('.find-word.nudge, .find-word.found, .find-line.read-here, .say').count(), 0, '말풍선 연타는 아무것도 열지 않는다');
    await page.locator('.narr.findtext span.w').first().tap();
    assert.equal(await page.locator('.find-line.read-here').innerText(), '모세가 선 곳이 거룩한 땅이기 때문이에요.', '틀린 말을 고르면 읽을 구간부터');
    await button('단서 보기').tap();
    assert.equal(await page.locator('.find-word.nudge').count(), 0, '읽을 틈 전에는 반짝이지 않는다');
    await page.waitForTimeout(5100);
    await button('단서 보기').tap();
    assert.equal(await page.locator('.find-word.nudge').count(), 1);
    assert.equal(await page.locator('.say').count(), 0, '반짝여도 아이가 직접 골라야 다음 말이 나온다');
    await page.locator('.find-word').tap();
    await page.locator('.say').waitFor();
    await shot('05-horeb-ask');

    assert.deepEqual(errors, []);
    return `${label} · 다음만으로 못 지남, 말풍선 연타·읽어 주기·틀린 말로 답이 안 열림, 찾은 말과 그림 자리 이어짐, 이어하기, 다른 나이 그대로, 떨기나무 말풍선 · no errors`;
  } finally {
    await context.close();
  }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    const runs = [
      ['/web/index.html', [390, 844], true, '390x844'],
      ['/web/index.html', [360, 640], false, '360x640-무음'],
      ['/web/index.html', [390, 844], false, '390x844-무음'],
      ['/preview.html', [360, 640], true, 'preview-360x640']
    ];
    for (const [entry, size, sound, label] of runs) console.log(await play(browser, origin, entry, size, sound, label));
    console.log('EX-00 글에서 찾기 · no errors');
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
