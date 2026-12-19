/* 3D를 그릴 수 없는 기기의 첫째 재앙 강기슭 (최종판 P0, 12-16).
 * 관찰·관측틀·말씀·저장·보상·부두 연결은 RiverMission이 3D 현장과 똑같이 맡는다. 이 파일은 걷는 현장 대신
 * 장소 그림 카드를 보여 준다. 카드를 누르면 그 장소의 금빛 고리 안에 선 것처럼 미션에 알리고 3D 현장의
 * 단추와 같은 일(act)을 한다. 그림을 여는 것만으로는 아무것도 기록하지 않는다. */
(function () {
  'use strict';
  // river-pit.png 안에서 애굽 사람들이 판 구덩이의 테두리 (가로·세로 0~1). 8~10세는 이 안을 짚는다.
  // 앞쪽 비탈(아래 끝 y≈0.84)까지 넣는다 (별도 검증 12-16: 그림 위에 겹쳐 그려 맞춤).
  const pit=[[.34,.54],[.40,.49],[.55,.48],[.67,.56],[.69,.65],[.63,.81],[.50,.84],[.37,.79],[.30,.62]];
  const pictures={
    river:{src:()=>window.RiverWaterPhoto||'../assets/bg/plague-water.jpg',alt:'피로 변한 나일강과 물 위에 떠오른 죽은 물고기'},
    bank:{src:()=>window.RiverPitDetail||'../assets/plague-details/river-pit.png',alt:'애굽 사람들이 마실 물을 찾으려고 강가에 판 구덩이'}
  };
  function create(field) {
    const game=document.getElementById('gs-game');
    const box=document.createElement('section');
    box.className='gs-places';box.setAttribute('aria-label','강기슭의 장소 그림');
    field.prepend(box);
    game.classList.add('gs-photo-mode');
    const spots=RiverScenery.goalSpots;
    const nodes=new Map();
    let mission=null,shown='',paused=false,disposed=false,pulse=0,pulsing=null;
    // 걷지 않으므로 늘 출발 자리에 서 있다. 카드를 누르는 순간에만 그 장소의 고리 안에 선다.
    function stand(near) {
      if(!mission||paused||disposed)return;
      const at=near?spots[near]:RiverScenery.start;
      mission.frame({x:at.x,z:at.z,lookAngle:0,region:near==='river'||near==='bank'?near:'lane',moving:false,near:near||null,seenByGuard:false,concealed:false});
    }
    function card(id) {
      if(nodes.has(id))return nodes.get(id);
      const node=document.createElement('button');
      node.type='button';node.className='gs-place';node.dataset.place=id;
      const art=pictures[id];
      let image=null;
      if(art){
        image=document.createElement('img');image.src=art.src();image.alt=art.alt;image.draggable=false;
        node.append(image);
      }else node.classList.add('gs-place-text');
      const words=document.createElement('span'),label=document.createElement('strong'),status=document.createElement('small');
      words.className='gs-place-words';words.append(label,status);node.append(words);
      node.addEventListener('click',async()=>{
        if(!mission||paused||disposed||node.dataset.busy==='true')return;
        // 강기슭 사진은 이 그림을 그대로 오려 쓰므로 그림이 다 읽힌 뒤에 찍는다.
        if(image&&!image.complete){
          node.dataset.busy='true';
          await image.decode().catch(()=>{});
          node.dataset.busy='false';
          if(paused||disposed)return;
        }
        stand(id);mission.act();
      });
      const entry={node,image,label,status};
      nodes.set(id,entry);box.append(node);
      return entry;
    }
    function show(list) {
      const key=JSON.stringify(list);
      if(key===shown)return;
      shown=key;
      const wanted=new Set(list.map(item=>item.id));
      for(const [id,entry] of nodes)if(!wanted.has(id)){entry.node.remove();nodes.delete(id);}
      box.dataset.count=String(list.length);
      for(const item of list){
        const entry=card(item.id);
        entry.label.textContent=item.label;
        entry.status.textContent=item.goal?'살펴볼 곳':item.done?(item.id==='potter'?'손짓 봄':'기록함'):'';
        entry.node.dataset.goal=String(!!item.goal);entry.node.dataset.done=String(!!item.done);
      }
    }
    // 카드는 위쪽 안내(단추 줄과 지금 할 일) 바로 아래에서 시작한다. 안내가 두 줄이 되면 카드가 내려간다.
    const topbar=field.querySelector('.gs-topbar'),taskBox=document.getElementById('gs-task-box');
    function fit() {
      if(field.hidden||disposed)return;
      const bottom=Math.max(topbar?.getBoundingClientRect().bottom||0,taskBox&&!taskBox.hidden?taskBox.getBoundingClientRect().bottom:0);
      if(bottom>0)box.style.setProperty('--gs-places-top',Math.ceil(bottom+10)+'px');
    }
    const sizes=window.ResizeObserver?new ResizeObserver(fit):null;
    for(const node of [topbar,taskBox])if(node)sizes?.observe(node);
    window.addEventListener('resize',fit);
    const ticker=setInterval(()=>{if(!document.hidden)stand(null);},500);
    return {
      // RiverMission.start가 돌려준 미션과 잇는다. 이때부터 0.5초마다 제자리 소식을 보낸다 (도움말·안내 문구가 제때 바뀐다).
      attach(next){mission=next;stand(null);fit();},
      cards:show,
      setGoals(){},
      setPaused(value){
        paused=!!value;box.hidden=paused;
        if(!paused)setTimeout(()=>{stand(null);fit();},0);
      },
      pointTo(goal,seconds=2){
        const id=Object.keys(spots).find(key=>spots[key].x===goal?.x&&spots[key].z===goal?.z);
        const entry=nodes.get(id);
        if(!entry)return;
        if(pulsing)pulsing.dataset.point='false';
        clearTimeout(pulse);pulsing=entry.node;entry.node.dataset.point='true';
        entry.node.scrollIntoView?.({block:'nearest'});
        pulse=setTimeout(()=>{entry.node.dataset.point='false';pulsing=null;},Math.max(.6,seconds)*1000);
      },
      project(){return {x:.5,y:.5};},
      pick(){return null;},
      captureEvidence(){
        // 걷는 현장에서는 휴가 보는 장면을 오린다. 그림 현장에서는 강기슭 그림을 그대로 휴의 사진으로 쓴다.
        const source=card('bank').image;
        const width=source.naturalWidth||342,height=source.naturalHeight||228;
        const shot=document.createElement('canvas');
        shot.width=width;shot.height=height;
        const pen=shot.getContext('2d');
        pen.fillStyle='#d9c7a2';pen.fillRect(0,0,width,height);
        try{pen.drawImage(source,0,0,width,height);}catch(_){}
        // source 'picture': 가족 카드가 같은 그림을 '이전 탐사 사진'으로 다시 보여 주지 않게 표시한다.
        return {image:shot.toDataURL('image/jpeg',.88),outline:pit.map(point=>[...point]),source:'picture'};
      },
      setTier(){},restore(){},move(){},hide(){},alarm(){},gesture(){},
      dispose(){
        disposed=true;clearInterval(ticker);clearTimeout(pulse);sizes?.disconnect();window.removeEventListener('resize',fit);
        box.remove();game.classList.remove('gs-photo-mode');
      }
    };
  }
  window.RiverPhotos={create,pit};
})();
