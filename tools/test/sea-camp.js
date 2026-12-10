// node tools/build.js && node tools/test/sea-camp.js
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('./game-server');

const root = path.resolve(__dirname, '../..');
const output = path.join(root, 'dist/check/sea-camp');
const chapters = [
  { verse: '1-4', words: /장막|진을/ },
  { verse: '8-10', words: /병거|애굽 군대/ },
  { verse: '10-12', words: /두려|부르짖/ },
  { verse: '13-14', words: /구원|가만히/ }
];
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const film = page => page.locator('video:visible');
const entrance = page => button(page, /바다 앞의 진영/);
const observe = page => button(page, '진영 살펴보기');

async function focused(control, label) {
  await control.waitFor();
  assert.ok(await control.evaluate(el => el === document.activeElement), label + ' 초점 복귀');
}

async function seek(page, at) {
  await film(page).evaluate((v, seconds) => { v.pause(); v.currentTime = seconds; }, at);
  await page.waitForFunction(t => {
    const v = document.querySelector('video');
    return v && !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - t) < 0.05;
  }, at);
}

async function finishFilm(page, duration) {
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
  assert.ok(Math.abs(await film(page).evaluate(v => v.duration) - duration) < 0.06, duration + '초 영상');
  await seek(page, duration - 0.6);
  await film(page).evaluate(v => v.play());
  await page.waitForFunction(() => document.querySelector('video')?.ended);
}

async function reachEntrance(page, route) {
  await button(page, '탐험 시작').tap();
  await page.locator('.tier').first().tap();
  await button(page, '출발 준비 완료').tap();
  await page.getByRole('heading', { name: '출애굽기 시간표' }).waitFor();
  if (route === 'pillars') {
    await button(page, /구름 기둥과 불 기둥/).tap();
    await button(page, '광야 행렬 영상 보기').tap();
    await film(page).waitFor();
    assert.equal(await entrance(page).isVisible(), false, '13장 종료 전 진영 입구');
    await finishFilm(page, 30);
  }
}

async function returned(page, route) {
  const heading = route === 'pillars' ? '구름 기둥과 불 기둥' : '출애굽기 시간표';
  await page.getByRole('heading', { name: heading, exact: true }).waitFor();
  if (route === 'pillars') assert.ok(await film(page).evaluate(v => v.ended), '13장 영상 끝으로 복귀');
  await focused(entrance(page), route);
}

// 화면에서 실제로 디코딩한 요소의 소스를 납품 파일과 대조한다.
async function verifyAsset(element, asset) {
  const expected = createHash('sha256').update(await fs.readFile(path.join(root, 'web/assets', asset))).digest('hex');
  const actual = await element.evaluate(async el => {
    if (el instanceof HTMLImageElement) {
      await el.decode();
      if (!el.naturalWidth || !el.naturalHeight) throw new Error('관찰 그림 디코딩 실패');
    } else if (el.readyState < 2 || !el.videoWidth || !el.videoHeight) throw new Error('영상 디코딩 실패');
    const bytes = await (await fetch(el.currentSrc)).arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  });
  assert.equal(actual, expected, asset + ' 원본과 재생 소스');
  return actual;
}

async function checkCaptions(page) {
  const result = [];
  for (const [i, { verse, words }] of chapters.entries()) {
    const start = i * 6;
    const end = start + 6;
    const ref = new RegExp('^출(?:애굽기)?\\s*14\\s*:\\s*' + verse.replace('-', '\\s*[-–—~]\\s*') + '$');
    await button(page, new RegExp('^' + start + '초')).tap();
    const position = await film(page).evaluate(v => v.currentTime);
    assert.ok(Math.abs(position - start) < 0.05, '진영 장면 이동 기대 ' + start + '초 · 실제 ' + position + '초');
    // 경계 양쪽에서 한 프레임 이상 떨어진 곳을 읽고 큐 자체의 시작·끝은 정확히 대조한다.
    for (const at of [start + 0.05, end - 0.05]) {
      await seek(page, at);
      await page.locator('.sea-camp-caption').getByText(ref).waitFor();
      const cue = await film(page).evaluate(v => {
        const track = [...v.textTracks].find(t => t.language === 'ko' && ['captions', 'subtitles'].includes(t.kind));
        const cues = Array.from(track?.activeCues || [], c => ({ start: c.startTime, end: c.endTime, text: c.text }));
        return cues.length === 1 ? cues[0] : null;
      });
      assert.ok(cue?.text.trim(), at + '초 활성 한국어 자막');
      assert.equal(cue.start, start, '자막 시작');
      assert.ok(Math.abs(cue.end - end) < 0.05, '자막 끝 ' + cue.end);
      assert.match(cue.text, words, verse + '절 자막');
      await page.locator('.sea-camp-caption').getByText(cue.text, { exact: true }).waitFor();
      if (at < start + 1) result.push(cue);
    }
  }
  assert.equal(new Set(result.map(c => c.text)).size, 4, '네 구간 자막');
  return result;
}

