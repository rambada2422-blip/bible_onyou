// First review section of mission 10 (through manuscript §5.1). Only local exploration is recorded.
(() => {
  'use strict';
  const places={
    camp:{x:-1,z:2.2,name:'경계 쪽 거점'},
    bench:{x:-4.6,z:.1,name:'작업대'},
    high:{x:-3.3,z:-3,name:'거점 높은 자리'},
    lookout:{x:3.9,z:-1.9,name:'작업장 바깥 전망'}
  };
  const levels=[{reach:1.85,wait:20},{reach:1.42,wait:25},{reach:1.22,wait:30}];
  const steps=['intro','camp','lookout','film','after','photos','found','end'];
  const manuscript={
    arrive:'『탐험대 이야기』 경계 쪽 거점에서 애굽 작업장이 내려다보여요. 하늘로 무엇이 흩날릴까요?',
    older:'『탐험대 이야기』 경계 쪽 거점에서 애굽 작업장 바깥을 살펴봐요.',
    question:'모세가 하늘 높이 날려 보낸 것은 무엇일까요? 그림에서 찾아봐요.',
    strap:'『탐험대 이야기』 거점에서 만든 짐 고정띠예요. 좁은 길에서도 세 친구의 짐이 흔들리지 않아요.',
    high:'『탐험대 이야기』 작업장 바깥이 한눈에 보이는 자리를 수첩에 표시했어요.',
    frog:'개구리는 둘째 재앙 때 물에서 올라왔어요. 모세가 이번에 날린 것을 다시 찾아봐요.',
    staff:'지팡이는 첫째 재앙 때 강을 칠 때 들었어요. 모세가 이번에 날린 것을 다시 찾아봐요.',
    found:'모세가 날린 것은 화덕의 재였어요!',
    explanation:'여호와께서 명령하신 대로 모세가 화덕의 재를 하늘로 날리자, 사람과 짐승에게 아픈 종기가 생겼어요.',
    hints:['모세가 손을 들어 올린 쪽 하늘을 봐요.','하늘에서 내려앉은 것을 다시 봐요.','하늘로 흩날린 것과 같은 그림을 눌러요.'],
    verses:[
      ['9:8','여호와께서 모세와 아론에게 이르시되 너희는 풀무의 재 두 움큼을 가지고 모세가 바로의 목전에서 하늘을 향하여 날리라'],
      ['9:9','그 재가 애굽 온 땅의 티끌이 되어 애굽 온 땅의 사람과 짐승에게 붙어서 독종이 발하리라'],
      ['9:10','그들이 풀무의 재를 가지고 바로 앞에 서서 모세가 하늘을 향하여 날리니 사람과 짐승에게 붙어 독종이 발하고']
    ]
  };
  const evidence={
    ash:{src:'./assets/palace-watch/kiln-ash-pile.jpg',name:'화덕의 재',alt:'화덕 곁 바닥에 쌓인 회색 재'},
    frog:{src:'./assets/bg/plague-frogs.jpg',name:'개구리',alt:'마당에서 보이는 개구리'},
    staff:{src:'./assets/palace-watch/dust-ground.jpg',name:'지팡이',alt:'흙에 닿은 나무 지팡이'}
  };
  const filmUrl='../videos/exodus-plagues/plague-06.mp4';
  const audioFiles={
    arrive:'./assets/audio/kiln-expedition/arrive.mp3',found:'./assets/audio/kiln-expedition/found.mp3',
    explanation:'./assets/audio/kiln-expedition/explanation.mp3',
    hints:['./assets/audio/kiln-expedition/h-search-1.mp3','./assets/audio/kiln-expedition/h-search-2.mp3','./assets/audio/kiln-expedition/h-search-3.mp3']
  };
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const storageKey=age=>'onyou.kiln-lookout.v1.'+age;
  let current=null;
  function read(age){
    const s={step:'intro',x:-4.8,z:4,camp:false,strapped:false,high:false,observed:false,answer:false,order:null};
    let d;try{d=JSON.parse(localStorage.getItem(storageKey(age)));}catch(_){}
    if(d&&typeof d==='object'){
      if(steps.includes(d.step))s.step=d.step;
      for(const k of ['camp','strapped','high','observed','answer'])s[k]=d[k]===true;
      if(Number.isFinite(d.x))s.x=clamp(d.x,-6.9,6.3);
      if(Number.isFinite(d.z))s.z=clamp(d.z,-3.5,5.6);
      if(Array.isArray(d.order)&&d.order.length===3&&new Set(d.order).size===3&&d.order.every(x=>Object.hasOwn(evidence,x)))s.order=d.order;
      if(!s.camp&&!['intro','camp'].includes(s.step))s.step='camp';
      if(!s.observed&&['after','photos','found','end'].includes(s.step))s.step='film';
      if(!s.answer&&['found','end'].includes(s.step))s.step='photos';
    }
    if(!s.order){
      // The field chronology stays fixed. Only the positions of the three photographs vary by notebook.
      s.order=['ash','frog','staff'];
      for(let i=s.order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[s.order[i],s.order[j]]=[s.order[j],s.order[i]];}
    }
    return s;
  }
  function elem(tag,id='',cls='',txt=''){
    const n=document.createElement(tag);if(id)n.id=id;if(cls)n.className=cls;if(txt)n.textContent=txt;return n;
  }
  function text(tag,txt,cls){return elem(tag,'',cls,txt);}
  function button(id,label,fn,cls=''){
    const b=elem('button',id,cls,label);b.type='button';b.onclick=fn;return b;
  }
  function next(label,fn){const b=button('',label,fn,'primary');b.dataset.kilnNext='';return b;}
  function mount(section,options={}){
    current?.dispose();
    const age=Number.isInteger(options.age)?clamp(options.age,0,2):0,level=levels[age],s=read(age);
    const events=new AbortController();
    let sound=options.sound!==false,running=true,stage,raf=0,prev=0,t=0,lastSave=0;
    let dx=0,dz=0,id=null,heading=.45,crouch=false,near='',idle=0,hintIndex=0,hinted=false;
    let afterTime=0,noticeTime=0,slow=0,shook=false,highView=false,voice=null,cancel=null,clip=null;
    let persistence=true;
    section.hidden=false;section.classList.add('kiln-field');
    const canvas=elem('canvas','kilnCanvas');
    canvas.setAttribute('aria-label','작업장 바깥을 살펴보는 세 친구');
    const hud=elem('div','kilnHud'),top=elem('header','','kiln-top');
    const goal=button('kilnGoal','경계 쪽 거점으로',journal,'quest');
    const actions=elem('div','','kiln-top-actions'),bag=button('kilnBag','샤론',hints),pauseButton=button('kilnPause','Ⅱ',pause);
    bag.setAttribute('aria-label','샤론의 가방');pauseButton.setAttribute('aria-label','탐험 일시정지');
    actions.append(bag,pauseButton);top.append(goal,actions);
    const stick=elem('div','kilnStick','stick');stick.setAttribute('aria-label','이동 조이스틱');stick.append(elem('span'));
    const controls=elem('div','','kiln-actions'),hide=button('kilnHide','숨기',()=>{
      if(s.step==='after')return;crouch=!crouch;hide.setAttribute('aria-pressed',String(crouch));hide.textContent=crouch?'일어서기':'숨기';
    }),act=button('kilnAct','관찰',action,'primary');
    hide.setAttribute('aria-pressed','false');controls.append(hide,act);
    const hint=elem('p','kilnHint'),note=elem('p','kilnNote');hint.hidden=true;note.setAttribute('role','status');
    hud.append(top,hint,note,stick,controls);
    const panel=elem('dialog','kilnPanel'),inner=elem('div','','panel-inner');
    const tag=elem('p','kilnTag','eyebrow'),title=elem('h2','kilnTitle'),body=elem('div','kilnBody'),choices=elem('div','kilnChoices');
    title.tabIndex=-1;
    panel.setAttribute('aria-labelledby','kilnTitle');inner.append(tag,title,body,choices);panel.append(inner);
    section.replaceChildren(canvas,hud,panel);stage=window.KilnStage.create(canvas);stage.resize();section.dataset.renderer=stage.mode;
    function save(){try{localStorage.setItem(storageKey(age),JSON.stringify(s));persistence=true;}catch(_){persistence=false;}}
    function silent(){if(voice){voice.pause();voice=null;}}
    function speak(src){silent();if(!sound)return;voice=new Audio(src);voice.play().catch(()=>{});}
    function stopMedia(){
      silent();if(clip){
        clip.onended=clip.onerror=null;clip.pause();clip.removeAttribute('src');clip.load();clip=null;
      }
    }
    function release(){id=null;dx=dz=0;stick.firstElementChild.style.transform='';}
    function resetIdle(){idle=0;hinted=false;bag.classList.remove('beckon');}
    function dismiss(){stopMedia();if(panel.open)panel.close();cancel=null;highView=false;release();resetIdle();}
    function dialog(key,head,nodes,buttons,back=pause,style=''){
      stopMedia();release();panel.dataset.view=style;tag.textContent=key;title.textContent=head;
      body.replaceChildren(...nodes.map(n=>typeof n==='string'?text('p',n):n));choices.replaceChildren(...buttons);
      cancel=back;if(!panel.open)panel.showModal();panel.scrollTop=0;
      title.focus({preventScroll:true});
    }
    panel.addEventListener('cancel',e=>{e.preventDefault();(cancel||pause)();},{signal:events.signal});
    function feedback(line){note.textContent=line;noticeTime=t+4;}
    function go(step){
      highView=false;resetIdle();hintIndex=0;s.step=step;save();show();
    }
    function startFilm(){
      const video=elem('video'),status=text('p','','kiln-film-status');
      const toAfter=()=>{if(running&&s.step==='film'){s.observed=true;go('after');}};
      video.muted=true;video.defaultMuted=true;video.playsInline=true;video.autoplay=true;video.controls=true;video.preload='metadata';
      video.setAttribute('aria-label','소리와 자막이 없는 작업장 관찰 영상');
      status.setAttribute('role','status');const retry=button('','영상 다시 불러오기',()=>{
        status.textContent='';retry.hidden=true;video.src=filmUrl;video.load();video.play().catch(()=>{});
      });retry.hidden=true;
      const forward=next('장면 건너뛰기',toAfter);
      dialog('','작업장 바깥',[video,status],[retry,forward],pause,'film');
      clip=video;video.onended=toAfter;video.onerror=()=>{
        if(clip!==video)return;
        status.textContent='영상을 불러오지 못했어요.';retry.hidden=false;forward.textContent='현장 그림으로 계속';
      };video.src=filmUrl;
    }
    function pickPhoto(){
      const row=elem('div','','kiln-photos'),response=text('p','','kiln-answer');response.setAttribute('role','status');
      for(const k of s.order){
        const e=evidence[k],b=button('', '',()=>{
          resetIdle();silent();
          if(k==='ash'){s.answer=true;go('found');return;}
          response.textContent=manuscript[k];
          const ref=k==='frog'?'출 8:6':'출 7:20';response.append(text('small','　'+ref,'credit'));
        });
        b.dataset.kilnPhoto=k;b.setAttribute('aria-label',e.alt);
        const img=elem('img');img.src=e.src;img.alt=e.alt;img.draggable=false;
        const thumb=elem('span','','kiln-thumb');thumb.append(img);b.append(thumb,text('span',e.name));row.append(b);
      }
      const h=button('','샤론의 단서',()=>hintTo(response));h.className='kiln-inline-hint';
      dialog('현장 수첩','모세가 날린 것 찾기',[manuscript.question,row,response],[h,button('','말 없는 장면 다시 보기',()=>go('film'))],pause,'photos');
    }
    function found(){
      const nodes=[manuscript.found];
      if(age===0){nodes.push(text('small','출 9:8–10 · 어린이 풀이','credit'),manuscript.explanation);}
      else{
        nodes.push(...manuscript.verses.map(([ref,line])=>text('blockquote','출 '+ref+'　'+line)),
          text('p','성경전서 개역한글판 © 대한성서공회 1961','credit'));
        const glossary=elem('details');glossary.append(text('summary','낱말 풀이'),text('p','풀무 · 불을 세게 피우는 가마나 화덕'),
          text('p','움큼 · 한 손에 쥘 만큼'),text('p','목전에서 · 눈앞에서'),
          text('p','독종 · 아프고 고약한 종기'),text('p','발하리라, 발하고 · 생기리라, 생기고'));
        nodes.push(glossary);
      }
      const buttons=[next('탐사 구간 마치기',()=>go('end'))];
      if(age===0)buttons.push(button('','쉬운 풀이 듣기',()=>speak(audioFiles.explanation)));
      dialog('현장 기록 · 출 9:10','모세가 날린 것',nodes,buttons,pause,'found');if(age===0)speak(audioFiles.found);
    }
    function show(){
      section.dataset.step=section.dataset.stage=s.step;note.textContent='';hint.hidden=true;act.disabled=false;
      goal.textContent=s.step==='camp'?'경계 쪽 거점으로':s.step==='lookout'?'작업장 바깥 전망으로':'모세가 날린 것 찾기';
      hud.hidden=!['camp','lookout','after'].includes(s.step);
      switch(s.step){
        case 'intro':
          dialog('여섯째 재앙 · 출애굽기 9장','작업장 바깥',[age===0?manuscript.arrive:manuscript.older],[next('현장으로',()=>go('camp'))],pause,'intro');
          if(age===0)speak(audioFiles.arrive);break;
        case 'camp':case 'lookout':dismiss();break;
        case 'film':startFilm();break;
        case 'after':
          dismiss();afterTime=0;act.disabled=true;act.textContent='관측틀 펼치기';break;
        case 'photos':pickPhoto();break;
        case 'found':found();break;
        case 'end':
          dialog('작업장 바깥 · 첫 탐사','탐사 구간 마침',[
            '경계 쪽 거점과 작업장 바깥 전망을 담은 시험 구간을 마쳤어요.',
            ...(persistence?[]:['기기에 이번 기록을 저장할 수 없어요.'])
          ],[next('첫 화면',exit),button('','현장 다시 보기',()=>go('lookout'))],exit,'end');break;
      }
    }
    function hintTo(out){
      const i=hintIndex;hintIndex=(i+1)%3;out.textContent='『탐험대 이야기』 '+manuscript.hints[i];
      speak(audioFiles.hints[i]);resetIdle();
    }
    function hints(){
      const line=text('p','');dialog('『탐험대 이야기』 가방 속 샤론','다음 단서',[line],
        [button('','다음 단서',()=>hintTo(line)),next('현장으로',dismiss)],dismiss,'hints');hintTo(line);
    }
    function journal(){
      const content=[s.step==='camp'?(age===0?manuscript.arrive:manuscript.older):'작업장 바깥 전망'];
      if(s.strapped)content.push(manuscript.strap);if(s.high)content.push(manuscript.high);
      dialog('『탐험대 이야기』','휴의 현장 수첩',content,[next('현장으로',dismiss)],dismiss,'journal');
    }
    function pause(){
      if(!running)return;highView=false;
      dialog('작업장 바깥','탐험 일시정지',[],[next('계속 탐험',show),
        button('',sound?'소리 끄기':'소리 켜기',()=>{sound=!sound;options.soundChanged?.(sound);pause();}),
        button('','첫 화면',exit)],show,'pause');
    }
    function strapMade(){
      s.strapped=true;save();draw();
      dialog('탐험대 장비','짐 고정띠',[manuscript.strap],[next('현장으로',dismiss)],dismiss,'strap-made');
    }
    function workbench(){
      if(s.strapped){strapMade();return;}
      const track=elem('div','','kiln-strap'),handle=button('','당기기',e=>{if(e.detail===0)strapMade();},'kiln-buckle');
      const room=elem('span','','kiln-strap-end','고리'),status=text('p','','kiln-answer');
      status.setAttribute('role','status');handle.setAttribute('aria-label','세 친구의 짐 끈을 고리까지 당기기');
      track.append(room,handle);
      let pull=null;
      function resetPull(){pull=null;track.dataset.progress='0';track.style.setProperty('--pull','0%');handle.style.transform='';}
      function drag(e){
        if(!pull||pull.id!==e.pointerId)return;
        const width=Math.max(1,track.clientWidth-handle.offsetWidth-12);
        const distance=clamp(e.clientX-pull.start,0,width);
        pull.progress=distance/width;track.dataset.progress=pull.progress.toFixed(2);
        track.style.setProperty('--pull',(100*pull.progress)+'%');handle.style.transform='translateX('+distance+'px)';
      }
      handle.onpointerdown=e=>{
        if(!e.isPrimary)return;
        handle.setPointerCapture(e.pointerId);pull={id:e.pointerId,start:e.clientX,progress:0};
      };
      handle.onpointermove=drag;
      handle.onpointerup=e=>{
        if(!pull||pull.id!==e.pointerId)return;
        drag(e);const matched=pull.progress>=.72;resetPull();
        if(!matched){status.textContent='고리까지 조금 더 당겨요.';return;}
        // Keep the release's synthetic click from activating the following panel.
        const {clientX,clientY}=e,guard=new AbortController();
        section.addEventListener('click',event=>{
          if(event.detail&&Math.hypot(event.clientX-clientX,event.clientY-clientY)<12){
            event.preventDefault();event.stopImmediatePropagation();guard.abort();
          }
        },{capture:true,signal:guard.signal});
        section.addEventListener('pointerdown',()=>guard.abort(),{capture:true,once:true,signal:guard.signal});
        setTimeout(()=>guard.abort(),250);strapMade();
      };
      handle.onpointercancel=resetPull;resetPull();
      const tighten=button('','눌러서 고정하기',strapMade,'primary');tighten.dataset.kilnTighten='';
      dialog('『탐험대 이야기』','세 친구의 짐 고정띠',['짐 끈을 오른쪽 고리까지 당겨요.',track,status],
        [tighten,button('','현장으로',dismiss)],dismiss,'strap');
    }
    function action(){
      if(panel.open)return;
      if(s.step==='after'){
        if(afterTime<1.4)return;
        const lens=window.KilnLens.create(age,()=>{if(running&&s.step==='after')go('photos');});
        const clue=text('p','','kiln-answer');clue.setAttribute('role','status');
        lens.addEventListener('pointerdown',resetIdle);lens.addEventListener('keydown',resetIdle);
        resetIdle();
        dialog('『탐험대 이야기』','화덕 곁 살펴보기',[lens,clue],
          [button('','샤론의 단서',()=>hintTo(clue)),button('','전망으로',show)],show,'lens');return;
      }
      if(s.step==='camp'&&near==='camp'){
        s.camp=true;go('lookout');
        dialog('『탐험대 이야기』','경계 쪽 거점',['작업대 · 높은 자리 · 작업장 바깥 전망'],
          [next('현장으로',dismiss)],dismiss,'camp');return;
      }
      if(s.step==='lookout'){
        if(near==='bench'){workbench();return;}
        if(near==='high'){
          s.high=highView=true;save();draw();
          dialog('『탐험대 이야기』','높은 자리',[manuscript.high],[next('현장으로',dismiss)],dismiss,'high');return;
        }
        if(near==='lookout'){go('film');return;}
        if(near==='camp'){journal();return;}
      }
      feedback(s.step==='camp'?'경계 쪽 거점으로':'좁은 길을 지나 작업장 바깥 전망으로');
    }
    function steer(e){
      const b=stick.getBoundingClientRect(),r=Math.max(1,b.width*.38);
      const x=(e.clientX-b.left-b.width/2)/r,z=(e.clientY-b.top-b.height/2)/r,n=Math.max(1,Math.hypot(x,z));
      dx=x/n;dz=z/n;stick.firstElementChild.style.transform='translate('+dx*r*.67+'px,'+dz*r*.67+'px)';
    }
    stick.onpointerdown=e=>{
      if(!e.isPrimary||id!==null||s.step==='after')return;
      e.preventDefault();stick.setPointerCapture(e.pointerId);id=e.pointerId;steer(e);
    };
    stick.onpointermove=e=>{if(e.pointerId===id)steer(e);};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{
      if(id===e.pointerId)release();
    },{signal:events.signal});
    function nearest(){
      let nearest='',range=level.reach;
      for(const [k,p] of Object.entries(places)){
        if(s.step==='camp'&&k!=='camp')continue;
        const distance=Math.hypot(s.x-p.x,s.z-p.z);if(distance<range){range=distance;nearest=k;}
      }return nearest;
    }
    function draw(walking=false){
      const mode=s.step==='film'?'watch':['after','photos','found','end'].includes(s.step)?'after':'walk';
      stage.draw({x:s.x,z:s.z,t,heading,walking,mode,high:highView,strapped:s.strapped,crouch});
    }
    function onPath(x,z){
      // Only solid scenery blocks the travellers. The same passage works with or without the strap.
      return Math.hypot(x-1.65,z-.46)>.36&&Math.hypot(x-2.12,z-2.04)>.36&&
        Math.hypot(x+4.8,z+.52)>.44&&Math.hypot(x+2.13,z-.71)>.45;
    }
    function guide(){
      if(s.step==='camp')return places.camp;
      if(s.x<1.00)return {x:1.2,z:1.71,name:'좁은 길'};
      if(s.x<2.35)return {x:2.53,z:.76,name:'좁은 길'};
      return places.lookout;
    }
    function tick(now){
      if(!running)return;
      const dt=prev?Math.min(.1,Math.max(0,(now-prev)/1000)):0;prev=now;raf=requestAnimationFrame(tick);
      if(document.hidden)return;
      const free=!panel.open;
      if(free||highView||panel.dataset.view==='strap')t+=dt;
      const walking=free&&['camp','lookout'].includes(s.step)&&Math.hypot(dx,dz)>.07;
      if(walking){
        const speed=(slow>0?1.45:crouch?1.8:3.65)*dt;
        const x=clamp(s.x+dx*speed,-6.9,6.3),z=clamp(s.z+dz*speed,-3.5,5.6);
        if(onPath(x,s.z))s.x=x;if(onPath(s.x,z))s.z=z;
        heading=Math.atan2(dx,dz);resetIdle();
        if(!shook&&!s.strapped&&Math.hypot(s.x-1.78,s.z-1.28)<.75){
          shook=true;slow=.85;feedback('탐험대 가방이 흔들려요.');
        }
        if(now-lastSave>850){save();lastSave=now;}
      }
      slow=Math.max(0,slow-dt);
      const pausedForClue=free&&s.step==='after'||panel.open&&['photos','lens'].includes(panel.dataset.view);
      if(!walking&&(pausedForClue||free&&['camp','lookout'].includes(s.step))){
        idle+=dt;
        if(idle>=level.wait&&!hinted){
          if(panel.open){const out=body.querySelector('.kiln-answer');if(out)hintTo(out);}
          else if(s.step==='after')hintTo(note);
          else{feedback(guide().name);hint.hidden=false;}
          hinted=true;bag.classList.add('beckon');noticeTime=t+6;
        }
      }
      if(!free){
        if(highView||panel.dataset.view==='strap')draw();return;
      }
      near=nearest();section.dataset.near=near;section.dataset.x=s.x.toFixed(2);section.dataset.z=s.z.toFixed(2);
      if(s.step==='after'){
        afterTime+=dt;act.disabled=afterTime<1.4;act.textContent='관측틀 펼치기';hint.hidden=true;
      }else{
        act.textContent=({camp:'거점 살피기',bench:'작업대',high:'전망 보기',lookout:'관찰하기'})[near]||'살피기';
        act.classList.toggle('young',age===0&&Boolean(near));
        const target=guide(),gx=target.x-s.x,gz=target.z-s.z;
        hint.hidden=!(age===0||hinted);
        if(!hint.hidden)hint.textContent=(Math.abs(gx)+Math.abs(gz)<1?'':Math.abs(gx)>Math.abs(gz)?(gx>0?'→　':'←　'):(gz>0?'↓　':'↑　'))+target.name;
      }
      if(t>=noticeTime)note.textContent='';draw(walking);
    }
    function resize(){if(running){stage.resize();draw();}}
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
    observer?.observe(canvas);
    window.addEventListener('resize',resize,{signal:events.signal});
    window.addEventListener('blur',release,{signal:events.signal});
    window.addEventListener('pagehide',()=>{save();stopMedia();},{signal:events.signal});
    window.addEventListener('pageshow',event=>{
      if(event.persisted&&running){prev=0;show();resize();}
    },{signal:events.signal});
    document.addEventListener('visibilitychange',()=>{
      if(!running||!document.hidden)return;
      save();release();if(!panel.open||clip)pause();else silent();
    },{signal:events.signal});
    function dispose(){
      if(!running)return;running=false;cancelAnimationFrame(raf);save();dismiss();
      events.abort();observer?.disconnect();stage.close();section.replaceChildren();section.hidden=true;
      if(current===api)current=null;
    }
    function exit(){dispose();options.onExit?.();}
    const api={dispose};current=api;save();show();draw();raf=requestAnimationFrame(tick);
    return api;
  }
  window.KilnLookout={mount};
})();
