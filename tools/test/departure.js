// node tools/build.js && node tools/test/departure.js
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('./game-server');

const root = path.resolve(__dirname, '../..');
const output = path.join(root, 'dist/check/departure');
const filmPath = 'assets/film/departure.mp4';
const picturePath = 'assets/departure/observe/luggage.jpg';
const filmName = '애굽을 떠나는 행렬';
const objects = [
  { name: '반죽 그릇', chapter: 0, clue: /반죽/ },
  { name: '은금 물품', chapter: 1, clue: /은.*금/ },
  { name: '의복', chapter: 1, clue: /옷|의복/ }
];
const chapters = [
  { ref: /출(?:애굽기)?\s*12\s*:\s*34(?!\s*[-–~0-9])/, scene: /반죽|그릇/ },
  { ref: /출(?:애굽기)?\s*12\s*:\s*35\s*[-–~]\s*36/, scene: /은금|은과 금|은\s?물품|은그릇|금붙이|은붙이|의복/ },
  { ref: /출(?:애굽기)?\s*12\s*:\s*37\s*[-–~]\s*38/, scene: /가족|아이|가축|양\s?떼|소\s?떼/ },
  { ref: /출(?:애굽기)?\s*12\s*:\s*37\s*[-–~]\s*38/, scene: /행렬|대열|지평선|숙곳|큰 무리/ }
];
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });

async function openEntrance(page, route) {
  await button(page, '탐험 시작').tap();
  await page.locator('.tier').first().tap();
  await button(page, '출발 준비 완료').tap();
  await page.getByRole('heading', { name: '출애굽기 시간표' }).waitFor();
  if (route === 'passover') {
    await button(page, /열 가지 재앙과 유월절/).tap();
    for (let plague = 1; plague <= 9; plague++) {
      await page.getByRole('heading', { name: new RegExp('^' + plague + '번째 재앙') }).waitFor();
      for (const spot of await page.locator('.po-spots button').all()) await spot.tap();
      await button(page, plague === 9 ? '유월절을 준비하는 집으로' : '다음 재앙 살펴보기').tap();
    }
    for (const pin of await page.locator('.po-pins button').all()) await pin.tap();
    await button(page, '그 밤의 기록으로').tap();
    await button(page, '바로의 소식 읽기').tap();
    await button(page, '떠나는 길 살펴보기').tap();
    await page.getByRole('heading', { name: '애굽을 떠나다', exact: true }).waitFor();
  }
  // EX-08 행 이외의 바로가기가 잘못 연결되어도 통과하지 않게 한다.
  const entrance = route === 'timeline'
    ? page.locator('[data-film="EX-08"]').and(button(page, new RegExp(filmName)))
    : button(page, filmName);
  await entrance.tap();
  return entrance;
}

// 실제 표시 중인 요소의 원본을 게임에 납품된 파일과 바이트 단위로 대조한다.
async function checkMedia(element, asset) {
  const expected = createHash('sha256').update(await fs.readFile(path.join(root, 'web', asset))).digest('hex');
  const actual = await element.evaluate(async el => {
    if (el instanceof HTMLImageElement) {
      await el.decode();
      if (!el.naturalWidth || !el.naturalHeight) throw new Error('관찰 그림 디코딩 실패');
    }
    const response = await fetch(el.currentSrc);
    if (!response.ok) throw new Error('재생 자산 읽기 실패 ' + response.status);
    const hash = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  });
  assert.equal(actual, expected, asset + '와 화면에 표시한 파일이 다릅니다');
}

async function atTime(page, seconds) {
  try {
    await page.waitForFunction(t => {
      const v = document.querySelector('video');
      return v && !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - t) < 0.06;
    }, seconds);
  } catch (error) {
    const actual = await page.locator('video').evaluate(v => v.currentTime);
    throw new Error('재생 위치 기대 ' + seconds + '초, 실제 ' + actual + '초', { cause: error });
  }
}

async function seek(page, seconds) {
  await page.locator('video').evaluate((v, t) => { v.currentTime = t; }, seconds);
  await atTime(page, seconds);
}

async function checkCaption(page, index) {
  const { ref, scene } = chapters[index];
  const caption = page.locator('.departure-caption');
  await caption.getByText(ref).waitFor();
  const line = caption.locator('.departure-line');
  await line.waitFor();
  const text = await line.innerText();
  assert.match(text, scene, (index + 1) + '번째 장면 자막');
  const cue = await page.locator('video').evaluate((v, i) => {
    const cue = v.textTracks[0]?.cues?.[i];
    return cue && [cue.startTime, cue.endTime, cue.text];
  }, index);
  assert.deepEqual(cue, [index * 6, (index + 1) * 6, text], '영상 자막 시간과 화면 자막');
  return text;
}

