/* EX-12 수첩. 연주 진도는 본편의 소고와 따로 보관한다. */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const verses={
    "14:30": "그 날에 여호와께서 이같이 이스라엘을 애굽 사람의 손에서 구원하시매 이스라엘이 바닷가의 애굽 사람의 시체를 보았더라",
    "14:31": "이스라엘이 여호와께서 애굽 사람들에게 베푸신 큰 일을 보았으므로 백성이 여호와를 경외하며 여호와와 그 종 모세를 믿었더라",
    "15:1": "이 때에 모세와 이스라엘 자손이 이 노래로 여호와께 노래하니 일렀으되 내가 여호와를 찬송하리니 그는 높고 영화로우심이요 말과 그 탄 자를 바다에 던지셨음이로다",
    "15:20": "아론의 누이 선지자 미리암이 손에 소고를 잡으매 모든 여인도 그를 따라 나오며 소고를 잡고 춤추니",
    "15:21": "미리암이 그들에게 화답하여 가로되 너희는 여호와를 찬송하라 그는 높고 영화로우심이요 말과 그 탄 자를 바다에 던지셨음이로다 하였더라"
  };

  function open(notes,leave,returnLabel) {
    if (notes.place!=='song') notes.place='bank';
    if (![0,1,2,3].includes(notes.beat)) notes.beat=0;
    if (notes.beat!==3 || ![0,1,2,3,4,5].includes(notes.echoBeat)) delete notes.echoBeat;
    const music=BO.sceneMusic.create(), drum=BO.redSeaPlay.instrument(), water=BO.wildFeel.audio();
    const audible=app.state.wilderness?.sound!==false;
    const hasMusic=!music.button.hidden && audible;
    const btn=(text,fn,cls)=>el('button',{type:'button',class:cls,on:{click:fn}},text);
    const back=btn(returnLabel,()=>dialog.close(),'ts-back');
    const image=el('div',{class:'cr-image rs-frame'}), canvas=el('canvas',{class:'rs-picture',role:'img'});
    const title=el('strong',{}), tally=el('span',{class:'cr-count'});
    const changePlace=btn('',turn,'cr-moses');
    const story=el('p',{class:'cr-note'});
    const controls=el('div',{class:'mr-controls'});
    const status=el('p',{class:'mr-status',role:'status'});
    const footer=el('div',{class:'cr-verses'});
    const seal=btn('',()=>read(notes.place==='bank'?'14:30':'15:20'),'ts-seal');
    const dialog=el('dialog',{class:'ts-dialog cr-dialog mr-dialog mr-song','aria-labelledby':'mr-title'},
      el('article',{class:'ts-page'},el('nav',{class:'ts-nav'},back,music.button),
        el('header',{class:'ts-heading'},el('small',{},'『탐험대 이야기』 · 출애굽기 14–15장'),
          el('h1',{id:'mr-title'},'소고를 든 미리암')),
        el('figure',{class:'cr-card'},image,el('figcaption',{},title,tally)),
        controls,status,changePlace,story,footer));
    function countBeats() {
      const echo=Number.isInteger(notes.echoBeat);
      tally.textContent=notes.place==='bank'?'':echo?'메아리 '+notes.echoBeat+' / 5':'내 장단 '+notes.beat+' / 3';
    }
    const stopPattern=BO.redSeaPlay.drumGame({
      state:notes, save(){app.save();countBeats();},
      sound:{hit(kind){if(audible && music.button.dataset.muted!=='true' && !document.hidden){music.duck();drum.hit(kind);}}},
      controls,status,footer,done:seal
    });
    function quiet(){stopPattern();drum.close();water.stop();}
    function draw() {
      const atSong=notes.place==='song';
      music.button.hidden=!atSong || !hasMusic;
      music.setPaused(!atSong || !audible);
      const record=atSong?app.redSea.songView(image,canvas,music):app.redSea.passageView(image,canvas,music,3,100);
      title.textContent=record[0];story.textContent=record[1];
      controls.hidden=status.hidden=!atSong;
      changePlace.textContent=atSong?'건너온 바다 다시 보기':'미리암이 있는 물가로';
      seal.textContent=atSong?'말씀 인장 · 출 15:20–21':'말씀 인장 · 출 14:30–31';
      countBeats();
    }
    // 고정된 시간 동안 악기를 잠그지 않는다. 화면이 바뀔 때 입장 좌표에 남은 연타만 거른다.
    let entrance=null;
    dialog.addEventListener('click',event=>{
      if(!entrance||!event.detail)return;
      const last=entrance;entrance=null;
      if(event.timeStamp-last.time<650&&Math.hypot(event.clientX-last.x,event.clientY-last.y)<16){
        event.stopImmediatePropagation();event.preventDefault();
      }
    },true);
    function turn(event) {
      if(event.detail)entrance={time:event.timeStamp,x:event.clientX,y:event.clientY};
      quiet();
      notes.place=notes.place==='bank'?'song':'bank';
      app.save();draw();
      if (notes.place==='bank' && audible && !document.hidden) water.play('ripple');
      if (notes.place==='song') {
        const pad=controls.querySelector('.rs-center');
        pad.focus({preventScroll:true});
        // 자판으로 열면 사진 아래에 가려진 악기와 설명까지 먼저 보여 준다.
        if(!event.detail&&controls.querySelector('.rs-rim').getBoundingClientRect().bottom>innerHeight)
          controls.scrollIntoView({block:'start',behavior:'instant'});
      }
    }
    function read(ref) {
      quiet();music.setPaused(true);
      notes.reading=ref;app.save();seal.focus({preventScroll:true});
      app.openFieldScroll('14:30–31, 15:1, 20–21',verses,ref,()=>{
        delete notes.reading;app.save();music.setPaused(!audible || notes.place==='bank');
      });
    }
    const listeners=new AbortController();
    for(const type of ['pointerdown','keydown','click'])dialog.addEventListener(type,music.gesture,true);
    for(const type of ['blur','pagehide'])window.addEventListener(type,quiet,{signal:listeners.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet();},{signal:listeners.signal});
    dialog.addEventListener('close',()=>{listeners.abort();quiet();music.close();dialog.remove();leave();},{once:true});
    document.body.append(dialog);dialog.showModal();draw();
    if(Object.hasOwn(verses,notes.reading))read(notes.reading);
  }
  BO.miriamRecord={open};
})();
