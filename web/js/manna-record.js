/* BO-042. 수첩에서 들르는 관찰경은 광야 본편과 같은 풍경을 읽는다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  const stage = BO.wildField.stages.find(place => place.id === 'manna');
  function open(notes, leave, returnLabel) {
    const music = BO.sceneMusic.create(), sound = BO.wildFeel.audio();
    const field = app.state.wilderness;
    const audible = field?.sound !== false;
    const mode = [0,1,2].includes(field?.mode) ? field.mode : Math.max(0,['t1','t2','t3'].indexOf(app.state.tier));
    const lifecycle = new AbortController();
    music.button.hidden ||= !audible;
    music.setPaused(!audible);
    function play(key) {
      if (audible && !document.hidden) sound.play(key,stage.id);
    }
    function cue(view) {
      music.setCue('wild-'+view.music, view.music==='manna-grain' ? .065 : .35);
    }
    const button = (label, click, cls) => el('button', {type:'button',class:cls,on:{click}}, label);
    const back = button(returnLabel,()=>dialog.close(),'ts-back');
    const ground = el('canvas',{'aria-hidden':'true'});
    BO.drawWilderness(ground, stage.id, false);
    const spot = button('⌕',()=>enterLens(true),'mr-spot');
    spot.setAttribute('aria-label','풀잎 곁 이슬 확대');
    spot.style.left = (stage.groundPoint[0]/ground.width*100)+'%';
    spot.style.top = (stage.groundPoint[1]/ground.height*100)+'%';
    const companion = el('span',{class:'mr-companion'});
    function showCompanion(id, label) {
      if (companion.dataset.actor === id) return;
      companion.dataset.actor = id;
      companion.replaceChildren(BO.wildFeel.portrait(id,'neutral'),el('strong',{},label));
    }
    const landscape = el('figure',{class:'cs-card mr-field'},
      el('div',{class:'cs-frame'},ground,spot),el('figcaption',{},'풀잎 곁에 맺힌 이슬을 눌러 가까이 보세요.'));
    const body = el('div',{class:'wf-dialog-body mr-lens'});
    const wide = button('들판 전체 보기',()=>enterField(true),'cs-step');
    const dialog = el('dialog',{class:'ts-dialog wf-optics mr-dialog','aria-labelledby':'mr-title'},
      el('article',{class:'ts-page'},
        el('nav',{class:'ts-nav'},back,music.button),
        el('header',{class:'ts-heading'},el('small',{},'『탐험대 이야기』 · 출애굽기 '+stage.range),
          el('h1',{id:'mr-title'},stage.card),companion),landscape,body,wide));
    let verseButton;
    function read(index) {
      const ref = stage.observations[index].verse.split('–')[0];
      notes.reading = ref; app.save();
      sound.stop(); music.setPaused(true);
      verseButton.focus({preventScroll:true});
      const verses = {};
      for (let number=13; number<=18; number++) {
        const key = '16:'+number;
        verses[key] = BO.wildScripture.verses[key];
      }
      app.openFieldScroll(stage.range,verses,ref,()=>{
        delete notes.reading; app.save(); music.setPaused(!audible);
      });
    }
    function enterLens(focus) {
      landscape.hidden = true; body.hidden = false; wide.hidden = false;
      notes.inLens = true;
      body.dataset.marked = String(notes.grainMarked === true);
      const index = Number.isInteger(notes.inspection) && stage.observations[notes.inspection] ? notes.inspection : 0;
      body.replaceChildren();
      verseButton = app.wilderness.mountObservations(body,stage,notes,mode,index,focus,{
        play,read,
        view(view) {
          cue(view);
          if (notes.inspection < 2) showCompanion('hyu','휴 · 관찰경 맞추기');
          else showCompanion('onwoo','온우 · 기록 대조');
        },
        mark() {
          body.dataset.marked = 'true';
          body.querySelectorAll('.wf-observe-tab')[2].focus({preventScroll:true});
        }
      });
      if (focus) (notes.inspection < 2 ? body.querySelector('input') : body.querySelector('[aria-pressed=true]')).focus({preventScroll:true});
    }
    function enterField(focus) {
      notes.inLens = false; app.save();
      body.hidden = true; wide.hidden = true; landscape.hidden = false;
      showCompanion('choeon','최온 · 이슬 찾기');
      cue(stage.observations[0]);
      if (focus) spot.focus({preventScroll:true});
    }
    for (const type of ['pointerdown','keydown','click']) dialog.addEventListener(type,music.gesture,true);
    for (const type of ['blur','pagehide']) window.addEventListener(type,sound.stop,{signal:lifecycle.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.stop();},{signal:lifecycle.signal});
    dialog.addEventListener('close',()=>{
      lifecycle.abort(); sound.stop(); music.close(); dialog.remove(); leave();
    },{once:true});
    document.body.append(dialog); dialog.showModal();
    if (notes.inLens) {
      enterLens(false);
      if (notes.reading) read(notes.inspection);
    } else enterField(false);
  }
  BO.mannaRecord = {open};
})();
