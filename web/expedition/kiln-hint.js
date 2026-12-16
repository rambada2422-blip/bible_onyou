/* 고센 수레 퍼즐의 3단계 도움과 '이제 못 푸는 상태' 판정 (고센 설계 8절 P1, 대표 승인 2026-12-16 "예 P1 시작").
 * 길만 계산한다. 화면 글과 그림은 road.js·road-art.js가 맡는다. 저장하는 값도 없다.
 * 규칙은 road.js의 move·interact와 같다.
 *   - 빈 칸으로 한 칸 걷는다. 수레 칸으로 걸으면 수레 앞이 비었을 때만 수레를 한 칸 민다.
 *   - 빈 수레가 작업대(L)에 있고 그 곁(거리 1)에 서 있으면 흙을 다져 싣는다 (한 수).
 *   - 실은 수레가 D 칸에 닿으면 끝난다.
 * 상태는 게임의 저장 값과 같은 꼴이다: { x, y, cart: { x, y }, loaded }.
 * 같은 거리의 길이 여럿이면 늘 같은 것을 고른다 (흙 다지기, 동, 서, 남, 북 차례). */
(function (root) {
  'use strict';
  const STEPS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];
  function create(map, blocked) {
    const rows = map.rows,
      height = rows.length,
      width = rows[0].length,
      cells = width * height;
    const open = new Uint8Array(cells);
    let bench = null,
      drop = null;
    rows.forEach((row, y) =>
      Array.from(row).forEach((ch, x) => {
        if (!blocked.includes(ch)) open[y * width + x] = 1;
        if (ch === 'L') bench = { x, y };
        if (ch === 'D') drop = { x, y };
      })
    );
    if (!bench || !drop) throw new Error('수레 퍼즐 지도에 L과 D가 있어야 한다');
    const can = (x, y) => x >= 0 && y >= 0 && x < width && y < height && open[y * width + x] === 1;
    const total = cells * cells * 2;
    // 상태 번호: (사람 칸 × 전체 칸 + 수레 칸) × 2 + 실음
    const code = (px, py, cx, cy, loaded) => ((py * width + px) * cells + cy * width + cx) * 2 + (loaded ? 1 : 0);
    function decode(n) {
      const loaded = n % 2 === 1,
        rest = (n - (loaded ? 1 : 0)) / 2,
        c = rest % cells,
        p = (rest - c) / cells;
      return { x: p % width, y: Math.floor(p / width), cart: { x: c % width, y: Math.floor(c / width) }, loaded };
    }
    const finished = (n) => {
      const st = decode(n);
      return st.loaded && st.cart.x === drop.x && st.cart.y === drop.y;
    };
    // 한 상태에서 할 수 있는 수: [다음 상태 번호, 종류, dx, dy]
    function moves(st) {
      const out = [];
      const { x, y, cart, loaded } = st;
      if (!loaded && cart.x === bench.x && cart.y === bench.y && Math.abs(x - bench.x) + Math.abs(y - bench.y) <= 1)
        out.push([code(x, y, cart.x, cart.y, true), 'load', 0, 0]);
      for (const [dx, dy] of STEPS) {
        const nx = x + dx,
          ny = y + dy;
        if (!can(nx, ny)) continue;
        const push = cart.x === nx && cart.y === ny;
        if (push && !can(nx + dx, ny + dy)) continue;
        out.push([
          push ? code(nx, ny, nx + dx, ny + dy, loaded) : code(nx, ny, cart.x, cart.y, loaded),
          push ? 'push' : 'walk',
          dx,
          dy
        ]);
      }
      return out;
    }
    const valid = (st) =>
      st &&
      st.cart &&
      can(st.x, st.y) &&
      can(st.cart.x, st.cart.y) &&
      !(st.x === st.cart.x && st.y === st.cart.y);
    // 못 푸는 상태를 한 번 찾으면, 그 상태에서 닿는 상태도 모두 못 푼다. 기억해 두고 다시 세지 않는다 (휴대폰에서 밀 때마다 셈).
    const dead = new Uint8Array(total);
    // 너비 우선으로 가장 짧은 풀이를 찾는다. 못 풀면 null. 이미 끝났으면 빈 목록.
    function solve(st) {
      if (!valid(st)) return null;
      const start = code(st.x, st.y, st.cart.x, st.cart.y, st.loaded);
      if (finished(start)) return [];
      if (dead[start]) return null;
      const from = new Int32Array(total).fill(-1),
        kind = new Array(total),
        queue = new Int32Array(total);
      let head = 0,
        tail = 0;
      from[start] = start;
      queue[tail++] = start;
      while (head < tail) {
        const n = queue[head++];
        for (const [next, what, dx, dy] of moves(decode(n))) {
          if (from[next] !== -1) continue;
          from[next] = n;
          kind[next] = [what, dx, dy];
          if (finished(next)) {
            const path = [];
            for (let k = next; k !== start; k = from[k]) {
              const before = decode(from[k]);
              path.push({ kind: kind[k][0], x: before.x, y: before.y, dx: kind[k][1], dy: kind[k][2] });
            }
            return path.reverse();
          }
          queue[tail++] = next;
        }
      }
      for (let i = 0; i < tail; i++) dead[queue[i]] = 1;
      return null;
    }
    // 수레를 건드리지 않고 걸어서 갈 수 있는 칸. 못 가면 Infinity.
    function walkLen(st, target) {
      const seen = new Int16Array(cells).fill(-1),
        q = [st.y * width + st.x],
        blockedCell = st.cart.y * width + st.cart.x;
      seen[q[0]] = 0;
      for (let i = 0; i < q.length; i++) {
        const n = q[i],
          x = n % width,
          y = (n - x) / width;
        if (x === target.x && y === target.y) return seen[n];
        for (const [dx, dy] of STEPS) {
          const nx = x + dx,
            ny = y + dy,
            m = ny * width + nx;
          if (!can(nx, ny) || m === blockedCell || seen[m] !== -1) continue;
          seen[m] = seen[n] + 1;
          q.push(m);
        }
      }
      return Infinity;
    }
    // 걷기만으로는 풀 수 있는지가 바뀌지 않는다 (걸어서 간 길은 걸어서 되돌아온다).
    // 그래서 '수레 자리 · 실음 · 사람이 걸어서 닿는 구역'이 같으면 답도 같다. 화면을 그릴 때마다 묻기 때문에 기억해 둔다.
    const memo = new Map();
    function region(st) {
      const seen = new Uint8Array(cells),
        q = [st.y * width + st.x],
        blockedCell = st.cart.y * width + st.cart.x;
      let low = q[0];
      seen[low] = 1;
      for (let i = 0; i < q.length; i++) {
        const n = q[i],
          x = n % width,
          y = (n - x) / width;
        if (n < low) low = n;
        for (const [dx, dy] of STEPS) {
          const m = (y + dy) * width + x + dx;
          if (!can(x + dx, y + dy) || m === blockedCell || seen[m]) continue;
          seen[m] = 1;
          q.push(m);
        }
      }
      return low;
    }
    function solvable(st) {
      if (!valid(st)) return false;
      const k = ((st.cart.y * width + st.cart.x) * 2 + (st.loaded ? 1 : 0)) * cells + region(st);
      if (!memo.has(k)) memo.set(k, solve(st) !== null);
      return memo.get(k);
    }
    const goal = (st) => (st.loaded ? drop : bench);
    // 2단계: 수레를 목적지 쪽으로 곧장 밀 때 처음 막는 칸. 더 먼 축으로 보고, 같으면 동서 축으로 본다 (GPT 검토 1-3: 차례 고정).
    // lane은 막는 칸 앞까지 (막는 칸이 없으면 그 축의 끝까지) 비어 있는 칸들이다. 막힘 없음 표시에 쓴다 (GPT 검토 1-1).
    function straight(st) {
      const g = goal(st),
        gx = g.x - st.cart.x,
        gy = g.y - st.cart.y,
        lane = [];
      if (!gx && !gy) return { block: null, lane };
      const across = Math.abs(gx) >= Math.abs(gy),
        dx = across ? Math.sign(gx) : 0,
        dy = across ? 0 : Math.sign(gy),
        steps = across ? Math.abs(gx) : Math.abs(gy);
      for (let i = 1; i <= steps; i++) {
        const x = st.cart.x + dx * i,
          y = st.cart.y + dy * i;
        if (!can(x, y)) return { block: { x, y }, lane };
        lane.push({ x, y });
      }
      return { block: null, lane };
    }
    // 고리 칸에서 그 수를 두면 최단 풀이 위에 있는지 (걷는 동안 고리를 그대로 둘지 정할 때 쓴다).
    function stillBest(st, stand, best) {
      if (!stand || !Number.isInteger(stand.x) || !Number.isInteger(stand.y)) return false;
      if (stand.x === st.cart.x && stand.y === st.cart.y) return false;
      const w = walkLen(st, stand);
      if (!Number.isFinite(w)) return false;
      let after;
      if (stand.load) {
        if (st.loaded || st.cart.x !== bench.x || st.cart.y !== bench.y) return false;
        if (Math.abs(stand.x - bench.x) + Math.abs(stand.y - bench.y) > 1) return false;
        after = { x: stand.x, y: stand.y, cart: { ...st.cart }, loaded: true };
      } else {
        if (stand.x + stand.dx !== st.cart.x || stand.y + stand.dy !== st.cart.y) return false;
        if (!can(st.cart.x + stand.dx, st.cart.y + stand.dy)) return false;
        after = { x: st.cart.x, y: st.cart.y, cart: { x: st.cart.x + stand.dx, y: st.cart.y + stand.dy }, loaded: st.loaded };
      }
      const rest = solve(after);
      return rest !== null && w + 1 + rest.length === best;
    }
    // 세 단계 도움에 쓸 값을 한 번에 계산한다.
    //   goal: 1단계에 강조할 목적지. block: 2단계에 강조할 막는 칸 (없으면 null).
    //   stand: 3단계 고리 칸과 다음 수 (밀 방향 dx·dy, 또는 load: 흙 다지기). 사람이 이미 그 칸에 서 있을 수도 있다.
    //   keep: 앞서 보여 준 고리. 지금 자리에서도 최단 풀이 위에 있으면 그대로 둔다 (걸을 때마다 고리가 옮겨 다니지 않게).
    //   solvable이 false면 길은 알려 주지 않고 수레만 가리킨다 (되돌리기 안내).
    function advise(st, keep) {
      const path = solve(st);
      if (path === null) return { solvable: false, goal: goal(st), cart: { ...st.cart }, block: null, stand: null, moves: null };
      if (!path.length) return { solvable: true, done: true, goal: goal(st), cart: { ...st.cart }, block: null, stand: null, moves: 0 };
      const first = path.find((m) => m.kind !== 'walk');
      const stand = stillBest(st, keep, path.length)
        ? keep.load
          ? { x: keep.x, y: keep.y, load: true }
          : { x: keep.x, y: keep.y, dx: keep.dx, dy: keep.dy }
        : first.kind === 'load'
          ? { x: first.x, y: first.y, load: true }
          : { x: first.x, y: first.y, dx: first.dx, dy: first.dy };
      const line = straight(st);
      return {
        solvable: true,
        goal: goal(st),
        cart: { ...st.cart },
        block: line.block,
        lane: line.lane,
        stand,
        moves: path.length
      };
    }
    return {
      bench,
      drop,
      width,
      height,
      can,
      code,
      decode,
      moves,
      solve,
      solvable,
      walkLen,
      advise
    };
  }
  const api = { create };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KilnHint = api;
})(typeof window === 'object' ? window : globalThis);
