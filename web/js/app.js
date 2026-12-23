/* 2D 시범판의 시작 화면, 시간표, 일지와 안내.
 * 데이터: content.js / 그림: art.js(tools/build.js가 만든다) / 작은 아이콘: icons.js
 * 원칙(docs/00_공통규칙서.md): 틀렸다는 표현을 쓰지 않는다. 모르면 성경책을 펴게 한다.
 */
(function () {
  'use strict';
  var app = BO.app2d, C = BO.content;
  var el = app.el, add = app.add, tx = app.tx, pic = app.pic, icon = app.icon;
  var show = app.show, tierInfo = app.tierInfo, warp = app.warp, save = app.save, fresh = app.fresh;
  var cardNode = app.cardNode;

  /* ════════════ 처음 화면 ════════════ */
  function markScene(hash) {
    try { history.replaceState(null, '', hash); } catch (_) { /* 주소를 쓸 수 없는 환경 */ }
  }
  function entrance() {
    markScene('#home');
    if (app.state.char && app.state.tier) renderHub(); else renderTitle();
  }
  app.openExodusTrail = function () {
    markScene('#exodus'); app.exodusTrail.open(entrance);
  };
  function openField(mountain,showShelf,entry) {
    markScene(mountain?'#sinai':'#wilderness');
    app.wilderness.open(entrance, function () {
      markScene('#exodus'); app.exodusTrail.open(entrance, false, true, mountain);
    }, showShelf === true, mountain,entry);
  }
  app.openWilderness = function (showShelf) { openField(false,showShelf); };
  app.openSinai = function () { openField(true,false); };
  app.openRedSea = function (coastEntry) {
    const revisit = coastEntry === true && app.state.redSea?.chapter > 0;
    const entry = coastEntry === 'walk' ? 1 : coastEntry === 'drum' ? 2 : 0;
    const sideTrip = Boolean(entry && app.state.redSea);
    if (!revisit && !sideTrip) markScene('#redsea');
    app.redSea.open(entrance, function () {
      markScene('#exodus'); app.exodusTrail.open(entrance, true);
    }, {coastEntry:coastEntry === true,revisit,entry,sideTrip});
  };
  function openPassoverFromHub() {
    if (!location.hash) { app.passover.open(renderHub); return; }
    markScene('#passover'); app.passover.open(entrance, '탐험 입구');
  }
  app.openPassoverRoom = function (independent) {
    const saved=app.state.passover;
    const revisit=saved && ((independent === true && saved.step<9) || saved.step===12);
    markScene(revisit?'#passover-room':'#passover');
    app.passover.open(entrance, '탐험 입구', false, true, revisit);
  };
  app.openPillars = function () {
    markScene('#pillar');
    if (app.state.char && app.state.tier) depart('EX-09'); else renderSetup();
  };
  function openPalace(from,entryChapter) {
    if (location.hash === '#passover-room') { from = 'roomVisit'; markScene('#palace'); }
    else if (location.hash === '#passover') { from = 'room'; markScene('#palace'); }
    else if (entryChapter===undefined && ['#home','#pillar','#horeb','#palace-first','#palace-frogs','#palace-dust','#palace-flies','#palace-cattle','#palace-kiln','#palace-hail','#palace-locust','#palace-darkness','#palace-midnight'].includes(location.hash)) markScene('#palace');
    app.palace.open(from, function () {
      if (from === 'campaign' && campaign) renderCampaign();
      else if (from === 'room') { markScene('#passover'); app.passover.open(entrance, '탐험 입구'); }
      else if (from === 'roomVisit') app.openPassoverRoom(true);
      else if (from === 'passover') openPassoverFromHub();
      else if (['#palace','#palace-first','#palace-frogs','#palace-dust','#palace-flies','#palace-cattle','#palace-kiln','#palace-hail','#palace-locust','#palace-darkness','#palace-midnight'].includes(location.hash)) entrance();
      else if (app.state.char && app.state.tier) renderHub();
      else renderTitle();
    }, entryChapter);
  }
  app.openPalace = openPalace;
  app.openNile = function () {
    markScene('#nile');
    app.nile.open(function () {
      markScene('#palace');
      openPalace(app.palace.resuming() ? app.state.palace.from : 'hub');
    });
  };
  function continueJourney() {
    if (app.palace.resuming()) { openPalace(app.state.palace.from); return; }
    if (app.passover.resuming()) { app.passover.open(renderHub); return; }
    var journey = app.savedJourney();
    if (journey) runScene(journey.id, journey);
    else renderHub();
  }
  function openGoshenSite(river) {
    var source = Array.from(document.scripts).some(function (script) { return script.src.endsWith('/js/app.js'); });
    var link = new URL(source ? 'goshen/index.html' : 'goshen.html', location.href);
    if (river) link.searchParams.set('mission', 'riverbank');
    if (campaign) {
      var age = app.state.tier ? C.tiers.findIndex(function (t) { return t.id === app.state.tier; }) : campaign.tier();
      if (age !== null) link.searchParams.set('tier', ['young','middle','older'][age]);
      if (!campaign.sound()) link.searchParams.set('sound', 'off');
    }
    location.assign(link.href);
  }
  app.openGoshen = function () { openGoshenSite(false); };
  app.openRiverbank = function () { openGoshenSite(true); };
  function riverbankLink() {
    return el('button',{class:'btn wide',on:{click:app.openRiverbank}},'첫째 재앙 · 강물과 강기슭 탐사');
  }
  function field3DLink(longTrip) {
    const source = Array.from(document.scripts).some(script => script.src.endsWith('/js/app.js'));
    const path = source ? '../web3d/index.html' : 'preview3d.html';
    const route = longTrip ? '?from=home' : '?mission=prologue';
    const title = longTrip ? '3D 체험판 · 요단강과 호렙 탐험' : '프롤로그 · 휴와 호렙 첫 탐사';
    return el('button', {class:'btn wide', on:{click:() => location.assign(path + route)}}, title);
  }
  function goshenLink() {
    return el('button', {class:'btn wide', on:{click:app.openGoshen}}, '휴와 담길 탐사 · 넷째 재앙');
  }
  function openExpedition() { location.assign('expedition.html'); }
  /* 최종판 P1-3 (GPT 최종 품질 검증, 12-17): 시간표 첫 화면에서 3D 고센 마을을 바로 찾게 한다.
     '출애굽기 원정' 단추는 지도 맨 아래(390×844에서 y=1800)에 있고 표지가 물벽 장면이라, 고센을 찾던 아이가 다른 장에 들어갔다.
     원정 지도의 '#road-goshen' 입구를 그대로 쓴다: 새 원정은 마을부터, 수레를 밀던 원정은 그 수레에서,
     다음 현장으로 간 원정은 그 현장에서 이어 간다 (road.js가 원정 기록을 읽어 정한다). 원정 기록과 마을 기록은 여기서 읽기만 한다. */
  function goshenVillageButton() {
    var road = null, village = null;
    try { road = JSON.parse(localStorage.getItem('onyou.exodus.road.v1')); } catch (e) { road = null; }
    try { village = JSON.parse(localStorage.getItem('onyou.goshen-village.v1')); } catch (e) { village = null; }
    var known = !!road && typeof road === 'object' && road.v === 1;
    var at = known ? Number(road.i) : 0, site = known && road.s && typeof road.s === 'object' ? road.s : {};
    var places = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째'];
    // 첫 현장에서 수레를 밀었거나 마을에서 수첩 모형을 편 뒤에는 원정 지도가 3D 마을 대신 2D 수레(수첩 모형)부터 연다
    // (road.js의 villageFirst와 같은 조건). 그때는 '3D … 걸어 보기' 대신 이어 하기라고 쓴다 (12-17 문구 별도 검증).
    var started = (known && (!!site.turn || !!site.delivered || (Array.isArray(road.entries) && road.entries.length > 0)))
      || (!!village && typeof village === 'object' && ['puzzle', 'return', 'done'].indexOf(village.step) >= 0);
    var label = known && road.finished === true ? ['일곱 현장 · 길 끝의 기록 보기']
      : known && at > 0 ? ['일곱 현장 이어 하기' + (at === Math.floor(at) && places[at] ? ' · ' + places[at] + ' 현장' : '')]
      : started ? ['고센 마을 이어 하기']
      : [el('span', { class: 'hub-goshen-tag', text: '3D' }), ' 고센 마을 걸어 보기'];
    return el('button', { class: 'btn wide hub-goshen', id: 'hub-goshen',
      on: { click: function () { location.assign('expedition.html#road-goshen'); } } }, label);
  }

  /* ════════════ 열 재앙 원정 (첫째 재앙부터 유월절의 출발까지 한 줄로) ════════════ */
  var campaign = window.OnyouCampaign;
  var campaignChapters = { hail: 6, locusts: 7, darkness: 8, passover: 9 };
  // 일지·카드는 기기 공통이다. 읽던 곳과 진행 중인 장비만 나이별로 바꿔 끼운다.
  // 이전 판이 왕궁에 따로 남긴 campaignTier가 있으면 그 나이의 장비로 보관한다.
  function switchTier(tier, character) {
    var state = app.state, before = state.tier;
    var kit = C.tiers.some(function (t) { return t.id === state.campaignTier; }) ? state.campaignTier : before;
    function swap(keys, held) {
      if (!held || held === tier) return;
      if (!state.tierStash || typeof state.tierStash !== 'object' || Array.isArray(state.tierStash)) state.tierStash = {};
      var stash = state.tierStash;
      function slot(t) {
        if (!stash[t] || typeof stash[t] !== 'object' || Array.isArray(stash[t])) stash[t] = {};
        return stash[t];
      }
      var previous = slot(held), mine = slot(tier);
      keys.forEach(function (key) {
        if (Object.hasOwn(state, key)) previous[key] = state[key];
        delete state[key];
        if (Object.hasOwn(mine, key)) { state[key] = mine[key]; delete mine[key]; }
      });
    }
    swap(['journey', 'pausedJourneys'], before);
    swap(['palace', 'passover'], kit);
    state.tier = tier; state.char = character;
    if (kit && (kit !== tier || state.campaignTier)) state.campaignTier = tier;
    if (before && before !== tier) adoptRoadTier(before);
    else save();
  }
  function adoptCampaignTier() {
    var index = campaign ? campaign.tier() : null;
    if (index === null) return;
    var tier = C.tiers[index];
    switchTier(tier.id, app.state.char || tier.char);
  }
  function keepOneTravelerKit() {
    app.state.campaignTier = app.state.tier;
    save();
  }
  function passoverRoomSeen() {
    var room = app.state.passover && app.state.passover.tourRoom;
    return !!(room && room.roomDone === true);
  }
  // 열째 재앙의 원정 순서: 해 질 무렵 준비한 집 → 그 밤과 바로의 부름, 짐 꾸리기 → 탐험 기록 → 백성을 뒤따라 출발.
  function openTourRoom(phase) {
    markScene('#palace-midnight');
    if (phase === 'room') campaign.note('passover', '유월절을 준비한 집에서 세 가지 단서 찾기');
    app.passover.open(renderCampaign, '원정 화면', false, false, false, {
      phase: phase,
      onNight: function () { openPalace('campaign', campaignChapters.passover); },
      onDepart: function () { campaign.depart(); renderCampaign(); }
    });
  }
  function startMission(id) {
    // 예전 판의 2D 단계는 현장 출발을 확정할 때에만 원정에 이어 준다.
    if (campaign.tier() === null && app.state.tier) campaign.enter(null, { tier: app.state.tier });
    if (Object.prototype.hasOwnProperty.call(campaignChapters, id)) {
      campaign.enter(id); adoptCampaignTier(); keepOneTravelerKit();
      markScene('#' + campaign.mission(id).hash);
      if (id === 'passover' && !campaign.status().done.passover && !passoverRoomSeen()) openTourRoom('room');
      else openPalace('campaign', campaignChapters[id]);
    } else campaign.go(id);
  }
  /* ── 후반 원정 (홍해에서 연구실까지) ── */
  // 홍해·광야·수첩의 저장은 기기에 한 칸뿐이다. 나이가 바뀌면 그 나이의 칸으로 바꿔 끼우고, 앞 나이의 것은 따로 간직한다.
  var ROAD_KEYS = ['redSea', 'wilderness', 'exodusTrail'];
  function adoptRoadTier(before) {
    var tier = app.state.tier; if (!tier) return;
    var held = app.state.roadTier || before || tier;
    if (held !== tier) {
      var stash = app.state.roadStash || (app.state.roadStash = {});
      stash[held] = {};
      ROAD_KEYS.forEach(function (key) { if (app.state[key] !== undefined) stash[held][key] = app.state[key]; delete app.state[key]; });
      var mine = stash[tier];
      if (mine) { ROAD_KEYS.forEach(function (key) { if (mine[key] !== undefined) app.state[key] = mine[key]; }); delete stash[tier]; }
    }
    app.state.roadTier = tier;
    save();
  }
  function roadRewardText() {
    return '후반 원정 · 여정 기록 ' + campaign.roadStatus().count + '/' + campaign.legs.length;
  }
  function seaTour() {
    return {
      walk: function () { return campaign.seaWalk(); },
      enter: function () { campaign.roadNote('sea', '물벽 사이의 길 걷기'); location.assign(campaign.crossingUrl()); },
      // 건너편에 처음 닿았을 때 세 친구가 걸은 길을 원정 기록에 한 줄 남긴다.
      arrive: function (walk) {
        if (walk && walk.ended) campaign.roadMark('sea', { route: walk.route, light: walk.light, traveler: walk.traveler, back: walk.back, slips: walk.slips });
        return campaign.roadStatus().marks.sea || null;
      },
      trip: function () { return campaign.roadStatus().marks.sea || null; },
      lines: campaign.seaLines,
      note: function (text) { campaign.roadNote('sea', text); },
      finish: function () { return campaign.roadComplete('sea'); },
      progress: roadRewardText,
      next: function () { startLeg('desert'); }
    };
  }
  function desertTour() {
    return {
      effort: campaign.roadStatus().marks.desert || null,
      lines: campaign.desertLines,
      note: function (text) { campaign.roadNote('desert', text); },
      mark: function (name, value) { return campaign.roadMark(name, value); },
      finish: function () { return campaign.roadComplete('desert'); },
      progress: roadRewardText,
      next: function () { startLeg('sinai'); }
    };
  }
  function sinaiTour() {
    return {
      effort: null,
      note: function (text) { campaign.roadNote('sinai', text); },
      next: function () { renderSinaiReward(campaign.roadComplete('sinai')); }
    };
  }
  // 성막과 귀환은 같은 화면(성막의 마지막 장)에서 이어진다. auto: 귀환 구간으로 들어오면 조립 화면을 바로 연다.
  function endTour(auto) {
    return {
      auto: auto,
      note: function (leg, text) { campaign.roadNote(leg, text); },
      tentDone: function () { return campaign.roadComplete('tent'); },
      // 최현 박사에게 건넨 사진을 원정 기록(수첩)에 남긴다.
      delivered: function (photo) {
        campaign.roadMark('photo', { scene: photo.scene, xy: [photo.xy[0], photo.xy[1]] });
        return campaign.roadComplete('lab');
      },
      progress: roadRewardText,
      end: renderRoadEnd
    };
  }
  function photoFigure(photo, caption, id) {
    var print = photo && BO.returnVoyage.print(photo);
    return print ? el('figure', { class: 'campaign-photo', id: id || null, 'data-scene': photo.scene, 'data-xy': photo.xy.join(',') },
      print, el('figcaption', { text: caption })) : null;
  }
  // 시내산을 마친 뒤: 직접 찍은 사진을 보여 주고 성막으로 간다.
  function renderSinaiReward(first) {
    markScene('#campaign');
    var voyage = BO.returnVoyage, photos = voyage.ownPhotos();
    var chosen = voyage.pinnedIndex(photos);
    var canPick = photos.length > 1 && !voyage.roadBook().trip?.arrived;
    var note = el('p', {class:'campaign-pin-note', role:'status'});
    var list = el('div', {class:'campaign-prints', role:'group', 'aria-label':'시내산 사진', style:'--prints:'+photos.length});
    function mark(saved) {
      list.querySelectorAll('button').forEach(function (button,i) {
        button.setAttribute('aria-pressed',String(chosen===i));
      });
      note.textContent = chosen<0 ? '사진을 눌러 연구실에 가져갈 한 장을 미리 골라요. 나중에 골라도 돼요.' :
        '‘'+photos[chosen].label+'’ 사진을 챙겼어요. '+(saved===false?'이번 화면에서만 기억해요.':'다른 사진으로 바꿔도 돼요.');
    }
    photos.forEach(function (photo,i) {
      if (!canPick) { list.append(photoFigure(photo,photo.label)); return; }
      var pick = el('button', {type:'button',class:'campaign-photo campaign-pin',
        'aria-label':photo.label+' 사진 챙기기',on:{click:function () {
          chosen = chosen===i ? -1 : i;
          mark(voyage.pinPhoto(photos[chosen]));
        }}},voyage.print(photo),el('span',{text:photo.label}));
      list.append(pick);
    });
    if (canPick) mark();
    else note.textContent = photos.length?'세 친구가 시내산에서 찍은 사진이에요.':'성막에서 구름과 행렬을 살펴봐요.';
    show(settle(el('div', { class: 'screen sky hub campaign' },
      el('div', { class: 'hub-body pad campaign-card', id: 'road-sinai-card' },
        el('p', { class: 'campaign-eyebrow', text: '후반 원정 · 시내산' }),
        el('h2', { tabindex: '-1', text: '시내산에서 찍은 사진' }),
        list,
        el('div', {class:'campaign-pin-message'}, el('small', {class:'campaign-eyebrow', text:'『탐험대 이야기』'}),note),
        el('p', { class: 'hub-note', id: 'road-reward', 'data-first': String(first),
          text: (first ? '여정 기록 한 장을 얻었어요. ' : '이 구간의 여정 기록은 이미 받았어요. ') + roadRewardText() }),
        el('button', { class: 'btn wide', id: 'road-next', on: { click: function () { startLeg('tent'); } } }, '성막에서 구름 살펴보기'),
        el('button', { class: 'btn plain wide', on: { click: renderCampaign } }, '원정 화면으로')))));
  }
  // 연구실에 건넨 사진. 원정 기록(수첩)에 남은 것을 먼저 읽고, 없으면 그 나이의 귀환 기록에서 읽는다.
  function roadEndPhoto(road) {
    var tier = C.tiers[road.tier]?.id || app.state.tier;
    var trip = BO.returnVoyage.roadBook(tier).trip;
    return road.marks.photo || (trip && trip.delivered ? trip.photo : null);
  }
  // 원정을 마친 뒤 원정 화면 (GPT 최종 품질 검증 P2-5): 다시 열면 건넨 사진을 단추에 작게 보여 준다.
  // 누르면 열리는 사진과 같은 구도다. 그림은 꾸밈이라 화면 읽기에는 단추 이름만 읽는다. 사진이 없는 예전 기록은 글만 둔다.
  function roadAlbumButton(road) {
    var photo = roadEndPhoto(road), thumb = photo && BO.returnVoyage.print(photo);
    if (!thumb) return el('button', { class: 'btn wide', id: 'road-album', on: { click: renderRoadEnd } }, '수첩에 남은 사진 보기');
    thumb.removeAttribute('role'); thumb.removeAttribute('aria-label'); thumb.setAttribute('aria-hidden', 'true');
    return el('button', { class: 'btn wide road-album-photo', id: 'road-album', 'data-scene': photo.scene, 'data-xy': photo.xy.join(','),
      on: { click: renderRoadEnd } }, thumb, el('span', { text: '수첩에 남은 사진 보기' }));
  }
  // 연구실에 사진을 건넨 뒤: 수첩에 남은 사진 한 장과 세 친구가 걸어온 길.
  function renderRoadEnd() {
    markScene('#campaign');
    var road = campaign.roadStatus(), first = campaign.status();
    // 별도 원정에서 나이만 바꾼 뒤에도 그 원정의 사진을 읽는다. 지도 나이와 진행은 유지한다.
    var tier = C.tiers[road.tier]?.id || app.state.tier;
    var photo = roadEndPhoto(road);
    var lines = (road.marks.sea ? campaign.seaLines(road.marks.sea).slice(0, 1) : [])
      .concat(road.marks.desert ? campaign.desertLines(road.marks.desert).slice(0, 1) : []);
    show(settle(el('div', { class: 'screen sky hub campaign' },
      el('div', { class: 'hub-body pad campaign-card', id: 'road-end' },
        el('p', { class: 'campaign-eyebrow', text: '『탐험대 이야기』 · 최현 박사의 연구실' }),
        el('h2', { tabindex: '-1', text: '수첩에 남은 사진 한 장' }),
        photoFigure(photo, '시내산에서 직접 찍어 최현 박사에게 건넨 사진' + (photo && BO.sinaiField.views[photo.scene] ? ' · ' + BO.returnVoyage.photoTitle(photo,true,tier) : ''), 'road-photo'),
        BO.returnVoyage.albumButton(photo,tier),
        el('p', { text: '세 친구는 애굽을 떠난 백성을 뒤따라 홍해와 광야, 시내산과 성막을 지나 연구실로 돌아왔어요.' }),
        lines.length ? el('ul', { class: 'campaign-trip' }, lines.map(function (line) { return el('li', { text: line }); })) : null,
        el('p', { class: 'hub-note', id: 'road-reward', text: roadRewardText() }),
        el('p', { class: 'hub-note', id: 'campaign-rewards', text: '타임머신 부속 조각 ' + first.parts + '/10 · 도감 기록 ' + first.entries + '/10' }),
        el('button', { class: 'btn wide', id: 'road-book', on: { click: function () {
          // 수첩도 원정을 하던 나이의 화면으로 연다.
          var before = app.state.tier; adoptCampaignTier(); adoptRoadTier(before); app.openExodusTrail();
        } } }, '출애굽기 수첩 열기'),
        el('button', { class: 'btn plain wide', on: { click: renderCampaign } }, '원정 화면으로')))));
  }
  // 수르 광야의 그늘 지도로 들어가는 문. 지도는 다른 화면(원정)에 있다.
  function renderDesertGate(walk) {
    markScene('#road-desert');
    var going = !!(walk && walk.started);
    campaign.roadNote('desert', going ? '수르 광야 · 물 ' + walk.water + '모금 · 그늘 기다림 ' + walk.waits + '번' : '수르 광야로 들어서기');
    show(settle(el('div', { class: 'screen sky hub campaign' },
      el('div', { class: 'hub-body pad campaign-card', id: 'road-gate' },
        el('p', { class: 'campaign-eyebrow', text: '후반 원정 · 광야' }),
        el('h2', { tabindex: '-1', text: '수르 광야' }), el('div', {}, app.refChip('출 15:22')),
        el('p', { text: '모세가 이스라엘을 이끌고 홍해를 떠나 수르 광야로 들어갔다. 사흘 동안 걸었지만 물을 찾지 못했다.' }),
        el('p', { text: '『탐험대 이야기』 세 친구도 물통에 물 세 모금을 담고 뒤따라요. 바위 그늘을 기다릴지, 볕길로 곧장 갈지 골라 보세요.' }),
        el('button', { class: 'btn wide', id: 'road-gate-go', on: { click: function () { location.assign(campaign.desertUrl()); } } },
          going ? '수르 광야 이어 걷기 · 물 ' + walk.water + '모금' : '수르 광야로 들어서기'),
        el('button', { class: 'btn plain wide', on: { click: renderCampaign } }, '원정 화면으로')))));
  }
  // fromLink: 주소로 바로 들어온 경우. 이때는 다른 화면으로 저절로 넘기지 않는다 (뒤로 가기가 막히지 않게).
  function startLeg(id, fromLink) {
    if (!campaign || !campaign.leg(id) || !campaign.roadStatus().open) { renderCampaign(); return; }
    var before = app.state.tier;
    campaign.roadEnter(id); adoptCampaignTier(); adoptRoadTier(before);
    if (id === 'sea') {
      var walk = campaign.seaWalk(), sea = app.state.redSea;
      if (!fromLink && sea && sea.chapter === 1 && sea.distance !== 100 && walk && walk.started && !walk.ended) {
        location.assign(campaign.crossingUrl()); return;
      }
      markScene('#road-sea');
      app.redSea.open(renderCampaign, renderCampaign, { tour: seaTour() });
    } else if (id === 'desert') {
      var road = campaign.roadStatus(), stroll = campaign.desertWalk();
      // 그늘 지도를 아직 다 걷지 않았으면 그 지도부터 간다. (예전 저장으로 이미 마친 구간을 다시 볼 때는 건너뛴다.)
      if (!road.marks.desert && !road.done.desert) {
        if (!fromLink && stroll && stroll.started) { location.assign(campaign.desertUrl()); return; }
        renderDesertGate(stroll); return;
      }
      markScene('#road-desert');
      app.wilderness.open(renderCampaign, renderCampaign, false, false, undefined, desertTour());
    }
    else if (id === 'sinai') {
      markScene('#road-sinai');
      app.wilderness.open(renderCampaign, renderCampaign, false, true, undefined, sinaiTour());
    } else {
      markScene('#road-' + id);
      app.exodusTrail.open(renderCampaign, false, false, false, true, endTour(id === 'lab'));
    }
  }
  function settle(node) {
    // 앞 화면에서 두 번 누른 손가락이 새 화면의 단추까지 누르지 않게, 잠깐 뒤에 단추를 연다.
    var buttons = Array.from(node.querySelectorAll('button'));
    buttons.forEach(function (b) { b.disabled = true; });
    setTimeout(function () { buttons.forEach(function (b) { b.disabled = false; }); }, 450);
    return node;
  }
  function onwardButton(id) {
    var following = campaign.next(id);
    if (following) return el('button', { class: 'btn wide', id: 'campaign-next', on: { click: function () { startMission(following.id); } } },
      following.ordinal + ' 재앙으로 · ' + following.title);
    return el('button', { class: 'btn wide', id: 'campaign-next', on: { click: function () { openTourRoom('depart'); } } }, '떠나는 길로');
  }
  // 재앙 하나를 끝까지 본 뒤의 탐험 기록. 기록(조각 1·도감 1)은 화면을 그리기 전에 남긴다.
  function renderReward(id) {
    var first = campaign.complete(id);
    var m = campaign.mission(id), status = campaign.status();
    markScene('#campaign');
    var actions = id === 'darkness' && BO.darknessFamily
      ? [el('button', { class: 'btn wide', id: 'campaign-family', on: { click: function () { renderDarknessFamily(false); } } }, '1분 가족 카드')]
      : [onwardButton(id)];
    actions.push(el('button', { class: 'btn plain wide', on: { click: renderCampaign } }, '원정 화면으로'));
    show(settle(el('div', { class: 'screen sky hub campaign' },
      el('div', { class: 'hub-body pad campaign-card', id: 'campaign-reward', 'data-mission': id, 'data-first': String(first) },
        el('p', { class: 'campaign-eyebrow', text: m.ordinal + ' 재앙 · 탐험 기록' }),
        el('h2', { tabindex: '-1', text: m.title }), el('div', {}, app.refChip(m.ref)),
        el('div', { class: 'campaign-part' }, pic('timemachine', '', '')),
        el('p', { text: first ? '타임머신 부속 조각 1개와 도감 기록 1개를 얻었어요.' : '이 장면의 부속 조각과 도감 기록은 이미 받았어요.' }),
        el('p', { class: 'hub-note', id: 'campaign-rewards', text: '타임머신 부속 조각 ' + status.parts + '/10 · 도감 기록 ' + status.entries + '/10' }),
        actions))));
  }
  app.campaignNote = function (chapter, text) {
    var id = Object.keys(campaignChapters).filter(function (key) { return campaignChapters[key] === chapter; })[0];
    if (id) campaign.note(id, text);
  };
  app.campaignChapterDone = function (chapter) {
    var id = Object.keys(campaignChapters).filter(function (key) { return campaignChapters[key] === chapter; })[0];
    if (id) renderReward(id); else renderCampaign();
  };
  // 아홉째 재앙의 1분 가족 카드. 결말과 탐험 기록 뒤에만 열린다 (원고 13).
  // 카드 글에 퍼즐의 답(빛이 있던 곳)이 그대로 있으므로, 여는 길은 모두 darknessFamilyReady()를 거친다 (동시10-09).
  //  원정: 아홉째 재앙을 마치고 부속·도감을 받은 뒤 (보상 화면, 원정 화면의 다시 보기)
  //  원정 밖 (왕궁 기록·시간표): 흑암 현장을 살피고 그 장(10:21–29)을 끝까지 지나간 뒤 (왕궁 탐험 일지의 흑암 쪽)
  function darknessFamilyReady() {
    if (!BO.darknessFamily) return false;
    if (campaign && campaign.status().done.darkness) return true;
    var p = app.state.palace, marks = p && p.darknessMarks;
    var looked = !!(marks && (marks.first || marks.homes || (marks.light && marks.light.length) || (marks.room && marks.room.length)));
    return !!(p && looked && ((Number.isInteger(p.chapter) && p.chapter > 8) || p.finished === true));
  }
  function darknessFamilyBody(parent) {
    var card = BO.darknessFamily, young = app.state.tier === 't1';
    var index = Math.max(0, ['t1', 't2', 't3'].indexOf(app.state.tier));
    var picture = app.palaceDarkness.familyPicture();
    var body = [el('p', { class: 'campaign-eyebrow', text: (parent ? '보호자·교사와 읽기' : '1분 가족 카드') + ' · ' + card.reference }),
      el('h2', { tabindex: '-1', text: card.question }),
      el('figure', { class: 'campaign-photo' }, picture.node,
        el('figcaption', { text: picture.own ? '『탐험대 이야기』 휴가 남긴 두 거처의 사진첩' : card.photoFallbackLabel }))];
    if (parent) {
      body.push(el('p', { text: card.adultReading }), el('p', { class: 'campaign-source', text: '보호자 해설 · 출 10:21–29' }),
        el('p', { class: 'campaign-ask', text: card.discussion[index] }));
      // 11~13세의 물음은 사흘(10:22)까지 묻는다. 보호자가 그 절을 함께 볼 수 있게 한다.
      if (index === 1) body.push(el('blockquote', { text: app.palaceDarkness.verses['10:22'] }),
        el('p', { class: 'campaign-source', text: '출 10:22 · ' + card.source }));
      body.push(el('blockquote', { text: card.scripture }), el('p', { class: 'campaign-source', text: card.reference + ' · ' + card.source }));
    } else if (young) {
      body.push(el('p', { text: card.youngReading }), el('p', { text: card.youngGloss }),
        el('p', { class: 'campaign-source', text: card.reference + ' · 어린이 풀이' }));
    } else {
      body.push(el('blockquote', { text: card.scripture }), el('p', { class: 'campaign-source', text: card.reference + ' · ' + card.source }));
    }
    return body;
  }
  // again: 원정 화면에서 다시 연 카드. 앞으로 가는 단추 없이 원정 화면으로만 돌아간다.
  function renderDarknessFamily(parent, again) {
    if (!darknessFamilyReady()) { renderCampaign(); return; }
    var body = darknessFamilyBody(parent);
    if (!again) body.push(onwardButton('darkness'));
    body.push(el('button', { class: 'btn plain wide', id: 'campaign-family-turn', on: { click: function () { renderDarknessFamily(!parent, again); } } },
        parent ? '아이의 가족 카드' : '보호자와 읽기'),
      el('button', { class: 'btn plain wide', on: { click: renderCampaign } }, '원정 화면으로'));
    show(settle(el('div', { class: 'screen sky hub campaign' },
      el('div', { class: 'hub-body pad campaign-card', id: 'campaign-family-card', 'data-view': parent ? 'parent' : 'child' }, body))));
  }
  // 원정 밖(왕궁 탐험 일지)에서 여는 가족 카드. 보던 화면을 지키려고 창으로 연다.
  function openDarknessFamilyDialog(trigger) {
    if (!darknessFamilyReady()) return;
    var dialog = el('dialog', { class: 'darkness-family-dialog', 'aria-label': '1분 가족 카드' });
    var card = el('div', { class: 'campaign-card', id: 'darkness-family-card' });
    function fill(parent) {
      card.dataset.view = parent ? 'parent' : 'child';
      card.replaceChildren.apply(card, darknessFamilyBody(parent).concat([
        el('button', { class: 'btn plain wide', id: 'darkness-family-turn', on: { click: function () { fill(!parent); card.querySelector('h2').focus({ preventScroll: true }); } } },
          parent ? '아이의 가족 카드' : '보호자와 읽기'),
        el('button', { class: 'btn wide', on: { click: function () { dialog.close(); } } }, '닫기')]));
    }
    fill(false);
    dialog.append(card);
    document.body.append(dialog);
    dialog.addEventListener('close', function () {
      dialog.remove();
      if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
    card.querySelector('h2').focus({ preventScroll: true });
  }
  app.darknessFamily = { ready: darknessFamilyReady, open: openDarknessFamilyDialog };
  function campaignButton() {
    if (!campaign) return null;
    var status = campaign.status();
    var road = campaign.roadStatus();
    var label = !status.started ? '열 재앙 원정 · 첫째 재앙부터'
      : status.current ? '열 재앙 원정 이어 하기 · ' + status.current.ordinal + ' 재앙'
      : !road.open ? '열 재앙 원정 · 탐험 기록'
      : road.current ? '원정 이어 하기 · ' + road.current.short
      : '출애굽 원정 · 탐험 기록';
    return el('button', { class: 'btn wide', id: 'campaign-open', on: { click: renderCampaign } }, label);
  }
  function renderCampaign() {
    markScene('#campaign');
    var status = campaign.status(campaign.tier() ?? app.state.tier), current = status.current;
    var road = campaign.roadStatus(status.tier), leg = road.open ? road.current : null;
    var rows = campaign.missions.map(function (m, i) {
      var done = !!status.done[m.id], now = current && current.id === m.id, open = done || now;
      var cls = 'node ' + (open ? 'play' : 'locked') + (done ? ' done' : '') + (now ? ' next' : '');
      var body = [el('span', { class: 'dot' }, done ? icon('check') : open ? String(i + 1) : icon('lock')),
        el('span', { class: 'tt' }, el('b', { text: m.ordinal + ' 재앙 · ' + m.title }), el('span', { text: m.ref })),
        el('span', { class: 'st', text: done ? '다시 보기' : now ? (status.note ? '이어 하기' : '탐험 시작') : '앞 재앙 뒤에 열려요' })];
      if (!open) return el('li', {}, el('div', { class: cls }, body));
      return el('li', {}, el('button', { class: cls, 'data-campaign-mission': m.id, on: { click: function () { startMission(m.id); } } }, body));
    });
    var lead = !status.started ? (status.tier === 0 ? '휴가 앞장서요. 돌계단과 물항아리를 찾아요.' : '강기슭은 휴가 앞장서요. 물항아리와 돌계단을 따라 걸어요.')
      : current ? (status.note ? '하던 일 · ' + status.note : current.intro)
      : status.departed ? (road.note ? '하던 일 · ' + road.note : leg ? leg.intro : '『탐험대 이야기』 세 친구가 사진 한 장을 들고 연구실로 돌아왔어요.')
      : '『탐험대 이야기』 열 재앙의 기록을 모두 남겼어요. 백성이 떠날 때 세 친구도 뒤따라요.';
    var go = current ? el('button', { class: 'btn wide', id: 'campaign-continue', on: { click: function () { startMission(current.id); } } },
      (status.started ? '이어 하기 · ' : '탐험 시작 · ') + current.ordinal + ' 재앙 · ' + current.title)
      : !status.departed ? el('button', { class: 'btn wide', id: 'campaign-continue', on: { click: function () { openTourRoom('depart'); } } }, '떠나는 길로')
      : el('div', { id: 'campaign-departed' },
        leg ? el('button', { class: 'btn wide', id: 'road-continue', on: { click: function () { startLeg(leg.id); } } },
          (road.started ? '이어 하기 · ' : '탐험 시작 · ') + leg.title)
          : roadAlbumButton(road),
        leg && leg.id === 'sea' ? seaRunLink('sea-run', 'btn plain wide entry-pillars') : null,
        el('button', { class: 'btn plain wide entry-pillars', on: { click: function () { app.openPillars(); } } }, '구름 기둥과 불 기둥 따라가기'));
    var legRows = !road.open ? null : campaign.legsFor().map(function (l, i) {
      var done = !!road.done[l.id], now = leg && leg.id === l.id, open = done || now;
      var cls = 'node ' + (open ? 'play' : 'locked') + (done ? ' done' : '') + (now ? ' next' : '');
      var body = [el('span', { class: 'dot' }, done ? icon('check') : open ? String(i + 1) : icon('lock')),
        el('span', { class: 'tt' }, el('b', { text: l.title }), el('span', { text: l.ref })),
        el('span', { class: 'st', text: done ? '다시 보기' : now ? (road.note ? '이어 하기' : '탐험 시작') : '앞 구간 뒤에 열려요' })];
      if (!open) return el('li', {}, el('div', { class: cls }, body));
      return el('li', {}, el('button', { class: cls, 'data-road-leg': l.id, on: { click: function () { startLeg(l.id); } } }, body));
    });
    /* 손질-01: 홍해 직전 원정 화면의 8~10세 글이 721자였다. 8~10세에서는 지금 할 일 두 문장과 '읽어 줘'만 두고,
       후반 원정·열 재앙 목록과 보상 줄은 '지난 기록 보기' 접기 안에 둔다 (처음 화면 '다른 탐험' 접기와 같은 꼴). 11~19세는 그대로다. */
    var brief = status.tier === 0 && legRows && leg && leg.id === 'sea' && !road.started && !road.note;
    var readStatus = brief && app.canReadAloud ? el('p', { class: 'read-status', hidden: '', role: 'status' }) : null;
    var briefLine = '탐험 시작 단추를 누르면 홍해 바닷가로 가요.';
    // 보상 두 줄은 짧고 여러 화면이 읽으므로 접기 밖에 둔다. 목록과 가족 카드 단추만 접는다.
    var roadRewards = legRows ? el('p', { class: 'hub-note', id: 'road-rewards', text: roadRewardText() }) : null;
    var campaignRewards = el('p', { class: 'hub-note', id: 'campaign-rewards', text: '타임머신 부속 조각 ' + status.parts + '/10 · 도감 기록 ' + status.entries + '/10' });
    var later = [
      brief ? null : roadRewards,
      legRows ? el('ol', { class: 'tl', id: 'road-list' }, legRows) : null,
      brief ? null : campaignRewards,
      el('ol', { class: 'tl', id: 'campaign-list' }, rows),
      // 아홉째 재앙을 마친 뒤에는 보상 화면을 지나쳤어도 가족 카드를 다시 열 수 있다 (동시10-09).
      status.done.darkness && BO.darknessFamily ? el('button', { class: 'btn plain wide', id: 'campaign-family-again',
        on: { click: function () { renderDarknessFamily(false, true); } } }, '아홉째 재앙 · 1분 가족 카드') : null];
    show(el('div', { class: 'screen sky hub campaign entry-campaign' + (brief ? ' campaign-brief' : ''),
      on: brief ? { click: function (e) { if (!e.target.closest('.readbtn')) app.stopReading(); } } : {} },
      el('div', { class: 'hub-head pad' },
        el('div', { class: 'who' }, el('b', { text: legRows ? '출애굽 원정' : '열 재앙 원정' }),
          el('span', { text: status.tier === null ? '나이는 첫째 재앙에서 골라요' : campaign.ages[status.tier] + (app.state.char && C.tiers[status.tier].id === app.state.tier ? ' · ' + C.chars[app.state.char].name : ' 탐험대') })),
        el('div', { class: 'hub-actions' },
          app.state.tier && app.state.char ? el('button', { class: 'pillbtn', on: { click: entrance } }, '탐험 지도') : null,
          el('button', { class: 'pillbtn', on: { click: function () { markScene('#home'); renderTitle(); } } }, '처음 화면'))),
      el('div', { class: 'hub-body pad' },
        el('div', { class: 'hub-hero' }, pic('timemachine', '', ''),
          el('div', {}, el('h2', { text: current ? current.ordinal + ' 재앙 · ' + current.title
            : !status.departed ? '떠나는 길 앞에서' : leg ? (road.started ? leg.title : '애굽을 떠나다') : '연구실로 돌아오다' }),
            el('p', { id: 'campaign-note', text: lead }),
            brief ? el('p', { class: 'campaign-brief-line', text: briefLine }) : null,
            readStatus ? el('div', { class: 'route-read' }, app.readButton(lead + ' ' + briefLine, readStatus), readStatus) : null)),
        go,
        !brief ? el('button', { class: 'entry-record-link', on: { click: function () { renderLab(renderCampaign); } } }, icon('journal'), '부품과 도감 보기') : null,
        brief ? roadRewards : null, brief ? campaignRewards : null,
        brief ? el('details', { class: 'title-more', id: 'campaign-more' },
          el('summary', { class: 'title-more-head' }, '지난 기록 보기'),
          el('div', { class: 'title-more-list' }, later)) : later)));
  }
  app.openCampaign = renderCampaign;
  /* 처음 화면: 큰 단추는 하나뿐이다 (원정 놀이 검증 2차 9번, 2차-02).
     - 열 재앙 원정을 시작했으면 원정 단추(#campaign-open, '열 재앙 원정 이어 하기 · 셋째 재앙'처럼 어디까지가 적힌 단추).
     - 2D 장면을 하던 중이거나 시간표 저장만 있으면 '이어서 탐험하기'와 그 아래 '지난번 · 어디' 한 줄.
       (단추 이름은 여러 시험이 찾는 이름이라 그대로 두고, 어디까지는 단추 설명 aria-describedby로 붙인다.)
     - 저장이 없으면 '탐험 시작'.
     나머지 입구는 '다른 탐험' 접기 안에 둔다. */
  function titleResume() {
    var hub = !!(app.state.tier && app.state.char);
    var status = campaign ? campaign.status() : null;
    if (hub && app.palace.resuming()) return { where: '열 가지 재앙 · 왕궁 이야기', go: continueJourney };
    if (hub && app.passover.resuming()) return { where: '유월절을 준비한 집', go: continueJourney };
    var journey = hub ? app.savedJourney() : null;
    if (journey) return { where: C.scenes[journey.id].title, go: continueJourney };
    if (status && status.started) return { campaign: true };
    if (hub) return { where: '출애굽기 시간표', go: renderHub };
    return null;
  }
  function refreshEntrySound(b) {
    var on = campaign.sound();
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
    b.replaceChildren(icon('speaker'), on ? '소리 켬' : '소리 끔');
  }
  // 화면을 바꿔도 리스너는 하나만 두고, 현재 붙어 있는 단추만 갱신한다.
  if (campaign) window.addEventListener('onyou-soundchange', function () {
    document.querySelectorAll('button.entry-sound').forEach(refreshEntrySound);
  });
  function soundButton() {
    if (!campaign) return null;
    var b = el('button', { class: 'entry-sound', on: { click: function () {
      campaign.enter(null, { sound: !campaign.sound() });
    } } });
    refreshEntrySound(b);
    return b;
  }
  // 제목의 탐험대와 타임머신도 누를 수 있다. 그림으로 친구를 먼저 고르면 나이를 골라도 유지한다.
  function launchArt(main) {
    var trio = ['choeon', 'hyu', 'onwoo'].map(function (id) {
      return el('button', { 'aria-label': C.chars[id].name + ' 선택 화면 열기',
        on: { click: function () { renderSetup(id); } } }, pic(id + '-full', '', ''));
    });
    return el('div', { class: 'launch-art' },
      pic('plague-goshen', 'launch-landscape', ''),
      el('button', { class: 'launch-clock', 'aria-label': '타임머신 타기', on: { click: function () { main.click(); } } },
        pic('timemachine', 'tm-hero', '')),
      el('div', { class: 'trio' }, trio));
  }
  // 홍해를 직접 달려 건너는 1분 구간. 언제든 바로 열 수 있다.
  function seaRunLink(id, look) {
    return campaign ? el('button', { class: look || 'btn wide', id: id, on: { click: function () { location.assign(campaign.seaRunUrl()); } } }, '홍해 달려 건너기 · 1분') : null;
  }
  function renderTitle() {
    var resume = titleResume();
    var main = !resume ? el('button', { class: 'btn wide', id: 'title-main', on: { click: renderSetup } }, '탐험 시작')
      : resume.campaign ? campaignButton()
      : el('button', { class: 'btn wide', id: 'title-main', 'aria-describedby': 'title-where', on: { click: function () { resume.go(); } } }, '이어서 탐험하기');
    var where = resume && !resume.campaign ? el('p', { class: 'title-where', id: 'title-where', text: '지난번 · ' + resume.where }) : null;
    var more = [resume && resume.campaign ? null : campaignButton(), seaRunLink('sea-run-title'), field3DLink(false), field3DLink(true), riverbankLink(), goshenLink(),
      el('button', {class:'btn wide', on:{click:openExpedition}}, '구름을 따라 · 출애굽기 원정'),
      app.wilderness.inMountain() ? el('button', {class:'btn wide', on:{click:app.openSinai}}, '시내산 본편 이어 보기') : null,
      app.state.wilderness ? el('button', {class:'btn wide', on:{click:app.openWilderness}}, '광야 본편 이어 보기') : null,
      app.state.redSea ? el('button', {class:'btn wide', on:{click:app.openRedSea}}, '홍해 본편 이어 보기') : null,
      app.state.exodusTrail ? el('button', {class:'btn wide', on:{click:app.openExodusTrail}}, '세 친구의 길 잇기 계속하기') : null,
      app.state.tier && app.state.char ? el('button', {class:'btn wide', on:{click:renderHub}}, '출애굽기 시간표') : null
    ].filter(Boolean);
    more.forEach(function (b) { b.classList.add('quiet'); });
    show(el('div', { class: 'screen sky title-screen pad entry-title' },
      el('div', { class: 'entry-mast' }, el('span', {}, '바이블 온유'), soundButton()),
      el('div', { class: 'title-top' },
        el('div', { class: 'eyebrow', text: '출애굽기 편' }),
        el('h1', { class: 'game-title', text: '성경 탐험대' }),
        el('p', { class: 'game-sub', text: '타임머신을 타고 성경의 그 자리로' })),
      launchArt(main),
      el('div', { class: 'title-actions' },
        firstButton(main), where,
        el('details', { class: 'title-more', id: 'title-more', on: { toggle: function (e) {
          if (e.target.open) e.target.scrollIntoView({ block: 'nearest' });
        } } },
          el('summary', { class: 'title-more-head' }, '다른 탐험'),
          el('div', { class: 'title-more-list' }, more)),
        el('button', { class: 'linkbtn title-guide', on: { click: renderGuide } }, '보호자용 구성 안내'))));
  }
  // 처음 온 아이가 한 번에 찾도록, 지금 열려 있는 탐험 하나만 다른 단추보다 크게 보인다 (8~10세 놀이 검증 4번).
  function firstButton(button) {
    if (button) button.classList.add('hub-first');
    return button;
  }

  /* ════════════ 단계·주인공 고르기 ════════════ */
  function renderSetup(friend) {
    var fromTitle = !!document.querySelector('.entry-title');
    var preset = typeof friend === 'string' ? friend : null;
    var index = campaign && campaign.tier();
    var tier = app.state.tier || (index != null && C.tiers[index].id);
    var ch = preset || app.state.char || (tier && C.tiers[index]?.char), picked = !!(preset || app.state.char);
    var detail = el('p', { class: 'tier-hint', 'aria-live': 'polite' });
    var line = el('p', { class: 'char-line', 'aria-live': 'polite' });
    var ready = el('span', { class: 'entry-kit-ready', 'aria-live': 'polite' });
    var go = el('button', { class: 'btn wide', on: { click: function () {
      if (!tier || !ch) return;
      switchTier(tier, ch);
      if (campaign) campaign.enter(null, { tier: tier });
      if (location.hash === '#brickfield') depart('EX-00');
      else if (location.hash === '#horeb') openHoreb();
      else if (location.hash === '#pillar') depart('EX-09');
      else if (/^#preview-/.test(location.hash)) openReview(location.hash.slice(9)); else renderHub();
    } } }, '출발 준비 완료');
    var tierBtns = C.tiers.map(function (t) {
      return el('button', { class: 'tier', 'aria-pressed': 'false', on: { click: function () { tier = t.id; if (!picked) ch = t.char; sync(); } } },
        el('span', { class: 'age', text: t.label }), el('span', { class: 'nm', text: t.name }));
    });
    var ids = ['choeon', 'hyu', 'onwoo'];
    var charBtns = ids.map(function (id) {
      var c = C.chars[id];
      return el('button', { class: 'char', 'data-friend': id, 'aria-pressed': 'false', on: { click: function () { ch = id; picked = true; sync(); } } },
        el('span', { class: 'friend-portrait' }, pic(id + '-full', '', '')), el('span', { class: 'nm', text: c.name }), el('span', { class: 'ag', text: c.age + '살' }));
    });
    function sync() {
      var choice = C.tiers.find(function (t) { return t.id === tier; });
      C.tiers.forEach(function (t, i) { tierBtns[i].setAttribute('aria-pressed', String(t.id === tier)); });
      ids.forEach(function (id, i) { charBtns[i].setAttribute('aria-pressed', String(id === ch)); });
      detail.textContent = choice ? choice.desc : '나이를 고르면 친구를 추천해요.';
      line.textContent = ch ? C.chars[ch].name + '  “' + C.chars[ch].line + '”' : '세 친구 중 누구든 고를 수 있어요.';
      var part = equipment.find(p => p.friend === ch);
      ready.replaceChildren(pic('timemachine','',''),icon(part ? part.icon : 'compass'),
        el('span',{text:part ? part.name : '시간 나침반'}));
      go.disabled = !(tier && ch);
    }
    sync();
    show(el('div', { class: 'screen sky setup pad entry-setup' },
      el('div', { class: 'entry-mast' },
        el('button', { class: 'entry-back', on: { click: function () {
          if (fromTitle || !app.state.tier) { if (location.hash) markScene('#home'); renderTitle(); }
          else renderHub();
        } } }, icon('back'), '돌아가기'), ready, soundButton()),
      el('section', { class: 'entry-age' },
        el('h2', { text: '몇 살 탐험대인가요?' }),
        el('div', { class: 'tier-list' }, tierBtns), detail),
      el('section', { class: 'entry-friend' },
        el('h2', { text: '누가 되어 탐험할까요?' }),
        el('div', { class: 'char-row' }, charBtns), line),
      go));
  }

  /* ════════════ 시간표 ════════════ */
  /* 아이 시간표의 첫 단추는 지금 열려 있는 탐험이다. 감수용 미리보기는 어른의 구성 안내로 옮겼다 (8~10세 놀이 검증 4번).
     잠긴 칸도 처음부터 보이고, 누르면 준비 중이라는 것과 지금 갈 수 있는 곳을 알려 준다. 공개일은 약속하지 않는다 (8번). */
  // 잠긴 칸의 본문이 이미 다른 탐험에 들어 있으면 그 탐험으로 안내한다. 범위는 원정 자료(campaign.js)의 장절과 같다.
  var LOCKED_ELSEWHERE = [
    { from: [7, 14], to: [12, 42], label: '열 재앙 원정으로 가기', go: function () { renderCampaign(); }, need: function () { return !!campaign; } },
    { from: [14, 1], to: [15, 21], label: '홍해 본편으로 가기', go: function () { app.openRedSea(); } }
  ];
  function refStart(ref) {
    var m = /(\d+):(\d+)/.exec(ref);
    return m ? [Number(m[1]), Number(m[2])] : null;
  }
  function linkedPlace(n) {
    var at = refStart(n.ref);
    var inside = at && LOCKED_ELSEWHERE.filter(function (r) {
      var after = at[0] > r.from[0] || (at[0] === r.from[0] && at[1] >= r.from[1]);
      var before = at[0] < r.to[0] || (at[0] === r.to[0] && at[1] <= r.to[1]);
      return after && before && (!r.need || r.need());
    })[0];
    return inside;
  }
  function nowPlace(n, nextId) {
    var inside = linkedPlace(n);
    if (inside) return inside;
    if (nextId) return { label: C.scenes[nextId].title + ' 탐험하기', go: function () { depart(nextId); } };
    if (campaign) return { label: '열 재앙 원정으로 가기', go: function () { renderCampaign(); } };
    return null;
  }
  // 잠긴 칸: 기록은 그대로 두고 작은 창만 연다. 닫으면 같은 시간표로 돌아온다.
  function showLocked(n, nextId) {
    var trigger = document.activeElement, next = null, dialog;
    var place = nowPlace(n, nextId);
    var linked = !!linkedPlace(n);
    var back = el('button', { type: 'button', class: 'btn wide quiet', on: { click: function () { dialog.close(); } } }, '시간표로 돌아가기');
    var go = place ? el('button', { type: 'button', class: 'btn wide', id: 'locked-go', on: { click: function () { next = place.go; dialog.close(); } } }, place.label) : null;
    dialog = el('dialog', { class: 'hub-dialog', id: 'locked-dialog', 'aria-labelledby': 'locked-title', 'aria-describedby': 'locked-what' },
      el('div', { class: 'hub-dialog-lock' }, icon(linked ? 'journal' : 'lock')),
      el('h2', { id: 'locked-title', text: n.title }),
      el('p', { class: 'hub-dialog-ref', text: n.ref }),
      el('p', { id: 'locked-what', class: 'hub-dialog-say', text: linked ? '현장 탐험은 지금 갈 수 있어요. 이야기 카드는 아직 준비 중이에요.' : '이 이야기는 아직 준비 중이에요.' + (place ? ' 지금은 여기로 갈 수 있어요.' : '') }),
      el('div', { class: 'reset-actions' }, go, back));
    function closeOnBack() { if (dialog.open) dialog.close(); }
    dialog.addEventListener('close', function () {
      window.removeEventListener('popstate', closeOnBack);
      dialog.remove();
      if (next) next();
      else if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    }, { once: true });
    window.addEventListener('popstate', closeOnBack);
    document.body.append(dialog);
    dialog.showModal();
    (go || back).focus();
  }
  // 지리 지도와 구분되는 탐험대의 길. 사건을 바꾸거나 단계 잠금을 풀지 않고 기존 입구를 연다.
  function routeMap() {
    var field = app.state.wilderness;
    function earned(id) { return !!field?.earned?.[field.stageIds?.indexOf(id)]; }
    function pin(id, title, art, done, go) {
      return el('button', { class: 'entry-pin'+(kitRecord(app.state.tier).last===id?' entry-target':''), 'data-place': id, on: { click: go } },
        el('span', { class: 'entry-seal' }, art,
          done ? el('span', { class: 'entry-done', role: 'img', 'aria-label': '기록 있음' }, icon('check')) : null),
        el('span', { text: title }));
    }
    var landscape = el('div', { class: 'entry-trail', 'aria-hidden': 'true', html:
      '<svg viewBox="0 0 360 220" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M0 68Q40 55 112 82T265 52T380 37V220H0" fill="#edc883"/>' +
      '<path d="M0 108Q55 83 114 119T243 87T372 106V220H0" fill="#f6d9a0"/>' +
      '<path d="M218 -8 Q254 22 234 66 T258 140 T288 231" stroke="#fcf2ce" stroke-width="30" fill="none"/>' +
      '<path d="M218 -8 Q254 22 234 66 T258 140 T288 231" stroke="#54acae" stroke-width="24" fill="none"/>' +
      '<g fill="#b77646"><path d="M90 195l22-38 26 38z M114 190l22-31 20 31z M5 133l21-37 24 37z M305 33l15-26 29 26z"/></g>' +
      '<path d="M90 195l22-38 5 38M114 190l22-31 -1 31M5 133l21-37 2 37M305 33l15-26 3 26" fill="#d99553"/>' +
      '<path d="M60 44Q115 3 180 44T300 44C356 13 361 133 300 153Q240 199 180 153T60 153" fill="none" stroke="#804329" stroke-linecap="round" stroke-width="3" stroke-dasharray="5 7"/>' +
      '<path d="M22 180q12-10 22 0m103-70q12-10 22 0m-51-85q8-6 13 0m143 173q12-10 19 0" stroke="#fff3cb" stroke-width="3" fill="none"/></svg>' });
    return el('section', { class: 'entry-atlas', 'aria-labelledby': 'atlas-label' },
      el('h3', { id: 'atlas-label', class: 'hub-kicker', text: '가고 싶은 곳을 눌러 봐요' }),
      el('div', { class: 'entry-chart' }, landscape,
        pin('egypt', '애굽 일터', icon('brick'), app.state.done['EX-00'], function () { depart('EX-00'); }),
        pin('horeb', '호렙', icon('bushfire'), app.state.done['EX-01'], function () { depart('EX-01'); }),
        pin('sea', '홍해', icon('boat'), app.state.redSea?.finished, function () { app.openRedSea(); }),
        pin('desert', '광야', icon('fruit'), earned('marah'), function () { app.openWilderness(); }),
        pin('sinai', '시내산', icon('cloud'), earned('sinai'), function () { app.openSinai(); }),
        pin('lab', '연구실', pic('timemachine', '', ''), campaign?.roadStatus().done.lab, function () { renderLab(renderHub); })),
      el('p',{class:'entry-signal',text:kitSignal(kitRecord(app.state.tier))}));
  }
  // 모형 시험표는 나이별로 남긴다. 원정 부품·도감과 다음 목적지는 건드리지 않는다.
  var equipment = [
    { friend: 'choeon', icon: 'gear', name: '톱니바퀴', from: 0, end: 3 },
    { friend: 'hyu', icon: 'compass', name: '나침반 바늘', from: 3, end: 6 },
    { friend: 'onwoo', icon: 'lens', name: '등불 유리', from: 6, end: 10 }
  ];
  var workStops = [
    ['egypt','애굽 일터','brick',3], ['horeb','호렙','bushfire',6], ['sea','홍해','boat',4],
    ['desert','광야','fruit',7], ['sinai','시내산','cloud',5]
  ];
  function kitRecord(tier) {
    var card = app.state.kitCards?.[tier];
    return card && typeof card==='object' && !Array.isArray(card) ? card : {};
  }
  function kitPassage(id) {
    if (id==='egypt' || id==='horeb') return C.timeline.find(s=>s.id===(id==='egypt'?'EX-00':'EX-01'));
    return campaign?.legs.find(s=>s.id===id);
  }
  function kitSignal(card) {
    var place=workStops.find(s=>s[0]===card.last);
    if (!place) return '';
    var sender=equipment.find(p=>p.friend===card.sender);
    return '금빛 고리 · '+(sender?C.chars[sender.friend].name:'탐험대')+'의 마지막 신호 · '+place[1];
  }
  function kitIndicator(tier, part, opener) {
    var card = kitRecord(tier);
    var spot = workStops.find(s=>s[0]===card[part.friend]);
    opener.replaceChildren(icon(part.icon), el('span',{}, el('b',{text:C.chars[part.friend].name+'의 '+part.name}),
      el('small',{text:spot ? C.chars[part.friend].name+'의 신호 · '+spot[1] : '타임머신에 신호 보내기'})), el('span',{text:'시험하기'}));
    var signal=document.querySelector('.entry-signal');
    if (signal) signal.textContent=kitSignal(card);
    document.querySelectorAll('.entry-pin[data-place]').forEach(function(b) {
      b.classList.toggle('entry-target',b.dataset.place===card.last);
    });
  }
  function kitTrial(part,tier,opener) {
    var card=kitRecord(tier);
    var target=workStops.findIndex(s=>s[0]===card[part.friend]);
    if (target<0) target=equipment.indexOf(part);
    var dialog=el('dialog',{class:'entry-workbench','aria-labelledby':'kit-title'});
    var picker=el('select',{id:'kit-stop','aria-label':'시험할 목적지',on:{change:function(){
      target=picker.selectedIndex;
      draw();
    }}},workStops.map(s=>el('option',{value:s[0],text:s[1]})));
    picker.selectedIndex=target;
    var live=el('p',{class:'entry-kit-reply',role:'status'});
    var station=el('div',{class:'kit-play'});
    var title=el('h2',{id:'kit-title',text:C.chars[part.friend].name+'의 '+part.name});
    var close=el('button',{class:'kit-close',on:{click:()=>dialog.close()}},'닫기');
    dialog.append(el('div',{class:'kit-header'},pic(part.friend+'-avatar','avatar',''),title,close),
      el('div',{class:'kit-route'},el('label',{for:'kit-stop',text:'신호를 보낼 곳'}),picker),
      station,live,el('p',{class:'kit-caption',text:'탐험대 이야기 · 모형 시험은 원정 조각과 따로 기록해요.'}));
    function draw() {
      var stop=workStops[target];
      var hint=el('p',{class:'kit-task'});
      var scene=el('div',{class:'kit-scene'});
      var controls=el('div',{class:'kit-controls'});
      var preview=el('div',{class:'kit-preview'},icon(stop[2]));
      scene.append(preview);
      live.textContent=card[part.friend]===stop[0] ? '지난번 신호를 다시 맞춰 보세요.' : '';
      station.replaceChildren(hint,scene,controls);
      function act(label,fn) {
        var b=el('button',{on:{click:fn}},label);
        controls.append(b);
        return b;
      }
      function success() {
        var book=app.state.kitCards;
        if (!book || typeof book!=='object' || Array.isArray(book)) book=app.state.kitCards={};
        card[part.friend]=stop[0];
        card.last=stop[0];
        card.sender=part.friend;
        book[tier]=card;
        var saved=save();
        kitIndicator(tier,part,opener);
        relaySlot(tier,opener.nextElementSibling);
        live.textContent=stop[1]+' 신호를 받았어요! '+(saved===false ? '이번 화면에서만 보여요.' : '지도에 빛나는 고리를 남겼어요.');
        preview.replaceChildren(pic('timemachine','',''),icon(stop[2]));
        scene.replaceChildren(preview);
        scene.className='kit-scene kit-arrived';
        var passage=kitPassage(stop[0]);
        hint.textContent=passage ? passage.title+' · '+passage.ref : part.name+' 시험 성공';
        controls.replaceChildren();
        act('다른 곳 시험',function(){
          picker.selectedIndex=target=(target+1)%workStops.length;
          draw(); picker.focus();
        });
        var atMap=!!opener.closest('.entry-map');
        act(atMap?'지도에서 확인':'시험표 보기',function(){
          dialog.close();
          var marked=document.querySelector('.entry-pin.entry-target');
          if (atMap && marked) { marked.focus(); marked.scrollIntoView({block:'nearest'}); }
        }).focus({preventScroll:true});
      }
      if (part.friend==='choeon') {
        hint.textContent='금빛 홈을 세어 봐요. 톱니 수가 맞는 바퀴를 골라 홈에 끼워요.';
        var teeth=stop[3], chosen=0;
        scene.classList.add('kit-gears');
        var socket=el('button',{class:'kit-socket','aria-label':'홈 '+teeth+'개에 끼우기',on:{click:fit}},preview);
        for (var i=0;i<teeth;i++) {
          var hole=el('i',{'aria-hidden':'true'});
          hole.style.setProperty('--angle',360*i/teeth+'deg');
          socket.append(hole);
        }
        scene.append(socket);
        function fit() {
          if (!chosen) live.textContent='아래에서 톱니바퀴를 먼저 골라요.';
          else if (chosen!==teeth) {
            live.textContent=chosen<teeth?'빈 홈이 남아요. 톱니가 더 필요해요.':'톱니가 남아 걸렸어요. 작은 바퀴를 찾아요.';
            socket.classList.add('kit-jam');
          } else success();
        }
        [teeth-1,teeth,teeth+1].forEach(function(_,i,list){
          var count=list[(i+target)%3];
          var b=act(count+'개',function(){
            chosen=count;
            controls.querySelectorAll('button').forEach(v=>v.setAttribute('aria-pressed',String(v===b)));
            socket.classList.remove('kit-jam');
            preview.replaceChildren(icon('gear'));
            live.textContent='톱니 '+count+'개를 골랐어요. 가운데 홈을 눌러요.';
          });
          b.setAttribute('aria-pressed','false');
          b.prepend(icon('gear'));
        });
      } else if (part.friend==='hyu') {
        hint.textContent='바늘을 돌려 '+stop[1]+' 표지를 가리키고 신호를 보내요.';
        var cursor=(target+[1,2,-1,-2,1][target]+5)%5, angle=cursor*72;
        scene.classList.add('kit-dial');
        var arrow=el('i',{class:'kit-needle','aria-hidden':'true'});
        scene.replaceChildren(arrow);
        var seals=workStops.map(function(s,i) {
          var seal=el('span',{class:'kit-bearing',title:s[1]},icon(s[2]));
          seal.style.left=50+40*Math.sin(i*Math.PI*.4)+'%';
          seal.style.top=50-40*Math.cos(i*Math.PI*.4)+'%';
          if (i===target) seal.classList.add('kit-goal');
          scene.append(seal);
          return seal;
        });
        function turn(d) {
          cursor=(cursor+d+5)%5;
          angle+=d*72;
          arrow.style.transform='rotate('+angle+'deg)';
          seals.forEach((v,i)=>v.classList.toggle('kit-point',i===cursor));
          live.textContent='지금 바늘은 '+workStops[cursor][1]+' 쪽이에요.';
        }
        act('왼쪽',()=>turn(-1));
        act('신호 보내기',()=>{
          if (cursor===target) success();
          else live.textContent=workStops[cursor][1]+' 신호예요. 금빛 고리 쪽으로 돌려 봐요.';
        });
        act('오른쪽',()=>turn(1));
        turn(0);
      } else {
        hint.textContent='그림이나 막대를 밀어 '+stop[1]+' 표지에 빛을 맞추고 등을 켜요.';
        var goal=[70,25,90,50,10][target];
        var lens=el('span',{class:'kit-light','aria-hidden':'true'});
        var slide=el('input',{type:'range',min:0,max:100,step:5,value:goal<50?90:10,'aria-label':'등불 유리 위치',on:{input:align}});
        scene.classList.add('kit-lamp');
        // 유리 전체가 보이도록 막대 양쪽 끝에 반지름만큼 여백을 남긴다.
        function center(value) { return 'calc('+value+'% + '+(38-.76*value)+'px)'; }
        preview.style.left=center(goal);
        scene.append(lens);
        // 그림을 직접 끌어도 아래의 키보드 조절 막대와 같은 위치로 움직인다.
        let pointer=null;
        function aim(e) {
          const r=scene.getBoundingClientRect();
          const value=100*(e.clientX-r.left-38)/Math.max(1,r.width-76);
          slide.value=String(Math.max(5,Math.min(95,Math.round(value/5)*5)));
          align();
        }
        scene.addEventListener('pointerdown',e=>{
          if (!e.isPrimary || e.button!==0 || !scene.contains(lens)) return;
          scene.setPointerCapture(e.pointerId);
          pointer=e.pointerId;
          aim(e);
        });
        scene.addEventListener('pointermove',e=>{ if (e.pointerId===pointer) aim(e); });
        scene.addEventListener('lostpointercapture',()=>{ pointer=null; });
        function align() {
          var delta=goal-Number(slide.value);
          lens.style.left=center(Number(slide.value));
          var on=Math.abs(delta)<=5;
          scene.classList.toggle('lit',on);
          var tip=on?'표지에 불빛이 닿았어요.':(delta<0?'왼쪽으로':'오른쪽으로')+(Math.abs(delta)<25?' 조금만 더!':' 빛을 옮겨요.');
          slide.setAttribute('aria-valuetext',slide.value+'% · '+tip);
          live.textContent=tip;
          return on;
        }
        controls.append(slide);
        app.tapAfterDrag(act('등불 켜기',()=>{ if (align()) success(); }));
        align();
      }
    }
    draw();
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.getElementById('app').append(dialog);
    dialog.showModal();
  }
  // 모형의 연결판은 친구별 시험표를 읽기만 한다. 신호를 다시 보내도 도장·조각을 지급하지 않는다.
  function relaySlot(tier,holder) {
    const cards=kitRecord(tier);
    const friends=equipment.filter(p=>workStops.some(s=>s[0]===cards[p.friend]));
    holder.replaceChildren();
    if (friends.length<2) return;
    const record=app.state.kitRelay?.[tier];
    const last=workStops.find(s=>s[0]===record?.place);
    const sub=last ? last[1]+(record.phase===4?' · 연결한 시험표 보기':' · 이어서 맞추기') : '친구가 보낸 신호를 찾아봐요.';
    const button=el('button',{class:'entry-relay',on:{click:()=>relayTrial(tier,holder,friends)}},
      el('span',{class:'relay-friends'},equipment.map(p=>pic(p.friend+'-avatar','avatar',''))),
      el('span',{},el('b',{text:'세 친구 신호 잇기'}),el('small',{text:sub})),icon('arrow'));
    holder.append(button);
  }
  function relayTrial(tier,holder,friends) {
    const young=tier==='t1', older=tier==='t3';
    const modal=el('dialog',{class:'entry-workbench relay','aria-labelledby':'relay-title'});
    const close=app.tapAfterDrag(el('button',{class:'kit-close',on:{click:()=>modal.close()}},'닫기'));
    const who=el('span',{class:'relay-who'}),heading=el('h2',{id:'relay-title',tabindex:'-1'});
    const header=el('div',{class:'kit-header'},who,heading,close);
    const hint=el('p',{class:'kit-task'}),board=el('div'),bar=el('div',{class:'kit-controls'});
    const station=el('div',{class:'kit-play'},hint,board,bar);
    const reply=el('p',{class:'entry-kit-reply',role:'status'});
    modal.append(header,station,reply,el('p',{class:'kit-caption',text:'탐험대 이야기 · 연결판은 원정 조각과 따로 맞춰요.'}));
    const prev=app.state.kitRelay?.[tier];
    const validMark=i=>i===undefined || Number.isInteger(i)&&i>=0&&i<workStops.length;
    let run=prev && Number.isInteger(prev.phase) && prev.phase>=1 && prev.phase<=4 &&
      Number.isSafeInteger(prev.round) && prev.round>=0 && validMark(prev.cursor) && validMark(prev.light) &&
      workStops.some(s=>s[0]===prev.place) && equipment.some(p=>p.friend===prev.sender) ? {...prev} : null;
    function keep() {
      if (!app.state.kitRelay || typeof app.state.kitRelay!=='object'||Array.isArray(app.state.kitRelay)) app.state.kitRelay={};
      app.state.kitRelay[tier]={...run};
      if (save()===false) reply.textContent='이 창에서만 이어 할 수 있어요.';
    }
    function start(name,person,text,cls) {
      heading.textContent=name;
      who.replaceChildren(pic(person+'-avatar','avatar',''));
      hint.textContent=text;
      board.className='kit-scene '+cls;
      board.replaceChildren();
      bar.replaceChildren();
      reply.textContent='';
      if(modal.open) heading.focus({preventScroll:true});
      modal.scrollTop=0;
    }
    function act(label,fn) {
      const button=app.tapAfterDrag(el('button',{on:{click:fn}},label));
      bar.append(button);
      return button;
    }
    function choose() {
      start('세 친구 신호 잇기','hyu','시험표를 골라요. 휴가 방향을 찾고 온우가 비추면 최온이 연결판을 맞춰요.','relay-list');
      const cards=kitRecord(tier);
      for(const f of friends){
        const dest=workStops.find(s=>s[0]===cards[f.friend]);
        if(!dest) continue;
        const label=C.chars[f.friend].name+'의 신호 · '+dest[1];
        board.append(el('button',{on:{click:()=>{
          const round=(run?.round||0)+(run?.phase===4?1:0);
          run={place:dest[0],sender:f.friend,round,phase:1};
          keep();draw();
        }}},pic(f.friend+'-avatar','avatar',''),label,icon(dest[2])));
      }
      reply.textContent='한 신호씩 연결해요. 다시 하면 표지 위치와 홈 수가 달라져요.';
    }
    function draw(){
      if(!run) { choose();return; }
      const place=workStops.findIndex(s=>s[0]===run.place), stop=workStops[place];
      const sender=C.chars[run.sender].name;
      const sequence=run.round+equipment.findIndex(p=>p.friend===run.sender);
      const shift=sequence%workStops.length;
      const row=workStops.slice(shift).concat(workStops.slice(0,shift));
      const goal=row.indexOf(stop);
      const teeth=3+(place+sequence)%(young?3:5);
      const directions=['위','오른쪽 위','오른쪽 아래','왼쪽 아래','왼쪽 위'];
      const pin=()=>el('span',{class:'relay-state'},icon(stop[2]),stop[1]);
      function plate(lit) {
        const socket=el('span',{class:'relay-plate'+(lit?' lit':''),role:'img',
          'aria-label':lit?'연결판의 금빛 홈 '+teeth+'개':'등불이 꺼진 연결판'});
        if(lit)for(let i=0;i<teeth;i++){
          const hole=el('i',{'aria-hidden':'true'});
          hole.style.setProperty('--angle',i*360/teeth+'deg');socket.append(hole);
        }
        socket.append(icon(lit?stop[2]:'lens'));
        return socket;
      }
      function move(phase) {run.phase=phase;keep();draw();}
      if(run.phase===1) {
        start('1 · 휴의 나침반','hyu',sender+'의 '+stop[1]+' 신호예요. 바늘을 돌려 온우에게 방향을 보내요.','kit-dial relay-dial');
        const arrow=el('i',{class:'kit-needle','aria-hidden':'true'});
        board.append(arrow);
        let cursor=run.cursor??(goal+(young?1:2))%5,angle=cursor*72;
        const seals=row.map((s,i)=>{
          const seal=el('button',{class:'kit-bearing','aria-label':s[1]+' 쪽 가리키기',on:{click:()=>turn(i-cursor)}},icon(s[2]));
          seal.style.left=50+38*Math.sin(i*Math.PI*.4)+'%';
          seal.style.top=50-38*Math.cos(i*Math.PI*.4)+'%';
          if(i===goal && young) seal.classList.add('kit-goal');
          board.append(seal);
          return seal;
        });
        function turn(by) {
          cursor=(cursor+by+5)%5;
          angle+=72*by;
          arrow.style.transform='rotate('+angle+'deg)';
          seals.forEach((s,i)=>s.setAttribute('aria-pressed',String(i===cursor)));
          reply.textContent='바늘 · '+directions[cursor]+' · '+row[cursor][1];
          if(by) {run.cursor=cursor;keep();}
        }
        act('왼쪽',()=>turn(-1));
        act('방향 보내기',()=>{
          if(cursor===goal) {run.cursor=cursor;move(2);return;}
          const diff=(goal-cursor+5)%5;
          if(!older)seals[goal].classList.add('kit-goal');
          reply.textContent=row[cursor][1]+' 쪽이에요. '+(diff<=2?'오른쪽':'왼쪽')+'으로 '+(young?Math.min(diff,5-diff)+'칸 ':'')+'돌려 봐요.';
        });
        act('오른쪽',()=>turn(1));turn(0);
        return;
      }
      if(run.phase===2) {
        start('2 · 온우의 등불','onwoo','휴의 신호 · '+stop[1]+'. 금빛 표지로 등불 유리를 밀어요.','relay-lamp');
        const strip=el('div',{class:'relay-sky'});
        const lens=el('div',{class:'relay-glass','aria-hidden':'true'});
        row.forEach((s,i)=>{
          const mark=el('span',{class:'relay-mark'+(i===goal?' sent':''),title:s[1]},icon(s[2]));
          strip.append(mark);
        });
        const chamber=el('div',{class:'relay-chamber'});
        strip.append(lens);
        board.append(chamber,strip);
        const slider=el('input',{type:'range',min:0,max:4,step:1,value:run.light??(goal+2)%5,'aria-label':'온우의 등불 위치'});
        function aim(){
          const pos=Number(slider.value),on=pos===goal;
          lens.style.left=(10+20*pos)+'%';
          if(on) chamber.replaceChildren(plate(true));
          else chamber.replaceChildren(pin());
          const msg=on?(young?'금빛 홈이 '+teeth+'개예요.':'금빛 홈을 세고 최온에게 알려요.'):
            row[pos][1]+' 쪽이에요. '+(pos<goal?'오른쪽':'왼쪽')+'으로 비춰요.';
          slider.setAttribute('aria-valuetext',msg);
          reply.textContent=msg;
          run.light=pos;
          return on;
        }
        function point(e) {
          const r=strip.getBoundingClientRect();
          slider.value=String(Math.min(4,Math.max(0,Math.floor(5*(e.clientX-r.left)/r.width))));
          aim();
        }
        strip.addEventListener('pointerdown',e=>{
          if(!e.isPrimary || e.button!==0)return;
          strip.setPointerCapture(e.pointerId);
          point(e);
        });
        strip.addEventListener('pointermove',e=>{if(strip.hasPointerCapture(e.pointerId))point(e);});
        strip.addEventListener('lostpointercapture',keep);
        slider.addEventListener('input',aim);
        slider.addEventListener('change',keep);
        bar.append(slider);
        act('홈 보내기',()=>{
          if(aim())move(3);
          else reply.textContent='아직 판이 어두워요. '+reply.textContent;
        });
        aim();
        return;
      }
      if(run.phase===3){
        start('3 · 최온의 바퀴','choeon',older?'온우가 비춘 홈 수를 기억해요. 맞는 바퀴를 끼워요.':'금빛 홈 수에 맞는 바퀴를 끼워요.','relay-gear');
        board.append(plate(!older));
        if(older){
          const light=el('button',{class:'relay-reveal',on:{click:()=>{
            board.replaceChildren(plate(true));reply.textContent='온우가 다시 비췄어요. 금빛 홈을 세어 봐요.';
            bar.querySelector('button').focus({preventScroll:true});
          }}},'다시 비추기');
          board.append(light);
        }
        const options=young?2:older?4:3;
        for(let i=0;i<options;i++){
          const n=teeth-1+(i+shift+1)%options;
          const wheel=act(n+'개',()=>{
            if(n===teeth){move(4);return;}
            bar.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===wheel)));
            board.querySelector('.relay-plate').classList.add('jam');
            reply.textContent=(n<teeth?'빈 홈이 남아요. 더 큰':'톱니가 걸려요. 더 작은')+' 바퀴를 골라요.';
          });
          const rim=el('span',{class:'relay-wheel','aria-hidden':'true'});
          for(let j=0;j<n;j++){
            const tab=el('i');
            tab.style.setProperty('--angle',j*360/n+'deg');
            rim.append(tab);
          }
          wheel.prepend(rim);
        }
        reply.textContent=young?'금빛 홈 '+teeth+'개를 온우가 찾았어요.':'연결판 · '+stop[1];
        return;
      }
      start('세 친구가 이었어요','choeon',sender+'의 신호 · '+stop[1]+' · 홈 '+teeth+'개를 맞췄어요.','kit-arrived');
      board.append(el('div',{class:'kit-preview'},pic('timemachine','',''),icon(stop[2])));
      const ref=kitPassage(stop[0]);
      reply.textContent='휴의 '+directions[goal]+' 신호 → 온우의 등불 → 최온의 바퀴'+(ref?' · '+ref.ref:'');
      act('다른 신호 잇기',choose);
      act('연결판 닫기',()=>modal.close());
    }
    draw();
    modal.addEventListener('close',()=>{
      modal.remove();
      relaySlot(tier,holder);
      holder.querySelector('button')?.focus({preventScroll:true});
    },{once:true});
    document.getElementById('app').append(modal);
    modal.showModal();
  }
  function kitButton(part,tier) {
    var opener=el('button',{class:'entry-kit-start',on:{click:()=>kitTrial(part,tier,opener)}});
    kitIndicator(tier,part,opener);
    const fragment=document.createDocumentFragment(),holder=el('div',{class:'entry-relay-slot'});
    relaySlot(tier,holder);
    fragment.append(opener,holder);
    return fragment;
  }
  // 부품은 원정의 기존 완료 기록을 읽기만 한다. 왕궁 이야기와 현장 탐험은 서로 다른 칸에 남긴다.
  function renderLab(back) {
    var status = campaign.status(campaign.tier() ?? app.state.tier), road = campaign.roadStatus(status.tier);
    var group = equipment;
    var here = C.tiers[status.tier]?.id;
    var own = !here || here === app.state.tier;
    var panel = el('div', { class: 'lab-pages', 'aria-live': 'polite' });
    var machine = el('div', { class: 'lab-machine' }, pic('timemachine', '', ''));
    var intro = el('p', { class: 'lab-hint', 'aria-live': 'polite' });
    var bench = el('div',{class:'lab-kit'});
    var slots = group.map(function (part) {
      var pieces = campaign.missions.slice(part.from, part.end);
      var total = pieces.filter(function (m) { return status.done[m.id]; }).length;
      return el('button', { class: 'lab-part', 'aria-pressed': 'false', on: { click: function () { select(part); } } },
        pic(part.friend + '-avatar', 'avatar', ''), el('b', { text: C.chars[part.friend].name }),
        el('span', { text: part.name }),
        el('span', { class: 'lab-amount' }, icon(part.icon), total + '/' + pieces.length));
    });
    function select(part) {
      slots.forEach(function (b, i) { b.setAttribute('aria-pressed', String(group[i] === part)); });
      var active = campaign.missions.slice(part.from, part.end);
      var count = active.filter(function (m) { return status.done[m.id]; }).length;
      intro.textContent = C.chars[part.friend].name + '의 ' + part.name + ' · 조각 ' + count + '/' + active.length;
      machine.replaceChildren(pic('timemachine', '', ''), icon(part.icon));
      bench.replaceChildren(kitButton(part,here || app.state.tier || 't1'));
      panel.replaceChildren.apply(panel, active.map(function (m, i) {
        var done = !!status.done[m.id];
        var seen = status.palaceChapters?.[part.from + i] === true;
        var playable = done || status.current?.id === m.id;
        var text = done ? '현장 기록' : playable ? '지금 갈 곳' : '앞 탐험 뒤';
        return el(playable ? 'button' : 'div', { class: 'lab-entry', 'data-id': m.id,
          on: playable ? { click: function () { startMission(m.id); } } : {} },
          el('span', { class: 'lab-mark' }, icon(done ? 'check' : playable ? 'compass' : 'lock')),
          el('span', {}, el('b', { text: m.ordinal + ' · ' + m.title }),
            el('small', { text: m.ref + (seen ? ' · 왕궁 이야기 봄' : '') })),
          el('span', { text: text }));
      }));
    }
    var current = campaign.index(status.current?.id);
    select(group.find(function (g) { return g.from <= current && current < g.end; }) || group[2]);
    var photos = BO.returnVoyage.ownPhotos(here);
    var album = photos.length ? el('section', { class: 'lab-photos' },
      el('h3', { text: '시내산에서 찍은 사진' }),
      el('div', { class: 'campaign-prints' }, photos.map(function (photo) { return BO.returnVoyage.labPhoto(photo, here); }))) : null;
    show(el('div', { class: 'screen sky hub entry-lab' },
      el('div', { class: 'entry-mast pad' },
        el('button', { class: 'entry-back', on: { click: back } }, icon('back'), '돌아가기'),
        el('span', { text: '탐험대 이야기' }), soundButton()),
      el('div', { class: 'hub-body pad' },
        el('div', { class: 'lab-intro' }, machine,
          el('div', {}, el('h2', { text: '타임머신 연구실' }),
            el('p', { text: '친구를 눌러 조각을 살펴봐요.' }))),
        el('div', { class: 'lab-parts' }, slots),
        intro, bench, panel,
        el('p', { class: 'lab-count', text: '현장 도감 ' + status.entries + '/10 · 왕궁 이야기 ' + (status.palaceRead || 0) + '/10' }),
        road.open && road.done.lab ? el('button', { class: 'btn wide', on: { click: renderRoadEnd } }, '최현 박사에게 건넨 사진 보기')
          : campaignButton(),
        own && darknessFamilyReady() ? el('button', { class: 'btn quiet wide', on: { click: function (e) {
          openDarknessFamilyDialog(e.currentTarget);
        } } }, '아홉째 재앙 · 1분 가족 카드') : null,
        own && app.state.exodusTrail ? el('button', { class: 'btn quiet wide', on: { click: app.openExodusTrail } }, '출애굽기 수첩 열기') : null,
        album)));
  }
  function renderHub() {
    if (['#pillar','#brickfield','#horeb','#campaign'].includes(location.hash)) markScene('#home');
    var nextId = null;
    var detours = C.route.options.filter(function (option) {
      return C.scenes[option.to].alt && app.savedJourney(option.to);
    });
    C.timeline.forEach(function (n) { if (!nextId && n.playable && !app.state.done[n.id]) nextId = n.id; });
    var items = C.timeline.map(function (n, i) {
      var done = !!app.state.done[n.id];
      var link = !n.playable && linkedPlace(n);
      var cls = 'node ' + (n.playable ? 'play' : link ? 'linked' : 'locked') + (done ? ' done' : '') + (n.id === nextId ? ' next' : '');
      var dot = el('span', { class: 'dot' }, done ? icon('check') : (n.playable ? String(i + 1) : icon('lock')));
      var status = n.playable ? (done ? '다시 보기' : '출발') : '준비 중';
      if (link) {
        dot.replaceChildren(icon('journal'));
        status = link === LOCKED_ELSEWHERE[0] ? '원정으로' : '홍해로';
      }
      if (n.playable && app.savedJourney(n.id)) status = '이어서 탐험하기';
      var body = [dot,
        el('span', { class: 'tt' }, el('b', { text: n.title }), el('span', { text: n.ref })),
        el('span', { class: 'st', text: status })];
      if (!n.playable) return el('li', {}, el('button', { class: cls, 'data-locked': n.id, on: { click: function () { showLocked(n, nextId); } } }, body));
      return el('li', {}, el('button', { class: cls, on: { click: function () { depart(n.id); } } }, body));
    });
    var first = firstButton(campaignButton() || (nextId ? el('button', { class: 'btn wide', on: { click: function () { depart(nextId); } } }, C.scenes[nextId].title) : null));
    var others = [field3DLink(false), field3DLink(true), riverbankLink(), goshenLink(),
      el('button', {class:'btn wide', on:{click:openExpedition}}, '출애굽기 원정'),
      el('button', { class: 'btn wide', on: { click: function () { openPalace('hub'); } } }, '모세와 바로의 대화 · 열 재앙 영상'),
      el('button', {class:'btn wide', on:{click:app.openRedSea}}, '홍해 본편 · 바닷가에서 미리암의 노래까지'),
      el('button', {class:'btn wide', on:{click:app.openSinai}}, '시내산 본편 · 산 앞의 진영과 금송아지'),
      el('button', {class:'btn wide', on:{click:app.openWilderness}}, '광야 본편 · 마라에서 반석까지'),
      el('button', {class:'btn wide', on:{click:app.openExodusTrail}}, '홍해에서 성막까지 · 세 친구의 길 잇기')];
    others.forEach(function (b) { b.classList.add('quiet'); });
    var c = C.chars[app.state.char], t = tierInfo();
    var entryCount = (app.state.wilderness?.earned?.filter?.(v => v === true).length || 0) + (app.state.redSea && app.state.redSea.finished ? 1 : 0) + app.state.cards.length + writtenNotes().length + (app.passover.completed() ? 1 : 0);
    C.route.options.forEach(function (option) { entryCount += app.journalClues(option.to).length; });
    var progress = campaign?.status();
    var road = campaign?.roadStatus();
    var hint = progress?.started ? (progress.note || (road?.open && road.note) || '사진과 조각은 연구실에서 확인해요.')
      : '휴와 함께 강기슭을 걸으며 사진을 찍어요.';
    show(el('div', { class: 'screen sky hub entry-map' },
      el('div', { class: 'hub-head pad' },
        pic(app.state.char + '-avatar', 'avatar', ''),
        el('div', { class: 'who' }, el('b', { text: c.name + ' 탐험대원' }), el('span', { text: t.label + ' · ' + t.name })),
        el('div', { class: 'hub-actions' },
          soundButton(),
          el('button', { class: 'pillbtn', on: { click: function () { renderJournal(renderHub); } } }, icon('journal'), '일지 ' + entryCount),
          el('button', { class: 'pillbtn', on: { click: renderSetup } }, '단계'))),
      el('div', { class: 'hub-body pad' },
        el('section', { class: 'hub-now', 'aria-labelledby': 'hub-now-title' },
          el('div', { class: 'hub-hero' }, pic('timemachine', '', ''),
            el('div', {}, el('h2', { id: 'hub-now-title', text: '탐험 지도' }), el('p', { text: hint }))),
          first,
          goshenVillageButton(),
          detours.map(function (option) {
            return el('button', { class: 'btn wide', on: { click: function () { depart(option.to); } } }, option.label + ' · 이어서 탐험하기');
          })),
        routeMap(),
        kitButton(equipment.find(p=>p.friend===app.state.char)||equipment[0],app.state.tier),
        el('section', { class: 'entry-timeline' },
        el('h3', { class: 'hub-kicker', text: '출애굽기 시간표' }),
        el('ol', { class: 'tl', id: 'journey-list' }, items),
        el('p', { class: 'hub-note', text: '자물쇠를 누르면 대신 갈 곳이 나와요.' })),
        el('section', { class: 'hub-more', 'aria-labelledby': 'hub-more-title' },
          el('h3', { class: 'hub-kicker', id: 'hub-more-title', text: '다른 탐험' }), others),
        el('div', { class: 'hub-links' },
          el('button', { class: 'linkbtn', on: { click: renderTitle } }, '처음 화면'), ' · ',
          el('button', { class: 'linkbtn', on: { click: function () { app.state.routed = false; save(); renderRoute(); } } }, '목적지 다시 고르기'), ' · ',
          el('button', { class: 'linkbtn', on: { click: renderGuide } }, '구성 안내'), ' · ',
          el('button', { class: 'linkbtn', on: { click: confirmReset } }, '처음부터 다시')))));
  }
  /* 기록을 지우는 일은 되돌릴 수 없으므로, 무엇이 지워지는지 보여 주고 아이나 어른이 한 번 더 고르게 한다.
     기본 선택은 취소다. Esc·바깥 닫기·뒤로가기로 창이 닫혀도 기록은 그대로 둔다. */
  function confirmReset() {
    var trigger = document.activeElement, erase = false;
    var scenes = Object.keys(app.state.done).filter(function (id) { return app.state.done[id]; }).length;
    var cards = app.state.cards.length;
    var dialog;
    var keep = el('button', { type: 'button', class: 'btn wide', on: { click: function () { dialog.close(); } } }, '취소하고 계속하기');
    var wipe = el('button', { type: 'button', class: 'btn wide reset-wipe', on: { click: function () { erase = true; dialog.close(); } } }, '기록 지우고 새로 시작');
    dialog = el('dialog', { class: 'reset-dialog', 'aria-labelledby': 'reset-title', 'aria-describedby': 'reset-what' },
      el('h2', { id: 'reset-title', text: '기록을 지우고 처음부터 할까요?' }),
      el('p', { id: 'reset-what', text: '이 기기에 남은 탐험 기록이 지워져요. 마친 장면 ' + scenes + '곳, 말씀 카드 ' + cards + '장.' }),
      el('p', { class: 'reset-note', text: '지운 기록은 되돌릴 수 없어요.' }),
      el('div', { class: 'reset-actions' }, keep, wipe));
    function closeOnBack() { if (dialog.open) dialog.close(); }
    dialog.addEventListener('close', function () {
      window.removeEventListener('popstate', closeOnBack);
      dialog.remove();
      if (erase) { app.state = fresh(); save(); renderTitle(); }
      else if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    }, { once: true });
    window.addEventListener('popstate', closeOnBack);
    document.body.append(dialog);
    dialog.showModal();
    keep.focus();
  }
  function runScene(id, journey) {
    if (id === 'EX-00' && location.hash === '#home') markScene('#brickfield');
    if (id === 'EX-01' && location.hash === '#home') markScene('#horeb');
    app.runScene(id, renderHub, renderRoute, journey, openClueJournal);
  }
  function openClueJournal(id) {
    renderJournal(function () {
      runScene(id, app.savedJourney(id));
      var link = document.querySelector('.sheet-foot .journal-link');
      if (link) link.focus();
    }, id);
  }
  function travelTo(id, title, description) {
    var journey = app.rememberArrival(id);
    warp('시간 이동', title, description, function () { runScene(id, journey); });
  }
  function openHoreb() {
    if (!app.state.tier || !app.state.char) { renderSetup(); return; }
    var journey = app.savedJourney('EX-01');
    if (journey) runScene('EX-01', journey);
    else travelTo('EX-01', C.scenes['EX-01'].place, C.scenes['EX-01'].ref);
  }
  function depart(id) {
    var journey = app.savedJourney(id);
    if (journey) { runScene(id, journey); return; }
    if (id === 'EX-01' && !app.state.routed) { renderRoute(); return; }
    var sc = C.scenes[id];
    travelTo(id, sc.place, sc.ref);
  }

  /* ════════════ 다음 목적지 정하기 ════════════ */
  function renderRoute() {
    if (location.hash === '#brickfield') markScene('#home');
    var opts = C.route.options.map(function (o) {
      return el('button', { class: 'btn wide route-name', on: { click: function () {
        app.stopReading();
        if (o.to === 'EX-01') app.state.routed = true;
        travelTo(o.to, o.label + '의 시대로', '타임머신이 이름을 따라 시대를 찾고 있어요.');
      } } }, o.label);
    });
    /* 8~10세는 짧은 글과 '읽어 줘'. 읽어 주기는 세 이름을 단추 차례대로 똑같이 읽고, 어느 단추도 강조하거나 누르지 않는다 (고칠 곳 16). */
    var status = app.state.tier === 't1' && app.canReadAloud ? el('p', { class: 'read-status', hidden: '', role: 'status' }) : null;
    var names = C.route.options.map(function (o) { return o.label; }).join(', ');
    show(el('div', { class: 'screen sky setup pad route-screen' },
      el('div', { style: 'display:flex;justify-content:center' }, pic('timemachine', 'tm-hero', '')),
      el('h2', { text: '다음 목적지' }),
      el('p', { class: 'lead', style: 'font-size:16.5px;line-height:1.6;color:#E6ECFA', text: tx(C.route.prompt) }),
      status ? el('div', { class: 'route-read' }, app.readButton(tx(C.route.prompt) + ' ' + names + ' 가운데 하나를 눌러 보세요.', status), status) : null,
      el('div', { class: 'tier-list' }, opts),
      el('button', { class: 'btn wide quiet', on: { click: function () { app.stopReading(); renderHub(); } } }, '시간표로 돌아가기')));
  }

  /* ════════════ 탐험 일지 ════════════ */
  function pageHead(title, back, backLabel) {
    return el('div', { class: 'page-head pad' },
      el('button', { class: 'iconbtn', 'aria-label': backLabel || '돌아가기', on: { click: back } }, icon('back')),
      el('h2', { text: title }));
  }
  function writtenNotes() {
    return Object.keys(app.state.notes).filter(function (k) { return app.state.notes[k].trim(); });
  }
  function renderJournal(back, sceneId) {
    var notes = writtenNotes(), selected;
    var groups = C.route.options.map(function (option) {
      var items = app.journalClues(option.to);
      if (!items.length) return null;
      var group = app.questions.clueNotes(items, [pic(C.scenes[option.to].art, 'clue-thumb', ''), option.label + ' · 단서 ' + items.length + '개']);
      if (option.to === sceneId) { group.open = true; selected = group; }
      return group;
    }).filter(Boolean);
    show(el('div', { class: 'screen page' },
      pageHead('탐험 일지', back, sceneId ? '말씀 카드로 돌아가기' : '돌아가기'),
      el('div', { class: 'page-body pad' },
        campaign ? el('button', { class: 'btn wide onpaper', on: { click: function () { renderLab(function () { renderJournal(back, sceneId); }); } } }, '연구실 · 부품과 도감') : null,
        app.state.wilderness?.earned?.includes?.(true) ? el('button', {class:'btn wide onpaper', on:{click:() => app.openWilderness(true)}}, '광야 답사 기록과 말씀 인장') : null,
        app.state.redSea && app.state.redSea.finished ? el('details', {class:'po-record'}, el('summary', {}, '홍해 · 건너편에서 부른 노래'), app.refChip('출 14:30–31, 15:1, 15:20–21'), el('p', {}, '그날 하나님이 이스라엘을 애굽 사람의 손에서 구원하셨다. 모세와 이스라엘 자손이 하나님께 노래했다.')) : null,
        app.passover.completed() ? el('button', { class: 'btn wide onpaper', on: { click: function () { app.passover.open(function () { renderJournal(back, sceneId); }, '일지', true); } } }, '열 가지 재앙과 유월절 · 탐험 기록') : null,
        groups.length ? el('section', { class: 'journal-clues' }, el('h3', { text: '내가 찾은 단서' }), groups) : null,
        el('section', { class: 'journal-cards' }, el('h3', { text: '말씀 카드 ' + app.state.cards.length + '장' }),
          cardShelf()),
        // 빈 글쓰기 안내는 직접 글을 쓸 수 있는 단계에만 보인다. 이미 쓴 기록은 세 나이가 공유한다.
        notes.length || app.state.tier === 't3' ? el('section', { class: 'notes' }, el('h3', { text: '내가 적은 기록' }),
          notes.length ? notes.map(function (k) { return el('div', { class: 'n' }, el('small', { text: C.scenes[k].ref }), el('p', { text: app.state.notes[k] })); })
            : el('p', { class: 'empty', text: '14~19세 단계에서 장면을 마치며 적은 글이 여기에 남아요.' })) : null)));
    if (selected) selected.querySelector('summary').focus();
  }
  // 지금 열린 본편 장면에서 얻을 수 있는 말씀 카드를 시간표 순서로 놓고, 아직 못 얻은 자리는 빈 칸으로 둔다 (3D 아지트의 빈 액자처럼).
  // 얻은 카드는 장절이 함께 남는다. 우회 길에서 얻은 카드는 뒤에 이어 붙인다.
  function cardShelf() {
    var got = app.state.cards, used = {}, empty = 0;
    var shelf = [];
    C.timeline.forEach(function (n) {
      var sc = C.scenes[n.id];
      if (!n.playable || !sc || sc.alt) return;
      (sc.cards || []).forEach(function (c) {
        var mine = got.filter(function (x) { return x.ref === c.ref; })[0];
        if (mine) { used[mine.ref] = true; shelf.push(cardNode(mine, null, false)); return; }
        empty++;
        shelf.push(el('div', { class: 'vslot', 'data-scene': n.id },
          el('span', { class: 'vslot-mark', 'aria-hidden': 'true', text: '?' }),
          el('span', { class: 'vslot-say' }, el('b', { text: '빈자리' }), el('span', { text: n.title + '에서 찾아요' }))));
      });
    });
    got.forEach(function (c) { if (!used[c.ref]) shelf.push(cardNode(c, null, false)); });
    return [empty ? el('p', { class: 'vslot-count', text: '빈자리 ' + empty + '곳 · 장면을 탐험하면 채워져요.' }) : null,
      el('div', { class: 'vcards' }, shelf)];
  }

  /* ════════════ 구성 안내 (어른용) ════════════ */
  function renderGuide() {
    function sec(title) { var s = el('section', {}, el('h3', { text: title })); for (var i = 1; i < arguments.length; i++) add(s, arguments[i]); return s; }
    function table(head, rows) {
      return el('div', { class: 'tblwrap' }, el('table', {},
        el('thead', {}, el('tr', {}, head.map(function (h) { return el('th', { text: h }); }))),
        el('tbody', {}, rows.map(function (r) { return el('tr', {}, r.map(function (c) { return el('td', {}, c); })); }))));
    }
    show(el('div', { class: 'screen page' },
      pageHead('구성 안내', function () { (app.state.tier && app.state.char) ? renderHub() : renderTitle(); }),
      el('div', { class: 'page-body pad' },
        sec('탐험 지도와 시간표',
          el('p', { text: '최온(10세), 휴(13세), 온우(16세)가 타임머신을 타고 성경의 장소에서 사건을 지켜봅니다. 지도 위쪽의 열 재앙 원정에는 유월절과 맏아들의 죽음을 다루는 장면이 있습니다. 어린이가 시작하기 전에 어른이 먼저 살펴보고 함께해 주세요.' }),
          el('p', { text: '원정은 나이별로 진행 위치와 도감, 타임머신 조각을 저장합니다. 지도에서 단계를 바꾸면 그 나이의 기록을 이어서 봅니다.' }),
          el('p', { text: '지도 아래의 시간표에서는 세 이야기와 목적지를 다르게 골라 만나는 두 장면을 진행할 수 있습니다. 잠긴 이야기와 같은 주제를 별도 현장에서 탐험해도 시간표의 잠금은 유지됩니다.' })),
        sec('한 장면의 흐름',
          el('ol', { class: 'steps' },
            el('li', {}, el('span', {}, el('b', { text: '도착 ' }), '타임머신이 장소와 시대에 도착합니다.')),
            el('li', {}, el('span', {}, el('b', { text: '목격 ' }), '본문에 기록된 사건을 장절과 함께 차례로 지켜봅니다.')),
            el('li', {}, el('span', {}, el('b', { text: '관문 ' }), '본문에 근거한 질문에 답해야 다음으로 넘어갑니다.')),
            el('li', {}, el('span', {}, el('b', { text: '성경 찾기 ' }), '모르면 장절 안내를 받아 자기 성경책에서 찾습니다.')),
            el('li', {}, el('span', {}, el('b', { text: '기록 ' }), '찾은 구절이 탐험 일지의 말씀 카드로 남습니다.')))),
        sec('나이 단계별 차이',
          table(['', '8~10세', '11~13세', '14~19세'], [
            ['글', '한두 문장, 큰 글씨, 읽어 주기', '두세 문장', '본문에 가까운 서술'],
            ['질문', '그림 보고 고르기', '순서 맞추기, 고르기', '절을 스스로 찾아 적기'],
            ['성경 찾기', '장절을 알려 줌', '장절을 알려 줌', '주제만 알려 줌'],
            ['마무리', '한 문장 기도', '한 주간 실천', '기록 쓰기']
          ]),
          el('p', { text: '사실관계는 세 단계가 같고, 깊이와 표현만 달라집니다.' })),
        sec('목적지를 잘못 골랐을 때',
          el('p', { text: '첫 장면을 마치면 타임머신에 넣을 이름을 고릅니다. 모세가 아닌 이름을 고르면 실패로 처리하지 않고, 성경에 실제 있는 그 사람의 장면으로 갑니다. 그 장면도 본문 그대로 보여 주되, 가려던 곳과 다른 단서를 아이가 찾게 합니다. 이후 성경책에서 출애굽기 3장 4절을 확인하고 원래 장면으로 돌아옵니다.' }),
          table(['고른 이름', '도착하는 장면', '근거'], [
            ['여호수아', '요단 강을 건너는 백성', '수 3:1-17'],
            ['요셉', '요셉이 애굽을 다스리게 됨', '창 41:37-46']
          ]),
          el('p', { text: '바울을 골라 선교여행 장면으로 가는 경우는 성령의 말씀과 안수가 나오므로 감수 후에 넣습니다.' })),
        sec('지킨 원칙',
          el('ul', {},
            el('li', { text: '하나님은 어떤 형상으로도 그리지 않고 불, 구름, 빛만 그립니다.' }),
            el('li', { text: '하나님의 말씀은 지어내지 않고 간접 서술로만 적으며, 실제 문장은 성경책이나 말씀 두루마리에서 읽습니다.' }),
            el('li', { text: '광야 답사의 두루마리에는 개역성경(KorRV)의 본문과 장절을 함께 표시합니다.' }),
            el('li', { text: '세 아이는 끝까지 목격자이며 사건에 끼어들지 않습니다.' }),
            el('li', { text: '틀렸다는 표현, 점수, 개인 순위가 없습니다.' }),
            el('li', { text: '뜻과 적용을 묻는 질문은 감수 전이라 비워 두었습니다.' }))),
        sec('시간표 이야기의 감수 상태',
          table(['장면', '본문', '상태'], C.timeline.map(function (n) {
            return [n.title, n.ref, el('span', { class: 'badge ' + (n.playable ? 'go' : 'hold'), text: n.playable ? '시범 화면 있음' : '감수 대기' })];
          })),
          el('p', { text: '표의 감수 대기는 시간표의 이야기 카드에 해당합니다. 원정이나 홍해 현장으로 이어지는 단추는 별도 활동을 엽니다.' })),
        // 아이 시간표에서 옮겨 온 어른용 입구 (8~10세 놀이 검증 4번). 미리보기의 돌아가기는 예전처럼 시간표로 간다.
        sec('감수용 미리보기 (어른용)',
          el('p', { text: '아래 첫 단추는 열 가지 재앙과 유월절을 글과 그림으로 검토하는 어른용 입구입니다. 맏아들의 죽음을 다룹니다. 목회자 감수 전입니다.' }),
          el('p', { text: '이 미리보기는 유월절에서 보던 위치와 관찰 기록을 저장합니다. 끝까지 보면 탐험 일지에도 남습니다. 미리보기만으로 원정 조각이나 현장 도감을 얻거나 다음 재앙을 열 수는 없습니다.' }),
          app.state.tier && app.state.char
            ? el('button', { class: 'btn wide', id: 'guide-passover', on: { click: openPassoverFromHub } }, '열 가지 재앙과 유월절 · 감수용 미리보기')
            : el('p', { text: '처음 화면에서 타임머신을 타고 단계를 고르면 이 자리에 미리보기 단추가 생깁니다.' }),
          // 손질-04: 자료는 있지만 시간표에서 아직 열지 않은 장면(잠긴 초안)마다 단추를 저절로 만든다.
          reviewScenes().length && app.state.tier && app.state.char ? [
            el('p', { id: 'guide-review-note', text: '아래 장면 번호(EX)가 붙은 단추는 목회자 감수 전인 시간표 초안을 엽니다. 초안을 끝까지 검토해도 시간표의 잠금은 그대로이며 완료 표시, 이어 하기, 말씀 카드와 기록은 저장되지 않습니다.' }),
            reviewScenes().map(function (n) {
              return el('button', { class: 'btn wide', 'data-review': n.id, on: { click: function () { openReview(n.id); } } }, n.id + ' ' + n.title + ' · 감수용 미리보기');
            })] : null))));
  }
  // 손질-04: 감수용 미리보기 (잠긴 초안). 주소 #preview-EX-02 처럼 장면 번호를 붙여도 바로 연다.
  function reviewScenes() {
    return C.timeline.filter(function (n) { return !n.playable && Object.prototype.hasOwnProperty.call(C.scenes, n.id); });
  }
  function openReview(id) {
    var sc = reviewScenes().some(function (n) { return n.id === id; }) ? C.scenes[id] : null;
    if (!sc) { entrance(); return; }
    if (!app.state.tier || !app.state.char) { markScene('#preview-' + id); renderSetup(); return; }
    markScene('#preview-' + id);
    function back() { app.stopReading(); markScene('#home'); renderGuide(); }
    warp('감수용 미리보기', sc.place, sc.ref, function () {
      app.runScene(id, back, back, { id: id, tier: app.state.tier, step: 'arrive', preview: true }, function () {});
    });
  }

  // 외부의 같은 페이지 링크도 새 입구로 진입한다. 내부 이동은 replaceState라 이 이벤트를 보내지 않는다.
  window.addEventListener('hashchange', function () {
    if (['#home','#campaign','#brickfield','#horeb','#pillar','#palace','#palace-first','#palace-frogs','#palace-dust','#palace-flies','#palace-cattle','#palace-kiln','#palace-hail','#palace-locust','#palace-darkness','#palace-midnight','#passover','#passover-room','#redsea','#redsea-coast','#redsea-walk','#redsea-drum','#wilderness','#marah','#elim','#manna','#manna-rest','#rock','#sinai','#sinai-camp','#calf','#exodus','#road-sea','#road-desert','#road-sinai','#road-tent','#road-lab','#covenant','#tablets','#curtains','#elim-record','#manna-record','#rock-record','#coast-record','#passage-record','#miriam-record','#sinai-record','#calf-record','#tabernacle','#nile',''].includes(location.hash) || /^#preview-/.test(location.hash)) location.reload();
  });
  if (location.hash === '#nile' || (!location.hash && document.body.dataset.start === 'nile')) app.openNile();
  else if (location.hash === '#brickfield') {
    if (app.state.tier && app.state.char) depart('EX-00'); else renderSetup();
  }
  else if (location.hash === '#horeb') openHoreb();
  else if (/^#preview-/.test(location.hash)) openReview(location.hash.slice(9));
  else if (location.hash === '#pillar') app.openPillars();
  else if (location.hash === '#calf') openField(true,false,'calf');
  else if (location.hash === '#sinai-camp') openField(true,false,'sinai');
  else if (location.hash === '#sinai') app.openSinai();
  else if (location.hash === '#manna-rest') openField(false,false,'sabbath');
  else if (['#marah','#elim','#manna','#rock'].includes(location.hash)) openField(false,false,location.hash.slice(1));
  else if (location.hash === '#wilderness') app.openWilderness();
  else if (location.hash === '#redsea-walk') app.openRedSea('walk');
  else if (location.hash === '#redsea-drum') app.openRedSea('drum');
  else if (location.hash === '#redsea-coast') app.openRedSea(true);
  else if (location.hash === '#redsea') app.openRedSea();
  else if (location.hash === '#calf-record') app.exodusTrail.previewCalf();
  else if (location.hash === '#sinai-record') app.exodusTrail.previewSinai();
  else if (location.hash === '#miriam-record') app.exodusTrail.previewMiriam();
  else if (location.hash === '#passage-record') app.exodusTrail.previewPassage();
  else if (location.hash === '#coast-record') app.exodusTrail.previewCoast();
  else if (location.hash === '#rock-record') app.exodusTrail.previewRock();
  else if (location.hash === '#manna-record') app.exodusTrail.previewManna();
  else if (location.hash === '#elim-record') app.exodusTrail.previewElim();
  else if (location.hash === '#curtains') app.exodusTrail.previewCurtains();
  else if (location.hash === '#tablets') app.exodusTrail.previewTablets();
  else if (location.hash === '#covenant') app.exodusTrail.previewCovenant(entrance);
  else if (location.hash === '#tabernacle') app.exodusTrail.open(entrance,false,false,false,true);
  else if (location.hash === '#exodus') app.openExodusTrail();
  else if (location.hash === '#passover-room') app.openPassoverRoom(true);
  else if (location.hash === '#passover') app.passover.open(entrance, '탐험 입구');
  else if (location.hash === '#home') entrance();
  else if (location.hash === '#campaign' && campaign) renderCampaign();
  else if (campaign && campaign.legs.some(function (l) { return location.hash === '#' + l.hash; })) {
    startLeg(campaign.legs.filter(function (l) { return location.hash === '#' + l.hash; })[0].id, true);
  }
  else if (campaign && campaign.missions.some(function (m) { return m.page === 'home' && location.hash === '#' + m.hash && campaign.status().at === m.id; })) {
    // 원정에서 이어 온 재앙이면 고른 나이로 그 재앙을 연다. (원정 밖에서 주소로 연 왕궁 기록은 아래의 예전 길로 간다.)
    startMission(campaign.status().at);
  }
  else if (location.hash === '#palace-first') openPalace('hub',0);
  else if (location.hash === '#palace-frogs') openPalace('hub',1);
  else if (location.hash === '#palace-dust') openPalace('hub',2);
  else if (location.hash === '#palace-flies') openPalace('hub',3);
  else if (location.hash === '#palace-cattle') openPalace('hub',4);
  else if (location.hash === '#palace-kiln') openPalace('hub',5);
  else if (location.hash === '#palace-hail') openPalace('hub',6);
  else if (location.hash === '#palace-locust') openPalace('hub',7);
  else if (location.hash === '#palace-darkness') openPalace('hub',8);
  else if (location.hash === '#palace-midnight') openPalace('hub',9);
  else if (location.hash === '#palace' || document.body.dataset.start === 'palace') {
    openPalace(app.palace.resuming() ? app.state.palace.from : 'hub');
  }
  else renderTitle();
})();
