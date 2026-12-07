/* 열 재앙 원정의 길 잇기. 강기슭·부두·고센·작업장·왕궁, 다섯 입구가 한 줄로 이어지게 한다.
 * 장면의 저장은 각 장면이 그대로 맡는다. 여기에는 나이, 소리, 마친 재앙, 하던 일 한 줄만 적는다.
 * 재앙과 유월절은 아이의 조작과 상관없이 본문대로 일어난다. 이 기록은 세 친구가 어디까지 따라갔는지만 적는다.
 */
(function () {
  'use strict';
  var KEY = 'onyou.campaign.v1';
  var script = document.currentScript;
  var packed = !(script && script.src);
  // 원본 웹은 web/ 폴더가 기준이고, 한 파일 묶음(dist)은 같은 폴더에 나란히 놓인다.
  var base = packed ? new URL('./', location.href) : new URL('../', script.src);
  var pages = packed
    ? { home: 'preview.html', goshen: 'goshen.html', quay: 'river-quay.html', kiln: 'kiln-lookout.html' }
    : { home: 'index.html', goshen: 'goshen/index.html', quay: 'river-quay.html', kiln: 'kiln-lookout.html' };
  var TIERS = ['young', 'middle', 'older'];
  var AGES = ['8~10세', '11~14세', '15~17세'];
  var missions = [
    { id: 'blood', ordinal: '첫째', title: '강물과 강기슭', ref: '출 7:14–25', page: 'goshen', intro: '피로 변한 강물과 사람들이 판 강기슭을 살펴요.' },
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

  function freshSlot() { return { done: {}, note: {}, at: null, departed: false }; }
  function fresh() { return { v: 1, tier: null, sound: true, slots: {} }; }
  function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function load() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (_) { /* 저장을 쓸 수 없는 탭 */ }
    if (!isObject(data) || data.v !== 1 || !isObject(data.slots)) data = fresh();
    if (![0, 1, 2].includes(data.tier)) data.tier = null;
    data.sound = data.sound !== false;
    return data;
  }
  // 다른 창이 그 사이에 적은 기록을 덮지 않도록, 읽고 고치고 쓰는 일을 한 번에 한다.
  function update(change) {
    var data = load();
    var result = change(data);
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) { /* 이 창에서는 계속 진행한다 */ }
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
    // 일곱째~열째 재앙은 예전에 왕궁 이야기로 읽었다. 그 나이로 그 장을 지나갔으면 마친 것으로 센다.
    var demo = stored('bo_demo_v1');
    if (isObject(demo) && demo.tier === ['t1', 't2', 't3'][tier] && isObject(demo.palace)) {
      var chapter = demo.palace.chapter, room = demo.passover;
      var left = demo.palace.finished === true || (isObject(room) && (room.recorded === true || room.step === 12));
      if (left || chapter > 6) found.hail = true;
      if (left || chapter > 7) found.locusts = true;
      if (left || chapter > 8) found.darkness = true;
      if (left) found.passover = true;
    }
    return found;
  }

  var lastNote = '';
  var api = {
    missions: missions,
    ages: AGES,
    packed: packed,
    tier: function () { return load().tier; },
    tierName: function () { var t = load().tier; return t === null ? null : TIERS[t]; },
    sound: function () { return load().sound; },
    mission: mission,
    index: function (id) { return order.indexOf(id); },
    next: function (id) { return missions[order.indexOf(id) + 1] || null; },
    // 장면에 들어서거나 나이·소리를 바꿀 때 부른다.
    enter: function (id, options) {
      options = options || {};
      return update(function (data) {
        var tier = tierIndex(options.tier);
        if (tier !== null) data.tier = tier;
        if (typeof options.sound === 'boolean') data.sound = options.sound;
        if (data.tier !== null && mission(id)) slotOf(data, data.tier).at = id;
        return data.tier;
      });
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
      var current = null;
      for (var i = 0; i < missions.length; i++) if (!done[missions[i].id]) { current = missions[i]; break; }
      var count = Object.keys(done).length;
      return { tier: t, done: done, count: count, parts: count, entries: count, current: current,
        note: current ? slot.note[current.id] || '' : '', started: count > 0 || !!slot.at, at: slot.at || null,
        finished: !current, departed: slot.departed === true };
    },
    url: function (id, options) {
      var m = mission(id); if (!m) return null;
      options = options || {};
      var data = load();
      var tier = tierIndex(options.tier); if (tier === null) tier = data.tier;
      var sound = typeof options.sound === 'boolean' ? options.sound : data.sound;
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
      api.enter(id, options);
      location.assign(link);
      return true;
    },
    label: function (id) { var m = mission(id); return m ? m.ordinal + ' 재앙 · ' + m.title : ''; },
    reset: function (tier) {
      update(function (data) { var t = tierIndex(tier); if (t !== null) delete data.slots[t]; });
    }
  };
  window.OnyouCampaign = api;
})();