async function observeAndReturn(page, playing) {
  const at = playing ? 13 : 7.5;
  await seek(page, at);
  const previous = await film(page).elementHandle();
  if (playing) {
    await previous.evaluate(v => v.play());
    await page.waitForFunction(t => document.querySelector('video').currentTime > t + 0.1, at);
  }
  // 터치 전달 순간과 복귀 직후를 브라우저 안에서 측정해 자동 조작 대기 시간을 빼 준다.
  await observe(page).evaluate(el => el.addEventListener('click', () => {
    window.campDeparture = document.querySelector('video').currentTime;
  }, { capture: true, once: true }));
  await observe(page).tap();
  const map = page.getByRole('group', { name: '진영 그림에서 살펴볼 곳' });
  await map.waitFor();
  assert.ok(await previous.evaluate(v => v.paused), '관찰 중 이전 영상 일시정지');
  await previous.dispose();
  const picture = await verifyAsset(map.getByRole('img'), 'sea-camp/observe/camp.jpg');
  for (const name of ['바다', '백성의 진영', '뒤따라온 병거']) {
    const place = button(page, name);
    await place.tap();
    await page.getByRole('heading', { name, exact: true }).waitFor();
    await button(page, '전체 그림으로 돌아가기').tap();
    await focused(place, name);
  }
  const back = button(page, '영상으로 돌아가기');
  await back.evaluate((el, wasPlaying) => {
    window.campRestored = null;
    el.addEventListener('click', () => {
      function sample() {
        const v = document.querySelector('video');
        if (v && v.readyState >= 2 && !v.seeking && v.paused === !wasPlaying) window.campRestored = v.currentTime;
        else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }, { once: true, capture: true });
  }, playing);
  await back.tap();
  await focused(observe(page), '관찰 단추');
  await page.waitForFunction(() => window.campRestored !== null);
  const [left, restored] = await page.evaluate(() => [window.campDeparture, window.campRestored]);
  assert.ok(Math.abs(left - restored) < (playing ? 0.25 : 0.06), '관찰 복귀 기대 ' + left + '초 · 실제 ' + restored + '초');
  if (playing) {
    await page.waitForFunction(t => document.querySelector('video').currentTime > t + 0.1, restored);
  } else {
    await page.waitForTimeout(250);
    assert.deepEqual(await film(page).evaluate(v => [v.paused, v.currentTime]), [true, restored], '관찰 복귀 후 정지 유지');
  }
  return { playing, left, restored, picture };
}

async function checkRedSea(page) {
  await page.getByRole('heading', { name: '홍해를 건너다' }).waitFor();
  await page.waitForFunction(() => {
    const v = document.querySelector('video');
    return v && !v.seeking && v.readyState >= 2;
  });
  const actual = await film(page).evaluate(v => ({ time: v.currentTime, duration: v.duration }));
  actual.title = await page.locator('.sea-caption h2:visible').innerText();
  assert.ok(Math.abs(actual.time - 6) < 0.1, '홍해 이동 기대 6초 · 실제 ' + actual.time + '초 (' + actual.title + ')');
  assert.ok(Math.abs(actual.duration - 48) < 0.06, '홍해 영상 길이 ' + actual.duration);
  assert.equal(actual.title, '두 진영 사이');
  actual.film = await verifyAsset(film(page), 'film/red-sea.mp4');
  return actual;
}

async function scenario(page, route, report) {
  await reachEntrance(page, route);
  report.step = (route === 'pillars' ? '13장 영상 끝' : '시간표') + ' → 바다 앞의 진영';
  await entrance(page).tap();
  await observe(page).waitFor();
  await button(page, /돌아가기|이전 화면/).tap();
  await returned(page, route);
  report.step = '다시 입장 · 진영 영상과 자막 경계';
  await entrance(page).tap();
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
  report.film = await verifyAsset(film(page), 'film/sea-camp.mp4');
  report.captions = await checkCaptions(page);
  report.step = '정지 중 관찰 후 복귀';
  report.paused = await observeAndReturn(page, false);
  report.step = '재생 중 관찰 후 복귀';
  report.playing = await observeAndReturn(page, true);
  report.step = '진영 끝 → 홍해 6초';
  const onward = button(page, '홍해 횡단 이어 보기');
  assert.equal(await onward.isVisible(), false, '진영 종료 전 홍해 입구');
  await finishFilm(page, 24);
  await onward.tap();
  report.redSea = await checkRedSea(page);
  report.step = '홍해 → 원래 입구와 초점';
  await button(page, /돌아가기|이전 화면/).tap();
  await returned(page, route);
}

async function openOffline(context, page, origin, html, report) {
  const probe = await context.newPage();
  try {
    await assert.rejects(probe.goto(origin + '/favicon.ico'), /net::ERR_INTERNET_DISCONNECTED/);
    report.networkProbe = 'ERR_INTERNET_DISCONNECTED';
  } finally { await probe.close(); }
  let documentURL = pathToFileURL(html).href;
  context.on('request', req => {
    const url = req.url();
    if (/^(data|blob|about):/.test(url)) return;
    if (req.isNavigationRequest() && req.frame() === page.mainFrame() && url === documentURL) return;
    report.externalRequests.push(url.slice(0, 200));
  });
  await context.routeWebSocket(/.*/, ws => { report.externalRequests.push(ws.url()); ws.close(); });
  try { await page.goto(documentURL); }
  catch (err) {
    if (!err.message.includes('ERR_BLOCKED_BY_ADMINISTRATOR')) throw err;
    documentURL = 'https://sea-camp.invalid/preview.html';
    await page.route(documentURL, route => route.fulfill({ path: html, contentType: 'text/html; charset=utf-8' }), { times: 1 });
    await page.goto(documentURL);
  }
  report.document = new URL(documentURL).protocol;
}

async function runCase(browser, origin, html, viewport, offline, route) {
  const label = [offline ? 'offline' : 'web', viewport.width + 'x' + viewport.height, route].join('-');
  const report = { label, step: '게임 첫 화면', errors: [], externalRequests: [] };
  const context = await browser.newContext({ viewport, offline, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', err => report.errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') report.errors.push(msg.text().slice(0, 200)); });
    if (offline) await openOffline(context, page, origin, html, report);
    else await page.goto(origin + '/web/index.html');
    await scenario(page, route, report);
    assert.deepEqual(report.errors, [], '브라우저 오류');
    assert.deepEqual(report.externalRequests, [], '단일 HTML 외 요청');
    report.step = '통과';
  } catch (err) {
    report.failure = err.message;
    const page = context.pages()[0];
    if (page) report.screen = await page.locator('#app').innerText({ timeout: 1000 }).catch(() => '');
    console.error('FAIL', label, report.step, err.message.split('\n')[0]);
  } finally {
    await context.close();
    await fs.writeFile(path.join(output, label + '.json'), JSON.stringify(report, null, 2) + '\n');
  }
  return report.step === '통과';
}

(async () => {
  const browser = await chromium.launch({ proxy });
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ex14-camp-'));
  try {
    const origin = await gameOrigin(browser);
    assert.equal((await fetch(origin + '/favicon.ico')).status, 204, '오프라인 대조용 HTTP 서버');
    const html = path.join(dir, 'preview.html');
    await fs.copyFile(path.join(root, 'dist/preview.html'), html);
    await fs.mkdir(output, { recursive: true });
    let passed = 0;
    for (const viewport of [{ width: 360, height: 640 }, { width: 844, height: 390 }]) {
      for (const offline of [false, true]) {
        for (const route of ['timeline', 'pillars']) {
          if (await runCase(browser, origin, html, viewport, offline, route)) passed++;
        }
      }
    }
    console.log('바다 앞의 진영 · 통과 ' + passed + '/8');
    assert.equal(passed, 8, '조합별 결과는 dist/check/sea-camp/ 참조');
    console.log('no errors');
  } finally {
    await browser.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
})().catch(err => { console.error(err.message); process.exitCode = 1; });
