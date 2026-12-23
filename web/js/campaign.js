/* 열 재앙 원정의 길 잇기. 강기슭·부두·고센·작업장·왕궁, 다섯 입구가 한 줄로 이어지게 한다.
 * 장면의 저장은 각 장면이 그대로 맡는다. 여기에는 나이, 소리, 마친 재앙, 하던 일 한 줄만 적는다.
 * 첫째 재앙은 두 곳이다: 강기슭(고센 화면)을 마치면 나일강 부두로 가고, 부두를 마쳐야 둘째 재앙이 열린다 (2차-02, 총괄 결정).
 * 재앙과 유월절은 아이의 조작과 상관없이 본문대로 일어난다. 이 기록은 세 친구가 어디까지 따라갔는지만 적는다.
 */
(function () {
  'use strict';
  // 고침 106 (12-19): 휴대폰에서 그림·영상을 길게 누르면 안드로이드 크롬·삼성 인터넷이 '이미지 다운로드·새 탭에서 열기' 같은
  // 브라우저 메뉴를 띄운다. 아이가 그림을 누르고 있다가 그 메뉴로 게임 밖에 나가지 않게, 그림·영상·그림판 위의 메뉴만 막는다.
  // 글자 칸 (장·절 적기)과 링크는 그대로 둔다. 아이폰 사파리는 스타일의 '-webkit-touch-callout: none'이 막는다.
  if (!window.__onyouImageMenu) {
    window.__onyouImageMenu = true;
    document.addEventListener('contextmenu', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      if (target.closest('img, video, canvas, svg') && !target.closest('a[href], input, textarea, [contenteditable]')) event.preventDefault();
    });
  }
  var KEY = 'onyou.campaign.v1';
  var script = document.currentScript;
  var packed = !(script && script.src);
  // 원본 웹은 web/ 폴더가 기준이고, 한 파일 묶음(dist)은 같은 폴더에 나란히 놓인다.
  // 한 파일 원정의 부두 창에서는 주소가 about:srcdoc이다. 문서가 물려받은 폴더를 쓴다.
  var base = packed ? new URL('./', document.baseURI) : new URL('../', script.src);
  var pages = packed
    ? { home: 'preview.html', goshen: 'goshen.html', quay: 'river-quay.html', kiln: 'kiln-lookout.html', expedition: 'expedition.html', redSea: 'red-sea.html' }
    : { home: 'index.html', goshen: 'goshen/index.html', quay: 'river-quay.html', kiln: 'kiln-lookout.html', expedition: 'expedition.html', redSea: 'red-sea/index.html' };
  var TIERS = ['young', 'middle', 'older'];
  // 이전 숫자 나이는 읽기만 한다. 현재 원정의 0·1·2 또는 t1·t2·t3을 나이로 해석하지 않는다.
  var AGE_BANDS = [[8,10],[11,13],[14,19]];
  var AGES = AGE_BANDS.map(function (band) { return band[0] + '~' + band[1] + '세'; });
  var TIER_LABELS = Object.freeze({young:AGES[0], middle:AGES[1], older:AGES[2]});
  function tierFromAge(value) {
    var age = typeof value==='string' && /^\d{1,2}$/.test(value) ? Number(value) : value;
    if (!Number.isInteger(age)) return null;
    for (var i=0; i<AGE_BANDS.length; i++) {
      if (age>=AGE_BANDS[i][0] && age<=AGE_BANDS[i][1]) return TIERS[i];
    }
    return null;
  }
  var missions = [
    { id: 'blood', ordinal: '첫째', title: '강기슭과 나일강 부두', ref: '출 7:14–25', page: 'goshen', intro: '피로 변한 강물과 사람들이 물을 찾아 판 자리를 살피고, 나일강 부두로 가요.' },
    { id: 'frogs', ordinal: '둘째', title: '개구리가 들어온 집', ref: '출 8:1–15', page: 'quay', hash: 'frogs', intro: '개구리가 어디까지 들어왔는지 빵 굽는 마당에서 찾아요.' },
    { id: 'gnats', ordinal: '셋째', title: '티끌과 술객의 증언', ref: '출 8:16–19', page: 'quay', hash: 'dust8', intro: '흙마당에서 확대경으로 티끌을 들여다봐요.' },
    { id: 'flies', ordinal: '넷째', title: '고센의 담길', ref: '출 8:20–32', page: 'goshen', intro: '담길을 걸으며 애굽의 집과 고센의 밭을 견주어 봐요.' },
    { id: 'livestock', ordinal: '다섯째', title: '두 목장의 기록', ref: '출 9:1–7', page: 'quay', hash: 'pasture9', intro: '언덕에서 두 목장이 어떻게 다른지 살펴요.' },
    { id: 'boils', ordinal: '여섯째', title: '작업장 바깥', ref: '출 9:8–12', page: 'kiln', intro: '작업장 뜰에서 하늘에 흩날리는 것을 살펴요.' },
    { id: 'hail', ordinal: '일곱째', title: '우박과 두 밭', ref: '출 9:13–35', page: 'home', hash: 'palace-hail', intro: '우박이 지나간 들판과 고센의 밭을 견주어 봐요.' },
    { id: 'locusts', ordinal: '여덟째', title: '동풍과 서풍', ref: '출 10:1–20', page: 'home', hash: 'palace-locust', intro: '메뚜기를 몰고 온 바람과 몰아낸 바람을 기록해요.' },
    { id: 'darkness', ordinal: '아홉째', title: '흑암과 빛이 있는 거처', ref: '출 10:21–29', page: 'home', hash: 'palace-darkness', intro: '캄캄한 곳과 빛이 있는 곳을 번갈아 살펴요.' },
    { id: 'passover', ordinal: '열째', title: '유월절의 밤과 출발', ref: '출 11:1–12:42', page: 'home', hash: 'palace-midnight', intro: '문에 남은 표식을 찾고, 떠나는 백성을 뒤따라요.' }
  ];
  var order = missions.map(function (m) { return m.id; });
  function mission(id) { return missions[order.indexOf(id)] || null; }
  /* 후반 원정: 애굽을 떠난 뒤 홍해에서 연구실까지. 열 재앙의 조각·도감과 따로 센다.
   * 길 고르기와 실수는 세 친구의 걸음에만 남는다. 바다가 갈라지고 닫히는 일은 본문대로 일어난다. */
  var legs = [
    { id: 'sea', short: '홍해', title: '홍해 · 물벽 사이의 길', ref: '출 14:1–15:21', hash: 'road-sea', intro: '바닷가에서 물벽 사이의 길을 골라 건너고, 건너편에서 미리암의 소고를 만나요.' },
    { id: 'desert', short: '광야', title: '광야 · 물과 양식', ref: '출 15:22–17:7', hash: 'road-desert', intro: '그늘을 살피며 수르 광야를 지나, 마라에서 반석까지 물과 양식의 자리를 답사해요.' },
    { id: 'sinai', short: '시내산', title: '시내산 · 산 아래의 진영', ref: '출 19–20장 · 32장', hash: 'road-sinai', intro: '산 앞 진영에서 사진 한 장을 찍고, 산 아래에서 일어난 일을 순서대로 살펴요.' },
    { id: 'tent', short: '성막', title: '성막 · 구름이 머문 때와 떠오른 때', ref: '출 40:34–38', hash: 'road-tent', intro: '성막 위의 구름이 머문 때와 떠오른 때를 지도에 표시해요.' },
    { id: 'lab', short: '귀환', title: '귀환 · 연구실에 건네는 사진', ref: '탐험대 이야기', hash: 'road-lab', intro: '타임머신을 고쳐 돌아가, 시내산에서 찍은 사진을 최현 박사에게 건네요.',
      easy: { short: '돌아가는 길', title: '돌아가는 길 · 연구실에 건네는 사진' } }
  ];
  var legOrder = legs.map(function (l) { return l.id; });
  function leg(id) { return legs[legOrder.indexOf(id)] || null; }
  /* 8~10세 화면에서는 어려운 낱말 '되짚어·견주기·귀환'을 쉬운 말로 보여 준다 (대표 결정 2026-12-08).
   * 저장과 구간 이름표(id)는 그대로다. 화면에 보이는 글만 바뀐다. */
  function young(tier) { var t = tierIndex(tier); if (t === null) t = load().tier; return t === 0; }
  function shown(l, tier) {
    if (!l || !l.easy || !young(tier)) return l;
    var copy = {}; Object.keys(l).forEach(function (k) { copy[k] = l[k]; });
    copy.short = l.easy.short; copy.title = l.easy.title; return copy;
  }
  // 낱말을 바꾸기 전에 저장된 '하던 일' 글도 8~10세에게는 새 낱말로 보여 준다.
  function plainNote(text, tier) {
    if (!text || !young(tier)) return text;
    return text.replace('광야 기록 견주기', '광야 기록 비교하기').replace('타임머신 귀환 준비', '타임머신 타고 돌아갈 준비');
  }

  function freshSlot() { return { done: {}, note: {}, at: null, departed: false }; }
  function fresh() { return { v: 1, tier: null, slots: {} }; }
  // 원정 설정이 생기기 전에는 장면의 음악 단추만 소리 선택을 기록했다.
  function previousSound() {
    try { return localStorage.getItem('bo_scene_music_v1') !== 'off'; }
    catch (_) { return true; }
  }
  function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  var volatileSave = null, announced = {};
  function warnStorage(kind) {
    if (announced[kind] || !document.body) return;
    announced[kind] = true;
    var messages = {
      stale:'다른 창에서 기록이 바뀌었어요. 이 창에서는 저장을 멈췄어요. 새로 열면 다른 창의 기록으로 이어져요.',
      damaged:'예전 기록을 읽지 못해 따로 보관했어요. 새 기록은 이 기기에 남아요.',
      full:'저장할 수 없어요. 이 화면을 떠나면 방금 한 탐험이 사라질 수 있어요.'
    };
    var box = document.getElementById('onyou-save-warning') || document.createElement('aside');
    box.id = 'onyou-save-warning';
    box.setAttribute('role','status');
    box.style.cssText = 'position:fixed;inset:max(6px,env(safe-area-inset-top)) 6px auto;z-index:99999;box-sizing:border-box;max-width:440px;margin:auto;display:flex;align-items:center;gap:10px;padding:8px 12px;background:#fff3d6;color:#422714;border:2px solid #a65a1b;border-radius:12px;font:600 15px/1.45 sans-serif;box-shadow:0 4px 18px #1f151244';
    var close = document.createElement('button');
    close.type = 'button'; close.textContent = '확인';
    close.style.cssText = 'min-width:52px;min-height:44px;border-radius:8px;background:#593315;color:white;font:600 15px sans-serif';
    close.onclick = function () { box.remove(); };
    box.replaceChildren(messages[kind],close);
    document.body.appendChild(box);
  }
  // 손상된 원문을 이 기기에만 한 부 남긴다. 보관할 수 없으면 원문에 쓰지 않는다.
  // slots: 앞 칸에 다른 원문이 있으면 다음 칸(`.unreadable.2` …)에 둔다. 기본은 한 칸 (원정·고센 현장은 세 칸, 12-16).
  function keepUnreadable(key, raw, slots) {
    for (var n = 1; n <= (slots || 1); n++) {
      var backup = key + '.unreadable' + (n > 1 ? '.' + n : '');
      var kept = localStorage.getItem(backup);
      if (kept === raw) return true;
      if (kept === null) {
        localStorage.setItem(backup,raw);
        return localStorage.getItem(backup) === raw;
      }
    }
    return false;
  }
  // 재앙 현장·바닷길처럼 기록을 통째로 다시 쓰는 곳은 쓰기 바로 앞에 부른다 (12-16 저장 점검 H6).
  // 지금 저장소의 원문을 그 현장이 읽을 수 없으면(readable이 거짓, 기본은 '객체가 아님') 세 칸 가운데 하나에 남긴 뒤 true.
  // 남길 수 없으면 false: 부르는 쪽은 원래 기록에 쓰지 않는다. 한 번 확인한 키는 이 페이지에서 다시 보지 않는다.
  var checkedBeforeWrite = {};
  function keepBrokenBeforeWrite(key, readable) {
    if (checkedBeforeWrite[key]) return true;
    var raw = localStorage.getItem(key);
    if (raw !== null && !(readable || isObject)(parsed(raw))) {
      if (!keepUnreadable(key, raw, 3)) return false;
      warnStorage('damaged');
    }
    checkedBeforeWrite[key] = true;
    return true;
  }
  function validCampaign(data) { return isObject(data) && data.v === 1 && isObject(data.slots); }
  function parsed(raw) { try { return JSON.parse(raw); } catch (_) { return null; } }
  function load() {
    var data = volatileSave ? parsed(volatileSave) : null;
    if (!data) {
      try { data = parsed(localStorage.getItem(KEY)); } catch (_) { /* 첫 변경 전까지는 읽기만 한다. */ }
    }
    if (!validCampaign(data)) data = fresh();
    if (![0, 1, 2].includes(data.tier)) data.tier = null;
    if (typeof data.sound !== 'boolean') data.sound = previousSound();
    return data;
  }
  // 네이티브 재생기의 소리 단추와 다음 영상으로 넘어가는 순간에도 원정 무음을 지킨다.
  var quietVolumes = new WeakMap(), soundTip, tipTimer;
  function clearTip() {
    clearTimeout(tipTimer);
    if (soundTip) soundTip.remove();
    soundTip = null;
  }
  function mutedTip(video) {
    clearTip();
    var host = video.closest('dialog[open]') || document.body;
    if (!host) return;
    var tip = document.createElement('div');
    tip.setAttribute('role','status');
    tip.className = 'onyou-muted-tip';
    tip.style.cssText = 'position:fixed;z-index:99999;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);box-sizing:border-box;width:max-content;max-width:min(90vw,360px);pointer-events:none;border:1px solid #d5ba83;border-radius:12px;background:#122e32f5;color:#fff8dd;padding:10px 15px;font:600 15px/1.45 sans-serif;text-align:center;';
    var toggle = document.querySelector('.rs-music[data-muted="true"]');
    var nearby = host === document.body && toggle && !toggle.disabled && toggle.getClientRects().length;
    tip.textContent = nearby ? '전체 소리가 꺼져 있어요. 화면의 ‘음악 켜기’를 먼저 눌러 주세요.' :
      '전체 소리가 꺼져 있어요. 먼저 소리 설정에서 켜 주세요.';
    host.appendChild(tip); soundTip=tip;
    tipTimer=setTimeout(clearTip,3700);
  }
  function hush(video) {
    if (!quietVolumes.has(video)) quietVolumes.set(video,video.volume);
    if (!video.muted) video.muted=true;
    // 음량 변경을 지원하는 브라우저에서 스피커를 누르는 순간의 짧은 출력도 줄인다.
    if (video.volume!==0) try { video.volume=0; } catch (_) {}
  }
  function guardVideo(event) {
    var video=event.target;
    if (video.tagName!=='VIDEO'||load().sound) return;
    var wanted=event.type==='volumechange'&&quietVolumes.has(video)&&!video.muted;
    hush(video);
    if (wanted) mutedTip(video);
  }
  ['loadstart','play','playing','volumechange'].forEach(function (name) {
    document.addEventListener(name,guardVideo,true);
  });
  function soundChanged(enabled) {
    if (enabled) clearTip();
    document.querySelectorAll('video').forEach(function (video) {
      if (!enabled) hush(video);
      else if (quietVolumes.has(video)) {
        // 재생기의 개별 음소거를 자동으로 풀지 않는다.
        try { video.volume=quietVolumes.get(video); } catch (_) {}
        quietVolumes.delete(video);
      }
    });
    if (!enabled) document.querySelectorAll('audio').forEach(function (media) { media.muted = true; });
    window.dispatchEvent(new CustomEvent('onyou-soundchange', {detail: enabled}));
  }
  window.addEventListener('storage', function (event) {
    if (event.key !== KEY || !event.newValue) return;
    try {
      var before = JSON.parse(event.oldValue), current = JSON.parse(event.newValue);
      if (current && (before || {}).sound !== current.sound) soundChanged(current.sound !== false);
    } catch (_) { /* 손상된 외부 저장으로 소리를 바꾸지 않는다. */ }
  });
  // 다른 창이 그 사이에 적은 기록을 덮지 않도록, 읽고 고치고 쓰는 일을 한 번에 한다.
  function update(change) {
    var data = load(), wasOn = data.sound;
    var result = change(data);
    var next = JSON.stringify(data);
    try {
      if (volatileSave !== null) volatileSave = next;
      else {
        var raw = localStorage.getItem(KEY);
        var broken = raw !== null && !validCampaign(parsed(raw));
        if (broken && !keepUnreadable(KEY, raw, 3)) throw Error('기존 기록 보존'); // 세 칸 (12-16 저장 점검 H5)
        if (raw !== next) localStorage.setItem(KEY, next);
        if (broken) warnStorage('damaged');
      }
    } catch (_) { volatileSave = next; warnStorage('full'); }
    if (wasOn !== data.sound) soundChanged(data.sound);
    return result;
  }
  function slotOf(data, tier) {
    if (![0, 1, 2].includes(tier)) return freshSlot();
    var slot = data.slots[tier];
    if (!isObject(slot)) slot = data.slots[tier] = freshSlot();
    if (!isObject(slot.done)) slot.done = {};
    if (!isObject(slot.note)) slot.note = {};
    return slot;
  }
  function roadOf(slot) {
    var road = slot.road;
    if (!isObject(road)) road = slot.road = { done: {}, note: {}, marks: {} };
    if (!isObject(road.done)) road.done = {};
    if (!isObject(road.note)) road.note = {};
    if (!isObject(road.marks)) road.marks = {};
    return road;
  }
  function tierIndex(value) {
    if ([0, 1, 2].includes(value)) return value;
    var named = TIERS.indexOf(value);
    if (named >= 0) return named;
    var two = ['t1', 't2', 't3'].indexOf(value);
    return two >= 0 ? two : null;
  }

  /* ── 예전 저장 읽기 (고치지 않는다). 이 원정 기록이 생기기 전에 마친 재앙도 마친 것으로 센다. ── */
  function stored(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; }
  }
  // 새 왕궁 기록은 읽은 장과 직접 다녀온 현장을 따로 남긴다.
  // 기존 저장에서만 옛 판정으로 얻던 7~10장 보상을 한 번 보존한다.
  function palaceHistory(tier) {
    var demo = stored('bo_demo_v1'), id = ['t1', 't2', 't3'][tier] || null;
    var history = {read:{}, credit:{}};
    if (!isObject(demo)) return history;
    var active = tierIndex(demo.campaignTier) === null ? demo.tier : demo.campaignTier;
    var kit = active === id ? demo : isObject(demo.tierStash) && demo.tierStash[id];
    if (!isObject(kit) || !isObject(kit.palace)) return history;
    var p = kit.palace, room = kit.passover;
    if (isObject(p.readChapters)) {
      order.forEach(function (key, i) {
        if (p.readChapters[i] === true) history.read[i] = true;
        if (i >= 6 && isObject(p.legacyCredit) && p.legacyCredit[key] === true) history.credit[key] = true;
      });
    } else {
      var left = p.finished === true || (isObject(room) && (room.recorded === true || room.step === 12));
      var through = left ? order.length : Number.isInteger(p.chapter) && p.chapter >= 0 && p.chapter < order.length ? p.chapter : 0;
      order.slice(0, through).forEach(function (key, i) {
        if (i >= 6) history.credit[key] = true;
      });
      // 옛 장 번호만으로 앞 장을 모두 보았다고 단정할 수 없다.
      if (p.finished === true) history.read[9] = true;
    }
    return history;
  }
  function earlier(tier) {
    var found = {}, name = TIERS[tier];
    var river = stored('bo_riverbank_v1');
    if (river && river.tier === name && river.reward) found.blood = true;
    var frogs = stored('onyou.frog-court.v2.' + tier) || stored('onyou.frog-court.v1.' + tier);
    if (frogs && frogs.completed === true) found.frogs = true;
    var dust = stored('onyou.dust-yard.v1.' + tier);
    if (dust && dust.completed === true) found.gnats = true;
    var goshen = stored('bo_goshen_v1');
    if (goshen && goshen.reward && goshen.reward.tier === name) found.flies = true;
    var pasture = stored('onyou.two-pastures.v1.' + tier);
    if (pasture && pasture.completed === true) found.livestock = true;
    var kiln = stored('onyou.kiln-lookout.v1.' + tier);
    if (kiln && kiln.completed === true) found.boils = true;
    Object.assign(found, palaceHistory(tier).credit);
    return found;
  }

  /* ── 첫째 재앙의 둘째 장소, 나일강 부두 ──
   * 강기슭이 보내는 완료(complete('blood'))는 slot.done.blood에 그대로 적힌다. 이것은 '강기슭을 마쳤다'는 뜻이다.
   * 첫째 재앙 전체는 강기슭과 부두를 모두 마쳤을 때 끝난다. 부두의 완료는 부두 화면의 저장(onyou.nile-quay.v1)을 읽는다.
   * 예전 저장이 막히지 않도록, 강기슭을 마친 뒤 둘째 재앙 이후를 하나라도 마쳤으면 (부두가 생기기 전의 길) 첫째 재앙도 마친 것으로 센다.
   * 강기슭을 가지 않은 저장은 예전처럼 첫째 재앙부터 안내한다. */
  var QUAY_NOTE = '나일강 부두에서 강물과 사람들이 판 자리 기록하기';
  function quayDone(tier) {
    var quay = stored('onyou.nile-quay.v1');
    return !!(isObject(quay) && Array.isArray(quay.slots) && isObject(quay.slots[tier]) && quay.slots[tier].completed === true);
  }
  function riverDone(slot, old) { return slot.done.blood === true || old.blood === true; }
  function laterDone(slot, old) {
    return order.slice(1).some(function (id) { return slot.done[id] === true || old[id] === true; });
  }
  function bloodState(t, slot, old) {
    var river = riverDone(slot, old), quay = quayDone(t), done = river && (quay || laterDone(slot, old));
    return { river: river, quay: quay, done: done, stage: done ? 'done' : river ? 'quay' : 'riverbank' };
  }

  // 후반 원정 기록이 생기기 전에 그 나이로 본편을 끝까지 본 구간도 마친 것으로 센다.
  function earlierRoad(tier) {
    var found = {}, demo = stored('bo_demo_v1');
    if (!isObject(demo)) return found;
    var mine = demo.roadTier ? demo.roadTier === ['t1', 't2', 't3'][tier] : demo.tier === ['t1', 't2', 't3'][tier];
    var kept = mine ? demo : isObject(demo.roadStash) && isObject(demo.roadStash[['t1', 't2', 't3'][tier]]) ? demo.roadStash[['t1', 't2', 't3'][tier]] : null;
    if (!kept) return found;
    if (isObject(kept.redSea) && kept.redSea.finished === true) found.sea = true;
    var field = kept.wilderness;
    if (isObject(field) && Array.isArray(field.earned) && Array.isArray(field.stageIds)) {
      var got = function (id) { var i = field.stageIds.indexOf(id); return i >= 0 && field.earned[i] === true; };
      if (['marah', 'elim', 'manna', 'sabbath', 'rock'].every(got)) found.desert = true;
      if (['sinai', 'calf'].every(got)) found.sinai = true;
    }
    var tent = isObject(kept.exodusTrail) ? kept.exodusTrail.tentRecord : null;
    if (isObject(tent)) {
      if (tent.campMark && tent.roadMark && isObject(tent.trip)) found.tent = true;
      if (isObject(tent.trip) && tent.trip.delivered === true) found.tent = found.lab = true;
    }
    return found;
  }
  function crossingKey(tier) { return 'onyou.crossing.campaign.v1.' + tier; }
  function desertKey(tier) { return 'onyou.desert.campaign.v1.' + tier; }

  var lastNote = '';
  var api = {
    warnStorage: warnStorage, keepUnreadable: keepUnreadable, keepBrokenBeforeWrite: keepBrokenBeforeWrite,
    missions: missions,
    ages: AGES, tierLabels:TIER_LABELS, tierFromAge:tierFromAge,
    packed: packed,
    tier: function () { return load().tier; },
    selectedFriend: function () {
      var demo = stored('bo_demo_v1'), tier = load().tier;
      var names = {choeon:'최온', hyu:'휴', onwoo:'온우'};
      if (!demo || !Object.hasOwn(names,demo.char)) return null;
      if (tier !== null && ['t1','t2','t3'][tier] !== demo.tier) return null;
      return {id:demo.char, name:names[demo.char]};
    },
    tierName: function () { var t = load().tier; return t === null ? null : TIERS[t]; },
    sound: function () { return load().sound; },
    palaceHistory: function (tier) { return palaceHistory(tierIndex(tier)); },
    mission: mission,
    index: function (id) { return order.indexOf(id); },
    next: function (id) { return missions[order.indexOf(id) + 1] || null; },
    // 장면에 들어서거나 나이·소리를 바꿀 때 부른다.
    enter: function (id, options) {
      options = options || {};
      var selected = update(function (data) {
        var tier = tierIndex(options.tier);
        if (tier !== null) data.tier = tier;
        if (typeof options.sound === 'boolean') data.sound = options.sound;
        if (data.tier !== null && mission(id)) slotOf(data, data.tier).at = id;
        return data.tier;
      });
      // 전체 음량 단추로 명시적으로 바꿨을 때만 구판의 장면 설정에도 반영한다.
      // 장면 진입과 나이 변경만으로는 음악을 다시 켜지 않는다.
      if (id === null && typeof options.sound === 'boolean') {
        try { localStorage.setItem('bo_scene_music_v1', options.sound ? 'on' : 'off'); }
        catch (_) { /* 저장소가 막힌 경우 위 update가 세션 안에서만 유지한다. */ }
      }
      return selected;
    },
    // 지금 찾고 있는 것을 한 줄로 남긴다. 다음 날 이어 할 때 원정 화면이 이 줄을 보여 준다.
    note: function (id, text, tier) {
      if (!mission(id)) return;
      // 장면은 화면을 고칠 때마다 이 줄을 부른다. 같은 글이면 저장소를 다시 쓰지 않는다.
      var stamp = id + '|' + tier + '|' + (text || '');
      if (stamp === lastNote) return;
      lastNote = stamp;
      update(function (data) {
        var t = tierIndex(tier); if (t === null) t = data.tier;
        if (t === null) return;
        var slot = slotOf(data, t);
        // 이미 마친 재앙을 다시 보는 중이면 적지 않는다. 다음에 할 재앙의 줄만 남는다.
        // 첫째 재앙의 slot.done.blood는 강기슭만 뜻한다. 부두를 하는 동안의 줄은 api.quay.note가 적는다.
        if (id === 'blood' && slot.done.blood === true && bloodState(t, slot, earlier(t)).stage === 'quay') return;
        if (text && slot.done[id] !== true) slot.note[id] = String(text).slice(0, 80); else delete slot.note[id];
      });
    },
    // 보상 기록은 재앙마다 한 칸뿐이다. 몇 번을 불러도 조각 하나, 도감 하나로 남는다.
    complete: function (id, tier) {
      if (!mission(id)) return false;
      return update(function (data) {
        var t = tierIndex(tier); if (t === null) t = data.tier;
        if (t === null) return false;
        var slot = slotOf(data, t), first = slot.done[id] !== true;
        slot.done[id] = true;
        delete slot.note[id]; lastNote = '';
        var following = missions[order.indexOf(id) + 1];
        if (id === 'blood' && !bloodState(t, slot, earlier(t)).done) following = null;
        if (slot.at === id || !slot.at) slot.at = following ? following.id : id;
        return first;
      });
    },
    depart: function (tier) {
      update(function (data) {
        var t = tierIndex(tier); if (t === null) t = data.tier;
        if (t !== null) slotOf(data, t).departed = true;
      });
    },
    // 한 나이의 원정 상태: 마친 재앙, 다음에 할 재앙, 하던 일.
    status: function (tier) {
      var data = load();
      var t = tierIndex(tier); if (t === null) t = data.tier;
      var slot = t === null ? freshSlot() : slotOf(data, t);
      var old = t === null ? {} : earlier(t);
      var done = {};
      order.forEach(function (id) { if (slot.done[id] === true || old[id] === true) done[id] = true; });
      var blood = t === null ? { river: false, quay: false, done: false, stage: 'riverbank' } : bloodState(t, slot, old);
      if (blood.done) done.blood = true; else delete done.blood;
      var current = null;
      for (var i = 0; i < missions.length; i++) if (!done[missions[i].id]) { current = missions[i]; break; }
      var count = Object.keys(done).length;
      var note = current ? slot.note[current.id] || '' : '';
      if (current && current.id === 'blood' && blood.stage === 'quay' && !note) note = QUAY_NOTE;
      var read = palaceHistory(t).read;
      return { palaceChapters: read, palaceRead: Object.keys(read).length,
        tier: t, done: done, count: count, parts: count, entries: count, current: current,
        note: note, started: count > 0 || !!slot.at || blood.river, at: slot.at || null,
        finished: !current, departed: slot.departed === true, firstStage: blood.stage };
    },
    /* ── 후반 원정 ── */
    legs: legs,
    young: young,
    // 화면에 보여 줄 구간 목록 (나이에 맞춘 이름).
    legsFor: function (tier) { return legs.map(function (l) { return shown(l, tier); }); },
    leg: leg,
    roadEnter: function (id) {
      if (!leg(id)) return;
      update(function (data) { if (data.tier !== null) roadOf(slotOf(data, data.tier)).at = id; });
    },
    roadNote: function (id, text, tier) {
      if (!leg(id)) return;
      var stamp = 'road|' + id + '|' + tier + '|' + (text || '');
      if (stamp === lastNote) return;
      lastNote = stamp;
      update(function (data) {
        var t = tierIndex(tier); if (t === null) t = data.tier;
        if (t === null) return;
        var road = roadOf(slotOf(data, t));
        if (text && road.done[id] !== true) road.note[id] = String(text).slice(0, 80); else delete road.note[id];
      });
    },
    // 구간 기록도 구간마다 한 칸뿐이다. 다시 보거나 두 번 눌러도 여정 기록은 한 장으로 남는다.
    roadComplete: function (id, tier) {
      if (!leg(id)) return false;
      return update(function (data) {
        var t = tierIndex(tier); if (t === null) t = data.tier;
        if (t === null) return false;
        var road = roadOf(slotOf(data, t)), first = road.done[id] !== true;
        road.done[id] = true;
        delete road.note[id]; lastNote = '';
        return first;
      });
    },
    // 세 친구가 고른 길처럼 다음 구간으로 가져갈 사실 한 줄. 이미 적힌 줄은 처음 것을 지킨다.
    roadMark: function (name, value, tier) {
      return update(function (data) {
        var t = tierIndex(tier); if (t === null) t = data.tier;
        if (t === null) return null;
        var marks = roadOf(slotOf(data, t)).marks;
        if (marks[name] === undefined && value !== undefined) marks[name] = value;
        return marks[name];
      });
    },
    roadStatus: function (tier) {
      var data = load();
      var t = tierIndex(tier); if (t === null) t = data.tier;
      var slot = t === null ? freshSlot() : slotOf(data, t), road = roadOf(slot);
      var first = api.status(t), old = t === null ? {} : earlierRoad(t);
      var done = {};
      legOrder.forEach(function (id) { if (road.done[id] === true || old[id] === true) done[id] = true; });
      var current = null;
      for (var i = 0; i < legs.length; i++) if (!done[legs[i].id]) { current = shown(legs[i], t); break; }
      var count = Object.keys(done).length;
      return { tier: t, open: first.finished && first.departed, done: done, count: count, current: current,
        note: current ? plainNote(road.note[current.id] || '', t) : '', started: count > 0 || !!road.at || Object.keys(road.note).length > 0,
        finished: !current, marks: road.marks };
    },
    // 물벽 사이의 길(1인칭)은 다른 화면에 있다. 나이마다 저장 칸을 따로 둔다.
    crossingKey: crossingKey,
    crossingUrl: function () { var link = new URL(pages.expedition, base); link.hash = 'crossing-campaign'; return link.href; },
    // 직접 달려 건너는 1분 구간 (web/red-sea). 기존 바닷길의 저장과 진도는 건드리지 않는다.
    seaRunUrl: function () { return new URL(pages.redSea, base).href; },
    seaWalk: function (tier) {
      var t = tierIndex(tier); if (t === null) t = load().tier;
      var c = t === null ? null : stored(crossingKey(t));
      if (!isObject(c) || c.v !== 1) return null;
      return { started: c.started === true, ended: c.ended === true, left: Math.max(0, Math.ceil(128 - (Number(c.z) || 0))),
        route: c.route === 'shelf' || c.route === 'open' ? c.route : '', light: c.light === true, traveler: c.traveler === true,
        back: Math.max(0, Math.round(Number(c.back) || 0)), slips: Math.max(0, Math.round(Number(c.slips) || 0)) };
    },
    // 『탐험대 이야기』 세 친구가 바다 가운데서 어떻게 걸었는지. 본문의 사건을 바꾸지 않는다.
    seaLines: function (trip, tier) {
      if (!isObject(trip)) return [];
      var easy = young(tier);
      var lines = [trip.route === 'shelf'
        ? '갈림길에서 왼쪽 바위 그늘길을 골랐다. ' + (easy ? '멀리 도는 길이었지만' : '돌아가는 길이었지만') + ' 바위가 옆바람을 막아 주었다.'
        : '갈림길에서 오른쪽 트인 모랫길을 골랐다. 곧은 길이었지만 옆바람을 그대로 맞았다.'];
      lines.push(trip.back > 0 ? '옆바람에 보따리가 굴러가 ' + trip.back + (easy ? ' m를 되돌아가 다시 걸었다.' : ' m를 되짚어 걸었다.')
        : '옆바람이 올 때마다 몸을 낮추거나 바위 뒤에 서서, ' + (easy ? '한 번도 되돌아가지 않았다.' : '되짚은 걸음이 없었다.'));
      if (trip.light) lines.push('등불을 든 동료의 불빛에 답했다.');
      if (trip.traveler) lines.push('멈춰 선 나그네의 짐을 함께 들었다.');
      return lines;
    },
    desertKey: desertKey,
    desertUrl: function () { var link = new URL(pages.expedition, base); link.hash = 'desert-campaign'; return link.href; },
    desertWalk: function (tier) {
      var t = tierIndex(tier); if (t === null) t = load().tier;
      var g = t === null ? null : stored(desertKey(t));
      if (!isObject(g) || g.v !== 1 || !isObject(g.s)) return null;
      return { started: (Number(g.s.turn) || 0) > 0, arrived: g.s.wrap !== undefined, water: Math.max(0, Number(g.s.water) || 0),
        waits: Math.max(0, Number(g.s.waits) || 0), turns: Number(g.s.turn) || 0 };
    },
    // 『탐험대 이야기』 세 친구가 수르 광야를 어떻게 걸었는지. 백성의 길과 본문의 사건은 바꾸지 않는다.
    desertLines: function (walk) {
      if (!isObject(walk)) return [];
      var left = walk.water > 0 ? '남은 물은 ' + walk.water + '모금이었다.' : '물은 한 모금도 남지 않았다.';
      // 이전 저장의 turns에는 제자리에서 기다린 횟수도 들어 있다. waits가 없으면 모두 걸음이다.
      var waits = Number.isSafeInteger(walk.waits) && walk.waits > 0 ? walk.waits : 0;
      var steps = Number.isSafeInteger(walk.turns) && walk.turns >= waits ? (walk.turns - waits) + '걸음 만에 닿았고, ' : '';
      var lines = [(walk.shared ? '차양에서 최온과 짐 속의 물을 나눴다. ' : '') + (waits > 0
        ? '바위 그늘이 옮겨 오기를 ' + waits + '번 기다렸다. '
        : '그늘을 기다리지 않고 볕길로 곧장 걸었다. ') + steps + left];
      lines.push(walk.tired ? '마라에 닿았을 때 세 친구는 지쳐서, 진영 끝 그늘막에서 먼저 쉬어야 했다.'
        : '마라에 닿았을 때 세 친구는 기운이 남아, 물가 가까이에 자리를 잡았다.');
      return lines;
    },
    url: function (id, options) {
      var m = mission(id); if (!m) return null;
      options = options || {};
      var data = load();
      var tier = tierIndex(options.tier); if (tier === null) tier = data.tier;
      var sound = typeof options.sound === 'boolean' ? options.sound : data.sound;
      // 강기슭을 마쳤고 부두가 남았으면, 첫째 재앙과 둘째 재앙으로 가는 길은 모두 부두로 간다.
      if ((id === 'blood' || id === 'frogs') && tier !== null && api.status(tier).firstStage === 'quay') return api.quay.url({ tier: tier, sound: sound });
      var link = new URL(pages[m.page], base);
      if (m.id === 'blood') link.searchParams.set('mission', 'riverbank');
      if (m.page === 'kiln') {
        link.hash = tier === null ? '' : 'age=' + tier + '&sound=' + (sound ? '1' : '0');
        return link.href;
      }
      if (m.page !== 'home') {
        if (tier !== null) link.searchParams.set('tier', TIERS[tier]);
        link.searchParams.set('sound', sound ? 'on' : 'off');
      }
      if (m.hash) link.hash = m.hash;
      return link.href;
    },
    home: function (hash) { var link = new URL(pages.home, base); link.hash = hash || 'campaign'; return link.href; },
    go: function (id, options) {
      var link = api.url(id, options);
      if (!link) return false;
      if (id === 'frogs' && /#quay$/.test(link)) id = 'blood';
      api.enter(id, options);
      location.assign(link);
      return true;
    },
    label: function (id) { var m = mission(id); return m ? m.ordinal + ' 재앙 · ' + m.title : ''; },
    // 첫째 재앙의 부두. 부두 화면이 부른다.
    quay: {
      note: QUAY_NOTE,
      // 강기슭을 마치고 부두가 남은 나이인가.
      pending: function (tier) { var t = tierIndex(tier); if (t === null) t = load().tier; return t !== null && api.status(t).firstStage === 'quay'; },
      url: function (options) {
        options = options || {};
        var data = load();
        var tier = tierIndex(options.tier); if (tier === null) tier = data.tier;
        var sound = typeof options.sound === 'boolean' ? options.sound : data.sound;
        var link = new URL(pages.quay, base);
        if (tier !== null) link.searchParams.set('tier', TIERS[tier]);
        link.searchParams.set('sound', sound ? 'on' : 'off');
        link.hash = 'quay';
        return link.href;
      },
      // 부두에서 하던 일 한 줄. 강기슭을 마치기 전이거나 첫째 재앙을 다 마쳤으면 적지 않는다.
      progress: function (text, tier) {
        var stamp = 'quay|' + tier + '|' + (text || '');
        if (stamp === lastNote) return;
        lastNote = stamp;
        update(function (data) {
          var t = tierIndex(tier); if (t === null) t = data.tier;
          if (t === null) return;
          var slot = slotOf(data, t), blood = bloodState(t, slot, earlier(t));
          if (blood.stage !== 'quay') return;
          if (text) slot.note.blood = String(text).slice(0, 80); else delete slot.note.blood;
        });
      },
      // 부두를 마친 순간. 첫째 재앙이 끝났으면 다음 할 곳을 둘째 재앙으로 옮긴다.
      finish: function (tier) {
        return update(function (data) {
          var t = tierIndex(tier); if (t === null) t = data.tier;
          if (t === null) return false;
          var slot = slotOf(data, t), blood = bloodState(t, slot, earlier(t));
          if (!blood.done) return false;
          delete slot.note.blood; lastNote = '';
          if (slot.at === 'blood' || !slot.at) slot.at = 'frogs';
          return true;
        });
      }
    },
    reset: function (tier) {
      update(function (data) { var t = tierIndex(tier); if (t !== null) delete data.slots[t]; });
    }
  };
  window.OnyouCampaign = api;
})();
