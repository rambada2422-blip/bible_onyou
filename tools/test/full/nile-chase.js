'use strict';
// Standalone rules regression. Run with node tools/test/full/nile-chase.js.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const file = path.resolve(__dirname, '../../../web/js/ex-chase.js');
const sandbox = {window: {}};
vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, {filename: file});
const {init, generate, classify} = sandbox.window.BOExpChase;
const copy = data => JSON.parse(JSON.stringify(data));

function start(seed, seq = 0) {
  const s = {seed, seq, d: 0, gap: 55, combo: 0};
  init(s);
  return s;
}

// Old car pickups must never carry over, including on a save with queued rows.
for (const [gap, expected] of [[0, 5], [43, 43], [79, 72]]) {
  const keep = {d: 913.5, seed: 87, seq: 32, lane: 1, x: 2.86, combo: 6,
    score: 841, time: 73, record: 12, rescues: 2, character: 'rider'};
  const s = {...keep, gap, next: 924, rows: [{id: 31, items: [[1, 'boost']]}],
    power: 2, slow: 1, jump: 1, cool: 4, stage: 2, spree: 1, quest: 4};
  init(s);
  for (const [key, value] of Object.entries(keep)) assert.equal(s[key], value, key);
  assert.equal(s.rideVersion, 1);
  assert.equal(s.rows.length, 0);
  assert.equal(s.next, s.d + 35);
  assert.equal(s.gap, expected);
  assert.equal(s.longest, s.combo);
  for (const key of ['power','slow','jump','cool','stage','spree','quest','charge','leaps','avoided','dunes','stride'])
    assert.equal(s[key], 0, key);
  generate(s, 2);
  Object.assign(s, {charge: 2, quest: 3, stage: 2, leaps: 5});
  const saved = copy(s);
  const resume = copy(s);
  init(resume);
  assert.deepEqual(resume, saved);
  for (let i = 0; i < 30; i++) assert.deepEqual(copy(generate(resume, 2)), copy(generate(s, 2)));
}

const types = ['star', 'logs', 'pit', 'stone', 'cobra', 'wind', 'sand'];
for (const fast of [false, true]) {
  for (const height of [0, 0.27, 0.270001, 2.06]) {
    assert.equal(classify(undefined, height, fast), 'safe');
    assert.equal(classify('star', height, fast), 'stars');
    assert.equal(classify('sand', height, fast), fast ? 'skim' : 'bog');
    for (const type of ['logs', 'pit', 'stone'])
      assert.equal(classify(type, height, fast), height > 0.27 ? 'jump' : 'trip', type);
    for (const type of ['wind', 'cobra']) assert.equal(classify(type, height, fast), 'side', type);
  }
}

// Cover every seed selectable by ex-race. Each stage follows the previous one.
const layouts = new Set();
const hazards = Array(10).fill(0);
const lanes = Array.from({length: 10}, () => new Set());
const seen = new Set();
let count = 0;
for (let seed = 0; seed < 147; seed++) {
  const s = start(seed);
  assert.equal(s.next, 44);
  for (let stage = 1; stage <= 10; stage++) {
    for (let i = 0; i < 48; i++) {
      const {seq, next, prevSafe} = s;
      const row = generate(s, stage);
      const label = 'seed ' + seed + ', stage ' + stage + ', row ' + seq;
      assert.equal(row.id, seq, label);
      assert.equal(row.d, next, label);
      assert.equal(row.passed, false, label);
      assert.equal(s.seq, seq + 1, label);
      assert.equal(s.rows[seq], row, label);
      const occupied = new Set();
      let stars = 0;
      for (const [lane, type] of row.items) {
        assert.ok([-1, 0, 1].includes(lane) && !occupied.has(lane), label);
        occupied.add(lane);
        assert.ok(types.includes(type), label);
        seen.add(type);
        if (type === 'star') {
          stars++;
          lanes[stage - 1].add(lane);
        } else hazards[stage - 1]++;
      }
      assert.equal(stars, seq >= 12 && seq % 12 === 0 ? 3 : 1, label);
      assert.ok(row.items.some(([lane, type]) => lane === s.prevSafe && type === 'star'), label);
      const minimum = Math.abs(prevSafe - s.prevSafe) === 2 ? 32 : 27;
      assert.ok(Number.isFinite(s.next) && s.next - next >= minimum, label);
      count++;
    }
    if (stage === 1) layouts.add(JSON.stringify(s.rows.slice(12).map(row => row.items)));
  }
}
assert.deepEqual(seen, new Set(types));
assert.equal(layouts.size, 147);
for (const found of lanes) assert.deepEqual(found, new Set([-1, 0, 1]));
assert.ok(hazards[9] > hazards[0], 'Final stage should be denser than the first');

// Hold seed and row IDs constant to isolate stage-specific changes.
const patterns = new Set();
for (let stage = 1; stage <= 10; stage++) {
  const s = start(42, 12);
  patterns.add(JSON.stringify(Array.from({length: 72}, () => generate(s, stage).items)));
}
assert.equal(patterns.size, 10);

// Trigger the same row at two input times and compare scores, including after reload.
const noop = () => {};
const stub = () => ({append: noop, setAttribute: noop});
sandbox.document = {createElement: stub};
function trial(saved = start(73)) {
  const s = {x: 0, lane: 0, stride: 10, ...saved};
  let t = 0, score = 0;
  const api = {time: () => t, add: n => {score += n}, hint: noop, fx: noop};
  const race = sandbox.window.BOExpChase.create({
    s, api, root: stub(), host: {}, keyButton: stub, markText: noop, spray: noop,
  });
  race.stageChange(1);
  const step = time => {t = time; race.velocity(.02, t, 1)};
  const row = (type, lead) => {
    s.stride = 10;
    s.rows = [{items: [[0, type]], d: s.d + .86 + lead * s.stride}];
    return s.rows[0];
  };
  return {s, race, step, row, score: () => score};
}
for (const type of ['logs', 'cobra']) {
  const scores = [.52, .25].map((lead, index) => {
    const {s, race, row, step, score} = trial();
    const r = row(type, lead);
    if (type === 'logs') race.jump();
    else {s.lane = 1; step(4); s.x = 2.86}
    race.pass(r, type === 'logs' ? 1 : 0);
    assert.equal(s.narrow, index, type);
    return score();
  });
  assert.equal(scores[1] - scores[0], 30);
}
{
  const a = trial();
  const star = game => game.race.pass(game.row('star', .1), 0);
  a.step(17.99); star(a); assert.equal(a.s.stormHits, 0);
  a.step(18.1); star(a); star(a); assert.equal(a.s.stormHits, 2);
  const b = trial(copy(a.s));
  b.step(22); star(b);
  assert.equal(b.s.escapes, 1);
  assert.equal(b.score(), 12 + 1 + 80);
  b.step(23); star(b);
  assert.equal(b.s.escapes, 1);
  assert.equal(b.s.fever, 4.5);
  b.race.pass(b.row('cobra', .1), 0);
  assert.equal(b.s.combo, 0); assert.equal(b.s.fever, 0);
  b.step(48.1); assert.equal(b.s.stormHits, 0);
  b.step(60); star(b); assert.equal(b.s.stormHits, 0);
}
console.log('Nile chase OK: migration, reload, collisions, 147 seeds, 10 stages, ' +
  count + ' rows. First/last hazards: ' + hazards[0] + '/' + hazards[9]);
