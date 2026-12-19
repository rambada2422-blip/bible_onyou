#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '../..');
const outDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/data');
fs.mkdirSync(outDir, { recursive: true });

// Load road-maps.js and kiln-hint.js
const roadMapsCode = fs.readFileSync(path.join(root, 'web/expedition/road-maps.js'), 'utf8');
const kilnHintCode = fs.readFileSync(path.join(root, 'web/expedition/kiln-hint.js'), 'utf8');
const roadJsCode = fs.readFileSync(path.join(root, 'web/expedition/road.js'), 'utf8');

const ctx = { window: {}, console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(roadMapsCode + '\nthis.__roadMaps = roadMaps;', ctx);
vm.runInContext(kilnHintCode, ctx);
const roadMaps = ctx.__roadMaps;

// Extract blocked tiles and desert rules from road.js
const blockedMatch = roadJsCode.match(/const blocked\s*=\s*(['"][^'"]+['"])/);
const blockedTiles = blockedMatch ? vm.runInNewContext(blockedMatch[1]) : '#~^PB';
const undoCapMatch = roadJsCode.match(/undo\.length\s*>\s*(\d+)/);
const undoCap = undoCapMatch ? Number(undoCapMatch[1]) : null;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const results = {
  generatedAt: new Date().toISOString(),
  blockedTiles,
  undoCap,
  puzzles: {},
  anomalies: []
};

function parseMap(m) {
  const H = m.rows.length, W = m.rows[0].length;
  const sites = {};
  let start = null, cart = null;
  const tents = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = m.rows[y][x];
      if (ch === '@') start = { x, y };
      else if (ch === '*') cart = { x, y };
      else if (ch === ':') tents.push({ x, y });
      if (/[A-Z]/.test(ch) && ch !== 'P' && ch !== 'B') sites[ch] = { x, y };
    }
  }
  const can = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !blockedTiles.includes(m.rows[y][x]);
  return { W, H, start, cart, sites, tents, can };
}

