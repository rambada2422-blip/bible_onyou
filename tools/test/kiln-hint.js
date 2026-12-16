/* 고센 수레 퍼즐 3단계 도움의 단위 시험 (고센 설계 8절 P1).
 * 게임의 실제 지도(road-maps.js)와 실제 막힘 글자(road.js)를 읽고, 출발에서 배달 전까지 닿을 수 있는 모든 상태를 센다.
 * 이 시험은 도움 모듈과 따로 짠 계산(뒤에서부터 센 최단 거리)으로 답을 맞춰 본다.
 *   - 풀 수 있는 상태: 3단계가 가리키는 칸 하나에 걸어가 그 수(밀기 또는 흙 다지기)를 두면 최단 풀이 위에 있다.
 *   - 못 푸는 상태: 길을 알려 주지 않는다 (되돌리기 안내).
 *   - 1단계 목적지, 2단계 막는 칸이 규칙대로다.
 * node tools/test/kiln-hint.js [결과폴더] — 결과폴더는 쓰지 않는다 (점검 틀이 넘겨 준다). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const roadMaps = vm.runInNewContext(read('web/expedition/road-maps.js') + '\n;roadMaps', {});
const blocked = read('web/expedition/road.js').match(/const blocked = '([^']+)'/)[1];
const KilnHint = require(path.join(root, 'web/expedition/kiln-hint.js'));
const map = roadMaps.find((m) => m.id === 'kiln');
assert(map, 'kiln 지도가 있다');
const hint = KilnHint.create(map, blocked);

/* 1. 시험 쪽의 따로 짠 규칙 (road.js move·interact를 글로 옮김) */
const H = map.rows.length,
  W = map.rows[0].length;
const tile = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : map.rows[y][x]);
const open = (x, y) => !blocked.includes(tile(x, y));
let L, D, start;
map.rows.forEach((row, y) =>
  [...row].forEach((ch, x) => {
    if (ch === 'L') L = { x, y };
    if (ch === 'D') D = { x, y };
    if (ch === '@') start = { x, y };
    if (ch === '*') start.cart = { x, y };
  })
);
assert.deepEqual(L, hint.bench, '작업대 자리');
assert.deepEqual(D, hint.drop, 'D 자리');
const key = (s) => [s.x, s.y, s.cart.x, s.cart.y, s.loaded ? 1 : 0].join(',');
const unkey = (k) => {
  const [x, y, cx, cy, l] = k.split(',').map(Number);
  return { x, y, cart: { x: cx, y: cy }, loaded: l === 1 };
};
const done = (s) => s.loaded && s.cart.x === D.x && s.cart.y === D.y;
function next(s) {
  const out = [];
  if (!s.loaded && s.cart.x === L.x && s.cart.y === L.y && Math.abs(s.x - L.x) + Math.abs(s.y - L.y) <= 1)
    out.push({ ...s, cart: { ...s.cart }, loaded: true });
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const x = s.x + dx,
      y = s.y + dy;
    if (!open(x, y)) continue;
    if (s.cart.x === x && s.cart.y === y) {
      if (open(x + dx, y + dy)) out.push({ x, y, cart: { x: x + dx, y: y + dy }, loaded: s.loaded });
    } else out.push({ x, y, cart: { ...s.cart }, loaded: s.loaded });
  }
  return out;
}

/* 2. 출발에서 닿을 수 있는 모든 상태 (배달하면 장비 고르기로 넘어가므로 그 뒤는 펼치지 않는다) */
const first = { x: start.x, y: start.y, cart: start.cart, loaded: false };
const reach = new Map([[key(first), first]]);
const edges = new Map();
for (const [k, s] of reach) {
  if (done(s)) continue;
  const list = next(s).map(key);
  edges.set(k, list);
  for (const n of list) if (!reach.has(n)) reach.set(n, unkey(n));
}
/* 3. 뒤에서부터 센 최단 거리: 배달 상태 0에서 거꾸로 넓혀 간다 */
const back = new Map();
for (const [k, list] of edges) for (const n of list) (back.get(n) || back.set(n, []).get(n)).push(k);
const dist = new Map();
const queue = [];
for (const [k, s] of reach) if (done(s)) { dist.set(k, 0); queue.push(k); }
for (let i = 0; i < queue.length; i++) {
  const k = queue[i];
  for (const p of back.get(k) || []) if (!dist.has(p)) { dist.set(p, dist.get(k) + 1); queue.push(p); }
}
const before = [...reach.values()].filter((s) => !done(s));
const stuck = before.filter((s) => !dist.has(key(s)));
const arrived = reach.size - before.length;
// 설계 1.2절의 6,507가지는 배달한 상태 1가지를 함께 센 수다. 47.6%는 상태 수의 비율이지 아이가 실패하는 비율이 아니다.
assert.equal(reach.size, 6507, '배달 상태까지 센 수가 설계 1.2절과 같다');
assert.equal(stuck.length, 3098, '못 푸는 상태 수가 설계 1.2절과 같다');
console.log('닿을 수 있는 상태 ' + reach.size + '가지 (배달 ' + arrived + ' · 배달 전 ' + before.length + ') · 배달 전 가운데 못 푸는 상태 ' + stuck.length + '가지 (상태 수 비율 ' + ((100 * stuck.length) / before.length).toFixed(1) + '%, 아이 실패율 아님)');
assert.equal(dist.get(key(first)), 10, '출발에서 최단 풀이는 9걸음과 흙 다지기 한 번, 모두 10수');

