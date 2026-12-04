/* 수첩 속 EX-11. 발걸음과 관찰경만 움직이고 본편 진도는 별도로 보존한다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  const verses = {
    "14:21": "모세가 바다 위로 손을 내어민대 여호와께서 큰 동풍으로 밤새도록 바닷물을 물러가게 하시니 물이 갈라져 바다가 마른 땅이 된지라",
    "14:22": "이스라엘 자손이 바다 가운데 육지로 행하고 물은 그들의 좌우에 벽이 되니",
    "14:26": "여호와께서 모세에게 이르시되 네 손을 바다 위로 내어밀어 물이 애굽 사람들과 그 병거들과 마병들 위에 다시 흐르게 하라 하시니",
    "14:27": "모세가 곧 손을 바다 위로 내어밀매 새벽에 미쳐 바다의 그 세력이 회복된지라 애굽 사람들이 물을 거스려 도망하나 여호와께서 애굽 사람들을 바다 가운데 엎으시니",
    "14:28": "물이 다시 흘러 병거들과 기병들을 덮되 그들의 뒤를 쫓아 바다에 들어간 바로의 군대를 다 덮고 하나도 남기지 아니하였더라",
    "14:29": "그러나 이스라엘 자손은 바다 가운데 육지로 행하였고 물이 좌우에 벽이 되었었더라",
    "14:30": "그 날에 여호와께서 이같이 이스라엘을 애굽 사람의 손에서 구원하시매 이스라엘이 바닷가의 애굽 사람의 시체를 보았더라"
  };
  const stops = [
    {action:'길 안으로 걷기', ref:'14:21', x:68, y:57},
    {action:'건너편으로 걷기', ref:'14:22'},
    {action:'건너온 바다 돌아보기', ref:'14:29', x:27, y:49},
    {action:'입구 다시 살피기', ref:'14:30'}
  ];
  const sights = [
    {key:'water', label:'물벽', bit:1},
    {key:'ground', label:'마른 땅', bit:2}
  ];
  function open(notes, leave, returnLabel) {
    if (!Number.isInteger(notes.stop) || !stops[notes.stop]) notes.stop=0;
    if (![0,1,2,3].includes(notes.seen)) notes.seen=0;
    if (!sights.some(s=>s.key===notes.gaze)) notes.gaze='ahead';
    const music=BO.sceneMusic.create(), foot=BO.redSeaPlay.instrument();
    const audible=app.state.wilderness?.sound!==false;
    music.button.hidden ||= !audible;
    music.setPaused(!audible);
    const button=(label,fn,style)=>el('button',{type:'button',class:style,on:{click:fn}},label);
    const back=button(returnLabel,()=>dialog.close(),'ts-back');
    const picture=el('div',{class:'cr-image rs-frame'}), canvas=el('canvas',{class:'rs-picture',role:'img'});
    const pin=button('',()=>travel(),'cr-pin pr-walk-pin');
    const stage=el('div',{class:'cr-landscape pr-stage'},picture,pin);
    const title=el('strong',{}), count=el('span',{class:'cr-count'});
    const prompt=el('p',{class:'cr-prompt',role:'status'});
    const description=el('p',{class:'cr-note'});
    const lenses=el('div',{class:'pr-lenses',role:'group','aria-label':'휴의 관찰경'});
    const snapshots=sights.map(s=>{
      const b=button(s.label+' 살피기',()=>record(s),'cr-tab');
      lenses.append(b); return b;
    });
    const next=button('',()=>travel(),'cr-moses');
    const reverse=button('한 곳 뒤로',()=>travel(true),'cr-tab');
    const seal=button('',()=>read(stops[notes.stop].ref),'ts-seal');
    const dialog=el('dialog',{class:'ts-dialog cr-dialog pr-dialog','aria-labelledby':'pr-title'},
      el('article',{class:'ts-page'},el('nav',{class:'ts-nav'},back,music.button),
        el('header',{class:'ts-heading'},el('small',{},'『탐험대 이야기』 · 출애굽기 14장'),
          el('h1',{id:'pr-title'},'바다 사이의 마른 길')),
        el('figure',{class:'cr-card'},stage,el('figcaption',{},title,count)),prompt,lenses,
        el('div',{class:'cr-routes'},reverse,next),description,seal));
    let pointer=null;
    function restLens() {
      delete stage.dataset.aiming;
      picture.style.removeProperty('--pr-tilt');
      pointer=null;
    }
    function draw() {
      const i=notes.stop, place=stops[i];
      const page=app.redSea.passageView(picture,canvas,music,i,[0,55,100,100][i]);
      title.textContent=page[0]; description.textContent=page[1];
      const marked=sights.filter(s=>notes.seen&s.bit);
      count.textContent='휴의 기록 '+marked.length+' / 2';
      stage.dataset.middle=String(i===1);
      picture.dataset.gaze=i===1?notes.gaze:'ahead';
      prompt.textContent=[
        '앞사람들이 걷는 길을 짚어 휴와 함께 들어가 보세요.',
        marked.length===2?'물벽과 마른 땅을 기록했어요. 건너편에서도 돌아보세요.':'그림을 위로 쓸어 물벽을, 아래로 쓸어 발밑을 살펴보세요.',
        '건너편에 닿았어요. 우리가 지나온 쪽으로 돌아보세요.',
        '건너온 자리의 물결을 살폈어요. 온우와 30절을 펼쳐 보세요.'
      ][i];
      pin.hidden=place.x===undefined;
      if (!pin.hidden) {
        pin.setAttribute('aria-label',place.action+' · 그림');
        pin.style.left=place.x+'%'; pin.style.top=place.y+'%';
      }
      lenses.hidden=i!==1;
      sights.forEach((s,index)=>{
        snapshots[index].textContent=s.label+(notes.seen&s.bit?' ✓':' 살피기');
        snapshots[index].setAttribute('aria-pressed',String(notes.gaze===s.key));
      });
      next.textContent=place.action; reverse.hidden=i===0;
      seal.textContent='말씀 인장 · 출 '+place.ref;
    }
    function travel(backwards=false) {
      const fromPin=document.activeElement===pin;
      restLens();
      notes.stop=backwards?Math.max(0,notes.stop-1):(notes.stop+1)%stops.length;
      notes.gaze='ahead'; app.save();
      if (audible && !document.hidden) foot.hit('step');
      draw();
      if (pin.hidden && fromPin) next.focus({preventScroll:true});
    }
    function record(sight) {
      notes.gaze=sight.key; notes.seen|=sight.bit; app.save(); draw();
    }
    function tilt(event) {
      const box=stage.getBoundingClientRect();
      const ratio=Math.max(0,Math.min(1,(event.clientY-box.top)/box.height));
      picture.style.setProperty('--pr-tilt',Math.round(ratio*100)+'%');
      return ratio;
    }
    stage.addEventListener('pointerdown',event=>{
      if (notes.stop!==1 || !event.isPrimary || event.button!==0) return;
      pointer=event.pointerId;
      stage.setPointerCapture(pointer); stage.dataset.aiming='true'; tilt(event);
    });
    stage.addEventListener('pointermove',event=>{if (event.pointerId===pointer) tilt(event);});
    stage.addEventListener('pointerup',event=>{
      if (event.pointerId!==pointer) return;
      const ratio=tilt(event); restLens();
      if (ratio<.40 || ratio>.60) record(sights[Number(ratio>.60)]);
    });
    stage.addEventListener('lostpointercapture',restLens);
    stage.addEventListener('pointercancel',restLens);
    function read(ref) {
      notes.reading=ref; app.save(); foot.close(); music.setPaused(true);
      seal.focus({preventScroll:true});
      app.openFieldScroll('14:21–22, 26–30',verses,ref,()=>{
        delete notes.reading; app.save(); music.setPaused(!audible);
      });
    }
    const listeners=new AbortController();
    function quiet(){restLens();foot.close();}
    for (const type of ['pointerdown','keydown','click']) dialog.addEventListener(type,music.gesture,true);
    for (const type of ['blur','pagehide']) window.addEventListener(type,quiet,{signal:listeners.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet();},{signal:listeners.signal});
    dialog.addEventListener('close',()=>{listeners.abort();quiet();music.close();dialog.remove();leave();},{once:true});
    document.body.append(dialog);dialog.showModal();draw();
    if (Object.hasOwn(verses,notes.reading)) read(notes.reading);
  }
  BO.passageRecord={open};
})();
