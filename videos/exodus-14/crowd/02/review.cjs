// Capture the encoded MP4 at actual phone width. The small pointer marks a
// fixed patch of soil in all three poses; no graphics are added to the cut.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const fps = 24;
const width = 390;

async function main() {
  const mp4 = await fs.readFile(path.join(__dirname, 'shot.mp4'));
  const csv = await fs.readFile(path.join(__dirname, 'footfalls.csv'), 'utf8');
  const [keys, ...rows] = csv.trim().split('\n').map(line => line.split(','));
  const cues = rows.map(row => Object.fromEntries(keys.map((key, i) => [key, row[i]])));
  function strike(animal, hoof, after) {
    const cue = cues.find(c => c.animal === animal && c.hoof === hoof && +c.cut_frame >= after);
    assert.ok(cue);
    return cue;
  }
  const near = strike('ox', 'near_fore', 0);
  const far = strike('ox', 'far_fore', +near.cut_frame);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: true,
      hasTouch: true, deviceScaleFactor: 1 });
    await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<style>*{margin:0}video{display:block;width:100vw}</style><video muted playsinline></video>');
    const video = page.locator('video');
    await video.evaluate((v, bytes) => {
      v.src = 'data:video/mp4;base64,' + bytes;
      return new Promise((resolve, reject) => {
        v.onloadeddata = () => resolve();
        v.onerror = () => reject(new Error(v.error.message));
      });
    }, mp4.toString('base64'));
    const info = await video.evaluate(v => [v.videoWidth, v.videoHeight, v.duration,
      v.clientWidth, v.clientHeight]);
    assert.deepEqual(info, [768, 512, 6, 390, 260]);
    const playback = await video.evaluate(async v => {
      let callbacks = 0;
      let lastTime = 0;
      function shown(now, metadata) {
        callbacks++;
        lastTime = metadata.mediaTime;
        if (!v.ended) v.requestVideoFrameCallback(shown);
      }
      v.requestVideoFrameCallback(shown);
      const ended = new Promise(resolve => v.onended = resolve);
      await v.play();
      await ended;
      return { callbacks, lastTime, played: [v.played.start(0), v.played.end(0)] };
    });
    assert.deepEqual(playback.played, [0, 6]);
    assert.ok(playback.callbacks >= 24 && playback.lastTime >= 5.85);

    const cards = [];
    async function capture(cue, offset, label) {
      const frame = +cue.cut_frame + offset;
      const pts = await video.evaluate((v, n) => new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('seek timeout at frame ' + n)), 5000);
        function check(now, metadata) {
          if (Math.round(metadata.mediaTime * 24) === n) {
            clearTimeout(timer);
            resolve(metadata.mediaTime);
          } else v.requestVideoFrameCallback(check);
        }
        v.requestVideoFrameCallback(check);
        v.currentTime = (n + .25) / 24;
      }), frame);
      assert.ok(Math.abs(pts - frame / fps) < .001);
      const still = await video.screenshot({ type: 'png' });
      const x = (+cue.x_768 * width / 768).toFixed(1);
      const y = (+cue.y_512 * width / 768 + 4).toFixed(1);
      cards.push(`<article><div class="still"><img src="data:image/png;base64,${still.toString('base64')}">
        <i style="left:${x}px;top:${y}px"></i></div><footer><b>${label}</b>
        <span>${(6 + pts).toFixed(3)}초 · F${String(frame).padStart(3, '0')}</span></footer></article>`);
    }
    for (const [offset, pose] of [[-4, '착지 직전'], [0, '접지'], [4, '하중 이동']]) {
      await capture(near, offset, '소 · 가까운 앞발 ' + pose);
      await capture(far, offset, '소 · 먼 앞발 ' + pose);
    }
    for (const [offset, pose] of [[-3, '착지 직전'], [0, '접지']]) {
      await capture(strike('ewe', 'near_fore', 65), offset, '큰 양 · 가까운 앞발 ' + pose);
      await capture(strike('lamb', 'near_fore', 80), offset, '어린양 · 가까운 앞발 ' + pose);
    }
    const sheet = await browser.newPage({ viewport: { width: 796, height: 900 }, deviceScaleFactor: 1 });
    await sheet.setContent(`<meta charset="utf-8"><style>
      *{box-sizing:border-box}body{margin:0;background:#1e2828;color:#fff8e8;font:15px "Noto Sans CJK KR",sans-serif}
      header{padding:14px 10px}h1{font-size:21px;margin:0 0 4px}p{font-size:13px;margin:0;color:#dbd8c9}
      main{display:grid;padding:0 4px 4px;grid-template-columns:390px 390px;gap:8px}
      .still{position:relative}img{display:block;width:390px;height:260px}
      i{position:absolute;transform:translateX(-50%);border-left:4px solid transparent;border-right:4px solid transparent;
        border-bottom:6px solid #ffffef;filter:drop-shadow(0 1px 1px #463729)}
      footer{padding:5px 8px;display:flex;align-items:baseline;justify-content:space-between}
      span{color:#ddd5c1;font:12px monospace}
      </style><header><h1>소와 양이 건너는 길</h1>
      <p>390px 재생 화면 · ▲는 같은 땅의 착지점 · 시간은 전체 영상 기준 · F000은 컷 첫 프레임</p>
      </header><main>${cards.join('')}</main>`);
    await sheet.evaluate(() => document.fonts.ready);
    await sheet.screenshot({ path: path.join(__dirname, 'review-390.jpg'), fullPage: true, quality: 95 });
    console.log({ chromium: browser.version(), viewport: '390x844', playback, captures: cards.length });
  } finally {
    await browser.close();
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
