// node tools/build.js && node tools/test/crossing-crowd.js
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('./game-server');

const root = path.resolve(__dirname, '../..');
const output = path.join(root, 'dist/check/crossing-crowd');
const scenes = [
  { name: '가족', title: /가족/, at: 0 },
  { name: '가축', title: /소와 양/, at: 6 },
  { name: '짐', title: /은금/, at: 12 },
  { name: '합류', title: /모이/, at: 18 },
  { name: '대행렬', title: /대행렬/, at: 24 }
];
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const entry = page => button(page, '건너는 행렬 자세히 보기');
const sea = page => page.locator('video.sea-film:visible');

// 원래 영상만 원하는 시각에 놓는다. 관찰 영상의 시각은 장면 단추만 바꿀 수 있다.
async function seekSea(page, video, time) {
  await video.evaluate((v, at) => {
    v.pause();
    v.currentTime = at;
  }, time);
  await page.waitForFunction(([v, at]) => !v.seeking && Math.abs(v.currentTime - at) < 0.01, [video, time]);
}

async function checkViewport(page) {
  const size = await page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]);
  assert.deepEqual(size, [page.viewportSize().width, page.viewportSize().width], '휴대폰 뷰포트와 화면 너비');
}

async function readyVideo(page, locator) {
  await locator.waitFor();
  const video = await locator.elementHandle();
  await page.waitForFunction(v => {
    if (v.error) throw new Error('미디어 로딩 실패 ' + v.error.message);
    return !v.seeking && v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
  }, video);
  return video;
}

async function checkFile(video, name, duration) {
  const expected = createHash('sha256').update(await fs.readFile(path.join(root, 'web/assets/film', name))).digest('hex');
  const media = await video.evaluate(async v => {
    const response = await fetch(v.currentSrc);
    if (!response.ok) throw new Error('영상 소스 읽기 실패 ' + response.status);
    const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
    return {
      sha256: Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join(''),
      width: v.videoWidth, height: v.videoHeight, duration: v.duration,
      protocol: new URL(v.currentSrc).protocol
    };
  });
  assert.equal(media.sha256, expected, name + '과 실제 재생 소스의 SHA-256');
  assert.deepEqual([media.width, media.height], [768, 512], name + ' 해상도');
  assert.ok(Math.abs(media.duration - duration) < 0.06, name + ' 길이 ' + media.duration);
  return media;
}

// currentTime 변화만으로는 디코딩을 증명할 수 없어 같은 구간의 서로 다른 표시 프레임을 기다린다.
async function frames(video, start, end) {
  return video.evaluate((v, [from, until]) => new Promise((resolve, reject) => {
    let first, callback;
    const timer = setTimeout(() => {
      v.cancelVideoFrameCallback(callback);
      reject(new Error('표시 프레임 대기 초과 · 구간 ' + from + '~' + until + '초 · 실제 ' + v.currentTime));
    }, 6000);
    function sample(now, frame) {
      if (!v.paused && frame.mediaTime >= from - 0.05 && frame.mediaTime < until) {
        if (first !== undefined && frame.mediaTime > first) {
          clearTimeout(timer);
          resolve([first, frame.mediaTime]);
          return;
        }
        first = frame.mediaTime;
      }
      callback = v.requestVideoFrameCallback(sample);
    }
    callback = v.requestVideoFrameCallback(sample);
  }), [start, end]);
}

async function checkBoundaries(page, video, report) {
  for (const [time, visible] of [[16.95, false], [17, true], [25.95, true], [26, false]]) {
    report.step = '홍해 ' + time + '초 입구 ' + (visible ? '표시' : '숨김');
    await seekSea(page, video, time);
    await entry(page).waitFor({ state: visible ? 'visible' : 'hidden' });
    report.boundaries.push({ time, visible });
  }
}

