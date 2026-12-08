// 진단 도구 (전체 점검에는 들어가지 않는다). 다섯째 재앙 도르래 '상자 싣기'만 정상 터치로 되풀이해,
// 손가락이 닿은 때는 밝은 칸이었는데 누름이 도착한 때는 아니어서 '다시 싣기'가 된 누름을 센다.
// 쓰기: RUNS=10 node tools/test/diagnose/pulley-timing.js   (느린 조건: THROTTLE=4, 나이: AGE=0|1|2, 화면: W=820 H=1180)
const path = require('node:path');
const fs = require('node:fs');
const repo = process.env.REPO || path.resolve(__dirname, '../../..');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require(path.join(repo, 'tools/test/game-server'));
const S = require(path.join(repo, 'tools/test/campaign/scenes'));
const RUNS = Number(process.env.RUNS || 5), THROTTLE = Number(process.env.THROTTLE || 1);
const AGE = Number(process.env.AGE || 1), W = Number(process.env.W || 820), H = Number(process.env.H || 1180);
const MODE = process.env.MODE || 'now';
const controls = { field: '#pastureField', stick: '#pastureStick' };

async function once(browser, origin, index) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await context.addInitScript(() => {
    const log = window.hoistProbe = { ready: [], inputs: [], frames: [] };
    (function tick() { log.frames.push(Math.round(performance.now())); if (log.frames.length > 200) log.frames.shift(); requestAnimationFrame(tick); })();
    const watch = () => {
      const b = document.querySelector('[data-pasture-hoist]');
      if (!b || b.dataset.probed) return;
      b.dataset.probed = '1';
      // 단추가 '밝은 칸'이 되고 꺼진 시각을 적는다.
      new MutationObserver(() => { const mark = document.querySelector('.pasture-clock span'); log.ready.push([Math.round(performance.now()), b.dataset.ready, mark ? parseFloat(mark.style.left) : null]); if (log.ready.length > 2000) log.ready.shift(); })
        .observe(b, { attributes: true, attributeFilter: ['data-ready'] });
      for (const type of ['pointerdown', 'click']) b.addEventListener(type, e => log.inputs.push({ type, at: Math.round(performance.now()), made: Math.round(e.timeStamp), ready: b.dataset.ready }), true);
    };
    document.addEventListener('DOMContentLoaded', () => { new MutationObserver(watch).observe(document.documentElement, { childList: true, subtree: true }); watch(); });
  });
  const p = await context.newPage();
  p.setDefaultTimeout(30000);
  const cdp = await context.newCDPSession(p);
  const record = { run: index, taps: [], ok: false };
  try {
    await p.goto(origin + '/river-quay.html?tier=' + ['young', 'middle', 'older'][AGE] + '&sound=off#pasture9');
    await p.locator('#pastureOpen').tap();
    const field = p.locator('#pastureField'), panel = p.locator('#pasturePanel');
    await field.waitFor();
    const stage = s => p.waitForFunction(v => document.querySelector('#pastureField').dataset.stage === v, s);
    await stage('intro'); await panel.locator('[data-pasture-next]').tap(); await stage('pulley');
    if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    await S.walk(p, cdp, controls, -4.5, 2, 'pulley'); await p.locator('#pastureAct').tap(); await stage('hoist');
    record.fps = await p.evaluate(async () => { await new Promise(r => setTimeout(r, 1500)); const f = hoistProbe.frames.slice(-12); return Math.round(10000 * (f.length - 1) / (f[f.length - 1] - f[0])) / 10; });
    for (let i = 0; i < 30 && await field.getAttribute('data-stage') === 'hoist'; i++) {
      const hoist = panel.locator('[data-pasture-hoist]');
      await hoist.scrollIntoViewIfNeeded();
      const rect = await hoist.boundingBox();
      await p.waitForFunction(() => document.querySelector('[data-pasture-hoist]')?.dataset.ready === 'true', null, { polling: 'raf' });
      const seenAt = await p.evaluate(() => Math.round(performance.now()));
      await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await p.waitForTimeout(250);
      const d = await p.evaluate(from => {
        const down = hoistProbe.inputs.find(x => x.type === 'pointerdown' && x.at >= from - 5), click = hoistProbe.inputs.find(x => x.type === 'click' && x.at >= from - 5);
        const at = t => { let v = null; for (const r of hoistProbe.ready) { if (r[0] > t) break; v = r[1]; } return v; };
        return { down, click, readyWhenMade: down ? at(down.made) : null };
      }, seenAt);
      const done = await field.getAttribute('data-stage') !== 'hoist';
      record.taps.push({ 닿은때_밝은칸: d.readyWhenMade, 도착때_밝은칸: d.down?.ready, 지연_ms: d.down ? d.down.at - d.down.made : null, 결과: done ? '성공' : '다시 싣기' });
    }
    await stage('egypt');
    record.ok = true;
  } catch (error) { record.error = String(error.message).split('\n')[0]; }
  finally { await context.close(); }
  return record;
}

(async () => {
  fs.mkdirSync(path.join(repo, 'dist/check'), { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  const records = [];
  try {
    const origin = await gameOrigin(browser);
    for (let i = 0; i < RUNS; i++) {
      const r = await once(browser, origin, i); records.push(r);
      console.log('run', i, r.ok ? '통과' : '멈춤', 'fps', r.fps, '누름', r.taps.length, r.taps.map(t => t.결과[0] + '(닿은때 ' + t.닿은때_밝은칸 + '/도착때 ' + t.도착때_밝은칸 + ', ' + t.지연_ms + 'ms)').join(' '), r.error || '');
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(repo, 'dist/check', 'pulley-' + MODE + '-' + AGE + '-x' + THROTTLE + '.json'), JSON.stringify(records, null, 1));
  const unfair = records.reduce((n, r) => n + r.taps.filter(t => t.닿은때_밝은칸 === 'true' && t.결과 !== '성공').length, 0);
  console.log('요약 도르래', MODE, 'age', AGE, W + 'x' + H, 'x' + THROTTLE, '· 통과', records.filter(r => r.ok).length + '/' + RUNS, '· 첫 누름 성공', records.filter(r => r.taps[0]?.결과 === '성공').length + '/' + RUNS, '· 밝은 칸에 닿았는데 실패', unfair);
})().catch(e => { console.error(e); process.exit(1); });
