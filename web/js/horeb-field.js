/* 호렙의 목축 풍경과 말씀 장면. 2D와 3D에서 대표가 선택한 두 정지 그림을 공유한다. */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  function scroll(ref, onClose) {
    app.openFieldScroll('3:1–12', BO.horebVerses, ref, onClose);
  }
  function observation() {
    const v = app.state.horebLook;
    return {leaf: Number.isInteger(v?.leaf) && v.leaf>=18 && v.leaf<=41 ? v.leaf : null,
      both: v?.both === true};
  }
  function observe(compare, inspect, look, onChange) {
    const finish = el('button',{type:'button',class:'by-secondary',on:{click:()=>dialog.close()}},'그림 닫기');
    const from = key => BO.horebImages?.[key] || 'assets/horeb/'+key+'.jpg';
    const before = el('img',{src:from('standing'),alt:'불붙은 떨기나무 앞에 모세가 서 있는 모습',draggable:'false'});
    const scene = el('div',{class:'by-frames'},before);
    const pointer = el('span',{class:'by-focus','aria-hidden':'true'});
    const name = compare?'두 그림 겹쳐 보기':'가지에 초점 맞추기';
    const range = el('input',{type:'range',min:'0',max:'100',step:'1',value:compare?'85':String(look.leaf || 80),'aria-label':name});
    const info = el('p',{role:'status'});
    const dialog = el('dialog',{class:'by-observe','aria-label':name},
      el('header',{},el('strong',{},compare?'출 3:2–6 · 두 그림':'출 3:2–3 · 관찰경'),finish),
      scene,range,info);
    const after = el('span',{class:'by-after',role:'img','aria-label':'모세가 얼굴을 가린 모습'});
    if (compare) {
      after.style.backgroundImage='url("'+from('covered')+'")';
      scene.append(after);
      if (look.leaf) {
        const saved = el('span',{class:'by-focus by-in-focus by-saved-leaf','aria-hidden':'true'});
        saved.style.left = look.leaf+'%';
        scene.append(saved);
      }
    }
    scene.append(pointer);
    const firstTip = compare?'막대를 왼쪽으로 밀어 두 그림 속 모세와 가지를 견줘요.':'불꽃 사이로 보이는 잎에 동그라미를 맞춰요.';
    let found = !compare && !!look.leaf;
    function remember() {
      if (onChange && found) {
        const newLeaf = compare ? look.leaf : Number(range.value);
        if (newLeaf !== look.leaf || (compare && !look.both)) {
          look.leaf = newLeaf;
          if (compare) look.both = true;
          onChange();
        }
      }
    }
    function draw(moved) {
      const x = Number(range.value);
      pointer.style.left = x+'%';
      if (compare) {
        pointer.classList.add('by-divider');
        after.style.clipPath = 'inset(0 0 0 '+x+'%)';
        if (moved && x < 15) found=true;
      } else {
        const onLeaves=x>=18&&x<=41;
        pointer.classList.toggle('by-in-focus',onLeaves);
        if(moved)found=onLeaves;
      }
      info.textContent = found ? (compare ? '모세의 자세가 달라져도 같은 자리에 가지가 보여요.' :
        '불꽃 사이에서 푸른 잎을 찾았어요. 이 자리에 표시를 남겨요.') :
        (compare && look.leaf ? '초록 원은 내가 찾은 잎이에요. 왼쪽으로 밀어 모세와 잎을 견줘요.' : firstTip);
    }
    function move(e){
      const r=scene.getBoundingClientRect();
      range.value=String(Math.round(100*(e.clientX-r.left)/r.width));draw(true);
    }
    scene.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;
      scene.setPointerCapture(e.pointerId);move(e);
    });
    scene.addEventListener('pointermove',e=>{if(scene.hasPointerCapture(e.pointerId))move(e);});
    scene.addEventListener('pointerup',remember);
    range.addEventListener('input',()=>draw(true));
    range.addEventListener('change',remember);
    draw(false);document.body.append(dialog);dialog.showModal();
    dialog.addEventListener('close',()=>{remember();dialog.remove();if(inspect.isConnected)inspect.focus({preventScroll:true});},{once:true});
  }
  function appendRecord(card) {
    const look = observation();
    if (!look.leaf && !look.both) return;
    const label = look.both ? '두 그림을 견준 기록' : '내가 찾은 잎';
    const button = el('button',{type:'button',class:'by-verse by-return-leaf',
      on:{click:()=>observe(look.both, button, look)}},label+' 다시 보기');
    card.append(button);
  }
  function create(screen, stage, preview) {
    const look = preview ? {leaf:null,both:false} : observation();
    function record() {
      if (!preview) {
        app.state.horebLook = {...look};
        app.save();
      }
      showLabel();
    }
    function showLabel() {
      const near = inspect.classList.contains('horeb-near');
      const covered = photo.dataset.view==='covered';
      const label = near ? (look.leaf?'내가 찾은 잎 · 크게 보기':'가지 관찰 · 크게 보기') :
        covered ? (look.both?'두 그림 다시 견주기':look.leaf?'잎을 표시한 두 그림 견주기':'두 그림 겹쳐 보기') :
        look.leaf?'찾은 잎 다시 보기':'크게 보기';
      inspect.querySelector('.horeb-expand-label').textContent = label;
      inspect.setAttribute('aria-description', label);
    }
    const score = BO.sceneMusic.create();
    const canPlay = !score.button.hidden;
    const photo = el('img', {draggable:'false'});
    const inspect = el('button', {class:'horeb-picture', type:'button', hidden:true,
      'aria-label':'관찰 그림 크게 보기', on:{click: enlarge}}, el('span',{class:'horeb-print'},photo), el('span', {class:'horeb-expand-label'}, '크게 보기'));
    stage.querySelector('.hud').append(score.button);
    for (const event of ['pointerdown', 'keydown', 'click']) screen.addEventListener(event, score.gesture, true);
    let audible = false, reading = false, bookOpen = false, closed = false;
    score.button.title = '호렙의 음악과 불 소리';
    function quiet() { score.setPaused(!audible || bookOpen || reading); }
    function render(step) {
      const inPasture = step.k === 'arrive' || step.k === 'beat' && step.i === 0;
      const atBush = step.k === 'beat' && step.i === 1;
      audible = inPasture || atBush;
      score.button.hidden = !canPlay || !audible;
      if (audible) score.setCue(inPasture ? 'horeb-flock' : 'horeb-embers', .12);
      quiet();
      stage.classList.toggle('horeb-pasture', step.k === 'arrive');
      const witness = step.k === 'beat' && step.i >= 1;
      stage.classList.toggle('horeb-witness', witness);
      inspect.hidden = !witness;
      if (!witness) { inspect.remove(); return; }
      if (!inspect.isConnected) stage.append(inspect);
      inspect.classList.toggle('horeb-near', step.i === 1);
      const key = step.i < 4 ? 'standing' : 'covered';
      if (photo.dataset.view !== key) {
        photo.dataset.view = key;
        photo.alt = key === 'standing' ? '푸른 잎 사이에 불이 붙은 떨기나무와 오른쪽에 서 있는 모세' :
          '같은 떨기나무 앞에서 얼굴을 팔로 가린 모세';
        photo.src = BO.horebImages?.[key] || 'assets/horeb/' + key + '.jpg';
      }
      showLabel();
    }
    function enlarge() {
      if (inspect.classList.contains('horeb-near') || photo.dataset.view==='covered' || look.leaf) {
        observe(photo.dataset.view==='covered', inspect, look, record); return;
      }
      const closeButton = el('button', {type:'button',on:{click:()=>dialog.close()}}, '그림 닫기');
      const dialog = el('dialog', {class:'horeb-enlarged','aria-label':'호렙 관찰 그림'},
        closeButton, el('img', {src:photo.src,alt:photo.alt}));
      document.body.append(dialog);
      dialog.showModal();
      dialog.addEventListener('close', () => { dialog.remove(); if (inspect.isConnected) inspect.focus(); }, {once:true});
    }
    function openBook(ref) {
      bookOpen = true;
      quiet();
      app.stopReading();
      scroll(ref, () => { bookOpen = false; if (!closed) quiet(); });
    }
    function setReading(value) { reading = value; if (!closed) quiet(); }
    function close() {
      closed = true;
      score.close();
      for (const event of ['pointerdown', 'keydown', 'click']) screen.removeEventListener(event, score.gesture, true);
    }
    return {render, openBook, setReading, close};
  }
  BO.horebField = {create, scroll, appendRecord};
})();
