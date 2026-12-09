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
    panelOverflow: Math.max(0, ...[...document.querySelectorAll('.pillars-body, .pillars-stage, .pillars-sheet')]
      .map(el => el.scrollWidth - el.clientWidth)),
    outside: [...document.querySelectorAll('#app button, #app video')].filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width && (rect.left < -1 || rect.right > document.documentElement.clientWidth + 1);
    }).map(el => el.getAttribute('aria-label') || el.textContent || el.tagName)
  }));
  report.widths[label] = widths;
  assert.equal(widths.viewport, page.viewportSize().width, label + ' 뷰포트');
  assert.ok(widths.page <= widths.viewport + 1, label + ' 가로 넘침 ' + JSON.stringify(widths));
  assert.ok(widths.panelOverflow <= 1, label + ' 영상 화면 안쪽 가로 넘침 ' + widths.panelOverflow + 'px');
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
  const film = page.locator('video.pillars-film:visible');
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

// 시각, 표시 문구와 큐를 같은 프레임에서 읽어 장면 경계를 사이에 두고 대조하지 않는다.
async function captionAt(page, index, earliest = 0) {
  const handle = await page.waitForFunction(time => {
    const v = document.querySelector('video');
    if (v.currentTime < time) return false;
    const text = selector => {
      const el = document.querySelector(selector);
      return el?.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ? el.innerText.trim() : '';
    };
    const track = [...v.textTracks].find(t => t.kind === 'captions' && t.language === 'ko');
    return { time: v.currentTime, ref: text('.pillars-ref'), title: text('.pillars-sheet h2'),
      caption: text('.pillars-caption'), cues: Array.from(track?.activeCues || [], c => [c.startTime, c.endTime, c.text]) };
  }, earliest, { timeout: 12000 });
  const { time, ref, title, caption, cues } = await handle.jsonValue();
  await handle.dispose();
  const { verse, scene } = chapters[index];
  assert.equal(Math.floor(time / 6), index, '검사 구간을 건너뜀 · 실제 ' + time);
  assert.equal(ref.replace(/[–—~]/g, '-'), '출 13:' + verse);
  assert.match(title, scene, '현재 장면 제목');
  assert.match(caption, scene, '현재 장면 자막');
  assert.equal(cues.length, 1, '현재 한국어 자막 큐');
  assert.equal(cues[0][0], index * 6);
  assert.ok(Math.abs(cues[0][1] - (index + 1) * 6) < 0.06, '자막 종료 시각 ' + cues[0][1]);
  assert.equal(cues[0][2], caption, '영상 자막과 화면에 보이는 설명');
  return { verse, title, caption };
}

async function resume(page, from) {
  await button(page, from ? /^이어(?:서)?\s*(?:보기|재생)$/ : '재생').tap();
  await page.waitForFunction(t => {
    const v = document.querySelector('video');
    return !v.paused && v.currentTime > t + 0.1 && v.currentTime < t + 2;
  }, from);
}

async function compare(page, name, time, index, key, report) {
  report.step = name + ' · ' + time + '초에서 정지 후 이어 재생';
  const control = button(page, name);
  if (page.viewportSize().width > page.viewportSize().height) {
    await tabTo(page, control);
    await page.keyboard.press(key);
  } else {
    await control.tap();
  }
  await page.waitForFunction(() => {
    const v = document.querySelector('video');
    return v.paused && !v.seeking && v.readyState >= 2;
  });
  const actual = await page.locator('video').evaluate(v => v.currentTime);
  assert.ok(Math.abs(actual - time) < 0.06, name + ' 기대 ' + time + '초 · 실제 ' + actual + '초');
  assert.equal(await control.getAttribute('aria-pressed'), 'true');
  const status = await page.locator('.pillars-status').innerText();
  assert.match(status, /일시정지/);
  assert.match(status, new RegExp('0:' + time + '(?![0-9])'));
  await captionAt(page, index);
  const sample = await page.locator('video').evaluate(v => {
    const canvas = document.createElement('canvas');
    canvas.width = 36;
    canvas.height = 24;
    canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL();
  });
  report.comparisonFrames[name] = createHash('sha256').update(sample).digest('hex');
  await checkWidth(page, report, name);
  if (report.label === 'offline-844x390') {
    await page.screenshot({ path: path.join(output, report.label + '-' + time + 's.png') });
  }
  await resume(page, time);
}

