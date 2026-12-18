/* 고센 마을 (출 1:8–14) · 최종판 P4 (12-16).
   수첩 속 수레 모형(road-maps.js kiln)과 같은 10×8칸 위에 흙집·골목·벽돌 마당을 세운다.
   한 칸은 1.8, 북쪽은 −Z, 동쪽은 +X다 (GPT C 움직임 '권장 등록'). 열 c, 행 r 칸의 중심은 X=1.8(c−5), Z=1.8(r−4).
   #칸은 집, P칸은 지나갈 수 없는 초목, :칸은 지나갈 수 있는 차양이다. 수레(3,4)와 흙 작업대(4,4)는 수첩 모형에만 있고,
   마을에서는 빈 땅이다 (GPT A). 청록 천이 걸린 집 (6,4), 그 서쪽 모퉁이 (5,4), 벽돌 자리 (7,3)는 두 장면에서 같다.
   이 장면은 『탐험대 이야기』의 창작 배치다. 이름 없는 마을 사람만 나오고, 세 친구는 보기만 한다. */
(function () {
  'use strict';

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
  const tau = Math.PI * 2;
  const RADIUS = .27;
  const bounds = {minX: X(0) - .9 + .3, maxX: X(9) + .9 - .3, minZ: Z(0) - .9 + .3, maxZ: Z(7) + .9 - .3};
  // 마을 서쪽 끝, 4행의 열린 골목에서 들어온다. 처음에는 동쪽(골목 안쪽)을 본다.
  // 남동쪽 카메라와 사이에 가족의 집 (1,5)이 끼지 않는 자리다 (첫 화면에서 집이 옅어지지 않는다).
  const start = {x: X(1) + .25, z: Z(4) - .2, turn: Math.PI / 2};
  // 근접 판정: 들어갈 때 1.15, 나올 때 1.40 (GPT C). 벽돌 마당은 목표라 조금 넓게 잡는다.
  const places = [
    {id: 'family', x: X(2) - .2, z: Z(4) + .55, range: 1.15, exit: 1.4},
    {id: 'corner', x: X(5), z: Z(4), range: 1.15, exit: 1.4},
    {id: 'cloth', x: X(7) - .1, z: Z(4), range: 1.15, exit: 1.4},
    {id: 'yard', x: X(7), z: Z(3), range: 1.35, exit: 1.65}
  ];
  const goalSpots = {
    family: {x: X(2) - .2, z: Z(4) + .55, r: .7},
    corner: {x: X(5), z: Z(4), r: .7},
    cloth: {x: X(7) - .1, z: Z(4), r: .7},
    yard: {x: X(7), z: Z(3), r: .9}
  };
  // 서 있는 가족 · 아궁이 · 빨랫줄 기둥은 원으로 막는다. 움직이는 일꾼은 대신 길을 비켜 준다.
  const family = [
    {seed: 11, x: X(2) - .35, z: Z(5) + .35, turn: -1.25},
    {seed: 12, x: X(2) + .25, z: Z(5) + .7, turn: -1.05},
    {seed: 5, x: X(2) + .45, z: Z(5) - .05, turn: -1.5, wave: true}
  ];
  const posts = [[X(8) - .35, Z(6) + .85], [X(9) + .4, Z(6) + .85]];
  const oven = {x: X(1) - .4, z: Z(6) - .4, r: .42};
  const blockers = [
    ...family.map(f => ({x: f.x, z: f.z, r: .3})),
    {x: oven.x, z: oven.z, r: oven.r},
    ...posts.map(([x, z]) => ({x, z, r: .08}))
  ];
  function blockedCell(c, r) {
    const ch = cellAt(c, r);
    return ch === '#' || ch === 'P';
  }
  function allows(x, z) {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return false;
    // 막힌 칸을 몸 반지름만큼 넓혀 본다. 골목의 실제 통로 폭은 1.8−2×0.27=1.26 (최소 0.95보다 넓다).
    const c0 = Math.floor((x - RADIUS) / CELL + 5.5), c1 = Math.floor((x + RADIUS) / CELL + 5.5);
    const r0 = Math.floor((z - RADIUS) / CELL + 4.5), r1 = Math.floor((z + RADIUS) / CELL + 4.5);
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
      if (!blockedCell(c, r)) continue;
      // 이웃 칸과 겹친 모서리만 정확히 잰다 (모퉁이를 둥글게 돌 수 있다).
      const cx = Math.max(X(c) - .9, Math.min(x, X(c) + .9)), cz = Math.max(Z(r) - .9, Math.min(z, Z(r) + .9));
      if (Math.hypot(x - cx, z - cz) < RADIUS) return false;
    }
    for (const b of blockers) if (Math.hypot(x - b.x, z - b.z) < b.r + RADIUS) return false;
    return true;
  }
  // Find a walkable heading to the yard, including from a child's saved position.
  // Cell centres form a small fixed map. Test each shortcut with the same clearance as walking.
  const yardPaths = new Map();
  function clearWalk(x, z, target) {
    const dx = target.x - x, dz = target.z - z;
    // A rounded touch heading needs clearance on both sides of the clothesline posts.
    const lengthSquared = dx * dx + dz * dz;
    for (const prop of blockers) {
      const t = Math.min(1, ((prop.x - x) * dx + (prop.z - z) * dz) / (lengthSquared || 1));
      if (t > 0 && Math.hypot(x + t * dx - prop.x, z + t * dz - prop.z) < prop.r + RADIUS + .10) return false;
    }
    const steps = Math.ceil(Math.hypot(dx, dz) / (RADIUS / 2));
    for (let i = 1; i <= steps; i++)
      if (!allows(x + dx * i / steps, z + dz * i / steps)) return false;
    return true;
  }
  function pathToYard(x, z) {
    const cols = rows[0].length;
    if (!yardPaths.size) {
      const queue = [{c: 7, r: 3, x: goalSpots.yard.x, z: goalSpots.yard.z, next: null}];
      yardPaths.set(3 * cols + 7, queue[0]);
      for (let i = 0; i < queue.length; i++) {
        const next = queue[i];
        for (const [dc, dr] of [[0,-1],[-1,0],[1,0],[0,1]]) {
          const c = next.c + dc, r = next.r + dr, id = r * cols + c;
          if (!cellAt(c,r) || blockedCell(c,r) || yardPaths.has(id)) continue;
          const node = {c, r, x: X(c), z: Z(r), next};
          if (!allows(node.x,node.z) || !clearWalk(node.x,node.z,next)) continue;
          yardPaths.set(id,node); queue.push(node);
        }
      }
    }
    const c = Math.round(x / CELL + 5), r = Math.round(z / CELL + 4);
    const node = yardPaths.get(r * cols + c);
    let visible = null;
    for (let step = node; step; step = step.next)
      if (clearWalk(x,z,step)) visible = step;
    if (!visible) {
      // Some open cells have a family member or an oven at their centre.
      // Join the nearest visible alley instead of losing the mark beside that prop.
      let best = Infinity;
      for (const step of yardPaths.values()) {
        const d = Math.hypot(step.x - x, step.z - z);
        if (d < best && clearWalk(x,z,step)) { best = d; visible = step; }
      }
    }
    return visible;
  }
  function yardGuide() {
    let target = null, startX = 0, startZ = 0;
    return (x, z) => {
      if (target && Math.hypot(x-target.x,z-target.z) >= .23) {
        // Keep the promised turn while walking its segment. Changing cell at a doorway
        // can otherwise alternate the mark between the old alley and the new one.
        const dx = target.x-startX, dz = target.z-startZ;
        const t = Math.max(0,Math.min(1,((x-startX)*dx+(z-startZ)*dz)/(dx*dx+dz*dz || 1)));
        if (Math.hypot(x-startX-t*dx,z-startZ-t*dz) <= .45) return target;
      }
      startX=x; startZ=z;
      target=pathToYard(x,z);
      return target;
    };
  }
  function region(x, z) {
    if (x > X(6) + .9 && z < Z(3) + .9) return 'yard';
    if (x < X(2) + .9) return 'entry';
    return 'lane';
  }
  // 짐을 진 일꾼의 길: 남쪽 골목(3,7)에서 북쪽으로, 4행을 따라 동쪽 집 앞 (5,4)까지, 집에 막혀 북쪽 (5,3)으로 돌아
  // 집 너머 3행을 따라 벽돌 자리 (7,3)로 간다. 수첩 모형의 수레가 지나는 길과 같다. 돌아갈 때는 같은 길의 반대쪽으로 걷는다.
  const route = [[3, 7.7], [3, 4], [5, 4], [5, 3], [7, 3]].map(([c, r]) => [X(c), Z(r)]);
  const landmarks = [
    {id: 'cloth', x: X(6) + .95, y: 1.35, z: Z(4), rx: .42, rz: .5},
    {id: 'family', x: X(2) + .1, y: .7, z: Z(5) + .3, rx: .7, rz: .6},
    {id: 'yard', x: X(7) + .55, y: .3, z: Z(3) - .55, rx: .65, rz: .55}
  ];
  const shadows = [];
  const occluders = [];
  let leader = {x: start.x, z: start.z};

  // 땅 그림: 모래길이 가장 넓고 (#E8C995), 집 자리는 조금 어둡게, 벽돌 마당은 붉은 흙빛.
  function terrain() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 768;
    const g = c.getContext('2d', {willReadFrequently: true}), rnd = window.BO3D._modelKit.rng(51);
    const px = x => (x + 20) * c.width / 40, py = z => (z + 15) * c.height / 30, s = c.width / 40;
    g.fillStyle = '#d7bd8f'; g.fillRect(0, 0, c.width, c.height);
    // 마을 밖 남쪽과 동쪽은 밭, 먼 북서쪽에는 좁은 물빛 띠 하나 (GPT A).
    g.fillStyle = '#9aa36e'; g.fillRect(0, py(7.4), c.width, c.height - py(7.4));
    for (let z = 7.6; z < 15; z += .36) { g.fillStyle = z % .72 < .36 ? '#8b9763' : '#a5ad77'; g.fillRect(0, py(z), c.width, .16 * s); }
    g.fillStyle = '#789C9C'; g.fillRect(0, py(-12.6), c.width, .55 * s);
    g.fillStyle = '#a9c2bd'; g.fillRect(0, py(-12.45), c.width, .12 * s);
    // 마을 바닥
    g.fillStyle = '#e8c995'; g.fillRect(px(X(0) - .9), py(Z(0) - .9), 10 * CELL * s, 8 * CELL * s);
    for (let r = 0; r < 8; r++) for (let col = 0; col < 10; col++) {
      const ch = cellAt(col, r), x0 = px(X(col) - .9), y0 = py(Z(r) - .9), w = CELL * s;
      if (ch === '#') { g.fillStyle = '#b99064'; g.fillRect(x0, y0, w, w); }
      else if (ch === 'P') { g.fillStyle = '#a99a6a'; g.fillRect(x0 + 3, y0 + 3, w - 6, w - 6); }
    }
    // 벽돌 마당과 그 동쪽 말리는 자리: 붉은 흙먼지
    g.fillStyle = 'rgba(174,96,69,.20)'; g.beginPath(); g.ellipse(px(X(7) + .4), py(Z(3) - .3), 1.6 * s, 1.3 * s, 0, 0, tau); g.fill();
    g.fillStyle = 'rgba(174,96,69,.14)'; g.fillRect(px(8.3), py(-6.2), 4.4 * s, 6.8 * s);
    // 짐을 진 사람이 다닌 길: 밟혀 다져진 밝은 띠
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    route.forEach(([x, z], i) => i ? g.lineTo(px(x), py(z)) : g.moveTo(px(x), py(z)));
    for (const [width, tone] of [[1.3, 'rgba(158,111,69,.24)'], [1.10, '#d6b482'], [.80, '#e2c397']]) {
      g.lineWidth = width * s; g.strokeStyle = tone; g.stroke();
    }
    // Small alternating impressions continue round the house where the worker turns.
    for (let k = 1; k < route.length; k++) {
      const [x, z] = route[k - 1], dx = route[k][0] - x, dz = route[k][1] - z;
      const length = Math.hypot(dx, dz), angle = Math.atan2(dz, dx);
      for (let n = 0, t = .22; t < length - .1; n++, t += .39) {
        const side = n % 2 ? .12 : -.12;
        const u = px(x + (dx*t - dz*side)/length), v = py(z + (dz*t + dx*side)/length);
        g.fillStyle = 'rgba(128,90,57,.42)'; g.beginPath();
        g.ellipse(u, v, .105*s, .044*s, angle, 0, tau); g.fill();
      }
    }
    // 흙 결과 성긴 금 (걷는 길을 가리지 않게 옅게)
    for (let i = 0; i < 9000; i++) {
      const x = rnd() * c.width, y = rnd() * c.height;
      g.fillStyle = i % 3 ? 'rgba(255,244,206,.10)' : 'rgba(92,70,40,.08)';
      g.beginPath(); g.ellipse(x, y, .8 + rnd() * 3.6, .4 + rnd() * 1.2, rnd() * .4, 0, tau); g.fill();
    }
    g.strokeStyle = 'rgba(120,88,56,.22)'; g.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      let x = px(X(0) - .6 + rnd() * 17.4), y = py(Z(0) - .6 + rnd() * 13.6);
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (rnd() - .5) * 14; y += (rnd() - .5) * 10; g.lineTo(x, y); }
      g.stroke();
    }
    const tex = new window.THREE.CanvasTexture(c); tex.encoding = window.THREE.sRGBEncoding; return tex;
  }

  // 흙집 한 채. 화면에 보이는 남(+Z)·동(+X) 면에만 문과 창을 단다. door: 'e' 또는 's', at: 그 면 위의 자리.
  function house(h, x0, z0, x1, z1, height, door, seed, extra) {
    const {T, kit, box, rod, pot} = h;
    const b = new kit.Builder(), rnd = kit.rng(seed);
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const tones = ['#c48d62', '#bb845a', '#cc976b'];
    box(b, '#a87650', cx, .14, cz, w + .05, .28, d + .05);
    box(b, tones[seed % 3], cx, height / 2 + .1, cz, w, height - .2, d);
    // 벽의 2~3톤 얼룩과 얕은 흙손 자국
    for (let i = 0; i < Math.ceil((w + d) * 2.2); i++) {
      const onEast = rnd() < d / (w + d), y = .45 + rnd() * (height - .8), tone = tones[(i + seed) % 3];
      if (onEast) box(b, tone, x1 + .006, y, z0 + .2 + rnd() * (d - .4), .012, .2 + rnd() * .35, .3 + rnd() * .6);
      else box(b, tone, x0 + .2 + rnd() * (w - .4), y, z1 + .006, .3 + rnd() * .6, .2 + rnd() * .35, .012);
    }
    // 지붕: 윗면은 밝게, 낮은 난간과 나무 들보 끝
    box(b, '#d9b48a', cx, height + .02, cz, w + .1, .12, d + .1);
    box(b, '#ecd5a8', cx, height + .1, cz, w - .1, .04, d - .1);
    for (const [ax, az, lw, ld] of [[cx, z1 + .02, w + .1, .12], [cx, z0 - .02, w + .1, .12], [x1 + .02, cz, .12, d + .1], [x0 - .02, cz, .12, d + .1]])
      box(b, '#cfa57a', ax, height + .2, az, lw, .22, ld);
    for (let i = 0; i < Math.floor(w / .5); i++) rod(b, '#7d5a40', h.point(x0 + .3 + i * .5, height - .14, z1 - .1), h.point(x0 + .3 + i * .5, height - .14, z1 + .16), .045);
    for (let i = 0; i < Math.floor(d / .5); i++) rod(b, '#7d5a40', h.point(x1 - .1, height - .14, z0 + .3 + i * .5), h.point(x1 + .16, height - .14, z0 + .3 + i * .5), .045);
    // 문: 성인 키의 약 1.2배 (GPT A). 한 단계 어두운 문틀과 안쪽 그늘.
    const dh = 1.98, dw = .78;
    if (door) {
      if (door.face === 'e') {
        box(b, '#6f4d38', x1 + .012, dh / 2 + .2, door.at, .03, dh, dw + .16);
        box(b, '#3f3431', x1 + .03, dh / 2 + .16, door.at, .02, dh - .12, dw);
        box(b, '#8d6a4b', x1 + .07, dh + .26, door.at, .14, .14, dw + .4);
        box(b, '#cfb48a', x1 + .25, .04, door.at, .42, .08, dw + .2);
      } else {
        box(b, '#6f4d38', door.at, dh / 2 + .2, z1 + .012, dw + .16, dh, .03);
        box(b, '#3f3431', door.at, dh / 2 + .16, z1 + .03, dw, dh - .12, .02);
        box(b, '#8d6a4b', door.at, dh + .26, z1 + .07, dw + .4, .14, .14);
        box(b, '#cfb48a', door.at, .04, z1 + .25, dw + .2, .08, .42);
      }
    }
    // 작은 창과 창턱
    for (const wdw of extra?.windows || []) {
      if (wdw.face === 'e') {
        box(b, '#4c4038', x1 + .015, wdw.y, wdw.at, .02, .36, .42);
        box(b, '#e0c69c', x1 + .06, wdw.y - .22, wdw.at, .1, .06, .52);
      } else {
        box(b, '#4c4038', wdw.at, wdw.y, z1 + .015, .42, .36, .02);
        box(b, '#e0c69c', wdw.at, wdw.y - .22, z1 + .06, .52, .06, .1);
      }
    }
    // Shallow timber lintels and reed screens belong to the wall mesh, so they fade with it.
    for (const win of extra?.windows || []) {
      const east = win.face === 'e';
      for (let i = -1; i <= 1; i++) {
        box(b, '#92704f', east ? x1+.035 : win.at+i*.10, win.y+.015,
          east ? win.at+i*.10 : z1+.035, east ? .025 : .021, .29, east ? .021 : .025);
      }
    }
    if (door && seed % 3 !== 1) {
      const east = door.face === 'e', width = dw + .30;
      for (let i = 0; i < 6; i++) {
        const side = (i - 2.5) * width / 6;
        box(b, i % 2 ? '#b89b66' : '#ceb780', east ? x1+.24 : door.at+side, dh+.19,
          east ? door.at+side : z1+.24, east ? .50 : width/6, .047, east ? width/6 : .50,
          east ? 0 : .13, 0, east ? -.13 : 0);
      }
    }
    // 지붕 위 생활 흔적: 말리는 거적과 항아리
    if (extra?.roof) {
      const mx = cx - w * .15;
      box(b, '#b79966', mx, height + .155, cz, w * .40, .035, d * .48);
      for (let i = -2; i <= 2; i++)
        box(b, '#dcc698', mx + i*w*.075, height+.177, cz, .028, .012, d*.47);
      for (const side of [-1, 1])
        box(b, '#886c48', mx, height+.185, cz+side*d*.17, w*.40, .013, .025);
      pot(b, x0 + .35, z0 + .4, .5, '#a96c4d');
    }
    const mesh = b.mesh(new T.MeshLambertMaterial({vertexColors: true}));
    mesh.receiveShadow = true;
    occluders.push({id: extra?.id || ('house-' + seed), mesh, minX: x0 - .1, maxX: x1 + .1, minZ: z0 - .1, maxZ: z1 + .1, h: height + .3});
    shadows.push([cx + .55, cz + .55, w + 1.1, d + 1.1]);
    return mesh;
  }

  // 중경의 두 종려 (GPT 최종 품질 P2-3, 12-17): 같은 높이의 잎이 되풀이되지 않게 입구 북쪽 (2,2)는 높게 하고 잎을 돌린다.
  // 짐 진 일꾼이 북쪽으로 걷다 동쪽으로 꺾는 3열 곁 (4,6)은 낮게 하고 줄기를 화단 남동쪽(카메라 쪽)으로 옮겨 기울여,
  // 높은 시점에서 잎이 일꾼과 꺾이는 모퉁이를 덜 덮게 한다. 칸과 화단은 그대로라 지나갈 수 있는 곳은 같다.
  const palmLook = {'2,2': {h: 4.15, turn: -.6, dx: 0, dz: 0}, '4,6': {h: 2.45, turn: Math.PI / 4, dx: .38, dz: .38}};
  function planter(h, b, c, r, seed) {
    // 지나갈 수 없는 초목 칸: 낮은 흙 둔덕 + 종려 한 그루 + 덤불 (칸 전체를 채워 막힌 칸으로 읽히게)
    const {box, orb, palm, tri, point, kit} = h, x = X(c), z = Z(r), rnd = kit.rng(seed);
    for (const [ax, az, lw, ld] of [[x, z + .82, 1.7, .16], [x, z - .82, 1.7, .16], [x + .82, z, .16, 1.7], [x - .82, z, .16, 1.7]])
      box(b, '#b08960', ax, .14, az, lw, .28, ld);
    box(b, '#8d7a52', x, .06, z, 1.5, .1, 1.5);
    const px = x + (rnd() - .5) * .3, pz = z + (rnd() - .5) * .3, ph = 3.1 + rnd() * .7, look = palmLook[c + ',' + r];
    if (look) palm(b, px + look.dx, pz + look.dz, look.h, seed, look.turn);
    else palm(b, px, pz, ph, seed);
    for (let i = 0; i < 9; i++) {
      const bx = x + (rnd() - .5) * 1.3, bz = z + (rnd() - .5) * 1.3, s = .16 + rnd() * .16;
      if (i % 3 === 0) orb(b, ['#6f8459', '#7f9461', '#5e7550'][i % 3], bx, s * .8, bz, s * 1.3, s * .9, s * 1.2);
      else for (let j = 0; j < 4; j++) {
        const a = j * Math.PI / 2 + i;
        tri(b, j % 2 ? '#768366' : '#8a9a6b', point(bx, .05, bz), point(bx + .06, .05, bz + .04), point(bx + s * 1.6 * Math.cos(a), s * 2.6, bz + s * 1.6 * Math.sin(a)));
      }
    }
  }

  function bundleMesh(h, color) {
    // 둥근 짐 하나 (GPT A '짐의 둥근 실루엣'). 끈 두 줄로 등에 맨다.
    const {T, kit, orb, rod, point} = h, b = new kit.Builder();
    orb(b, color, 0, 0, 0, .24, .27, .2);
    orb(b, '#d8c49a', 0, .2, 0, .14, .07, .12);
    rod(b, '#7a5a3a', point(-.12, .18, .17), point(-.1, -.12, .19), .022);
    rod(b, '#7a5a3a', point(.12, .18, .17), point(.1, -.12, .19), .022);
    const m = b.mesh(new T.MeshLambertMaterial({vertexColors: true}), null, true);
    return m;
  }

  function build(h) {
    const {T, kit, box, orb, rod, point, pot, tri} = h;
    occluders.length = 0; shadows.length = 0;
    const b = new kit.Builder(), rnd = kit.rng(77);
    // 바깥 경계: 먼 쪽(북·서)에 낮은 흙담. 4행 서쪽은 입구로 비운다. 가까운 쪽(남·동)은 화면을 가리지 않게 비운다.
    // 먼 북쪽 담과 담 너머 원경은 저녁 안개 색(#d9b07e) 쪽으로 조금 옮겨 명암을 낮춘다 (P2-3: 배경이 물러나고 중경의 일꾼이 먼저 보이게).
    const wallNorth = Z(0) - 1.15, wallWest = X(0) - 1.15;
    box(b, '#c69b6e', (wallWest + X(9) + 1.2) / 2, .45, wallNorth, X(9) + 1.2 - wallWest, .9, .32);
    box(b, '#dbb789', (wallWest + X(9) + 1.2) / 2, .93, wallNorth, X(9) + 1.25 - wallWest, .08, .38);
    for (const [za, zb] of [[wallNorth, Z(4) - .95], [Z(4) + .95, Z(7) + 1.1]]) {
      box(b, '#c09468', wallWest, .45, (za + zb) / 2, .32, .9, zb - za);
      box(b, '#dcb98c', wallWest, .93, (za + zb) / 2, .38, .08, zb - za);
    }
    // 입구 기둥 두 개
    for (const zz of [Z(4) - 1.05, Z(4) + 1.05]) { box(b, '#b98a5f', wallWest, .7, zz, .5, 1.4, .5); box(b, '#e5c79c', wallWest, 1.45, zz, .58, .1, .58); }
    // 담 너머 먼 집과 종려: 수평선과 깊이 (원경)
    for (let i = 0; i < 9; i++) {
      const fx = -14 + i * 3.1, fz = -10.6 - rnd() * 1.4, fw = 1.6 + rnd() * 1.4, fh = 1.4 + rnd() * 1.1;
      box(b, i % 2 ? '#cfa477' : '#c79b6e', fx, fh / 2, fz, fw, fh, 1.4);
      box(b, '#e0bd8e', fx, fh + .05, fz, fw + .08, .1, 1.48);
    }
    for (const [px, pz, ph, ps] of [[-12.6, -9.6, 3.6, 3], [-8.2, -11.8, 3.2, 5], [-2.2, -10.2, 3.9, 7], [3.6, -11.6, 3.3, 9], [-13.2, -3.5, 3.4, 11], [-13, 3.6, 3, 13]]) h.palm(b, px, pz, ph, ps);
    // 지나갈 수 없는 초목 칸 (P)
    rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'P') planter(h, b, c, r, 30 + c * 7 + r); }));
    // 차양 (4,7)·(5,7): 아래를 지나갈 수 있다. 네 기둥 위에 엮은 갈대 거적을 얹는다. 그늘에 생활 도구.
    {
      const cx = (X(4) + X(5)) / 2, cz = Z(7) + .05, w = 3.3, d = 1.5, y = 2.05, strips = 11;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(b, '#7d5a40', point(cx + sx * (w / 2 - .1), 0, cz + sz * (d / 2 - .1)), point(cx + sx * (w / 2 - .1), y, cz + sz * (d / 2 - .1)), .05);
      for (let i = 0; i < strips; i++) box(b, i % 2 ? '#b49a63' : '#c8ae76', cx - w / 2 + w * (i + .5) / strips, y + .05 + .02 * Math.sin(i * 1.7), cz, w / strips + .012, .05, d + .14);
      for (const zz of [cz - d / 2 - .02, cz + d / 2 + .02]) box(b, '#8f7347', cx, y, zz, w + .08, .07, .07);
    }
    box(b, '#b9a06e', (X(4) + X(5)) / 2, .03, Z(7) + .05, 2.8, .04, 1.2);
    for (const [x, z, s, col] of [[X(4) - .7, Z(7) - .2, .72, '#ad6549'], [X(4) - .25, Z(7) + .25, .55, '#ca8e5f'], [X(5) + .55, Z(7) + .3, .8, '#985f46']]) pot(b, x, z, s, col);
    // 맷돌 한 벌
    box(b, '#9c8f7e', X(5) - .2, .1, Z(7) - .15, .7, .2, .4); orb(b, '#b3a693', X(5) - .2, .27, Z(7) - .15, .14, .08, .1);
    // 짐을 지어 가는 곳: 남쪽 골목 끝의 둥근 짐 무더기
    for (let i = 0; i < 6; i++) orb(b, ['#c9b58a', '#b9a27a', '#a98c62'][i % 3], X(3) - .55 + (i % 3) * .3, .2 + Math.floor(i / 3) * .25, Z(7) + .62 + (i % 2) * .12, .22, .2, .19);
    // 벽돌 자리 (7,3): 낮게 쌓은 벽돌과 내려놓은 짐 (말리거나 굽는 방식은 정하지 않는다 · GPT A)
    const brick = (x, y, z, ry) => { box(b, '#ae6045', x, y, z, .42, .13, .2, 0, ry); box(b, '#7f4632', x, y - .075, z, .4, .02, .18, 0, ry); };
    const matX = X(7)+.9, matZ = Z(3)-.50;
    box(b, '#bd9e66', matX,.021,matZ,1.95,.035,.76);
    for (const side of [-1,1]) box(b, '#698b7e',matX+side*.84,.045,matZ,.10,.012,.76);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 4 - k; i++) for (let j = 0; j < 2; j++) brick(X(7) + .25 + i * .44 + k * .22, .08 + k * .15, Z(3) - .62 + j * .24, 0);
    for (let i = 0; i < 4; i++) orb(b, ['#c9b58a', '#b9a27a'][i % 2], X(7) + .5 + i * .3, .18, Z(3) - 1.0 - (i % 2) * .08, .2, .18, .17);
    // 마을 동쪽 밖: 줄지어 놓인 벽돌 (가까운 쪽이라 낮게만)
    for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) {
      if ((i + j) % 7 === 3) continue;
      brick(X(9) + 1.35 + i * .58, .07, Z(1) - .4 + j * .52, (rnd() - .5) * .08);
    }
    // 아궁이 (흙 화덕) · 물 항아리 · 바구니
    orb(b, '#b5835c', oven.x, .32, oven.z, .44, .42, .44); orb(b, '#3a2d27', oven.x + .3, .32, oven.z + .25, .12, .14, .06);
    box(b, '#8c6a4a', oven.x - .1, .62, oven.z, .3, .05, .3);
    for (const [x, z, s, col] of [[X(1) + 1.15, Z(5) - .55, .62, '#a96c4d'], [X(6) + 1.18, Z(4) + .62, .58, '#b0714f'], [X(6) + 1.2, Z(4) - .7, .5, '#9a5f44'], [X(4) + 1.12, Z(2) + .55, .56, '#ad7350'], [X(7) + .4, Z(5) + 1.18, .6, '#a5694a']]) pot(b, x, z, s, col);
    for (const [x, z] of [[X(2) - .55, Z(1) + .6], [X(5) + .6, Z(1) + .55]]) { box(b, '#8f7350', x, .2, z, .32, .4, .32); box(b, '#b89a6c', x, .41, z, .34, .04, .34); }
    // 빨랫줄 기둥과 줄 (천은 바람에 움직이므로 animate에서 단다)
    for (const [x, z] of posts) rod(b, '#7c5a3e', point(x, 0, z), point(x, 1.85, z), .045);
    rod(b, '#d9c49c', point(posts[0][0], 1.8, posts[0][1]), point(posts[1][0], 1.8, posts[1][1]), .012);
    // 문간의 발판·물그릇: 마을이 사는 곳으로 읽히게 하는 작은 흔적
    box(b, '#c9ad83', X(2) + .35, .03, Z(5) + .2, .9, .05, .6);
    const land = b.mesh(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}));
    // 집은 한 채씩 따로 그린다. 인물을 가린 집 한 채만 옅게 할 수 있다 (world.js field.occluders).
    const houses = [
      house(h, X(0) - .85, Z(0) - .85, X(2) + .85, Z(0) + .85, 2.6, {face: 's', at: X(2)}, 3, {windows: [{face: 's', at: X(0) + .1, y: 1.7}], roof: true, id: 'house-nw'}),
      house(h, X(0) - .85, Z(1) - .85, X(1) + .85, Z(1) + .85, 2.3, {face: 'e', at: Z(1)}, 4, {windows: [{face: 's', at: X(0) + .4, y: 1.5}], id: 'house-nw2'}),
      house(h, X(6) - .85, Z(1) - .85, X(7) + .85, Z(1) + .85, 2.45, {face: 's', at: X(6)}, 5, {windows: [{face: 's', at: X(7) + .1, y: 1.6}, {face: 'e', at: Z(1), y: 1.6}], roof: true, id: 'house-n'}),
      house(h, X(4) - .85, Z(2) - .85, X(4) + .85, Z(2) + .85, 2.25, {face: 'e', at: Z(2)}, 6, {windows: [{face: 's', at: X(4), y: 1.5}], id: 'house-mid'}),
      house(h, X(6) - .85, Z(4) - .85, X(6) + .85, Z(4) + .85, 2.5, {face: 'e', at: Z(4)}, 7, {windows: [{face: 's', at: X(6), y: 1.55}], id: 'house-cloth'}),
      house(h, X(6) - .85, Z(5) - .85, X(7) + .85, Z(5) + .85, 2.2, {face: 's', at: X(7)}, 8, {windows: [{face: 'e', at: Z(5), y: 1.45}], roof: true, id: 'house-se'}),
      house(h, X(1) - .85, Z(5) - .85, X(1) + .85, Z(5) + .85, 2.35, {face: 'e', at: Z(5)}, 9, {windows: [{face: 's', at: X(1), y: 1.5}], id: 'house-family'})
    ];
    for (const m of houses) land.add(m);
    return land;
  }

  function softShadow(T) {
    const stamp = document.createElement('canvas'); stamp.width = stamp.height = 64;
    const g = stamp.getContext('2d'), shade = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    shade.addColorStop(0, 'rgba(48,44,32,.5)'); shade.addColorStop(.6, 'rgba(59,50,33,.24)'); shade.addColorStop(1, 'rgba(59,50,33,0)');
    g.fillStyle = shade; g.fillRect(0, 0, 64, 64);
    return new T.MeshBasicMaterial({map: new T.CanvasTexture(stamp), transparent: true, depthWrite: false});
  }

  function animate(scene, h) {
    const {T, kit, box, point} = h;
    const BO3D = window.BO3D, people = BO3D.models2 && BO3D.models2.israelite;
    // 마을 사람 모형이 없으면(파일을 못 읽은 경우) 사람 없이 집·천·빨래만 움직인다.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shade = softShadow(T), tile = new T.PlaneGeometry(1, 1);
    const footShadow = (w, d) => { const m = new T.Mesh(tile, shade); m.rotation.x = -Math.PI / 2; m.scale.set(w, d, 1); scene.add(m); return m; };
    function person(seed) {
      const m = people(seed);
      m.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
      scene.add(m.group); m.shadow = footShadow(.8, .5);
      return m;
    }
    // 청록 천 (GPT A·C): 집 (6,4)의 동쪽 문 옆에 한 장. 아랫단만 ±2° / 3.2초로 흔들린다. 멈춘 그림에서도 같은 집을 알아본다.
    const clothB = new kit.Builder();
    box(clothB, '#245B58', .03, -.62, 0, .035, 1.24, .74);
    for (const zz of [-.22, .06, .3]) box(clothB, '#2f6e69', .05, -.62, zz, .008, 1.16, .05);
    box(clothB, '#1b4744', .03, -1.25, 0, .045, .05, .76);
    const cloth = clothB.mesh(new T.MeshLambertMaterial({vertexColors: true}), null, true);
    cloth.position.set(X(6) + .85 + .05, 2.12, Z(4)); scene.add(cloth);
    const peg = new kit.Builder(); h.rod(peg, '#6b4b33', point(0, 0, -.5), point(0, 0, .5), .035);
    const pegMesh = peg.mesh(new T.MeshLambertMaterial({vertexColors: true}), null, true);
    pegMesh.position.set(X(6) + .93, 2.14, Z(4)); scene.add(pegMesh);
    // 빨랫줄의 천 세 장
    const washing = [['#e9cea1', .7], ['#bb7566', .58], ['#8fa38a', .66]].map(([col, len], i) => {
      const wb = new kit.Builder(); box(wb, col, 0, -len / 2, 0, .5, len, .025);
      const m = wb.mesh(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}), null, true);
      const t = (i + 1) / 4;
      m.position.set(posts[0][0] + (posts[1][0] - posts[0][0]) * t, 1.79, posts[0][1]); scene.add(m);
      return m;
    });
    // 입구의 가족: 엄마와 아이 둘. 손짓만 한다 (GPT A '가족과 어린이, 손짓만').
    const folk = !people ? [] : family.map(f => {
      const m = person(f.seed); m.group.position.set(f.x, 0, f.z); m.group.rotation.y = f.turn;
      m.shadow.position.set(f.x, .016, f.z); m.update(.016, 0); return {m, f};
    });
    // 짐을 진 일꾼 셋: 같은 길을 시차를 두고 오간다. 갈 때만 둥근 짐을 지고, 벽돌 자리에서 내려놓고 돌아간다.
    // 갈 때와 올 때는 같은 길의 서로 다른 쪽(각자 진행 방향의 오른쪽)을 걷는다. 꺾인 곳은 두 쪽 모두 미리 비켜 이어 둔다.
    function offsetPath(side) {
      const pts = route.map(([x, z]) => ({x, z})), out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], p = pts[i];
        const n1 = i > 0 ? norm(p.x - a.x, p.z - a.z) : null, n2 = i < pts.length - 1 ? norm(c.x - p.x, c.z - p.z) : null;
        const r1 = n1 && {x: -n1.z, z: n1.x}, r2 = n2 && {x: -n2.z, z: n2.x};
        let ox, oz;
        if (r1 && r2) { const k = 1 / (1 + r1.x * r2.x + r1.z * r2.z); ox = (r1.x + r2.x) * k; oz = (r1.z + r2.z) * k; }
        else { const r = r1 || r2; ox = r.x; oz = r.z; }
        out.push({x: p.x + ox * side, z: p.z + oz * side});
      }
      const lengths = [0];
      for (let i = 1; i < out.length; i++) lengths.push(lengths[i - 1] + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z));
      return {pts: out, lengths, total: lengths[lengths.length - 1]};
    }
    function norm(x, z) { const l = Math.hypot(x, z) || 1; return {x: x / l, z: z / l}; }
    const goPath = offsetPath(.42), backPath = offsetPath(-.42);
    function walk(line, s) {
      s = Math.max(0, Math.min(line.total, s));
      let i = 1; while (i < line.lengths.length - 1 && line.lengths[i] < s) i++;
      const a = line.pts[i - 1], c = line.pts[i], seg = line.lengths[i] - line.lengths[i - 1], t = (s - line.lengths[i - 1]) / seg;
      return {x: a.x + (c.x - a.x) * t, z: a.z + (c.z - a.z) * t, dx: (c.x - a.x) / seg, dz: (c.z - a.z) / seg};
    }
    const total = goPath.total, totalBack = backPath.total;
    // s는 늘 '가는 방향' 기준 거리다. 돌아갈 때는 반대쪽 길을 끝에서부터 걷는다.
    const along = (s, side) => side > 0 ? walk(goPath, s) : walk(backPath, s * totalBack / total);
    const laden = 1.12, empty = 1.36, rest = [1.1, .8];
    const cycle = total / laden + rest[0] + total / empty + rest[1];
    const crew = !people ? [] : [30, 50, 69].map((seed, i) => {
      const m = person(seed), load = bundleMesh(h, ['#c9b58a', '#b9a27a', '#bda57d'][i]);
      load.position.set(0, 1.08, -.26); m.group.add(load);
      return {m, load, clock: i * cycle / 3 + 2.2, s: 0, last: null};
    });
    // 남서쪽 골목을 오가는 이웃 한 사람 (머리에 짐)
    const lane = [[X(1) + .2, Z(6) + .2], [X(2), Z(6) + .7], [X(3) + .3, Z(7) - .1], [X(4) - .2, Z(7) + .1]].map(([x, z]) => ({x, z}));
    const neighbour = people ? {m: person(1), s: 0, dir: 1, wait: 0} : null;
    const laneLen = lane.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - lane[i].x, p.z - lane[i].z), 0);
    function lanePoint(s) {
      let left = Math.max(0, Math.min(laneLen, s));
      for (let i = 1; i < lane.length; i++) {
        const a = lane[i - 1], c = lane[i], d = Math.hypot(c.x - a.x, c.z - a.z);
        if (left <= d) return {x: a.x + (c.x - a.x) * left / d, z: a.z + (c.z - a.z) * left / d, dx: (c.x - a.x) / d, dz: (c.z - a.z) / d};
        left -= d;
      }
      const a = lane[lane.length - 2], c = lane[lane.length - 1], d = Math.hypot(c.x - a.x, c.z - a.z);
      return {x: c.x, z: c.z, dx: (c.x - a.x) / d, dz: (c.z - a.z) / d};
    }
    // 멀리 선 감독: 손을 비우고 뒤에서 지켜본다. 무기·위협 동작 없음 (GPT A). 움직이지 않는다.
    const watcher = new kit.Builder();
    const robe = new T.CylinderGeometry(.17, .27, 1.05, 8);
    h.add(watcher, robe, '#efe6d2', 0, .62, 0, 1, 1, .85); robe.dispose();
    box(watcher, '#c8b27f', 0, .98, 0, .42, .06, .3);
    h.orb(watcher, '#a8714e', 0, 1.3, 0, .15, .19, .145);
    h.orb(watcher, '#2f3d44', 0, 1.42, -.02, .17, .1, .16);
    box(watcher, '#2f3d44', 0, 1.2, -.1, .3, .3, .06);
    for (const side of [-1, 1]) h.rod(watcher, '#a8714e', point(side * .2, 1.12, 0), point(side * .24, .7, .04), .05);
    const overseer = watcher.mesh(new T.MeshLambertMaterial({vertexColors: true}), null, true);
    overseer.position.set(X(9) + 1.55, 0, Z(1) - .3); overseer.rotation.y = -2.35; scene.add(overseer);
    const overseerShadow = footShadow(.8, .5); overseerShadow.position.set(overseer.position.x, .016, overseer.position.z);
    let prev = 0;
    function turnTo(group, dx, dz, dt) {
      const head = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(head - group.rotation.y), Math.cos(head - group.rotation.y));
      group.rotation.y += diff * (1 - Math.exp(-dt * 8));
    }
    // 앞에 탐험대가 서 있으면 멈춰서 비켜 준다 (부딪치거나 뚫고 지나가지 않는다).
    const blockedBy = (x, z, dx, dz) => {
      const ax = x + dx * .55, az = z + dz * .55;
      return Math.hypot(leader.x - ax, leader.z - az) < .78;
    };
    function updateCrew(w, dt) {
      const g = w.m.group;
      let pos;
      // 일꾼의 시계: 0~갈 때 → 쉼 → 올 때 → 쉼
      const legLaden = total / laden, legEmpty = total / empty;
      const phaseOf = clock => {
        const c = ((clock % cycle) + cycle) % cycle;
        if (c < legLaden) return {leg: 'go', s: c * laden};
        if (c < legLaden + rest[0]) return {leg: 'drop', s: total, t: c - legLaden};
        if (c < legLaden + rest[0] + legEmpty) return {leg: 'back', s: total - (c - legLaden - rest[0]) * empty};
        return {leg: 'pick', s: 0, t: c - legLaden - rest[0] - legEmpty};
      };
      let ph = phaseOf(w.clock + dt);
      const goSide = .42;
      const here = ph.leg === 'go' ? along(ph.s, goSide) : ph.leg === 'back' ? along(ph.s, -goSide) : along(ph.s, ph.leg === 'drop' ? goSide : -goSide);
      const moving = ph.leg === 'go' || ph.leg === 'back';
      const dirX = ph.leg === 'back' ? -here.dx : here.dx, dirZ = ph.leg === 'back' ? -here.dz : here.dz;
      if (moving && blockedBy(g.position.x, g.position.z, dirX, dirZ)) {
        // 기다린다. 시계를 멈춘다.
        w.m.update(dt, 0);
        return;
      }
      w.clock += dt;
      ph = phaseOf(w.clock);
      pos = ph.leg === 'go' ? along(ph.s, goSide) : ph.leg === 'back' ? along(ph.s, -goSide) : along(ph.s, ph.leg === 'drop' ? goSide : -goSide);
      const mx = pos.x - g.position.x, mz = pos.z - g.position.z, moved = Math.hypot(mx, mz);
      g.position.set(pos.x, 0, pos.z);
      if (moving && moved > 1e-4) turnTo(g, mx, mz, dt);
      else if (ph.leg === 'drop') turnTo(g, 1, -.6, dt);
      w.load.visible = ph.leg === 'go' || (ph.leg === 'drop' && ph.t < .45) || (ph.leg === 'pick' && ph.t > .45);
      w.m.update(dt, moving && dt > 0 ? Math.min(2, moved / dt) : 0);
      w.m.shadow.position.set(pos.x, .016, pos.z);
    }
    function updateNeighbour(dt) {
      const n = neighbour;
      if (!n) return;
      const g = n.m.group;
      if (n.wait > 0) { n.wait -= dt; n.m.update(dt, 0); return; }
      const p = lanePoint(n.s), dirX = p.dx * n.dir, dirZ = p.dz * n.dir;
      if (blockedBy(g.position.x, g.position.z, dirX, dirZ)) { n.m.update(dt, 0); return; }
      n.s += n.dir * .9 * dt;
      if (n.s >= laneLen || n.s <= 0) { n.s = Math.max(0, Math.min(laneLen, n.s)); n.dir *= -1; n.wait = 1.6; }
      const q = lanePoint(n.s), moved = Math.hypot(q.x - g.position.x, q.z - g.position.z);
      g.position.set(q.x, 0, q.z); turnTo(g, dirX, dirZ, dt);
      n.m.update(dt, dt > 0 ? Math.min(1.5, moved / dt) : 0);
      n.m.shadow.position.set(q.x, .016, q.z);
    }
    // 처음 그림에서 일꾼들이 이미 길 위에 있게 한 번 놓는다.
    for (const w of crew) { const save = w.clock; w.clock = save - .001; updateCrew(w, .001); }
    if (neighbour) { neighbour.s = laneLen * .35; updateNeighbour(0); }
    return {
      setSize() {},
      update(t) {
        const dt = Math.max(0, Math.min(.1, t - prev)); prev = t;
        // 동작 줄이기: 사람은 제자리에서 숨만 쉬고 천은 멈춘다. 짐은 정지 그림으로도 읽힌다.
        const live = reduced ? 0 : dt;
        cloth.rotation.z = reduced ? 0 : (2 * Math.PI / 180) * (.5 + .5 * Math.sin(t * tau / 3.2));
        washing.forEach((m, i) => { m.rotation.x = reduced ? 0 : (3.5 * Math.PI / 180) * Math.sin(t * tau / (2.6 + i * .4) + i); });
        for (const {m, f} of folk) {
          m.update(dt, 0);
          if (f.wave && !reduced) {
            // 아이가 몸을 돌려 탐험대 쪽으로 손짓하듯 흔든다. 일어난 사건을 바꾸지 않는 인사만.
            m.group.rotation.y = f.turn + .22 * Math.sin(t * 2.4);
            m.group.rotation.z = .022 * Math.sin(t * 2.4);
          }
        }
        for (const w of crew) updateCrew(w, live);
        updateNeighbour(live);
      }
    };
  }

  // 마을 이야기(village-mission.js)가 매 프레임 탐험대 위치를 알려 준다. 일꾼이 비켜 갈 때 쓴다.
  function follow(x, z) { leader.x = x; leader.z = z; }

  const camera = {
    offset: [8.2, 8.2, 8.2], span: [8.55, 7.2], follow: 5.5, lead: .75,
    limits: {minX: X(0) - .2, maxX: X(9) + .4, minZ: Z(0) + .2, maxZ: Z(7)}
  };
  const motion = {speed: 2.7, accel: .2, decel: .14};
  // 해 질 녘 빛 (GPT 미술안 A '광원·그림자', '카메라·시간'): 해는 그대로 화면 왼쪽 위에 두고 조금 낮추어
  // 집 그림자를 길게 눕힌다. 빛은 금빛, 하늘빛 채움은 줄여 밝은 모래 위에서 금빛 표식이 더 또렷하게 보이게 한다.
  const light = {background: '#e2b98a', fog: ['#d9b07e', .012], sky: [0xffd79a, 0x7a6050, .62], sun: [0xffb870, 1.15, [-10, 9.6, -5]]};
  window.VillageScenery = {
    build, terrain, animate, places, goalSpots, start, allows, yardGuide, region, shadows, landmarks, occluders,
    bounds, camera, motion, light, guard: false, follow, cell: {X, Z, rows, size: CELL}, route
  };
})();