/* 4. 수레를 고정하고 걷기만 할 때의 걸음 수 */
function walkTo(s, target) {
  const seen = new Map([[s.x + ',' + s.y, 0]]),
    q = [[s.x, s.y]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i],
      d = seen.get(x + ',' + y);
    if (x === target.x && y === target.y) return d;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const nx = x + dx,
        ny = y + dy;
      if (!open(nx, ny) || (nx === s.cart.x && ny === s.cart.y) || seen.has(nx + ',' + ny)) continue;
      seen.set(nx + ',' + ny, d + 1);
      q.push([nx, ny]);
    }
  }
  return Infinity;
}

/* 5. 모든 상태에서 도움 값 맞춰 보기 */
let slowest = 0,
  sum = 0,
  loads = 0,
  pushes = 0,
  blocks = 0;
for (const s of before) {
  const k = key(s),
    t0 = process.hrtime.bigint();
  const a = hint.advise(s);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  slowest = Math.max(slowest, ms);
  sum += ms;
  const goal = s.loaded ? D : L;
  assert.deepEqual(a.goal, goal, '1단계 목적지 ' + k);
  if (!dist.has(k)) {
    assert.equal(a.solvable, false, '못 푸는 상태를 못 푼다고 한다 ' + k);
    assert.equal(a.stand, null, '못 푸는 상태에서는 설 자리를 알려 주지 않는다 ' + k);
    assert.equal(a.block, null, '못 푸는 상태에서는 막는 칸 대신 수레를 가리킨다 ' + k);
    assert.deepEqual(a.cart, s.cart, '못 푸는 상태의 수레 자리 ' + k);
    assert.equal(hint.solvable(s), false);
    continue;
  }
  const d = dist.get(k);
  assert.equal(a.solvable, true, '풀 수 있는 상태 ' + k);
  assert.equal(hint.solvable(s), true);
  assert.equal(a.moves, d, '최단 수 ' + k);
  // 3단계: 칸 하나 (x, y)와 그 칸에서 둘 수 하나
  const st = a.stand;
  assert(st && Number.isInteger(st.x) && Number.isInteger(st.y), '3단계는 칸 하나를 가리킨다 ' + k);
  assert(open(st.x, st.y) && !(st.x === s.cart.x && st.y === s.cart.y), '3단계 칸은 설 수 있는 빈칸이다 ' + k);
  const w = walkTo(s, st);
  assert(Number.isFinite(w), '3단계 칸까지 수레를 밀지 않고 걸어갈 수 있다 ' + k);
  let after;
  if (st.load) {
    loads++;
    assert(!s.loaded && s.cart.x === L.x && s.cart.y === L.y, '흙 다지기는 빈 수레가 작업대에 있을 때만 ' + k);
    assert.equal(Math.abs(st.x - L.x) + Math.abs(st.y - L.y), 1, '흙 다지기 자리는 작업대 곁 ' + k);
    after = { x: st.x, y: st.y, cart: { ...s.cart }, loaded: true };
  } else {
    pushes++;
    assert.equal(Math.abs(st.dx) + Math.abs(st.dy), 1, '밀 방향은 한 칸 ' + k);
    assert.deepEqual({ x: st.x + st.dx, y: st.y + st.dy }, s.cart, '3단계 칸에서 그 방향으로 걸으면 수레를 민다 ' + k);
    assert(open(s.cart.x + st.dx, s.cart.y + st.dy), '수레 앞이 비어 있다 ' + k);
    after = { x: s.cart.x, y: s.cart.y, cart: { x: s.cart.x + st.dx, y: s.cart.y + st.dy }, loaded: s.loaded };
  }
  const rest = done(after) ? 0 : dist.get(key(after));
  assert(rest !== undefined, '3단계대로 두어도 풀 수 있다 ' + k);
  assert.equal(w + 1 + rest, d, '3단계 칸에서 둔 수가 최단 풀이 위에 있다 ' + k);
  // 2단계: 목적지 쪽 더 먼 축(같으면 동서)으로 곧장 밀 때 처음 막는 칸
  const gx = goal.x - s.cart.x,
    gy = goal.y - s.cart.y;
  let expect = null;
  if (gx || gy) {
    const across = Math.abs(gx) >= Math.abs(gy),
      dx = across ? Math.sign(gx) : 0,
      dy = across ? 0 : Math.sign(gy);
    for (let i = 1; i <= (across ? Math.abs(gx) : Math.abs(gy)); i++)
      if (!open(s.cart.x + dx * i, s.cart.y + dy * i)) { expect = { x: s.cart.x + dx * i, y: s.cart.y + dy * i }; break; }
  }
  assert.deepEqual(a.block, expect, '2단계 막는 칸 ' + k);
  if (a.block) blocks++;
}
console.log('풀 수 있는 상태 ' + (before.length - stuck.length) + '가지 모두 3단계 칸이 최단 풀이 위 (밀기 ' + pushes + ' · 흙 다지기 ' + loads + ') · 2단계 막는 칸 있음 ' + blocks);
console.log('못 푸는 상태 ' + stuck.length + '가지 모두 길 없이 되돌리기 안내 · 계산 평균 ' + (sum / before.length).toFixed(2) + 'ms · 가장 느린 ' + slowest.toFixed(1) + 'ms');

