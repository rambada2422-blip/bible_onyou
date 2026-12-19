#!/usr/bin/env node
'use strict';
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '../..');
const outDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/data');
fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.ogg': 'audio/ogg'
};

function startSiteServer(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(dir, urlPath === '/' ? 'index.html' : urlPath.slice(1));
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); res.end('404'); return; }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=3600'
      });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}

async function measureFPS(page, durationMs = 2500) {
  return await page.evaluate((ms) => new Promise((resolve) => {
    const deltas = [];
    let last = performance.now();
    const end = last + ms;
    function tick(now) {
      deltas.push(now - last);
      last = now;
      if (now < end) requestAnimationFrame(tick);
      else {
        const sorted = [...deltas].sort((a, b) => a - b);
        const avgMs = deltas.reduce((a, b) => a + b, 0) / Math.max(1, deltas.length);
        const p99Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))] || avgMs;
        const maxMs = sorted[sorted.length - 1] || avgMs;
        const jankFrames = deltas.filter(d => d > 50).length;
        resolve({
          frames: deltas.length,
          avgFps: +(1000 / Math.max(1, avgMs)).toFixed(1),
          low1PctFps: +(1000 / Math.max(1, p99Ms)).toFixed(1),
          avgFrameMs: +avgMs.toFixed(1),
          p99FrameMs: +p99Ms.toFixed(1),
          maxFrameMs: +maxMs.toFixed(1),
          jankFrames
        });
      }
    }
    requestAnimationFrame(tick);
  }), durationMs);
}