async function playFrames(page) {
  const start = await page.locator('video:visible').evaluate(async v => {
    const sample = [v.currentTime, v.getVideoPlaybackQuality().totalVideoFrames];
    await v.play();
    return sample;
  });
  await page.waitForFunction(([time, frames]) => {
    const v = document.querySelector('video');
    return !v.paused && v.currentTime > time + 0.15 && v.getVideoPlaybackQuality().totalVideoFrames > frames;
  }, start);
}

async function inspectObjects(page, keyboard) {
  const overview = page.getByRole('group', { name: '그림 속 물건' }).getByRole('img');
  await overview.waitFor();
  await checkMedia(overview, picturePath);
  const fullWidth = (await overview.boundingBox()).width;
  for (const { name, chapter, clue } of objects) {
    const item = button(page, name);
    if (keyboard) {
      await page.keyboard.press('Tab');
      assert.ok(await item.evaluate(el => el === document.activeElement), name + ' 키보드 이동');
      await page.keyboard.press('Enter');
    } else {
      await item.tap();
    }
    const title = page.getByRole('heading', { name, exact: true });
    await title.waitFor();
    assert.ok(await title.evaluate(el => el === document.activeElement), name + ' 상세 제목 초점');
    const detail = page.locator('.dep-observe-closeup img');
    await checkMedia(detail, picturePath);
    assert.ok((await detail.boundingBox()).width > fullWidth, name + ' 그림 확대');
    assert.match(await page.locator('.dep-observe-ref').innerText(), chapters[chapter].ref);
    assert.match(await page.locator('.dep-observe-line').innerText(), clue);
    await button(page, '전체 그림으로 돌아가기').tap();
    assert.ok(await item.evaluate(el => el === document.activeElement), name + ' 단추 초점 복구 실패');
  }
}

async function observeAndReturn(page, playing, keyboard) {
  const activity = button(page, '떠나는 짐 살펴보기');
  const previousVideo = await page.locator('video').elementHandle();
  // 브라우저가 실제 탭을 전달한 시각을 측정한다.
  const [leftAt] = await Promise.all([
    activity.evaluate(el => new Promise(resolve => el.addEventListener('click',
      () => resolve(document.querySelector('video').currentTime), { capture: true, once: true }))),
    activity.tap()
  ]);
  await button(page, objects[0].name).waitFor();
  assert.ok(await previousVideo.evaluate(v => v.paused), '관찰 중 영상 일시정지');
  await previousVideo.dispose();
  if (!playing) await inspectObjects(page, keyboard);
  await button(page, '영상으로 돌아가기').tap();
  const video = page.locator('video:visible');
  await video.waitFor();
  await page.waitForFunction(wasPlaying => {
    const v = document.querySelector('video');
    return v && !v.seeking && v.readyState >= 2 && v.paused === !wasPlaying;
  }, playing);
  const time = await video.evaluate(v => v.currentTime);
  assert.ok(Math.abs(time - leftAt) <= (playing ? 0.8 : 0.12), '영상 복귀 기대 ' + leftAt + '초, 실제 ' + time + '초');
  assert.ok(await activity.evaluate(el => el === document.activeElement), '관찰 단추 초점 복구 실패');
  await checkCaption(page, Math.floor(leftAt / 6));
}