// ============================================================
// 1. KILN CART PUZZLE: Independent Exhaustive State-Space Solver
// ============================================================
{
  const m = roadMaps.find(x => x.id === 'kiln');
  const P = parseMap(m);
  const L = P.sites.L, D = P.sites.D;
  const gameSolver = ctx.KilnHint.create(m, blockedTiles);

  const keyOf = (px, py, cx, cy, loaded) => `${px},${py},${cx},${cy},${loaded ? 1 : 0}`;
  const isGoal = (s) => s.loaded && s.cx === D.x && s.cy === D.y;

  // BFS from start to enumerate ALL reachable states and shortest path
  const startState = { px: P.start.x, py: P.start.y, cx: P.cart.x, cy: P.cart.y, loaded: false };
  const startKey = keyOf(startState.px, startState.py, startState.cx, startState.cy, startState.loaded);
  const distMap = new Map([[startKey, 0]]);
  const parentMap = new Map();
  const stateMap = new Map([[startKey, startState]]);
  const queue = [startKey];
  let shortestGoalKey = null;
  const goalStates = [];

  function neighbors(st) {
    const out = [];
    if (!st.loaded && st.cx === L.x && st.cy === L.y && Math.abs(st.px - L.x) + Math.abs(st.py - L.y) <= 1) {
      out.push({ next: { ...st, loaded: true }, action: 'load' });
    }
    for (const [dx, dy] of DIRS) {
      const nx = st.px + dx, ny = st.py + dy;
      if (!P.can(nx, ny)) continue;
      if (nx === st.cx && ny === st.cy) {
        const ncx = st.cx + dx, ncy = st.cy + dy;
        if (!P.can(ncx, ncy)) continue;
        out.push({ next: { px: nx, py: ny, cx: ncx, cy: ncy, loaded: st.loaded }, action: `push(${dx},${dy})` });
      } else {
        out.push({ next: { px: nx, py: ny, cx: st.cx, cy: st.cy, loaded: st.loaded }, action: `walk(${dx},${dy})` });
      }
    }
    return out;
  }

  // Also build reverse adjacency for exact backward solvability
  const revAdj = new Map();
  for (let qi = 0; qi < queue.length; qi++) {
    const k = queue[qi];
    const st = stateMap.get(k);
    const d = distMap.get(k);
    if (isGoal(st)) {
      if (!shortestGoalKey) shortestGoalKey = k;
      goalStates.push(k);
      continue; // Terminal state
    }
    for (const { next, action } of neighbors(st)) {
      const nk = keyOf(next.px, next.py, next.cx, next.cy, next.loaded);
      if (!revAdj.has(nk)) revAdj.set(nk, []);
      revAdj.get(nk).push(k);
      if (!distMap.has(nk)) {
        distMap.set(nk, d + 1);
        parentMap.set(nk, { prev: k, action });
        stateMap.set(nk, next);
        queue.push(nk);
      }
    }
  }

  // Backward BFS from all goal states to find exact set of solvable reachable states
  const solvableSet = new Set(goalStates);
  const bq = [...goalStates];
  for (let i = 0; i < bq.length; i++) {
    const k = bq[i];
    for (const prev of (revAdj.get(k) || [])) {
      if (!solvableSet.has(prev)) {
        solvableSet.add(prev);
        bq.push(prev);
      }
    }
  }

  // Reconstruct shortest path
  const shortestPath = [];
  if (shortestGoalKey) {
    let cur = shortestGoalKey;
    while (cur !== startKey) {
      const p = parentMap.get(cur);
      shortestPath.push(p.action);
      cur = p.prev;
    }
    shortestPath.reverse();
  }

  // Count distinct shortest paths via DP
  const pathCount = new Map([[startKey, 1n]]);
  const byDist = [...distMap.entries()].sort((a, b) => a[1] - b[1]);
  for (const [k, d] of byDist) {
    const st = stateMap.get(k);
    if (isGoal(st)) continue;
    const ways = pathCount.get(k) || 0n;
    for (const { next } of neighbors(st)) {
      const nk = keyOf(next.px, next.py, next.cx, next.cy, next.loaded);
      if (distMap.get(nk) === d + 1) {
        pathCount.set(nk, (pathCount.get(nk) || 0n) + ways);
      }
    }
  }
  const minSteps = shortestGoalKey ? distMap.get(shortestGoalKey) : null;
  let optimalPathsCount = 0n;
  for (const gk of goalStates) {
    if (distMap.get(gk) === minSteps) optimalPathsCount += (pathCount.get(gk) || 0n);
  }

  // Cross-check EVERY reachable state against game's KilnHint.solvable()
  let solverMismatches = 0;
  let hintFailures = 0;
  let checkedStates = 0;
  for (const [k, st] of stateMap.entries()) {
    if (isGoal(st)) continue;
    checkedStates++;
    const gameSt = { x: st.px, y: st.py, cart: { x: st.cx, y: st.cy }, loaded: st.loaded };
    const indSolvable = solvableSet.has(k);
    const gmSolvable = gameSolver.solvable(gameSt);
    if (indSolvable !== gmSolvable) {
      solverMismatches++;
      if (solverMismatches <= 5) {
        results.anomalies.push({
          severity: 'P1',
          puzzle: 'kiln',
          type: 'solver_mismatch',
          detail: `State ${k}: independent=${indSolvable}, gameSolver=${gmSolvable}`
        });
      }
    }
  }

  // Sample 200 solvable states and verify following gameSolver.solve(st) actually reaches goal
  const solvableList = [...solvableSet].filter(k => !isGoal(stateMap.get(k)));
  const stepSample = Math.max(1, Math.floor(solvableList.length / 200));
  for (let i = 0; i < solvableList.length; i += stepSample) {
    const st0 = stateMap.get(solvableList[i]);
    const plan = gameSolver.solve({ x: st0.px, y: st0.py, cart: { x: st0.cx, y: st0.cy }, loaded: st0.loaded });
    if (!plan) { hintFailures++; continue; }
    let cur = { ...st0 };
    for (const step of plan) {
      if (step.kind === 'load') cur.loaded = true;
      else if (step.kind === 'walk') { cur.px += step.dx; cur.py += step.dy; }
      else if (step.kind === 'push') { cur.px += step.dx; cur.py += step.dy; cur.cx += step.dx; cur.cy += step.dy; }
    }
    if (!isGoal(cur)) hintFailures++;
  }

  // Monte Carlo random walk test (1000 trials, max 80 steps each)
  let rng = 123456789;
  const rand = () => ((rng = (rng * 1664525 + 1013904223) >>> 0) / 4294967296);
  let randomWins = 0, randomStucks = 0;
  for (let t = 0; t < 1000; t++) {
    let cur = { ...startState };
    for (let step = 0; step < 80; step++) {
      if (isGoal(cur)) { randomWins++; break; }
      const nbs = neighbors(cur);
      const pick = nbs[Math.floor(rand() * nbs.length)];
      cur = pick.next;
      if (!solvableSet.has(keyOf(cur.px, cur.py, cur.cx, cur.cy, cur.loaded))) {
        randomStucks++;
        break;
      }
    }
  }

  results.puzzles.kiln = {
    name: '고센 수레 퍼즐 (kiln)',
    solvable: shortestGoalKey !== null,
    shortestSteps: minSteps,
    shortestPushes: shortestPath.filter(a => a.startsWith('push')).length,
    shortestPath,
    totalReachableStates: stateMap.size,
    solvableStates: solvableSet.size,
    deadEndStates: stateMap.size - solvableSet.size,
    deadEndRatioPct: +(((stateMap.size - solvableSet.size) / stateMap.size) * 100).toFixed(2),
    distinctOptimalPaths: optimalPathsCount.toString(),
    gameSolverExhaustiveChecks: checkedStates,
    gameSolverMismatches: solverMismatches,
    hintPlanVerificationFailures: hintFailures,
    randomWalkWinRatePct: +(randomWins / 10).toFixed(2),
    randomWalkStuckRatePct: +(randomStucks / 10).toFixed(2),
    undoStackCap: undoCap
  };
  if (solverMismatches > 0) {
    results.anomalies.push({ severity: 'P1', puzzle: 'kiln', type: 'solver_mismatch_total', detail: `${solverMismatches} mismatches` });
  }
  if (hintFailures > 0) {
    results.anomalies.push({ severity: 'P1', puzzle: 'kiln', type: 'hint_plan_failed', detail: `${hintFailures} hint plans failed to reach goal` });
  }
}