async function choose(page, video, scene, playing, report) {
  report.step = scene.name + ' 선택 · 기대 ' + scene.at + '초';
  const seek = await video.evaluateHandle(v => {
    const result = {};
    v.addEventListener('seeked', () => {
      result.time = v.currentTime;
      result.playing = !v.paused;
    }, { once: true });
    return result;
  });
  const choice = button(page, new RegExp('^' + scene.name + '(?:,|$)'));
  await choice.tap();
  await page.waitForFunction(result => Number.isFinite(result.time), seek);
  const state = await seek.jsonValue();
  await seek.dispose();
  assert.equal(state.playing, playing, scene.name + ' 선택 뒤 재생 상태');
  assert.ok(state.time >= scene.at - 0.05 && state.time <= scene.at + (playing ? 0.75 : 0.05),
    scene.name + ' 기대 ' + scene.at + '초 · 실제 ' + state.time + '초');
  assert.equal(await choice.getAttribute('aria-current'), 'time', scene.name + ' 선택 표시');
  await page.getByRole('heading', { name: scene.title, level: 2 }).waitFor();
  if (!playing) await button(page, '재생').tap();
  await video.scrollIntoViewIfNeeded();
  const decoded = await frames(video, scene.at, scene.at + 6);
  if (!playing) await button(page, '일시정지').tap();
  report.choices.push({ scene: scene.name, ...state, frames: decoded });
}

function pausedFrame(video) {
  return video.evaluate(v => {
    const sample = document.createElement('canvas');
    sample.width = 48;
    sample.height = 32;
    sample.getContext('2d').drawImage(v, 0, 0, sample.width, sample.height);
    return sample.toDataURL();
  });
}

async function roundTrip(page, playing, report) {
  const original = await readyVideo(page, sea(page));
  await seekSea(page, original, 20);
  const before = playing ? null : await pausedFrame(original);
  await entry(page).scrollIntoViewIfNeeded();
  if (playing) await original.evaluate(v => v.play());
  // 터치 좌표 계산과 스크롤에 걸린 시간을 제외하고 앱이 실제로 받은 클릭 순간을 기록한다.
  const departure = await original.evaluateHandle(v => {
    const saved = {};
    document.addEventListener('click', () => {
      saved.time = v.currentTime;
      saved.playing = !v.paused;
    }, { once: true, capture: true });
    return saved;
  });
  report.step = '홍해 20초 ' + (playing ? '재생' : '정지') + ' 중 자세히 보기';
  await entry(page).tap();
  const saved = await departure.jsonValue();
  assert.equal(saved.playing, playing, '원래 영상 진입 직전 재생 상태');
  assert.ok(saved.time >= 19.95 && saved.time < 21, '원래 영상 진입 시각 ' + saved.time);
  const back = button(page, '홍해 영상으로 돌아가기');
  await back.waitFor();
  const detail = await readyVideo(page, page.locator('video:visible:not(.sea-film)'));
  assert.ok(await original.evaluate(v => v.paused), '자세히 보기 중 원래 영상 정지');
  if (!playing) report.crowd = await checkFile(detail, 'crossing-crowd.mp4', 30);
  assert.ok(await detail.evaluate(v => v.paused), '동작 줄이기에서 수동 재생');
  if (playing) await button(page, '재생').tap();
  // 마지막에서 처음으로 되감고 중간 장면도 건너뛴다. 자연 재생으로는 이 순서를 통과할 수 없다.
  for (const index of playing ? [1, 4, 0] : [1, 4, 0, 3, 2]) {
    await choose(page, detail, scenes[index], playing, report);
    if (!playing && index === 4 && report.offline) {
      await page.screenshot({ path: path.join(output, report.label + '-crowd.png') });
    }
  }
  await checkViewport(page);
  assert.ok(await original.evaluate(v => v.paused), '장면 선택 후 원래 영상 정지');
  report.step = '홍해로 복귀 · ' + (playing ? '재생' : '정지');
  // Playwright가 다음 화면을 찾는 동안의 정상 재생 시간을 복귀 오차에 넣지 않는다.
  const resume = await page.evaluateHandle(playing => {
    const result = {};
    function onPlaying(event) {
      if (event.target.matches('video.sea-film')) {
        result.time = event.target.currentTime;
        document.removeEventListener('playing', onPlaying, true);
      }
    }
    if (playing) document.addEventListener('playing', onPlaying, true);
    return result;
  }, playing);
  await back.tap();
  const returned = await readyVideo(page, sea(page));
  await entry(page).waitFor();
  await page.waitForFunction(([v, resume]) => !v.seeking && v.paused === !resume, [returned, playing]);
  if (playing) await page.waitForFunction(result => Number.isFinite(result.time), resume);
  const restored = playing ? (await resume.jsonValue()).time : await returned.evaluate(v => v.currentTime);
  await resume.dispose();
  assert.ok(Math.abs(restored - saved.time) < (playing ? 0.75 : 0.05),
    '복귀 시각 기대 ' + saved.time + '초 · 실제 ' + restored + '초');
  if (!playing) assert.equal(await pausedFrame(returned), before, '정지 상태로 복귀한 홍해 20초 프레임');
  assert.ok(await entry(page).evaluate(el => el === document.activeElement), '복귀 후 입구 초점');
  assert.ok(await detail.evaluate(v => v.paused), '닫힌 행렬 영상 정지');
  const decoded = playing ? await frames(returned, saved.time, 26) : [];
  report.returns.push({ playing, from: saved.time, to: restored, frames: decoded });
  if (!playing && report.offline) {
    await returned.scrollIntoViewIfNeeded();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({ path: path.join(output, report.label + '-return.png') });
  }
}

