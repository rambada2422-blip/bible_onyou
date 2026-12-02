/* 담길 시범은 본편의 저장과 독립된 한 화면이다. */
(function () {
  'use strict';
  const missionId=new URLSearchParams(location.search).get('mission');
  const river=missionId==='riverbank', frogs=missionId==='frogs';
  const returnScene = frogs?'#palace-frogs':river?'#palace-first':'#palace-flies';
  const ui = GoshenUI.create({returnScene});
  const sound = frogs ? FrogSound.create() : river ? RiverSound.create() : GoshenAudio.create();
  let mission, world;
  const canvas = document.getElementById('goshen-world');
  if (river || frogs) {
    document.getElementById('gs-panel').classList.add('gs-river-panel');
    document.title=(frogs?'반죽 그릇 속 개구리':'휴의 나일 강기슭 탐사')+' · 바이블 온유';
    canvas.setAttribute('aria-label',frogs?'개구리가 있는 운하와 빵 굽는 마당':'붉어진 나일강과 백성이 땅을 파는 강기슭');
  }
  try {
    world = GoshenWorld.create(canvas, {field:frogs ? FrogScenery : river ? RiverScenery : null, onFrame(info) { mission?.frame(info); }});
    mission = frogs ? FrogMission.start({world,ui,sound}) : river ? RiverMission.start({world,ui,sound}) : GoshenMission.start({world, ui, sound, content:GoshenContent, voice:sound.voice});
  } catch (error) {
    console.error(error);
    ui.panel({title:'현장을 열 수 없어요', body:'다시 열거나 두 장소의 사진 기록으로 갈 수 있어요.', choices:[
      {label:'다시 열기', run:() => location.reload()},
      {label:'두 장소 사진 보기', run:() => location.assign((window.GoshenPacked ? './' : '../') + 'index.html'+returnScene)}
    ]});
  }
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    mission?.dispose();
    world?.dispose();
    sound.dispose();
    ui.dispose();
  });
})();
