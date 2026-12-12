// 04·18 Antigravity 독립 QA · 고센(4재앙)·강기슭(1재앙)·호렙 프롤로그
// 게임 코드와 별도인 독립 검증 스크립트: 작은 화면(320x568), 가로(844x390), 태블릿(768x1024),
// 글자 150%, 동작 줄이기, 경계 연령(10·11·14·15), 8~10세 무음 완주, 역방향·발각 복귀, 키보드 조작을 점검한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { joystick, walkTo } = require('../mobile-stick');

const outDir = path.resolve(process.argv[2] || 'dist/check/antigravity-qa');
const goshenBundle = path.resolve(process.argv[3] || 'dist/goshen.html');
const sha256 = text => createHash('sha256').update(text).digest('hex');
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const saved = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);

async function instrumentGoshen(page) {
  await page.addInitScript(() => {
    const probe = (window.borderProbe = window.qaProbe = { frame: null, audio: null, voices: 0 });
    Object.defineProperty(window, 'GoshenWorld', {
      configurable: true,
      set(world) {
        Object.defineProperty(window, 'GoshenWorld', {
          configurable: true,
          writable: true,
          value: {
            ...world,
            create(canvas, options) {
              const onFrame = options.onFrame;
              return world.create(canvas, {
                ...options,
                onFrame(info) {
                  probe.frame = info;
                  return onFrame(info);
                }
              });
            }
          }
        });
      }
    });
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      probe.voices += 1;
      return origPlay.apply(this, args);
    };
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

async function sampleAudioStats(page, ms = 700) {
  return page.evaluate(async duration => {
    let peak = 0;
    const rmsList = [];
    const end = performance.now() + duration;
    do {
      const audio = window.qaProbe?.audio;
      if (audio && audio.ctx.state === 'running') {
        const buf = new Float32Array(audio.meter.fftSize);
        audio.meter.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = Math.abs(buf[i]);
          if (v > peak) peak = v;
          sum += buf[i] * buf[i];
        }
        rmsList.push(Math.sqrt(sum / buf.length));
      } else {
        rmsList.push(0);
      }
      await new Promise(r => setTimeout(r, 50));
    } while (performance.now() < end);
    const rms = rmsList.reduce((a, b) => a + b, 0) / Math.max(1, rmsList.length);
    return { peak: Number(peak.toFixed(5)), rms: Number(rms.toFixed(5)) };
  }, ms);
}

async function checkHudLayout(page, label) {
  return page.evaluate(tag => {
    const ids = ['#gs-notes', '#gs-help', '#gs-sound', '#gs-hide', '#gs-action'];
    const rects = {};
    const smallTargets = [];
    for (const sel of ids) {
      const el = document.querySelector(sel);
      if (!el || el.hidden) continue;
      const r = el.getBoundingClientRect();
      rects[sel] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      if (r.width < 44 || r.height < 44) smallTargets.push({ sel, w: Math.round(r.width), h: Math.round(r.height) });
    }
    const stick = document.querySelector('#gs-stick')?.getBoundingClientRect();
    const top = document.querySelector('.gs-hud-top')?.getBoundingClientRect();
    const actions = document.querySelector('.gs-actions')?.getBoundingClientRect();
    const overlaps = [];
    function intersect(a, b) {
      if (!a || !b) return false;
      return a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
    }
    if (intersect(stick, actions)) overlaps.push('stick-vs-actions');
    if (intersect(top, stick)) overlaps.push('hudTop-vs-stick');
    if (intersect(top, actions)) overlaps.push('hudTop-vs-actions');
    return {
      tag,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      smallTargets,
      overlaps,
      rects
    };
  }, label);
}

async function checkDialogLayout(page, label) {
  return page.evaluate(tag => {
    const panel = document.querySelector('#gs-panel');
    const sheet = document.querySelector('#gs-panel .gs-sheet');
    if (!panel || !sheet) return { tag, visible: false };
    const pr = panel.getBoundingClientRect();
    const r = sheet.getBoundingClientRect();
    const buttons = [...sheet.querySelectorAll('button, a')].filter(el => el.offsetParent !== null);
    const smallButtons = [];
    for (const b of buttons) {
      const br = b.getBoundingClientRect();
      if (br.height < 44) smallButtons.push({ text: b.innerText.trim().slice(0, 24), h: Math.round(br.height) });
    }
    const q = sheet.querySelector('.gs-question')?.getBoundingClientRect();
    const firstChoice = sheet.querySelector('.gs-choices button')?.getBoundingClientRect();
    return {
      tag,
      visible: true,
      overflowX: sheet.scrollWidth - sheet.clientWidth,
      pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      sheetFitsViewport: r.top >= -1 && r.bottom <= window.innerHeight + 2,
      questionVisibleInCard: q ? q.bottom <= pr.bottom + 2 : null,
      firstChoiceVisibleInCard: firstChoice ? firstChoice.top < pr.bottom - 10 : null,
      smallButtons
    };
  }, label);
}

async function openGoshen(browser, origin, opts = {}) {
  const page = await browser.newPage({
    viewport: opts.viewport || { width: 320, height: 568 },
    hasTouch: opts.hasTouch !== false,
    isMobile: opts.isMobile !== false,
    reducedMotion: opts.reducedMotion || 'no-preference',
    deviceScaleFactor: 1
  });
  page.setDefaultTimeout(22000);
  page.setDefaultNavigationTimeout(60000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  if (opts.useBundle !== false) {
    await page.route('**/goshen.html', r => r.fulfill({ path: goshenBundle, contentType: 'text/html;charset=utf-8' }));
  }
  if (opts.legacy) {
    await page.addInitScript(st => {
      if (!localStorage.getItem('bo_demo_v1')) localStorage.setItem('bo_demo_v1', JSON.stringify(st));
    }, opts.legacy);
  }
  await instrumentGoshen(page);
  await page.goto(origin + (opts.url || '/goshen.html'), { waitUntil: 'domcontentloaded' });
  return { page, errors };
}

async function auditGoshenBoundaryAges(browser, origin) {
  const cases = [
    { age: 10, expected: 'young' },
    { age: 11, expected: 'middle' },
    { age: 13, expected: 'middle' },
    { age: 14, expected: 'older' },
    { age: 15, expected: 'older' },
    { age: 17, expected: 'older' },
    { age: 18, expected: 'older' },
    { age: 19, expected: 'older' },
    { age: null, expected: null }
  ];
  const results = [];
  for (const c of cases) {
    const profile = c.age === null ? { tier: 't3' } : { tier: 't2', profile: { age: c.age } };
    const { page, errors } = await openGoshen(browser, origin, { legacy: profile });
    try {
      if (c.expected) {
        await page.locator('#gs-action').waitFor();
        const st = await saved(page, 'bo_goshen_v1');
        assert.equal(st.tier, c.expected, `age ${c.age} should map to ${c.expected}, got ${st.tier}`);
      } else {
        await button(page, /11.*13세/).waitFor();
        assert.equal(await page.locator('#gs-panel').isVisible(), true);
      }
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1'))), profile);
      assert.deepEqual(errors, []);
      results.push({ age: c.age ?? '미지정(t3)', expected: c.expected ?? '연령선택화면', actual: c.expected ?? '연령선택화면', pass: true });
    } finally {
      await page.close();
    }
  }
  return results;
}

async function auditGoshenSilentSmallPhone(browser, origin) {
  const { page, errors } = await openGoshen(browser, origin, {
    viewport: { width: 320, height: 568 },
    reducedMotion: 'reduce'
  });
  const stick = await joystick(page);
  const findings = [];
  try {
    const startDialog = await checkDialogLayout(page, 'goshen-start-320x568');
    if (startDialog.overflowX > 1 || startDialog.smallButtons.length) findings.push(startDialog);

    // 처음부터 무음 설정 후 8~10세 선택
    await button(page, '소리 끄기').tap();
    await button(page, '소리 켜기').waitFor();
    const t0 = Date.now();
    await button(page, /8.*10세/).tap();
    await page.waitForFunction(() => window.qaProbe.frame?.region === 'egypt');

    const hud320 = await checkHudLayout(page, 'goshen-hud-320x568');
    await page.screenshot({ path: path.join(outDir, 'goshen-320x568-hud.png') });

    // 1) 남쪽 우회로로 애굽 집을 보지 않고 고센 밭부터 먼저 방문 (역방향 첫 방문)
    await walkTo(page, stick, -1, 2.2);
    await walkTo(page, stick, 4.5, 0);
    assert.equal(await page.evaluate(() => window.qaProbe.frame.region), 'goshen');
    const peakGoshen = (await sampleAudioStats(page, 600)).peak;
    assert.equal(peakGoshen, 0, `무음 고센에서 오디오 출력: ${peakGoshen}`);
    await page.locator('#gs-action').tap();
    assert.equal((await saved(page, 'bo_goshen_v1')).run.seen.field, true);
    assert.equal((await saved(page, 'bo_goshen_v1')).run.seen.house, false);

    // 2) 다시 애굽으로 돌아와 집 살피기 + 무음 유지 확인
    await walkTo(page, stick, -4.8, 0);
    assert.equal(await page.evaluate(() => window.qaProbe.frame.region), 'egypt');
    const peakEgypt = (await sampleAudioStats(page, 600)).peak;
    assert.equal(peakEgypt, 0, `무음 애굽에서 오디오 출력: ${peakEgypt}`);
    await page.locator('#gs-action').tap();
    assert.equal((await saved(page, 'bo_goshen_v1')).run.seen.house, true);

    // 3) 고센으로 돌아와 짐 묶기 -> 말씀 -> 촬영 -> 가족 카드까지 8~10세 무음 완주
    await walkTo(page, stick, 0, 1.4);
    await page.locator('#gs-action').tap();
    const bar = page.locator('#gs-timing');
    await bar.waitFor({ state: 'visible' });
    const actRect = await page.locator('#gs-action').boundingBox();
    for (let attempt = 0; attempt < 6 && (await bar.isVisible()); attempt++) {
      await page.waitForFunction(() => {
        const needle = document.querySelector('.gs-needle').getBoundingClientRect();
        const win = document.querySelector('.gs-target').getBoundingClientRect();
        const x = needle.x + needle.width / 2;
        return x > win.x + win.width * 0.25 && x < win.x + win.width * 0.75;
      }, null, { polling: 'raf', timeout: 10000 });
      await page.touchscreen.tap(actRect.x + actRect.width / 2, actRect.y + actRect.height / 2);
    }
    await bar.waitFor({ state: 'hidden' });

    await walkTo(page, stick, 4.5, 0);
    await page.locator('#gs-action').tap(); // 짐 내려놓기
    await page.locator('#gs-action').tap(); // 온우 말씀 열기
    await page.locator('#gs-panel').waitFor({ state: 'visible' });
    await button(page, '현장에서 확인하기').tap();

    await walkTo(page, stick, 4.5, 0);
    await page.locator('#gs-action').tap(); // 촬영
    const photoSrc = await page.locator('#gs-panel img.gs-photo').getAttribute('src');
    assert.match(photoSrc, /^data:image\/jpeg;base64,/);
    const photoHash = sha256(photoSrc);
    await button(page, '도감에 담기').tap();

    await page.locator('#gs-panel').getByText('하나님은 어느 땅에 파리 떼가 없게 하셨나요?', { exact: true }).waitFor();
    const elapsedMs = Date.now() - t0;
    const family320 = await checkDialogLayout(page, 'goshen-family-320x568');
    await page.screenshot({ path: path.join(outDir, 'goshen-320x568-family.png') });

    // 150% 글자 확대에서 가족 카드와 보호자 화면 확인
    await page.addStyleTag({ content: 'html{font-size:150% !important}' });
    const family150 = await checkDialogLayout(page, 'goshen-family-320x568-150pct');
    await button(page, '보호자와 읽기').tap();
    const guardian150 = await checkDialogLayout(page, 'goshen-guardian-320x568-150pct');
    assert.equal(sha256(await page.locator('#gs-panel img.gs-photo').getAttribute('src')), photoHash);

    // 가로(844x390) 및 태블릿(768x1024)에서 가족 카드 + 새로고침 복원 확인
    await page.setViewportSize({ width: 844, height: 390 });
    const familyLand = await checkDialogLayout(page, 'goshen-guardian-844x390');
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(sha256(await page.locator('#gs-panel img.gs-photo').getAttribute('src')), photoHash);
    const familyTab = await checkDialogLayout(page, 'goshen-family-768x1024');
    const stFinal = await saved(page, 'bo_goshen_v1');
    assert.equal(stFinal.run.startedMuted, true);
    assert.equal(stFinal.reward.part, 'goshen');
    assert.equal(stFinal.reward.entry, 'goshen');
    assert.equal(await page.evaluate(() => window.qaProbe.voices), 0, '무음 완주 중 음성이 자동 재생되면 안 됩니다');
    assert.deepEqual(errors, []);

    return {
      elapsedSec: Number((elapsedMs / 1000).toFixed(1)),
      peakGoshen,
      peakEgypt,
      photoMatch: true,
      hud320,
      family320,
      family150,
      guardian150,
      familyLand,
      familyTab,
      findings
    };
  } finally {
    await stick.dispose();
    await page.close();
  }
}

async function auditGoshenLandscapeTabletKeyboard(browser, origin) {
  const layouts = [];
  for (const [label, viewport] of [
    ['goshen-hud-844x390', { width: 844, height: 390 }],
    ['goshen-hud-768x1024', { width: 768, height: 1024 }]
  ]) {
    const { page, errors } = await openGoshen(browser, origin, { viewport });
    try {
      await button(page, /11.*13세/).tap();
      await page.waitForFunction(() => window.qaProbe.frame?.region === 'egypt');
      const hud = await checkHudLayout(page, label);
      layouts.push(hud);
      if (label === 'goshen-hud-844x390') {
        await page.screenshot({ path: path.join(outDir, 'goshen-844x390-hud.png') });
      }
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }

  // 데스크톱(1024x768) 키보드 조작으로 이동·수첩·가방·음소거 확인
  const { page, errors } = await openGoshen(browser, origin, {
    viewport: { width: 1024, height: 768 },
    hasTouch: false,
    isMobile: false
  });
  try {
    await button(page, /8.*10세/).focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.qaProbe.frame?.region === 'egypt');
    const beforeX = await page.evaluate(() => window.qaProbe.frame.x);
    await page.keyboard.down('ArrowRight');
    try {
      await page.waitForFunction(startX => window.qaProbe.frame && window.qaProbe.frame.x > startX + 0.5, beforeX, { timeout: 12000 });
    } finally {
      await page.keyboard.up('ArrowRight');
    }
    const afterX = await page.evaluate(() => window.qaProbe.frame.x);
    assert.ok(afterX > beforeX + 0.5, `키보드 ArrowRight 이동 실패: ${beforeX} -> ${afterX}`);

    // 수첩 / 가방 / 소리 끄기 키보드 조작
    await page.locator('#gs-sound').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#gs-sound').getAttribute('aria-label'), '소리 켜기');
    await page.locator('#gs-notes').focus();
    await page.keyboard.press('Enter');
    await page.locator('#gs-panel').waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(350);
    const escapeClosedNotes = !(await page.locator('#gs-panel').isVisible());
    if (!escapeClosedNotes) {
      await button(page, '탐사로 돌아가기').click();
      await page.locator('#gs-panel').waitFor({ state: 'hidden' });
    }
    assert.deepEqual(errors, []);
    return { layouts, keyboardWalkDeltaX: Number((afterX - beforeX).toFixed(2)), escapeClosedNotes, keyboardPass: true };
  } finally {
    await page.close();
  }
}

async function auditGoshenAudioOnAndGuardResume(browser, origin) {
  const { page, errors } = await openGoshen(browser, origin, {
    viewport: { width: 390, height: 844 }
  });
  const stick = await joystick(page);
  try {
    await button(page, /14.*19세/).tap();
    await page.waitForFunction(() => window.qaProbe.frame?.region === 'egypt');

    // 1) 소리 켠 상태에서 애굽 -> 고센 -> 애굽 양방향 소음 차이 확인
    await walkTo(page, stick, -4.8, 0);
    await page.locator('#gs-action').tap();
    assert.equal((await saved(page, 'bo_goshen_v1')).run.seen.house, true);
    await page.waitForTimeout(750);
    const egyptFirst = await sampleAudioStats(page, 700);

    await walkTo(page, stick, 4.5, 0);
    assert.equal(await page.evaluate(() => window.qaProbe.frame.region), 'goshen');
    const goshenStats = await sampleAudioStats(page, 700);
    assert.ok(egyptFirst.rms > 0.0001 && egyptFirst.rms > goshenStats.rms * 2, `소리 켠 경계 차이 부족: ${JSON.stringify({ egyptFirst, goshenStats })}`);

    // 2) 고센 -> 애굽 역방향 복귀 시 애굽 날개음 재상승 확인
    await walkTo(page, stick, -3.9, 1.45);
    assert.equal(await page.evaluate(() => window.qaProbe.frame.region), 'egypt');
    await page.waitForTimeout(450);
    const egyptReturn = await sampleAudioStats(page, 700);
    assert.ok(egyptReturn.rms > goshenStats.rms * 2, `애굽 재진입 시 소리 복원 부족: ${JSON.stringify({ goshenStats, egyptReturn })}`);

    // 3) 파수꾼 시야 발각 후 안전 복귀 및 진행(seen.house) 보존 확인
    await page.locator('#gs-hide').tap();
    await walkTo(page, stick, -2.7, -1.65, 0.32);
    await page.locator('#gs-hide').tap();
    await page.waitForFunction(() => {
      const s = JSON.parse(localStorage.getItem('bo_goshen_v1') || 'null');
      return !!(s && s.run && s.run.events && s.run.events.some(e => e.key === 'detected'));
    }, null, { timeout: 22000 });
    await page.waitForFunction(() => window.qaProbe.frame && Math.hypot(window.qaProbe.frame.x + 3.9, window.qaProbe.frame.z - 1.45) < 1.1);
    assert.equal((await saved(page, 'bo_goshen_v1')).run.seen.house, true);

    // 4) 발각 복귀 후 고센 재진입 일관성 확인
    await walkTo(page, stick, 4.5, 0);
    assert.equal(await page.evaluate(() => window.qaProbe.frame.region), 'goshen');
    const goshenAfterResume = await sampleAudioStats(page, 600);
    assert.ok(egyptReturn.rms > goshenAfterResume.rms * 2, `발각 복귀 후 고센 고요 유지 실패: ${JSON.stringify({ egyptReturn, goshenAfterResume })}`);
    assert.deepEqual(errors, []);

    return {
      egyptFirst,
      goshenStats,
      egyptReturn,
      goshenAfterResume,
      guardResumePreservedHouse: true,
      pass: true
    };
  } finally {
    await stick.dispose();
    await page.close();
  }
}

async function auditRiverbankIndependent(browser, origin) {
  // 구 저장(bo_demo_v1 age: 10)을 강기슭이 자동 이어받는지 먼저 관찰한다.
  let legacyAgeInherited = false;
  {
    const { page } = await openGoshen(browser, origin, {
      url: '/goshen.html?mission=riverbank',
      viewport: { width: 320, height: 568 },
      legacy: { tier: 't2', profile: { age: 10 } },
      useBundle: false
    });
    try {
      await page.waitForTimeout(800);
      const ageBtnVisible = await button(page, '8~10세').isVisible().catch(() => false);
      legacyAgeInherited = !ageBtnVisible;
    } finally {
      await page.close();
    }
  }

  const { page, errors } = await openGoshen(browser, origin, {
    url: '/goshen.html?mission=riverbank',
    viewport: { width: 320, height: 568 },
    reducedMotion: 'reduce',
    useBundle: false
  });
  const stick = await joystick(page);
  try {
    await button(page, '소리 끄기').tap();
    await button(page, '8~10세').tap();
    await page.waitForFunction(() => window.qaProbe.frame);
    const hud320 = await checkHudLayout(page, 'riverbank-hud-320x568');
    await page.screenshot({ path: path.join(outDir, 'riverbank-320x568-hud.png') });

    // 강기슭 먼저 -> 강물 (역순 + 무음)
    const t0 = Date.now();
    await walkTo(page, stick, 4, 0.5, 0.4, 'bank');
    await button(page, '파낸 땅 살피기').tap();
    await require('../goshen-focus').recordFocus(page);
    await button(page, '다시 걷기').tap();
    assert.deepEqual((await saved(page, 'bo_riverbank_v1')).seen, ['bank']);

    const peakMuted = (await sampleAudioStats(page, 500)).peak;
    assert.equal(peakMuted, 0, `강기슭 무음 출력 발생: ${peakMuted}`);

    await walkTo(page, stick, -4, 0.5, 0.4, 'river');
    await button(page, '강물 바라보기').tap();
    await require('../goshen-focus').recordFocus(page);
    await button(page, '다시 걷기').tap();
    assert.deepEqual((await saved(page, 'bo_riverbank_v1')).seen, ['bank', 'river']);

    await walkTo(page, stick, 4, 0.5, 0.4, 'bank');
    await button(page, '강기슭 사진 찍기').tap();
    const shot = (await saved(page, 'bo_riverbank_v1')).photo;
    assert.ok(shot && shot.image.startsWith('data:image/jpeg;'));
    const photoBtn = button(page, '내 사진에서 사람들이 판 땅 짚기');
    const x = shot.outline.reduce((s, v) => s + v[0], 0) / shot.outline.length;
    const y = shot.outline.reduce((s, v) => s + v[1], 0) / shot.outline.length;
    const r = await photoBtn.boundingBox();
    await photoBtn.tap({ position: { x: r.width * x, y: r.height * y } });

    await page.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
    const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(1));
    const family320 = await checkDialogLayout(page, 'riverbank-family-320x568');
    await page.screenshot({ path: path.join(outDir, 'riverbank-320x568-family.png') });

    await page.addStyleTag({ content: 'html{font-size:150% !important}' });
    const family150 = await checkDialogLayout(page, 'riverbank-family-320x568-150pct');

    // 태블릿(768x1024) + 가로(844x390) 확인
    await page.setViewportSize({ width: 768, height: 1024 });
    const familyTab = await checkDialogLayout(page, 'riverbank-family-768x1024');
    await page.setViewportSize({ width: 844, height: 390 });
    const familyLand = await checkDialogLayout(page, 'riverbank-family-844x390');
    assert.deepEqual(errors, []);

    return { legacyAgeInherited, elapsedSec, peakMuted, hud320, family320, family150, familyTab, familyLand };
  } finally {
    await stick.dispose();
    await page.close();
  }
}

async function auditHorebPrologueLayout(browser, origin) {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    deviceScaleFactor: 1
  });
  page.setDefaultTimeout(22000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(origin + '/preview3d.html?mission=prologue', { waitUntil: 'domcontentloaded' });
    await button(page, '8~10세').tap();
    const camera = button(page, '사진 찍기');
    await camera.waitFor();
    await camera.tap();
    await page.getByText(/너무 멀어서 사진에 담기지 않았어요/).waitFor();
    const camBox = await camera.boundingBox();
    const metrics320 = await page.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    await page.screenshot({ path: path.join(outDir, 'horeb-320x568-prologue.png') });

    await button(page, '샤론의 가방').tap();
    await button(page, '담던 풍경으로 돌아가기').tap();

    await page.setViewportSize({ width: 768, height: 1024 });
    const metricsTab = await page.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    assert.deepEqual(errors, []);
    return {
      overflow320: metrics320.overflowX,
      cameraBtnHeight: camBox ? Math.round(camBox.height) : 0,
      overflowTablet: metricsTab.overflowX,
      pass: true
    };
  } finally {
    await page.close();
  }
}

(async () => {
  await fs.mkdir(outDir, { recursive: true });
  await fs.access(goshenBundle);
  const browser = await chromium.launch({
    proxy,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl']
  });
  try {
    const origin = await gameOrigin(browser);
    const report = {
      ranAt: new Date().toISOString(),
      boundaryAges: await auditGoshenBoundaryAges(browser, origin),
      goshenSilent320: await auditGoshenSilentSmallPhone(browser, origin),
      goshenAudioOnAndGuard: await auditGoshenAudioOnAndGuardResume(browser, origin),
      goshenLandscapeTabletKeyboard: await auditGoshenLandscapeTabletKeyboard(browser, origin),
      riverbank320: await auditRiverbankIndependent(browser, origin),
      horebPrologue320: await auditHorebPrologueLayout(browser, origin)
    };
    await fs.writeFile(path.join(outDir, 'antigravity-qa-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    console.log('ANTIGRAVITY_EXODUS_QA_ALL_PASSED · no errors');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
