// Mission 10. Each age keeps its field notebook and its single pair of rewards.
(() => {
  'use strict';
  const places={
    camp:{x:-1,z:2.2,name:'경계 쪽 거점'},
    bench:{x:-4.6,z:.1,name:'작업대'},
    high:{x:-3.3,z:-3,name:'거점 높은 자리'},
    lookout:{x:3.9,z:-1.9,name:'작업장 바깥 전망'},
    yard:{x:-.15,z:-3.12,name:'작업장 뜰'}
  };
  const levels=[{reach:1.85,wait:20},{reach:1.42,wait:25},{reach:1.22,wait:30}];
  const steps=['intro','camp','lookout','film','after','photos','found','worker','yard','yardPhoto',
    'link','linked','match','ending','bonus','bonusResult','reward','family'];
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
  const replayUrl='../videos/exodus-palace/06.mp4';
  const audioFiles={
    arrive:'./assets/audio/kiln-expedition/arrive.mp3',found:'./assets/audio/kiln-expedition/found.mp3',
    explanation:'./assets/audio/kiln-expedition/explanation.mp3',
    hints:['./assets/audio/kiln-expedition/h-search-1.mp3','./assets/audio/kiln-expedition/h-search-2.mp3','./assets/audio/kiln-expedition/h-search-3.mp3']
  };
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const storageKey=age=>'onyou.kiln-lookout.v1.'+age;
  const jpeg=value=>typeof value==='string'&&value.startsWith('data:image/jpeg;base64,/9j/');
  const full=()=>window.KilnRecords.content;
  function stored(age){
    try{return JSON.parse(localStorage.getItem(storageKey(age)));}catch(_){return null;}
  }
  let current=null;
  function read(age){
    const s={step:'intro',x:-4.8,z:4,started:false,camp:false,strapped:false,high:false,observed:false,answer:false,
      photo:null,slots:{},stamped:false,bonus:false,completed:false,retake:false,resumeAfterPhoto:null,order:null};
    const d=stored(age);
    if(d&&typeof d==='object'){
      s.started=true;
      s.step=d.step==='end'?'worker':steps.includes(d.step)?d.step:'intro';
      for(const k of ['camp','strapped','high','observed','answer','stamped','bonus','completed','retake'])s[k]=d[k]===true;
      if(d.step==='end')s.camp=s.observed=s.answer=true;
      if(jpeg(d.photo))s.photo=d.photo;
      const recoverable=['link','linked','match','ending','bonus','bonusResult'];
      if(recoverable.includes(d.resumeAfterPhoto))s.resumeAfterPhoto=d.resumeAfterPhoto;
      if(d.slots&&typeof d.slots==='object'&&!Array.isArray(d.slots))s.slots=d.slots;
      if(Number.isFinite(d.x))s.x=clamp(d.x,-6.9,6.3);
      if(Number.isFinite(d.z))s.z=clamp(d.z,-3.5,5.6);
      if(Array.isArray(d.order)&&d.order.length===3&&new Set(d.order).size===3&&d.order.every(x=>Object.hasOwn(evidence,x)))s.order=d.order;
      if(s.completed){
        if(!['reward','family'].includes(s.step)&&!(s.retake&&['yard','yardPhoto'].includes(s.step)))s.step='family';
      }else if(!s.camp&&!['intro','camp'].includes(s.step))s.step='camp';
      else if(!s.observed&&steps.indexOf(s.step)>=steps.indexOf('after'))s.step='film';
      else if(!s.answer&&steps.indexOf(s.step)>=steps.indexOf('found'))s.step='photos';
      else if(!s.photo&&steps.indexOf(s.step)>=steps.indexOf('link')){
        if(recoverable.includes(s.step))s.resumeAfterPhoto=s.step;
        s.step='yardPhoto';
      }
      else if(['reward','family'].includes(s.step))s.step='ending';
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
  function picture(s,withStamp=false){
    const figure=elem('figure','','kiln-picture'),image=elem('img');
    image.src=s.photo||'./assets/palace-watch/kiln-beast.jpg';
    image.alt=s.photo?'작업장 뜰에서 촬영한 붕대 감은 팔과 짐승':'작업장 짐승의 대표 관찰 그림';
    figure.append(image,text('figcaption',s.photo?full().photoCaption:'대표 관찰 그림'));
    if(withStamp&&s.stamped)figure.append(text('span','출 9:11','kiln-record-seal'));
    return figure;
  }
  function report(age){
    const s=read(age),c=full();
    const status=s.completed?'완료':s.started?'탐험 중':'시작 전';
    return [text('p','여섯째 재앙 '+status+' · 부속 '+Number(s.completed)+'/1 · 도감 '+Number(s.completed)+'/1'+
      (s.bonus?' · 해석 보너스 획득':''),'kiln-stamps'),
      ...(s.photo||s.completed?[picture(s,age===1)]:[]),text('blockquote','출 9:11　'+c.verses['9:11']),
      text('p',c.credit,'credit'),text('p',c.questions[age]),text('p',c.parent)];
  }
  function mount(section,options={}){
    current?.dispose();
    const age=Number.isInteger(options.age)?clamp(options.age,0,2):0,level=levels[age],s=read(age);
    const events=new AbortController();
    let sound=options.sound!==false,running=true,stage,raf=0,prev=0,t=0,lastSave=0;
    let dx=0,dz=0,id=null,heading=.45,crouch=false,near='',idle=0,hintIndex=0,hinted=false;
    let afterTime=0,noticeTime=0,slow=0,shook=false,highView=false,voice=null,cancel=null,clip=null,pointUntil=0;
    let aim={x:.08,y:.82},panning=null,framed=false,missedShots=0,aimGlide=0;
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
    const camera=elem('div','kilnYardLens'),frame=elem('div','kilnYardFrame');
    camera.hidden=true;frame.tabIndex=0;
    frame.setAttribute('aria-label','뜰 관측틀. 화면을 끌거나 방향키로 구도를 조절하세요.');
    const cameraButtons=elem('div','','kiln-yard-controls');
    const center=button('kilnYardCenter','두 대상 함께 담기',()=>{stopAimGlide();missedShots=0;aim={x:.5,y:.5};resetIdle();draw();});
    const shutter=button('kilnShutter','사진 찍기',shoot,'primary');
    const back=button('kilnYardBack','돌아가기',()=>go(s.retake?'family':'yard'));
    const cameraStatus=elem('p','kilnYardFeedback');cameraStatus.setAttribute('role','status');
    cameraButtons.append(center,shutter,back,cameraStatus);camera.append(frame,cameraButtons);
    hud.append(top,hint,note,stick,controls,camera);
    const panel=elem('dialog','kilnPanel'),inner=elem('div','','panel-inner');
    const tag=elem('p','kilnTag','eyebrow'),title=elem('h2','kilnTitle'),body=elem('div','kilnBody'),choices=elem('div','kilnChoices');
    title.tabIndex=-1;
    panel.setAttribute('aria-labelledby','kilnTitle');inner.append(tag,title,body,choices);panel.append(inner);
    section.replaceChildren(canvas,hud,panel);stage=window.KilnStage.create(canvas);stage.resize();section.dataset.renderer=stage.mode;
    function save(){
      const previous=stored(age),key=storageKey(age);
      // A second tab may already have earned this notebook's one pair of awards.
      if(previous?.completed&&!s.completed)return;
      if(previous?.bonus&&s.completed)s.bonus=true;
      // 읽지 못한 예전 기록은 원정 도우미가 따로 남긴 뒤에만 덮는다 (12-16 저장 점검 H6).
      try{if(window.OnyouCampaign&&!window.OnyouCampaign.keepBrokenBeforeWrite(key)){persistence=false;return;}}catch(_){persistence=false;return;}
      try{localStorage.setItem(key,JSON.stringify(s));persistence=true;return;}catch(_){persistence=false;}
      if(s.photo){
        // Keep the original in memory and preserve progress when the image will not fit.
        try{localStorage.setItem(key,JSON.stringify({...s,photo:null}));}catch(_){}
      }
    }
    window.addEventListener('onyou-soundchange',event=>{
      if(!running||sound===event.detail)return;
      sound=event.detail===true;
      if(!sound)silent();
      if(panel.open&&panel.dataset.view==='pause')pause();
    },{signal:events.signal});
    function silent(){if(voice){voice.pause();voice=null;}}
    function speak(src){silent();if(!sound)return;voice=new Audio(src);voice.play().catch(()=>{});}
    function stopMedia(){
      silent();if(clip){
        clip.onended=clip.onerror=null;clip.pause();clip.removeAttribute('src');clip.load();clip=null;
      }
    }
    const keys=new Set();
    let approachingCamp=false;
    function release(){keys.clear();id=null;approachingCamp=false;dx=dz=0;stick.firstElementChild.style.transform='';}
    function resetIdle(){idle=0;hinted=false;bag.classList.remove('beckon');}
    function dismiss(){stopMedia();if(panel.open)panel.close();cancel=null;highView=false;release();resetIdle();}
    function dialog(key,head,nodes,buttons,back=pause,style=''){
      stopMedia();release();panel.dataset.view=style;tag.textContent=key;title.textContent=head;
      body.replaceChildren(...nodes.map(n=>typeof n==='string'?text('p',n):n));choices.replaceChildren(...buttons);
      // 2차-03: 카드가 떠 있는 동안 뒤의 조이스틱과 큰 단추는 눌러도 아무 일이 없으므로 감춘다.
      cancel=back;section.dataset.panel='open';if(!panel.open)panel.showModal();panel.scrollTop=0;
      title.focus({preventScroll:true});
    }
    panel.addEventListener('cancel',e=>{e.preventDefault();(cancel||pause)();},{signal:events.signal});
    panel.addEventListener('close',()=>{if(!panel.open)delete section.dataset.panel;},{signal:events.signal});
    function feedback(line){note.textContent=line;noticeTime=t+4;}
    // 고침 67 (12-18): 알림만 띄우는 '살피기'를 누르거나 수첩·샤론 창을 닫으면 11세 이상도 갈 곳 쪽 화살표를 6초 보여 준다
    // (창이 열린 동안은 t가 멈춘다). 창을 닫으면 기다린 시간이 0으로 돌아가, 14~19세 봇은 '살피기'와 수첩만 거듭 열고
    // 화살표를 끝내 보지 못했다 (12-18 아이 흉내 66판, 경계 쪽 거점 앞 같은 화면 10번). 개구리 현장·흙마당과 같은 방식.
    function aside(){pointUntil=Math.max(pointUntil,t+6);}
    function go(step){
      if(step==='reward')s.completed=true;
      if(step==='family')s.retake=false;
      highView=false;resetIdle();hintIndex=0;s.step=step;save();
      // 뜰 사진은 들어올 때만 처음 구도로 돌린다. 일시정지에서 돌아와도 맞춘 구도는 남는다 (12-17 아이 흉내 10판).
      if(step==='yardPhoto'){stopAimGlide();missedShots=0;aim={x:.08,y:.82};}
      if(s.completed)window.OnyouCampaign?.complete('boils',age);
      show();
    }
    function startFilm(backToPhotos){
      const video=elem('video'),status=text('p','','kiln-film-status');
      const toAfter=()=>{
        if(!running||clip!==video)return;
        if(backToPhotos){backToPhotos();return;}
        if(s.step==='film'){s.observed=true;go('after');}
      };
      video.muted=true;video.defaultMuted=true;video.playsInline=true;video.autoplay=!matchMedia('(prefers-reduced-motion:reduce)').matches;video.controls=true;video.preload='metadata';
      video.setAttribute('aria-label','소리와 자막이 없는 작업장 관찰 영상');
      status.setAttribute('role','status');const retry=button('','영상 다시 불러오기',()=>{
        status.textContent='';retry.hidden=true;toggle.hidden=restart.hidden=false;video.src=filmUrl;video.load();play();
      });retry.hidden=true;
      function play(){video.play().catch(()=>{if(!video.error&&clip===video)status.textContent='재생 단추를 눌러 주세요.';});}
      const toggle=button('kilnFilmToggle','재생',()=>video.paused?play():video.pause());
      const restart=button('kilnFilmRestart','처음부터',()=>{video.currentTime=0;play();});
      const jump=backToPhotos?'세 물건으로':'장면 건너뛰기';
      const forward=next(jump,toAfter);
      dialog('','작업장 바깥',[video,status],[toggle,restart,retry,forward],backToPhotos||pause,'film');
      const observe=window.BO?.fieldObservations?.button('06',age,()=>video.pause());
      if(observe)choices.insertBefore(observe,forward);
      clip=video;
      video.onplay=()=>{toggle.hidden=false;toggle.textContent='잠깐 멈춤';restart.textContent='처음부터';status.textContent='';forward.textContent=jump;};
      video.onpause=()=>{toggle.textContent='이어 보기';};
      video.onended=()=>{
        if(clip!==video)return;
        toggle.hidden=true;restart.textContent='다시 보기';forward.textContent=backToPhotos?jump:'전망으로';
        status.textContent=backToPhotos?'손이 향한 쪽을 떠올리며 세 물건을 다시 살펴봐요.':'손이 향한 쪽을 보았나요? 준비되면 전망으로 가요.';
      };
      video.onerror=()=>{
        if(clip!==video)return;
        status.textContent='영상을 불러오지 못했어요.';retry.hidden=false;toggle.hidden=restart.hidden=true;forward.textContent=backToPhotos?jump:'현장 그림으로 계속';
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
        b.dataset.kilnPhoto=k;b.setAttribute('aria-label',e.name);b.setAttribute('aria-description',e.alt);
        const img=elem('img');img.src=e.src;img.alt=e.alt;img.draggable=false;
        const thumb=elem('span','','kiln-thumb');thumb.append(img);b.append(thumb,text('span',e.name));row.append(b);
      }
      const h=button('','샤론의 단서',()=>hintTo(response));h.className='kiln-inline-hint';
      // 관측틀은 이미 마쳤다. 필름을 다시 보더라도 순서·응답과 사진을 고르던 저장 위치를 유지한다.
      const replay=button('','말 없는 장면 다시 보기',()=>startFilm(present));
      function present(){dialog('현장 수첩','모세가 날린 것 찾기',[manuscript.question,row,response],[h,replay],pause,'photos');}
      present();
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
      const buttons=[next('작업자가 가리키는 곳',()=>go('worker'))];
      if(age===0)buttons.push(button('','쉬운 풀이 듣기',()=>speak(audioFiles.explanation)));
      dialog('현장 기록 · 출 9:10','모세가 날린 것',nodes,buttons,pause,'found');if(age===0)speak(audioFiles.found);
    }
    function ending(){
      const c=full();
      dialog('결말 · 출 9:11–12','풀무의 재와 술객',[c.ending],
        [next(age===2?'해석 보너스':'탐험 기록 받기',()=>go(age===2?'bonus':'reward'))],pause,'ending');
      if(age===0)speak(c.audio.ending);
    }
    function reward(){
      const c=full();
      dialog('여섯째 재앙 · 탐험 기록',c.entry,[picture(s,age===1),c.description,
        text('p','타임머신 부속 조각 1개 · 도감 기록 1개','kiln-stamps'),
        ...(s.bonus?['해석 보너스 · 출 8:19, 9:12']:[]),
        ...(persistence?[]:['기기 저장 공간을 확인해 주세요.'])],
        [next('1분 가족 카드',()=>go('family'))],pause,'reward');
    }
    function family(){
      const c=full();
      const lines=age===0?[text('small','출 9:11 · 어린이 풀이','credit'),...c.familyYoung]:
        [text('blockquote','출 9:11　'+c.verses['9:11']),text('p',c.credit,'credit')];
      dialog('1분 가족 카드 · 출 9:11',c.family,[picture(s,age===1),...lines],
        [...(window.OnyouCampaign?[button('kilnContinue','일곱째 재앙 · 우박과 두 밭으로',()=>{
          // 여섯째 재앙 다음은 일곱째 재앙이다 (출 9:13–35). 고른 나이와 소리 설정을 가져간다.
          save();window.OnyouCampaign.go('hail',{tier:age,sound});
        },'primary')]:[]),next('첫 화면',exit),button('','뜰 사진 다시 찍기',()=>{s.retake=true;go('yardPhoto');}),
          button('','왕궁 이야기 다시 보기',replay)],exit,'family');
      if(age===0)speak(c.audio.family);
    }
    function replay(){
      if(!s.completed||s.step!=='family')return;
      const video=elem('video');video.playsInline=true;video.controls=true;video.preload='metadata';video.muted=!sound;
      const status=text('p','','kiln-film-status');status.setAttribute('role','status');
      const retry=button('','다시 재생',()=>{status.textContent='';video.load();video.play().catch(()=>{});});retry.hidden=true;
      dialog('결말 뒤 다시 보기','왕궁 이야기',[video,status],[retry,next('가족 카드로',family)],family,'replay');
      clip=video;video.onended=()=>{if(clip===video)family();};
      video.onerror=()=>{if(clip===video){status.textContent='영상을 불러오지 못했어요.';retry.hidden=false;}};
      video.src=replayUrl;video.play().catch(()=>{});
    }
    function stopAimGlide(){if(aimGlide)cancelAnimationFrame(aimGlide);aimGlide=0;}
    function centerAim(){
      // 빗나간 사진이 8~10세 세 번 (11세 이상 다섯 번)이면 관측틀이 '두 대상 함께 담기' 자리로 미끄러져 간다.
      // (12-17 아이 흉내 10판: 금빛 '사진 찍기'만 거듭 눌렀고, 관측틀을 끌지 않았다.)
      stopAimGlide();missedShots=0;
      const from={...aim},start=performance.now(),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
      const glide=now=>{
        if(!running||s.step!=='yardPhoto'){aimGlide=0;return;}
        const k=still?1:Math.min(1,Math.max(0,(now-start)/800)),e=k*k*(3-2*k);
        aim={x:from.x+(.5-from.x)*e,y:from.y+(.5-from.y)*e};draw();
        aimGlide=k<1?requestAnimationFrame(glide):0;
      };
      aimGlide=requestAnimationFrame(glide);
    }
    function shoot(){
      if(s.step!=='yardPhoto'||panel.open)return;
      if(aimGlide){stopAimGlide();aim={x:.5,y:.5};}
      draw();let photo;
      try{photo=stage.capture();}catch(_){
        cameraStatus.textContent='사진을 담지 못했어요. 관측틀을 다시 열어 찍어 보세요.';return;
      }
      if(!jpeg(photo)){
        cameraStatus.textContent='붕대 감은 팔과 짐승이 함께 보이게 관측틀을 옮겨요.';
        if(++missedShots>=(age===0?3:5))centerAim();
        return;
      }
      s.photo=photo;
      const dest=s.retake&&s.completed?'family':s.resumeAfterPhoto||['ending','link','match'][age];
      s.resumeAfterPhoto=null;
      go(dest);
    }
    frame.onpointerdown=e=>{
      if(!e.isPrimary||s.step!=='yardPhoto')return;
      stopAimGlide();frame.setPointerCapture(e.pointerId);panning={id:e.pointerId,x:e.clientX,y:e.clientY,ax:aim.x,ay:aim.y};resetIdle();
    };
    frame.onpointermove=e=>{
      if(!panning||panning.id!==e.pointerId)return;
      const rect=frame.getBoundingClientRect();
      aim={x:clamp(panning.ax-(e.clientX-panning.x)/Math.max(1,rect.width),0,1),
        y:clamp(panning.ay-(e.clientY-panning.y)/Math.max(1,rect.height),0,1)};
      resetIdle();draw();
    };
    frame.onpointerup=frame.onpointercancel=frame.onlostpointercapture=()=>{panning=null;};
    frame.onkeydown=e=>{
      const delta={ArrowLeft:[-.08,0],ArrowRight:[.08,0],ArrowUp:[0,-.08],ArrowDown:[0,.08]}[e.key];
      if(!delta)return;e.preventDefault();resetIdle();stopAimGlide();
      aim={x:clamp(aim.x+delta[0],0,1),y:clamp(aim.y+delta[1],0,1)};draw();
    };
    function show(){
      section.dataset.step=section.dataset.stage=s.step;note.textContent='';hint.hidden=true;act.disabled=false;
      goal.textContent=({camp:'경계 쪽 거점으로',lookout:'작업장 바깥 전망으로',worker:'작업자의 손짓 살펴보기',
        yard:'작업자가 가리킨 뜰로',yardPhoto:'작업장 뜰 사진 찍기'})[s.step]||'모세가 날린 것 찾기';
      window.OnyouCampaign?.note('boils',s.completed?'':goal.textContent,age);
      hud.hidden=!['camp','lookout','after','worker','yard','yardPhoto'].includes(s.step);
      camera.hidden=s.step!=='yardPhoto';
      stick.hidden=hide.hidden=['after','worker','yardPhoto'].includes(s.step);act.hidden=s.step==='yardPhoto';
      switch(s.step){
        case 'intro':
          dialog('여섯째 재앙 · 출애굽기 9장','작업장 바깥',[age===0?manuscript.arrive:manuscript.older],[next('현장으로',()=>go('camp'))],pause,'intro');
          if(age===0)speak(audioFiles.arrive);break;
        case 'camp':case 'lookout':case 'yard':dismiss();break;
        case 'film':startFilm();break;
        case 'after':
          dismiss();afterTime=0;act.disabled=true;act.textContent='관측틀 펼치기';break;
        case 'photos':pickPhoto();break;
        case 'found':found();break;
        case 'worker':
          dismiss();afterTime=0;act.disabled=true;act.textContent='가리킨 뜰로';break;
        case 'yardPhoto':
          dismiss();framed=null;cameraStatus.textContent='';draw();break;
        case 'link':case 'linked':case 'match':case 'bonus':case 'bonusResult':
          window.KilnRecords.render({step:s.step,age,state:s,go,dialog,next,speak,save,stopVoice:silent,
            resetIdle,pause,hintTo,picture:()=>picture(s)});break;
        case 'ending':ending();break;
        case 'reward':reward();break;
        case 'family':family();break;
      }
    }
    function hintTo(out){
      const group=s.step==='link'?'link':s.step==='match'?'match':null;
      const i=hintIndex;hintIndex=(i+1)%3;
      out.textContent='『탐험대 이야기』 '+(group?full().hints[group]:manuscript.hints)[i];
      // A requested clue can be read while the selected passage continues to play.
      if(!body.querySelector('[data-kiln-scroll][open]')||!voice||voice.paused||voice.ended)
        speak((group?full().audio[group]:audioFiles.hints)[i]);
      resetIdle();
    }
    function hints(){
      aside();
      if(['worker','yard','yardPhoto'].includes(s.step)){
        const message=s.step==='yardPhoto'?'붕대 감은 팔과 짐승을 관측틀에 함께 담아요.':'작업자가 손으로 가리킨 쪽을 살펴봐요.';
        dialog('『탐험대 이야기』 가방 속 샤론','현장 단서',[message],[next('현장으로',dismiss)],dismiss,'hints');return;
      }
      const line=text('p','');dialog('『탐험대 이야기』 가방 속 샤론','다음 단서',[line],
        [button('','다음 단서',()=>hintTo(line)),next('현장으로',dismiss)],dismiss,'hints');hintTo(line);
    }
    function journal(){
      aside();
      const content=[s.step==='camp'?(age===0?manuscript.arrive:manuscript.older):goal.textContent];
      if(s.photo)content.push(picture(s,age===1));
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
      if(s.step==='worker'){
        if(afterTime>=3)go('yard');return;
      }
      if(s.step==='yard'){
        if(near==='yard')go('yardPhoto');else{feedback('작업자가 가리킨 뜰로');aside();}return;
      }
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
      feedback(s.step==='camp'?'경계 쪽 거점으로':'좁은 길을 지나 작업장 바깥 전망으로');aside();
    }
    function steer(e){
      const b=stick.getBoundingClientRect(),r=Math.max(1,b.width*.38);
      const x=(e.clientX-b.left-b.width/2)/r,z=(e.clientY-b.top-b.height/2)/r,n=Math.max(1,Math.hypot(x,z));
      dx=x/n;dz=z/n;stick.firstElementChild.style.transform='translate('+dx*r*.67+'px,'+dz*r*.67+'px)';
    }
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    function drive(e){
      if(!running||panel.open||id!==null||!['camp','lookout','yard'].includes(s.step))return;
      const key=({KeyW:'ArrowUp',KeyA:'ArrowLeft',KeyS:'ArrowDown',KeyD:'ArrowRight'})[e.code]||e.key;
      if(!Object.hasOwn(directions,key)||e.altKey||e.metaKey||e.ctrlKey)return;
      e.preventDefault();
      if(e.type==='keydown')keys.add(key);else keys.delete(key);
      dx=dz=0;
      for(const key of keys){dx+=directions[key][0];dz+=directions[key][1];}
      const length=Math.hypot(dx,dz)||1;
      dx/=length;dz/=length;
      stick.firstElementChild.style.transform='translate('+dx*21+'px,'+dz*21+'px)';
    }
    for(const kind of ['keydown','keyup'])window.addEventListener(kind,drive,{signal:events.signal});
    stick.onpointerdown=e=>{
      if(!e.isPrimary||id!==null||!['camp','lookout','yard'].includes(s.step))return;
      approachingCamp=age===0&&s.step==='camp'&&nearest()!=='camp';
      keys.clear();e.preventDefault();stick.setPointerCapture(e.pointerId);id=e.pointerId;steer(e);
    };
    stick.onpointermove=e=>{if(e.pointerId===id)steer(e);};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{
      if(id===e.pointerId)release();
    },{signal:events.signal});
    function nearest(){
      let nearest='',range=level.reach;
      for(const [k,p] of Object.entries(places)){
        if(s.step==='camp'&&k!=='camp')continue;
        if((s.step==='yard')!==(k==='yard'))continue;
        const distance=Math.hypot(s.x-p.x,s.z-p.z);if(distance<range){range=distance;nearest=k;}
      }return nearest;
    }
    function draw(walking=false){
      const mode=({film:'watch',after:'after',photos:'after',found:'after',worker:'worker',yard:'yardWalk',
        yardPhoto:'yardPhoto'})[s.step]||'walk';
      stage.draw({x:s.x,z:s.z,t,heading,walking,mode,high:highView,strapped:s.strapped,crouch,yardAim:aim});
      if(s.step==='yardPhoto'){
        const ready=stage.framing().ready;
        if(framed!==ready){
          framed=ready;frame.dataset.ready=String(ready);shutter.dataset.ready=String(ready);
          cameraStatus.textContent=ready?'붕대 감은 팔과 짐승이 함께 보여요.':'관측틀을 끌어 붕대 감은 팔과 짐승을 함께 담아요.';
        }
      }
    }
    function onPath(x,z){
      // Only solid scenery blocks the travellers. The same passage works with or without the strap.
      return Math.hypot(x-1.65,z-.46)>.36&&Math.hypot(x-2.12,z-2.04)>.36&&
        Math.hypot(x+4.8,z+.52)>.44&&Math.hypot(x+2.13,z-.71)>.45;
    }
    function guide(){
      if(s.step==='camp')return places.camp;
      if(s.step==='yard')return places.yard;
      // 길목에 닿으면 (화살표가 사라지는 거리 .65) 다음 곳을 가리킨다. 화살표 없는 '좁은 길'은 뜨지 않는다.
      // (12-17 아이 흉내 10판: 둘째 길목 곁 2.0,1.1에서 화살표 없이 '좁은 길'만 남아 멈췄다.)
      for(const [edge,x,z] of [[1.00,1.2,1.71],[2.35,2.53,.76]])
        if(s.x<edge&&Math.hypot(s.x-x,s.z-z)>=.65)return {x,z,name:'좁은 길'};
      return places.lookout;
    }
    function tick(now){
      if(!running)return;
      const dt=prev?Math.min(.1,Math.max(0,(now-prev)/1000)):0;prev=now;raf=requestAnimationFrame(tick);
      if(document.hidden)return;
      const free=!panel.open;
      if(free||highView||panel.dataset.view==='strap')t+=dt;
      let walking=free&&['camp','lookout','yard'].includes(s.step)&&Math.hypot(dx,dz)>.07;
      if(walking){
        const speed=(slow>0?1.45:crouch?1.8:3.65)*dt;
        const x=clamp(s.x+dx*speed,-6.9,6.3),z=clamp(s.z+dz*speed,-3.5,5.6);
        // 첫 거점에 닿은 어린이가 손을 떼기 전에 지나치지 않도록,
        // 거점에서 다시 멀어지는 순간 그 손가락의 이동만 끝낸다.
        const camp=places.camp;
        if(approachingCamp&&near==='camp'&&
            Math.hypot(x-camp.x,z-camp.z)>Math.hypot(s.x-camp.x,s.z-camp.z)){
          release();walking=false;save();
        }else{
          if(onPath(x,s.z))s.x=x;if(onPath(s.x,z))s.z=z;
        }
      }
      if(walking){
        heading=Math.atan2(dx,dz);resetIdle();
        if(!shook&&!s.strapped&&Math.hypot(s.x-1.78,s.z-1.28)<.75){
          shook=true;slow=.85;feedback('탐험대 가방이 흔들려요.');
        }
        if(now-lastSave>850){save();lastSave=now;}
      }
      slow=Math.max(0,slow-dt);
      const puzzleClue=panel.open&&['link','match'].includes(s.step)&&panel.dataset.view===s.step;
      const pausedForClue=free&&s.step==='after'||panel.open&&['photos','lens'].includes(panel.dataset.view)||puzzleClue;
      const reading=panel.open&&(body.querySelector('details[open]')||voice&&!voice.paused&&!voice.ended);
      if(reading)resetIdle();
      if(!walking&&!reading&&(pausedForClue||free&&['camp','lookout','yard'].includes(s.step))){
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
      if(s.step==='after'||s.step==='worker'){
        afterTime+=dt;act.disabled=afterTime<(s.step==='worker'?3:1.4);
        act.textContent=s.step==='worker'?'가리킨 뜰로':'관측틀 펼치기';hint.hidden=true;
      }else if(s.step==='yardPhoto'){
        hint.hidden=true;
      }else{
        act.textContent=({camp:'거점 살피기',bench:'작업대',high:'전망 보기',lookout:'관찰하기',yard:'뜰 관측틀 펼치기'})[near]||'살피기';
        // 기록한 거점에서는 단추를 키우지 않는다 (강기슭·부두와 같은 규칙).
        // (12-17 아이 흉내 9판: 거점을 기록한 뒤에도 커진 '거점 살피기'로 수첩만 거듭 열었다.)
        act.classList.toggle('young',age===0&&Boolean(near)&&!(near==='camp'&&s.step!=='camp'));
        const target=guide(),gx=target.x-s.x,gz=target.z-s.z;
        hint.hidden=!(age===0||hinted||s.step==='lookout'||t<pointUntil);
        if(!hint.hidden){
          const direction=Math.round(Math.atan2(gz,gx)*4/Math.PI+8)%8;
          const label=age===0&&s.step==='camp'&&near==='camp'?'거점 살피기를 눌러요':
            (Math.hypot(gx,gz)<.65?'':['→','↘','↓','↙','←','↖','↑','↗'][direction]+'　')+target.name;
          if(hint.textContent!==label)hint.textContent=label;
        }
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
      events.abort();observer?.disconnect();stage.close();section.replaceChildren();section.hidden=true;delete section.dataset.panel;
      if(current===api)current=null;
    }
    function exit(){dispose();options.onExit?.();}
    const api={dispose};current=api;s.started=true;save();show();draw();raf=requestAnimationFrame(tick);
    return api;
  }
  window.KilnLookout={mount,report};
})();
