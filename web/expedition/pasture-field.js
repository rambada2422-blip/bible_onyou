// Mission 09. The hoist, camera and marks belong to the travelling children.
(() => {
  'use strict';
  const by=id=>document.getElementById(id);
  const field=by('pastureField'),panel=by('pasturePanel'),c=window.BO.pastureManuscript;
  const places={
    pulley:{x:-4.5,z:2,label:'도르래'},egypt:{x:-6.6,z:-1.55,label:'첫 전망'},
    israel:{x:6.1,z:-1.55,label:'둘째 전망'},bench:{x:1.6,z:3.45,label:'작업대'},
    high:{x:0,z:-2.20,label:'높은 전망'},shepherd:{x:7.45,z:.15,label:'목자'}
  };
  const steps=['intro','pulley','hoist','egypt','lensEgypt','israel','lensIsrael','map','found','warning','film','reading',
    'witness','shepherd','fact','checked','divide','ending','bonus','reward','family','done'];
  const clips={
    arrive:'assets/audio/pastures/arrive.mp3',found:'assets/audio/pastures/found.mp3',explanation:'assets/audio/pastures/explanation.mp3',
    ending:'assets/audio/pastures/ending.mp3',family:'assets/audio/pastures/family.mp3',
    fact:'assets/audio/pastures/mid-reading.mp3',divide:'assets/audio/pastures/senior-reading.mp3',
    searchHints:['assets/audio/pastures/h-search-1.mp3','assets/audio/pastures/h-search-2.mp3','assets/audio/pastures/h-search-3.mp3'],
    factHints:['assets/audio/pastures/h-fact-1.mp3','assets/audio/pastures/h-fact-2.mp3','assets/audio/pastures/h-fact-3.mp3'],
    divideHints:['assets/audio/pastures/h-divide-1.mp3','assets/audio/pastures/h-divide-2.mp3','assets/audio/pastures/h-divide-3.mp3']
  };
  const levels=[{radius:2,idle:20,band:.31},{radius:1.7,idle:25,band:.22},{radius:1.5,idle:30,band:.15}];
  const credit='성경전서 개역한글판 © 대한성서공회 1961';
  const key=i=>'onyou.two-pastures.v1.'+i;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const jpeg=v=>typeof v==='string'&&v.startsWith('data:image/jpeg;base64,/9j/');
  function load(i){
    const s={started:false,step:'intro',x:-7.9,z:3.6,packed:false,bottle:false,overlook:false,waterPassed:false,
      waterTrips:0,photos:{},leftPhoto:null,marker:null,retake:null,placed:0,completed:false,bonus:false};
    let d;try{d=JSON.parse(localStorage.getItem(key(i)));}catch(_){}
    if(!d||typeof d!=='object')return s;
    for(const k of ['started','packed','bottle','overlook','waterPassed','completed','bonus'])s[k]=d[k]===true;
    if(Number.isFinite(d.x))s.x=clamp(d.x,-9.6,9.6);
    if(Number.isFinite(d.z))s.z=clamp(d.z,-2.45,4.8);
    if(Number.isInteger(d.placed))s.placed=clamp(d.placed,0,2);
    s.waterTrips=d.waterTrips===1?1:0;s.marker=d.marker==='israel'?'israel':null;
    if(d.retake==='map'||d.retake==='done')s.retake=d.retake;
    for(const p of ['egypt','israel'])if(jpeg(d.photos?.[p]))s.photos[p]=d.photos[p];
    s.step=steps.includes(d.step)?d.step:s.completed?'family':'intro';
    // 2차-03: 다시 보기 장면은 본 흐름에서 빠졌다. 그 자리에 저장된 기록은 표식 카드에서 잇는다.
    if(['warning','film','reading'].includes(s.step))s.step='found';
    if(d.leftPhoto==='israel'||d.leftPhoto==='egypt')s.leftPhoto=d.leftPhoto;
    // Earlier versions always put the first lookout on the left. Keep an
    // existing notebook intact if both photographs had already been inserted.
    else if((s.photos.egypt&&s.photos.israel)||s.completed)s.leftPhoto='egypt';
    // Old completed records can lack pictures; an unfinished broken record returns to the actual lookout.
    const afterMap=steps.indexOf(s.step)>steps.indexOf('map');
    const missingPair=s.step==='map'&&(!s.photos.egypt||!s.photos.israel);
    if(!s.completed&&(missingPair||afterMap&&!s.photos.israel)){
      s.step=s.photos.egypt?'israel':s.packed?'egypt':'pulley';
      s.retake=s.photos.israel?'map':null;s.marker=null;s.placed=0;
    }
    return s;
  }
  let age=1,s=load(1),opts={},stage,active=false,frame=0,time=0,last=0,lastSave=0;
  let audio=null,stickId=null,dx=0,dz=0,crouch=false,heading=0,near='',hintUntil=0,noticeUntil=0,idle=0,hintIndex=0,beckon=false;
  let back=null,extra=null,clock=0,hoistTime=0,witnessTime=0,waterTime=0,failedSave=false;
  const stick=by('pastureStick');
  function save(){
    const slot=key(age);
    // 읽지 못한 예전 기록은 원정 도우미가 따로 남긴 뒤에만 덮는다 (12-16 저장 점검 H6).
    try{if(window.OnyouCampaign&&!window.OnyouCampaign.keepBrokenBeforeWrite(slot)){failedSave=true;return;}}catch(_){failedSave=true;return;}
    try{localStorage.setItem(slot,JSON.stringify(s));failedSave=false;return;}catch(_){failedSave=true;}
    // Keep the live photographs visible. If storage is full, preserve the selected
    // photo first, or just progress and equipment so a completed award survives.
    const records=s.photos.israel?[{israel:s.photos.israel},{}]:[{}];
    for(const photos of records){
      try{localStorage.setItem(slot,JSON.stringify({...s,photos}));return;}catch(_){}
    }
  }
  function stopVoice(){if(audio){audio.pause();audio=null;}}
  function voice(url){
    stopVoice();if(!opts.sound||!url)return;
    audio=new Audio(url);audio.play().catch(()=>{});
  }
  function el(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
  function button(label,fn,primary=false){const b=el('button',label,primary?'primary':'');b.type='button';b.onclick=fn;return b;}
  function next(label,fn){const b=button(label,fn,true);b.dataset.pastureNext='';return b;}
  function advance(step,label='계속'){return next(label,()=>go(step));}
  function release(){dx=dz=0;stickId=null;stick.firstElementChild.style.transform='';}
  function renew(){idle=0;beckon=false;by('pastureBag').classList.remove('beckon');}
  function stopPanel(){panel.querySelectorAll('video').forEach(v=>v.pause());stopVoice();}
  function dismiss(){stopPanel();if(panel.open)panel.close();back=null;release();renew();}
  function dialog(tag,title,items,buttons,cancel=pause){
    stopPanel();release();by('pastureTag').textContent=tag;by('pastureTitle').textContent=title;
    by('pastureBody').replaceChildren(...items.map(v=>typeof v==='string'?el('p',v):v));
    by('pastureChoices').replaceChildren(...buttons);back=cancel;
    // 2차-03: 카드가 떠 있는 동안 뒤의 조이스틱과 큰 단추는 눌러도 아무 일이 없으므로 감춘다.
    field.dataset.panel='open';if(!panel.open)panel.showModal();panel.scrollTop=0;
  }
  panel.addEventListener('close',()=>{if(!panel.open)delete field.dataset.panel;});
  panel.addEventListener('cancel',e=>{e.preventDefault();(back||pause)();});
  let pointed='';
  function note(text){by('pastureNote').textContent=text;noticeUntil=time+4;}
  function passage(refs){return [...refs.map(ref=>el('blockquote','출 '+ref+'　'+c.verses[ref])),el('p',credit,'credit')];}
  function words(refs){
    const box=el('details');box.append(el('summary','낱말 풀이'));
    for(const [word,span,meaning] of c.words){
      const [start,end]=span.slice(2).split('–').map(Number);
      if(refs.some(k=>k.startsWith('9:')&&Number(k.slice(2))>=start&&Number(k.slice(2))<=(end||start))){
        box.append(el('p',word+' · 출 '+span+'　'+meaning));
      }
    }
    return box;
  }
  function scroll(group){
    const refs=group==='fact'?['9:6','9:7']:['9:7'],box=el('details');
    box.dataset.pastureScroll=group;
    box.append(el('summary','온우의 두루마리 · 출 '+(group==='fact'?'9:6–7':'9:7')));
    box.ontoggle=()=>{
      renew();if(!box.open){stopVoice();return;}
      if(box.childElementCount===1)box.append(...passage(refs),words(refs),button('본문 듣기',()=>voice(clips[group])));
    };
    return box;
  }
  function picture(k,record=s){
    const fig=el('figure'),img=el('img'),own=record.photos[k];
    img.src=own||(k==='egypt'?'assets/palace-watch/halter.jpg':'assets/palace-watch/cattle.jpg');
    img.alt=own?places[k].label+'에서 휴가 찍은 사진':'대표 관찰 그림';
    // Old save files can hold a truncated JPEG despite a valid data-URL prefix.
    if(own)img.addEventListener('error',()=>{
      img.src=k==='egypt'?'assets/palace-watch/halter.jpg':'assets/palace-watch/cattle.jpg';
      img.alt='대표 관찰 그림';fig.querySelector('figcaption').textContent='대표 관찰 그림';
    },{once:true});
    fig.append(img);
    if(k==='israel'&&(record.marker==='israel'||record.completed)){
      fig.className='pasture-marked-photo';
      const mark=el('span','🐑','pasture-sheep-mark');
      mark.setAttribute('role','img');mark.setAttribute('aria-label','선택한 목장의 양 표식');fig.append(mark);
    }
    fig.append(el('figcaption',own?c.photoCaption:'대표 관찰 그림'));return fig;
  }
  function hintGroup(){return ['fact','shepherd'].includes(s.step)?'fact':s.step==='divide'?'divide':'search';}
  function sayHint(group,out){
    const i=hintIndex;hintIndex=(i+1)%3;out.textContent='『탐험대 이야기』 '+c.hints[group][i];
    voice(clips[group+'Hints'][i]);renew();
  }
  let lit=false;
  function lamp(){return Boolean(window.DustField?.hasLamp(age));}
  function discoveries(){
    return s.overlook?[el('p','『탐험대 이야기』 높은 전망 · 두 목장이 한눈에 보여요.',s.step==='family'?'family-sighting':'')]:[];
  }
  // 수첩·물병·높은 전망·등불 창을 닫으면 지금 갈 곳 쪽 길을 6초 다시 보여 준다 (창이 열린 동안은 시계가 멈춘다).
  // 창을 닫으면 기다린 시간이 0으로 돌아가 샤론도 오지 않는다. 개구리 현장 갈대 덧신(고침 64)·흙마당 작업대(고침 65)·
  // 작업장 바깥(고침 67)에서 11세 이상 봇이 창만 거듭 열었던 것과 같은 모양이라 미리 맞춘다 (12-18, 고침 68).
  function aside(){pointed='';hintUntil=Math.max(hintUntil,time+6);}
  function nightBook(){
    aside();
    const page=el('section','','pasture-lamp-page');
    page.append(...(s.marker?[picture('israel'),el('p',c.found)]:[el('p',c.question)]),...discoveries());
    dialog('『탐험대 이야기』 기름 등불','밤에 읽는 수첩',[page],[next('현장으로',dismiss)],dismiss);
  }
  function bag(){
    pointed='';
    const group=hintGroup(),line=el('p');
    const choices=[
      button('다음 단서',()=>sayHint(group,line)),...(lamp()?[button('등불로 수첩 읽기',nightBook)]:[]),
      next('현장으로',()=>{dismiss();hintUntil=time+12;})
    ];
    if(stage.mode==='map')choices.push(BO.riverMap.friends({canvas:by('pastureView'),dialog,dismiss,button,
      observe:action,guide:()=>{hintUntil=time+12;},journal:quest,gear:lit?'lamp':null}));
    dialog('『탐험대 이야기』 가방 속 샤론','다음 단서',[line,...(s.bottle?[c.bottle]:[])],choices,dismiss);sayHint(group,line);
  }
  function goal(){
    if(s.step==='shepherd'||s.step==='fact')return c.goals[1];
    if(s.step==='divide')return c.goals[2];
    if(s.step==='egypt'||s.step==='israel'){
      if(s.retake)return places[s.step].label+' 다시 찍기';
      const count=Number(!!s.photos.egypt)+Number(!!s.photos.israel);
      return count===1?'1/2 · '+places[s.photos.egypt?'israel':'egypt'].label+'에서 사진 찍기':'0/2 · 두 전망에서 사진 찍기';
    }
    if(s.step==='pulley'||s.step==='hoist')return '도르래에 장비 상자 싣기';
    return ['egypt','israel','lensEgypt','lensIsrael','map'].includes(s.step)?(age===2?c.olderGoal:c.goals[0]):'현장 수첩';
  }
  function go(step){
    extra=null;if(step!==s.step){renew();pointed='';hintIndex=0;noticeUntil=0;by('pastureNote').textContent='';}
    s.step=step;if(step==='reward')s.completed=true;save();
    if(s.completed)window.OnyouCampaign?.complete('livestock',age);
    show();
  }
  function camera(){return extra||(s.step==='lensEgypt'?'egypt':s.step==='lensIsrael'?'israel':s.step==='hoist'?'pulley':null);}
  function setHud(){
    const lens=Boolean(extra)||s.step.startsWith('lens');
    field.dataset.stage=extra?'high':s.step;by('pastureGoal').textContent=goal();
    window.OnyouCampaign?.note('livestock',s.completed?'':goal(),age);
    by('pastureHud').hidden=lens;by('pastureLens').hidden=!lens;by('pastureAct').disabled=false;
  }
  let slower=false;
  function hoist(){
    const strip=el('div','','pasture-clock'),pointer=el('span'),b=button('상자 싣기',attempt,true),msg=el('p');
    const w=levels[age].band;strip.style.setProperty('--zone-start',(100*(.56-w/2))+'%');
    strip.style.setProperty('--zone-end',(100*(.56+w/2))+'%');
    b.dataset.pastureHoist='';b.dataset.ready='false';strip.append(pointer);msg.setAttribute('role','status');
    let pressedReady=null,misses=0;
    const pace=button('',()=>setPace(!slower));
    function setPace(next){
      slower=next;
      pace.textContent=slower?'원래 빠르기':'같이 천천히 당기기';
      pace.setAttribute('aria-pressed',String(slower));
    }
    setPace(matchMedia('(prefers-reduced-motion: reduce)').matches);
    msg.textContent='상자에 담은 관측틀로 두 목장을 살펴봐요.';
    b.onpointerdown=e=>{if(e.isPrimary)pressedReady=b.dataset.ready==='true';};
    b.onpointercancel=()=>{pressedReady=null;};
    function attempt(event){
      const ready=event.detail===0||pressedReady===null?b.dataset.ready==='true':pressedReady;
      pressedReady=null;
      if(!ready){
        misses++;
        if(misses===2)setPace(true);
        msg.textContent='다시 싣기 · '+(slower?'둘이 천천히 당겨요. 밝은 칸에서 눌러요.':c.pulley);
        strip.classList.toggle('tilt-left',clock<.56);strip.classList.toggle('tilt-right',clock>=.56);
        return;
      }
      s.packed=true;go('egypt');
    }
    dialog('『탐험대 이야기』','도르래',[c.pulley,strip,msg],[b,pace,button('길로 돌아가기',()=>go('pulley'))],()=>go('pulley'));
    hoistTime=0;updateHoist();
  }
  function updateHoist(){
    const mark=by('pastureBody').querySelector('.pasture-clock span'),b=panel.querySelector('[data-pasture-hoist]');
    if(!b||!mark)return;
    const phase=(1-Math.cos(hoistTime*[1.3,1.4,1.5][age]))/2;
    mark.style.left=(100*phase)+'%';b.dataset.ready=String(Math.abs(phase-.56)<=levels[age].band/2);
    clock=phase;
  }
  // 이번에 직접 찍은 두 장만 포개어 본다. 표식 위치와 사진 순서는 그대로 보존한다.
  function inspectPair(order,opening){
    const box=el('div','','pasture-compare'),slide=el('input');
    const images=order.map((k,i)=>{
      const img=el('img');img.src=s.photos[k];img.alt=i?'오른쪽 목장 사진':'왼쪽 목장 사진';return img;
    });
    const divider=el('span');
    box.append(...images,divider);
    slide.type='range';slide.min=0;slide.max=100;slide.value=50;
    slide.className='pasture-slide';slide.setAttribute('aria-label','두 목장 사진을 나누는 선');
    function shift(value){
      slide.value=String(Math.max(0,Math.min(100,Math.round(value))));
      box.style.setProperty('--divide',slide.value+'%');
      slide.setAttribute('aria-valuetext','왼쪽 '+slide.value+'%, 오른쪽 '+(100-slide.value)+'%');
    }
    slide.oninput=()=>shift(slide.value);
    function rub(e){const r=box.getBoundingClientRect();shift(100*(e.clientX-r.left)/r.width);}
    box.onpointerdown=e=>{if(e.isPrimary){box.setPointerCapture(e.pointerId);rub(e);}};
    box.onpointermove=e=>{if(box.hasPointerCapture(e.pointerId))rub(e);};
    // In landscape the return button can appear under the finger that opened
    // the comparison. Ignore the second tap there, but keep Enter and Esc live.
    function returnToMap(e){
      if(opening.pointerType==='touch'&&e.detail&&e.timeStamp-opening.timeStamp<240&&
          Math.hypot(e.clientX-opening.clientX,e.clientY-opening.clientY)<12)return;
      map();
    }
    shift(50);
    dialog('휴의 수첩','두 목장 사진 비교',['사진을 옆으로 밀어 같은 자리를 살펴봐요.',box,slide],
      [button('지도로',returnToMap,true),button('왼쪽 사진만',()=>shift(100)),button('오른쪽 사진만',()=>shift(0))],map);
  }
  function map(){
    const board=el('div','','pasture-map'),feedback=el('p');
    feedback.setAttribute('role','status');
    function place(k){
      if(k==='egypt'){
        feedback.textContent=age===2?c.olderWrong:c.empty;
        board.querySelector('[data-pasture-pin="egypt"]').classList.add('recheck');
        renew();return;
      }
      s.marker='israel';go('found');
    }
    function protectNextScreen(e){
      // A drop or tap can replace the dialog before the browser generates its
      // follow-up click. Ignore only that click, never a new finger press.
      const {clientX,clientY}=e,guard=new AbortController();
      field.addEventListener('click',event=>{
        if(event.detail&&Math.hypot(event.clientX-clientX,event.clientY-clientY)<12){
          event.preventDefault();event.stopImmediatePropagation();guard.abort();
        }
      },{capture:true,signal:guard.signal});
      field.addEventListener('pointerdown',()=>guard.abort(),{capture:true,once:true,signal:guard.signal});
      setTimeout(()=>guard.abort(),300);
    }
    function mapButton(label,run,changesScreen){
      const b=button(label,run);
      // Touch browsers sometimes omit the click immediately following a drag.
      // A short touch release and the keyboard's click perform the same action.
      let touch=null;
      b.onpointerdown=e=>{if(e.isPrimary&&e.pointerType==='touch')touch={x:e.clientX,y:e.clientY};};
      b.onpointercancel=()=>{touch=null;};
      b.onpointerup=e=>{
        if(!touch||!e.isPrimary)return;
        const moved=Math.hypot(touch.x-e.clientX,touch.y-e.clientY);touch=null;
        if(moved>=8)return;
        if(changesScreen)protectNextScreen(e);
        run(e);
      };
      return b;
    }
    const order=s.leftPhoto==='israel'?['israel','egypt']:['egypt','israel'];
    for(const k of order){
      const scene=k==='egypt'?'빈 여물통이 보이는 목장 사진':'풀을 뜯는 가축이 보이는 목장 사진';
      const b=mapButton('',()=>place(k),k==='israel');
      b.className='pasture-pin';b.dataset.pasturePin=k;b.setAttribute('aria-label',scene+'에 양 표식 놓기');
      const img=el('img');img.src=s.photos[k];img.alt=scene;
      b.append(img);board.append(b);
    }
    const token=button('🐑',()=>board.querySelector('button').focus());
    token.className='pasture-token';token.setAttribute('aria-label','양 표식 · 목장 사진으로 옮기기');
    let start=null;
    token.onpointerdown=e=>{
      if(!e.isPrimary)return;
      start={x:e.clientX,y:e.clientY,drag:false};token.setPointerCapture(e.pointerId);
    };
    token.onpointermove=e=>{
      if(!start||!e.isPrimary)return;
      const x=e.clientX-start.x,y=e.clientY-start.y;
      if(Math.hypot(x,y)>7)start.drag=true;
      if(start.drag)token.style.transform='translate('+x+'px,'+y+'px)';
    };
    token.onpointercancel=()=>{start=null;token.style.transform='';};
    token.onpointerup=e=>{
      if(!start||!e.isPrimary)return;
      const moved=start.drag;
      start=null;token.style.transform='';
      if(!moved)return;
      const target=document.elementsFromPoint(e.clientX,e.clientY)
        .map(n=>n.closest('[data-pasture-pin]')).find(n=>n&&board.contains(n));
      if(!target){feedback.textContent='사진 위에 놓거나 사진을 직접 눌러요.';return;}
      if(target.dataset.pasturePin==='israel')protectNextScreen(e);
      place(target.dataset.pasturePin);
    };
    // 2차-03: 14~19세는 사진 설명 없이 출 9:4를 읽고 '이스라엘 자손의 목장'을 고른다.
    const ask=age===2?[...passage(['9:4']),words(['9:4']),c.olderQuestion]:[c.question];
    dialog(age===2?'휴의 수첩 · 출 9:4':'휴의 수첩',age===2?c.olderGoal:c.goals[0],[...ask,token,board,feedback],[mapButton('사진 포개기',e=>inspectPair(order,e),true),...['egypt','israel'].map(k=>
      mapButton(places[k].label+' 다시 찍기',()=>{s.retake='map';go(k);},true))]);
  }
  function puzzle(){
    const middle=s.step==='fact',group=s.step,chips=middle?c.factChips:c.divideChips;
    const ids=middle?['fact','frogs','flies']:['fact','decision','previous'];
    const targets=el('ol','','pasture-targets'),row=el('div','','pasture-fragments'),feedback=el('p');
    feedback.setAttribute('role','status');
    (middle?['확인한 사실']:['확인한 사실','결정']).forEach((label,i)=>{
      targets.append(el('li',label+(s.placed>i?'　'+chips[i][1]:''),s.placed===i?'current':''));
    });
    for(const i of [2,0,1]){
      const [ref,line]=chips[i],b=button(line+' (출 '+ref+')',()=>{
        if(middle&&i>0){feedback.textContent=i===1?c.frogsWrong:c.fliesWrong;renew();return;}
        if(!middle&&i!==s.placed){feedback.textContent=i===2?c.previousWrong:c.swap;renew();return;}
        s.placed++;if(middle)go('checked');else if(s.placed===2)go('ending');else {save();puzzle();}
      });
      b.dataset.pastureFragment=ids[i];b.disabled=i<s.placed;row.append(b);
    }
    const h=button('샤론의 단서',()=>sayHint(group,feedback));h.className='pasture-inline-hint';
    dialog('온우의 수첩 · 출 9:7',goal(),[picture('israel'),c[group],targets,row,el('p',credit,'credit'),scroll(group),feedback],[h]);
  }
  function bonus(){
    const row=el('div','','pasture-fragments'),feedback=el('p');feedback.setAttribute('role','status');
    for(const i of [1,0]){
      const [ref,line]=c.bonusChips[i];const b=button(line+' (출 '+ref+')',()=>{
        if(i){feedback.textContent=c.bonusWrong;return;}s.bonus=true;go('reward');
      });b.dataset.pastureBonus=ref.slice(2);row.append(b);
    }
    dialog('사진 수첩 · 출 9:4–6','해석 보너스',[picture('israel'),c.bonus,row,el('p',credit,'credit'),feedback],[advance('reward','건너뛰기')]);
  }
  // 2차-03: 본 흐름 밖의 다시 보기. 미리 들려주신 말씀(9:1–5) → 9:6 장면 → 표식 카드로 돌아온다.
  function replayWarning(){
    const refs=['9:1','9:2','9:3','9:4','9:5'],back=()=>{if(active&&s.step==='found')show();};
    dialog('다시 보기 · 출 9:1–5','미리 들려주신 말씀',young()?[c.prediction]:[...passage(refs),words(refs)],
      [button('9:6 장면 보기',replayFilm,true),button('돌아가기',back)],back);
  }
  function replayFilm(){
    const back=()=>{if(active&&s.step==='found')show();};
    const movie=window.BO.plagueEvidenceFilm.show(9,{hold:true,age,onContinue:back});
    dialog('다시 보기 · 출 9:6','빈 우리와 여물통',[movie,...(young()?[c.outcome]:[])],[],back);
  }
  function young(){return age===0;}
  function safeReplay(){
    const movie=window.BO.plagueEvidenceFilm.show(9,{hold:true,age,onContinue:()=>{if(active&&s.step==='family')show();}});
    dialog('출 9:6','둘째 날의 목장',[movie],[],show);
  }
  const observation=BO.quayControls.observation('pasture',5.7,()=>{
    witnessTime=0;observation.begin(0);render(0);
  });
  function show(){
    setHud();const young=age===0;
    switch(s.step){
      case 'intro':
        dialog('다섯째 재앙 · 출애굽기 9장',c.title,[young?c.arrival:c.olderArrival],[advance('pulley','현장으로')]);
        if(young)voice(clips.arrive);break;
      case 'pulley':case 'egypt':case 'israel':case 'shepherd':case 'done':
        dismiss();break;
      case 'hoist':hoist();break;
      case 'lensEgypt':case 'lensIsrael':
        dismiss();by('pastureCue').textContent=places[camera()].label;by('pastureShutter').textContent='사진 찍기';render(0);break;
      case 'map':map();break;
      case 'found':case 'warning':case 'film':case 'reading':
        // 2차-03: 사진 뒤 넘김을 줄인다. 9:1–5와 9:6 장면은 '다시 보기'로 따로 본다.
        if(s.step!=='found'){go('found');break;}
        dialog('목장 표식 · 출 9:6','두 목장의 기록',[picture('israel'),...(young?[c.outcome]:[...passage(['9:6']),words(['9:6'])]),'‘다시 보기’에서 말씀과 6초 목장 영상을 볼 수 있어요.'],
          [advance('witness','현장으로'),button('다시 보기',replayWarning)]);
        if(young)voice(clips.found);break;
      case 'witness':
        dismiss();observation.begin(witnessTime);by('pastureHint').hidden=true;
        by('pastureNote').textContent='';render(0);break;
      case 'fact':case 'divide':puzzle();break;
      case 'checked':
        dialog('수첩에 붙인 말씀 · 출 9:7',c.goals[1],[picture('israel'),c.checked],[advance('ending')]);break;
      case 'ending':
        dialog('결말 · 출 9:7',c.title,[c.ending],[advance(age===2?'bonus':'reward',age===2?'해석 보너스':'탐험 기록 받기')]);
        if(young)voice(clips.ending);break;
      case 'bonus':bonus();break;
      case 'reward':
        dialog('다섯째 재앙 · 탐험 기록',c.entry,[picture('israel'),c.description,'부속 조각 1개 · 도감 기록 1개',
          ...(s.bonus?['해석 보너스 · 출 9:4']:[]),...(failedSave?['기기 저장 공간을 확인해 주세요.']:[])],[advance('family','1분 가족 카드')]);break;
      case 'family':
        dialog('1분 가족 카드 · 출 9:6',c.family,[picture('israel'),...(young?[c.familyText]:passage(['9:6'])),...discoveries()],
          [next('첫 화면',leave),button('현장 다시 보기',()=>go('done')),button('빈 우리 영상 다시 보기',safeReplay),
            ...(document.body.dataset.kilnLookout||window.OnyouCampaign ? [button('여섯째 재앙 · 작업장 바깥',()=>{
              save();
              if(!document.body.dataset.kilnLookout){window.OnyouCampaign.go('boils',{tier:age,sound:Boolean(opts.sound)});return;}
              window.OnyouCampaign?.enter('boils',{tier:age,sound:Boolean(opts.sound)});
              const url=new URL(document.body.dataset.kilnLookout,document.baseURI);
              url.hash=new URLSearchParams({age:String(age),sound:opts.sound?'1':'0'}).toString();
              location.assign(url);
            },true)] : [])],leave);
        if(young)voice(clips.family);break;
    }
  }
  function takePicture(){
    if(extra==='high'){
      s.overlook=true;extra=null;save();setHud();aside();
      dialog('숨은 길','높은 전망',[c.high],[next('현장으로',dismiss)],dismiss);return;
    }
    const k=camera();if(k!=='egypt'&&k!=='israel')return;
    s.photos[k]=stage.capture();
    const resume=s.retake;s.retake=null;
    if(resume==='map'&&(!s.photos.egypt||!s.photos.israel)){
      s.retake='map';go(s.photos.egypt?'israel':'egypt');return;
    }
    if(resume){go(resume);if(resume==='done')note(places[k].label+' 사진');}
    else {
      const next=s.photos.egypt&&s.photos.israel?'map':s.photos.egypt?'israel':'egypt';
      go(next);
      if(next!=='map'){hintUntil=time+9;note('사진을 남겼어요. '+places[next].label+'으로 가요.');}
    }
  }
  by('pastureShutter').onclick=takePicture;
  by('pastureFold').onclick=()=>{
    if(extra){extra=null;setHud();return;}
    const k=camera();if(k==='egypt'||k==='israel')go(k);
  };
  function openHigh(){
    dismiss();extra='high';setHud();by('pastureCue').textContent='높은 전망';
    by('pastureShutter').textContent='수첩에 표시하기';render(0);
  }
  function action(){
    if(panel.open||by('pastureHud').hidden)return;
    if(s.step==='witness'){if(witnessTime>=5.7)go(['ending','shepherd','divide'][age]);return;}
    pointed='';
    if(near==='bench'){
      aside();s.bottle=true;save();dialog('탐험대 장비','가죽 물병',[c.bottle],[next('현장으로',dismiss)],dismiss);return;
    }
    if(near==='high'){openHigh();return;}
    if(near==='pulley'&&s.step==='pulley'){go('hoist');return;}
    if(s.step==='egypt'||s.step==='israel'){
      if((near==='egypt'||near==='israel')&&(!s.retake||near===s.step)){
        go(near==='egypt'?'lensEgypt':'lensIsrael');return;
      }
      if(near==='shepherd'||near==='pulley'||near==='egypt'||near==='israel'){
        hintUntil=time+9;
        const target=guideSite();
        updateGuide();
        note((near==='shepherd'?'목자 곁이에요. ':'')+places[target].label+'에서 사진을 찍어요.');
        return;
      }
    }
    if(near==='shepherd'&&s.step==='shepherd'){
      dialog('『탐험대 이야기』','목자의 손짓',[c.gesture,picture('israel')],[advance('fact','수첩 열기')]);return;
    }
    if(s.completed&&(near==='egypt'||near==='israel')){
      s.retake='done';go(near==='egypt'?'lensEgypt':'lensIsrael');return;
    }
    if(s.completed)go('family');
    else{
      hintUntil=time+9;updateGuide();
      note((near==='shepherd'?'목자 곁이에요. ':'')+goal());
    }
  }
  function quest(){
    if(s.step==='witness')return;
    if(s.completed){go('family');return;}
    aside();
    const body=s.step==='shepherd'?[c.goals[1]]:age===2?[c.olderSearch]:[c.question,el('p','🐑','trail-icon')];
    dialog('휴의 수첩',goal(),[...body,...discoveries()],[next('현장으로',dismiss),...(lamp()?[button('등불로 수첩 읽기',nightBook)]:[])],dismiss);
  }
  window.addEventListener('onyou-soundchange',event=>{
    if(!active||opts.sound===event.detail)return;
    opts.sound=event.detail===true;
    if(!opts.sound)stopVoice();
    if(panel.open&&panel.textContent.includes('탐험 일시정지'))pause();
  });
  function pause(){
    dialog(c.title,'탐험 일시정지',[],[
      next('계속 탐험',()=>{extra=null;show();}),BO.quayControls.pauseSound(opts.sound,enabled=>{
        opts.sound=enabled;opts.soundChanged?.(enabled);
      }),...(s.completed?[button('1분 가족 카드',()=>go('family'))]:[]),button('첫 화면',leave)
    ],()=>{extra=null;show();});
  }
  function leave(){
    if(!active)return;
    save();dismiss();active=false;extra=null;cancelAnimationFrame(frame);field.hidden=true;by('world').hidden=false;
    if(opts.onExit)opts.onExit();else by('pastureOpen')?.focus();
  }
  by('pastureAct').onclick=action;by('pastureQuest').onclick=quest;
  by('pastureBag').onclick=bag;by('pasturePause').onclick=pause;
  by('pastureHide').onclick=()=>{crouch=!crouch;by('pastureHide').setAttribute('aria-pressed',String(crouch));};
  function steer(e){
    const b=stick.getBoundingClientRect(),r=b.width*.38;
    const x=(e.clientX-b.left-b.width/2)/r,z=(e.clientY-b.top-b.height/2)/r,n=Math.max(1,Math.hypot(x,z));
    dx=x/n;dz=z/n;stick.firstElementChild.style.transform='translate('+dx*r*.67+'px,'+dz*r*.67+'px)';
  }
  stick.addEventListener('pointerdown',e=>{
    if(stickId!==null||s.step==='witness')return;
    e.preventDefault();stickId=e.pointerId;stick.setPointerCapture(stickId);steer(e);
  });
  stick.addEventListener('pointermove',e=>{if(stickId===e.pointerId)steer(e);});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(ev,e=>{if(e.pointerId===stickId)release();});
  BO.quayControls.keyboard(stick,()=>active&&stickId===null&&!by('pastureHud').hidden,(x,z)=>{dx=x;dz=z;},action,()=>by('pastureHide').click());
  field.addEventListener('pointerdown',event=>{
    if(active&&!panel.open&&event.isPrimary&&event.button===0&&event.target.id==='pastureView'&&s.step!=='witness')BO.quayControls.ripple(field,event);
  });
  field.addEventListener('click',event=>{
    if(!active||panel.open||event.target.id!=='pastureView'||s.step==='witness')return;
    if(camera())return;
    const spots=Object.entries(places).map(([id,place])=>({...place,id,y:id==='pulley'?1:.55,rx:1.05,ry:1.35}));
    spots.push({...places.shepherd,id:'shepherd',x:7.62,z:-.39,y:.84,ry:1.1});
    spots.push(...BO.quayControls.partySpots(stage,s));
    const hit=BO.quayControls.pick(event,stage.screen,spots);
    if(!event.detail)BO.quayControls.ripple(field,event);
    if(hit?.member!==undefined)return [action,bag,quest][hit.member]();
    renew();hintUntil=time+9;
    pointed=hit&&canVisit(hit.id)?hit.id:'';
    const key=pointed||guideSite();
    const place=places[key];
    if(!place)return action();
    // 두 지점이 겹칠 때도 실제로 짚은 대상을 우선한다.
    if(hit&&hit.id===key&&Math.hypot(place.x-s.x,place.z-s.z)<levels[age].radius){
      near=key;return action();
    }
    updateGuide();
    note((pointed?'':(hit?hit.label+' · ':''))+
      (near===key?place.label+' 곁이에요. 아래 단추를 눌러요.':place.label+' 가까이 걸어가요.'));
  });
  window.addEventListener('keydown',event=>{
    if(event.defaultPrevented||!active||panel.open||!camera()||event.repeat||event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.code==='KeyE'||event.code==='Escape'){
      event.preventDefault();by(event.code==='KeyE'?'pastureShutter':'pastureFold').click();
    }
  });
  function nearest(){
    if(pointed&&time>=hintUntil)pointed='';
    if(pointed&&Math.hypot(s.x-places[pointed].x,s.z-places[pointed].z)<levels[age].radius)return pointed;
    let radius=levels[age].radius,k='';
    for(const [id,p] of Object.entries(places)){
      const distance=Math.hypot(s.x-p.x,s.z-p.z);if(distance<radius){radius=distance;k=id;}
    }return k;
  }
  function canVisit(id){
    if(id==='bench'||id==='high'||id===s.step||id==='shepherd')return true;
    return (id==='egypt'||id==='israel')&&!s.retake&&(s.completed||s.step==='egypt'||s.step==='israel');
  }
  function guideSite(){
    if(pointed&&time<hintUntil)return pointed;
    if(s.retake||!['egypt','israel'].includes(s.step))return s.step;
    if(s.photos.egypt)return 'israel';
    if(s.photos.israel)return 'egypt';
    return s.x>0?'israel':'egypt';
  }
  function updateGuide(){
    const guide=guideSite();
    const target=(age===0||hintUntil>time)?places[guide]:null;
    by('pastureHint').hidden=!target||!!camera();
    if(target){
      const gx=target.x-s.x,gz=target.z-s.z;
      by('pastureHint').textContent=(near===guide?'':Math.abs(gx)>Math.abs(gz)?(gx>0?'→　':'←　'):(gz>0?'↓　':'↑　'))+target.label;
    }
  }
  function render(dt,moving=false){
    stage.render({t:time,x:s.x,z:s.z,heading,moving,crouch,gear:lit?'lamp':null,focus:camera(),packed:s.packed,pulley:clock,
      waterTrip:waterTime>0?Math.min(1,(2.6-waterTime)/2.6):0,witness:s.step==='witness'?witnessTime:null,
      guide:(age===0||hintUntil>time)?places[guideSite()]:null},dt);
  }
  function stampedWaterCrossing(){
    if(!['egypt','israel'].includes(s.step)||s.retake||s.waterPassed||s.x<-.7)return;
    s.waterPassed=true;
    if(!s.bottle){s.waterTrips=1;waterTime=2.6;note('탐험대 · 물 길으러 다녀오기');}
    else note('탐험대 · 가죽 물병');
    save();
  }
  function tick(now){
    if(!active)return;
    const dt=last?Math.min(.12,Math.max(0,(now-last)/1000)):0;last=now;frame=requestAnimationFrame(tick);
    if(document.hidden)return;
    const live=!panel.open;
    if(live||s.step==='hoist')time+=dt;
    const walking=live&&!camera()&&s.step!=='witness'&&Math.hypot(dx,dz)>.07;
    const reading=panel.open&&(panel.querySelector('details[open]')||audio&&!audio.paused);
    if(walking){
      const speed=crouch?1.85:3.8;
      const step=BO.quayControls.approachStep(stage.mode,stickId,s,places[guideSite()],dx,dz,speed*dt);
      s.x=clamp(s.x+dx*step,-9.6,9.6);s.z=clamp(s.z+dz*step,-2.45,4.8);heading=Math.atan2(dx,dz);
      renew();stampedWaterCrossing();if(now-lastSave>900){lastSave=now;save();}
    }else if((live&&['pulley','egypt','israel','shepherd'].includes(s.step)&&!extra)||(panel.open&&!reading&&['fact','divide'].includes(s.step))){
      idle+=dt;
      if(idle>=levels[age].idle&&!beckon){
        if(panel.open)panel.querySelector('.pasture-inline-hint')?.click();
        else{sayHint(hintGroup(),by('pastureNote'));noticeUntil=time+5;}
        beckon=true;hintUntil=time+10;by('pastureBag').classList.add('beckon');
      }
    }
    if(s.step==='hoist'){hoistTime+=dt*(slower?.52:1);updateHoist();render(dt);return;}
    if(!live)return;
    if(waterTime>0)waterTime=Math.max(0,waterTime-dt);
    const prior=near;
    near=nearest();
    if(near&&near!==prior&&pointed===near)note(places[near].label+' 곁이에요. 아래 단추를 눌러요.');
    field.dataset.near=near;field.dataset.x=s.x.toFixed(2);field.dataset.z=s.z.toFixed(2);
    if(s.step==='witness'){
      witnessTime=observation.update();
      by('pastureHint').hidden=true;render(dt);return;
    }
    updateGuide();
    by('pastureAct').textContent=({pulley:'도르래',egypt:'전망 보기',israel:'전망 보기',high:'높이 보기',bench:'물병',shepherd:'손짓 보기'})[near]||'관찰';
    if((s.step==='egypt'||s.step==='israel')&&(near==='egypt'||near==='israel')&&s.photos[near])by('pastureAct').textContent='다시 찍기';
    if((s.step==='egypt'||s.step==='israel')&&(near==='shepherd'||near==='pulley'||s.retake&&near!==s.step&&(near==='israel'||near==='egypt')))by('pastureAct').textContent='전망 찾기';
    by('pastureAct').classList.toggle('young',age===0&&Boolean(near));
    if(noticeUntil<=time)by('pastureNote').textContent='';
    render(dt,walking);
  }
  function open(i,settings={}){
    if(active)return;
    pointed='';age=i;s=load(age);opts=settings;active=true;s.started=true;
    lit=lamp();
    if(!s.leftPhoto)s.leftPhoto=Math.random()<.5?'egypt':'israel';
    field.hidden=false;by('world').hidden=true;
    stage??=window.PastureStage.create(by('pastureView'));stage.resize();stage.reset(s.x,s.z);field.dataset.renderer=stage.mode;
    time=last=lastSave=hintUntil=noticeUntil=witnessTime=waterTime=clock=0;heading=0;crouch=false;extra=null;hintIndex=0;
    by('pastureHide').setAttribute('aria-pressed','false');by('pastureNote').textContent='';renew();release();save();show();render(0);
    frame=requestAnimationFrame(tick);
  }
  function report(i){
    const r=load(i);
    const summary='다섯째 재앙 '+(r.completed?'완료':r.started?'탐험 중':'시작 전')+' · 부속 '+Number(r.completed)+'/1 · 도감 '+Number(r.completed)+'/1';
    return [el('p',summary,'pasture-stamps'),...(r.completed?[picture('israel',r)]:[]),...passage(['9:6']),c.parentQuestions[i],c.parent];
  }
  window.PastureField={open,report,hasBottle:i=>load(i).bottle};
  window.addEventListener('resize',()=>{if(active){stage.resize();render(0);}});
  function interrupt(){
    if(!active)return;
    save();release();stopPanel();if(!panel.open)pause();
  }
  window.addEventListener('blur',()=>{
    if(active&&s.step==='witness')interrupt();else release();
  });
  // 일부 브라우저는 숨김 통지 없이 탭을 동결하거나 이동 기록에 보관한다.
  window.addEventListener('pagehide',interrupt);
  document.addEventListener('freeze',interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
})();