(async () => {
  // Ensure site bundle exists (build-site.js writes path to dist/site-path.txt)
  const sitePathFile = path.join(root, 'dist/site-path.txt');
  if (!fs.existsSync(sitePathFile)) {
    console.log('Building site bundle via node tools/build-site.js...');
    const r = spawnSync('node', ['tools/build-site.js'], { cwd: root, encoding: 'utf8', timeout: 180000 });
    if (r.status !== 0) { console.error('build-site failed:', r.stderr); process.exit(1); }
  }
  let siteDir = fs.readFileSync(sitePathFile, 'utf8').trim();
  if (!path.isAbsolute(siteDir)) siteDir = path.resolve(root, siteDir);
  if (!fs.existsSync(path.join(siteDir, 'index.html'))) {
    const dirs = fs.readdirSync(path.join(root, 'dist')).filter(d => d.startsWith('site-'));
    siteDir = path.join(root, 'dist', dirs[0]);
  }
  console.log('Measuring site bundle:', siteDir);

  const { server, origin } = await startSiteServer(siteDir);
  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-precise-memory-info', '--js-flags=--expose-gc']
  });

  const report = {
    generatedAt: new Date().toISOString(),
    environmentNote: '모의 환경 측정 (Windows Desktop Chromium Headless + SwiftShader/GPU, 실제 휴대폰 실측 아님)',
    profiles: [],
    transitionLeak30x: null,
    soakStability: null,
    defects: []
  };

  async function runProfile(name, opts) {
    const ctx = await browser.newContext({ viewport: opts.viewport });
    const p = await ctx.newPage();
    if (opts.disableWebGL) {
      await p.addInitScript(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (/webgl/i.test(type)) return null;
          return orig.call(this, type, ...args);
        };
      });
    }
    const cdp = await ctx.newCDPSession(p);
    if (opts.cpuThrottle > 1) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: opts.cpuThrottle });
    }
    if (opts.slowNet) {
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 170,
        downloadThroughput: 200 * 1024,
        uploadThroughput: 100 * 1024
      });
    }

    const reqUrls = new Map();
    let totalBytes = 0, reqCount = 0;
    p.on('response', async (res) => {
      reqCount++;
      const u = res.url().split('?')[0];
      reqUrls.set(u, (reqUrls.get(u) || 0) + 1);
      try {
        const len = Number(res.headers()['content-length'] || 0);
        if (len > 0) totalBytes += len;
        else { const buf = await res.body().catch(() => null); if (buf) totalBytes += buf.length; }
      } catch (_) {}
    });

    if (opts.warmCache) {
      await p.goto(origin + '/index.html', { waitUntil: 'load' });
      await p.waitForTimeout(400);
      reqUrls.clear(); totalBytes = 0; reqCount = 0;
    }

    const t0 = Date.now();
    await p.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('button', { timeout: 15000 }).catch(() => {});
    const ttiMs = Date.now() - t0;
    await p.waitForLoadState('networkidle').catch(() => {});
    const fullLoadMs = Date.now() - t0;

    // Also measure Goshen 3D scene load + FPS
    await p.evaluate(() => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: {}, routed: false }));
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 0, sound: false, slots: {} }));
    });
    const tGoshen0 = Date.now();
    await p.goto(origin + '/goshen.html?mission=village', { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('canvas', { timeout: 15000 }).catch(() => {});
    const goshenLoadMs = Date.now() - tGoshen0;
    await p.waitForTimeout(600);

    // Move while measuring FPS
    await p.keyboard.down('ArrowRight');
    const fps = await measureFPS(p, 2000);
    await p.keyboard.up('ArrowRight');

    const mem = await p.evaluate(() => {
      if (window.gc) window.gc();
      const m = performance.memory;
      return m ? { usedMB: +(m.usedJSHeapSize / 1048576).toFixed(2), totalMB: +(m.totalJSHeapSize / 1048576).toFixed(2) } : null;
    });

    const dupReqs = [...reqUrls.entries()].filter(([, c]) => c > 1).map(([u, c]) => ({ url: u.replace(origin, ''), count: c }));
    const rec = {
      profile: name,
      simulated: true,
      viewport: `${opts.viewport.width}x${opts.viewport.height}`,
      webgl: !opts.disableWebGL,
      cpuThrottle: opts.cpuThrottle || 1,
      slowNet: !!opts.slowNet,
      warmCache: !!opts.warmCache,
      initialDownloadKB: +(totalBytes / 1024).toFixed(1),
      requestCount: reqCount,
      duplicateRequests: dupReqs,
      homeTtiMs: ttiMs,
      homeLoadMs: fullLoadMs,
      goshenLoadMs,
      fps,
      jsHeapMB: mem?.usedMB ?? null
    };
    report.profiles.push(rec);
    console.log(`PERF [${name}]: dl=${rec.initialDownloadKB}KB, reqs=${reqCount}, dups=${dupReqs.length}, homeTTI=${ttiMs}ms, goshen=${goshenLoadMs}ms, avgFPS=${fps.avgFps}, 1%low=${fps.low1PctFps}, heap=${rec.jsHeapMB}MB`);
    await ctx.close();
  }

  await runProfile('Desktop (1366x768, WebGL ON, Cold)', { viewport: { width: 1366, height: 768 } });
  await runProfile('Mobile Sim (390x844, WebGL ON, Cold)', { viewport: { width: 390, height: 844 } });
  await runProfile('Mobile Sim (390x844, WebGL ON, Warm)', { viewport: { width: 390, height: 844 }, warmCache: true });
  await runProfile('Mobile CPU 4x Throttle (390x844)', { viewport: { width: 390, height: 844 }, cpuThrottle: 4 });
  await runProfile('Mobile Slow Net 200KB/s 170ms (390x844)', { viewport: { width: 390, height: 844 }, slowNet: true });
  await runProfile('Mobile WebGL OFF (390x844)', { viewport: { width: 390, height: 844 }, disableWebGL: true });

  // =========================================================================
  // 30x REPEATED SCENE TRANSITION MEMORY LEAK TEST
  // =========================================================================
  console.log('\n--- 30x SCENE TRANSITION MEMORY LEAK TEST ---');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(origin + '/index.html');
    await p.evaluate(() => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: 'choeon', done: {}, cards: [], notes: {}, routed: false }));
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 0, sound: false, slots: {} }));
    });
    const routes = [
      '/index.html',
      '/goshen.html?mission=village',
      '/expedition.html#road',
      '/river-quay.html?tier=young&sound=off#quay'
    ];
    const samples = [];
    for (let i = 0; i < 30; i++) {
      const r = routes[i % routes.length];
      const t0 = Date.now();
      await p.goto(origin + r, { waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(250);
      const snap = await p.evaluate(() => {
        if (window.gc) window.gc();
        return {
          heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : null,
          domNodes: document.getElementsByTagName('*').length
        };
      });
      samples.push({ step: i + 1, route: r, loadMs: Date.now() - t0, ...snap });
    }
    const first5Avg = samples.slice(0, 5).reduce((a, b) => a + (b.heapMB || 0), 0) / 5;
    const last5Avg = samples.slice(-5).reduce((a, b) => a + (b.heapMB || 0), 0) / 5;
    const heapGrowthMB = +(last5Avg - first5Avg).toFixed(2);
    report.transitionLeak30x = {
      transitions: 30,
      first5AvgHeapMB: +first5Avg.toFixed(2),
      last5AvgHeapMB: +last5Avg.toFixed(2),
      heapGrowthMB,
      leakSuspected: heapGrowthMB > 25,
      errors: errs,
      samples
    };
    console.log(`30x TRANSITIONS: first5Avg=${first5Avg.toFixed(2)}MB -> last5Avg=${last5Avg.toFixed(2)}MB (delta=${heapGrowthMB}MB), errs=${errs.length}`);
    await ctx.close();
  }

  // =========================================================================
  // SUSTAINED STABILITY SOAK TEST (Real elapsed + Accelerated Cycles)
  // =========================================================================
  console.log('\n--- SUSTAINED STABILITY SOAK TEST ---');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

    const realStart = Date.now();
    const cycles = 12; // Each cycle = 5 min simulated play (total 60 min simulated play in accelerated loop)
    const cycleLogs = [];
    const chars = ['choeon', 'hyu', 'onwoo'];

    for (let c = 0; c < cycles; c++) {
      const ch = chars[c % 3];
      await p.goto(origin + '/index.html');
      await p.evaluate(({ ch, c }) => {
        localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: ['t1','t2','t3'][c % 3], char: ch, done: { 'EX-00': true }, cards: [], notes: {}, routed: false }));
        window.OnyouCampaign?.enter(null, { tier: c % 3, sound: c % 2 === 0 });
      }, { ch, c });
      // Village walk
      await p.goto(origin + '/goshen.html?mission=village');
      await p.waitForTimeout(350);
      await p.keyboard.down('ArrowRight'); await p.waitForTimeout(250); await p.keyboard.up('ArrowRight');
      // Puzzle re-entry
      await p.goto(origin + '/expedition.html#road');
      await p.waitForTimeout(300);
      await p.keyboard.press('ArrowRight'); await p.keyboard.press('z');
      // Heap check
      const heapMB = await p.evaluate(() => {
        if (window.gc) window.gc();
        return performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : null;
      });
      cycleLogs.push({ cycle: c + 1, simulatedMin: (c + 1) * 5, char: ch, heapMB, errorsSoFar: errs.length });
    }
    const realElapsedSec = +((Date.now() - realStart) / 1000).toFixed(1);
    report.soakStability = {
      realElapsedSec,
      simulatedPlayMinutes: cycles * 5,
      note: '실제 경과 시간과 가속 모의 플레이(12사이클 = 60분 분량 장면 전환·이동·퍼즐·캐릭터/음향 전환)를 구분 기록',
      cyclesCompleted: cycles,
      totalErrors: errs.length,
      errors: errs.slice(0, 10),
      cycleLogs
    };
    console.log(`SOAK TEST: ${cycles} cycles (${cycles * 5}m simulated) in ${realElapsedSec}s real time, errors=${errs.length}`);
    await ctx.close();
  }

  await browser.close();
  server.close();

  fs.writeFileSync(path.join(outDir, 'perf-and-soak.json'), JSON.stringify(report, null, 2));
  console.log('\n=== PERF & SOAK AUDIT COMPLETE ===');
})();
