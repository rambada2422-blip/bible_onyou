// 검증 2차 (동시10-10) 측정 장치. 게임 코드와 시험은 고치지 않는다.
// 쓰는 법: node -r ./docs/인계/검증2_조작/instrument.js tools/test/full/road-complete.js <출력폴더>
//   OUT_LOG=기록.jsonl  SHOT_DIR=사진폴더  SHOT_EVERY=5000(ms)
// 하는 일: 브라우저 맥락마다 화면 크기를 390×844로 맞추고, 모든 손가락 닿음(touchstart/move/end)을
// 시각·대상·화면 글과 함께 기록하고, 일정 간격으로 화면 사진을 남긴다.
const fs = require('node:fs');
const path = require('node:path');
const pw = require('playwright');
const LOG = path.resolve(process.env.OUT_LOG || 'verify2-log.jsonl');
const SHOTS = process.env.SHOT_DIR ? path.resolve(process.env.SHOT_DIR) : null;
const EVERY = Number(process.env.SHOT_EVERY || 5000);
const T0 = Date.now();
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const write = obj => fs.appendFileSync(LOG, JSON.stringify({ s: +((Date.now() - T0) / 1000).toFixed(2), ...obj }) + '\n');
// 시험이 찍는 진행 줄(console.log)도 같은 시각표에 남긴다.
const origLog = console.log;
console.log = (...a) => { write({ kind: 'mark', text: a.join(' ') }); origLog(...a); };

const pageScript = () => {
  if (window.__bo10) return; window.__bo10 = true;
  const desc = el => {
    if (!el || !el.closest) return '';
    const b = el.closest('button,[role=button],a,input,label,canvas,video,[id]') || el;
    const text = (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    return (b.tagName || '').toLowerCase() + (b.id ? '#' + b.id : '') + (b.className && typeof b.className === 'string' ? '.' + b.className.split(/\s+/).slice(0, 2).join('.') : '') + (text ? ' «' + text + '»' : '');
  };
  const screenText = () => {
    // 지금 화면에 보이는 글 (아이가 읽어야 하는 양)
    const t = document.body ? document.body.innerText.replace(/\s+/g, ' ').trim() : '';
    return t;
  };
  let start = null, moves = 0;
  addEventListener('touchstart', e => {
    const t = e.touches[0];
    start = { at: performance.now(), x: t.clientX, y: t.clientY, target: desc(e.target) };
    moves = 0;
  }, { capture: true, passive: true });
  addEventListener('touchmove', e => { moves++; }, { capture: true, passive: true });
  addEventListener('touchend', e => {
    if (!start) return;
    const st = screenText();
    window.__bo10log && window.__bo10log({ kind: 'touch', url: location.pathname + location.search + location.hash,
      target: start.target, x: Math.round(start.x), y: Math.round(start.y), ms: Math.round(performance.now() - start.at), moves,
      textLen: st.length, text: st.slice(0, 400) });
    start = null;
  }, { capture: true, passive: true });
};

async function instrument(context) {
  await context.exposeBinding('__bo10log', (_src, obj) => write(obj)).catch(() => {});
  await context.addInitScript(pageScript);
  context.on('page', page => {
    page.on('framenavigated', f => { if (f === page.mainFrame()) write({ kind: 'nav', url: f.url().replace(/^https?:\/\/[^/]+/, '') }); });
    page.on('pageerror', e => write({ kind: 'pageerror', text: String(e.message).slice(0, 300) }));
  });
  if (SHOTS) {
    let n = 0, busy = false;
    const timer = setInterval(async () => {
      if (busy) return; busy = true;
      try {
        const pages = context.pages(); const p = pages[pages.length - 1];
        if (p && !p.isClosed()) {
          const name = String(Math.round((Date.now() - T0) / 1000)).padStart(5, '0') + '.jpg';
          await p.screenshot({ path: path.join(SHOTS, name), quality: 45, timeout: 4000 });
          n++;
        }
      } catch {}
      busy = false;
    }, EVERY);
    context.on('close', () => clearInterval(timer));
  }
}

const origLaunch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (...args) => {
  const browser = await origLaunch(...args);
  const nc = browser.newContext.bind(browser);
  browser.newContext = async (opts = {}) => {
    const o = { ...opts };
    if (o.hasTouch) { o.viewport = { width: 390, height: 844 }; if (o.recordVideo) o.recordVideo = { ...o.recordVideo, size: o.viewport }; }
    const c = await nc(o);
    if (o.hasTouch) await instrument(c);
    return c;
  };
  return browser;
};