async function closePlayingFilm(page, film, night) {
  const previous = await film.elementHandle();
  assert.equal(await previous.evaluate(v => v.paused), false, '재생 중에 닫기');
  assert.equal(await page.locator('video, audio').evaluateAll(media =>
    media.filter(el => !el.paused && !el.ended).length), 1, '재생 중 겹치는 미디어');
  await button(page, '탐험으로 돌아가기').tap();
  await entry(page).waitFor();
  assert.ok(await entry(page).evaluate(el => el === document.activeElement), '영상 단추 초점 복구');
  assert.equal(await page.locator('#ex09-fire').isVisible(), night, '기존 밤 풍경 복원');
  assert.equal(await page.locator('#ex09-cloud').isVisible(), !night, '기존 낮 풍경 복원');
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
  await resume(page, 0);
  report.captions = [];
  for (const [i, chapter] of chapters.entries()) {
    report.step = '연속 재생 · ' + i * 6 + '초 출 13:' + chapter.verse;
    const start = i * 6;
    const caption = await captionAt(page, i, start + 0.6);
    report.captions.push(caption);
    assert.deepEqual(await captionAt(page, i, start + 5), caption, '장면 끝까지 같은 자막');
    await checkWidth(page, report, (i + 1) + '번째 자막');
  }
  await page.waitForFunction(() => document.querySelector('video').ended);
  const played = await film.evaluate(v => Array.from({ length: v.played.length }, (_, i) =>
    [v.played.start(i), v.played.end(i)]));
  assert.ok(played.length === 1 && played[0][0] < 0.1 && played[0][1] >= 29.95,
    '처음부터 끝까지 연속 재생한 범위 ' + JSON.stringify(played));
  report.frames = await film.evaluate(v => v.pillarFrames);
  assert.ok(report.frames.every(count => count > 1), '구간별 표시 프레임 ' + report.frames);
  assert.equal(new Set(report.captions.map(c => c.caption)).size, 5, '서로 다른 다섯 자막');
  assert.equal(new Set(report.captions.map(c => c.title)).size, 5, '서로 다른 다섯 제목');
  report.step = '종료 후 처음부터 다시 보기';
  await button(page, '처음부터 다시 보기').tap();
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
  await resume(page, 0);
  await compare(page, '낮의 길', 15, 2, 'Enter', report);
  await compare(page, '밤의 길', 21, 3, 'Space', report);
  assert.notEqual(report.comparisonFrames['낮의 길'], report.comparisonFrames['밤의 길'], '15초와 21초의 영상 프레임이 동일함');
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
  const report = { label, step: '시작 → 시간표 → EX-09', errors: [], widths: {}, comparisonFrames: {} };
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block', offline });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const url = offline ? pathToFileURL(html).href : origin + '/web/index.html';
  let documentURL = url;
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') report.errors.push(msg.text().slice(0, 300)); });
  try {
    if (offline) {
      // file:에서 navigator.onLine을 true로 보고하는 Chromium도 있어 실제 HTTP 연결을 시험한다.
      const probe = await context.newPage();
      try { await assert.rejects(probe.goto(origin + '/favicon.ico'), /ERR_INTERNET_DISCONNECTED/); }
      finally { await probe.close(); }
      report.networkProbe = 'ERR_INTERNET_DISCONNECTED';
      context.on('request', req => {
        if (/^(https?|file):/.test(req.url()) && !(req.isNavigationRequest() && req.url() === documentURL))
          report.errors.push('단일 HTML 외 요청 ' + req.url().slice(0, 160));
      });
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
