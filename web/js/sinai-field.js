/* 시내산에서 탐험대가 남긴 두 사진. 원문은 고정 판본에서 읽고 기록하는 것은 카메라 위치뿐이다. */
(function(){
  'use strict';
  const app=BO.app2d, el=app.el, scripture=BO.wildScripture;
  const views={
    arrival:{name:'산 앞에 친 장막',verse:'19:2',aim:[14,62],radius:[13,19],alt:'아침 햇빛이 비치는 산 아래, 직물 장막들이 늘어선 이스라엘 진영'},
    witness:{name:'멀리 선 백성',verse:'20:18',aim:[84,69],radius:[14,17],alt:'시내산 위에 빽빽한 구름과 연기가 있고, 백성이 산에서 떨어져 모여 선 모습'}
  };
  function source(key){return BO.sinaiImages?.[key]||'assets/sinai/'+key+'.webp';}
  // 맞는 사진을 붙여 관찰 기록을 마친 그 다음 그리기에서만 참이다 (저장하지 않는다). 다시 열거나 새로 고치면 화면은 맨 위에서 시작한다.
  let landed=false;
  function button(words,click,css='sf-button'){
    return el('button',{type:'button',class:css,on:{click}},words);
  }
  function bounded(value,min,max){return Math.max(min,Math.min(max,value));}
  function point(value,fallback){
    return Array.isArray(value)&&value.length===2&&value.every(n=>Number.isFinite(n)&&n>=0&&n<=100)?value:fallback;
  }
  function setCrop(image,xy){
    image.style.backgroundPosition=xy.map(n=>bounded((n-20)/.6,0,100)+'%').join(' ');
  }
  function crop(key,xy){
    const image=el('span',{class:'sf-crop',role:'img','aria-label':views[key].name+' 확대'});
    image.style.backgroundImage='url("'+source(key)+'")';
    setCrop(image,xy);
    return image;
  }
  // 두 사진에서 같은 자리를 확대한다. 수첩의 좌표는 연구실로 가져가는 원래 사진과 분리한다.
  const landmarks=[
    {name:'가운데 길',aim:[56,65],radius:[13,9],guide:'온우 · 길 가운데에도 사람들이 모여 있네.'},
    {name:'오른쪽 무리',aim:views.witness.aim,radius:views.witness.radius,guide:'최온 · 오른쪽을 봐. 사람들이 산을 향해 서 있어.'},
    {name:'산마루',aim:[50,22],radius:[18,16],guide:'휴 · 같은 산마루가 구름에 가려졌어.'}
  ];
  function inside({aim,radius},xy){
    return Math.hypot((xy[0]-aim[0])/radius[0],(xy[1]-aim[1])/radius[1])<=1;
  }
  function comparePlaces({p,board,img,photo,review,viewTitle,key,save,play}){
    const shots=landmarks.map((place,i)=>{
      const xy=point(p.pairedPlaces?.[i],null);
      return xy&&inside(place,xy)?xy:null;
    });
    const active=el('details',{class:'sf-pairs'});
    const title=el('summary',{});
    const lead=el('p',{},'『탐험대 이야기』 그림에서 동그라미를 밀어 두 사진의 같은 자리를 봐요.');
    const tracking=el('span',{class:'sf-pair-aim','aria-hidden':'true'});
    const front=el('img',{class:'sf-pair-overlay',src:source('arrival'),alt:'',draggable:'false'});
    const divider=el('i',{class:'sf-pair-divider','aria-hidden':'true'});
    const pair=el('div',{class:'sf-pair-crops'});
    const lenses=['arrival','witness'].map((k,i)=>{
      const lens=crop(k,[50,50]);
      pair.append(el('figure',{},lens,el('figcaption',{},i?'구름이 덮인 때':'장막을 친 때')));
      return lens;
    });
    const tip=el('p',{role:'status'});
    const take=app.tapAfterDrag(button('이 자리 사진 남기기',stamp,'sf-shutter'));
    const album=el('div',{class:'sf-pair-album','aria-label':'함께 본 자리'});
    const cards=landmarks.map((place,i)=>{
      const card=app.tapAfterDrag(button('',()=>{
        if(shots[i]){aim(shots[i]);keep();tip.textContent=place.guide;}
        else tip.textContent=['길 한가운데 작은 사람들을 찾아봐요.','오른쪽 길가에 서 있는 사람들을 찾아봐요.','가장 높은 산봉우리 위를 찾아봐요.'][i];
      }));
      album.append(card);return card;
    });
    let at=point(p.pairedAim,[32,46]),pointer=null;
    function keep(){p.pairedAim=at;save();}
    function aim(value){
      at=value;
      front.style.clipPath='inset(0 '+(100-at[0])+'% 0 0)';
      divider.style.left=tracking.style.left=at[0]+'%';tracking.style.top=at[1]+'%';
      const index=landmarks.findIndex(place=>inside(place,at));
      tracking.classList.toggle('sf-aligned',index>=0);
      lenses.forEach((lens,i)=>{
        lens.style.backgroundPosition=at.map(n=>bounded((n-10)/.8,0,100)+'%').join(' ');
        lens.setAttribute('aria-label',(i?'구름이 덮인 때':'장막을 친 때')+(index>=0?' · '+landmarks[index].name:'')+' 확대');
      });
      tip.textContent=index<0?'두 그림의 달라진 곳을 찾아요.':landmarks[index].guide;
      cards.forEach((card,i)=>card.classList.toggle('sf-here',i===index));
    }
    function show(){
      const n=shots.filter(Boolean).length;
      title.textContent='같은 자리의 두 사진 겹치기 · '+n+' / 3';
      cards.forEach((card,i)=>{
        card.replaceChildren(el('span',{},landmarks[i].name+(shots[i]?' ✓':'')));
        if(shots[i])card.prepend(crop('witness',shots[i]));
        card.setAttribute('aria-label',landmarks[i].name+(shots[i]?' 사진 다시 보기':' 단서'));
      });
    }
    function stamp(){
      const index=landmarks.findIndex(place=>inside(place,at));
      if(index<0){
        play('tap');tip.textContent='조금 더 옮겨 봐요. 아래 단서를 짚어도 돼요.';return;
      }
      const old=shots[index];
      shots[index]=at.slice();p.pairedPlaces=shots;keep();show();play('shutter');
      tip.textContent=old?'이 자리에서 새로 고른 구도를 남겼어요.':shots.every(Boolean)?
        '세 자리 모두 찾았어요. 아래 사진을 짚어 두 때를 다시 살펴봐요.':landmarks[index].name+' 사진을 남겼어요.';
    }
    function steer(e){
      const rect=board.getBoundingClientRect();
      aim([bounded(100*(e.clientX-rect.left)/rect.width,2,98),bounded(100*(e.clientY-rect.top)/rect.height,3,97)]);
    }
    board.addEventListener('pointerdown',e=>{
      if(!active.open||!e.isPrimary||e.button!==0)return;
      pointer=e.pointerId;board.setPointerCapture(pointer);steer(e);
    });
    board.addEventListener('pointermove',e=>{if(e.pointerId===pointer)steer(e);});
    board.addEventListener('lostpointercapture',()=>{if(pointer!==null){keep();pointer=null;}});
    board.addEventListener('keydown',e=>{
      if(!active.open)return;
      const direction={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[e.key];
      if(direction){
        e.preventDefault();aim([bounded(at[0]+direction[0],2,98),bounded(at[1]+direction[1],3,97)]);keep();
      }
      if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)stamp();}
    });
    const oldTitle=viewTitle.lastChild.textContent;
    function toggle(){
      const on=active.open;
      if(on){
        board.setAttribute('role','group');board.setAttribute('aria-label','같은 자리에서 두 풍경 보기. 방향키로 옮기고 엔터로 사진을 남겨요.');
        board.tabIndex=0;board.append(front,divider,tracking);aim(at);
      }else{
        board.removeAttribute('role');board.removeAttribute('aria-label');board.removeAttribute('tabindex');
        front.remove();divider.remove();tracking.remove();
      }
      review.hidden=on;
      img.src=source(on?'witness':key);img.alt=views[on?'witness':key].alt;
      viewTitle.lastChild.textContent=on?'같은 자리의 두 풍경':oldTitle;
      if(on&&active.isConnected&&innerHeight<700)board.scrollIntoView({block:'start'});
    }
    active.append(title,lead,pair,tip,take,album);show();photo.append(active);
    active.open=p.pairedOpen===true;
    active.addEventListener('toggle',()=>{p.pairedOpen=active.open;toggle();save();});
    if(active.open)toggle();
  }
  // 보이는 칸 (화면 글 칸과 창이 겹친 곳) 안에 다 들었는가 (고침 116).
  function shown(node){
    const box=node.closest('.sf-scroll')?.getBoundingClientRect()||{top:0,bottom:innerHeight}, r=node.getBoundingClientRect();
    return r.top>=Math.max(box.top,0)-1&&r.bottom<=Math.min(box.bottom,innerHeight)+1;
  }
  function inFrame(key,xy){
    return inside(views[key],xy)||(key==='witness'&&inside(landmarks[0],xy));
  }
  function mount({p,stage,s,advance,openDialog,book,play,save,redraw,ask,refreshHints,next,restart}){
    const phase=p.phase, complete=phase===3, repair=phase===1;
    const comparing=phase===2&&!!point(p.crowdPhoto,null);
    const key=phase<2||phase===2&&p.backLook&&!comparing||complete&&p.reviewEarly?'arrival':'witness', scene=views[key];
    const crew=BO.wildField.crew, lead=crew[Math.min(phase,2)];
    // 8~10세 이야기(나이를 고른 게임): 관측 단계는 지금 할 일 하나만 금빛이다 (guide, sinai.css).
    // 고침 84 (12-18, 아이 흉내 96판): 11세 이상도 같은 표시를 쓴다. 처음 모습은 같고 ('사진 찍기'·'관측창 고정'이 원래 금빛),
    // 헛찍은 뒤에는 짚을 그림 둘레, 헛고정 뒤에는 밀어야 할 쪽 화살표, 앞 장면을 보는 동안은 '구름이 덮인 때'가 금빛이고 셔터는 보통 색이다.
    // 96판 (11~13세)은 헛찍어도 금빛 그대로인 '사진 찍기'·'관측창 고정'만 거듭 눌러, 첫 두 단계에 약 1분씩 쓰고 셋째 단계는
    // 9분 넘게 맴돌다 끝내지 못했다 (시내산 본편을 끝낸 8~10세 봇 판 16개는 금빛 그림 둘레·화살표를 따라 45~91초에 지났다). 안내 글은 나이마다 그대로다.
    const eye=!!app.state.tier;
    const task=complete?'시내산 관찰 기록':comparing?'말씀 곁에 사진 붙이기':
      ['백성이 처음 장막을 친 곳','끊어진 산 능선 잇기','백성이 멈춰 선 자리'][phase];
    const instruction=comparing?'출애굽기 20장 18절을 읽고, 두 사진 중 그 순간을 찍은 사진을 골라 보세요.':
      ['풍경에서 큰 장막을 찾아 초점을 옮기고 사진을 찍으세요.',
       '관측기 아래쪽 필름이 밀렸어요. 좌우로 밀어 경계에서 끊긴 산 능선을 이어 보세요.',
       '산에서 눈을 돌려 보세요. 멀리 모여 선 백성을 찾아 사진에 담으세요.'][phase];
    const status=el('p',{class:'sf-feedback',role:'status'});
    const root=el('div',{class:'sf-game sf-ridge'});
    const board=el('div',{class:'sf-board','data-phase':String(phase)});
    const img=el('img',{class:'sf-world',src:source(key),alt:scene.alt,draggable:'false'});
    board.append(img);
    const note=el('section',{class:'sf-note','aria-label':'탐험대 현장 수첩'});
    const head=el('h2',{class:'sf-task-title',tabindex:'-1'},task);
    const panel=el('div',{class:'sf-panel'});
    const photoFor=k=>point(k==='arrival'?p.tentPhoto:p.crowdPhoto,views[k].aim);
    function reading(ref){
      const block=el('aside',{class:'sf-scripture','aria-label':'말씀 기록'},
        el('small',{},'말씀 기록 · '+scripture.edition),el('blockquote',{},scripture.verses[ref]),
        button('출애굽기 '+ref+' 두루마리',()=>book(ref),'sf-verse'));
      return block;
    }
    function card(k,select){
      const name=views[k].name;
      const card=select?button('',()=>select(k),'sf-print sf-pick'):el('figure',{class:'sf-print'});
      if(select)card.setAttribute('aria-label',name+' 사진 붙이기');
      card.append(crop(k,photoFor(k)),el(select?'span':'figcaption',{}, name));
      return card;
    }
    const personal=el('figure',{class:'sf-print sf-personal'});
    function showPersonal(){
      const shot=p.personalPhoto,valid=shot&&Object.hasOwn(views,shot.scene)&&point(shot.xy,null);
      if(valid){
        const col=['왼쪽','가운데','오른쪽'][Math.min(2,Math.floor(shot.xy[0]*.03))];
        const row=['위','가운데','아래'][Math.min(2,Math.floor(shot.xy[1]*.03))];
        personal.classList.remove('sf-empty-print');
        personal.replaceChildren(crop(shot.scene,shot.xy),el('figcaption',{},'내가 고른 풍경 · '+(row===col?'한가운데':row+' '+col)));
      }else{
        personal.classList.add('sf-empty-print');
        personal.replaceChildren(el('figcaption',{},'연구실 사진 한 장 · 다른 곳을 찍어도 여기에 남아요.'));
      }
    }
    showPersonal();
    const badge=el('div',{class:'sf-credit'},BO.wildFeel.portrait(lead.id,complete?'smile':'neutral'),el('span',{},'탐험대 수첩 · '+lead.name));
    panel.append(badge,head);
    if(!complete)panel.append(el('p',{class:'sf-direction'},instruction));
    const viewTitle=el('div',{class:'sf-scene-title'},
      el('span',{},phase<2?'출애굽기 19장':'출애굽기 19–20장'),
      el('strong',{},key==='witness'?'시내산에 덮인 구름':repair?'셋째 날을 기다리며':'산 앞에 친 진영'));
    const photo=el('section',{class:'sf-scene','aria-label':'시내산 현장'},viewTitle,board);
    // 단계가 바뀔 때 직전 조작이 키보드였으면 새 제목 다음의 Tab 한 번으로 관측창에 돌아간다.
    const previous=document.activeElement;
    const keyboard=previous?.closest('.sf-ridge')&&previous.matches(':focus-visible');
    root.addEventListener('focusin',e=>{
      if(!e.target.matches(':focus-visible')||e.target===head&&!keyboard)return;
      root.classList.add('sf-keys');
      e.target.scrollIntoView({block:e.target===head?'start':'nearest',inline:'nearest'});
    });
    const tools=el('div',{class:'sf-tools'});
    let hintTarget,leave=null,picks=null;
    if(!complete&&!comparing){
      if(keyboard)photo.insertBefore(head,board);
      board.tabIndex=0;board.setAttribute('role','group');
      board.setAttribute('aria-label',repair?'필름 정렬. 좌우 방향키로 필름을 움직이세요.':'현장 카메라. 방향키로 조준하고 엔터로 촬영하세요.');
      const reticle=el('span',{class:'sf-reticle','aria-hidden':'true'},el('i',{}),el('i',{}),el('i',{}),el('i',{}));
      const subject=views[phase===0?'arrival':'witness'];
      const target=subject.aim;
      let xy=point(p.finder,[49,46]).slice();
      let offset=Number.isFinite(p.filmOffset)?bounded(p.filmOffset,-21,21):15;
      let strip;
      if(repair){
        strip=el('div',{class:'sf-film-strip','aria-hidden':'true'},
          el('img',{src:source(key),alt:'',draggable:'false'}));
        board.append(strip,el('span',{class:'sf-seam','aria-hidden':'true'}));
      }else board.append(reticle);
      const marker=el('span',{class:'sf-hint-mark',hidden:true,'aria-hidden':'true'});
      marker.style.left=(repair?50:target[0])+'%';marker.style.top=(repair?35:target[1])+'%';board.append(marker);
      hintTarget=marker;
      const preview=el('div',{class:'sf-lens-preview','aria-label':'관측창 확대'});
      const lens=repair?null:crop(key,xy);
      if(lens){preview.append(lens,el('span',{},'관측창'));tools.append(preview);}
      const targeted=()=>!(phase===2&&p.backLook)&&inFrame(key,xy);
      const aligned=()=>Math.abs(offset)<=2;
      // 수첩의 상세 설명은 한 번만 읽어 준다. 사진 곁에는 지금 손으로 할 일을 남긴다.
      const instructionBar=el('span',{class:'sf-camera-tip'});
      // 헛찍은 풍경은 수첩의 '내가 고른 풍경'(p.personalPhoto)으로 남는다. 같은 풍경을 이미 헛찍었으면 새로 고쳐도 짚을 그림이 금빛이다.
      let triedFilm=false,fired=!repair&&p.personalPhoto?.scene===key;
      function advice(ready,missed){
        if(phase===2&&p.backLook){
          return missed?'아래 ‘구름이 덮인 때’를 눌러요.':'장막을 친 때예요. 구름 낀 때와 견줘 봐요.';
        }
        if(repair){
          if(ready)return '능선이 이어졌어요. 이제 고정해요.';
          if(!triedFilm)return '휴 · 아래 필름을 좌우로 밀어 보세요.';
          return offset>0?'← 아래 필름을 왼쪽으로 밀어요.':'→ 아래 필름을 오른쪽으로 밀어요.';
        }
        if(ready)return '초점이 맞았어요. 사진을 찍어요.';
        if(missed)return phase===0?'풍경 저장 · 큰 장막을 짚어 보세요.':'풍경 저장 · 멀리 선 백성을 짚어요.';
        return phase===0?'최온 · 큰 장막에 초점을 맞춰 보세요.':'온우 · 가운데 길이나 오른쪽 무리에 초점을 맞춰 봐.';
      }
      function guide(missed=false){
        const ready=repair?aligned():targeted();
        const text=advice(ready,missed);
        if(instructionBar.textContent!==text){
          instructionBar.textContent=text;
          instructionBar.dataset.state=ready?'ready':triedFilm||missed?'retry':'aim';
        }
        board.classList.toggle('sf-ready',ready);
        // 아이 흉내 29판 (12-17): 처음 한 번은 '사진 찍기'(풍경 한 장은 마음대로 찍는다). 헛찍은 뒤에는 짚을 그림
        // (필름은 밀어야 할 쪽 화살표), 초점이 맞으면 다시 '사진 찍기'. 앞 장면을 보는 동안은 '구름이 덮인 때'.
        // 고치기 전에는 헛찍어도 '사진 찍기'만 금빛이라 봇이 풍경만 거듭 찍다가 106초에 멈췄다.
        if(eye)root.dataset.todo=phase===2&&p.backLook?'back':ready||!fired?'shoot':repair?(offset>0?'left':'right'):'aim';
      }
      const announce=()=>{status.textContent=repair?(aligned()?'능선이 이어졌어요. 관측창을 고정해 보세요.':'그림의 위아래 경계에서 능선이 어긋난 만큼 움직이세요.'):
        targeted()?'관찰 대상이 렌즈 안에 들어왔어요.':'지금 렌즈에 담긴 풍경이에요.';};
      const refresh=()=>{
        guide();
        if(repair){strip.firstChild.style.transform='translateX('+offset+'%)';return;}
        reticle.style.left=xy[0]+'%';reticle.style.top=xy[1]+'%';
        setCrop(lens,xy);
      };
      function record(){
        if(repair){
          if(!aligned()){
            triedFilm=true;fired=true;guide();
            status.textContent=offset>0?'아래 능선이 오른쪽으로 밀렸어요. 왼쪽으로 조금 옮겨 보세요.':'아래 능선이 왼쪽으로 밀렸어요. 오른쪽으로 조금 옮겨 보세요.';
            play('tap');return;
          }
          delete p.finder;advance();return;
        }
        if(phase===2&&p.backLook){guide(true);status.textContent='이 길에 누가 나타났을까요? 구름이 덮인 풍경에서 같은 자리를 보세요.';return;}
        play('shutter');
        if(!targeted()){
          p.personalPhoto={scene:key,xy:xy.slice()};save();showPersonal();
          fired=true;guide(true);
          status.textContent=phase===0?'이 풍경을 수첩에 담았어요. 큰 장막도 찾아볼까요?':'이 풍경을 수첩에 담았어요. 이번엔 멀리 선 백성을 찾아보세요.';
          return;
        }
        delete p.finder;
        if(phase===0){p.tentPhoto=xy.slice();advance();}
        else{p.crowdPhoto=xy.slice();save();play('found');refreshHints();redraw();}
      }
      function nudge(dx,dy){
        if(repair){offset=bounded(offset+dx*2,-21,21);p.filmOffset=offset;}
        else{xy=[bounded(xy[0]+dx*5,2,98),bounded(xy[1]+dy*5,3,97)];p.finder=xy;}
        refresh();announce();save();play('tap');
      }
      const arrows=el('div',{class:'sf-arrows',role:'group','aria-label':repair?'필름 움직이기':'렌즈 움직이기'});
      for(const [symbol,label,dx,dy] of [['◀','왼쪽',-1,0],['▲','위',0,-1],['▼','아래',0,1],['▶','오른쪽',1,0]]){
        if(repair&&dy)continue;
        const b=button(symbol,()=>nudge(dx,dy));b.setAttribute('aria-label',(repair?'필름 ':'렌즈 ')+label);arrows.append(b);
      }
      // 고침 91 (12-18): 작은 휴대폰 (360×740·375×667 세로)과 가로 화면에서는 헛고정 뒤 금빛 '◀'·'▶' (수첩 아래)가 화면 밖이다
      // (아이 흉내 115판: '관측창 고정'만 거듭 누름). 밀어야 할 쪽을 필름 위에도 같은 금빛 단추로 보인다 (할 일 표시가 left/right일 때만, CSS).
      // 누르면 아래 단추와 같이 한 칸 옮기고 판 끌기는 시작하지 않는다. 화면 읽기와 Tab에는 넣지 않는다 (판의 방향키와 아래 단추가 같은 일).
      if(repair)for(const [symbol,dir,dx] of [['◀','left',-1],['▶','right',1]]){
        const b=el('button',{type:'button',class:'sf-film-nudge','data-dir':dir,tabindex:'-1','aria-hidden':'true',
          on:{pointerdown:e=>e.stopPropagation(),click:()=>nudge(dx,0)}},symbol);
        board.append(b);
      }
      let drag=null;
      function aim(event){
        const r=board.getBoundingClientRect();
        if(repair){offset=bounded(drag.offset+100*(event.clientX-drag.x)/r.width,-21,21);p.filmOffset=offset;}
        else{xy=[bounded(100*(event.clientX-r.left)/r.width,2,98),bounded(100*(event.clientY-r.top)/r.height,3,97)];p.finder=xy;}
        refresh();
      }
      board.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        drag={id:e.pointerId,x:e.clientX,offset};board.setPointerCapture(e.pointerId);aim(e);
      });
      board.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)aim(e);});
      board.addEventListener('lostpointercapture',()=>{if(drag){drag=null;save();announce();}});
      board.addEventListener('keydown',e=>{
        const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(direction){e.preventDefault();nudge(...direction);}
        if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)record();}
      });
      const shutter=app.tapAfterDrag(button(repair?'관측창 고정':'사진 찍기',record,'sf-shutter'));
      tools.append(arrows);refresh();
      panel.append(tools,status,button('동료에게 묻기',ask,'sf-hint'));
      photo.append(el('div',{class:'sf-action-bar'},instructionBar,shutter));
      if(phase===2){
        const times=el('div',{class:'sf-review',role:'group','aria-label':'같은 자리의 두 풍경'});
        for(const k of ['arrival','witness']){
          const b=button(k==='arrival'?'장막을 친 때':'구름이 덮인 때',()=>{p.backLook=k==='arrival';save();redraw();});
          b.setAttribute('aria-pressed',String(key===k));times.append(b);
        }
        photo.append(times);
      }
    }else if(comparing){
      photo.append(el('div',{class:'sf-caption'},'탐험대가 촬영한 두 기록'));
      const select=k=>{
        if(k==='arrival'){status.textContent='이 사진은 진영에 도착했을 때 찍었어요. 출 19:2에 보관했어요.';play('tap');return;}
        delete p.backLook;landed=true;advance();
      };
      picks=el('div',{class:'sf-prints'},card('arrival',select),card('witness',select));
      panel.append(reading('20:18'),picks,status);
    }else{
      panel.append(el('div',{class:'sf-prints'},card('arrival'),card('witness')),
        el('p',{class:'sf-saved'},stage.card+' 관찰 카드 · '+stage.pin),
        button('말씀 인장 · 출 '+stage.seal,()=>book(stage.seal),'sf-verse'),
        leave=button('금송아지 사건으로',next,'sf-shutter'),
        button('이 장소 다시 답사',restart,'sf-hint'));
      const review=el('div',{class:'sf-review'},['arrival','witness'].map(k=>{
        const b=button(views[k].name,()=>{p.reviewEarly=k==='arrival';save();redraw();});
        b.setAttribute('aria-pressed',String(key===k));return b;
      }));
      photo.append(review);
      comparePlaces({p,board,img,photo,review,viewTitle,key,save,play});
    }
    if(phase===1){
      const kept=button('',()=>book('19:2'),'sf-kept');
      kept.append(crop('arrival',photoFor('arrival')),el('span',{},'보관한 첫 사진 · 산 앞의 장막'));note.append(kept);
    }
    if(phase>=2&&key==='witness'&&BO.sinaiStory&&openDialog){
      photo.append(BO.sinaiStory.entry({p,save,openDialog,board,photo}));
    }
    if(!comparing)photo.append(reading(complete?'20:18':phase===0?'19:2':phase===1?'19:11':'20:2'));
    if(phase>=2)note.append(button('십계명 원문 펼치기 · 출 20:1–17',()=>book('20:1'),'sf-verse'));
    const recordIndex=complete||comparing?6:[0,2,3][phase];
    const caption=el('p',{class:'sf-event'},stage.beats[recordIndex].notes[s.mode]);
    const report=el('details',{class:'sf-report'},el('summary',{},'이때 무슨 일이 있었나요?'),caption);
    note.append(report,personal);
    const progress=el('ol',{class:'sf-progress','aria-label':'탐사 진행'});
    ['최온 · 장막','휴 · 산마루','온우 · 백성'].forEach((label,i)=>{
      const li=el('li',{'aria-current':i===phase?'step':null},(i<phase?'✓ ':'')+label);
      if(i<phase)li.classList.add('sf-done');progress.append(li);
    });
    root.append(photo,progress,el('div',{class:'sf-desk'},panel,note));
    // 8~10세: '말씀 곁에 사진 붙이기'에서 맞는 사진을 붙여 관찰 기록을 마친 그때 금빛 '금송아지 사건으로'가 보이게 한다.
    // 아이 흉내 36~40판은 다시 그린 화면의 맨 위만 보며 선택 영상과 사진 탭을 16초씩 오갔다 (단추는 관찰 기록 아래 화면 밖).
    // 고침 81 (12-18): 11세 이상도 마친 그때 '금송아지 사건으로'가 보이게 한다 (모든 화면 크기에서 관찰 기록 아래 화면 밖이었다).
    // 고침 90 (12-18): 키보드(Tab·Enter)로 사진을 붙여 마친 때는 화면을 내리지 않는다. 초점이 간 새 제목이 위로 밀려
    // 가로 568×320에서 가려졌다 (3차 ridge-keys). 키보드로는 Tab으로 단추에 가면 그때 단추가 화면 안으로 들어온다.
    if(landed){landed=false;if(complete&&!keyboard)requestAnimationFrame(()=>leave.scrollIntoView({block:'nearest'}));}
    // 고침 116 (12-19, 아이 흉내 148판 여섯째·157판 다섯째·158판 다섯째, 가로 844×340·844×390 원정 시내산): '말씀 곁에 사진 붙이기'는 그림과 진행 줄 아래 수첩에 있다.
    // 무리를 찍은 그때 화면을 처음부터 다시 그리면 맨 위의 그림만 보여, 고를 사진 두 장이 잰 13가지 화면 크기 모두에서 다 보이지 않았다
    // (844×390은 보이는 칸 45~390에 사진 1012~1264). 봇 셋은 위 메뉴 '원정 화면'과 '이어 하기'만 오갔다.
    // 이 단계를 그린 때 (찍은 그때와 다시 들어온 때) 두 장이 다 보이지 않으면 보이게 민다. 키보드로 찍은 때는 고침 90처럼 밀지 않는다.
    if(comparing&&!keyboard)requestAnimationFrame(()=>{if(picks.isConnected&&!shown(picks))picks.scrollIntoView({block:'nearest'});});
    return {root,head,onMode(){caption.textContent=stage.beats[recordIndex].notes[s.mode];},hint(level){
      if(level<1||complete||comparing)return;
      status.textContent=repair?'휴 · 경계선에서 산의 비탈이 이어지는 곳을 찾아봐.':phase===0?'최온 · 천 지붕 아래 어두운 입구가 보여.':'온우 · 산에서 떨어져 선 사람들을 찾아보자.';
      badge.classList.toggle('sf-pulse',level>=2);
      if(hintTarget)hintTarget.hidden=level<3;
    }};
  }
  BO.sinaiField={mount,views,source,crop,point,inFrame};
})();
