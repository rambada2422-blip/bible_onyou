/* 고센 마을 모퉁이에서 가려진 앞사람 되찾기 (GPT 최종 품질 검증 P1-1, 12-17).
 * 마을 한 화면(dist/goshen.html?mission=village)을 requestAnimationFrame을 손으로 넘기며 조작한다 (30·60fps 재현과 같은 방식).
 *   1. 입구·골목·벽돌 마당에서는 옅어지는 집이 없다.
 *   2. GPT가 본 모퉁이 (0.61, 0.04): 앞의 두 집(청록 천 집·남동 집)이 함께 .18까지 옅어지고, 다른 집은 그대로다.
 *      카메라와 앞사람(휴)의 다리·몸통(높이 .35~1.2) 사이에 옅어지지 않은 집이 없다 (카메라 방향은 화면 투영에서 거꾸로 구한다).
 *   3. 빠져나오면 두 집 모두 1.0으로 돌아온다 (.2초 안팎).
 *   4. 깜빡임: 집이 막 옅어지기 시작하는 자리에서 앞뒤로 바로 돌아서기를 열 번 해도 옅게 할 집이 바뀌지 않는다.
 *      모퉁이에서도 같은 돌아서기에 두 집이 다시 밝아지지 않는다.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. '실제 폰에서 바로 돌아설 때 깜빡임'은 실기기 확인으로 따로 적는다. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/goshen-corner-fade');
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'];
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ proxy, args: GL });
  const results = [];
  try {
    const origin = await gameOrigin(browser);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const errors = [];
    context.on('weberror', (event) => errors.push(event.error().message));
    await context.addInitScript(() => {
      window.borderProbe = {};
      Object.defineProperty(window, 'GoshenWorld', {
        configurable: true,
        set(api) {
          Object.defineProperty(window, 'GoshenWorld', {
            value: { ...api, create(canvas, options) {
              const world = api.create(canvas, { ...options, onFrame(frame) { borderProbe.frame = frame; options.onFrame(frame); } });
              borderProbe.world = world;
              return world;
            } }
          });
        }
      });
      // 이 시험만: 프레임을 손으로 넘긴다.
      const queue = [];
      let now = 1000;
      window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
      window.cancelAnimationFrame = () => {};
      window.stepFrames = (count, ms) => { for (let i = 0; i < count; i++) { now += ms; const list = queue.splice(0); for (const cb of list) cb(now); } };
      try { localStorage.clear(); localStorage.setItem('onyou.campaign.v1', JSON.stringify({ v: 1, tier: 1, sound: false, slots: {} })); } catch (_) {}
    });
    const p = await context.newPage();
    await p.goto(origin + '/goshen.html?mission=village');
    await p.waitForFunction(() => window.borderProbe && window.borderProbe.world);
    await p.evaluate(() => stepFrames(2, 16));
    await p.waitForFunction(() => window.borderProbe.frame && Array.isArray(window.borderProbe.frame.occluded));
    await p.evaluate(() => {
      const w = borderProbe.world, V = window.VillageScenery;
      // 화면 투영 p = A·(x,y,z) + b 에서 A의 두 행에 모두 수직인 방향이 시선이다. 위(+y)를 향하게 하면 카메라 쪽이다.
      const at = (x, y, z) => w.project(x, z, y), o = at(0, 0, 0);
      const col = (dx, dy, dz) => { const v = at(dx, dy, dz); return [v.x - o.x, v.y - o.y]; };
      const ex = col(1, 0, 0), ey = col(0, 1, 0), ez = col(0, 0, 1);
      const r1 = [ex[0], ey[0], ez[0]], r2 = [ex[1], ey[1], ez[1]];
      let d = [r1[1] * r2[2] - r1[2] * r2[1], r1[2] * r2[0] - r1[0] * r2[2], r1[0] * r2[1] - r1[1] * r2[0]];
      const len = Math.hypot(...d); d = d.map((v) => v / len); if (d[1] < 0) d = d.map((v) => -v);
      window.toCamera = d;
      // 높이 h의 앞사람 한 점에서 카메라 쪽으로 쏜 선이 지나는 집 (집 상자는 장면이 쓰는 그대로).
      window.blockers = (h) => {
        const [px, pz] = borderProbe.frame.party[0], list = [];
        for (const box of V.occluders) {
          let t0 = 0, t1 = Infinity, miss = false;
          for (const [from, dir, lo, hi] of [[px, d[0], box.minX, box.maxX], [h, d[1], 0, box.h], [pz, d[2], box.minZ, box.maxZ]]) {
            if (Math.abs(dir) < 1e-9) { if (from < lo || from > hi) { miss = true; break; } continue; }
            let a = (lo - from) / dir, b = (hi - from) / dir; if (a > b) [a, b] = [b, a];
            t0 = Math.max(t0, a); t1 = Math.min(t1, b);
          }
          if (!miss && t0 <= t1) list.push([box.id, +box.alpha.toFixed(3)]);
        }
        return list;
      };
      window.alphas = () => Object.fromEntries(V.occluders.map((o) => [o.id, +o.alpha.toFixed(3)]));
      // (x,z)까지 조이스틱으로 걷는다 (오른쪽 = 북동, 아래 = 남동). 프레임마다 옅게 할 집 목록을 남긴다.
      window.walkTo = (x, z, ms = 16, tol = 0.06) => {
        const log = [];
        for (let i = 0; i < 600; i++) {
          const f = borderProbe.frame, dx = x - f.x, dz = z - f.z, l = Math.hypot(dx, dz);
          if (l < tol) break;
          const sx = Math.SQRT1_2 * dx - Math.SQRT1_2 * dz, sy = Math.SQRT1_2 * dx + Math.SQRT1_2 * dz, n = Math.hypot(sx, sy);
          w.move(sx / n, sy / n); stepFrames(1, ms);
          log.push([+borderProbe.frame.x.toFixed(3), +borderProbe.frame.z.toFixed(3), borderProbe.frame.occluded.join(',')]);
        }
        w.move(0, 0); stepFrames(12, ms);
        return log;
      };
    });
    const state = () => p.evaluate(() => ({ at: [+borderProbe.frame.x.toFixed(2), +borderProbe.frame.z.toFixed(2)], faded: borderProbe.frame.faded, occluded: borderProbe.frame.occluded, alphas: alphas() }));
    const dimmed = (s) => Object.entries(s.alphas).filter(([, a]) => a < 0.999).map(([id]) => id).sort();

    /* 1. 입구·골목·벽돌 마당 */
    const X = (c) => 1.8 * (c - 5), Z = (r) => 1.8 * (r - 4);
    for (const [name, x, z] of [['입구', null, null], ['골목 (2,4)', X(2), Z(4)], ['골목 (4,4)', X(4), Z(4)], ['벽돌 마당', X(7) - 0.3, Z(3) + 0.3]]) {
      await p.evaluate(([x, z]) => { const V = window.VillageScenery; borderProbe.world.restore(x === null ? { x: V.start.x, z: V.start.z } : { x, z }); stepFrames(40, 16); }, [x, z]);
      const s = await state();
      assert.deepEqual(s.occluded, [], name + '에서는 옅게 할 집이 없다 ' + JSON.stringify(s));
      assert.deepEqual(dimmed(s), [], name + '에서는 모든 집이 1.0 ' + JSON.stringify(s.alphas));
    }
    results.push('입구·골목·벽돌 마당: 옅어진 집 없음');

    /* 2. GPT가 본 모퉁이 (0.61, 0.04): 골목에서 걸어 들어간다 */
    await p.evaluate(() => { borderProbe.world.restore({ x: -1.8, z: 0 }); stepFrames(20, 16); });
    const inLog = await p.evaluate(() => walkTo(0.61, 0.04));
    await p.evaluate(() => stepFrames(30, 16));
    const corner = await state();
    assert(Math.hypot(corner.at[0] - 0.61, corner.at[1] - 0.04) < 0.1, '모퉁이에 섰다 ' + JSON.stringify(corner.at));
    assert.equal(corner.faded, 'house-cloth', '가장 앞의 집은 예전처럼 청록 천 집이다');
    assert.deepEqual([...corner.occluded].sort(), ['house-cloth', 'house-se'], '앞의 두 집을 함께 옅게 한다 ' + JSON.stringify(corner));
    assert.deepEqual(dimmed(corner), ['house-cloth', 'house-se'], '다른 집은 그대로다 ' + JSON.stringify(corner.alphas));
    for (const id of ['house-cloth', 'house-se']) assert(corner.alphas[id] <= 0.181, id + '는 .18까지 옅어진다 ' + corner.alphas[id]);
    const sight = await p.evaluate(() => [0.35, 0.6, 0.9, 1.2].map((h) => [h, blockers(h)]));
    for (const [h, list] of sight) {
      for (const [id, alpha] of list) assert(alpha <= 0.181, '높이 ' + h + '의 앞사람과 카메라 사이 ' + id + '가 옅어져 있다 (' + alpha + ')');
    }
    const lineCount = sight.reduce((n, [, list]) => n + list.length, 0);
    assert(lineCount >= 2, '모퉁이에서는 집이 실제로 앞사람 시선을 가로지른다 ' + JSON.stringify(sight));
    await p.evaluate(() => stepFrames(1, 16));
    // 수동 RAF에서 다음 프레임을 기다리지 않고, 방금 판정한 합성 화면을 그대로 찍는다.
    const capture = await context.newCDPSession(p);
    try {
      const {data} = await capture.send('Page.captureScreenshot', {format:'jpeg',quality:84,fromSurface:true});
      fs.writeFileSync(path.join(out,'01-모퉁이-두집옅게.jpg'), Buffer.from(data,'base64'));
    } finally { await capture.detach(); }
    results.push('모퉁이 (0.61, 0.04): 청록 천 집 ' + corner.alphas['house-cloth'] + ' · 남동 집 ' + corner.alphas['house-se'] + ' · 다리~몸통 시선 ' + lineCount + '곳 모두 옅음');

    /* 4b. 모퉁이에서 바로 돌아서기: 두 집이 다시 밝아지지 않는다 */
    const turn = await p.evaluate(() => {
      const w = borderProbe.world, seen = new Set(), maxAlpha = { 'house-cloth': 0, 'house-se': 0 };
      for (let k = 0; k < 10; k++) {
        for (const dir of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          w.move(dir[0], dir[1]); stepFrames(3, 16); w.move(0, 0); stepFrames(2, 16);
          seen.add([...borderProbe.frame.occluded].sort().join(','));
          for (const o of window.VillageScenery.occluders) if (o.id in maxAlpha) maxAlpha[o.id] = Math.max(maxAlpha[o.id], o.alpha);
        }
      }
      return { sets: [...seen], maxAlpha, at: [borderProbe.frame.x, borderProbe.frame.z] };
    });
    assert.deepEqual(turn.sets, ['house-cloth,house-se'], '모퉁이에서 돌아서도 옅게 할 집이 그대로다 ' + JSON.stringify(turn));
    for (const [id, a] of Object.entries(turn.maxAlpha)) assert(a <= 0.181, id + '가 돌아서는 동안 다시 밝아지지 않는다 ' + a);
    results.push('모퉁이 돌아서기 40번: 두 집 그대로 (가장 밝을 때 ' + JSON.stringify(turn.maxAlpha) + ')');

    /* 3. 빠져나오기: 두 집 모두 1.0 */
    await p.evaluate(() => walkTo(-1.8, 0));
    await p.evaluate(() => stepFrames(20, 16));
    const outside = await state();
    assert.deepEqual(outside.occluded, [], '빠져나오면 옅게 할 집이 없다 ' + JSON.stringify(outside));
    assert.deepEqual(dimmed(outside), [], '빠져나오면 두 집 모두 1.0 ' + JSON.stringify(outside.alphas));
    results.push('빠져나온 뒤: 두 집 모두 1.0');

    /* 4a. 막 옅어지기 시작하는 자리에서 앞뒤로 바로 돌아서기 */
    const edge = await p.evaluate(() => {
      const w = borderProbe.world, E = [Math.SQRT1_2, Math.SQRT1_2], W = [-Math.SQRT1_2, -Math.SQRT1_2];
      w.restore({ x: -1.8, z: 0 }); stepFrames(20, 16);
      // 동쪽으로 한 프레임씩 걸어 처음 옅게 할 집이 생기는 자리(경계)를 찾는다.
      let bx = null, set = '';
      for (let i = 0; i < 400 && bx === null; i++) {
        w.move(...E); stepFrames(1, 16);
        if (borderProbe.frame.occluded.length) { bx = borderProbe.frame.x; set = borderProbe.frame.occluded.join(','); }
      }
      w.move(0, 0);
      if (bx === null) return { bx };
      // 골목으로 물러나 집이 1.0으로 돌아온 뒤 경계 바로 바깥에 서서, 경계를 넘나들도록 동·서로 짧게 밀고 놓기를 열 번 한다.
      // (이미 옅어진 집은 .25 넓은 상자로 판정하므로 경계 바로 곁에서는 1.0으로 돌아오지 않는다. 그래서 먼저 멀리 물러난다.)
      w.restore({ x: -1.8, z: 0 }); stepFrames(40, 16);
      w.restore({ x: bx - 0.05, z: 0 }); stepFrames(4, 16);
      const before = borderProbe.frame.occluded.join(',');
      const changes = [];
      let last = before, minX = Infinity, maxX = -Infinity;
      for (let k = 0; k < 10; k++) {
        for (const dir of [E, W]) {
          w.move(...dir); 
          for (let i = 0; i < 6; i++) { stepFrames(1, 16); const f = borderProbe.frame, now = f.occluded.join(','); minX = Math.min(minX, f.x); maxX = Math.max(maxX, f.x); if (now !== last) changes.push([k, now, +f.x.toFixed(3)]); last = now; }
          w.move(0, 0);
          for (let i = 0; i < 6; i++) { stepFrames(1, 16); const f = borderProbe.frame, now = f.occluded.join(','); minX = Math.min(minX, f.x); maxX = Math.max(maxX, f.x); if (now !== last) changes.push([k, now, +f.x.toFixed(3)]); last = now; }
        }
      }
      return { bx, set, before, changes, minX, maxX };
    });
    assert(edge.bx !== null, '골목에서 모퉁이로 가면 옅게 할 집이 생긴다');
    assert.equal(edge.before, '', '경계 바로 바깥에서는 옅게 할 집이 없다 ' + JSON.stringify(edge));
    assert(edge.minX < edge.bx && edge.maxX > edge.bx, '돌아서기가 실제로 경계를 넘나든다 ' + JSON.stringify(edge));
    assert(edge.changes.length === 1 && edge.changes[0][1] === edge.set, '경계를 넘나들어도 처음 한 번 옅어진 뒤 바뀌지 않는다 (깜빡임 없음) ' + JSON.stringify(edge));
    results.push('경계 x=' + edge.bx.toFixed(2) + ' (' + edge.set + ') · ' + edge.minX.toFixed(2) + '~' + edge.maxX.toFixed(2) + '를 오가는 돌아서기 20번 동안 한 번만 옅어짐');

    assert.deepEqual(errors, []);
    console.log(results.join('\n'));
    console.log('고센 모퉁이 두 집 옅게 · ' + results.length + '건 · no errors');
    await context.close();
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error('FAIL', error && error.stack ? error.stack : error);
  process.exit(1);
});
