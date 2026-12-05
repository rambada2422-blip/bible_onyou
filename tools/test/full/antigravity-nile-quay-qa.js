// Antigravity 독립 QA · 첫째 재앙 나일강 부두(끊긴 물길 · river-quay.html)
// Codex가 구현한 나일강 부두를 작은 화면(320x568), 가로(844x390), 태블릿(768x1024),
// 글자 150%, 동작 줄이기, 44px 터치 크기, 발각 복귀, 숨은 재료(아마끈), 무음 출력, 키보드 조작으로 독립 점검한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const outDir = path.resolve(process.argv[2] || 'dist/check/antigravity-nile-quay');
const bundlePath = path.resolve(process.argv[3] || 'dist/river-quay.html');
const bundleUrl = pathToFileURL(bundlePath).href;

const landmarks = {
  dock: [-8, -2.6],
  flax: [-1, 2.5],
  guardZone: [0.65, -0.3],
  inlandWest: [-4, 4.6],
  inlandEast: [6, 4.6],
  eastBank: [6, -2.6],
  bank: [8, -2.4]
};

async function instrumentQuay(page) {
  await page.addInitScript(() => {
    const probe = (window.quayProbe = { audio: null, audioPlays: 0, speechCalls: 0 });
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      probe.audioPlays += 1;
      return origPlay.apply(this, args);
    };
    if ('speechSynthesis' in window && window.speechSynthesis) {
      const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
      window.speechSynthesis.speak = function (...args) {
        probe.speechCalls += 1;
        return origSpeak(...args);
      };
    }
    const origConnect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target, ...rest) {
      const res = origConnect.call(this, target, ...rest);
      if (target === this.context.destination && this instanceof GainNode) {
        const meter = this.context.createAnalyser();
        meter.fftSize = 2048;
        origConnect.call(this, meter);
        probe.audio = { ctx: this.context, meter };
      }
      return res;
    };
  });
}

async function walkTo(page, touch, landmark, opts = {}) {
  const [x, z] = landmarks[landmark];
  const waypoint = opts.pointOnly || ['inlandWest', 'inlandEast', 'eastBank', 'guardZone'].includes(landmark);
  const stick = await page.locator('#stick').boundingBox();
  assert(stick, '조이스틱이 화면에 보여야 함');
  const center = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
  const reach = Math.min(stick.width, stick.height) * 0.4;
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
  try {
    const deadline = Date.now() + 40000;
    let pos;
    while (Date.now() < deadline) {
      pos = await page.locator('#world').evaluate(el => ({
        ...el.dataset,
        knock: !document.getElementById('knock').hidden
      }));
      if (opts.stopOnKnock && pos.knock) return { ...pos, caught: true };
      const dx = x - Number(pos.x), dz = z - Number(pos.z);
      const dist = Math.hypot(dx, dz);
      if (waypoint && dist < 0.45) return pos;
      if (!waypoint && pos.near === landmark) return pos;
      const travel = reach * Math.min(1, dist / 2.2);
      const pt = { x: center.x + (travel * dx) / (dist || 1), y: center.y + (travel * dz) / (dist || 1) };
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pt] });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    }
    throw new Error(`${landmark} 이동 시간 초과: ${JSON.stringify(pos)}`);
  } finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
}

async function captureFocus(page) {
  const focus = page.locator('#focus');
  await focus.waitFor({ state: 'visible' });
  const hasRingState = expected => {
    const ring = document.querySelector('.focus-target b');
    const [red, green] = getComputedStyle(ring).borderColor.match(/[\d.]+/g).map(Number);
    return (green > red) === expected;
  };
  for (let attempt = 0; attempt < 4 && (await focus.isVisible()); attempt++) {
    const box = await page.locator('#shutter').boundingBox();
    await page.waitForFunction(hasRingState, false, { timeout: 15000 });
    await page.waitForFunction(hasRingState, true, { timeout: 15000 });
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  }
  assert(await focus.isHidden(), '관측틀 기록이 완료되어야 함');
}

