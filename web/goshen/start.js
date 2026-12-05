/* 담길 시범은 본편의 저장과 독립된 한 화면이다. */
(function () {
  'use strict';
  const missionId=new URLSearchParams(location.search).get('mission');
  const fields={
    cattle:{scene:'#palace-cattle',exit:'탐사 나가기 · 왕궁 수첩',title:'두 목장의 기록',label:'빈 고삐가 걸린 서쪽 우리와 소와 송아지가 풀을 뜯는 동쪽 목장',scenery:CattleScenery,audio:CattleSound,mission:CattleMission},
    riverbank:{scene:'#palace-first',title:'휴의 나일 강기슭 탐사',label:'붉어진 나일강과 백성이 땅을 파는 강기슭',scenery:RiverScenery,audio:RiverSound,mission:RiverMission},
    frogs:{scene:'#palace-frogs',title:'반죽 그릇 속 개구리',label:'개구리가 있는 운하와 빵 굽는 마당',scenery:FrogScenery,audio:FrogSound,mission:FrogMission},
    dust:{scene:'#palace-dust',exit:'탐사 나가기 · 기존 왕궁 수첩',title:'티끌과 술객의 증언',label:'목자의 우리에서 등잔 작업대를 지나 왕궁으로 이어지는 골목',scenery:DustScenery,audio:DustSound,mission:DustMission}
  };
  const field=Object.hasOwn(fields,missionId)?fields[missionId]:null;
  const returnScene=field?.scene||'#palace-flies';
  const ui=GoshenUI.create({returnScene,returnLabel:field?.exit});
  const sound=(field?.audio||GoshenAudio).create();
  function openReviewedChapter(chapter, tier) {
    const next = new URL('https://bible-onyou-nile-quay.taupemast4.chatgpt.site/');
    next.hash = chapter;
    next.searchParams.set('tier', tier);
    next.searchParams.set('sound', sound.muted ? 'off' : 'on');
    location.assign(next.href);
  }
  let mission,world;
  const canvas=document.getElementById('goshen-world');
  if(field){
    document.getElementById('gs-panel').classList.add('gs-river-panel');
    document.title=field.title+' · 바이블 온유';canvas.setAttribute('aria-label',field.label);
  }
  try{
    world=GoshenWorld.create(canvas,{field:field?.scenery,onFrame(info){mission?.frame(info);}});
    mission=(field?.mission||GoshenMission).start({world,ui,sound,content:GoshenContent,voice:sound.voice,openReviewedChapter});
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
