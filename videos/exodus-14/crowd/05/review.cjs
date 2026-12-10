// Capture the finished MP4 as displayed in a 390 CSS-pixel muted player.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

async function review() {
  const mp4 = await fs.readFile(path.join(__dirname, 'shot.mp4'));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true,
    });
    await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1">
      <style>* { margin: 0 } video { display: block; width: 100% }</style>
      <video muted playsinline preload="auto"></video>`);
    const video = page.locator('video');
    await video.evaluate((v, base64) => {
      v.src = 'data:video/mp4;base64,' + base64;
    }, mp4.toString('base64'));
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    assert.deepEqual(await video.evaluate(v => [
      v.clientWidth, v.clientHeight, v.videoWidth, v.videoHeight, v.duration, v.muted,
    ]), [390, 260, 768, 512, 6, true]);

    const frames = [];
    for (const seconds of [1, 3, 5]) {
      const mediaTime = await video.evaluate((v, time) => new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Frame seek timed out')), 5000);
        const onFrame = (_, frame) => {
          if (Math.abs(frame.mediaTime - time) < 1 / 48) {
            clearTimeout(timeout);
            resolve(frame.mediaTime);
          } else {
            v.requestVideoFrameCallback(onFrame);
          }
        };
        v.requestVideoFrameCallback(onFrame);
        v.currentTime = time;
      }), seconds);
      assert.equal(mediaTime, seconds);
      frames.push((await video.screenshot()).toString('base64'));
    }
    await video.evaluate(async v => { v.currentTime = 0; await v.play(); });
    await page.waitForFunction(() => document.querySelector('video').ended, null, { timeout: 15000 });

    const jpg = await page.evaluate(async shots => {
      const sheet = document.createElement('canvas');
      const width = 390;
      const header = 34;
      const gap = 6;
      const strip = header + 260;
      sheet.width = 3 * width + 2 * gap;
      sheet.height = strip + 30 + 144;
      const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#242b2b';
      ctx.fillRect(0, 0, sheet.width, sheet.height);

      for (const [i, shot] of shots.entries()) {
        const image = new Image();
        image.src = 'data:image/png;base64,' + shot;
        await image.decode();
        const x = i * (width + gap);
        const t = 1 + 2 * i;
        ctx.fillStyle = 'white';
        ctx.font = 'bold 17px sans-serif';
        ctx.fillText(t + '초', x + 10, 23);
        ctx.fillStyle = '#d2d8d7';
        ctx.font = '13px sans-serif';
        ctx.fillText('전체 ' + (24 + t) + '초', x + 62, 23);
        ctx.drawImage(image, x, header);
        // Same fixed crop from each 390px screenshot, enlarged after capture.
        ctx.drawImage(image, 225, 42, 130, 48, x, strip + 30, width, 144);
      }
      ctx.fillStyle = 'white';
      ctx.font = '14px sans-serif';
      ctx.fillText('굽이 너머의 먼 줄 · 같은 위치를 3배로 확대', 10, strip + 21);
      return sheet.toDataURL('image/jpeg', .96).split(',')[1];
    }, frames);
    await fs.writeFile(path.join(__dirname, 'review-390.jpg'), Buffer.from(jpg, 'base64'));
    console.log('390×260, muted, 1.000 / 3.000 / 5.000 s, played through 6.000 s');
  } finally {
    await browser.close();
  }
}

review().catch(err => { console.error(err); process.exitCode = 1; });