async function playGame(page, report) {
  await button(page, '탐험 시작').tap();
  await page.locator('.tier').first().tap();
  await button(page, '출발 준비 완료').tap();
  await page.getByRole('heading', { name: '출애굽기 시간표' }).waitFor();
  const hubEntry = page.locator('button[data-film="EX-11"]');
  await hubEntry.tap();
  report.step = '기존 홍해 영상 6초 입장 및 재생';
  const original = await readyVideo(page, sea(page));
  const start = await original.evaluate(v => v.currentTime);
  assert.ok(Math.abs(start - 6) < 0.06, 'EX-11 시작 시각 ' + start);
  report.sea = await checkFile(original, 'red-sea.mp4', 48);
  await original.evaluate(v => v.play());
  report.sea.frames = await frames(original, 6, 9);
  await checkViewport(page);
  await checkBoundaries(page, original, report);
  await roundTrip(page, false, report);
  await roundTrip(page, true, report);
  report.step = '시간표로 복귀';
  await button(page, '출애굽기 시간표로 돌아가기').tap();
  await hubEntry.waitFor();
  assert.ok(await hubEntry.evaluate(el => el === document.activeElement), '시간표 EX-11 초점');
}

async function runCase(browser, origin, html, viewport, offline) {
  const label = (offline ? 'offline-' : 'web-') + viewport.width + 'x' + viewport.height;
  const report = { label, offline, browser: browser.version(), step: '게임 입장', boundaries: [], choices: [], returns: [],
    externalRequests: [], errors: [] };
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block', offline });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const url = offline ? pathToFileURL(html).href : origin + '/web/index.html';
  try {
    if (offline) {
      // 로컬 문서의 navigator.onLine 대신 별도 탭에서 실제 HTTP 연결이 거절되는지 확인한다.
      const probe = await context.newPage();
      try { await assert.rejects(probe.goto(origin + '/favicon.ico'), /ERR_INTERNET_DISCONNECTED/); }
      finally { await probe.close(); }
      report.networkProbe = 'ERR_INTERNET_DISCONNECTED';
      context.on('request', req => {
        if (req.isNavigationRequest() && req.url() === url) return;
        if (!/^(data|blob|about):/.test(req.url())) report.externalRequests.push(req.url().slice(0, 240));
      });
      page.on('websocket', ws => report.externalRequests.push(ws.url()));
    }
    page.on('pageerror', err => report.errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') report.errors.push(msg.text().slice(0, 240)); });
    await page.goto(url, { timeout: 30000 });
    await playGame(page, report);
    assert.deepEqual(report.externalRequests, [], '단일 HTML 밖 요청');
    assert.deepEqual(report.errors, [], '브라우저 오류');
    report.step = '통과';
    console.log('통과', label, '장면 선택', report.choices.length, '왕복', report.returns.length);
    return true;
  } catch (error) {
    report.failure = error.message;
    console.error('FAIL', label, report.step, error.message.split('\n')[0]);
    await page.screenshot({ path: path.join(output, label + '-failure.png') }).catch(() => {});
    return false;
  } finally {
    await fs.writeFile(path.join(output, label + '.json'), JSON.stringify(report, null, 2) + '\n');
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ proxy });
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'crossing-crowd-'));
  try {
    const html = path.join(dir, 'preview.html');
    await fs.copyFile(path.join(root, 'dist/preview.html'), html);
    await fs.mkdir(output, { recursive: true });
    const origin = await gameOrigin(browser);
    let passed = 0;
    for (const viewport of [{ width: 360, height: 640 }, { width: 844, height: 390 }]) {
      for (const offline of [false, true]) {
        if (await runCase(browser, origin, html, viewport, offline)) passed++;
      }
    }
    assert.equal(passed, 4, passed + '/4 통과 · dist/check/crossing-crowd/ 참조');
    console.log('no errors');
  } finally {
    await browser.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
