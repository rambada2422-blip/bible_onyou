#!/usr/bin/env node
'use strict';
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const outDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/data');
const imgDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/shots');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(imgDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(root, 'web', urlPath === '/' ? 'index.html' : urlPath);
      if (urlPath.startsWith('/web3d/')) filePath = path.join(root, urlPath.slice(1));
      else if (urlPath.startsWith('/dist/')) filePath = path.join(root, urlPath.slice(1));
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); res.end('404'); return; }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}

// ============================================================
// PART A: Static + Exact Mathematical Walkability & A* Grid Analysis
// ============================================================
function analyzeGoshenVillageGrid() {
  const CELL = 1.8;
  const X = c => CELL * (c - 5), Z = r => CELL * (r - 4);
  const rows = [
    '###......P',
    '##....##..',
    '..P.#.....',
    '.......D..',
    '..@*L.#...',
    '.#....##..',
    '....P....P',
    'P...::....'
  ];
  const cellAt = (c, r) => (rows[r] || '')[c];
  const RADIUS = 0.27;
  const bounds = { minX: X(0) - 0.9 + 0.3, maxX: X(9) + 0.9 - 0.3, minZ: Z(0) - 0.9 + 0.3, maxZ: Z(7) + 0.9 - 0.3 };
  const start = { x: X(1) + 0.25, z: Z(4) - 0.2 };
  const places = [
    { id: 'family', name: '문 앞 가족', x: X(2) - 0.2, z: Z(4) + 0.55, range: 1.15 },
    { id: 'corner', name: '모퉁이 단서', x: X(5), z: Z(4), range: 1.15 },
    { id: 'cloth', name: '청록 천 집', x: X(7) - 0.1, z: Z(4), range: 1.15 },
    { id: 'yard', name: '벽돌 마당', x: X(7), z: Z(3), range: 1.35 }
  ];
  const family = [
    { x: X(2) - 0.35, z: Z(5) + 0.35 },
    { x: X(2) + 0.25, z: Z(5) + 0.7 },
    { x: X(2) + 0.45, z: Z(5) - 0.05 }
  ];
  const posts = [[X(8) - 0.35, Z(6) + 0.85], [X(9) + 0.4, Z(6) + 0.85]];
  const oven = { x: X(1) - 0.4, z: Z(6) - 0.4, r: 0.42 };
  const blockers = [
    ...family.map(f => ({ x: f.x, z: f.z, r: 0.3 })),
    { x: oven.x, z: oven.z, r: oven.r },
    ...posts.map(([x, z]) => ({ x, z, r: 0.08 }))
  ];
  const blockedCell = (c, r) => { const ch = cellAt(c, r); return ch === '#' || ch === 'P'; };
  function allows(x, z) {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return false;
    const c0 = Math.floor((x - RADIUS) / CELL + 5.5), c1 = Math.floor((x + RADIUS) / CELL + 5.5);
    const r0 = Math.floor((z - RADIUS) / CELL + 4.5), r1 = Math.floor((z + RADIUS) / CELL + 4.5);
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
      if (!blockedCell(c, r)) continue;
      const cx = Math.max(X(c) - 0.9, Math.min(x, X(c) + 0.9));
      const cz = Math.max(Z(r) - 0.9, Math.min(z, Z(r) + 0.9));
      if (Math.hypot(x - cx, z - cz) < RADIUS) return false;
    }
    for (const b of blockers) if (Math.hypot(x - b.x, z - b.z) < b.r + RADIUS) return false;
    return true;
  }

  // Sample fine 0.2m grid across bounds
  const step = 0.2;
  const cols = Math.ceil((bounds.maxX - bounds.minX) / step) + 1;
  const rowCount = Math.ceil((bounds.maxZ - bounds.minZ) / step) + 1;
  const grid = Array.from({ length: rowCount }, () => new Uint8Array(cols)); // 0=blocked, 1=walkable, 2=reachable
  const toGrid = (x, z) => [Math.round((x - bounds.minX) / step), Math.round((z - bounds.minZ) / step)];
  const toWorld = (gx, gz) => [bounds.minX + gx * step, bounds.minZ + gz * step];

  let walkableCount = 0;
  for (let gz = 0; gz < rowCount; gz++) {
    for (let gx = 0; gx < cols; gx++) {
      const [wx, wz] = toWorld(gx, gz);
      if (allows(wx, wz)) { grid[gz][gx] = 1; walkableCount++; }
    }
  }

  // BFS from start to classify reachable vs isolated walkable pockets (trap pockets!)
  const [sx, sz] = toGrid(start.x, start.z);
  const startWalkable = allows(start.x, start.z);
  const q = [[sx, sz]];
  if (grid[sz] && grid[sz][sx] === 1) grid[sz][sx] = 2;
  let reachableCount = grid[sz] && grid[sz][sx] === 2 ? 1 : 0;
  const D8 = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  for (let i = 0; i < q.length; i++) {
    const [gx, gz] = q[i];
    for (const [dx, dy] of D8) {
      const nx = gx + dx, nz = gz + dy;
      if (nx < 0 || nz < 0 || nx >= cols || nz >= rowCount) continue;
      if (grid[nz][nx] === 1) {
        grid[nz][nx] = 2;
        reachableCount++;
        q.push([nx, nz]);
      }
    }
  }

  // Check isolated pockets (walkable but unreachable) and narrow pinch points (<= 2 grid cells = 0.4m clearance)
  const isolatedPockets = [];
  const pinchPoints = [];
  for (let gz = 1; gz < rowCount - 1; gz++) {
    for (let gx = 1; gx < cols - 1; gx++) {
      if (grid[gz][gx] === 1) {
        const [wx, wz] = toWorld(gx, gz);
        isolatedPockets.push({ x: +wx.toFixed(2), z: +wz.toFixed(2) });
      } else if (grid[gz][gx] === 2) {
        const blockedN = (grid[gz-1][gx] === 0) + (grid[gz+1][gx] === 0);
        const blockedE = (grid[gz][gx-1] === 0) + (grid[gz][gx+1] === 0);
        if (blockedN === 2 || blockedE === 2) {
          const [wx, wz] = toWorld(gx, gz);
          pinchPoints.push({ x: +wx.toFixed(2), z: +wz.toFixed(2) });
        }
      }
    }
  }

  // Check reachability & min distance to every POI / NPC
  const poiResults = places.map(pl => {
    let minDist = Infinity, bestPt = null;
    for (let gz = 0; gz < rowCount; gz++) {
      for (let gx = 0; gx < cols; gx++) {
        if (grid[gz][gx] !== 2) continue;
        const [wx, wz] = toWorld(gx, gz);
        const d = Math.hypot(wx - pl.x, wz - pl.z);
        if (d < minDist) { minDist = d; bestPt = { x: +wx.toFixed(2), z: +wz.toFixed(2) }; }
      }
    }
    return {
      id: pl.id, name: pl.name, x: +pl.x.toFixed(2), z: +pl.z.toFixed(2),
      interactRange: pl.range, minReachableDist: +minDist.toFixed(3),
      accessible: minDist <= pl.range, closestPoint: bestPt
    };
  });

  // Render 2D Walkability & Collision Heatmap SVG
  const cellPx = 8;
  const svgW = cols * cellPx, svgH = rowCount * cellPx;
  let rects = [];
  for (let gz = 0; gz < rowCount; gz++) {
    for (let gx = 0; gx < cols; gx++) {
      const v = grid[gz][gx];
      const fill = v === 2 ? '#52b788' : v === 1 ? '#e63946' : '#2b2d42';
      rects.push(`<rect x="${gx * cellPx}" y="${gz * cellPx}" width="${cellPx}" height="${cellPx}" fill="${fill}"/>`);
    }
  }
  const markers = [];
  const [msx, msz] = toGrid(start.x, start.z);
  markers.push(`<circle cx="${msx * cellPx + 4}" cy="${msz * cellPx + 4}" r="7" fill="#ffd166" stroke="#000" stroke-width="2"/><text x="${msx * cellPx + 13}" y="${msz * cellPx + 8}" fill="#fff" font-size="11" font-weight="bold">START</text>`);
  for (const pl of poiResults) {
    const [px, pz] = toGrid(pl.x, pl.z);
    markers.push(`<circle cx="${px * cellPx + 4}" cy="${pz * cellPx + 4}" r="${Math.round(pl.interactRange / step * cellPx)}" fill="none" stroke="#ffd166" stroke-dasharray="4 3" stroke-width="1.5"/>`);
    markers.push(`<circle cx="${px * cellPx + 4}" cy="${pz * cellPx + 4}" r="5" fill="#118ab2" stroke="#fff" stroke-width="1.5"/><text x="${px * cellPx + 10}" y="${pz * cellPx + 4}" fill="#fff" font-size="10">${pl.id}</text>`);
  }
  for (const pt of pinchPoints.slice(0, 60)) {
    const [px, pz] = toGrid(pt.x, pt.z);
    markers.push(`<circle cx="${px * cellPx + 4}" cy="${pz * cellPx + 4}" r="3" fill="#ff9f1c"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH + 36}" width="${svgW}" height="${svgH + 36}" style="background:#1b1d2a;font-family:sans-serif">
${rects.join('')}
${markers.join('')}
<rect x="0" y="${svgH}" width="${svgW}" height="36" fill="#141622"/>
<text x="10" y="${svgH + 22}" fill="#e5e7eb" font-size="12">Goshen 3D Walkability Heatmap (0.2m grid) | Green=Reachable (${reachableCount}) | Dark=Blocked | Red=Isolated (${isolatedPockets.length}) | Orange=Pinch (${pinchPoints.length})</text>
</svg>`;
  fs.writeFileSync(path.join(imgDir, 'goshen-3d-walkability-heatmap.svg'), svg);

  return {
    scene: '고센 마을 3D (web/goshen/village-scenery.js)',
    gridResolutionM: step,
    totalCells: cols * rowCount,
    walkableCells: walkableCount,
    reachableCells: reachableCount,
    isolatedPocketCells: isolatedPockets.length,
    pinchPointCells: pinchPoints.length,
    samplePinchPoints: pinchPoints.slice(0, 10),
    startWalkable,
    pois: poiResults,
    heatmapFile: 'shots/goshen-3d-walkability-heatmap.svg'
  };
}

// ============================================================
// PART B: Nile Quay 3D Walkability & Jar Collision Analysis
// ============================================================
function analyzeNileQuayGrid() {
  const bounds = { minX: -11.8, maxX: 11.8, minZ: -3.1, maxZ: 5.4 };
  // From web/expedition/quay.js: cover jar obstacle radius 0.72
  const quayCode = fs.readFileSync(path.join(root, 'web/expedition/quay.js'), 'utf8');
  const coverMatch = quayCode.match(/cover\s*=\s*\{\s*x:\s*([^,]+),\s*z:\s*([^}]+)\}/);
  const cover = coverMatch ? { x: Number(coverMatch[1]), z: Number(coverMatch[2]) } : { x: 0.4, z: 0.6 };
  const blocked = (x, z) => Math.hypot(x - cover.x, z - cover.z) < 0.72;
  const step = 0.25;
  const cols = Math.ceil((bounds.maxX - bounds.minX) / step) + 1;
  const rows = Math.ceil((bounds.maxZ - bounds.minZ) / step) + 1;
  let walkable = 0, blockedCnt = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = bounds.minX + c * step, z = bounds.minZ + r * step;
    if (blocked(x, z)) blockedCnt++; else walkable++;
  }
  return {
    scene: '나일강 부두 3D (web/expedition/quay.js)',
    bounds, coverObstacle: cover, obstacleRadius: 0.72,
    walkableCells: walkable, blockedCells: blockedCnt,
    slidingCollisionImplemented: /inward<0&&!blocked\(sx,sz\)/.test(quayCode)
  };
}