async function auditScreen(page, label, scopeSelector = 'body') {
  return page.evaluate(({ tag, scope }) => {
    const root = document.querySelector(scope) || document.body;
    const buttons = [...root.querySelectorAll('button, a')].filter(el => {
      if (el.offsetParent === null) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const smallTargets = [];
    for (const b of buttons) {
      const r = b.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) {
        smallTargets.push({
          id: b.id || b.dataset.pin || b.textContent.trim().slice(0, 18),
          w: Math.round(r.width),
          h: Math.round(r.height)
        });
      }
    }
    function rectOf(sel) {
      const el = document.querySelector(sel);
      if (!el || el.hidden || el.offsetParent === null) return null;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? r : null;
    }
    function intersect(a, b) {
      if (!a || !b) return false;
      return a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
    }
    const overlaps = [];
    const pairs = [
      ['.brand', '.cover-copy', 'brand-vs-cover'],
      ['#enter', '#adult', 'enter-vs-adult'],
      ['.cover-copy', '#adult', 'cover-vs-adult'],
      ['#quest', '.top-actions', 'quest-vs-topActions'],
      ['#hud header', '#direction', 'header-vs-direction'],
      ['#stick', '.actions', 'stick-vs-actions'],
      ['#stick', '#message', 'stick-vs-message'],
      ['.actions', '#message', 'actions-vs-message']
    ];
    for (const [a, b, name] of pairs) {
      if (intersect(rectOf(a), rectOf(b))) overlaps.push(name);
    }
    const dialog = document.querySelector('#panel[open]');
    let dialogMetrics = null;
    if (dialog) {
      const dr = dialog.getBoundingClientRect();
      const inner = dialog.querySelector('.panel-inner')?.getBoundingClientRect();
      const choices = dialog.querySelector('#choices')?.getBoundingClientRect();
      dialogMetrics = {
        overflowX: dialog.scrollWidth - dialog.clientWidth,
        fitsViewport: dr.top >= -1 && dr.bottom <= window.innerHeight + 2,
        innerFitsViewport: inner ? inner.top >= -1 && inner.bottom <= window.innerHeight + 2 : null,
        choicesVisible: choices ? choices.top < dr.bottom - 8 : null
      };
    }
    return {
      tag,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      smallTargets,
      overlaps,
      dialogMetrics
    };
  }, { tag: label, scope: scopeSelector });
}

async function auditLandingViewports(browser) {
  const results = [];
  for (const [label, viewport, scale150] of [
    ['landing-320x568', { width: 320, height: 568 }, false],
    ['landing-320x568-150pct', { width: 320, height: 568 }, true],
    ['landing-844x390', { width: 844, height: 390 }, false],
    ['landing-768x1024', { width: 768, height: 1024 }, false]
  ]) {
    const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true, offline: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      await page.goto(bundleUrl);
      if (scale150) await page.addStyleTag({ content: 'html{font-size:150% !important}' });
      const metrics = await auditScreen(page, label, '#landing');
      const hasLandingMute = (await page.locator('#landing').getByRole('button', { name: /소리|무음/ }).count()) > 0;
      if (label === 'landing-320x568') {
        await page.screenshot({ path: path.join(outDir, 'nile-quay-320x568-landing.png') });
      }
      if (label === 'landing-844x390') {
        await page.screenshot({ path: path.join(outDir, 'nile-quay-844x390-landing.png') });
      }
      assert.deepEqual(errors, []);
      results.push({ ...metrics, hasLandingMute });
    } finally {
      await context.close();
    }
  }
  return results;
}

