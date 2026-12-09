// node tools/build.js && node tools/test/pillars-film.js
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('./game-server');

const root = path.resolve(__dirname, '../..');
const output = path.join(root, 'dist/check/pillars-film');
const chapters = [
  { verse: '17-18', scene: /광야|돌아|길|행렬/ },
  { verse: '20', scene: /에담|숙곳|장막/ },
  { verse: '21', scene: /구름/ },
  { verse: '21', scene: /불|밤/ },
  { verse: '21-22', scene: /행렬|대열|백성|밤길|떠나지/ }
];
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const entry = page => button(page, '광야 행렬 영상 보기');

async function checkWidth(page, report, label) {
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
    outside: [...document.querySelectorAll('#app button, #app video')].filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width && (rect.left < -1 || rect.right > document.documentElement.clientWidth + 1);
    }).map(el => el.getAttribute('aria-label') || el.textContent || el.tagName)
  }));
  report.widths[label] = widths;
  assert.equal(widths.viewport, page.viewportSize().width, label + ' 뷰포트');
  assert.ok(widths.page <= widths.viewport + 1, label + ' 가로 넘침 ' + JSON.stringify(widths));
  assert.deepEqual(widths.outside, [], label + ' 화면 밖 조작 항목');
}

async function tabTo(page, control) {
  const limit = 12 + await page.getByRole('button').count();
  await control.waitFor();
  for (let i = 0; i < limit; i++) {
    if (await control.evaluate(el => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Tab으로 도달하지 못한 단추 ' + await control.innerText());
}

async function openFilm(page) {
  await entry(page).tap();
  const film = page.locator('video:visible');
  await film.waitFor();
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
  const media = await film.evaluate(v => [v.videoWidth, v.videoHeight, v.duration, v.paused, v.currentTime]);
  assert.deepEqual(media.slice(0, 2), [768, 512], '영상 해상도');
  assert.ok(Math.abs(media[2] - 30) < 0.06, '영상 길이 ' + media[2]);
  assert.ok(media[3] && media[4] < 0.1, '동작 줄이기에서 수동 재생으로 시작');
  return film;
}

async function verifySource(film) {
  const expected = createHash('sha256').update(await fs.readFile(path.join(root, 'web/assets/film/pillars.mp4'))).digest('hex');
  const actual = await film.evaluate(async v => {
    const response = await fetch(v.currentSrc);
    if (!response.ok) throw new Error('재생 중인 MP4 읽기 실패 ' + response.status);
    const hash = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  });
  assert.equal(actual, expected, '게임이 연 영상과 납품 MP4의 SHA-256');
  return actual;
}

// 단추에 항상 쓰인 장면 이름과 숨겨진 자막은 현재 자막으로 세지 않는다.
async function captionAt(page, index) {
  const lines = await page.locator('#app').evaluate(app => {
    const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
    const result = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (el.closest('button, [role="button"], svg, [hidden]') ||
          !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const text = node.textContent.trim();
      if (text) result.push(text);
    }
    return result;
  });
  const { verse, scene } = chapters[index];
  const refs = lines.join(' ').replace(/\s/g, '').replace(/[–—~]/g, '-').match(/출(?:애굽기)?13:\d+(?:-\d+)?/g) || [];
  assert.ok(refs.some(ref => ref.endsWith(':' + verse)), '장면 ' + (index + 1) + ' 기대 장절 출 13:' + verse + ' · 실제 ' + refs.join(', '));
  const descriptions = lines.filter(text => scene.test(text));
  assert.ok(descriptions.length, '장면 ' + (index + 1) + ' 자막 누락 · ' + lines.join(' / '));
  return { verse, descriptions, lines };
}

async function resume(page, film, from) {
  const play = button(page, /^(?:(?:영상|동영상|이어서|계속)\s*)?재생(?:하기)?$/);
  if (await play.isVisible()) await play.tap();
  else await film.press('Space'); // 기본 video controls의 재생 단추
  await page.waitForFunction(t => {
    const v = document.querySelector('video');
    return !v.paused && v.currentTime > t + 0.1 && v.currentTime < t + 2;
  }, from);
}

async function compare(page, film, name, time, index, key) {
  const control = button(page, name);
  await tabTo(page, control);
  await page.keyboard.press(key);
  await page.waitForFunction(t => {
    const v = document.querySelector('video');
    return v.paused && !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - t) < 0.06;
  }, time);
  await captionAt(page, index);
  await resume(page, film, time);
}

async function closePlayingFilm(page, film, night) {
  const previous = await film.elementHandle();
  assert.equal(await previous.evaluate(v => v.paused), false, '재생 중에 닫기');
  assert.equal(await page.locator('video, audio').evaluateAll(media =>
    media.filter(el => !el.paused && !el.ended).length), 1, '재생 중 겹치는 미디어');
  await button(page, /돌아가|복귀|탐험으로|영상 닫기/).tap();
  await entry(page).waitFor();
  assert.ok(await entry(page).evaluate(el => el === document.activeElement), '영상 단추 초점 복구');
  assert.ok(await page.locator(night ? '#ex09-fire' : '#ex09-cloud').isVisible(), '기존 도착 풍경 복원');
  assert.ok(await previous.evaluate(v => v.paused), '닫은 영상의 소리가 계속 재생됨');
  return previous;
}

async function playToEnd(page, film, report) {
  await film.evaluate(v => {
    v.pillarFrames = [0, 0, 0, 0, 0];
    function count(now, frame) {
      const i = Math.min(4, Math.floor(frame.mediaTime / 6));
      v.pillarFrames[i]++;
      if (!v.ended) v.requestVideoFrameCallback(count);
    }
    v.requestVideoFrameCallback(count);
  });
  await resume(page, film, 0);
  const captions = [];
  for (const [i, chapter] of chapters.entries()) {
    report.step = '연속 재생 · ' + i * 6 + '초 출 13:' + chapter.verse;
    for (const offset of [0.5, 5.4]) {
      const time = i * 6 + offset;
      await page.waitForFunction(t => document.querySelector('video').currentTime >= t, time, { timeout: 12000 });
      const current = await film.evaluate(v => v.currentTime);
      assert.ok(current < time + 0.6, '검사 시각 ' + time + '초를 건너뜀 · 실제 ' + current);
      const caption = await captionAt(page, i);
      if (offset === 0.5) captions.push(caption);
      else assert.deepEqual(caption.descriptions, captions[i].descriptions, '장면 끝까지 같은 자막');
    }
    await checkWidth(page, report, (i + 1) + '번째 자막');
  }
  await page.waitForFunction(() => document.querySelector('video').ended);
  report.frames = await film.evaluate(v => v.pillarFrames);
  assert.ok(report.frames.every(count => count > 1), '구간별 표시 프레임 ' + report.frames);
  report.captions = captions.map((caption, i) => {
    const current = caption.descriptions.filter(line => captions.every((other, j) => i === j || !other.lines.includes(line)));
    assert.ok(current.length, (i + 1) + '번째 장면의 고유 자막 누락');
    return { verse: caption.verse, text: current };
  });
  await button(page, /(?:다시|처음부터).*(?:보기|재생|시작)/).tap();
  await page.waitForFunction(() => {
    const v = document.querySelector('video');
    return !v.paused && v.currentTime > 0.1 && v.currentTime < 2;
  });
  await captionAt(page, 0);
}

async function scenario(page, report) {
  await button(page, '탐험 시작').tap();
  await page.locator('.tier').first().tap();
  await button(page, '출발 준비 완료').tap();
  await page.getByRole('heading', { name: '출애굽기 시간표' }).waitFor();
  await page.locator('.node.play').filter({ hasText: '구름 기둥과 불 기둥' }).tap();
  await button(page, '밤 풍경 보기').tap();
  await page.locator('#ex09-fire').waitFor();
  await checkWidth(page, report, '밤 도착');
  report.step = 'EX-09 밤 도착 → 광야 행렬 영상 보기';
  const film = await openFilm(page);
  report.step = 'MP4 대조 및 낮·밤 비교';
  report.sha256 = await verifySource(film);
  await resume(page, film, 0);
  await compare(page, film, '낮의 길', 15, 2, 'Enter');
  await compare(page, film, '밤의 길', 21, 3, 'Space');
  await checkWidth(page, report, '비교');
  const previous = await closePlayingFilm(page, film, true);
  report.step = '밤 복귀 및 낮에 다시 열기';
  await button(page, '낮 풍경 보기').waitFor();
  await button(page, '낮 풍경 보기').tap();
  await page.locator('#ex09-cloud').waitFor();
  const reopened = await openFilm(page);
  await playToEnd(page, reopened, report);
  assert.ok(await previous.evaluate(v => v.paused), '재개방 후 이전 영상 중복 재생');
  await previous.dispose();
  report.step = '재시작 후 닫기 및 기존 이야기 이어하기';
  await (await closePlayingFilm(page, reopened, false)).dispose();
  await button(page, '광야 길 따라가기').tap();
  const story = await page.evaluate(() => BO.content.scenes['EX-09'].beats.map(b => b.text[BO.app2d.state.tier]));
  const text = page.locator('.sheet .narr');
  assert.equal(await text.innerText(), story[0]);
  await button(page, '다음').tap();
  assert.equal(await text.innerText(), story[1]);
  await page.reload();
  await button(page, '이어서 탐험하기').tap();
  assert.equal(await text.innerText(), story[1], '저장한 EX-09 두 번째 대목');
  await checkWidth(page, report, '탐험 복귀');
}

async function runCase(browser, origin, html, viewport, offline) {
  const label = (offline ? 'offline-' : 'web-') + viewport.width + 'x' + viewport.height;
  const report = { label, step: '시작 → 시간표 → EX-09', errors: [], widths: {} };
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block', offline });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const url = offline ? pathToFileURL(html).href : origin + '/web/index.html';
  let documentURL = url;
  page.on('request', req => {
    if (offline && /^(https?|file):/.test(req.url()) && req.url() !== documentURL)
      report.errors.push('외부 요청 ' + req.url().slice(0, 160));
  });
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') report.errors.push(msg.text().slice(0, 300)); });
  try {
    if (offline) {
      // file:에서 navigator.onLine을 true로 보고하는 Chromium도 있어 실제 HTTP 연결을 시험한다.
      const probe = await context.newPage();
      try { await assert.rejects(probe.goto(origin + '/favicon.ico'), /ERR_INTERNET_DISCONNECTED/); }
      finally { await probe.close(); }
      report.networkProbe = 'ERR_INTERNET_DISCONNECTED';
    }
    try { await page.goto(url, { timeout: 30000 }); }
    catch (err) {
      if (!offline || !err.message.includes('ERR_BLOCKED_BY_ADMINISTRATOR')) throw err;
      // file: 탐색을 제한하는 Chromium에서도 문서만 디스크에서 공급한다. 새로고침도 같은 HTML이다.
      documentURL = 'https://pillars.invalid/preview.html';
      await page.route(documentURL, route => route.fulfill({ path: html, contentType: 'text/html; charset=utf-8' }));
      await page.goto(documentURL, { timeout: 30000 });
    }
    report.document = new URL(documentURL).protocol;
    await scenario(page, report);
    assert.deepEqual(report.errors, [], '브라우저 오류와 외부 요청');
    report.step = '통과';
    console.log('통과', label, '구간별 표시 프레임', report.frames.join('/'));
    return true;
  } catch (err) {
    report.failure = err.message;
    report.screen = await page.locator('body').innerText({ timeout: 1000 }).catch(() => '');
    console.error('FAIL', label, report.step, err.message.split('\n')[0]);
    await page.screenshot({ path: path.join(output, label + '.png'), timeout: 5000 }).catch(e => report.errors.push(e.message));
    return false;
  } finally {
    await fs.writeFile(path.join(output, label + '.json'), JSON.stringify(report, null, 2) + '\n');
    await context.close();
  }
}

(async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ex09-offline-'));
  const browser = await chromium.launch({ proxy });
  try {
    await fs.mkdir(output, { recursive: true });
    const html = path.join(dir, 'preview.html');
    await fs.copyFile(path.join(root, 'dist/preview.html'), html);
    const origin = await gameOrigin(browser);
    let failures = 0;
    for (const viewport of [{ width: 360, height: 640 }, { width: 844, height: 390 }]) {
      for (const offline of [false, true]) {
        if (!await runCase(browser, origin, html, viewport, offline)) failures++;
      }
    }
    assert.equal(failures, 0, failures + '/4 조합 실패 · dist/check/pillars-film/ 참조');
    console.log('no errors');
  } finally {
    await browser.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
