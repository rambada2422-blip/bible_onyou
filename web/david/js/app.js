/* 바이블 온유 · 다윗 탐험 실행 엔진 (독립 실행형, 저장 키: bibleOnyou.david.v1)
 * D01~D09 및 다윗 놀이 1~5 (시냇가 돌밭 관찰 창, 겉옷의 두 장면 수첩 펼침면, 왕의 식탁 수첩 탐색 지도, 단서 그림 기록과 다시 놀기, 시작 화면 체험 한 판 바로 시작)
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'bibleOnyou.david.v1';
  var DATA = window.BO_DAVID.data;
  var ART = window.BO_DAVID.art;
  var templeGifts = window.BO_DAVID.templeGifts;
  var wellTrail = window.BO_DAVID.wellTrail;
  var tableSearch = window.BO_DAVID.tableSearch;
  var hebronCards = window.BO_DAVID.hebronCards;
  var rubbing = window.BO_DAVID.rubbing;
  var robe = window.BO_DAVID.robe;
  var pasture = window.BO_DAVID.pasture;
  var field = window.BO_DAVID.field;
  var root = document.getElementById('app');

  /* 놀이 1(D02): 판마다 달라지는 시냇가 돌밭 돌(1~5)과 잔자갈(P1~P3) 배치 3종 */
  var BROOK_LAYOUTS = [
    ['s1', 'p1', 's2', 's3', 'p2', 's4', 'p3', 's5'],
    ['p1', 's3', 's1', 'p2', 's5', 's2', 's4', 'p3'],
    ['s4', 's1', 'p2', 's5', 'p1', 's3', 'p3', 's2']
  ];
  var BROOK_CAMERA_VIEWS = [
    { x: 128, label: '왼쪽' },
    { x: 180, label: '가운데' },
    { x: 232, label: '오른쪽' }
  ];
  var JOURNEY_SCENES = ['D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09'];

  function journeyInitialStep(sceneId) {
    if (sceneId === 'D01') return 'pasture';
    if (sceneId === 'D02') return 'stones';
    if (sceneId === 'D03') return 'robe';
    if (sceneId === 'D04') return 'rubbing';
    if (sceneId === 'D05') return 'memory';
    if (sceneId === 'D06') return 'choose';
    if (sceneId === 'D07') return 'table-search';
    if (sceneId === 'D08') return 'well-trail';
    if (sceneId === 'D09') return 'temple-gifts';
    return 'choose';
  }

  /* A01(D01): 『탐험대 이야기』 목자의 물건 찾기 — 인물·물건 두 관찰 지점 */
  var D01_SPOTS = [
    {
      id: 'shepherd',
      kind: '인물 단서',
      coverLabel: '베들레헴 들판 덮개',
      title: '양을 치던 다윗',
      ref: '삼상 16:11',
      detail: '들판에서 양을 치던 막내아들 다윗이 불려 왔어.',
      zoomArt: 'd01-shepherd',
      icon: 'person'
    },
    {
      id: 'horn',
      kind: '물건 단서',
      coverLabel: '사무엘의 물건 덮개',
      title: '기름이 든 뿔',
      ref: '삼상 16:13',
      detail: '사무엘이 기름이 든 뿔을 가져와 다윗에게 기름을 부었어.',
      zoomArt: 'd01-horn',
      icon: 'horn'
    }
  ];

  /* A02(D01): 다시 놀기마다 달라지는 단서 자리 배치 4종 */
  var D01_LAYOUTS = [
    { order: ['shepherd', 'horn'], dir: 'row', label: '기본 가로 배치' },
    { order: ['horn', 'shepherd'], dir: 'row', label: '좌우 자리 바꿈' },
    { order: ['shepherd', 'horn'], dir: 'col', label: '위아래 세로 배치' },
    { order: ['horn', 'shepherd'], dir: 'col', label: '위아래 자리 바꿈' }
  ];

  function getD01Layout(seed) {
    return D01_LAYOUTS[Math.abs(seed || 0) % D01_LAYOUTS.length];
  }

  function defaultState() {
    return {
      view: 'home',       /* home | scene | detour | journal | guardian */
      sceneId: null,
      step: 'choose',     /* choose | stones | order | hebron2 | ark2 | done */
      detourId: null,
      d01Opened: [],      /* A01(D01): 열어 본 덮개 ['shepherd', 'horn'] */
      d01ZoomId: null,    /* A01(D01): 현재 확대 중인 관찰 지점 */
      d01FirstCover: null,/* A01(D01): 이번 판에 먼저 연 덮개 */
      d01PickedClue: null,/* A01(D01): 일지로 가져간 단서 */
      d01FirstRecord: null,/* A02(D01): 처음 완주한 판의 일지 기록(다시 놀기에도 보존) */
      d01LastSlot: null,  /* A02(D01): 이번 판에 고른 자리 정보 { seed, slotIdx, clueId, clueTitle } */
      d01ShowFirstArt: false, /* A02(D01): 처음 본 그림 다시 보기 펼침 여부 */
      d01History: [],     /* A02(D01): 판별 선택 자리 기록 */
      d01Entry: 'shepherd', /* A37(D01): 접근 경로 ('shepherd' | 'horn') */
      d01CompareBoth: false, /* A38(D01): 두 단서 나란히 대조 켜짐 여부 */
      d04Slots: { jonathan: null, saul: null }, /* A03(D04): 두 겉옷 비교대 쪽지 배치 */
      d04PickTag: null,   /* A03(D04): 현재 집은 쪽지 */
      d04Msg: '',         /* A03(D04): 비교대 안내 메시지 */
      d04TracePart: 'edge', /* A04(D04): 천 조각 흔적 관찰 창 선택 부분 ('edge'|'trim'|'weave') */
      d04Mono: false,     /* A04(D04): 색 끄기(무채색 모양·이름표 구별) */
      d05Opened: [],      /* A05(D05): 펼친 헤브론 두 만남 날개 ['judah', 'elders'] */
      d05FirstWing: null, /* A05(D05): 먼저 펼친 인물 무리 */
      d05Order: [null, null], /* A05·A06(D05): 1번째·2번째에 놓은 만남 쪽지 */
      d05Pick: null,      /* A05(D05): 현재 고른 만남 쪽지 */
      d05Msg: '',         /* A05·A06(D05): 안내 메시지 */
      d05Entry: 'people', /* A39(D05): 접근 경로 ('people' | 'timeline') */
      d05ShowTable: false,/* A40(D05): 두 만남 한눈에 비교표 표시 여부 */
      d06Opened: [],      /* A07(D06): 펼친 행렬 기록 수첩 면 ['ark', 'tent'] */
      d06Path: null,      /* A08(D06): 관찰 경로 ('object' 물건부터 | 'place' 도착한 곳부터) */
      d08Pos: 0,          /* A09(D08): 우물물 경로 현재 칸 (0~4) */
      d08Visited: [0],    /* A09(D08): 지나온 칸 인덱스 */
      d08Guess: null,     /* A10(D08): 반쯤 되짚을 때 고른 다음 지점 예상 */
      d08GuessOk: false,  /* A10(D08): 예상 확인 완료 여부 */
      d08GuessMsg: '',    /* A10(D08): 예상 안내 문구 */
      d09Slots: { givers: null, joy: null }, /* A11(D09): 예물 작업대 짝짓기 */
      d09Pick: null,      /* A11(D09): 현재 고른 카드 */
      d09Msg: '',         /* A11·A12(D09): 안내 메시지 */
      d09Mode: 'solo',    /* A12(D09): 'solo' 혼자 앞뒤 전환 | 'coop' 둘이 차례 넘기기 */
      d09FirstRole: 'object', /* A12(D09): 첫 역할 ('object' 물건 먼저 | 'clue' 근거 먼저) */
      d09Turn: 0,         /* A12(D09): 0=첫 사람 고르기, 1=차례 넘김 가림막, 2=둘째 사람 고르기, 3=함께 펼치기 */
      d09CoopPicks: { object: null, clue: null }, /* A12(D09): 둘이 각자 고른 비공개 선택 */
      ageTier: 't1',      /* A13·A14·A20: 나이 단계 ('t1' 8~10세 | 't2' 11~13세 | 't3' 14~17세) */
      lessClueMode: false,/* A13: 11~13세 '단서 한 장부터' 모드 */
      lessClueHelpUsed: {}, /* A13: 장면별 도움 1회 사용 여부 */
      handPref: 'right',  /* A21(D01·D04): 한 손 배치 선택 ('right' 오른손 | 'left' 왼손) */
      returnBookmark: null, /* A23(D03·D07): 수첩 근거 표식으로 원래 놀이 자리 돌아오기 */
      d03Entry: 'gift',   /* A25(D03): 진입 경로 ('gift' 겉옷부터 | 'farewell' 작별부터) */
      d03Locked: null,    /* A26(D03): 자리 고정(잠금)한 조각 ID ('gift'|'farewell'|null) */
      d07Entry: 'promise',/* A27(D07): 진입 경로 ('promise' 약속부터 | 'table' 식탁부터) */
      d07Seen: [],        /* A28(D07): 펼쳐 확인한 날개 목록(접고 다시 대조 가능) */
      course: {           /* A15·A16: 내가 고르는 세 장면 코스 */
        picks: [],        /* 고른 장면 ID 최대 3개 */
        idx: 0,           /* 현재 진행 중인 코스 순서 (0~2) */
        active: false,
        completed: []     /* 이번 코스에서 마친 장면 ID */
      },
      journey: {          /* 아홉 장면 연속 여정 (D01~D09) */
        active: false,
        sceneId: 'D01',
        step: 'pasture',
        completed: []
      },
      stonesFound: [],
      brookSpots: [],     /* 현재 판의 시냇가 돌밭 배치 (s1~s5, p1~p3) */
      brookOpened: [],    /* 열어 본 돌밭 칸 인덱스 */
      lastSpotIdx: null,  /* 방금 살펴본 돌밭 관찰 창 위치 */
      d02Entry: 'stones', /* A29: D02 접근 경로 ('stones' | 'sectors') */
      d02MarkMode: false, /* A30: D02 관찰 책갈피 모드 */
      d02Marks: [],       /* A30: D02 책갈피 꽂힌 칸 인덱스 */
      templeGifts: templeGifts.restore(),
      wellTrail: wellTrail.restore(),
      tableSearch: tableSearch.restore(),
      hebronCards: hebronCards.restore(),
      rubbing: rubbing.restore(),
      robe: robe.restore(),
      pasture: pasture.restore(),
      lookout: field.lookoutState(),
      lamp: field.lampState(),
      d02Camera: { position: 1, photos: [], kept: null, shade: 0, photoShades: {}, keptShade: null },
      d02Tray: { slots: [null, null, null, null, null], selectedSlot: -1, compare: [], savedOrder: null },
      d04Entry: 'tray',   /* A33: D04 접근 경로 ('tray' | 'trace') */
      d04TraceSeen: ['edge'], /* A34: D04 관찰한 천 조각 부위 */
      d08Entry: 'well',   /* A31: D08 접근 경로 ('well' | 'action') */
      d09Entry: 'givers', /* A35: D09 혼자 모드 접근 경로 ('givers' | 'joy') */
      d09SoloBack: false, /* A36: D09 혼자 모드 뒷면(근거) 표시 */
      orderList: [],
      orderPick: null,
      orderMsg: '',
      hebronFirstDone: false,
      tableFolds: [],     /* 놀이 3(D07): 펼친 수첩 날개 ['son', 'table'] */
      detoursVisited: [], /* 부모·교사 화면용: 거쳐 온 다른 단서 기록 (sceneId:detourId) */
      seeds: {},          /* 놀이 4: 장면별 다시 놀기 배치 번호 */
      telemetry: {        /* 놀이 5: 첫 선택 및 다시 놀기 기록 */
        firstAction: null,
        replayCount: 0
      },
      journal: {}         /* sceneId -> { id, title, ref, discovery, clueIcon, extra? } */
    };
  }

  function getSeed(st, sceneId) {
    return (st.seeds && typeof st.seeds[sceneId] === 'number') ? st.seeds[sceneId] : 0;
  }

  function makeBrookSpots(seed) {
    return BROOK_LAYOUTS[Math.abs(seed || 0) % BROOK_LAYOUTS.length].slice();
  }

  function isBrookCameraPosition(value) {
    return Number.isInteger(value) && value >= 0 && value < BROOK_CAMERA_VIEWS.length;
  }

  function clampBrookShade(value) {
    if (typeof value !== 'number' || !isFinite(value)) return 0;
    return Math.max(0, Math.min(100, Math.round(value / 5) * 5));
  }

  function brookShadeLabel(shade) {
    var s = clampBrookShade(shade);
    if (s >= 70) return '약한 반사 · 돌 윤곽 또렷';
    if (s >= 35) return '중간 반사 · 윤곽 보임';
    return '강한 반사 · 물빛 밝음';
  }

  function makeInitialOrderList(sc, seed) {
    if (!sc || !sc.orderItems) return [];
    var ids = sc.orderItems.map(function (o) { return o.id; });
    /* 첫 판은 역순(['farewell','gift']), 다시 놀기에서는 시작 배치 경로가 달라진다 */
    return (seed % 2 === 1) ? ids.slice() : ids.slice().reverse();
  }

  function loadState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      if (['home', 'scene', 'detour', 'journal', 'guardian'].indexOf(parsed.view) !== -1) base.view = parsed.view;
      if (typeof parsed.sceneId === 'string') base.sceneId = parsed.sceneId;
      if (['choose', 'stones', 'order', 'hebron2', 'ark2', 'done'].indexOf(parsed.step) !== -1) base.step = parsed.step;
      if (typeof parsed.detourId === 'string') base.detourId = parsed.detourId;
      if (Array.isArray(parsed.d01Opened)) {
        base.d01Opened = parsed.d01Opened.filter(function (v, i, a) { return (v === 'shepherd' || v === 'horn') && a.indexOf(v) === i; });
      }
      if (parsed.d01ZoomId === 'shepherd' || parsed.d01ZoomId === 'horn') base.d01ZoomId = parsed.d01ZoomId;
      if (parsed.d01FirstCover === 'shepherd' || parsed.d01FirstCover === 'horn') base.d01FirstCover = parsed.d01FirstCover;
      if (parsed.d01PickedClue === 'shepherd' || parsed.d01PickedClue === 'horn') base.d01PickedClue = parsed.d01PickedClue;
      if (parsed.d01FirstRecord && typeof parsed.d01FirstRecord === 'object') base.d01FirstRecord = parsed.d01FirstRecord;
      if (parsed.d01LastSlot && typeof parsed.d01LastSlot === 'object') base.d01LastSlot = parsed.d01LastSlot;
      base.d01ShowFirstArt = !!parsed.d01ShowFirstArt;
      if (Array.isArray(parsed.d01History)) base.d01History = parsed.d01History.slice(-10);
      if (parsed.d01Entry === 'shepherd' || parsed.d01Entry === 'horn') base.d01Entry = parsed.d01Entry;
      base.d01CompareBoth = !!parsed.d01CompareBoth;
      if (parsed.d04Slots && typeof parsed.d04Slots === 'object') {
        base.d04Slots = {
          jonathan: (parsed.d04Slots.jonathan === 'jonathan' || parsed.d04Slots.jonathan === 'saul') ? parsed.d04Slots.jonathan : null,
          saul: (parsed.d04Slots.saul === 'jonathan' || parsed.d04Slots.saul === 'saul') ? parsed.d04Slots.saul : null
        };
      }
      if (['edge', 'trim', 'weave'].indexOf(parsed.d04TracePart) !== -1) base.d04TracePart = parsed.d04TracePart;
      base.d04Mono = !!parsed.d04Mono;
      if (Array.isArray(parsed.d05Opened)) {
        base.d05Opened = parsed.d05Opened.filter(function (v, i, a) { return (v === 'judah' || v === 'elders') && a.indexOf(v) === i; });
      }
      if (parsed.d05FirstWing === 'judah' || parsed.d05FirstWing === 'elders') base.d05FirstWing = parsed.d05FirstWing;
      if (Array.isArray(parsed.d05Order) && parsed.d05Order.length === 2) {
        base.d05Order = parsed.d05Order.map(function (v) { return (v === 'judah' || v === 'elders') ? v : null; });
      }
      if (parsed.d05Entry === 'people' || parsed.d05Entry === 'timeline') base.d05Entry = parsed.d05Entry;
      base.d05ShowTable = !!parsed.d05ShowTable;
      if (Array.isArray(parsed.d06Opened)) {
        base.d06Opened = parsed.d06Opened.filter(function (v, i, a) { return (v === 'ark' || v === 'tent') && a.indexOf(v) === i; });
      }
      if (parsed.d06Path === 'object' || parsed.d06Path === 'place') base.d06Path = parsed.d06Path;
      if (parsed.d08Entry === 'well' || parsed.d08Entry === 'action') base.d08Entry = parsed.d08Entry;
      if (typeof parsed.d08Pos === 'number' && parsed.d08Pos >= 0 && parsed.d08Pos <= 4) base.d08Pos = parsed.d08Pos;
      if (Array.isArray(parsed.d08Visited)) {
        base.d08Visited = parsed.d08Visited.filter(function (v, i, a) { return typeof v === 'number' && v >= 0 && v <= 4 && a.indexOf(v) === i; });
        var d08Start = base.d08Entry === 'action' ? 4 : 0;
        if (base.d08Visited.indexOf(d08Start) === -1) base.d08Visited.unshift(d08Start);
      }
      if (typeof parsed.d08Guess === 'string') base.d08Guess = parsed.d08Guess;
      base.d08GuessOk = !!parsed.d08GuessOk;
      if (parsed.d09Slots && typeof parsed.d09Slots === 'object') {
        base.d09Slots = {
          givers: (parsed.d09Slots.givers === 'gold-silver' || parsed.d09Slots.givers === 'people-joy') ? parsed.d09Slots.givers : null,
          joy: (parsed.d09Slots.joy === 'gold-silver' || parsed.d09Slots.joy === 'people-joy') ? parsed.d09Slots.joy : null
        };
      }
      if (parsed.d09Mode === 'solo' || parsed.d09Mode === 'coop') base.d09Mode = parsed.d09Mode;
      if (parsed.d09FirstRole === 'object' || parsed.d09FirstRole === 'clue') base.d09FirstRole = parsed.d09FirstRole;
      if (typeof parsed.d09Turn === 'number' && parsed.d09Turn >= 0 && parsed.d09Turn <= 3) base.d09Turn = parsed.d09Turn;
      if (parsed.d09CoopPicks && typeof parsed.d09CoopPicks === 'object') {
        base.d09CoopPicks = {
          object: parsed.d09CoopPicks.object || null,
          clue: parsed.d09CoopPicks.clue || null
        };
      }
      if (['t1', 't2', 't3'].indexOf(parsed.ageTier) !== -1) base.ageTier = parsed.ageTier;
      base.lessClueMode = !!parsed.lessClueMode;
      if (parsed.lessClueHelpUsed && typeof parsed.lessClueHelpUsed === 'object') base.lessClueHelpUsed = parsed.lessClueHelpUsed;
      if (parsed.handPref === 'left' || parsed.handPref === 'right') base.handPref = parsed.handPref;
      if (parsed.returnBookmark && typeof parsed.returnBookmark === 'object' && parsed.returnBookmark.sceneId) {
        base.returnBookmark = parsed.returnBookmark;
      }
      if (parsed.d03Entry === 'gift' || parsed.d03Entry === 'farewell') base.d03Entry = parsed.d03Entry;
      if (parsed.d03Locked === 'gift' || parsed.d03Locked === 'farewell') base.d03Locked = parsed.d03Locked;
      if (parsed.d07Entry === 'promise' || parsed.d07Entry === 'table') base.d07Entry = parsed.d07Entry;
      if (Array.isArray(parsed.d07Seen)) {
        base.d07Seen = parsed.d07Seen.filter(function (v, i, a) { return (v === 'son' || v === 'table') && a.indexOf(v) === i; });
      }
      if (parsed.d02Entry === 'stones' || parsed.d02Entry === 'sectors') base.d02Entry = parsed.d02Entry;
      base.d02MarkMode = !!parsed.d02MarkMode;
      if (Array.isArray(parsed.d02Marks)) {
        base.d02Marks = parsed.d02Marks.filter(function (v, i, a) { return typeof v === 'number' && v >= 0 && v <= 7 && a.indexOf(v) === i; });
      }
      base.templeGifts = templeGifts.restore(parsed.templeGifts);
      if (base.sceneId === 'D09' && parsed.step === 'temple-gifts') base.step = 'temple-gifts';
      base.wellTrail = wellTrail.restore(parsed.wellTrail);
      if (base.sceneId === 'D08' && parsed.step === 'well-trail') base.step = 'well-trail';
      base.tableSearch = tableSearch.restore(parsed.tableSearch);
      if (base.sceneId === 'D07' && parsed.step === 'table-search') base.step = 'table-search';
      base.hebronCards = hebronCards.restore(parsed.hebronCards);
      if (base.sceneId === 'D05' && parsed.step === 'memory') base.step = 'memory';
      base.rubbing = rubbing.restore(parsed.rubbing);
      if (base.sceneId === 'D04' && parsed.step === 'rubbing') base.step = 'rubbing';
      base.robe = robe.restore(parsed.robe);
      if (base.sceneId === 'D03' && (parsed.step === 'robe' || parsed.step === 'robe-order')) {
        base.step = parsed.step === 'robe-order' && base.robe.turns.every(function (n) { return n === 0; }) ? 'robe-order' : 'robe';
      }
      base.pasture = pasture.restore(parsed.pasture);
      if (parsed.step === 'pasture' && base.sceneId === 'D01') base.step = 'pasture';
      base.lookout = field.lookoutState(parsed.lookout || {});
      base.lamp = field.lampState(parsed.lamp || {});
      var camera = parsed.d02Camera;
      if (camera && typeof camera === 'object') {
        if (isBrookCameraPosition(camera.position)) base.d02Camera.position = camera.position;
        if (isBrookCameraPosition(camera.kept)) base.d02Camera.kept = camera.kept;
        if (Array.isArray(camera.photos)) {
          base.d02Camera.photos = Array.from(new Set(camera.photos.filter(isBrookCameraPosition))).slice(-2);
        }
        if (typeof camera.shade === 'number' && isFinite(camera.shade)) {
          base.d02Camera.shade = clampBrookShade(camera.shade);
        }
        if (camera.photoShades && typeof camera.photoShades === 'object') {
          Object.keys(camera.photoShades).forEach(function (k) {
            var pos = Number(k);
            if (isBrookCameraPosition(pos) && typeof camera.photoShades[k] === 'number' && isFinite(camera.photoShades[k])) {
              base.d02Camera.photoShades[pos] = clampBrookShade(camera.photoShades[k]);
            }
          });
        }
        if (typeof camera.keptShade === 'number' && isFinite(camera.keptShade)) {
          base.d02Camera.keptShade = clampBrookShade(camera.keptShade);
        }
      }
      var tray = parsed.d02Tray;
      if (tray && typeof tray === 'object') {
        if (Array.isArray(tray.slots)) {
          var seenTray = [];
          base.d02Tray.slots = [0, 1, 2, 3, 4].map(function (idx) {
            var v = tray.slots[idx];
            if (typeof v === 'number' && v >= 1 && v <= 5 && seenTray.indexOf(v) === -1) {
              seenTray.push(v);
              return v;
            }
            return null;
          });
        }
        if (typeof tray.selectedSlot === 'number' && tray.selectedSlot >= 0 && tray.selectedSlot < 5) {
          base.d02Tray.selectedSlot = tray.selectedSlot;
        }
        if (Array.isArray(tray.compare)) {
          base.d02Tray.compare = tray.compare.filter(function (v, i, a) {
            return typeof v === 'number' && v >= 1 && v <= 5 && a.indexOf(v) === i;
          }).slice(0, 2);
        }
        if (Array.isArray(tray.savedOrder)) {
          var seenSaved = [];
          var cleaned = [0, 1, 2, 3, 4].map(function (idx) {
            var v = tray.savedOrder[idx];
            if (typeof v === 'number' && v >= 1 && v <= 5 && seenSaved.indexOf(v) === -1) {
              seenSaved.push(v);
              return v;
            }
            return null;
          });
          if (cleaned.some(function (v) { return v !== null; })) {
            base.d02Tray.savedOrder = cleaned;
          }
        }
      }
      if (parsed.d04Entry === 'tray' || parsed.d04Entry === 'trace') base.d04Entry = parsed.d04Entry;
      if (Array.isArray(parsed.d04TraceSeen)) {
        base.d04TraceSeen = parsed.d04TraceSeen.filter(function (v, i, a) { return ['edge', 'trim', 'weave'].indexOf(v) !== -1 && a.indexOf(v) === i; });
        if (!base.d04TraceSeen.length) base.d04TraceSeen = ['edge'];
      }
      if (parsed.d09Entry === 'givers' || parsed.d09Entry === 'joy') base.d09Entry = parsed.d09Entry;
      base.d09SoloBack = !!parsed.d09SoloBack;
      if (parsed.course && typeof parsed.course === 'object') {
        base.course = {
          picks: Array.isArray(parsed.course.picks) ? parsed.course.picks.filter(function (id) { return !!getScene(id); }).slice(0, 3) : [],
          idx: typeof parsed.course.idx === 'number' ? Math.max(0, Math.min(2, parsed.course.idx)) : 0,
          active: !!parsed.course.active,
          completed: Array.isArray(parsed.course.completed) ? parsed.course.completed.slice(0, 3) : []
        };
      }
      if (parsed.journey && typeof parsed.journey === 'object') {
        var jSc = (typeof parsed.journey.sceneId === 'string' && getScene(parsed.journey.sceneId)) ? parsed.journey.sceneId : 'D01';
        var validSteps = ['choose', 'pasture', 'stones', 'robe', 'robe-order', 'order', 'rubbing', 'memory', 'hebron2', 'ark2', 'table-search', 'well-trail', 'temple-gifts', 'done'];
        var jStep = validSteps.indexOf(parsed.journey.step) !== -1 ? parsed.journey.step : journeyInitialStep(jSc);
        var jComp = Array.isArray(parsed.journey.completed)
          ? parsed.journey.completed.filter(function (id, i, a) { return !!getScene(id) && a.indexOf(id) === i; })
          : [];
        base.journey = {
          active: !!parsed.journey.active,
          sceneId: jSc,
          step: jStep,
          completed: jComp
        };
      }
      if (Array.isArray(parsed.stonesFound)) {
        base.stonesFound = parsed.stonesFound.filter(function (v, i, a) { return typeof v === 'number' && a.indexOf(v) === i; });
      }
      if (Array.isArray(parsed.brookSpots) && parsed.brookSpots.length === 8) {
        base.brookSpots = parsed.brookSpots.slice();
      }
      if (Array.isArray(parsed.brookOpened)) {
        base.brookOpened = parsed.brookOpened.filter(function (v, i, a) { return typeof v === 'number' && a.indexOf(v) === i; });
      }
      if (typeof parsed.lastSpotIdx === 'number') base.lastSpotIdx = parsed.lastSpotIdx;
      if (Array.isArray(parsed.orderList)) base.orderList = parsed.orderList.slice();
      base.hebronFirstDone = !!parsed.hebronFirstDone;
      if (Array.isArray(parsed.tableFolds)) {
        base.tableFolds = parsed.tableFolds.filter(function (v, i, a) { return (v === 'son' || v === 'table') && a.indexOf(v) === i; });
      }
      if (Array.isArray(parsed.detoursVisited)) {
        base.detoursVisited = parsed.detoursVisited.filter(function (v, i, a) { return typeof v === 'string' && a.indexOf(v) === i; });
      }
      if (parsed.seeds && typeof parsed.seeds === 'object') base.seeds = parsed.seeds;
      if (parsed.telemetry && typeof parsed.telemetry === 'object') {
        base.telemetry.firstAction = parsed.telemetry.firstAction || null;
        base.telemetry.replayCount = Number(parsed.telemetry.replayCount || 0);
      }
      if (parsed.journal && typeof parsed.journal === 'object') base.journal = parsed.journal;
      if ((base.view === 'scene' || base.view === 'detour') && !getScene(base.sceneId)) {
        base.view = 'home';
        base.sceneId = null;
      }
      if (base.view === 'detour' && !DATA.supplements[base.detourId]) {
        base.view = 'scene';
        base.detourId = null;
      }
      if (base.sceneId === 'D02' && base.brookSpots.length !== 8) {
        base.brookSpots = makeBrookSpots(getSeed(base, 'D02'));
      }
    } catch (e) { /* 저장이 깨져 있어도 기본 상태로 연다 */ }
    return base;
  }

  var state = loadState();

  function saveState() {
    if (state.view === 'scene' && state.journey && state.journey.active && state.sceneId === state.journey.sceneId) {
      state.journey.step = state.step;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        view: state.view,
        sceneId: state.sceneId,
        step: state.step,
        detourId: state.detourId,
        d01Opened: state.d01Opened,
        d01ZoomId: state.d01ZoomId,
        d01FirstCover: state.d01FirstCover,
        d01PickedClue: state.d01PickedClue,
        d01FirstRecord: state.d01FirstRecord,
        d01LastSlot: state.d01LastSlot,
        d01ShowFirstArt: state.d01ShowFirstArt,
        d01History: state.d01History,
        d01Entry: state.d01Entry,
        d01CompareBoth: state.d01CompareBoth,
        d04Slots: state.d04Slots,
        d04TracePart: state.d04TracePart,
        d04Mono: state.d04Mono,
        d05Opened: state.d05Opened,
        d05FirstWing: state.d05FirstWing,
        d05Order: state.d05Order,
        d05Entry: state.d05Entry,
        d05ShowTable: state.d05ShowTable,
        d06Opened: state.d06Opened,
        d06Path: state.d06Path,
        d08Pos: state.d08Pos,
        d08Visited: state.d08Visited,
        d08Guess: state.d08Guess,
        d08GuessOk: state.d08GuessOk,
        d09Slots: state.d09Slots,
        d09Mode: state.d09Mode,
        d09FirstRole: state.d09FirstRole,
        d09Turn: state.d09Turn,
        d09CoopPicks: state.d09CoopPicks,
        ageTier: state.ageTier,
        lessClueMode: state.lessClueMode,
        lessClueHelpUsed: state.lessClueHelpUsed,
        handPref: state.handPref,
        returnBookmark: state.returnBookmark,
        d03Entry: state.d03Entry,
        d03Locked: state.d03Locked,
        d07Entry: state.d07Entry,
        d07Seen: state.d07Seen,
        d02Entry: state.d02Entry,
        d02MarkMode: state.d02MarkMode,
        d02Marks: state.d02Marks,
        templeGifts: state.templeGifts,
        wellTrail: state.wellTrail,
        tableSearch: state.tableSearch,
        hebronCards: state.hebronCards,
        rubbing: state.rubbing,
        robe: state.robe,
        pasture: state.pasture,
        lookout: state.lookout,
        lamp: state.lamp,
        d02Camera: state.d02Camera,
        d02Tray: state.d02Tray,
        d04Entry: state.d04Entry,
        d04TraceSeen: state.d04TraceSeen,
        d08Entry: state.d08Entry,
        d09Entry: state.d09Entry,
        d09SoloBack: state.d09SoloBack,
        course: state.course,
        journey: state.journey,
        stonesFound: state.stonesFound,
        brookSpots: state.brookSpots,
        brookOpened: state.brookOpened,
        lastSpotIdx: state.lastSpotIdx,
        orderList: state.orderList,
        hebronFirstDone: state.hebronFirstDone,
        tableFolds: state.tableFolds,
        detoursVisited: state.detoursVisited,
        seeds: state.seeds,
        telemetry: state.telemetry,
        journal: state.journal
      }));
    } catch (e) { /* 저장 불가 환경 무시 */ }
  }

  function getScene(id) {
    for (var i = 0; i < DATA.scenes.length; i++) {
      if (DATA.scenes[i].id === id) return DATA.scenes[i];
    }
    return null;
  }

  function sceneClueIcon(scene) {
    if (!scene || !scene.choices) return 'stone';
    for (var i = 0; i < scene.choices.length; i++) {
      if (scene.choices[i].ok && scene.choices[i].icon) return scene.choices[i].icon;
    }
    return 'stone';
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'text') node.textContent = v;
        else if (k === 'html') node.innerHTML = v;
        else if (k === 'on') {
          Object.keys(v).forEach(function (ev) { node.addEventListener(ev, v[ev]); });
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined || child === false) continue;
      if (Array.isArray(child)) {
        child.forEach(function (c) { if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
      } else {
        node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
      }
    }
    return node;
  }

  function journalCount() {
    return Object.keys(state.journal).length;
  }

  function recordFirstAction(tag) {
    if (!state.telemetry.firstAction) {
      state.telemetry.firstAction = tag;
    }
  }

  function recordDiscovery(scene, extra, keepsake) {
    var entry = state.journal[scene.id] || { id: scene.id, extra: null };
    entry.title = scene.title;
    entry.ref = scene.journalRef || scene.ref;
    entry.place = scene.place || '';
    entry.discovery = scene.discovery;
    entry.clueIcon = sceneClueIcon(scene);
    if (extra) entry.extra = extra;
    if (keepsake) Object.assign(entry, keepsake);
    state.journal[scene.id] = entry;
    if (state.journey && state.journey.active && state.journey.sceneId === scene.id) {
      if (state.journey.completed.indexOf(scene.id) === -1) {
        state.journey.completed.push(scene.id);
      }
      state.journey.step = 'done';
    }
    saveState();
  }

  function resetAllJourneyRounds() {
    state.pasture = pasture.restore({ layout: state.pasture.finished ? ((state.pasture.layout + 1) % 3) : state.pasture.layout });
    state.stonesFound = [];
    state.brookSpots = makeBrookSpots(getSeed(state, 'D02'));
    state.brookOpened = [];
    state.lastSpotIdx = null;
    state.d02Marks = [];
    state.d02MarkMode = false;
    state.d02Camera = {
      position: 1,
      photos: [],
      kept: state.d02Camera ? state.d02Camera.kept : null,
      shade: 0,
      photoShades: {},
      keptShade: state.d02Camera && typeof state.d02Camera.keptShade === 'number' ? state.d02Camera.keptShade : null
    };
    state.d02Tray = {
      slots: [null, null, null, null, null],
      selectedSlot: -1,
      compare: [],
      savedOrder: state.d02Tray && Array.isArray(state.d02Tray.savedOrder) ? state.d02Tray.savedOrder.slice() : null
    };
    state.robe = state.robe.finished ? robe.next(state.robe) : robe.restore();
    state.orderList = makeInitialOrderList(getScene('D03'), getSeed(state, 'D03'));
    state.orderPick = null;
    state.orderMsg = '';
    state.d03Locked = null;
    state.rubbing = rubbing.restore({ first: state.rubbing.finished ? rubbing.other(state.rubbing.first) : state.rubbing.first });
    state.hebronCards = state.hebronCards.phase === 'done' ? hebronCards.next(state.hebronCards) : hebronCards.restore();
    state.lookout = field.lookoutState();
    state.tableSearch = tableSearch.restore();
    state.wellTrail = state.wellTrail.finished ? wellTrail.next(state.wellTrail) : wellTrail.restore();
    state.templeGifts = state.templeGifts.finished ? templeGifts.next(state.templeGifts) : templeGifts.restore();
  }

  function startJourney() {
    recordFirstAction('journey:start:D01');
    resetAllJourneyRounds();
    state.journey = {
      active: true,
      sceneId: 'D01',
      step: 'pasture',
      completed: []
    };
    openScene('D01', false, 'pasture');
  }

  function startBrookCamera() {
    recordFirstAction('field:D02:camera');
    if (state.stonesFound.length >= 5) {
      state.stonesFound = [];
      state.brookSpots = makeBrookSpots(getSeed(state, 'D02'));
      state.brookOpened = [];
      state.lastSpotIdx = null;
      state.d02Marks = [];
      state.d02MarkMode = false;
      state.d02Camera.position = 1;
      state.d02Camera.photos = [];
      state.d02Camera.shade = 0;
      state.d02Camera.photoShades = {};
      state.d02Tray.slots = [null, null, null, null, null];
      state.d02Tray.selectedSlot = -1;
      state.d02Tray.compare = [];
    }
    openScene('D02', false, 'stones');
  }

  function startLookout() {
    recordFirstAction('field:D06');
    if (state.lookout.finished) state.lookout = field.lookoutState();
    openScene('D06', false, 'choose');
  }

  function advanceJourneyTo(nextSceneId, startFn) {
    if (!state.journey) {
      state.journey = { active: true, sceneId: nextSceneId, step: journeyInitialStep(nextSceneId), completed: [] };
    }
    state.journey.active = true;
    if (state.sceneId && state.journey.completed.indexOf(state.sceneId) === -1) {
      state.journey.completed.push(state.sceneId);
    }
    state.journey.sceneId = nextSceneId;
    state.journey.step = journeyInitialStep(nextSceneId);
    startFn();
  }

  function finishJourneyToJournal() {
    if (state.journey && state.journey.active) {
      if (state.journey.completed.indexOf('D09') === -1) {
        state.journey.completed.push('D09');
      }
      state.journey.active = false;
      state.journey.step = 'done';
    }
    openJournal();
  }

  function resumeJourney() {
    if (!state.journey || !state.journey.active || !getScene(state.journey.sceneId)) {
      startJourney();
      return;
    }
    recordFirstAction('journey:resume:' + state.journey.sceneId);
    var scId = state.journey.sceneId;
    var step = state.journey.step || journeyInitialStep(scId);
    if (step === 'done' && scId !== 'D09') {
      var nextIdx = JOURNEY_SCENES.indexOf(scId) + 1;
      if (nextIdx > 0 && nextIdx < JOURNEY_SCENES.length) {
        var nextId = JOURNEY_SCENES[nextIdx];
        var nextStartMap = {
          D02: startBrookCamera,
          D03: startRobe,
          D04: startRubbing,
          D05: startHebronCards,
          D06: startLookout,
          D07: startTableSearch,
          D08: startWellTrail,
          D09: startTempleGifts
        };
        if (nextStartMap[nextId]) {
          advanceJourneyTo(nextId, nextStartMap[nextId]);
          return;
        }
      }
    }
    state.view = 'scene';
    state.sceneId = scId;
    state.step = step;
    state.detourId = null;
    if (scId === 'D02' && (!state.brookSpots || state.brookSpots.length !== 8)) {
      state.brookSpots = makeBrookSpots(getSeed(state, 'D02'));
    }
    if (scId === 'D03' && (step === 'order' || step === 'robe-order') && (!state.orderList || !state.orderList.length)) {
      state.orderList = makeInitialOrderList(getScene('D03'), getSeed(state, 'D03'));
    }
    saveState();
    render();
  }

  function startTempleGifts() {
    recordFirstAction('field:D09:gifts');
    if (state.templeGifts.finished) state.templeGifts = templeGifts.next(state.templeGifts);
    openScene('D09', false, 'temple-gifts');
  }

  function startWellTrail() {
    recordFirstAction('field:D08');
    if (state.wellTrail.finished) state.wellTrail = wellTrail.next(state.wellTrail);
    openScene('D08', false, 'well-trail');
  }

  function startTableSearch() {
    recordFirstAction('field:D07');
    if (state.tableSearch.finished) state.tableSearch = tableSearch.restore();
    openScene('D07', false, 'table-search');
  }

  function startHebronCards() {
    recordFirstAction('field:D05');
    if (state.hebronCards.phase === 'done') state.hebronCards = hebronCards.next(state.hebronCards);
    openScene('D05', false, 'memory');
  }

  function startRubbing() {
    recordFirstAction('field:D04');
    if (state.rubbing.finished) state.rubbing = rubbing.restore({ first: rubbing.other(state.rubbing.first) });
    openScene('D04', false, 'rubbing');
  }

  function startRobe() {
    recordFirstAction('field:D03');
    if (state.sceneId === 'D03' && state.step === 'robe-order') {
      state.view = 'scene';
      state.detourId = null;
      saveState();
      render();
      return;
    }
    if (state.robe.finished) state.robe = robe.next(state.robe);
    openScene('D03', false, 'robe');
  }

  function startPasture() {
    if (state.pasture.finished) {
      state.pasture = pasture.restore({ layout: (state.pasture.layout + 1) % 3 });
    }
    if (!state.journey || !state.journey.active) {
      state.journey = {
        active: true,
        sceneId: 'D01',
        step: 'pasture',
        completed: []
      };
    }
    recordFirstAction('field:D01');
    openScene('D01', false, 'pasture');
  }

  function openScene(sceneId, isReplay, initialStep) {
    var sc = getScene(sceneId);
    if (!sc) return;
    if (isReplay || (sc.id === 'D06' && state.lookout.finished) || (sc.id === 'D09' && state.lamp.finished)) {
      resetFieldRound(sc.id);
    }
    if (isReplay) {
      state.seeds[sc.id] = getSeed(state, sc.id) + 1;
      state.telemetry.replayCount = (state.telemetry.replayCount || 0) + 1;
    }
    var seed = getSeed(state, sc.id);
    state.view = 'scene';
    state.sceneId = sc.id;
    state.step = initialStep || 'choose';
    state.detourId = null;
    state.d01Opened = [];
    state.d01ZoomId = null;
    state.d01FirstCover = null;
    state.d01PickedClue = null;
    state.d04Slots = { jonathan: null, saul: null };
    state.d04PickTag = null;
    state.d04Msg = '';
    if (isReplay) {
      state.d05Opened = [];
      state.d05FirstWing = null;
      state.d05Order = [null, null];
      state.d06Opened = [];
      state.d06Path = null;
      state.d08Pos = 0;
      state.d08Visited = [0];
      state.d08Guess = null;
      state.d08GuessOk = false;
      state.d08GuessMsg = '';
      state.d09Slots = { givers: null, joy: null };
      state.d09Pick = null;
      state.d09Msg = '';
      state.d09Turn = 0;
      state.d09CoopPicks = { object: null, clue: null };
    }
    state.d05Pick = null;
    state.d05Msg = '';
    var d02Done = state.stonesFound.length >= 5;
    if (isReplay || sc.id !== 'D02' || d02Done || !state.brookSpots || state.brookSpots.length !== 8) {
      state.stonesFound = [];
      state.brookSpots = makeBrookSpots(seed);
      state.brookOpened = [];
      state.lastSpotIdx = null;
      state.d02Marks = [];
      state.d02MarkMode = false;
    }
    if (isReplay || sc.id !== 'D03' || !state.orderList || state.orderList.length !== 2 || state.robe.finished) {
      state.orderList = makeInitialOrderList(sc, seed);
      state.orderPick = null;
      state.orderMsg = '';
      state.d03Locked = null;
    }
    state.hebronFirstDone = false;
    state.tableFolds = [];
    state.d07Seen = [];
    saveState();
    render();
  }

  function resetFieldRound(id) {
    if (id === 'D06') state.lookout = field.lookoutState();
    if (id === 'D09') state.lamp = field.lampState();
  }

  function replayCurrentScene(sameLayout) {
    if (!state.sceneId) return;
    var sc = getScene(state.sceneId);
    if (!sc) return;
    resetFieldRound(sc.id);
    if (!sameLayout) {
      state.seeds[sc.id] = getSeed(state, sc.id) + 1;
    }
    state.telemetry.replayCount = (state.telemetry.replayCount || 0) + 1;
    var seed = getSeed(state, sc.id);
    state.detourId = null;
    state.d01Opened = [];
    state.d01ZoomId = null;
    state.d01FirstCover = null;
    state.d01PickedClue = null;
    state.d04Slots = { jonathan: null, saul: null };
    state.d04PickTag = null;
    state.d04Msg = '';
    state.d05Opened = [];
    state.d05FirstWing = null;
    state.d05Order = [null, null];
    state.d05Pick = null;
    state.d05Msg = '';
    state.d06Opened = [];
    state.d06Path = null;
    state.d08Pos = state.d08Entry === 'action' ? 4 : 0;
    state.d08Visited = [state.d08Pos];
    state.d08Guess = null;
    state.d08GuessOk = false;
    state.d08GuessMsg = '';
    state.d09Slots = { givers: null, joy: null };
    state.d09Pick = null;
    state.d09Msg = '';
    if (sc.id === 'D09' && state.d09Mode === 'coop') {
      state.d09FirstRole = (state.d09FirstRole === 'object') ? 'clue' : 'object';
    }
    state.d09Turn = 0;
    state.d09CoopPicks = { object: null, clue: null };
    state.stonesFound = [];
    state.brookSpots = makeBrookSpots(seed);
    state.brookOpened = [];
    state.lastSpotIdx = null;
    state.d02Marks = [];
    state.d02MarkMode = false;
    state.orderList = makeInitialOrderList(sc, seed);
    state.orderPick = null;
    state.orderMsg = '';
    state.d03Locked = null;
    state.hebronFirstDone = false;
    state.tableFolds = [];
    state.d07Seen = [];
    /* 다시 놀기에서는 해당 장면의 핵심 수첩 놀이로 바로 들어가 다른 배치를 체험하게 한다 */
    if (sc.mode === 'stones') {
      state.d02Camera.position = 1;
      state.d02Camera.photos = [];
      state.d02Camera.shade = 0;
      state.d02Camera.photoShades = {};
      state.step = 'stones';
    }
    else if (sc.mode === 'order') state.step = 'order';
    else state.step = 'choose';
    saveState();
    render();
  }

  function startQuickTrial() {
    recordFirstAction('quick-trial:D02');
    openScene('D02', false);
    state.step = 'stones';
    saveState();
    render();
  }

  function openDetour(detourId) {
    state.view = 'detour';
    state.detourId = detourId;
    if (state.sceneId && detourId) {
      var key = state.sceneId + ':' + detourId;
      if (state.detoursVisited.indexOf(key) === -1) state.detoursVisited.push(key);
    }
    saveState();
    render();
  }

  function openGuardian() {
    state.view = 'guardian';
    saveState();
    render();
  }

  function returnFromDetour() {
    state.view = 'scene';
    state.detourId = null;
    saveState();
    render();
  }

  function openJournal() {
    state.view = 'journal';
    saveState();
    render();
  }

  function goHome() {
    state.view = 'home';
    state.detourId = null;
    saveState();
    render();
  }

  function renderTopbar(title, leftBtn, rightBtn) {
    return el('header', { class: 'topbar' },
      leftBtn || null,
      el('div', { class: 'topbar-title', text: title }),
      rightBtn || null
    );
  }

  function currentJourneySceneId() {
    if (!state.journey || !state.journey.active) return null;
    var scId = state.journey.sceneId || 'D01';
    if (state.journey.step === 'done' && scId !== 'D09') {
      var nextIdx = JOURNEY_SCENES.indexOf(scId) + 1;
      if (nextIdx > 0 && nextIdx < JOURNEY_SCENES.length) return JOURNEY_SCENES[nextIdx];
    }
    return scId;
  }

  function renderSceneCard(sc) {
    var done = !!state.journal[sc.id];
    var rec = state.journal[sc.id];
    var isJourneyHere = currentJourneySceneId() === sc.id;
    return el('button', {
      class: 'scene-card' + (done ? ' done' : '') + (isJourneyHere ? ' journey-here' : ''),
      'data-scene': sc.id,
      'data-journey-here': isJourneyHere ? 'true' : null,
      on: { click: function () { recordFirstAction('scene:' + sc.id); openScene(sc.id, false); } }
    },
      el('div', { class: 'scene-badge', text: isJourneyHere ? '이어하기' : (done ? '완료' : sc.id) }),
      el('div', { class: 'scene-info' },
        el('div', { class: 'scene-name', text: sc.title }),
        el('div', { class: 'scene-meta' },
          el('span', { class: 'ref', text: sc.ref }),
          sc.place ? el('span', { class: 'tag', text: sc.place }) : null,
          isJourneyHere ? el('span', { class: 'tag journey-here-tag', text: '아홉 장면 떠난 자리' }) : null,
          done ? el('span', { class: 'scene-state', text: '일지에 기록됨' }) : null
        )
      ),
      done && rec && rec.clueIcon ? el('div', { class: 'scene-clue-mini', html: ART.icon(rec.clueIcon) }) : null
    );
  }

  function renderHome() {
    function refreshChoice(selector) {
      var scroll = root.querySelector('.home-body').scrollTop;
      saveState();
      render();
      root.querySelector('.home-body').scrollTop = scroll;
      var control = root.querySelector(selector);
      control.focus({ preventScroll: true });
      control.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    var doneCount = journalCount();
    var total = DATA.scenes.length;
    var mainScenes = DATA.scenes.filter(function (sc) { return sc.group !== 'extra'; });
    var extraScenes = DATA.scenes.filter(function (sc) { return sc.group === 'extra'; });

    var tierLabels = { t1: '8~10세 성경 탐험', t2: '11~13세 · 단서 한 장부터', t3: '14~17세 · 어느 기록인지 가려내기' };
    var tierRow = el('div', { class: 'd04-trace-tabs', 'data-tier-switcher': state.ageTier, role: 'group', 'aria-label': '나이 단계 선택' },
      [
        { id: 't1', label: '8~10세' },
        { id: 't2', label: '11~13세' },
        { id: 't3', label: '14~17세' }
      ].map(function (tr) {
        var active = state.ageTier === tr.id;
        return el('button', {
          class: 'd04-trace-tab' + (active ? ' active' : ''),
          'data-tier': tr.id,
          'aria-pressed': String(active),
          on: {
            click: function () {
              state.ageTier = tr.id;
              state.lessClueMode = (tr.id === 't2');
              refreshChoice('[data-tier="' + tr.id + '"]');
            }
          }
        }, tr.label);
      })
    );

    var course = state.course || { picks: [], idx: 0, active: false, completed: [] };
    var canResumeCourse = course.active && course.picks.length === 3 && course.idx < 3;
    var resumeSc = canResumeCourse ? getScene(course.picks[course.idx]) : null;

    var courseBox = el('section', { class: 'notebook-map d05-hebron-board', 'data-course-box': 'true' },
      el('div', { class: 'd01-zoom-head' },
        el('span', { class: 'tag', text: '『탐험대 이야기』 내가 고르는 세 장면 코스' }),
        el('span', { class: 'ref', text: course.picks.length + ' / 3 선택' })
      ),
      canResumeCourse && resumeSc ? el('button', {
        class: 'btn brass d04-check-btn',
        'data-action': 'course-resume',
        on: {
          click: function () {
            openScene(resumeSc.id, false);
          }
        }
      }, '중단한 코스 이어하기 (' + (course.idx + 1) + '/3 · ' + resumeSc.id + ' ' + resumeSc.title + ')') : null,
      el('p', { class: 'd05-wing-fact', text: '원하는 장면 1~3개를 순서대로 눌러 고르세요. 첫 선택 직후 바로 놀이를 열거나 3개를 다 고른 뒤 시작할 수 있어요.' }),
      el('div', { class: 'd04-tag-tray', 'data-course-picks': course.picks.join(',') },
        DATA.scenes.map(function (sc) {
          var pos = course.picks.indexOf(sc.id);
          return el('button', {
            class: 'd05-mini-btn' + (pos !== -1 ? ' active' : ''),
            'data-course-pick': sc.id,
            'aria-pressed': String(pos !== -1),
            on: {
              click: function () {
                if (pos !== -1) {
                  course.picks.splice(pos, 1);
                } else if (course.picks.length < 3) {
                  course.picks.push(sc.id);
                }
                state.course = course;
                refreshChoice('[data-course-pick="' + sc.id + '"]');
              }
            }
          }, (pos !== -1 ? ((pos + 1) + '번 · ') : '') + sc.id);
        })
      ),
      el('div', { class: 'd05-wing-place-btns' },
        el('button', {
          class: 'btn brass d08-step-btn',
          'data-action': 'course-start',
          disabled: course.picks.length === 0,
          on: {
            click: function () {
              var full = course.picks.slice();
              for (var i = 0; i < DATA.scenes.length && full.length < 3; i++) {
                if (full.indexOf(DATA.scenes[i].id) === -1) full.push(DATA.scenes[i].id);
              }
              state.course = { picks: full, idx: 0, active: true, completed: [] };
              recordFirstAction('course:start:' + full.join(','));
              openScene(full[0], false);
            }
          }
        }, course.picks.length ? ('선택한 ' + course.picks[0] + ' 바로 열기 (3장면 코스)') : '장면을 먼저 고르세요'),
        el('button', {
          class: 'btn plain d08-step-btn',
          'data-action': 'course-clear',
          disabled: course.picks.length === 0 && !course.active,
          on: {
            click: function () {
              state.course = { picks: [], idx: 0, active: false, completed: [] };
              refreshChoice('[data-course-pick]');
            }
          }
        }, '코스 초기화')
      )
    );

    function pickUnopenedRoute() {
      for (var i = 0; i < DATA.scenes.length; i++) {
        if (!state.journal[DATA.scenes[i].id]) {
          return {
            sceneId: DATA.scenes[i].id,
            label: DATA.scenes[i].id + ' · ' + DATA.scenes[i].title + ' (아직 열지 않은 장면)',
            setup: function (id) { openScene(id, false); }
          };
        }
      }
      if (state.d06Path !== 'place') {
        return {
          sceneId: 'D06',
          label: 'D06 · 도착한 곳부터(장막 → 궤) 관찰 경로',
          setup: function () {
            openScene('D06', true);
            state.d06Path = 'place';
            state.d06Opened = ['tent'];
            saveState();
            render();
          }
        };
      }
      if (state.d09Mode !== 'coop') {
        return {
          sceneId: 'D09',
          label: 'D09 · 둘이 나누어 보는 차례 넘기기 경로',
          setup: function () {
            openScene('D09', true);
            state.d09Mode = 'coop';
            state.d09Turn = 0;
            saveState();
            render();
          }
        };
      }
      return {
        sceneId: 'D01',
        label: 'D01 · 자리 바뀐 목자의 물건 다시 찾기 경로',
        setup: function () { openScene('D01', true); }
      };
    }

    function renderTracesCard() {
      var doneIds = (state.course && state.course.completed && state.course.completed.length)
        ? state.course.completed.slice()
        : Object.keys(state.journal);
      if (!doneIds.length) return null;
      var traces = doneIds.slice(-2).map(function (id) {
        var sc = getScene(id);
        var rec = state.journal[id];
        if (!sc) return null;
        return el('div', { class: 'd08-card', 'data-trace-item': id },
          el('div', { class: 'd01-zoom-head' },
            el('span', { class: 'tag', text: '지난 흔적 · ' + sc.id + ' ' + sc.title }),
            el('span', { class: 'ref', text: (rec && rec.ref) || sc.ref })
          ),
          el('p', { class: 'd05-wing-fact', text: (rec && rec.extra) || sc.discovery })
        );
      }).filter(Boolean);
      var unopened = pickUnopenedRoute();
      return el('section', { class: 'd05-reopen-card', 'data-traces-card': 'true' },
        el('div', { class: 'd01-zoom-head' },
          el('span', { class: 'tag', text: '어제의 흔적으로 다시 시작' }),
          el('span', { class: 'ref', text: '흔적 ' + traces.length + '개 · 새 경로 1곳' })
        ),
        traces,
        el('button', {
          class: 'btn brass d04-check-btn',
          'data-action': 'open-unopened-route',
          'data-route-scene': unopened.sceneId,
          on: { click: function () { unopened.setup(unopened.sceneId); } }
        }, '아직 열지 않은 경로 바로 들어가기: ' + unopened.label)
      );
    }

    var tracesHomeCard = doneCount > 0 ? renderTracesCard() : null;

    var jr = state.journey || { active: false, sceneId: 'D01', step: 'pasture', completed: [] };
    var jrCompleted = Array.isArray(jr.completed) ? jr.completed : [];
    var jrCurId = currentJourneySceneId();
    var jrCurSc = jrCurId ? getScene(jrCurId) : null;
    var jrPosNum = jrCurSc ? (JOURNEY_SCENES.indexOf(jrCurSc.id) + 1) : 1;

    var gamesHeading = el('h2', { class: 'home-games-heading', tabindex: '-1', text: '장면별 놀이' });
    var journeyBox = el('section', {
      class: 'journey-box',
      'aria-label': '아홉 장면 탐험',
      'data-journey-box': 'true',
      'data-journey-active': String(!!jr.active),
      'data-journey-current': jrCurSc ? jrCurSc.id : 'none',
      'data-journey-completed': jrCompleted.join(',')
    },
      el('span', { class: 'journey-status', 'data-journey-status': 'true', text: jrCurSc
        ? (jrPosNum + '번째 장면 · ' + jrCurSc.title)
        : (jrCompleted.length === 9 ? '아홉 장면 완주' : '첫 장면 · ' + getScene('D01').title) }),
      el('div', { class: 'journey-strip', role: 'list', 'aria-label': '아홉 장면 연속 여정 현황' },
        JOURNEY_SCENES.map(function (id, index) {
          var isCur = !!(jrCurSc && jrCurSc.id === id);
          var isDone = jrCompleted.indexOf(id) !== -1 && !isCur;
          var stName = isCur ? 'current' : (isDone ? 'done' : 'pending');
          return el('span', {
            class: 'journey-pill ' + stName,
            role: 'listitem',
            'data-journey-pill': id,
            'data-journey-state': stName,
            'aria-current': isCur ? 'step' : null,
            'aria-label': getScene(id).title + (isCur ? ' · 이어갈 장면' : (isDone ? ' · 완료' : '')),
            text: String(index + 1) + (isDone ? ' ✓' : '')
          });
        })
      ),
      el('button', {
        class: 'btn brass',
        'data-action': jrCurSc ? 'journey-resume' : 'journey-start',
        'data-resume-scene': jrCurSc ? jrCurSc.id : null,
        on: { click: jrCurSc ? resumeJourney : startJourney }
      }, jrCurSc ? '떠난 자리 이어하기' : '아홉 장면 처음부터 시작하기'),
      el('button', {
        type: 'button', class: 'journey-shortcuts',
        on: { click: function () {
          gamesHeading.focus({ preventScroll: true });
          gamesHeading.scrollIntoView({ block: 'start' });
        } }
      }, '장면별 놀이 고르기 ↓')
    );

    root.replaceChildren(
      renderTopbar('다윗의 아홉 장면', null,
        el('button', { class: 'topbtn brass', 'data-action': 'journal', on: { click: openJournal } }, '탐험 일지 ' + doneCount + '/' + total)
      ),
      el('main', { class: 'home-body' },
        el('section', { class: 'hero' },
          el('div', { class: 'hero-landscape' },
            el('div', { class: 'hero-kicker', text: tierLabels[state.ageTier] || tierLabels.t1 }),
            el('h1', { text: '다윗의 발자취를 살펴보자' })
          ),
          journeyBox
        ),
        el('section', { class: 'home-games', 'aria-label': '장면별 놀이와 설정' },
          gamesHeading,
          el('div', { class: 'picture-starts' },
            el('button', { type: 'button', class: 'meadow-start', 'data-field-start': 'D01', on: { click: startPasture } },
              el('span', { text: '들판 망원경 열기 ›' }), el('img', { src: 'media/sheep-lamb.webp', alt: '' })),
            el('button', { type: 'button', class: 'robe-start', 'data-field-start': 'D03', on: { click: startRobe } }, '겉옷 그림 맞추기 ›')
          ),
          el('div', { class: 'field-starts' },
            el('button', { class: 'trial-btn', 'data-field-start': 'D04', on: { click: startRubbing } }, '탁본 뜨기'),
            el('button', { class: 'trial-btn', 'data-field-start': 'D05', on: { click: startHebronCards } }, '기억 카드'),
            el('button', { class: 'trial-btn', 'data-field-start': 'D06', on: { click: function () {
              recordFirstAction('field:D06');
              openScene('D06', false);
            } } }, '행렬 관찰하기'),
            el('button', { class: 'trial-btn', 'data-field-start': 'D07', on: { click: startTableSearch } }, '식탁 돋보기'),
            el('button', { class: 'trial-btn', 'data-field-start': 'D08', on: { click: startWellTrail } }, '우물 길 수첩'),
            el('button', { class: 'trial-btn', 'data-field-start': 'D09-gifts', on: { click: startTempleGifts } }, '예물 빛수첩'),
            el('button', { class: 'trial-btn', 'data-field-start': 'D09', on: { click: function () {
              recordFirstAction('field:D09');
              state.d09Mode = 'solo';
              openScene('D09', false);
            } } }, '관찰등 켜기')
          ),
          tierRow,
          jrCurSc ? el('button', {
            class: 'btn plain', 'data-action': 'journey-start', on: { click: startJourney }
          }, '첫 장면부터 새 여정 시작') : null,
          el('div', { class: 'progress-row' },
            el('span', { class: 'progress-pill', text: '발견 기록 ' + doneCount + ' / ' + total }),
            el('button', {
              class: 'trial-btn',
              'data-action': 'quick-trial',
              on: { click: startQuickTrial }
            }, '체험 한 판 바로 시작 (시냇가 돌밭 · 『탐험대 이야기』)')
          ),
          el('div', { class: 'd05-wing-place-btns', 'data-trial-entry': 'true' },
            el('button', {
              class: 'btn brass d08-step-btn',
              'data-action': 'trial-solo',
              on: {
                click: function () {
                  recordFirstAction('trial:solo:D01');
                  openScene('D01', false);
                }
              }
            }, '혼자 짧게 바로 시작 (D01 덮개 관찰)'),
            el('button', {
              class: 'btn plain d08-step-btn',
              'data-action': 'trial-coop',
              on: {
                click: function () {
                  recordFirstAction('trial:coop:D09');
                  openScene('D09', false);
                  state.d09Mode = 'coop';
                  state.d09FirstRole = 'object';
                  state.d09Turn = 0;
                  state.d09CoopPicks = { object: null, clue: null };
                  saveState();
                  render();
                }
              }
            }, '둘이 협력 바로 시작 (D09 차례 넘기기)')
          )
        ),
        tracesHomeCard,
        courseBox,
        el('div', { class: 'section-head', text: '다윗의 일곱 관찰 (D01~D07)' }),
        el('div', { class: 'scene-list' }, mainScenes.map(renderSceneCard)),
        extraScenes.length ? el('div', { class: 'section-head', text: '더 보기 · 추가 관찰 (D08~D09)' }) : null,
        extraScenes.length ? el('div', { class: 'scene-list' }, extraScenes.map(renderSceneCard)) : null,
        el('div', { class: 'guardian-bar' },
          el('button', {
            class: 'btn plain',
            'data-action': 'guardian-guide',
            on: { click: openGuardian }
          }, '부모·교사 동반 읽기 및 진도 안내')
        )
      )
    );
  }

  function handleChoice(sc, choice) {
    recordFirstAction(sc.id + ':choice:' + choice.id);
    if (choice.detour) {
      openDetour(choice.detour);
      return;
    }
    if (!choice.ok) return;
    if (sc.mode === 'stones') {
      state.step = 'stones';
      if (!state.brookSpots || state.brookSpots.length !== 8) {
        state.brookSpots = makeBrookSpots(getSeed(state, sc.id));
      }
      saveState();
      render();
    } else if (sc.id === 'D04' && state.step === 'rubbing') {
      state.rubbing.finished = true;
      state.step = 'done';
      recordDiscovery(sc, null, { rubbings: rubbing.restore(state.rubbing) });
      render();
    } else if (sc.id === 'D01' && state.step === 'pasture') {
      state.pasture.finished = true;
      state.step = 'done';
      recordDiscovery(sc, '『탐험대 이야기』 들판 수첩 · ' + state.pasture.seen.map(pasture.label).join(' → '));
      render();
    } else if (sc.mode === 'order') {
      state.step = state.step === 'robe' ? 'robe-order' : 'order';
      if (!state.orderList.length && sc.orderItems) {
        state.orderList = makeInitialOrderList(sc, getSeed(state, sc.id));
      }
      saveState();
      render();
    } else if (sc.mode === 'hebron') {
      state.hebronFirstDone = true;
      if (state.step === 'memory') state.hebronCards.phase = 'later';
      else state.step = 'hebron2';
      saveState();
      render();
    } else if (sc.mode === 'ark') {
      state.step = 'ark2';
      saveState();
      render();
    } else if (sc.id === 'D07') {
      state.tableFolds = ['son', 'table'];
      var keepsake;
      if (state.step === 'table-search') {
        state.tableSearch.finished = true;
        keepsake = { tablePictures: state.tableSearch.shots.slice() };
      }
      state.step = 'done';
      recordDiscovery(sc, '수첩 연결: 요나단의 아들 므비보셋(삼하 9:6–7) ↔ 왕의 식탁(삼하 9:10–13)', keepsake);
      render();
    } else if (sc.id === 'D08' && state.step === 'well-trail') {
      state.wellTrail.finished = true;
      state.step = 'done';
      recordDiscovery(sc, '우물 길 기록: ' + state.wellTrail.shots.length + '곳 (삼하 23:13–17)', { wellPictures: state.wellTrail.shots.slice() });
      render();
    } else if (sc.id === 'D09' && state.step === 'temple-gifts') {
      state.templeGifts.finished = true;
      state.step = 'done';
      recordDiscovery(sc, '성전 예물 빛수첩: ' + state.templeGifts.shots.length + '곳 (대상 29:6–9)', { giftPictures: state.templeGifts.shots.slice() });
      render();
    } else {
      recordDiscovery(sc);
      state.step = 'done';
      saveState();
      render();
    }
  }

  /* 놀이 3(D07) + A27·A28: 두 진입 경로(식탁/약속)와 날개 접기·대조 후 연결 확정 */
  function renderD07FoldMap(sc) {
    var seed = getSeed(state, 'D07');
    var curEntry = state.d07Entry === 'table' ? 'table' : (state.d07Entry === 'promise' ? 'promise' : null);
    var folds = [
      {
        id: 'son',
        dir: '왼쪽 날개',
        title: '요나단의 아들',
        sub: '삼하 9:1, 6–7 · 므비보셋',
        icon: 'person'
      },
      {
        id: 'table',
        dir: '오른쪽 날개',
        title: '왕의 식탁',
        sub: '삼하 9:10–13 · 늘 함께 먹음',
        icon: 'table'
      }
    ];
    if (curEntry === 'table' || (!curEntry && seed % 2 === 1)) folds.reverse();
    folds[0].dir = '왼쪽 날개';
    folds[1].dir = '오른쪽 날개';

    var entryBar = el('div', { class: 'd05-wing-place-btns', 'data-d07-entry-bar': curEntry || 'none' },
      el('button', {
        class: 'd05-mini-btn' + (curEntry === 'promise' ? ' active' : ''),
        'data-d07-entry': 'promise',
        'aria-pressed': String(curEntry === 'promise'),
        on: {
          click: function () {
            recordFirstAction('D07:entry:promise');
            state.d07Entry = 'promise';
            state.tableFolds = ['son'];
            if (state.d07Seen.indexOf('son') === -1) state.d07Seen.push('son');
            saveState();
            render();
          }
        }
      }, '친구의 약속부터 (삼하 9:1, 6–7)'),
      el('button', {
        class: 'd05-mini-btn' + (curEntry === 'table' ? ' active' : ''),
        'data-d07-entry': 'table',
        'aria-pressed': String(curEntry === 'table'),
        on: {
          click: function () {
            recordFirstAction('D07:entry:table');
            state.d07Entry = 'table';
            state.tableFolds = ['table'];
            if (state.d07Seen.indexOf('table') === -1) state.d07Seen.push('table');
            saveState();
            render();
          }
        }
      }, '식탁 물건부터 (삼하 9:10–13)')
    );

    var foldNodes = folds.map(function (f) {
      var opened = state.tableFolds.indexOf(f.id) !== -1;
      var seen = state.d07Seen.indexOf(f.id) !== -1;
      return el('button', {
        class: 'fold-wing' + (opened ? ' opened' : ''),
        'data-fold': f.id,
        'data-fold-seen': String(seen),
        'aria-expanded': String(opened),
        on: {
          click: function () {
            recordFirstAction('D07:fold:' + f.id);
            var idx = state.tableFolds.indexOf(f.id);
            if (idx === -1) {
              state.tableFolds.push(f.id);
              if (state.d07Seen.indexOf(f.id) === -1) state.d07Seen.push(f.id);
            } else {
              /* A28: 이미 펼친 날개를 다시 접어 한쪽씩 번갈아 대조할 수 있게 한다 */
              state.tableFolds.splice(idx, 1);
            }
            saveState();
            render();
          }
        }
      },
        el('div', { class: 'fold-dir', text: f.dir + (opened ? ' · 펼쳐짐 (누르면 접기)' : (seen ? ' · 확인함 (다시 펼치기)' : ' · 펼치기')) }),
        el('div', { class: 'fold-main' },
          el('span', { class: 'fold-icon', html: ART.icon(f.icon) }),
          el('div', { class: 'fold-text' },
            el('span', { class: 'fold-title', text: f.title }),
            el('span', { class: 'fold-sub', text: opened ? f.sub : (seen ? '확인 완료 · 다시 펼쳐 대조 가능' : '눌러서 수첩 펼치기') })
          )
        )
      );
    });

    var bothSeen = state.d07Seen.indexOf('son') !== -1 && state.d07Seen.indexOf('table') !== -1;
    var entryLabel = curEntry === 'table' ? '식탁 물건부터' : (curEntry === 'promise' ? '친구의 약속부터' : '자유 펼치기');

    return el('section', {
      class: 'notebook-map',
      'data-notebook-map': 'D07',
      'data-d07-seen-count': String(state.d07Seen.length),
      'data-d07-open-count': String(state.tableFolds.length)
    },
      el('div', { class: 'one-line-guide', text: '『탐험대 이야기』 수첩의 두 날개를 어느 쪽부터든 펼치고, 필요하면 하나를 접어 대조한 뒤 연결을 확정해 보세요.' }),
      entryBar,
      el('div', { class: 'fold-grid' }, foldNodes),
      el('div', { class: 'actions' },
        el('button', {
          class: 'btn ' + (bothSeen ? 'brass' : 'plain'),
          'data-action': 'd07-confirm-link',
          disabled: !bothSeen,
          on: {
            click: function () {
              if (!bothSeen) return;
              recordDiscovery(sc, '수첩 연결(' + entryLabel + '): 요나단의 아들(삼하 9:1, 6–7) ↔ 왕의 식탁(삼하 9:10–13)');
              state.step = 'done';
              saveState();
              render();
            }
          }
        }, bothSeen ? '두 단서 연결 확정하기 (삼하 9:1, 6–7, 10–13)' : '두 날개를 모두 펼쳐 본 뒤 확정할 수 있어요')
      )
    );
  }

  /* A01(D01): 『탐험대 이야기』 목자의 물건 찾기 — 수첩 안 두 덮개 관찰 지점과 즉시 확대 창 */
  function getD01Spot(id) {
    for (var i = 0; i < D01_SPOTS.length; i++) {
      if (D01_SPOTS[i].id === id) return D01_SPOTS[i];
    }
    return null;
  }

  function renderD01Notebook(sc) {
    var seed = getSeed(state, 'D01');
    var layout = getD01Layout(seed);
    var curEntry = state.d01Entry === 'horn' ? 'horn' : 'shepherd';
    var baseOrder = curEntry === 'horn' ? ['horn', 'shepherd'] : layout.order.slice();
    var spots = baseOrder.map(getD01Spot);

    var entryBar = el('div', { class: 'd05-wing-place-btns', 'data-d01-entry-bar': curEntry },
      el('button', {
        class: 'd05-mini-btn' + (curEntry === 'shepherd' ? ' active' : ''),
        'data-d01-entry': 'shepherd',
        'aria-pressed': String(curEntry === 'shepherd'),
        on: {
          click: function () {
            recordFirstAction('D01:entry:shepherd');
            state.d01Entry = 'shepherd';
            if (state.d01Opened.indexOf('shepherd') === -1) state.d01Opened.push('shepherd');
            if (!state.d01FirstCover) state.d01FirstCover = 'shepherd';
            state.d01ZoomId = 'shepherd';
            saveState();
            render();
          }
        }
      }, '들판의 목자부터 (삼상 16:11)'),
      el('button', {
        class: 'd05-mini-btn' + (curEntry === 'horn' ? ' active' : ''),
        'data-d01-entry': 'horn',
        'aria-pressed': String(curEntry === 'horn'),
        on: {
          click: function () {
            recordFirstAction('D01:entry:horn');
            state.d01Entry = 'horn';
            if (state.d01Opened.indexOf('horn') === -1) state.d01Opened.push('horn');
            if (!state.d01FirstCover) state.d01FirstCover = 'horn';
            state.d01ZoomId = 'horn';
            saveState();
            render();
          }
        }
      }, '사무엘의 기름 뿔부터 (삼상 16:13)')
    );

    var coverNodes = spots.map(function (sp, idx) {
      var opened = state.d01Opened.indexOf(sp.id) !== -1;
      var active = state.d01ZoomId === sp.id;
      var slotLabel = layout.dir === 'col' ? (idx === 0 ? '위쪽 창' : '아래쪽 창') : (idx === 0 ? '왼쪽 창' : '오른쪽 창');
      return el('div', { class: 'd01-cover-wrap', 'data-d01-cover-wrap': sp.id },
        el('button', {
          class: 'd01-cover' + (opened ? ' opened' : '') + (active ? ' active' : ''),
          'data-d01-cover': sp.id,
          'data-d01-slot': String(idx),
          'aria-expanded': String(opened),
          'aria-pressed': String(active),
          on: {
            click: function () {
              recordFirstAction('D01:cover:' + sp.id);
              if (state.d01Opened.indexOf(sp.id) === -1) state.d01Opened.push(sp.id);
              if (!state.d01FirstCover) state.d01FirstCover = sp.id;
              state.d01ZoomId = sp.id;
              saveState();
              render();
            },
            keydown: function (ev) {
              if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
                ev.preventDefault();
                var other = root.querySelector('[data-d01-slot="' + ((idx + 1) % 2) + '"]');
                if (other) other.focus();
              }
            }
          }
        },
          el('div', { class: 'd01-cover-top' },
            el('span', { class: 'd01-cover-kind', text: slotLabel + ' · ' + sp.kind }),
            el('span', { class: 'd01-cover-state', text: active ? '확대 중' : (opened ? '열림' : '덮개 열기') })
          ),
          el('div', { class: 'd01-cover-main' },
            el('span', { class: 'fold-icon', html: ART.icon(sp.icon) }),
            el('div', { class: 'fold-text' },
              el('span', { class: 'fold-title', text: opened ? sp.title : sp.coverLabel }),
              el('span', { class: 'fold-sub', text: opened ? (sp.ref + ' · 눌러서 크게 보기') : '눌러서 덮개 들기' })
            )
          )
        ),
        opened ? el('button', {
          class: 'd04-undo-btn',
          'data-d01-fold': sp.id,
          on: {
            click: function () {
              var pos = state.d01Opened.indexOf(sp.id);
              if (pos !== -1) state.d01Opened.splice(pos, 1);
              if (state.d01ZoomId === sp.id) {
                state.d01ZoomId = state.d01Opened.length ? state.d01Opened[0] : null;
              }
              saveState();
              render();
            }
          }
        }, '덮개 접기') : null
      );
    });

    var lessOn = !!(state.lessClueMode || state.ageTier === 't2');
    var d01HelpUsed = !!(state.lessClueHelpUsed && state.lessClueHelpUsed.D01);

    var activeSpot = state.d01ZoomId ? getD01Spot(state.d01ZoomId) : null;
    var activeSlotIdx = activeSpot ? layout.order.indexOf(activeSpot.id) : -1;
    var zoomPanel;
    if (activeSpot) {
      zoomPanel = el('div', { class: 'd01-zoom-panel', 'data-d01-zoom': activeSpot.id },
        el('div', { class: 'd01-zoom-head' },
          el('span', { class: 'tag', text: '확대 관찰 · ' + activeSpot.kind }),
          el('span', { class: 'ref', text: (!lessOn || d01HelpUsed) ? activeSpot.ref : '단서 한 장 모드 · 장절 가림' })
        ),
        el('div', { class: 'd01-zoom-art', html: ART.zoom(activeSpot.zoomArt) }),
        el('div', { class: 'd01-zoom-title', text: activeSpot.title }),
        (!lessOn || d01HelpUsed)
          ? el('p', { class: 'd01-zoom-detail', text: activeSpot.detail })
          : el('p', { class: 'd01-zoom-detail', text: '단서 한 장만으로 스스로 일지에 가져가거나, 필요할 때 도움을 1회 열어 볼 수 있어요.' }),
        el('button', {
          class: 'btn brass d01-take-btn',
          'data-action': 'd01-bring-journal',
          'data-d01-pick': activeSpot.id,
          on: {
            click: function () {
              var firstSpot = getD01Spot(state.d01FirstCover) || activeSpot;
              state.d01PickedClue = activeSpot.id;
              if (!state.d01FirstRecord) {
                state.d01FirstRecord = {
                  clueId: activeSpot.id,
                  clueTitle: activeSpot.title,
                  firstCover: firstSpot.id,
                  zoomArt: activeSpot.zoomArt,
                  ref: activeSpot.ref,
                  seed: seed,
                  slotIdx: activeSlotIdx
                };
              }
              state.d01LastSlot = {
                seed: seed,
                layout: layout.label,
                slotIdx: activeSlotIdx,
                clueId: activeSpot.id,
                clueTitle: activeSpot.title,
                ref: activeSpot.ref
              };
              state.d01History.push(state.d01LastSlot);
              var solvePrefix = lessOn
                ? (d01HelpUsed ? '[11~13세 · 도움 1회 사용] ' : '[11~13세 · 스스로 해결] ')
                : '';
              var extraMsg = state.d01FirstRecord && seed > 0
                ? (solvePrefix + '처음 판 기록 보존: ' + state.d01FirstRecord.clueTitle + '(' + state.d01FirstRecord.ref + ') / 이번 판(' + layout.label + ' #' + (activeSlotIdx + 1) + '번 자리): ' + activeSpot.title)
                : (solvePrefix + '『탐험대 이야기』 수첩 관찰: 먼저 연 덮개(' + firstSpot.kind + ') → 일지로 가져온 단서(' + activeSpot.title + ' · ' + activeSpot.ref + ')');
              recordDiscovery(sc, extraMsg);
              state.step = 'done';
              saveState();
              render();
            }
          }
        }, '\'' + activeSpot.title + '\' 단서를 일지로 가져오기')
      );
    } else {
      zoomPanel = el('div', { class: 'd01-zoom-empty', 'data-d01-zoom': 'none' },
        seed > 0
          ? ('단서 자리가 바뀌었어요(' + layout.label + '). 다시 펼칠 창을 골라 눌러 보세요.')
          : '덮개를 하나 들면 그 자리의 단서가 바로 확대돼요.'
      );
    }

    var lessBar = el('div', { class: 'd01-memory-row', 'data-less-clue-bar': 'D01' },
      el('button', {
        class: 'd04-undo-btn',
        'data-action': 'toggle-less-clue',
        'aria-pressed': String(lessOn),
        on: {
          click: function () {
            state.lessClueMode = !lessOn;
            if (!state.lessClueMode && state.ageTier === 't2') state.ageTier = 't1';
            if (state.lessClueMode) state.lessClueHelpUsed.D01 = false;
            saveState();
            render();
          }
        }
      }, lessOn ? '11~13세 단서 한 장부터 켜짐 ✓' : '11~13세 단서 한 장부터 켜기'),
      lessOn ? el('button', {
        class: 'd04-undo-btn',
        'data-action': 'd01-help',
        disabled: d01HelpUsed,
        on: {
          click: function () {
            state.lessClueHelpUsed.D01 = true;
            saveState();
            render();
          }
        }
      }, d01HelpUsed ? '추가 단서 도움 사용됨(1회)' : '추가 단서 도움 1회 보기') : null
    );

    var firstRec = state.d01FirstRecord;
    var firstRecBlock = null;
    if (firstRec) {
      firstRecBlock = el('div', { class: 'd01-memory-bar', 'data-d01-memory': 'true' },
        el('div', { class: 'd01-memory-row' },
          el('span', { class: 'd01-memory-text', text: '전 판 일지 기록 보존: ' + firstRec.clueTitle + ' (' + firstRec.ref + ')' }),
          el('button', {
            class: 'd01-memory-btn',
            'data-action': 'd01-toggle-first-art',
            'aria-pressed': String(!!state.d01ShowFirstArt),
            on: {
              click: function () {
                state.d01ShowFirstArt = !state.d01ShowFirstArt;
                saveState();
                render();
              }
            }
          }, state.d01ShowFirstArt ? '처음 그림 접기' : '처음 본 그림 다시 보기')
        ),
        state.d01ShowFirstArt ? el('div', { class: 'd01-first-preview', 'data-d01-first-preview': 'true' },
          el('div', { class: 'd01-zoom-art', html: ART.zoom(firstRec.zoomArt) }),
          el('div', { class: 'd01-memory-cap', text: '처음 판에서 확인한 그림 · ' + firstRec.clueTitle + ' (' + firstRec.ref + ')' })
        ) : null
      );
    }

    var hand = state.handPref === 'left' ? 'left' : 'right';
    var handBar = el('div', { class: 'd05-wing-place-btns hand-bar', 'data-hand-bar': 'D01' },
      el('button', {
        class: 'd05-mini-btn' + (hand === 'left' ? ' active' : ''),
        'data-hand-pref': 'left',
        'aria-pressed': String(hand === 'left'),
        on: { click: function () { state.handPref = 'left'; saveState(); render(); } }
      }, '왼손 한 손 배치'),
      el('button', {
        class: 'd05-mini-btn' + (hand === 'right' ? ' active' : ''),
        'data-hand-pref': 'right',
        'aria-pressed': String(hand === 'right'),
        on: { click: function () { state.handPref = 'right'; saveState(); render(); } }
      }, '오른손 한 손 배치')
    );

    var compareToggleBtn = el('button', {
      class: 'd04-undo-btn',
      'data-action': 'd01-toggle-compare',
      'aria-pressed': String(!!state.d01CompareBoth),
      on: {
        click: function () {
          state.d01CompareBoth = !state.d01CompareBoth;
          if (state.d01CompareBoth) {
            ['shepherd', 'horn'].forEach(function (id) {
              if (state.d01Opened.indexOf(id) === -1) state.d01Opened.push(id);
            });
          }
          saveState();
          render();
        }
      }
    }, state.d01CompareBoth ? '두 단서 나란히 대조 닫기' : '두 단서 나란히 대조하기');

    var compareBothPanel = state.d01CompareBoth ? el('div', { class: 'd01-first-preview', 'data-d01-compare': 'true' },
      el('div', { class: 'd01-zoom-head' },
        el('span', { class: 'tag', text: '두 단서 나란히 대조' }),
        el('span', { class: 'ref', text: '삼상 16:11 vs 삼상 16:13' })
      ),
      el('div', { class: 'fold-grid' },
        spots.map(function (sp) {
          return el('div', { class: 'd08-card', 'data-d01-compare-item': sp.id },
            el('span', { class: 'ref', text: sp.title + ' · ' + sp.ref }),
            el('p', { class: 'd05-wing-fact', text: sp.detail })
          );
        })
      )
    ) : null;

    return el('section', {
      class: 'notebook-map d01-board hand-' + hand,
      'data-d01-board': 'true',
      'data-d01-entry': curEntry,
      'data-d01-compare-on': String(!!state.d01CompareBoth),
      'data-d01-seed': String(seed),
      'data-d01-layout': layout.dir + ':' + baseOrder.join(','),
      'data-less-clue': String(lessOn),
      'data-hand-cur': hand
    },
      el('div', { class: 'one-line-guide', text: seed > 0
        ? ('『탐험대 이야기』 ' + layout.label + ' — 바뀐 자리에서 다시 펼칠 창을 골라 보자.')
        : '『탐험대 이야기』 수첩의 덮개 둘 중 어느 쪽부터든 열어 확대하고, 하나를 골라 일지로 가져가자.' }),
      entryBar,
      handBar,
      el('div', { class: 'd01-memory-row' }, lessBar, compareToggleBtn),
      compareBothPanel,
      firstRecBlock,
      el('div', { class: 'fold-grid d01-cover-grid dir-' + layout.dir }, coverNodes),
      zoomPanel
    );
  }

  function boardCtx() {
    return {
      state: state,
      el: el,
      ART: ART,
      DATA: DATA,
      root: root,
      getSeed: getSeed,
      saveState: saveState,
      render: render,
      recordFirstAction: recordFirstAction,
      recordDiscovery: recordDiscovery,
      openDetour: openDetour,
      openGuardian: openGuardian
    };
  }

  function renderChoiceButtons(sc) {
    var seed = getSeed(state, sc.id);
    var list = sc.choices.slice();
    if (seed % 2 === 1) list.reverse();
    return list.map(function (ch) {
      return el('button', {
        class: 'choice-card',
        'data-choice': ch.id,
        on: { click: function () { handleChoice(sc, ch); } }
      },
        el('div', { class: 'choice-icon', html: ART.icon(ch.icon) }),
        el('div', { class: 'choice-text' },
          el('span', { class: 'choice-label', text: ch.label }),
          ch.sub ? el('span', { class: 'choice-sub', text: ch.sub }) : null
        )
      );
    });
  }

  function renderChooseStep(sc) {
    var seed = getSeed(state, sc.id);
    var boards = window.BO_DAVID.boards || {};
    return [
      el('div', { class: 'meta-row' },
        el('span', { class: 'ref', text: sc.step1Ref || sc.ref }),
        sc.place ? el('span', { class: 'tag', text: '장소: ' + sc.place }) : null,
        seed > 0 ? el('span', { class: 'tag', text: '다시 놀기 배치 #' + (seed + 1) }) : null
      ),
      sc.teamNote ? el('p', { class: 'team-note', 'data-team-note': sc.id, text: sc.teamNote }) : null,
      el('h2', { class: 'question', text: sc.question }),
      sc.artNote ? el('p', { class: 'subnote', text: sc.artNote }) : null,
      sc.id === 'D01' ? el('button', { class: 'journal-open', 'data-action': 'open-pasture', on: { click: startPasture } }, '들판 망원경 열기') : null,
      sc.id === 'D01' ? renderD01Notebook(sc) : null,
      sc.id === 'D09' ? el('button', { class: 'journal-open', 'data-action': 'open-gifts', on: { click: startTempleGifts } }, '성전 예물 빛수첩 열기') : null,
      sc.id === 'D08' ? el('button', { class: 'journal-open', 'data-action': 'open-well', on: { click: startWellTrail } }, '우물 길 수첩 열기') : null,
      sc.id === 'D07' ? el('button', { class: 'journal-open', 'data-action': 'open-table', on: { click: startTableSearch } }, '왕의 식탁 돋보기 열기') : null,
      sc.id === 'D05' ? el('button', { class: 'journal-open', 'data-action': 'open-memory', on: { click: startHebronCards } }, '헤브론 기억 카드 열기') : null,
      sc.id === 'D04' ? el('button', { class: 'journal-open', 'data-action': 'open-rubbing', on: { click: startRubbing } }, '엔게디 탁본 뜨기') : null,
      sc.id === 'D03' ? el('button', { class: 'journal-open', 'data-action': 'open-robe', on: { click: startRobe } }, '겉옷 그림 맞추기') : null,
      (sc.id === 'D04' && boards.renderD04Compare) ? boards.renderD04Compare(boardCtx(), sc) : null,
      (sc.id === 'D05' && boards.renderD05Hebron) ? boards.renderD05Hebron(boardCtx(), sc) : null,
      (sc.id === 'D06' && boards.renderD06Notebook) ? boards.renderD06Notebook(boardCtx(), sc) : null,
      sc.id === 'D07' ? renderD07FoldMap(sc) : null,
      (sc.id === 'D08' && boards.renderD08Path) ? boards.renderD08Path(boardCtx(), sc) : null,
      (sc.id === 'D09' && boards.renderD09Workbench) ? boards.renderD09Workbench(boardCtx(), sc) : null,
      el('div', { class: 'choices' }, renderChoiceButtons(sc))
    ];
  }

  /* 놀이 1(D02): 『탐험대 이야기』 시냇가 돌밭 관찰 창. 첫 입력은 반드시 매끄러운 돌 하나를 드러낸다. */
  function activateBrookSpot(sc, spotIdx) {
    if (!state.brookSpots || state.brookSpots.length !== 8) {
      state.brookSpots = makeBrookSpots(getSeed(state, sc.id));
    }
    var item = state.brookSpots[spotIdx];
    /* 첫 입력 보장: 아직 찾은 돌이 하나도 없을 때 잔자갈 칸을 처음 누르면 가장 가까운 돌과 자리를 바꿔 첫 입력이 항상 돌을 드러내게 한다 */
    if (state.stonesFound.length === 0 && state.brookOpened.length === 0 && item && item.charAt(0) === 'p') {
      for (var i = 0; i < state.brookSpots.length; i++) {
        if (state.brookSpots[i].charAt(0) === 's') {
          var tmp = state.brookSpots[spotIdx];
          state.brookSpots[spotIdx] = state.brookSpots[i];
          state.brookSpots[i] = tmp;
          item = state.brookSpots[spotIdx];
          break;
        }
      }
    }
    state.lastSpotIdx = spotIdx;
    if (state.brookOpened.indexOf(spotIdx) === -1) {
      state.brookOpened.push(spotIdx);
    }
    var mkIdx = state.d02Marks.indexOf(spotIdx);
    if (mkIdx !== -1) state.d02Marks.splice(mkIdx, 1);
    if (item && item.charAt(0) === 's') {
      var num = Number(item.slice(1));
      recordFirstAction('D02:stone:' + num);
      if (state.stonesFound.indexOf(num) === -1) {
        state.stonesFound.push(num);
        if (state.stonesFound.length >= 5) {
          if (state.d02Tray && Array.isArray(state.d02Tray.slots) &&
              state.d02Tray.slots.some(function (v) { return v !== null; }) &&
              !state.d02Tray.savedOrder) {
            state.d02Tray.savedOrder = state.d02Tray.slots.slice();
          }
          var entryLabel = state.d02Entry === 'sectors' ? '돌밭 구역부터' : '매끄러운 돌부터';
          recordDiscovery(sc, '『탐험대 이야기』 경로(' + entryLabel + ')로 시냇가 돌밭 관찰 창에서 매끄러운 돌 다섯을 모두 확인함 (배치 #' + (getSeed(state, sc.id) + 1) + ')');
          state.d02MarkMode = false;
          state.step = 'done';
        }
      }
    } else {
      recordFirstAction('D02:pebble:' + spotIdx);
    }
    saveState();
    render();
  }

  function renderBrookPhoto(position, shade) {
    var s = (typeof shade === 'number' && isFinite(shade)) ? clampBrookShade(shade) : 0;
    var glare = Number(((100 - s) / 100).toFixed(2));
    var clarity = Number((s / 100).toFixed(2));
    var glareLevel = s >= 70 ? 'low' : (s >= 35 ? 'mid' : 'high');
    var outlineWidth = (1.2 + clarity * 2.0).toFixed(2);
    var outlineOpacity = (0.22 + clarity * 0.78).toFixed(2);
    var outlineColor = s >= 65 ? '#233042' : (s >= 35 ? '#3b4759' : '#657282');

    var frame = el('div', {
      class: 'brook-photo',
      'aria-hidden': 'true',
      'data-brook-shade': String(s),
      'data-brook-glare-level': glareLevel,
      'data-brook-outline': outlineWidth,
      html: ART.scene('D02')
    });
    frame.style.setProperty('--brook-glare', String(glare));
    frame.style.setProperty('--brook-clarity', String(clarity));
    var svg = frame.firstElementChild;
    if (svg) {
      svg.setAttribute('viewBox', (BROOK_CAMERA_VIEWS[position].x - 54) + ' 123 108 44');
      var stonesGroup = svg.querySelector('g');
      if (stonesGroup) {
        stonesGroup.setAttribute('stroke', outlineColor);
        stonesGroup.setAttribute('stroke-width', outlineWidth);
        stonesGroup.setAttribute('stroke-opacity', outlineOpacity);
      }
    }
    frame.appendChild(el('div', { class: 'brook-glare-layer', 'aria-hidden': 'true' }));
    return frame;
  }

  function renderKeptBrookPhoto(position, shade) {
    if (position === null) return null;
    var hasShade = typeof shade === 'number' && isFinite(shade);
    var s = hasShade ? clampBrookShade(shade) : 0;
    return el('figure', {
      class: 'brook-kept-photo',
      'data-brook-kept': position,
      'data-brook-kept-shade': hasShade ? String(s) : ''
    },
      renderBrookPhoto(position, s),
      el('figcaption', {
        text: '수첩 사진 · ' + BROOK_CAMERA_VIEWS[position].label + ' 자리' + (hasShade ? ' · 가리개 ' + s + '%' : '')
      })
    );
  }

  function renderBrookCamera() {
    var camera = state.d02Camera;
    if (typeof camera.shade !== 'number' || !isFinite(camera.shade)) camera.shade = 0;
    camera.shade = clampBrookShade(camera.shade);
    if (!camera.photoShades || typeof camera.photoShades !== 'object') camera.photoShades = {};

    var view = el('div', { class: 'brook-viewfinder' });
    var shadeReadout = el('span', { class: 'brook-shade-readout', 'data-brook-shade-readout': 'true' });
    var status = el('p', { class: 'brook-camera-status', role: 'status', 'aria-atomic': 'true' });
    var album = el('div', { class: 'brook-album' });

    function photoShadeFor(position) {
      return (camera.photoShades && typeof camera.photoShades[position] === 'number' && isFinite(camera.photoShades[position]))
        ? clampBrookShade(camera.photoShades[position])
        : null;
    }

    function renderAlbum() {
      album.replaceChildren();
      if (camera.photos.length) {
        album.appendChild(el('div', { class: 'brook-photo-picks', role: 'group', 'aria-label': '수첩에 넣을 사진 고르기' },
          camera.photos.map(function (position, index) {
            var pShade = photoShadeFor(position);
            var hasShade = pShade !== null;
            return el('button', {
              type: 'button',
              class: 'brook-photo-pick',
              'data-brook-pick': position,
              'data-brook-pick-shade': hasShade ? String(pShade) : '',
              'aria-pressed': String(camera.kept === position),
              on: { click: function (ev) {
                camera.kept = position;
                camera.keptShade = pShade;
                saveState();
                Array.from(album.querySelectorAll('[data-brook-pick]')).forEach(function (button) {
                  button.setAttribute('aria-pressed', String(button === ev.currentTarget));
                });
                showKeptPhoto();
                status.textContent = (index + 1) + '번 사진을 수첩에 넣었어요.';
              } }
            },
              renderBrookPhoto(position, hasShade ? pShade : 0),
              el('span', {
                text: (index + 1) + '번 · ' + BROOK_CAMERA_VIEWS[position].label + (hasShade ? ' · 가리개 ' + pShade + '%' : '')
              })
            );
          })
        ));
      }
      showKeptPhoto();
    }

    function showKeptPhoto() {
      var previous = album.querySelector('[data-brook-kept]');
      if (previous) previous.remove();
      if (camera.photos.indexOf(camera.kept) !== -1) return;
      var keptPhoto = renderKeptBrookPhoto(camera.kept, camera.keptShade);
      if (keptPhoto) album.appendChild(keptPhoto);
    }

    function move(direction) {
      var next = camera.position + direction;
      if (!isBrookCameraPosition(next)) return;
      camera.position = next;
      saveState();
      updateView();
      status.textContent = BROOK_CAMERA_VIEWS[next].label + ' 자리로 옮겼어요.';
    }

    function takePhoto() {
      if (camera.photos.indexOf(camera.position) !== -1) {
        var prevShade = photoShadeFor(camera.position);
        if (prevShade === camera.shade) {
          status.textContent = '이 자리 사진은 이미 있어요. 옆 자리에서 한 장 더 찍어 봐요.';
          return;
        }
        camera.photoShades[camera.position] = camera.shade;
        if (camera.kept === camera.position) camera.keptShade = camera.shade;
        saveState();
        renderAlbum();
        updateView();
        status.textContent = '물빛 가리개 ' + camera.shade + '%로 이 자리 사진을 다시 찍었어요.';
        return;
      }
      camera.photos = camera.photos.concat(camera.position).slice(-2);
      camera.photoShades[camera.position] = camera.shade;
      saveState();
      renderAlbum();
      updateView();
      status.textContent = camera.photos.length === 1
        ? '한 장 찍었어요. 옆 자리에서 한 장 더 찍어 봐요.'
        : '두 사진 중 한 장을 골라 수첩에 넣어요.';
    }

    var shadeDownBtn = el('button', {
      type: 'button',
      class: 'brook-shade-step',
      'data-brook-shade-step': '-20',
      'aria-label': '물빛 가리개 열기 (반사 높이기)',
      on: { click: function () { setShade(camera.shade - 20, true); } }
    }, '반사+');
    var shadeUpBtn = el('button', {
      type: 'button',
      class: 'brook-shade-step',
      'data-brook-shade-step': '20',
      'aria-label': '물빛 가리개 내리기 (윤곽 또렷하게)',
      on: { click: function () { setShade(camera.shade + 20, true); } }
    }, '윤곽+');
    var shadeSlider = el('input', {
      type: 'range',
      class: 'brook-shade-range',
      'data-brook-shade-slider': 'true',
      min: '0',
      max: '100',
      step: '5',
      value: String(camera.shade),
      'aria-label': '최온의 물빛 가리개 조절 (물 반사 줄이기)',
      on: {
        input: function (ev) { setShade(Number(ev.currentTarget.value), false); },
        change: function (ev) { setShade(Number(ev.currentTarget.value), true); }
      }
    });

    var draggingShade = false;
    function shadeFromPointer(ev, wrapEl) {
      var rect = wrapEl.getBoundingClientRect();
      if (!rect.width) return camera.shade;
      var ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      return clampBrookShade(ratio * 100);
    }

    var shadeSliderWrap = el('div', {
      class: 'brook-shade-slider-wrap',
      'data-brook-shade-track': 'true',
      on: {
        pointerdown: function (ev) {
          draggingShade = true;
          if (ev.currentTarget.setPointerCapture && ev.pointerId !== undefined) {
            try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (e) {}
          }
          setShade(shadeFromPointer(ev, ev.currentTarget), false);
        },
        pointermove: function (ev) {
          if (!draggingShade) return;
          setShade(shadeFromPointer(ev, ev.currentTarget), false);
        },
        pointerup: function (ev) {
          if (!draggingShade) return;
          draggingShade = false;
          setShade(shadeFromPointer(ev, ev.currentTarget), true);
        },
        pointercancel: function () {
          if (!draggingShade) return;
          draggingShade = false;
          setShade(camera.shade, true);
        }
      }
    }, shadeSlider);

    function setShade(nextVal, announce) {
      var s = clampBrookShade(nextVal);
      camera.shade = s;
      saveState();
      updateView();
      if (announce) {
        status.textContent = '물빛 가리개 ' + s + '% · ' + brookShadeLabel(s) + '.';
      }
    }

    var left = el('button', {
      type: 'button', class: 'brook-camera-move', 'data-brook-move': 'left', 'aria-label': '왼쪽으로 한 자리',
      on: { click: function () { move(-1); } }
    }, '‹');
    var right = el('button', {
      type: 'button', class: 'brook-camera-move', 'data-brook-move': 'right', 'aria-label': '오른쪽으로 한 자리',
      on: { click: function () { move(1); } }
    }, '›');

    function updateView() {
      var s = clampBrookShade(camera.shade);
      var glareLevel = s >= 70 ? 'low' : (s >= 35 ? 'mid' : 'high');
      view.replaceChildren(renderBrookPhoto(camera.position, s));
      view.classList.toggle('brook-first-glint', camera.photos.length === 0 && s < 35);
      view.setAttribute('data-brook-position', camera.position);
      view.setAttribute('data-brook-shade', String(s));
      view.setAttribute('data-brook-glare-level', glareLevel);
      shadeSlider.value = String(s);
      shadeSlider.setAttribute('aria-valuetext', '물빛 가리개 ' + s + '%, ' + brookShadeLabel(s));
      shadeReadout.textContent = '가리개 ' + s + '% · ' + brookShadeLabel(s);
      shadeDownBtn.setAttribute('aria-disabled', String(s <= 0));
      shadeUpBtn.setAttribute('aria-disabled', String(s >= 100));
      left.setAttribute('aria-disabled', String(!isBrookCameraPosition(camera.position - 1)));
      right.setAttribute('aria-disabled', String(!isBrookCameraPosition(camera.position + 1)));
    }

    var shadeBar = el('div', {
      class: 'brook-shade-bar',
      'data-brook-shade-bar': 'true',
      role: 'group',
      'aria-label': '최온의 물빛 가리개 (탐험대 장비)'
    },
      el('div', { class: 'brook-shade-head' },
        el('span', { class: 'brook-shade-title', text: '최온의 물빛 가리개 · 탐험대 장비' }),
        shadeReadout
      ),
      el('div', { class: 'brook-shade-controls' }, shadeDownBtn, shadeSliderWrap, shadeUpBtn)
    );

    var controls = el('div', {
      class: 'brook-camera-controls',
      on: { keydown: function (ev) {
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
          ev.preventDefault();
          if (!ev.repeat) move(ev.key === 'ArrowLeft' ? -1 : 1);
        } else if (ev.repeat && (ev.key === 'Enter' || ev.key === ' ')) {
          ev.preventDefault();
        }
      } }
    }, left, el('button', {
      type: 'button', class: 'brook-shutter', 'data-action': 'd02-shutter', on: { click: takePhoto }
    }, '사진 찍기'), right);

    updateView();
    renderAlbum();
    var keptIndex = camera.photos.indexOf(camera.kept);
    if (keptIndex !== -1) status.textContent = (keptIndex + 1) + '번 사진을 수첩에 넣었어요.';
    else if (camera.photos.length === 2) status.textContent = '수첩에 넣을 사진을 골라요.';
    else status.textContent = BROOK_CAMERA_VIEWS[camera.position].label + ' 자리에서 가리개를 쓸어 돌 윤곽을 보고 찍어 봐요.';
    return el('section', { class: 'brook-camera', 'aria-label': '최온의 시냇가 사진기' },
      el('div', { class: 'brook-camera-heading' },
        el('h2', { class: 'question', text: '시냇가 사진기' }),
        el('span', { class: 'tag', text: '『탐험대 이야기』' })
      ), view, shadeBar, controls, status, album
    );
  }

  /* D02 탐험대 장비: 시냇가에서 찾은 돌 다섯의 관찰 쟁반 (기존 brook-stones SVG 5개 돌 윤곽 반영) */
  var BROOK_STONE_SHAPES = {
    1: { rx: 15, ry: 10, rot: 0, fill: '#7c8594', stroke: '#3a4454', label: '둥근 돌 1' },
    2: { rx: 14, ry: 9, rot: -9, fill: '#87909e', stroke: '#414c5c', label: '길쭉 돌 2' },
    3: { rx: 16, ry: 10.5, rot: 3, fill: '#727c8c', stroke: '#2f3a4a', label: '넓적 돌 3' },
    4: { rx: 13.5, ry: 9.8, rot: 8, fill: '#8e95a0', stroke: '#444f5e', label: '도톰 돌 4' },
    5: { rx: 15.5, ry: 8.4, rot: -4, fill: '#798492', stroke: '#354152', label: '납작 돌 5' }
  };

  function brookStoneSvg(stoneNum) {
    var s = BROOK_STONE_SHAPES[stoneNum] || BROOK_STONE_SHAPES[1];
    return '<svg viewBox="0 0 44 32" aria-hidden="true">' +
      '<ellipse cx="22" cy="16" rx="' + s.rx + '" ry="' + s.ry + '" transform="rotate(' + s.rot + ' 22 16)" ' +
      'fill="' + s.fill + '" stroke="' + s.stroke + '" stroke-width="2"/>' +
      '<ellipse cx="17" cy="13" rx="' + (s.rx * 0.28).toFixed(1) + '" ry="' + (s.ry * 0.22).toFixed(1) + '" ' +
      'transform="rotate(' + s.rot + ' 22 16)" fill="#cdd4de" opacity="0.72"/>' +
      '</svg>';
  }

  function brookOverlapSvg(numA, numB) {
    var a = BROOK_STONE_SHAPES[numA] || BROOK_STONE_SHAPES[1];
    var b = BROOK_STONE_SHAPES[numB] || BROOK_STONE_SHAPES[2];
    return '<svg viewBox="0 0 60 40" role="img" aria-label="돌 ' + numA + '과 돌 ' + numB + '의 윤곽 겹쳐 보기">' +
      '<ellipse cx="30" cy="20" rx="' + (a.rx * 1.45).toFixed(1) + '" ry="' + (a.ry * 1.45).toFixed(1) + '" ' +
      'transform="rotate(' + a.rot + ' 30 20)" fill="' + a.fill + '" fill-opacity="0.48" stroke="#2c4a5e" stroke-width="2.4"/>' +
      '<ellipse cx="30" cy="20" rx="' + (b.rx * 1.45).toFixed(1) + '" ry="' + (b.ry * 1.45).toFixed(1) + '" ' +
      'transform="rotate(' + b.rot + ' 30 20)" fill="#f2b857" fill-opacity="0.28" stroke="#b35e12" stroke-width="2.4" stroke-dasharray="4 2.5"/>' +
      '</svg>';
  }

  function renderSavedBrookTray(slots) {
    if (!Array.isArray(slots) || !slots.some(function (v) { return typeof v === 'number'; })) return null;
    var orderText = slots.map(function (v) { return v ? String(v) : '-'; }).join(',');
    return el('div', {
      class: 'brook-kept-tray',
      'data-brook-kept-tray': orderText
    },
      el('div', { class: 'brook-kept-tray-head', text: '내 관찰 쟁반 배열 · 탐험대 장비' }),
      el('ol', { class: 'brook-kept-tray-row', 'aria-label': '수첩에 남긴 다섯 돌 관찰 쟁반 배열' },
        slots.map(function (stoneNum, idx) {
          return el('li', {
            class: 'brook-kept-slot' + (stoneNum ? ' filled' : ' empty'),
            'data-kept-tray-slot': String(idx),
            'data-kept-tray-stone': stoneNum ? String(stoneNum) : ''
          },
            stoneNum
              ? el('span', { class: 'brook-tray-svg', html: brookStoneSvg(stoneNum) })
              : el('span', { class: 'brook-tray-empty-mark', text: '·' }),
            el('span', { class: 'brook-tray-slot-label', text: stoneNum ? ('돌 ' + stoneNum) : ((idx + 1) + '칸') })
          );
        })
      )
    );
  }

  function renderBrookTray() {
    if (!state.d02Tray || !Array.isArray(state.d02Tray.slots)) {
      state.d02Tray = { slots: [null, null, null, null, null], selectedSlot: -1, compare: [], savedOrder: null };
    }
    var tray = state.d02Tray;
    var found = state.stonesFound.slice();
    // Ensure tray only contains stones actually found in this round.
    for (var i = 0; i < 5; i++) {
      if (tray.slots[i] !== null && found.indexOf(tray.slots[i]) === -1) tray.slots[i] = null;
    }
    tray.compare = tray.compare.filter(function (n) { return found.indexOf(n) !== -1; }).slice(0, 2);

    var placedCount = tray.slots.filter(function (v) { return v !== null; }).length;
    var unplaced = found.filter(function (n) { return tray.slots.indexOf(n) === -1; });
    var orderAttr = tray.slots.map(function (v) { return v ? String(v) : '-'; }).join(',');

    function placeFoundStone(stoneNum) {
      if (tray.slots.indexOf(stoneNum) !== -1) return;
      var targetIdx = -1;
      if (tray.selectedSlot >= 0 && tray.selectedSlot < 5 && tray.slots[tray.selectedSlot] === null) {
        targetIdx = tray.selectedSlot;
      } else {
        targetIdx = tray.slots.indexOf(null);
      }
      if (targetIdx === -1) return;
      tray.slots[targetIdx] = stoneNum;
      tray.selectedSlot = -1;
      saveState();
      render();
    }

    function clickTraySlot(slotIdx) {
      if (tray.selectedSlot === -1) {
        tray.selectedSlot = slotIdx;
      } else if (tray.selectedSlot === slotIdx) {
        tray.selectedSlot = -1;
      } else {
        var tmp = tray.slots[tray.selectedSlot];
        tray.slots[tray.selectedSlot] = tray.slots[slotIdx];
        tray.slots[slotIdx] = tmp;
        tray.selectedSlot = -1;
      }
      saveState();
      render();
    }

    function toggleCompareStone(stoneNum) {
      var idx = tray.compare.indexOf(stoneNum);
      if (idx !== -1) {
        tray.compare.splice(idx, 1);
      } else if (tray.compare.length < 2) {
        tray.compare.push(stoneNum);
      } else {
        tray.compare = [tray.compare[1], stoneNum];
      }
      saveState();
      render();
    }

    function saveTrayToNotebook() {
      if (!tray.slots.some(function (v) { return v !== null; })) return;
      tray.savedOrder = tray.slots.slice();
      saveState();
      render();
    }

    var poolRow = el('div', { class: 'brook-tray-pool', 'data-brook-tray-pool': 'true', role: 'group', 'aria-label': '찾은 돌을 쟁반으로 가져오기' },
      found.length === 0
        ? el('p', { class: 'brook-tray-hint', text: '위 돌밭에서 매끄러운 돌을 찾으면 여기 나타나고, 한 개씩 쟁반에 놓을 수 있어요.' })
        : found.map(function (stoneNum) {
            var onTrayIdx = tray.slots.indexOf(stoneNum);
            var placed = onTrayIdx !== -1;
            return el('button', {
              type: 'button',
              class: 'brook-tray-pick' + (placed ? ' placed' : ''),
              'data-tray-bring': String(stoneNum),
              disabled: placed,
              on: { click: function () { placeFoundStone(stoneNum); } }
            },
              el('span', { class: 'brook-tray-svg', html: brookStoneSvg(stoneNum) }),
              el('span', { class: 'brook-tray-pick-label', text: placed ? ('돌 ' + stoneNum + ' (' + (onTrayIdx + 1) + '칸)') : ('돌 ' + stoneNum + ' 놓기') })
            );
          })
    );

    var slotRow = el('div', { class: 'brook-tray-slots', 'data-brook-tray-slots': 'true', role: 'group', 'aria-label': '관찰 쟁반 다섯 칸' },
      tray.slots.map(function (stoneNum, idx) {
        var isSel = tray.selectedSlot === idx;
        return el('button', {
          type: 'button',
          class: 'brook-tray-slot' + (stoneNum ? ' filled' : ' empty') + (isSel ? ' selected' : ''),
          'data-tray-slot': String(idx),
          'data-tray-stone': stoneNum ? String(stoneNum) : '',
          'aria-pressed': String(isSel),
          'aria-label': (idx + 1) + '번 칸 ' + (stoneNum ? ('돌 ' + stoneNum) : '빈 칸') + (isSel ? ' 선택됨' : ''),
          on: {
            click: function () { clickTraySlot(idx); },
            keydown: function (ev) {
              if (ev.key === 'ArrowRight') {
                ev.preventDefault();
                var nxt = root.querySelector('[data-tray-slot="' + ((idx + 1) % 5) + '"]');
                if (nxt) nxt.focus();
              } else if (ev.key === 'ArrowLeft') {
                ev.preventDefault();
                var prv = root.querySelector('[data-tray-slot="' + ((idx + 4) % 5) + '"]');
                if (prv) prv.focus();
              }
            }
          }
        },
          stoneNum
            ? el('span', { class: 'brook-tray-svg', html: brookStoneSvg(stoneNum) })
            : el('span', { class: 'brook-tray-empty-mark', text: '빈 칸' }),
          el('span', { class: 'brook-tray-slot-label', text: stoneNum ? ('돌 ' + stoneNum) : ((idx + 1) + '칸') })
        );
      })
    );

    var placedStones = tray.slots.filter(function (v) { return v !== null; });
    var compareSection = placedStones.length >= 2 ? el('div', { class: 'brook-tray-compare', 'data-brook-tray-compare': 'true' },
      el('div', { class: 'brook-tray-compare-head', text: '두 돌 윤곽 겹쳐 보기' }),
      el('div', { class: 'brook-tray-compare-picks', role: 'group', 'aria-label': '윤곽을 겹쳐 볼 돌 두 개 고르기' },
        placedStones.map(function (stoneNum) {
          var active = tray.compare.indexOf(stoneNum) !== -1;
          return el('button', {
            type: 'button',
            class: 'brook-tray-cmp-btn' + (active ? ' active' : ''),
            'data-tray-compare-pick': String(stoneNum),
            'aria-pressed': String(active),
            on: { click: function () { toggleCompareStone(stoneNum); } }
          }, '돌 ' + stoneNum);
        }),
        tray.compare.length > 0 ? el('button', {
          type: 'button',
          class: 'brook-tray-cmp-btn',
          'data-tray-compare-clear': 'true',
          on: { click: function () { tray.compare = []; saveState(); render(); } }
        }, '비우기') : null
      ),
      tray.compare.length === 2
        ? el('div', { class: 'brook-tray-overlap', 'data-tray-overlap': tray.compare.join(',') },
            el('div', { class: 'brook-tray-overlap-art', html: brookOverlapSvg(tray.compare[0], tray.compare[1]) }),
            el('p', {
              class: 'brook-tray-overlap-note',
              text: '실선: ' + BROOK_STONE_SHAPES[tray.compare[0]].label + ' · 점선: ' + BROOK_STONE_SHAPES[tray.compare[1]].label + ' — 가로 길이와 둥근 윤곽 차이를 살펴봐요.'
            })
          )
        : el('p', { class: 'brook-tray-hint', text: '쟁반에 놓은 돌 중 두 개를 고르면 윤곽을 겹쳐 볼 수 있어요.' })
    ) : null;

    var savedMatch = Array.isArray(tray.savedOrder) &&
      tray.savedOrder.join(',') === tray.slots.join(',');
    var trayStatusText = tray.selectedSlot >= 0
      ? ((tray.selectedSlot + 1) + '번 칸을 골랐어요. 바꿀 다른 칸(빈 칸 포함)을 눌러 자리를 맞바꾸세요.')
      : (savedMatch
        ? '내 관찰 쟁반 배열을 수첩에 남겼어요. 칸 둘을 눌러 언제든 다시 바꿀 수 있어요.'
        : (unplaced.length > 0
          ? '찾은 돌을 눌러 쟁반에 놓고, 칸 둘을 눌러 자기 순서대로 맞바꿔 보세요.'
          : '칸 둘을 눌러 자리를 맞바꾸고, 마음에 들면 수첩에 배열을 남기세요.'));

    var saveBtn = el('button', {
      type: 'button',
      class: 'btn brass brook-tray-save-btn',
      'data-tray-save': 'true',
      disabled: placedCount === 0,
      on: { click: saveTrayToNotebook }
    }, savedMatch ? '수첩에 배열 남김 ✓' : '수첩에 배열 남기기');

    return el('section', {
      class: 'brook-tray',
      'data-brook-tray': 'true',
      'data-tray-order': orderAttr,
      'data-tray-placed': String(placedCount),
      'data-tray-saved': Array.isArray(tray.savedOrder) ? tray.savedOrder.map(function (v) { return v ? String(v) : '-'; }).join(',') : '',
      'aria-label': '시냇가 다섯 돌 관찰 쟁반'
    },
      el('div', { class: 'brook-tray-head' },
        el('strong', { class: 'brook-tray-title', text: '다섯 돌 관찰 쟁반 · 탐험대 장비' }),
        el('span', { class: 'tag', text: '쟁반 ' + placedCount + ' / 5' })
      ),
      poolRow,
      slotRow,
      el('p', { class: 'brook-tray-status', role: 'status', 'aria-atomic': 'true', text: trayStatusText }),
      compareSection,
      saveBtn
    );
  }

  function renderStonesStep(sc) {
    if (!state.brookSpots || state.brookSpots.length !== 8) {
      state.brookSpots = makeBrookSpots(getSeed(state, sc.id));
    }
    var count = state.stonesFound.length;
    var seed = getSeed(state, sc.id);
    var curEntry = state.d02Entry === 'sectors' ? 'sectors' : 'stones';
    var topRemain = 0;
    var bottomRemain = 0;
    state.brookSpots.forEach(function (code, idx) {
      if (code.charAt(0) === 's') {
        var sNum = Number(code.slice(1));
        if (state.stonesFound.indexOf(sNum) === -1) {
          if (idx < 4) topRemain += 1;
          else bottomRemain += 1;
        }
      }
    });

    var lensStatus = state.d02MarkMode
      ? '책갈피 표시 모드예요. 아직 열지 않은 돌밭 칸을 눌러 책갈피(★)를 꽂거나 빼 보세요.'
      : (curEntry === 'sectors'
        ? ('돌밭 구역부터: 윗줄(1~4) 남은 돌 ' + topRemain + '개 · 아랫줄(5~8) 남은 돌 ' + bottomRemain + '개를 찾아 보세요.')
        : '시냇가 돌밭 칸을 골라 누르면 관찰 창으로 돌을 살펴볼 수 있어요.');
    if (!state.d02MarkMode && typeof state.lastSpotIdx === 'number' && state.brookSpots[state.lastSpotIdx]) {
      var lastCode = state.brookSpots[state.lastSpotIdx];
      lensStatus = lastCode.charAt(0) === 's'
        ? ('관찰 창 #' + (state.lastSpotIdx + 1) + ': 시냇가 돌밭에서 매끄러운 돌 ' + lastCode.slice(1) + '번을 찾았어요!')
        : ('관찰 창 #' + (state.lastSpotIdx + 1) + ': 여기는 울퉁불퉁한 잔자갈이에요. 다른 돌밭 칸을 살펴보세요.');
    }

    var entryBar = el('div', { class: 'd05-wing-place-btns', 'data-d02-entry-bar': curEntry },
      el('button', {
        class: 'd05-mini-btn' + (curEntry === 'stones' ? ' active' : ''),
        'data-d02-entry': 'stones',
        'aria-pressed': String(curEntry === 'stones'),
        on: {
          click: function () {
            state.d02Entry = 'stones';
            saveState();
            render();
          }
        }
      }, '매끄러운 돌부터 (삼상 17:40)'),
      el('button', {
        class: 'd05-mini-btn' + (curEntry === 'sectors' ? ' active' : ''),
        'data-d02-entry': 'sectors',
        'aria-pressed': String(curEntry === 'sectors'),
        on: {
          click: function () {
            state.d02Entry = 'sectors';
            saveState();
            render();
          }
        }
      }, '돌밭 구역부터 (윗줄 1~4 · 아랫줄 5~8)')
    );

    var sectorStrip = curEntry === 'sectors'
      ? el('div', { class: 'meta-row', 'data-d02-sectors': 'true', 'data-top-remain': String(topRemain), 'data-bottom-remain': String(bottomRemain) },
          el('span', { class: 'tag', text: '윗줄(1~4) 남은 돌: ' + topRemain + '개' }),
          el('span', { class: 'tag', text: '아랫줄(5~8) 남은 돌: ' + bottomRemain + '개' })
        )
      : null;

    var markBar = el('div', { class: 'd05-wing-place-btns' },
      el('button', {
        class: 'd04-undo-btn' + (state.d02MarkMode ? ' active' : ''),
        'data-action': 'd02-toggle-mark',
        'aria-pressed': String(!!state.d02MarkMode),
        on: {
          click: function () {
            state.d02MarkMode = !state.d02MarkMode;
            saveState();
            render();
          }
        }
      }, state.d02MarkMode ? '책갈피 표시 모드 켬 (누르면 관찰로 돌아가기)' : ('책갈피 표시하기 (현재 ' + state.d02Marks.length + '칸)'))
    );

    var spotBtns = state.brookSpots.map(function (code, idx) {
      var isStone = code.charAt(0) === 's';
      var stoneNum = isStone ? Number(code.slice(1)) : null;
      var opened = isStone ? (state.stonesFound.indexOf(stoneNum) !== -1) : (state.brookOpened.indexOf(idx) !== -1);
      var marked = !opened && state.d02Marks.indexOf(idx) !== -1;
      var attrs = {
        class: 'stone-btn brook-spot' + (opened ? (isStone ? ' picked' : ' pebble-opened') : '') + (marked ? ' selected' : ''),
        'data-spot': String(idx),
        'data-spot-kind': isStone ? 'stone' : 'pebble',
        'data-marked': String(marked),
        'aria-pressed': String(opened || marked),
        on: {
          click: function () {
            if (state.d02MarkMode && !opened) {
              var mIdx = state.d02Marks.indexOf(idx);
              if (mIdx === -1) state.d02Marks.push(idx);
              else state.d02Marks.splice(mIdx, 1);
              saveState();
              render();
              return;
            }
            activateBrookSpot(sc, idx);
          },
          keydown: function (ev) {
            if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
              ev.preventDefault();
              var next = root.querySelector('[data-spot="' + ((idx + 1) % 8) + '"]');
              if (next) next.focus();
            } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
              ev.preventDefault();
              var prev = root.querySelector('[data-spot="' + ((idx + 7) % 8) + '"]');
              if (prev) prev.focus();
            }
          }
        }
      };
      if (isStone) attrs['data-stone'] = String(stoneNum);

      /* 열어 보기 전에는 모든 칸이 '돌밭 1~8'로 보여 아이가 직접 위치를 골라 살펴보게 한다 */
      var labelText = !opened
        ? (marked ? ('★ 돌밭 ' + (idx + 1)) : ('돌밭 ' + (idx + 1)))
        : (isStone ? ('돌 ' + stoneNum + ' ✓') : '잔자갈');
      var visualIcon = 'stone';

      return el('button', attrs,
        el('span', { class: 'spot-visual', html: ART.icon(visualIcon) }),
        el('span', { class: 'spot-label', text: labelText })
      );
    });

    var brookMovie = el('video', {
      src: 'media/brook-stones.mp4',
      poster: 'media/brook-stones.webp',
      controls: true,
      muted: true,
      playsinline: true,
      preload: 'none',
      'aria-label': '엘라 골짜기 시냇가에서 다윗이 매끄러운 돌 다섯을 주머니에 담는 자막 영상'
    });
    brookMovie.muted = true;
    brookMovie.defaultMuted = true;
    var brookFilm = el('details', { class: 'lookout-film', 'data-d02-film': 'true' },
      el('summary', { text: '시냇가 다섯 돌 영상 보기' }),
      brookMovie
    );
    brookFilm.addEventListener('toggle', function () {
      if (!brookFilm.open) brookMovie.pause();
    });

    return el('div', { class: 'brook-play' }, renderBrookCamera(), el('section', { class: 'brook-observation' },
      el('div', { class: 'meta-row' },
        el('span', { class: 'ref', text: sc.ref }),
        el('span', { class: 'tag', text: '관찰한 돌 ' + count + ' / 5' }),
        seed > 0 ? el('span', { class: 'tag', text: '새 돌밭 배치 #' + (seed + 1) }) : null
      ),
      el('h2', { class: 'question', text: '시냇가 돌밭 관찰 창에서 매끄러운 돌 다섯을 찾아보자.' }),
      entryBar,
      sectorStrip,
      markBar,
      el('p', { class: 'subnote one-line-guide', text: lensStatus }),
      el('div', { class: 'stones-grid brook-window', 'data-brook-seed': String(seed) }, spotBtns),
      renderBrookTray(),
      brookFilm
    ));
  }

  /* 놀이 2(D03) + A25·A26: 수첩 펼침면의 두 장면 조각(이중 진입 경로 + 조각 하나 고정/해제) */
  function swapOrderPieces(idxA, idxB) {
    if (idxA === idxB || idxA < 0 || idxB < 0 || idxA >= state.orderList.length || idxB >= state.orderList.length) return;
    if (state.d03Locked) {
      state.orderMsg = '고정된 조각이 있어요. 아래 \'고정 해제\'를 누른 뒤 자리를 바꿔 보세요.';
      return;
    }
    var tmp = state.orderList[idxA];
    state.orderList[idxA] = state.orderList[idxB];
    state.orderList[idxB] = tmp;
    state.orderPick = null;
    state.orderMsg = '';
    saveState();
  }

  function renderOrderStep(sc) {
    var map = {};
    sc.orderItems.forEach(function (it) { map[it.id] = it; });
    var seed = getSeed(state, sc.id);
    var curEntry = state.d03Entry === 'farewell' ? 'farewell' : 'gift';
    var dragFromIdx = null;
    var pointerStartIdx = null;

    var entryBar = el('div', { class: 'd05-wing-place-btns', 'data-d03-entry-bar': curEntry },
      el('button', {
        class: 'd05-mini-btn' + (curEntry === 'gift' ? ' active' : ''),
        'data-d03-entry': 'gift',
        'aria-pressed': String(curEntry === 'gift'),
        on: {
          click: function () {
            state.d03Entry = 'gift';
            state.d03Locked = null;
            state.orderList = ['farewell', 'gift'];
            state.orderPick = 1;
            state.orderMsg = '겉옷 표식(삼상 18:1–4)을 먼저 잡았어요. 1번째 자리와 맞바꿔 보세요.';
            saveState();
            render();
          }
        }
      }, '겉옷 표식부터 (삼상 18:1–4)'),
      el('button', {
        class: 'd05-mini-btn' + (curEntry === 'farewell' ? ' active' : ''),
        'data-d03-entry': 'farewell',
        'aria-pressed': String(curEntry === 'farewell'),
        on: {
          click: function () {
            state.d03Entry = 'farewell';
            state.d03Locked = null;
            state.orderList = ['farewell', 'gift'];
            state.orderPick = 0;
            state.orderMsg = '작별 장절(삼상 20:41–42)을 먼저 잡았어요. 2번째 자리로 옮겨 보세요.';
            saveState();
            render();
          }
        }
      }, '작별 장절부터 (삼상 20:41–42)')
    );

    var nodes = state.orderList.map(function (id, idx) {
      var it = map[id];
      var selected = state.orderPick === idx;
      var locked = state.d03Locked === it.id;
      var edgeLabel = it.id === 'gift' ? '왼쪽 이음새 · 겉옷' : '오른쪽 이음새 · 작별';
      var iconKey = it.id === 'gift' ? 'robe' : 'person';

      return el('div', { class: 'd04-placed-wrap', 'data-d03-wrap': it.id },
        el('button', {
          class: 'order-card spread-piece' + (selected ? ' selected' : ''),
          'data-order-id': it.id,
          'data-slot-idx': String(idx),
          'data-locked': String(locked),
          draggable: String(!locked),
          'aria-pressed': String(selected),
          on: {
            click: function () {
              recordFirstAction('D03:order-click:' + it.id);
              state.orderMsg = '';
              if (state.orderPick === null) {
                state.orderPick = idx;
              } else if (state.orderPick === idx) {
                state.orderPick = null;
              } else {
                swapOrderPieces(state.orderPick, idx);
              }
              render();
            },
            dblclick: function () {
              /* 두 번 탭(더블클릭)하면 다른 칸과 즉시 자리를 맞바꾼다 */
              recordFirstAction('D03:order-dblclick:' + it.id);
              swapOrderPieces(idx, (idx + 1) % state.orderList.length);
              render();
            },
            pointerdown: function () {
              pointerStartIdx = idx;
            },
            pointerup: function (ev) {
              if (pointerStartIdx !== null && typeof document.elementFromPoint === 'function') {
                var hit = document.elementFromPoint(ev.clientX, ev.clientY);
                var slotNode = hit && hit.closest ? hit.closest('[data-slot-idx]') : null;
                if (slotNode) {
                  var targetIdx = Number(slotNode.getAttribute('data-slot-idx'));
                  if (!isNaN(targetIdx) && targetIdx !== pointerStartIdx) {
                    swapOrderPieces(pointerStartIdx, targetIdx);
                    pointerStartIdx = null;
                    render();
                  }
                }
              }
              pointerStartIdx = null;
            },
            keydown: function (ev) {
              if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' || ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
                ev.preventDefault();
                var otherIdx = (idx + 1) % state.orderList.length;
                if (state.orderPick === idx) {
                  swapOrderPieces(idx, otherIdx);
                  render();
                  var moved = root.querySelector('[data-slot-idx="' + otherIdx + '"]');
                  if (moved) moved.focus();
                } else {
                  var target = root.querySelector('[data-slot-idx="' + otherIdx + '"]');
                  if (target) target.focus();
                }
              }
            },
            dragstart: function (ev) {
              dragFromIdx = idx;
              state.orderPick = idx;
              if (ev.dataTransfer) {
                ev.dataTransfer.effectAllowed = 'move';
                ev.dataTransfer.setData('text/plain', String(idx));
              }
            },
            dragover: function (ev) {
              ev.preventDefault();
            },
            drop: function (ev) {
              ev.preventDefault();
              var from = dragFromIdx;
              if (from === null && ev.dataTransfer) {
                from = Number(ev.dataTransfer.getData('text/plain'));
              }
              if (typeof from === 'number' && !isNaN(from) && from !== idx) {
                swapOrderPieces(from, idx);
                render();
              }
            }
          }
        },
          el('div', { class: 'spread-top' },
            el('div', { class: 'order-num', text: String(idx + 1) }),
            el('div', { class: 'piece-icon', html: ART.icon(iconKey) }),
            el('span', { class: 'seam-badge', text: edgeLabel + (locked ? ' · 고정됨' : '') })
          ),
          el('div', { class: 'order-info' },
            el('span', { class: 'order-title', text: it.label }),
            el('span', { class: 'order-hint', text: it.ref })
          )
        ),
        el('button', {
          class: 'd04-undo-btn',
          'data-d03-lock': it.id,
          'aria-pressed': String(locked),
          on: {
            click: function () {
              state.d03Locked = locked ? null : it.id;
              state.orderMsg = state.d03Locked
                ? ('\'' + it.label + '\' 조각을 고정했어요. 다른 조각의 장절을 대조한 뒤 고정을 풀어 옮길 수 있어요.')
                : '조각 고정을 풀었어요. 이제 자유롭게 자리를 바꿀 수 있어요.';
              saveState();
              render();
            }
          }
        }, locked ? '고정 해제' : '이 조각 자리 고정')
      );
    });

    return [
      el('div', { class: 'meta-row' },
        el('span', { class: 'ref', text: sc.ref }),
        el('span', { class: 'tag', text: '『탐험대 이야기』' }),
        seed > 0 ? el('span', { class: 'tag', text: '수첩 펼침면 #' + (seed + 1) }) : null
      ),
      el('h2', { class: 'question', text: '수첩 펼침면에서 두 장면 조각을 순서대로 이어 붙여 보자.' }),
      entryBar,
      el('p', { class: 'subnote one-line-guide', text: '조각을 끌거나 탭·두 번 탭·키보드 엔터로 자리를 바꿔 보세요. 조각 하나를 고정해 대조할 수도 있어요.' }),
      el('div', { class: 'order-list notebook-spread', 'data-spread-seed': String(seed) }, nodes),
      state.orderMsg ? el('div', { class: 'order-msg', 'data-d03-msg': 'true', text: state.orderMsg }) : null,
      el('div', { class: 'actions' },
        el('button', {
          class: 'btn brass',
          'data-action': 'check-order',
          on: { click: function () {
            var expected = sc.orderItems.map(function (o) { return o.id; });
            var ok = expected.every(function (id, i) { return state.orderList[i] === id; });
            if (ok) {
              var entryName = curEntry === 'farewell' ? '작별 장절부터' : '겉옷 표식부터';
              recordDiscovery(sc, '경로(' + entryName + '): ' + sc.orderItems.map(function (o) { return o.label + ' (' + o.ref + ')'; }).join(' → '));
              if (state.step === 'robe-order') {
                state.robe.finished = true;
                state.journal[sc.id].robePicture = true;
              }
              state.d03Locked = null;
              state.step = 'done';
              state.orderMsg = '';
              saveState();
              render();
            } else {
              state.orderMsg = '조각을 집어 옮겨 보자. 선물을 먼저 주고(삼상 18:1–4), 나중에 헤어졌어(삼상 20:41–42).';
              render();
            }
          } }
        }, '순서 확인하기')
      )
    ];
  }

  function renderHebron2Step(sc) {
    var fromCards = state.step === 'memory';
    return [
      el('div', { class: 'meta-row' },
        el('span', { class: 'ref', text: '삼하 2:4 · 첫 번째 만남 완료' }),
        el('span', { class: 'tag', text: '장소: 헤브론' })
      ),
      fromCards ? hebronCards.album(el, sc, ['judah', 'elders', 'town']) : el('div', { class: 'discovery-box' },
        el('div', { class: 'discovery-kicker', text: '첫 번째 만남 (삼하 2:4 · 헤브론)' }),
        el('div', { class: 'discovery-text', text: '먼저 유다 사람들이 헤브론에 와서 다윗을 유다의 왕으로 세웠어.' })
      ),
      el('h2', { class: 'question', text: '그 뒤 헤브론에 와서 다윗을 이스라엘의 왕으로 세운 사람들은 누구였을까?' }),
      el('div', { class: 'choices' },
        el('button', {
          class: 'choice-card',
          'data-choice': 'israel-elders-next',
          on: { click: function () {
            var keepsake;
            if (fromCards) {
              state.hebronCards.phase = 'done';
              keepsake = { hebronMatches: state.hebronCards.found.slice() };
            }
            state.step = 'done';
            recordDiscovery(sc, '첫 번째 만남: 유다 사람들(삼하 2:4 · 헤브론) / 나중 만남: 이스라엘의 장로들(삼하 5:1–5 · 헤브론)', keepsake);
            render();
          } }
        },
          el('div', { class: 'choice-icon', html: ART.icon('horn') }),
          el('div', { class: 'choice-text' },
            el('span', { class: 'choice-label', text: '이스라엘의 장로들' }),
            el('span', { class: 'choice-sub', text: '삼하 5:1–5 · 헤브론의 나중 만남' })
          )
        )
      )
    ];
  }

  function renderArk2Step(sc) {
    return [
      el('div', { class: 'meta-row' },
        el('span', { class: 'ref', text: '삼하 6:17' }),
        el('span', { class: 'tag', text: '궤가 들어옴' })
      ),
      el('h2', { class: 'question', text: '궤가 다윗 성에 들어온 다음, 어디에 두었을까?' }),
      el('div', { class: 'choices' },
        el('button', {
          class: 'choice-card',
          'data-choice': 'david-tent',
          on: { click: function () {
            recordDiscovery(sc, '단서: 하나님의 궤 → 다윗이 마련한 장막 (삼하 6:17)');
            state.step = 'done';
            saveState();
            render();
          } }
        },
          el('div', { class: 'choice-icon', html: ART.icon('tent') }),
          el('div', { class: 'choice-text' },
            el('span', { class: 'choice-label', text: '다윗이 마련한 장막' }),
            el('span', { class: 'choice-sub', text: '삼하 6:17 · 궤를 둔 자리' })
          )
        )
      )
    ];
  }

  function renderDoneStep(sc) {
    var idx = DATA.scenes.indexOf(sc);
    var nextSc = idx >= 0 && idx + 1 < DATA.scenes.length ? DATA.scenes[idx + 1] : null;
    var saved = state.journal[sc.id];
    var clueIcon = (saved && saved.clueIcon) ? saved.clueIcon : sceneClueIcon(sc);
    var c = state.course;
    var inCourse = c && c.active && Array.isArray(c.picks) && c.picks[c.idx] === sc.id;
    if (inCourse && c.completed.indexOf(sc.id) === -1) {
      c.completed.push(sc.id);
      saveState();
    }
    var nextCourseSc = (inCourse && c.idx + 1 < c.picks.length) ? getScene(c.picks[c.idx + 1]) : null;
    var courseDone = inCourse && c.idx === c.picks.length - 1;

    var primaryBtn;
    if (nextCourseSc) {
      primaryBtn = el('button', {
        class: 'btn brass',
        'data-action': 'course-next',
        on: {
          click: function () {
            state.course.idx = c.idx + 1;
            openScene(nextCourseSc.id, false);
          }
        }
      }, '코스 다음 장면 (' + (c.idx + 2) + '/3): ' + nextCourseSc.id + ' ' + nextCourseSc.title);
    } else if (sc.id === 'D09' && !inCourse) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: finishJourneyToJournal } }, '모은 탐험 일지 열기 (' + journalCount() + '/' + DATA.scenes.length + ')');
    } else if (sc.id === 'D08' && saved && saved.wellPictures && !inCourse) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: function () { advanceJourneyTo('D09', startTempleGifts); } } }, '다음 장면 · 성전 예물 빛수첩');
    } else if (sc.id === 'D07' && saved && saved.tablePictures && !inCourse) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: function () { advanceJourneyTo('D08', startWellTrail); } } }, '다음 장면 · 우물 길 수첩');
    } else if (sc.id === 'D06' && state.lookout.finished && !inCourse) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: function () { advanceJourneyTo('D07', startTableSearch); } } }, '다음 장면 · 왕의 식탁 돋보기');
    } else if (sc.id === 'D05' && saved && saved.hebronMatches && !inCourse) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: function () { advanceJourneyTo('D06', startLookout); } } }, '다음 장면 · 행렬 두 자리 관찰');
    } else if (sc.id === 'D04' && saved && saved.rubbings && !inCourse) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: function () { advanceJourneyTo('D05', startHebronCards); } } }, '다음 장면 · 헤브론 기억 카드');
    } else if (sc.id === 'D03' && saved && saved.robePicture && !inCourse) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: function () { advanceJourneyTo('D04', startRubbing); } } }, '다음 장면 · 엔게디 탁본 뜨기');
    } else if (sc.id === 'D02' && !inCourse) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: function () { advanceJourneyTo('D03', startRobe); } } }, '다음 장면 · 겉옷 그림 맞추기');
    } else if (sc.id === 'D01' && state.pasture.finished && !inCourse) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: function () { advanceJourneyTo('D02', startBrookCamera); } } }, '다음 장면 · 시냇가 사진기');
    } else if (nextSc) {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'next-scene', on: { click: function () { openScene(nextSc.id, false); } } }, '다음 장면: ' + nextSc.title);
    } else {
      primaryBtn = el('button', { class: 'btn brass', 'data-action': 'go-home', on: { click: goHome } }, '장면 목록으로');
    }

    return [
      el('div', { class: 'meta-row' },
        el('span', { class: 'ref', text: sc.journalRef || sc.ref }),
        sc.place ? el('span', { class: 'tag', text: '장소: ' + sc.place }) : null,
        inCourse ? el('span', { class: 'tag', text: '세 장면 코스 ' + (c.idx + 1) + ' / ' + c.picks.length }) : null
      ),
      el('section', { class: 'discovery-box', 'data-discovery': sc.id },
        el('div', { class: 'discovery-head' },
          el('div', { class: 'discovery-clue-art', 'data-clue-icon': clueIcon, html: ART.icon(clueIcon) }),
          el('div', { class: 'discovery-kicker', text: '단서 그림을 탐험 일지에 기록했어요' })
        ),
        el('p', { class: 'discovery-text', text: sc.discovery }),
        saved && saved.extra ? el('p', { class: 'discovery-note', text: saved.extra }) : null
      ),
      sc.id === 'D09' && saved && saved.giftPictures
        ? el('button', { class: 'journal-open', 'data-action': 'replay-gifts', on: { click: startTempleGifts } }, state.templeGifts.finished ? '반대 순서로 다시 비추기' : '예물 빛수첩 이어 담기') : null,
      sc.id === 'D08' && saved && saved.wellPictures
        ? el('button', { class: 'journal-open', 'data-action': 'replay-well', on: { click: startWellTrail } }, state.wellTrail.finished ? '다른 순서로 지도 잇기' : '우물 길 이어 담기') : null,
      sc.id === 'D07' && saved && saved.tablePictures
        ? el('button', { class: 'journal-open', 'data-action': 'replay-table', on: { click: startTableSearch } }, state.tableSearch.finished ? '식탁 그림 다시 담기' : '식탁 그림 이어 담기') : null,
      sc.id === 'D05' && saved && saved.hebronMatches
        ? el('button', { class: 'journal-open', 'data-action': 'replay-memory', on: { click: startHebronCards } }, state.hebronCards.phase === 'done' ? '새 배치로 카드 찾기' : '기억 카드 이어하기') : null,
      sc.id === 'D04' && saved && saved.rubbings
        ? el('button', { class: 'journal-open', 'data-action': 'replay-rubbing', on: { click: startRubbing } }, state.rubbing.finished ? '다른 천부터 탁본 뜨기' : '탁본 이어 뜨기') : null,
      sc.id === 'D03' && saved && saved.robePicture
        ? el('button', { class: 'journal-open', 'data-action': 'replay-robe', on: { click: startRobe } }, state.robe.finished ? '새 배치로 그림 맞추기' : '그림 이어 맞추기') : null,
      sc.id === 'D01' && state.pasture.finished
        ? el('button', { class: 'journal-open', 'data-action': 'replay-pasture', on: { click: startPasture } }, '새 자리에서 양 찾기') : null,
      sc.id === 'D02' ? renderKeptBrookPhoto(state.d02Camera.kept, state.d02Camera.keptShade) : null,
      sc.id === 'D02' ? renderSavedBrookTray(state.d02Tray && state.d02Tray.savedOrder) : null,
      courseDone ? (function () {
        var traceIds = c.completed.slice(-2);
        var nextUnopened = null;
        for (var ui = 0; ui < DATA.scenes.length; ui++) {
          if (!state.journal[DATA.scenes[ui].id]) { nextUnopened = DATA.scenes[ui]; break; }
        }
        return el('section', { class: 'd05-reopen-card', 'data-course-finished': 'true', 'data-traces-card': 'true' },
          el('div', { class: 'd01-zoom-title', text: '내가 고른 세 장면 코스 완주!' }),
          el('p', { class: 'd05-wing-fact', text: '순서대로 마친 장면: ' + c.picks.join(' → ') }),
          traceIds.map(function (tid) {
            var tsc = getScene(tid);
            var trec = state.journal[tid];
            return tsc ? el('div', { class: 'd08-card', 'data-trace-item': tid },
              el('span', { class: 'tag', text: '지난 흔적 · ' + tsc.id + ' ' + tsc.title + ' (' + tsc.ref + ')' }),
              el('p', { class: 'd05-wing-fact', text: (trec && trec.extra) || tsc.discovery })
            ) : null;
          }),
          el('button', {
            class: 'btn brass d04-check-btn',
            'data-action': 'open-unopened-route',
            'data-route-scene': nextUnopened ? nextUnopened.id : 'D06',
            on: {
              click: function () {
                if (nextUnopened) {
                  openScene(nextUnopened.id, false);
                } else {
                  openScene('D06', true);
                  state.d06Path = (state.d06Path === 'place') ? 'object' : 'place';
                  state.d06Opened = [state.d06Path === 'place' ? 'tent' : 'ark'];
                  saveState();
                  render();
                }
              }
            }
          }, nextUnopened
            ? ('아직 열지 않은 경로 바로 들어가기: ' + nextUnopened.id + ' ' + nextUnopened.title)
            : '아직 열지 않은 D06 반대 경로로 다시 시작')
        );
      })() : null,
      el('div', { class: 'actions' },
        primaryBtn,
        (sc.id === 'D02' || sc.id === 'D08')
          ? el('div', { class: 'd05-wing-place-btns', 'data-a24-replay': sc.id },
              el('button', { class: 'btn plain d08-step-btn', 'data-action': 'replay-same', on: { click: function () { replayCurrentScene(true); } } }, '같은 배치 다시'),
              el('button', { class: 'btn plain d08-step-btn', 'data-action': 'replay-scene', on: { click: function () { replayCurrentScene(false); } } }, '새 배치 도전')
            )
          : el('button', { class: 'btn plain', 'data-action': 'replay-scene', on: { click: function () { replayCurrentScene(false); } } },
              saved && ((sc.id === 'D05' && saved.hebronMatches) || (sc.id === 'D07' && saved.tablePictures)) ? '기본 장면 다시 보기' : '다른 배치로 다시 놀기'),
        el('button', { class: 'btn', 'data-action': 'open-journal', on: { click: openJournal } }, '탐험 일지 보기')
      )
    ];
  }

  function renderScene() {
    var sc = getScene(state.sceneId);
    if (!sc) { goHome(); return; }
    var body;
    if (sc.id === 'D01' && state.step === 'pasture') body = pasture.render(boardCtx(), sc, renderChoiceButtons(sc));
    else if (state.step === 'stones') body = renderStonesStep(sc);
    else if (sc.id === 'D09' && state.step === 'temple-gifts') body = templeGifts.render(boardCtx(), sc, renderChoiceButtons(sc));
    else if (sc.id === 'D08' && state.step === 'well-trail') body = wellTrail.render(boardCtx(), sc, renderChoiceButtons(sc));
    else if (sc.id === 'D07' && state.step === 'table-search') body = tableSearch.render(boardCtx(), sc, renderChoiceButtons(sc));
    else if (sc.id === 'D04' && state.step === 'rubbing') body = rubbing.render(boardCtx(), sc, renderChoiceButtons(sc));
    else if (sc.id === 'D03' && state.step === 'robe') body = robe.render(boardCtx(), sc, renderChoiceButtons(sc));
    else if (state.step === 'order' || state.step === 'robe-order') body = renderOrderStep(sc);
    else if (sc.id === 'D05' && state.step === 'memory') {
      body = state.hebronCards.phase === 'later' ? renderHebron2Step(sc) : hebronCards.render(boardCtx(), sc, renderChoiceButtons(sc));
    } else if (state.step === 'hebron2') body = renderHebron2Step(sc);
    else if (state.step === 'ark2') body = renderArk2Step(sc);
    else if (state.step === 'done') body = renderDoneStep(sc);
    else body = renderChooseStep(sc);

    var fieldPanel = state.step === 'choose' ? window.BO_DAVID.boards.renderField(boardCtx(), sc) : null;
    var showStage = !fieldPanel && ['stones', 'pasture', 'robe', 'robe-order', 'rubbing', 'memory', 'table-search', 'well-trail', 'temple-gifts'].indexOf(state.step) === -1;
    var bmBar = null;
    if (state.returnBookmark && state.returnBookmark.sceneId && state.returnBookmark.sceneId !== sc.id) {
      var bm = state.returnBookmark;
      bmBar = el('div', { class: 'd05-reopen-card', 'data-return-bookmark': bm.sceneId },
        el('div', { class: 'd01-memory-row' },
          el('span', { class: 'd01-memory-text', text: '수첩 근거 표식 저장됨: ' + bm.refLabel }),
          el('button', {
            class: 'd04-undo-btn',
            'data-action': 'bookmark-return',
            on: {
              click: function () {
                var back = state.returnBookmark;
                state.returnBookmark = null;
                state.view = 'scene';
                state.sceneId = back.sceneId;
                state.step = back.step || 'choose';
                if (Array.isArray(back.orderList)) state.orderList = back.orderList.slice();
                if (Array.isArray(back.tableFolds)) state.tableFolds = back.tableFolds.slice();
                saveState();
                render();
              }
            }
          }, '원래 놀이 자리(' + bm.sceneId + ')로 돌아오기')
        )
      );
    } else if ((sc.id === 'D03' || sc.id === 'D07') && state.step !== 'done' && state.step !== 'robe' && state.step !== 'table-search') {
      var targetId = sc.id === 'D03' ? 'D07' : 'D03';
      var jumpText = sc.id === 'D03'
        ? '수첩 근거 표식 · D07 왕의 식탁(삼하 9:6–13) 대조하고 돌아오기'
        : '수첩 근거 표식 · D03 친구가 건넨 겉옷(삼상 18:1–4) 대조하고 돌아오기';
      bmBar = el('div', { class: 'd01-memory-bar', 'data-bookmark-jump-bar': sc.id },
        el('button', {
          class: 'd04-undo-btn',
          'data-action': 'bookmark-jump',
          'data-jump-target': targetId,
          on: {
            click: function () {
              state.returnBookmark = {
                sceneId: sc.id,
                step: state.step,
                orderList: (state.orderList || []).slice(),
                tableFolds: (state.tableFolds || []).slice(),
                refLabel: sc.id + ' ' + sc.title + ' (' + sc.ref + ')'
              };
              openScene(targetId, false);
            }
          }
        }, jumpText)
      );
    }

    root.replaceChildren(
      renderTopbar(sc.id + ' · ' + sc.title,
        el('button', { class: 'topbtn', 'data-action': 'home', on: { click: goHome } }, '목록'),
        el('button', { class: 'topbtn brass', 'data-action': 'journal', on: { click: openJournal } }, '일지 ' + journalCount())
      ),
      el('div', { class: 'play-layout' },
        showStage ? el('div', { class: 'stage' },
          el('div', { html: ART.scene(sc.art) }),
          el('div', { class: 'stage-chips' },
            el('span', { class: 'ref', text: sc.ref }),
            sc.place ? el('span', { class: 'tag', text: sc.place }) : null
          )
        ) : null,
        el('main', { class: 'sheet' }, bmBar, fieldPanel, body)
      )
    );
  }

  function renderDetour() {
    var sc = getScene(state.sceneId);
    var sup = DATA.supplements[state.detourId];
    if (!sc || !sup) { returnFromDetour(); return; }
    var diffText = (sup.diffByScene && sup.diffByScene[sc.id]) ? sup.diffByScene[sc.id] : sup.diff;

    root.replaceChildren(
      renderTopbar('다른 장면 · ' + sup.title,
        el('button', { class: 'topbtn', 'data-action': 'return', on: { click: returnFromDetour } }, '돌아가기'),
        null
      ),
      el('div', { class: 'play-layout' },
        el('div', { class: 'stage' },
          el('div', { html: ART.scene(sup.art) }),
          el('div', { class: 'stage-chips' },
            el('span', { class: 'ref warm', text: sup.ref }),
            el('span', { class: 'tag', text: sup.badge })
          )
        ),
        el('main', { class: 'sheet' },
          el('section', { class: 'detour-box', 'data-detour': sup.id },
            el('div', { class: 'detour-kicker', text: sup.badge + ' · ' + sup.ref }),
            el('p', { class: 'detour-fact', text: sup.fact }),
            el('p', { class: 'detour-diff', text: diffText })
          ),
          el('div', { class: 'detour-backref' },
            el('span', { text: '원래 보던 장면: ' + sc.title }),
            el('span', { class: 'ref', text: sc.step1Ref || sc.ref })
          ),
          el('div', { class: 'actions' },
            el('button', { class: 'btn brass', 'data-action': 'retry-choice', on: { click: returnFromDetour } }, '다시 찾아보기')
          )
        )
      )
    );
  }

  function renderJournal() {
    var entries = DATA.scenes.filter(function (sc) { return !!state.journal[sc.id]; }).map(function (sc) {
      var rec = state.journal[sc.id];
      var clueIcon = rec.clueIcon || sceneClueIcon(sc);
      return el('article', { class: 'journal-item', 'data-journal-id': sc.id },
        el('div', { class: 'journal-head' },
          el('div', { class: 'journal-title-row' },
            el('span', { class: 'journal-clue-icon', 'data-journal-clue': clueIcon, html: ART.icon(clueIcon) }),
            el('h3', { class: 'journal-title', text: sc.id + ' · ' + sc.title })
          ),
          el('span', { class: 'ref', text: sc.journalRef || rec.ref })
        ),
        sc.place ? el('div', { class: 'journal-sub', text: '장소: ' + sc.place }) : null,
        el('p', { class: 'journal-fact', text: sc.discovery }),
        rec.extra ? el('p', { class: 'journal-sub', text: rec.extra }) : null,
        sc.id === 'D03' && rec.robePicture ? robe.journalPicture(el) : null,
        sc.id === 'D09' && rec.giftPictures ? templeGifts.journal(el, rec.giftPictures) : null,
        sc.id === 'D08' && rec.wellPictures ? wellTrail.journal(el, rec.wellPictures) : null,
        sc.id === 'D07' && rec.tablePictures ? tableSearch.journal(el, rec.tablePictures) : null,
        sc.id === 'D05' && rec.hebronMatches ? hebronCards.journal(el, sc, rec.hebronMatches) : null,
        sc.id === 'D04' && rec.rubbings ? rubbing.journal(el, sc, rec.rubbings) : null,
        sc.id === 'D02' ? renderKeptBrookPhoto(state.d02Camera.kept, state.d02Camera.keptShade) : null,
        sc.id === 'D02' ? renderSavedBrookTray(state.d02Tray && state.d02Tray.savedOrder) : null,
        el('button', {
          class: 'journal-open',
          'data-reopen': sc.id,
          on: { click: function () { openScene(sc.id, false); } }
        }, '이 장면 다시 보기')
      );
    });

    root.replaceChildren(
      renderTopbar('탐험 일지 (' + entries.length + ' / ' + DATA.scenes.length + ')',
        el('button', { class: 'topbtn', 'data-action': 'home', on: { click: goHome } }, '목록'),
        el('button', { class: 'topbtn', 'data-action': 'guardian-guide', on: { click: openGuardian } }, '부모·교사')
      ),
      el('main', { class: 'journal-body' },
        entries.length ? entries : el('div', { class: 'journal-empty', text: '아직 기록된 발견이 없어요. 장면을 골라 단서를 찾아보세요.' })
      )
    );
  }

  function renderGuardian() {
    var doneScenes = DATA.scenes.filter(function (sc) { return !!state.journal[sc.id]; });
    var foundRefs = doneScenes.map(function (sc) { return sc.title + ' (' + (sc.journalRef || sc.ref) + ')'; });
    var detourLabels = (state.detoursVisited || []).map(function (pair) {
      var parts = pair.split(':');
      var sc = getScene(parts[0]);
      var sup = DATA.supplements[parts[1]];
      if (!sc || !sup) return '';
      return sc.title + ' → ' + sup.title + ' (' + sup.ref + ') 확인 후 복귀';
    }).filter(Boolean);

    var noteItems = DATA.scenes.map(function (sc) {
      var done = !!state.journal[sc.id];
      return el('article', { class: 'journal-item', 'data-guardian-scene': sc.id },
        el('div', { class: 'journal-head' },
          el('h3', { class: 'journal-title', text: sc.title + (done ? ' (완료)' : ' (진행 전)') }),
          el('span', { class: 'ref', text: sc.ref })
        ),
        el('div', { class: 'journal-sub', text: '장소: ' + sc.place }),
        sc.guardianNote ? el('p', { class: 'journal-fact', text: '함께 읽기 안내: ' + sc.guardianNote }) : null
      );
    });

    root.replaceChildren(
      renderTopbar('부모·교사 안내',
        el('button', { class: 'topbtn', 'data-action': 'home', on: { click: goHome } }, '목록'),
        el('button', { class: 'topbtn brass', 'data-action': 'journal', on: { click: openJournal } }, '일지 ' + doneScenes.length)
      ),
      el('main', { class: 'journal-body' },
        el('section', { class: 'discovery-box', 'data-guardian-summary': 'true' },
          el('div', { class: 'discovery-kicker', text: '부모·교사 동반 읽기 안내' }),
          el('p', { class: 'discovery-text', text: '진도: ' + doneScenes.length + ' / ' + DATA.scenes.length + ' 장면 완료' }),
          el('p', { class: 'discovery-note', text: '찾은 구절: ' + (foundRefs.length ? foundRefs.join(', ') : '아직 없음') }),
          el('p', { class: 'discovery-note', text: '거쳐 온 다른 단서: ' + (detourLabels.length ? detourLabels.join(' / ') : '아직 없음') }),
          el('p', { class: 'discovery-note', text: '다시 놀기 횟수: ' + (state.telemetry.replayCount || 0) + '회' })
        ),
        noteItems
      )
    );
  }

  function render() {
    if (state.view === 'scene') renderScene();
    else if (state.view === 'detour') renderDetour();
    else if (state.view === 'journal') renderJournal();
    else if (state.view === 'guardian') renderGuardian();
    else renderHome();
    var panel = root.querySelector('[data-field], .brook-camera');
    field.attachHints(boardCtx(), panel, state.sceneId);
  }

  window.BO_DAVID.debug = {
    state: function () { return JSON.parse(JSON.stringify(state)); },
    storageKey: STORAGE_KEY,
    verifyData: function () {
      var issues = [];
      if (!DATA || !Array.isArray(DATA.scenes) || DATA.scenes.length !== 9) issues.push('scenes count !== 9');
      DATA.scenes.forEach(function (sc) {
        if (!sc.id || !sc.ref || !sc.tier || !sc.place || !sc.question || !sc.discovery) issues.push(sc.id + ': missing core field');
        if (!sc.teamNote || sc.teamNote.indexOf('『탐험대 이야기』') === -1) issues.push(sc.id + ': missing teamNote label');
        if (typeof sc.reviewRequired !== 'boolean' || !sc.reviewState) issues.push(sc.id + ': missing section 8 review metadata');
        (sc.choices || []).forEach(function (ch) {
          if (!ch.ref) issues.push(sc.id + '.' + ch.id + ': missing choice ref');
        });
      });
      return { ok: issues.length === 0, count: DATA.scenes.length, issues: issues };
    }
  };

  function followGameLink() {
    var start;
    if (window.location.hash === '#robe-puzzle') start = startRobe;
    else if (window.location.hash === '#engedi-rubbing') start = startRubbing;
    else if (window.location.hash === '#well-trail') start = startWellTrail;
    else if (window.location.hash === '#temple-gifts') start = startTempleGifts;
    else if (window.location.hash === '#royal-table') start = startTableSearch;
    else if (window.location.hash === '#hebron-cards') start = startHebronCards;
    else return false;
    // Consume the launch link so a later reload restores the child's current step.
    window.history.replaceState(window.history.state, '', window.location.href.split('#')[0]);
    start();
    return true;
  }

  window.addEventListener('hashchange', followGameLink);
  if (!followGameLink()) render();
})();
