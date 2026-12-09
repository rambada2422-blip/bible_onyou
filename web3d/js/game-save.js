/* 탐험을 이어 갈 구간과 게임 안에서 찍은 사진만 이 기기에 저장한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.save = function (G) {
  'use strict';
  var key = 'bo3d.save.v1', previous = null;
  var stage = null, question = 0, signal = null, chosen = null;
  G.horebNote = '';
  G.flockMarks = [];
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
      s.flockMarks = s.dex.sheep && Array.isArray(s.flockMarks) ? s.flockMarks.slice(0, 32).filter(function (p) {
        return Array.isArray(p) && p.length === 3 && p.every(Number.isInteger) &&
          p[0] >= 0 && p[0] <= 1000 && p[1] >= 0 && p[1] <= 1000 && p[2] > 0 && p[2] <= 200;
      }) : [];
      if (['deduce', 'return'].includes(s.stage) && Object.keys(s.clues).length < G.JD.need[s.tier]) s.stage = 'jordan';
      return s;
    } catch (e) { return null; }
  };

  /* ── 타임머신 수리 기록 (8~10세 검증 고칠 곳 2, GPT 조건부 채택) ──
   * 호렙에서 부품 셋을 찾는 데 걸린 시간을 잰다. 부품 신호를 따라 걷는 동안(겹창·물음·성경 읽기가 닫혀 있을 때)만 센다.
   * 세 부품을 처음부터 끝까지 이 기기에서 잰 판만 기록한다. 같은 나이 단계에서 두 번 마쳤을 때만 아지트에서 둘을 견준다.
   * 빠르기로 보상을 다르게 주지 않는다. 기록은 이 기기 안에만 두고 개인 정보는 적지 않는다 (규칙서 6절).
   * '처음부터 다시'로 탐험 저장을 지워도 이 기록은 남는다 (두 번째 판과 견주려고). */
  var repairKey = 'bo3d.repair.v1', run = null;
  function repairRun(seconds) {
    var ok = Array.isArray(seconds) && seconds.length === G.PARTS.length &&
      seconds.every(function (v) { return v === null || (typeof v === 'number' && v >= 0 && v < 36000); });
    return { tier: G.S.tier, s: ok ? seconds.slice() : G.PARTS.map(function () { return 0; }), done: false };
  }
  function readRepairs() {
    try {
      var list = JSON.parse(localStorage.getItem(repairKey) || '[]');
      if (!Array.isArray(list)) return [];
      return list.filter(function (r) {
        return r && G.C.tiers.some(function (t) { return t.id === r.tier; }) && Number.isInteger(r.sec) && r.sec > 0 && r.sec < 36000;
      }).slice(-6);
    } catch (e) { return []; }
  }
  G.repairTick = function (dt) {
    if (!run || run.done || G.cur !== 'horeb' || !G.canMove() || G.detectorPart < 0 || !(dt > 0)) return;
    var i = G.detectorPart;
    if (G.partObjs[i].taken || run.s[i] === null) return;
    run.s[i] += dt;
  };
  function finishRepair() {
    if (!run || run.done || G.partsFound !== G.PARTS.length) return;
    run.done = true;
    if (run.s.some(function (v) { return v === null || !(v > 0); })) return;
    var list = readRepairs();
    list.push({ tier: run.tier, sec: Math.max(1, Math.round(run.s.reduce(function (a, b) { return a + b; }, 0))) });
    try { localStorage.setItem(repairKey, JSON.stringify(list.slice(-6))); } catch (e) { /* 저장할 수 없어도 탐험은 이어진다. */ }
  }
  /* 아지트에 보일 두 기록: 같은 나이 단계에서 마친 마지막 두 판 (지난번, 이번). 둘이 안 되면 null */
  G.repairRecords = function () {
    var mine = readRepairs().filter(function (r) { return r.tier === G.S.tier; });
    return mine.length >= 2 ? mine.slice(-2) : null;
  };

  /* 시험용: 지금 재고 있는 판과 이 기기의 기록 */
  G.repairState = function () {
    return { run: run && { tier: run.tier, s: run.s.slice(), done: run.done }, records: readRepairs() };
  };

  G.chooseRoute = function (destination) {
    chosen = destination; G.clue = {};
    if (chosen !== 'ALT-02') run = repairRun();
    G.checkpoint(chosen === 'ALT-02' ? 'jordan' : 'horeb');
  };

  G.rememberDetectorAnswer = function (index, step) {
    signal = { part: index, step: step };
    G.checkpoint();
  };

  G.checkpoint = function (next, nextQuestion) {
    if (next) {
      stage = next;
      question = nextQuestion || 0;
      signal = null;
    }
    if (!stage) return;
    if (G.cur === 'horeb' && G.partsFound === G.PARTS.length) finishRepair();
    if (stage === 'route') chosen = null;
    else if (!chosen) chosen = 'EX-01';
    var data = { stage: stage, route: chosen, tier: G.S.tier, ch: G.S.ch,
      parts: G.cur === 'horeb' && stage !== 'route' && G.state !== 'route' ? G.partsFound : 0,
      flagColor: G.flagColor, hatOn: (stage === 'free' || stage === 'end') && G.hatOn,
      dex: G.dex, clues: G.clue, muted: !!(G.FX && G.FX.audio.isMuted()) };
    if (stage === 'gates' || stage === 'deduce') data.question = question;
    if (stage === 'horeb' && signal && signal.part === data.parts) data.signal = signal;
    if (G.horebNote) data.horebNote = G.horebNote;
    if (stage === 'horeb' && run && !run.done) data.repair = run.s.map(function (v) { return v === null ? null : Math.round(v * 10) / 10; });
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
        if (!data.dex.sheep) delete data.flockMarks;
        raw = JSON.stringify(data);
        try { localStorage.setItem(key, raw); }
        catch (again) {
          if (again.name !== 'QuotaExceededError') return;
          data.dex = reduced(G.dex); data.clues = reduced(G.clue);
          delete data.flockMarks;
          raw = JSON.stringify(data); localStorage.setItem(key, raw);
        }
      }
      previous = raw;
    } catch (e) { /* 저장할 수 없어도 지금 탐험은 이어진다. */ }
  };

  G.restart = function () {
    G.flockMarks = [];
    stage = null; question = 0; signal = null; chosen = null; previous = null; G.horebNote = ''; G.dex = {}; G.clue = {}; run = null;
    G.setFlag(null); G.setHat(false);
    try { localStorage.removeItem(key); } catch (e) { /* 기기 저장이 꺼져 있다. */ }
    G.menu(true);
  };

  /* 탭을 숨기거나 떠날 때 지금까지 잰 수리 시간을 저장해 둔다 */
  function keepRepair() { if (run && !run.done && stage === 'horeb' && G.cur === 'horeb') G.checkpoint(); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) keepRepair(); });
  window.addEventListener('pagehide', keepRepair);

  G.resume = function () {
    var s = G.readProgress();
    if (!s) { G.menu(); return; }
    stage = s.stage; chosen = s.route === 'ALT-02' ? 'ALT-02' : 'EX-01';
    G.S.tier = s.tier; G.S.ch = s.ch; G.dex = s.dex; G.clue = s.clues;
    G.flockMarks = s.flockMarks;
    signal = s.signal || null;
    G.horebNote = typeof s.horebNote === 'string' ? s.horebNote : '';
    /* 수리 기록: 저장된 시간이 있으면 이어서 잰다. 예전 저장(시간 없음)은 이미 찾은 부품의 시간을 모르므로 그 판은 기록하지 않는다 */
    run = null;
    if (stage === 'horeb' && chosen === 'EX-01') {
      run = repairRun(s.repair);
      if (!Array.isArray(s.repair)) for (var i = 0; i < s.parts; i++) run.s[i] = null;
    }
    G.root.className = 'g3 app ' + G.S.tier;
    G.setFlag(s.flagColor);
    G.setMuted(s.muted === true);
    if (G.FX) G.FX.audio.start();
    if (stage === 'route') G.route();
    else if (['jordan', 'deduce', 'return'].includes(stage)) G.enterJordan(s);
    else G.begin(s);
  };
};
