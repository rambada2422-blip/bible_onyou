/* 금송아지 사건을 목격하는 탐험대의 관찰지와 파노라마 필름. 세 친구는 기록만 편집한다. */
(function () {
  'use strict';
  const el=BO.app2d.el;
  const views=[
    {key:'rings',title:'백성이 가져온 금고리',place:'진영에서',verse:'32:3',beat:0,music:'wild-calf-camp',alt:'산 아래 장막에서 여러 사람이 아론에게 금 귀고리를 가져오는 모습'},
    {key:'tablets',title:'산 아래 깨진 두 돌판',place:'산기슭에서',verse:'32:19',beat:4,music:'wild-calf-stone',alt:'산기슭 앞에 깨진 돌판이 놓여 있고 그 뒤로 진영과 송아지 형상이 보이는 모습'},
    {key:'return',title:'다시 나아가는 모세',place:'다음 날',verse:'32:30',beat:6,music:'wild-calf-return',alt:'다음 날 진영을 뒤로하고 산으로 다시 나아가는 모세'}
  ];
  const hintLines=['금고리들이 모인 천 위를 살펴보세요.','산 능선과 땅이 이어지는 두 필름을 골라 자리를 바꿔 보세요.','장절을 읽고 그때의 풍경을 띠에 끼워 보세요.'];
  const actions=['고리 자국을 수집하기','끊어진 기록 필름 잇기','장절에 현장 기록 끼우기'];
  const source=v=>BO.calfImages?.[v.key]||'assets/calf/'+v.key+'.webp';
  const button=(words,click,cls='sf-button')=>el('button',{type:'button',class:cls,on:{click}},words);
  const maxView=p=>Math.min(p.phase,2);
  // 기록 하나를 마친 그 다음 그리기에서만 참이다 (저장하지 않는다). 다시 열거나 새로 고치면 화면은 맨 위에서 시작한다.
  let landed=false;
  // 고침 117: 그 기록을 키보드로 마쳤는가 (그때는 화면을 움직이지 않는다). landed와 함께만 쓴다.
  let landedByKey=false;
  // 키보드로 누른 단추인가. 옛 사파리(15.4 전)는 :focus-visible을 몰라 matches가 오류를 내므로 그때는 손가락으로 본다.
  const byKey=n=>{try{return !!n&&n.matches(':focus-visible');}catch(e){return false;}};
  // 고침 117: first부터 last까지를 보이는 칸(스크롤 칸과 화면이 겹친 곳) 안으로 올린다. 이미 다 보이면 그대로 두고,
  // 한 화면에 다 들어가지 않으면 first(안내 글)를 맨 위에 둔다.
  function reveal(first,last){
    if(!first.isConnected||!last.isConnected)return;
    let top=0,bottom=innerHeight;
    for(let n=first.parentElement;n&&n!==document.documentElement;n=n.parentElement){
      const o=getComputedStyle(n).overflowY;
      if((o==='auto'||o==='scroll')&&n.scrollHeight>n.clientHeight){
        const r=n.getBoundingClientRect();top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom);break;
      }
    }
    const a=first.getBoundingClientRect(),b=last.getBoundingClientRect();
    if(a.top>=top-1&&b.bottom<=bottom+1)return;
    if(b.bottom-a.top<=bottom-top&&a.top>=top-1)last.scrollIntoView({block:'nearest'});
    else first.scrollIntoView({block:'start'});
  }
  function view(p){
    if(Number.isInteger(p.calfView)&&p.calfView>=0&&p.calfView<=maxView(p))return views[p.calfView];
    return views[p.phase===3&&p.reviewEarly?0:maxView(p)];
  }
  // 기록 필름을 놓는 동작만 처리한다. 고르기·읽기·통과 조건은 탭과 동일하다.
  function moveRecord(rail,source,slots,accept,miss){
    let down,copy,moved=false;
    function clear(){
      down=null;copy?.remove();copy=null;
      slots.forEach(slot=>slot.classList.remove('cf-aim'));
    }
    function place(e){
      if(!down||down.id!==e.pointerId)return;
      if(!moved&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<=10)return;
      moved=true;
      if(!copy){
        copy=source.cloneNode(true);
        copy.setAttribute('aria-hidden','true');copy.inert=true;copy.classList.add('cf-lifted');
        copy.style.width=Math.min(source.offsetWidth,rail.offsetWidth*.71)+'px';rail.append(copy);
      }
      const box=rail.getBoundingClientRect();
      copy.style.left=(e.clientX-box.left)+'px';copy.style.top=(e.clientY-box.top)+'px';
      const node=document.elementFromPoint(e.clientX,e.clientY);
      const i=slots.findIndex(slot=>slot.contains(node));
      slots.forEach((target,k)=>target.classList.toggle('cf-aim',k===i));
      return i;
    }
    source.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||source.disabled)return;
      down={id:e.pointerId,x:e.clientX,y:e.clientY};moved=false;
      source.setPointerCapture(e.pointerId);
    });
    source.addEventListener('pointermove',place);
    source.addEventListener('pointerup',e=>{
      if(e.pointerId!==down?.id)return;
      const i=place(e);clear();
      if(i!==undefined){if(i<0)miss();else accept(i);}
    });
    source.addEventListener('pointercancel',clear);
    source.addEventListener('lostpointercapture',clear);
    source.addEventListener('click',e=>{if(moved&&e.detail)e.stopImmediatePropagation();},true);
    source.classList.add('cf-lift');
  }
  function mount({p,s,stage,advance,book,play,save,redraw,ask,progress,restart,journal,recordExit,exitLabel='답사 마치기'}){
    const phase=p.phase, done=phase===3, current=view(p), index=views.indexOf(current);
    const lead=BO.wildField.crew[maxView(p)];
    // 8~10세 이야기(나이를 고른 게임): 지금 누를 것 하나만 금빛이다 (calf.css). 아이 흉내 30판은 필름이 어긋난 채
    // 늘 금빛인 '필름 고정하고 온우 부르기'만 거듭 눌러 210초에 막혔고, 첫 화면에는 금빛이 없어 돋보기 원을 24초 만에 찾았다.
    const young=s.mode===0&&!!BO.app2d.state.tier;
    const root=el('div',{class:'sf-game cf-game'}), head=el('h2',{class:'sf-task-title',tabindex:'-1'},done?'모은 세 장의 기록':actions[phase]);
    const board=el('div',{class:'cf-board'},el('img',{src:source(current),alt:current.alt,draggable:'false'}));
    const bar=el('div',{class:'cf-bar'});
    const scene=el('section',{class:'sf-scene cf-scene','aria-label':'산 아래 현장'},
      el('div',{class:'sf-scene-title'},el('span',{},current.place),el('strong',{},current.title)),board,bar);
    const caption=el('p',{class:'cf-caption'});
    scene.insertBefore(caption,done?null:bar);
    const feedback=el('p',{class:'cf-feedback',role:'status'});
    const prompt=el('p',{class:'cf-hint',role:'status',hidden:true});
    const credit=el('div',{class:'sf-credit'},BO.wildFeel.portrait(lead.id,done?'smile':'neutral'),
      el('span',{},'『탐험대 이야기』 '+lead.name));
    const panel=el('div',{class:'sf-panel cf-panel'},credit,prompt,head);
    const story=el('p',{class:'cf-account'});
    const account=el('section',{class:'cf-story','aria-label':'사건 안내'},el('b',{},'사건 기록 · 출 '+stage.beats[current.beat].ref),story);
    const scripture=BO.wildScripture;
    if(index===1){
      const detail=el('details',{class:'cf-inspect'},el('summary',{},'돌판 너머의 진영 확대'));
      const crop=el('div',{class:'cf-crop',role:'img','aria-label':'진영에 모여 있는 백성과 작은 금송아지'});
      crop.style.backgroundImage='url("'+source(current)+'")';
      detail.append(crop);scene.insertBefore(detail,bar);
      detail.addEventListener('toggle',()=>{if(detail.open)play('found');});
    }
    let hintTarget=null,leave=null,task=null;
    function turn(i){
      if(i===index)return;
      p.calfView=i;save();play('tap');redraw();
    }
    function finishStep(){
      delete p.calfView;delete p.reviewEarly;
      landed=true;landedByKey=byKey(document.activeElement);
      s.actor=Math.min(2,phase+1);advance();
    }
    function addReading(ref){
      scene.append(el('aside',{class:'sf-scripture','aria-label':'말씀 기록'},el('small',{},'말씀 기록 · '+scripture.edition),
        recordExit?null:el('blockquote',{},scripture.verses[ref]),button('출 '+ref+' 두루마리 열기',()=>book(ref),'sf-verse')));
    }
    function drawViewChooser(){
      const nav=el('div',{class:'cf-views',role:'group','aria-label':'모은 현장 다시 보기'});
      views.slice(0,maxView(p)+1).forEach((v,i)=>{
        const b=button(v.place,()=>turn(i));b.setAttribute('aria-pressed',String(i===index));
        if(done)b.prepend(el('img',{src:source(v),alt:'',draggable:'false'}));
        nav.append(b);
      });
      scene.insertBefore(nav,board);
    }
    if(phase>0)drawViewChooser();
    if(phase===0){
      // 실제 귀고리에는 손을 대지 않고 탐험대 관찰지의 세 창을 문지른다.
      const target=button('⌕',openLens,'cf-pin');
      target.setAttribute('aria-label','금고리가 모인 자리 확대');board.append(target);
      const leadIn=el('strong',{},'그림에서 천 위에 모인 금고리를 찾으세요.');
      const rub=el('div',{class:'cf-rub',role:'group','aria-label':'금고리 확대 관찰지'});
      rub.style.backgroundImage='url("'+source(current)+'")';
      const cells=[0,1,2].map(i=>{
        const b=button('',()=>expose(i),'cf-paper');b.setAttribute('aria-label',['왼쪽','가운데','오른쪽'][i]+' 관찰창 문지르기');
        rub.append(b);return b;
      });
      let mask=Number.isInteger(p.rubMask)?p.rubMask&7:0;
      const record=BO.app2d.tapAfterDrag(button('기록하고 휴 부르기',finishStep,'sf-shutter'));
      function sync(){
        rub.hidden=!p.lensOpen;record.hidden=!p.lensOpen;record.disabled=mask!==7;target.hidden=!!p.lensOpen;
        for(const [i,b] of cells.entries()){
          const open=Boolean(mask&(1<<i));b.classList.toggle('cf-clear',open);b.setAttribute('aria-pressed',String(open));
        }
        leadIn.textContent=!p.lensOpen?'그림에서 천 위에 모인 금고리를 찾으세요.':mask!==7?'확대 관찰지를 손가락으로 쓸거나 세 칸을 누르세요.':'세 창에 금고리 자국이 남았어요.';
        hintTarget=!p.lensOpen?target:mask!==7?cells.find((_,i)=>!(mask&(1<<i))):record;
        if(young){
          root.dataset.todo=!p.lensOpen?'pin':mask!==7?'rub':'record';
          cells.forEach(b=>b.toggleAttribute('data-todo',b===hintTarget));
        }
      }
      function openLens(){
        const key=byKey(target);
        p.lensOpen=true;save();play('found');sync();progress();cells[0].focus({preventScroll:true});
        // 고침 117: 손가락으로 '⌕'를 누른 그때 펼친 관찰지(안내 글과 세 창)가 화면 안에 오게 한다. 가로 화면에서는 현장 그림 아래 화면 밖이라
        // 누른 뒤 화면이 그대로였다 (아이 흉내 212·213판은 화면을 아래로 밀어 찾음). 키보드로 누른 때는 그대로다.
        if(!key)reveal(leadIn,rub);
      }
      function expose(i){
        if(mask&(1<<i))return;
        mask|=1<<i;p.rubMask=mask;save();play(mask===7?'found':'sand');sync();progress();
        // 고침 117: 셋째 창을 문지른 그때 금빛 '기록하고 휴 부르기'가 화면 안 (844×390 가로·375×553·280×520에서 세 창 아래 화면 밖이었다).
        if(mask===7&&!byKey(cells[i]))record.scrollIntoView({block:'nearest'});
      }
      let rubbing=null;
      function sweep(event){
        const box=rub.getBoundingClientRect();
        if(event.clientY<box.top||event.clientY>box.bottom||event.clientX<box.left||event.clientX>box.right)return;
        expose(Math.min(2,Math.floor((event.clientX-box.left)*3/box.width)));
      }
      rub.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;rubbing=e.pointerId;rub.setPointerCapture(rubbing);sweep(e);});
      rub.addEventListener('pointermove',e=>{if(e.pointerId===rubbing)sweep(e);});rub.addEventListener('lostpointercapture',()=>{rubbing=null;});
      bar.append(leadIn,rub,record);sync();
    }else if(phase===1&&index===1){
      let order=Array.isArray(p.filmOrder)&&p.filmOrder.slice().sort().join(',')==='0,1,2'?p.filmOrder.slice():
        (p.dial===stage.aim?[0,1,2]:[1,2,0]);
      let selected=Number.isInteger(p.filmPick)&&order[p.filmPick]!==undefined?p.filmPick:-1;
      // 고침 85 (12-18, 아이 흉내 97판): 11세 이상은 처음 모습 그대로다 (고정 단추 금빛, 필름 표시 없음). 필름이 어긋난 채
      // '필름 고정하고 온우 부르기'를 누른 뒤에는 8~10세와 같은 표시를 쓴다 (지금 누를 필름 한 칸 금빛, 고정 단추는 보통 색).
      // 97판 (14~19세)은 늘 금빛인 고정 단추를 세 번 헛누르고 필름을 골랐다 풀었다 하다 약 50초 뒤 원정 화면으로 나갔다.
      // 헛누름은 저장하지 않는다 (새로 고치면 처음 모습). 안내 글은 나이마다 그대로다.
      let cue=young;
      const strips=el('div',{class:'cf-strips',role:'group','aria-label':'휴의 세 조각 기록 필름'});
      const pieces=order.map((_,i)=>{
        const b=button('',()=>choose(i),'cf-strip');strips.append(b);return b;
      });
      const tip=el('strong',{},'어긋난 사진 두 칸을 골라 서로 바꾸세요.');
      const lock=button('필름 고정하고 온우 부르기',()=>{
        if(order.some((n,i)=>n!==i)){
          feedback.textContent='바위와 산 능선이 경계에서 끊겨 있어요. 위 풍경을 보며 필름을 이어 보세요.';play('tap');
          tip.textContent='위 그림과 같은 풍경이 되도록 두 칸을 바꿔 보세요.';cue=true;sync();return;
        }
        finishStep();
      },'sf-shutter');
      function sync(){
        for(const [i,b] of pieces.entries()){
          const frame=order[i];
          b.style.backgroundImage='url("'+source(current)+'")';b.style.backgroundPosition=(frame*50)+'% center';
          b.setAttribute('aria-pressed',String(selected===i));b.setAttribute('aria-label',(i+1)+'번째 필름 · '+['왼쪽 풍경','가운데 풍경','오른쪽 풍경'][frame]);
        }
        // 다음에 누를 곳: 다 맞으면 고정 단추, 고른 필름이 없으면 어긋난 첫 칸, 골랐으면 그 자리에 들어갈 필름
        // (이미 맞는 칸을 골랐으면 그 칸이라 다시 눌러 내려놓는다). 전에는 고른 칸을 다시 가리켜, 도움 원을 따라 누르면 고르기가 풀렸다.
        const wrong=order.findIndex((n,i)=>n!==i);
        hintTarget=wrong<0?lock:pieces[selected<0?wrong:order.indexOf(selected)];
        if(cue){
          root.dataset.todo=wrong<0?'lock':'film';
          pieces.forEach(b=>b.toggleAttribute('data-todo',b===hintTarget));
        }
      }
      function choose(i){
        let landed=false;
        if(selected<0){selected=i;tip.textContent='이 필름과 자리를 바꿀 칸을 고르세요.';}
        else if(selected===i){selected=-1;tip.textContent='자리를 바꿀 두 필름을 고르세요.';}
        else{
          [order[selected],order[i]]=[order[i],order[selected]];selected=-1;
          const aligned=order.every((n,k)=>n===k);landed=aligned;
          tip.textContent=aligned?'사진의 능선이 온전히 이어졌어요.':'두 필름의 자리를 바꿨어요.';
          feedback.textContent='';play(aligned?'found':'wood');
        }
        p.filmOrder=order.slice();p.filmPick=selected;save();sync();progress();
        // 고침 92 (12-18, 아이 흉내 117판 8~10세 360×740): 필름이 다 이어진 그때 금빛 '필름 고정하고 온우 부르기'가 세 필름 아래
        // 화면 밖이라 (위 756 / 화면 740) 진한 장면 탭('진영에서')과 원정 화면을 오가며 약 140초를 헤맸다. 그 단추를 화면 안으로 올린다.
        // 나이마다 같다 (11세 이상도 고정 단추가 금빛). 키보드로 이은 때는 화면을 움직이지 않는다 (고른 칸이 위로 가려지지 않게, 고침 90과 같다).
        if(landed&&!pieces[i].matches(':focus-visible'))lock.scrollIntoView({block:'nearest'});
      }
      bar.append(tip,strips,lock);sync();task=[tip,lock];
    }else if(phase===1){
      const back=button('필름 맞추기로 돌아가기',()=>turn(1),'sf-shutter');bar.append(back);hintTarget=back;
    }else if(phase===2){
      const line=el('strong',{class:'cf-drop'}), rail=el('div',{class:'cf-rail',role:'group','aria-label':'온우의 장절 기록 띠'});
      const photos=el('div',{class:'cf-attached','aria-label':'연결한 사진'});
      const choices=[2,0,1].map(i=>{
        const tile=button('',()=>attach(i),'cf-card');
        tile.append(el('img',{src:source(views[i]),alt:'',draggable:'false'}),el('span',{},views[i].title));
        BO.app2d.tapAfterDrag(tile);
        moveRecord(bar,tile,[line],()=>attach(i),()=>{feedback.textContent='사진을 맨 위 장절 칸까지 끌어 놓거나 짚어요.';});
        rail.append(tile);return tile;
      });
      const ref=button('',()=>book(views[Math.min(p.mapped,2)].verse),'sf-verse');
      const finish=button('현장 수첩에 보관',()=>{if(p.mapped===3)finishStep();},'sf-shutter');
      function sync(){
        const all=p.mapped===3;
        line.textContent=all?'세 장의 현장 기록을 이었어요.':(p.mapped+1)+' / 3 · 출 '+views[p.mapped].verse+' 사진을 이 칸에 끌거나 아래 사진을 짚어요.';
        photos.replaceChildren(...views.slice(0,p.mapped).map(v=>el('figure',{},
          el('img',{src:source(v),alt:v.title}),el('figcaption',{},'출 '+v.verse))));
        photos.hidden=!p.mapped;
        ref.textContent=all?'다시 읽기 · 출 32:30':'이 칸의 말씀 · 출 '+views[p.mapped].verse;
        choices.forEach((tile,k)=>{tile.disabled=[2,0,1][k]<p.mapped;});
        finish.hidden=!all;hintTarget=all?finish:choices[[2,0,1].indexOf(p.mapped)];
        // 8~10세: 지금 칸에 끼울 사진 하나만 금빛, 셋을 다 끼우면 '현장 수첩에 보관'(원래 금빛). 아이 흉내 36~40판은 필름을 고정한 뒤
        // 금빛이 없어 진한 장면 탭('진영에서'·'산기슭에서'·'다음 날')만 오가며 약 33초를 보냈다 (사진 카드는 크림색).
        if(young){
          root.dataset.todo=all?'keep':'card';
          choices.forEach(b=>b.toggleAttribute('data-todo',b===hintTarget));
        }
      }
      function attach(i){
        if(i!==p.mapped){feedback.textContent='이 풍경의 말씀은 출 '+views[i].verse+'에 있어요. 지금 열려 있는 칸의 말씀을 살펴보세요.';play('tap');return;}
        p.mapped++;save();feedback.textContent=views[i].title+' 기록을 끼웠어요.';play('found');sync();progress();
        // 셋째 사진을 끼운 그때 금빛 '현장 수첩에 보관'이 화면 안에 오게 한다 (끼운 사진들 아래 화면 밖이었다).
        // 고침 96: 11세 이상도 같다 (처음에는 8~10세만). 아이 흉내 127판 (14~19세 360×740)이 이 칸에서 화면을 아래로 민 뒤에야 지나가
        // 재 보니, 11세 이상은 셋째 사진을 끼운 그때 보관 단추가 375×667·360×740·390×844·568×320 모두 화면 아래 밖이었다.
        // 보관한 뒤의 나가는 단추는 고침 81이 다뤘다.
        if(p.mapped===3)finish.scrollIntoView({block:'nearest'});
      }
      bar.append(line,BO.app2d.tapAfterDrag(ref),rail,feedback,photos,BO.app2d.tapAfterDrag(finish));sync();task=[line,rail];
    }else{
      bar.append(el('strong',{},'현장 수첩 · 관찰 기록 세 장'));
      panel.append(el('strong',{},stage.card+' 관찰 카드'),button('말씀 인장 · 출 '+stage.seal,()=>book(stage.seal),'sf-verse'),
        ...(recordExit?[]:[el('p',{class:'sf-saved'},'고정 선반 · '+stage.pin)]),
        leave=recordExit?button(exitLabel,recordExit,'sf-shutter'):button('시내산 수첩으로',journal,'sf-shutter'),button('이 장소 다시 답사',restart));
    }
    if(done){
      // 수첩의 목격·소리 기록만 구분한다. 사진 세 장의 진도와 본문은 그대로 둔다.
      const notes=[
        {name:'여호수아 · 백성이 떠드는 소리',ref:'32:17',seen:false},
        {name:'모세 · 송아지와 춤추는 모습',ref:'32:19',seen:true},
        {name:'모세 · 노래하는 소리',ref:'32:18',seen:false}
      ];
      const pocket=el('details',{class:'cf-pocket'});
      const title=el('summary',{},'온우의 기록 · 들은 일과 본 일');
      const task=el('p',{class:'cf-slip'}),hint=el('p',{role:'status'});
      const role=el('p',{class:'cf-sort-label'},'『탐험대 이야기』 온우와 함께 기록을 나눠요.');
      const heard=button('귀로 들은 일',()=>pick(false)), seen=button('눈으로 본 일',()=>pick(true));
      const evidence=button('',()=>book(currentNote().ref),'sf-verse');
      const trace=el('ol',{class:'cf-sorted'});
      const redo=button('다시 나누기',()=>begin(0));
      const forward=button('앞 절부터 나누기',()=>begin(1));
      const backward=button('끝 절부터 나누기',()=>begin(2));
      function begin(order){
        p.noteOrder=order;p.testimony=0;save();sync();heard.focus();
      }
      const bridge=el('div',{class:'cf-bridge'},el('b',{},'모세의 두 간구를 비교해 봐요.'),
        button('산에서 · 출 32:11',()=>book('32:11'),'sf-verse'),
        button('다음 날 · 출 32:32',()=>book('32:32'),'sf-verse'));
      const other=el('div',{class:'cf-new-order'},redo,forward,backward);
      const mat=el('div',{class:'cf-mat'},task,el('div',{class:'cf-options'},heard,seen));
      pocket.append(title,role,mat,hint,evidence,trace,bridge,other);
      [heard,seen,evidence,redo,forward,backward].forEach(BO.app2d.tapAfterDrag);
      moveRecord(mat,task,[heard,seen],i=>pick(i===1),()=>{
        hint.textContent='두 칸 가운데 하나에 놓거나 원하는 칸을 짚어 봐요.';
      });
      if(!Number.isInteger(p.testimony)||p.testimony<0||p.testimony>3)p.testimony=0;
      if(![0,1,2].includes(p.noteOrder))p.noteOrder=0;
      function sequence(){
        return (p.noteOrder===2?[1,2,0]:p.noteOrder===1?[0,2,1]:[0,1,2]).map(i=>notes[i]);
      }
      function currentNote(){return sequence()[Math.min(p.testimony,2)];}
      function pick(bySight){
        if(p.testimony>=3)return;
        const n=currentNote();
        if(bySight!==n.seen){
          hint.textContent='출 '+n.ref+'에서 무엇으로 알게 되었는지 다시 확인해 봐요.';
          play('tap');evidence.focus({preventScroll:true});return;
        }
        p.testimony++;
        if(p.testimony===3)p.noteRoutes=(p.noteRoutes||0)|(1<<(p.noteOrder||0));
        save();sync();play('found');
      }
      function sync(){
        const done=p.testimony===notes.length;
        title.replaceChildren('온우의 기록 · 들은 일과 본 일 ',el('span',{},p.testimony+' / 3'));
        role.textContent=done?'『탐험대 이야기』 두 귀로 들은 소리와 눈으로 본 모습을 나눴어요.':
          '『탐험대 이야기』 기록을 끌어 놓거나 두 칸 중 하나를 짚어요.';
        heard.hidden=seen.hidden=evidence.hidden=task.hidden=done;
        task.replaceChildren(el('small',{},'출 '+currentNote().ref),el('strong',{},currentNote().name));
        evidence.textContent='근거 확인 · 출 '+currentNote().ref;
        hint.textContent=done?'같은 사건을 두고 모세가 두 번 간구한 기록도 살펴봐요.':p.noteOrder===1?'앞 절부터 살펴봐요.':p.noteOrder===2?'끝 절부터 거슬러 봐요.':'';
        trace.replaceChildren(...sequence().slice(0,p.testimony).map(n=>
          el('li',{},el('b',{},n.seen?'본 일':'들은 일'),n.name,button('출 '+n.ref,()=>book(n.ref),'sf-verse'))));
        bridge.hidden=other.hidden=!done;
        [redo,forward,backward].forEach((b,i)=>b.textContent=['다시 나누기','앞 절부터 나누기','끝 절부터 나누기'][i]+(i>0&&(p.noteRoutes&(1<<i))?' ✓':''));
      }
      pocket.addEventListener('toggle',()=>{
        if(pocket.open)pocket.scrollIntoView({block:'center'});
      });
      sync();bar.append(pocket);
    }
    addReading(current.verse);
    if(!done){
      if(phase!==2)panel.append(feedback);
      panel.append(button('동료에게 묻기',ask,'sf-hint'));
    }
    const ending=el('div',{class:'cf-ending'});
    if(index===2){
      ending.append(button('모세의 간구 · 출 32:32',()=>book('32:32'),'sf-verse'),
        button('백성에게 일어난 일 · 출 32:35',()=>book('32:35'),'sf-verse'));
      account.append(ending);
    }
    if(index===1)account.append(button('그날 진에서 겪은 일 · 출 32:28',()=>book('32:28'),'sf-verse'));
    function updateStory(){
      const notes=stage.beats[current.beat].notes[s.mode];
      const first=notes.indexOf('. ')+1;
      caption.textContent=first?notes.slice(0,first):notes;
      story.textContent=first?notes.slice(first).trim():'';
    }
    updateStory();root.append(scene,el('div',{class:'sf-desk'},panel,account));
    // 8~10세: '현장 수첩에 보관'으로 세 기록을 다 마친 그때 금빛 나가는 단추('성막으로 떠나기' 또는 '시내산 수첩으로')가 보이게 한다.
    // 아이 흉내 32·36~39판은 다시 그린 화면의 맨 위(장면 탭·두루마리)만 보며 20~33초를 헤맸다 (단추는 현장 그림 아래 화면 밖).
    // 고침 81 (12-18): 11세 이상도 세 기록을 마친 그때 나가는 단추가 보이게 한다 (모든 화면 크기에서 현장 그림 아래 화면 밖이었다).
    // 고침 117 (12-20, 가로 봇 212·213판 11~13세·14~19세 844×390): '기록하고 휴 부르기'로 첫 기록을 마치면 다시 그린 화면이 맨 위
    // (장면 탭과 현장 그림)에서 시작해 둘째 기록의 필름 세 칸과 고정 단추가 그림 아래 화면 밖이었다 (가로 8크기 모두, 844×390에서 필름 위 820px).
    // 봇은 보이는 진한 장면 탭('진영에서'·'산기슭에서')만 오가다 원정 화면으로 나갔다. 필름을 고정한 뒤 셋째 기록의 장절 칸과 사진도 같았다.
    // 그래서 손가락으로 한 기록을 마친 그때만 다음 기록의 할 일(안내 글부터 고정 단추까지, 장절 칸부터 사진 띠까지)을 화면 안으로 올린다.
    // 처음 들어선 때·다시 열거나 새로 고친 때·키보드로 마친 때는 그대로 맨 위다 (확인표 108번의 첫 할 일 '⌕'는 장면 제목과 그림을 먼저 보인다).
    if(landed){
      landed=false;
      if(done)requestAnimationFrame(()=>leave.scrollIntoView({block:'nearest'}));
      else if(task&&!landedByKey)requestAnimationFrame(()=>reveal(...task));
    }
    return {root,head,onMode(){updateStory();this.hint(0);},hint(level){
      prompt.hidden=!level;
      const line=phase===0&&p.lensOpen?'세 관찰창을 손가락으로 쓸어 보세요.':hintLines[phase];
      prompt.textContent=level?lead.name+' · '+line:'';
      credit.classList.toggle('sf-pulse',level>=2);
      root.querySelectorAll('.cf-guide').forEach(n=>n.classList.remove('cf-guide'));
      if(level>=3)hintTarget?.classList.add('cf-guide');
    }};
  }
  BO.calfField={mount,view};
})();
