// 진단 도구 (전체 점검에는 들어가지 않는다). 넷째 재앙 '짐 고정 박자 누르기'만 정상 터치로 되풀이해,
// 누름마다 시험이 본 바늘, 손가락이 닿은 시각, 누름이 게임에 도착한 시각, 도착한 때의 바늘을 한 기록에 남긴다.
// 쓰기: RUNS=10 node tools/test/diagnose/strap-timing.js   (느린 조건: THROTTLE=4, 나이: TIER=young|middle|older, 화면: W=820 H=1180)
// '도착 때' 바늘은 2026-12-08 수정 전의 게임이 판정에 쓰던 값이다. 지금 게임은 손가락이 닿은 때 그려져 있던 바늘로 판정한다.
// 묶음 파일로 볼 때: PAGE=/goshen.html (먼저 node tools/build.js). 기록은 OUT으로 정한 곳이나 dist/check/에 남는다.
const path = require('node:path');
const fs = require('node:fs');
const repo = process.env.REPO || path.resolve(__dirname, '../../..');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require(path.join(repo, 'tools/test/game-server'));
const { joystick, walkTo } = require(path.join(repo, 'tools/test/mobile-stick'));
const S = require(path.join(repo, 'tools/test/campaign/scenes'));

const RUNS = Number(process.env.RUNS || 5), THROTTLE = Number(process.env.THROTTLE || 1);
const TIER = process.env.TIER || 'middle', W = Number(process.env.W || 820), H = Number(process.env.H || 1180);
const MODE = process.env.MODE || 'old';
const outFile = process.env.OUT || path.join(repo, 'dist/check', 'strap-' + MODE + '-' + TIER + '-x' + THROTTLE + '.json');

async function probe(context) {
  await S.watchGoshenFrames(context);
  await context.addInitScript(() => {
    const log = window.strapProbe = { paints: [], frames: [], inputs: [] };
    let lastRaf = 0;
    (function tick(t) { const now = performance.now(); log.frames.push(Math.round(now)); if (log.frames.length > 400) log.frames.shift(); lastRaf = now; requestAnimationFrame(tick); })(0);
    const read = () => {
      const bar = document.querySelector('#gs-timing'), needle = bar?.querySelector('.gs-needle'), target = bar?.querySelector('.gs-target');
      if (!bar || bar.hidden) return null;
      return { needle: parseFloat(needle.style.left) / 100, min: parseFloat(target.style.left) / 100, width: parseFloat(target.style.width) / 100 };
    };
    log.read = read;
    document.addEventListener('DOMContentLoaded', () => {
      const needle = document.querySelector('.gs-needle');
      // 게임이 바늘을 그린 순간마다 시각과 값을 적는다 (게임이 판정에 쓰는 '마지막으로 보인 눈금'과 같은 값).
      new MutationObserver(() => {
        const now = performance.now();
        log.paints.push([Math.round(now), parseFloat(needle.style.left) / 100, Math.round(now - lastRaf)]);
        if (log.paints.length > 600) log.paints.shift();
      }).observe(needle, { attributes: true, attributeFilter: ['style'] });
      for (const type of ['touchstart', 'touchend', 'click']) window.addEventListener(type, event => {
        if (!event.target.closest?.('#gs-action')) return;
        const now = performance.now();
        log.inputs.push({ type, at: Math.round(now), made: Math.round(event.timeStamp), state: read(), sinceRaf: Math.round(now - lastRaf),
          label: document.querySelector('#gs-action span')?.textContent });
      }, { capture: true, passive: true });
    });
  });
}

// 예전 시험과 같은 걸음: 바늘이 밝은 칸의 가운데 40%에 보이면 누른다.
async function waitMiddle(p) {
  return p.evaluate(() => new Promise((resolve, reject) => {
    const limit = performance.now() + 10000;
    (function look() {
      const s = strapProbe.read();
      if (s && s.needle > s.min + s.width * .30 && s.needle < s.min + s.width * .70) return resolve({ at: Math.round(performance.now()), ...s });
      if (performance.now() > limit) return reject(Error('밝은 칸 가운데를 10초 동안 못 봄'));
      requestAnimationFrame(look);
    })();
  }));
}

