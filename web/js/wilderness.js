/* 광야와 시내산의 관찰 장소. 저장되는 변화는 탐험대의 위치·장비·수집 기록이다. */
(function () {
  'use strict';
  const app=BO.app2d, el=app.el, {stages,crew,hintModes,restoration}=BO.wildField, bible=BO.wildScripture;
  const firstMountain=stages.findIndex(st=>st.id==='sinai');
  const stageIds=stages.map(st=>st.id);
  const previousIds=['marah','elim','manna','rock','sinai','calf'];
  const labels=['살펴보기','장비 맞추기','기록 대조'];
  // 대표 답 (2026-12-12 "모두예"): 반석의 8~10세 판은 세 친구가 하는 일대로 부른다 (빈 항아리 사진, 물소리 녹음, 물길 그리기).
  const rockYoungLabels=['사진 찍기','물소리 듣기','물길 그리기'];
  const surfaces=[['흙','dirt'],['모래','sand'],['돌','stone'],['나무 발판','wood']];
  const freshStop=()=>({pos:1,phase:0,dial:1,mapped:0});
  const inRange=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  function load(){
    let s=app.state.wilderness;
    if(!s||typeof s!=='object'||!Array.isArray(s.stops)) s=app.state.wilderness={stops:[]};
    // 옛 수첩은 순번으로 저장했다. 새 장소가 사이에 들어와도 원래 장소에 기록을 돌려준다.
    const oldIds=Array.isArray(s.stageIds)?s.stageIds:previousIds;
    if(oldIds.length!==stageIds.length||stageIds.some((id,i)=>oldIds[i]!==id)){
      const stops=s.stops, earned=Array.isArray(s.earned)?s.earned:[];
      s.stops=stageIds.map(id=>{
        const i=oldIds.indexOf(id);
        if(i<0)return freshStop();
        const stop=stops[i]&&typeof stops[i]==='object'?stops[i]:freshStop();
        if(i>0&&earned[i-1]===true)stop.available=true;
        return stop;
      });
      s.earned=stageIds.map(id=>earned[oldIds.indexOf(id)]===true);
      for(const key of ['index','desertIndex','mountainIndex'])s[key]=stageIds.indexOf(oldIds[s[key]]);
    }
    s.stageIds=stageIds;
    if(!inRange(s.index,0,stages.length-1))s.index=0;
    if(!inRange(s.desertIndex,0,firstMountain-1))s.desertIndex=s.index<firstMountain?s.index:0;
    if(!inRange(s.mountainIndex,firstMountain,stages.length-1))s.mountainIndex=firstMountain;
    if(!inRange(s.mode,0,2))s.mode=Math.max(0,['t1','t2','t3'].indexOf(app.state.tier));
    if(!inRange(s.actor,0,2))s.actor=Math.max(0,crew.findIndex(a=>a.id===app.state.char));
    if(!Array.isArray(s.earned))s.earned=[];
    s.earned=stages.map((_,i)=>s.earned[i]===true);
    if(typeof s.sound!=='boolean')s.sound=true;
    if(!s.sketches||typeof s.sketches!=='object'||Array.isArray(s.sketches))s.sketches={};
    if(!Array.isArray(s.tentNotes))s.tentNotes=[];
    for(const key of ['marah','elim','manna','sabbath','rock']){
      const record=s.sketches[key];
      if(!record||typeof record!=='object'||Array.isArray(record))delete s.sketches[key];
      else{
        for(const field of ['rest','given'])if(!inRange(record[field],0,7))delete record[field];
        if(record.pairedOnce!==true)delete record.pairedOnce;
        for(const field of ['routes','paired'])if(!inRange(record[field],0,3))delete record[field];
      }
    }
    if(!inRange(s.baseCount,0,6+stages.length))s.baseCount=0;
    stages.forEach((_,i)=>{
      const p=s.stops[i];
      if(!p||!inRange(p.pos,0,8)||!inRange(p.phase,0,3)||!inRange(p.dial,0,2))s.stops[i]=freshStop();
      if(!inRange(s.stops[i].mapped,0,stages[i].trail.length))s.stops[i].mapped=0;
      if(stages[i].frames){
        const stop=s.stops[i];
        if(!inRange(stop.frame,0,1))stop.frame=0;
        if(!inRange(stop.observed,0,3))stop.observed=0;
        stop.mapped=Number(!!(stop.observed&1))+Number(!!(stop.observed&2));
      }
      if(stages[i].beats&&!inRange(s.stops[i].beat,0,stages[i].beats.length-1))s.stops[i].beat=0;
      if(s.stops[i].phase===3)s.earned[i]=true;
    });
    return s;
  }
  function button(text,action,cls){
    return el('button',{type:'button',class:cls||'wf-button',on:{click:action}},text);
  }
  function refs(stage){
    const [first,last=first]=stage.range.split('–');
    const end=last.includes(':')?last:first.split(':')[0]+':'+last;
    const keys=Object.keys(bible.verses);
    return keys.slice(keys.indexOf(first),keys.indexOf(end)+1);
  }
  // Both visits use the same terrain, close-ups, field notes and observation controls.
  function mountObservations(box,stage,p,mode,index,feedback,actions){
    const views=stage.observations;
    const resume=index===p.inspection&&inRange(p.groundSplit,0,100);
    const picture=el('canvas',{class:'wf-closeup',role:'img'});
    const title=el('h3',{'aria-live':'polite'}),sourceFrames=new Map();
    const notes=el('p',{class:'wf-view-notes','aria-label':'장면 안내'});
    const tabs=views.map((view,i)=>button(view.label,()=>select(i),'wf-observe-tab'));
    const verse=button('',()=>actions.read(p.inspection));
    let ground;
    function frame(later){
      if(!sourceFrames.has(later)){
        const source=el('canvas',{});
        BO.drawWilderness(source,stage.id,later);
        sourceFrames.set(later,source);
      }
      return sourceFrames.get(later);
    }
    function drawCrop(view){
      const [x,y,w,h]=view.crop;
      picture.width=w*2;picture.height=h*2;
      picture.getContext('2d')?.drawImage(frame(view.later),x,y,w,h,0,0,w*2,h*2);
    }
    function describe(i,feedback){
      const view=views[i];
      picture.setAttribute('aria-label',stage.title+' · '+view.label+' 확대');
      title.textContent=view.caption;
      notes.hidden=!view.notes;notes.textContent=view.notes?.[mode]||'';
      verse.textContent='두루마리 열기 · 출 '+view.verse;
      tabs.forEach((tab,k)=>tab.setAttribute('aria-pressed',String(k===i)));
      p.inspection=i;app.save();actions.view(view);
      if(feedback)actions.play(view.sound);
    }
    function select(i,feedback=true,restore=false){
      if(ground){
        ground.controls.hidden=i>1;
        ground.photo.classList.toggle('wf-comparing',i<2);
        if(i<2){
          ground.set(restore?p.groundSplit:i*100,feedback);
          return;
        }
      }
      drawCrop(views[i]);describe(i,feedback);
    }
    if(stage.groundPoint){
      // 두 기록을 같은 지형에 겹친다. 표식은 탐험대의 수첩에만 남는다.
      const photo=el('div',{class:'wf-ground-photo'},picture);
      const controls=el('div',{class:'wf-ground-tools'});
      const slider=el('input',{type:'range',min:'0',max:'100',step:'5','aria-label':'이슬 전후 사진 비교선'});
      const tip=el('span',{class:'wf-ground-tip',role:'status'});
      const mark=button('⌖',()=>{
        if(mark.disabled)return;
        p.grainMarked=true;app.save();actions.play('found');
        ground.set(p.groundSplit,false);actions.mark();
      },'wf-grain-mark');
      mark.setAttribute('aria-label','알갱이 위치 기록');
      const [x,y,w,h]=views[0].crop;
      const markerX=100*(stage.groundPoint[0]-x)/w;
      mark.style.left=markerX+'%';mark.style.top=(100*(stage.groundPoint[1]-y)/h)+'%';
      photo.append(mark);
      controls.append(el('label',{},el('span',{},'두 기록 포개기'),slider),tip);
      // 독립 수첩은 광야를 아직 열지 않아도 쓸 수 있다. 두 진도는 따로 두고 무늬만 전달한다.
      BO.morningDew.mount(controls,actions.dewBook||p,()=>{
        app.save();actions.play('found');
      });
      ground={controls,photo,set(percent,feedback){
        const i=percent>=markerX?1:0;
        p.groundSplit=percent;slider.value=String(percent);
        slider.setAttribute('aria-valuetext','이슬이 걷힌 기록 '+percent+'%');
        drawCrop(views[0]);
        const g=picture.getContext('2d');
        if(g&&percent>0){
          const cut=picture.width*percent/100;
          g.drawImage(frame(true),x,y,w*percent/100,h,0,0,cut,picture.height);
          if(percent<100){g.fillStyle='#ffe292';g.fillRect(cut-1,0,2,picture.height);}
        }
        mark.hidden=!i;
        mark.disabled=p.grainMarked===true;
        // 아이 흉내 28판 (12-17): 8~10세 관찰경(.wf-young)은 지금 할 일 하나만 금빛이다 (wilderness.css).
        // 비교선을 밀기 전에는 비교선, 알갱이가 드러나면 동그라미. 표식을 남기면 금빛을 거둔다.
        box.dataset.grain=p.grainMarked===true?'done':i?'mark':'slide';
        tip.textContent=p.grainMarked?'알갱이 위치를 수첩에 표시했어요.':
          i?'알갱이가 보이면 동그라미에 표식을 남겨 보세요.':'비교선을 오른쪽으로 밀어 같은 자리의 땅을 살펴보세요.';
        describe(i,feedback);
      }};
      slider.addEventListener('input',()=>{
        const percent=Number(slider.value);
        ground.set(percent,(percent>=markerX)!==(p.inspection===1));
      });
      box.append(title,photo,controls);
    }else box.append(title,picture);
    box.append(el('div',{class:'wf-view-tabs',role:'group','aria-label':'관찰 시점'},tabs),notes,verse);
    select(index,feedback,resume);
    return verse;
  }
  // tour: 후반 원정에서 들어온 길. 수르 광야를 어떻게 걸었는지(tour.effort)에 따라 마라에서 세 친구가 쉬는 자리와 걷는 거리가 달라진다.
  // 달라지는 것은 세 친구의 걸음뿐이다. 물이 달게 된 일과 만나, 반석의 물은 본문대로 기록한다.
  const waterCards={marah:'water',elim:'water',manna:'food',sabbath:'food',rock:'water'};
  function open(leave,trail,showShelf,mountain=false,entry,tour=null){
    const s=load(),sound=BO.wildFeel.audio();
    if(!mountain&&app.state.exodusTrail?.mannaNotes?.dewStripe===true)s.dewStripe=true;
    const start=mountain?firstMountain:0, end=mountain?stages.length-1:firstMountain-1;
    const bookmark=mountain?'mountainIndex':'desertIndex';
    s.index=entry?stageIds.indexOf(entry):s[bookmark];
    let music,dialog,timer,startTime=null,elapsed=0,hint=0,closed=false,ui,stage,p;
    // 고침 77: 11세 이상이 기준 눈금과 다른 눈금으로 '장비 고정'을 누르면 밀대에 테를 두른다. 밀대를 움직이면 거둔다. 저장하지 않는다.
    let dialMissed=false,shownHint=0,litShown=null;
    // 고침 78: 11세 이상이 이미 선 자리의 표시를 눌러 할 일을 못 찾았음을 보이면, 다음 걸음까지 창 속 할 일에 테를 두른다. 저장하지 않는다.
    let taskMissed=false;
    const muted=()=>music?music.button.dataset.muted==='true':window.OnyouCampaign?.sound()===false;
    const play=key=>{if(s.sound&&!muted()&&!document.hidden)sound.play(key,stage.id);};
    function soundChanged(event){if(!event.detail)sound.stop();}
    function pause(){
      clearTimeout(timer);
      if(startTime!==null)elapsed+=performance.now()-startTime;
      startTime=null;
    }
    function schedule(){
      pause();
      if(closed||dialog||document.hidden||p.phase===3)return;
      const levels=hintModes[s.mode].seconds;
      if(hint>=levels.length)return;
      startTime=performance.now();
      timer=setTimeout(()=>{pause();hint++;showHint();schedule();},Math.max(0,levels[hint]*1000-elapsed));
    }
    function resetHints(){pause();elapsed=0;hint=0;taskMissed=false;litShown=null;}
    function visibility(){
      if(document.hidden){pause();sound.stop();}else schedule();
    }
    function pageHide(){pause();sound.stop();}
    function route(fn){closed=true;pause();sound.stop();music?.close();window.removeEventListener('onyou-soundchange',soundChanged);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pageHide);window.removeEventListener('blur',pageHide);window.removeEventListener('focus',schedule);fn();}
    function sinai(){return stage.id==='sinai';}
    // 2차-06: 8~10세 판은 한 친구의 역할 하나만 직접 한다. 첫 판은 최온, 다시 할 때는 고른 친구. 나이를 고르지 않은 미리보기·직접 주소는 예전 판 그대로다.
    function young(){return s.mode===0&&!!app.state.tier&&!mountain;}
    function role(){return inRange(p.role,0,2)?p.role:0;}
    // 손질-02: 8~10세 판에서는 온우의 할 일(이름표 고르기)대로 부른다. 반석의 8~10세 판은 세 친구 모두 할 일대로 부른다 (대표 2026-12-12). 11~19세는 예전 이름 그대로다.
    function label(i){
      if(young()&&rock())return rockYoungLabels[i];
      return i===2&&young()?'이름표 고르기':labels[i];
    }
    // 직접 하지 않은 친구의 일을 대신 채운다. 걸음은 걸은 것으로 센다 (원정의 '마라에서 걸은 칸').
    function fill(phase){
      if(rock()){[()=>{p.campSpot=0;},()=>{p.bearing=11;},()=>{p.mapped=3;}][phase]();return;}
      if(phase===0){if(stage.groundPoint)p.grainMarked=true;}
      else if(phase===1)p.dial=stage.aim;
      else{
        const to=stage.spots[1];
        if(tour)p.steps=(p.steps||0)+Math.abs(to-p.pos);
        p.pos=to;
        if(stage.frames){p.observed=3;p.mapped=2;}else p.mapped=stage.trail.length;
      }
    }
    function skipToRole(){
      if(!young()||p.phase>=3)return;
      while(p.phase<role()){fill(p.phase);p.phase++;}
      if(stage.beats&&!calf())p.beat=(stage.beatSteps||[0,2,4,stage.beats.length-1])[p.phase];
      s.actor=p.phase;
    }
    const relayLines=()=>rock()?['빈 항아리를 사진에 담았어요','반석에서 나는 물소리를 녹음했어요','흐르는 물길을 따라 수첩에 그렸어요']:
      ['접사 렌즈로 살펴봤어요','눈금을 「'+stage.units[stage.aim]+'」에 맞췄어요','「'+stage.choices[stage.match]+'」 이름표를 골랐어요'];
    // 어린 연령은 맡은 한 가지 일만 직접 한다. 내 관찰과 뒤를 맡은 친구의 응답을 구분한다.
    function exchange(){
      const me=role(),mate=(me+1)%3;
      const entries={
        marah:[['백성','나무'],['물결을 봐!', '나무를 찾았어!', '파문이 보여!']],
        elim:[['샘','장막'],['나뭇잎이 보여!', '샘을 찾았어!', '그늘이 보여!']],
        sabbath:[['여섯째','일곱째'],['두 몫이야!', '장막이 보여!', '쉬는 날이야!']],
        rock:[['항아리','물길'],['물소리가 들려!', '물길을 그렸어!', '물길이 이어졌어!']]
      };
      const entry=entries[stage.id];if(!entry)return null;
      const [labels,answers]=entry;
      const split=me===0&&inRange(p.closeup,0,100)?p.closeup:50;
      const focus=split<34?0:split>66?1:-1;
      const item=rock()?['항아리 사진','물소리 녹음','물길 그림'][me]:
        me===0?(focus<0?'두 사진':labels[focus]+' 사진'):me===1?stage.units[stage.aim]+' 눈금':stage.choices[stage.match];
      const answer=stage.frames&&me===0&&focus===1?'쉬는 날이야!':answers[me];
      return {mate,labels,split,item,answer};
    }
    function relay(){
      const lines=relayLines(),pair=exchange();
      return el('ol',{class:'wf-relay','aria-label':'세 친구의 기록'},crew.map((a,i)=>{
        const mine=i===role(),reply=pair&&i===pair.mate;
        const content=reply?pair.answer:mine&&pair?pair.item:label(i);
        return el('li',{class:mine?'wf-relay-mine':reply?'wf-answer':'',title:lines[i]},
          pair?BO.wildFeel.portrait(a.id,reply?'smile':'neutral'):null,el('b',{},a.name),el('span',{},content));
      }));
    }
    function readRelay(){
      const pair=exchange();
      const lines=relayLines().map((t,i)=>crew[i].name+', '+t+'.').join(' ');
      return readAloud(stage.card+' 관찰 카드. '+stage.notes[0]+' '+lines+
        (pair?' 내가 맡은 기록은 '+pair.item+'. '+crew[pair.mate].name+'의 대답. '+pair.answer:''));
    }
    // 접사로 같은 자리의 두 기록을 나란히 본다. 눈금으로 어느 쪽을 크게 남길지 고른다.
    function compareNear(complete){
      const pair=exchange();if(!pair||rock()||!complete&&p.phase!==0)return;
      const views=stage.frames?stage.photoCrops.map((crop,i)=>({crop,later:!!i})):
        [stage.observations[stage.id==='marah'?1:0],stage.observations[2]];
      const row=el('div',{class:'wf-near-pair'});
      const photos=views.map(({crop,later},i)=>{
        const source=el('canvas',{}),picture=el('canvas',{width:440,height:252,role:'img',
          'aria-label':stage.evidence[i][0]+' · '+(stage.frames?stage.trail[i][0]:views[i].label)});
        paint(source,later);
        const k=source.width/800;
        picture.getContext('2d').drawImage(source,...crop.map(v=>v*k),0,0,440,252);
        const photo=el('figure',{},picture,el('figcaption',{},pair.labels[i]));
        row.append(photo);return photo;
      });
      const root=el('div',{class:'wf-near'+(complete?' wf-near-done':'')},row);
      const pick=el('input',{type:'range',min:0,max:100,step:5,value:pair.split,'aria-label':'크게 볼 사진 고르기'});
      function show(){
        const n=Number(pick.value),focus=n<34?0:n>66?1:-1;
        row.style.gridTemplateColumns=(66-n*.32)+'fr '+(34+n*.32)+'fr';
        photos.forEach((f,i)=>f.classList.toggle('wf-focused',focus===i));
        pick.setAttribute('aria-valuetext',focus<0?'나란히':stage.evidence[focus][0]);
        if(!complete){
          const view=stage.evidence[focus===1?1:0];
          ui.evidence.textContent=view[0]+' · 출 '+view[1];
          ui.closeupVerse=view[1];
        }
      }
      if(!complete){
        ui.closeup=root;
        root.addEventListener('click',e=>e.stopPropagation());
        root.addEventListener('keydown',e=>e.stopPropagation());
        pick.addEventListener('input',()=>{p.closeup=Number(pick.value);show();});
        pick.addEventListener('change',()=>{app.save();play('tap');});
        const water=stage.id==='marah'||stage.id==='elim';
        if(water)BO.waterStudy.linkPhotos(row,pick);
        root.append(el('label',{},water?'짚거나 밀기':'밀어서 확대',pick));
      }
      ui.field.append(root);show();
    }
    function readAloud(text){
      const st=el('p',{class:'wf-read-status',role:'status',hidden:true});
      return el('div',{class:'wf-read'},app.readButton(text,st,null,()=>
        !s.sound||muted()?'소리가 꺼져 있어요. 이 화면의 설정에서 켜고 다시 눌러 보세요.':''),st);
    }
    function picker(){
      return el('section',{class:'wf-pick','aria-label':'역할 고르기'},el('strong',{},'이번에는 누구 역할을 할까?'),
        el('div',{class:'wf-row'},crew.map((a,i)=>button(a.name+' · '+label(i),()=>{
          delete p.pick;p.role=i;resetHints();app.save();play('talk');draw(true);
        },'wf-role'))),
        readAloud('이번에는 누구 역할을 할까? '+crew.map((a,i)=>a.name+', '+label(i)+'.').join(' ')));
    }
    function replayYoung(){
      s.stops[s.index]=freshStop();
      Object.assign(s.stops[s.index],{pick:true,role:(role()+1)%3});
      if(stage.beats)s.stops[s.index].beat=0;
      if(stage.frames)Object.assign(s.stops[s.index],{frame:0,observed:0});
      resetHints();draw(true);app.save();
    }
    function calf(){return stage.id==='calf';}
    // 반석의 화면(르비딤 현장)은 다른 파일이 그린다. 8~10세에는 할 일 하나와 읽어 주기만 남기고 접는다.
    function trimRock(root,complete){
      const keep=complete?['말씀 인장 · 출 '+stage.seal,compareLabel(),'시내산 본편으로','이 장소 다시 답사']:
        ['기록하고 휴 부르기','녹음하고 온우 부르기','물길을 수첩에 보관'];
      root.querySelectorAll('button').forEach(b=>{
        if(b.classList.contains('rp-pin'))return;
        if(!keep.includes(b.textContent))b.hidden=true;
        if(b.textContent==='이 장소 다시 답사')b.textContent='다른 친구로 다시 하기';
      });
      root.querySelectorAll('.sf-scripture,.rp-views,.sf-saved,.rp-aside').forEach(n=>{n.hidden=true;});
      const direction=root.querySelector('.sf-direction'),desk=root.querySelector('.sf-desk .sf-panel');
      if(complete){
        root.querySelector('.sf-desk strong')?.after(relay());
        root.querySelectorAll('.sf-credit,.sf-task-title').forEach(n=>{n.hidden=true;});
        root.classList.add('wf-done');
        desk.append(readRelay(),stopList());
      }else{
        const say=direction?.textContent||'';
        if(direction&&p.phase!==1)direction.hidden=true;
        desk.append(readAloud(crew[p.phase].name+' 차례예요. '+say+' '+bible.verses['17:'+(p.phase===0?1:6)]));
      }
    }
    function rock(){return stage.id==='rock';}
    function laterView(){
      if(p.phase===3)return !p.reviewEarly;
      if(stage.frames)return p.frame===1;
      return p.phase>=(stage.groundPoint?1:2);
    }
    function paint(canvas,later){
      BO.drawWilderness(canvas,stage.id,later);
    }
    function updateScore(){
      if(!music)return;
      if(rock()||calf()){
        music.setPaused(!s.sound||Boolean(dialog?.querySelector('.wf-edition')));
        music.setCue(calf()?BO.calfField.view(p).music:(p.phase===0||p.reviewEarly?'wild-rock-dry':'wild-rock-flow'),.12);
        music.button.disabled=!s.sound;
        return;
      }
      if(stage.frames||sinai()){
        const mountainCue=laterView()&&!p.backLook?'wild-sinai-witness':'wild-tents';
        music.setPaused(!s.sound||Boolean(dialog?.querySelector('.wf-edition, .sf-silent-story')));
        music.setCue(stage.frames?'wild-sabbath-'+(laterView()?'rest':'sixth'):mountainCue);
        music.button.disabled=!s.sound;
        return;
      }
      if(!stage.observations)return;
      let stopView=Math.min(p.phase,2);
      if(stage.groundPoint){
        if(p.phase===2)stopView=Math.min(1+p.mapped,3);
        if(p.phase===3)stopView=3;
      }else if(p.phase===0&&p.pos===stage.spots[0])stopView=1;
      if(p.phase===3&&p.reviewEarly)stopView=0;
      const index=inRange(p.inspection,0,stage.observations.length-1)?p.inspection:stopView;
      music.setPaused(!s.sound||Boolean(dialog?.querySelector('.wf-edition')));
      const cue=stage.observations[index].music;
      music.setCue('wild-'+cue,cue==='manna-grain'?.065:.42);
      music.button.disabled=!s.sound;
      music.button.title=s.sound?'':'탐사 설정에서 소리 켜기';
    }
    function openDialog(title,fill,afterClose){
      pause();sound.stop();
      const trigger=document.activeElement;
      const d=el('dialog',{class:'wf-dialog','aria-labelledby':'wf-dialog-title'});
      const box=el('div',{class:'wf-dialog-body'}), h=el('h2',{id:'wf-dialog-title',tabindex:'-1'},title);
      d.append(el('header',{},h,button('닫기',()=>d.close())),box);
      fill(box);dialog=d;ui.screen.append(d);d.showModal();h.focus();updateScore();
      d.addEventListener('close',()=>{d.remove();dialog=null;if(trigger?.isConnected)trigger.focus({preventScroll:true});afterClose?.();updateScore();schedule();},{once:true});
      return box;
    }
    function scrollText(i,seal){
      const st=stages[i];
      const body=openDialog('말씀 두루마리',box=>{
        box.append(el('p',{class:'wf-edition'},bible.edition+' · 출애굽기 '+st.range));
        for(const ref of refs(st)){
          box.append(el('p',{class:'wf-verse',tabindex:'-1','data-verse':ref},el('b',{},ref),el('span',{},bible.verses[ref])));
        }
      });
      if(seal)body.querySelector('[data-verse="'+(seal===true?st.seal:seal)+'"]').focus();
    }
    function inspectVerse(index){
      p.inspection=index;p.readInspection=true;app.save();
      scrollText(s.index,stage.observations[index].verse.split('–')[0]);
      dialog.addEventListener('close',()=>{
        delete p.readInspection;
        inspect(index,false);
      },{once:true});
    }
    function inspect(index,feedback=true){
      let openVerse=false,finishClue=false;
      const body=openDialog('탐험대 관찰경',box=>{
        mountObservations(box,stage,p,s.mode,index,feedback,{
          play,view:updateScore,dewBook:s,
          read(){openVerse=true;dialog.close();},
          mark(){
            finishClue=p.phase===0&&s.actor===0&&p.pos===target();
            if(finishClue)dialog.close();
          }
        });
      },()=>{
        const last=p.inspection;
        if(openVerse)inspectVerse(last);
        else{
          delete p.inspection;app.save();
          if(finishClue)advance();
        }
      });
      body.closest('dialog').classList.add('wf-optics');
      if(young())body.closest('dialog').classList.add('wf-young');
      // 고침 109 (아이 흉내 148판, 12-19): 가로 화면(높이 390 이하)에서는 창이 낮아 만나 들판의 할 일인
      // '두 기록 포개기' 비교선이 창 아래에 반쯤 가려진다 (844×340에서 44px 가운데 19px만 보임).
      // 비교선이나 드러난 알갱이 동그라미가 지금 할 일이면 창만 조금 굴려 창 안에 보이게 한다. 세로 화면은 이미 보여 그대로다.
      const grain=body.dataset.grain;
      if(grain==='slide'||grain==='mark'){
        const d=body.closest('dialog'),aim=body.querySelector(grain==='slide'?'.wf-ground-tools input':'.wf-grain-mark');
        const top=d.querySelector('header').getBoundingClientRect().bottom,r=aim.getBoundingClientRect(),bottom=d.getBoundingClientRect().bottom;
        if(r.bottom>bottom)d.scrollTop+=Math.min(r.bottom-bottom+8,r.top-top-4);
      }
    }
    function baseCount(){
      const past=['EX-00','EX-01','EX-09'].filter(id=>app.state.done[id]).length+
        Number(!!app.state.palace?.finished)+Number(!!app.passover.completed())+Number(!!app.state.redSea?.finished);
      s.baseCount=Math.max(s.baseCount,past+s.earned.filter(Boolean).length);
      return s.baseCount;
    }
    function shelf(){
      const count=baseCount();app.save();
      openDialog('타임머신 관측대',box=>{
        const restored=restoration.filter(part=>count>=part.count).length;
        const cabinet=el('div',{class:'wf-cabinet'},app.pic('timemachine','','타임머신'));
        const switches=el('ol',{'aria-label':'아지트 복구 상태'});
        for(const part of restoration){
          const on=count>=part.count;
          switches.append(el('li',{class:on?'wf-lit':''},part.name,el('small',{},on?'가동 중':part.count+'곳 답사')));
        }
        cabinet.append(switches);
        box.append(el('h3',{},'아지트 복구 '+restored+' / 4'),cabinet);
        stages.forEach((st,i)=>{
          const slot=el('section',{class:'wf-slot'});
          if(s.earned[i]){
            slot.classList.add('wf-filled','wf-slot-'+st.id);
            slot.append(el('i',{'aria-hidden':'true'},st.glyph),el('b',{},st.pin),el('p',{},st.card+' 관찰 카드'),el('p',{},st.notes[s.mode]),button('말씀 인장 · 출 '+st.seal,()=>{
              const d=dialog;d.addEventListener('close',()=>scrollText(i,true),{once:true});d.close();
            }));
          }else slot.append(el('span',{},st.title+' · 빈 자리'));
          box.append(slot);
        });
      });
    }
    function showHint(){
      if(!ui||p.phase===3)return;
      if(ui.camp){ui.camp.hint(hint);return;}
      const a=crew[p.phase];
      // 맡은 친구의 대사는 이미 보인다. 같은 대사를 한 번 더 붙이면 손 아래의 눈금이 밀린다.
      ui.aside.textContent=hint&&s.actor!==p.phase?a.name+' · '+a.lines[s.mode]:'';
      // 고침 77 (12-18, 아이 흉내 88판): 11세 이상이 제자리에서 맡은 친구를 불러 장비 창이 열린 뒤에는,
      // 2단계 금빛과 3단계 테가 이미 누른 친구 단추와 이미 선 자리 표시 대신 창 속 할 일을 가리킨다
      // (최온은 '접사 렌즈로 살펴보기', 휴는 밀대 → 기준 눈금에 맞으면 '장비 고정', 온우는 찾을 표시 → 이름표).
      // 장비 창이 닫혀 있을 때와 8~10세는 전과 같다.
      const working=!young()&&!ui.panel.hidden,task=working?panelTask():null;
      // 고침 80 (12-18, 아이 흉내 93판): 11세 이상이 맡은 친구를 이미 불렀는데 자리에서 떨어져 있으면, 2단계 금빛은 이미 누른 친구 단추 대신
      // 자리 쪽 방향 단추 하나에 둔다 (전에는 누른 친구 단추에 금빛이 남아 봇이 그 단추만 거듭 눌렀다). 3단계 테는 전처럼 자리 표시에 (누르면 그 자리로 걷는다).
      // 맡은 친구가 아직 아니면 금빛은 전처럼 부를 친구 단추. 이미 선 자리의 표시는 눌러도 아무 일이 없으므로 그 자리에 선 동안은 테를 두르지 않는다.
      // 8~10세와 마라 그늘막에서 쉬어 가야 하는 동안은 전과 같다.
      const away=!young()&&!resting()&&s.actor===p.phase&&p.pos!==target(),way=away?(p.pos<target()?ui.right:ui.left):null;
      ui.roles.forEach((b,i)=>b.classList.toggle('wf-glow',hint>=2&&i===p.phase&&!working&&!away));
      for(const b of [ui.left,ui.right])if(b)b.classList.toggle('wf-glow',hint>=2&&b===way);
      ui.pin.classList.toggle('wf-ring',hint>=3&&!ui.pin.hidden&&!working&&(young()||resting()||p.pos!==target()));
      ui.landmarks.forEach((b,k)=>b.classList.toggle('wf-ring',hint>=3&&k===p.mapped&&!b.hidden));
      if(ui.frames&&p.phase===2){
        const need=stage.trail.findIndex((_,i)=>!(p.observed&(1<<i)));
        // 고침 83 (12-18, 아이 흉내 92·94·95·96판): 11세 이상, 온우가 언덕에서 장비 창을 연 뒤 찍을 날이 지금 보는 날과 다르면
        // 그 날의 관찰창 단추에 2단계 금빛을 둔다 (전에는 3단계 테뿐이라 11~13세는 45초 동안 아무 표시가 없었다). 이미 찍은 날의 표시를
        // 누르면 곧바로 그 단추에 테를 두른다. 네 판 모두 여섯째 날 사진을 첫째 일 때 찍어 두어, 셋째 일에는 '일곱째 날'만 남았는데
        // 봇은 온우를 부른 뒤 장면 안내·말씀 단추·걷기 사이를 59~91초 맴돌았다. 8~10세는 전과 같다.
        const other=working&&need>=0&&need!==p.frame;
        ui.frames.forEach((b,i)=>{
          b.classList.toggle('wf-ring',(hint>=3||taskMissed&&other)&&i===need&&i!==p.frame);
          b.classList.toggle('wf-glow',hint>=2&&other&&i===need);
        });
        ui.landmarks.forEach((b,i)=>b.classList.toggle('wf-ring',hint>=3&&i===need&&!b.hidden));
      }
      if(ui.primary)ui.primary.classList.toggle('wf-ring',(hint>=3||taskMissed&&working)&&(working?task===ui.primary:ui.pin.hidden));
      for(const b of [ui.primary,ui.adjust,ui.tags])if(b)b.classList.toggle('wf-glow',hint>=2&&b===task);
      for(const b of [ui.adjust,ui.tags])if(b)b.classList.toggle('wf-ring',b===task&&(hint>=3||taskMissed||(b===ui.adjust&&dialMissed)));
      // 새로 3단계가 된 그때 할 일이 화면 밖에 있으면 보이게 올린다.
      if(task&&hint>=3&&shownHint<3)reveal(task);
      // 고침 93 (12-18, 아이 흉내 119판 11~13세 375×667 · 121판 14~19세 360×740): 그림 위 진한 장면 이름표를 누르면 장면 안내가 보이게 내려가,
      // 작은 화면에서는 방향 단추·부를 친구 단추가 스크롤 상자 위(위 띠 아래)로 가려진다. 11~13세는 30초 뒤 2단계 금빛이 그 가려진 단추에만 켜졌고,
      // 14~19세는 자동 도움이 25초 혼잣말 하나뿐이라 보이는 변화가 없었다. 두 봇 모두 친구 단추·말씀 단추·'앞 대목/뒤 대목' 사이를 맴돌다 원정 화면으로 나갔다.
      // 그래서 나이마다 가장 센 자동 도움(11~13세는 2단계, 14~19세는 1단계)이 뜰 때, 지금 할 일 단추(자리에서 떨어져 있으면 자리 쪽 방향 단추,
      // 아니면 부를 친구 단추 — 2단계 금빛이 켜지는 바로 그 단추)가 상자 밖이면 한 번 보이게 올린다. 이미 보이면 움직이지 않고, 색과 글은 그대로다.
      // 그림 표시를 눌러 걷는 8~10세 화면은 전과 같다.
      // 고침 94부터 장면 이름표는 할 일 단추를 상자 안에 남긴다. 그래도 손으로 장면 안내까지 내리거나, 찍을 날 단추처럼 장면 안내에서
      // 멀리 떨어진 할 일은 가려질 수 있어 이 올림을 그대로 둔다.
      // 고침 94: 장비 창이 열린 동안에도 같은 때 창 속 할 일(2단계 금빛이 켜지는 단추)을 올린다. 전에는 3단계(11~13세 45초)에만 올렸고,
      // 자동 도움이 1단계뿐인 14~19세는 가려진 밀대가 끝내 올라오지 않았다 (124판).
      if(!young()){
        const need=hint>=Math.min(2,hintModes[s.mode].seconds.length)?nowTask():null;
        if(need&&need!==litShown){litShown=need;reveal(need);}
      }
      shownHint=hint;
      ui.thought.hidden=!hint;
      ui.thought.textContent=a.name+' · '+['여길 볼까?','눈금을 보자!','기록을 펴 볼까?'][p.phase];
      ui.thought.style.left=x(crewPlace(p.phase));
    }
    // 고침 77: 장비 창 속 지금 할 일. 온우가 풍경에서 표시를 찾는 동안은 찾을 표시의 테(3단계)를 그대로 쓴다.
    function panelTask(){
      if(p.phase===0)return ui.primary||null;
      if(p.phase===1)return p.dial===stage.aim?ui.primary:ui.adjust||null;
      return ui.tags&&!ui.tags.hidden?ui.tags:null;
    }
    // 고침 93·94: 위 띠 아래 스크롤 상자(.wf-scroll)에서 가려진 부분까지 본다. 위 띠에 가린 단추는 화면 안이어도 보이지 않으므로,
    // 전처럼 화면(0~화면 높이)만 보면 위 띠 밑에 걸친 단추를 보인다고 여겨 올리지 않았다 (고침 77~83의 올림도 같은 틈이 있었다).
    function reveal(node){
      if(!node||node.hidden||!node.isConnected)return;
      const r=node.getBoundingClientRect(),box=node.closest('.wf-scroll')?.getBoundingClientRect()||{top:0,bottom:innerHeight};
      if(r.top<box.top||r.bottom>box.bottom)node.scrollIntoView({block:'nearest'});
    }
    // 고침 114 (12-19, 아이 흉내 148판 다섯째 8~10세 844×340 원정 광야): 8~10세가 그림의 표시를 눌러 자리에 닿은 그때의 할 일 단추.
    // 가로 화면에서는 그림 아래나 옆 칸 아래에 있어 화면 밖이었다 (844×340에서 '물가의 좁은 홈'을 누른 뒤 '접사 렌즈로 살펴보기'가
    // 432~476px, 보이는 칸 아래 끝 340px). 봇은 보이는 단추가 위 메뉴뿐이라 원정 화면으로 나갔다가 다시 들어와도 같은 화면이었다.
    // 그늘막에 닿았으면 '그늘막에서 쉬어 가기', 맡은 친구의 자리이면 장비 창의 단추 ('접사 렌즈로 살펴보기'·'장비 고정'),
    // 온우는 그림 속 찾을 표시, 다 찾았으면 이름표. 11세 이상과 아직 걷는 중이면 없다 (전과 같다).
    function youngTask(){
      if(!ui||!ui.panel||!young()||p.phase===3)return null;
      if(resting())return p.pos===0&&ui.rest&&!ui.rest.hidden?ui.rest:null;
      if(p.pos!==target()||ui.panel.hidden)return null;
      if(p.phase===2)return ui.landmarks.find(b=>!b.hidden)||(ui.tags&&!ui.tags.hidden?ui.tags:null);
      return ui.primary||null;
    }
    // 고침 94: 지금 할 일 단추 — 11세 이상 화면에서 2단계 금빛이 켜지는 바로 그 단추. 장비 창이 열렸으면 창 속 할 일(고침 77;
    // 안식일 셋째 일에 찍을 날이 지금 보는 날과 다르면 그 날의 관찰창 단추, 고침 83), 맡은 친구를 불렀는데 자리에서 떨어져 있으면
    // 자리 쪽 방향 단추(고침 80), 아니면 부를 친구 단추. 그림 표시를 눌러 걷는 8~10세 화면과 다 마친 뒤에는 없다.
    function nowTask(){
      if(!ui||!ui.panel||!ui.roles||young()||p.phase===3)return null;
      if(!ui.panel.hidden){
        if(ui.frames&&p.phase===2){
          const need=stage.trail.findIndex((_,i)=>!(p.observed&(1<<i)));
          if(need>=0&&need!==p.frame)return ui.frames[need];
        }
        return panelTask();
      }
      if(!resting()&&s.actor===p.phase&&p.pos!==target())return p.pos<target()?ui.right:ui.left;
      return ui.roles[p.phase];
    }
    // 고침 94 (12-18, 아이 흉내 123판 11~13세 375×667 · 124판 14~19세 360×740, 고침 93 판): 그림 위 진한 장면 이름표를 누르면
    // 장면 안내가 화면 가운데로 내려와, 작은 화면에서는 지금 할 일 단추(방향·부를 친구·장비 창의 밀대)가 위 띠 밑으로 밀려났다.
    // 123판은 고침 93의 금빛을 따라 첫째 일을 마친 뒤 이름표를 다시 눌러 같은 맴돌기에 빠졌고, 124판은 가려진 밀대를 끌지 못했다('못 맞춤').
    // 그래서 이름표를 눌러 장면 안내로 내려갈 때, 지금 할 일 단추가 상자 위로 밀려나면 그 단추가 상자 위 끝에 남을 만큼만 덜 내려간다.
    // 장면 안내는 그 아래에 보인다. 그렇게 하면 장면 안내의 머리와 두어 줄(120px)도 상자에 남지 않는 화면(가로로 눕힌 작은 휴대폰)은 전처럼 장면 안내를 보인다.
    // 126판 (14~19세 360×740, 고침 94 첫 판)은 부를 친구 단추만 남긴 화면에서 온우를 불렀는데, 바로 다음 할 일인 방향 단추가 그 위 줄이라
    // 위 띠 밑에 가려졌다 ('먼저 두 날을 보는 언덕에 가 보세요.'). 그래서 할 일이 방향·부를 친구 단추이면 두 줄(방향 줄부터)을 함께 남긴다.
    // 두 줄을 남기면 장면 안내가 120px도 안 남는 화면은 할 일 단추 한 줄만 남긴다.
    function readFrame(){
      if(ui.library)ui.library.open=true;
      ui.record.focus();
      const need=nowTask(),box=ui.record.closest('.wf-scroll');
      if(!need||!box||need.hidden||!need.isConnected)return;
      const rows=need===ui.left||need===ui.right||ui.roles.includes(need)?[ui.right.parentElement,need]:[need];
      for(const keep of rows){
        const b=box.getBoundingClientRect(),gap=b.top-keep.getBoundingClientRect().top;
        if(gap<=0)return;
        if(b.bottom-(ui.record.getBoundingClientRect().top+gap)<120)continue;
        box.scrollTop-=gap;return;
      }
    }
    // 볕길로 곧장 와서 물이 바닥난 세 친구는 마라에서 먼저 진영 끝 그늘막에 들러 쉰다.
    function resting(){return !!(tour&&tour.effort&&tour.effort.tired&&stage.id==='marah'&&p.phase===0&&!p.rested);}
    // 고침 126 (12-20, 아이 흉내 228판 14~19세 280×520 원정 광야): 그늘막에 닿아 '그늘막에서 쉬어 가기'가 지금 할 일인가.
    // 그 단추는 그림·관찰경·지친 이야기 글 아래라 좁은 세로 화면에서는 닿은 그때 보이는 칸 아래 밖이었다 (280×520에서 522~566px, 칸 88~520px).
    // 228판은 '그늘막' 표시를 네 번 눌렀지만 (89.8~94.4초) 이미 선 자리라 아무 일이 없었고, 원정 화면으로 나갔다 들어와도 맨 위에서 열려 같았다.
    // 그래서 닿은 그때, 표시나 친구를 다시 누른 그때, 다시 그린 화면에서 이 단추를 보이게 올린다 (8~10세는 고침 114가 이미 올린다).
    // 금빛과 테는 고침 80대로 둔다 (쉬어 가야 하는 동안 금빛은 최온 단추, 테는 그늘막 표시). 글은 그대로다.
    function restNow(){return resting()&&p.pos===0&&!!ui.rest&&!ui.rest.hidden;}
    function target(){return resting()?0:stage.spots[p.phase===2?1:0];}
    function spotName(){return resting()?'그늘막':stage.marks[p.phase===2?1:0];}
    function x(pos){return (8+pos*10.5)+'%';}
    // 다른 두 친구도 같은 탐사로 위에 남아, 호출할 때 선두와 자리를 바꾼다.
    function crewPlace(actor){
      if(actor===s.actor)return p.pos;
      const which=crew.filter((_,i)=>i!==s.actor).indexOf(crew[actor]);
      if(resting())return which*.7;
      // 그늘을 기다려 기운이 남은 세 친구는 마라에서 물가 가까이에 먼저 자리를 잡는다.
      if(tour&&tour.effort&&!tour.effort.tired&&stage.id==='marah'&&p.phase===0)return stage.spots[0]+(which+1)*.68;
      const dir=p.pos<2?1:-1;
      return p.pos+dir*(which+1)*.68;
    }
    function placeCrew(){
      ui.friends.forEach((node,i)=>{
        node.hidden=i===s.actor;
        node.style.left=x(crewPlace(i));
      });
      if(ui.thought)ui.thought.style.left=x(crewPlace(p.phase));
    }
    function walk(pos){
      if(p.phase===3||p.pos===pos)return;
      if(tour)p.steps=(p.steps||0)+Math.abs(pos-p.pos);
      p.pos=pos;app.save();updateScore();
      const surface=surfaces[(pos+s.index)%4];
      play(surface[1]);
      ui.sprite.classList.remove('wf-walk');void ui.sprite.offsetWidth;ui.sprite.classList.add('wf-walk');
      ui.status.textContent=surface[0]+' · '+(p.pos===target()?spotName()+'에 도착했어요.':'한 걸음 옮겼어요.');
      callNext();
      position();
      // 고침 114: 8~10세가 표시를 눌러 자리에 닿은 그때 할 일 단추가 화면 밖이면 보이게 올린다 (누름이 끝난 click 안이라 다음 누름이 옮겨 가지 않는다).
      if(young()&&p.pos===target())reveal(youngTask());
      // 고침 126: 11세 이상도 그늘막에 닿은 그때 '그늘막에서 쉬어 가기'를 보이게 올린다.
      else if(restNow())reveal(ui.rest);
    }
    function saveDayPhoto(){
      const i=p.frame;
      if(p.observed&(1<<i))return;
      p.observed|=1<<i;p.mapped++;app.save();play('found');resetHints();position();schedule();
      ui.status.textContent=young()?'사진을 수첩에 붙였어요.':stage.frames[i]+'의 '+stage.trail[i][0]+' 사진을 수첩에 붙였어요.';
      if(p.phase===2&&p.mapped===2&&!ui.panel.hidden)ui.tags.querySelector('button').focus();
    }
    function dayPhotos(complete=false){
      const album=el('div',{class:'wf-album','aria-label':'두 날의 사진 수첩'});
      const shutter=button('',saveDayPhoto,'wf-primary');
      let displayed=-1;
      ui.updatePhotos=()=>{
        shutter.disabled=!!(p.observed&(1<<p.frame));
        shutter.textContent=shutter.disabled?'수첩에 담은 사진':'사진 찍기 · '+stage.trail[p.frame][0];
        if(displayed===p.observed)return;
        displayed=p.observed;album.replaceChildren();
        for(const [i,crop] of stage.photoCrops.entries()){
          if(!(p.observed&(1<<i)))continue;
          const source=el('canvas',{}),thumb=el('canvas',{width:224,height:123,role:'img','aria-label':stage.trail[i][0]});
          paint(source,i===1);
          thumb.getContext('2d').drawImage(source,...crop,0,0,224,123);
          album.append(el('figure',{},thumb,el('figcaption',{},stage.frames[i]+' · '+stage.trail[i][0],
            young()?null:button('출 '+stage.evidence[i][1],()=>scrollText(s.index,stage.evidence[i][1])))));
        }
        album.hidden=!album.childElementCount;
      };
      ui.updatePhotos();
      return el('div',{class:'wf-photo-log'},complete||young()?null:shutter,album);
    }
    function position(){
      ui.sprite.style.left=x(p.pos);ui.pin.style.left=x(target());placeCrew();
      ui.pin.textContent=spotName();
      for(const b of ui.roles)if(p.pos!==target()||s.actor===p.phase)b.classList.remove('wf-called');
      ui.left.disabled=p.pos===0;ui.right.disabled=p.pos===8;
      ui.field.setAttribute('aria-label',stage.title+'의 탐사로. 현재 '+(p.pos+1)+'번째 칸.');
      ui.track.textContent=p.pos===target()?'도착 · '+spotName():(p.pos<target()?'오른쪽':'왼쪽')+' '+Math.abs(target()-p.pos)+'칸 · '+spotName();
      ui.panel.hidden=resting()||!(s.actor===p.phase&&p.pos===target());
      if(ui.closeup)ui.closeup.hidden=ui.panel.hidden;
      if(ui.rest)ui.rest.hidden=!(resting()&&p.pos===0);
      const charting=p.phase===2&&!ui.panel.hidden&&p.mapped<stage.trail.length;
      ui.pin.hidden=charting||!!(stage.frames&&p.phase===2&&!ui.panel.hidden);
      if(young()&&p.pos===target())ui.pin.hidden=true;
      if(charting)ui.track.textContent=stage.trail[p.mapped][0]+' 찾기 · '+(p.mapped+1)+' / '+stage.trail.length;
      ui.landmarks.forEach((b,i)=>{
        b.hidden=!charting||(young()&&i!==p.mapped);
        b.setAttribute('aria-pressed',String(i<p.mapped));
      });
      if(ui.frames)ui.frames.forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(p.frame===i));
        b.textContent=stage.frames[i]+((p.observed&(1<<i))?' ✓':'');
      });
      if(p.phase===2){
        ui.prompt.textContent=charting?'풍경에서 '+stage.trail[p.mapped][0]+' 찾기 · '+(p.mapped+1)+' / '+stage.trail.length:(young()?'이름표를 골라 봐요.':'관찰을 담았어요. 수첩에 붙일 이름표를 골라 보세요.');
        if(ui.frames) {
          ui.landmarks.forEach((b,i)=>{
            b.hidden=!charting||i!==p.frame;
            b.setAttribute('aria-pressed',String(!!(p.observed&(1<<i))));
          });
          if(charting){
            ui.track.textContent='두 날의 풍경 · '+p.mapped+' / 2';
            ui.prompt.textContent=(p.observed&(1<<p.frame))?'다른 날의 관찰창을 열어 보세요.':stage.frames[p.frame]+' 풍경에서 '+stage.trail[p.frame][0]+' 찾기';
          }
        }
        ui.tags.hidden=charting;
        if(young()&&ui.frameBar)ui.frameBar.hidden=!charting;
      }
      ui.updatePhotos?.();
      showHint();
    }
    // 11세 이상: 지금 차례 친구의 자리에 섰는데 그 친구를 아직 부르지 않았으면 '…를 불러 봐요.'와 부를 친구 단추의 테.
    function callNext(){
      if(young()||p.phase===3||p.pos!==target()||resting()||s.actor===p.phase)return false;
      const line=crew[p.phase].name+(p.phase?'를':'을')+' 불러 봐요.';
      ui.status.textContent=ui.status.textContent?ui.status.textContent+' '+line:line;
      ui.roles[p.phase].classList.add('wf-called');
      return true;
    }
    function advance(){
      // 휴가 실제로 물소리를 찾은 경우만 수첩에 남긴다. 다른 친구의 자동 진행은 제외한다.
      if(rock()&&p.phase===1)(s.sketches.rock||={}).heard=true;
      p.phase++;resetHints();
      if(young()&&p.phase<3&&p.phase>role()){while(p.phase<3){fill(p.phase);p.phase++;}p.relayed=true;}
      if(stage.beats)p.beat=calf()?BO.calfField.view(p).beat:(stage.beatSteps||[0,2,4,stage.beats.length-1])[p.phase];
      if(p.phase===3){delete p.reviewEarly;s.earned[s.index]=true;baseCount();play('clear');}
      else play('found');
      app.save();draw(true);
      // 고침 79 (12-18, 아이 흉내 91·93판): 11세 이상, 앞 친구의 일을 마친 자리가 다음 친구의 자리이기도 하면 (최온 → 휴)
      // 걸어서 닿았을 때처럼 부를 친구를 알린다. 전에는 알림이 없어 봇이 이미 선 자리 표시를 거듭 누르거나 옆 칸으로 걸어 나갔다가
      // 돌아와서야 휴를 불렀다 (마라·엘림·만나에서 저마다 약 10초).
      if(callNext())reveal(ui.roles[p.phase]);
      // 고침 81 (12-18, 아이 흉내 92·95판): 11세 이상, 답사를 마친 그때 다음 장소 단추(반석은 나가는 단추)가 화면 아래에 가려져 있으면
      // 보이게 올린다. 95판은 '여섯째 날과 일곱째 날'을 마친 뒤 '반석에서 흐른 물 답사하기'를 못 보고 선택 놀이와 기록 다시 보기만 오가다
      // 원정 화면으로 나갔다. 안식일·반석은 모든 화면 크기에서, 마라·엘림·만나는 360×740과 가로 화면에서 가려졌다.
      // 고침 82 (12-18): 8~10세도 같다. 세로 화면에서는 이미 화면 안이라 그대로이고, 가로 844×390에서 마라·엘림·만나·안식일의
      // 다음 장소 단추와 반석의 '시내산 본편으로'가 화면 아래에 가려졌다.
      if(p.phase===3)reveal(ui.next);
    }
    function call(i){
      s.actor=i;app.save();play('talk');
      ui.roles.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
      ui.sprite.replaceChildren(app.pic(crew[i].id+'-full','',''));
      const right=i===p.phase,near=p.pos===target();
      showFace(i,right&&near?'smile':'surprised');
      ui.status.textContent=!near?'먼저 '+spotName()+'에 가 보세요.':right?'도구를 쓸 준비가 됐어요.':crew[p.phase].name+'의 '+label(p.phase)+'가 필요해요.';
      position();
      if(right&&near&&ui.frames&&p.phase===2)ui.frames[p.frame].focus();
      // 고침 94 (126판): 11세 이상이 맡은 친구를 불렀는데 자리에서 떨어져 있으면 ('먼저 …에 가 보세요.'), 자리 쪽 방향 단추가
      // 위 띠 밑이나 화면 밖에 가려져 있을 때 보이게 올린다 (방향 단추 줄은 친구 단추 줄 바로 위다). 8~10세와 마라 그늘막에서 쉬어 가야 하는 동안은 전과 같다.
      if(right&&!near&&!young()&&!resting())reveal(p.pos<target()?ui.right:ui.left);
      // 고침 126: 그늘막에 선 채 친구를 부르면 (쉬기 전이라 장비 창은 열리지 않는다) '그늘막에서 쉬어 가기'를 보이게 올린다.
      if(restNow())reveal(ui.rest);
    }
    function showFace(i,expression){
      // 다른 도구를 든 친구도 지금 필요한 관찰을 알려 준다.
      let line=crew[i].lines[s.mode];
      if(!young()&&p.phase<3&&i!==p.phase){
        const first=stage.id==='marah'?'최온을 불러 물결 속을 들여다보자.':
          stage.id==='elim'?'최온과 함께 샘 주변을 살펴보자.':'최온의 렌즈로 작은 흔적을 보자.';
        line=[first,'휴를 불러 장비 눈금을 맞추자.','온우와 풍경을 수첩에 옮기자.'][p.phase];
      }
      ui.talk.replaceChildren(BO.wildFeel.portrait(crew[i].id,expression),el('div',{},el('b',{},'『탐험대 이야기』 '+crew[i].name),el('span',{},line)));
    }
    function currentEvidence(){
      if(stage.groundPoint&&p.phase===1){const view=stage.observations[1];return [view.caption,view.verse];}
      return stage.evidence[stage.frames?p.frame:p.phase===2?1:0];
    }
    function controls(){
      const evidence=currentEvidence();
      ui.evidence=button(evidence[0]+' · 출 '+evidence[1],()=>scrollText(s.index,ui.closeupVerse||currentEvidence()[1]));
      if(!(young()&&p.phase===2))ui.panel.append(el('div',{class:'wf-evidence'},ui.evidence));
      if(p.phase===0){
        ui.panel.append(ui.primary=button('접사 렌즈로 살펴보기',()=>{
          if(stage.groundPoint&&!p.grainMarked)inspect(0);
          else advance();
        },'wf-primary'));
        if(stage.id==='marah'||stage.id==='elim')ui.panel.append(waterButton(stage.id));
      }else if(p.phase===1){
        const value=el('output',{}),glass=el('canvas',{width:'130',height:'60','aria-hidden':'true'});
        const dial=el('input',{type:'range',min:'0',max:'2',step:'1','aria-label':stage.adjust});
        const aimLabel=el('span',{}),criterion=el('small',{},'기준 눈금 · '+stage.units[stage.aim]);
        const sync=()=>{
          const label=stage.frames&&p.frame===1?'관측창에 장막 입구 맞추기':stage.adjust;
          dial.setAttribute('aria-label',label);aimLabel.replaceChildren(label,criterion);
          value.textContent=stage.units[p.dial];dial.value=String(p.dial);dial.setAttribute('aria-valuetext',stage.units[p.dial]);
          const g=glass.getContext('2d');if(!g)return;
          const scale=1+(p.dial+1)*.4,[px,py]=stage.frames&&p.frame===1?[556,222]:stage.lens;
          const w=137/scale,h=66/scale;g.clearRect(0,0,130,60);const k=ui.canvas.width/800;g.drawImage(ui.canvas,(px-w/2+(p.dial-stage.aim)*14)*k,(py-h/2)*k,w*k,h*k,0,0,130,60);
          g.strokeStyle='#fceaac';g.beginPath();g.moveTo(56,30);g.lineTo(74,30);g.moveTo(65,22);g.lineTo(65,38);g.stroke();
        };
        ui.syncDial=sync;dialMissed=false;
        dial.addEventListener('input',()=>{p.dial=Number(dial.value);app.save();sync();play('tap');
          if(!young()){dialMissed=false;showHint();}});
        // 고침 77: 11세 이상은 밀대를 기준 눈금에 맞추고 손을 뗀 그때 '장비 고정'이 화면 아래에 가려져 있으면 보이게 올린다.
        dial.addEventListener('change',()=>{if(!young()&&p.dial===stage.aim)reveal(ui.primary);});
        ui.panel.append(ui.adjust=el('label',{class:'wf-adjust'},glass,aimLabel,dial,value),
          ui.primary=button('장비 고정',()=>{
            if(p.dial===stage.aim){advance();return;}
            const unit=stage.units[stage.aim];
            ui.status.textContent='기준 눈금은 '+unit+(unit.endsWith('쪽')?'이에요.':'예요.')+' 다시 맞춰 보세요.';
            play('tap');
            // 고침 77: 11세 이상은 이 안내 글이 화면 밖이면 보이게 올리고, 맞출 밀대에 테를 두른다.
            if(!young()){dialMissed=true;showHint();reveal(ui.status);}
          },'wf-primary'));sync();
      }else{
        ui.prompt=el('strong',{'aria-live':'polite'});
        ui.tags=el('div',{class:'wf-tags'});
        ui.panel.append(ui.prompt);
        if(!young())ui.panel.append(button('말씀과 나란히 살피기',()=>scrollText(s.index,true)));
        ui.panel.append(ui.tags);
        stage.choices.forEach((name,i)=>ui.tags.append(button(name,()=>{
          if(i===stage.match)advance();
          else{play('tap');ui.status.textContent='다른 장소의 이름표예요. '+spotName()+'의 모습을 다시 보세요.';}
        })));
      }
    }
    function storyRecord(){
      const counter=el('b',{}), copy=el('p',{}), verse=button('',()=>{
        scrollText(s.index,stage.beats[p.beat].ref.split('–')[0]);
      });
      const back=button('앞 대목',()=>turn(-1)), next=button('뒤 대목',()=>turn(1));
      function render(){
        const beat=stage.beats[p.beat];
        counter.textContent='장면 안내 · '+(p.beat+1)+' / '+stage.beats.length;
        copy.textContent=beat.notes[s.mode];
        verse.textContent='이 대목의 원문 · 출 '+beat.ref;
        back.disabled=p.beat===0;next.disabled=p.beat===stage.beats.length-1;
      }
      function turn(delta){p.beat+=delta;app.save();render();play('tap');}
      ui.updateRecord=render;render();
      return el('section',{class:'wf-record',tabindex:'-1','aria-label':'사건의 앞뒤 기록'},
        el('div',{class:'wf-record-heading'},counter,back,next),copy,verse);
    }
    function settings(){
      const before=young();
      const events=new AbortController();
      openDialog('탐사 설정',box=>{
        const mode=el('select',{'aria-label':'플레이어 연령 모드'},hintModes.map((_,i)=>el('option',{value:String(i)},['8~10세','11~13세','14~19세'][i]+' 모드')));
        mode.value=String(s.mode);
        mode.onchange=()=>{s.mode=Number(mode.value);resetHints();app.save();ui.updateRecord?.();
          refreshWaterLabels();
          if(ui.camp)ui.camp.onMode();
          else if(p.phase<3){showFace(s.actor,'neutral');showHint();}else ui.cardText.textContent=stage.notes[s.mode];};
        // 전체 무음과 탐사 전용 설정을 구분한다. 전체 설정을 바꾸는 입력은 범위를 명시한다.
        const notice=el('p',{role:'status'});
        function display(){
          const quiet=muted();
          const globalQuiet=window.OnyouCampaign?.sound()===false;
          toggle.textContent=quiet?(globalQuiet?'전체 소리 켜기':'장면 소리 켜기'):s.sound?'소리 켜짐':'소리 꺼짐';
          toggle.setAttribute('aria-pressed',String(!quiet&&s.sound));
          notice.textContent=quiet?(globalQuiet?'지금은 전체 무음이에요. 켜면 다른 장면에서도 소리가 나요.':
            '전체 소리는 켜져 있고, 장면 소리는 꺼져 있어요. 켜면 다른 장면에서도 소리가 나요.'):
            s.sound?'이곳에서 음악과 낭독, 효과음을 들을 수 있어요.':'이 탐사의 음악과 낭독, 효과음만 꺼져 있어요.';
        }
        const toggle=button('',()=>{
          const quiet=muted();
          s.sound=quiet||!s.sound;
          app.save();updateScore();
          if(quiet){
            if(music)music.enable();
            else window.OnyouCampaign?.enter(null,{sound:true});
          }
          if(s.sound){
            ui.screen.querySelectorAll('.wf-read [data-read-muted]').forEach(st=>{
              st.hidden=true;st.textContent='';delete st.dataset.readMuted;
            });
            play('tap');
          }else{app.stopReading();sound.stop();}
          display();
        });
        display();
        window.addEventListener('onyou-soundchange',display,{signal:events.signal});
        box.append(el('label',{},'플레이어 연령 ',mode),toggle,notice);
        if(!mountain&&!rock())box.append(el('p',{},'동료는 현장에서 따로 선택할 수 있어요.'));
      },()=>{events.abort();if(young()!==before)draw(true);});
    }
    // 광야 다섯 곳의 관찰 카드를 물의 기록과 양식의 기록으로 견주어 본 뒤 시내산으로 떠난다. 카드의 두 줄은 현장에서 남긴 기록 그대로다.
    // 8~10세 화면에서는 '견주기'를 '비교하기'로 보여 준다 (대표 결정 2026-12-08). 창 안의 글과 같은 기준(연령 모드)으로 고른다.
    const compareLabel=()=>s.mode===0?'광야 기록 비교하기':'광야 기록 견주기';
    function compare(){
      if(!s.sorted||typeof s.sorted!=='object')s.sorted={};
      const cards=stages.slice(start,end+1);
      let first;
      openDialog(compareLabel(),box=>{
        const list=el('div',{class:'wf-compare'}),status=el('p',{class:'wf-status',role:'status'}),done=el('div',{class:'wf-compare-done'});
        const name=kind=>kind==='water'?'물을 본 기록':'백성이 양식을 거둔 기록';
        function pick(st,kind){
          if(kind===waterCards[st.id]){s.sorted[st.id]=kind;app.save();play('found');status.textContent=st.card+' 카드를 「'+name(kind)+'」에 놓았어요.';}
          else{
            play('tap');
            status.textContent=st.card+' 카드의 두 줄을 다시 읽어 봐요. 무엇을 남긴 기록일까요?';
            // 새로 그리면 지금 떠올릴 단서까지 닫힌다. 틀린 카드만 펼치고 다른 카드와 선택을 보존한다.
            const row=Array.from(list.children).find(card=>card.dataset.card===st.id);
            // 아이 흉내 46·47판 (12-17), 8~10세: 틀린 칸을 눌러도 화면이 그대로라 봇은 더 큰 틀린 칸만 거듭 누르다 창을 닫고
            // 비교 없이 시내산으로 갔다 (약 40초, 이 구간 여정 기록을 못 받음). 고를 칸이 둘이라, 틀린 그 카드에서만 맞는 칸 하나를 금빛으로 한다.
            // 새 문구 없음. 처음과 다음 카드는 금빛이 없고, 11~13세·14~19세는 그대로다.
            if(one)row?.querySelector('[data-kind="'+waterCards[st.id]+'"]')?.classList.add('wf-right');
            const details=row?.querySelector('details');
            if(details){
              details.open=true;
              const head=details.querySelector('summary');
              head.textContent='두 줄을 다시 살펴봐요';
              head.focus({preventScroll:true});
              row.scrollIntoView({block:'nearest'});
            }
            return;
          }
          render();
        }
        // 2차-06: 8~10세는 카드를 한 장씩 나눈다. 나눈 카드는 접고, 다 나누면 지나온 길만 남긴다.
        const one=young(), count=el('b',{class:'wf-compare-count'});
        function render(){
          const now=cards.find(st=>s.sorted[st.id]!==waterCards[st.id]);
          if(one){count.textContent=now?'카드 '+(cards.indexOf(now)+1)+' / '+cards.length:'다 놓았어요';}
          list.replaceChildren(...cards.filter(st=>!one||!now||st===now).map(st=>{
            const sorted=s.sorted[st.id]===waterCards[st.id];
            const lines=el('ul',{},st.evidence.map(e=>el('li',{},e[0]+' · 출 '+e[1])));
            const row=el('section',{class:'wf-compare-card','data-card':st.id,'data-sorted':String(sorted)},el('b',{},st.title+' · '+st.card),
              s.mode===0||sorted?lines:el('details',{},el('summary',{},'기록 펼쳐 보기'),lines));
            if(sorted)row.append(el('span',{class:'wf-compare-stamp'},name(waterCards[st.id])));
            else{
              const choice=(label,kind)=>{const b=button(label,()=>pick(st,kind));b.dataset.kind=kind;return b;};
              row.append(el('div',{class:'wf-row'},choice('물을 본 기록','water'),choice('백성이 양식을 거둔 기록','food')));
            }
            return row;
          }));
          done.replaceChildren();
          list.hidden=one&&!now;
          if(!cards.every(st=>s.sorted[st.id]===waterCards[st.id]))return;
          if(first===undefined)first=tour.finish();
          const of=kind=>cards.filter(st=>waterCards[st.id]===kind);
          const food=of('food').flatMap(st=>st.id==='manna'?[st.evidence[1]]:st.evidence);
          done.append(el('p',{},'물을 본 곳 · '+of('water').map(st=>st.title).join(' → ')),
            el('p',{},'만나를 거둔 날과 쉰 날 · '+food.map(e=>e[0]+'(출 '+e[1]+')').join(' → ')),
            el('p',{class:'wf-effort',id:'road-reward','data-first':String(first)},
              (first?'여정 기록 한 장을 얻었어요. ':'이 구간의 여정 기록은 이미 받았어요. ')+tour.progress()),
            // 아이 흉내 49판 (12-17), 8~10세: 다섯 장을 다 놓은 뒤 창 안에 금빛 단추가 하나도 없었다. 봇은 창을 닫고 르비딤 화면을
            // 약 26초 돌다 '원정 화면'으로 나갔다. 다른 장면의 '다 마친 뒤 나가는 단추만 금빛'처럼 '시내산으로 떠나기'를 금빛으로 한다.
            // 색만 바꾸고 새 문구 없음. 11~13세·14~19세는 그대로다.
            button('시내산으로 떠나기',()=>{dialog?.close();route(tour.next);},one?'wf-primary wf-right':'wf-primary'));
          // 고침 86 (12-18, 아이 흉내 97판): 11세 이상은 카드를 펼친 채 쌓여 다섯 장을 다 놓은 그때 '시내산으로 떠나기'가 창 밖 (아래)이었다.
          // 봇은 '닫기'만 보이는 창을 닫고, 다시 연 창도 닫은 뒤 반석을 두 번 다시 답사하다 약 51초 만에 원정 화면을 거쳐 시내산으로 갔다.
          // 다 놓은 그때와 다 놓은 창을 다시 열 때 나가는 단추를 창 안으로 올린다 (8~10세는 카드를 접어 이미 보인다). 색과 글은 그대로다.
          const leave=done.lastElementChild;
          requestAnimationFrame(()=>{if(leave.isConnected)leave.scrollIntoView({block:'nearest'});});
        }
        const intro='『탐험대 이야기』 다섯 곳에서 남긴 관찰 카드를 다시 펴 보자. 물을 본 기록과 백성이 양식을 거둔 기록으로 나누어 놓으면 지나온 길이 한눈에 보여.';
        if(one)box.append(el('p',{},'『탐험대 이야기』 카드를 물 기록과 양식 기록으로 한 장씩 놓아 보자.'),count,list,status,done,readAloud(intro.replace('『탐험대 이야기』','탐험대 이야기.')));
        else box.append(el('p',{},intro),list,status,done);
        render();
      });
    }
    // 탐험대 수첩의 작은 놀이. 본편의 관문, 물통, 사진 및 답사 진도와 따로 남긴다.
    const games={marah:'달라진 물결 찾기',elim:'그늘에서 모이기',manna:'세 친구의 그릇',sabbath:'두 날의 기록',rock:'온우의 물길 그리기'};
    // 두 관찰 놀이는 답사 도중과 지도에서 같은 진행을 이어 쓴다.
    function refreshWaterLabels(){
      ui.screen.querySelectorAll('[data-water]').forEach(b=>b.textContent=BO.waterStudy.label(s,b.dataset.water));
    }
    function waterButton(id){
      const b=button(BO.waterStudy.label(s,id),()=>waterStudy(id),'water-open');
      b.dataset.water=id;
      return b;
    }
    function waterStudy(id){
      const other=id==='marah'?'elim':'marah';
      let jump=false;
      openDialog(id==='marah'?'파문 따라 그리기':'그늘막 줄 맞추기',box=>{
        BO.waterStudy.mount({box,s,id,crew,play,
          refresh:refreshWaterLabels,
          other:s.earned[stageIds.indexOf(other)]?{
            title:other==='marah'?'마라 그림 열기':'엘림 그늘막 열기',
            run(){jump=true;dialog.close();}
          }:null
        });
      },()=>{if(jump)waterStudy(other);});
    }
    function gameLabel(id){
      return BO.wildernessGames.label(id,s.sketches[id],games[id],s);
    }
    function refreshGame(id){
      ui.screen.querySelectorAll('[data-game="'+id+'"]').forEach(b=>b.textContent=gameLabel(id));
      if(ui.gameBadge&&stage.id===id)ui.gameBadge.textContent=BO.wildernessGames.label(id,s.sketches[id],null,s);
    }
    function studio(id,panel){
      if(!Object.hasOwn(games,id))return;
      const st=stages.find(scene=>scene.id===id);
      const checkpoints=s.sketches;
      const store=checkpoints[id] ||= {};
      function fill(box){
        const lead=el('p',{class:'wf-game-tip'});
        const message=el('p',{class:'wf-game-message',role:'status'});
        const work=el('div',{class:'wf-sketch'});
        const replay=button('다시 해 보기',()=>{
          const done=store.done;
          if(id==='manna'){
            const note=BO.mannaTable.record(s);if(note)note.active=false;
          }
          checkpoints[id]={done,routes:store.routes,heard:store.heard};
          if(id==='sabbath'&&(store.paired===3||store.pairedOnce===true))checkpoints[id].pairedOnce=true;
          if(panel){studio(id,panel);refreshGame(id);app.save();return;}
          const d=dialog;d.addEventListener('close',()=>studio(id),{once:true});d.close();app.save();
        });
        app.tapAfterDrag(replay);
        const credit=el('small',{},'『탐험대 이야기』 기록 놀이 · 출 '+st.range);
        box.append(credit,lead,work,message,replay);
        function feedback(text,key='tap'){message.textContent=text;play(key);}
        function complete(text){
          store.done=true;app.save();feedback(text,'clear');
          refreshGame(id);
        }
        function world(later){
          const canvas=el('canvas',{class:'wf-game-art',role:'img','aria-label':st.title+(later?' · 나중':' · 처음')});
          BO.drawWilderness(canvas,id,later);return canvas;
        }
        if(id==='marah'){
          lead.textContent='두 사진을 겹쳐 봐요. 새로 보이는 물결 한가운데를 짚어요.';
          const late=world(true);
          const area=el('div',{class:'wf-check-water'},world(false),late);
          const slider=el('input',{type:'range',min:'0',max:'100',value:'0','aria-label':'마라의 전후 사진 비교선'});
          const focus=button('',()=>{
            if(store.split<44){feedback('비교선을 더 오른쪽으로 밀어 봐요.');return;}
            focus.classList.add('wf-checked');store.ripple=true;
            complete('물결 속 나무를 찾았어요! 엘림의 샘에서도 푸른 물빛을 찾아봐요.');
          },'wf-loupe-point');
          focus.setAttribute('aria-label','물결 속 나무 확인');
          const decoy=button('',()=>feedback('사람들이 서 있는 곳이에요. 물 가운데 무엇이 보이나요?'),'wf-loupe-point wf-decoy');
          decoy.setAttribute('aria-label','물가의 사람들 확인');
          function adjust(value){
            store.split=Math.max(0,Math.min(100,Math.round(value)));
            slider.value=String(store.split);
            late.style.clipPath='inset(0 '+(100-store.split)+'% 0 0)';
            area.style.setProperty('--split',store.split+'%');
            focus.hidden=decoy.hidden=store.split<30;app.save();
          }
          slider.addEventListener('input',()=>adjust(Number(slider.value)));
          area.addEventListener('pointerdown',e=>{
            if(!e.isPrimary||e.target.closest('button'))return;
            area.setPointerCapture(e.pointerId);
            const r=area.getBoundingClientRect();adjust((e.clientX-r.left)/r.width*100);
          });
          area.addEventListener('pointermove',e=>{
            if(area.hasPointerCapture(e.pointerId)){
              const r=area.getBoundingClientRect();adjust((e.clientX-r.left)/r.width*100);
            }
          });
          area.append(focus,decoy);
          work.append(area,el('label',{},'처음 ↔ 나중',slider));adjust(inRange(store.split,0,100)?store.split:0);
          if(store.ripple){focus.classList.add('wf-checked');message.textContent='찾은 물결을 다시 살펴봐요.';}
        }else if(id==='elim'){
          const change=button('',()=>{
            store.shelter=!store.shelter;store.rest=0;app.save();render();
            feedback(store.shelter?'휴가 샘 곁에 그늘막을 폈어요. 오른쪽으로 모여요.':'이번에는 종려나무 아래로 가요.');
          });
          const shelter=el('i',{class:'wf-canopy','aria-hidden':'true'});
          const field=el('div',{class:'wf-check-water'},world(true));
          const shade=el('span',{class:'wf-branch-shade','aria-hidden':'true'});
          const pieces=crew.map(({name,id},i)=>{
            const token=button('',()=>move(i,true),'wf-traveler');
            token.setAttribute('aria-label',name+' 그늘로 부르기');
            token.append(app.pic(id+'-full','',''));
            let drag;
            token.addEventListener('pointerdown',e=>{
              if(!e.isPrimary||e.button!==0)return;
              drag={x:e.clientX,y:e.clientY};token.setPointerCapture(e.pointerId);
            });
            token.addEventListener('pointermove',e=>{
              if(!drag||!token.hasPointerCapture(e.pointerId))return;
              const r=field.getBoundingClientRect();
              token.style.left=Math.max(8,Math.min(92,100*(e.clientX-r.left)/r.width))+'%';
            });
            token.addEventListener('pointerup',e=>{
              if(!drag)return;
              if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8){
                drag.moved=true;const r=field.getBoundingClientRect();
                const x=(e.clientX-r.left)/r.width;
                move(i,(store.shelter?x>.63:x<.37)&&x>=0&&x<=1&&e.clientY>=r.top&&e.clientY<=r.bottom);
              }
            });
            token.addEventListener('pointercancel',()=>{drag=null;render();});
            token.addEventListener('click',e=>{if(drag?.moved&&e.detail)e.stopImmediatePropagation();drag=null;},true);
            return token;
          });
          function render(){
            field.classList.toggle('wf-shaded-right',!!store.shelter);
            shelter.hidden=!store.shelter;
            change.textContent=store.shelter?'종려나무로 길 바꾸기':'샘에 그늘막 펴기';
            change.hidden=store.rest===7;
            lead.textContent=store.shelter?'오른쪽 그늘막에 모여요. 친구를 짚거나 끌어 봐요.':
              (checkpoints.marah?.done?'마라에서 온 ':'')+'친구를 짚거나 끌어서 그늘로 옮겨요.';
            pieces.forEach((b,i)=>{
              const arrived=!!(store.rest&(1<<i));
              const x=arrived?8+11*i:54+18*i;
              b.style.left=(store.shelter?100-x:x)+'%';
              b.disabled=arrived;
            });
          }
          function move(i,ok){
            if(ok)store.rest=(store.rest||0)|(1<<i);
            render();app.save();
            if(store.rest===7){
              store.routes=(store.routes||0)|(store.shelter?2:1);
              complete('세 친구가 '+(store.shelter?'샘 곁 그늘막':'종려나무 그늘')+'에 모였어요. 함께 쉴 자리를 수첩에 표시했어요.');
            }
            else if(ok)feedback(crew[i].name+(i?'가':'이')+' 그늘에 도착했어요.','leaves');
            else feedback('해가 비쳐요. '+(store.shelter?'오른쪽 그늘막':'왼쪽 종려나무')+' 아래로 가 볼까요?');
          }
          field.append(shade,shelter,...pieces);work.append(field,change);render();
          if(store.rest===7)message.textContent='그늘에서 잠깐 쉬는 세 친구예요.';
          else message.textContent=store.shelter?'오른쪽 그늘막을 찾아봐요.':'왼쪽 종려나무 아래의 그늘을 찾아봐요.';
        }else{
          const context={work,store,checkpoints,crew,st,lead,message,replay,world,feedback,complete,button,save:app.save,camp:s,dewStripe:s.dewStripe===true};
          if(id==='manna'||id==='sabbath'||id==='rock'){
            context.save=()=>{app.save();refreshGame(id);};
            context.hand=!!panel||id==='rock';
            context.quiet=()=>!s.sound||muted();
          }
          if(id==='rock')BO.wildernessGames.stream(context);
          else BO.wildernessGames.provisions(context);
        }
      }
      if(panel){panel.replaceChildren();fill(panel);return;}
      // 큰 창이 열린 동안에는 같은 수첩의 작은 조작판을 비운다.
      const small=ui.livePanel;
      if(small)small.box.replaceChildren();
      const body=openDialog(games[id],fill,()=>{if(small?.box.isConnected)small.mount();});
      app.tapAfterDrag(body.previousElementSibling.querySelector('button'));
    }
    function stopList(){
      const regionName=mountain?'시내산':'광야';
      const stops=el('details',{class:'wf-stops'},el('summary',{},mountain?regionName+' 답사 경로':'지도·놀이'));
      if(young()&&p.phase===3&&(stage.id==='manna'||stage.id==='sabbath'||rock())){
        // 지도·놀이 한 줄에서 바로 손을 움직인다. 다른 장소와 기존 큰 창은 아래에 이어 둔다.
        const id=stage.id,summary=stops.firstElementChild;
        const box=el('section',{class:'wf-live-panel','aria-label':games[id]});
        ui.gameBadge=el('strong',{},BO.wildernessGames.label(id,s.sketches[id],null,s));
        summary.replaceChildren(el('span',{},'지도·놀이'),ui.gameBadge);
        app.tapAfterDrag(summary);
        stops.classList.add('wf-live-stop');stops.append(box);
        const mount=()=>{if(stops.open&&box.isConnected)studio(id,box);};
        ui.livePanel={box,mount};
        stops.ontoggle=()=>{
          if(!stops.open){box.replaceChildren();return;}
          mount();summary.scrollIntoView({block:'start',inline:'nearest'});
        };
      }
      const map=el('div',{class:'wf-camp-map'});
      stops.append(map);
      stages.forEach((st,i)=>{
        if(i<start||i>end)return;
        const b=button(st.title+(s.earned[i]?' · 기록 있음':''),()=>{sound.stop();s.index=i;resetHints();draw(true);app.save();});
        b.disabled=i!==start&&!s.earned[i-1]&&!s.stops[i].available&&!s.earned[i];
        if(i===s.index)b.setAttribute('aria-current','step');
        const line=el('div',{class:'wf-map-stop'},el('span',{'aria-hidden':'true'},String(i-start+1)),b);
        if(games[st.id]&&s.earned[i]){
          const game=button(gameLabel(st.id),()=>studio(st.id));
          game.dataset.game=st.id;line.append(game);
          if(st.id==='marah'||st.id==='elim')line.append(waterButton(st.id));
          const paths=s.sketches.elim?.routes;
          if(st.id==='elim'&&paths)line.append(el('small',{},'내 길 · '+['','종려나무','샘 곁 그늘막','종려나무와 샘 곁 그늘막'][paths]));
        }
        map.append(line);
      });
      return stops;
    }
    function draw(focus){
      s[bookmark]=s.index;stage=stages[s.index];p=s.stops[s.index];ui={};
      const complete=p.phase===3, heading=el('h1',{tabindex:'-1'},stage.title);
      if(stage.observations||stage.frames||mountain||rock()){
        if(!music)music=BO.sceneMusic.create({campaign:!!tour});
        updateScore();
      }else if(music){music.close();music=null;}
      if(tour){
        tour.note(complete?(s.index<end?'다음 장소 · '+stages[s.index+1].title:mountain?'성막으로 떠나기':compareLabel()):stage.title+' 답사');
        if(tour.effort&&stage.id==='marah'&&p.phase===0&&!p.placed){
          p.placed=true;p.steps=0;
          if(!tour.effort.tired)p.pos=stage.spots[0]-1;
          app.save();
        }
      }
      const nav=el('nav',{class:'wf-nav'},button(tour?'원정 화면':'탐험 입구',()=>route(leave)),button('말씀 두루마리',()=>scrollText(s.index,false)),button('관측대',shelf),button('설정',settings));
      if(music)nav.append(music.button);
      p.available=true;
      if(young()&&p.phase<3){
        if(p.pick){
          const sight=rock()?el('img',{class:'wf-picture',src:BO.rephidimImages?.camp||'assets/rephidim/camp.webp',alt:stage.title}):
            el('canvas',{class:'wf-picture',role:'img','aria-label':stage.title});
          if(!rock())paint(sight,false);
          ui.screen=el('main',{class:'screen wf-screen wf-young'},nav,el('div',{class:'wf-scroll'},
            el('header',{class:'wf-heading'},el('p',{},'광야 답사 · 다시 하기'),heading),el('div',{class:'wf-field'},sight),picker()));
          app.show(ui.screen);if(focus)heading.focus({preventScroll:true});return;
        }
        skipToRole();app.save();
      }
      if(rock()){
        ui.camp=BO.rephidimField.mount({p,stage,s,advance,book:ref=>scrollText(s.index,ref),play,save:app.save,
          review:early=>{p.reviewEarly=early;sound.stop();resetHints();app.save();draw(true);},
          ask:()=>{hint=Math.min(3,hint+1);showHint();schedule();},
          progress:()=>{resetHints();showHint();schedule();},
          restart:()=>{if(young()){replayYoung();return;}s.stops[s.index]=freshStop();resetHints();draw(true);app.save();},
          next:()=>route(app.openSinai),journal:()=>route(trail),
          recordExit:tour?compare:undefined,exitLabel:compareLabel()});
        const gesture=e=>music?.gesture(e);
        const rockYoung=young();
        if(rockYoung)trimRock(ui.camp.root,p.phase===3);
        else if(p.phase===3){
          const action=button(gameLabel('rock'),()=>studio('rock'),'sf-button');
          action.dataset.game='rock';ui.camp.root.querySelector('.sf-panel').append(action);
        }
        if(p.phase===3)ui.next=ui.camp.root.querySelector('.sf-desk .sf-shutter');
        ui.screen=el('main',{class:'screen wf-screen sf-screen rp-screen'+(rockYoung?' wf-young':''),on:{pointerdown:gesture,keydown:gesture,click:gesture}},nav,
          el('div',{class:'sf-scroll wf-scroll'},el('header',{class:'sf-heading wf-heading'},
            el('p',{},rockYoung&&complete?'출 17:1–7':'광야 답사 · 출애굽기 17:1–7'),heading),ui.camp.root,rockYoung?null:stopList()));
        app.show(ui.screen);if(focus)ui.camp.head.focus({preventScroll:true});schedule();return;
      }
      if(mountain){
        delete p.tentOpen;
        const restart=()=>{s.stops[s.index]=freshStop();s.stops[s.index].beat=0;resetHints();draw(true);app.save();};
        const next=()=>{sound.stop();s.index++;resetHints();draw(true);app.save();};
        const scene=sinai()?BO.sinaiField:BO.calfField;
        ui.camp=scene.mount({p,stage,s,advance,openDialog,book:ref=>scrollText(s.index,ref),play,save:app.save,
          redraw:()=>draw(true),ask:()=>{hint=Math.min(3,hint+1);showHint();schedule();},
          refreshHints:resetHints,progress:()=>{resetHints();showHint();schedule();},next,restart,journal:()=>route(trail),
          recordExit:tour&&calf()?()=>route(tour.next):undefined,exitLabel:'성막으로 떠나기'});
        const chapter=sinai()?'출애굽기 19–20장':'출애굽기 32장';
        const records=el('details',{class:'wf-library sf-library'},el('summary',{},chapter+' 사건 기록'),storyRecord());
        const gesture=e=>music?.gesture(e);
        ui.screen=el('main',{class:'screen wf-screen sf-screen'+(calf()?' cf-screen':''),on:{pointerdown:gesture,keydown:gesture,click:gesture}},nav,
          el('div',{class:'sf-scroll wf-scroll'},el('header',{class:'sf-heading wf-heading'},
            el('p',{},chapter+(sinai()?' · 십계명을 듣는 백성':' · 시내산 아래')),heading),ui.camp.root,el('footer',{class:'sf-footer'},records,stopList())));
        app.show(ui.screen);if(focus)ui.camp.head.focus({preventScroll:true});schedule();return;
      }
      ui.canvas=el('canvas',{class:'wf-picture',role:'img','aria-label':stage.title+' · '+stage.card});
      p.available=true;
      const later=laterView();
      paint(ui.canvas,later);
      ui.field=el('div',{class:'wf-field',tabindex:'0',role:'group'},ui.canvas);
      if(stage.id==='marah'||stage.id==='elim'){
        ui.ripple=el('i',{class:'wf-ripple wf-ripple-'+stage.id,'aria-hidden':'true'});
        ui.ripple.hidden=stage.id==='marah'&&!later;
        ui.field.append(ui.ripple);
      }
      ui.sprite=el('div',{class:'wf-sprite','aria-hidden':'true'},app.pic(crew[s.actor].id+'-full','',''));
      ui.friends=crew.map(a=>el('div',{class:'wf-friend','aria-hidden':'true'},app.pic(a.id+'-full','','')));
      ui.field.append(...ui.friends,ui.sprite);ui.sprite.style.left=x(p.pos);placeCrew();
      const fieldEvidence=stage.groundPoint&&p.phase===1?stage.observations[1].caption:stage.evidence[later?1:0][0];
      const frameLabel=(stage.frames?stage.frames[Number(later)]:later?'나중 기록':'처음 기록')+' · '+fieldEvidence;
      const small=young();
      ui.field.append(stage.beats&&!small ? button(frameLabel,readFrame,'wf-frame-label wf-read-frame') :
        el('span',{class:'wf-frame-label'},frameLabel));
      const content=el('div',{class:'wf-body'});
      if(!complete){
        ui.thought=el('span',{class:'wf-thought','aria-hidden':'true'});ui.field.append(ui.thought);
        // 고침 78 (12-18, 아이 흉내 90판): 이미 선 자리의 표시를 누르면 전에는 아무 일도 없었다 (walk가 곧바로 돌아온다).
        // 11세 이상이 장비 창이 열린 채 누르면 할 일을 못 찾은 누름으로 보고, 창 속 할 일에 테를 두르고 화면 안으로 올린다.
        ui.pin=button(spotName(),()=>{
          if(!young()&&p.pos===target()&&!ui.panel.hidden&&panelTask()){taskMissed=true;showHint();reveal(panelTask());return;}
          // 고침 126: 그늘막에 선 채 표시를 다시 누르면 (전에는 아무 일도 없었다) '그늘막에서 쉬어 가기'를 보이게 올린다.
          if(restNow()){reveal(ui.rest);return;}
          walk(target());
        },'wf-pin');ui.field.append(ui.pin);
        ui.landmarks=stage.trail.map(([name,cx,cy],i)=>{
          const mark=button('⌖',()=>{
            if(stage.frames){
              // 고침 83: 11세 이상이 장비 창을 연 채 이미 찍은 날의 표시를 누르면 (전에는 아무 일도 없었다) 찍을 날의 관찰창 단추를 가리킨다.
              if(i===p.frame&&(p.observed&(1<<i))&&!young()&&p.phase===2&&!ui.panel.hidden){
                const need=stage.trail.findIndex((_,k)=>!(p.observed&(1<<k)));
                if(need>=0){taskMissed=true;play('tap');showHint();reveal(ui.frames[need]);}
                return;
              }
              if(i===p.frame)saveDayPhoto();
              return;
            }else if(i!==p.mapped){
              ui.status.textContent='먼저 '+stage.trail[p.mapped][0]+' 쪽을 살펴보세요.';
              play('tap');return;
            }
            p.mapped++;app.save();updateScore();play('found');resetHints();position();schedule();
            ui.status.textContent=name+' 위치를 수첩에 표시했어요.';
            if(p.mapped===stage.trail.length){
              ui.tags.querySelector('button').focus({preventScroll:true});
              // 고침 78: 11세 이상은 두 곳을 다 찾은 그때 고를 이름표가 화면 아래에 가려져 있으면 보이게 올린다 (8~10세는 전과 같다).
              if(!young())reveal(ui.tags);
            }
          },'wf-landmark');
          mark.setAttribute('aria-label',name+' 관찰');mark.style.left=cx+'%';mark.style.top=cy+'%';
          ui.field.append(mark);return mark;
        });
        if(!small){
          ui.friends.forEach((node,i)=>{
            node.classList.add('wf-callable');
            node.addEventListener('click',event=>{event.stopPropagation();call(i);});
          });
        }
        ui.field.addEventListener('click',event=>{
          if(event.target.closest('button'))return;
          const r=ui.field.getBoundingClientRect();walk(Math.max(0,Math.min(8,Math.round(((event.clientX-r.left)/r.width*100-8)/10.5))));
        });
        ui.field.addEventListener('keydown',e=>{
          if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(!e.repeat)walk(Math.max(0,Math.min(8,p.pos+(e.key==='ArrowLeft'?-1:1))));}
        });
        ui.left=button('왼쪽 한 칸',()=>walk(p.pos-1));ui.right=button('오른쪽 한 칸',()=>walk(p.pos+1));
        ui.track=el('span',{});ui.aside=el('p',{class:'wf-aside',role:'status'});
        ui.status=el('p',{class:'wf-status',role:'status'});ui.talk=el('div',{class:'wf-talk'});
        ui.roles=crew.map((a,i)=>button(a.name+' · '+a.age+'세',()=>call(i),'wf-role'));
        ui.roles.forEach((b,i)=>{b.setAttribute('aria-pressed',String(s.actor===i));b.setAttribute('aria-label',crew[i].name+' 호출 · '+crew[i].role);});
        ui.panel=el('section',{class:'wf-tool','aria-label':'현장 장비'});controls();
        if(stage.frames){
          ui.frames=stage.frames.map((label,i)=>button(label,()=>{
            p.frame=i;app.save();play('tap');
            BO.drawWilderness(ui.canvas,stage.id,i===1);
            ui.field.querySelector('.wf-frame-label').textContent=label+' · '+stage.evidence[i][0];
            const evidence=currentEvidence();ui.evidence.textContent=evidence[0]+' · 출 '+evidence[1];
            ui.syncDial?.();updateScore();position();
          }));
          ui.frames.forEach((b,i)=>{b.setAttribute('aria-label',stage.frames[i]);b.setAttribute('aria-pressed',String(i===p.frame));});
          ui.frameBar=el('div',{class:'wf-daybook'},el('div',{class:'wf-days',role:'group','aria-label':'두 날의 관찰창'},ui.frames),dayPhotos());
        }
        const ask=button('동료에게 묻기',()=>{hint=Math.min(3,hint+1);showHint();schedule();});
        ui.goal=el('strong',{},label(p.phase)+' · '+crew[p.phase].name);
        const goal=el('div',{class:'wf-goal'},ui.goal,ui.track);
        const moves=el('div',{class:'wf-row'},ui.left,ui.right,ask);
        const team=el('div',{class:'wf-team','aria-label':'동료 호출'},ui.roles);
        if(tour&&tour.effort&&stage.id==='marah'){
          content.append(el('p',{class:'wf-effort',id:'road-effort'},'『탐험대 이야기』 '+tour.lines(tour.effort)[1]));
          ui.rest=button('그늘막에서 쉬어 가기',()=>{
            p.rested=true;app.save();play('found');draw(true);
            ui.status.textContent='『탐험대 이야기』 세 친구는 그늘막에서 숨을 돌렸어요. 이제 '+spotName()+'까지 걸어요.';
          },'wf-primary');
          content.append(ui.rest);
        }
        if(small){
          ui.track.hidden=true;ui.field.querySelector('.wf-frame-label').hidden=true;
          if(ui.frameBar)ui.frameBar.hidden=p.phase!==2;
          // 8~10세: 그림의 표시를 눌러 가고, 도구 하나를 쓴다. 왼쪽·오른쪽·동료 호출은 접는다.
          const r=p.phase,steps=['접사 렌즈로 살펴봐요.','눈금을 맞추고 장비를 고정해요.','그림에서 표시를 찾고 이름표를 골라요.'];
          const ev=currentEvidence();
          content.append(goal,ui.aside,ui.talk,ui.panel,ui.status,readAloud(crew[r].name+' 차례예요. 그림에서 '+spotName()+' 표시를 눌러 걸어가요. 그다음 '+steps[r]+' '+
            crew[r].lines[0]+' 찾을 기록은 「'+ev[0]+'」이에요. 출애굽기 '+ev[1].replace(':','장 ')+'절에 나와요.'));
        }else content.append(goal,moves,team,ui.talk,ui.panel,ui.aside,ui.status);
        if(small)compareNear(false);
        showFace(s.actor,'neutral');position();showHint();
      }else{
        if(small)compareNear(true);
        ui.cardText=el('p',{},stage.notes[s.mode]);
        if(small)ui.field.querySelector('.wf-frame-label').hidden=true;
        const pairCard=small&&stage.id==='sabbath';
        const bowlCard=small&&stage.id==='manna';
        const reward=el('section',{class:'wf-prize'},
          pairCard||bowlCard?el('h2',{},stage.card+' 관찰 카드'):el('h2',{},small?(exchange()?'내 기록':'수첩에 모았어요'):'현장 기록 보관 완료'),
          pairCard?null:bowlCard?ui.cardText:[el('b',{},stage.card+' 관찰 카드'),ui.cardText],
          small?relay():null,
          button('말씀 인장 · 출 '+stage.seal,()=>scrollText(s.index,true)),
          small?null:button(p.reviewEarly?'나중 기록 다시 보기':'처음 기록 다시 보기',event=>{
            const earlier=event.currentTarget.textContent==='처음 기록 다시 보기';
            p.reviewEarly=earlier;app.save();updateScore();
            if(stage.beats){
              p.beat=earlier?0:(stage.beatSteps?.[3]??stage.beats.length-1);ui.updateRecord();app.save();
            }
            paint(ui.canvas,!earlier);
            if(ui.ripple)ui.ripple.hidden=stage.id==='marah'&&earlier;
            ui.field.querySelector('.wf-frame-label').textContent=(earlier?'처음 기록':'나중 기록')+' · '+stage.evidence[earlier?0:1][0];
            event.currentTarget.textContent=earlier?'나중 기록 다시 보기':'처음 기록 다시 보기';
          }),small?null:el('span',{},'고정 선반 · '+stage.pin));
        const next=button(s.index<end?(mountain?'금송아지 사건으로':stages[s.index+1].title+' 답사하기'):mountain?'시내산 수첩으로':'시내산 본편으로',()=>{
          if(s.index===end){route(mountain?trail:app.openSinai);return;}
          sound.stop();s.index++;resetHints();draw(true);app.save();
        },'wf-primary');
        ui.next=next;
        if(tour&&tour.effort&&stage.id==='marah'&&Number.isInteger(p.steps)){
          const steps=tour.mark('marahSteps',p.steps);
          reward.append(el('p',{class:'wf-effort',id:'road-marah-steps','data-steps':String(steps)},'『탐험대 이야기』 '+
            (tour.effort.tired?'그늘막에 들러 쉬느라 ':'물가 가까이에 자리를 잡아 ')+'마라에서 '+steps+'칸을 걸었다.'));
        }
        if(!small&&games[stage.id]){
          const activity=button(gameLabel(stage.id),()=>studio(stage.id));
          activity.dataset.game=stage.id;reward.append(activity);
          if(stage.id==='marah'||stage.id==='elim')reward.append(waterButton(stage.id));
        }
        content.append(reward,next);
        if(small){
          if(stage.id==='manna'||stage.id==='sabbath')content.append(stopList());
          content.append(button('다른 친구로 다시 하기',replayYoung),readRelay());
        }else{
        if(!mountain&&s.index===end)content.append(button('시내산 수첩으로',()=>route(trail)));
        content.append(button('이 장소 다시 답사',()=>{
          s.stops[s.index]=freshStop();if(stage.beats)s.stops[s.index].beat=0;
          if(stage.frames)Object.assign(s.stops[s.index],{frame:0,observed:0});
          resetHints();draw(true);app.save();
        }));
        }
      }
      if(stage.beats&&!(small&&complete)){
        ui.record=storyRecord();
        // 8~10세는 장면 안내를 접어 두고 필요할 때 편다.
        if(small)ui.record=el('details',{class:'wf-library'},el('summary',{},'장면 안내'),ui.record);
        if(complete)content.insertBefore(ui.record,content.children[1]);else content.append(ui.record);
      }
      if(stage.frames&&complete&&!small){
        if(p.observed)content.append(dayPhotos(true));
      }
      const regionName=mountain?'시내산':'광야';
      if(!small||complete&&stage.id!=='manna'&&stage.id!=='sabbath')content.append(stopList());
      let view=ui.frameBar?el('div',{class:'wf-pair'},ui.field,ui.frameBar):ui.field;
      if(stage.observations&&!small){
        const sights=stage.observations.map((v,i)=>button(v.label,()=>inspect(i),'wf-observe-tab'));
        view=el('div',{class:'wf-observation-field'},ui.field,el('div',{class:'wf-view-strip'},
          el('strong',{},'관찰경'),el('div',{class:'wf-view-tabs',role:'group','aria-label':'확대할 풍경'},sights)));
      }
      const gesture=e=>music?.gesture(e);
      ui.screen=el('main',{class:'screen wf-screen'+(small?' wf-young':''),on:{pointerdown:gesture,keydown:gesture,click:gesture}},nav,el('div',{class:'wf-scroll'},el('header',{class:'wf-heading'},el('p',{},regionName+' 답사 '+(s.index-start+1)+' / '+(end-start+1)+' · 출 '+stage.range),heading),view,content));
      app.show(ui.screen);if(focus)heading.focus({preventScroll:true});schedule();
      // 고침 114: 자리에 닿은 채 다시 그린 화면 (원정 화면에 나갔다가 이어 하기, 창을 닫은 뒤 등)도 맨 위에서 열리므로 같은 할 일 단추를 보이게 올린다.
      if(young()&&p.phase<3){const screen=ui.screen;requestAnimationFrame(()=>{if(screen.isConnected)reveal(youngTask());});}
      // 고침 126: 11세 이상도 그늘막에 선 채 다시 그린 화면 (원정 화면에 나갔다가 이어 하기 등)에서 '그늘막에서 쉬어 가기'를 보이게 올린다.
      else if(!complete&&restNow()){const rest=ui.rest;requestAnimationFrame(()=>reveal(rest));}
    }
    window.addEventListener('onyou-soundchange',soundChanged);
    document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pageHide);
    window.addEventListener('blur',pageHide);window.addEventListener('focus',schedule);
    draw(false);app.save();
    if(showShelf)shelf();
    else if(stage.observations&&inRange(p.inspection,0,stage.observations.length-1)){
      if(p.readInspection)inspectVerse(p.inspection);else inspect(p.inspection,false);
    }
  }
  app.wilderness={open,mountObservations,
    hasRecord:id=>!!app.state.wilderness&&load().earned[stageIds.indexOf(id)],
    inMountain:()=>!!app.state.wilderness&&load().index>=firstMountain
  };
})();