// ============================================================
// 2. DESERT SHADE / WATER PUZZLE: Exact BFS Solver
// ============================================================
{
  const m = roadMaps.find(x => x.id === 'desert');
  const P = parseMap(m);
  const E = P.sites.E;
  // Extract initial water and sun rules from road.js
  const initWaterMatch = roadJsCode.match(/water:\s*(\d+)/);
  const initWater = initWaterMatch ? Number(initWaterMatch[1]) : 5;
  const maxWaterMatch = roadJsCode.match(/Math\.min\((\d+),\s*s\.water/);
  const maxWater = maxWaterMatch ? Number(maxWaterMatch[1]) : initWater;

  function cellShade(x, y, turn) {
    const ch = m.rows[y][x];
    if (ch === ':') return true;
    const side = Math.floor(turn / 4) % 2 ? 1 : -1;
    const nx = x + side;
    return nx >= 0 && nx < P.W && ['^', 'P'].includes(m.rows[y][nx]);
  }

  // Note: in road.js, check how applyDesertTurn works!
  // Let's parse exact water drain cadence: "볕에서 세 걸음마다 물이 한 모금 줄어든다" -> sunSteps % 3 === 0 -> water--
  const tentIndex = new Map(P.tents.map((t, i) => [`${t.x},${t.y}`, i]));
  const startKey = `${P.start.x},${P.start.y},${initWater},0,0,0`;
  const dist = new Map([[startKey, 0]]);
  const q = [{ x: P.start.x, y: P.start.y, water: initWater, sun: 0, turnMod: 0, tentsMask: 0, key: startKey }];
  let bestSteps = null, bestWaterLeft = -1, goalCount = 0;

  for (let i = 0; i < q.length; i++) {
    const cur = q[i];
    const d = dist.get(cur.key);
    if (cur.x === E.x && cur.y === E.y) {
      if (bestSteps === null) { bestSteps = d; bestWaterLeft = cur.water; }
      goalCount++;
      continue;
    }
    if (d > 40) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!P.can(nx, ny)) continue;
      let water = cur.water, sun = cur.sun, tentsMask = cur.tentsMask;
      const shaded = cellShade(nx, ny, cur.turnMod);
      if (shaded) {
        sun = 0;
        const ti = tentIndex.get(`${nx},${ny}`);
        if (ti !== undefined && !(tentsMask & (1 << ti))) {
          tentsMask |= (1 << ti);
          water = Math.min(maxWater, water + 2);
        }
      } else {
        sun++;
        if (sun >= 3) {
          sun = 0;
          water--;
        }
      }
      if (water < 0) continue;
      const nextTurnMod = (cur.turnMod + 1) % 8;
      const nk = `${nx},${ny},${water},${sun},${nextTurnMod},${tentsMask}`;
      if (!dist.has(nk)) {
        dist.set(nk, d + 1);
        q.push({ x: nx, y: ny, water, sun, turnMod: nextTurnMod, tentsMask, key: nk });
      }
    }
  }

  results.puzzles.desert = {
    name: '수르 광야 그늘·물 관리 퍼즐 (desert)',
    solvable: bestSteps !== null,
    initWater,
    maxWater,
    tentCount: P.tents.length,
    shortestSteps: bestSteps,
    waterRemainingOnShortest: bestWaterLeft,
    exploredStates: dist.size,
    reachableGoalStates: goalCount
  };
  if (bestSteps === null) {
    results.anomalies.push({ severity: 'P0', puzzle: 'desert', type: 'unsolvable', detail: 'Desert puzzle has no valid path to Elim!' });
  }
}

