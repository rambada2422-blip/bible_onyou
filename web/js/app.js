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
  app.openGoshen = function () {
    // 웹 폴더를 그대로 서비스할 때는 소스 입구, 배포판에서는 오프라인 묶음을 연다.
    const source = Array.from(document.scripts).some(script => script.src.endsWith('/js/app.js'));
    location.assign(source ? 'goshen/index.html' : 'goshen.html');
  };
  app.openRiverbank = function () {
    const source = Array.from(document.scripts).some(script => script.src.endsWith('/js/app.js'));
    location.assign((source ? 'goshen/index.html' : 'goshen.html') + '?mission=riverbank');
  };
  function riverbankLink() {
    return el('button',{class:'btn wide',on:{click:app.openRiverbank}},'첫째 재앙 · 강물과 강기슭 탐사');
  }
  function prologueLink() {
    const source = Array.from(document.scripts).some(script => script.src.endsWith('/js/app.js'));
    const path = source ? '../web3d/index.html' : 'preview3d.html';
    return el('button', {class:'btn wide', on:{click:() => location.assign(path + '?mission=prologue')}}, '프롤로그 · 휴와 호렙 첫 탐사');
  }
  function goshenLink() {
    return el('button', {class:'btn wide', on:{click:app.openGoshen}}, '휴와 담길 탐사 · 넷째 재앙');
  }
  function openExpedition() { location.assign('expedition.html'); }

  /* ════════════ 열 재앙 원정 (첫째 재앙부터 유월절의 출발까지 한 줄로) ════════════ */
  var campaign = window.OnyouCampaign;
  var campaignChapters = { hail: 6, locusts: 7, darkness: 8, passover: 9 };
  // 원정에서 고른 나이를 이 화면에서도 쓴다. 주인공을 고른 적이 없으면 그 나이의 기본 주인공으로 둔다.
  function adoptCampaignTier() {
    var index = campaign ? campaign.tier() : null;
    if (index === null) return;
    var tier = C.tiers[index];
    if (app.state.tier === tier.id && app.state.char) return;
    if (app.state.tier !== tier.id) { delete app.state.journey; delete app.state.pausedJourneys; }
    app.state.tier = tier.id;
    if (!app.state.char) app.state.char = tier.char;
    save();
  }
  // 일곱째~열째 재앙과 유월절 방의 저장은 기기에 한 칸뿐이다. 다른 나이가 원정을 이어 가면 장비와 표식을 새로 모은다.
  // (그 나이가 이미 마친 재앙의 조각과 도감은 원정 기록에 나이별로 남아 있다.)
  function keepOneTravelerKit() {
    var tier = app.state.tier;
    if (app.state.campaignTier && app.state.campaignTier !== tier) {
      var palace = app.state.palace;
      if (palace) ['hailVisit', 'locustVisit', 'darknessVisit', 'midnightVisit', 'hailShade', 'hailMarks', 'locustMarks',
        'darknessMarks', 'midnightMarks', 'midnightPack'].forEach(function (key) { delete palace[key]; });
      if (app.state.passover) delete app.state.passover.tourRoom;
    }
    app.state.campaignTier = tier;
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
    var photos = BO.returnVoyage.ownPhotos();
    show(settle(el('div', { class: 'screen sky hub campaign' },
      el('div', { class: 'hub-body pad campaign-card', id: 'road-sinai-card' },
        el('p', { class: 'campaign-eyebrow', text: '후반 원정 · 시내산' }),
        el('h2', { tabindex: '-1', text: '시내산에서 찍은 사진' }),
        el('div', { class: 'campaign-prints' }, photos.map(function (photo) { return photoFigure(photo, photo.label); })),
        el('p', { text: '『탐험대 이야기』 세 친구가 시내산에서 직접 찍은 사진이에요. 돌아갈 때 이 가운데 한 장을 골라 연구실로 가져가요.' }),
        el('p', { class: 'hub-note', id: 'road-reward', 'data-first': String(first),
          text: (first ? '여정 기록 한 장을 얻었어요. ' : '이 구간의 여정 기록은 이미 받았어요. ') + roadRewardText() }),
        el('button', { class: 'btn wide', id: 'road-next', on: { click: function () { startLeg('tent'); } } }, '성막으로 떠나기'),
        el('button', { class: 'btn plain wide', on: { click: renderCampaign } }, '원정 화면으로')))));
  }
  // 연구실에 사진을 건넨 뒤: 수첩에 남은 사진 한 장과 세 친구가 걸어온 길.
  function renderRoadEnd() {
    markScene('#campaign');
    var road = campaign.roadStatus(), first = campaign.status();
    var trip = app.state.exodusTrail && app.state.exodusTrail.tentRecord && app.state.exodusTrail.tentRecord.trip;
    var photo = road.marks.photo || (trip && trip.delivered ? trip.photo : null);
    var lines = (road.marks.sea ? campaign.seaLines(road.marks.sea).slice(0, 1) : [])
      .concat(road.marks.desert ? campaign.desertLines(road.marks.desert).slice(0, 1) : []);
    show(settle(el('div', { class: 'screen sky hub campaign' },
      el('div', { class: 'hub-body pad campaign-card', id: 'road-end' },
        el('p', { class: 'campaign-eyebrow', text: '『탐험대 이야기』 · 최현 박사의 연구실' }),
        el('h2', { tabindex: '-1', text: '수첩에 남은 사진 한 장' }),
        photoFigure(photo, '시내산에서 직접 찍어 최현 박사에게 건넨 사진' + (photo && BO.sinaiField.views[photo.scene] ? ' · ' + BO.sinaiField.views[photo.scene].name : ''), 'road-photo'),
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
  function renderDarknessFamily(parent) {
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
    body.push(onwardButton('darkness'),
      el('button', { class: 'btn plain wide', id: 'campaign-family-turn', on: { click: function () { renderDarknessFamily(!parent); } } },
        parent ? '아이의 가족 카드' : '보호자와 읽기'),
      el('button', { class: 'btn plain wide', on: { click: renderCampaign } }, '원정 화면으로'));
    show(settle(el('div', { class: 'screen sky hub campaign' },
      el('div', { class: 'hub-body pad campaign-card', id: 'campaign-family-card', 'data-view': parent ? 'parent' : 'child' }, body))));
  }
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
    var status = campaign.status(), current = status.current;
    var road = campaign.roadStatus(), leg = road.open ? road.current : null;
    var rows = campaign.missions.map(function (m, i) {
      var done = !!status.done[m.id], now = current && current.id === m.id, open = done || now;
      var cls = 'node ' + (open ? 'play' : 'locked') + (done ? ' done' : '') + (now ? ' next' : '');
      var body = [el('span', { class: 'dot' }, done ? icon('check') : open ? String(i + 1) : icon('lock')),
        el('span', { class: 'tt' }, el('b', { text: m.ordinal + ' 재앙 · ' + m.title }), el('span', { text: m.ref })),
        el('span', { class: 'st', text: done ? '다시 보기' : now ? (status.note ? '이어 하기' : '탐험 시작') : '앞 재앙 뒤에 열려요' })];
      if (!open) return el('li', {}, el('div', { class: cls }, body));
      return el('li', {}, el('button', { class: cls, 'data-campaign-mission': m.id, on: { click: function () { startMission(m.id); } } }, body));
    });
    var lead = !status.started ? '나일강에서 시작해 유월절의 밤을 지나 애굽을 떠나는 길까지, 세 친구와 차례로 따라가요.'
      : current ? (status.note ? '하던 일 · ' + status.note : current.intro)
      : status.departed ? (road.note ? '하던 일 · ' + road.note : leg ? leg.intro : '『탐험대 이야기』 세 친구가 사진 한 장을 들고 연구실로 돌아왔어요.')
      : '『탐험대 이야기』 열 재앙의 기록을 모두 남겼어요. 백성이 떠날 때 세 친구도 뒤따라요.';
    var go = current ? el('button', { class: 'btn wide', id: 'campaign-continue', on: { click: function () { startMission(current.id); } } },
      (status.started ? '이어 하기 · ' : '탐험 시작 · ') + current.ordinal + ' 재앙 · ' + current.title)
      : !status.departed ? el('button', { class: 'btn wide', id: 'campaign-continue', on: { click: function () { openTourRoom('depart'); } } }, '떠나는 길로')
      : el('div', { id: 'campaign-departed' },
        leg ? el('button', { class: 'btn wide', id: 'road-continue', on: { click: function () { startLeg(leg.id); } } },
          (road.started ? '이어 하기 · ' : '탐험 시작 · ') + leg.title)
          : el('button', { class: 'btn wide', id: 'road-album', on: { click: renderRoadEnd } }, '수첩에 남은 사진 보기'),
        el('button', { class: 'btn plain wide', on: { click: function () { app.openPillars(); } } }, '구름 기둥과 불 기둥 따라가기'));
    var legRows = !road.open ? null : campaign.legsFor().map(function (l, i) {
      var done = !!road.done[l.id], now = leg && leg.id === l.id, open = done || now;
      var cls = 'node ' + (open ? 'play' : 'locked') + (done ? ' done' : '') + (now ? ' next' : '');
      var body = [el('span', { class: 'dot' }, done ? icon('check') : open ? String(i + 1) : icon('lock')),
        el('span', { class: 'tt' }, el('b', { text: l.title }), el('span', { text: l.ref })),
        el('span', { class: 'st', text: done ? '다시 보기' : now ? (road.note ? '이어 하기' : '탐험 시작') : '앞 구간 뒤에 열려요' })];
      if (!open) return el('li', {}, el('div', { class: cls }, body));
      return el('li', {}, el('button', { class: cls, 'data-road-leg': l.id, on: { click: function () { startLeg(l.id); } } }, body));
    });
    show(el('div', { class: 'screen sky hub campaign' },
      el('div', { class: 'hub-head pad' },
        el('div', { class: 'who' }, el('b', { text: legRows ? '출애굽 원정' : '열 재앙 원정' }),
          el('span', { text: status.tier === null ? '나이는 첫째 재앙에서 골라요' : campaign.ages[status.tier] + ' 탐험대' })),
        el('div', { class: 'hub-actions' },
          el('button', { class: 'pillbtn', on: { click: function () { markScene('#home'); renderTitle(); } } }, '처음 화면'))),
      el('div', { class: 'hub-body pad' },
        el('div', { class: 'hub-hero' }, pic('timemachine', '', ''),
          el('div', {}, el('h2', { text: current ? current.ordinal + ' 재앙 · ' + current.title
            : !status.departed ? '떠나는 길 앞에서' : leg ? (road.started ? leg.title : '애굽을 떠나다') : '연구실로 돌아오다' }),
            el('p', { id: 'campaign-note', text: lead }))),
        go,
        legRows ? el('p', { class: 'hub-note', id: 'road-rewards', text: roadRewardText() }) : null,
        legRows ? el('ol', { class: 'tl', id: 'road-list' }, legRows) : null,
        el('p', { class: 'hub-note', id: 'campaign-rewards', text: '타임머신 부속 조각 ' + status.parts + '/10 · 도감 기록 ' + status.entries + '/10' }),
        el('ol', { class: 'tl', id: 'campaign-list' }, rows))));
  }
  app.openCampaign = renderCampaign;
  function renderTitle() {
    show(el('div', { class: 'screen sky title-screen pad' },
      el('div', { class: 'title-top' },
        el('div', { class: 'eyebrow', text: '출애굽기 편 · ' + C.version }),
        el('h1', { class: 'game-title', text: '성경 탐험대' }),
        el('p', { class: 'game-sub', text: '타임머신을 타고 성경의 그 자리로' })),
      el('div', {},
        pic('timemachine', 'tm-hero', '타임머신'),
        el('div', { class: 'trio' },
          pic('choeon-full', '', '최온'), pic('onwoo-full', '', '온우'), pic('hyu-full', '', '휴'))),
      el('div', { class: 'title-actions' },
        campaignButton(), prologueLink(), riverbankLink(), goshenLink(),
        el('button', {class:'btn wide', on:{click:openExpedition}}, '구름을 따라 · 출애굽기 원정'),
        el('button', { class: 'btn wide', on: { click: function () { (app.state.tier && app.state.char) ? continueJourney() : renderSetup(); } } },
          (app.state.tier && app.state.char) ? '이어서 탐험하기' : '탐험 시작'),
        app.wilderness.inMountain() ? el('button', {class:'btn wide quiet', on:{click:app.openSinai}}, '시내산 본편 이어 보기') : null,
        app.state.wilderness ? el('button', {class:'btn wide quiet', on:{click:app.openWilderness}}, '광야 본편 이어 보기') : null,
        app.state.redSea ? el('button', {class:'btn wide quiet', on:{click:app.openRedSea}}, '홍해 본편 이어 보기') : null,
        app.state.exodusTrail ? el('button', {class:'btn wide quiet', on:{click:app.openExodusTrail}}, '세 친구의 길 잇기 계속하기') : null,
        el('button', { class: 'btn wide quiet', on: { click: renderGuide } }, '구성 안내 (선생님·부모님용)'))));
  }

  /* ════════════ 단계·주인공 고르기 ════════════ */
  function renderSetup() {
    var tier = app.state.tier, ch = app.state.char, picked = !!app.state.char;
    var line = el('p', { class: 'char-line' });
    var go = el('button', { class: 'btn wide', on: { click: function () {
      if (tier !== app.state.tier) {
        delete app.state.journey;
        delete app.state.pausedJourneys;
      }
      app.state.tier = tier; app.state.char = ch; save();
      if (location.hash === '#brickfield') depart('EX-00');
      else if (location.hash === '#horeb') openHoreb();
      else if (location.hash === '#pillar') depart('EX-09'); else renderHub();
    } } }, '출발 준비 완료');
    var tierBtns = C.tiers.map(function (t) {
      return el('button', { class: 'tier', 'aria-pressed': 'false', on: { click: function () { tier = t.id; if (!picked) ch = t.char; sync(); } } },
        el('span', { class: 'age', text: t.label }), el('span', { class: 'nm', text: t.name }), el('span', { class: 'ds', text: t.desc }));
    });
    var ids = ['choeon', 'hyu', 'onwoo'];
    var charBtns = ids.map(function (id) {
      var c = C.chars[id];
      return el('button', { class: 'char', 'aria-pressed': 'false', on: { click: function () { ch = id; picked = true; sync(); } } },
        pic(id + '-full', '', ''), el('span', { class: 'nm', text: c.name }), el('span', { class: 'ag', text: c.age + '살' }));
    });
    function sync() {
      C.tiers.forEach(function (t, i) { tierBtns[i].setAttribute('aria-pressed', String(t.id === tier)); });
      ids.forEach(function (id, i) { charBtns[i].setAttribute('aria-pressed', String(id === ch)); });
      line.textContent = ch ? C.chars[ch].name + ': “' + C.chars[ch].line + '”' : '함께 갈 친구를 골라 주세요.';
      go.disabled = !(tier && ch);
    }
    sync();
    show(el('div', { class: 'screen sky setup pad' },
      el('h2', { text: '몇 살 탐험대인가요?' }),
      el('p', { class: 'lead', text: '같은 장면을 보지만 질문과 성경 찾는 방법이 달라져요.' }),
      el('div', { class: 'tier-list' }, tierBtns),
      el('h2', { text: '누가 되어 탐험할까요?' }),
      el('div', { class: 'char-row' }, charBtns),
      line, go));
  }

  /* ════════════ 시간표 ════════════ */
  /* 8~10세 검증 고칠 곳 4·8 (동시10-07): 아이 시간표에서 먼저 보이는 행동은 '다음 탐험' 단추 하나다.
     감수용 미리보기는 어른의 구성 안내로 옮겼다. 잠긴 칸도 눌리며, 준비 상태와 지금 갈 수 있는 곳을 알려 준다. */
  // 2D 장면은 아직 없지만 같은 때의 일을 이 게임의 다른 탐험에서 따라갈 수 있는 칸.
  // 근거: 열 재앙 원정은 출 7:14–12:42 (campaign.js의 열 재앙), 홍해 본편은 출 14:2–15:21 (red-sea.js).
  var elsewhere = { 'EX-06': 'campaign', 'EX-07': 'campaign', 'EX-08': 'campaign', 'EX-10': 'redSea', 'EX-11': 'redSea', 'EX-12': 'redSea' };
  var elsewhereWays = {
    campaign: { st: '열 재앙 원정', say: '이때의 일은 ‘열 재앙 원정’에서 첫째 재앙부터 차례로 따라가요.', go: '열 재앙 원정으로 가기',
      open: function () { renderCampaign(); } },
    redSea: { st: '홍해 바닷가', say: '이때의 일은 홍해 바닷가 탐험에서 따라가요.', go: '홍해 바닷가로 가기',
      open: function () { app.openRedSea(); } }
  };
  function wayFor(id) { var key = elsewhere[id]; return key === 'campaign' && !campaign ? null : key ? elsewhereWays[key] : null; }
  // 다음에 실제로 걸어 들어갈 곳 하나. 하던 탐험이 먼저다. 없으면 감수가 필요 없다고 분류한 2D 세 장면을 시간표 순서로,
  // 그다음 열 재앙 원정과 후반 원정이다 (재앙과 심판·장자의 죽음은 규칙서 3.5 감수 필수 주제라 아이에게 먼저 권하지 않는다).
  function nextStop() {
    var plague = campaign ? campaign.status() : null, road = campaign ? campaign.roadStatus() : null;
    function scene(n, going) {
      return { node: n.id, scene: true, kicker: going ? '하던 탐험' : '다음 탐험', title: n.title, ref: n.ref,
        go: going ? '이어서 탐험하기' : '출발', open: function () { depart(n.id); } };
    }
    function plagues() {
      var now = plague.current;
      return { node: 'EX-06', kicker: (plague.started ? '하던 탐험' : '다음 탐험') + ' · 열 재앙 원정',
        title: now ? now.ordinal + ' 재앙 · ' + now.title : '떠나는 길 앞에서', ref: now ? now.ref : '',
        go: plague.started ? '이어서 탐험하기' : '출발', open: renderCampaign };
    }
    function roadLeg() {
      var now = road.current;
      // 시간표의 홍해 칸은 홍해 본편으로 안내하므로, 원정의 구간에는 칸 표시를 붙이지 않는다.
      return { node: null, kicker: (road.started ? '하던 탐험' : '다음 탐험') + ' · 출애굽 원정',
        title: now.title, ref: now.ref, go: road.started ? '이어서 탐험하기' : '출발', open: renderCampaign };
    }
    var playable = C.timeline.filter(function (n) { return n.playable; });
    var going = playable.filter(function (n) { return !!app.savedJourney(n.id); })[0];
    if (going) return scene(going, true);
    if (plague && plague.started && !plague.departed) return plagues();
    if (road && road.open && road.started && !road.finished) return roadLeg();
    var todo = playable.filter(function (n) { return !app.state.done[n.id]; })[0];
    if (todo) return scene(todo, false);
    if (plague && !plague.departed) return plagues();
    if (road && road.open && !road.finished) return roadLeg();
    return null;
  }
  function nextCard(stop) {
    if (!stop) return el('p', { class: 'hub-next-done', id: 'hub-next-done', text: '시간표의 장면을 모두 탐험했어요. 아래의 다른 탐험도 골라 보세요.' });
    return el('button', { class: 'hub-next', id: 'hub-next', on: { click: stop.open } },
      el('span', { class: 'kick', text: stop.kicker }),
      el('b', { text: stop.title }),
      stop.ref ? el('span', { class: 'where', text: stop.ref }) : null,
      el('span', { class: 'go', text: stop.go }));
  }
  // 잠긴 칸을 누르면: 준비 상태와 지금 갈 수 있는 곳을 보여 준다. 닫으면 시간표 그대로 돌아온다 (기록은 건드리지 않는다).
  function lockedInfo(n) {
    var trigger = document.activeElement, dialog, then = null;
    var way = wayFor(n.id), stop = way ? null : nextStop();
    var go = way ? el('button', { type: 'button', class: 'btn wide', on: { click: function () { then = way.open; dialog.close(); } } }, way.go)
      : stop ? el('button', { type: 'button', class: 'btn wide', on: { click: function () { then = stop.open; dialog.close(); } } }, '지금 갈 수 있는 곳: ' + stop.title)
      : null;
    var back = el('button', { type: 'button', class: 'btn wide tl-back', on: { click: function () { dialog.close(); } } }, '시간표로 돌아가기');
    dialog = el('dialog', { class: 'tl-dialog', 'aria-labelledby': 'tl-dialog-title', 'aria-describedby': 'tl-dialog-say' },
      el('h2', { id: 'tl-dialog-title', text: n.title }),
      el('p', { class: 'tl-dialog-ref' }, el('span', { class: 'ref', text: n.ref })),
      el('p', { id: 'tl-dialog-say', text: way ? way.say : '이 장면은 아직 준비 중이에요.' + (stop ? ' 지금은 이곳으로 갈 수 있어요.' : '') }),
      el('div', { class: 'tl-dialog-actions' }, go, back));
    function closeOnBack() { if (dialog.open) dialog.close(); }
    dialog.addEventListener('close', function () {
      window.removeEventListener('popstate', closeOnBack);
      dialog.remove();
      if (then) then();
      else if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    }, { once: true });
    window.addEventListener('popstate', closeOnBack);
    document.body.append(dialog);
    dialog.showModal();
    (go || back).focus();
  }
  function renderHub() {
    if (['#pillar','#brickfield','#horeb'].includes(location.hash)) markScene('#home');
    var detours = C.route.options.filter(function (option) {
      return C.scenes[option.to].alt && app.savedJourney(option.to);
    });
    var stop = nextStop();
    var items = C.timeline.map(function (n, i) {
      var done = !!app.state.done[n.id], way = n.playable ? null : wayFor(n.id);
      var cls = 'node ' + (n.playable ? 'play' : way ? 'link' : 'locked') + (done ? ' done' : '') + (stop && n.id === stop.node ? ' next' : '');
      var dot = el('span', { class: 'dot' }, done ? icon('check') : (n.playable || way ? String(i + 1) : icon('lock')));
      var status = n.playable ? (done ? '다시 보기' : '출발') : way ? way.st : '준비 중';
      if (n.playable && app.savedJourney(n.id)) status = '이어서 탐험하기';
      var body = [dot,
        el('span', { class: 'tt' }, el('b', { text: n.title }), el('span', { text: n.ref })),
        el('span', { class: 'st', text: status })];
      if (!n.playable) return el('li', {}, el('button', { class: cls, 'data-node': n.id, 'aria-haspopup': 'dialog', on: { click: function () { lockedInfo(n); } } }, body));
      return el('li', {}, el('button', { class: cls, 'data-node': n.id, on: { click: function () { depart(n.id); } } }, body));
    });
    var c = C.chars[app.state.char], t = tierInfo();
    // 8~10세 일지는 14~19세의 서술란을 보여 주지 않으므로 그 수도 세지 않는다 (기록은 저장에 그대로 남는다).
    var entryCount = (app.state.wilderness?.earned?.filter?.(v => v === true).length || 0) + (app.state.redSea && app.state.redSea.finished ? 1 : 0) + app.state.cards.length + (app.state.tier === 't1' ? 0 : writtenNotes().length) + (app.passover.completed() ? 1 : 0);
    C.route.options.forEach(function (option) { entryCount += app.journalClues(option.to).length; });
    show(el('div', { class: 'screen sky hub timeline' },
      el('div', { class: 'hub-head pad' },
        pic(app.state.char + '-avatar', 'avatar', ''),
        el('div', { class: 'who' }, el('b', { text: c.name + ' 탐험대원' }), el('span', { text: t.label + ' · ' + t.name })),
        el('div', { class: 'hub-actions' },
          el('button', {class:'pillbtn', on:{click:openExpedition}}, '출애굽기 원정'),
          el('button', { class: 'pillbtn', on: { click: function () { renderJournal(renderHub); } } }, icon('journal'), '일지 ' + entryCount),
          el('button', { class: 'pillbtn', on: { click: renderSetup } }, '단계'))),
      el('div', { class: 'hub-body pad' },
        el('div', { class: 'hub-hero' },
          pic('timemachine', '', ''),
          el('div', {}, el('h2', { text: '출애굽기 시간표' }),
            el('p', { text: '열린 장면은 원하는 순서로 둘러볼 수 있어요.' }))),
        detours.map(function (option) {
          return el('button', { class: 'btn wide', on: { click: function () { depart(option.to); } } }, option.label + ' · 이어서 탐험하기');
        }),
        nextCard(stop),
        el('ol', { class: 'tl', id: 'journey-list' }, items),
        el('section', { class: 'hub-more', 'aria-labelledby': 'hub-more-title' },
          el('h3', { id: 'hub-more-title', text: '다른 탐험' }),
          campaignButton(), prologueLink(), riverbankLink(), goshenLink(),
          el('button', { class: 'btn wide', on: { click: function () { openPalace('hub'); } } }, '모세와 바로의 대화 · 열 재앙 영상'),
          el('button', {class:'btn wide', on:{click:app.openRedSea}}, '홍해 본편 · 바닷가에서 미리암의 노래까지'),
          el('button', {class:'btn wide', on:{click:app.openSinai}}, '시내산 본편 · 산 앞의 진영과 금송아지'),
          el('button', {class:'btn wide', on:{click:app.openWilderness}}, '광야 본편 · 마라에서 반석까지'),
          el('button', {class:'btn wide', on:{click:app.openExodusTrail}}, '홍해에서 성막까지 · 세 친구의 길 잇기')),
        el('div', { class: 'hub-links' },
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
      return el('button', { class: 'btn wide', on: { click: function () {
        if (o.to === 'EX-01') app.state.routed = true;
        travelTo(o.to, o.label + '의 시대로', '타임머신이 이름을 따라 시대를 찾고 있어요.');
      } } }, o.label);
    });
    show(el('div', { class: 'screen sky setup pad' },
      el('div', { style: 'display:flex;justify-content:center' }, pic('timemachine', 'tm-hero', '')),
      el('h2', { text: '다음 목적지' }),
      el('p', { class: 'lead', style: 'font-size:16.5px;line-height:1.6;color:#E6ECFA', text: tx(C.route.prompt) }),
      el('div', { class: 'tier-list' }, opts),
      el('button', { class: 'btn wide quiet', on: { click: renderHub } }, '시간표로 돌아가기')));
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
    var notes = writtenNotes(), selected, young = app.state.tier === 't1';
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
        app.state.wilderness?.earned?.includes?.(true) ? el('button', {class:'btn wide onpaper', on:{click:() => app.openWilderness(true)}}, '광야 답사 기록과 말씀 인장') : null,
        app.state.redSea && app.state.redSea.finished ? el('details', {class:'po-record'}, el('summary', {}, '홍해 · 건너편에서 부른 노래'), app.refChip('출 14:30–31, 15:1, 15:20–21'), el('p', {}, '그날 하나님이 이스라엘을 애굽 사람의 손에서 구원하셨다. 모세와 이스라엘 자손이 하나님께 노래했다.')) : null,
        app.passover.completed() ? el('button', { class: 'btn wide onpaper', on: { click: function () { app.passover.open(function () { renderJournal(back, sceneId); }, '일지', true); } } }, '열 가지 재앙과 유월절 · 탐험 기록') : null,
        groups.length ? el('section', { class: 'journal-clues' }, el('h3', { text: '내가 찾은 단서' }), groups) : null,
        young ? cardSlots()
          : el('section', {}, el('h3', { text: '말씀 카드 ' + app.state.cards.length + '장' }),
            app.state.cards.length ? el('div', { class: 'vcards' }, app.state.cards.map(function (c) { return cardNode(c, null, false); }))
              : el('p', { class: 'empty', text: '장면을 탐험하면 직접 찾은 말씀이 여기에 모여요.' })),
        // 14~19세가 장면 끝에 쓰는 서술란이다. 8~10세 일지에서는 숨긴다 (적어 둔 글은 저장에 그대로 남는다).
        young ? null : el('section', { class: 'notes' }, el('h3', { text: '내가 적은 기록' }),
          notes.length ? notes.map(function (k) { return el('div', { class: 'n' }, el('small', { text: C.scenes[k].ref }), el('p', { text: app.state.notes[k] })); })
            : el('p', { class: 'empty', text: '14~19세 단계에서 장면을 마치며 적은 글이 여기에 남아요.' })))));
    if (selected) selected.querySelector('summary').focus();
  }
  /* 8~10세 검증 고칠 곳 17 (동시10-07): 지금 탐험에서 얻을 수 있는 말씀 카드의 자리를 시간표 순서로 보여 준다.
     얻은 카드는 장절과 함께, 아직 얻지 않은 자리는 빈칸으로 (3D 아지트의 빈 액자처럼). 다음에 갈 장면의 빈자리에 '다음'을 붙인다. */
  function cardSlots() {
    var owned = function (ref) { return app.state.cards.filter(function (x) { return x.ref === ref; })[0]; };
    var slots = [], refs = [], nextMarked = false, got = 0;
    // '다음'은 시간표의 다음 탐험과 같은 장면에 붙인다. 그 장면에 빈자리가 없으면 시간표 순서의 첫 빈자리.
    var stop = nextStop(), aim = stop && stop.scene ? stop.node : null;
    var open = function (n) { return C.scenes[n.id].cards.some(function (c) { return !owned(c.ref); }); };
    if (!aim || !C.timeline.some(function (n) { return n.id === aim && open(n); })) {
      aim = (C.timeline.filter(function (n) { return n.playable && open(n); })[0] || {}).id;
    }
    C.timeline.forEach(function (n) {
      if (!n.playable) return;
      C.scenes[n.id].cards.forEach(function (c) {
        refs.push(c.ref);
        var have = owned(c.ref);
        if (have) { got++; slots.push(cardNode(have, null, false)); return; }
        var next = !nextMarked && n.id === aim; if (next) nextMarked = true;
        slots.push(el('div', { class: 'vslot' + (next ? ' next' : ''), 'data-scene': n.id },
          el('span', { class: 'q', 'aria-hidden': 'true', text: '?' }),
          el('span', { class: 'tx' },
            el('b', { text: next ? '다음에 찾을 말씀' : '아직 빈자리' }),
            el('span', { text: n.title + '에서 찾아요' }))));
      });
    });
    // 목적지를 다르게 골랐을 때 돌아오는 길에 찾은 말씀은 빈 칸 없이, 얻었을 때만 뒤에 붙인다.
    var extra = app.state.cards.filter(function (c) { return refs.indexOf(c.ref) < 0; });
    return el('section', { class: 'card-slots' },
      el('h3', { text: '말씀 카드 ' + app.state.cards.length + '장' }),
      el('p', { class: 'slot-count', text: '빈자리 ' + (refs.length - got) + '곳' }),
      el('div', { class: 'vcards' }, slots, extra.map(function (c) { return cardNode(c, null, false); })));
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
        sec('이 시범 화면에서 볼 수 있는 것',
          el('p', { text: '세 아이(최온 10세, 휴 13세, 온우 16세)가 타임머신을 타고 성경의 장소에 가서 사건을 지켜봅니다. 목회자 감수가 필요 없다고 분류한 세 장면과, 목적지를 잘못 골랐을 때 가는 두 장면을 실제로 해 볼 수 있습니다.' }),
          el('p', { text: '시간표 화면의 “단계” 버튼으로 나이 단계를 바꾸면 같은 장면이 어떻게 달라지는지 비교할 수 있습니다.' })),
        // 8~10세 검증 고칠 곳 4 (동시10-07): 감수용 미리보기는 아이 시간표에서 빼고 어른이 여기서 연다.
        sec('감수용 미리보기 (선생님·부모님용)',
          el('p', { text: '열 가지 재앙과 유월절의 2D 원고를 목회자 감수 전에 살펴보는 화면입니다. 재앙과 심판, 맏아들의 죽음, 바로의 마음을 다루므로 이 입구는 아이의 시간표에서 뺐습니다. 같은 주제는 열 재앙 원정과 ‘모세와 바로의 대화 · 열 재앙 영상’에도 나옵니다.' }),
          el('button', { class: 'btn wide onpaper', id: 'guide-review-preview', on: { click: openReviewPreview } }, '열 가지 재앙과 유월절 · 감수용 미리보기')),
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
        sec('장면 목록과 상태',
          table(['장면', '본문', '상태'], C.timeline.map(function (n) {
            return [n.title, n.ref, el('span', { class: 'badge ' + (n.playable ? 'go' : 'hold'), text: n.playable ? '시범 화면 있음' : '감수 대기' })];
          })),
          el('p', { text: '아이의 시간표에서 2D 장면이 아직 없는 칸도 누를 수 있습니다. 같은 때의 일이 열 재앙 원정이나 홍해 본편에 있으면 그 이름이 보이고 그곳으로 안내합니다. 없으면 “준비 중”과 지금 갈 수 있는 곳을 보여 줍니다. 시간표의 “다음 탐험”은 감수가 필요 없다고 분류한 세 장면을 먼저 권합니다.' })))));
  }
  // 예전 시간표 입구(openPassoverFromHub)처럼, 주소가 비어 있으면 그대로 두고 연다 (새로고침하면 처음 화면의 '이어서 탐험하기'로 돌아온다).
  function openReviewPreview() {
    if (location.hash) markScene('#passover');
    app.passover.open(renderGuide, '구성 안내');
  }

  // 외부의 같은 페이지 링크도 새 입구로 진입한다. 내부 이동은 replaceState라 이 이벤트를 보내지 않는다.
  window.addEventListener('hashchange', function () {
    if (['#home','#campaign','#brickfield','#horeb','#pillar','#palace','#palace-first','#palace-frogs','#palace-dust','#palace-flies','#palace-cattle','#palace-kiln','#palace-hail','#palace-locust','#palace-darkness','#palace-midnight','#passover','#passover-room','#redsea','#redsea-coast','#redsea-walk','#redsea-drum','#wilderness','#marah','#elim','#manna','#manna-rest','#rock','#sinai','#sinai-camp','#calf','#exodus','#road-sea','#road-desert','#road-sinai','#road-tent','#road-lab','#covenant','#tablets','#curtains','#elim-record','#manna-record','#rock-record','#coast-record','#passage-record','#miriam-record','#sinai-record','#calf-record','#tabernacle','#nile',''].includes(location.hash)) location.reload();
  });
  if (location.hash === '#nile' || (!location.hash && document.body.dataset.start === 'nile')) app.openNile();
  else if (location.hash === '#brickfield') {
    if (app.state.tier && app.state.char) depart('EX-00'); else renderSetup();
  }
  else if (location.hash === '#horeb') openHoreb();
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
