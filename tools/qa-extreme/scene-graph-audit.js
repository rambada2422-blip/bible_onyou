#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '../..');
const outDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/data');
fs.mkdirSync(outDir, { recursive: true });

// Load content.js, content3d.js, road-maps.js, chapters.js in a sandboxed VM
function loadIntoSandbox(relPaths, extraGlobals = {}) {
  const ctx = {
    window: {},
    BO: {},
    BO3D: {},
    console,
    ...extraGlobals
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const rel of relPaths) {
    const code = fs.readFileSync(path.join(root, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return ctx;
}

const c2d = loadIntoSandbox(['web/js/content.js']);
const C = c2d.BO.content;

const c3d = loadIntoSandbox(['web/js/content.js', 'web3d/js/content3d.js']);

// Parse road-maps.js
const roadMapsCode = fs.readFileSync(path.join(root, 'web/expedition/road-maps.js'), 'utf8');
const roadCtx = {};
vm.createContext(roadCtx);
vm.runInContext(roadMapsCode + '\nthis.__roadMaps = roadMaps;', roadCtx);
const roadMaps = roadCtx.__roadMaps;

// Parse chapters.js
const chapCode = fs.readFileSync(path.join(root, 'web/expedition/chapters.js'), 'utf8');
const chapCtx = { window: {} };
chapCtx.window = chapCtx;
vm.createContext(chapCtx);
vm.runInContext(chapCode, chapCtx);

// Build unified scene & progression graph
const nodes = [];
const edges = [];
const anomalies = [];

function addNode(id, group, label, meta = {}) {
  if (!nodes.find(n => n.id === id)) nodes.push({ id, group, label, ...meta });
}
function addEdge(from, to, label, condition = '') {
  edges.push({ from, to, label, condition });
}

// 1. Entry & Hub flow
addNode('title', 'core', '표지 (Title)');
addNode('setup', 'core', '연령·캐릭터 선택 (Setup)');
addNode('hub', 'core', '시간표/허브 (Hub)');
addEdge('title', 'setup', '탐험 시작');
addEdge('title', 'hub', '이어하기', 'hasSave');
addEdge('setup', 'hub', '출발 준비 완료', 'tier && char');

// 2. 2D Demo Scenes (BO.content.scenes)
const sceneIds = Object.keys(C.scenes || {});
for (const id of sceneIds) {
  const sc = C.scenes[id];
  addNode('2d:' + id, '2d_scene', `${id}: ${sc.title || sc.place || id}`, {
    ref: sc.ref || '',
    hasGates: !!sc.gates,
    hasSpot: !!sc.spot,
    hasBack: !!sc.back,
    storyCount: (sc.story || []).length
  });
  addEdge('hub', '2d:' + id, '장면 진입');
  addEdge('2d:' + id, 'hub', '탐험 완료/복귀');

  // Check dialogue/story & question integrity per tier
  for (const tier of C.tiers) {
    const tid = tier.id;
    const gates = (sc.gates && sc.gates[tid]) || [];
    for (let gi = 0; gi < gates.length; gi++) {
      const g = gates[gi];
      if (g.options) {
        const okCount = g.options.filter(o => o.ok).length;
        if (okCount === 0) {
          anomalies.push({ severity: 'P0', type: 'no_valid_option', scene: id, tier: tid, detail: `Gate ${gi} has 0 valid options` });
        }
        if (g.options.length < 2) {
          anomalies.push({ severity: 'P1', type: 'no_choice_dialogue', scene: id, tier: tid, detail: `Gate ${gi} has <2 options` });
        }
      }
    }
    if (sc.spot && sc.spot[tid]) {
      const sp = sc.spot[tid];
      if (sp.options && sp.options.filter(o => o.ok).length === 0) {
        anomalies.push({ severity: 'P0', type: 'no_valid_option', scene: id, tier: tid, detail: 'Spot question has 0 valid options' });
      }
      if (sp.pair && sp.pair.options && sp.pair.options.filter(o => o.ok).length === 0) {
        anomalies.push({ severity: 'P0', type: 'no_valid_option', scene: id, tier: tid, detail: 'Spot pair question has 0 valid options' });
      }
    }
  }
}

// 3. Goshen 3D + Road Maps (7 stages)
addNode('3d:goshen', '3d_scene', '고센 마을 3D (web/goshen/index.html)');
addEdge('hub', '3d:goshen', '고센 마을 진입');
addEdge('3d:goshen', 'road:kiln', '벽돌 마당 -> 수첩 모형 펴기');
addEdge('road:kiln', '3d:goshen', '수레 배달 완료 -> 마을 복귀');

for (let i = 0; i < roadMaps.length; i++) {
  const m = roadMaps[i];
  addNode('road:' + m.id, 'road_map', `수첩 ${i + 1}/7: ${m.title} (${m.place})`, { ref: m.ref });
  if (i > 0) {
    addEdge('road:' + roadMaps[i - 1].id, 'road:' + m.id, '다음 현장');
  }
}
addEdge('hub', 'road:kiln', '출애굽기 수첩/원정 바로가기');
addEdge('road:' + roadMaps[roadMaps.length - 1].id, 'ending:road', '여정 완료');
addNode('ending:road', 'ending', '수첩 원정 엔딩 (7/7 완료)');

// 4. Ten Plagues Campaign + Post-Exodus Legs (campaign.js)
const campaignMissions = [
  { id: 'blood', label: '1. 강기슭 + 나일강 부두', page: 'goshen -> quay' },
  { id: 'frogs', label: '2. 개구리가 들어온 집', page: 'quay#frogs' },
  { id: 'gnats', label: '3. 티끌과 술객의 증언', page: 'quay#dust8' },
  { id: 'flies', label: '4. 고센의 담길', page: 'goshen' },
  { id: 'livestock', label: '5. 두 목장의 기록', page: 'quay#pasture9' },
  { id: 'boils', label: '6. 작업장 바깥 (가마 전망대)', page: 'kiln' },
  { id: 'hail', label: '7. 우박과 두 밭', page: 'home#palace-hail' },
  { id: 'locusts', label: '8. 동풍과 서풍', page: 'home#palace-locust' },
  { id: 'darkness', label: '9. 흑암과 빛이 있는 거처', page: 'home#palace-darkness' },
  { id: 'passover', label: '10. 유월절의 밤과 출발', page: 'home#palace-midnight' }
];
const campaignLegs = [
  { id: 'sea', label: '후반1. 홍해 (물벽 사이의 길)' },
  { id: 'desert', label: '후반2. 광야 (물과 양식)' },
  { id: 'sinai', label: '후반3. 시내산 (산 아래 진영)' },
  { id: 'tent', label: '후반4. 성막 (구름이 머문 때)' },
  { id: 'lab', label: '후반5. 귀환 (연구실 사진 전달)' }
];

addEdge('3d:goshen', 'camp:blood', '고센 완료 -> 첫째 재앙');
addEdge('hub', 'camp:blood', '열 재앙 원정 시작');
for (let i = 0; i < campaignMissions.length; i++) {
  const m = campaignMissions[i];
  addNode('camp:' + m.id, 'plague_campaign', m.label, { page: m.page });
  if (i > 0) addEdge('camp:' + campaignMissions[i - 1].id, 'camp:' + m.id, '재앙 완료 -> 다음 재앙');
}
addEdge('camp:passover', 'leg:sea', '유월절 출발 -> 홍해');
for (let i = 0; i < campaignLegs.length; i++) {
  const l = campaignLegs[i];
  addNode('leg:' + l.id, 'post_exodus', l.label);
  if (i > 0) addEdge('leg:' + campaignLegs[i - 1].id, 'leg:' + l.id, '구간 완료');
}
addNode('ending:campaign', 'ending', '본편 최종 엔딩 (연구실 사진 전달)');
addEdge('leg:lab', 'ending:campaign', '사진 전달 완료');

// 5. 3D Standalone Horeb / Jordan (web3d/index.html)
const stages3d = ['route', 'horeb', 'watch', 'gates', 'reward', 'free', 'end', 'jordan', 'deduce', 'return'];
addEdge('hub', '3d:route', '3D 호렙/요단 진입');
for (const st of stages3d) {
  addNode('3d:' + st, '3d_horeb_jordan', '3D: ' + st);
}
addEdge('3d:route', '3d:horeb', 'EX-01 호렙 선택');
addEdge('3d:route', '3d:jordan', 'ALT-02 요단 선택');
addEdge('3d:horeb', '3d:watch', '부품 3개 수집 완료');
addEdge('3d:watch', '3d:gates', '떨기나무 관찰 완료');
addEdge('3d:gates', '3d:reward', '관문 질문 통과');
addEdge('3d:reward', '3d:free', '보상 수령');
addEdge('3d:free', '3d:end', '자유 탐험 종료');
addEdge('3d:jordan', '3d:deduce', '요단 단서 수집 완료');
addEdge('3d:deduce', '3d:return', '시대 추리 통과');
addEdge('3d:return', '3d:route', '복귀');

// Graph Reachability & Cycle Analysis
const adj = new Map();
for (const n of nodes) adj.set(n.id, []);
for (const e of edges) {
  if (!adj.has(e.from)) adj.set(e.from, []);
  adj.get(e.from).push(e.to);
}

const visited = new Set();
const queue = ['title'];
visited.add('title');
while (queue.length) {
  const cur = queue.shift();
  for (const nxt of (adj.get(cur) || [])) {
    if (!visited.has(nxt)) {
      visited.add(nxt);
      queue.push(nxt);
    }
  }
}

const unreachable = nodes.filter(n => !visited.has(n.id));
for (const u of unreachable) {
  anomalies.push({ severity: 'P1', type: 'unreachable_scene', scene: u.id, detail: `Node ${u.id} not reachable from title` });
}

// Check dead ends (non-ending nodes with 0 outgoing edges)
const deadEnds = nodes.filter(n => n.group !== 'ending' && n.id !== '3d:end' && (adj.get(n.id) || []).length === 0);
for (const d of deadEnds) {
  anomalies.push({ severity: 'P1', type: 'dead_end', scene: d.id, detail: `Non-ending node ${d.id} has 0 outgoing transitions` });
}

// Check shortest path to every ending
function bfsPath(start, goal) {
  const q = [[start]];
  const seen = new Set([start]);
  while (q.length) {
    const p = q.shift();
    const last = p[p.length - 1];
    if (last === goal) return p;
    for (const nxt of (adj.get(last) || [])) {
      if (!seen.has(nxt)) {
        seen.add(nxt);
        q.push([...p, nxt]);
      }
    }
  }
  return null;
}

const endings = ['ending:campaign', 'ending:road', '3d:end'];
const endingPaths = {};
for (const endId of endings) {
  const p = bfsPath('title', endId);
  endingPaths[endId] = p;
  if (!p) {
    anomalies.push({ severity: 'P0', type: 'unreachable_ending', scene: endId, detail: `Ending ${endId} unreachable from title` });
  }
}

// Check 2D content scenes for missing keys or broken tier coverage
const expectedTiers = C.tiers.map(t => t.id);
let totalQuestionsChecked = 0;
for (const id of sceneIds) {
  const sc = C.scenes[id];
  for (const tid of expectedTiers) {
    if (sc.gates && !sc.gates[tid]) {
      anomalies.push({ severity: 'P1', type: 'missing_tier_gates', scene: id, tier: tid, detail: `Scene ${id} missing gates for ${tid}` });
    }
    if (sc.gates && sc.gates[tid]) totalQuestionsChecked += sc.gates[tid].length;
    if (sc.spot && sc.spot[tid]) totalQuestionsChecked += 1 + (sc.spot[tid].pair ? 1 : 0);
  }
}

// Build Mermaid diagram
const mermaidLines = ['flowchart TD'];
for (const n of nodes) {
  const safeId = n.id.replace(/[^a-zA-Z0-9_]/g, '_');
  const lbl = n.label.replace(/"/g, "'");
  mermaidLines.push(`  ${safeId}["${lbl}"]`);
}
for (const e of edges) {
  const f = e.from.replace(/[^a-zA-Z0-9_]/g, '_');
  const t = e.to.replace(/[^a-zA-Z0-9_]/g, '_');
  const lbl = (e.label || '').replace(/"/g, "'");
  mermaidLines.push(`  ${f} -->|"${lbl}"| ${t}`);
}

const report = {
  generatedAt: new Date().toISOString(),
  nodeCount: nodes.length,
  edgeCount: edges.length,
  reachableCount: visited.size,
  unreachableCount: unreachable.length,
  deadEndCount: deadEnds.length,
  totalQuestionsChecked,
  endingPaths,
  anomalies,
  nodes,
  edges,
  mermaid: mermaidLines.join('\n')
};

fs.writeFileSync(path.join(outDir, 'scene-graph.json'), JSON.stringify(report, null, 2));
console.log('=== SCENE GRAPH AUDIT COMPLETE ===');
console.log(`Nodes: ${nodes.length}, Edges: ${edges.length}, Reachable: ${visited.size}/${nodes.length}`);
console.log(`Questions checked: ${totalQuestionsChecked}, Anomalies: ${anomalies.length}`);
for (const [k, v] of Object.entries(endingPaths)) {
  console.log(`Ending ${k}: ${v ? v.length - 1 + ' hops' : 'UNREACHABLE'}`);
}
if (anomalies.length) console.log('Anomalies:', anomalies);
