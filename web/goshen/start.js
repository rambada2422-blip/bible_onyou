/* 담길 시범은 본편의 저장과 독립된 한 화면이다. */
(function () {
  'use strict';
  // 원정 지도의 마을 창(최종판 P5)은 묶음 앞에 window.GoshenOpen='village'를 넣어 연다.
  const missionName = (typeof window.GoshenOpen === 'string' && window.GoshenOpen) || new URLSearchParams(location.search).get('mission');
  const river = missionName === 'riverbank';
  const village = missionName === 'village';
  // 마을이 원정 지도 안의 창으로 열렸으면 지도와 말을 주고받는다. 혼자 열렸으면 원정 지도로 이동한다.
  const embedded = village && window.parent !== window;
  const post = message => { try { window.parent.postMessage({type: 'onyou-village', ...message}, '*'); } catch (_) {} };
  const returnScene = river ? '#palace-first' : '#palace-flies';
  const ui = GoshenUI.create({returnScene});
  const sound = river ? RiverSound.create() : village ? VillageSound.create() : GoshenAudio.create();
  let mission, world;
  if(window.OnyouCampaign?.sound()===false&&!sound.muted)sound.setMuted(true);
  window.addEventListener('onyou-soundchange',event=>{
    if(sound.muted===event.detail){
      sound.setMuted(!event.detail);
      mission?.refreshSound();
    }
  });
  const canvas = document.getElementById('goshen-world');
  if (river) {
    document.getElementById('gs-panel').classList.add('gs-river-panel');
    document.title='휴의 나일 강기슭 탐사 · 바이블 온유';
    canvas.setAttribute('aria-label','피로 변한 나일강과 애굽 사람들이 땅을 파는 강기슭');
  }
  const mapLink = (window.GoshenPacked ? './' : '../') + 'expedition.html#road-goshen';
  if (village) {
    document.getElementById('gs-panel').classList.add('gs-river-panel');
    document.documentElement.classList.add('gs-village');
    document.title='고센 마을 탐험 · 바이블 온유';
    canvas.setAttribute('aria-label','흙집과 골목, 짐을 진 사람들이 오가는 고센 마을과 벽돌 마당');
    // 마을에서는 숨지 않는다. 숨기 단추는 감춘다.
    const hide = document.getElementById('gs-hide');
    hide.hidden = true; hide.style.display = 'none';
    for (const link of document.querySelectorAll('[data-return]')) {
      link.href = mapLink;
      link.title = '원정 지도로 돌아가기';
      if (link.classList.contains('gs-exit')) link.textContent = '원정 지도로 돌아가기';
      else link.setAttribute('aria-label', '원정 지도로 돌아가기');
    }
    if (embedded) {
      const notebook = document.createElement('button');
      notebook.type = 'button';
      notebook.id = 'gs-paper-puzzle';
      notebook.className = 'gs-nav';
      notebook.textContent = '수첩 퍼즐';
      notebook.addEventListener('click', () => post({step:'paper'}));
      document.querySelector('.gs-back').after(notebook);
    }
  }
  function openWorld(paper=false) {
    if (!world) world = GoshenWorld.create(canvas, {paper,field:river ? RiverScenery : village ? VillageScenery : null, onFrame(info) { mission?.frame(info); }});
    return world;
  }
  function unavailable(error) {
    console.error(error);
    if (village) {
      // 3D를 그릴 수 없는 기기: 원정 지도의 수레 퍼즐(2D)로 곧장 간다. 마을 기록은 지우지 않는다.
      if (embedded) return; // 아래에서 'nogl'을 한 번 보낸다.
      ui.panel({title:'마을 현장을 열 수 없어요', body:'이 기기에서는 3D 마을을 그릴 수 없어요. 원정 지도에서 같은 길을 수첩 모형으로 풀 수 있어요.', choices:[
        {label:'원정 지도로 가기', run:() => location.assign(mapLink)},
        {label:'다시 열기', run:() => location.reload()}
      ]});
      return;
    }
    ui.panel({title:'현장을 열 수 없어요', body:'다시 열거나 두 장소의 사진 기록으로 갈 수 있어요.', choices:[
      {label:'다시 열기', run:() => location.reload()},
      {label:'두 장소 사진 보기', run:() => location.assign((window.GoshenPacked ? './' : '../') + 'index.html'+returnScene)}
    ]});
  }
  function photoField(error) {
    // 3D를 그릴 수 없는 기기 (최종판 P0, 12-16): 막다른 안내 대신 같은 강기슭 미션을 장소 그림 카드로 잇는다.
    // 저장(bo_riverbank_v1)·관측틀·말씀·보상·부두 연결은 3D와 같다. 그림을 여는 것만으로는 아무것도 기록하지 않는다.
    console.warn('강기슭 3D를 열 수 없어 그림으로 엽니다.', error && error.message);
    world = RiverPhotos.create(document.getElementById('gs-field'));
    const started = RiverMission.start({world,ui,sound,photos:true});
    world.attach(started);
    return started;
  }
  try {
    if (river) {
      let field = null, failure = null;
      try { field = openWorld(); } catch (error) { failure = error; }
      mission = field ? RiverMission.start({world:field,ui,sound}) : photoField(failure);
    }
    else if (village) mission = VillageMission.start({world:openWorld(),ui,sound,embedded,post});
    else {
      // 고센의 첫 선택과 사진첩은 3D를 만들지 않고 열 수 있다.
      const cover = document.createElement('img');
      cover.className='gs-cover';cover.alt='';cover.src=GoshenContent.albumImages.goshen;
      canvas.before(cover);
      mission = GoshenMission.start({openWorld,unavailable,ui,sound,content:GoshenContent,voice:sound.voice});
    }
  } catch (error) {unavailable(error);}
  if (embedded) post({step: mission ? 'ready' : 'nogl'});
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    mission?.dispose();
    world?.dispose();
    sound.dispose();
    ui.dispose();
  });
})();
