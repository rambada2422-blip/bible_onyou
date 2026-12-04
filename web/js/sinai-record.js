/* 시내산 수첩의 두 사진은 같은 지점과 구도로 확대한다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el, field = BO.sinaiField;
  const stage = BO.wildField.stages.find(place => place.id === 'sinai');
  const verses = Object.fromEntries(Array.from({length:21},(_,i)=>{
    const ref='20:'+(i+1);
    return [ref,BO.wildScripture.verses[ref]];
  }));
  const labels = {arrival:'장막을 친 때', witness:'구름이 덮인 때'};

  function open(notes, leave, returnLabel) {
    const music = BO.sceneMusic.create(), sound = BO.wildFeel.audio();
    const audible = app.state.wilderness?.sound !== false;
    const mode = app.state.wilderness?.mode ?? ['t1','t2','t3'].indexOf(app.state.tier);
    const age = [0,1,2].includes(mode) ? mode : 0;
    const btn = (text, click, cls) => el('button',{type:'button',class:cls,on:{click}},text);
    notes.view = notes.view === 'witness' ? 'witness' : 'arrival';
    notes.aim = field.point(notes.aim,[50,50]);
    const saved = field.point(notes.record,null);
    if (!saved || !field.inFrame('witness',saved)) delete notes.record;
    if (!field.point(notes.sample,null)) delete notes.sample;
    const back = btn(returnLabel,()=>dialog.close(),'ts-back');
    const heading = el('h1',{id:'sr-title'},'십계명을 듣는 백성');
    const guide = el('p',{class:'ts-lead'});
    const views = el('div',{class:'sr-times',role:'group','aria-label':'같은 장소의 두 사진'});
    const picture = el('img',{class:'sf-world',draggable:'false'});
    const lens = el('span',{class:'sf-reticle','aria-hidden':'true'},...Array.from({length:4},()=>el('i',{})));
    const board = el('div',{class:'sf-board',role:'group',tabindex:'0','aria-label':'관찰 사진. 방향키로 자리를 고르고 엔터로 확인하세요.'},picture,lens);
    const result = el('p',{class:'sr-feedback',role:'status'});
    const pair = el('div',{class:'sr-pair'});
    const story = el('p',{class:'cr-note'});
    const seal = btn('십계명 원문 · 출 20:1–17',()=>read('20:1',seal),'ts-seal');
    const witnessSeal = btn('백성 사진과 말씀 · 출 20:18',()=>{
      notes.view='witness'; notes.aim=notes.record.slice(); notes.sample=notes.record.slice();
      draw(); read('20:18',witnessSeal);
    },'ts-seal');
    const dialog = el('dialog',{class:'ts-dialog sr-dialog','aria-labelledby':'sr-title'},el('article',{class:'ts-page'},
      el('nav',{class:'ts-nav'},back,music.button),el('header',{class:'ts-heading'},
        el('small',{},'『탐험대 이야기』 · 출애굽기 20:1–21'),heading),guide,
      views,board,result,pair,story,el('div',{class:'cr-verses'},seal,witnessSeal)));
    for (const [key,label] of Object.entries(labels)) views.append(btn(label,()=>{
      notes.view=key; app.save(); draw();
    },'ts-location'));

    function drawAim() {
      lens.style.left=notes.aim[0]+'%'; lens.style.top=notes.aim[1]+'%';
    }
    function draw() {
      const witness = notes.view==='witness';
      const sample = notes.sample || notes.record;
      picture.src=field.source(notes.view); picture.alt=field.views[notes.view].alt;
      board.dataset.view=notes.view;
      [...views.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(witness))));
      guide.textContent=witness?'온우와 함께, 산에서 떨어져 선 사람들이 보이는 자리를 짚어 보세요.':'온우와 장막길을 살펴보세요. 구름이 덮인 때에도 이 길은 같을까요?';
      music.setCue(witness?'wild-sinai-witness':'wild-tents',.15);
      drawAim();
      pair.replaceChildren(); pair.hidden=!sample;
      if (sample) for (const [key,label] of Object.entries(labels)) {
        const detail=field.crop(key,sample);
        detail.setAttribute('aria-label',label+' · 고른 자리 확대');
        pair.append(el('figure',{},detail,el('figcaption',{},label)));
      }
      const foundHere = sample && field.inFrame('witness',sample);
      result.textContent=sample?(foundHere?'같은 자리에서 멀리 선 백성을 찾았어요.':'내가 짚은 자리예요. 두 사진을 비교하고 다른 곳도 살펴보세요.'):'';
      story.hidden=!foundHere; witnessSeal.hidden=!notes.record;
      if (notes.record) story.textContent=stage.beats.at(-1).notes[age];
    }
    function inspect() {
      if (notes.view==='arrival') {
        notes.view='witness';
      } else {
        notes.sample=notes.aim.slice();
        if (field.inFrame('witness',notes.aim)) notes.record=notes.sample.slice();
        if (audible && !document.hidden) {music.duck();sound.play('shutter');}
      }
      app.save(); draw();
    }
    function aim(x,y) {
      notes.aim=[Math.max(0,Math.min(100,x)),Math.max(0,Math.min(100,y))];drawAim();
    }
    function fromPointer(e) {
      const box=board.getBoundingClientRect();
      aim(100*(e.clientX-box.left)/box.width,100*(e.clientY-box.top)/box.height);
    }
    let pointer;
    board.addEventListener('pointerdown',e=>{
      if (e.button!==0 || !e.isPrimary) return;
      pointer=e.pointerId; board.setPointerCapture(pointer); fromPointer(e);
    });
    board.addEventListener('pointermove',e=>{if(e.pointerId===pointer)fromPointer(e);});
    board.addEventListener('pointerup',e=>{
      if (e.pointerId!==pointer) return;
      pointer=undefined; fromPointer(e); inspect();
    });
    board.addEventListener('lostpointercapture',()=>{pointer=undefined;});
    board.addEventListener('keydown',e=>{
      const step={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[e.key];
      if(step){e.preventDefault();aim(notes.aim[0]+step[0],notes.aim[1]+step[1]);app.save();}
      else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)inspect();}
    });
    function read(ref,trigger) {
      notes.reading=ref; notes.photoScroll=trigger===witnessSeal; app.save(); trigger.focus({preventScroll:true});
      sound.stop(); music.setPaused(true);
      app.openFieldScroll('20:1–21',verses,ref,()=>{
        delete notes.reading; delete notes.photoScroll; app.save(); music.setPaused(!audible);
      },{title:heading.textContent,bookmark(verse){notes.reading=verse;app.save();}});
    }
    const listeners=new AbortController();
    function quiet(){sound.stop();}
    for (const type of ['pointerdown','keydown','click']) dialog.addEventListener(type,music.gesture,true);
    for (const type of ['blur','pagehide']) window.addEventListener(type,quiet,{signal:listeners.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet();},{signal:listeners.signal});
    dialog.addEventListener('close',()=>{listeners.abort();quiet();music.close();dialog.remove();leave();},{once:true});
    music.button.hidden ||= !audible;
    music.setPaused(!audible);
    document.body.append(dialog); dialog.showModal(); draw();
    if(Object.hasOwn(verses,notes.reading)) read(notes.reading,notes.photoScroll && notes.record ? witnessSeal : seal);
  }
  BO.sinaiRecord={open};
})();
