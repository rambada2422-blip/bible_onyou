/* BO-043. 수첩의 책갈피와 본편의 답사 진도는 따로 보관한다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  const {stages, hintModes} = BO.wildField;
  const stage = stages.find(place => place.id === 'rock');
  const verses = Object.fromEntries(Object.entries(BO.wildScripture.verses).filter(([ref]) => ref.startsWith('17:') && Number(ref.split(':')[1]) <= 7));

  function open(notes, leave, returnLabel) {
    const sound = BO.wildFeel.audio(), music = BO.sceneMusic.create();
    const field = app.state.wilderness;
    const mode = [0,1,2].includes(field?.mode) ? field.mode : Math.max(0,['t1','t2','t3'].indexOf(app.state.tier));
    const timing = hintModes[mode].seconds, audible = field?.sound !== false;
    const listeners = new AbortController();
    const close = () => dialog.close();
    const back = el('button',{type:'button',class:'ts-back',on:{click:close}},returnLabel);
    const body = el('div',{class:'rr-field'});
    const dialog = el('dialog',{class:'ts-dialog rr-dialog','aria-labelledby':'rr-title'},
      el('article',{class:'ts-page'},el('nav',{class:'ts-nav'},back,music.button),
        el('header',{class:'ts-heading'},el('small',{},'『탐험대 이야기』 · 출애굽기 '+stage.range),
          el('h1',{id:'rr-title'},stage.title)),body));
    let scene, level, timer;
    if (![0,1,2,3].includes(notes.phase)) notes.phase = 0;
    if (![0,1,2,3].includes(notes.mapped)) notes.mapped = 0;
    if (!Object.hasOwn(verses,notes.reading)) delete notes.reading;
    notes.dial = 1;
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
      });
    }
    function draw(focus) {
      sound.stop();
      music.setCue(notes.phase === 0 || notes.reviewEarly ? 'wild-rock-dry' : 'wild-rock-flow',.12);
      scene = BO.rephidimField.mount({
        p:notes, stage, s:{mode}, save:app.save, play, book:read, ask:hint, progress:resetHints,
        advance() { notes.phase++; draw(true); },
        review(early) { notes.reviewEarly = early; draw(true); },
        restart() {
          for (const key of Object.keys(notes)) delete notes[key];
          Object.assign(notes,{phase:0,mapped:0,dial:1}); draw(true);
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
    document.body.append(dialog); dialog.showModal(); draw(false);
    if (notes.reading) {
      const trigger = Array.from(body.querySelectorAll('.sf-verse')).find(b=>b.textContent === notes.readButton);
      trigger?.focus({preventScroll:true});
      read(notes.reading);
    }
  }
  BO.rockRecord = {open};
})();