// ============================================================
// 3. OTHER 5 ROAD MAPS: Shortest Paths & Reachability
// ============================================================
for (const id of ['reeds', 'frogs', 'sea', 'ridge', 'years']) {
  const m = roadMaps.find(x => x.id === id);
  const P = parseMap(m);
  function bfsDist(from, to) {
    const seen = new Map([[`${from.x},${from.y}`, 0]]);
    const q = [from];
    for (let i = 0; i < q.length; i++) {
      const c = q[i];
      const d = seen.get(`${c.x},${c.y}`);
      if (c.x === to.x && c.y === to.y) return d;
      for (const [dx, dy] of DIRS) {
        const nx = c.x + dx, ny = c.y + dy;
        if (!P.can(nx, ny)) continue;
        const k = `${nx},${ny}`;
        if (!seen.has(k)) { seen.set(k, d + 1); q.push({ x: nx, y: ny }); }
      }
    }
    return null;
  }
  const siteDists = {};
  let allReachable = true;
  for (const [sid, pos] of Object.entries(P.sites)) {
    // Player can interact from adjacent cell (dist <= 1) or on cell if walkable
    let best = P.can(pos.x, pos.y) ? bfsDist(P.start, pos) : null;
    for (const [dx, dy] of DIRS) {
      const ax = pos.x + dx, ay = pos.y + dy;
      if (P.can(ax, ay)) {
        const d = bfsDist(P.start, { x: ax, y: ay });
        if (d !== null && (best === null || d < best)) best = d;
      }
    }
    siteDists[sid] = best;
    if (best === null) {
      allReachable = false;
      results.anomalies.push({ severity: 'P0', puzzle: id, type: 'unreachable_site', detail: `Site ${sid} (${m.signs[sid]}) unreachable from start` });
    }
  }
  results.puzzles[id] = {
    name: `${m.title} (${id})`,
    solvable: allReachable,
    sites: Object.keys(P.sites),
    distancesFromStart: siteDists
  };
}

// ============================================================
// 4. 2D CONTENT & 3D CONTENT QUESTION AUDIT (Difficulty & Random Pass)
// ============================================================
{
  const qCtx = { window: {}, BO: {}, BO3D: {}, console };
  qCtx.window = qCtx;
  vm.createContext(qCtx);
  vm.runInContext(fs.readFileSync(path.join(root, 'web/js/content.js'), 'utf8'), qCtx);
  vm.runInContext(fs.readFileSync(path.join(root, 'web3d/js/content3d.js'), 'utf8'), qCtx);

  const C = qCtx.BO.content;
  const tierStats = { t1: { count: 0, avgOpts: 0, multiOk: 0, zeroOk: 0, randPassProbSum: 0 }, t2: { count: 0, avgOpts: 0, multiOk: 0, zeroOk: 0, randPassProbSum: 0 }, t3: { count: 0, avgOpts: 0, multiOk: 0, zeroOk: 0, randPassProbSum: 0 } };

  for (const [sid, sc] of Object.entries(C.scenes || {})) {
    for (const tid of ['t1', 't2', 't3']) {
      const qs = [];
      if (sc.gates && sc.gates[tid]) qs.push(...sc.gates[tid]);
      if (sc.spot && sc.spot[tid]) {
        qs.push(sc.spot[tid]);
        if (sc.spot[tid].pair) qs.push(sc.spot[tid].pair);
      }
      for (const q of qs) {
        if (!q || !Array.isArray(q.options)) continue;
        const st = tierStats[tid];
        st.count++;
        st.avgOpts += q.options.length;
        const oks = q.options.filter(o => o.ok).length;
        if (oks === 0) {
          st.zeroOk++;
          results.anomalies.push({ severity: 'P0', puzzle: sid, type: 'question_zero_ok', detail: `${sid} ${tid} question has 0 correct options` });
        }
        if (oks > 1) st.multiOk++;
        st.randPassProbSum += oks / q.options.length;
      }
    }
  }
  for (const tid of ['t1', 't2', 't3']) {
    const st = tierStats[tid];
    if (st.count > 0) {
      st.avgOpts = +(st.avgOpts / st.count).toFixed(2);
      st.avgRandomFirstTryPassPct = +((st.randPassProbSum / st.count) * 100).toFixed(1);
    }
    delete st.randPassProbSum;
  }
  results.puzzles.quiz_tiers = {
    name: '2D 본편 관문/관찰 질문 난이도 (t1/t2/t3)',
    tiers: tierStats
  };
}

fs.writeFileSync(path.join(outDir, 'puzzle-audit.json'), JSON.stringify(results, null, 2));
console.log('=== PUZZLE SOLVER AUDIT COMPLETE ===');
console.log(JSON.stringify(results.puzzles.kiln, null, 2));
console.log(JSON.stringify(results.puzzles.desert, null, 2));
console.log('Quiz tier stats:', JSON.stringify(results.puzzles.quiz_tiers.tiers));
console.log('Total anomalies:', results.anomalies.length);
if (results.anomalies.length) console.log(results.anomalies);
