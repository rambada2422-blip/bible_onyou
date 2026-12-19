#!/usr/bin/env node
'use strict';
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const outDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/data');
const shotDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/shots');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(shotDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.ogg': 'audio/ogg'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(root, urlPath === '/' ? 'web/index.html' : urlPath.slice(1));
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(root, 'web', urlPath === '/' ? 'index.html' : urlPath.slice(1));
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); res.end('404'); return; }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}

(async () => {
  const { server, origin } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const results = [];

  for (const [ti, charId] of [[0, 'choeon'], [1, 'hyu'], [2, 'onwoo']]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

    await p.goto(origin + '/web/index.html');
    await p.evaluate(({ ti, charId }) => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: ['t1', 't2', 't3'][ti], char: charId, done: {}, cards: [], notes: {}, routed: false }));
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: ti, sound: false, slots: {} }));
      // Mark goshen village as 'puzzle' so #road-goshen opens directly onto the kiln cart puzzle (no village auto-overlay)
      localStorage.setItem('onyou.goshen-village.v1', JSON.stringify({ v: 1, step: 'puzzle', pos: { x: 3.6, z: -1.8 }, seen: ['yard'], at: Date.now() }));
    }, { ti, charId });

    await p.goto(origin + '/web/expedition.html#road-goshen');
    await p.waitForSelector('#rd-act', { timeout: 10000 });
    await p.waitForTimeout(500);

    // 1. Test intentional dead-end push + Z undo recovery!
    // From start @(2,4), cart *(3,4): push right -> cart at (4,4)=L.
    // First test walking & pushing cart UP into dead-end? Actually let's test pushing right to L, then Undo (Z), verify cart returns to (3,4)!
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(180);
    const atBench = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1') || '{}').s);
    await p.keyboard.press('z');
    await p.waitForTimeout(180);
    const afterUndo = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1') || '{}').s);
    const undoWorked = atBench?.cart?.x === 4 && afterUndo?.cart?.x === 3;

    // 2. Now execute the EXACT 10-step optimal solution via REAL inputs!
    await p.keyboard.press('ArrowRight'); // push cart to L (4,4)
    await p.waitForTimeout(200);
    // Click action button to mold/load bricks
    await p.click('#rd-act');
    await p.waitForTimeout(400);
    // Interact with brick-molding modal (real clicks on its controls)
    for (let step = 0; step < 12; step++) {
      const open = await p.locator('dialog[open]').count();
      if (!open) break;
      const btn = p.locator('dialog[open] button:not([disabled])').last();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click().catch(() => {});
        await p.waitForTimeout(220);
      } else break;
    }
    const afterLoad = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1') || '{}').s);

    // Push loaded cart to D (7,3): Right, Down, Right, Up, Left, Up, Right, Right
    const route = ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight'];
    for (const k of route) {
      await p.keyboard.press(k);
      await p.waitForTimeout(160);
    }
    const finalState = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1') || '{}').s);
    if (charId === 'choeon') {
      await p.screenshot({ path: path.join(shotDir, 'kiln-real-delivery-choeon.png') });
    }
    const pass = undoWorked && finalState?.loaded === true && finalState?.delivered === true && errs.length === 0;
    results.push({
      char: charId, tier: ['t1', 't2', 't3'][ti], pass, undoWorked,
      loaded: !!afterLoad?.loaded, delivered: !!finalState?.delivered,
      steps: finalState?.steps || 0, pushes: finalState?.pushes || 0, errors: errs
    });
    console.log(`KILN REAL-INPUT [${charId}]: ${pass ? 'PASS' : 'FAIL'} undo=${undoWorked} loaded=${!!afterLoad?.loaded} delivered=${!!finalState?.delivered} steps=${finalState?.steps} pushes=${finalState?.pushes} errs=${errs.length}`);
    await ctx.close();
  }

  await browser.close();
  server.close();
  fs.writeFileSync(path.join(outDir, 'kiln-real-delivery.json'), JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));
})();
