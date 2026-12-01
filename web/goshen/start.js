/* 담길 시범은 본편의 저장과 독립된 한 화면이다. */
(function () {
  'use strict';
  const ui = GoshenUI.create();
  const sound = GoshenAudio.create();
  let mission, world;
  const canvas = document.getElementById('goshen-world');
  try {
    world = GoshenWorld.create(canvas, {onFrame(info) { mission?.frame(info); }});
    mission = GoshenMission.start({world, ui, sound, content:GoshenContent, voice:sound.voice});
  } catch (error) {
    console.error(error);
    ui.panel({title:'현장을 열 수 없어요', body:'다시 열거나 두 장소의 사진 기록으로 갈 수 있어요.', choices:[
      {label:'다시 열기', run:() => location.reload()},
      {label:'두 장소 사진 보기', run:() => location.assign(window.GoshenPacked ? './index.html#palace-flies' : '../index.html#palace-flies')}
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
