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
      pose:Number.isInteger(v?.pose) && v.pose>=76 && v.pose<=92 ? v.pose : null,
      both: v?.both === true, leafView:v?.leafView===true, poseView:v?.poseView===true};
  }
  function observe(compare, inspect, look, onChange, pose=false) {
    const finish = el('button',{type:'button',class:'by-secondary',on:{click:()=>dialog.close()}},'그림 닫기');
    const from = key => BO.horebImages?.[key] || 'assets/horeb/'+key+'.jpg';
    const before = el('img',{src:from('standing'),alt:'불붙은 떨기나무 앞에 모세가 서 있는 모습',draggable:'false'});
    const scene = el('div',{class:compare?'by-frames':'by-frames by-inspect'},before);
    const pointer = el('span',{class:'by-focus','aria-hidden':'true'});
    const name = compare?'두 그림 겹쳐 보기':pose?'모세가 선 곳 표시하기':'가지에 초점 맞추기';
    const start=pose?look.pose||look.leaf||30:look.leaf||80;
    const range = el('input',{type:'range',min:'0',max:'100',step:'1',value:compare?'95':String(start),'aria-label':name});
    const info = el('p',{role:'status'});
    const dialog = el('dialog',{class:'by-observe','aria-label':name},
      el('header',{},el('strong',{},compare?'출 3:2–6 · 두 그림':pose?'앞 그림 · 출 3:4':'출 3:2–3 · 관찰경'),finish),
      scene,range,info);
    const after = el('span',{class:'by-after',role:'img','aria-label':'모세가 얼굴을 가린 모습'});
    let flip;
    if (compare) {
      after.style.backgroundImage='url("'+from('covered')+'")';
      scene.append(after);
      if(look.pose){
        const saved=el('span',{class:'by-focus by-saved-pose','aria-hidden':'true'});
        saved.style.left=look.pose+'%';
        scene.append(saved);
      }
      // 앞 그림의 표시는 확대할 자리를 정한다. 건너뛴 곳은 기본 위치로 비교한다.
      const closeups=el('div',{class:'by-closeups',hidden:true});
      flip=el('div',{class:'by-crops',role:'group','aria-label':'나란히 볼 곳 고르기'});
      for (const part of ['leaf','pose']) {
        const leaf=part==='leaf';
        const focus=look[part]||(leaf?30:84);
        const caption=(leaf?'잎':'자세')+' 나란히 보기';
        const button=el('button',{type:'button',class:'by-secondary by-pose-button',
          'aria-label':(look[part]?'표시한 ':'')+caption,'aria-pressed':'false'},caption);
        const key=part+'View';
        button.classList.toggle('by-examined',!!look[key]);
        button.onclick=()=>{
          const active=button.getAttribute('aria-pressed')!=='true';
          closeups.hidden=!active;scene.hidden=range.hidden=active;
          for (const target of flip.children)target.setAttribute('aria-pressed',String(active&&target===button));
          closeups.replaceChildren();
          if(!active){draw(false);return;}
          for(const [picture,label] of [['standing',leaf?'처음 본 잎':'처음 본 자세'],['covered',leaf?'다음 그림의 잎':'얼굴을 가린 모습']]){
            const image=el('span',{class:'by-closeup',role:'img','aria-label':label});
            image.style.backgroundImage='url("'+from(picture)+'")';
            image.style.backgroundPosition=Math.min(100,(focus-14)*100/72)+'% '+(leaf?'47%':'57%');
            closeups.append(el('div',{},image,label));
          }
          button.classList.add('by-examined');
          if(onChange&&!look[key]){look[key]=true;onChange();}
          info.textContent='그림 관찰 · '+(look[part]?'내가 표시한 곳이에요. ':'')+
            (leaf?'두 그림 모두 푸른 잎이 보여요.':'모세가 얼굴을 가렸어요. 출 3:6')+' 한 번 더 누르면 전체가 보여요.';
        };
        flip.append(button);
      }
      dialog.append(flip);scene.after(closeups);
    }
    if ((pose||compare) && look.leaf) {
      const saved = el('span',{class:'by-focus by-in-focus by-saved-leaf','aria-hidden':'true'});
      saved.style.left = look.leaf+'%';
      scene.append(saved);
    }
    if(pose)pointer.classList.add('by-aim-pose');
    scene.append(pointer);
    const firstTip = compare?'막대를 왼쪽으로 밀어 두 그림 속 모세와 가지를 견줘요.':pose?
      '모세가 선 곳을 짚거나 막대로 원을 옮겨요.':'불꽃 사이로 보이는 잎에 동그라미를 맞춰요.';
    let found = !compare && !!(pose?look.pose:look.leaf);
    function remember() {
      if (onChange && found) {
        const key=compare?'both':pose?'pose':'leaf';
        const value=compare?true:Number(range.value);
        if (look[key]!==value) {
          look[key]=value;
          onChange();
        }
      }
    }
    function draw(moved,point) {
      const x = Number(range.value);
      pointer.style.left = x+'%';
      if (compare) {
        pointer.classList.add('by-divider');
        after.style.clipPath = 'inset(0 0 0 '+x+'%)';
        if (moved && x <= 22) found=true;
      } else {
        // 직접 짚은 곳은 확대 전 그림의 좌표로 확인한다. 아래 막대는 원래의 가로 조절이다.
        const onTarget=(pose?x>=76&&x<=92:x>=18&&x<=41)&&(!point||point.hit);
        pointer.classList.toggle('by-in-focus',onTarget);
        pointer.style.top=point&&!point.hit?point.top+'%':'';
        if(moved)found=onTarget;
      }
      if(flip)flip.hidden=!found&&!look.both;
      info.textContent = found ? (compare ? '그림 관찰 · 같은 자리에 가지가 보여요. 잎과 자세 중 어디가 달라졌나요?' :
        pose?'그림 관찰 · 모세가 서 있는 모습을 표시했어요. 나중에 자세를 견줘 봐요.':
        '그림 관찰 · 불꽃 사이에서 푸른 잎을 찾았어요. 이 자리에 표시를 남겨요.') :
        (point&&!point.hit ? (point.high?'조금 아래에서 ':'조금 위에서 ')+(pose?'모세를 짚어 봐요.':'푸른 잎을 짚어 봐요.') :
          compare && look.leaf ? '초록 원은 내가 찾은 잎이에요. 왼쪽으로 밀어 모세와 잎을 견줘요.' : firstTip);
    }
    function move(e){
      const r=scene.getBoundingClientRect();
      range.value=String(Math.round(100*(e.clientX-r.left)/r.width));
      if(compare){draw(true);return;}
      const image=before.getBoundingClientRect();
      const y=(e.clientY-image.top)/image.height;
      const margin=Math.min(.075,18/image.height);
      const high=y<(pose ? .45 : .40)-margin;
      const low=y>(pose ? .77 : .63)+margin;
      draw(true,{hit:!high&&!low,high,top:Math.max(0,Math.min(100,100*(e.clientY-r.top)/r.height))});
    }
    scene.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;
      scene.setPointerCapture(e.pointerId);move(e);
    });
    scene.addEventListener('pointermove',e=>{if(scene.hasPointerCapture(e.pointerId))move(e);});
    scene.addEventListener('pointerup',e=>{
      if(scene.hasPointerCapture(e.pointerId)){move(e);remember();}
    });
    range.addEventListener('input',()=>draw(true));
    range.addEventListener('change',remember);
    draw(false);document.body.append(dialog);dialog.showModal();
    dialog.addEventListener('close',()=>{remember();dialog.remove();if(inspect.isConnected)inspect.focus({preventScroll:true});},{once:true});
  }
  function appendRecord(card) {
    const look = observation();
    if (!look.leaf && !look.both && !look.pose) return;
    const label = look.both ? '두 그림을 견준 기록' : look.pose?'모세가 선 곳':'내가 찾은 잎';
    const button = el('button',{type:'button',class:'by-verse by-return-leaf',
      on:{click:()=>observe(look.both, button, look,null,!look.both&&!!look.pose)}},label+' 다시 보기');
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
      const label = near ? (look.leaf?'잎 표시함 · 다시 보기':'선택 관찰 · 잎 찾기') :
        covered ? (look.both?(look.leafView&&look.poseView?'두 곳 관찰함 · 다시 보기':'잎과 자세 나란히 보기'):'선택 관찰 · 두 그림 견주기') :
        look.pose?'자세 표시함 · 다시 보기':'선택 관찰 · 모세가 선 곳 찾기';
      inspect.classList.toggle('by-visited',!!(near?look.leaf:covered?look.both:look.pose));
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
      const compare=photo.dataset.view==='covered';
      observe(compare,inspect,look,record,!compare&&!inspect.classList.contains('horeb-near'));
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
