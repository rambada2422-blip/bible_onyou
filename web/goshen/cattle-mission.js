/* 09 · 출 9:1–7. 두 들의 가축은 입장 전부터 본문에 기록된 상태다. */
(function () {
  'use strict';
  const key='bo_cattle_field_v1';
  const ages={young:'8~10세',middle:'11~14세',older:'15~17세'};
  const labels={west:'서쪽 전망대 오르기',east:'동쪽 전망대 오르기',bench:'도르래 살피기',water:'급수대 살피기',strap:'담 아래 가죽 끈 줍기',lookout:'샛길 전망대 오르기'};
  const sites={west:'애굽의 우리',east:'이스라엘의 들'};
  const source={text:'성경전서 개역한글판 © 대한성서공회 1961',url:'https://www.bskorea.or.kr/bible/korbibReadpage.php?book=exo&chap=9&version=HAN'};
  const warning='하나님은 바로가 계속 백성을 붙잡아 두면 들에 있는 애굽 가축에 심한 병이 생길 것이라고 전하게 하셨어요.';
  const outcomeText='바로가 사람을 보내어 보니 이스라엘의 가축은 하나도 죽지 않았어요. 그러나 바로의 마음이 완강하여 백성을 보내지 않았어요.';
  const action=(label,run)=>({label,run});
  const art=id=>window.CattleClips?.[id]||'../assets/palace-watch/'+id+'.jpg';
  const palace=hash=>(window.GoshenPacked?'./':'../')+'index.html'+hash;

  function start({world,ui,sound}){
    let raw,run,frame,screen='menu',hidden=false,signature='',feedback='',feedbackUntil=0,idle=0,lastSave=0,grace=0,conflict=false,storageFull=false;
    try{raw=localStorage.getItem(key);run=JSON.parse(raw);}catch(_){raw=null;}
    if(!run||!Object.hasOwn(ages,run.tier))run=null;
    const events=new AbortController(),options={signal:events.signal};
    const both=()=>Boolean(run.photos.west&&run.photos.east);
    function syncSound(){
      if(!document.hidden&&!screen)return sound.pause(false);
      if(screen==='hoist')sound.frame({region:'pulley',moving:false});
      sound.pause(document.hidden||screen!=='hoist');
    }
    function show(id,data){
      screen=id;world.setPaused(true);sound.voice.stop();syncSound();ui.hud({visible:false});
      ui.panel(data);
    }
    function save(){
      if(!run||conflict)return false;
      try{
        if(localStorage.getItem(key)!==raw){
          conflict=true;show('conflict',{title:'다른 창에서 이어진 기록이 있어요',choices:[action('새 기록 열기',()=>location.reload())]});return false;
        }
        const value=JSON.stringify(run);
        if(value!==raw)localStorage.setItem(key,value);
        raw=value;storageFull=false;
      }catch(_){storageFull=true;}
      lastSave=performance.now();return true;
    }
    function phase(id){run.phase=id;return save();}
    function tell(text){feedback=text;feedbackUntil=performance.now()+4400;idle=performance.now();signature='';}
    function field(text){
      delete run.draft;
      if(!phase('field'))return;
      screen='';ui.closePanel();world.setPaused(false);syncSound();
      if(text) tell(text);idle=performance.now();signature='';hud();
    }
    function task(){
      if(both())return '수첩을 열어 두 전망대의 사진 맞대 보기';
      if(!run.sips)return direction('water','둥근 돌우물에서 물 받기');
      if(run.photos.west)return direction('east','송아지 앞 촬영 발판으로');
      if(run.photos.east)return direction('west','빈 고삐 앞 촬영 발판으로');
      return '왼쪽 고삐 앞이나 오른쪽 소 떼 앞으로 걸어가요';
    }
    function direction(id,label){
      if(!frame||frame.near===id)return label;
      const target=CattleScenery.places.find(place=>place.id===id);
      const dx=target.x-frame.x,dz=target.z-frame.z;
      const side=Math.abs(dx)>Math.abs(dz)*1.25 ? (dx>0?'오른쪽':'왼쪽') : (dz>0?'화면 아래':'화면 위');
      return side+' · '+label;
    }
    function hud(){
      if(!run||screen)return;
      const near=frame?.near,now=performance.now();
      const data={visible:true,tier:run.tier,actor:'『탐험대 이야기』 휴',objective:task(),action:labels[near]||'가까이 가기',
        actionDisabled:!labels[near],near:!!labels[near],hidden,muted:sound.muted,timing:null,
        feedback:storageFull?'기기 저장 공간이 부족해요. 열린 탐사는 계속할 수 있어요.':now<feedbackUntil?feedback:'',
        bagGlow:now-idle>={young:20000,middle:25000,older:30000}[run.tier]};
      const next=JSON.stringify(data);if(next!==signature){signature=next;ui.hud(data);}
    }
    function scroll(n,back,attach){
      const ref='9:'+n,choices=[action('두루마리 닫기',back)];
      if(attach)choices.unshift(action('이 절을 기록에 붙이기',()=>attach(n)));
      show('verse',{eyebrow:'말씀 두루마리 · 읽기 전용',title:'출애굽기 '+ref,verse:CattleScripture[ref],source,choices,onClose:back});
    }
    function menu(){
      const choices=Object.entries(ages).map(([tier,label])=>action(label,()=>{
        run={tier,pos:{...CattleScenery.start},phase:'field',photos:{},marks:{},sips:1,strap:false,bottle:false,hoisted:false,shepherd:false,links:0,filmAt:0,reward:null};
        world.setTier(tier);world.restore(run.pos);field();
      }));
      choices.push(action(sound.muted?'소리 켜기':'소리 끄기',()=>{sound.setMuted(!sound.muted);menu();}));
      show('menu',{eyebrow:'다섯째 재앙 · 출 9:1–7',title:'두 목장의 기록',photo:art('cattle-before'),photoAlt:'경고 당시 들에 있던 소',body:warning+' 이튿날, 휴와 두 목장을 살펴보세요.',choices});
    }
    function help(){
      const choices=[action('탐사 계속',()=>field())];
      if(run.tier==='young')choices.push(action('샤론의 쉬운 풀이 듣기',()=>sound.voice.say(CattleSound.reading)));
      show('help',{eyebrow:'『탐험대 이야기』 가방 속 샤론',title:'목장 사이 오솔길',body:task()+'.',choices,onClose:()=>field()});
    }
    function notes(){
      const choices=[];
      if(run.reward)choices.push(action('내 가족 카드',family));
      if(both())choices.push(action('두 사진 맞대 보기',compare));
      for(const [side,label] of Object.entries(sites))if(run.photos[side])choices.push(action(label+' 사진 펼치기',()=>show('note',{title:label,photo:run.photos[side],choices:[action('수첩으로',notes)],onClose:notes})));
      choices.push(action('예고 · 출 9:4',()=>scroll(4,notes)),action('정해진 때 · 출 9:5',()=>scroll(5,notes)),action('현장으로',()=>field()));
      show('notes',{title:'두 목장 탐험 수첩',body:[run.bottle?'휴의 가죽 물병 · 두 전망대 분량':'휴의 작은 물통 · 한 전망대 분량',run.hoisted?'도르래로 올린 장비 상자':'',run.shepherd?'목자가 가리킨 동쪽 들':''].filter(Boolean),choices,onClose:()=>field()});
    }
    function viewpoint(side){
      const previous=run.photos[side];
      if(!previous&&!run.sips){field('휴의 물통이 비었어요. 길 가운데 둥근 돌우물에서 물을 받아요.');return;}
      const shot=run.phase==='view'&&run.draft?.side===side?run.draft.shot:world.captureEvidence(CattleScenery.photoTargets[side],side==='east');
      run.draft={side,shot};
      if(!phase('view'))return;
      const snap=shot.image;
      show('view',{eyebrow:'휴의 전망대 · 출 9:5–6',title:sites[side],photo:snap,
        photoAlt:side==='east'?'울타리 너머 풀을 뜯는 소와 송아지':'고삐만 남은 빈 울타리',
        choices:[action(previous?'이 구도로 다시 찍기':'전망대 사진 찍기',()=>{
          delete run.draft;
          if(!previous)run.sips--;
          run.photos[side]=snap;run.outlines ||= {};run.outlines[side]=shot.outline;
          if(side==='east')run.herdShapes=shot.subjects;
          run.side=side;run.marks[side==='east'?'herd':'rail']=true;
          sound.effect('shutter');observation();
        }),action('다른 자리로 걷기',()=>field())],onClose:()=>field()});
    }
    function observation(){
      if(!phase('photo'))return;
      const side=run.side,choices=[action('오솔길로',()=>field())];
      if(both())choices.unshift(action('두 사진 맞대 보기',compare));
      else if(!run.sips)choices[0]=action('돌우물로 길 찾기',()=>field('둥근 돌우물은 두 목장 사이에 있어요.'));
      choices.push(action('목자가 가리킨 곳 보기',()=>shepherd(observation)));
      if(run.tier==='young')choices.push(action('쉬운 풀이 듣기',()=>sound.voice.say(CattleSound.reading)));
      show('photo',{eyebrow:'최온과 남긴 사진 · 출 9:6',title:sites[side]+(side==='east'?'을':'를')+' 기록했어요',photo:run.photos[side],choices,onClose:()=>field()});
    }
    function shepherd(back){
      run.shepherd=true;if(!save())return;
      show('shepherd',{eyebrow:'『탐험대 이야기』 샤론의 현장 통역',title:'목자가 짚은 두 방향',body:'목자가 빈 고삐가 걸린 서쪽 울타리와, 새끼 소가 어미 곁에 서 있는 동쪽 들을 차례로 가리켜요.',choices:[action('내 자리로',back)],onClose:back});
    }
    function water(){
      run.sips=run.bottle?2:1;if(!save())return;
      show('water',{eyebrow:'『탐험대 이야기』 여행자 보급',title:'휴의 물통을 채웠어요',body:run.bottle?'가죽 물병에 두 전망대에서 쓸 물이 들어 있어요.':'한 전망대에서 쓸 물이 들어 있어요. 담 아래 가죽 끈을 찾아 작업대로 가져가면 더 큰 물병을 만들 수 있어요.',
        choices:[action('목장으로 걷기',()=>field())],onClose:()=>field()});
    }
    function bench(){
      if(!phase('bench'))return;
      const choices=[];
      if(!run.hoisted)choices.push(action('도르래에 장비 상자 걸기',hoist));
      if(run.strap&&!run.bottle)choices.push(action('가죽 끈으로 물병 묶기',()=>{run.bottle=true;run.sips=2;sound.effect('pack');bench();}));
      choices.push(action('오솔길로',()=>field()));
      show('bench',{eyebrow:'『탐험대 이야기』 세 여행자의 짐',title:'도르래 작업대',body:[run.hoisted?'상자가 받침에 올라 있어요.':'도르래로 우리 장비 상자를 받침에 올려요.',run.bottle?'가죽 물병 · 두 전망대 분량':run.strap?'찾아온 가죽 끈을 물병 입구에 묶을 수 있어요.':'서쪽 담 아래 가죽 끈이 있어요.'],choices,onClose:()=>field()});
    }
    function hoist(){
      if(!phase('hoist'))return;
      show('hoist',{eyebrow:'『탐험대 이야기』 휴의 도구',title:'도르래 줄을 고정해요',
        tool:box=>{
          const guide=document.createElement('label'),meter=document.createElement('meter'),lock=document.createElement('button'),feedback=document.createElement('p');
          meter.min=0;meter.max=1;meter.className='cattle-rope';guide.append('줄의 장력 ',meter);
          const rig=document.createElement('div'),crate=document.createElement('i');
          rig.className='cattle-rig';rig.setAttribute('aria-hidden','true');rig.append(crate);
          box.append(rig);lock.className='cattle-tool-action';lock.type='button';lock.textContent='줄 고정하기';feedback.setAttribute('role','status');
          box.append(guide,lock,feedback);let t=0,last=performance.now(),request;
          const half={young:.22,middle:.16,older:.12}[run.tier];
          function draw(now){if(!document.hidden)t+=Math.min(now-last,100);last=now;meter.value=(1-Math.cos(t*.0026))/2;rig.style.setProperty('--load',(1-meter.value*2).toFixed(3)+'em');const ok=Math.abs(meter.value-.5)<=half;meter.dataset.ready=String(ok);guide.firstChild.textContent=ok?'가운데 홈 · 지금 고정 ':'줄의 장력 ';request=requestAnimationFrame(draw);}
          lock.onclick=()=>{if(Math.abs(meter.value-.5)>half){feedback.textContent='상자가 받침에 닿을 때 가운데 홈에서 다시 잡아요.';return;}run.hoisted=true;run.sips=run.bottle?2:1;sound.effect('pack');bench();};
          request=requestAnimationFrame(draw);return ()=>cancelAnimationFrame(request);
        },choices:[action('작업대로',bench)],onClose:bench});
    }
    function photoButtons(container,choose){
      const row=document.createElement('div');row.className='cattle-photos';container.append(row);
      for(const side of ['west','east']){
        const button=document.createElement('button'),img=document.createElement('img');
        button.type='button';button.setAttribute('aria-label',sites[side]+'에 표식 놓기');
        img.src=run.photos[side];img.alt='';button.append(img,document.createTextNode(sites[side]));button.onclick=()=>choose(side);row.append(button);
      }
    }
    function compare(message){
      if(!phase('compare'))return;
      if(run.tier==='middle'&&!run.shepherd){shepherd(compare);return;}
      if(run.marked){if(run.tier==='young')reveal();else evidence();return;}
      show('compare',{eyebrow:'온우의 기록판 · 출 9:6',title:'가축이 살아 있는 사진에 표식을 놓아요',
        tool:box=>photoButtons(box,side=>{
          if(side!=='east'){compare('빈 울타리와 고삐가 보여요. 두 사진을 다시 살펴봐요.');return;}
          stamp();
        }),body:message||'직접 찍은 두 사진을 나란히 살펴요.',choices:[action('다시 현장으로',()=>field())],onClose:()=>field()});
    }
    function stamp(){
      if(!phase('stamp'))return;
      const shapes=run.herdShapes?.length?run.herdShapes:[run.outlines.east];
      show('stamp',{eyebrow:'휴의 목장 표식 · 출 9:6',title:'내 사진에서 가축이 있는 자리를 짚어요',
        tool:box=>{
          const frame=document.createElement('button'),img=document.createElement('img'),pin=document.createElement('i'),hint=document.createElement('p');
          frame.type='button';frame.className='cattle-mark';frame.setAttribute('aria-label','사진 속 표식 위치 · 방향키로 움직이기');
          img.src=run.photos.east;img.alt='내가 찍은 동쪽 목장';pin.setAttribute('aria-hidden','true');
          frame.append(img,pin);box.append(frame,hint);hint.setAttribute('aria-live','polite');
          let [x,y]=run.pin||[.18,.77];
          function move(a,b){x=Math.min(1,Math.max(0,a));y=Math.min(1,Math.max(0,b));pin.style.left=x*100+'%';pin.style.top=y*100+'%';run.pin=[x,y];}
          move(x,y);
          frame.onclick=e=>{if(!e.detail)return;const r=img.getBoundingClientRect();move((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);save();};
          frame.onkeydown=e=>{const d={ArrowUp:[0,-.05],ArrowDown:[0,.05],ArrowLeft:[-.05,0],ArrowRight:[.05,0]}[e.key];if(d){e.preventDefault();move(x+d[0],y+d[1]);save();}};
          const fix=document.createElement('button');fix.className='cattle-tool-action';fix.type='button';fix.textContent='이 자리에 표식 붙이기';box.append(fix);
          fix.onclick=()=>{
            const onHerd=shapes.some(points=>{
              let inside=false;
              for(let i=0,j=points.length-1;i<points.length;j=i++){
                const [ax,ay]=points[i],[bx,by]=points[j];
                const dx=bx-ax,dy=by-ay;
                const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
                if(Math.hypot(x-ax-t*dx,y-ay-t*dy)<.018)return true;
                if((ay>y)!==(by>y)&&x<dx*(y-ay)/dy+ax)inside=!inside;
              }
              return inside;
            });
            if(!onHerd){hint.textContent='울타리 너머를 봐요. 어미 소 곁에 송아지가 있어요.';return;}
            run.marked=true;sound.effect('find');compare();
          };
        },choices:[action('두 사진으로',compare)],onClose:compare});
    }
    function evidence(message){
      if(!phase('evidence'))return;
      const older=run.tier==='older';
      const records=older?[{title:'들에서 실제로 일어난 차이',n:6},{title:'확인한 뒤 바로가 내린 결정',n:7}]:[{title:'바로가 사람을 보내 확인한 사실',n:7}];
      const item=records[run.links];
      if(!item){reveal();return;}
      const choices=[6,7].map(n=>action('출 9:'+n+' 읽기',()=>scroll(n,()=>evidence(),selected=>{
        if(selected!==item.n){evidence('이 절이 들의 결과인지, 사람을 보내 확인한 기록인지 다시 봐요.');return;}
        run.links++;run.marks[item.n===7?'king':'record']=true;sound.effect('find');evidence();
      })));
      choices.push(action('두 사진 펼치기',()=>show('pair',{title:'두 전망대의 사진',tool:box=>photoButtons(box,()=>evidence()),choices:[action('기록 고르기로',()=>evidence())]})));
      show('evidence',{eyebrow:'온우와 본문 대조 · '+(run.links+1)+'/'+records.length,title:item.title,body:message||'내 현장 기록을 뒷받침하는 절을 골라 붙여요.',choices});
    }
    function reveal(){
      if(!phase('reveal'))return;
      show('reveal',{eyebrow:'두 목장에서 왕궁으로',title:'바로는 확인한 뒤 어떻게 했을까요?',photo:run.photos.east,
        choices:[action('다섯째 재앙 영상 보기',()=>film(true)),action('왕궁 기록으로 보기',outcome)]});
    }
    function film(play){
      if(!phase('film'))return;
      show('film',{title:'두 목장과 왕궁의 보고',film:{src:(window.GoshenPacked?'./':'../../')+'videos/exodus-palace/05.mp4',label:'다섯째 재앙',at:run.filmAt,muted:sound.muted,play,ended:outcome,
        errorText:'왕궁 기록에서도 결말을 볼 수 있어요.',progress(t){const sec=Math.floor(t);if(screen==='film'&&run.filmAt!==sec){run.filmAt=sec;save();}}},
        choices:[action('왕궁 기록으로 보기',outcome)],onClose:reveal});
    }
    function outcome(){
      if(!phase('outcome'))return;
      show('outcome',{eyebrow:'왕궁 · 출 9:7',title:'보고를 받은 바로',photo:art('cattle-king'),body:outcomeText,
        choices:[action('가족 카드에 담기',()=>{run.marks.king=true;run.reward={part:'cattle-wheel',entry:'cattle-pastures'};family();}),action('출 9:7 펼치기',()=>scroll(7,outcome))]});
    }
    function family(){
      if(!phase('family'))return;
      show('family',{eyebrow:'1분 가족 카드 · 타임머신 부속 1개 · 도감 기록 1개',title:'휴가 찍은 이스라엘의 들',photo:run.photos.east,body:run.tier==='older'?'도감 덧글 · 출 9:6과 9:7을 두 기록에 연결했어요.':undefined,
        source:'출애굽기 9:6',question:'어느 백성의 가축이 한 마리도 죽지 않았나요?',choices:[
          action('말씀 인장 · 출 9:6',()=>{run.marks.record=true;if(save())scroll(6,family);}),
          action('여섯째 재앙으로',()=>location.assign(palace('#palace-kiln'))),action('목장 다시 걷기',()=>field())]});
    }
    function act(){
      if(!run||screen||!frame?.near)return;
      idle=performance.now();run.checkpoint={x:frame.x,z:frame.z};
      switch(frame.near){
        case 'west':case 'east':viewpoint(frame.near);break;
        case 'lookout':viewpoint('east');break;
        case 'strap':run.strap=true;save();sound.effect('find');tell('가죽 끈을 챙겼어요. 도르래 작업대에서 물병을 묶을 수 있어요.');break;
        case 'bench':bench();break;
        case 'water':water();break;
      }
    }
    function tick(next){
      frame=next;if(!run||screen||document.hidden)return;
      const region=next.near==='bench'?'pulley':next.region==='river'?'egypt':next.region==='bank'?'goshen':'lane';
      sound.frame({...next,region});
      if(next.moving)run.pos={x:next.x,z:next.z};
      if(next.seenByGuard&&performance.now()>grace){
        run.pos={...(run.checkpoint||CattleScenery.start)};world.restore(run.pos);world.hide(false);hidden=false;
        grace=performance.now()+3000;sound.effect('knock');tell('앗, 꿀밤! 마지막으로 살핀 자리에서 다시 걸어요.');save();
      }else if(next.moving&&performance.now()-lastSave>1200)save();
      hud();
    }
    ui.bind({move:(x,y)=>world.move(x,y),hide:value=>{hidden=value;world.hide(value);},act,notes,hint:help,mute:()=>{sound.setMuted(!sound.muted);hud();}});
    window.addEventListener('storage',event=>{if(event.key===key&&run)save();},options);
    window.addEventListener('pagehide',save,options);
    document.addEventListener('visibilitychange',()=>{world.move(0,0);syncSound();if(document.hidden)save();},options);
    if(!run)menu();
    else{
      world.setTier(run.tier);world.restore(run.pos);
      const restore={field,view:()=>run.draft?viewpoint(run.draft.side):field(),photo:observation,bench,hoist,compare,stamp,evidence,reveal,film:()=>film(false),outcome,family};
      (Object.hasOwn(restore,run.phase)?restore[run.phase]:field)();
    }
    return {frame:tick,dispose(){save();events.abort();}};
  }
  window.CattleMission={start};
})();