async function checkPlayer(page, route) {
  const video = page.locator('video:visible');
  await video.waitFor();
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
  const metadata = await video.evaluate(v => [v.duration, v.videoWidth, v.videoHeight, v.paused]);
  assert.deepEqual(metadata, [24, 768, 512, true], '24초 영상의 규격과 동작 줄이기 초기 상태');
  await checkMedia(video, filmPath);
  await atTime(page, 0);
  await checkCaption(page, 0);
  assert.equal(await video.evaluate(v => v.textTracks[0]?.cues?.length), 4);
  const captions = [];
  await seek(page, 20.5);
  for (let index = 0; index < chapters.length; index++) {
    if (index) {
      await seek(page, index * 6 - 0.1);
      assert.equal(await checkCaption(page, index - 1), captions[index - 1]);
    }
    await button(page, new RegExp('^' + index * 6 + '초')).tap();
    await atTime(page, index * 6);
    captions.push(await checkCaption(page, index));
  }
  assert.equal(new Set(captions).size, 4, '서로 다른 네 구간 설명');
  await seek(page, 7.5);
  await checkCaption(page, 1);
  await observeAndReturn(page, false, route === 'passover');
  await seek(page, 13);
  await playFrames(page);
  await observeAndReturn(page, true);
  await video.evaluate(v => { v.currentTime = v.duration - 0.6; });
  await page.waitForFunction(() => document.querySelector('video').ended);
  await button(page, '처음부터 다시 보기').tap();
  await page.waitForFunction(() => {
    const v = document.querySelector('video');
    return !v.paused && v.currentTime > 0 && v.currentTime < 3;
  });
  await checkCaption(page, 0);

  // 다시 보기로 네 컷을 끊김 없이 재생하고 브라우저가 화면에 전달한 프레임을 센다.
  await video.evaluate(v => {
    v.playbackRate = 3;
    v.presentedByChapter = [0, 0, 0, 0];
    function countFrame(now, frame) {
      const index = Math.floor(frame.mediaTime / 6);
      if (index < 4) v.presentedByChapter[index]++;
      if (!v.ended) v.requestVideoFrameCallback(countFrame);
    }
    v.requestVideoFrameCallback(countFrame);
  });
  await page.waitForFunction(() => document.querySelector('video').ended, null, { timeout: 25000 });
  const frames = await video.evaluate(v => v.presentedByChapter);
  assert.ok(frames.every(count => count > 1), '구간별 실제 표시 프레임 ' + frames.join('/'));
  return frames;
}

async function runCase(browser, viewport, route, url, offline, html) {
  const label = [offline ? 'offline' : 'web', viewport.width + 'x' + viewport.height, route].join('-');
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', offline, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const issues = [];
  page.on('pageerror', error => issues.push(error.message));
  const localDocument = 'https://departure.invalid/preview.html';
  let documentURL = url;
  context.on('request', req => {
    if (offline && /^(https?|file):/.test(req.url()) && req.url() !== documentURL) {
      issues.push('단일 파일 외 요청 ' + req.url().slice(0, 200));
    }
  });
  try {
    try {
      await page.goto(url, { timeout: 30000 });
    } catch (error) {
      if (!offline || !error.message.includes('ERR_BLOCKED_BY_ADMINISTRATOR')) throw error;
      // 관리형 Chromium에서 file: 열기가 제한될 때도 첫 문서 바이트만 디스크에서 전달한다.
      // 오프라인 상태를 유지하므로 이후의 미디어·그림 요청은 네트워크를 쓸 수 없다.
      documentURL = localDocument;
      await page.route(localDocument, r => r.fulfill({ path: html, contentType: 'text/html; charset=utf-8' }), { times: 1 });
      await page.goto(localDocument, { timeout: 30000 });
      console.log(label, '오프라인 HTML을 디스크에서 브라우저로 전달');
    }
    assert.equal(await page.evaluate(() => navigator.onLine), !offline);
    const entrance = await openEntrance(page, route);
    const frames = await checkPlayer(page, route);
    await button(page, '이전 화면으로 돌아가기').tap();
    assert.ok(await entrance.evaluate(el => el === document.activeElement), '입구 초점 복구 실패');
    if (route === 'passover') await button(page, '탐험 기록 다시 읽기').waitFor();
    assert.deepEqual(issues, []);
    console.log('통과', label, '구간별 표시 프레임', frames.join('/'));
    return true;
  } catch (error) {
    console.error('FAIL', label, error.message, issues.join('\n'));
    await fs.mkdir(output, { recursive: true });
    const screen = await page.locator('body').innerText({ timeout: 1000 }).catch(() => '화면 읽기 실패');
    await fs.writeFile(path.join(output, label + '.txt'), [label, error.message, ...issues, screen].join('\n'));
    try {
      await page.screenshot({ path: path.join(output, label + '.png'), timeout: 10000 });
      console.error('화면: dist/check/departure/' + label + '.png');
    } catch (captureError) {
      console.error('화면 저장 실패', captureError.message);
    }
    return false;
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ proxy });
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ex08-offline-'));
  try {
    const html = path.join(dir, 'preview.html');
    await fs.copyFile(path.join(root, 'dist/preview.html'), html);
    const origin = await gameOrigin(browser);
    let failures = 0;
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
      for (const offline of [false, true]) {
        const url = offline ? pathToFileURL(html).href : origin + '/index.html';
        for (const route of ['timeline', 'passover']) {
          if (!await runCase(browser, viewport, route, url, offline, html)) failures++;
        }
      }
    }
    assert.equal(failures, 0, failures + '/8 조합 실패 · 화면과 실제 결과: dist/check/departure/');
    console.log('no errors');
  } finally {
    await browser.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