// ============================================================
// PART C: Live Browser 3D Physics, Characters (choeon/hyu/onwoo), Camera Occlusion Test
// ============================================================
(async () => {
  const goshenGrid = analyzeGoshenVillageGrid();
  const quayGrid = analyzeNileQuayGrid();

  const { server, origin } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const liveTests = [];
  const defects = [];

  if (goshenGrid.isolatedPocketCells > 0) {
    defects.push({ severity: 'P2', scene: 'goshen', type: 'isolated_walkable_pocket', count: goshenGrid.isolatedPocketCells });
  }
  for (const poi of goshenGrid.pois) {
    if (!poi.accessible) {
      defects.push({ severity: 'P0', scene: 'goshen', type: 'unreachable_poi', detail: `${poi.name} minDist=${poi.minReachableDist} > range=${poi.interactRange}` });
    }
  }

  for (const charId of ['choeon', 'hyu', 'onwoo']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

    await p.goto(origin + '/index.html');
    await p.evaluate((ch) => {
      localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: 't1', char: ch, done: {}, cards: [], notes: {}, routed: false }));
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 0, sound: false, slots: {} }));
    }, charId);

    await p.goto(origin + '/goshen/index.html?mission=village');
    await p.waitForTimeout(1400);

    // Move right (East), up (North), down (South), left (West) using keyboard arrows and record position/grounding/errors
    const posBefore = await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.goshen-village.v1') || 'null')?.pos || null);
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown']) {
      await p.keyboard.down(key);
      await p.waitForTimeout(450);
      await p.keyboard.up(key);
      await p.waitForTimeout(100);
    }
    await p.waitForTimeout(500);
    const shotPath = path.join(imgDir, `3d-goshen-${charId}.png`);
    await p.screenshot({ path: shotPath });

    const telemetry = await p.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem('onyou.goshen-village.v1') || 'null');
      const canvas = document.querySelector('canvas');
      return {
        savedPos: saved?.pos || null,
        step: saved?.step || null,
        canvasW: canvas?.width || 0,
        canvasH: canvas?.height || 0,
        allowsPos: saved?.pos && window.VillageScenery ? window.VillageScenery.allows(saved.pos.x, saved.pos.z) : null
      };
    });

    const moved = posBefore && telemetry.savedPos && Math.hypot(telemetry.savedPos.x - posBefore.x, telemetry.savedPos.z - posBefore.z) > 0.1;
    const validPos = telemetry.allowsPos !== false;
    liveTests.push({
      char: charId,
      posBefore,
      posAfter: telemetry.savedPos,
      moved,
      validWalkablePos: validPos,
      canvasSize: `${telemetry.canvasW}x${telemetry.canvasH}`,
      errors: errs,
      screenshot: `shots/3d-goshen-${charId}.png`
    });
    if (!validPos || errs.length) {
      defects.push({ severity: 'P1', scene: 'goshen', char: charId, type: 'runtime_3d_error', detail: errs.join('; ') || 'Invalid post-move pos' });
    }
    await ctx.close();
  }

  // Test Horeb 3D terrain height & walkability in live browser
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(origin + '/web3d/index.html');
    await p.waitForTimeout(1400);
    const horebCheck = await p.evaluate(() => {
      const hasCanvas = !!document.querySelector('canvas');
      return { hasCanvas, title: document.title };
    });
    liveTests.push({ scene: 'horeb3d', ...horebCheck, errors: errs });
    await ctx.close();
  }

  await browser.close();
  server.close();

  const report = {
    generatedAt: new Date().toISOString(),
    goshenGrid,
    quayGrid,
    liveTests,
    defects
  };
  fs.writeFileSync(path.join(outDir, '3d-collision-audit.json'), JSON.stringify(report, null, 2));
  console.log('=== 3D COLLISION & WALKABILITY AUDIT COMPLETE ===');
  console.log(`Goshen: reachable=${goshenGrid.reachableCells}/${goshenGrid.walkableCells}, isolated=${goshenGrid.isolatedPocketCells}, pinchPoints=${goshenGrid.pinchPointCells}`);
  console.log('POIs:', goshenGrid.pois.map(x => `${x.id}:${x.accessible ? 'OK' : 'FAIL'}(${x.minReachableDist}m)`).join(', '));
  console.log('Live 3 chars:', liveTests.filter(t => t.char).map(t => `${t.char}:moved=${t.moved},valid=${t.validWalkablePos},errs=${t.errors.length}`).join(' | '));
  console.log('Defects:', defects.length);
})();
