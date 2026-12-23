/* 홍해 한 구간 · 1분.
 * 친구를 고른다 → 양 세 마리를 같은 리본의 가족에게 데려다준다 → 밤새 분 동풍에 바다가 열린다 → 직접 달려 건넌다 → 사진.
 *
 * 지키는 것 (공통규칙서 3.3)
 * - 바다는 놀이의 성공 때문에 열리지 않는다. 모세는 처음부터 손을 내밀고 있고 바람은 처음부터 분다.
 *   바다는 오직 밤 시간(NIGHT)이 다 지났을 때 열린다. 양을 다 데려다주어도 빨라지지 않고, 못 데려다주어도 늦어지지 않는다.
 *   일찍 끝낸 아이에게는 양 한 마리가 또 장난을 치러 나온다.
 * - 양을 데려다주는 일은 『탐험대 이야기』다. '실패', 점수, 목숨은 없다. 다른 가족에게 가면 양이 도로 따라올 뿐이다.
 * - 바닷길의 조개 노래(순서 기억)와 힘 모아 밀기(협동)도 『탐험대 이야기』다. 지나쳐도 막히지 않고, 물길이나 바람과는 상관이 없다.
 * - 말씀 두 줄은 이미 검토를 거친 본편 문장(web/js/red-sea.js, 출 14:21·22)을 줄인 것이다.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById('rw-' + id), settings = window.OnyouCampaign, alone = window.RedSeaAlone === true;
  // 돌아가는 길은 모델을 읽는 동안에도 쓸 수 있어야 하므로 맨 먼저 놓는다
  const flat = (window.RedSeaPacked ? './' : '../') + 'expedition.html#crossing-journey';
  $('flat').href = flat;
  if (alone) { $('home').hidden = $('next').hidden = $('flat').hidden = true; $('sorry').querySelector('p').textContent = '다른 휴대폰이나 컴퓨터에서 열어 주세요.'; }
  else {
    $('home').href = settings.home('home');
    const road = settings.roadStatus();
    $('next').href = settings.home(road.open && !road.done.sea ? 'road-sea' : 'home');
  }

  function start(cast) {
  $('load').hidden = true;
  const { S, clamp } = window.RedSeaWorld, T = window.THREE, game = $('game'), canvas = $('view');
  const KEY = 'onyou.redsea.walk.v1', NIGHT = 34, SPEED = 4.7;
  const FRIENDS = [
    { id: 'choeon', name: '최온', color: '#e8574a', x: 1.3 },
    { id: 'hyu', name: '휴', color: '#1f9a92', x: 0 },
    { id: 'onwoo', name: '온우', color: '#4a63c4', x: -1.3 }
  ];
  const RIBBONS = [
    { id: 'red', name: '빨간 동그라미', hex: '#ff4d42', mark: 'circle' },
    { id: 'blue', name: '파란 세모', hex: '#1e90ff', mark: 'triangle' },
    { id: 'yellow', name: '노란 네모', hex: '#ffbd1f', mark: 'square' }
  ];
  // 찍힌 사진 다섯 장. 어느 것도 건너는 데 꼭 필요하지 않다. 다음번에 찾아볼 거리로 남는다.
  const MOMENTS = [
    { id: 'wall', name: '물벽에 손 대기', icon: '<path d="M8 6c4 5-4 9 0 14s-4 9 0 14 0 5 0 8"/><path d="M20 27v-9a3 3 0 0 1 6 0v7-11a3 3 0 0 1 6 0v11-8a3 3 0 0 1 6 0v14c0 7-4 11-10 11-7 0-9-4-13-10-2-4 2-6 5-3z"/>' },
    { id: 'back', name: '불기둥 돌아보기', icon: '<path d="M24 5c2 8 10 12 10 23a10 10 0 0 1-20 0c0-6 4-8 5-14 3 2 4 5 4 8 3-4 3-10 1-17z"/><path d="M10 44h28"/>' },
    { id: 'wave', name: '건너는 아이와 인사하기', icon: '<circle cx="15" cy="16" r="6"/><path d="M6 42v-8a9 9 0 0 1 18 0v8M24 33l9-13"/><path d="M31 18l3-8m3 11 7-5m-8 10 8 1"/>' },
    { id: 'song', name: '고래상어 만나기', icon: '<path d="M4 26c6-10 20-13 30-6l8-7-1 12 3 9-9-4c-10 7-25 5-31-4z"/><path d="M13 24h.1M20 29v4M25 28v4"/>' },
    { id: 'push', name: '셋이 힘 모으기', icon: '<circle cx="33" cy="28" r="12"/><path d="M4 38h40M5 24h11m-5-5 5 5-5 5"/>' }
  ];

  /* ------------------------------------------------------------------ 기록: 어느 친구와 건넜고 무엇을 찾았는지만 적는다 */
  function readable(r) { return !!r && r.v === 1 && typeof r.friends === 'object' && r.friends && typeof r.found === 'object' && r.found; }
  let save = { v: 1, friends: {}, found: {} };
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (readable(r)) save = { v: 1, friends: { ...r.friends }, found: { ...r.found } }; } catch (_) { /* 읽을 수 없으면 새로 시작한다 */ }
  function keep() {
    try { if (settings.keepBrokenBeforeWrite(KEY, readable)) localStorage.setItem(KEY, JSON.stringify(save)); }
    catch (_) { settings.warnStorage('full'); }
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = window.RedSeaSound.create();
  let world;
  try { world = window.RedSeaWorld.create(canvas, { reduced, cast }); }
  catch (error) { console.warn('홍해 3D를 열 수 없습니다.', error && error.message); game.dataset.phase = 'flat'; $('sorry').hidden = false; return; }

  const { scene, camera, ground, center, half, sparks } = world;
  const rand = (a, b) => a + Math.random() * (b - a), pickOne = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.d - b.d);
  const say = text => { $('live').textContent = text; };

  /* ------------------------------------------------------------------ 그림표: 양 얼굴과 리본 */
  function mark(g, kind, x, y, r) {
    g.beginPath();
    if (kind === 'circle') g.arc(x, y, r, 0, 7);
    else if (kind === 'triangle') { g.moveTo(x, y - r * 1.15); g.lineTo(x + r * 1.1, y + r * 0.8); g.lineTo(x - r * 1.1, y + r * 0.8); g.closePath(); }
    else g.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
  }
  function lambPicture(ribbon, bubble) {
    const c = document.createElement('canvas'); c.width = 256; c.height = bubble ? 300 : 256;
    const g = c.getContext('2d'); g.lineJoin = 'round';
    if (bubble) {
      g.fillStyle = '#fff'; g.strokeStyle = ribbon.hex; g.lineWidth = 15;
      g.beginPath(); g.moveTo(104, 238); g.lineTo(128, 288); g.lineTo(152, 238); g.closePath(); g.stroke(); g.fill();
      g.beginPath(); g.arc(128, 126, 114, 0, 7); g.stroke(); g.fill(); g.fillRect(108, 214, 40, 26);
    }
    g.fillStyle = '#f3ead8'; g.strokeStyle = '#c8b797'; g.lineWidth = 5;
    for (const [x, y, r] of [[82, 86, 31], [128, 66, 36], [174, 86, 31], [72, 124, 28], [184, 124, 28]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
    for (const [x, y, r] of [[82, 86, 31], [128, 66, 36], [174, 86, 31], [72, 124, 28], [184, 124, 28], [128, 110, 48]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.fillStyle = '#6b5040';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 58, 112, 25, 12, s * 0.45, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(128, 124, 39, 46, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(128 + s * 17, 114, 10, 0, 7); g.fill(); }
    g.fillStyle = '#1e1511'; for (const s of [-1, 1]) { g.beginPath(); g.arc(128 + s * 17, 116, 6, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(128, 148, 11, 7, 0, 0, 7); g.fill();
    g.fillStyle = ribbon.hex; g.beginPath(); g.moveTo(58, 170); g.quadraticCurveTo(128, 206, 198, 170); g.lineTo(198, 200); g.quadraticCurveTo(128, 238, 58, 200); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = ribbon.hex; g.lineWidth = 8; mark(g, ribbon.mark, 128, 204, 25); g.stroke(); g.fill();
    g.fillStyle = ribbon.hex; mark(g, ribbon.mark, 128, 204, 15); g.fill();
    return c;
  }
  const texture = c => { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; };
  function sign(c, size) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: texture(c), transparent: true, depthWrite: false, fog: false })); s.renderOrder = 7;
    s.scale.set(size, size * c.height / c.width, 1); s.userData.size = size; s.userData.tall = c.height / c.width; scene.add(s); return s;
  }
  const ringShape = new T.RingGeometry(0.72, 0.9, 40); ringShape.rotateX(-Math.PI / 2);
  function ring(hex) { const m = new T.Mesh(ringShape, new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); m.renderOrder = 2; scene.add(m); return m; }
  for (const r of RIBBONS) { r.small = lambPicture(r, false); r.big = lambPicture(r, true); }

  /* ------------------------------------------------------------------ 등장하는 이들 */
  const kids = FRIENDS.map(f => { const model = cast ? cast.kid(f.id) : window.BO3D.models.kid(f.id); scene.add(model.group); return { ...f, model, x: f.x, d: 0, yaw: Math.PI, v: 0, jump: 0, high: 0.5, stone: -1, idle: 0 }; });
  const lambs = RIBBONS.map((ribbon, i) => {
    const model = cast ? cast.sheep(i * 5 + 2) : window.BO3D.models.sheep(i * 5 + 2); scene.add(model.group);
    const base = 0.98 + i * 0.05; model.group.scale.setScalar(base);
    const collar = new T.Mesh(new T.TorusGeometry(0.165, 0.045, 8, 18), new T.MeshStandardMaterial({ color: new T.Color(ribbon.hex).convertSRGBToLinear(), roughness: 0.6, emissive: new T.Color(ribbon.hex).convertSRGBToLinear(), emissiveIntensity: 0.35 }));
    collar.position.set(0, cast ? 0.53 : 0.52, cast ? 0.225 : 0.2); collar.rotation.x = cast ? 0.35 : 0.5; if (cast) collar.scale.set(0.86, 0.86, 1.1); model.group.children[0].add(collar);
    return { ribbon, model, base, tag: sign(markPicture(ribbon), 0.5), ring: ring(ribbon.hex), x: 0, d: 0, yaw: 0, v: 0, jump: 0, high: 0.5, stone: -1, cry: 0, landed: false };
  });
  function markPicture(ribbon) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = '#fff'; g.fillStyle = ribbon.hex; mark(g, ribbon.mark, 64, 66, 38); g.stroke(); g.fill(); return c;
  }
  // 백성 한 사람. 새 모델이 없으면 예전 모양으로 세운다.
  function person(kind, seed) { if (cast) return cast.person(kind, { scene }); const model = window.BO3D.models2.israelite(seed); scene.add(model.group); return model; }
  const families = RIBBONS.map((ribbon, i) => {
    const people = [[1, 5], [3, 2], [4, 15]][i].map((seed, n) => { const model = person([['man_a', 'girl'], ['woman_a', 'boy'], ['elder', 'woman_b']][i][n], seed); model.group.scale.setScalar(cast ? 1.04 : n ? 1.12 : 1.1); return { model, side: n ? 0.62 : -0.2, back: n ? 0.25 : 0, shake: 0, jump: 0 }; });
    return { ribbon, people, sign: sign(ribbon.big, 1.35), ring: ring(ribbon.hex), x: 0, d: 0, yaw: Math.PI, home: false, shake: 0, joy: 0, walk: 0 };
  });
  const pal = (() => { const model = person('boy', 22); model.group.scale.setScalar(1.15); return { model, x: 0, d: 33, side: 1, met: false }; })();
  function boulder(name, size, sink) { const m = new T.Mesh(cast.piece(name), new T.MeshLambertMaterial({ vertexColors: true })), g = new T.Group(); m.scale.set(...size); m.position.y = -sink; m.castShadow = m.receiveShadow = true; g.add(m); scene.add(g); return g; }
  const hideRock = (() => {
    if (cast) return boulder('rock_a', [0.98, 0.82, 0.78], 0.12);
    const kit = window.BO3D._modelKit, b = new kit.Builder(), g = new T.IcosahedronGeometry(1, 1); kit.displace(g, kit.lumpy(kit.rng(4), 0.16));
    b.add(g, (x, y, z, nx, ny) => ny > 0.4 ? '#DDBE92' : ny > -0.1 ? '#B8926C' : '#846652', kit.TR(0, 0.18, 0, 0.1, 0.5, 0, 0.95, 0.46, 0.62));
    b.add(new T.IcosahedronGeometry(1, 0), (x, y, z, nx, ny) => ny > 0.3 ? '#D2B083' : '#9C7A5C', kit.TR(0.85, 0.08, 0.15, 0, 1, 0, 0.36, 0.26, 0.34));
    const m = b.mesh(kit.mat('flat')); scene.add(m); return m;
  })();
  const seat = (() => { // 모세가 선 바위
    if (cast) return boulder('rock_c', [1.18, 1.35, 1.25], 0.1);
    const kit = window.BO3D._modelKit, b = new kit.Builder(), g = new T.IcosahedronGeometry(1, 1); kit.displace(g, kit.lumpy(kit.rng(8), 0.12));
    b.add(g, (x, y, z, nx, ny) => ny > 0.4 ? '#D7B78B' : ny > -0.1 ? '#A98360' : '#745A4B', kit.TR(0, 0, 0, 0, 0.4, 0, 1.35, 0.72, 1.15));
    const m = b.mesh(kit.mat('flat')); scene.add(m); return m;
  })();

  /* ------------------------------------------------------------------ 상태 */
  let phase = 'load', t = 0, clock = 0, since = 0, quiet = 0, hero = kids[0], album = {}, final = '', holdUntil = 0;
  let cinema = null, turn = null, stirred = false, seen = {}, backing = 0, stuck = 0, startOpen = 0, runs = 0, spin = 0, step = 0, paused = false, journey = 0, walkTo = null;
  const input = { x: 0, y: 0, id: null, sx: 0, sy: 0, at: 0, drag: false, keys: new Set() };
  const eye = { p: new T.Vector3(0, 2, 3), to: new T.Vector3(0, 1, 10), fov: 36, shake: 0 };
  const mates = () => kids.filter(k => k !== hero);
  // 온우는 오른손에 책을 들고 있어 손을 흔들면 책이 얼굴을 가린다. 손짓 대신 웃으며 폴짝 뛴다.
  const greet = k => !cast && k.id === 'onwoo' ? k.model.act('push') : k.model.act('wave');
  const stay = (k, name) => { if (cast) k.model.stay(name); }, hold = (k, on) => { if (cast) k.model.hold(on); };
  function setPhase(next) { phase = next; since = 0; game.dataset.phase = next; }

  /* ------------------------------------------------------------------ 조개 노래 (순서 기억). 『탐험대 이야기』
   * 큰 조개 셋이 차례로 빛나며 소리를 낸다. 같은 차례로 밟으면 고래상어가 벽 속으로 헤엄쳐 온다. 다른 조개 위에 서면 조개가 웃으며 다음 차례를 알려 준다. 맞힌 것은 지워지지 않는다. */
  const song = (() => {
    const tones = [523, 659, 784], colors = ['#ff8f6b', '#ffd75e', '#7fe3ff'], D = 22.4;
    const haloMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.35, '#8888'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
    const shells = !cast ? [] : colors.map((hex, i) => {
      const group = new T.Group(), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: new T.Color(hex).convertSRGBToLinear(), emissiveIntensity: 0.1 });
      mat.side = T.DoubleSide; const low = new T.Mesh(cast.piece('shell'), mat), lid = new T.Group(), top = new T.Mesh(cast.piece('shell'), mat); low.scale.set(5.4, -3.8, 5.4); low.position.set(0, 0.13, 0.34); top.scale.set(5.4, 3.8, 5.4); lid.position.set(0, 0.15, 0.34); lid.add(top); top.castShadow = low.castShadow = true;
      const pearl = new T.Mesh(new T.SphereGeometry(0.135, 20, 16), new T.MeshBasicMaterial({ color: hex, fog: false })); pearl.position.set(0, 0.25, -0.02);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: haloMap, color: hex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); halo.position.set(0, 0.3, 0); group.add(halo);
      group.add(low, lid, pearl); group.rotation.y = Math.PI; scene.add(group); return { i, hex, group, mat, lid, pearl, halo, ring: ring(hex), lit: 0, x: 0, d: D, shy: 0 };
    });
    let order = [], at = 0, state = 'sleep', timer = 0, note = 0, on = -1, stayed = 0, judged = false;
    function glow(s, power = 1) { s.lit = power; sound.note(tones[s.i]); sparks.burst(s.x, ground(s.x, s.d) + 0.4, s.d, 7, { colors: [s.hex, '#ffffff'], speed: 0.9, up: 1.8, life: 0.8, size: 60 }); }
    function sing() { state = 'sing'; timer = 0.35; note = at; } // 아직 못 맞힌 데부터 다시 들려준다
    return {
      get state() { return state; }, get order() { return order.slice(); }, get at() { return at; }, shells,
      lay() { order = shuffle([0, 1, 2]); at = 0; state = 'sleep'; on = -1; shells.forEach((s, i) => { s.d = D + (i === 1 ? 0.75 : 0); s.x = center(s.d) + (i - 1) * 1.75; s.lit = s.shy = 0; }); },
      step(dt) {
        if (!shells.length || state === 'done') return; const gap = D - hero.d;
        if (state === 'sleep') { if (gap < 5.2 && gap > -1) { sing(); goal('반짝이는 차례대로 콕콕!', 4.5); say('탐험대 이야기. 조개가 차례로 빛나요. 같은 차례로 밟아 보세요.'); } return; }
        if (gap < -5) { state = 'done'; hideGoal(); return; }                       // 그냥 지나가도 괜찮다
        if (state === 'sing') { timer -= dt; if (timer <= 0) { if (note < 3) { glow(shells[order[note++]]); timer = note < 3 ? 0.52 : 0.7; } else { state = 'play'; timer = 0; } } }
        // 노래를 듣는 동안에도 밟을 수 있다. 다른 조개를 스쳐 지나가는 것은 세지 않고, 그 위에 머물 때만 웃으며 다음 차례를 살짝 알려 준다. 맞힌 것은 그대로 남는다.
        const under = shells.findIndex(s => Math.hypot(hero.x - s.x, hero.d - s.d) < 0.78);
        if (under !== on) { on = under; stayed = 0; judged = false; }
        if (on >= 0 && !judged && note >= 1) {
          stayed += dt; const s = shells[on];
          if (on === order[at]) { judged = true; state = 'play'; at++; timer = 0; hopUp(hero, 0.3, 0.36); glow(s, 1.4); if (at === 3) finishSong(); }
          else if (stayed > 0.42 && order.indexOf(on) >= at) { judged = true; timer = 0; shells.forEach(o => { o.shy = 0.9; }); sound.other(); hero.model.express('smile', 1); const next = shells[order[at]]; setTimeout(() => { if (state === 'play' || state === 'sing') glow(next, 0.9); }, 750); }
        }
        if (state === 'play') { timer += dt; if (timer > 4.5 && gap > -2.5) sing(); }
      },
      draw(dt) {
        shells.forEach(s => { const y = ground(s.x, s.d), far = phase !== 'beach' && world.open > 0.95; s.group.visible = s.ring.visible = far; if (!far) return; s.lit = Math.max(0, s.lit - dt * 1.7); s.shy = Math.max(0, s.shy - dt); const awake = state === 'sleep' ? 0.25 : state === 'done' ? 0.6 : 0.5, k = Math.min(1, awake + s.lit);
          s.group.position.set(s.x, y + 0.02 + 0.05 * Math.min(1, s.lit), -s.d); s.group.rotation.z = s.shy ? 0.16 * Math.sin(s.shy * 24) : 0; s.lid.rotation.x = 0.30 + 0.78 * k + 0.04 * Math.sin(t * 2 + s.i); s.halo.scale.setScalar(0.9 + 1.7 * Math.min(1.2, s.lit)); s.halo.material.opacity = 0.35 + 0.6 * Math.min(1, s.lit); s.mat.emissiveIntensity = 0.06 + 0.10 * k + 0.75 * Math.min(1, s.lit); s.pearl.scale.setScalar(0.8 + 0.5 * k + 0.08 * Math.sin(t * 3 + s.i));
          s.ring.position.set(s.x, y + 0.05, -s.d); s.ring.scale.setScalar(0.74 + 0.3 * Math.min(1, s.lit)); s.ring.material.opacity = state === 'done' ? 0 : 0.28 + 0.6 * Math.min(1, s.lit); });
      }
    };
    function finishSong() {
      state = 'done'; hideGoal(); const side = hero.x > center(hero.d) ? 1 : -1; world.fish.visit(hero.d, side); shells.forEach((s, i) => setTimeout(() => glow(s, 1.3), 120 * i)); sound.found(1); sound.deep();
      kids.forEach((k, i) => setTimeout(() => { hopUp(k, 0.5); k.model.express('smile', 2.4); if (cast && k !== hero) k.model.act('joy'); }, i * 110)); say('고래상어가 물벽 속으로 헤엄쳐 왔어요.');
      setTimeout(() => { if (phase === 'cross') { cinema = { from: t, len: 2.7, whale: true }; kids.forEach(k => k.model.express('wonder', 2.6)); setTimeout(() => phase === 'cross' && moment('song'), 1500); } }, 900);
    }
  })();

  /* ------------------------------------------------------------------ 힘 모아 밀기 (협동). 『탐험대 이야기』
   * 우리 보따리가 큰 돌 밑에 끼었다. 내 색 동그라미에 서면 두 친구가 제자리로 달려오고, 함께 밀면 돌이 굴러 보따리를 꺼낸다.
   * 백성의 길을 열어 주는 놀이가 아니다. 길은 이미 열려 있고, 백성은 돌과 상관없이 걸어간다 (공통규칙서 3.3). */
  const heave = (() => {
    const D = 34.2; if (!cast) return { lay() {}, step() {}, draw() {}, blocks: () => [], get state() { return 'none'; } };
    const rock = boulder('rock_a', [1.12, 1.25, 1.2], -0.42), elder = person('elder', 4), donkey = person('donkey', 0), rings = kids.map(k => ring(k.color)), old = { x: 0, d: 0, v: 0 }, ass = { x: 0, d: 0, v: 0 }, bag = { x: 0, d: 0 };
    const sack = new T.Mesh(cast.piece('bundle'), new T.MeshLambertMaterial({ vertexColors: true })); sack.castShadow = true; scene.add(sack);
    let state = 'wait', x = 0, d = D, roll = 0, push = 0, side = -1, called = 0, beat = 0, got = 0;
    const slots = () => { const order = [hero, ...mates().sort((a, b) => a.follow - b.follow)]; return order.map((k, i) => ({ k, x: x + [0, -0.95, 0.95][i], d: d - [1.55, 1.40, 1.40][i] })); };
    return {
      get state() { return state; }, get x() { return x; }, get d() { return d; }, get folk() { return [old.d, ass.d]; }, get got() { return got; }, bodies: [elder.group, donkey.group], busy: k => state === 'gather' || state === 'push' ? slots().find(s => s.k === k) : null,
      lay() { side = -1; d = D; x = center(D) + side * 1.4; state = 'wait'; world.crowd.around = { side, d: D, lane: 0.45 }; roll = push = called = got = 0; Object.assign(bag, { x: x + 0.86, d: D - 0.62 }); Object.assign(old, { x: x - 0.15, d: D + 1.6, v: 0 }); Object.assign(ass, { x: x - 1.15, d: D + 2.9, v: 0 }); },
      blocks: () => phase === 'cross' ? [{ x, d, r: 1.02 }] : [],
      step(dt, w) {
        const near = Math.hypot(hero.x - x, hero.d - (d - 1.55));
        if (state === 'wait') {
          if (hero.d > d - 7 && hero.d < d && !called) { called = 1; goal('보따리가 끼었어! 같이 밀자', 5); sound.bray(); say('탐험대 이야기. 우리 보따리가 큰 돌 밑에 끼었어요. 내 동그라미에 서서 함께 밀어 보세요.'); }
          if (near < 1.0) { state = 'gather'; hideGoal(); sound.pick(); mates().forEach(k => k.model.express('smile', 1.5)); }
          else if (hero.d > d + 3 && called) { state = 'left'; hideGoal(); got = 0.001; const k = mates()[0]; sound.pick(); k.model.express('smile', 2); setTimeout(() => { if (phase === 'cross') { sound.found(1); k.model.act('joy'); say('탐험대 이야기. ' + k.name + ', 보따리를 빼 왔어요.'); } }, 900); } // 우리 물건은 남기지 않는다
        } else if (state === 'gather') {
          if (near > 1.7) { state = 'wait'; kids.forEach(k => stay(k, null)); return; }
          if (slots().slice(1).every(s => dist(s.k, s) < 0.45)) { state = 'push'; push = 0; beat = 0; }
        } else if (state === 'push') {
          if (near > 1.7) { state = 'wait'; kids.forEach(k => stay(k, null)); return; }
          // 앞으로 밀면 빨리, 가만히 서 있어도 천천히 움직인다. 혼자서는 꿈쩍 않던 돌이다.
          const power = w.y > 0.2 || walkTo ? 1 : 0.35; push += dt * power / 1.9; beat -= dt; kids.forEach(k => { k.yaw = turnTo(k.yaw, Math.PI, dt * 9); stay(k, 'push'); });
          if (beat < 0) { beat = 0.62; sound.heave(); eye.shake = Math.max(eye.shake, reduced ? 0 : 0.03); sparks.burst(x + (Math.random() - 0.5), ground(x, d) + 0.1, d, 7, { colors: ['#d8c09a', '#a99a88'], speed: 1, up: 1, life: 0.6, size: 90, alpha: 0.7 }); }
          if (push >= 1) { state = 'roll'; world.crowd.around = { side, d: D + 1.3, lane: 2.1 }; kids.forEach(k => { stay(k, null); k.model.express('smile', 2.5); }); sound.rolling(); }
        } else if (state === 'roll') {
          const to = { x: center(d + 1) + side * (half(d) - 0.55), d: D + 1.3 }, v = Math.min(1, dt * 2.6); x += (to.x - x) * v; d += (to.d - d) * v; roll += dt * 3.2 * Math.abs(to.x - x);
          if (Math.abs(to.x - x) < 0.12) { state = 'done'; seen.pushed = since; sound.found(2); got = 0.001; hero.model.act('pickup'); setTimeout(() => { sound.pick(); kids.forEach((k, i) => setTimeout(() => { hopUp(k, 0.5); k.model.act('joy'); }, i * 100)); }, 1000); sparks.burst(x, ground(x, d) + 1.2, d, 26, { colors: ['#ffe08a', '#ffffff', '#ff9d7a'], speed: 2.2, up: 3, life: 1.1 }); say('돌이 굴러가고 보따리를 꺼냈어요.'); setTimeout(() => phase === 'cross' && moment('push'), 1350); }
        }
      },
      draw(dt) {
        const on = phase !== 'beach' && phase !== 'cover' && world.open > 0.95; rock.visible = on; rock.position.set(x, ground(x, d), -d); rock.rotation.set(0, 0.4, -side * roll);
        // 보따리: 돌 밑에 끼어 있다가, 돌이 구르면 내 친구가 집어 든다
        if (got > 0) got += dt; const to = state === 'left' ? mates()[0] : hero, lift = S(0.55, 1.0, got), gone = S(1.2, 1.55, got); sack.visible = on && gone < 1; sack.position.set(bag.x + (to.x - bag.x) * lift, ground(bag.x, bag.d) + 0.02 + (state === 'push' ? 0.03 * Math.abs(Math.sin(t * 14)) : 0) + lift * 1.75, -(bag.d + (to.d - bag.d) * lift)); sack.rotation.set(0, 0.5, got ? 0 : 0.28); sack.scale.setScalar(0.95 * (1 - 0.35 * lift) * (1 - gone) + 0.001);
        // 할아버지와 나귀는 돌과 상관없이 제 길을 걸어 건너편까지 간다. 바다에 남는 사람은 없다.
        const walk = on && (phase !== 'cross' || hero.d > 22); for (const [a, off, v] of [[old, 0.4, 1.9], [ass, -0.6, 1.85]]) { const far = 57.6 + off; a.v = walk && a.d < far ? v * (phase === 'cross' ? 1 : 1.5) : 0; a.d += a.v * dt; a.x += (center(a.d) + side * (a.d > 52 ? 4.6 : Math.min(2.2, half(a.d) - 1.4)) + off * 0.8 - a.x) * Math.min(1, dt * 1.2); }
        elder.group.visible = donkey.group.visible = on; elder.group.position.set(old.x, ground(old.x, old.d), -old.d); elder.group.rotation.y = turnTo(elder.group.rotation.y, old.v ? Math.PI : Math.atan2(hero.x - old.x, -(hero.d - old.d)), dt * 5); elder.update(dt, old.v);
        donkey.group.position.set(ass.x, ground(ass.x, ass.d), -ass.d); donkey.group.rotation.y = turnTo(donkey.group.rotation.y, ass.v ? Math.PI : 0.5, dt * 4); donkey.update(dt, ass.v);
        const show = on && phase === 'cross' && (state === 'wait' && called || state === 'gather'); slots().forEach((s, i) => { const r = rings[kids.indexOf(s.k)]; r.visible = show && (i === 0 || state === 'gather'); r.position.set(s.x, ground(s.x, s.d) + 0.05, -s.d); r.scale.setScalar(i ? 0.6 : 0.72 + 0.12 * Math.sin(t * 6)); r.material.opacity = 0.95; });
      }
    };
  })();
  let goalTimer = 0;
  function goal(text, sec) { const s = document.createElement('small'); s.textContent = '『탐험대 이야기』'; $('goal').replaceChildren(s, text); $('goal').hidden = false; goalTimer = sec; }
  function hideGoal() { goalTimer = 0; $('goal').hidden = true; }


  /* ------------------------------------------------------------------ 시작 화면: 세 친구 가운데 하나를 누르면 곧바로 출발한다 */
  function cover() {
    setPhase('cover'); t = 0; journey = 0; spin = 0; world.open = 0; world.dawn = 0.12; world.crowd.reset(); world.sky.uniforms.uSpin.value = 0;
    $('cover').hidden = false; $('end').hidden = $('goal').hidden = $('verse').hidden = $('hand').hidden = $('stick').hidden = $('lambs').hidden = true;
    kids.forEach((k, i) => { k.x = k.home = FRIENDS[i].x; k.d = -9; k.yaw = Math.PI; k.v = 0; k.jump = 0; k.model.express('base'); stay(k, 'pose'); hold(k, true); });
    for (const b of $('cover').querySelectorAll('button')) b.classList.toggle('done', !!save.friends[b.dataset.friend]);
    layBeach(); world.faceLight = 0.6; sound.music(false); snapCamera();
  }
  for (const [i, f] of FRIENDS.entries()) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.friend = f.id; b.textContent = f.name; b.style.setProperty('--c', f.color); b.style.setProperty('--w', i * 0.18 + 's');
    b.onclick = () => begin(f.id); $('cover').querySelector('.rw-friends').append(b);
  }
  // 양과 가족의 자리. 할 때마다 리본의 짝과 자리가 섞인다.
  let trick = null;
  function layBeach() {
    const spots = shuffle([{ x: 1.0, d: -6.3, way: 'wait' }, { x: -1.9, d: -3.95, way: 'hide' }, { x: 2.0, d: -3.4, way: 'play' }]);
    lambs.forEach((l, i) => Object.assign(l, { x: spots[i].x, d: spots[i].d, spot: spots[i], way: spots[i].way, state: 'wait', yaw: rand(-0.6, 0.6), v: 0, jump: 0, stone: -1, dodge: 0, path: null, cry: 0.6 + i * 1.3, joined: 0 }));
    const places = shuffle([-2.6, 0.1, 2.75]);
    families.forEach((f, i) => Object.assign(f, { x: places[i], d: -0.35, yaw: 0, home: false, shake: 0, joy: 0, walk: 0, lane: [-1.5, 0.15, 1.6][places.slice().sort((a, b) => a - b).indexOf(places[i])] }));
    hideRock.position.set(-1.95, ground(-1.95, -4.6), 4.6);
    seat.position.set(-4.05, 0.05, -2.5); world.moses.group.position.set(-4.05, 0.67, -2.5); world.moses.group.rotation.y = Math.PI - 0.12;
    pal.side = pickOne([-1, 1]); pal.met = false; pal.wait = 1.6; pal.v = 0; pal.d = cast ? rand(41, 44) : rand(30, 35); pal.x = center(pal.d) + pal.side * (half(pal.d) - 1.15);
    trick = lambs.find(l => l.way === 'wait'); seen = {}; backing = 0; clock = 0; quiet = 0; stuck = 0;
    world.pillar.position.x = 3.4; drawChips(); song.lay(); heave.lay(); if (world.fish.reset) world.fish.reset();
  }
  function drawChips() {
    const box = $('lambs'); box.replaceChildren(...lambs.map(l => { const i = document.createElement('i'); i.style.setProperty('--c', l.ribbon.hex); i.style.backgroundImage = 'url(' + l.ribbon.small.toDataURL() + ')'; i.dataset.lamb = l.ribbon.id; return i; }));
  }
  const chip = l => $('lambs').querySelector('[data-lamb=' + l.ribbon.id + ']');

  function begin(id) {
    if (phase !== 'cover' && phase !== 'end') return;
    const again = phase === 'end';
    sound.unlock(); sound.wind(0.35); sound.music(false); sound.pick();
    hero = kids.find(k => k.id === id);
    if (again) { world.open = 0; world.dawn = 0.12; journey = 0; world.crowd.reset(); layBeach(); $('end').hidden = true; }
    runs++; album = {}; final = '';
    let n = 0;
    for (const k of kids) {
      if (again) { k.x = k === hero ? 0 : (n ? 1.25 : -1.25); k.d = k === hero ? -9 : -9.6; k.yaw = Math.PI; }
      if (k !== hero) k.follow = n++ ? 1 : -1;
      k.model.express('smile', 2); hopUp(k, 0.55); stay(k, null); hold(k, false);
    }
    if (again) { eye.p.set(hero.x, 1.55, -hero.d - 5.9); eye.to.set(hero.x, 1.35, -hero.d); turn = null; } // 건너편에서 바다를 거슬러 날아오지 않게
    world.faceLight = 0; $('cover').hidden = true; $('lambs').hidden = false;
    goal('양을 가족에게 데려다주자!', 0); holdUntil = 6;
    world.open = 0; walkTo = null; Object.assign(input, { x: 0, y: 0, id: null, drag: false });
    stirred = false; setPhase('beach'); canvas.focus({ preventScroll: true });
    say('탐험대 이야기. ' + hero.name + ' 출발. 리본이 같은 가족에게 양 세 마리를 데려다주세요.');
  }

  /* ------------------------------------------------------------------ 조작: 화면 어디든 밀면 그쪽으로 걷고, 짧게 누르면 그 자리로 간다 */
  const ray = new T.Raycaster(), point = new T.Vector2();
  function groundAt(cx, cy) {
    const r = canvas.getBoundingClientRect(); point.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); ray.setFromCamera(point, camera);
    const o = ray.ray.origin, v = ray.ray.direction;
    for (let s = 1; s < 45; s += 0.35) { const x = o.x + v.x * s, y = o.y + v.y * s, d = -(o.z + v.z * s); if (y <= ground(x, d) + 0.15) return { x, d }; }
    return null;
  }
  // 누른 자리로 갈 곳. 바닷길에서는 언덕에 가려 발밑이 잡히거나 하늘을 눌러도 앞으로 걷는다. 뒤로 가는 것은 아이보다 확실히 아래쪽을 눌렀을 때뿐이다.
  function placeAt(cx, cy) {
    const to = groundAt(cx, cy); if (phase !== 'cross') return to;
    const me = spot(hero.x, hero.d); if (cy > me.y + 24 && to && to.d < hero.d - 1) return to;
    const d = Math.max(to ? to.d : 0, hero.d + 7), r = canvas.getBoundingClientRect();
    return { x: to && to.d > hero.d + 3 ? to.x : hero.x + (cx - me.x) / r.width * 5, d };
  }
  const moving = () => phase === 'beach' || phase === 'cross';
  function stick(x, y) {
    const len = Math.hypot(x, y), reach = 46, k = len > reach ? reach / len : 1;
    $('stick').style.setProperty('--x', x * k + 'px'); $('stick').style.setProperty('--y', y * k + 'px');
    const power = clamp((len - 9) / 30, 0, 1); input.x = len ? x / len * power : 0; input.y = len ? -y / len * power : 0;
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    if (phase === 'cover') { // 친구 그림을 눌러도 고를 수 있다
      const r = canvas.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 2 - 1, v = new T.Vector3();
      const near = kids.map(k => ({ k, off: Math.abs(v.set(k.x, 1, -k.d).project(camera).x - px) })).sort((a, b) => a.off - b.off)[0];
      if (near.off < 0.5) begin(near.k.id);
      return;
    }
    if (input.id !== null) return;
    e.preventDefault(); sound.unlock();
    Object.assign(input, { id: e.pointerId, sx: e.clientX, sy: e.clientY, at: performance.now(), drag: false });
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* 합성 이벤트 */ }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== input.id) return;
    const x = e.clientX - input.sx, y = e.clientY - input.sy;
    if (!input.drag && Math.hypot(x, y) > 9) { input.drag = true; walkTo = null; $('stick').style.left = input.sx + 'px'; $('stick').style.top = input.sy + 'px'; $('stick').hidden = !moving(); }
    if (input.drag) stick(x, y);
  });
  function release(e) {
    if (e.pointerId !== input.id) return;
    if (!input.drag && e.type === 'pointerup' && moving()) { walkTo = placeAt(input.sx, input.sy); if (walkTo) { walkTo.until = t + 5; sparks.burst(walkTo.x, ground(walkTo.x, walkTo.d) + 0.1, walkTo.d, 6, { colors: ['#ffffff', '#ffe08a'], speed: 1, up: 0.8, life: 0.45, size: 50 }); } }
    Object.assign(input, { id: null, drag: false, x: 0, y: 0 }); $('stick').hidden = true;
  }
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, release);
  const KEYS = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  addEventListener('keydown', e => { if (KEYS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { input.keys.add(e.code); walkTo = null; if (moving()) e.preventDefault(); } });
  addEventListener('keyup', e => input.keys.delete(e.code));
  addEventListener('blur', () => { input.keys.clear(); });
  function wish() {
    let x = input.x, y = input.y;
    if (input.keys.size) { x = y = 0; for (const c of input.keys) { x += KEYS[c][0]; y += KEYS[c][1]; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } }
    // 한곳을 꾹 누르고 있으면 그쪽으로 계속 걷는다
    if (input.id !== null && !input.drag && performance.now() - input.at > 220) { const to = placeAt(input.sx, input.sy); if (to) { walkTo = to; walkTo.until = t + 1; } }
    if (!x && !y && walkTo) {
      const gx = walkTo.x - hero.x, gd = walkTo.d - hero.d, l = Math.hypot(gx, gd);
      if (l < 0.3 || t > walkTo.until) walkTo = null; else { const p = Math.min(1, l / 0.9); x = gx / l * p; y = gd / l * p; }
    }
    return { x, y };
  }

  /* ------------------------------------------------------------------ 움직임 */
  function hopUp(a, high = 0.5, len = 0.5) { if (!a.jump) { a.jump = 0.0001; a.high = high; a.len = len; } }
  function limit(a, r = 0.45) {
    if (phase === 'beach') { a.x = clamp(a.x, -4.6, 4.6); a.d = clamp(a.d, -13, 2.7); }
    else { const w = Math.max(1, half(a.d) - 0.55), c = center(a.d); a.x = clamp(a.x, Math.max(-6.5, c - w), Math.min(6.5, c + w)); a.d = clamp(a.d, -13, 70); }
    const blocks = [...heave.blocks(), { x: hideRock.position.x, d: -hideRock.position.z, r: 0.85 }, { x: seat.position.x, d: -seat.position.z, r: 1.25 }];
    if (phase === 'beach') for (const f of families) blocks.push({ x: f.x + 0.2, d: f.d, r: 0.55 });
    for (const b of blocks) { const gx = a.x - b.x, gd = a.d - b.d, l = Math.hypot(gx, gd), m = b.r + r * 0.6; if (l < m && l > 0.001) { a.x = b.x + gx / l * m; a.d = b.d + gd / l * m; } }
  }
  // x·d로 v만큼 간다. 돌 줄을 만나면 저절로 폴짝 넘는다.
  function go(a, vx, vd, dt) {
    const ox = a.x, od = a.d; a.x += vx * dt; a.d += vd * dt; limit(a);
    const real = Math.hypot(a.x - ox, a.d - od) / Math.max(dt, 0.001); a.v += (real - a.v) * Math.min(1, dt * 12);
    if (Math.hypot(vx, vd) > 0.15) a.yaw = turnTo(a.yaw, Math.atan2(vx, -vd), dt * 12);
    const row = world.hops.findIndex(h => Math.abs(a.d + Math.sign(vd || 1) * 0.75 - h) < 0.5);
    if (row >= 0 && row !== a.stone && real > 1) { hopUp(a, 0.72, 0.56); if (a === hero) sound.hop(); }
    a.stone = row;
  }
  function place(a, dt) {
    let up = 0;
    if (a.jump) { a.jump += dt / (a.len || 0.5); if (a.jump >= 1) { a.jump = 0; if (a.landed !== false) sparks.burst(a.x, ground(a.x, a.d) + 0.05, a.d, 4, { colors: ['#e8cf9f'], speed: 0.8, up: 0.6, life: 0.4, size: 46, alpha: 0.6 }); } else up = 4 * a.high * a.jump * (1 - a.jump); }
    a.up = up; a.model.group.position.set(a.x, ground(a.x, a.d) + up, -a.d); a.model.group.rotation.y = a.yaw;
  }
  function follow(a, x, d, dt, top, near = 0.12) {
    const gx = x - a.x, gd = d - a.d, l = Math.hypot(gx, gd);
    if (l < near) { a.v *= 1 - Math.min(1, dt * 8); return true; }
    const v = Math.min(top, l * 3.4); go(a, gx / l * v, gd / l * v, dt); return false;
  }

  /* ------------------------------------------------------------------ 양: 저마다 만나는 방법이 다르다 */
  const trail = []; // 고른 친구가 지나온 자리. 따라오는 양이 줄지어 걷는다.
  function lambThink(l, dt) {
    const near = dist(l, hero);
    l.cry -= dt;
    if (l.state === 'wait') {
      l.v *= 1 - Math.min(1, dt * 6);
      const look = Math.atan2(hero.x - l.x, -(hero.d - l.d)); if (near < 6) l.yaw = turnTo(l.yaw, look, dt * 4);
      if (l.cry < 0) { l.cry = (l === trick ? 2.1 : 3.4) + Math.random(); hopUp(l, l === trick ? 0.42 : 0.25, 0.42); sound.bleat(1.05 + lambs.indexOf(l) * 0.14, near < 5 ? 0.13 : 0.07); }
      // 오래 헤매면 양이 먼저 다가온다. 막히는 곳이 없다.
      if (l === target() && quiet > 9 && near > 2.4) { follow(l, hero.x, hero.d + 1.4, dt, 1.7); l.way = 'wait'; }
      if (near < (l.way === 'play' && l.dodge < 2 ? 2.15 : 1.45)) {
        if (l.way === 'play' && l.dodge < 2) { // 장난꾸러기: 두 번 달아났다가 세 번째에 따라온다
          l.path = [[-0.5, -5.1], [2.3, -5.3], [0.9, -2.5], [2.3, -2.4]].map(([x, d]) => ({ x, d })).sort((a, b) => Math.abs(dist(a, hero) - 3.4) - Math.abs(dist(b, hero) - 3.4))[0]; l.dodge++; l.state = 'dash'; hopUp(l, 0.6, 0.4); sound.hop(); sound.bleat(1.5, 0.12); hero.model.express('wonder', 0.8);
        } else join(l);
      }
    } else if (l.state === 'dash') { if (follow(l, l.path.x, l.path.d, dt, 5.6, 0.3)) { l.state = 'wait'; l.cry = 0.5; } }
    else if (l.state === 'follow') {
      const back = 1.15 + lambs.filter(o => o.state === 'follow' && o.joined < l.joined).length * 0.95; let left = back, p = hero, i = trail.length - 1;
      for (; i >= 0; i--) { const s = Math.hypot(trail[i].x - p.x, trail[i].d - p.d); if (s >= left) { const k = left / s; p = { x: p.x + (trail[i].x - p.x) * k, d: p.d + (trail[i].d - p.d) * k }; break; } left -= s; p = trail[i]; }
      if (phase === 'cross') { // 바닷길에서는 아이 앞에서 폴짝폴짝 앞장선다
        const n = lambs.filter(o => o.state === 'follow' && o.joined < l.joined).length, d = hero.d + [2.1, 1.5, 2.9][n], w = half(d) - 0.9;
        p = { x: clamp(hero.x + [-0.85, 1.0, 0.25][n], center(d) - w, center(d) + w), d };
      }
      follow(l, p.x, p.d, dt, 6.8, 0.18); if (l.v > 1.6) hopUp(l, 0.26, 0.34);
      if (phase === 'beach' && l.cry < 0) { l.cry = 4 + Math.random() * 2; sound.bleat(1.1, 0.06); }
    } else if (l.state === 'home') {
      const f = l.family, a = phase === 'beach' || f.d < 6 ? 0.85 : 1.1; follow(l, f.x - 0.75, f.d - a * (phase === 'beach' ? 0.6 : 0.8), dt, 4.6, 0.25); if (l.v > 1.2) hopUp(l, 0.24, 0.34);
      if (phase === 'cross' && f.d > 3 && dist(l, hero) < 2.6) { l.state = 'follow'; l.joined = t + lambs.indexOf(l) * 0.001; l.cry = 9; hopUp(l, 0.5); sound.bleat(1.3, 0.1); sparks.burst(l.x, ground(l.x, l.d) + 0.7, l.d, 8, { colors: [l.ribbon.hex, '#ffffff'], speed: 1.4, up: 2 }); }
    }
  }
  function join(l) {
    l.state = 'follow'; l.joined = t; quiet = 0; hopUp(l, 0.7, 0.5); hopUp(hero, 0.3, 0.4); chip(l).className = 'with'; $('goal').hidden = true; $('hand').hidden = true;
    hero.model.act('reach'); hero.model.express('smile', 2); sound.pick(); sound.bleat(1.25);
    sparks.burst(l.x, ground(l.x, l.d) + 0.8, l.d, 16, { colors: [l.ribbon.hex, '#ffffff', '#ffe08a'], speed: 1.8, up: 2.6 });
    say(l.ribbon.name + ' 리본 양이 따라와요. 같은 리본 그림의 가족을 찾으세요.');
  }
  function home(l, f) {
    l.state = 'home'; l.family = f; f.home = true; f.joy = 2.2; quiet = 0; const n = families.filter(o => o.home).length; chip(l).className = 'home';
    hopUp(l, 0.95, 0.6); f.people.forEach((p, i) => { p.jump = 0.0001 + i * 0.0002; }); greet(hero); hero.model.express('smile', 2.5); eye.shake = Math.max(eye.shake, 0.05);
    sound.home(n - 1); sound.bleat(1.4); if (navigator.vibrate && !reduced) try { navigator.vibrate(35); } catch (_) { /* 진동이 없는 기기 */ }
    sparks.burst(f.x, 1.5, f.d, 34, { colors: [f.ribbon.hex, '#ffffff', '#ffe08a'], speed: 2.8, up: 3.4, life: 1.2, size: 110 });
    if (n === 3) { families.forEach(o => { o.joy = 2.2; o.people.forEach((p, i) => { p.jump = p.jump || 0.0001 + i * 0.0002; }); }); kids.forEach((k, i) => setTimeout(() => hopUp(k, 0.6), i * 120)); } // 양 셋이 모두 돌아간 기쁨은 그 자리에서 나눈다
    say('양 ' + n + '마리가 가족에게 돌아갔어요.');
  }
  // 셋 다 돌아간 뒤에도 밤이 남아 있으면, 가장 먼저 돌아간 양이 또 놀러 나온다
  function wander() {
    const l = lambs.slice().sort((a, b) => a.joined - b.joined)[0], f = l.family;
    l.path = [[1.1, -5.7], [-1.0, -5.9], [2.3, -4.1], [-0.4, -3.6]].map(([x, d]) => ({ x, d })).sort((a, b) => dist(b, hero) - dist(a, hero))[Math.floor(Math.random() * 2)];
    f.home = false; f.shake = 1; l.family = null; l.state = 'dash'; l.way = 'wait'; l.joined = t; quiet = 0; hopUp(l, 0.8, 0.5); sound.bleat(1.5); say('양 한 마리가 또 놀러 나왔어요.');
  }
  const target = () => lambs.filter(l => l.state === 'follow').sort((a, b) => a.joined - b.joined)[0] || lambs.filter(l => l.state !== 'home').sort((a, b) => (a === trick ? -9 : 0) - (b === trick ? -9 : 0) || dist(a, hero) - dist(b, hero))[0];
  function beach(dt) {
    clock += dt; quiet += dt;
    for (const f of families) for (const l of lambs) if (l.state === 'follow' && !f.home && dist(f, hero) < 2.25) {
      if (l.ribbon === f.ribbon) home(l, f);
      else if (!f.shake && !lambs.some(o => o.state === 'follow' && o.ribbon === f.ribbon)) { f.shake = 1.5; sound.other(); hopUp(l, 0.2, 0.3); say('이 가족의 양이 아니에요. 리본 그림이 같은 가족을 찾아보세요.'); }
    }
    // 물가: 바다가 열리기 전에는 발만 적신다
    if (hero.d > 2.45 && hero.v > 0.2 && stuck <= 0) { stuck = 0.8; sound.splash(); hero.model.express('wonder', 1); sparks.burst(hero.x, 0.1, hero.d + 0.3, 14, { colors: ['#e9fbff', '#9fe3ee'], speed: 1.4, up: 2.2, life: 0.6, size: 60 }); }
    stuck -= dt;
    // 바람은 처음부터 분다. 물은 놀이와 상관없이 조금씩 물러난다.
    world.open = Math.max(world.open, 0.16 * S(6, NIGHT, clock)); world.wind.uniforms.uWind.value = 0.3 + 0.35 * S(4, NIGHT, clock); sound.wind(0.35 + 0.35 * S(4, NIGHT, clock));
    if (since > holdUntil) $('goal').hidden = true;
    world.sky.uniforms.uSpin.value = spin = clock / NIGHT * 0.5; // 놀이와 상관없이 별이 돌며 밤이 지나간다
    if (families.every(f => f.home && !f.joy) && clock < NIGHT - 7) wander();
    if (clock > NIGHT) dayBreaks();
    hint();
  }
  // 손짓 안내: 처음 1.2초 동안 움직이지 않으면 손가락 그림이 양 쪽으로 미는 모습을 보여 준다
  function hint() {
    const w = wish(), idle = !w.x && !w.y; hero.idle = idle ? hero.idle + 1 / 60 : 0;
    const show = phase === 'beach' && idle && !walkTo && (!stirred ? since > 1.2 : quiet > 7 && hero.idle > 0.8) || phase === 'cross' && idle && !cinema && since > 1.4 && hero.idle > (song.state === 'sing' || heave.state === 'gather' ? 4 : 1.6);
    if (show !== !$('hand').hidden) $('hand').hidden = !show;
    if (show) { const g = phase === 'cross' ? { x: center(hero.d + 6), d: hero.d + 6 } : goalOf(); $('hand').style.setProperty('--hx', clamp((g.x - hero.x) * 34, -80, 80) + 'px'); }
  }
  const goalOf = () => { const l = target(); return !l ? { x: 0, d: 3 } : l.state === 'follow' ? families.find(f => f.ribbon === l.ribbon) : l; };

  /* ------------------------------------------------------------------ 밤이 지나고 바다가 열린다 (출 14:21) */
  function dayBreaks() {
    setPhase('open'); startOpen = world.open; walkTo = null; $('stick').hidden = $('hand').hidden = $('goal').hidden = true; input.x = input.y = 0;
    // 따라오던 양은 아이와 함께 건너고, 나머지는 가족이 불러 스스로 돌아간다. 한 마리도 남지 않는다.
    for (const l of lambs) if (l.state === 'wait' || l.state === 'dash') { l.state = 'home'; l.family = families.find(f => f.ribbon === l.ribbon); l.family.home = true; chip(l).className = 'home'; }
    verse('모세가 손을 내밀자, 하나님이 밤새 강한 동쪽 바람을 불게 하셔서 바닷물이 물러갔다.', '출 14:21');
    kids.forEach(k => k.model.express('wonder', 5)); say('모세가 손을 내밀자, 하나님이 밤새 강한 동쪽 바람을 불게 하셔서 바닷물이 물러갔다. 출애굽기 14장 21절.');
    sound.wind(1); sound.rumble(1); if (navigator.vibrate && !reduced) try { navigator.vibrate([60, 90, 60, 90, 160]); } catch (_) { /* 진동이 없는 기기 */ }
  }
  function verse(text, ref) { const s = document.createElement('small'); s.textContent = ref; $('verse').replaceChildren(text, s); $('verse').hidden = false; }
  const OPEN = 6;
  function opening(dt) {
    const k = S(0.5, 4.9, since); world.open = startOpen + (1 - startOpen) * Math.pow(k, 0.85); spin = 0.5 + S(0, 5, since) * 1.5; world.sky.uniforms.uSpin.value = spin;
    world.dawn = 0.12 + 0.16 * S(1, 5, since); world.wind.uniforms.uWind.value = 0.6 + 0.4 * Math.sin(Math.PI * clamp(since / 5, 0, 1)); world.spray.uniforms.uBurst.value = Math.sin(Math.PI * k);
    eye.shake = reduced ? 0 : 0.10 * Math.sin(Math.PI * clamp(since / 4.8, 0, 1)); journey = clamp((since - 1.4) / 4, 0, 1);
    kids.forEach((a, i) => { const x = [0, -1.25, 1.25][a === hero ? 0 : a.follow < 0 ? 1 : 2]; follow(a, x, a === hero ? -3.4 : -4.1, dt, 3.4, 0.2); if (a.v < 0.4) a.yaw = turnTo(a.yaw, Math.PI, dt * 6); });
    if (since > 3.9) for (const f of families) f.walk = 1;
    if (since > OPEN) { setPhase('cross'); hero.idle = 0; sound.rumble(0.22); sound.wind(0.5); sound.rewindMusic(); sound.music(true); hopUp(hero, 0.35); world.wind.uniforms.uWind.value = 0.55; world.spray.uniforms.uBurst.value = 0; say('바다 가운데 길이 열렸어요. 앞으로 달려 건너세요.'); }
  }

  /* ------------------------------------------------------------------ 물벽 사이를 건넌다 (출 14:22) */
  function moment(id) {
    if (seen[id]) return; seen[id] = true; save.found[id] = true; keep();
    // 얼굴이 보이는 자리에서 찍는다. 화면은 다음 그림에서 바로 제자리로 돌아온다.
    const p = camera.position.clone(), q = camera.quaternion.clone(), y = ground(hero.x, hero.d), side = id === 'wall' ? Math.sign(hero.x - center(hero.d)) : id === 'wave' ? pal.side : id === 'song' ? world.fish.whale.side : 0;
    if (id === 'back') { const s = hero.x > center(hero.d) ? -1 : 1; camera.position.set(hero.x + s * 1.2, y + 1.5, -hero.d - 3.6); camera.lookAt(hero.x + s * 0.3, y + 2.3, -hero.d + 6); }
    else if (id === 'song') { const b = world.fish.whale, c = center(hero.d); camera.position.set(c - b.side * 2.3, y + 1.2, -hero.d + 3.4); camera.lookAt(c + b.side * 3.0, y + 2.3, -b.d + 1.4); }
    else if (id === 'push') { camera.position.set(hero.x + 1.5, y + 1.45, -hero.d - 3.7); camera.lookAt(hero.x + 0.05, y + 0.95, -hero.d); }
    else { camera.position.set(hero.x - side * 2.5, y + 1.5, -hero.d - 2.1); camera.lookAt(hero.x + side * 0.45, y + 1.05, -hero.d); }
    // 카메라와 아이 사이에 선 이는 이 한 장에서만 비켜 준다
    const reach = camera.position.distanceTo(hero.model.group.position) + 0.4, hidden = [...families.flatMap(f => f.people), ...mates(), ...lambs, ...(id === 'wave' ? [] : [pal])].filter(a => !(id === 'push' || id === 'song') || !kids.includes(a)).map(a => a.model.group).concat(heave.bodies || []).filter(g => g.visible && g.position.distanceTo(camera.position) < reach);
    hidden.forEach(g => { g.visible = false; }); if (cast) cast.flush(); world.crowd.clear = reach; world.crowd.update(0, t, 1, camera.position);
    album[id] = world.photo(200); hidden.forEach(g => { g.visible = true; }); camera.position.copy(p); camera.quaternion.copy(q);
    const img = new Image(); img.src = album[id]; img.alt = ''; $('pop').append(img); setTimeout(() => img.remove(), 2600); flash(); say('찰칵. ' + MOMENTS.find(m => m.id === id).name);
  }
  // 사진 둘이 잇달아 찍혀도 화면은 한 번만 옅게 반짝인다. 잇단 번쩍임은 어린이 눈에 해롭다.
  let flashed = -9;
  function flash() { const now = performance.now() / 1000; if (now - flashed < 1.5) return; flashed = now; sound.shutter(); if (reduced) return; $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); }
  let touched = 0;
  function crossing(dt) {
    const w = wish(), off = hero.x - center(hero.d), side = Math.sign(off), gap = half(hero.d) - Math.abs(off); touched -= dt;
    if (gap < 0.95 && hero.d > 9 && hero.d < 47 && hero.v > 0 && touched <= 0) {
      touched = 0.55; const y = ground(hero.x, hero.d) + 1.1; world.sea.touch(hero.d, y, side); world.fish.scare(hero.d, side); sound.splash(); hero.model.act('reach'); hero.model.express('wonder', 1.2);
      sparks.burst(hero.x + side * 0.45, y, hero.d, 18, { colors: ['#f0fdff', '#9ff0ee', '#ffffff'], speed: 1.7, up: 2.4, life: 0.8, size: 64 });
      if (!seen.wall) setTimeout(() => phase === 'cross' && moment('wall'), 260);
    }
    if (!pal.met && Math.hypot(hero.x - pal.x, hero.d - pal.d) < 2.5) { pal.met = true; greet(hero); hero.model.express('smile', 2); sound.found(1); hopUp(hero, 0.35); sparks.burst(pal.x, ground(pal.x, pal.d) + 1.6, pal.d, 14, { colors: ['#ff8fa3', '#ffffff', '#ffe08a'], speed: 1.3, up: 2.2 }); setTimeout(() => phase === 'cross' && moment('wave'), 420); }
    const reading = !seen.line || since < seen.line + 5; // 앞의 말씀(출 14:22)을 다 읽은 뒤에 돌아본다
    const busy = reading || song.state === 'sing' || song.state === 'play' || heave.busy && heave.busy(hero) || since - (seen.pushed || -9) < 2;
    backing = !busy && w.y < -0.45 && hero.d > 6 && hero.d < 50 ? backing + dt : Math.max(0, backing - dt * 2);
    if (backing > 0.55 && !seen.back && !cinema) { cinema = { from: t, len: 3.3 }; hero.model.express('wonder', 3); sound.found(2); seen.line = since; verse('앞서가던 구름 기둥이 뒤로 와서 이스라엘과 애굽 군대 사이에 섰다. 이스라엘 쪽은 밤에도 환했다.', '출 14:19–20'); say('앞서가던 구름 기둥이 뒤로 와서 이스라엘과 애굽 군대 사이에 섰다. 이스라엘 쪽은 밤에도 환했다. 출애굽기 14장 19절에서 20절.'); setTimeout(() => phase === 'cross' && moment('back'), 1900); }
    if (cinema && t > cinema.from + cinema.len) cinema = null;
    // 앞의 말씀을 다 읽을 틈을 주고, 물벽 사이에 들어서면 다음 말씀이 나온다
    if (!seen.line && since > 1.8 && !$('verse').hidden) $('verse').hidden = true;
    if (!seen.line && since > 2 && hero.d > 7) { seen.line = since; verse('이스라엘 백성은 마른 땅을 걸었다. 양쪽에는 물이 벽처럼 서 있었다.', '출 14:22'); say('이스라엘 백성은 마른 땅을 걸었다. 양쪽에는 물이 벽처럼 서 있었다. 출애굽기 14장 22절.'); }
    if (seen.line && since > seen.line + 5) $('verse').hidden = true;
    song.step(dt); heave.step(dt, w);
    world.dawn = Math.max(world.dawn, 0.28 + 0.27 * S(8, 54, hero.d));
    if (hero.d > 55.5) arrive();
    hint();
  }

  /* ------------------------------------------------------------------ 건너편: 해가 뜨고 사진 한 장 */
  function arrive() {
    setPhase('shore'); cinema = null; $('stick').hidden = $('hand').hidden = $('verse').hidden = true; walkTo = null; $('lambs').hidden = true; input.x = input.y = 0; world.pillar.position.x = 11; sound.arrive(); sound.rumble(0); sound.wind(0.12);
    kids.forEach(k => k.model.express('smile', 0)); hopUp(hero, 0.8, 0.6); save.friends[hero.id] = true; keep(); say('홍해를 건넜어요!');
    // 아직 뒤에 있는 가족도 함께 물가에 올라선다
    for (const f of families) f.d = Math.max(f.d, 50.5); for (const l of lambs) { l.state = 'pose'; l.d = Math.max(l.d, 51); l.x = clamp(l.x, -3, 3); }
    for (const k of mates()) k.d = Math.max(k.d, 52);
  }
  const POSE = 59;
  function shore(dt) {
    world.dawn = Math.max(world.dawn, 0.55 + 0.23 * S(0, 2.2, since)); // 해가 막 뜨려는 빛에서 멈춘다. 물이 돌아온 때는 날이 샐 무렵이다 (출 14:27)
    kids.forEach(a => { const x = a === hero ? 0 : a.follow * 1.1; if (follow(a, x, a === hero ? POSE : POSE - 0.35, dt, 5.6, 0.12)) a.yaw = turnTo(a.yaw, Math.PI, dt * 9); });
    lambs.forEach((l, i) => { if (follow(l, [-0.95, 0.05, 1.05][i], POSE + [0.95, 1.2, 0.9][i], dt, 6, 0.15)) l.yaw = turnTo(l.yaw, Math.PI + [0.4, 0.1, -0.4][i], dt * 7); });
    if (phase === 'shore' && since > 2.2 && !shore.wave) { shore.wave = true; kids.forEach((k, i) => { greet(k); setTimeout(() => hopUp(k, 0.55, 0.55), 160 + i * 110); }); lambs.forEach((l, i) => setTimeout(() => hopUp(l, 0.45), 260 + i * 120)); sparks.burst(0, ground(0, POSE) + 2.4, POSE, 60, { colors: ['#ffe08a', '#ffffff', '#ff9d7a', '#9ff0ee'], speed: 3.4, up: 3, life: 1.6, size: 80, g: 3 }); }
    if (phase === 'shore' && since > 2.75) { shore.wave = false; final = world.photo(520, 0.5, camera.aspect < 1 ? 0.47 : 0.5, 1); flash(); finish(); }
    if (phase === 'end' && Math.random() < dt * 0.5) { const a = pickOne([...kids, ...lambs]); hopUp(a, 0.35); if (a.name) greet(a); }
  }
  function finish() {
    setPhase('end'); $('photo').src = final;
    $('end').querySelector('.rw-found').replaceChildren(...MOMENTS.map(m => {
      const box = document.createElement('div'), got = !!save.found[m.id]; box.className = got ? 'got' : 'yet'; box.dataset.moment = m.id; box.setAttribute('role', 'img'); box.setAttribute('aria-label', m.name + (got ? ' 찍음' : ' 아직'));
      if (album[m.id]) box.style.backgroundImage = 'url(' + album[m.id] + ')'; else box.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true">' + m.icon + '</svg>'; return box;
    }));
    const at = FRIENDS.findIndex(f => f.id === hero.id), order = [1, 2, 0].map(n => FRIENDS[(at + n) % 3]), next = order.find(f => !save.friends[f.id]) || order[0];
    const face = next.id, b = $('again'); b.dataset.friend = face; b.querySelector('img').src = window.RedSeaFaces?.[face] || '../assets/char/nile-1213/' + face + '-avatar.webp'; b.querySelector('span').textContent = next.name + (face === 'choeon' ? '이랑' : '랑') + ' 한 번 더!';
    setTimeout(() => { if (phase === 'end') { $('end').hidden = false; $('end-title').focus({ preventScroll: true }); } }, reduced ? 100 : 750);
  }
  $('again').onclick = () => begin($('again').dataset.friend);
  $('pick').onclick = () => { if (phase === 'end') cover(); };

  /* ------------------------------------------------------------------ 백성의 가족과 인사하는 아이 */
  function familyStep(f, dt) {
    f.joy = Math.max(0, f.joy - dt); f.shake = Math.max(0, f.shake - dt); let v = 0;
    if (f.walk) { const far = f.d >= 57 - Math.abs(f.lane) * 0.4; v = far ? 0 : 2.15; f.d += v * dt; const w = Math.max(0.8, half(f.d) - 1.25), side = f.lane < 0 ? -1 : 1; f.x += ((f.d > 50 ? side * (f.lane === 0.15 ? 3.7 : 2.7) : center(f.d) + side * Math.min(w, 3.4)) - f.x) * Math.min(1, dt * 1.6); f.yaw = turnTo(f.yaw, far && phase !== 'cross' ? Math.PI : Math.PI, dt * 5); }
    else f.yaw = turnTo(f.yaw, f.home ? Math.PI : Math.atan2(hero.x - f.x, -(hero.d - f.d)) * 0.7, dt * 4);
    f.people.forEach((p, i) => {
      if (p.jump) { p.jump += dt / 0.55; if (p.jump >= 1) p.jump = f.joy > 0.7 ? 0.0001 : 0; } const up = p.jump ? 0.9 * p.jump * (1 - p.jump) * (i ? 1.5 : 0.8) : 0;
      const c = Math.cos(f.yaw), s = Math.sin(f.yaw), x = f.x + p.side * c + p.back * s, d = f.d + p.side * s - p.back * c; p.x = x; p.d = d;
      p.model.group.position.set(x, ground(x, d) + up, -d); p.model.group.rotation.y = f.yaw + (f.shake ? 0.4 * Math.sin(f.shake * 13) * Math.min(1, f.shake) : 0); p.model.update(dt, v);
    });
    // 양이 따라오는 동안 짝이 맞는 가족은 첫 양일 때, 그리고 오래 헤맬 때만 크게 부른다
    const mine = lambs.find(l => l.ribbon === f.ribbon), call = mine.state === 'follow' && phase === 'beach' && (families.every(o => !o.home) || quiet > 6), s = f.sign, on = !f.home && phase === 'beach';
    s.visible = on || f.joy > 1.3; f.ring.visible = on; const size = s.userData.size * (f.joy ? 1.25 : call ? 1.16 + 0.12 * Math.sin(t * 7) : 1) * (f.home ? S(1.3, 1.6, f.joy) : 1);
    s.scale.set(size, size * s.userData.tall, 1); s.position.set(f.x + 0.2 + (f.shake ? 0.16 * Math.sin(f.shake * 26) : 0), 2.75 + 0.07 * Math.sin(t * 2.2 + f.x) + (call ? 0.12 : 0), -f.d);
    f.ring.position.set(f.x + 0.2, ground(f.x, f.d) + 0.05, -f.d); f.ring.scale.setScalar(1.35 + (call ? 0.16 * Math.sin(t * 7) : 0)); f.ring.material.opacity = call ? 0.95 : 0.55;
  }
  function palStep(dt) {
    const g = pal.model.group, near = phase === 'cross' && Math.hypot(hero.x - pal.x, hero.d - pal.d) < 9; g.visible = phase !== 'beach' || world.open > 0.9;
    // 인사를 나눴거나 우리가 지나가면 이 아이도 건너편까지 걸어간다
    if (g.visible && (pal.met || hero.d > pal.d + 1.5 || phase === 'shore' || phase === 'end')) pal.wait -= dt; pal.v = pal.wait < 0 && pal.d < 58.4 ? 2.5 : 0; pal.d += pal.v * dt; if (pal.v) pal.x += (center(pal.d) + pal.side * (pal.d > 52 ? 3.6 : half(pal.d) - 1.5) - pal.x) * Math.min(1, dt * 1.4);
    g.position.set(pal.x, ground(pal.x, pal.d) + (near && !pal.met ? 0.16 * Math.abs(Math.sin(t * 6)) : 0), -pal.d); g.rotation.y = turnTo(g.rotation.y, pal.v ? Math.PI : near ? Math.atan2(hero.x - pal.x, -(hero.d - pal.d)) : -pal.side * 0.9, dt * 5); pal.model.update(dt, pal.v);
  }

  // 아이들은 둘레의 볼거리를 저마다 바라본다
  function gaze(k) {
    let g = null, up = 0;
    if (phase === 'beach') { const l = lambs.filter(o => o.state !== 'home').sort((a, b) => dist(a, k) - dist(b, k))[0]; if (l && dist(l, k) < 5) { g = l; up = 0.12; } else if (k !== hero && k.v < 0.4) { g = Math.sin(t * 0.35 + k.follow) > 0 ? hero : { x: 0, d: 14 }; } }
    else if (phase === 'open') { g = { x: k.x + (k.follow || 0) * 3, d: k.d + 9 }; up = -0.22; }
    else if (phase === 'cross') { const near = half(k.d) - Math.abs(k.x - center(k.d)); if (world.fish.whale && world.fish.whale.show > 0.3) { g = { x: center(world.fish.whale.d) + world.fish.whale.side * half(world.fish.whale.d), d: world.fish.whale.d }; up = -0.18; } else if (near < 2.3 && k.v > 0.5) { g = { x: k.x + Math.sign(k.x - center(k.d)) * 3, d: k.d + 2.2 }; up = -0.14; } }
    if (!g) { k.model.look(0, 0); return; }
    const want = Math.atan2(g.x - k.x, -(g.d - k.d)), off = Math.atan2(Math.sin(want - k.yaw), Math.cos(want - k.yaw)); k.model.look(Math.abs(off) > 2 ? 0 : off, up);
  }

  /* ------------------------------------------------------------------ 카메라 */
  const wantP = new T.Vector3(), wantT = new T.Vector3();
  function aimCamera() {
    const wide = camera.aspect > 1, y = ground(hero.x, hero.d); let fov = 36;
    if (phase === 'cover') { const sway = 0.25 * Math.sin(t * 0.4); wantP.set(sway, 1.55, 9 - (wide ? 5.6 : 5.9)); wantT.set(0, wide ? 1.05 : 1.35, 9); fov = 36; }
    else if (phase === 'beach') { // 아직 만나지 못한 양이 화면 뒤로 숨지 않을 만큼 물러선다
      const back = Math.max(6.4, ...lambs.filter(l => l.state === 'wait' || l.state === 'dash').map(l => hero.d - l.d + 4.2)); wantP.set(hero.x * 0.55, y + 3.9 + (back - 6.4) * 0.35, -hero.d + back); wantT.set(hero.x * 0.5, 0.75, -hero.d - 5.2); fov = 36; }
    else if (phase === 'open') { const k = S(0, 1.2, since) * (1 - S(4.7, OPEN, since)); wantP.set(0, 3 + 5 * k, 8.8 + 4.5 * k); wantT.set(0.3 * k, 0.8 - 0.6 * k, -4 - 13 * k); fov = 38 + 5 * k; }
    else if (phase === 'cross') { const c = center(hero.d + 3), run = clamp(hero.v / SPEED, 0, 1); wantP.set(hero.x * 0.7 + center(hero.d - 4) * 0.3, y + 2.2, -hero.d + 5); wantT.set(hero.x * 0.45 + c * 0.55, y + (wide ? 0.85 : 1.5), -hero.d - 6.5); fov = (wide ? 37 : 43) + 4 * run; if (cinema && cinema.whale) { const b = world.fish.whale; wantP.set(center(hero.d) - b.side * 1.9, y + 1.25, -hero.d + 4.6); wantT.set(center(hero.d + 3) + b.side * 2.9, y + 2.5, -hero.d - 3.2); fov = 45; } else if (cinema) { const s = hero.x > center(hero.d) ? -1 : 1; wantP.set(hero.x + s * 1.3, y + 1.35, -hero.d - 4.2); wantT.set(hero.x + s * 0.35, y + 3.3, -hero.d + 12); fov = 42; } }
    else { // 아이 둘레를 반 바퀴 돌아 얼굴 앞에 선다
      const k = phase === 'end' ? 1 : S(0.1, 1.9, since), a = Math.PI * k, d = hero.d + (POSE - hero.d) * k, f = ground(0, d), far = 5.2 - 0.5 * k, low = wide ? 1.0 : phase === 'end' ? 0.2 : 1.0;
      wantP.set(hero.x * (1 - k) - Math.sin(a) * far, f + 2.3 - 0.75 * k, -d + Math.cos(a) * far); wantT.set(hero.x * (1 - k), f + 1.3 + (low - 1.3) * k, -d); fov = 37;
    }
    return fov;
  }
  function snapCamera() { turn = null; eye.fov = aimCamera(); eye.p.copy(wantP); eye.to.copy(wantT); }
  // 앞뒤로 크게 돌아볼 때는 아이를 가운데 두고 1.2초 동안 둥글게 돈다. 보는 점을 곧장 옮기면 화면이 순식간에 뒤집혀 어지럽다.
  const TURN = 1.2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), yawOf = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
  function startTurn() {
    if (reduced) { snapCamera(); return; }
    const px = eye.p.x - hero.x, pz = eye.p.z + hero.d, a = Math.atan2(px, pz), to = Math.atan2(wantP.x - hero.x, wantP.z + hero.d), side = phase === 'cross' && hero.x > center(hero.d) ? -1 : 1;
    const way = dir => ((to - a) * dir % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), short = way(1) < way(-1) ? 1 : -1; let dir = short;
    if (Math.abs(way(1) - way(-1)) < 2.4) dir = Math.sin(a + way(1) / 2) * side > 0 ? 1 : -1; // 비슷하면 넓은 쪽으로 돈다
    turn = { s: 0, dir, a, r: Math.hypot(px, pz), y: eye.p.y, tx: eye.to.x - hero.x, ty: eye.to.y, tz: eye.to.z + hero.d };
  }
  function stepTurn(dt) {
    turn.s += dt; const k = S(0, TURN, turn.s), px = wantP.x - hero.x, pz = wantP.z + hero.d, to = Math.atan2(px, pz); let gap = wrap(to - turn.a); if (gap * turn.dir < 0 && Math.abs(gap) > 1) gap += 2 * Math.PI * turn.dir;
    const a = turn.a + gap * k, r = turn.r + (Math.hypot(px, pz) - turn.r) * k, spun = (x, z, b) => [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)];
    const [x0, z0] = spun(turn.tx, turn.tz, -turn.a), [x1, z1] = spun(wantT.x - hero.x, wantT.z + hero.d, -to), [x, z] = spun(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, a);
    eye.p.set(hero.x + Math.sin(a) * r, turn.y + (wantP.y - turn.y) * k, -hero.d + Math.cos(a) * r); eye.to.set(hero.x + x, turn.ty + (wantT.y - turn.ty) * k, -hero.d + z); if (turn.s >= TURN) turn = null;
  }
  let arc = 0;
  function moveCamera(dt) {
    const fov = aimCamera(), k = 1 - Math.exp(-dt * (phase === 'open' ? 3.6 : phase === 'shore' ? 7 : cinema ? 4.5 : phase === 'cross' ? 6 : 4.2));
    if (!turn && (phase === 'beach' || phase === 'cross') && Math.abs(wrap(yawOf(wantP, wantT) - yawOf(eye.p, eye.to))) > 0.45) startTurn();
    if (turn) stepTurn(dt); else { eye.p.lerp(wantP, k); eye.to.lerp(wantT, k); } eye.fov += (fov - eye.fov) * k; world.setFov(eye.fov);
    // 앞뒤로 도는 동안 아이를 뚫고 지나가지 않게 옆으로 비켜 돈다
    const near = Math.hypot(eye.p.x - hero.x, -eye.p.z - hero.d); arc += ((near < 3.4 && phase !== 'cover' ? 3.4 - near : 0) - arc) * Math.min(1, dt * 8);
    camera.position.copy(eye.p); camera.position.x += arc * 0.9 * (phase === 'cross' && hero.x > center(hero.d) ? -1 : 1);
    if (phase === 'cross' && eye.p.z < -6) { const d = -eye.p.z, w = half(d) - 0.7; camera.position.x = clamp(camera.position.x, center(d) - w, center(d) + w); } // 물벽 속으로 들어가지 않는다
    camera.position.y = Math.max(camera.position.y + arc * 0.35, ground(camera.position.x, -camera.position.z) + (phase === 'cross' && !cinema && !turn ? 1.9 : 0.5));
    if (eye.shake > 0.001) { camera.position.x += Math.sin(t * 43) * eye.shake * 0.5; camera.position.y += Math.sin(t * 57) * eye.shake * 0.5; if (phase !== 'open') eye.shake *= Math.exp(-dt * 6); }
    camera.lookAt(eye.to);
  }

  /* ------------------------------------------------------------------ 한 박자 */
  function tick(dt) {
    t += dt; since += dt; const w = moving() ? wish() : { x: 0, y: 0 };
    if (moving()) {
      const l = Math.hypot(w.x, w.y), v = SPEED * (phase === 'cross' ? 1.06 : 0.94); hero.sx = (hero.sx || 0) + (w.x * v - (hero.sx || 0)) * Math.min(1, dt * 13); hero.sd = (hero.sd || 0) + (w.y * v - (hero.sd || 0)) * Math.min(1, dt * 13);
      const post = phase === 'cross' && heave.busy && w.y > -0.4 && heave.busy(hero); if (post) follow(hero, post.x, post.d, dt, 3.6, 0.1); else go(hero, hero.sx, hero.sd, dt); if (l > 0.2) { hero.idle = 0; stirred = true; $('hand').hidden = true; }
      const last = trail[trail.length - 1]; if (!last || dist(last, hero) > 0.22) trail.push({ x: hero.x, d: hero.d }); if (trail.length > 60) trail.shift();
      step += hero.v * dt; if (step > 1.05) { step = 0; if (!hero.jump) { sound.step(phase === 'beach' && hero.d > 1); if (phase === 'cross') sparks.burst(hero.x, ground(hero.x, hero.d) + 0.05, hero.d, 2, { colors: ['#e3c79a'], speed: 0.6, up: 0.7, life: 0.4, size: 44, alpha: 0.55 }); } }
      for (const k of mates()) {
        const post = phase === 'cross' && heave.busy && heave.busy(k); if (post) { if (follow(k, post.x, post.d, dt, 5.4, 0.2)) k.yaw = turnTo(k.yaw, Math.PI, dt * 9); continue; }
        const fast = hero.v > 0.5, a = phase === 'cross' ? 1.12 : 1.15, tx = hero.x + k.follow * a, td = hero.d - (phase === 'cross' ? 0.35 : fast ? 1.35 : 1.0); const far = dist(k, { x: tx, d: td }); follow(k, tx, td, dt, far > 2 ? 6.4 : 5, 0.35);
        if (k.v < 0.4) k.yaw = turnTo(k.yaw, Math.atan2((goalOf()?.x ?? 0) - k.x, -(((phase === 'cross' ? hero.d + 9 : goalOf()?.d) ?? 3) - k.d)), dt * 4);
      }
    } else hero.sx = hero.sd = 0;
    if (phase === 'beach') beach(dt); else if (phase === 'open') opening(dt); else if (phase === 'cross') crossing(dt); else if (phase === 'shore' || phase === 'end') shore(dt);
    else if (phase === 'cover') { if (since % (cast ? 2.6 : 1.5) < dt && since > 1) { const k = kids[Math.floor(since / (cast ? 2.6 : 1.5)) % 3]; if (cast) { hold(k, false); stay(k, null); setTimeout(() => { if (phase === 'cover') { stay(k, 'pose'); hold(k, true); } }, 2100); } else hopUp(k, 0.3); greet(k); } }
    for (const l of lambs) {
      if (phase !== 'cover' && l.state !== 'pose') lambThink(l, dt); place(l, dt); l.model.update(dt, clamp(l.v / 2.2, 0, 1), l.v < 0.4 ? 1 : 0, 0);
      const show = phase === 'beach' && l.state !== 'home'; l.tag.visible = show; if (phase === 'cover') l.model.group.visible = false; l.ring.visible = phase === 'beach' && l.state === 'wait';
      l.tag.position.set(l.x, l.model.group.position.y + 1.28 + 0.05 * Math.sin(t * 4 + l.x), -l.d); if (l.ring.visible) { const k = l === target(); l.ring.position.set(l.x, ground(l.x, l.d) + 0.05, -l.d); l.ring.scale.setScalar(k ? 0.85 + 0.2 * Math.sin(t * 5.5) : 0.72); l.ring.material.opacity = k ? 0.95 : 0.4; }
      const squash = l.jump ? 1 + 0.1 * Math.sin(l.jump * Math.PI) : 1; l.model.group.scale.set(l.base / Math.sqrt(squash), l.base * squash, l.base / Math.sqrt(squash));
    }
    if (goalTimer > 0 && phase === 'cross') { const reading = !$('verse').hidden; if (!reading) goalTimer -= dt; $('goal').hidden = reading || goalTimer <= 0; } // 말씀을 읽는 동안에는 놀이 글을 겹쳐 띄우지 않는다
    families.forEach(f => familyStep(f, dt)); palStep(dt); song.draw(dt); heave.draw(dt);
    for (const k of kids) { place(k, dt); if (cast) gaze(k); k.model.update(dt, k.v, k.jump); }
    world.focus.x = hero.x; world.focus.d = phase === 'cover' ? -9 : hero.d + 2;
    world.crowd.update(dt, t, phase === 'cross' || phase === 'shore' || phase === 'end' ? 1 : journey, camera.position);
    const sh = world.shadows; sh.begin(); for (const k of kids) sh.put(k.x, k.d, 1, k.up); if (phase !== 'cover') for (const l of lambs) sh.put(l.x, l.d, 0.95, l.up); for (const f of families) for (const p of f.people) sh.put(p.x, p.d, 0.95); for (const p of world.crowd.people) sh.put(p.x, p.d, 0.9); if (pal.model.group.visible) sh.put(pal.x, pal.d, 0.8); sh.end();
    moveCamera(dt); const eyeD = -camera.position.z, close = (a, m) => phase !== 'cross' && phase !== 'shore' || Math.hypot(a.x - camera.position.x, a.d - eyeD) > m;
    for (const f of families) for (const p of f.people) p.model.group.visible = close(p, cinema ? 5 : 3.4); for (const k of mates()) k.model.group.visible = close(k, 1.9); for (const g of heave.bodies || []) g.visible = g.visible && close({ x: g.position.x, d: -g.position.z }, 3.2); for (const l of lambs) l.model.group.visible = phase !== 'cover' && close(l, 2.2);
    world.crowd.clear = phase === 'cross' || phase === 'shore' ? cinema ? 5 : 3.4 : 0; world.update(dt, hero.d);
  }
  let last = 0, frame = 0;
  function loop(now) {
    frame = requestAnimationFrame(loop); const raw = Math.min(0.2, (now - last) / 1000 || 0); last = now; if (paused) return;
    // 느린 기기에서도 걸음이 건너뛰지 않게 나누어 셈한다
    const n = Math.max(1, Math.ceil(raw / 0.05)); for (let i = 0; i < n; i++) tick(raw / n); world.render();
  }
  function soundFace() { $('sound').setAttribute('aria-pressed', String(!sound.on)); $('sound').setAttribute('aria-label', sound.on ? '소리 끄기' : '소리 켜기'); }
  $('sound').onclick = () => { sound.set(!sound.on); soundFace(); }; soundFace();
  addEventListener('resize', world.resize); new ResizeObserver(world.resize).observe(canvas);
  document.addEventListener('visibilitychange', () => { paused = document.hidden; sound.pause(paused); last = performance.now(); input.keys.clear(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); paused = true; }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  addEventListener('pagehide', e => { if (!e.persisted) { cancelAnimationFrame(frame); sound.dispose(); } });
  // 자동 점검이 읽는 창. 놀이를 바꾸는 손잡이는 없다.
  const spot = (x, d, up = 0) => { const r = canvas.getBoundingClientRect(), v = new T.Vector3(x, ground(x, d) + up, -d).project(camera); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; };
  window.RedSeaRun = { spot, peek: () => ({ phase, t: +t.toFixed(2), clock: +clock.toFixed(2), friend: hero.id, x: hero.x, d: hero.d, v: hero.v, open: world.open, dawn: world.dawn, hint: !$('hand').hidden, lambs: lambs.map(l => ({ ribbon: l.ribbon.id, state: l.state, x: l.x, d: l.d, way: l.way })), families: families.map(f => ({ ribbon: f.ribbon.id, x: f.x, d: f.d, home: f.home })), seen: Object.keys(seen), pal: { x: pal.x, d: pal.d }, song: { state: song.state, order: song.order, at: song.at, shells: song.shells.map(s => ({ x: s.x, d: s.d })) }, heave: { state: heave.state, x: heave.x, d: heave.d, got: heave.got || 0 }, folk: [pal.d, ...(heave.folk || []), ...families.map(f => f.d)], view: camera.getWorldDirection(new T.Vector3()).toArray(), cast: !!cast, shadows: world.shadowed, calls: world.renderer.info.render.calls, triangles: world.renderer.info.render.triangles }) };
  cover(); requestAnimationFrame(loop);
  }
  // 모델 파일을 먼저 읽는다. 3D를 못 쓰는 기기이거나 파일을 못 읽으면 곧바로 예전 모양으로 연다.
  let gl = null; try { gl = document.createElement('canvas').getContext('webgl'); } catch (_) { /* 없음 */ }
  const kit = window.BO3D.cast; if (gl) { const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
  (gl && kit ? kit.load('../../web3d/assets/') : Promise.resolve(null)).catch(error => { console.warn('새 모델을 읽지 못해 간단한 모양으로 엽니다.', error && error.message); return null; }).then(start);
})();