async function once(browser, origin, index) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await probe(context);
  const p = await context.newPage();
  p.setDefaultTimeout(30000);
  const cdp = await context.newCDPSession(p);
  const record = { run: index, taps: [], ok: false };
  try {
    await p.goto(origin + (process.env.PAGE || '/goshen/index.html') + '?tier=' + TIER + '&sound=off');
    await p.waitForFunction(() => window.borderProbe.frame, null, { timeout: 60000 });
    if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    const stick = await joystick(p), action = p.locator('#gs-action');
    const phase = name => p.waitForFunction(v => JSON.parse(localStorage.getItem('bo_goshen_v1'))?.run?.phase === v, name);
    const saved = () => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('bo_goshen_v1')); return { phase: s.run.phase, misses: s.run.misses || 0, loose: s.run.events.filter(e => e.key === 'looseStrap').length }; });
    try {
      await walkTo(p, stick, -4.8, 0); await action.tap();
      await walkTo(p, stick, 4.5, 0); await action.tap();
      await phase('load');
      await walkTo(p, stick, 0, 1.4);
      await action.tap();
      const bar = p.locator('#gs-timing');
      await bar.waitFor({ state: 'visible' });
      const rect = await action.boundingBox();
      record.button = rect;
      const fps = await p.evaluate(() => { const f = strapProbe.frames.slice(-40); return Math.round(1000 * (f.length - 1) / (f[f.length - 1] - f[0]) * 10) / 10; });
      record.fps = fps;
      for (let attempt = 0; attempt < 8 && await bar.isVisible(); attempt++) {
        const before = await saved();
        const seen = await waitMiddle(p);
        const sent = Date.now();
        await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
        const tapMs = Date.now() - sent;
        await p.waitForTimeout(120);
        const after = await saved();
        const detail = await p.evaluate(from => {
          const inputs = strapProbe.inputs.filter(i => i.at >= from - 5);
          const click = inputs.find(i => i.type === 'click');
          const paints = strapProbe.paints.filter(x => x[0] >= from - 5 && (!click || x[0] <= click.at + 2));
          return { inputs, paints };
        }, seen.at);
        const click = detail.inputs.find(i => i.type === 'click'), touch = detail.inputs.find(i => i.type === 'touchstart');
        const tap = {
          attempt, 시험이_본_바늘: seen.needle, 밝은칸: [seen.min, +(seen.min + seen.width).toFixed(3)], 본_시각: seen.at,
          터치_도착: touch?.at, 터치_만든시각: touch?.made, 누름_도착: click?.at, 누름_만든시각: click?.made,
          도착한_때_그려져_있던_바늘: click?.state?.needle, 본뒤_누름까지_ms: click ? click.at - seen.at : null,
          그_사이_그린_횟수: detail.paints.length, 그린_기록: detail.paints, 시험쪽_탭_왕복_ms: tapMs,
          결과: after.phase === 'carry' ? '성공' : after.loose > before.loose ? '느슨(실패)' : '판정 없음', label: click?.label
        };
        record.taps.push(tap);
      }
      await bar.waitFor({ state: 'hidden', timeout: 5000 });
      await phase('carry');
      record.ok = true;
    } finally { await stick.dispose().catch(() => {}); }
  } catch (error) {
    record.error = String(error.message).split('\n')[0];
    await p.screenshot({ path: path.join(repo, 'dist/check', 'strap-fail-' + MODE + '-x' + THROTTLE + '-' + index + '.jpg'), quality: 70 }).catch(() => {});
  } finally { await context.close(); }
  return record;
}

(async () => {
  fs.mkdirSync(path.join(repo, 'dist/check'), { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  const records = [];
  try {
    const origin = await gameOrigin(browser);
    for (let i = 0; i < RUNS; i++) {
      const r = await once(browser, origin, i);
      records.push(r);
      const line = r.taps.map(t => t.결과[0] + '(본 ' + t.시험이_본_바늘?.toFixed(2) + '→도착 때 ' + t.도착한_때_그려져_있던_바늘?.toFixed(2) + ', ' + t.본뒤_누름까지_ms + 'ms)').join(' ');
      console.log('run', i, r.ok ? '통과' : '멈춤', 'fps', r.fps, '누름', r.taps.length, line, r.error || '');
    }
  } finally { await browser.close(); }
  fs.writeFileSync(outFile, JSON.stringify(records, null, 1));
  const pass = records.filter(r => r.ok).length, first = records.filter(r => r.taps[0]?.결과 === '성공').length;
  console.log('요약', MODE, TIER, W + 'x' + H, 'x' + THROTTLE, '· 통과', pass + '/' + RUNS, '· 첫 누름 성공', first + '/' + RUNS, '· 기록', outFile);
})().catch(e => { console.error(e); process.exit(1); });
