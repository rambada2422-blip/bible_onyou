/* 개역성경 KorRV · Public Domain · scrollmapper/bible_databases 59b18c5af5845728c275d5b7178ad0d024172b1f */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el;
  const verses={
    "10:21": "여호와께서 모세에게 이르시되 하늘을 향하여 네 손을 들어서 애굽 땅 위에 흑암이 있게 하라 곧 더듬을만한 흑암이리라",
    "10:22": "모세가 하늘을 향하여 손을 들매 캄캄한 흑암이 삼일 동안 애굽 온 땅에 있어서",
    "10:23": "그 동안은 사람 사람이 서로 볼 수 없으며 자기 처소에서 일어나는 자가 없으되 이스라엘 자손의 거하는 곳에는 광명이 있었더라",
    "10:24": "바로가 모세를 불러서 이르되 너희는 가서 여호와를 섬기되 너희 양과 소는 머물러 두고 너희 어린 것은 너희와 함께 갈찌니라",
    "10:25": "모세가 가로되 왕이라도 우리 하나님 여호와께 드릴 희생과 번제물을 우리에게 주어야 하겠고",
    "10:26": "우리의 생축도 우리와 함께 가고 한 마리도 남길 수 없으니 이는 우리가 그 중에서 취하여 우리 하나님 여호와를 섬길 것임이며 또 우리가 거기 이르기까지는 어떤 것으로 여호와를 섬길는지 알지 못함이니이다 하나",
    "10:27": "여호와께서 바로의 마음을 강퍅케 하셨으므로 그들을 보내기를 즐겨 아니하고",
    "10:28": "모세에게 이르되 너는 나를 떠나가고 스스로 삼가 다시 내 얼굴을 보지 말라 내 얼굴을 보는 날에는 죽으리라",
    "10:29": "모세가 가로되 왕의 말씀이 옳으니이다 내가 다시는 왕의 얼굴을 보지 아니하리이다"
  };
  const darkClues=BO.palaceWatchScenes[8].clues;
  const places={
    room:{title:'애굽의 어두운 방',image:'darkroom',alt:'어두운 방 안에 사람들이 떨어져 앉아 있다',spots:darkClues},
    light:{title:'이스라엘 자손의 거처',image:'darkness-light',alt:'빛이 드는 거처에서 여인과 아이가 서로 바라본다',
      spots:[{name:'아이를 바라보는 여인',x:40,y:32},{name:'고개를 든 아이',x:66,y:45}]}
  };
  const court={
    condition:{image:'flock',name:'바로가 남기라고 한 것',alt:'왕좌에 앉은 바로와 그 앞에 선 모세와 아론',ref:'10:24'},
    reply:{image:'audience',name:'가축에 대한 모세의 대답',alt:'왕 앞에서 모세와 아론이 대답한다',ref:'10:26'},
    decision:{image:'refusal',name:'백성을 보내지 않은 바로',alt:'왕궁에 있는 바로',ref:'10:27'}
  };
  const TIER_INDEX={t1:0,t2:1,t3:2};
  // 2차-04: 14~19세 · 바로가 남기라고 한 것(10:24)과 모세의 대답(10:26)을 수첩 두 칸에 나눈다. 10:24의 다른 말과 10:28을 섞는다.
  const SORT_COLUMNS=[['keep','바로가 남기라고 한 것 · 출 10:24'],['reply','모세의 대답 · 출 10:26']];
  const SORT_PIECES=[
    {id:'flock',text:'너희 양과 소는 머물러 두고',ref:'10:24',col:'keep'},
    {id:'young',text:'너희 어린 것은 너희와 함께 갈찌니라',ref:'10:24',col:null,
      wrong:'바로가 함께 가도 된다고 한 것이에요. 남기라고 한 것은 같은 절의 앞부분에 있어요.'},
    {id:'herd',text:'우리의 생축도 우리와 함께 가고 한 마리도 남길 수 없으니',ref:'10:26',col:'reply'},
    {id:'unknown',text:'어떤 것으로 여호와를 섬길는지 알지 못함이니이다',ref:'10:26',col:'reply'},
    {id:'face',text:'스스로 삼가 다시 내 얼굴을 보지 말라',ref:'10:28',col:null,
      wrong:'이 조각은 10장 28절, 바로가 그 뒤에 한 말이에요. 남기라는 조건도, 모세의 대답도 아니에요.'}
  ];
  const SORT_SWAP={keep:'이 조각은 모세의 대답(10:26)이에요. 바로가 남기라고 한 것은 10장 24절에 있어요.',
    reply:'이 조각은 바로의 말(10:24)이에요. 모세의 대답은 10장 26절에 있어요.'};
  const SORT_DONE='두 칸을 채웠어요. 바로는 양과 소를 남기라고 했고, 모세는 한 마리도 남길 수 없다고 대답했어요.';
  function sortBoard(marks,status,slot){
    const required=SORT_PIECES.filter(p=>p.col);
    const saved=Array.isArray(marks.sorted)?marks.sorted:[];
    const placed=marks.sorted=required.filter(p=>saved.includes(p.id)).map(p=>p.id);
    let picked=null;
    const board=el('div',{class:'darkness-sort',role:'group','aria-label':'온우의 수첩 · 두 칸에 나누기'});
    const tray=el('div',{class:'darkness-sort-tray',role:'group','aria-label':'말 조각'});
    const jump=el('button',{class:'btn darkness-help',type:'button',on:{click:()=>show(tray.querySelector('button'))}});
    const columns=SORT_COLUMNS.map(([key,name])=>{
      const list=el('ul',{}),count=el('span',{class:'darkness-count'});
      const head=el('button',{type:'button',class:'darkness-sort-col','data-sort-col':key,on:{click:()=>drop(key)}},name,count);
      return {key,list,head,count,box:el('div',{class:'darkness-sort-box'},head,list)};
    });
    function show(control){
      control.focus({preventScroll:true});
      control.scrollIntoView({block:'center',behavior:'instant'});
    }
    function choose(piece){
      // 칸이 이미 보일 때는 선택 문장의 길이가 달라져도 손가락 아래의 칸이 밀리지 않는다.
      const scroll=board.closest('.palace-scroll');
      const first=columns[0].head,last=columns[1].head,top=first.getBoundingClientRect().top;
      picked=picked===piece.id?null:piece.id;
      for(const chip of tray.children)chip.setAttribute('aria-pressed',String(chip.dataset.sortPiece===picked));
      status.textContent=picked?'“'+piece.text+'” · 이 조각을 놓을 칸을 골라요.':'놓을 말 조각을 하나 골라요.';
      if(scroll)scroll.scrollTop+=first.getBoundingClientRect().top-top;
      if(!picked)return;
      first.focus({preventScroll:true});
      if(scroll){
        const view=scroll.getBoundingClientRect(),a=first.getBoundingClientRect(),b=last.getBoundingClientRect();
        if(a.top<view.top||b.bottom>view.bottom){
          const room=Math.max(0,view.height-(b.bottom-a.top));
          scroll.scrollTop+=a.top-view.top-Math.min(room,status.offsetHeight+16);
        }
      }
    }
    function paint(){
      const done=placed.length===required.length;
      tray.replaceChildren();
      for(const c of columns){
        c.list.replaceChildren();
        const pieces=required.filter(p=>p.col===c.key);
        for(const p of pieces)if(placed.includes(p.id))c.list.append(el('li',{},'“'+p.text+'”'));
        c.count.textContent=c.list.childElementCount+'/'+pieces.length;
      }
      if(!done)for(const piece of SORT_PIECES){
        if(placed.includes(piece.id))continue;
        tray.append(el('button',{type:'button',class:'darkness-sort-piece','data-sort-piece':piece.id,
          'aria-pressed':'false',on:{click:()=>choose(piece)}},'“'+piece.text+'”'));
      }
      tray.hidden=done;
      board.dataset.sortDone=String(done);
      jump.textContent='말 조각 '+placed.length+'/'+required.length;
      if(done)status.textContent=SORT_DONE;
      // 본문을 만든 뒤 붙는 아래쪽 단추와 수첩을 함께 갱신한다.
      queueMicrotask(()=>{
        const next=slot.closest('.palace-screen')?.querySelector('.palace-foot .onpaper');
        if(!next||!board.isConnected)return;
        next.disabled=!done;
        if(done)jump.remove();
        else if(!jump.isConnected)next.before(jump);
      });
    }
    function drop(key){
      if(!picked){status.textContent='먼저 말 조각을 하나 골라요.';}
      else{
        const piece=SORT_PIECES.find(p=>p.id===picked);
        if(piece.col===key){
          placed.push(piece.id);picked=null;app.save();
          status.textContent='맞는 칸이에요. · 출 '+piece.ref+' · 이제 '+(required.length-placed.length)+'개 더 놓아요.';
          paint();
        }else status.textContent=piece.wrong || SORT_SWAP[key];
      }
      status.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    board.append(columns[0].box,columns[1].box,tray);paint();
    return board;
  }
  // 영상 전에 고른 예상(바로가 어떻게 했을까)이 본문과 맞았는지 알려 준다 (출 10:27).
  function guessNote(s){
    const guess=s.filmGuesses?.[8];
    if(guess!==0&&guess!==1)return null;
    const said=BO.palaceWatchScenes[8].guesses[guess];
    return el('p',{class:'darkness-guess','data-guess-right':String(guess===1)},
      el('strong',{},guess===1?'예상이 맞았어요.':'예상과 달랐어요.'),' 영상 전에 고른 예상: “'+said+'” · 출 10:27 여호와께서 바로의 마음을 강퍅케 하셨고, 바로는 백성을 보내려 하지 않았어요.');
  }
  function hasOwnLamp(){
    const idx=TIER_INDEX[app.state.tier];
    if(idx===undefined)return false;
    try{
      const raw=localStorage.getItem('onyou.dust-yard.v1.'+idx);
      if(!raw)return false;
      const data=JSON.parse(raw);
      return !!(data && typeof data==='object' && data.lamp===true && data.kitReturned!==true);
    }catch{
      return false;
    }
  }
  function hasCraftedShade(){
    return app.state.palace?.hailShade==='crafted';
  }
  function button(text,click){
    return el('button',{type:'button',class:'pf-action',on:{click}},text);
  }
  function photo(key,alt){
    const src=BO.palaceWatchImages?.[key] || 'assets/palace-watch/'+key+'.jpg';
    return el('img',{src,alt,draggable:'false'});
  }
  function page(ref,close){app.openFieldScroll('10:21–29',verses,ref,close);}
  function pin(spot,onSelect){
    return el('button',{type:'button',class:'pf-pin','aria-label':spot.name,
      style:'left:'+spot.x+'%;top:'+spot.y+'%',on:{click:onSelect}},el('span',{'aria-hidden':'true'}));
  }
  function album(marks){
    const strip=el('div',{class:'darkness-album','aria-label':'휴의 두 거처 사진첩'});
    for(const [key,place] of Object.entries(places)){
      const saved=Array.isArray(marks[key])?marks[key]:[];
      const count=place.spots.filter((_,i)=>saved.includes(i)).length;
      const figure=el('figure',{},el('figcaption',{},place.title+' · '+count+'/2'));
      const prints=el('div',{class:'darkness-prints'});
      place.spots.forEach((spot,i)=>{
        const cell=el('span',{class:'darkness-negative'});
        if(saved.includes(i)){
          const portrait=photo(place.image,spot.name);
          portrait.style.left='clamp(-150%, '+(50-2.5*spot.x)+'%, 0%)';
          portrait.style.top='clamp(-150%, '+(50-2.5*spot.y)+'%, 0%)';
          cell.append(portrait);
        }else cell.setAttribute('aria-label','빈 사진 칸');
        prints.append(cell);
      });
      figure.prepend(prints);
      strip.append(figure);
    }
    return strip;
  }
  // 기록용 표본은 실제 촬영한 사람부터 꺼낸다. 남은 두 사람도 찾을 수 있지만 촬영 기록에는 더하지 않는다.
  const fragments=Object.entries(places).flatMap(([key,place])=>place.spots.map((spot,i)=>({
    // 원본의 어깨·팔까지 넓게 잡는 촬영점에서 얼굴이 표본 한가운데 오도록 맞춘다.
    key,place,spot:key==='room'?{...spot,x:i?87:35,y:i?39:53}:spot,i,id:key+i
  })));
  function located(marks){
    return fragments.filter(row=>Array.isArray(marks.located)&&marks.located.includes(row.id));
  }
  function hiddenPhotos(marks,trigger,openMediaDialog,refresh){
    const young=app.state.tier==='t1';
    const order=fragments.slice().sort((a,b)=>Number(marks[b.key].includes(b.i))-Number(marks[a.key].includes(a.i)));
    const found=new Set(located(marks).map(row=>row.id));
    // 한 번 다 맞춘 뒤에는 이번 판의 표식만 걷는다. 일지에는 네 자리가 그대로 남는다.
    let replay=found.size===order.length;
    const taken=new Set(replay?[]:found);
    let current=order.find(row=>!taken.has(row.id));
    let locked=false,drag=null,preview=null;
    const dialog=el('dialog',{class:'hidden-photos','aria-labelledby':'photo-name'});
    const title=el('b',{id:'photo-name'},'『탐험대 이야기』 휴의 사진');
    const close=button('닫기',()=>dialog.close());
    const next=button('다음 사진',()=>{
      const start=order.indexOf(current);
      const after=order.slice(start+1).concat(order.slice(0,start+1));
      if(taken.size===order.length){taken.clear();replay=true;}
      current=after.find(row=>!taken.has(row.id));
      load();sample.focus({preventScroll:true});
    });
    next.classList.add('hidden-next');
    const frame=el('div',{class:'hidden-board',role:'group','aria-label':'사진 속 사람의 자리'});
    const sample=el('button',{type:'button',class:'hidden-sample','aria-describedby':'hidden-caption'});
    const count=el('b',{class:'hidden-count'});
    const caption=el('p',{id:'hidden-caption',role:'status'});
    const info=el('div',{class:'hidden-guide'},sample,el('div',{},count,caption));
    const points=new Map();
    const rooms=['room','light'].map(key=>{
      const area=el('div',{class:'hidden-place'},photo(places[key].image,''));
      for(const row of fragments.filter(f=>f.key===key)){
        const target=el('button',{type:'button',class:'hidden-pin','aria-label':row.spot.name+' 자리',
          style:'left:'+row.spot.x+'%;top:'+row.spot.y+'%',on:{click:()=>check(row)}});
        points.set(row,target);area.append(target);
      }
      area.addEventListener('click',e=>{
        if(!e.target.closest('button'))check(hit(e));
      });
      frame.append(area);
      return {area,key};
    });
    // 사진을 놓은 직후의 첫 탭도 받는다. 표본은 pointerup에서 직접 처리한다.
    for(const control of [close,next,...points.values()])app.tapAfterDrag(control);
    function crop(row){
      // 각 사진의 좌표에서 같은 크기의 정사각형 표본을 잘라 낸다.
      const portrait=photo(row.place.image,'');
      portrait.style.left=(50-row.spot.x*4)+'%';
      portrait.style.top=(50-row.spot.y*2.25)+'%';
      return portrait;
    }
    function load(){
      cancelDrag();locked=false;
      sample.replaceChildren(crop(current));sample.disabled=false;
      sample.setAttribute('aria-label',current.spot.name+' 사진 · 끌거나 눌러서 도움 받기');
      caption.textContent=young?'같은 사람을 짚어 보세요. 사진을 끌어도 돼요.':'사진을 제자리에 끌어다 놓거나 같은 사람을 짚어 보세요.';
      for(const [row,pin] of points){
        pin.dataset.found=String(taken.has(row.id));
        pin.removeAttribute('data-result');
      }
      count.textContent=(replay?'다시 맞추기':marks[current.key].includes(current.i)?'내 사진':'휴의 사진')+' · 찾은 자리 '+taken.size+'/4';
      next.hidden=true;
    }
    function check(row){
      if(locked)return;
      for(const pin of points.values())pin.removeAttribute('data-result');
      if(!row){caption.textContent='사진에 보이는 사람 쪽으로 옮겨 보세요.';return;}
      if(row!==current){
        points.get(row).dataset.result='again';
        caption.textContent=row.key===current.key?'같은 방이에요. 다른 사람을 살펴봐요.':'빛과 옷이 달라요. 다른 방도 살펴봐요.';
        return;
      }
      locked=true;sample.disabled=true;
      const pin=points.get(row);
      pin.dataset.result='right';pin.dataset.found='true';
      taken.add(row.id);found.add(row.id);
      marks.located=[...found];app.save();
      const place=row.key==='room'?'어두운 방':'빛이 있는 집';
      count.textContent=place+' · 찾은 자리 '+taken.size+'/4';
      const note=replay?'의 자리를 다시 찾았어요.':'의 자리를 일지에 남겼어요.';
      caption.textContent=taken.size===4?'네 자리를 모두 찾아 일지에 남겼어요.':row.spot.name+note;
      next.textContent=taken.size===4?'다시 맞추기':'다음 사진';
      next.hidden=false;next.focus({preventScroll:true});
      refresh();
    }
    function hit(e){
      for(const {area,key} of rooms){
        const r=area.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)continue;
        const x=e.clientX-r.left,y=e.clientY-r.top;
        let best=null,d=Math.max(27,r.width*(young ? .16 : .12));
        for(const row of fragments){
          if(row.key!==key)continue;
          const distance=Math.hypot(x-row.spot.x*r.width/100,y-row.spot.y*r.height/100);
          if(distance<d){best=row;d=distance;}
        }
        return best;
      }
      return null;
    }
    function cancelDrag(){
      if(drag&&sample.hasPointerCapture(drag.id))sample.releasePointerCapture(drag.id);
      drag=null;preview?.remove();preview=null;
      for(const pin of points.values())pin.classList.remove('hover');
    }
    sample.addEventListener('pointerdown',e=>{
      if(drag||locked||!e.isPrimary||e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      sample.setPointerCapture(e.pointerId);
    });
    sample.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(!preview){
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
        for(const pin of points.values())pin.removeAttribute('data-result');
        caption.textContent='사진과 같은 곳에 손을 놓아요.';
        preview=el('span',{class:'hidden-floating','aria-hidden':'true'},crop(current));
        dialog.append(preview);
      }
      preview.style.left=Math.max(34,Math.min(e.clientX,innerWidth-34))+'px';
      preview.style.top=Math.max(35,e.clientY-55)+'px';
      const target=hit(e);
      for(const [row,pin] of points)pin.classList.toggle('hover',row===target);
    });
    function abortDrag(){
      if(drag)caption.textContent='그대로 두었어요. 같은 사람을 짚어도 돼요.';
      cancelDrag();
    }
    function hint(){
      if(locked)return;
      const hint=['무릎을 모으고 앉았어요.','등 뒤에 벽이 보여요.','아이 쪽으로 고개를 기울였어요.','얼굴을 들고 위를 봐요.'];
      caption.textContent=hint[fragments.indexOf(current)];
    }
    sample.addEventListener('pointerup',e=>{
      if(drag?.id!==e.pointerId)return;
      const moved=!!preview;
      cancelDrag();
      if(moved)check(hit(e));else hint();
    });
    sample.addEventListener('click',e=>{if(!e.detail)hint();});
    for(const event of ['pointercancel','lostpointercapture'])sample.addEventListener(event,abortDrag);
    dialog.addEventListener('close',()=>{cancelDrag();dialog.remove();trigger.focus({preventScroll:true});},{once:true});
    dialog.append(el('header',{},title,next,close),info,frame);
    load();document.body.append(dialog);openMediaDialog(dialog);sample.focus({preventScroll:true});
  }
  function field(hero,slot,view,s,openBook,switchView,shutter,music,advance,openMediaDialog){
    const marks=app.state.palace.darknessMarks ||= {};
    // 2차-04: 8~10세는 한 화면에 한 가지만 한다 (칸 단추·사진첩·말씀 단추는 접고, 할 일 하나에 표시).
    const young=app.palaceWatch.young(8), older=app.state.tier==='t3';
    hero.dataset.darknessView=view;delete hero.dataset.darknessTodo;delete hero.dataset.darknessPick;delete hero.dataset.darknessNudge;hero.tourNudge=null;
    const title=el('b',{class:'pf-place'}),status=el('p',{class:'pf-feedback',role:'status'});
    const tools=el('div',{class:'pf-tools'},title);
    slot.replaceChildren(tools);
    function read(key,ref){marks[key]=true;app.save();openBook(ref);}
    if(view==='sky'){
      title.textContent='최온과 찾기 · 어둠 속에 누가 있을까?';
      // 8~10세 영상 칸은 예상 고르기 한 가지만 한다. 방 안의 사람은 영상 뒤 현장에서 짚는다.
      if(young){title.textContent='빛이 사라진 방';hero.replaceChildren(photo(places.room.image,places.room.alt));return 'palace-darkness-room';}
      hero.replaceChildren(photo(places.room.image,places.room.alt),
        pin(darkClues[0],()=>read('first','10:22')));
      status.textContent='『탐험대 이야기』 방 안의 아이를 짚어 보세요.';
      tools.append(status,button('어둠이 임하기 전 · 출 10:21',()=>read('call','10:21')));
      return 'palace-darkness-room';
    }
    const place=places[view];
    if(place){
      const saved=marks[view] ||= [];
      const selected=s.darknessFocus?.[view];
      let aim=selected===0||selected===1?selected:null;
      title.textContent=young&&view==='light'?'이스라엘 자손':(young?'':'휴의 사진기 · ')+place.title;
      const tabs=el('div',{class:'darkness-tabs',role:'group','aria-label':'두 거처 둘러보기'});
      for(const [key,dest] of Object.entries(places)){
        const tab=button(dest.title,()=>{
          s.darknessPlace=key;app.save();switchView(key);
          slot.querySelector('[data-darkness-place="'+key+'"]').focus({preventScroll:true});
        });
        tab.dataset.darknessPlace=key;tab.setAttribute('aria-pressed',String(key===view));tabs.append(tab);
      }
      const lens=el('span',{class:'darkness-frame','aria-hidden':'true',hidden:true});
      const img=photo(place.image,place.alt);
      function focus(i){
        aim=i;(s.darknessFocus ||= {})[view]=i;app.save();sync();
      }
      const targets=place.spots.map((spot,i)=>pin(spot,()=>focus(i)));
      const take=button('사진 남기기',()=>{
        if(aim===null)return;
        if(!saved.includes(aim)){saved.push(aim);shutter();app.save();}
        sync();
        if(!young)status.textContent=place.spots[aim].name+' 사진을 남겼어요. · '+saved.length+'/2';
        else if(view==='room')status.textContent='『탐험대 이야기』 사진 저장';
        const updated=album(marks);strip.replaceWith(updated);strip=updated;
        updateCompare();
      });
      take.classList.add('darkness-take');
      // 두 거처의 기록을 한 관측틀에 겹친다. 손잡이는 사진만 가리고 실제 방의 밝기는 바꾸지 않는다.
      const compare=button('견주기',()=>{
        const slider=el('input',{type:'range',min:0,max:100,value:50,'aria-label':'어두운 방과 빛이 있는 거처 사진의 경계'});
        const frame=el('div',{class:'darkness-split'},photo(places.light.image,places.light.alt),photo(places.room.image,places.room.alt),slider);
        const caption=el('p',{role:'status'});
        const close=app.tapAfterDrag(button('사진으로 돌아가기',()=>dialog.close()));
        const dialog=el('dialog',{class:'darkness-compare','aria-label':'두 거처 견주기'},
          el('b',{},'『탐험대 이야기』 휴의 두 사진'),frame,caption,close);
        function slide(){
          const x=Number(slider.value);
          frame.style.setProperty('--divide',x+'%');
          slider.setAttribute('aria-valuetext','어두운 방 '+x+'%, 빛이 있는 거처 '+(100-x)+'%');
          caption.textContent=x<20?places.light.title+' · 출 10:23':x>80?places.room.title+' · 출 10:22':'손잡이를 밀어 두 사진을 견주어 봐요.';
        }
        slider.addEventListener('input',slide);
        slide();
        dialog.addEventListener('close',()=>{dialog.remove();compare.focus({preventScroll:true});},{once:true});
        tools.append(dialog);dialog.showModal();slider.focus();
      });
      const find=button(young?'맞추기':'사진 맞추기',()=>hiddenPhotos(marks,find,openMediaDialog,updateCompare));
      app.tapAfterDrag(find);
      app.tapAfterDrag(compare);
      find.classList.add('darkness-find');
      find.setAttribute('aria-haspopup','dialog');
      const study=older&&app.darknessNotebook?.notebook(marks,photo,openBook,openMediaDialog);
      function updateCompare(){
        if(study)study.hidden=!app.darknessNotebook.eligible(marks);
        compare.hidden=!marks.room?.length||!marks.light?.length;
        find.hidden=compare.hidden;
        const n=located(marks).length;
        find.setAttribute('aria-label','사진 맞추기 · 찾은 자리 '+n+'/4');
        find.classList.toggle('recorded',n===4);
      }
      updateCompare();
      compare.classList.add('darkness-compare-open');
      let strip=album(marks);
      function sync(){
        take.disabled=aim===null;
        lens.hidden=aim===null;
        targets.forEach((t,i)=>{
          t.setAttribute('aria-pressed',String(i===aim));
          t.classList.toggle('darkness-taken',saved.includes(i));
        });
        if(youngLight)youngLight();
        if(young){
          // 8~10세: 이 칸의 할 일(어두운 방은 사진 한 장, 빛이 있는 거처는 사진과 표식)이 남은 동안 '다음'은 옅고 '사진 남기기'만 진하다.
          // 찍을 사람을 아직 짚지 않았으면 사진의 원을 금빛으로 (12-17 아이 흉내 14판: 흰 원은 누르지 않고 옅은 '다음'만 눌렀다).
          hero.toggleAttribute('data-darkness-todo',view==='room'?!saved.length:!saved.length||marks.brightHomeMarked!==true);
          hero.toggleAttribute('data-darkness-pick',aim===null&&!saved.length);
        }
        else if(hero.dataset.tourNudge==='darkness'){
          // 12-18 고침 71: 11세 이상은 원정에서 할 일 전에 '다음'을 눌러 알림만 뜬 뒤에만 (palace.js가 data-tour-nudge를 붙임) 표시한다.
          // 찍을 사람을 짚기 전에는 원 금빛, 짚으면 '사진 남기기', 사진 뒤 표식이 남았으면 '밝은 집에 표식 놓기',
          // 이 칸을 마쳤는데 어두운 방이 남았으면 '애굽의 어두운 방' 칸 단추. 다 하면 표시를 거둔다.
          const here=view==='room'?!saved.length:!saved.length||marks.brightHomeMarked!==true;
          hero.toggleAttribute('data-darkness-pick',aim===null&&!saved.length);
          if(here)hero.dataset.darknessNudge=!saved.length?'photo':'mark';
          else if(view==='light'&&!marks.room?.length)hero.dataset.darknessNudge='room';
          else{delete hero.dataset.darknessNudge;delete hero.dataset.tourNudge;}
          // 12-18 고침 73: 표시한 단추가 화면 아래 안내 띠에 가려 있으면 보이게 올린다. 14~19세는 '시선 수첩' 줄만큼 더 내려가,
          // 아이 흉내 76판 (390×844)에서는 '밝은 집에 표식 놓기'가 띠 밑에 숨고 진한 선택 놀이 단추만 보였다.
          // 사진을 남기면 사진첩과 수첩 단추가 새로 그려지므로, 다 그린 뒤(다음 그림 때) 맞춘다.
          const nudge=hero.dataset.darknessNudge;
          const shown=nudge==='mark'?markBtn:nudge==='room'?tabs.querySelector('[data-darkness-place=room]'):nudge==='photo'&&aim!==null?take:null;
          if(shown)requestAnimationFrame(()=>{if(shown.isConnected)shown.scrollIntoView({block:'nearest',inline:'nearest'});});
        }
        if(aim===null){status.textContent=young?'찍을 사람을 짚어요.':'사진에 담을 사람을 짚어 보세요.';return;}
        const spot=place.spots[aim];
        lens.style.left=spot.x+'%';lens.style.top=spot.y+'%';
        status.textContent=young?(saved.includes(aim)?'저장한 사진이에요.':spot.name)
          :spot.name+(saved.includes(aim)?' · 사진첩에 있어요.':' · 초점을 맞췄어요.');
        if(youngLight&&saved.includes(aim)){
          // 표식을 놓기 전에는 한 장만 찍어도 바로 표시할 수 있다.
          if(!marks.brightHomeMarked)status.textContent='빛이 있는 집';
          else status.textContent=saved.length===1?'한 장 더?':'두 장 저장';
        }
      }
      let markBtn,youngLight,extra=[];
      const tag=el('span',{class:'darkness-tag','aria-label':'탐험대가 남긴 밝은 집 표식'},'☀');
      tag.hidden=view!=='light'||!marks.brightHomeMarked;
      if(view==='light'){
        const caseSlot=el('div',{class:'darkness-bright-case'});
        markBtn=el('button',{
          type:'button',
          class:'pf-action',
          'data-mark-bright-home':'',
          'aria-pressed':String(marks.brightHomeMarked===true),
          on:{click:()=>{
            if(marks.brightHomeMarked)return;
            marks.brightHomeMarked=true;
            app.save();
            tag.hidden=false;
            markBtn.setAttribute('aria-pressed','true');
            markBtn.textContent='밝은 집 표식 남김';
            status.textContent=young?'탐험대 표식이에요.':'『탐험대 이야기』 밝은 집에 표식을 놓았어요.';
            if(young||hero.dataset.tourNudge==='darkness')sync();
            renderBrightCase();
          }}
        },marks.brightHomeMarked===true?'밝은 집 표식 남김':'밝은 집에 표식 놓기');
        app.tapAfterDrag(markBtn);
        // 8~10세: 장비함(선택 활동)은 화면 아래에 펼치지 않고, 단추 하나로 따로 연다.
        const caseOpen=button('장비함 열기',()=>{
          const dialog=el('dialog',{class:'darkness-case-dialog','aria-label':'여행자 장비함'});
          const shut=el('button',{type:'button',class:'pf-action darkness-case-close',on:{click:()=>dialog.close()}},'닫기');
          caseSlot.hidden=false;dialog.append(caseSlot,shut);document.body.append(dialog);
          dialog.addEventListener('close',()=>{caseSlot.hidden=true;caseOpen.after(caseSlot);dialog.remove();caseOpen.focus({preventScroll:true});});
          dialog.showModal();
        });
        caseOpen.dataset.caseOpen='';
        if(young){
          if(marks.brightHomeMarked!==true)markBtn.textContent='표식 놓기';
          markBtn.dataset.youngTask='';
          caseSlot.hidden=true;caseOpen.hidden=true;caseOpen.dataset.youngTask='';
          // 한 장만으로도 표식과 장비함으로 간다. 아직 찍지 않은 사람을 따로 짚을 때만
          // 사진 단추로 바꾸고, 그 사진을 남기면 원래 할 일로 돌아간다.
          youngLight=()=>{
            const capture=!saved.length||(aim!==null&&!saved.includes(aim));
            const marked=marks.brightHomeMarked===true;
            take.hidden=!capture;
            markBtn.hidden=capture||marked;
            caseOpen.hidden=capture||!marked||!caseSlot.childElementCount;
          };
        }
        function renderBrightCase(){
          if(!window.BrightCase || typeof window.BrightCase.open!=='function')return;
          if(youngLight)queueMicrotask(youngLight);
          window.BrightCase.open(caseSlot,{
            place:'bright-home',
            markedHome:marks.brightHomeMarked===true,
            lamp:hasOwnLamp(),
            shade:hasCraftedShade(),
            alreadyRead:marks.brightCaseRead===true,
            onRead(){
              marks.brightCaseRead=true;
              app.save();
            }
          });
        }
        extra=young?[markBtn,caseOpen,caseSlot]:[markBtn,caseSlot];
        renderBrightCase();
      }
      hero.replaceChildren(img,lens,...targets,find,compare,tag);
      if(young&&view==='light'&&(marks.room?.length||0)<places.room.spots.length){
        const revisit=button('어두운 방',()=>{
          s.darknessPlace='room';app.save();switchView('room');
          hero.querySelector('.pf-pin:not(.darkness-taken)')?.focus({preventScroll:true});
        });
        revisit.classList.add('darkness-revisit');
        revisit.setAttribute('aria-label','어두운 방으로 돌아가기');
        hero.append(revisit);
      }
      sync();hero.tourNudge=sync;
      img.onclick=e=>{
        const r=img.getBoundingClientRect(),x=(e.clientX-r.left)*100/r.width,y=(e.clientY-r.top)*100/r.height;
        const i=place.spots.findIndex(spot=>Math.hypot(x-spot.x,y-spot.y)<17);
        if(i>=0)focus(i);
        else status.textContent='사람이 있는 쪽을 다시 짚어 봐요.';
      };
      if(young){
        tabs.hidden=true;take.dataset.youngTask='';
        tools.append(tabs,status,take,...extra);
      }else{
        tools.append(tabs,status,take,button('두 거처의 기록 · 출 10:23',()=>read('homes','10:23')));
        if(study)tools.append(study);
        tools.append(strip,...extra);
      }
      return 'palace-darkness-'+view;
    }
    const record=court[view];title.textContent=young?record.name:'온우의 왕궁 수첩';
    hero.replaceChildren(photo(record.image,record.alt));
    if(older&&view==='reply'){
      // 14~19세: 두 말씀을 읽어야 수첩 두 칸을 채우고 다음으로 간다.
      const status=el('p',{class:'pf-feedback',role:'status'},'두 절을 읽고 말 조각을 고른 뒤, 알맞은 칸을 눌러요. 어느 칸에도 맞지 않는 조각도 있어요.');
      tools.append(button(court.condition.name+' · 출 10:24',()=>read('condition','10:24')),
        button(record.name+' · 출 '+record.ref,()=>read(view,record.ref)),status,sortBoard(marks,status,slot));
      return 'palace-court';
    }
    tools.append(button(record.name+' · 출 '+record.ref,()=>read(view,record.ref)));
    if(view==='decision'){
      if(older){const note=guessNote(s);if(note)tools.append(note);}
      if(!young)tools.append(button('이어진 두 사람의 말 · 출 10:28–29',()=>read('last','10:28')),album(marks));
      return null;
    }
    return 'palace-court';
  }
  function journal(openBook){
    const marks=app.state.palace.darknessMarks;
    if(!marks || !(marks.call||marks.first||marks.room?.length||marks.light?.length||marks.homes||
        marks.condition||marks.reply||marks.decision||marks.last)) return null;
    const entry=el('section',{class:'pf-entry'},el('h3',{},'사흘의 어둠 · 두 거처의 사진첩'),
      el('p',{},'『탐험대 이야기』 현장에서 찍은 사진'),album(marks));
    if(app.darknessNotebook?.eligible(marks))entry.append(app.darknessNotebook.notebook(marks,photo,openBook));
    const matches=located(marks);
    if(matches.length){
      const note=el('div',{class:'hidden-note'},el('b',{},'휴와 찾은 자리 · '+matches.length+'/4'));
      for(const row of matches)note.append(el('span',{},row.place.title+' · '+row.spot.name));
      entry.append(note);
    }
    if(marks.homes && marks.decision)entry.append(button('말씀 인장 · 출 10:23, 27',()=>openBook('10:27')));
    // 원정 밖에서 아홉째 재앙을 끝까지 본 뒤에만 1분 가족 카드를 연다 (원고 13 4절, 동시10-09).
    if(app.darknessFamily?.ready()){
      const family=button('1분 가족 카드 · 출 10:23',()=>app.darknessFamily.open(family));
      family.dataset.darknessFamily='';entry.append(family);
    }
    return entry;
  }
  // 가족 카드의 사진. 아이가 빛이 있는 거처에서 남긴 사진이 있으면 그 사진첩을, 없으면 대표 관찰 그림을 쓴다.
  function familyPicture(){
    const marks=app.state.palace?.darknessMarks;
    if(marks && Array.isArray(marks.light) && marks.light.length)return {node:album(marks),own:true};
    return {node:photo(places.light.image,places.light.alt),own:false};
  }
  app.palaceDarkness={field,journal,verses,page,familyPicture};
})();
