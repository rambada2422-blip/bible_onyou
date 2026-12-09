/* 06. 실제 강기슭 사진과 그 사진을 찍을 때 투영한 흙 구덩이를 함께 보존한다. */
(function () {
  'use strict';
  const key='bo_riverbank_v1';
  const tiers={young:'8~10세',middle:'11~13세',older:'14~19세'};
  const reading='모세와 아론이 하나님의 명령대로 하자 나일강 물이 피로 변했어요. 애굽 사람들은 마실 물을 구하려고 강 둘레를 팠어요.';
  const result='애굽 요술사들도 자기들의 요술로 그와 같이 하자, 바로의 마음이 완악하여 모세와 아론의 말을 듣지 않았어요. 여호와께서 말씀하신 대로였어요.';
  const familyQuestion='사람들은 왜 강 옆의 땅을 팠나요?';
  const credit='성경전서 개역한글판 © 대한성서공회 1961';
  const verses=BO.palaceFirstVerses;
  const Waterside=window.FirstPlagueWaterside;
  const choose=(label,run)=>({label,run});
  const page=hash=>(window.GoshenPacked?'./':'../')+'index.html'+hash;
  function matchesGround(polygon,x,y) {
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const [ax,ay]=polygon[i],[bx,by]=polygon[j];
      if ((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside;
    }
    return inside;
  }
  function validShot(shot) {
    return shot && /^data:image\/jpeg;base64,/.test(shot.image) && Array.isArray(shot.outline) &&
      shot.outline.length>=3 && shot.outline.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
  }
  function fresh(tier) {
    return {tier,seen:[],pos:{...RiverScenery.start},phase:'field',translated:false,pouch:false,lookout:false,photo:null,reward:null,water:Waterside.blank()};
  }
  function start({world,ui,sound}) {
    let raw=null, saved=null, conflict=false, full=false, disposed=false;
    try {raw=localStorage.getItem(key); saved=JSON.parse(raw);} catch (_) {}
    if (!saved || !Object.hasOwn(tiers,saved.tier) || !Array.isArray(saved.seen)) saved=null;
    if (saved && !validShot(saved.photo)) {saved.photo=null;saved.phase='field';saved.reward=null;}
    if(saved?.photo && !Array.isArray(saved.photo.refs))saved.photo.refs=[];
    // 물가 관찰경 기록. 예전 저장에는 없으므로 빈 기록으로 채운다.
    if(saved)saved.water=Waterside.normalize(saved.water);
    let info=null, panel='', hidden=false, idle=performance.now(), lastSave=0;
    let feedback='', until=0, lastHud='', grace=0, checkpoint={...RiverScenery.start};
    function save() {
      if (!saved || conflict || disposed) return false;
      try {
        if(localStorage.getItem(key)!==raw) {
          conflict=true;
          show('conflict',{title:'다른 창에 새 수첩이 있어요',choices:[choose('최근 기록 열기',()=>location.reload())]});
          return false;
        }
        const next=JSON.stringify(saved);
        if (raw!==next) localStorage.setItem(key,next);
        raw=next;full=false;
      } catch (_) {full=true;}
      lastSave=performance.now();
      return true;
    }
    function say(text) {feedback=text;until=performance.now()+4500;idle=performance.now();lastHud='';}
    function show(id,options) {
      panel=id;world.setPaused(true);sound.voice.stop();sound.pause(true);
      ui.hud({visible:false});ui.panel(options);
    }
    function back() {
      panel='';ui.closePanel();world.setPaused(false);sound.pause(document.hidden);
      idle=performance.now();lastHud='';paint();
    }
    function scroll(ref,closed) {
      show('scroll',{eyebrow:'말씀 두루마리 · 읽기 전용',title:'출애굽기 '+ref,verse:verses[ref],
        source:{text:credit,url:'https://www.bskorea.or.kr/bible/korbibReadpage.php?version=HAN&book=exo&chap=7&sec='+ref.split(':')[1]},
        choices:[choose('두루마리 닫기',closed)],onClose:closed});
    }
    function menu() {
      const choices=Object.entries(tiers).map(([tier,label])=>choose(label,()=>{
        saved=fresh(tier);world.setTier(tier);world.restore(saved.pos);grace=performance.now()+1300;
        window.OnyouCampaign?.enter('blood',{tier,sound:!sound.muted});
        if(save())back();
      }));
      choices.push(choose(sound.muted?'소리 켜기':'소리 끄기',()=>{sound.setMuted(!sound.muted);menu();}));
      show('menu',{eyebrow:'『탐험대 이야기』 · 첫째 재앙',title:'항아리 골목에서',body:['출 5:1–2 · 모세와 아론은 백성을 보내 달라는 하나님의 말씀을 전했어요. 바로는 거절했어요.','왼쪽 아래를 밀어 휴와 함께 걸어요. 물항아리를 따라갈까요, 돌계단부터 내려가 볼까요?'],choices});
    }
    function objective() {
      if(!saved.seen.length)return '물항아리와 돌계단 사이를 걸어 보세요';
      if(saved.seen.length===1)return saved.seen.includes('bank')?'왼쪽 물항아리 너머 강물 살피기':'오른쪽 돌계단 너머 강기슭 살피기';
      if(saved.tier==='middle'&&!saved.translated)return '골목의 토기장이에게 돌계단 위치 묻기';
      return '오른쪽 강기슭에서 애굽 사람들이 판 땅 찍기';
    }
    function action() {
      if(!info)return '';
      if(info.near==='river')return '강물 바라보기';
      if(info.near==='bank'){
        if(saved.phase!=='revisit' && saved.seen.length===2 && (saved.tier!=='middle'||saved.translated))return '강기슭 사진 찍기';
        return '파낸 땅 살피기';
      }
      if(info.near==='potter')return '토기장이의 손짓 보기';
      if(info.near==='cord')return saved.pouch?'삼실 주머니 살피기':'삼실 주머니 묶기';
      if(info.near==='lookout')return '샛길에서 물결 보기';
      if(info.near==='water')return '물가 관찰경';
      return '';
    }
    function paint() {
      if (!saved || panel || conflict)return;
      const now=performance.now(), label=action();
      window.OnyouCampaign?.note('blood',saved.reward?'':objective(),saved.tier);
      const patch={visible:true,tier:saved.tier,actor:'휴 · 항아리 골목',objective:objective(),action:label||'가까이 가기',
        actionDisabled:!label,near:!!label,hidden,muted:sound.muted,bagGlow:now-idle>={young:20000,middle:25000,older:30000}[saved.tier],
        feedback:full?'이 기기의 저장 공간이 부족해요. 열린 탐사는 계속할 수 있어요.':now<until?feedback:'',timing:null};
      const signature=JSON.stringify(patch);
      if(signature!==lastHud){ui.hud(patch);lastHud=signature;}
    }
    function notePlace(place) {
      if(!saved.seen.includes(place))saved.seen.push(place);
      sound.effect('find');
      checkpoint={...saved.pos};saved.checkpoint=checkpoint;
      if(!save())return;
      const river=place==='river';
      const ref=river?'7:21':'7:24';
      const body=river?['최온이 물 위에 떠 있는 물고기를 봤어요.',...(Waterside.finished(saved.water,saved.tier)?[]:['붉은 강물 바로 앞까지 가면 관찰경으로 물 위를 볼 수 있어요.'])]:'휴는 사람들이 판 구덩이 옆에서 물항아리를 발견했어요.';
      const listen=saved.seen.length===2 && saved.tier==='young' ? [choose('출 7:19–24 쉬운 풀이 듣기',()=>sound.voice.say(reading))] : [];
      show('observe',{eyebrow:'『탐험대 이야기』 · 현장 기록 '+saved.seen.length+'/2',title:river?'피로 변한 나일강':'물을 구하는 강기슭',body,
        choices:[choose('다시 걷기',back),choose('온우의 말씀 · 출 '+ref,()=>scroll(ref,back)),...listen,...(saved.pouch?[choose('주머니의 쪽지 대조',journal)]:[])],onClose:back});
    }
    function hints() {
      show('help',{eyebrow:'『탐험대 이야기』 · 샤론의 가방',title:'길을 같이 볼까요?',body:[objective()+'. 왼손 조이스틱을 놓으면 그 자리에 멈춰요.',
        ...(Waterside.finished(saved.water,saved.tier)?[]:['붉은 강물 바로 앞에 서면 관찰경을 쓸 수 있어요.'])],
        choices:[choose('현장으로',back)],onClose:back});
    }
    function journal() {
      let prior=[];
      try {prior=JSON.parse(localStorage.getItem('bo_demo_v1'))?.palace?.firstMarks || [];} catch (_) {}
      const hasOld=Array.isArray(prior) && (prior.includes('jar') || prior.includes('bank'));
      const labels=saved.seen.map(p=>p==='river'?'피로 변한 강물':'파낸 강기슭');
      const water=Waterside.lines(saved.water,saved.tier);
      show('notes',{eyebrow:'휴의 탐험 수첩',title:labels.join(' · ')||'항아리 골목',body:[saved.pouch?'삼실 주머니에 여행자 기록을 모았어요.':'걸어가 살펴본 장소가 여기에 남아요.',...water.map(line=>'· '+line)],
        choices:[choose('탐사 계속',back),...(saved.water.photo?[choose('물가 관찰경 기록',()=>lens(journal))]:[]),...(hasOld?[choose('이전 왕궁 수첩',()=>location.assign(page('#palace-first')))]:[]),...(saved.reward?[choose('내 가족 카드',family)]:[]),...saved.seen.map(p=>{const ref=p==='river'?'7:21':'7:24';return choose('출 '+ref,()=>scroll(ref,journal));})],onClose:back});
    }
    // 물가 끝의 관찰경. 처음 쓸 때 물 위를 찍어 수첩에 붙이고, 그 사진에서 물고기를 짚고 물빛 견본을 대 본다.
    function lens(closed=back) {
      if(!saved.water.photo){
        const view=RiverScenery.lens(saved.pos.x);
        const shot=world.captureLens(view.view,view.fish,view.water);
        saved.water.photo={image:shot.image,fish:shot.fish,water:shot.water};
        if(!Waterside.validPhoto(saved.water.photo)){saved.water.photo=null;say('관찰경 사진을 찍지 못했어요. 자리를 조금 옮겨 다시 찍어 봐요.');return;}
        sound.effect('shutter');
        if(!save())return;
      }
      show('lens',{eyebrow:'『탐험대 이야기』 · 휴의 관찰경 · 출 7:20–21',title:'붉은 물가',
        mount:box=>box.append(Waterside.lens({tier:saved.tier,record:saved.water,verses,save:()=>save(),
          sound:kind=>sound.effect(kind==='miss'?'knock':kind==='done'?'done':'find'),speak:text=>sound.voice.say(text),
          onDone:()=>{if(!saved.seen.includes('bank'))say('강기슭에서 애굽 사람들이 마실 물을 구하려고 판 자리를 살펴봐요 · 출 7:24');}})),
        choices:[choose(closed===back?'다시 걷기':'수첩으로',closed)],onClose:closed});
    }
    function askPhoto() {
      const young=saved.tier==='young';
      const choices=[choose('현장에서 다시 찍기',()=>{saved.phase='field';if(save())back();})];
      if(!young){
        for(const ref of ['7:17','7:21','7:24']){
          choices.push(choose('출 '+ref+' 읽기',()=>compare(ref)));
        }
      }
      show('photo',{eyebrow:'휴가 찍은 강기슭',title:young?'사진에서 파낸 땅을 짚어 봐요':saved.tier==='middle'?'사람들은 왜 강 옆을 파서 물을 구했을까?':'표징의 목적을 알려 주는 말씀은?',
        body:young?'사진 안에서 구덩이를 눌러요.':saved.tier==='middle'?'토기장이의 손짓을 따라 찍은 사진에, 마실 물을 구한 까닭이 담긴 두 절을 이어요.':'내 사진에 바로가 알아야 했던 일을 밝히는 말씀을 연결해요.',
        source:saved.tier==='middle' && saved.photo.refs.length ? '연결한 말씀 '+saved.photo.refs.map(ref=>'출 '+ref).join(', ')+' · 두 절 중 한 절을 연결했어요.' : '',
        photo:young?null:saved.photo.image,pickPhoto:young?{src:saved.photo.image,test:(x,y)=>{
          if(!matchesGround(saved.photo.outline,x,y))return false;
          complete();return true;
        }}:null,choices});
    }
    function compare(ref) {
      const middle=saved.tier==='middle',needed=middle?['7:21','7:24']:['7:17'];
      const evidence=saved.photo.refs;
      const attach=()=> {
        if(!needed.includes(ref)){
          show('reread',{title:'다른 대목 살펴보기',body:middle?'강물을 마실 수 없던 일과 물을 찾은 곳을 담은 두 절을 살펴요.':'하나님이 바로에게 무엇을 알리시는지 그 말씀이 있는 절을 찾아요.',
            choices:[choose('사진과 말씀으로',askPhoto)]});return;
        }
        if(!evidence.includes(ref))evidence.push(ref);
        if(!save())return;
        if(needed.every(r=>evidence.includes(r)))complete();else askPhoto();
      };
      show('compare',{eyebrow:'말씀 두루마리 · 읽기 전용',title:'출애굽기 '+ref,verse:verses[ref],source:credit,
        choices:[choose(evidence.includes(ref)?'연결한 대목 확인':'이 말씀을 사진에 연결',attach),choose('다른 대목 보기',askPhoto)],onClose:askPhoto});
    }
    function complete() {
      saved.phase='family';
      saved.reward={part:'riverbank',entry:'riverbank-digging'};
      if(save()){window.OnyouCampaign?.complete('blood',saved.tier);sound.effect('done');family();}
    }
    function family() {
      const young=saved.tier==='young';
      const choices=[choose('출 7:24 말씀 인장',()=>scroll('7:24',family)),choose('그 뒤 바로의 반응',ending)];
      if(young)choices.push(choose('쉬운 풀이 듣기',()=>sound.voice.say(reading)));
      if(saved.tier==='older')choices.push(choose('도감 보너스 · 표징의 목적',()=>scroll('7:17',family)));
      show('family',{eyebrow:'1분 가족 카드 · 휴의 탐험 수첩',title:'강기슭에 남긴 한 장',photo:saved.photo.image,
        photoAlt:'휴의 사진에 담긴, 애굽 사람들이 파낸 땅',body:'타임머신 부속 조각 1개 · 강기슭 도감 1개',
        verse:young?undefined:verses['7:24'],source:young?'출 7:24 · 애굽 사람들은 마실 물을 찾으려고 강 둘레를 팠어요.':'출애굽기 7:24 · '+credit,
        question:familyQuestion,choices});
    }
    function ending() {
      show('end',{eyebrow:'왕궁의 바로 · 출 7:22–23',title:'왕궁으로 돌아간 바로',body:result,
        choices:[choose('둘째 재앙으로',()=>{
          if(window.OnyouCampaign?.go('frogs',{tier:saved.tier,sound:!sound.muted}))return;
          const next=(window.GoshenPacked?'./':'../')+'river-quay.html';
          location.assign(next+'?tier='+saved.tier+'&sound='+(sound.muted?'off':'on')+'#frogs');
        }),choose('첫째 재앙 왕궁 기록',()=>location.assign(page('#palace-first'))),choose('나일강 부두 잠입 탐험',()=>location.assign((window.GoshenPacked?'./':'../')+'river-quay.html')),choose('내 가족 카드',family),choose('두 장소 다시 걷기',()=>{saved.phase='revisit';if(save())back();})],onClose:family});
    }
    function act() {
      if(!saved || !info || panel)return;
      idle=performance.now();
      switch(info.near){
        case 'river':notePlace('river');break;
        case 'bank':
          if(action()!=='강기슭 사진 찍기'){notePlace('bank');break;}
          sound.effect('shutter');
          saved.photo={...world.captureEvidence(),refs:[]};
          saved.phase='photo';if(save())askPhoto();break;
        case 'potter':
          saved.translated=true;if(!save())return;
          show('resident',{eyebrow:'『탐험대 이야기』 · 가방 속 샤론의 통역',title:'토기장이가 가리키는 계단',body:'돌계단 아래, 흙더미 곁으로 가요.',
            choices:[choose('손짓을 따라가기',back)],onClose:back});break;
        case 'cord':
          saved.pouch=true;sound.effect('pack');
          if(save())show('pouch',{eyebrow:'『탐험대 이야기』 · 여행 장비',title:'삼실 허리 주머니',body:'휴가 묶은 끈에 관찰 쪽지를 끼웠어요. 수첩에서 두 장소의 기록을 꺼낼 수 있어요.',
            choices:[choose('주머니에 넣은 쪽지 보기',journal),choose('다시 걷기',back)],onClose:back});
          break;
        case 'lookout':
          saved.lookout=true;sound.effect('find');if(save())say('샛길에서 바라본 물결을 수첩에 표시했어요.');break;
        case 'water':lens();break;
      }
    }
    function frame(next) {
      info=next;if(!saved || panel || document.hidden || disposed)return;
      sound.frame(next);
      if(next.moving){idle=performance.now();saved.pos={x:next.x,z:next.z};}
      const atWater=next.near==='water';
      world.smell?.(atWater);
      if(atWater && !saved.water.smell){
        // 소리를 꺼도 알 수 있게 몸짓과 글로 남긴다.
        saved.water.smell=true;
        if(save()){say('최온이 코를 막았어요. 강물에서 나쁜 냄새가 나요 · 출 7:21');if(saved.tier==='young')sound.voice.say('최온이 코를 막았어요. 강물에서 나쁜 냄새가 나요.');}
      }
      if(next.seenByGuard && performance.now()>grace) {
        world.restore(checkpoint);saved.pos={...checkpoint};hidden=false;world.hide(false);grace=performance.now()+3000;
        sound.effect('knock');say('앗, 꿀밤! 가까운 엄폐점에서 다시 걸어요.');save();
      }
      if(performance.now()-lastSave>1800)save();
      paint();
    }
    ui.bind({move:(x,y)=>world.move(x,y),hide(value){hidden=value;world.hide(value);},act,notes:journal,hint:hints,
      mute(){sound.setMuted(!sound.muted);paint();}});
    const events=new AbortController(),options={signal:events.signal};
    document.addEventListener('visibilitychange',()=>{world.move(0,0);sound.pause(document.hidden||!!panel);if(document.hidden)save();},options);
    window.addEventListener('pagehide',save,options);
    window.addEventListener('storage',e=>{if(e.key===key && saved)save();},options);
    if(saved) {
      checkpoint=saved.checkpoint||{...RiverScenery.start};world.setTier(saved.tier);world.restore(saved.pos);
      window.OnyouCampaign?.enter('blood',{tier:saved.tier});
      if(saved.reward)window.OnyouCampaign?.complete('blood',saved.tier);
      if(saved.phase==='family')family();
      else if(saved.phase==='photo')askPhoto();
      else back();
    }else menu();
    return {frame,dispose(){save();disposed=true;events.abort();}};
  }
  window.RiverMission={start};
})();
