/* 07. 이미 벌어진 둘째 재앙을 운하와 빵 굽는 마당에서 목격한다. */
(function () {
  'use strict';
  const key='bo_frog_yard_v1';
  const ages={young:'8~10세',middle:'11~14세',older:'15~17세'};
  // 이 미션에 표시하는 출 8:6, 10, 12–15는 개역한글판(1961)과 글자 단위로 대조했다.
  const verses=BO.palaceFrogVerses;
  const steps=[['모세의 간구','8:12'],['하나님의 응답','8:13'],['바로의 반응','8:15']];
  const credit='성경전서 개역한글판 © 대한성서공회 1961';
  const warning='하나님은 바로가 여전히 백성을 보내지 않으면 개구리가 집 안에까지 올라올 것이라고 모세를 통해 경고하셨어요.';
  const aftermath='여호와께서 모세의 말대로 하시니 개구리가 집과 마당과 밭에서 나와 죽었어요. 그러나 바로는 숨을 쉴 수 있게 되자 마음을 완강하게 하여 모세와 아론의 말을 듣지 않았어요. 여호와께서 말씀하신 대로였어요.';
  const item=(label,run)=>({label,run});
  const main=hash=>location.assign((window.GoshenPacked?'./':'../')+'index.html'+hash);
  function start({world,ui,sound}) {
    let raw,run,panel='',frame,hidden=false,looking=false,stale=false,storageFull=false;
    let idle=performance.now(),lastWrite=0,grace=0,message='',messageEnds=0,previousHud='';
    try {raw=localStorage.getItem(key);run=JSON.parse(raw);} catch (_) {raw=null;}
    if(!run || !Object.hasOwn(ages,run.tier))run=null;
    const signals=new AbortController();
    function show(id,options) {
      panel=id;world.setPaused(true);sound.voice.stop();sound.pause(true);
      ui.hud({visible:false});ui.panel(options);
    }
    function save(){
      if(!run||stale)return false;
      try{
        if(localStorage.getItem(key)!==raw){
          stale=true;show('conflict',{title:'다른 창에 새 기록이 있어요',choices:[item('이어진 탐사 열기',()=>location.reload())]});return false;
        }
        const json=JSON.stringify(run);
        if(json!==raw)localStorage.setItem(key,json);
        raw=json;storageFull=false;
      }catch(_){storageFull=true;}
      lastWrite=performance.now();
      return true;
    }
    function hint(text){message=text;messageEnds=performance.now()+4300;idle=performance.now();previousHud='';}
    function field(){
      panel='';ui.closePanel();world.setPaused(false);
      looking=run.phase==='look';world.inspectBowl(looking,run.angle||0);
      sound.pause(document.hidden);idle=performance.now();previousHud='';paint();
    }
    function scroll(ref,back,attach) {
      const choices=[item('두루마리 닫기',back)];
      if(attach)choices.unshift(item('이 대목 잇기',attach));
      show('verse',{eyebrow:'말씀 두루마리 · 읽기 전용',title:'출애굽기 '+ref,verse:verses[ref],
        source:{text:credit,url:'https://www.bskorea.or.kr/bible/korbibReadpage.php?linkBible=BHANexo008'+ref.split(':')[1].padStart(3,'0')},
        choices,onClose:back});
    }
    function menu(){
      const choices=Object.entries(ages).map(([tier,label])=>item(label,()=>{
        run={tier,phase:'field',pos:{...FrogScenery.start},canal:false,bowl:false,baker:false,shoes:false,plank:false,
          photo:'',date:1,dateRead:false,linked:[],reward:null};
        world.setTier(tier);world.restore(run.pos);if(save())field();
      }));
      choices.push(item(sound.muted?'소리 켜기':'소리 끄기',()=>{sound.setMuted(!sound.muted);menu();}));
      show('menu',{eyebrow:'둘째 재앙 · 출 8:1–4',title:'개구리가 들어온 집',body:[warning,'휴와 운하에서 빵 굽는 마당까지 걸어 보세요.'],choices});
    }
    function ready(){return run.canal && !!run.photo && (run.tier!=='middle'||run.baker);}
    function task(){
      if(looking)return '왼손으로 그릇을 둘러보고 한 장 찍어요';
      if(run.reward)return '수첩에서 내 가족 카드 다시 보기';
      if(!run.canal && !run.bowl)return '물가와 빵 굽는 마당을 살펴보세요';
      if(!run.canal)return '운하의 물가도 둘러보세요';
      if(!run.photo)return '빵 굽는 마당에서 반죽 그릇 안 들여다보기';
      if(run.tier==='middle'&&!run.baker)return '골목 일꾼에게 날짜 눈금 묻기';
      return '수첩에 내 사진 붙이기';
    }
    function label(){
      if(looking)return '그릇 사진 찍기';
      return ({canal:'운하 살피기',bowl:'반죽 그릇 들여다보기',baker:'일꾼의 손짓 보기',
        shoes:run.shoes?'갈대 덧신 살피기':'갈대 덧신 챙기기',plank:'나무 발판 건너 보기'})[frame?.near];
    }
    function paint(){
      if(!run||panel||stale)return;
      const now=performance.now(),action=label();
      const data={visible:true,tier:run.tier,actor:'『탐험대 이야기』 휴',objective:task(),looking,
        action:action||'가까이 가기',actionDisabled:!action,near:!!action,hidden,muted:sound.muted,
        bagGlow:now-idle>={young:20000,middle:25000,older:30000}[run.tier],
        feedback:storageFull?'이 기기의 저장 공간이 부족해요. 열린 탐사는 계속할 수 있어요.':now<messageEnds?message:'',timing:null};
      const signature=JSON.stringify(data);
      if(previousHud!==signature){ui.hud(data);previousHud=signature;}
    }
    function notes(){
      const places=[run.canal&&'운하 물가',run.bowl&&'반죽 그릇',run.shoes&&'갈대 덧신',run.plank&&'젖은 발판'].filter(Boolean);
      const choices=[item('현장으로',field)];
      if(run.reward)choices.unshift(item('내 가족 카드',family));
      else if(ready())choices.unshift(item('사진 기록 잇기',record));
      if(run.canal)choices.push(item('운하의 말씀 · 출 8:6',()=>scroll('8:6',notes)));
      choices.push(item('기존 왕궁 수첩으로',()=>main('#palace-frogs')));
      show('notes',{eyebrow:'휴의 탐험 수첩',title:'운하와 빵 굽는 마당',body:places.join(' · ')||'아직 살펴본 장소가 없어요.',photo:run.photo,choices,onClose:field});
    }
    function help(){
      show('bag',{eyebrow:'『탐험대 이야기』 가방 속 샤론',title:'휴와 어디를 볼까요?',body:task()+'.',
        clue:!run.photo&&run.tier==='young'?'bowl':null,choices:[item('다시 살피기',field)],onClose:field});
    }
    function record(){
      if(run.reward){family();return;}
      if(!ready()){field();return;}
      run.phase='record';if(!save())return;
      if(run.tier==='young')reveal();
      else if(run.tier==='middle')dateBoard();
      else timeline();
    }
    function dateBoard(note){
      const days=['어제','오늘','내일'];
      const choices=[
        item('출 8:10 펼치기',()=>{run.dateRead=true;if(save())scroll('8:10',dateBoard);}),
        item('이 날짜 기록',()=>{
          if(!run.dateRead){dateBoard('온우와 출 8:10을 먼저 읽어 봐요.');return;}
          if(days[run.date]!=='내일'){dateBoard('바로가 정한 때를 말씀에서 다시 찾아봐요.');return;}
          reveal();
        })];
      show('date',{eyebrow:'『탐험대 이야기』 휴의 날짜 눈금',title:'바로가 요청한 때',body:note||'일꾼이 짚어 준 눈금을 밀어 말씀과 맞춰 보세요.',photo:run.photo,
        dial:{days,value:run.date,change(value){run.date=value;save();}},choices});
    }
    function timeline(note){
      const pos=run.linked.length;
      if(pos>=steps.length){reveal();return;}
      const choices=['8:13','8:15','8:12'].filter(r=>!run.linked.includes(r)).map(ref=>item('출 '+ref+' 살피기',()=>{
        scroll(ref,timeline,()=>{
          if(ref!==steps[pos][1]){timeline('이 절이 가리키는 장면을 다시 살펴봐요.');return;}
          run.linked.push(ref);if(save())timeline();
        });
      }));
      show('sequence',{eyebrow:'온우의 기록 대조 · '+(pos+1)+'/3',title:steps[pos][0],photo:run.photo,
        body:[note||'사진에 이어질 대목을 두루마리에서 찾아요.',run.linked.map(r=>'출 '+r).join(' · ')].filter(Boolean),choices});
    }
    function reveal(){
      run.phase='reveal';if(!save())return;
      show('reveal',{eyebrow:'휴의 현장 기록',title:'그 뒤에는 어떻게 되었을까요?',photo:run.photo,
        choices:[item('개구리 재앙 영상 보기',()=>film(true)),item('마당의 기록으로 보기',outcome)]});
    }
    function film(play){
      run.phase='film';if(!save())return;
      show('film',{eyebrow:'둘째 재앙 · 출 8:1–15',title:'개구리가 뒤덮은 집',
        film:{src:(window.GoshenPacked?'./':'../../')+'videos/exodus-palace/02.mp4',
          muted:sound.muted,at:run.filmAt||0,play,ended:outcome,
          progress(seconds){if(panel!=='film')return;const at=Math.floor(seconds);if(run.filmAt!==at){run.filmAt=at;save();}}},
        choices:[item('마당의 기록으로 보기',outcome),item('영상 다시 열기',()=>{run.filmAt=0;film(true);})],onClose:reveal});
    }
    function outcome(){
      run.phase='outcome';if(!save())return;
      show('outcome',{eyebrow:'장면 기록 · 출 8:12–15',title:'재앙이 그친 뒤',body:aftermath,
        photo:window.FrogClips?.yard||'../assets/palace-watch/frog-yard.jpg',photoAlt:'재앙이 그친 마당과 들로 난 문',
        choices:[item('가족 카드에 내 사진 담기',()=>{
          run.reward={part:'frog-yard',entry:'kneading-bowl'};run.phase='family';if(save()){sound.effect('done');family();}
        }),item('마당의 기록 · 출 8:14',()=>scroll('8:14',outcome)),item('결말의 말씀 · 출 8:15',()=>scroll('8:15',outcome))]});
    }
    function family(){
      const choices=[item('말씀 인장 · 출 8:12',()=>scroll('8:12',family)),item('말씀 인장 · 출 8:13',()=>scroll('8:13',family)),
        item('셋째 재앙으로',()=>location.assign('?mission=dust')),item('운하로 다시 걷기',()=>{run.phase='revisit';if(save())field();})];
      show('family',{eyebrow:'1분 가족 카드 · 타임머신 부속 1개 · 도감 기록 1개',title:'반죽 그릇에서 찍은 한 장',photo:run.photo,
        photoAlt:'휴가 직접 들여다보고 찍은 반죽 그릇',verse:run.tier==='young'?undefined:verses['8:13'],
        source:run.tier==='young'?'출 8:12–13 · 모세가 간구한 뒤의 마당':'출애굽기 8:13 · '+credit,
        question:'모세의 간구에 누가 응답하셨나요?',choices});
    }
    function shotPage(photo){
      show('photo',{eyebrow:'휴가 그릇 가까이에서 찍은 사진',title:'내 렌즈에 담긴 개구리',photo,
        choices:[item(ready()?'사진 기록 잇기':'탐사 계속',ready()?record:stepBack),item('다른 쪽에서 다시 보기',()=>{run.phase='look';if(save())field();})]});
    }
    function fieldAfterReplay(photo){
      run.phase='revisit';if(save())show('replay',{title:'다시 찍어 본 그릇',photo,choices:[item('마당으로 걷기',field),item('내 가족 카드',family)]});
    }
    function stepBack(){
      run.phase=run.reward?'revisit':'field';if(save())field();
    }
    function act(){
      if(!run||panel)return;
      idle=performance.now();
      if(looking){
        const shot=world.captureEvidence();
        sound.effect('shutter');world.inspectBowl(false);looking=false;
        if(!run.reward)run.photo=shot.image;
        if(run.reward){fieldAfterReplay(shot.image);return;}
        run.phase='photo';if(save())shotPage(run.photo);return;
      }
      switch(frame?.near){
        case 'canal':
          run.canal=true;run.checkpoint={...run.pos};sound.effect('find');if(!save())return;
          show('canal',{eyebrow:'최온의 관찰 · 출 8:5–6',title:'물가에 모인 개구리',body:FrogSound.reading,
            choices:[item(ready()?'사진 기록 잇기':'마당으로 걷기',ready()?record:field),item('쉬운 풀이 듣기',()=>sound.voice.say(FrogSound.reading)),item('출 8:6 펼치기',()=>scroll('8:6',field))],onClose:field});break;
        case 'bowl':
          run.bowl=true;run.angle=0;run.checkpoint={...run.pos};run.phase='look';if(save())field();break;
        case 'baker':
          run.baker=true;if(!save())return;
          show('baker',{eyebrow:'『탐험대 이야기』 가방 속 샤론의 통역',title:'일꾼이 짚은 날짜 눈금',
            body:'휴의 수첩에 날짜 눈금을 그렸어요. 온우와 말씀을 펼쳐 바로가 정한 때를 찾아봐요.',
            choices:[item(ready()?'사진 기록 잇기':'마당으로 걷기',ready()?record:field)],onClose:field});break;
        case 'shoes':run.shoes=true;sound.effect('pack');hint('휴가 갈대 덧신을 신었어요.');save();break;
        case 'plank':
          if(!run.shoes){world.restore(run.checkpoint||FrogScenery.start);run.pos={...(run.checkpoint||FrogScenery.start)};hint('발판이 미끄러워요. 갈대 덧신을 챙겨요.');}
          else{run.plank=true;run.pos={x:7.0,z:1.95};world.restore(run.pos);grace=performance.now()+2400;sound.effect('find');hint('휴가 덧신을 신고 발판 건너편에 섰어요.');}
          save();break;
      }
    }
    function tick(next){
      frame=next;if(!run||panel||stale||document.hidden)return;
      const region=looking?'bowl':({river:'canal',bank:'yard',lane:'lane'})[next.region];
      sound.frame({...next,region});
      if(looking && next.lookAngle!==run.angle){run.angle=next.lookAngle;if(performance.now()-lastWrite>750)save();}
      if(next.moving){idle=performance.now();run.pos={x:next.x,z:next.z};}
      if(!looking&&next.seenByGuard&&performance.now()>grace){
        run.pos={...(run.checkpoint||FrogScenery.start)};world.restore(run.pos);
        hidden=false;world.hide(false);grace=performance.now()+3000;
        sound.effect('knock');hint('앗, 꿀밤! 방금 본 자리에서 다시 걸어요.');save();
      }
      if(next.moving && performance.now()-lastWrite>1200)save();
      paint();
    }
    ui.bind({move:(x,y)=>{if(looking&&(x||y))idle=performance.now();world.move(x,y);},hide:v=>{if(!looking){hidden=v;world.hide(v);}},
      act,leaveLook:stepBack,notes,hint:help,mute:()=>{sound.setMuted(!sound.muted);paint();}});
    const options={signal:signals.signal};
    window.addEventListener('pagehide',save,options);
    window.addEventListener('storage',e=>{if(e.key===key&&run)save();},options);
    document.addEventListener('visibilitychange',()=>{world.move(0,0);sound.pause(document.hidden||!!panel);if(document.hidden)save();},options);
    if(!run)menu();
    else{
      world.setTier(run.tier);world.restore(run.pos);
      if(run.phase==='family'&&run.reward)family();
      else if(run.phase==='photo'&&run.photo)shotPage(run.photo);
      else if(run.phase==='reveal')reveal();
      else if(run.phase==='film')film(false);
      else if(run.phase==='outcome')outcome();
      else if(run.phase==='record')record();
      else field();
    }
    return {frame:tick,dispose(){save();signals.abort();}};
  }
  window.FrogMission={start};
})();