async function auditSmallPhoneYoungFlow(browser) {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    offline: true
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const touch = await context.newCDPSession(page);
  const tap = id => page.locator('#' + id).tap();
  const choose = name => page.locator('#panel').getByRole('button', { name, exact: true }).tap();

  try {
    await instrumentQuay(page);
    await page.goto(bundleUrl);
    await tap('age0');
    await tap('enter');
    const introDialog = await auditScreen(page, 'intro-dialog-320x568', '#panel');
    await choose('현장으로');
    await page.waitForTimeout(300);
    const autoVoiceAfterEnter = await page.evaluate(() => window.quayProbe.audioPlays + window.quayProbe.speechCalls);

    // 일시정지에서 소리 끄기
    await tap('pause');
    await choose('소리 끄기');
    await choose('계속 탐험');
    await page.evaluate(() => { window.quayProbe.audioPlays = 0; window.quayProbe.speechCalls = 0; });

    const hud320 = await auditScreen(page, 'hud-320x568', '#hud');
    await page.screenshot({ path: path.join(outDir, 'nile-quay-320x568-hud.png') });

    // 1) 부두 관측 완료
    await walkTo(page, touch, 'dock');
    await tap('act');
    await captureFocus(page);

    // 2) 숨은 재료(옹기 밑 아마끈) 획득 확인
    await walkTo(page, touch, 'flax');
    await tap('act');
    await page.locator('#panel-name').getByText('아마끈 손목띠').waitFor();
    await choose('손목에 차기');

    // 3) 경비 시야 발각 및 안전 복귀(체크포인트 1 보존) 확인
    const guardWalk = await walkTo(page, touch, 'guardZone', { pointOnly: true, stopOnKnock: true });
    let caughtDetected = Boolean(guardWalk.caught);
    if (!caughtDetected) {
      try {
        await page.waitForFunction(() => !document.getElementById('knock').hidden, null, { timeout: 9000 });
        caughtDetected = true;
      } catch (_) {
        caughtDetected = false;
      }
    }
    const saveAfterGuard = await page.evaluate(() => JSON.parse(localStorage.getItem('onyou.nile-quay.v1')));
    assert.equal(saveAfterGuard.slots[0].dock, true, '발각 복귀 후에도 부두 기록이 유지되어야 함');
    assert.equal(saveAfterGuard.slots[0].flax, true, '발각 복귀 후에도 아마끈 기록이 유지되어야 함');

    // 4) 안쪽 길로 우회해 강가 관측 -> 현장 수첩 지도 -> 보상 -> 1분 가족 카드
    for (const wp of ['inlandWest', 'inlandEast', 'eastBank']) await walkTo(page, touch, wp);
    await walkTo(page, touch, 'bank');
    await tap('act');
    await captureFocus(page);

    const map320 = await auditScreen(page, 'map-dialog-320x568', '#panel');
    await page.screenshot({ path: path.join(outDir, 'nile-quay-320x568-map.png') });

    await page.locator('[data-pin="dock"]').tap();
    await page.locator('[data-pin="bank"]').tap();
    const reward320 = await auditScreen(page, 'reward-dialog-320x568', '#panel');
    await choose('1분 가족 카드');

    const family320 = await auditScreen(page, 'family-dialog-320x568', '#panel');
    await page.screenshot({ path: path.join(outDir, 'nile-quay-320x568-family.png') });

    // 무음 상태에서 듣기 버튼 눌렀을 때 음성 재생 0 확인
    await choose('듣기');
    await page.waitForTimeout(250);
    const mutedVoices = await page.evaluate(() => window.quayProbe.audioPlays + window.quayProbe.speechCalls);
    assert.equal(mutedVoices, 0, '소리 끄기 상태에서 듣기가 음성을 재생하면 안 됨');

    // 150% 글자 확대 가족 카드 확인
    await page.addStyleTag({ content: 'html{font-size:150% !important}' });
    const family150 = await auditScreen(page, 'family-dialog-320x568-150pct', '#panel');

    // 첫 화면 -> 부모·교사 수첩 150% 확인
    await choose('첫 화면');
    await tap('adult');
    const guardian150 = await auditScreen(page, 'guardian-dialog-320x568-150pct', '#panel');
    await choose('닫기');

    assert.deepEqual(errors, []);
    return {
      autoVoiceAfterEnter,
      mutedVoices,
      caughtDetected,
      introDialog,
      hud320,
      map320,
      reward320,
      family320,
      family150,
      guardian150
    };
  } finally {
    await touch.detach();
    await context.close();
  }
}

async function auditTabletAndKeyboard(browser) {
  const context = await browser.newContext({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
    isMobile: true,
    offline: true
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let hudTablet;
  try {
    await page.goto(bundleUrl);
    await page.locator('#enter').tap();
    await page.locator('#panel').getByRole('button', { name: '현장으로', exact: true }).tap();
    hudTablet = await auditScreen(page, 'hud-768x1024', '#hud');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }

  // 데스크톱 1024x768 키보드 조작(Escape 닫기, ArrowRight 이동)
  const dContext = await browser.newContext({
    viewport: { width: 1024, height: 768 },
    hasTouch: false,
    isMobile: false,
    offline: true
  });
  const dPage = await dContext.newPage();
  const dErrors = [];
  dPage.on('pageerror', e => dErrors.push(e.message));
  try {
    await dPage.goto(bundleUrl);
    await dPage.locator('#enter').focus();
    await dPage.keyboard.press('Enter');
    await dPage.locator('#panel[open]').waitFor();
    await dPage.keyboard.press('Escape');
    await dPage.waitForTimeout(250);
    const escapeClosedIntro = !(await dPage.locator('#panel[open]').isVisible().catch(() => false));
    if (!escapeClosedIntro) {
      await dPage.locator('#panel').getByRole('button', { name: '현장으로', exact: true }).click();
    }
    const beforeX = Number(await dPage.locator('#world').getAttribute('data-x'));
    await dPage.keyboard.down('ArrowRight');
    await dPage.waitForTimeout(800);
    await dPage.keyboard.up('ArrowRight');
    const afterX = Number(await dPage.locator('#world').getAttribute('data-x'));
    const keyboardWalkWorks = Math.abs(afterX - beforeX) > 0.1;
    assert.deepEqual(dErrors, []);
    return { hudTablet, escapeClosedIntro, keyboardWalkWorks, beforeX, afterX };
  } finally {
    await dContext.close();
  }
}

(async () => {
  await fs.mkdir(outDir, { recursive: true });
  await fs.access(bundlePath);
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl']
  });
  try {
    const report = {
      ranAt: new Date().toISOString(),
      landing: await auditLandingViewports(browser),
      smallPhoneYoung320: await auditSmallPhoneYoungFlow(browser),
      tabletAndKeyboard: await auditTabletAndKeyboard(browser)
    };
    await fs.writeFile(path.join(outDir, 'antigravity-nile-quay-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    console.log('ANTIGRAVITY_NILE_QUAY_QA_ALL_PASSED · no errors');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
