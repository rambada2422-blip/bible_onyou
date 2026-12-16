/* 담길 시범은 본편의 저장과 독립된 한 화면이다. */
(function () {
  'use strict';
  const river = new URLSearchParams(location.search).get('mission') === 'riverbank';
  const returnScene = river ? '#palace-first' : '#palace-flies';
  const ui = GoshenUI.create({returnScene});
  const sound = river ? RiverSound.create() : GoshenAudio.create();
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
  function openWorld(paper=false) {
    if (!world) world = GoshenWorld.create(canvas, {paper,field:river ? RiverScenery : null, onFrame(info) { mission?.frame(info); }});
    return world;
  }
  function unavailable(error) {
    console.error(error);
    ui.panel({title:'현장을 열 수 없어요', body:'다시 열거나 두 장소의 사진 기록으로 갈 수 있어요.', choices:[
      {label:'다시 열기', run:() => location.reload()},
      {label:'두 장소 사진 보기', run:() => location.assign((window.GoshenPacked ? './' : '../') + 'index.html'+returnScene)}
    ]});
  }
  try {
    if (river) mission = RiverMission.start({world:openWorld(),ui,sound});
    else {
      // 고센의 첫 선택과 사진첩은 3D를 만들지 않고 열 수 있다.
      const cover = document.createElement('img');
      cover.className='gs-cover';cover.alt='';cover.src=GoshenContent.albumImages.goshen;
      canvas.before(cover);
      mission = GoshenMission.start({openWorld,unavailable,ui,sound,content:GoshenContent,voice:sound.voice});
    }
  } catch (error) {unavailable(error);}
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    mission?.dispose();
    world?.dispose();
    sound.dispose();
    ui.dispose();
  });
})();
