(() => {
  'use strict';
  // 후반 원정에서 들어온 길: 수르 광야의 그늘 지도 하나만 걷고 마라의 물가(본편)로 돌아간다.
  // 그늘을 기다릴지 볕길로 곧장 갈지는 세 친구의 일이다. 본문의 사건은 본편에서 그대로 읽는다.
  const tour = location.hash === '#desert-campaign' && window.OnyouCampaign ? window.OnyouCampaign : null;
  if (!['#road', '#road-arrival', '#road-goshen'].includes(location.hash) && !tour) return;
  // 최종판 P5 (12-16): '#road-goshen'은 같은 원정에 3D 고센 마을을 붙인 입구다. 마을 → 수첩 모형(수레 퍼즐) → 마을 기록 → 장비.
  // '#road'는 예전처럼 지도만 연다. 저장(onyou.exodus.road.v1)은 둘이 같고, 마을 기록은 따로(onyou.goshen-village.v1) 둔다.
  const villageRoad = location.hash === '#road-goshen' && !tour && !!window.VillageShell;
  const desertIndex = roadMaps.findIndex((m) => m.id === 'desert');
  if (tour)
    roadMaps[desertIndex] = {
      ...roadMaps[desertIndex],
      ref: '출 15:22–23',
      task: '남은 물로 세 친구를 이끌어 마라의 물가에 닿아라.',
      hint: '볕에서 세 걸음마다 물이 한 모금 줄어든다. 차양에서는 짐 속의 물을 한 번씩 꺼내 물통을 채울 수 있다. 해가 움직이면 바위 그늘도 방향을 바꾼다. 그늘을 기다리면 걸음은 늦어지지만 물을 아낀다.',
      signs: { E: '마라의 물가' },
      story: '모세가 이스라엘을 이끌고 홍해를 떠나 수르 광야로 들어갔다. 사흘 동안 걸었지만 물을 찾지 못했고, 마라에 닿았지만 그곳의 물은 써서 마실 수 없었다.'
    };
  const root = document.getElementById('road');
  root.hidden = false;
  document.body.classList.add('on-road');
  root.innerHTML = `<div class="rd-shell"><header class="rd-top"><div class="rd-word"><span aria-hidden="true">✧</span> 구름을 따라</div><nav><button id="rd-help">조작과 단서</button><button id="rd-book">기록</button><button id="rd-menu" aria-label="원정 메뉴">☰</button></nav></header>
    <main class="rd-main"><div class="rd-heading"><div><p id="rd-place"></p><h1 id="rd-title"></h1><p id="rd-model" class="rd-model" hidden>탐험대 이야기 · 수첩 속 모형</p><button id="rd-village" class="rd-village" type="button" hidden>3D 마을 보기</button></div><div class="rd-marker" id="rd-progress"></div><button id="rd-campaign" class="rd-campaign" type="button" hidden>출애굽 이야기 계속하기</button></div>
    <div class="rd-frame"><canvas id="rd-world" tabindex="0" aria-label="탐험 지도. 방향키로 걷고 스페이스로 상호작용"></canvas>
    <button hidden id="rd-find">✧ 반짝임 살피기</button><button id="rd-zoom" aria-pressed="false" aria-label="지도 크기 바꾸기">⤢</button><div class="rd-env" id="rd-env"></div><div id="rd-toast" role="status"></div></div>
    <div class="rd-dashboard"><div class="rd-objective"><span id="rd-objective-label">지금 할 일</span><p id="rd-task"></p><div id="rd-inventory"></div></div>
    <div class="rd-controls"><div class="rd-pad" aria-label="걸을 방향"><button data-go="n" aria-label="북쪽으로 한 걸음">↗︎</button><button data-go="w" aria-label="서쪽으로 한 걸음">↖︎</button><button data-go="e" aria-label="동쪽으로 한 걸음">↘︎</button><button data-go="s" aria-label="남쪽으로 한 걸음">↙︎</button></div><div class="rd-actions"><button id="rd-act"></button><button id="rd-undo" aria-label="한 수 되돌리기">↶ 되돌리기</button></div></div></div>
    <footer class="rd-foot"><span>지면 터치로 이동 · 방향키 / WASD · Space</span></footer></main>
    <dialog id="rd-dialog"><div id="rd-dialog-body"></div></dialog></div>`;
  const $ = (id) => document.getElementById(id);
  const companion = window.OnyouCampaign?.selectedFriend();
  if (villageRoad && companion) {
    const label = root.querySelector('.rd-word');
    const face = document.createElement('img');
    face.alt = ''; face.className = 'rd-friend-face'; face.dataset.friend = companion.id;
    face.src = window.GoshenFriendFaces?.[companion.id] || 'assets/char/nile-1213/' + companion.id + '-avatar.webp';
    label.replaceChildren(face, document.createTextNode(companion.name + '의 수첩'));
  }
  root.querySelector('.rd-dashboard').after($('rd-toast'));
  const canvas = $('rd-world'),
    art = makeRoadArt(canvas, () => { dirty = true; }, companion?.id || 'hyu'),
    dialog = $('rd-dialog'),
    dialogBody = $('rd-dialog-body');
  const tourTier = tour ? tour.tier() : null;
  function campaignOpen() {
    if (!tour || tourTier === null || tour.tier() !== tourTier) return false;
    const road = tour.roadStatus(tourTier);
    return road.open && (road.done.sea === true || road.done.desert === true);
  }
  // 주소로 따로 찾아온 광야는 원정의 진행, 피로, 마라 출발 위치에 영향을 주지 않는다.
  const practiceDesert = tour && !campaignOpen();
  const key = tour ? tour.desertKey(tourTier === null ? 'x' : practiceDesert ? 'practice.' + tourTier : tourTier) : 'onyou.exodus.road.v1',
    dirs = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
  const blocked = '#^P~Br',
    stepMs = 175;
  // 고센 수레 퍼즐의 3단계 도움 (고센 설계 8절 P1, GPT 검토 반영). 길 계산은 kiln-hint.js, 화면 글은 kilnWords가 나이별로 고른다.
  // 도움과 막힘 표시는 저장하지 않는다. 점수·걸음 기록·최단 동선에도 손대지 않는다 (규칙서 3.3).
  const kilnMap = roadMaps.find((m) => m.id === 'kiln'),
    storySolver = window.KilnHint && kilnMap ? window.KilnHint.create(kilnMap, blocked) : null;
  let kilnSolver = storySolver, nightRound = null;
  let kilnHelp = null,
    kilnStuck = false,
    kilnRewind = false;
  function points(map) {
    const result = {};
    map.rows.forEach((row, y) =>
      Array.from(row).forEach((ch, x) => {
        if (ch === '@' || ch === '*' || map.signs[ch]) result[ch] = { x, y };
      })
    );
    return result;
  }
  function initial(i, gear) {
    const p = points(roadMaps[i]);
    return {
      ...p['@'],
      turn: 0,
      cart: p['*'] || null,
      loaded: false,
      delivered: false,
      water: gear === 'flask' ? 5 : 3,
      heat: 0,
      flags: {},
      used: {},
      notes: [],
      shots: [],
      sequence: []
    };
  }
  function fresh() {
    if (tour)
      return { v: 1, i: desertIndex, gear: null, entries: [], s: initial(desertIndex), finished: false, undo: [], sound: tour.sound() };
    return { v: 1, i: 0, gear: null, entries: [], s: initial(0), finished: false, undo: [], sound: false };
  }
  // 저장 보호 (최종판 P2, 12-16). 읽은 원문을 기억해 두고, 쓰기 전에 그대로인지 본다.
  // - 읽지 못한 저장(깨진 글, 다른 판의 모르는 모양)은 첫 저장 전에 원문을 따로 남긴다 (campaign.js keepUnreadable).
  //   남기지 못하면 원래 저장에 쓰지 않고 이 창에서만 이어 간다.
  // - 그 사이 다른 창이 같은 키에 새 기록을 썼으면 덮지 않는다 (뒤로 가기로 돌아온 화면처럼 알림을 놓친 경우).
  let storedRaw = null,
    unreadRaw = null;
  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(key);
      storedRaw = raw;
      // 분리하기 전에 연령 칸에 남은 직접 방문은 한 번 읽고 이후 연습만 별도 저장한다.
      const oldKey = practiceDesert && tourTier !== null ? tour.desertKey(tourTier) : null;
      const a = JSON.parse(raw ?? (oldKey && localStorage.getItem(oldKey)));
      if (
        a?.v === 1 &&
        roadMaps[a.i] &&
        (!tour || a.i === desertIndex) &&
        Number.isInteger(a.s?.x) &&
        Number.isInteger(a.s?.y) &&
        Array.isArray(a.entries) &&
        Array.isArray(a.undo) &&
        a.s.flags &&
        a.s.used
      ) {
        unreadRaw = null;
        return a;
      }
    } catch {}
    unreadRaw = raw;
    return fresh();
  }
  let game = load(),
    map,
    sites,
    s,
    route = [],
    plan = null,
    motion = null,
    zoom = false,
    bump = null,
    // 벽돌을 실은 순간 수레를 한 번만 밝게 두른다 (GPT 최종 품질 검증 P2-2, 0.18초). 동작 줄이기에서는 쓰지 않는다.
    loadGlow = null,
    msgUntil = 0,
    campTurn = null,
    lastPaint = 0,
    dirty = true,
    footprints = [],
    miss = null,
    watch = null,
    raf = 0,
    walking = null,
    manual = false,
    frogClock = 0,
    // 개구리 현장에서 셔터 박자를 놓친 횟수 (8~10세 '한 동작' 안내, frogFrameLead 참고). 저장하지 않는다.
    frogMisses = 0,
    // 고침 76 (12-18, 아이 흉내 83판): 광야에서 알림만 띄우는 '그늘 살피기'를 이 현장에서 누른 적이 있는지 (11세 이상 금빛 안내, showDesertPlan 참고). 저장하지 않는다.
    shadeAsked = false,
    prevTime = null,
    modalClose = null,
    musicKey = '',
    saveBroken = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const music = new Audio();
  if (window.OnyouCampaign?.sound() === false) game.sound = false;
  function mute() {
    game.sound = false;
    music.pause();
    beatAudio?.close().catch(() => {});
    beatAudio = null;
  }
  function toggleSound() {
    if (game.sound) mute();
    else game.sound = true;
    window.OnyouCampaign?.enter(null, { sound: game.sound });
    save();
    tune();
    menu();
  }
  addEventListener('onyou-soundchange', (e) => {
    if (e.detail !== false) return;
    mute();
    if (dialog.open && dialog.querySelector('[data-sound]')) menu();
  });
  music.loop = true;
  music.volume = 0.22;
  const tile = (x, y) => map.rows[y]?.[x] ?? '#',
    dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  function bind() {
    map = nightRound?.route.board || roadMaps[game.i];
    kilnSolver = nightRound?.route.solver || storySolver;
    sites = points(map);
    s = game.s;
    manual = reduced.matches;
    miss = null;
    // 현장을 바꾸거나 수레 동선 연습을 오가면 도움은 처음부터 (수레가 같은 자리여도).
    kilnHelp = null;
    footprints = [];
    frogClock = 0;
    shadeAsked = false;
    prevTime = null;
  }
  bind();
  function save() {
    if (nightRound) return; // 별도 모형에서는 원정 저장에 쓰지 않는다.
    try {
      const now = localStorage.getItem(key);
      if (now !== storedRaw) {
        window.OnyouCampaign?.warnStorage('stale');
        throw Error('다른 창의 기록 보존');
      }
      // 원문은 `<키>.unreadable` 칸에 (차 있으면 다음 칸, 세 칸까지). 남기지 못하면 원래 저장에 쓰지 않는다.
      if (unreadRaw !== null && !window.OnyouCampaign?.keepUnreadable(key, unreadRaw, 3)) throw Error('읽지 못한 기록 보존');
      const next = JSON.stringify(game);
      if (next !== now) localStorage.setItem(key, next);
      storedRaw = next;
      if (unreadRaw !== null) window.OnyouCampaign?.warnStorage('damaged');
      unreadRaw = null;
    } catch {
      saveBroken = true;
    }
    if (tour && !practiceDesert && s.wrap === undefined && campaignOpen())
      tour.roadNote('desert', '수르 광야 · 물 ' + Math.max(0, s.water) + '모금 · 그늘 기다림 ' + (s.waits || 0) + '번', tourTier);
  }
  function leaveTour(hash) {
    save();
    location.assign(tour.home(hash));
  }
  function toCampaign() {
    save();
    location.assign(window.OnyouCampaign.home('campaign'));
  }
  $('rd-campaign').onclick = toCampaign;
  function snapshot() {
    game.undo.push(structuredClone(s));
    if (game.undo.length > 32) game.undo.shift();
  }
  function stop() {
    if (watch && !watch.ticking) cancelWatch();
    if (route.length) dirty = true;
    route = [];
    clearInterval(walking);
    const wasPlanning = plan || (walking && map.id === 'desert');
    walking = null;
    plan = null;
    if (wasPlanning) refresh();
  }
  // quiet: 같은 글이 화면의 다른 줄에 이미 보일 때. 알림 칸은 글자를 투명하게 해 화면 읽기 도구에만 읽히게 한다 (민트 도움 글 겹침, 12-16).
  function say(text, ms = 3600, keepWhileWalking = false, quiet = false) {
    campTurn = map.id === 'years' && !keepWhileWalking ? s.turn : null;
    $('rd-toast').classList.toggle('rd-sr-only', quiet);
    $('rd-toast').textContent = text;
    msgUntil = performance.now() + ms;
    $('rd-toast').classList.add('up');
  }
  function newEl(type, text, cls) {
    const el = document.createElement(type);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function btn(text, fn, cls) {
    const b = newEl('button', text, cls);
    b.onclick = fn;
    return b;
  }
  function close() {
    if (dialog.open) dialog.close();
  }
  function panel(kicker, title, words, choices, after) {
    stop();
    dirty = true;
    if (!dialog.open) {
      dialog.showModal();
    }
    if (modalClose) modalClose();
    modalClose = null;
    dialogBody.replaceChildren(newEl('small', kicker), newEl('h2', title));
    if (words) dialogBody.append(newEl('p', words));
    const ops = newEl('div', undefined, 'rd-opts');
    for (const [label, fn, cls] of choices) {
      const button = btn(label, fn, cls);
      if (fn === toggleSound) button.dataset.sound = '';
      ops.append(button);
    }
    dialogBody.append(ops);
    if (after) after(dialogBody, ops);
    if (dialogBody.classList.contains('rd-result')) {
      const heading = dialogBody.querySelector('h2');
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      dialog.scrollTop = 0;
    } else (ops.querySelector('button:not(.rd-dim)') || dialogBody).focus();
  }
  dialog.addEventListener('close', () => {
    if (modalClose) modalClose();
    modalClose = null;
    prevTime = null;
    dirty = true;
    if (plan) focusRoad(goStep);
    else canvas.focus({ preventScroll: true });
  });
  function tune() {
    if (!game.sound || document.hidden) {
      music.pause();
      return;
    }
    const name = [
      'riverSound',
      'riverSound',
      'riverSound',
      'seaSound',
      'marchSound',
      'campSound',
      'marchSound'
    ][game.i];
    if (name !== musicKey) {
      musicKey = name;
      music.src = assets[name];
    }
    if (music.paused) music.play().catch(() => {});
  }
  function sunSide(turn = s.turn) {
    return Math.floor(turn / 4) % 2 ? 1 : -1;
  }
  function sunTurnsLeft() {
    return 4 - (s.turn % 4);
  }
  function cellShade(x, y, turn = s.turn) {
    if (tile(x, y) === ':' || ['X', 'Y'].includes(tile(x, y))) return true;
    const side = sunSide(turn);
    return ['^', 'P'].includes(tile(x + side, y)) && x + side >= 0 && x + side < map.rows[0].length;
  }
  function nextCellShade(x, y) {
    if (map.id !== 'desert' || !charCan(x, y) || tile(x, y) === ':') return false;
    const side = -sunSide();
    return ['^', 'P'].includes(tile(x + side, y)) && x + side >= 0 && x + side < map.rows[0].length;
  }
  function cloudUp() {
    return s.turn % 4 >= 2;
  }
  function campPhase(id) {
    if (id === 'Y' && !s.flags.X) return 'early';
    if (s.flags[id]) return 'passed';
    if (!s.flags[id+'rest']) return cloudUp() ? 'meet' : 'pitch';
    return cloudUp() ? 'leave' : 'wait';
  }
  // 처음 닿은 야영지(meet)에서는 구름이 떠 있어도 '떠오른다'고 쓰지 않는다. 구름이 머문 곳에 진을 친다 (출 40:36–37, 민 9:17).
  function cloudWords() {
    if (!cloudUp()) return '구름이 머문다';
    const camp = available('XY')[0];
    return camp && campPhase(camp) === 'meet' ? '구름이 아직 머물지 않았다' : '구름이 떠오른다';
  }
  const campActions = {
    early:'첫 진부터', passed:'떠난 자리', meet:'머물 때까지 기다리기',
    pitch:'진 치기', wait:'구름 기다리기', leave:'함께 출발'
  };
  function frogPositions() {
    if (map.id !== 'frogs') return [];
    return ['F', 'K'].map((id, i) => {
      const t = (frogClock / (i ? 1.36 : 1.65) + i * 0.43) % 2,
        leg = t % 1;
      const frac = Math.max(0, Math.min(1, (leg - 0.22) / 0.6)),
        dir = t < 1 ? 1 : -1,
        offset = dir === 1 ? frac : 1 - frac;
      return { id, late: frac > 0.5, x: sites[id].x + offset * 0.82, y: sites[id].y + 0.15, h: Math.sin(frac * Math.PI), dir };
    });
  }
  function cartPreview() {
    if (!s.cart || s.delivered || dist(s, s.cart) !== 1) return null;
    const x = 2 * s.cart.x - s.x, y = 2 * s.cart.y - s.y;
    return { x, y, blocked: !charCan(x, y) };
  }
  // 수레 퍼즐 도움 글: [8~10세, 11~13세 (나이를 고르지 않았을 때도), 14~19세]. Claude가 쓰고 따로 검증한다.
  // 자리 이름은 지도 표지(map.signs)에서 읽는다. 이름을 바꾸기로 하면 한 곳만 고친다 (설계 7절 9·19번, GPT 검토 2-6).
  function kilnWords(id) {
    const tier = window.OnyouCampaign?.tier?.(),
      band = tier === 0 ? 0 : tier === 2 ? 2 : 1,
      bench = map.signs.L,
      drop = map.signs.D,
      goal = s.loaded ? drop : bench;
    // 이름이 받침으로 끝나면 '이다' (예: 벽돌 마당이다), 아니면 '다' (말림터다).
    const isIt = (word) => {
      const code = word.charCodeAt(word.length - 1) - 0xac00;
      return word + (code >= 0 && code < 11172 && code % 28 ? '이다' : '다');
    };
    const words = {
      goalBench: [
        '빛나는 ' + bench + '까지 빈 수레를 밀자.',
        '먼저 빈 수레를 빛나는 ' + bench + '에 대자.',
        '첫 목적지는 빛나는 ' + isIt(bench) + '. 빈 수레를 그 칸까지 옮길 순서를 생각해 보자.'
      ],
      goalDrop: [
        '이제 빛나는 ' + drop + '까지 수레를 밀자.',
        '벽돌을 실은 수레의 목적지는 빛나는 ' + isIt(drop) + '.',
        '목적지는 빛나는 ' + isIt(drop) + '. 수레는 밀 수만 있으니 마지막에 어느 쪽에서 밀지부터 생각해 보자.'
      ],
      block: [
        '곧장 밀면 수레는 주황 테두리 칸 앞에서 멈춘다. 도움을 한 번 더 누르면 설 자리가 보인다.',
        '곧장 밀면 주황 테두리 칸에 막힌다. 옆으로 돌아갈 길을 찾아보자.',
        '목적지 쪽으로 곧장 밀면 주황 테두리 칸에 막힌다. 수레를 다른 줄로 옮길 방법을 찾아보자.'
      ],
      clear: [
        '체크 표시 칸에는 수레를 막는 것이 없다. 도움을 한 번 더 누르면 설 자리가 보인다.',
        '목적지 쪽으로 곧장 미는 길은 비어 있다.',
        '곧장 미는 길에 장애물은 없다. 어느 쪽에 서야 그 방향으로 밀 수 있을지 보자.'
      ],
      standHere: [
        '지금 선 자리가 맞다. ‘수레 밀기’를 누르자.',
        '지금 자리에서 수레 쪽으로 밀면 된다.',
        '지금 선 칸이 다음에 밀 자리다. 수레 쪽으로 밀어 보자.'
      ],
      standThere: [
        '민트색 고리가 있는 칸으로 걸어가서 수레 쪽으로 밀자.',
        '고리가 있는 칸에 서서 수레를 밀자.',
        '다음에 설 자리는 고리 칸이다. 거기서 수레 쪽으로 밀어 보자.'
      ],
      benchHere: [
        '수레가 ' + bench + '에 닿았다. 빛나는 ‘흙 다지기’ 단추를 누르자.',
        '수레가 ' + bench + '에 닿았다. 흙 다지기를 눌러 벽돌을 싣자.',
        '수레가 ' + bench + '에 닿았다. 이제 흙을 다져 벽돌을 실을 차례다.'
      ],
      benchAway: [
        '빈 수레는 ' + bench + '에 있다. 수레 바로 옆 칸에 서서 ‘흙 다지기’를 누르자.',
        '빈 수레가 ' + bench + '에 있다. 곁으로 가서 흙을 다지자.',
        '빈 수레는 이미 ' + bench + '에 있다. 곁에 서야 흙을 다질 수 있다.'
      ],
      benchThere: [
        '민트색 고리 칸으로 가서 ‘흙 다지기’를 누르자.',
        bench + ' 곁의 고리 칸으로 가서 흙을 다지자.',
        bench + ' 곁의 고리 칸에 서면 흙을 다질 수 있다.'
      ],
      stuck: [
        '이 자리에서는 수레가 ' + goal + '에 갈 수 없다. ↶ 되돌리기를 눌러 보자.',
        '이제 수레를 ' + goal + '까지 옮길 수 없다. 한 수 되돌려 보자.',
        '수레가 더는 ' + goal + '에 닿을 수 없는 자리에 들어갔다. 되돌려서 미는 순서를 바꿔 보자.'
      ],
      rewind: [
        '↶ 되돌리기를 눌러 수레가 막히기 전으로 돌아가자.',
        '↶ 되돌리기로 수레가 막히기 전으로 돌아가자.',
        '↶ 되돌리기로 수레가 막히기 전의 자리까지 돌아가자.'
      ],
      still: [
        '아직 수레가 막힌 자리다. ↶ 되돌리기를 한 번 더 누르자.',
        '아직 막힌 자리다. 한 번 더 되돌리자.',
        '아직 수레가 막힌 자리다. 막히기 전까지 더 되돌리자.'
      ],
      free: [
        '이제 다시 수레가 ' + goal + '에 갈 수 있다.',
        '다시 ' + goal + '까지 옮길 수 있는 자리로 돌아왔다.',
        '수레가 다시 ' + goal + '에 닿을 수 있는 자리로 돌아왔다.'
      ],
      restart: [
        '되돌려도 수레가 막히기 전으로 못 간다. 메뉴 ☰의 ‘이 현장 다시 시작’을 누르자.',
        '되돌려도 막히기 전으로 못 돌아간다. 메뉴 ☰에서 ‘이 현장 다시 시작’을 고르자.',
        '되돌리기로는 막히기 전으로 돌아갈 수 없다. 메뉴 ☰에서 ‘이 현장 다시 시작’을 고르자.'
      ]
    }[id];
    return words[band];
  }
  // 수첩 장외 도전. 본편의 수레·흙·장비는 그대로 보관하고, 미리 짐을 실은 별도 모형으로 논다.
  const nightBoards = [
    {title:'종려나무 뜰', light:'amber',
      rows:['P..##..P','..L.....','...#..D.','..@*....','.#......','....:..#','P.....##']},
    {title:'물길 사이', light:'blue',
      rows:['~~~..L..','~~.P..D.','~.......','~..*.~..','.@#..~~.','..P...~~','##...P~~']},
    {title:'달빛 골목', light:'dusk',
      rows:['.L...P...','.......#.','.....#..P','..@*..#..','.#..#....','....#..D.','P......P.','.....#...']}
  ];
  const nightCache = new Map();
  function nightBoard(index) {
    if (nightCache.has(index)) return nightCache.get(index);
    const board = {...kilnMap, ...nightBoards[index], nightRun:true};
    const at = points(board);
    const start = {...initial(0), ...at['@'], cart:at['*'], loaded:true};
    const solver = window.KilnHint.create(board, blocked);
    const par = solver.solve(start).length;
    const route = {index, board, start, solver, par};
    nightCache.set(index, route);
    return route;
  }
  function lampCount(route, steps) {
    return steps == null ? 0 : steps <= route.par ? 3 : steps <= route.par + 4 ? 2 : 1;
  }
  // 현재 연령 칸의 완주 걸음 수만 보관한다. 알 수 없는 기존 값은 덮어쓰지 않는다.
  const nightScores = new Map();
  function nightBest(route, steps) {
    const id = 'onyou.goshen.lights.v1.' + (window.OnyouCampaign?.tier?.() ?? 'x') + '.' + route.index;
    let best = nightScores.get(id);
    if (steps != null) best = Math.min(best ?? steps, steps);
    try {
      const raw = localStorage.getItem(id);
      if (raw != null) {
        const old = Number(raw);
        if (!Number.isSafeInteger(old) || String(old) !== raw || old < route.par) throw Error();
        best = Math.min(best ?? old, old);
      }
      if (steps != null && String(best) !== raw) localStorage.setItem(id, String(best));
    } catch { if (steps != null) nightRound.temporary = true; }
    nightScores.set(id, best);
    return best;
  }
  function lamps(count, total = 3) {
    const strip = newEl('span', undefined, 'rd-lamps');
    strip.setAttribute('aria-hidden','true');
    for (let i=0; i<total; i++) {
      const lamp = newEl('span');
      if (i < count) lamp.className = 'lit';
      lamp.innerHTML = '<svg viewBox="0 0 24 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><circle cx="12" cy="5" r="3"/><path fill="#203135" d="M3 12 12 6l9 6-2 13 2 3H3l2-3Z"/><path d="M4 13h16M5 24h14"/><path stroke="none" fill="currentColor" d="M8 20c0-2 3-3 4-6 2 2 4 4 4 6a4 4 0 0 1-8 0"/></svg>';
      strip.append(lamp);
    }
    return strip;
  }
  function lanternMenu() {
    if (map.id !== 'kiln' || !kilnSolver) return;
    const routes = nightBoards.map((_,i)=>nightBoard(i));
    const scores = routes.map(route=>nightBest(route));
    const total = routes.reduce((n,route,i)=>n+lampCount(route,scores[i]),0);
    const choices = [[nightRound ? '도전 계속하기' : '수첩으로', close, 'minor']];
    if (nightRound) choices.push(['도전 끝내기', leaveNight, 'minor']);
    panel('수첩 속 모형 · 선택 놀이', total === 9 ? '등불 9개를 다 켰어요!' : '등불 도전 · '+total+' / 9',
      '말림터에 도착하면 등불 하나! 목표보다 1~4걸음 더 걸으면 둘, 딱 맞추면 셋이에요.',
      choices, (box,ops)=>{
        const shelf = newEl('div',undefined,'rd-night-shelf');
        for (const route of routes) {
          const {index,board,par,start} = route;
          const button = btn('',()=>startNight(index),'rd-night-card');
          button.dataset.night = String(index);
          const count = lampCount(route, scores[index]);
          const note = '목표 '+par+'걸음'+(scores[index] ? ' · 최고 '+scores[index] : '');
          const caption = newEl('span');
          caption.append(newEl('strong',(index+1)+'. '+board.title), newEl('span',note));
          button.setAttribute('aria-label',board.title+' 시작. '+note+' · 등불 '+count+'개');
          const preview = newEl('canvas');
          preview.setAttribute('aria-hidden','true');
          button.replaceChildren(preview,caption,lamps(count));
          shelf.append(button);
        }
        ops.prepend(shelf);
        // 본판과 똑같은 모형을 축소해 보여 준다. 배경 그림이나 인물을 새로 불러오지 않는다.
        shelf.querySelectorAll('canvas').forEach((preview,i)=>{
          const {board,start}=routes[i];
          makeRoadArt(preview).draw(board,start,{overview:true, miniature:true, paused:true, points:points(board),
            shade:()=>false, route:[]},0);
        });
        shelf.append(newEl('span', '도전은 완주 기록만 남아요. 새로 열면 본편으로 돌아가요.', 'rd-night-note'));
        dialog.scrollTop = 0;
      });
  }
  function switchNightView() {
    close();
    stop();
    motion = bump = loadGlow = null;
    kilnAheadMemo.clear();
    $('rd-zoom').setAttribute('aria-pressed',String(zoom));
    $('rd-kiln-route')?.remove();
    bind();
    refresh();
    canvas.focus({preventScroll:true});
  }
  function startNight(index) {
    const route = nightBoard(index);
    const original = nightRound?.original || {game,zoom};
    nightRound = {route, original};
    game = {...fresh(), practice:true, s:structuredClone(route.start), sound:game.sound};
    zoom = false;
    switchNightView();
    say(route.board.title+' · '+route.par+'걸음에 도착하면 등불이 세 개 켜져요.');
  }
  function leaveNight() {
    if (!nightRound) return;
    const sound = game.sound;
    ({ game, zoom } = nightRound.original);
    game.sound = sound;
    nightRound = null;
    switchNightView();
    say('수첩으로 돌아왔어요. 아까 걷던 곳에서 이어 가요.');
  }
  function lightFinish() {
    const {route} = nightRound;
    const count = lampCount(route,s.steps);
    const best = nightBest(route,s.steps);
    nightRound.lit = count;
    nightRound.arrival = performance.now();
    nightRound.best = best;
    tone(488,732,.22);
    say('말림터 도착! 등불 '+count+'개가 켜졌어요. '+(nightRound.temporary ? '기록은 이 창에서만 남아요.' : '내 기록 '+best+'걸음.'),5600);
  }
  function lightResult() {
    const {route, lit, best, temporary} = nightRound;
    const left = s.steps - route.par;
    const choices = [];
    if (route.index+1 < nightBoards.length) choices.push(['다음 길로',()=>startNight(route.index+1)]);
    choices.push(['한 번 더',()=>startNight(route.index),'minor'],['세 길 보기',lanternMenu,'minor'],['도전 끝내기',leaveNight,'minor']);
    panel(route.board.title+' · '+s.steps+'걸음 · 내 기록 '+best+'걸음',
      left ? '등불 '+lit+'개를 켰어요!' : '가장 짧은 길을 찾았어요!',
      (left ? '다음엔 '+left+'걸음을 줄여 보세요.' : '세 등불이 모두 빛나요.') + (temporary ? ' 기록은 이 창에서만 남아요.' : ''),
      choices, (box,ops)=>{
        const win = lamps(lit);
        win.classList.add('rd-lamp-win');
        box.insertBefore(win,box.querySelector('h2'));
      });
  }
  function kilnKey() {
    return map.id === 'kiln' && s.cart ? [s.cart.x, s.cart.y, s.loaded ? 1 : 0].join(',') : '';
  }
  // 도움 단추, 막힘 판정, 단추 강조. refresh()가 지금 할 일을 쓰기 전에 부른다.
  // 수첩에 실제 발자국을 찍는다. 예전 저장에 걸음이 빠져 있으면 길을 짐작해서 그리지 않는다.
  function showKilnRoute() {
    const card = $('rd-kiln-route');
    if (map.id !== 'kiln' || !s.delivered || game.finished || s.wrap !== undefined) {
      card?.remove();
      return;
    }
    if (card) return;
    const stamp = newEl('div', undefined, 'rd-kiln-route');
    stamp.id = 'rd-kiln-route';
    const caption = newEl('div');
    const best = game.bestKiln?.steps;
    caption.append(newEl('strong', nightRound ? '등불 '+nightRound.lit+'개!' : game.practice && best === s.steps ? '내 최단 기록!' : '말림터 도착!'));
    if (Number.isInteger(s.steps) && Number.isInteger(s.pushes))
      caption.append(newEl('span', s.steps + '걸음 · ' + s.pushes + '번 밀기'));
    const start = sites['@'];
    if (start && s.steps > 0 && Array.isArray(s.trail) && s.trail.length === s.steps &&
        s.trail.every(p => Array.isArray(p) && Number.isInteger(p[0]) && Number.isInteger(p[1]))) {
      // 지도와 같은 방향으로 기울인 길. 하늘색 출발점부터 마지막 걸음까지 순서대로 잇는다.
      const path = [[start.x, start.y], ...s.trail].map(([x,y]) => [x-y, (x+y)*0.65]);
      const xs = path.map(p => p[0]), ys = path.map(p => p[1]);
      const left = Math.min(...xs), top = Math.min(...ys);
      const w = Math.max(...xs) - left, h = Math.max(...ys) - top;
      const scale = 34 / Math.max(w, h, 1);
      const points = path.map(([x,y]) => [24 + (x-left-w/2)*scale, 24 + (y-top-h/2)*scale]);
      function svg(tag, attrs) {
        const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
        return el;
      }
      const maplet = svg('svg', {viewBox:'0 0 48 48', role:'img', 'aria-label':'내가 걸어온 길'});
      const line = svg('polyline', {points:points.join(' '), fill:'none', stroke:'#ffdf9d',
        'stroke-width':3, 'stroke-linejoin':'round', pathLength:1});
      maplet.append(line, svg('circle', {cx:points[0][0], cy:points[0][1], r:4, fill:'#8be2d7'}),
        svg('circle', {cx:points.at(-1)[0], cy:points.at(-1)[1], r:4, fill:'#efa855', stroke:'#ffefba','stroke-width':2}));
      stamp.append(maplet);
    }
    stamp.append(caption);
    if (nightRound) stamp.append(lamps(nightRound.lit));
    $('rd-env').after(stamp);
  }
  function kilnRefresh() {
    showKilnRoute();
    nightButton.hidden = !!nightRound || map.id !== 'kiln' || !kilnSolver || game.finished || s.wrap !== undefined;
    root.classList.toggle('rd-night-play', !!nightRound);
    $('rd-book').textContent = nightRound ? '도전 지도' : '기록';
    if (nightRound) {
      $('rd-place').textContent = '고센 · 등불 도전';
      $('rd-progress').textContent = (nightRound.route.index+1)+' / '+nightBoards.length;
    }
    const on = map.id === 'kiln' && !!kilnSolver && !!s.cart && !game.finished && !s.delivered && s.wrap === undefined;
    // 밀기·흙 다지기·되돌리기·다시 시작으로 수레가 바뀌면 도움은 1단계부터 다시. 걷기와 막힌 밀기는 단계를 그대로 둔다 (GPT 검토 1-5).
    if (kilnHelp && (!on || kilnHelp.key !== kilnKey())) kilnHelp = null;
    // 걷기만으로는 답이 바뀌지 않으므로 이 판정은 기억해 둔 값을 주로 쓴다. 저장을 다시 열 때도 여기서 확인한다 (GPT 검토 3-3).
    kilnStuck = on && !kilnSolver.solvable(s);
    kilnRewind = kilnStuck && game.undo.some((u) => u?.cart && !u.delivered && kilnSolver.solvable(u));
    $('rd-model').hidden = map.id !== 'kiln';
    $('rd-village').hidden = !villageOpenable();
    hintButton.hidden = !on;
    const level = kilnHelp ? kilnHelp.level : 0;
    hintButton.textContent = '도움 ' + '●'.repeat(level) + '○'.repeat(3 - level);
    hintButton.setAttribute('aria-description', '누를 때마다 목적지, 막는 칸, 다음에 설 자리를 하나씩 더 보여 준다. 지금 ' + level + '단계.');
    $('rd-undo').classList.toggle('rd-hint-undo', kilnRewind);
    $('rd-menu').classList.toggle('rd-hint-menu', kilnStuck && !kilnRewind);
    $('rd-act').classList.toggle('rd-hint-act', on && !!kilnHelp && !s.loaded && near('L') && dist(s.cart, sites.L) === 0);
    // 자동 시험과 화면 읽기 도구가 지금 보이는 도움을 읽을 수 있게 남긴다 (그림에는 영향 없음).
    hintButton.dataset.level = String(level);
    hintButton.dataset.view = on ? JSON.stringify(kilnView()) : '';
  }
  // 도움 단추: 누를 때마다 1→2→3단계, 그 뒤로는 3단계에 머문다. 점수와 기록은 바꾸지 않는다.
  function kilnHintStep() {
    if (hintButton.hidden || dialog.open) return;
    stop();
    const key = kilnKey(),
      same = kilnHelp && kilnHelp.key === key ? kilnHelp : null;
    const advice = kilnSolver.advise(s, same?.advice.stand || undefined);
    kilnHelp = { key, level: Math.min(3, (same ? same.level : 0) + 1), advice, since: performance.now() };
    refresh();
    // 막히지 않았으면 같은 글이 '지금 할 일' 아랫줄에 남으므로 알림은 화면에 다시 띄우지 않는다.
    say(kilnHintLine(), 6500, true, !kilnStuck && !saveBroken && $('rd-inventory').classList.contains('rd-hint-line'));
  }
  function kilnHintLine() {
    const a = kilnHelp.advice,
      level = kilnHelp.level;
    if (kilnStuck || !a.solvable) return kilnWords(kilnRewind ? 'rewind' : 'restart');
    if (a.stand?.load) return near('L') ? kilnWords('benchHere') : kilnWords(level < 3 ? 'benchAway' : 'benchThere');
    if (level === 1) return kilnWords(s.loaded ? 'goalDrop' : 'goalBench');
    if (level === 2) return kilnWords(a.block ? 'block' : 'clear');
    return kilnWords(s.x === a.stand.x && s.y === a.stand.y ? 'standHere' : 'standThere');
  }
  // 그림에 넘길 도움 표식. 막힌 동안에는 단계와 상관없이 수레만 가리킨다 (GPT 검토 3-3).
  function kilnView() {
    if (map.id !== 'kiln' || hintButton.hidden) return null;
    if (kilnStuck) return { stuck: true, cart: { ...s.cart } };
    if (!kilnHelp) return null;
    const a = kilnHelp.advice,
      level = kilnHelp.level,
      bench = !!a.stand?.load;
    return {
      level,
      since: kilnHelp.since,
      goal: a.goal,
      block: level >= 2 && !bench ? a.block : null,
      lane: level >= 2 && !bench && !a.block ? a.lane : [],
      // 흙 다지기 차례에 곁에 서 있으면 발밑 고리와 동작 단추로 알려 준다. 멀면 3단계에서 곁의 칸 하나만 (GPT 검토 1-2).
      stand: level >= 3 || (bench && near('L')) ? a.stand : null,
      cart: { ...s.cart }
    };
  }
  // 수레 미리보기가 도움 표식과 같은 칸을 가리키면 도움 표식만 남긴다 (GPT 검토 2-4). 막힌 동안에는 수레 표식만 남긴다 (3-3).
  function kilnPreviewHidden() {
    if (map.id === 'kiln' && kilnStuck) return true;
    // 빈 수레가 작업대 칸에 있고 곁에 서 있으면 동작 단추가 '흙 다지기'다. 이때는 밀기 화살표를 그리지 않아 다음 할 일을 하나로 읽게 한다.
    // 그림만 바꾼다. 걷기·밀기·판정은 그대로다 (GPT 고센 B 우선순위 5번, 12-16).
    if (map.id === 'kiln' && !s.delivered && !s.loaded && near('L') && dist(s.cart, sites.L) === 0) return true;
    const view = kilnHelp && kilnView(),
      p = view && !view.stuck && cartPreview();
    if (!p) return false;
    return [view.block, view.stand].some((c) => c && c.x === p.x && c.y === p.y);
  }
  // 아이 흉내 50판 (12-17), 고센 수레 퍼즐 8~10세: 도움을 따라 한 번 민 뒤에도 '수레 밀기'가 늘 금빛이라 아이(봇)는 같은 쪽으로 거듭 밀어
  // 수레를 판 끝까지 보냈다. 빛나는 되돌리기 → 도움 → 반대쪽 끝을 오가며 280초 동안 21번 맴돌았다.
  // 8~10세는 지금 미는 수가 가장 짧은 풀이 위에 있을 때만 '수레 밀기'를 금빛으로 둔다. 아니면 (막힌 밀기·멀어지는 밀기·알림만 띄우는
  // '주변 살피기') 동작 단추를 보통 색으로 두고 금빛을 '도움'으로 옮긴다. 도움 3단계로 설 자리 고리가 보이면 도움도 보통 색이고,
  // 못 푸는 자리에서는 민트로 빛나는 되돌리기만 남긴다. 색만 바꾸고 글·동작·판정, 11~13세·14~19세는 그대로다.
  const kilnAheadMemo = new Map();
  function kilnPushAhead() {
    if (!kilnSolver || !s.cart || dist(s, s.cart) !== 1) return false;
    const k = [s.x, s.y, s.cart.x, s.cart.y, s.loaded ? 1 : 0].join(',');
    if (kilnAheadMemo.has(k)) return kilnAheadMemo.get(k);
    const dx = s.cart.x - s.x,
      dy = s.cart.y - s.y,
      to = { x: s.cart.x + dx, y: s.cart.y + dy };
    let ahead = false;
    if (charCan(to.x, to.y)) {
      const now = kilnSolver.solve({ x: s.x, y: s.y, cart: { ...s.cart }, loaded: !!s.loaded }),
        next = kilnSolver.solve({ x: s.cart.x, y: s.cart.y, cart: to, loaded: !!s.loaded });
      ahead = !!now && !!next && next.length + 1 === now.length;
    }
    if (kilnAheadMemo.size > 400) kilnAheadMemo.clear();
    kilnAheadMemo.set(k, ahead);
    return ahead;
  }
  function kilnYoungLead() {
    if (map.id !== 'kiln' || hintButton.hidden || game.finished || s.delivered || !s.cart || window.OnyouCampaign?.tier?.() !== 0) return false;
    const label = active();
    return label === '수레 밀기' ? !kilnPushAhead() : label === '주변 살피기' || label === '수레로 가기';
  }
  // 아이 흉내 50판 (12-17), 원정 일곱 현장 8~10세: 수레 퍼즐 다음 현장 '누이가 보던 강둑'에서 금빛 '시야 살피기'는 알림만 띄워
  // 아이(봇)가 이 단추만 거듭 누르다 77초에 멈췄다. 수레 퍼즐 도움 3단계의 설 자리 고리도 판 위에만 있어 어느 쪽 단추로 걸을지 몰랐다.
  // 8~10세에서 지금 할 일이 '걸어가기'일 때만 (강둑·고갯마루에서 아직 기록하지 않은 자리가 손에 닿지 않을 때, 수레 퍼즐 도움 3단계 고리가
  // 떨어져 있을 때) 동작 단추를 보통 색으로 두고, 그 자리로 가는 가장 짧은 길의 첫 방향 단추 하나만 금빛으로 둔다.
  // 색만 바꾸고 글·동작·판정, 11~13세·14~19세는 그대로다. 걷는 길은 수레 칸을 피한다 (밟으면 수레를 민다).
  function youngGoals(kilnLead) {
    if (game.finished || s.wrap !== undefined || s.water < 0 || window.OnyouCampaign?.tier?.() !== 0) return [];
    if (map.id === 'kiln') {
      const stand = kilnLead && !kilnStuck && kilnHelp && kilnHelp.level >= 3 ? kilnHelp.advice.stand : null;
      return stand && dist(s, stand) > 0 ? [stand] : [];
    }
    // 홍해에서 '발자국 살피기'로 찍힌 자국이 남아 있으면 다음 자국 쪽 (밟을 자국이 없으면 다시 '발자국 살피기'가 금빛).
    if (map.id === 'sea') {
      const prints = active() === '발자국 살피기' ? RoadTraces.follow(s, pathTo, sites) : [];
      return prints.length ? [prints[0]] : [];
    }
    // 아직 기록하지 않은 자리와 기록할 수 있는 거리: 강둑은 1칸 (관찰 렌즈가 있으면 2칸), 금고리·산 위는 1칸, 고갯마루는 그 칸 위.
    // 개구리는 강가·부엌 곁을 오가므로 뛰는 내내 셔터 거리 안에 들고, 이미 찍은 곳의 개구리는 거리 밖인 칸까지 (frogPositions·takePhoto와 같은 값).
    // 행군 지도는 첫 야영지 → 둘째 야영지 → 경계 차례로 하나씩 (야영지 곁 1칸).
    const ids = { reeds: 'JS', ridge: s.notes.length < 3 ? 'RTV' : '', frogs: 'FK', years: !s.flags.X ? 'X' : !s.flags.Y ? 'Y' : 'E' }[map.id] || '',
      range = game.gear === 'lens' ? 3.2 : 2.15,
      frogGap = (c, id, far) => {
        const a = sites[id].x,
          b = a + 0.82,
          x = far ? (Math.abs(c.x - a) > Math.abs(c.x - b) ? a : b) : Math.max(a, Math.min(b, c.x));
        return Math.hypot(x - c.x, sites[id].y + 0.15 - c.y);
      },
      reach = (c, id) =>
        map.id === 'frogs'
          ? frogGap(c, id, true) <= range && [...ids].every((k) => !s.flags[k] || frogGap(c, k, false) > range)
          : dist(c, sites[id]) <= (map.id === 'reeds' ? (game.gear === 'lens' ? 2 : 1) : id === 'V' ? 0 : 1),
      todo = [...ids].filter((id) => sites[id] && !s.flags[id]);
    if (!todo.length || todo.some((id) => reach(s, id))) return [];
    const goals = [];
    map.rows.forEach((row, y) =>
      [...row].forEach((_, x) => {
        if (charCan(x, y) && todo.some((id) => reach({ x, y }, id))) goals.push({ x, y });
      })
    );
    return goals;
  }
  // 개구리 현장 8~10세 (아이 흉내 50판, 12-17): 금빛 '셔터'를 개구리가 뛰는 박자와 같은 간격으로 누르면 거듭 놓친다
  // (봇은 세 번 놓친 뒤 되돌리기와 '한 동작'을 오가다 멈췄다). 틀 놀이(고침 47)처럼 두 번 놓친 뒤에는 박자 없이 찍는 길을 금빛으로 보인다:
  // 찍을 개구리가 렌즈 안에 있으면 먼저 '한 동작'(개구리를 멈춰 한 동작씩 보기)이 금빛이고, 멈춘 뒤에는 개구리가 공중에 뜬 동작에서만
  // '셔터'가 금빛이다 (takePhoto와 같은 기준). 색만 바꾸고 글·동작·판정은 그대로, 11~13세·14~19세도 그대로다.
  function frogFrameLead() {
    if (map.id !== 'frogs' || game.finished || s.wrap !== undefined || frogMisses < 2 || window.OnyouCampaign?.tier?.() !== 0) return false;
    const range = game.gear === 'lens' ? 3.2 : 2.15;
    const frog = frogPositions()
      .filter((f) => Math.hypot(f.x - s.x, f.y - s.y) <= range)
      .sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    return !!frog && !s.flags[frog.id] && (!manual || frog.h < 0.48);
  }
  function youngStep(kilnLead) {
    let best = null;
    for (const goal of youngGoals(kilnLead)) {
      const path = pathTo(goal);
      if (path.length && (!best || path.length < best.length)) best = path;
    }
    if (!best) return '';
    return Object.keys(dirs).find((d) => s.x + dirs[d][0] === best[0].x && s.y + dirs[d][1] === best[0].y) || '';
  }
  function findable() {
    if (s.sketch || game.finished || s.wrap !== undefined || game.practice || s.water < 0) return false;
    return dist(s, map.sketch) <= (game.entries[game.i - 1]?.sketch ? 2 : 1);
  }
  function discover() {
    if (!findable() || dialog.open) return;
    stop();
    s.sketch = true;
    save();
    refresh();
    tone(472,820,0.15);
    say('✧ ' + map.sketch.name + ' · ' + map.sketch.note, 5900, true);
    canvas.focus({ preventScroll: true });
  }
  function paint(now) {
    dirty = false;
    lastPaint = now;
    const preview = kilnPreviewHidden() ? null : cartPreview();
    art.draw(
      map,
      s,
      {
        motion,
        overview: zoom || !!plan,
        route,
        points: sites,
        bump,
        loadGlow,
        lights: nightRound && s.delivered ? nightRound.lit : 0,
        arrival: nightRound?.arrival,
        ghost: nightRound ? null : map.id === 'desert' ? game.lastDesert : game.practice && game.bestKiln?.trail,
        cartPreview: preview,
        kilnHelp: kilnView(),
        sketch: findable() ? map.sketch : null,
        miss,
        footprints,
        shade: cellShade,
        nextShade: nextCellShade,
        sunSide: sunSide(),
        sunLeft: sunTurnsLeft(),
        // 2차-07: 광야에서는 목표(물가)를 판 위에 늘 표시하고, 지금 한 걸음에 갈 수 없는 칸을 미리 흐리게 보인다.
        goal: map.id === 'desert' && !game.finished && s.wrap === undefined ? { ...sites.E, name: map.signs.E } : null,
        walls: map.id === 'desert' && !game.finished && s.wrap === undefined ? wallsAround() : [],
        frogs: frogPositions(),
        stepMode: manual,
        cloud: cloudUp(),
        paused: dialog.open
      },
      now
    );
    if (map.id === 'desert') drawDesertTrail();
    // kiln 이름표 상자를 시험이 읽을 수 있게 남긴다 (바뀔 때만 쓴다).
    if (map.id === 'kiln') {
      const tags = JSON.stringify(art.tags());
      if (canvas.dataset.tags !== tags) canvas.dataset.tags = tags;
      // 밀기 화살표가 가리키는 칸도 남긴다 (화살표가 없으면 빈 글자).
      const push = preview ? preview.x + ',' + preview.y : '';
      if (canvas.dataset.push !== push) canvas.dataset.push = push;
      // 수레 자리와 모양 (P2-2 시험이 실은 벽돌·바퀴 테·실은 순간의 고리를 화소로 확인한다).
      const cartMark = JSON.stringify(art.cartMark());
      if (canvas.dataset.cart !== cartMark) canvas.dataset.cart = cartMark;
    }
  }
  function frame(now) {
    // 3D 마을이 지도를 덮는 동안에는 가려진 2D 원정을 매 프레임 다시 그리지 않는다.
    if (!document.hidden && !window.VillageShell?.isOpen) {
      const animated = !dialog.open && (!reduced.matches || (map.id === 'frogs' && !manual));
      if (bump && now >= bump.until) { bump = null; dirty = true; }
      if (loadGlow && now >= loadGlow.until) { loadGlow = null; dirty = true; }
      if (miss && now >= miss.until) { miss = null; dirty = true; }
      if (dirty || (animated && now - lastPaint >= 30)) {
        if (!dialog.open && !manual && map.id === 'frogs' && prevTime !== null)
          frogClock += Math.max(0, Math.min(0.09, (now - prevTime) / 1000));
        prevTime = now;
        paint(now);
      }
      if (msgUntil && now >= msgUntil) {
        $('rd-toast').classList.remove('up');
        msgUntil = 0;
      }
    }
    raf = requestAnimationFrame(frame);
  }
  function glowLoad() {
    loadGlow = reduced.matches ? null : { until: performance.now() + 180 };
    dirty = true;
  }
  function near(id, r = 1) {
    return sites[id] && dist(s, sites[id]) <= r;
  }
  function available(ids, r = 1) {
    return ids
      .split('')
      .filter((id) => near(id, r))
      .sort((a, b) => dist(s, sites[a]) - dist(s, sites[b]));
  }
  function nearbyBank() {
    const ids = available('JS', game.gear === 'lens' ? 2 : 1);
    return ids.find(id => !s.flags[id]) || ids[0];
  }
  function sight(id) {
    $('rd-objective-label').textContent = map.signs[id] + ' · 직접 살피기';
    RoadTraces.bank($('rd-task'), id, position => {
      if (map.id !== 'reeds' || id !== nearbyBank() || s.wrap !== undefined || dialog.open) return;
      interact(position);
    });
    if (s.flags[id]) {
      $('rd-act').textContent = '지도 보기';
      $('rd-task').querySelector('.rd-bank').focus({preventScroll:true});
    }
  }
  function objective() {
    if (map.id === 'kiln' && kilnStuck) return kilnWords(kilnRewind ? 'rewind' : 'restart');
    if (nightRound) return s.delivered
      ? '등불 '+nightRound.lit+'개를 켰어요! 기록을 볼까요?'
      : '짐을 실은 수레를 말림터까지 밀어요.';
    if (map.id === 'kiln')
      return s.delivered
        ? villageWaits()
          ? '마을로 돌아가 벽돌 마당에서 수첩 기록을 보자.'
          : '해 지기 전에 챙길 장비를 골라라.'
        : s.loaded
          ? '벽돌을 실은 수레를 동쪽 말림터로 운반하라.'
          : s.cart.x === sites.L.x && s.cart.y === sites.L.y
            ? '작업대 곁에서 흙을 다져 수레에 실어라.'
            : '빈 수레를 흙 작업대 옆 표시까지 밀어라.';
    if (map.id === 'reeds') return s.flags.J && s.flags.S ? '두 시점의 기록을 잇는다.' : '낮은 발판과 높은 둑을 찾아 두 자리를 기록해요.';
    if (map.id === 'sea' && s.flags.A && s.flags.H) return '두 동료와 함께 건너편의 소고에 닿아라.';
    if (map.id === 'years') {
      if (game.finished || s.wrap !== undefined) return '두 야영지를 지나 동쪽 경계에 닿았다.';
      if (s.flags.X && s.flags.Y)
        return near('E') ? '동쪽 경계다. ‘경계에 도착’을 눌러 여정을 마치자.' : '두 야영지를 지났다. 동쪽 경계로 가자.';
      if (near('E')) return (s.flags.X ? '둘째' : '첫째') + ' 야영지에서 일행과 함께 출발하자.';
      if (s.flags.X)
        return near('Y')
          ? '둘째 야영지다. 구름과 일행을 살피자. ‘' + campButton.textContent + '’도 선택할 수 있다.'
          : '첫째 야영지를 지났다. 둘째 야영지로 가자.';
    }
    return map.task;
  }
  function active() {
    if (game.finished) return '여정 기록 열기';
    if (s.water < 0) return '돌아갈 길 찾기';
    if (s.wrap !== undefined) return '현장 기록 열기';
    switch (map.id) {
      case 'kiln':
        return s.delivered
          ? nightRound ? '등불 보기' : game.practice
            ? '동선 비교'
            : villageWaits()
              ? '마을로 돌아가기'
              : '장비 선택'
          : !s.loaded && near('L') && dist(s.cart, sites.L) === 0
            ? '흙 다지기'
            : dist(s, s.cart) === 1
              ? '수레 밀기'
              : nightRound && !kilnStuck ? '수레로 가기' : '주변 살피기';
      case 'reeds': {
        const id = nearbyBank();
        return !id ? '시야 살피기' : s.flags[id] ? '다시 보기' : id === 'J' ? '물결 바로 기록' : '둑 바로 기록';
      }
      case 'frogs':
        return '셔터';
      case 'sea':
        if (!s.flags.A && !s.flags.H && s.x === sites['@'].x && s.y === sites['@'].y) return '물벽 사이로 들어가기';
        return near('E') && s.flags.A && s.flags.H ? '건너편 소고' : available('AH').some(k => !s.flags[k]) ? '동료 부르기' : '발자국 살피기';
      case 'desert':
        if (tour) return near('E') ? '물가에 닿기' : tile(s.x, s.y) === ':' ? '차양에서 쉬기' : '그늘 살피기';
        return near('E') ? '샘에 닿기' : tile(s.x, s.y) === ':' ? '물 보충' : '그늘 살피기';
      case 'ridge':
        return s.notes.length === 3
          ? '세 기록 재구성'
          : available('RTV').length
            ? '증언 기록'
            : '주변 살피기';
      case 'years': {
        const camp = available('XY')[0];
        if (near('E')) return s.flags.X && s.flags.Y ? '경계에 도착' : '일행 확인';
        return camp ? campActions[campPhase(camp)] : '하늘 살피기';
      }
    }
  }
  function goalWords() {
    // 2차-07: 읽어 주기용. 화면의 물가 화살표와 같은 내용을 판의 방향 이름으로 알린다.
    if (map.id !== 'desert' || !sites.E) return '';
    const dx = sites.E.x - s.x,
      dy = sites.E.y - s.y,
      parts = [];
    if (dy) parts.push((dy < 0 ? '북쪽' : '남쪽') + ' ' + Math.abs(dy) + '칸');
    if (dx) parts.push((dx > 0 ? '동쪽' : '서쪽') + ' ' + Math.abs(dx) + '칸');
    // 판에 그늘로 칠해진 옆 칸도 함께 읽어 준다.
    const names = { n: '북쪽', e: '동쪽', s: '남쪽', w: '서쪽' },
      shady = Object.keys(dirs).filter((d) => charCan(s.x + dirs[d][0], s.y + dirs[d][1]) && cellShade(s.x + dirs[d][0], s.y + dirs[d][1]));
    return (
      ' ' + map.signs.E + '까지 ' + (parts.join(', ') || '여기') + '.' +
      (shady.length ? ' 그늘 칸: ' + shady.map((d) => names[d]).join(', ') + '.' : '')
    );
  }
  function wallsAround() {
    return Object.values(dirs)
      .map(([dx, dy]) => ({ x: s.x + dx, y: s.y + dy }))
      .filter((c) => !charCan(c.x, c.y));
  }
  function refreshPad() {
    // 2차-07: 막힌 쪽 단추는 누르기 전에 흐리게 보인다. 눌러도 되고, 누르면 막힌 칸에 표시가 뜬다.
    root.querySelectorAll('[data-go]').forEach((b) => {
      const [dx, dy] = dirs[b.dataset.go];
      const shut = !game.finished && !charCan(s.x + dx, s.y + dy);
      b.classList.toggle('rd-shut', shut);
      if (b.classList.contains('rd-guide-next')) {
        b.classList.remove('rd-guide-next');
        b.removeAttribute('aria-description');
      }
      b.setAttribute('aria-label', b.dataset.name + (shut ? ' (막힘)' : ''));
    });
  }
  function refresh() {
    dirty = true;
    // 야영지의 하늘과 행동 안내는 그 턴에만 유효하다. 발견한 그림과 본문 설명은 그대로 둔다.
    if (campTurn !== null && (map.id !== 'years' || campTurn !== s.turn || s.wrap !== undefined)) {
      $('rd-toast').classList.remove('up');
      $('rd-toast').textContent = '';
      msgUntil = 0;
      campTurn = null;
    }
    refreshPad();
    root.querySelector('.rd-main').classList.toggle('rd-trace-map', ['reeds','sea'].includes(map.id));
    $('rd-find').hidden = !findable();
    frameButton.hidden = map.id !== 'frogs' || game.finished;
    waitButton.hidden = map.id !== 'desert' || game.finished;
    const atCamp = map.id === 'years' && !game.finished && s.wrap === undefined && available('XY')[0];
    const phase = atCamp && campPhase(atCamp);
    $('rd-act').classList.toggle('rd-depart',phase === 'leave');
    campButton.hidden = atCamp !== 'Y' || !s.flags.X || s.flags.Y === true;
    if (!campButton.hidden) campButton.textContent = s.campChecks?.[phase] === true ? '야영 메모' :
      game.gear === 'flask' && !s.sharedFlask ? '물 건네기' : game.gear === 'lens' ? '렌즈 비교' : '하늘 비교';
    const num = String(game.i + 1).padStart(2, '0');
    $('rd-place').textContent = map.place + '  /  ' + map.ref;
    $('rd-title').textContent = map.title;
    const atStoryFork = villageRoad && map.id === 'reeds' && !!game.entries[0] && !game.practice;
    $('rd-campaign').hidden = !atStoryFork;
    $('rd-progress').hidden = atStoryFork;
    $('rd-progress').textContent = practiceDesert ? '따로 걷기' : tour ? '후반 원정' : num + ' / 07';
    kilnRefresh();
    $('rd-task').textContent = objective();
    $('rd-act').textContent = active();
    $('rd-undo').disabled = !game.undo.length || game.finished;
    const back = game.undo.at(-1);
    const observation = back && s.notes.length > back.notes.length && ['reeds','ridge'].includes(map.id);
    const undoLabel = observation ? '관찰 취소' : (back && s.shots.length > back.shots.length ? '사진 취소' : '되돌리기');
    $('rd-undo').textContent = '↶ ' + undoLabel;
    $('rd-undo').setAttribute('aria-description', observation ? map.signs[s.notes.at(-1)] + ' 기록을 지웁니다.' : undoLabel);
    const nextDir = sunSide() === -1 ? '서쪽' : '동쪽';
    const left = sunTurnsLeft();
    const shiftText = left === 1 ? '다음 턴 ' + nextDir + ' 그늘' : left + '턴 뒤 ' + nextDir + ' 그늘';
    $('rd-env').textContent =
      map.id === 'desert'
        ? '물 ' + Math.max(0, s.water) + ' · ' + (cellShade(s.x, s.y) ? '그늘' : '볕 ' + s.heat + '/3') + ' · ' + shiftText
        : map.id === 'frogs'
          ? '포착 ' + s.shots.length + '/2'
          : map.id === 'sea'
            ? '일행 ' + (1 + Number(!!s.flags.A) + Number(!!s.flags.H)) + '/3'
            : map.id === 'ridge'
              ? '증언 ' + s.notes.length + '/3'
              : map.id === 'years'
                ? cloudWords()
                : map.id === 'reeds'
                  ? '관찰 ' + s.notes.length + '/2'
                  : s.loaded
                    ? '수레 · 벽돌'
                    : '수레 · 비어 있음';
    $('rd-inventory').textContent = saveBroken
      ? '이 창에서만 진행이 보관된다.'
      : game.gear === 'lens'
        ? '휴대 장비  ·  관찰 렌즈'
        : game.gear === 'flask'
          ? '휴대 장비  ·  여분 물병'
          : '';
    const yard = map.id==='kiln' && !nightRound;
    if (yard && s.delivered) $('rd-env').textContent = '벽돌 운반 완료';
    $('rd-env').classList.toggle('rd-cargo',yard && s.loaded);
    if (nightRound) $('rd-env').textContent = (s.steps || 0)+'걸음 · 목표 '+nightRound.route.par+'걸음';
    const costly = map.id === 'desert' && !cellShade(s.x, s.y) && s.heat >= 2 && s.wrap === undefined;
    $('rd-env').classList.toggle('rd-drink', costly);
    waitButton.classList.toggle('rd-thirst', costly);
    const waitHint = costly ? (s.water > 0 ? '기다리면 물 한 모금이 줄어든다.' : '물이 없다. 더 기다리면 걸음이 멈춘다.') : '';
    waitButton.setAttribute('aria-description', waitHint);
    const preview = cartPreview();
    canvas.classList.toggle('rd-pushable',!!preview && !game.finished);
    let hint = '';
    if (costly) hint = waitHint;
    else if (map.id === 'desert' && game.lastDesert) {
      const last = !game.retracingAttempt && game.lastWalk;
      hint = last ? '지난 길은 점선 · '+last.steps+'걸음 · 물 '+last.water+'모금' : '점선은 지난번에 걸은 길이다.';
    }
    // 막힌 동안에는 '옆으로 돌아가자' 같은 안내를 하지 않는다. 지금 할 일 줄의 복구 행동만 남긴다 (GPT 검토 3-2·3-3).
    else if (kilnStuck) hint = '';
    // 도움을 켠 동안에는 지금 단계의 도움 글을 이 줄에 남긴다. 알림은 몇 초 뒤 사라지고 320×568에서는 화면 아래로 잘린다 (문구 별도 검증 12-16).
    else if (kilnHelp && !hintButton.hidden) hint = kilnHintLine();
    // 작업대 곁에서는 동작 단추가 '흙 다지기'이므로 수레를 밀라는 줄을 내지 않는다. 단추를 누르면 나무틀 창이 먼저 열리므로 그 순서대로 쓴다 (문구 재검증 12-16).
    else if (map.id === 'kiln' && !s.loaded && near('L') && dist(s.cart, sites.L) === 0) hint = '‘흙 다지기’를 눌러 나무틀을 채우면 벽돌을 싣는다.';
    else if (preview?.blocked) hint = '수레 앞이 막혔다. 옆으로 돌아가자.';
    else if (preview) hint = '수레를 화살표 쪽으로 밀어 한 칸 움직일 수 있다.';
    else if (observation) hint = '되돌리면 ' + map.signs[s.notes.at(-1)] + ' 관찰을 취소한다.';
    else if (atCamp) {
      hint = ({
        early:'첫째 야영지로 먼저 돌아가자.',passed:'이곳의 일행은 길을 나섰다.',
        meet:'구름이 내려와 머물 때까지 길게 눌러 보자.',
        pitch:'구름이 머물렀다. 진을 치고 쉬자.',
        wait:'길게 누르면 떠오를 때까지 기다린다.',
        leave:'손을 떼고 다시 누르면 출발한다.'
      })[phase];
    }
    if (hint && !saveBroken) $('rd-inventory').textContent = hint;
    $('rd-inventory').classList.toggle('rd-hint-line', !saveBroken && !!kilnHelp && !hintButton.hidden && !kilnStuck);
    showDesertPlan();
    if (map.id === 'reeds' && s.wrap === undefined) {
      const id = nearbyBank();
      if (id && !s.flags[id]) sight(id);
      else {
        if (s.bank?.[id]) $('rd-objective-label').textContent = map.signs[id] + ' · 관찰경에 표시했어요';
        if (s.flags.J) $('rd-task').textContent = '물결을 봤어요. 높은 둑에서 강둑 전체를 살펴봐요.';
        else if (s.flags.S) $('rd-task').textContent = '높은 곳에서 봤어요. 낮은 발판의 물결도 살펴봐요.';
      }
    }
    if (map.id === 'sea' && s.wrap === undefined) {
      footprints = RoadTraces.follow(s, pathTo, sites);
      RoadTraces.trail(root, s, footprints, map.signs);
    }
    $('rd-world').setAttribute(
      'aria-label',
      map.title + ' 지도. ' + (s.x + 1) + '열 ' + (s.y + 1) + '행. ' + objective() + goalWords() +
      (kilnHelp && !hintButton.hidden ? ' 도움 ' + kilnHelp.level + '단계: ' + kilnHintLine() : '') +
      (nightRound ? ' '+$('rd-env').textContent+'. 수레 '+(s.cart.x+1)+'열 '+(s.cart.y+1)+'행, 말림터 '+(sites.D.x+1)+'열 '+(sites.D.y+1)+'행.' : '') +
      (map.id === 'desert' ? ' ' + $('rd-env').textContent + '. 길 살피기는 G, 닫기는 Esc.' : '') +
      (map.id === 'years' ? ' ' + $('rd-env').textContent + '. ' + $('rd-act').textContent + '.' : '')
    );
  }
  // 미리 보는 길과 실제 걸음은 같은 시각의 그늘, 같은 물통으로 계산한다.
  function applyDesertTurn(x, y, state = s) {
    const shade = cellShade(x, y, state.turn);
    if (!shade) {
      state.sun = (state.sun || 0) + 1;
      state.heat++;
      if (state.heat >= 3) {
        state.heat = 0;
        state.water--;
      }
    } else state.heat = Math.max(0, state.heat - 1);
    return shade ? 'shade' : state.heat ? 'sun' : 'drink';
  }
  // 길을 짚어 예상과 실제를 같은 지도에 올린다. 미리 보기 자체는 걸음이나 물을 쓰지 않는다.
  function forecast(steps, start = s) {
    const state = {turn:start.turn, water:start.water, heat:start.heat};
    const path = [];
    for (const {x,y} of steps) {
      const mark = applyDesertTurn(x, y, state);
      path.push({x, y, mark});
      state.turn++;
      if (state.water < 0) break;
    }
    const shade = path.filter(p => p.mark === 'shade').length;
    return {path, shade, water:state.water};
  }
  function drawDesertTrail() {
    const path = plan?.path || (route.length && forecast(route).path);
    if (!path?.length) return;
    const ctx = canvas.getContext('2d');
    const point = p => art.projected(p.x, p.y);
    const radius = Math.max(5, Math.min(10, (point({x:1,y:0}).x - point({x:0,y:0}).x)*0.39));
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const p of path) {
      const at = point(p);
      ctx.lineTo(at.x, at.y);
    }
    ctx.strokeStyle = '#183d40';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#f8eac5';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (const p of path) {
      const at = point(p);
      ctx.save();
      ctx.translate(at.x,at.y);
      ctx.scale(radius/8,radius/8);
      ctx.beginPath();
      ctx.arc(0,0,8,0,Math.PI*2);
      ctx.fillStyle = p.mark==='sun' ? '#633419' : '#173b40';
      ctx.fill();
      ctx.strokeStyle = p===path.at(-1) ? '#fff' : '#ffefbf';
      ctx.lineWidth = p===path.at(-1) ? 2.3 : 1;
      ctx.stroke();
      ctx.beginPath();
      if (p.mark === 'drink') {
        ctx.moveTo(0,-6);
        ctx.bezierCurveTo(-16,12,16,12,0,-6);
        ctx.fillStyle = '#79e4ff';
      } else if (p.mark === 'shade') {
        ctx.moveTo(-6,3); ctx.lineTo(0,-5); ctx.lineTo(6,3); ctx.lineTo(2,3);
        ctx.lineTo(0,0); ctx.lineTo(-2,3); ctx.closePath();
        ctx.fillStyle = '#a5f1c3';
      } else {
        ctx.arc(0,0,4.2,0,Math.PI*2);
        ctx.fillStyle = '#ffce54';
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  function restSpot(p) {
    return tile(p.x,p.y) === ':' && !s.used[p.x+','+p.y] && dist(p,sites.E)>1;
  }
  function nearestAwning() {
    const options=[];
    map.rows.forEach((row,y)=>[...row].forEach((ch,x)=>{
      if (ch!==':' || !restSpot({x,y})) return;
      const steps = pathTo({x,y});
      if (steps.length) options.push({x,y,steps});
    }));
    // 걸어서 닿을 수 있고 목적지로 덜 돌아가는 차양부터 고른다.
    const cost = p => p.steps.length + dist(p,sites.E) + (forecast(p.steps).water<0 ? 100 : 0);
    return options.sort((a,b)=>cost(a)-cost(b) || a.steps.length-b.steps.length)[0];
  }
  function waterAtEnd(water) {
    return water < 0 ? '물 부족' : '물 ' + water + '모금';
  }
  function focusRoad(el) {
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function closePlan() {
    stop();
    focusRoad(canvas);
  }
  function openPlan(target, focusButton = true) {
    if (map.id !== 'desert' || dialog.open || game.finished || s.wrap !== undefined || s.water < 0) return;
    if (!target || !dist(s,target)) target = dist(s,sites.E) ? sites.E : nearestAwning();
    if (!target) { stop(); say(active()+' 단추로 기록을 열자.'); return; }
    if (!charCan(target.x,target.y)) {
      bump = {x:target.x, y:target.y, until:performance.now()+900};
      dirty = true;
      say('바위 옆 빈 땅을 짚어 보자.');
      return;
    }
    const steps = pathTo(target);
    if (!steps.length) { stop(); say('그곳으로 이어진 길을 찾을 수 없다.'); return; }
    if (!plan) stop();
    motion = null;
    $('rd-toast').classList.remove('up');
    msgUntil = 0;
    plan = {target, ...forecast(steps)};
    refresh();
    if (focusButton) focusRoad(goStep);
  }
  function togglePlan() {
    if (plan) closePlan();
    else openPlan(route.at(-1));
  }
  function showDesertPlan() {
    const enabled = map.id === 'desert' && s.water >= 0 && s.wrap === undefined && !game.finished;
    const busy = enabled && !!walking;
    planButton.hidden = !enabled;
    planButton.textContent = plan ? '살피기 닫기' : busy ? '걷기 멈춤' : enabled && restSpot(s) ? '함께 쉬기' : '길 살피기';
    planButton.setAttribute('aria-pressed', String(!!plan));
    // 아이 흉내 44·45판 (12-17), 원정 광야 8~10세: 금빛 '그늘 살피기'는 알림만 띄워 아이가 이 단추만 거듭 눌렀다.
    // 그럴 때는 금빛을 '길 살피기'로 옮긴다 (길 살피기 → 금빛 '이어 걷기' → 금빛 '물가에 닿기'). 차양·물가에서는 동작 단추가 그대로 금빛,
    // 걷는 동안에는 둘 다 보통 색이다. 색만 바꾸고 글과 동작, '구름을 따라' 길은 그대로 둔다. 11~13세·14~19세는 처음에는 그대로 둔다 (고침 76).
    // 일곱 현장 길의 광야 (원정이 아닌 #road)도 8~10세면 같게 한다 (아이 흉내 50판 측정, 12-17).
    const youngTier = tour ? tourTier : window.OnyouCampaign?.tier?.();
    // 고침 76 (12-18, 아이 흉내 83판): 11~13세·14~19세는 처음 모양 그대로 ('그늘 살피기' 금빛). 알림만 띄우는 그 단추를 이 현장에서 한 번 누른 뒤에는
    // 8~10세처럼 금빛을 '길 살피기'로 옮긴다 (83판은 금빛 '그늘 살피기'와 '그늘 기다리기'·'되돌리기'만 약 3분 반 오갔다).
    const lead = enabled && (youngTier === 0 || shadeAsked) && !plan && active() === '그늘 살피기';
    // 고센 수레 퍼즐 8~10세 (아이 흉내 50판): 앞으로 나아가는 밀기가 아니면 금빛을 '도움'으로 (kilnYoungLead 참고).
    const kilnLead = kilnYoungLead();
    // 일곱 현장 8~10세 (아이 흉내 50판): 걸어가야 할 때는 갈 쪽 방향 단추 하나만 금빛 (youngStep 참고).
    const step = youngStep(kilnLead);
    // 개구리 현장 8~10세 (아이 흉내 50판): 셔터를 두 번 놓친 뒤에는 '한 동작'으로 멈춰 보며 찍게 한다 (frogFrameLead 참고).
    const frame = !step && frogFrameLead();
    $('rd-act').toggleAttribute('data-plain', lead || kilnLead || !!step || frame);
    frameButton.toggleAttribute('data-todo', frame);
    root.querySelectorAll('[data-go]').forEach((b) => b.toggleAttribute('data-todo', b.dataset.go === step));
    planButton.toggleAttribute('data-todo', lead && !busy);
    hintButton.toggleAttribute('data-todo', kilnLead && !kilnStuck && (!kilnHelp || kilnHelp.level < 3));
    planBoard.hidden = !plan;
    mapKey.hidden = !plan && !busy;
    root.classList.toggle('rd-planning',!!plan);
    $('rd-zoom').hidden = !!plan;
    $('rd-objective-label').textContent = '지금 할 일';
    roadHint.textContent = enabled ? '길게 짚어 한 걸음 · G 길 살피기 · Esc 멈춤' : plainHint;
    if (enabled && !plan) {
      if (busy && route.length) {
        const next = forecast(route);
        $('rd-objective-label').textContent = '걷는 중 · 남은 길 '+route.length+'칸';
        $('rd-task').textContent = next.water<0 ? '물이 부족해요. 멈춰서 길을 바꿔요.' :
          '앞으로 그늘 '+next.shade+'칸 · 물 '+s.water+' → '+next.water+'모금';
      } else if (!busy && near('E') && s.stepMarks?.length) {
        const drops = s.stepMarks.filter(mark=>mark==='drink').length;
        const shadows = s.stepMarks.filter(mark=>mark==='shade').length;
        const count = s.stepMarks.length;
        $('rd-objective-label').textContent = (count===s.turn-(s.waits||0)?'걸어온 길':'최근 '+count+'걸음')+' · 그늘 '+shadows+'칸';
        $('rd-task').textContent = '볕 '+(count-shadows)+'칸 · 걸으며 물 '+drops+'모금 사용';
      }
    }
    if (!plan) return;
    const end = plan.target;
    const toGoal = !dist(end,sites.E);
    const toAwning = restSpot(end);
    const goal = tour ? '마라 쪽' : '샘 쪽';
    const label = toGoal ? goal : toAwning ? '차양 쪽' : (end.x+1)+'열 '+(end.y+1)+'행';
    $('rd-objective-label').textContent = label+' · '+plan.path.length+'걸음 · 그늘 '+plan.shade+'칸';
    $('rd-task').textContent = plan.water<0 ? '물이 모자라요. 다른 길은 어때요?' :
      '볕 '+(plan.path.length-plan.shade)+'칸 · 물 '+s.water+' → '+plan.water+'모금';
    const waiting = {...s};
    applyDesertTurn(s.x,s.y,waiting);
    waiting.turn++;
    const later = waiting.water<0 ? -1 : forecast(pathTo(end),waiting).water;
    $('rd-inventory').textContent = saveBroken ? '이 창에서만 진행이 보관된다.' :
      restSpot(s) ? '차양에서 짐 속 물을 꺼낼 수 있어요.' : '한 번 기다렸다 가면 '+waterAtEnd(later);
    goEnd.textContent = goal;
    goEnd.disabled = !dist(s,sites.E);
    goEnd.setAttribute('aria-pressed',String(toGoal));
    goShade.setAttribute('aria-pressed',String(toAwning));
    goShade.disabled = !nearestAwning();
    planRest.textContent = restSpot(s) ? '함께 쉬기' : '한 번 기다림';
    goAll.textContent = toAwning ? '차양까지' : '이어 걷기';
    const directions = ['북','동','남','서'];
    const index = Object.values(dirs).findIndex(([dx,dy])=>s.x+dx===plan.path[0].x && s.y+dy===plan.path[0].y);
    const mark = {shade:'그늘', sun:'볕', drink:'물 한 모금 사용'}[plan.path[0].mark];
    goStep.textContent = directions[index]+'쪽 한 걸음';
    goStep.setAttribute('aria-description',mark);
    planInfo.textContent = ['rd-objective-label','rd-task','rd-inventory'].map(id=>$(id).textContent.replace(/([^.!?])$/,'$1.')).join(' ')+' 다음은 '+mark+'.';
  }
  function followPlan(single) {
    if (!plan) return;
    const {target,path} = plan;
    if (!single) { enqueue(target, true); return; }
    stop();
    const next = path[0];
    if (!move(next.x-s.x,next.y-s.y)) return;
    if (dist(s,target)) openPlan(target);
    else endWalk(target, true);
  }
  function endWalk(target, planned) {
    if (planned && restSpot(s)) { waterBreak(); return; }
    if (planned) focusRoad($('rd-act'));
    if (near('E')) say('물 '+s.water+'모금이 남았다. '+active()+' 단추로 걸은 길을 보자.');
    else if (restSpot(s)) say('차양에 닿았다. 함께 쉬거나 물만 챙겨 갈 수 있다.');
  }
  function packWater() {
    return Math.min(game.gear === 'flask' ? 5 : 3, s.water + 2);
  }
  function fillFlask(together) {
    if (!restSpot(s)) return;
    snapshot();
    s.used[s.x+','+s.y] = true;
    s.water = packWater();
    s.heat = 0;
    if (together) {
      const turns = sunTurnsLeft();
      s.waits = (s.waits||0) + turns;
      s.turn += turns;
      (s.sharedBreaks ||= []).push([s.x,s.y,turns]);
    }
    save();
    refresh();
  }
  function waterBreak() {
    if (!restSpot(s) || dialog.open) return;
    const wait = sunTurnsLeft();
    const routeHome = pathTo(sites.E);
    const withPack = {water:packWater(), heat:0, turn:s.turn};
    const resting = waterAtEnd(forecast(routeHome, {...withPack,turn:s.turn+wait}).water);
    const quick = waterAtEnd(forecast(routeHome,withPack).water);
    const where = tour ? '마라' : '샘';
    panel('『탐험대 이야기』 · 차양 아래', '최온과 함께 쉴까?',
      '짐 속 물병을 최온의 컵까지 끌거나 눌러 봐요.', [], (box,ops)=>{
      box.classList.add('rd-break');
      const scene = newEl('div',undefined,'rd-flask');
      const bottle = btn('',()=>choose(true),'rd-bottle');
      bottle.setAttribute('aria-label','최온과 물 나누기');
      const cup = newEl('span', '최온', 'rd-cup');
      cup.setAttribute('aria-hidden','true');
      // 원정대가 메고 온 물병과 컵. 성경 본문의 샘이나 마라의 물을 사용하지 않는다.
      scene.innerHTML = `<svg viewBox="0 0 280 92" aria-hidden="true">
        <path fill="#ebbd7d" d="M0 0H280V92H0Z"/>
        <path fill="#be8456" d="M0 58 Q42 63 94 51T185 47T280 50V92H0Z"/>
        <path fill="#856454" d="M0 0H106L261 92H0Z"/>
        <path fill="#493937" opacity=".68" d="M17 78Q76 61 99 74T72 86T17 84ZM134 72Q190 62 231 68T213 81H172Z"/>
        <g stroke="#402f28" stroke-width="2" stroke-linejoin="round">
          <path fill="#80502d" d="M30 56Q13 11 43 8Q80 6 61 53L56 51Q68 13 42 15Q24 17 37 55Z"/>
          <path fill="#cf9452" d="M17 41Q20 21 50 24L76 24Q93 23 95 46L90 75L22 80Z"/>
          <path fill="#986033" d="M27 39L68 40L78 75L29 78Z"/>
          <path fill="#d4a063" d="M21 39Q37 29 69 35L66 54L25 55Z"/>
          <path fill="#b4794a" d="M213 40L254 40L247 68Q236 76 221 68Z"/>
          <ellipse fill="#684637" cx="233.5" cy="40" rx="20" ry="5"/>
          <path fill="#216469" d="M216 50Q236 56 251 50L250 57Q236 62 217 57Z"/>
        </g>
        <path fill="none" stroke="#fff0bd" stroke-width="2.5" stroke-dasharray="5 5" d="M101 41Q145 -4 201 34"/>
        <path fill="#fff0bd" d="M188 34L206 38L197 23Z"/>
        <ellipse class="rd-filled" fill="#73d5e7" cx="233" cy="41" rx="16" ry="3.2"/>
        <path class="rd-filled" d="M199 32Q218 20 232 41" fill="none" stroke="#afeaf7" stroke-width="3"/>
      </svg>`;
      bottle.innerHTML = `<svg viewBox="0 0 60 75" aria-hidden="true">
        <g stroke="#382c24" stroke-width="2.6">
          <path fill="#c98c4d" d="M23 4H37V18H23Z"/>
          <path fill="#428484" d="M20 11H40V21Q58 28 55 52Q53 70 30 71Q6 70 5 52Q2 28 20 21Z"/>
          <path fill="#e8c382" d="M4 37Q29 42 56 37V46Q29 51 4 46Z"/>
          <path fill="none" stroke="#fff6d7" stroke-width="3" d="M21 26Q15 30 14 34M12 50Q13 60 21 62"/>
        </g></svg>`;
      scene.append(cup,bottle);
      box.insertBefore(scene,ops);
      const result = newEl('p',where+'까지 곧장 걸을 때 남는 물', 'rd-compare');
      result.setAttribute('role','status');
      box.insertBefore(result,ops);
      const shared = btn('함께 쉬기 '+wait+'번 · '+resting,()=>choose(true));
      const now = btn('물만 챙기기 · '+quick,()=>choose(false),'minor');
      ops.append(shared, now, btn('나중에',close,'minor'));
      // 물병을 끈 직후 브라우저가 생략하는 첫 click만 보완한다. 끌기와 키보드는 원래 입력을 쓴다.
      let down;
      ops.addEventListener('touchstart',e=>{
        down = e.touches.length===1 ? e.touches[0] : null;
      },{passive:true});
      ops.addEventListener('touchcancel',()=>{down=null;});
      ops.addEventListener('touchend',e=>{
        const start=down, end=e.changedTouches[0], button=e.target.closest('button');
        down=null;
        if (!start || !button || start.identifier!==end.identifier || !e.cancelable) return;
        if (Math.hypot(start.clientX-end.clientX,start.clientY-end.clientY)>10 ||
            !button.contains(document.elementFromPoint(end.clientX,end.clientY))) return;
        e.preventDefault();
        button.click();
      },{passive:false});
      let grip, done = false;
      function choose(together) {
        if (done || !dialog.open || !restSpot(s)) return;
        done = true;
        fillFlask(together);
        tone(330,720,.18);
        const text = together ? '그늘이 바뀌는 동안 최온과 물을 나눴어요.' : '짐에서 물을 꺼내 물통에 채웠어요.';
        box.querySelector('h2').textContent = '물통에 '+s.water+'모금';
        box.querySelector('p').textContent = text;
        const left = together ? resting : quick;
        result.textContent = left==='물 부족' ? '다른 차양을 찾아 물을 더 챙겨요.' :
          where+'까지 곧장 가면 '+left+' 남아요.';
        if (together) scene.classList.add('rd-given');
        bottle.style.translate='';
        bottle.disabled = true;
        ops.replaceChildren(btn(where+' 길 보기',()=>{ close(); openPlan(sites.E); }),btn('직접 걷기',close,'minor'));
        focusRoad(ops.firstChild);
      }
      function over(e) {
        const rect=scene.getBoundingClientRect();
        return e.clientX > rect.left+rect.width*.66 && e.clientX < rect.right+12 &&
          e.clientY>rect.top-12 && e.clientY<rect.bottom+12;
      }
      bottle.onpointerdown=e=>{
        if (!e.isPrimary || e.button!==0) return;
        grip={id:e.pointerId,x:e.clientX,y:e.clientY};
        bottle.setPointerCapture(e.pointerId);
      };
      bottle.onpointermove=e=>{
        if (grip?.id!==e.pointerId) return;
        bottle.style.translate=(e.clientX-grip.x)+'px '+(e.clientY-grip.y)+'px';
        cup.classList.toggle('rd-near',over(e));
      };
      bottle.onpointerup=e=>{
        if (grip?.id!==e.pointerId) return;
        const dragged=Math.hypot(e.clientX-grip.x,e.clientY-grip.y)>10;
        if (dragged && !over(e)) {
          grip.missed=true;
          result.textContent = '오른쪽 컵까지 끌거나 물병을 한 번 눌러요.';
        } else choose(true);
      };
      bottle.onclick=e=>{ if (!e.detail || !grip?.missed) choose(true); };
      bottle.onlostpointercapture=()=>{bottle.style.translate='';cup.classList.remove('rd-near');};
      modalClose=()=>box.classList.remove('rd-break');
    });
  }
  function walkRecord() {
    return {steps:Math.max(0,s.turn-(s.waits||0)), waits:s.waits||0, water:s.water,
      marks:s.stepMarks?.slice(), shared:s.sharedBreaks?.length||0, rests:Object.keys(s.used).length, gear:game.gear};
  }
  function walkStrip(walk, compact = false) {
    const strip = newEl('div',undefined,'rd-walk');
    if (!compact) strip.append(newEl('strong',walk.steps+'걸음 · 기다림 '+walk.waits+'번 · 물 '+walk.water+'모금'));
    const row = newEl('span');
    row.setAttribute('aria-hidden','true');
    for (const mark of walk.marks?.slice(-24)||[]) {
      if (['shade','sun','drink'].includes(mark)) row.append(newEl('i',undefined,'rd-'+mark));
    }
    strip.append(row);
    if (!compact && walk.shared) strip.append(newEl('small','최온과 물을 나눈 차양 '+walk.shared+'곳'));
    else if (!compact && walk.rests) strip.append(newEl('small','물통을 채운 차양 '+walk.rests+'곳'));
    return strip;
  }
  function walkComparison(box,ops,compact = false) {
    const walk = walkRecord();
    box.classList.add('rd-result');
    modalClose = ()=>box.classList.remove('rd-result');
    if (!tour) box.insertBefore(newEl('p','『탐험대 이야기』','rd-personal'),ops);
    if (!compact || walk.marks?.length) box.insertBefore(walkStrip(walk,compact),ops);
    const last = game.lastWalk || game.previous?.[desertIndex]?.walk;
    if (last && last.gear===game.gear) {
      const diff = walk.water - last.water;
      const text = '지난 길 '+last.steps+'걸음 · 물 '+last.water+'모금. '+
        (diff===0 ? '남은 물은 지난번과 같아요.' : '이번에 물을 '+Math.abs(diff)+'모금 '+(diff>0?'더':'덜')+' 남겼어요.');
      box.insertBefore(newEl('p', text, 'rd-personal'),ops);
    }
    ops.append(btn('다른 길로 다시 걷기',restart,'minor'));
  }
  function waitInPlace() {
    if (game.finished || dialog.open || map.id !== 'desert') return false;
    if (s.wrap !== undefined || s.water < 0) { interact(); return false; }
    stop();
    snapshot();
    motion = null;
    const prevSide = sunSide();
    s.waits = (s.waits || 0) + 1;
    applyDesertTurn(s.x, s.y);
    spendTurn();
    save();
    refresh();
    if (s.water < 0) {
      exhausted();
      return false;
    }
    const flipped = sunSide() !== prevSide;
    say(
      flipped
        ? sunSide() === -1
          ? '해가 기울어 바위 그늘이 동쪽으로 옮겨졌다.'
          : '새 아침, 해가 동쪽에 떠 바위 그늘이 서쪽에 생겼다.'
        : cellShade(s.x, s.y)
          ? '그늘 아래서 해가 움직이기를 기다렸다.'
          : '볕 아래서 한 턴을 기다렸다.'
    );
    return true;
  }
  function spendTurn() {
    s.turn++;
  }
  function charCan(x, y) {
    return !blocked.includes(tile(x, y));
  }
  function move(dx, dy) {
    dirty = true;
    if (game.finished || dialog.open) return false;
    if (s.water < 0 || s.wrap !== undefined || s.delivered) {
      say(s.water < 0 ? '돌아갈 길 찾기를 눌러 다시 걸어 보자.' : '도착했다. ' + active() + ' 단추를 눌러 보자.');
      return false;
    }
    const x = s.x + dx,
      y = s.y + dy;
    if (!charCan(x, y)) {
      bump = { x, y, until: performance.now() + 900 };
      if (map.id === 'ridge') {
        const open = [[-dy, dx],[dy,-dx]].find(([a,b]) => charCan(s.x+a, s.y+b));
        if (open) bump.tie = { x:s.x+open[0], y:s.y+open[1] };
      }
      say('길이 끊겼다. 다른 쪽으로 돌아갈 수 있다.');
      return false;
    }
    const pushing = s.cart && s.cart.x === x && s.cart.y === y;
    if (pushing && !charCan(x + dx, y + dy)) {
      bump = { x: x + dx, y: y + dy, until: performance.now() + 900 };
      say('휴가 옆을 가리킨다. 수레 앞은 막혔어. 옆으로 돌아가 보자.');
      return false;
    }
    // 벽에 부딪친 입력이나 막힌 미리보기로는 판정하지 않는다. 실제로 민 뒤에만 센다.
    const wasOpen = pushing && map.id === 'kiln' && !!kilnSolver && !s.delivered && kilnSolver.solvable(s);
    snapshot();
    miss = null;
    if (map.id === 'sea') {
      RoadTraces.walk(s, footprints, x, y);
      (s.stepsBack ||= []).push([s.x, s.y, 1 + s.notes.length]);
      if (s.stepsBack.length > 5) s.stepsBack.shift();
    }
    if (map.id === 'desert') {
      $('rd-toast').classList.remove('up');
      msgUntil = 0;
      (s.trail ||= [[s.x, s.y]]).push([x,y]);
      if (s.trail.length > 128) s.trail.shift();
    }
    motion = { x: s.x, y: s.y, cart: s.cart && { ...s.cart }, at: performance.now() };
    s.face = dx - dy >= 0 ? 1 : -1;
    s.x = x;
    s.y = y;
    if (map.id === 'kiln') {
      s.steps = (s.steps || 0) + 1;
      (s.trail ||= []).push([x, y]);
      if (s.trail.length > 256) s.trail.shift();
      if (pushing) s.pushes = (s.pushes || 0) + 1;
    }
    if (pushing) {
      (s.wheels ||= []).push([x, y, dx, dy]);
      if (s.wheels.length > 10) s.wheels.shift();
      s.cart = { x: x + dx, y: y + dy };
      if (!s.loaded && dist(s.cart, sites.L) === 0) say('수레가 작업대에 닿았다. 여기서 흙을 다질 수 있다.');
      if (s.loaded && dist(s.cart, sites.D) === 0) {
        s.delivered = true;
        if (!nightRound && (!game.bestKiln || s.steps < game.bestKiln.steps))
          game.bestKiln = { steps: s.steps, pushes: s.pushes, trail: s.trail.slice() };
        stop();
        if (nightRound) lightFinish();
        else say(villageWaits() ? '벽돌이 말림터에 도착했다. 마을로 돌아가 기록을 보자.' : '벽돌이 말림터에 도착했다. 장비 하나를 챙길 수 있다.');
      }
      // 배달은 먼저 빼고, 사람 자리·수레 자리·실음·흙 다지기까지 넣어 다시 센다. 실패음·빨간 경고·자동 초기화는 하지 않는다.
      if (wasOpen && !s.delivered && !kilnSolver.solvable(s)) {
        stop();
        say(kilnWords('stuck'), 7000, true);
      }
    }
    if (map.id === 'desert') {
      const mark = applyDesertTurn(x, y);
      (s.stepMarks ||= []).push(mark);
      if (s.stepMarks.length > 128) s.stepMarks.shift();
    }
    spendTurn();
    save();
    refresh();
    if (map.id === 'desert' && s.water < 0) {
      stop();
      exhausted();
      return false;
    }
    return true;
  }
  function undo() {
    if (dialog.open) close();
    stop();
    if (!game.undo.length || game.finished) return;
    if (map.id === 'kiln') game.rewinds = (game.rewinds || 0) + 1;
    const old = s;
    game.s = game.undo.pop();
    s = game.s;
    if (old.sketch) s.sketch = true;
    footprints = [];
    miss = null;
    motion = null;
    const wasStuck = kilnStuck;
    if (map.id==='kiln') loadGlow=null;
    save();
    refresh();
    if (map.id === 'kiln' && kilnStuck) say(kilnWords(kilnRewind ? 'still' : 'restart'), 5200, true);
    else if (map.id === 'kiln' && wasStuck) say(kilnWords('free'), 4200, true);
    else say(old.notes.length > s.notes.length ? map.signs[old.notes.at(-1)] + ' 기록도 한 수 전으로 돌아왔다.' : '한 수 전으로 돌아왔다.');
  }
  function restart() {
    close();
    stop();
    if (map.id === 'desert' && s.trail?.length) {
      game.lastDesert = s.trail;
      game.retracingAttempt = s.wrap === undefined;
      if (!game.retracingAttempt) game.lastWalk = walkRecord();
    }
    const found = s.sketch;
    s = game.s = initial(game.i, game.gear);
    if (found) s.sketch = true;
    footprints = [];
    miss = null;
    kilnHelp = null;
    game.undo = [];
    game.rewinds = 0;
    motion = null;
    save();
    refresh();
    say('이 현장의 출발점이다.');
  }
  function exhausted() {
    panel(
      '광야',
      '발걸음이 멎었다',
      '지나온 경로는 기억에 남는다. 마지막 한 걸음을 바꾸거나 출발지에서 다른 길을 택할 수 있다.',
      [
        ['마지막 걸음 되돌리기', undo],
        ['현장 다시 걷기', restart, 'minor']
      ]
    );
  }
  function enqueue(target, planned = false) {
    stop();
    if (dialog.open || game.finished) return;
    if (dist(s, target) === 0) {
      interact();
      return;
    }
    if (dist(s, target) === 1) {
      if (move(target.x - s.x, target.y - s.y) && map.id==='desert') endWalk(target,planned);
      return;
    }
    if (!charCan(target.x, target.y) || (s.cart && dist(target, s.cart) === 0)) {
      say('그 옆의 빈 땅으로 이동한 뒤 가까이에서 조작한다.');
      return;
    }
    route = pathTo(target);
    if (!route.length) {
      say('그곳으로 이어진 길을 찾을 수 없다.');
      return;
    }
    function advance() {
      const next = route.shift();
      if (!next || !move(next.x - s.x, next.y - s.y)) { stop(); return; }
      if (!route.length) {
        stop();
        if (map.id==='desert') endWalk(target, planned);
      }
    }
    walking = setInterval(advance, stepMs);
    advance();
  }
  function pathTo(target) {
    const path = [];
    const start = { x: s.x, y: s.y },
      queue = [start],
      previous = new Map([[start.x + ',' + start.y, null]]);
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      if (dist(cur, target) === 0) break;
      for (const [dx, dy] of Object.values(dirs)) {
        const next = { x: cur.x + dx, y: cur.y + dy },
          k = next.x + ',' + next.y;
        if (!previous.has(k) && charCan(next.x, next.y) && !(s.cart && dist(next, s.cart) === 0)) {
          previous.set(k, cur);
          queue.push(next);
        }
      }
    }
    if (!previous.has(target.x + ',' + target.y)) return path;
    for (let cur = target; dist(cur, start) > 0; cur = previous.get(cur.x + ',' + cur.y)) path.unshift(cur);
    return path;
  }
  function finish(extra = '') {
    stop();
    if (map.id === 'years' && s.campChecks) {
      const checked = ['meet','pitch','wait','leave'].filter(phase => s.campChecks[phase] === true);
      if (checked.length && !extra.includes('둘째 야영 메모')) {
        const tool = game.gear==='flask' ? '동료와 물 나눔' : game.gear==='lens' ? '렌즈로 구름 대조' : '두 하늘 대조';
        extra += ' · 둘째 야영 메모 · ' + tool + ' · ' + checked.map(phase=>campActions[phase]).join(' → ');
      }
    }
    s.wrap = extra;
    save();
    refresh();
    if (tour) {
      // 세 친구가 어떻게 걸었는지를 원정 기록에 남기고 마라의 물가(본편)로 간다.
      const mark = {
        turns: s.turn,
        waits: s.waits || 0,
        sun: s.sun || 0,
        water: Math.max(0, s.water),
        rests: Object.keys(s.used).length,
        ...(s.sharedBreaks?.length ? {shared:true} : {}),
        tired: s.water <= 1
      };
      // 2차-07: 남긴 물을 결과 화면에 크게 보이고, 이 기기에서 가장 많이 남긴 기록과 견준다.
      const best = game.bestWater;
      if (!(best >= mark.water)) game.bestWater = mark.water;
      save();
      const record =
        '물통에 남은 물 ' + mark.water + '모금' +
        (best === undefined ? '' : best >= mark.water ? ' · 지난 최고 ' + best + '모금' : ' · 새 기록 (지난 ' + best + '모금)');
      const separate = practiceDesert || !campaignOpen();
      const choices = separate ? [
        ['마라 따로 살펴보기', () => leaveTour('marah')],
        ['원정 화면으로', () => leaveTour('campaign'), 'minor']
      ] : [['마라의 물가로', () => {
        if (!campaignOpen()) { finish(extra); return; }
        tour.roadMark('desert', mark, tourTier);
        tour.roadNote('desert', '마라의 물가 답사', tourTier);
        leaveTour('road-desert');
      }]];
      panel(map.ref, '마라의 물가가 보인다', map.story, choices, (box, ops) => {
        if (s.sketch) box.insertBefore(discoveryCard(map), ops);
        box.insertBefore(newEl('p', '『탐험대 이야기』', 'rd-personal'), ops);
        box.insertBefore(newEl('p', record, 'rd-record'), ops);
        walkComparison(box, ops, !separate);
        if (separate) box.insertBefore(newEl('p', '마라 관찰은 원정과 따로 기록해요.', 'rd-personal'), ops);
        else for (const line of tour.desertLines(mark)) box.insertBefore(newEl('p', line, 'rd-personal'), ops);
      });
      return;
    }
    const last = game.i === roadMaps.length - 1;
    function recordField(continueStory) {
      game.entries[game.i] = {
        id: map.id,
        turn: s.turn,
        extra,
        shots: s.shots.map((o) => ({ ...o })),
        notes: s.notes.slice(),
        bank: s.bank,
        rhythm: s.rhythm,
        sketch: !!s.sketch,
        trail: map.id === 'desert' ? s.trail : undefined,
        walk: map.id === 'desert' ? walkRecord() : undefined,
        gear: game.gear
      };
      close();
      if (last) {
        game.finished = true;
        game.undo = [];
        save();
        refresh();
        journal();
        return;
      }
      game.i++;
      game.s = initial(game.i, game.gear);
      game.undo = [];
      motion = null;
      bind();
      if (continueStory) {
        toCampaign();
        return;
      }
      save();
      refresh();
      tune();
      say(roadMaps[game.i - 1].exit, 6500, true);
    }
    const storyFork = villageRoad && (map.id === 'kiln' || map.id === 'reeds') && !game.practice;
    const choices = [[last ? '여정 마치기' : '다음 현장으로', () => recordField(false), storyFork ? 'minor' : '']];
    if (storyFork) choices.unshift(['출애굽 이야기 계속하기', () => recordField(true)]);
    panel(
      map.ref,
      map.title,
      map.story,
      choices,
      (box, ops) => {
        if (map.id === 'reeds' || (map.id === 'sea' && s.rhythm)) {
          box.classList.add('rd-result','rd-trace-result');
          modalClose = () => box.classList.remove('rd-result','rd-trace-result');
        }
        if (map.id === 'reeds') box.insertBefore(reedsPair(s.notes, s.bank), ops);
        if (map.id === 'sea') {
          const echo = RoadTraces.review(s.rhythm);
          if (echo) {
            box.insertBefore(echo, ops);
            ops.append(btn('세 박 다시 치기', celebrate, 'minor'));
          }
        }
        if (map.id === 'frogs') box.insertBefore(jumpPhotos(s.shots), ops);
        if (s.sketch) box.insertBefore(discoveryCard(map, last ? '' : '다음 길에서 반짝임을 한 걸음 멀리서도 볼 수 있다.'), ops);
        if (map.id === 'desert') walkComparison(box, ops);
        else if (extra) box.insertBefore(newEl('p', extra, 'rd-personal'), ops);
      }
    );
  }
  function prepareBrick() {
    let start = 0,
      timer = 0,
      misses = 0;
    panel(
      '흙 작업대',
      '틀에서 놓을 순간',
      '나무틀이 차오른다. 표시가 황동 띠 안에 들어오면 손을 뗀다.',
      [],
      (box, ops) => {
        box.prepend(newEl('p', $('rd-model').textContent, 'rd-model'));
        // 같은 흙을 다지거나 손으로 누른다. 연출은 창 안에서만 살고 판정·저장은 원래 수레가 맡는다.
        const workshop = newEl('div', undefined, 'rd-workshop'),
          tray = newEl('div', undefined, 'rd-clay-tray'),
          mold = newEl('div', undefined, 'rd-clay-mold'),
          cue = newEl('span', '', 'rd-clay-cue'),
          track = newEl('div', undefined, 'rd-gauge'),
          needle = newEl('i');
        const clods = Array.from({length:3}, () => newEl('span', undefined, 'rd-clod'));
        mold.append(...clods);
        tray.append(mold, cue);
        tray.setAttribute('aria-hidden', 'true');
        track.append(needle);
        workshop.append(tray, track);
        box.insertBefore(workshop, ops);

        const value = () => Math.min(1, (performance.now() - start) / 1450);
        const ready = amount => amount >= 0.47 && amount <= 0.82;
        function showClay(amount, state) {
          needle.style.left = amount * 100 + '%';
          const fill = Math.min(1, amount / 0.47);
          mold.style.setProperty('--rd-gap', (1 - fill) * 11 + '%');
          mold.style.setProperty('--rd-round', (1 - fill) * 47 + 3 + '%');
          if (tray.dataset.clay === state) return;
          tray.dataset.clay = state;
          cue.textContent = {waiting:'', early:'조금 더!', firm:'지금 놓기!', late:'너무 꾹!', short:'다음엔 조금 더!', cracked:'조금 일찍 놓자!'}[state];
        }
        showClay(0, 'waiting');
        function tamp() {
          const amount = value();
          showClay(amount, ready(amount) ? 'firm' : amount < 0.47 ? 'early' : 'late');
          if (amount === 1) clearInterval(timer);
        }
        function pack(words) {
          snapshot();
          s.loaded = true;
          glowLoad();
          spendTurn();
          close();
          save();
          refresh();
          say(words);
          const brick = newEl('span', undefined, 'rd-brick-made');
          brick.setAttribute('aria-hidden', 'true');
          $('rd-toast').prepend(brick);
        }
        const fire = () => {
          clearInterval(timer);
          timer = 0;
          const amount = value();
          if (ready(amount)) {
            pack('형태가 잡혔다. 벽돌을 수레에 실었다.');
          } else {
            start = 0;
            showClay(amount, amount < 0.47 ? 'short' : 'cracked');
            needle.style.left = '0%';
            press.textContent = '다지기 시작';
            label.textContent =
              amount < 0.47 ? '흙이 틀 모서리까지 차지 않았다.' : '가장자리가 갈라졌다. 다시 이길 수 있다.';
            // 아이 흉내 50판 (12-17), 8~10세: 3D 고센 마을에서 모형을 펴면 처음 만나는 놀이인데, 시간 맞추기를 거듭 놓치면
            // 시간 맞추기 없는 '손으로 고르게 누르기'가 어두운 보조 단추라 눈에 띄지 않는다. 두 번 놓치면 금빛을 그 단추로 옮긴다.
            // 새 문구 없음. 다지기는 그대로 누를 수 있고, 11~13세·14~19세는 예전 그대로다.
            if (++misses >= 2 && window.OnyouCampaign?.tier?.() === 0) {
              press.classList.add('minor');
              slow.classList.remove('minor');
            }
          }
        };
        const begin = () => {
          start = performance.now();
          press.textContent = '지금 놓기';
          label.textContent = '';
          tamp();
          timer = setInterval(tamp, 20);
        };
        let suppressClick = false,
          pressedAt = 0;
        const press = btn('다지기 시작', () => {
          if (suppressClick) {
            suppressClick = false;
            return;
          }
          if (start) fire();
          else begin();
        });
        function down() {
          pressedAt = performance.now();
          if (start) {
            fire();
            pressedAt = 0;
          } else begin();
        }
        function up() {
          if (pressedAt && start && performance.now() - pressedAt > 160) fire();
          pressedAt = 0;
          suppressClick = true;
        }
        press.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          press.setPointerCapture(e.pointerId);
          down();
        });
        press.addEventListener('pointerup', up);
        // 다지기에 성공하면 pointerdown/up 중 창이 닫힌다. 같은 손가락의 합성 클릭이
        // 뒤에 있던 지도로 새어 나가 걷거나 되돌리기를 누르지 않도록 이 단추에서만 막는다.
        press.addEventListener('touchend', e => {
          if (!dialog.open && e.cancelable) e.preventDefault();
        }, {passive:false});
        press.addEventListener('pointercancel', () => {
          clearInterval(timer);
          start = 0;
          pressedAt = 0;
          showClay(0, 'waiting');
          press.textContent = '다지기 시작';
        });
        press.addEventListener('keydown', (e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (!e.repeat) down();
          }
        });
        press.addEventListener('keyup', (e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            up();
            suppressClick = false;
          }
        });
        const label = newEl('p', '', 'rd-feedback');
        const slow = btn(
          '손으로 고르게 누르기',
          () => {
            clearInterval(timer);
            start = 0;
            tray.removeAttribute('aria-hidden');
            tray.removeAttribute('data-clay');
            mold.removeAttribute('style');
            mold.replaceChildren();
            cue.remove();
            track.remove();
            mold.setAttribute('role', 'group');
            mold.setAttribute('aria-label', '나무틀 속 흙');
            box.querySelector('h2').textContent = '나무틀 속 흙';
            box.querySelector('h2 + p').textContent = '볼록한 흙 세 곳을 손으로 눌러 보자.';
            const cells = ['왼쪽', '가운데', '오른쪽'].map((side, index) => {
              const cell = btn('', () => flatten(index));
              cell.type = 'button';
              cell.className = 'rd-clod';
              const palm = newEl('span', undefined, 'rd-clay-palm');
              palm.setAttribute('aria-hidden', 'true');
              cell.append(palm);
              cell.setAttribute('aria-label', side + ' 흙 누르기');
              mold.append(cell);
              return cell;
            });
            label.setAttribute('role', 'status');
            label.textContent = '';
            function flatten(index) {
              const cell = cells[index];
              if (!cell || cell.disabled || !dialog.open) return;
              const moveFocus = document.activeElement === cell;
              cell.disabled = true;
              const next = cells.findIndex(part => !part.disabled);
              if (next >= 0) {
                label.textContent = cells.filter(part => part.disabled).length + ' / 3 · 눌린 흙이 평평해졌다.';
                if (moveFocus) cells[next].focus({preventScroll:true});
                return;
              }
              pack('세 겹을 눌러 벽돌을 실었다.');
            }
            ops.replaceChildren(btn('흙을 한 겹 누르기', () => flatten(cells.findIndex(cell => !cell.disabled))));
            cells[0].focus({preventScroll:true});
          },
          'minor'
        );
        ops.append(press, slow);
        box.append(label);
        press.focus();
        modalClose = () => clearInterval(timer);
      }
    );
  }
  function cartCount() {
    return '이동 ' + s.steps + '걸음 · 수레 ' + s.pushes + '번 밀기 · 되돌림 ' + (game.rewinds || 0) + '번';
  }
  function practice() {
    if (!game.practice)
      game.practice = {
        i: game.i,
        s: structuredClone(s),
        undo: game.undo.slice(),
        rewinds: game.rewinds || 0,
        finished: game.finished
      };
    close();
    stop();
    game.i = 0;
    game.finished = false;
    game.s = initial(0, game.gear);
    game.undo = [];
    game.rewinds = 0;
    motion = null;
    bind();
    save();
    refresh();
    tune();
    say('이전 최단 동선이 바닥에 남아 있다. 다른 길을 시험해 보자.', 5000);
  }
  function returnToJourney() {
    const prev = game.practice;
    if (!prev) return;
    Object.assign(game, prev);
    delete game.practice;
    close();
    stop();
    motion = null;
    bind();
    save();
    refresh();
    tune();
    if (game.finished) journal();
    else say('떠났던 원정으로 돌아왔다.');
  }
  // 고센 마을 창 (최종판 P5). 마을 기록이 끝나기 전에는 장비 고르기 전에 마을로 한 번 돌아간다.
  function villageOpenable() {
    return villageRoad && map.id === 'kiln' && !game.finished && !game.practice && !window.VillageShell.failed && s.wrap === undefined;
  }
  function villageWaits() {
    return villageOpenable() && !window.VillageShell.prefersPaper && window.VillageShell.step() !== 'done';
  }
  function openVillage() {
    if (!villageOpenable()) return false;
    stop();
    if (dialog.open) close();
    save();
    return window.VillageShell.open((reason) => {
      if (reason === 'gear' && s.delivered) chooseGear();
      else if ((reason === 'puzzle' || reason === 'paper') && !s.delivered)
        say(window.OnyouCampaign?.tier?.() === 0
          ? '수첩 속 모형이에요. 짐을 진 사람이 돌아서 간 길처럼 수레를 밀어 봐요.'
          : '수첩 속 모형이다. 마을에서 짐을 진 사람이 돌아서 간 길을 떠올리며 수레를 밀자.', 6500, true);
      else if (reason === 'nogl')
        say('이 기기에서는 3D 마을을 그릴 수 없어요. 수첩 모형으로 이어 가요.', 6500, true);
      refresh();
      canvas.focus({ preventScroll: true });
    });
  }
  function chooseGear() {
    const result = cartCount() + '  /  내 최단 ' + (game.bestKiln?.steps ?? s.steps ?? s.turn) + '걸음';
    if (game.practice) {
      panel('수레 동선', '다시 도착한 말림터', result, [
        ['원정 복귀', returnToJourney],
        ['다른 동선으로 다시 풀기', practice, 'minor']
      ]);
      return;
    }
    panel(
      '탐험대의 장비',
      '어떤 장비를 가져갈까?',
      (game.previous?.[0]?.gear ? '지난번에는 ' + (game.previous[0].gear === 'flask' ? '물병을' : '렌즈를') + ' 챙겼다. ' : '') +
      '렌즈로는 멀리 있는 단서를 봐. 물병을 고르면 광야에서 두 모금 더 마실 수 있어.',
      [
        [
          '관찰 렌즈',
          () => {
            game.gear = 'lens';
            save();
            finish('관찰 렌즈 · ' + result);
          },
          'rd-gear-lens'
        ],
        [
          '여분 물병',
          () => {
            game.gear = 'flask';
            save();
            finish('여분 물병 · ' + result);
          },
          'minor rd-gear-flask'
        ],
        ['다른 동선으로 다시 풀기', practice, 'minor']
      ],
      (body, ops) => body.insertBefore(newEl('p', result, 'rd-personal'), ops)
    );
  }
  function note(id, text, mark) {
    if (id === 'J') tone(390,132,0.23);
    if (id === 'S') tone(300,620,0.27);
    if (!s.flags[id]) {
      snapshot();
      s.flags[id] = true;
      s.notes.push(id);
      if (map.id === 'reeds' && Number.isInteger(mark)) (s.bank ||= {})[id] = mark;
      if (map.id === 'sea') delete s.guide;
      if (map.id === 'sea' && s.stepsBack?.length) s.stepsBack.at(-1)[2] = 1 + s.notes.length;
      spendTurn();
      save();
      refresh();
    }
    if (text) say(text, 5000);
  }
  function takePhoto() {
    const frogs = frogPositions(),
      range = game.gear === 'lens' ? 3.2 : 2.15;
    const frog = frogs
      .filter((f) => Math.hypot(f.x - s.x, f.y - s.y) <= range)
      .sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    if (!frog) {
      say('렌즈 너머로 너무 작다. 강가나 부엌에 가까이 가 보자.');
      return;
    }
    if (frog.h < 0.48) {
      miss = { ...frog, until: performance.now() + 2350 };
      dirty = true;
      say(frog.late ? '조금 늦었다. 물방울만 튀었다. 다음 도약을 한 동작씩 살펴보자.' :
        '조금 이르다. 뒷다리가 아직 접혀 있다. 한 동작씩 보면 다리가 펴진다.');
      frogMisses++;
      showDesertPlan();
      return;
    }
    if (s.flags[frog.id]) {
      say('이곳의 도약은 이미 기록했다. 다른 곳의 움직임을 찾자.');
      return;
    }
    miss = null;
    const shot = document.createElement('canvas');
    shot.width = 320;
    shot.height = 218;
    makeRoadArt(shot).draw(map, s, {
      lens:frog, frogs, route:[], shade:cellShade, sunSide:sunSide(), points:sites
    }, performance.now());
    snapshot();
    s.flags[frog.id] = true;
    s.shots.push({ id: frog.id, url: shot.toDataURL('image/jpeg', 0.72) });
    save();
    refresh();
    if (s.shots.length === 2) finish('두 사진은 다음 현장에서도 기록을 열어 다시 볼 수 있다.');
    else say('도약 한 장. 다음 장소에서 다른 한 장을 찾자.');
  }
  const proof = {
    R: '백성은 기다리다 모세에게 무슨 일이 생겼는지 모르겠다며 자신들을 이끌 신을 요구했다. 아론은 금고리를 받아 송아지를 만들었다. 출 32:1–4',
    T: '하나님은 백성이 명령을 떠나 송아지에게 절한 일을 말씀하셨다. 모세는 산 위에서 먼저 백성을 위해 간구했다. 출 32:7–14',
    V: '여호수아는 싸움으로, 모세는 노래로 들었다. 모세가 송아지와 춤을 직접 본 것은 진영에 가까이 내려온 뒤였다. 출 32:17–19'
  };
  const events = [
    ['산 위에서 백성을 위해 간구', 'T'],
    ['송아지와 춤을 직접 봄', 'V'],
    ['이튿날 다시 용서를 구함', 'N']
  ];
  function reconstruct() {
    // 맞은 칸은 유지한다. 남은 칸에 붙이는 순서와 마지막에 떼어 낼 자리도 저장한다.
    const seq = Array.isArray(s.sequence) ? s.sequence.slice(0,3) : [];
    const fixed = new Set(s.fixed || []);
    const free = () => events.findIndex((_,i)=>!seq[i]);
    const undoIndex = () => events.findLastIndex((_,i)=>seq[i] && !fixed.has(i));
    // 아이 흉내 50판 측정 (12-17), 8~10세: 조각 단추 셋이 모두 같은 금빛이라 첫 단추만 차례로 누르면 세 칸이 다 틀려 지워지고
    // 같은 순서를 되풀이했다. 한 번 틀린 뒤에는 (맞은 칸이 남아 있어도) 다음 빈칸에 맞는 조각만 금빛으로 두고 나머지 조각은 보통 색으로 한다.
    // 처음 고를 때는 그대로 둔다 (먼저 생각해 고르게). 새 문구 없음. 11~13세·14~19세는 그대로다.
    // 초점도 금빛 조각에 둔다 (보통 색 조각에 노란 초점 테가 붙지 않게. 창을 닫았다 다시 열 때는 panel()이 같게 한다).
    const young = window.OnyouCampaign?.tier?.() === 0;
    let missed = fixed.size > 0;
    panel(
      '출 32:11–19·30–32',
      '진영에 도착하기 전과 후',
      '산 위에서 들은 소식과 산 아래에서 직접 본 일을 시간 순서대로 놓아라.',
      [],
      (box, ops) => {
        const slots = newEl('ol',undefined,'rd-slots');
        const display = newEl('p',undefined,'rd-feedback');
        display.setAttribute('role','status');
        box.insertBefore(slots, ops);
        box.insertBefore(display, ops);
        function paint(message) {
          slots.replaceChildren();
          ops.replaceChildren();
          events.forEach((_,i)=>{
            const event = events.find(e=>e[1]===seq[i]);
            const li = newEl('li',event?event[0]:'기록을 놓을 자리');
            if(fixed.has(i)) {
              li.dataset.fixed = '';
              li.prepend('✓ ');
            } else if(!event&&message) li.className='rd-retry';
            slots.append(li);
          });
          display.textContent = message || (free()<0 ? '세 자리를 모두 채웠다.' : (free()+1)+'번째 자리에 놓을 기록을 고르자.');
          const want = young && missed && free() >= 0 ? events[free()][1] : null;
          const dim = want && !seq.includes(want);
          for (const [label,id] of [events[2],events[0],events[1]]) {
            if (!seq.includes(id)) ops.append(btn(label,()=>{
              seq[free()] = id;
              update();
            }, dim && id !== want ? 'rd-dim' : undefined));
          }
          if (free()<0) ops.append(btn('기록 대조',()=>{
            if(seq.join('')==='TVN') {
              finish('세 증언의 조사 순서 · '+s.notes.map(k=>map.signs[k]).join(' → '));
              return;
            }
            missed = true;
            events.forEach(([,id],i)=>{
              if(seq[i]===id)fixed.add(i);
              else seq[i]=null;
            });
            update((fixed.size?'맞은 한 자리는 남았다. ':'')+'출 32:11–14와 19절, 이튿날 30절을 다시 맞춰 보자.');
          }));
          if (undoIndex()>=0) ops.append(btn('마지막 조각 빼기',()=>{
            seq[undoIndex()]=null;
            update();
          },'minor'));
        }
        function update(message) {
          s.sequence = seq.slice();
          s.fixed = Array.from(fixed);
          save();
          paint(message);
          ops.querySelector('button:not(.rd-dim)')?.focus({preventScroll:true});
        }
        paint();
      }
    );
  }
  function interact(mark) {
    stop();
    if (dialog.open) return;
    if (game.finished) {
      journal();
      return;
    }
    if (s.water < 0) {
      exhausted();
      return;
    }
    if (s.wrap !== undefined) {
      finish(s.wrap);
      return;
    }
    switch (map.id) {
      case 'kiln':
        if (s.delivered && nightRound) lightResult();
        else if (s.delivered && villageWaits()) openVillage();
        else if (s.delivered) chooseGear();
        else if (!s.loaded && near('L') && dist(s.cart, sites.L) === 0) prepareBrick();
        else if (dist(s, s.cart) === 1) move(s.cart.x - s.x, s.cart.y - s.y);
        else if (nightRound) {
          const stand = kilnSolver.advise(s).stand;
          if (stand) enqueue(stand);
          else kilnHintStep();
        }
        else say(near('L') ? '작업대에 빈 수레를 대면 틀을 쓸 수 있다.' : map.hint);
        break;
      case 'reeds': {
        const id = nearbyBank();
        if (!id) {
          say('갈대에 시야가 가린다. 발판이나 높은 둑으로 이동하자.');
          break;
        }
        if (s.flags[id]) {
          if (Number.isInteger(mark)) {
            (s.bank ||= {})[id] = mark;
            save();
            refresh();
            tone(420,540,.2);
          } else if ($('rd-task').querySelector('.rd-bank')) refresh();
          else sight(id);
          break;
        }
        note(
          id,
          id === 'J'
            ? '강가 갈대 사이에 놓인 상자를 살펴보자. 출 2:3'
            : '누이가 떨어져 지켜본다. 바로의 딸이 상자를 열었다. 출 2:4–6',
          mark
        );
        if (s.flags.J && s.flags.S) finish('먼저 관찰한 자리 · ' + map.signs[s.notes[0]]);
        break;
      }
      case 'frogs':
        takePhoto();
        break;
      case 'sea': {
        if (!s.flags.A && !s.flags.H && s.x === sites['@'].x && s.y === sites['@'].y) {
          location.hash = 'crossing-journey';
          break;
        }
        if (near('E') && s.flags.A && s.flags.H) {
          celebrate();
          break;
        }
        const id = available('AH').find((k) => !s.flags[k]);
        if (id) {
          footprints = [];
          note(id, '일행이 뒤따른다. 발자국이 하나 더 이어졌다.');
        } else {
          const target = ['A', 'H'].filter(k => !s.flags[k]).sort((a,b) => dist(s, sites[a]) - dist(s, sites[b]))[0] || 'E';
          s.guide = { target, n:0 };
          save();
          refresh();
          say(target === 'E' ? '발자국을 따라 건너편 소고로 가자.' : map.signs[target] + '에서 친구가 답했다. 모래 위에 발자국이 나타났다.');
        }
        break;
      }
      case 'desert':
        if (near('E')) finish('남은 물 ' + s.water + '모금 · 들른 차양 ' + Object.keys(s.used).length + '곳');
        else if (tile(s.x, s.y) === ':') {
          const id = s.x + ',' + s.y;
          if (s.used[id]) {
            say(tour ? '이 차양에서는 이미 쉬어 갔다.' : '이 차양에 남겨 둔 물은 이미 챙겼다.');
            break;
          }
          fillFlask(false);
          say(tour ? '차양 그늘에서 쉬며 짐 속의 물로 물통을 채웠다.' : '쉬면서 물을 보충했다.');
        } else {
          // 고침 76: 알림만 띄우는 '그늘 살피기'를 눌렀다. 11세 이상도 이제부터 금빛을 '길 살피기'로 옮긴다 (showDesertPlan).
          if (!shadeAsked) { shadeAsked = true; refresh(); }
          say(
            cellShade(s.x, s.y)
              ? '지금 그늘에 서 있다. 해가 움직이기 전에 다음 길을 고르자.'
              : tour
                ? '현재 볕이 든 자리다. 그늘을 기다리거나 차양 아래에서 쉬어 갈 수 있다.'
                : '현재 볕이 든 자리다. 차양 아래에서 물을 채울 수 있다.'
          );
        }
        break;
      case 'ridge': {
        if (s.notes.length === 3) {
          reconstruct();
          break;
        }
        const ids = available('RTV'),
          id = ids.find((k) => !s.flags[k]) || ids[0];
        if (!id) {
          say(map.hint);
          break;
        }
        if (id === 'V' && dist(s, sites.V) > 0) {
          say('소리만 닿는다. 여호수아는 싸움, 모세는 노래로 들었다. 고갯마루 위에 직접 서 보자.', 5500);
          break;
        }
        note(id, proof[id]);
        panel(
          map.ref,
          map.signs[id],
          proof[id],
          [
            [
              s.notes.length === 3 ? '세 기록 재구성' : '지도 돌아가기',
              () => (s.notes.length === 3 ? reconstruct() : close())
            ]
          ],
          (box, ops) => {
            if (id === 'V') {
              const im = newEl('img');
              im.className = 'rd-witness';
              im.src = assets.tablets;
              im.alt = '산기슭 돌판 너머로 보이는 송아지와 진영';
              box.insertBefore(im, ops);
            }
          }
        );
        break;
      }
      case 'years': {
        const id = available('XYE')[0];
        if (!id) {
          say(map.hint);
          break;
        }
        if (id === 'E') {
          if (s.flags.X && s.flags.Y) finish('두 야영지를 지나 긴 행군을 마쳤다.');
          else say('이 길 앞에 아직 모이지 않은 일행이 있다.');
          break;
        }
        if (id === 'Y' && !s.flags.X) {
          say('첫 야영지의 일행이 아직 도착하지 않았다.');
          break;
        }
        if (s.flags[id]) {
          say('이곳을 떠난 기록이 남아 있다.');
          break;
        }
        if (!s.flags[id + 'rest'] && cloudUp()) {
          snapshot();
          spendTurn();
          save();
          refresh();
          say(cloudUp() ? '구름이 아직 내려와 머물지 않았다.' : '구름이 머문다. 이제 진을 치자.');
          break;
        }
        if (!s.flags[id + 'rest']) {
          snapshot();
          if (id === 'X') s.firstNight = s.turn % 12 >= 6;
          s.flags[id + 'rest'] = true;
          spendTurn();
          save();
          refresh();
          say(cloudUp() ? '진을 친 뒤 구름이 떠올랐다. 다시 누르면 출발한다.' :
            '구름이 머물러 진을 쳤다. 다음 하늘을 살피자.');
          break;
        }
        if (cloudUp()) {
          // 출발도 한 턴이므로, 기록한 뒤에는 구름이 다시 내려와 있을 수 있다.
          note(id);
          const camp = id === 'X' ? '첫째 야영지' : '둘째 야영지';
          say(cloudUp() ? camp + '에서 일행이 길을 나선다.' : '구름이 떴을 때 ' + camp + '를 떠났다.', 5000);
        } else {
          snapshot();
          spendTurn();
          save();
          refresh();
          say(cloudUp() ? '기다리던 구름이 떠올랐다. 다시 누르면 출발한다.' :
            '구름이 아직 머문다. 한 차례 기다렸다.');
        }
        break;
      }
    }
  }
  function celebrate() {
    panel(
      '홍해 건너편 · 『탐험대 이야기』',
      '바람 뒤에 남은 소리',
      '두 동료와 건넜어요. 소고를 세 번 쳐요. 불이 켜질 때 치면 친구와 박자가 맞아요.',
      [],
      (box, ops) => {
        modalClose = RoadTraces.drum(s, box, ops, tone, () => finish('두 갈래의 동료와 함께 건넜다.'));
      }
    );
  }
  let beatAudio;
  function tone(from, to, duration) {
    if (!game.sound || document.hidden) return;
    try {
      beatAudio ||= new AudioContext();
      const oscillator = beatAudio.createOscillator(), gain = beatAudio.createGain();
      oscillator.connect(gain);
      gain.connect(beatAudio.destination);
      const at = beatAudio.currentTime;
      oscillator.frequency.setValueAtTime(from,at);
      oscillator.frequency.exponentialRampToValueAtTime(to,at+duration);
      gain.gain.setValueAtTime(0.13,at);
      gain.gain.exponentialRampToValueAtTime(0.001,at+duration);
      oscillator.start();
      oscillator.stop(at+duration+0.01);
    } catch {}
  }
  function discoveryCard(place, bonus) {
    const card = newEl('figure', undefined, 'rd-secret');
    const sketch = newEl('canvas');
    sketch.width = sketch.height = 112;
    sketch.setAttribute('aria-hidden','true');
    makeRoadArt(sketch).sketch(place);
    const copy = newEl('figcaption');
    copy.append(newEl('strong','✧ ' + place.sketch.name), newEl('span',bonus || place.sketch.note));
    card.append(sketch,copy);
    return card;
  }
  function jumpPhotos(shots) {
    const row = newEl('div', undefined, 'rd-jumps');
    for (const photo of shots) {
      const img = newEl('img');
      const label = photo.id === 'F' ? '강가' : '부엌';
      img.src = photo.url;
      img.alt = label + '에서 뛰는 개구리';
      const frame = newEl('figure');
      frame.append(img,newEl('figcaption',label));
      row.append(frame);
    }
    return row;
  }
  function reedsPair(order, marks) {
    const fig = newEl('figure', undefined, 'rd-river');
    const image = newEl('canvas');
    image.width = 540; image.height = 156;
    image.setAttribute('role','img');
    image.setAttribute('aria-label','낮은 발판 앞 물결과 높은 둑에서 갈대 사이 상자를 지켜보는 누이');
    const riverArt = makeRoadArt(image);
    const positions = order?.length === 2 ? order : ['J','S'];
    const slide = newEl('input');
    slide.type='range'; slide.min=0; slide.max=100; slide.value=50;
    slide.setAttribute('aria-label','두 시점을 견주는 관찰경');
    const status = newEl('figcaption');
    const pair = positions.map(id => roadMaps[1].signs[id]).join(' → ');
    function redraw() {
      const x = Number(slide.value);
      const id = x<40 ? positions[0] : x>60 ? positions[1] : '';
      riverArt.reedsPair(positions,x);
      status.textContent = id==='J' ? '낮은 발판 · 갈대 사이의 물결' :
        id==='S' ? '높은 둑 · 상자와 지켜보는 누이' : pair+' · 막대로 견주기';
      status.textContent += RoadTraces.annotate(image, positions, x, marks);
      slide.setAttribute('aria-valuetext',status.textContent);
    }
    slide.addEventListener('input',redraw);
    image.addEventListener('pointerdown',e=>{
      if (e.button!==0 || !e.isPrimary) return;
      const r = image.getBoundingClientRect();
      const side=(e.clientX-r.left)<r.width/2 ? '0' : '100';
      slide.value = side===slide.value ? '50' : side;
      redraw();
    });
    redraw();
    fig.append(image, status, slide);
    return fig;
  }
  // 두 번째 야영지의 선택 관찰. 이 창은 하늘·턴·일행의 진행을 바꾸지 않는다.
  function compareCamp() {
    if (campButton.hidden || map.id !== 'years' || !near('Y')) return;
    const phase = campPhase('Y'), high = cloudUp();
    const gear = game.gear, tier = window.OnyouCampaign?.tier?.();
    const young = tier === 0, older = tier === 2;
    const first = '첫째 진 · 진을 칠 때';
    const second = '둘째 진';
    const hand = s.turn % 2;
    const have = s.campChecks?.[phase] === true;
    const water = gear==='flask' && !have && !s.sharedFlask;
    const lens = gear==='lens' && !have;
    const seen = new Set();
    let look=-1, given=false, studying=water || lens, done=have;
    const explanation = {
      meet:'구름이 아직 내려와 머물지 않았고, 일행도 아직 오는 중이다. 구름이 머물면 그때 진을 치자.',
      pitch:'첫 진처럼 구름이 장막에 닿았다. 짐을 내려놓고 진을 치자.',
      wait:'짐이 장막 옆에 있고 구름도 아직 머문다. 조금 더 쉬자.',
      leave:'구름과 장막 사이로 하늘이 보인다. 잠시 쉬었던 일행과 출발하자.'
    }[phase];
    const choices = [
      ['meet','구름이 머물 때까지 기다리기'],
      ['pitch','짐 내려 진 치기'],
      ['wait','이대로 쉬기'],
      ['leave','짐 메고 출발하기']
    ];
    const skyText = high ? '지붕과 구름 사이에 하늘이 보인다.' : '구름이 지붕 가까이 머문다.';
    const people = phase==='meet' ? '모이는 중' : phase==='pitch' ? '막 도착' :
      phase==='wait' ? '짐을 내려놓음' : '쉬고 짐을 멤';
    panel('탐험대 이야기 · 둘째 야영지','수첩에 남길 메모','',[],(box,ops)=>{
      box.classList.add('rd-watch');
      const stage=newEl('div',undefined,'rd-look');
      const picture=newEl('canvas');
      picture.width=720;picture.height=312;
      picture.setAttribute('role','img');
      const status=newEl('p','', 'rd-answer');
      status.setAttribute('role','status');
      const question=newEl('p','', 'rd-question');
      const buttons=newEl('div',undefined,'rd-spots');
      const tool=newEl('button',water?'물병':lens?'렌즈':'두 하늘','rd-tool');
      const guide=btn('그림 설명',()=>{ status.textContent=description(); },'minor');
      const back=btn('지도 돌아가기',close,'minor');
      const teach=btn('판단 도움',()=>{ status.textContent=explanation; },'minor');
      const legend=newEl('div',undefined,'rd-legend');
      stage.append(picture,buttons,tool);
      box.insertBefore(question,ops);
      box.insertBefore(stage,ops);
      box.insertBefore(legend,ops);
      box.insertBefore(status,ops);
      const painter=makeRoadArt(picture,()=>{});
      function description() {
        if (studying && water) return given ? '두 친구 모두 물병을 들고 있다.' :
          (hand ? '왼쪽' : '오른쪽')+' 친구는 물병을 들었고 다른 친구가 빈손을 내밀고 있다.';
        return '첫째 진은 장막에 구름이 닿아 있다. 둘째 진은 '+skyText+' 일행은 '+people+'.';
      }
      function paint() {
        painter.campScene({night:s.turn%12>=6, firstNight:!!s.firstNight,lift:high,
          phase,water:studying && water,offered:given,look,hand});
        picture.setAttribute('aria-label',description());
      }
      function decide() {
        studying=false;
        look=-1;
        tool.hidden=buttons.hidden=true;
        legend.replaceChildren(newEl('span',first),newEl('span',second+' · '+people));
        paint();
        question.textContent= done ? '둘째 진에서 내가 남긴 메모' : '지금 하늘과 일행을 보고 다음 행동을 고르자.';
        status.textContent=done ? explanation : young ? explanation : older ?
          '구름의 높이와 일행의 짐을 함께 살피자.' : skyText;
        ops.replaceChildren();
        if(!done) {
          // 어린이는 두 그림의 차이를 먼저 보여 주고 선택지를 두 개로 줄인다.
          const alternative={meet:'leave',pitch:'leave',wait:'leave',leave:'wait'}[phase];
          for(const [id,name] of choices) {
            if(young && id!==phase && id!==alternative) continue;
            ops.append(btn(name,()=>{
              if(id!==phase) {
                status.textContent = id==='leave' && phase==='meet' ? '아직 이곳에 짐을 풀기 전이다. 구름이 내려와 머무는지 먼저 지켜보자.' :
                  '짐과 하늘을 다시 보자. '+(young ? explanation : skyText+' 일행은 '+people+'.');
                return;
              }
              if(!s.campChecks || typeof s.campChecks!=='object' || Array.isArray(s.campChecks)) s.campChecks={};
              s.campChecks[phase]=true;
              done=true;
              save();refresh();tone(390,510,0.16);
              decide();
              back.focus();
            }));
          }
          ops.append(guide,teach);
        }
        ops.append(back);
      }
      function examine(i) {
        if(!studying || given) return;
        if (water) {
          if(i!==hand) { status.textContent='그 친구는 물병을 들고 있다. 빈손을 찾자.'; return; }
          given=true;s.sharedFlask=true;save();refresh();
          paint();
          status.textContent='빈손으로 물병을 받았다. 이제 두 진의 하늘을 살펴보자.';
          tool.hidden=buttons.hidden=true;
          const next=btn('두 하늘 견주기',()=>{decide();ops.querySelector('button').focus();});
          ops.replaceChildren(next,back);next.focus();
          return;
        }
        look=i;
        seen.add(i);
        paint();
        status.textContent=(i ? '둘째 진 · '+skyText : '첫째 진 · 구름이 장막에 닿았다.')+
          (seen.size<2?' 다른 쪽도 렌즈로 살펴보자.':'');
        buttons.children[i].setAttribute('aria-pressed','true');
        if (seen.size===2 && !ops.querySelector('.rd-choose')) {
          const choose=btn('짐과 하늘 판단하기',()=>{decide();ops.querySelector('button').focus();},'rd-choose');
          ops.prepend(choose);
          choose.focus();
        }
      }
      modalClose=()=>box.classList.remove('rd-watch');
      if(!studying) {decide();return;}
      question.textContent=water ? '빈손을 내민 친구에게 물병을 건네자.' : '렌즈로 두 진의 구름과 장막을 차례로 살펴보자.';
      status.textContent=water ? '물병을 끌어 주거나 친구를 누르자.' : '렌즈를 옮기거나 양쪽을 한 번씩 누르자.';
      for(let i=0;i<2;i++){
        const part=btn(water ? (i?'오른쪽 친구':'왼쪽 친구') : (i?'둘째 진 구름':'첫째 진 구름'),()=>examine(i));
        if(!water) part.setAttribute('aria-pressed','false');
        buttons.append(part);
      }
      ops.append(guide,back);
      let grip=null;
      tool.onpointerdown=e=>{
        if(e.button!==0 || !e.isPrimary) return;
        grip={id:e.pointerId,x:e.clientX,y:e.clientY};
        tool.setPointerCapture(e.pointerId);
      };
      tool.onpointermove=e=>{
        if(grip?.id!==e.pointerId) return;
        tool.style.translate=(e.clientX-grip.x)+'px '+(e.clientY-grip.y)+'px';
      };
      tool.onpointerup=e=>{
        if(grip?.id!==e.pointerId) return;
        const moved=Math.hypot(e.clientX-grip.x,e.clientY-grip.y)>7;
        grip=null;tool.style.translate='';
        if (!moved) return;
        const r=picture.getBoundingClientRect();
        if(e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom)
          examine(e.clientX < r.left+r.width/2 ? 0 : 1);
        else status.textContent='그림 위에 놓아 보자. 그림을 직접 눌러도 된다.';
      };
      tool.onlostpointercapture=()=>{grip=null;tool.style.translate='';};
      tool.onclick=()=>{if(!given && studying && seen.size<2)buttons.children[seen.has(0)?1:0].focus();};
      paint();
    });
    if (studying) dialogBody.querySelector('.rd-spots button').focus();
  }
  // 탐험 입구(시간표 첫 화면)로 나간다. 원정 메뉴와 8~10세 '길 끝의 기록'이 함께 쓴다.
  function toEntrance() {
    save();
    location.assign(window.OnyouCampaign.home('home'));
  }
  function journal() {
    // 아이 흉내 50판 (run71, 12-17), 8~10세: 일곱 현장을 다 마친 '길 끝의 기록'에는 '지도 돌아가기'만 있어,
    // 지도의 금빛 '여정 기록 열기'와 이 창 사이를 맴돌았다 (나가는 길은 ☰ 메뉴 안의 '탐험 입구'뿐이었다).
    // 8~10세에는 메뉴의 '탐험 입구'를 이 창에 금빛으로 꺼내 두고 '지도 돌아가기'는 보통 색으로 둔다. 새 문구 없음, 11세 이상은 그대로.
    const exit = game.finished && !tour && window.OnyouCampaign?.tier?.() === 0;
    panel(
      '출애굽기 원정',
      game.finished ? '길 끝의 기록' : '길에서 남긴 기록',
      game.entries.length ? '' : '아직 첫 현장을 걷고 있다.',
      exit ? [['탐험 입구', toEntrance], ['지도 돌아가기', close, 'minor']] : [['지도 돌아가기', close]],
      (box, ops) => {
        const found = game.entries.filter(e => e.sketch).length + Number(!game.finished && !!s.sketch);
        box.insertBefore(newEl('p','탐험대 비밀 그림 ' + found + ' / 7' + (!game.finished && s.sketch ? ' · ' + map.sketch.name : ''),'rd-discovery'), ops);
        if (!game.finished && s.sketch) box.insertBefore(discoveryCard(map), ops);
        if (game.previous?.length) {
          const last = newEl('details');
          last.append(newEl('summary', '이전 원정의 발자국'));
          const previousGear = game.previous[0]?.gear;
          if (previousGear && game.gear) {
            const name = gear => gear === 'lens' ? '관찰 렌즈' : '여분 물병';
            const current = game.entries[desertIndex]?.extra;
            last.append(newEl('p', '지난 장비 ' + name(previousGear) + ' · 이번 장비 ' + name(game.gear), 'rd-personal'));
            if (current) last.append(newEl('p', '이번 광야 · ' + current, 'rd-personal'));
          }
          for (const [i, v] of game.previous.entries())
            last.append(newEl('p', roadMaps[i].title + ' · ' + (v.extra || v.turn + '걸음')));
          box.insertBefore(last, ops);
        }
        for (const [i, entry] of game.entries.entries()) {
          const d = newEl('details'),
            sum = newEl('summary', roadMaps[i].title + '  ·  ' + roadMaps[i].ref);
          d.append(sum, newEl('p', roadMaps[i].story));
          if (entry.walk) d.append(newEl('p','『탐험대 이야기』','rd-personal'),walkStrip(entry.walk));
          else d.append(newEl('p', entry.extra, 'rd-personal'));
          if (entry.sketch) d.append(discoveryCard(roadMaps[i]));
          if (entry.id === 'reeds') d.append(reedsPair(entry.notes, entry.bank));
          if (entry.id === 'sea') {
            const echo = RoadTraces.review(entry.rhythm);
            if (echo) d.append(echo);
          }
          if (entry.shots?.length) d.append(jumpPhotos(entry.shots));
          box.insertBefore(d, ops);
        }
      }
    );
  }
  function menu() {
    if (nightRound) {
      panel('등불 도전', map.title, '도전을 끝내면 아까 걷던 곳으로 돌아가요.', [
        ['계속하기',close],['이 현장 다시 시작',()=>startNight(nightRound.route.index),'minor'],
        ['세 길 보기',lanternMenu,'minor'],['소리 '+(game.sound?'끄기':'켜기'),toggleSound,'minor'],
        ['도전 끝내기',leaveNight,'minor']
      ]);
      return;
    }
    if (tour) {
      panel(practiceDesert ? '따로 걷기' : '후반 원정', '수르 광야', '이 기기에 자동 저장된다.', [
        ['지도 돌아가기', close],
        ['소리 ' + (game.sound ? '끄기' : '켜기'), toggleSound],
        ['현장 다시 걷기', restart, 'minor'],
        ['원정 화면으로', () => leaveTour('campaign'), 'minor']
      ]);
      return;
    }
    panel('출애굽기', '원정 메뉴', '이 기기에 자동 저장된다.', [
      ['지도 돌아가기', close],
      ['탐험 입구', toEntrance, 'minor'],
      ['나일강 부두 탐험', () => { close(); document.getElementById('cx-quay').click(); }],
      ['물벽 사이로', () => { location.hash = map.id === 'sea' ? 'crossing-journey' : 'crossing'; }],
      [
        '소리 ' + (game.sound ? '끄기' : '켜기'),
        toggleSound,
        'minor'
      ],
      ...(map.id === 'frogs'
        ? [
            [
              '도약 한 동작씩 ' + (manual ? '끄기' : '켜기'),
              () => {
                manual = !manual;
                close();
                refresh();
                say(
                  manual
                    ? 'F 또는 한 동작 버튼으로 개구리를 한 프레임씩 움직인다.'
                    : '개구리가 다시 움직인다.'
                );
              },
              'minor'
            ]
          ]
        : []),
      ...(game.practice
        ? [['원정 복귀', returnToJourney, 'minor']]
        : game.bestKiln
          ? [['수레 동선 다시 풀기', practice, 'minor']]
          : []),
      ...(!game.finished
        ? [
            [
              '이 현장 다시 시작',
              () =>
                panel('현장 재시도', '출발점으로 돌아갈까?', '앞서 마친 현장과 장비는 보관된다.', [
                  ['다시 시작', restart],
                  ['계속 걷기', close, 'minor']
                ]),
              'minor'
            ]
          ]
        : []),
      ...(game.finished
        ? [
            [
              '다른 장비로 다시 걷기',
              () => {
                const previous = game.entries,
                  best = game.bestKiln;
                const audio = game.sound;
                game = fresh();
                game.previous = previous;
                game.lastDesert = previous[desertIndex]?.trail;
                game.bestKiln = best;
                game.sound = audio;
                close();
                bind();
                save();
                refresh();
                tune();
              },
              'minor'
            ]
          ]
        : []),
      [
        '기존 아홉 현장 열기',
        () => {
          location.hash = 'guided';
        },
        'minor'
      ]
    ]);
  }
  function tickFrog() {
    stop();
    manual = true;
    miss = null;
    frogClock += 0.25;
    refresh();
    say('F로 한 동작씩 움직이고 셔터로 사진을 찍는다.');
  }
  function help() {
    panel(
      map.place + ' · ' + map.ref,
      '조작과 단서',
      map.hint,
      [
        ['지도 돌아가기', close],
        ...(map.id === 'frogs'
          ? [
              [
                '도약 한 동작씩',
                () => {
                  close();
                  tickFrog();
                },
                'minor'
              ]
            ]
          : [])
      ],
      (box, ops) => {
        if (map.id==='desert') box.insertBefore(newEl('p',
          '길게 짚거나 G로 길을 살핀다. 둥근 볕, 세모 그늘, 파란 물방울은 한 모금을 쓸 자리다. 걷는 중에 G나 Esc로 멈춘다.','rd-helptext'),ops);
        if (map.id==='kiln') box.insertBefore(newEl('p',
          '‘도움’ 단추를 누를 때마다 목적지, 막는 칸, 다음에 설 자리를 하나씩 더 보여 준다. 키보드로는 H다.','rd-helptext'),ops);
        box.insertBefore(
          newEl(
            'p',
            '지면을 누르면 빈 길을 따라 걷는다. 수레 바로 옆에서 수레를 누르거나 방향키로 밀 수 있다. 키보드의 Space는 상호작용, Z는 한 수 되돌리기, 광야에서 T는 그늘 기다리기다.',
            'rd-helptext'
          ),
          ops
        );
        box.insertBefore(
          newEl(
            'p',
            '지도·도구·동료의 이동은 탐험대의 재구성이다. 사건의 본문은 기록에서 확인한다.',
            'rd-helptext'
          ),
          ops
        );
      }
    );
  }
  const roadHint = root.querySelector('.rd-foot span'), plainHint = roadHint.textContent;
  const planButton = btn('길 살피기', ()=>{
    if (!plan && !walking && restSpot(s)) waterBreak();
    else togglePlan();
  }, 'rd-plan-button');
  planButton.setAttribute('aria-keyshortcuts','G');
  $('rd-book').before(planButton);
  const planBoard = newEl('div',undefined,'rd-plan');
  const mapKey = newEl('div',undefined,'rd-map-key');
  mapKey.setAttribute('aria-hidden','true');
  for (const [mark,name] of [['sun','볕'],['shade','그늘'],['drink','한 모금 씀']]) {
    mapKey.append(newEl('i',undefined,'rd-'+mark),name);
  }
  $('rd-env').after(mapKey);
  const planInfo = newEl('span',undefined,'rd-plan-info');
  planInfo.setAttribute('role','status');
  const goEnd = btn('',()=>openPlan(sites.E, false));
  const goShade = btn('차양 쪽',()=>openPlan(nearestAwning(), false));
  const goStep = btn('',()=>followPlan(true));
  const goAll = btn('',()=>followPlan(false),'rd-follow');
  const planRest = btn('',()=>{
    if (restSpot(s)) { waterBreak(); return; }
    const target = plan.target;
    if (waitInPlace()) { openPlan(target, false); focusRoad(planRest); }
  });
  planBoard.append(goEnd,goShade,planRest,goStep,goAll,btn('직접 걷기',closePlan),planInfo);
  root.querySelector('.rd-dashboard').append(planBoard);
  const frameButton = btn('한 동작', tickFrog, 'rd-freeze');
  const waitButton = btn('그늘 기다리기', waitInPlace, 'rd-wait');
  const campButton = btn('하늘 비교', compareCamp, 'rd-camp');
  $('rd-act').after(frameButton, waitButton, campButton);
  const hintButton = btn('도움 ○○○', kilnHintStep, 'rd-hint');
  hintButton.id = 'rd-hint';
  hintButton.hidden = true;
  hintButton.setAttribute('aria-label', '도움');
  hintButton.setAttribute('aria-keyshortcuts', 'H');
  // 지도를 가리지 않게 조작 줄의 되돌리기 앞에 둔다 (광야의 '그늘 기다리기'와 같은 자리, GPT 검토 1-6).
  campButton.after(hintButton);
  $('rd-menu').onclick = menu;
  $('rd-book').onclick = () => nightRound ? lanternMenu() : journal();
  const nightButton = btn('등불 도전',lanternMenu,'rd-night');
  nightButton.id = 'rd-night';
  nightButton.setAttribute('aria-haspopup','dialog');
  nightButton.prepend(lamps(1,1));
  $('rd-env').after(nightButton);
  $('rd-help').onclick = help;
  $('rd-find').onclick = discover;
  const act = $('rd-act');
  // 수레를 밀고 곧바로 누르면 브라우저가 click을 생략할 수 있다.
  // 작업대에 빈 수레가 있을 때만 짧은 탭을 받는다. 다른 현장의 길게 누르기는 그대로 둔다.
  const atBench = () => map.id === 'kiln' && !game.finished && !dialog.open &&
    !s.loaded && !s.delivered && near('L') && dist(s.cart, sites.L) === 0;
  let clayTouch;
  act.addEventListener('touchstart', e => {
    clayTouch = e.touches.length === 1 && atBench() ? e.touches[0] : null;
  }, {passive:true});
  act.addEventListener('touchcancel', () => { clayTouch = null; });
  act.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (clayTouch && (!t || e.touches.length !== 1 ||
        Math.hypot(t.clientX - clayTouch.clientX, t.clientY - clayTouch.clientY) > 10)) clayTouch = null;
  }, {passive:true});
  act.addEventListener('touchend', e => {
    const start = clayTouch, t = e.changedTouches[0];
    clayTouch = null;
    if (!start || !t || !e.cancelable || e.touches.length || start.identifier !== t.identifier || !atBench()) return;
    if (Math.hypot(t.clientX - start.clientX, t.clientY - start.clientY) > 10 ||
        !act.contains(document.elementFromPoint(t.clientX, t.clientY))) return;
    e.preventDefault();
    act.focus({preventScroll:true});
    act.click();
  }, {passive:false});

  let suppressClick = false;
  function cancelWatch() {
    if (!watch) return;
    clearInterval(watch.interval);
    watch = null;
    act.classList.remove('rd-held');
  }
  function startWatch() {
    if (map.id !== 'years' || game.finished || dialog.open || s.wrap !== undefined || watch) return false;
    const id = available('XYE')[0];
    if (!id || id === 'E' || s.flags[id] || (id === 'Y' && !s.flags.X)) return false;
    if (s.flags[id+'rest'] && cloudUp()) return false;
    stop();
    watch = { id, advanced: false, ticking: false };
    act.classList.add('rd-held');
    watch.interval = setInterval(() => {
      if (document.hidden || dialog.open || available('XYE')[0] !== id) return cancelWatch();
      watch.advanced = true;
      watch.ticking = true;
      interact();
      watch.ticking = false;
      // 실제 한 턴씩 기다리고, 출발 결정은 손을 떼고 다시 누를 때만 받는다.
      if (s.flags[id+'rest'] && cloudUp()) {
        clearInterval(watch.interval);
        act.classList.remove('rd-held');
        say('구름이 떠올랐다. 손을 떼고, 출발할 때 다시 누르자.');
      }
    }, 480);
    return true;
  }
  act.addEventListener('pointerdown', (e) => {
    suppressClick = false;
    if (e.isPrimary && e.button === 0 && startWatch()) act.setPointerCapture(e.pointerId);
  });
  act.addEventListener('pointerup', () => {
    suppressClick = !!watch?.advanced;
    cancelWatch();
  });
  act.addEventListener('pointercancel', cancelWatch);
  act.addEventListener('contextmenu', (e) => { if (watch) e.preventDefault(); });
  addEventListener('blur', cancelWatch);
  act.onclick = (e) => {
    if (!suppressClick || e.detail === 0) interact();
    suppressClick = false;
  };
  addEventListener('keydown', (e) => {
    if (e.key !== ' ' || dialog.open || e.altKey || e.ctrlKey || e.metaKey ||
        ![act, canvas, document.body].includes(e.target)) return;
    if (watch || (!e.repeat && startWatch())) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  });
  addEventListener('keyup', (e) => {
    if (e.key !== ' ' || !watch) return;
    const tap = !watch.advanced;
    cancelWatch();
    e.preventDefault();
    if (tap) interact();
  });

  $('rd-undo').onclick = undo;
  $('rd-zoom').onclick = () => {
    dirty = true;
    zoom = !zoom;
    $('rd-zoom').setAttribute('aria-pressed', String(zoom));
  };
  // 수레에서 시작한 드래그만 따로 읽는다. 한 번에 한 칸, 판정은 방향키와 같다.
  let pull = null, pushed = false;
  // 짧게 짚으면 바로 걷고, 오래 짚으면 그 칸까지 드는 물부터 본다.
  let checking;
  function clearCheck() {
    clearTimeout(checking?.timer);
    checking = null;
  }
  canvas.addEventListener('pointermove',e=>{
    if (checking?.id === e.pointerId && Math.hypot(e.clientX-checking.x,e.clientY-checking.y)>14) {
      if (checking.preview) refresh();
      clearCheck();
    }
  });
  canvas.addEventListener('pointerup',e=>{
    if (checking?.id!==e.pointerId) return;
    const step=checking.preview;
    clearCheck();
    if (step && plan && !dialog.open) followPlan(true);
  });
  canvas.addEventListener('pointercancel',clearCheck);
  canvas.addEventListener('contextmenu',e=>{if (map.id==='desert') e.preventDefault();});
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button!==0) return;
    pushed = false;
    pull = null;
    if (map.id==='desert' && !plan && !game.finished && s.wrap===undefined && s.water>=0) {
      const cell=art.cellAt(e.clientX,e.clientY);
      if (!cell) return;
      clearCheck();
      canvas.setPointerCapture(e.pointerId);
      checking={id:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
        pushed=true;
        openPlan(cell,false);
        if (plan) {
          checking.preview = true;
          $('rd-inventory').textContent='놓으면 '+goStep.textContent+' · 손을 옮기면 멈춰요.';
        }
      },420)};
      return;
    }
    const target = cartPreview();
    if (!target || game.finished || dialog.open || !art.cellAt(e.clientX,e.clientY)) return;
    const box = canvas.getBoundingClientRect();
    const start = art.projected(s.cart.x,s.cart.y), end = art.projected(target.x,target.y);
    const vx = end.x-start.x, vy = end.y-start.y;
    if (Math.hypot(e.clientX-box.left-start.x,e.clientY-box.top-start.y+7) > Math.max(19,Math.abs(vx)*.58)) return;
    stop();
    pull = {id:e.pointerId,x:e.clientX,y:e.clientY,vx,vy,cart:s.cart,dx:s.cart.x-s.x,dy:s.cart.y-s.y};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!pull || e.pointerId!==pull.id) return;
    const {x,y,vx,vy,cart,dx,dy}=pull;
    pull=null;
    const ax=e.clientX-x, ay=e.clientY-y;
    const d=Math.hypot(ax,ay);
    if (d<10) return;
    pushed=true;
    if (cart!==s.cart || cart.x!==s.x+dx || cart.y!==s.y+dy || dialog.open) return;
    if (ax*vx+ay*vy < .74*d*Math.hypot(vx,vy)) {
      say('수레 뒤에 서서 화살표 쪽으로 밀어 보자.');
      return;
    }
    move(dx,dy);
  });
  canvas.addEventListener('lostpointercapture', e=>{ if (e.pointerId===pull?.id) pull=null; });
  canvas.addEventListener('click', (e) => {
    if (pushed && e.detail) { pushed=false; return; }
    const p = art.cellAt(e.clientX, e.clientY);
    if (p && plan) openPlan(p);
    else if (p && findable() && dist(p, map.sketch) === 0) discover();
    else if (p) enqueue(p);
  });
  root.querySelectorAll('[data-go]').forEach(
    (b) =>
      (b.onclick = () => {
        stop();
        move(...dirs[b.dataset.go]);
      })
  );
  root.querySelectorAll('[data-go]').forEach((b) => {
    b.dataset.name = b.getAttribute('aria-label');
    const arrow = newEl('i');
    arrow.setAttribute('aria-hidden', 'true');
    b.replaceChildren(arrow);
  });
  const keys = {
    ArrowUp: 'n',
    w: 'n',
    ArrowRight: 'e',
    d: 'e',
    ArrowDown: 's',
    s: 's',
    ArrowLeft: 'w',
    a: 'w'
  };
  let lastKey = 0;
  addEventListener('keydown', (e) => {
    if (dialog.open || window.VillageShell?.isOpen || e.ctrlKey || e.metaKey || e.altKey || document.hidden) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (map.id==='desert' && (k==='g' || (k==='Escape' && (plan || walking)))) {
      e.preventDefault();
      if (!e.repeat) togglePlan();
    } else if (keys[k]) {
      e.preventDefault();
      if (e.repeat && performance.now() - lastKey < stepMs) return;
      lastKey = performance.now();
      stop();
      move(...dirs[keys[k]]);
    } else if (k === 'z') {
      e.preventDefault();
      undo();
    } else if (k === ' ' && (e.target === canvas || e.target === document.body)) {
      e.preventDefault();
      if (!e.repeat) interact();
    } else if (k === 'f' && map.id === 'frogs') {
      e.preventDefault();
      tickFrog();
    } else if ((k === 't' || k === '.') && map.id === 'desert') {
      e.preventDefault();
      waitInPlace();
    } else if (k === 'h' && !hintButton.hidden) {
      e.preventDefault();
      if (!e.repeat) kilnHintStep();
    }
  });
  new ResizeObserver(() => { dirty = true; }).observe(canvas);
  reduced.addEventListener('change', () => {
    if (reduced.matches) manual = true;
    prevTime = null;
    dirty = true;
    refresh();
  });
  addEventListener('hashchange', () => location.reload());
  // 뒤로 가기로 돌아온 화면은 그 사이 다른 화면이 남긴 기록을 다시 읽는다.
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    try {
      if (localStorage.getItem(key) !== storedRaw) location.reload();
    } catch {}
  });
  document.addEventListener('visibilitychange', () => {
    clearCheck();
    stop();
    prevTime = null;
    tune();
  });
  addEventListener('storage', (e) => {
    if (e.key !== key) return;
    stop();
    if (dialog.open) close();
    const enabled = game.sound;
    if (nightRound) {
      zoom = nightRound.original.zoom;
      nightRound = null;
      kilnAheadMemo.clear();
      $('rd-zoom').setAttribute('aria-pressed',String(zoom));
    }
    $('rd-kiln-route')?.remove();
    game = load();
    if (!enabled || window.OnyouCampaign?.sound() === false) game.sound = false;
    bind();
    motion = null;
    refresh();
    tune();
  });
  $('rd-village').onclick = () => openVillage();
  refresh();
  tune();
  raf = requestAnimationFrame(frame);
  // 처음 들어온 고센 (수레를 아직 한 번도 밀지 않았고 마을에서 모형을 펴기 전): 3D 마을부터 연다.
  const villageFirst = villageOpenable() && !window.VillageShell.prefersPaper && !s.turn && !s.delivered && !game.entries.length && !['puzzle', 'return', 'done'].includes(window.VillageShell.step());
  if (tour) {
    $('rd-book').hidden = true;
    root.querySelector('.rd-word').lastChild.textContent = practiceDesert ? ' 수르 광야' : ' 후반 원정 · 광야';
    if (s.wrap !== undefined) finish(s.wrap);
    else if (s.water < 0) exhausted();
    else if (!s.turn) say('땅을 짚으면 그곳까지 걸어요. 길게 짚어 물과 그늘을 먼저 보고, 놓으면 한 걸음만 가요.', 8500);
  } else if (location.hash === '#road-arrival' && !game.finished && map.id === 'sea') {
    try {
      const crossing = JSON.parse(localStorage.getItem('onyou.crossing.v1'));
      if (crossing?.ended && crossing.traveler) finish('물벽 사이로 · ' + (crossing.light ? '세 사람' : '두 사람') + '이 함께 건넜다.');
    } catch {}
  } else if (game.finished) journal();
  else if (map.id === 'desert' && s.water < 0) exhausted();
  else if (villageFirst) openVillage();
})();
