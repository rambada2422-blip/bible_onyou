/* 현장 관찰 도구를 수첩에서 다시 연다. 본편과 수첩은 각각의 진도를 사용한다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  const {stages, hintModes} = BO.wildField;
  const rock = stages.find(place => place.id === 'rock');
  const calf = stages.find(place => place.id === 'calf');
  const scripture = Object.entries(BO.wildScripture.verses);
  const rockVerses = Object.fromEntries(scripture.filter(([ref]) => ref.startsWith('17:') && Number(ref.split(':')[1]) <= 7));
  const calfVerses = Object.fromEntries(scripture.filter(([ref]) => ref.startsWith('32:')));

  function open(stage, notes, leave, returnLabel) {
    const isCalf = stage === calf;
    const verses = isCalf ? calfVerses : rockVerses;
    const title = isCalf ? '금송아지' : stage.title;
    const sound = BO.wildFeel.audio(), music = BO.sceneMusic.create();
    const field = app.state.wilderness;
    const mode = [0,1,2].includes(field?.mode) ? field.mode : Math.max(0,['t1','t2','t3'].indexOf(app.state.tier));
    const timing = hintModes[mode].seconds, audible = field?.sound !== false;
    const listeners = new AbortController();
    const close = () => dialog.close();
    const back = el('button',{type:'button',class:'ts-back',on:{click:close}},returnLabel);
    const body = el('div',{class:'rr-field'});
    const dialog = el('dialog',{class:'ts-dialog rr-dialog'+(isCalf?' cf-record':''),'aria-labelledby':'rr-title'},
      el('article',{class:'ts-page'},el('nav',{class:'ts-nav'},back,music.button),
        el('header',{class:'ts-heading'},el('small',{},'『탐험대 이야기』 · 출애굽기 '+stage.range),
          el('h1',{id:'rr-title'},title)),body));
    let scene, level, timer;
    if (![0,1,2,3].includes(notes.phase)) notes.phase = 0;
    if (![0,1,2,3].includes(notes.mapped)) notes.mapped = 0;
    if (!Object.hasOwn(verses,notes.reading)) delete notes.reading;
    if (!isCalf) notes.dial = 1;
    music.button.hidden ||= !audible;
    music.setPaused(!audible);
    function play(key) {
      if (audible && !document.hidden) sound.play(key,stage.id);
    }
    function schedule() {
      clearTimeout(timer);
      if (!dialog.open || notes.reading || document.hidden || !document.hasFocus() || notes.phase === 3 || level >= timing.length) return;
      timer = setTimeout(hint,(timing[level]-(timing[level-1] || 0))*1000);
    }
    function hint() {
      level = Math.min(3,level+1);
      scene.hint(level); schedule();
    }
    function resetHints() {
      level = 0; scene.hint(level); schedule();
    }
    function quiet() {
      clearTimeout(timer); sound.stop();
    }
    function read(ref) {
      const trigger = document.activeElement;
      if (dialog.contains(trigger) && trigger.classList.contains('sf-verse')) notes.readButton = trigger.textContent;
      notes.reading = ref; app.save(); quiet(); music.setPaused(true);
      app.openFieldScroll(stage.range,verses,ref,() => {
        delete notes.reading; delete notes.readButton; app.save();
        music.setPaused(!audible); schedule();
      },isCalf ? {title,bookmark(verse){notes.reading=verse;app.save();}} : undefined);
    }
    function draw(focus) {
      sound.stop();
      const cue = isCalf ? BO.calfField.view(notes).music :
        (notes.phase === 0 || notes.reviewEarly ? 'wild-rock-dry' : 'wild-rock-flow');
      music.setCue(cue,.12);
      const fieldScene = isCalf ? BO.calfField : BO.rephidimField;
      scene = fieldScene.mount({
        p:notes, stage, s:{mode}, save:app.save, play, book:read, ask:hint, progress:resetHints,
        advance() { notes.phase++; draw(true); },
        redraw() { draw(true); },
        review(early) { notes.reviewEarly = early; draw(true); },
        restart() {
          for (const key of Object.keys(notes)) delete notes[key];
          Object.assign(notes,{phase:0,mapped:0});
          if (!isCalf) notes.dial = 1;
          draw(true);
        },
        recordExit:close
      });
      body.replaceChildren(scene.root);
      resetHints(); app.save();
      if (focus) { scene.head.focus({preventScroll:true}); dialog.scrollTop = 0; }
    }
    for (const type of ['pointerdown','keydown','click']) dialog.addEventListener(type,music.gesture,true);
    for (const type of ['blur','pagehide']) window.addEventListener(type,quiet,{signal:listeners.signal});
    window.addEventListener('focus',schedule,{signal:listeners.signal});
    document.addEventListener('visibilitychange',()=>document.hidden ? quiet() : schedule(),{signal:listeners.signal});
    dialog.addEventListener('close',()=>{
      listeners.abort(); quiet(); music.close(); dialog.remove(); leave();
    },{once:true});
    if (isCalf) dialog.addEventListener('click',e=>{
      const trigger=e.target.closest('.sf-verse');
      if (trigger) trigger.focus({preventScroll:true});
    },true);
    document.body.append(dialog); dialog.showModal(); draw(false);
    if (notes.reading) {
      const trigger = Array.from(body.querySelectorAll('.sf-verse')).find(b=>b.textContent === notes.readButton);
      trigger?.focus({preventScroll:true});
      read(notes.reading);
    }
  }
  BO.rockRecord = {open:(...args)=>open(rock,...args)};
  BO.calfRecord = {open:(...args)=>open(calf,...args)};
})();
