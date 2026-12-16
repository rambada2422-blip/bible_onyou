/* 탐험을 이어 갈 구간과 게임 안에서 찍은 사진만 이 기기에 저장한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.save = function (G) {
  'use strict';
  var key = 'bo3d.save.v1', previous = null;
  var stage = null, question = 0, signal = null, chosen = null;
  /* 타임머신 수리 기록 (8~10세 검증 고칠 곳 2): 부품을 찾아 걷는 시간만 초로 잰다.
   * 물음·성경 읽기·도움말·도감 같은 창이 열린 시간과 화면을 숨긴 시간은 빼고, 세 부품을 다 찾은 판만 기록한다.
   * 기록은 '처음부터 다시'로 지워지지 않도록 진행 저장과 따로 두고, 이 기기 안에만 나이 단계별로 남긴다 (개인 정보 없음). */
  var repairKey = 'bo3d.repair.v1', repairS = null, REPAIR_KEEP = 6;
  G.horebNote = '';
  G.flockMarks = [];
  G.riverPins = [];
  // 기존 수첩의 단서 수와 사진 유무는 바꾸지 않는다. 사진 지도에는 앱이 찍어 보관한
  // 220×220 JPEG만 재사용하고 중복이나 과도한 목록은 읽을 때 걸러낸다.
  G.mapPhoto = function (data) {
    if (typeof data !== 'string' || data.length > 256 * 1024 ||
        !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(data)) return false;
    // 시작 표식 뒤에서 크기 헤더만 읽는다. 누락되거나 길이가 맞지 않으면 건너뛴다.
    try {
      var raw = atob(data.slice(data.indexOf(',') + 1));
      function size(i) { return raw.charCodeAt(i) * 256 + raw.charCodeAt(i+1); }
      if (size(raw.length-2) !== 0xffd9) return false;
      for (var pos=2; pos+9 < raw.length && raw.charCodeAt(pos) === 255;) {
        var code = raw.charCodeAt(pos+1), len = size(pos+2);
        if (len < 2 || pos + 2 + len > raw.length) return false;
        if (code === 0xc0 || code === 0xc1 || code === 0xc2)
          return len >= 8 && size(pos+5) === 220 && size(pos+7) === 220;
        pos += len + 2;
      }
    } catch (_) {}
    return false;
  };
  function mapPins(value, album) {
    if (!Array.isArray(value) || !G.JD) return [];
    var known = G.JD.clues;
    if (value.length > known.length) return [];
    return known.filter(function (c) {
      return value.includes(c.id) && G.mapPhoto(album[c.id]);
    }).map(function (c) { return c.id; });
  }
  function attachMap(data) {
    var pins = mapPins(G.riverPins,data.clues);
    if (pins.length) data.riverPins = pins;
    else delete data.riverPins;
  }
  var stages = ['route', 'horeb', 'watch', 'gates', 'reward', 'free', 'end', 'jordan', 'deduce', 'return'];

  function photos(value, entries) {
    var kept = {};
    if (!value || typeof value !== 'object') return kept;
    entries.forEach(function (entry) {
      if (!Object.prototype.hasOwnProperty.call(value, entry.id)) return;
      var data = value[entry.id];
      if (typeof data === 'string' && (data === '' || /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(data))) kept[entry.id] = data;
    });
    return kept;
  }

  G.readProgress = function () {
    try {
      previous = localStorage.getItem(key);
      if (!previous) return null;
      var s = JSON.parse(previous);
      if (!s || stages.indexOf(s.stage) < 0 || !G.C.tiers.some(function (t) { return t.id === s.tier; }) ||
          ['choeon', 'hyu', 'onwoo'].indexOf(s.ch) < 0 || !Number.isInteger(s.parts) ||
          s.parts < 0 || s.parts > G.PARTS.length) return null;
      if (s.stage === 'horeb' && s.parts === G.PARTS.length) return null;
      if (['watch', 'gates', 'reward', 'free', 'end'].includes(s.stage) && s.parts !== G.PARTS.length) return null;
      if (s.stage !== 'horeb' || !s.signal || s.signal.part !== s.parts ||
          !['question', 'reference', 'sharon', 'search'].includes(s.signal.step) || (s.parts > 0 && s.signal.step === 'question')) delete s.signal;
      s.dex = photos(s.dex, G.DEX); s.clues = photos(s.clues, G.JD.clues);
      s.riverPins = mapPins(s.riverPins,s.clues);
      s.flockMarks = s.dex.sheep && Array.isArray(s.flockMarks) ? s.flockMarks.slice(0, 32).filter(function (p) {
        return Array.isArray(p) && p.length === 3 && p.every(Number.isInteger) &&
          p[0] >= 0 && p[0] <= 1000 && p[1] >= 0 && p[1] <= 1000 && p[2] > 0 && p[2] <= 200;
      }) : [];
      if (['deduce', 'return'].includes(s.stage) && Object.keys(s.clues).length < G.JD.need[s.tier]) s.stage = 'jordan';
      if (s.stage !== 'horeb' || !validSeconds(s.repairS)) delete s.repairS;
      return s;
    } catch (e) { return null; }
  };

  function validSeconds(v) { return typeof v === 'number' && isFinite(v) && v >= 0 && v <= 86400; }
  function repairRecords() {
    try {
      var list = JSON.parse(localStorage.getItem(repairKey) || '[]');
      if (!Array.isArray(list)) return [];
      return list.filter(function (r) {
        return r && validSeconds(r.s) && G.C.tiers.some(function (t) { return t.id === r.tier; });
      }).slice(-REPAIR_KEEP);
    } catch (e) { return []; }
  }
  function keepRepairRecord(seconds) {
    try {
      var list = repairRecords();
      list.push({ tier: G.S.tier, s: Math.round(seconds) });
      localStorage.setItem(repairKey, JSON.stringify(list.slice(-REPAIR_KEEP)));
    } catch (e) { /* 저장할 수 없으면 기록 비교만 나오지 않는다. 탐험과 보상은 같다. */ }
  }
  /* 지금 나이 단계로 마친 판 가운데 마지막 두 개. 두 판을 마치기 전에는 빈 배열이다. */
  G.repairPair = function () {
    var mine = repairRecords().filter(function (r) { return r.tier === G.S.tier; });
    return mine.length >= 2 ? mine.slice(-2).map(function (r) { return r.s; }) : [];
  };
  /* 매 프레임 game-loop.js가 부른다. sec는 지난 프레임부터 실제로 흐른 초. */
  G.repairTick = function (sec) {
    if (repairS === null || !(sec > 0) || document.hidden || G.cur !== 'horeb' || G.prologue ||
        G.state !== 'explore' || !G.overlay.hidden || (G.panelOpen && G.panelOpen()) || !(G.detectorPart >= 0)) return;
    repairS += Math.min(sec, 0.25);
  };
  G.repairInfo = function () { return { running: repairS, records: repairRecords() }; };

  G.chooseRoute = function (destination) {
    chosen = destination; G.clue = {}; G.riverPins = [];
    G.checkpoint(chosen === 'ALT-02' ? 'jordan' : 'horeb');
  };

  G.rememberDetectorAnswer = function (index, step) {
    signal = { part: index, step: step };
    G.checkpoint();
  };

  G.checkpoint = function (next, nextQuestion) {
    if (next === 'watch' && repairS !== null && G.cur === 'horeb' && G.partsFound === G.PARTS.length) {
      keepRepairRecord(repairS);
      repairS = null;
    }
    if (next === 'route' || next === 'jordan') repairS = null;
    if (next) {
      stage = next;
      question = nextQuestion || 0;
      signal = null;
    }
    if (!stage) return;
    if (stage === 'route') chosen = null;
    else if (!chosen) chosen = 'EX-01';
    var data = { stage: stage, route: chosen, tier: G.S.tier, ch: G.S.ch,
      parts: G.cur === 'horeb' && stage !== 'route' && G.state !== 'route' ? G.partsFound : 0,
      flagColor: G.flagColor, hatOn: (stage === 'free' || stage === 'end') && G.hatOn,
      dex: G.dex, clues: G.clue, muted: !!(G.FX && G.FX.audio.isMuted()) };
    attachMap(data);
    if (stage === 'gates' || stage === 'deduce') data.question = question;
    if (stage === 'horeb' && signal && signal.part === data.parts) data.signal = signal;
    if (G.horebNote) data.horebNote = G.horebNote;
    if (next === 'horeb' && data.parts === 0 && repairS === null) repairS = 0;
    if (stage === 'horeb' && repairS !== null) data.repairS = Math.round(repairS * 10) / 10;
    if (G.dex.sheep && G.flockMarks.length && stage === 'horeb' && data.parts === 0) data.flockMarks = G.flockMarks;
    try {
      // 다른 탭에서 새로 시작했거나 더 진행했다면 이전 화면이 그 저장을 덮지 않는다.
      if (localStorage.getItem(key) !== previous) return;
      var raw = JSON.stringify(data);
      if (raw === previous) return;
      try { localStorage.setItem(key, raw); }
      catch (e) {
        if (e.name !== 'QuotaExceededError') return;
        // 새 사진이 넘칠 때는 이미 저장된 사진과 새 발견 표시를 먼저 지킨다.
        var old;
        try { old = JSON.parse(previous) || {}; } catch (invalid) { old = {}; }
        function reduced(album, stored) {
          var kept = {};
          Object.keys(album).forEach(function (id) { kept[id] = stored && stored[id] === album[id] ? album[id] : ''; });
          return kept;
        }
        data.dex = reduced(G.dex, old.dex); data.clues = reduced(G.clue, old.clues);
        attachMap(data);
        if (!data.dex.sheep) delete data.flockMarks;
        raw = JSON.stringify(data);
        try { localStorage.setItem(key, raw); }
        catch (again) {
          if (again.name !== 'QuotaExceededError') return;
          data.dex = reduced(G.dex); data.clues = reduced(G.clue);
          delete data.riverPins;
          delete data.flockMarks;
          raw = JSON.stringify(data); localStorage.setItem(key, raw);
        }
      }
      previous = raw;
    } catch (e) { /* 저장할 수 없어도 지금 탐험은 이어진다. */ }
  };

  G.restart = function () {
    G.flockMarks = [];
    G.riverPins = [];
    stage = null; question = 0; signal = null; chosen = null; previous = null; G.horebNote = ''; repairS = null; G.dex = {}; G.clue = {};
    G.setFlag(null); G.setHat(false);
    try { localStorage.removeItem(key); } catch (e) { /* 기기 저장이 꺼져 있다. */ }
    G.menu(true);
  };

  // 화면을 숨기거나 닫을 때 지금까지 잰 수리 시간을 저장해 둔다.
  /* 화면을 숨기거나 닫을 때는 잰 시간만 마지막 저장에 더한다. 진행(부품 수·사진)은 새로 쓰지 않는다.
   * 둘째 부품을 주운 뒤 말씀 조각 2를 보기 전에 나가면 둘째 부품 찾기부터 이어 가야 하기 때문이다 (동시10 03과 04를 합칠 때 고침). */
  function saveRepairOnly() {
    if (stage !== 'horeb' || repairS === null) return;
    try {
      if (!previous || localStorage.getItem(key) !== previous) return;
      var s = JSON.parse(previous);
      if (!s || s.stage !== 'horeb') return;
      s.repairS = Math.round(repairS * 10) / 10;
      var raw = JSON.stringify(s);
      if (raw === previous) return;
      localStorage.setItem(key, raw); previous = raw;
    } catch (e) { /* 저장할 수 없으면 시간 기록만 이어지지 않는다. */ }
  }
  function saveRunning() { if (document.hidden) saveRepairOnly(); }
  document.addEventListener('visibilitychange', saveRunning);
  window.addEventListener('pagehide', saveRepairOnly);

  G.resume = function () {
    var s = G.readProgress();
    if (!s) { G.menu(); return; }
    stage = s.stage; chosen = s.route === 'ALT-02' ? 'ALT-02' : 'EX-01';
    G.riverPins = s.riverPins || [];
    G.S.tier = s.tier; G.S.ch = s.ch; G.dex = s.dex; G.clue = s.clues;
    G.flockMarks = s.flockMarks;
    signal = s.signal || null;
    // 예전 저장에는 수리 시간이 없다. 첫 부품 전이면 0부터 재고, 이미 부품을 찾았으면 이번 판은 기록하지 않는다.
    repairS = stage !== 'horeb' ? null : 'repairS' in s ? s.repairS : s.parts === 0 ? 0 : null;
    G.horebNote = typeof s.horebNote === 'string' ? s.horebNote : '';
    G.root.className = 'g3 app ' + G.S.tier;
    G.setFlag(s.flagColor);
    G.setMuted(G.quietEntry || s.muted === true);
    if (G.FX) G.FX.audio.start();
    if (stage === 'route') G.route();
    else if (['jordan', 'deduce', 'return'].includes(stage)) G.enterJordan(s);
    else G.begin(s);
  };
};
