(() => {
  'use strict';
  // 후반 원정에서 들어온 길: 수르 광야의 그늘 지도 하나만 걷고 마라의 물가(본편)로 돌아간다.
  // 그늘을 기다릴지 볕길로 곧장 갈지는 세 친구의 일이다. 본문의 사건은 본편에서 그대로 읽는다.
  const tour = location.hash === '#desert-campaign' && window.OnyouCampaign ? window.OnyouCampaign : null;
  if (!['#road', '#road-arrival'].includes(location.hash) && !tour) return;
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
  root.innerHTML = `<div class="rd-shell"><header class="rd-top"><div class="rd-word"><span aria-hidden="true">✧</span> 구름을 따라</div><nav><button id="rd-book">기록</button><button id="rd-menu" aria-label="원정 메뉴">☰</button></nav></header>
    <main class="rd-main"><div class="rd-heading"><div><p id="rd-place"></p><h1 id="rd-title"></h1></div><div class="rd-marker" id="rd-progress"></div></div>
    <div class="rd-frame"><canvas id="rd-world" tabindex="0" aria-label="탐험 지도. 방향키로 걷고 스페이스로 상호작용"></canvas>
    <button hidden id="rd-find">✧ 반짝임 살피기</button><button id="rd-zoom" aria-pressed="false" aria-label="지도 크기 바꾸기">⤢</button><div class="rd-env" id="rd-env"></div><div id="rd-toast" role="status"></div></div>
    <div class="rd-dashboard"><div class="rd-objective"><span id="rd-objective-label">지금 할 일</span><p id="rd-task"></p><div id="rd-inventory"></div></div>
    <div class="rd-controls"><div class="rd-pad" aria-label="걸을 방향"><button data-go="n" aria-label="북쪽으로 한 걸음">↗︎</button><button data-go="w" aria-label="서쪽으로 한 걸음">↖︎</button><button data-go="e" aria-label="동쪽으로 한 걸음">↘︎</button><button data-go="s" aria-label="남쪽으로 한 걸음">↙︎</button></div><div class="rd-actions"><button id="rd-act"></button><button id="rd-undo" aria-label="한 수 되돌리기">↶ 되돌리기</button></div></div></div>
    <footer class="rd-foot"><span>지면 터치로 이동 · 방향키 / WASD · Space</span><button id="rd-help">조작과 단서</button></footer></main>
    <dialog id="rd-dialog"><div id="rd-dialog-body"></div></dialog></div>`;
  const $ = (id) => document.getElementById(id);
  root.querySelector('.rd-dashboard').after($('rd-toast'));
  const canvas = $('rd-world'),
    art = makeRoadArt(canvas, () => { dirty = true; }),
    dialog = $('rd-dialog'),
    dialogBody = $('rd-dialog-body');
  const tourTier = tour ? tour.tier() : null;
  const key = tour ? tour.desertKey(tourTier === null ? 'x' : tourTier) : 'onyou.exodus.road.v1',
    dirs = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
  const blocked = '#^P~Br',
    stepMs = 175;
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
  function load() {
    try {
      const a = JSON.parse(localStorage.getItem(key));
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
      )
        return a;
    } catch {}
    return fresh();
  }
  let game = load(),
    map,
    sites,
    s,
    route = [],
    motion = null,
    zoom = false,
    bump = null,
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
    map = roadMaps[game.i];
    sites = points(map);
    s = game.s;
    manual = reduced.matches;
    miss = null;
    footprints = [];
    frogClock = 0;
    prevTime = null;
  }
  bind();
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(game));
    } catch {
      saveBroken = true;
    }
    if (tour && s.wrap === undefined)
      tour.roadNote('desert', '수르 광야 · 물 ' + Math.max(0, s.water) + '모금 · 그늘 기다림 ' + (s.waits || 0) + '번');
  }
  function leaveTour(hash) {
    save();
    location.assign(tour.home(hash));
  }
  function snapshot() {
    game.undo.push(structuredClone(s));
    if (game.undo.length > 32) game.undo.shift();
  }
  function stop() {
    if (watch && !watch.ticking) cancelWatch();
    if (route.length) dirty = true;
    route = [];
    clearInterval(walking);
    walking = null;
  }
  function say(text, ms = 3600, keepWhileWalking = false) {
    campTurn = map.id === 'years' && !keepWhileWalking ? s.turn : null;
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
    (ops.querySelector('button') || dialogBody).focus();
  }
  dialog.addEventListener('close', () => {
    if (modalClose) modalClose();
    modalClose = null;
    prevTime = null;
    dirty = true;
    canvas.focus({ preventScroll: true });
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
  function sunSide() {
    return Math.floor(s.turn / 4) % 2 ? 1 : -1;
  }
  function sunTurnsLeft() {
    return 4 - (s.turn % 4);
  }
  function cellShade(x, y) {
    if (tile(x, y) === ':' || ['X', 'Y'].includes(tile(x, y))) return true;
    const side = sunSide();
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
  const campActions = {
    early:'첫 진부터', passed:'떠난 자리', meet:'모여 기다리기',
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
    art.draw(
      map,
      s,
      {
        motion,
        overview: zoom,
        route,
        points: sites,
        bump,
        ghost: map.id === 'desert' ? game.lastDesert : game.practice && game.bestKiln?.trail,
        cartPreview: cartPreview(),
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
  }
  function frame(now) {
    if (!document.hidden) {
      const animated = !dialog.open && (!reduced.matches || (map.id === 'frogs' && !manual));
      if (bump && now >= bump.until) { bump = null; dirty = true; }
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
  function near(id, r = 1) {
    return sites[id] && dist(s, sites[id]) <= r;
  }
  function available(ids, r = 1) {
    return ids
      .split('')
      .filter((id) => near(id, r))
      .sort((a, b) => dist(s, sites[a]) - dist(s, sites[b]));
  }
  function objective() {
    if (map.id === 'kiln')
      return s.delivered
        ? '해 지기 전에 챙길 장비를 골라라.'
        : s.loaded
          ? '벽돌을 실은 수레를 동쪽 말림터로 운반하라.'
          : s.cart.x === sites.L.x && s.cart.y === sites.L.y
            ? '작업대 곁에서 흙을 다져 수레에 실어라.'
            : '빈 수레를 흙 작업대 옆 표시까지 밀어라.';
    if (map.id === 'reeds' && s.flags.J && s.flags.S) return '두 시점의 기록을 잇는다.';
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
          ? game.practice
            ? '동선 비교'
            : '장비 선택'
          : !s.loaded && near('L') && dist(s.cart, sites.L) === 0
            ? '흙 다지기'
            : dist(s, s.cart) === 1
              ? '수레 밀기'
              : '주변 살피기';
      case 'reeds':
        return available('JS', game.gear === 'lens' ? 2 : 1).length ? '관찰하기' : '시야 살피기';
      case 'frogs':
        return '셔터';
      case 'sea':
        if (!s.flags.A && !s.flags.H && s.x === sites['@'].x && s.y === sites['@'].y) return '물벽 사이로 들어가기';
        return near('E') ? '건너편 소고' : available('AH').length ? '동료 부르기' : '발자국 살피기';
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
    $('rd-progress').textContent = tour ? '후반 원정' : num + ' / 07';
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
                ? cloudUp()
                  ? '구름이 떠오른다'
                  : '구름이 머문다'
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
    const costly = map.id === 'desert' && !cellShade(s.x, s.y) && s.heat >= 2 && s.wrap === undefined;
    $('rd-env').classList.toggle('rd-drink', costly);
    waitButton.classList.toggle('rd-thirst', costly);
    const waitHint = costly ? (s.water > 0 ? '기다리면 물 한 모금이 줄어든다.' : '물이 없다. 더 기다리면 걸음이 멈춘다.') : '';
    waitButton.setAttribute('aria-description', waitHint);
    const preview = cartPreview();
    canvas.classList.toggle('rd-pushable',!!preview && !game.finished);
    let hint = '';
    if (costly) hint = waitHint;
    else if (map.id === 'desert' && game.lastDesert) hint = '점선은 지난번에 걸은 길이다.';
    else if (preview?.blocked) hint = '수레 앞이 막혔다. 옆으로 돌아가자.';
    else if (preview) hint = '수레를 화살표 쪽으로 밀어 한 칸 움직일 수 있다.';
    else if (observation) hint = '되돌리면 ' + map.signs[s.notes.at(-1)] + ' 관찰을 취소한다.';
    else if (atCamp) {
      hint = ({
        early:'첫째 야영지로 먼저 돌아가자.',passed:'이곳의 일행은 길을 나섰다.',
        meet:'일행이 모일 때까지 길게 눌러 보자.',
        pitch:'구름이 머물렀다. 진을 치고 쉬자.',
        wait:'길게 누르면 떠오를 때까지 기다린다.',
        leave:'손을 떼고 다시 누르면 출발한다.'
      })[phase];
    }
    if (hint && !saveBroken) $('rd-inventory').textContent = hint;
    $('rd-world').setAttribute(
      'aria-label',
      map.title + ' 지도. ' + (s.x + 1) + '열 ' + (s.y + 1) + '행. ' + objective() + goalWords() +
      (map.id === 'years' ? ' ' + $('rd-env').textContent + '. ' + $('rd-act').textContent + '.' : '')
    );
  }
  function applyDesertTurn(x, y) {
    if (!cellShade(x, y)) {
      s.sun = (s.sun || 0) + 1;
      s.heat++;
      if (s.heat >= 3) {
        s.heat = 0;
        s.water--;
      }
    } else s.heat = Math.max(0, s.heat - 1);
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
    snapshot();
    footprints = [];
    miss = null;
    if (map.id === 'sea') {
      (s.stepsBack ||= []).push([s.x, s.y, 1 + s.notes.length]);
      if (s.stepsBack.length > 5) s.stepsBack.shift();
    }
    if (map.id === 'desert') {
      if (!s.turn) {
        $('rd-toast').classList.remove('up');
        msgUntil = 0;
      }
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
        if (!game.bestKiln || s.steps < game.bestKiln.steps)
          game.bestKiln = { steps: s.steps, pushes: s.pushes, trail: s.trail.slice() };
        stop();
        say('벽돌이 말림터에 도착했다. 장비 하나를 챙길 수 있다.');
      }
    }
    if (map.id === 'desert') applyDesertTurn(x, y);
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
    save();
    refresh();
    say(old.notes.length > s.notes.length ? map.signs[old.notes.at(-1)] + ' 기록도 한 수 전으로 돌아왔다.' : '한 수 전으로 돌아왔다.');
  }
  function restart() {
    close();
    stop();
    if (map.id === 'desert' && s.trail?.length) game.lastDesert = s.trail;
    const found = s.sketch;
    s = game.s = initial(game.i, game.gear);
    if (found) s.sketch = true;
    footprints = [];
    miss = null;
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
  function enqueue(target) {
    stop();
    if (dialog.open || game.finished) return;
    if (dist(s, target) === 0) {
      interact();
      return;
    }
    if (dist(s, target) === 1) {
      move(target.x - s.x, target.y - s.y);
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
      if (!next || !move(next.x - s.x, next.y - s.y) || !route.length) stop();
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
        tired: s.water <= 1
      };
      // 2차-07: 남긴 물을 결과 화면에 크게 보이고, 이 기기에서 가장 많이 남긴 기록과 견준다.
      const best = game.bestWater;
      if (!(best >= mark.water)) game.bestWater = mark.water;
      save();
      const record =
        '물통에 남은 물 ' + mark.water + '모금' +
        (best === undefined ? '' : best >= mark.water ? ' · 지난 최고 ' + best + '모금' : ' · 새 기록 (지난 ' + best + '모금)');
      panel(map.ref, '마라의 물가가 보인다', map.story, [['마라의 물가로', () => {
        tour.roadMark('desert', mark);
        tour.roadNote('desert', '마라의 물가 답사');
        leaveTour('road-desert');
      }]], (box, ops) => {
        box.insertBefore(newEl('p', record, 'rd-record'), ops);
        if (s.sketch) box.insertBefore(discoveryCard(map), ops);
        box.insertBefore(newEl('p', '『탐험대 이야기』', 'rd-personal'), ops);
        for (const line of tour.desertLines(mark)) box.insertBefore(newEl('p', line, 'rd-personal'), ops);
      });
      return;
    }
    const last = game.i === roadMaps.length - 1;
    panel(
      map.ref,
      map.title,
      map.story,
      [
        [
          last ? '여정 마치기' : '다음 현장으로',
          () => {
            game.entries[game.i] = {
              id: map.id,
              turn: s.turn,
              extra,
              shots: s.shots.map((o) => ({ ...o })),
              notes: s.notes.slice(),
              sketch: !!s.sketch,
              trail: map.id === 'desert' ? s.trail : undefined,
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
            save();
            refresh();
            tune();
            say(roadMaps[game.i - 1].exit, 6500, true);
          }
        ]
      ],
      (box, ops) => {
        if (map.id === 'reeds') box.insertBefore(reedsPair(s.notes), ops);
        if (map.id === 'frogs') box.insertBefore(jumpPhotos(s.shots), ops);
        if (s.sketch) box.insertBefore(discoveryCard(map, last ? '' : '다음 길에서 반짝임을 한 걸음 멀리서도 볼 수 있다.'), ops);
        if (extra) box.insertBefore(newEl('p', extra, 'rd-personal'), ops);
      }
    );
  }
  function prepareBrick() {
    let start = 0,
      timer = 0;
    panel(
      '흙 작업대',
      '틀에서 놓을 순간',
      '나무틀이 차오른다. 표시가 황동 띠 안에 들어오면 손을 뗀다.',
      [],
      (box, ops) => {
        const track = newEl('div', undefined, 'rd-gauge'),
          needle = newEl('i');
        track.append(needle);
        box.insertBefore(track, ops);
        const value = () => Math.min(1, (performance.now() - start) / 1450);
        const fire = () => {
          clearInterval(timer);
          timer = 0;
          const amount = value();
          if (amount >= 0.47 && amount <= 0.82) {
            snapshot();
            s.loaded = true;
            spendTurn();
            close();
            save();
            refresh();
            say('형태가 잡혔다. 벽돌을 수레에 실었다.');
          } else {
            start = 0;
            needle.style.left = '0%';
            press.textContent = '다지기 시작';
            label.textContent =
              amount < 0.47 ? '흙이 틀 모서리까지 차지 않았다.' : '가장자리가 갈라졌다. 다시 이길 수 있다.';
          }
        };
        const begin = () => {
          start = performance.now();
          press.textContent = '지금 놓기';
          timer = setInterval(() => {
            needle.style.left = value() * 100 + '%';
          }, 20);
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
        press.addEventListener('pointercancel', () => {
          clearInterval(timer);
          start = 0;
          pressedAt = 0;
          needle.style.left = '0%';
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
            let depth = 0;
            ops.replaceChildren(
              btn('흙을 한 겹 누르기', () => {
                depth++;
                needle.style.left = depth * 20 + '%';
                label.textContent = depth < 3 ? '틀이 차오른다.' : '모서리까지 흙이 찼다.';
                if (depth === 3) {
                  snapshot();
                  s.loaded = true;
                  spendTurn();
                  close();
                  save();
                  refresh();
                  say('세 겹을 눌러 벽돌을 실었다.');
                }
              })
            );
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
      '하나만 가져갈 수 있다',
      (game.previous?.[0]?.gear ? '지난번에는 ' + (game.previous[0].gear === 'flask' ? '물병을' : '렌즈를') + ' 챙겼다. ' : '') +
      '렌즈는 더 먼 곳에서 관찰할 수 있고, 물병은 광야의 식수를 두 모금 늘린다.',
      [
        [
          '관찰 렌즈',
          () => {
            game.gear = 'lens';
            save();
            finish('관찰 렌즈 · ' + result);
          }
        ],
        [
          '여분 물병',
          () => {
            game.gear = 'flask';
            save();
            finish('여분 물병 · ' + result);
          },
          'minor'
        ],
        ['다른 동선으로 다시 풀기', practice, 'minor']
      ],
      (body, ops) => body.insertBefore(newEl('p', result, 'rd-personal'), ops)
    );
  }
  function note(id, text) {
    if (id === 'J') tone(390,132,0.23);
    if (id === 'S') tone(300,620,0.27);
    if (!s.flags[id]) {
      snapshot();
      s.flags[id] = true;
      s.notes.push(id);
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
          for (const [label,id] of [events[2],events[0],events[1]]) {
            if (!seq.includes(id)) ops.append(btn(label,()=>{
              seq[free()] = id;
              update();
            }));
          }
          if (free()<0) ops.append(btn('기록 대조',()=>{
            if(seq.join('')==='TVN') {
              finish('세 증언의 조사 순서 · '+s.notes.map(k=>map.signs[k]).join(' → '));
              return;
            }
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
          ops.querySelector('button')?.focus({preventScroll:true});
        }
        paint();
      }
    );
  }
  function interact() {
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
        if (s.delivered) chooseGear();
        else if (!s.loaded && near('L') && dist(s.cart, sites.L) === 0) prepareBrick();
        else if (dist(s, s.cart) === 1) move(s.cart.x - s.x, s.cart.y - s.y);
        else say(near('L') ? '작업대에 빈 수레를 대면 틀을 쓸 수 있다.' : map.hint);
        break;
      case 'reeds': {
        const ids = available('JS', game.gear === 'lens' ? 2 : 1),
          id = ids.find((k) => !s.flags[k]) || ids[0];
        if (!id) {
          say('갈대에 시야가 가린다. 발판이나 높은 둑으로 이동하자.');
          break;
        }
        note(
          id,
          id === 'J'
            ? '강가 갈대 사이에 놓인 상자를 살펴보자. 출 2:3'
            : '누이가 떨어져 지켜본다. 바로의 딸이 상자를 열었다. 출 2:4–6'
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
          footprints = pathTo(sites[target]).slice(0, 4);
          dirty = true;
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
          snapshot();
          s.used[id] = true;
          s.water = Math.min(game.gear === 'flask' ? 5 : 3, s.water + 2);
          s.heat = 0;
          save();
          refresh();
          say(tour ? '차양 그늘에서 쉬며 짐 속의 물로 물통을 채웠다.' : '쉬면서 물을 보충했다.');
        } else
          say(
            cellShade(s.x, s.y)
              ? '지금 그늘에 서 있다. 해가 움직이기 전에 다음 길을 고르자.'
              : tour
                ? '현재 볕이 든 자리다. 그늘을 기다리거나 차양 아래에서 쉬어 갈 수 있다.'
                : '현재 볕이 든 자리다. 차양 아래에서 물을 채울 수 있다.'
          );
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
          say(cloudUp() ? '아직 일행이 모이는 중이다.' : '구름이 머문다. 이제 진을 치자.');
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
    let beats = 0;
    panel(
      '홍해 건너편',
      '바람 뒤에 남은 소리',
      '두 동료와 건넜다. 소고로 세 박자를 건네자.',
      [],
      (box, ops) => {
        const pad = btn('소고 치기', () => {
          beats++;
          pad.textContent = '둥  ' + beats + '/3';
          tone(128,45,0.2);
          if (beats === 3) finish('두 갈래의 동료와 함께 건넜다.');
        });
        ops.append(pad);
        pad.focus();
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
  function reedsPair(order) {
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
      meet:'구름은 높지만 둘째 진의 일행은 아직 모이는 중이다. 다음 구름을 기다리자.',
      pitch:'첫 진처럼 구름이 장막에 닿았다. 짐을 내려놓고 진을 치자.',
      wait:'짐이 장막 옆에 있고 구름도 아직 머문다. 조금 더 쉬자.',
      leave:'구름과 장막 사이로 하늘이 보인다. 잠시 쉬었던 일행과 출발하자.'
    }[phase];
    const choices = [
      ['meet','도착할 일행 기다리기'],
      ['pitch','짐 내려 진 치기'],
      ['wait','이대로 쉬기'],
      ['leave','짐 메고 출발하기']
    ];
    const skyText = high ? '지붕과 구름 사이에 하늘이 보인다.' : '구름이 지붕 가까이 머문다.';
    const people = phase==='meet' ? '모이는 중' : phase==='pitch' ? '막 도착' :
      phase==='wait' ? '짐을 내려놓음' : '쉬고 짐을 멤';
    panel('탐험대 이야기 · 둘째 야영지','일행에게 남길 메모','',[],(box,ops)=>{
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
                status.textContent = id==='leave' && phase==='meet' ? '떠오른 구름 아래, 뒤에 오는 일행을 먼저 기다리자.' :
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
  function journal() {
    panel(
      '출애굽기 원정',
      game.finished ? '길 끝의 기록' : '길에서 남긴 기록',
      game.entries.length ? '' : '아직 첫 현장을 걷고 있다.',
      [['지도 돌아가기', close]],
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
          d.append(sum, newEl('p', roadMaps[i].story), newEl('p', entry.extra, 'rd-personal'));
          if (entry.sketch) d.append(discoveryCard(roadMaps[i]));
          if (entry.id === 'reeds') d.append(reedsPair(entry.notes));
          if (entry.shots?.length) d.append(jumpPhotos(entry.shots));
          box.insertBefore(d, ops);
        }
      }
    );
  }
  function menu() {
    if (tour) {
      panel('후반 원정', '수르 광야', '이 기기에 자동 저장된다.', [
        ['지도 돌아가기', close],
        ['소리 ' + (game.sound ? '끄기' : '켜기'), toggleSound],
        ['현장 다시 걷기', restart, 'minor'],
        ['원정 화면으로', () => leaveTour('campaign'), 'minor']
      ]);
      return;
    }
    panel('출애굽기', '원정 메뉴', '이 기기에 자동 저장된다.', [
      ['지도 돌아가기', close],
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
  const frameButton = btn('한 동작', tickFrog, 'rd-freeze');
  const waitButton = btn('그늘 기다리기', waitInPlace, 'rd-wait');
  const campButton = btn('하늘 비교', compareCamp, 'rd-camp');
  $('rd-act').after(frameButton, waitButton, campButton);
  $('rd-menu').onclick = menu;
  $('rd-book').onclick = journal;
  $('rd-help').onclick = help;
  $('rd-find').onclick = discover;
  const act = $('rd-act');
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
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button!==0) return;
    pushed = false;
    pull = null;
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
    if (p && findable() && dist(p, map.sketch) === 0) discover();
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
    if (dialog.open || e.ctrlKey || e.metaKey || e.altKey || document.hidden) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (keys[k]) {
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
  document.addEventListener('visibilitychange', () => {
    stop();
    prevTime = null;
    tune();
  });
  addEventListener('storage', (e) => {
    if (e.key !== key) return;
    stop();
    if (dialog.open) close();
    const enabled = game.sound;
    game = load();
    if (!enabled || window.OnyouCampaign?.sound() === false) game.sound = false;
    bind();
    motion = null;
    refresh();
    tune();
  });
  refresh();
  tune();
  raf = requestAnimationFrame(frame);
  if (tour) {
    $('rd-book').hidden = true;
    root.querySelector('.rd-word').lastChild.textContent = ' 후반 원정 · 광야';
    if (s.wrap !== undefined) finish(s.wrap);
    else if (s.water < 0) exhausted();
    else if (!s.turn) say('해가 움직이면 바위 그늘도 옮겨 간다. 그늘을 기다릴지, 볕길로 곧장 갈지 골라 보자.', 7000);
  } else if (location.hash === '#road-arrival' && !game.finished && map.id === 'sea') {
    try {
      const crossing = JSON.parse(localStorage.getItem('onyou.crossing.v1'));
      if (crossing?.ended && crossing.traveler) finish('물벽 사이로 · ' + (crossing.light ? '세 사람' : '두 사람') + '이 함께 건넜다.');
    } catch {}
  } else if (game.finished) journal();
  else if (map.id === 'desert' && s.water < 0) exhausted();
})();