/* 5-1. 걷는 동안 고리를 그대로 둔다 (GPT 검토 1-4): 고리 쪽으로 최단으로 한 걸음 걸은 뒤 다시 물어도 같은 고리다. */
let kept = 0;
for (const s of before) {
  if (!dist.has(key(s))) continue;
  const a = hint.advise(s);
  const w = walkTo(s, a.stand);
  if (w < 1) continue;
  const step = [[0, -1], [0, 1], [-1, 0], [1, 0]]
    .map(([dx, dy]) => ({ x: s.x + dx, y: s.y + dy, cart: { ...s.cart }, loaded: s.loaded }))
    .find((n) => open(n.x, n.y) && !(n.x === s.cart.x && n.y === s.cart.y) && walkTo(n, a.stand) === w - 1);
  const b = hint.advise(step, a.stand);
  assert.deepEqual(b.stand, a.stand, '고리 쪽으로 걸으면 고리가 그대로다 ' + key(s));
  kept++;
}
// 앞의 고리가 더는 최단이 아니면 (수레를 민 뒤처럼) 버리고 새로 센다.
{
  const s = { x: 4, y: 4, cart: { x: 5, y: 4 }, loaded: true };
  const old = { x: 3, y: 4, dx: 1, dy: 0 };
  assert.deepEqual(hint.advise(s, old).stand, { x: 5, y: 5, dx: 0, dy: -1 }, '지난 고리가 맞지 않으면 버린다');
}
console.log('걷는 동안 고리 유지 ' + kept + '가지 상태에서 확인');

/* 6. 설계 문서 표의 세 장면 */
const at = (x, y, cx, cy, loaded) => hint.advise({ x, y, cart: { x: cx, y: cy }, loaded });
let a = at(2, 4, 3, 4, false);
assert.deepEqual([a.goal, a.block, a.stand], [L, null, { x: 2, y: 4, dx: 1, dy: 0 }], '처음: 작업대, 막는 것 없음, 지금 자리에서 동쪽');
a = at(3, 4, 4, 4, true);
assert.deepEqual([a.goal, a.block, a.stand], [D, { x: 6, y: 4 }, { x: 3, y: 4, dx: 1, dy: 0 }], '실은 뒤: D, 집, (3,4)에서 동쪽');
a = at(4, 4, 5, 4, true);
assert.deepEqual([a.goal, a.block, a.stand], [D, { x: 6, y: 4 }, { x: 5, y: 5, dx: 0, dy: -1 }], '한 번 더 민 뒤: D, 집, (5,5)에서 북쪽');
a = at(3, 4, 4, 4, false);
assert.deepEqual(a.stand, { x: 3, y: 4, load: true }, '빈 수레가 작업대에 닿으면 그 자리에서 흙 다지기');
// 집 동쪽 (7,4)에 실은 수레: 밑이 벽이라 위로 밀 수 없다 (설계 1.2절의 예)
a = at(6, 3, 7, 4, true);
assert.equal(a.solvable, false, '집 동쪽에 낀 실은 수레는 못 푼다');

/* 7. 수레를 민 한 수로 풀 수 있던 상태가 못 푸는 상태가 되는 경우 (알림을 띄울 때) */
let turns = 0;
for (const s of before) {
  if (!dist.has(key(s))) continue;
  for (const n of next(s)) if ((n.cart.x !== s.cart.x || n.cart.y !== s.cart.y) && !done(n) && !dist.has(key(n))) turns++;
}
assert(turns > 0);
console.log('풀 수 있던 상태에서 수레를 밀어 못 푸는 상태가 되는 수 ' + turns + '가지 (이때만 알림) · no errors');
