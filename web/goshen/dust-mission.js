/* 08. 여행자는 목자의 우리에서 관찰하고 왕궁에서 기록한다. */
(function(){
  'use strict';
  const key='bo_dust_field_v1', ages={young:'8~10세',middle:'11~14세',older:'15~17세'};
  const verses={
    '8:16':'여호와께서 모세에게 이르시되 아론에게 명하기를 네 지팡이를 들어 땅의 티끌을 치라 하라 그것이 애굽 온 땅에서 이가 되리라',
    '8:17':'그들이 그대로 행할쌔 아론이 지팡이를 잡고 손을 들어 땅의 티끌을 치매 애굽 온 땅의 티끌이 다 이가 되어 사람과 생축에게 오르니',
    '8:18':'술객들이 자기 술법으로 이같이 행하여 이를 내려 하였으나 못하였고 이는 사람과 생축에게 있은지라',
    '8:19':'술객이 바로에게 고하되 이는 하나님의 권능이니이다 하나 바로의 마음이 강퍅케 되어 그들을 듣지 아니하였으니 여호와의 말씀과 같더라'
  };
  const credit='성경전서 개역한글판 © 대한성서공회 1961';
  const aftermath='요술사들도 요술로 작은 벌레인 이를 생기게 하려 했지만 하지 못했어요. 요술사들은 바로에게 이것이 하나님의 권능이라고 말했어요. 그러나 바로의 마음이 완악하게 되어 그들의 말을 듣지 않았어요. 여호와께서 말씀하신 대로였어요.';
  const labels={soil:'티끌 확대경 열기',alcove:'담 틈에서 확대하기',worker:'일꾼의 손짓 살피기',bench:'여행자 작업대',shade:'천 그늘 살피기',court:'문 앞 기록대 살피기'};
  const art=name=>window.DustClips?.[name]||'../assets/palace-watch/'+name+'.jpg';
  const action=(label,run)=>({label,run});
  const palace=()=>(window.GoshenPacked?'./':'../')+'index.html#palace-dust';
  function priorRecords(){
    const records=[];
    for(const [name,title] of [['bo_frog_yard_v1','반죽 그릇 사진'],['bo_riverbank_v1','강기슭 사진']]){
      try{
        const photo=JSON.parse(localStorage.getItem(name))?.photo;
        const src=typeof photo==='string'?photo:photo?.image;
        if(typeof src==='string'&&src.startsWith('data:image/jpeg;base64,'))records.push({src,title});
      }catch(_){}
    }
    try{
      const palace=JSON.parse(localStorage.getItem('bo_demo_v1'))?.palace;
      if(!records.some(r=>r.title==='반죽 그릇 사진')&&palace?.frogMarks?.dough)
        records.push({title:'왕궁 수첩 · 반죽판',text:'출 8:3 · 반죽판 위의 개구리'});
      if(!records.some(r=>r.title==='강기슭 사진')&&palace?.firstMarks?.includes('bank'))
        records.push({title:'왕궁 수첩 · 강기슭',text:'출 7:24 · 강가에 쌓인 흙'});
    }catch(_){}
    return records;
  }
  function start({world,ui,sound}){
    let raw=null,run,screen='',frame,hidden=false,signature='',feedback='',until=0,idle=0,grace=0,written=0,locked=false,full=false;
    try{raw=localStorage.getItem(key);run=JSON.parse(raw);}catch(_){}
    if(!run||!Object.hasOwn(ages,run.tier))run=null;
    const signals=new AbortController(),options={signal:signals.signal};
    function show(id,data){
      screen=id;world.setPaused(true);sound.voice.stop();sound.pause(true);
      ui.hud({visible:false});ui.panel(data);
      if(['lens','bench','court'].includes(id)){sound.frame({region:id,moving:false});sound.pause(document.hidden);}
    }
    function save(){
      if(!run||locked)return false;
      try{
        if(localStorage.getItem(key)!==raw){
          locked=true;show('conflict',{title:'다른 창에 새 기록이 있어요',choices:[action('이어진 탐사 열기',()=>location.reload())]});return false;
        }
        const value=JSON.stringify(run);if(value!==raw)localStorage.setItem(key,value);raw=value;full=false;
      }catch(_){full=true;}
      written=performance.now();return true;
    }
    function stage(id){run.phase=id;return save();}
    function message(text){feedback=text;until=performance.now()+4500;idle=performance.now();signature='';}
    function field(){
      if(!stage('field'))return;
      screen='';ui.closePanel();world.setPaused(false);sound.pause(document.hidden);
      signature='';idle=performance.now();paint();
    }
    function task(){
      if(run.reward)return '수첩에서 내 사진과 가족 카드 다시 보기';
      if(!run.photo)return '우리 앞 흙에서 움직이는 것 찾아보기';
      if(run.tier==='middle'&&!run.worker)return '우리 옆 일꾼의 손짓 살피기';
      if(frame?.near==='court')return '파란 깃발 아래 낮은 기록대 살피기';
      return frame?.x>5.65?'왼쪽 큰 문 앞 · 파란 깃발 아래로':'오른쪽 큰 문 앞 · 파란 깃발 아래로';
    }
    function paint(){
      if(!run||screen||locked)return;
      const now=performance.now(),label=labels[frame?.near];
      const hud={visible:true,tier:run.tier,actor:'『탐험대 이야기』 휴',objective:task(),looking:false,
        action:label||'가까이 가기',near:!!label,actionDisabled:!label,hidden,muted:sound.muted,timing:null,
        bagGlow:now-idle>={young:20000,middle:25000,older:30000}[run.tier],
        feedback:full?'저장 공간이 부족해요. 열린 탐사는 계속할 수 있어요.':now<until?feedback:''};
      const next=JSON.stringify(hud);if(next!==signature){signature=next;ui.hud(hud);}
    }
    function scroll(ref,back,attach){
      const choices=[action('두루마리 닫기',back)];
      if(attach)choices.unshift(action('이 절을 내 기록에 잇기',attach));
      show('verse',{eyebrow:'말씀 두루마리 · 읽기 전용',title:'출애굽기 '+ref,verse:verses[ref],
        source:{text:credit,url:'https://www.bskorea.or.kr/bible/korbibReadpage.php?linkBible=BHANexo0080'+ref.slice(-2)},choices,onClose:back});
    }
    function menu(){
      const choices=Object.entries(ages).map(([tier,label])=>action(label,()=>{
        run={tier,phase:'field',pos:{...DustScenery.start},lens:[.28,.68],marks:{},links:[],photo:'',lamp:false,wick:false,worker:false,filmAt:0,reward:null};
        world.setTier(tier);world.restore(run.pos);field();
      }));
      choices.push(action(sound.muted?'소리 켜기':'소리 끄기',()=>{sound.setMuted(!sound.muted);menu();}));
      show('menu',{eyebrow:'셋째 재앙 · 출 8:16–19',title:'티끌과 술객의 증언',body:'왼쪽 우리에서 염소가 기둥에 몸을 비벼요. 휴와 발밑을 들여다보세요.',choices});
    }
    function notes(){
      const earlier=priorRecords(),choices=[action('현장으로',field)];
      for(const entry of earlier){
        const label=earlier.length===1&&entry.src?'지난 탐사 사진 펼치기':entry.title+' 펼치기';
        choices.push(action(label,()=>show('prior',{eyebrow:'휴의 지난 탐험 수첩',title:entry.title,photo:entry.src,body:entry.text,
          choices:[action('이번 수첩으로',notes)],onClose:notes})));
      }
      if(run.photo)choices.push(action('명령의 말씀 · 출 8:16',()=>scroll('8:16',notes)));
      if(run.reward)choices.unshift(action('내 가족 카드',family));
      choices.push(action('기존 왕궁 수첩으로',()=>location.assign(palace())));
      show('notes',{title:'우리와 왕궁의 기록',eyebrow:'『탐험대 이야기』 휴',photo:run.photo,
        body:[run.lamp?'내 장비 · 기름 등불':'',run.worker?'일꾼이 가리킨 파란 깃발 아래 기록대':'',...run.links.map(l=>'출 '+l.ref+' · '+l.label)].filter(Boolean),choices,onClose:field});
    }
    function help(){
      const choices=[action('탐사 계속',field)];
      if(run.tier==='young')choices.push(action('쉬운 풀이 듣기',()=>sound.voice.say(DustSound.reading)));
      show('help',{eyebrow:'『탐험대 이야기』 가방 속 샤론',title:'휴와 어디를 볼까요?',
        body:task()+'.',choices,onClose:field});
    }
    function lens(){
      if(!stage('lens'))return;
      show('lens',{eyebrow:'휴의 확대경 · 출 8:17',title:'흙 위에서 움직이는 것은?',
        tool:box=>DustTools.lens(box,{lamp:run.lamp,pos:run.lens,focus:run.focus??.22,tier:run.tier,
          turn(value){run.focus=value;},
          move(pos){run.lens=pos;if(performance.now()-written>450)save();},
          shot(src){run.photo=src;run.marks.ground=true;sound.effect('shutter');observation();}}),
        choices:[action('우리로 돌아가기',field)],onClose:field});
    }
    function observation(){
      if(!stage('photo'))return;
      const choices=[action('마당으로 걷기',field),action('출 8:17 펼치기',()=>scroll('8:17',observation))];
      if(run.tier==='young')choices.push(action('쉬운 풀이 듣기',()=>sound.voice.say(DustSound.reading)));
      show('photo',{eyebrow:'최온과 찾은 티끌 · 출 8:16–17',title:'확대경에 담긴 이',photo:run.photo,
        photoAlt:'휴가 렌즈를 옮겨 찍은 작은 이',body:DustSound.reading,choices,onClose:field});
    }
    function bench(){
      if(!stage('bench'))return;
      if(run.lamp){show('bench',{eyebrow:'『탐험대 이야기』 휴의 장비',title:'기름 등불을 챙겼어요',body:'이제 흙을 볼 때 더 넓은 곳까지 환하게 보여요.',choices:[action('등불 들고 걷기',field)],onClose:field});return;}
      if(run.wickSet){
        show('bench',{eyebrow:'『탐험대 이야기』 휴의 작업대',title:'심지 길이 맞추기',
          tool:box=>DustTools.fitWick(box,{tier:run.tier,done(){run.lamp=true;sound.effect('pack');bench();}}),
          choices:[action('나중에 마저 만들기',field)],onClose:field});return;
      }
      show('bench',{eyebrow:'『탐험대 이야기』 휴의 작업대',title:'등잔에 심지 끼우기',
        tool:box=>DustTools.workbench(box,{held:run.wick,select(){run.wick=true;save();},done(){run.wickSet=true;bench();}}),
        choices:[action('나중에 만들기',field)],onClose:field});
    }
    function worker(){
      run.worker=true;if(!save())return;
      show('worker',{eyebrow:'『탐험대 이야기』 샤론의 통역',title:'일꾼이 짚은 두 곳',photo:art('shepherd'),photoAlt:'어깨를 긁는 목자와 기둥에 몸을 비비는 염소',
        body:'일꾼이 먼저 우리를, 다음에는 오른쪽 큰 문 앞을 가리켜요. 파란 깃발 아래 낮은 기록대가 있어요.',choices:[action('기록대로 걷기',field)],onClose:field});
    }
    function reveal(){
      if(!stage('reveal'))return;
      show('reveal',{eyebrow:'휴의 현장 기록',title:'그 뒤 왕궁에서는?',photo:run.photo,
        choices:[action('셋째 재앙 영상 보기',()=>film(true)),action('왕궁의 기록으로 보기',outcome)]});
    }
    function film(play){
      if(!stage('film'))return;
      show('film',{eyebrow:'셋째 재앙 · 출 8:16–19',title:'우리에서 왕궁까지',
        film:{src:(window.GoshenPacked?'./':'../../')+'videos/exodus-palace/03.mp4',label:'셋째 재앙 · 우리에서 왕궁까지',errorText:'영상을 불러오지 못했어요. 왕궁의 기록에서 뒷이야기를 볼 수 있어요.',
          at:run.filmAt,muted:sound.muted,play,ended:outcome,progress(seconds){const at=Math.floor(seconds);if(screen==='film'&&run.filmAt!==at){run.filmAt=at;save();}}},
        choices:[action('왕궁의 기록으로 보기',outcome)],onClose:reveal});
    }
    function outcome(){
      if(!stage('outcome'))return;
      show('outcome',{eyebrow:'왕궁 · 출 8:18–19',title:'그 말을 들은 바로',photo:art('dust-king'),photoAlt:'왕궁에 앉아 있는 바로',body:aftermath,
        choices:[action('가족 카드에 붙이기',()=>{run.reward={part:'dust-lens',entry:'dust-testimony'};family();}),
          action('출 8:19 펼치기',()=>scroll('8:19',outcome))]});
    }
    function family(){
      if(!stage('family'))return;
      show('family',{eyebrow:'1분 가족 카드 · 타임머신 부속 1개 · 도감 기록 1개',title:'휴가 확대한 한 줌의 흙',photo:run.photo,
        body:run.tier==='older'?'도감 덧글 · 술객의 증언과 바로의 반응을 출 8:19에 연결했어요.':'',
        verse:run.tier==='young'?undefined:verses['8:19'],source:run.tier==='young'?'출애굽기 8:19':'출애굽기 8:19 · '+credit,
        question:'술객들은 이 일이 누구의 권능이라고 말했나요?',choices:[action('넷째 재앙 고센으로',()=>location.assign(location.pathname)),
          action('말씀 인장 · 출 8:19',()=>scroll('8:19',family)),action('우리 다시 걷기',field)]});
    }
    function court(note){
      if(!run.photo||(run.tier==='middle'&&!run.worker)){
        show('court',{title:'파란 깃발 아래 기록대',body:task()+'.',choices:[action('우리로 걷기',field)],onClose:field});return;
      }
      if(!stage('court'))return;
      if(run.tier==='young'){
        show('court',{eyebrow:'온우의 기록 · 출 8:18–19',title:'우리에서 왕궁으로',photo:art('magicians'),photoAlt:'바로 앞에 선 술객들',
          choices:[action('사진 기록 잇기',reveal),action('마당으로 걷기',field)],onClose:field});return;
      }
      const older=run.tier==='older';
      const records=older?[
        {label:'술객들이 인정한 일',ref:'8:19',person:'술객',mark:'testimony'},
        {label:'말을 들은 뒤의 반응',ref:'8:19',person:'바로',mark:'king'}
      ]:[
        {label:'술객들이 시도한 일',ref:'8:18',person:'술객',mark:'court'},
        {label:'술객이 바로에게 전한 말',ref:'8:19',person:'술객',mark:'testimony'}
      ];
      const item=records[run.links.length];
      if(!item){reveal();return;}
      const choices=['8:18','8:19'].map(ref=>action('출 '+ref+' 펼치기',()=>scroll(ref,()=>court(),()=>{
        if(ref!==item.ref){court('그 대목에서 누가 무엇을 했는지 다시 살펴봐요.');return;}
        choosePerson();
      })));
      choices.push(action('마당으로 걷기',field));
      const image=art(item.person==='바로'?'dust-king':'magicians');
      show('court',{eyebrow:'온우와 기록 대조 · '+(run.links.length+1)+'/2',title:item.label,photo:image,body:note||'이 장면의 근거를 두루마리에서 찾아요.',choices,onClose:field});
      function choosePerson(note){
        const choices=['술객','바로'].map(person=>action(person+'의 기록에 붙이기',()=>{
          if(person!==item.person){choosePerson('말한 사람과 말을 들은 사람을 구별해 봐요.');return;}
          run.marks[item.mark]=true;run.links.push({ref:item.ref,label:item.label});sound.effect('find');court();
        }));
        choices.push(action('본문 다시 읽기',()=>scroll(item.ref,()=>choosePerson())));
        show('court',{eyebrow:'휴의 왕궁 기록 · 출 '+item.ref,title:item.label,photo:image,body:note||'방금 읽은 대목을 누구의 기록에 붙일까요?',choices});
      }
    }
    function act(){
      if(!run||screen||locked||!frame?.near)return;
      idle=performance.now();run.checkpoint={...run.pos};
      switch(frame.near){
        case 'soil':case 'alcove':lens();break;
        case 'bench':bench();break;
        case 'shade':run.wick=true;save();sound.effect('pack');message('천 그늘에서 여분의 심지를 챙겼어요.');break;
        case 'worker':worker();break;
        case 'court':court();break;
      }
    }
    function tick(next){
      frame=next;if(!run||screen||locked||document.hidden)return;
      const region=next.near==='court'?'court':['bench','shade'].includes(next.near)?'bench':next.region==='river'?'soil':'lane';
      sound.frame({...next,region});
      if(next.moving){run.pos={x:next.x,z:next.z};idle=performance.now();}
      if(next.seenByGuard&&performance.now()>grace){
        run.pos={...(run.checkpoint||DustScenery.start)};world.restore(run.pos);hidden=false;world.hide(false);
        grace=performance.now()+3000;sound.effect('knock');message('앗, 꿀밤! 방금 살핀 곳에서 다시 걸어요.');save();
      }else if(next.moving&&performance.now()-written>1000)save();
      paint();
    }
    ui.bind({move:(x,y)=>world.move(x,y),hide:value=>{hidden=value;world.hide(value);},act,notes,hint:help,mute:()=>{sound.setMuted(!sound.muted);paint();}});
    window.addEventListener('storage',e=>{if(e.key===key&&run)save();},options);
    window.addEventListener('pagehide',save,options);
    document.addEventListener('visibilitychange',()=>{
      world.move(0,0);sound.pause(document.hidden||!!screen&&!['lens','bench','court'].includes(screen));if(document.hidden)save();
    },options);
    if(!run)menu();
    else{
      world.setTier(run.tier);world.restore(run.pos);
      const resume={field,lens,bench,photo:observation,court,reveal,film:()=>film(false),outcome,family};
      (Object.hasOwn(resume,run.phase)?resume[run.phase]:field)();
    }
    return {frame:tick,dispose(){save();signals.abort();}};
  }
  window.DustMission={start};
})();
