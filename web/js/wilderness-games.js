/* 광야 지도에서 직접 해 보는 수첩 놀이. 본편과 별도로 활동의 흔적만 남긴다. */
(function(){
  'use strict';
  const {el,tapAfterDrag,pic}=BO.app2d;
  // 지도에 보이는 수량은 지금 손으로 맞춘 사진과 끝까지 그린 방향만 센다.
  function label(id,seen,full,camp){
    const s=seen||{},n=bits=>bits===3?2:bits===1||bits===2?1:0;
    const before=full?full+' · ':'';
    if(id==='manna'){
      const k=[1,2,4].filter(b=>s.given&b).length;
      const badge=camp&&BO.mannaTable.ribbon(camp);
      // 세 그릇을 마친 표시와 다음 선택 놀이를 구별한다.
      if(k===3&&!badge)return (full||'그릇')+' ✓ · 장막 나누기';
      if(full)return before+(badge?badge+' 무늬 ✓':k+'/3');
      return k<3?'그릇 '+k+'/3':'장막 ✓';
    }
    if(id==='sabbath'){
      const k=n(s.paired);
      if(k<2&&s.pairedOnce===true)return before+'두 날 완료 ✓ · 다시 '+(s.packed?'맞춘 사진 '+k+'/2':'두 몫 나누기');
      return before+(s.packed?'두 몫 ✓':'두 몫 나누기')+' · 맞춘 사진 '+k+'/2'+(k===2?' ✓':'');
    }
    if(id==='rock'){
      const k=n(s.routes);
      return before+'물길 '+k+'/2'+(k===2?' ✓':'')+' · 물소리'+(s.heard===true?' ✓':'');
    }
    return full+(s.done?' ✓':'');
  }
  // 한 손가락으로 그림을 옮긴다. 탭·키보드는 같은 놓기 함수를 쓴다.
  function carry(root,source,targets,token,canLift,place){
    let start,dragged=false,badge;
    function clear(){
      start=null;badge?.remove();badge=null;
      targets.forEach(b=>b.classList.remove('wf-aim'));
    }
    function move(e){
      if(!start||e.pointerId!==start.id)return;
      if(!dragged&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<=10)return;
      dragged=true;
      if(!badge){badge=token();root.append(badge);}
      const r=root.getBoundingClientRect();
      badge.style.left=(e.clientX-r.left)+'px';badge.style.top=(e.clientY-r.top)+'px';
      const node=document.elementFromPoint(e.clientX,e.clientY);
      const k=targets.findIndex(b=>b.contains(node));
      targets.forEach((b,i)=>b.classList.toggle('wf-aim',i===k));
      return k;
    }
    source.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      dragged=false;
      if(!canLift())return;
      start={id:e.pointerId,x:e.clientX,y:e.clientY};source.setPointerCapture(e.pointerId);
    });
    source.addEventListener('pointermove',move);
    source.addEventListener('pointerup',e=>{
      if(e.pointerId!==start?.id)return;
      const index=move(e);clear();
      if(index!==undefined)place(index);
    });
    source.addEventListener('lostpointercapture',clear);
    source.addEventListener('pointercancel',clear);
    source.addEventListener('click',e=>{if(dragged&&e.detail)e.stopImmediatePropagation();},true);
    source.classList.add('wf-lift');
  }
  function provisions(ctx){
    const {work,store,checkpoints,crew,st,lead,message,world,feedback,complete,button,save,dewStripe}=ctx;
    const two=st.id==='sabbath';
    const trip=two?dayTrip(ctx):null;
    if(two&&store.packed&&trip.resume())return;
    function family(){
      BO.mannaTable.mount(ctx,carry,()=>{
        provisions(ctx);
        work.querySelector('.mt-open')?.focus({preventScroll:true});
      });
    }
    const notes=BO.mannaTable.record(ctx.camp);
    const stamp=BO.mannaTable.ribbon(ctx.camp);
    if(!two&&store.given===7&&notes?.active===true){family();return;}
    const tents=tapAfterDrag(button(stamp?'장막 다시 보기 · '+stamp:notes?'장막 이어 하기':'식구 수대로 나누기',()=>{
      family();work.querySelector('.mt-tent:not(:disabled),.mt-tool')?.focus({preventScroll:true});
    },'mt-open'));
    const labels=two?['오늘','내일']:crew.map(a=>a.name);
    const art=world(two?!!store.packed:true);
    const grain=tapAfterDrag(button('한 몫',()=>feedback('그릇을 짚거나 사진에서 그릇까지 끌어요.'),'wf-handful'));
    const dish=el('div',{class:'wf-dishes'});
    const bowls=labels.map((name,i)=>{
      const b=tapAfterDrag(button('',()=>serve(i),'wf-dish'));
      b.setAttribute('aria-label',name+' 그릇');
      if(dewStripe)b.setAttribute('aria-description','푸른 두 줄 무늬');
      dish.append(b);return b;
    });
    const open=tapAfterDrag(button('두 날의 사진 맞추기',()=>{
      store.sorting=true;save();daybook(ctx,true);
    },'wf-primary wf-day-sort'));
    function draw(){
      const packed=!!store.packed;
      for(const [i,b] of bowls.entries()){
        const supplied=two?(packed?1:i===0?2:0):Number(!!(store.given&(1<<i)));
        const bowl=el('span',{class:'wf-bowl'+(dewStripe?' dew-pattern':''),role:'img',
          'aria-label':supplied+'몫'+(dewStripe?' · 푸른 두 줄 무늬':'')},'●'.repeat(supplied));
        b.replaceChildren(two?el('b',{},labels[i]):pic(crew[i].id+'-avatar','',''),
          bowl,el('span',{},two?(supplied+'몫'):labels[i]));
        if(two&&i===0&&stamp){
          b.setAttribute('aria-description','만나 장막에서 받은 '+stamp+' 무늬');
          const patch=el('span',{class:'mt-patch mt-'+notes.mark,title:'장막의 '+stamp+' 무늬','aria-hidden':'true'},el('span',{class:'mt-symbol'}));
          b.querySelector('b').append(patch);
        }
        b.classList.toggle('wf-supplied',!!supplied);
      }
      grain.disabled=two?packed:store.given===7;
      grain.hidden=grain.disabled;
      grain.textContent=two?'오늘에서 한 몫':'한 몫씩 · '+(3-bowls.filter((b,i)=>store.given&(1<<i)).length)+'몫 남음';
      tents.hidden=two||store.given!==7;
      open.hidden=!two||!packed;
      if(trip)trip.entry.hidden=!packed;
      if(two&&store.paired===3)open.textContent='두 날의 사진 다시 보기';
      work.classList.toggle('wf-packed',grain.disabled);
      lead.textContent=two?(packed?'여섯째 날에 거둔 두 몫이에요.':
        '여섯째 날이에요. 사진이나 오늘 그릇에서 한 몫을 내일로 끌어요. 그릇을 짚어도 돼요.'):
        (grain.disabled?'세 친구에게 한 몫씩 나눴어요.':'들판에서 한 몫씩 그릇으로 끌어요. 빈 그릇을 짚어도 돼요.');
    }
    function serve(i){
      if(grain.disabled)return;
      if(i<0){feedback('그릇에 닿지 않았어요. 다시 끌어 봐요.');return;}
      if(two){
        if(!i){feedback('오늘 그릇에는 벌써 두 몫이 있어요.');message.scrollIntoView({block:'nearest'});return;}
        store.packed=true;BO.drawWilderness(art,st.id,true);draw();
        complete('내일 몫을 남겼어요. 두 사진을 볼까요?');
      }else{
        if(store.given&(1<<i)){feedback(labels[i]+'의 몫은 있어요. 빈 그릇을 찾아봐요.');return;}
        store.given=(store.given||0)|(1<<i);draw();save();
        if(store.given===7)complete('모두 나눴어요. 다음 두 날의 기록에도 이 그릇을 써요.');
        else feedback(labels[i]+'의 그릇에 한 몫을 놓았어요.','cup');
      }
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        bowls[i].querySelector('.wf-bowl').animate?.([{transform:'translateY(-6px)'},{transform:'translateY(0)'}],{duration:260});
      }
    }
    for(const source of two?[art,grain,bowls[0]]:[art,grain]){
      carry(work,source,bowls,()=>el('span',{class:'wf-carry-grain','aria-hidden':'true'}),()=>!grain.disabled,serve);
    }
    work.replaceChildren(art,grain,dish,open,tents);
    if(two)work.append(trip.entry);
    draw();
    if(two&&store.sorting&&store.packed){daybook(ctx,false);return;}
    if(two&&checkpoints.manna?.done)message.textContent=stamp?'장막에서 남긴 '+stamp+' 무늬예요.':'만나를 나누던 수첩 속 그릇이에요.';
    if(!two&&checkpoints.elim?.done){
      const spot=checkpoints.elim.shelter?'샘 곁 그늘막':'종려나무 그늘';
      message.textContent=spot+'에서 쉬던 세 친구의 그릇이에요.';
    }
  }
  function daybook(ctx,focus){
    const {work,store,st,world,lead,message,replay,button,feedback,save}=ctx;
    work.classList.remove('wf-packed');
    let chosen=-1;
    const cards=el('div',{class:'wf-day-cards'});
    const days=el('div',{class:'wf-day-targets'});
    const slots=st.frames.map((day,i)=>{
      const b=tapAfterDrag(button('',()=>drop(chosen,i),'wf-day-slot'));
      b.setAttribute('aria-label',day+' 사진 놓기');
      days.append(b);return b;
    });
    const trip=dayTrip(ctx);
    const order=store.order===1?[0,1]:[1,0];
    const photos=st.photoCrops.map((crop,i)=>{
      const photo=el('canvas',{role:'img','aria-label':st.trail[i][0],width:336,height:185});
      photo.getContext('2d').drawImage(world(i===1),...crop,0,0,336,185);
      const b=tapAfterDrag(button('',()=>{
        chosen=i;draw();feedback('어느 날에 본 모습일까요? 그날을 짚어요.');
      },'wf-day-card'));
      b.append(photo,el('span',{},st.trail[i][0]));b.setAttribute('aria-label',st.trail[i][0]+' 고르기');
      carry(work,b,slots,()=>{
        const piece=el('canvas',{class:'wf-carry-photo',width:168,height:92,'aria-hidden':'true'});
        piece.getContext('2d').drawImage(photo,0,0,168,92);return piece;
      },()=>!b.disabled,k=>drop(i,k));
      return b;
    });
    const back=tapAfterDrag(button('그릇으로 돌아가기',()=>{
      delete store.sorting;save();message.textContent='';replay.hidden=false;provisions(ctx);
      work.querySelector('.wf-day-sort').focus();
    }));
    const again=tapAfterDrag(button('사진 다시 섞기',()=>{
      if(store.paired===3)store.pairedOnce=true;
      store.order=store.order===1?0:1;store.paired=0;save();daybook(ctx,true);
    }));
    function draw(){
      const finished=store.paired===3;
      lead.textContent=finished?'두 날의 풍경을 모두 찾았어요.':'사진을 맞는 날로 끌어요. 사진과 날짜를 차례로 짚어도 돼요.';
      trip.entry.hidden=!finished;
      cards.hidden=finished;again.hidden=!finished;replay.hidden=true;
      for(const [i,b] of photos.entries()){
        const fixed=!!(store.paired&(1<<i));
        b.disabled=fixed;b.setAttribute('aria-pressed',String(i===chosen));
        b.querySelector('span').textContent=st.trail[i][0]+(fixed?' ✓':'');
        slots[i].disabled=fixed;slots[i].classList.toggle('wf-supplied',fixed);
        slots[i].replaceChildren(el('strong',{},st.frames[i]));
        if(fixed){
          const thumb=el('canvas',{width:336,height:185,'aria-hidden':'true'});
          thumb.getContext('2d').drawImage(b.querySelector('canvas'),0,0);
          slots[i].append(thumb,el('span',{},st.evidence[i][0]),el('small',{},'출 '+st.evidence[i][1]));
          slots[i].setAttribute('aria-label',st.frames[i]+' · '+st.evidence[i][0]+' · 출 '+st.evidence[i][1]);
        }else slots[i].append(el('span',{},'＋'));
      }
      if(finished)message.textContent='여섯째 날에는 두 배를 거두고, 일곱째 날에는 쉬었어요.';
    }
    function drop(i,k){
      if(i<0){feedback('먼저 사진 한 장을 골라요.');return;}
      if(i!==k){
        chosen=i;draw();
        feedback(k<0?'날짜가 있는 칸에 사진을 놓아요.':i?'장막 곁에서 쉬고 있어요. 백성이 쉰 날은 언제였나요?':'들판에서 거두고 있어요. 두 배를 거둔 날은 언제였나요?');
        message.scrollIntoView({block:'nearest'});return;
      }
      store.paired=(store.paired||0)|(1<<i);chosen=-1;save();
      feedback(st.frames[i]+' · '+st.evidence[i][0]+'을 찾았어요.',store.paired===3?'clear':'found');draw();
      if(store.paired===3)again.focus({preventScroll:true});
      else photos[1-i].focus({preventScroll:true});
    }
    cards.append(...order.map(i=>photos[i]));
    message.textContent='';work.replaceChildren(cards,days,el('div',{class:'wf-day-keys'},again,back),trip.entry);draw();
    if(focus)(photos[order.find(i=>!photos[i].disabled)]||again).focus();
  }
  // 탐험대 수첩에서만 하는 이틀 살림 놀이. 광야 답사와 원래의 두 몫·두 사진은 건드리지 않는다.
  function dayTrip(ctx){
    const {camp,button,save}=ctx;
    const memo=BO.mannaTable.dayMemo(camp);
    const {practice,slot,mark,names}=memo;
    const level=camp.mode;
    const raw=camp.dayTrips?.[level]?.[slot];
    const valid=k=>Number.isInteger(k)&&k>=0&&k<=2&&(level===0||k!==mark);
    const home=(valid(raw?.home)||raw?.home===-1)?raw.home:(level?-1:mark);
    const mask=level?7^(1<<mark):7;
    const wins=Number.isInteger(raw?.wins)&&raw.wins>0&&raw.wins<=7?(raw.wins&mask):0;
    const note={home,wins,open:raw?.open===true,rest:raw?.rest===true,put:raw?.put};
    function remember(){
      if(!Array.isArray(camp.dayTrips))camp.dayTrips=[];
      if(!Array.isArray(camp.dayTrips[level]))camp.dayTrips[level]=[];
      camp.dayTrips[level][slot]=note;
      save();
    }
    const title=practice?'연습':names[mark];
    const count=[0,1,2].filter(k=>wins&(1<<k)).length;
    const limit=level?2:3;
    const done=count?' '+count+'/'+limit+(count===limit?' ✓':''):'';
    const entry=tapAfterDrag(button('선택 · '+title+' 장막의 이틀'+done,()=>{
      note.open=true;openTrip(ctx,memo,note,remember,true);
    },'wf-trip-open'));
    return {entry,resume:()=>{if(note.open)openTrip(ctx,memo,note,remember,false);return note.open;}};
  }
  function openTrip(ctx,memo,note,remember,focus){
    const {work,camp,world,lead,message,feedback,button,replay,store}=ctx;
    const {practice,mark,names,sizes}=memo;
    const level=camp.mode;
    const here=level?mark:note.home;
    const crew=level?[mark,note.home]:[here];
    const family=sizes[here]||0,neighbor=level?sizes[note.home]||0:0;
    const n=family+neighbor;
    // 중간 연령은 우리 장막만 이미 먹은 상태. 높은 연령은 두 집 합계가 맞아도 한 집에 모자란다.
    const total=2*n-(level===1?family:0);
    const shift=note.home===(mark+1)%3?Math.min(2,neighbor-1):-Math.min(2,family-1);
    const start=level===2?[family+shift,neighbor-shift]:[level?family:0];
    const sum=a=>a.reduce((v,k)=>v+k,0);
    const enough=()=>level===2?note.put[0]===family&&note.put[1]===neighbor:note.put[0]===n;
    const action=(text,run,cls)=>tapAfterDrag(button(text,run,cls));
    const back=action(store.sorting?'사진으로':'그릇으로',()=>{
      note.open=false;remember();
      work.classList.remove('wf-trip');
      replay.hidden=false;message.textContent='';
      provisions(ctx);
      work.querySelector('.wf-trip-open').focus();
    },'wf-trip-back');
    const same=()=>openTrip(ctx,memo,note,remember,true);
    const choose=action('장막 고르기',()=>{note.home=-1;note.rest=false;delete note.put;same();},'wf-trip-change');
    const icon=k=>el('span',{class:'mt-'+k,'aria-hidden':'true'},el('span',{class:'mt-symbol'}));
    function people(k,have=sizes[k]){
      return el('span',{class:'mt-people','aria-hidden':'true'},Array.from({length:sizes[k]},(_,j)=>
        el('span',{class:'mt-person mt-p'+(j%3)+(j>=have?' mt-hand':'')},el('i',{}))));
    }
    function cups(amount,places=0){
      return el('span',{class:'mt-portions','aria-hidden':'true'},Array.from({length:Math.max(amount,places)},(_,i)=>
        el('span',{class:'mt-cup'+(i>=amount?' mt-empty':camp.dewStripe?' mt-blue':'')})));
    }
    function tent(k,have){
      return el('span',{class:'wf-trip-tent mt-'+k},el('b',{},icon(k),names[k]+' '+sizes[k]+'명'),people(k,have));
    }
    const panel=el('div',{class:'wf-trip-panel'});
    const controls=el('div',{class:'wf-trip-controls'});
    const reason=el('strong',{class:'wf-trip-reason',role:'status'});
    const choosing=note.home===-1;
    if(choosing){
      note.rest=false;delete note.put;
    }else if(!Array.isArray(note.put)||note.put.length!==start.length||
        !note.put.every(k=>Number.isInteger(k)&&k>=0&&k<=total)||sum(note.put)>total){
      note.rest=false;note.put=start;
    }
    const rest=note.rest;
    const scene=el('figure',{class:'wf-trip-scene'},world(rest),el('figcaption',{},
      (practice?'연습 · ':'')+(rest?'일곱째 날 · 남은 '+sum(note.put)+'몫':'여섯째 날 · 두 배')));
    work.classList.remove('wf-packed');
    work.classList.add('wf-trip');replay.hidden=true;
    work.replaceChildren(scene,panel,controls);
    message.textContent='';
    if(choosing){
      lead.textContent=level?names[mark]+' 장막 '+sizes[mark]+'명과 나눌 이웃을 골라요.':'다른 장막에서도 해 볼까요?';
      const choices=el('div',{class:'wf-trip-homes'});
      for(const k of [0,1,2]){
        if(level&&k===mark)continue;
        const b=action('',()=>{note.home=k;same();},'wf-trip-house');
        const share=sizes[k]+(level?sizes[mark]:0);
        const portions=level?['두 집 합쳐',el('br',{}),'하루 '+share+'몫씩 ✓']:share+'몫씩 ✓';
        b.append(tent(k),el('small',{},note.wins&(1<<k)?portions:level?'함께하기':'나누기'));
        choices.append(b);
      }
      panel.append(choices);controls.append(back);
    }else if(rest){
      const won=enough();
      const yesterday=2*n-sum(note.put);
      lead.textContent='일곱째 날에는 거둘 수 없어요.';
      const rows=el('div',{class:'wf-trip-homes'});
      for(const [i,k] of crew.entries()){
        let portion=note.put[i];
        if(level===1)portion=i?Math.max(0,note.put[0]-family):Math.min(family,note.put[0]);
        rows.append(el('div',{class:'wf-trip-review'},tent(k,portion),cups(portion,sizes[k]),
          el('b',{},names[k]+' '+portion+'몫')));
      }
      if(won){
        note.wins|=1<<note.home;
        reason.textContent='하루 '+n+'몫씩, 두 날 모두 맞았어요!';
        message.textContent='여섯째 날엔 두 배, 일곱째 날엔 쉼 · 출 16:22–30';
      }else if(yesterday<n)reason.textContent='일곱째 날 몫을 '+(n-yesterday)+'몫 더 남겨서 여섯째 날에 먹을 몫이 줄었어요.';
      else if(level===2){
        const index=note.put[0]<family?0:1;
        reason.textContent=names[crew[index]]+' 장막 몫을 '+(sizes[crew[index]]-note.put[index])+'몫 덜 남겼어요.';
      }else reason.textContent='오늘 먹을 몫을 '+(n-sum(note.put))+'몫 덜 남겼어요.';
      panel.append(rows,reason);
      const rewind=action('여섯째 날로',()=>{note.rest=false;same();},'wf-trip-rewind');
      const follow=won?choose:rewind;
      follow.setAttribute('aria-description',reason.textContent);
      controls.append(follow,back);
      if(focus)feedback(message.textContent,won?'clear':'tap');
    }else{
      const todaySlot=el('span',{}),tomorrowSlot=el('span',{});
      const readout=el('div',{class:'wf-trip-counts','aria-live':'polite'},todaySlot,tomorrowSlot);
      const next=action('하루 넘기기',()=>{note.rest=true;same();},'wf-trip-next');
      function show(){
        const today=total-sum(note.put);
        todaySlot.replaceChildren((level===1?'오늘 '+names[note.home]+' ':'오늘 ')+today+'몫',cups(today));
        tomorrowSlot.replaceChildren('내일 '+sum(note.put)+'몫',cups(sum(note.put)));
      }
      if(!level){
        lead.textContent='내일 몫을 끌거나 짚어 봐요.';
        const bowls=el('div',{class:'wf-trip-bowls'});
        const amount=[family-1,family,family+1];
        const order=amount.slice(family%3).concat(amount.slice(0,family%3));
        const options=order.map(k=>{
          const b=action('',()=>reserve(k),'wf-trip-amount');
          b.append(cups(k),el('b',{},k+'몫'));bowls.append(b);
          return b;
        });
        function draw(){
          show();
          options.forEach((b,j)=>b.setAttribute('aria-pressed',String(note.put[0]===order[j])));
        }
        function reserve(k){
          note.put=[k];draw();remember();feedback('','cup');
          if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
            tomorrowSlot.lastElementChild.animate?.([{transform:'translateY(-6px)'},{transform:'translateY(0)'}],{duration:240});
          }
        }
        draw();
        for(const [i,b] of options.entries()){
          carry(work,b,[tomorrowSlot],()=>el('span',{class:'mt-carry','aria-hidden':'true'},order[i]+'몫'),
            ()=>true,j=>j===0?reserve(order[i]):feedback('내일 그릇까지 끌거나 한 번 짚어요.'));
        }
        panel.append(tent(here),readout,bowls);
      }else{
        const form=el('div',{class:'wf-trip-adjust'});
        let heads;
        if(level===1){
          lead.textContent=names[here]+' 장막은 벌써 먹었어요. 이웃의 오늘 몫과 두 집의 내일 몫을 나눠요.';
          heads=el('div',{class:'wf-trip-homes'},crew.map(k=>tent(k)));
        }else{
          lead.textContent='거둔 양을 보고 내일 몫을 나눠요. 장막을 짚으면 식구 메모가 보여요.';
          let reading=false;
          heads=action('',()=>{reading=!reading;reveal();feedback('','tap');},'wf-trip-memo');
          function reveal(){
            heads.setAttribute('aria-pressed',String(reading));
            heads.setAttribute('aria-label',crew.map(k=>names[k]+' '+(reading?sizes[k]+'명':2*sizes[k]+'몫')).join(' · ')+
              (reading?' · 거둔 양 보기':' · 식구 메모 보기'));
            heads.replaceChildren(...crew.map(k=>reading?tent(k):el('span',{class:'wf-trip-tent'},
              el('b',{},icon(k),names[k]+' '+(2*sizes[k])+'몫'),cups(2*sizes[k]))));
          }
          reveal();
        }
        const sliders=note.put.map((value,i)=>{
          const name=level===1?'두 집':names[crew[i]]+' 장막';
          const scale=el('input',{type:'range',min:0,max:total,step:1,value,'aria-label':name+' 내일 몫'});
          const label=el('b',{});
          const update=()=>{
            scale.max=total-sum(note.put)+note.put[i];
            label.textContent=name+' '+note.put[i]+'몫';
            scale.setAttribute('aria-valuetext',note.put[i]+'몫');
          };
          scale.addEventListener('input',()=>{
            note.put[i]=Number(scale.value);sliders.forEach(refresh=>refresh());show();remember();
          });
          scale.addEventListener('change',()=>feedback('','cup'));
          form.append(el('label',{},label,scale));
          return update;
        });
        sliders.forEach(refresh=>refresh());show();
        panel.append(heads,readout,form);
      }
      controls.append(next);if(level)controls.append(choose);controls.append(back);
    }
    remember();
    if(focus){
      const target=work.querySelector('button,input');
      target?.focus({preventScroll:true});
      const dialog=work.closest('dialog');
      if(dialog)dialog.scrollTop=0;
      else work.parentElement.scrollIntoView({block:'start'});
    }
  }
  function stream({work,store,lead,message,button,save,feedback,complete,hand,replay,quiet}){
    const path=BO.rephidimField.path();
    const field=el('div',{class:'wf-river-map'});
    const image=el('img',{src:BO.rephidimImages?.stream||'assets/rephidim/stream.webp',draggable:'false',
      alt:'왼쪽 위 반석의 물이 여울을 돌아 오른쪽 아래 물 뜨는 자리로 흘러요.'});
    const canvas=el('canvas',{width:1000,height:562,'aria-hidden':'true'});
    const ink=canvas.getContext('2d');
    const dot=el('i',{class:'wf-river-drop','aria-hidden':'true',hidden:true});
    let flow;
    const startBottom=tapAfterDrag(button('물 뜨는 자리부터',()=>start(1)));
    const startTop=tapAfterDrag(button('반석부터',()=>start(2)));
    const next=tapAfterDrag(button('한 굽이 잇기',step));
    const reverse=tapAfterDrag(button('반대로 그리기',()=>start(store.from===1?2:1)));
    const again=tapAfterDrag(button('흐름 다시 보기',()=>{feedback('반석에서 여울을 지나 물 뜨는 자리로 흘러요.','brook');animate();}));
    const count=el('span',{class:'wf-river-count'});
    const tools=el('div',{class:'wf-river-keys'},startTop,startBottom,next,reverse,again);
    const route=()=>store.from===2?path.slice().reverse():path;
    const valid=Array.isArray(store.ink)&&store.ink.length<=path.length&&[1,2].includes(store.from)
      &&store.ink.every((point,k)=>Array.isArray(point)&&point.length===2&&point.every((value,i)=>Number.isFinite(value)&&Math.abs(value-route()[k][i])<8));
    if(!valid)store.ink=[];
    const toPixels=([x,y])=>[x*10,y*5.62];
    const coordinates=([x,y])=>({left:x+'%',top:y+'%'});
    function draw(){
      const points=store.ink,size=points.length;
      ink.clearRect(0,0,canvas.width,canvas.height);
      const done=size===path.length;
      function circle(point,fill){
        const [x,y]=toPixels(point);
        ink.beginPath();ink.arc(x,y,38,0,Math.PI*2);
        ink.fillStyle=fill;ink.fill();ink.lineWidth=6;ink.strokeStyle='#fff6bb';ink.stroke();
        ink.beginPath();ink.arc(x,y,10,0,Math.PI*2);ink.fillStyle='#fff8cd';ink.fill();
      }
      if(!size){
        circle(path[0],'#0e403eaf');circle(path[path.length-1],'#0e403eaf');
        lead.textContent='아래 물 뜨는 자리와 위 반석 중 한 곳에서 시작해요.';
      }else{
        ink.beginPath();ink.moveTo(...toPixels(points[0]));
        for(let i=1;i<size;i++)ink.lineTo(...toPixels(points[i]));
        ink.lineWidth=19;ink.lineCap='round';ink.lineJoin='round';ink.strokeStyle='#1d4948';ink.stroke();
        ink.lineWidth=10;ink.strokeStyle='#ffe79e';ink.stroke();
        if(!done){
          circle(route()[size],'#134c55bb');
          lead.textContent=store.from===1?'반석 쪽으로 물길을 거슬러 그려요.':'물 뜨는 자리까지 물길을 따라 그려요.';
        }else lead.textContent=store.routes===3?'두 방향으로 모두 그렸어요. 물이 흘러가는 쪽을 살펴봐요.':'물길을 이었어요. 물이 흘러가는 쪽을 살펴봐요.';
      }
      field.classList.toggle('wf-water-done',done);
      startTop.hidden=startBottom.hidden=!!size;next.hidden=!size||done;
      reverse.hidden=again.hidden=!done;
      count.textContent=!size?'동그라미에서 시작해요.':done?'끝까지 이었어요.':'그린 물길 · '+Math.round((size-1)/(path.length-1)*100)+'%';
    }
    function animate(){
      flow?.cancel();dot.hidden=true;
      if(matchMedia('(prefers-reduced-motion: reduce)').matches||!dot.animate)return;
      dot.hidden=false;
      flow=dot.animate(path.slice().reverse().map(coordinates),{duration:2000,iterations:2});
      flow.onfinish=()=>{dot.hidden=true;};
    }
    function start(direction){
      flow?.cancel();dot.hidden=true;store.from=direction;store.ink=[route()[0]];save();draw();
      feedback('물 위의 동그라미를 따라 손가락을 밀거나 한 굽이씩 이어요.','ripple');
    }
    function append(index,at){
      const track=route(),line=store.ink;
      while(line.length<=index){
        const place=track[line.length];
        // 실제 손끝에 맞춰 여울 양옆의 좁은 범위 안에서만 기록선을 남긴다.
        line.push(!at||line.length!==index?place:place.map((v,i)=>Math.round((v*.58+at[i]*.42)*10)/10));
      }
      if(line.length===path.length){
        store.routes=(store.routes||0)|store.from;draw();
        complete('반석에서 나온 물은 여울을 지나 물을 뜨는 자리로 흘러요.');animate();
      }else{
        save();draw();message.textContent=line.length>=Math.floor(path.length/2)?'여울을 지났어요. 남은 물길을 찾아봐요.':'물길을 잘 따라가고 있어요.';
      }
    }
    function step(){append(Math.min(path.length-1,store.ink.length+2));}
    let pointer=null,listening=false;
    function follow(e){
      if(pointer!==e.pointerId||store.ink.length===path.length)return;
      const rect=field.getBoundingClientRect();
      const pt=[100*(e.clientX-rect.left)/rect.width,100*(e.clientY-rect.top)/rect.height];
      const distance=([x,y])=>Math.hypot((pt[0]-x)*rect.width/100,(pt[1]-y)*rect.height/100);
      if(!store.ink.length){
        const radius=Math.max(23,.064*rect.width);
        if(distance(path[0])<radius)start(1);
        else if(distance(path[path.length-1])<radius)start(2);
        else message.textContent='먼저 위나 아래의 동그라미에서 시작해요.';
        return;
      }
      const track=route(),distances=track.map(distance);
      const near=distances.indexOf(Math.min(...distances));
      const radius=Math.max(18,rect.width*.052);
      if(distances[near]>radius||near>store.ink.length+3){
        message.textContent='물길에서 벗어났어요. 동그라미에서 다시 이어요.';return;
      }
      if(near>=store.ink.length)append(near,pt);
    }
    field.addEventListener('pointerdown',e=>{
      if(listening||e.button!==0||!e.isPrimary||store.ink.length===path.length)return;
      pointer=e.pointerId;field.setPointerCapture(pointer);follow(e);
    });
    field.addEventListener('pointermove',follow);
    field.addEventListener('lostpointercapture',()=>{pointer=null;});
    field.append(image,canvas,dot);work.append(field,count,tools);draw();
    if(hand){
      // 휴가 수첩에 남기는 것은 게임 속 효과음에 대응하는 표시뿐이다.
      const point=path[path.length-1];
      const mark=el('i',{class:'wf-listen-mark','aria-hidden':'true',hidden:true});
      field.append(mark);
      const meter=el('span',{class:'wf-sound-bars','aria-hidden':'true'});
      for(let i=0;i<9;i++)meter.append(el('i',{}));
      const aim=el('input',{type:'range',min:0,max:100,step:1,'aria-label':'휴의 집음기 방향'});
      const readout=el('output',{class:'wf-listen-count'});
      const accept=tapAfterDrag(button('물소리 남기기',()=>{
        if(!near()){
          feedback('물이 솟는 바위를 찾아봐요. 소리 눈금이 길어져요.');
          message.scrollIntoView({block:'nearest'});return;
        }
        store.heard=true;save();tune();hear.focus({preventScroll:true});
        feedback('수첩에 물소리를 남겼어요. 이제 물이 가는 길도 따라가 볼까요?','brook');
      }));
      const hear=tapAfterDrag(button('수첩의 물소리 듣기',()=>{
        record(point[0],false);save();
        feedback((quiet()?'소리가 꺼져 있어요. ':'')+'반석에서 물이 솟아 여울을 지나 흘러요.','brook');
        message.scrollIntoView({block:'nearest'});
      }));
      const panel=el('div',{class:'wf-audio-game',hidden:true},meter,readout,aim,accept,hear);
      const other=tapAfterDrag(button('휴의 집음기 열기',()=>{
        listening=!listening;flow?.cancel();dot.hidden=true;
        panel.hidden=mark.hidden=!listening;
        count.hidden=tools.hidden=canvas.hidden=replay.hidden=listening;
        field.classList.toggle('wf-listening',listening);
        other.textContent=listening?'물길 그리기로':'휴의 집음기 열기';
        message.textContent='';
        if(listening){
          lead.textContent=quiet()?'소리가 꺼져 있어요. 물소리가 가장 큰 곳을 눈금으로 찾아요.':'바위를 짚거나 눈금을 밀어 물소리를 찾아요. 게임 속 소리예요.';
          tune();aim.focus();
        }else{draw();other.focus();}
        field.scrollIntoView({block:'nearest',inline:'nearest'});
      },'wf-listener-toggle'));
      let x=Number.isInteger(store.listenAt)&&store.listenAt>=0&&store.listenAt<=100?store.listenAt:store.heard===true?point[0]:72;
      function near(){return Math.abs(x-point[0])<=9;}
      function tune(){
        const level=Math.max(1,9-Math.floor(Math.abs(x-point[0])/5));
        const text=near()?'반석의 물소리':x<point[0]?'바위 가장자리':'자갈밭 쪽';
        aim.value=x;readout.textContent=text;
        aim.setAttribute('aria-valuetext',text+' · 소리 '+level+'칸');
        Object.assign(mark.style,coordinates([x,point[1]]));
        mark.classList.toggle('wf-source',near());
        Array.from(meter.children).forEach((bar,i)=>bar.classList.toggle('on',i<level));
        hear.hidden=store.heard!==true;accept.hidden=store.heard===true;
      }
      function record(value,sound){
        x=Math.max(0,Math.min(100,Math.round(value)));store.listenAt=x;tune();if(sound)save();
        message.textContent='';
        if(sound)feedback(near()?'물이 솟는 바위예요.':'자갈이 보여요. 물소리가 큰 곳을 찾아봐요.',near()?'brook':'stone');
      }
      aim.oninput=()=>record(Number(aim.value),false);
      aim.onchange=()=>record(Number(aim.value),true);
      field.addEventListener('click',e=>{
        if(!listening)return;
        const r=field.getBoundingClientRect();record(100*(e.clientX-r.left)/r.width,true);
      });
      work.prepend(other);work.append(panel);
    }
    if(store.ink.length===path.length)message.textContent='반석에서 여울을 지나 물 뜨는 자리로 흘러요.';
    else message.textContent=store.ink.length?'지난번에 그린 선을 이어 봐요.':'물길을 직접 그리거나 아래에서 시작할 자리를 골라요.';
  }
  BO.wildernessGames={provisions,stream,label};
})();
