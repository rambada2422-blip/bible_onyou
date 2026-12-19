/* 06. 실제 강기슭 사진과 그 사진을 찍을 때 투영한 흙 구덩이를 함께 보존한다. */
(function () {
  'use strict';
  const key='bo_riverbank_v1';
  const tiers=window.OnyouCampaign.tierLabels;
  const reading='모세와 아론이 하나님의 명령대로 하자 나일강 물이 피로 변했어요. 애굽 사람들은 마실 물을 구하려고 강 둘레를 팠어요.';
  const result='애굽 요술사들도 자기들의 요술로 그와 같이 하자, 바로의 마음이 완악하여 모세와 아론의 말을 듣지 않았어요. 여호와께서 말씀하신 대로였어요.';
  const familyQuestion='사람들은 왜 강 옆의 땅을 팠나요?';
  const credit='성경전서 개역한글판 © 대한성서공회 1961';
  const verses=BO.palaceFirstVerses;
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
  // 사진 속 구덩이 테두리의 가운데 (두 번 빗나간 아이에게 짚을 자리를 보여 줄 때 쓴다).
  function middleOf(polygon) {
    if(!Array.isArray(polygon)||!polygon.length)return null;
    const at=[polygon.reduce((sum,p)=>sum+p[0],0)/polygon.length,polygon.reduce((sum,p)=>sum+p[1],0)/polygon.length];
    return matchesGround(polygon,at[0],at[1])?at:null;
  }
  function touchesFish(shot,x,y,bounds,young){
    // 작은 꼬리 끝을 누른 손가락은 받아 주되, 무리 사이 물이나 모래를 통째로 인정하지 않는다.
    const pad=young?15:11;
    let best=Infinity,chosen=null;
    for(const poly of shot.subjects||[shot.outline]){
      const cx=poly.reduce((sum,p)=>sum+p[0],0)/poly.length;
      const cy=poly.reduce((sum,p)=>sum+p[1],0)/poly.length;
      const dist=Math.hypot((cx-x)*bounds.width,(cy-y)*bounds.height);
      if(dist>=best)continue;
      if(!matchesGround(poly,x,y)&&!poly.some(([u,v])=>Math.hypot((u-x)*bounds.width,(v-y)*bounds.height)<=pad))continue;
      best=dist;chosen=[Math.max(0,Math.min(1,cx)),Math.max(0,Math.min(1,cy))];
    }
    shot.mark=chosen;
    return Boolean(chosen);
  }
  function validShot(shot) {
    return shot && /^data:image\/jpeg;base64,/.test(shot.image) && Array.isArray(shot.outline) &&
      shot.outline.length>=3 && shot.outline.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
  }
  // 물가에서 손으로 하는 두 기록 (출 7:21). 강물은 이미 피로 변해 있고, 아이들은 사진과 기록만 남긴다.
  const water=()=>({fish:false,smell:false,shot:null});
  const fishWords=['하수의 고기가 죽고','그 물에서는 악취가 나니','애굽 온 땅에는 피가 있으나'];
  const smellWords=['그 물에서는 악취가 나니','하수의 고기가 죽고','애굽 온 땅에는 피가 있으나'];
  function fresh(tier) {
    return {tier,seen:[],pos:{...RiverScenery.start},phase:'field',translated:false,pouch:false,lookout:false,photo:null,reward:null,water:water()};
  }
  // photos: 3D를 그릴 수 없는 기기 (최종판 P0, 12-16). 걷는 현장 대신 river-photos.js의 장소 그림 카드를 누른다.
  // 관찰·저장·보상·부두 연결은 같고, 걷기를 말하는 안내 글만 그림을 누르는 말로 바꾼다.
  function start({world,ui,sound,photos=false}) {
    const again=photos?'그림으로 돌아가기':'다시 걷기';
    let raw=null, saved=null, conflict=false, full=false, disposed=false, unread=null;
    try {raw=localStorage.getItem(key); saved=JSON.parse(raw);} catch (_) {}
    // 읽지 못한 원문은 첫 저장 전에 따로 남긴다 (최종판 P2, 12-16).
    if (!saved || !Object.hasOwn(tiers,saved.tier) || !Array.isArray(saved.seen)) {saved=null;unread=raw;}
    const url=new URL(location.href),arrived=url.searchParams.get('tier');
    const entering=Object.hasOwn(tiers,arrived);
    // 한 기기에서 이어 보던 가족 카드는 따로 열고 새 탐사의 첫 기록은 섞지 않는다.
    const lastTier=entering && saved && saved.tier!==arrived ? saved.tier : null;
    let invitation=null;
    if(entering){
      saved=GoshenUI.selectRecord(saved,arrived,fresh);
      if(!Array.isArray(saved.seen))saved=fresh(arrived);
    }
    if(url.searchParams.has('sound'))sound.setMuted(url.searchParams.get('sound')==='off');
    if (saved && !validShot(saved.photo)) {saved.photo=null;saved.phase='field';saved.reward=null;}
    if(saved?.photo && !Array.isArray(saved.photo.refs))saved.photo.refs=[];
    if(saved && (!saved.water || typeof saved.water!=='object'))saved.water=water();
    if(saved && saved.water.shot && !validShot(saved.water.shot))saved.water.shot=null;
    let info=null, panel='', hidden=false, idle=performance.now(), lastSave=0;
    let feedback='', until=0, lastHud='', grace=0, checkpoint={...RiverScenery.start};
    let hideGlowUntil=0, nextNudge=0, goalKey='', spottedAt=0;
    // 첫걸음 안내 (12-17). 원정의 금빛 단추로 들어오는 첫 3D 현장이라 고센 마을(GPT 최종 품질 P1-5)과 같은 '누른 채 밀기'를 조이스틱 위에 띄운다.
    // 실제로 한 몸길이를 걸어야 거두고 기록에 남긴다 (탭만으로는 걷지 않음). 그림 현장(WebGL 없음)은 조이스틱이 없어 띄우지 않는다.
    const BODY=1.7;
    let walked=true, travelled=0, from=null;
    function hasWalked(record) {
      if(photos||!record)return true;
      const before=[record,...Object.values(record.otherTiers||{})].some(r=>r&&(r.walked===true||(Array.isArray(r.seen)&&r.seen.length>0)));
      const at=record.pos||RiverScenery.start;
      return before||record.phase!=='field'||record.translated===true||Math.hypot(at.x-RiverScenery.start.x,at.z-RiverScenery.start.z)>BODY;
    }
    function save() {
      if (!saved || conflict || disposed) return false;
      try {
        if(localStorage.getItem(key)!==raw) {
          conflict=true;
          show('conflict',{title:'다른 창에 새 수첩이 있어요',choices:[choose('최근 기록 열기',()=>location.reload())]});
          return false;
        }
        // 원문을 남기지 못하면 원래 저장에 쓰지 않는다.
        if(unread!==null && !window.OnyouCampaign?.keepUnreadable(key,unread,3)) throw Error('읽지 못한 기록 보존');
        const next=JSON.stringify(saved);
        if (raw!==next) localStorage.setItem(key,next);
        raw=next;full=false;
        if(unread!==null){unread=null;window.OnyouCampaign?.warnStorage('damaged');}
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
    function toggleSound(){
      sound.setMuted(!sound.muted);
      window.OnyouCampaign?.enter(null,{sound:!sound.muted});
    }
    function menu() {
      const choices=Object.entries(tiers).map(([tier,label])=>choose(label,()=>{
        saved=fresh(tier);world.setTier(tier);world.restore(saved.pos);grace=performance.now()+1300;
        walked=hasWalked(saved);travelled=0;from=null;
        window.OnyouCampaign?.enter('blood',{tier,sound:!sound.muted});
        if(save())back();
      }));
      choices.push(choose(sound.muted?'소리 켜기':'소리 끄기',()=>{toggleSound();menu();}));
      show('menu',{eyebrow:'『탐험대 이야기』 · 첫째 재앙',title:'항아리 골목에서',body:['출 5:1–2 · 모세와 아론은 백성을 보내 달라는 하나님의 말씀을 전했어요. 바로는 거절했어요.',photos?'그림을 눌러 휴와 함께 살펴봐요. 강물부터 볼까요, 파낸 땅부터 볼까요?':'왼쪽 아래를 밀어 휴와 함께 걸어요. 물항아리를 따라갈까요, 돌계단부터 내려가 볼까요?'],choices});
    }
    function objective() {
      // 두 장소를 마친 뒤 '다시 걷기/보기'를 고른 동안은 사진을 찍으라고 하지 않는다 (별도 검증 꼭 고침 2, 12-16).
      if(saved.phase==='revisit')return photos?'두 그림을 다시 눌러 살펴봐요':'물항아리와 돌계단 사이를 다시 걸어 보세요';
      if(photos&&!saved.seen.length)return '그림을 눌러 두 장소를 살펴봐요';
      if(photos&&saved.seen.length===1)return saved.seen.includes('bank')?'강물 그림을 눌러 살펴봐요':'파낸 땅 그림을 눌러 살펴봐요';
      if(!saved.seen.length)return '물항아리와 돌계단 사이를 걸어 보세요';
      if(saved.seen.length===1)return saved.seen.includes('bank')?'왼쪽 물항아리 너머 강물 살피기':'오른쪽 돌계단 너머 강기슭 살피기';
      if(saved.tier==='middle'&&!saved.translated)return photos?'토기장이의 손짓을 보고 사진 찍을 곳 찾기':'골목 토기장이의 손짓을 보고 돌계단 찾기';
      return photos?'강기슭 그림을 눌러 애굽 사람들이 판 땅을 찍어요':'오른쪽 강기슭에서 애굽 사람들이 판 땅 찍기';
    }
    // 2차-01: 지금 가야 할 곳. 바닥의 금빛 고리와 '어디로?' 화살표가 이 목록을 따른다.
    function goals() {
      if(!saved)return [];
      const spot=RiverScenery.goalSpots,seen=saved.seen;
      if(saved.phase==='revisit')return [spot.river,spot.bank];
      if(!seen.includes('river')&&!seen.includes('bank'))return [spot.river,spot.bank];
      if(!seen.includes('river'))return [spot.river];
      if(!seen.includes('bank'))return [spot.bank];
      if(saved.tier==='middle'&&!saved.translated)return [spot.potter];
      return [spot.bank];
    }
    function closestGoal() {
      const at=info||saved.pos;
      return goals().reduce((best,g)=>!best||Math.hypot(g.x-at.x,g.z-at.z)<Math.hypot(best.x-at.x,best.z-at.z)?g:best,null);
    }
    function showWay(seconds) {
      const goal=closestGoal();
      if(!goal)return false;
      world.pointTo(goal,seconds);nextNudge=performance.now()+9000;
      return true;
    }
    function actionFor(place) {
      if(place==='river')return '강물 바라보기';
      if(place==='bank'){
        if(saved.phase!=='revisit' && saved.seen.length===2 && (saved.tier!=='middle'||saved.translated))return '강기슭 사진 찍기';
        return '파낸 땅 살피기';
      }
      if(place==='potter')return '토기장이의 손짓 보기';
      if(place==='cord')return saved.pouch?'삼실 주머니 살피기':'삼실 주머니 묶기';
      if(place==='lookout')return '샛길에서 물결 보기';
      if(place==='water')return saved.water.fish&&saved.water.smell?'물가 기록 보기':'물가 살피기';
      return '';
    }
    function action() {
      return info?actionFor(info.near):'';
    }
    // 그림 현장의 장소 카드. 카드 이름은 걷는 현장의 단추 이름과 같고, 금빛 고리 대신 '살펴볼 곳'으로 표시한다.
    function photoCards() {
      const list=goals(),spot=RiverScenery.goalSpots;
      return (saved.tier==='middle'?['river','bank','potter']:['river','bank']).map(id=>({id,label:actionFor(id),
        goal:list.includes(spot[id]),done:id==='potter'?saved.translated===true:saved.seen.includes(id)}));
    }
    function paint() {
      if (!saved || panel || conflict)return;
      const now=performance.now(), label=action();
      window.OnyouCampaign?.note('blood',saved.reward?'':objective(),saved.tier);
      const list=goals(),key=JSON.stringify(list);
      if(key!==goalKey){goalKey=key;world.setGoals(list);}
      if(photos)world.cards(photoCards());
      // 화면 밖에 있는 금빛 고리는 화면 가장자리 화살표로 알려 준다.
      // ‘어디로?’가 한 곳을 짚는 동안 다른 목적지의 화살표가 반대 방향을 가리키지 않게 한다.
      const edges=info?.pointing?[]:list.map(g=>world.project(g.x,g.z)).filter(v=>v.x<.05||v.x>.95||v.y<.14||v.y>.86).map(v=>({x:+v.x.toFixed(2),y:+v.y.toFixed(2)}));
      const patch={visible:true,edges,tier:saved.tier,actor:'휴 · 항아리 골목',objective:objective(),action:label||(list.length?'어디로?':'가까이 가기'),
        actionDisabled:!label&&!list.length,near:!!label&&!settled(info?.near),hidden,coach:walked?'':'누른 채 밀기',hideGlow:now<hideGlowUntil,muted:sound.muted,bagGlow:now-idle>={young:20000,middle:25000,older:30000}[saved.tier],
        feedback:full?'이 기기의 저장 공간이 부족해요. 열린 탐사는 계속할 수 있어요.':now<until?feedback:'',timing:null};
      const signature=JSON.stringify(patch);
      if(signature!==lastHud){ui.hud(patch);lastHud=signature;}
    }
    function notePlace(place) {
      const fresh=!saved.seen.includes(place);
      if(fresh)saved.seen.push(place);
      sound.effect('find');
      checkpoint={...saved.pos};saved.checkpoint=checkpoint;
      if(!save())return;
      const river=place==='river';
      const ref=river?'7:21':'7:24';
      const body=[river?'최온이 물 위에 떠 있는 물고기를 봤어요.':'휴는 애굽 사람들이 마실 물을 찾으려고 강가를 두루 파 놓은 자리를 보았어요.',focusLine(place)].filter(Boolean);
      const listen=saved.seen.length===2 && saved.tier==='young' ? [choose('출 7:19–24 쉬운 풀이 듣기',()=>sound.voice.say(reading))] : [];
      show('observe',{eyebrow:'『탐험대 이야기』 · 현장 기록 '+saved.seen.length+'/2',title:river?'피로 변한 나일강':'물을 구하는 강기슭',body,
        choices:[choose(again,onward),choose('온우의 말씀 · 출 '+ref,()=>scroll(ref,onward)),...listen,...(saved.pouch?[choose('주머니의 쪽지 대조',journal)]:[])],onClose:onward});
      // 처음 기록한 장소의 창을 닫으면 다음에 갈 곳을 2초 화살표로 짚는다 (12-17 아이 흉내 점검: 글을 읽지 않는 아이는
      // 기록을 마친 뒤에도 같은 자리에서 단추만 다시 눌렀다). 다음 할 일이 같은 자리(강기슭 사진)면 짚지 않는다.
      function onward(){
        back();
        if(!fresh||photos)return;
        const next=closestGoal();
        if(next&&next!==RiverScenery.goalSpots[place])showWay(2.2);
      }
    }
    // 이미 기록을 마쳤고 지금 갈 곳이 아닌 장소: 단추 이름은 남겨 다시 읽을 수 있게 하되 빛내지는 않는다 (12-17).
    // 다시 짚어 보기(revisit)나 강기슭 사진처럼 그 장소가 지금 갈 곳이면 그대로 빛난다.
    function settled(place) {
      if(!saved||!place)return false;
      const done=place==='potter'?saved.translated===true:(place==='river'||place==='bank')&&saved.seen.includes(place);
      return done&&!goals().includes(RiverScenery.goalSpots[place]);
    }
    // 2차-01: 관측틀 기록. 움직이는 금빛 원이 흰 원과 겹칠 때 '기록하기'를 누른다 (나일강 부두의 기록 놀이와 같은 꼴).
    const focusWindow={young:1.5,middle:.9,older:.6};
    function focusRecord(place,done) {
      const river=place==='river',young=saved.tier==='young';
      if(!saved.focus||typeof saved.focus!=='object')saved.focus={};
      const best=saved.focus[place];
      let tries=0;
      show('focus',{eyebrow:'『탐험대 이야기』 · 휴의 관측틀',title:river?'관측틀로 강물 보기':'관측틀로 파낸 땅 보기',
        body:young?'금빛 원이 흰 원과 크기가 같을 때 눌러요.':'움직이는 금빛 원이 흰 원과 겹칠 때 기록해요.'+(Number.isFinite(best)?' 지난번엔 '+(best===1?'한 번에':best+'번 만에')+' 맞췄어요.':''),
        mount(box){
          box.classList.add('gs-focus');
          const ring=document.createElement('div');ring.className='gs-focus-target';ring.setAttribute('aria-hidden','true');
          const still=document.createElement('i'),moving=document.createElement('b');ring.append(still,moving);
          const shutter=document.createElement('button');shutter.type='button';shutter.className='gs-focus-shutter primary';shutter.textContent='기록하기';
          const note=document.createElement('p');note.className='gs-pick-hint';note.setAttribute('role','status');
          // 패널을 그리느라 밀린 시간은 첫 박에서 빼고, 느린 기기도 원이 건너뛰지 않게 한다.
          let last=null,seconds=0,frame=0,finished=false;
          const changes=[];
          function draw(now){
            if(!box.isConnected||finished)return;
            if(last!==null)seconds+=Math.max(0,Math.min(96,now-last))/1000;
            last=now;
            const w=Math.cos(seconds*Math.PI/2.6),ok=Math.abs(seconds%2.6-1.3)<=focusWindow[saved.tier]/2;
            moving.style.transform='scale('+(1+.49*w)+')';
            if(box.dataset.aligned!==String(ok)){
              box.dataset.aligned=String(ok);shutter.dataset.ready=String(ok);
              changes.push({time:performance.now(),ok});
              if(changes.length>8)changes.shift();
            }
            frame=requestAnimationFrame(draw);
          }
          function alignedAt(event){
            // 손을 댄 뒤 입력이 늦게 처리돼도 그때 화면에 보인 두 원의 상태로 판정한다.
            const stamp=event.timeStamp>0?event.timeStamp:performance.now();
            let i=changes.length-1;
            while(i>0&&changes[i].time>stamp)i--;
            return Boolean(changes[i]?.ok);
          }
          function capture(ready){
            if(finished||!box.isConnected)return;
            tries++;
            if(!ready){
              note.textContent=young?'두 원이 같은 크기일 때 눌러요.':'두 원의 크기가 맞고 테두리가 연둣빛이 될 때 눌러 봐요.';
              sound.effect('knock');return;
            }
            finished=true;cancelAnimationFrame(frame);
            saved.focus[place]=Number.isFinite(best)?Math.min(best,tries):tries;
            done(tries);
          }
          // 누른 순간으로 판정하되, 손을 떼기 전에 다음 창을 열면 같은 탭이 ‘다시 걷기’까지 누른다.
          let pressed=null;
          shutter.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)pressed=alignedAt(e);});
          shutter.addEventListener('pointercancel',()=>{pressed=null;});
          shutter.addEventListener('click',e=>{
            const ready=e.detail===0||pressed===null?alignedAt(e):pressed;
            pressed=null;capture(ready);
          });
          box.append(ring,shutter,note);frame=requestAnimationFrame(draw);
        },
        choices:[choose(again,back)],onClose:back});
    }
    function focusLine(place) {
      const n=saved.focus?.[place];
      return Number.isFinite(n)?'『탐험대 이야기』 관측틀 기록 · '+(n===1?'한 번에':n+'번 만에')+' 맞췄어요.':'';
    }
    function hints() {
      const body=photos?objective()+'. 빛나는 곳을 눌러요.':objective()+'. 바닥의 금빛 고리로 가요.'+(saved.tier==='young'?'':' 왼쪽 조이스틱에서 손을 떼면 멈춰요.');
      show('help',{eyebrow:'『탐험대 이야기』 · 샤론의 가방',title:photos?'어디를 누를까요?':'길을 같이 볼까요?',body,
        choices:[choose(photos?'빛나는 곳 보기':'화살표 보며 가기',()=>{back();showWay(3);}),choose('현장으로',back)],onClose:back});
    }
    function sharedCard(tier) {
      const other=saved?.otherTiers?.[tier];
      return Object.hasOwn(tiers,tier)&&tier!==saved.tier&&other?.tier===tier&&
        other.reward?.part==='riverbank'&&validShot(other.photo)?other:null;
    }
    function readTogether(tier) {
      const record=sharedCard(tier);
      if(!record)return;
      const old=tiers[tier],current=tiers[saved.tier];
      const onward=window.OnyouCampaign.quay.pending(tier)?'나일강 부두로':'둘째 재앙으로';
      show('other-family',{eyebrow:old+' 가족 카드 · 출 7:22–23',title:'왕궁으로 돌아간 바로',
        photo:record.photo.image,photoAlt:old+' 탐험대가 남긴 강기슭 사진',
        body:[result, '‘'+onward+'’를 누르면 '+old+' 원정으로 돌아가요. '+current+' 기록도 여기에 남아요.'],
        choices:[choose(current+' 탐사 계속',back),choose(onward,()=>{
          if(!save())return;
          if(full){back();return;}
          window.OnyouCampaign.go('frogs',{tier,sound:!sound.muted});
        })],onClose:back});
    }
    function foldInvitation(){
      invitation?.remove();invitation=null;
    }
    function offerCard(){
      if(saved.reward||!lastTier||!sharedCard(lastTier)||saved.seen.length)return;
      const bar=document.createElement('aside'),label=document.createElement('span');
      bar.className='gs-last-family';
      label.id='gs-prev-owner';label.textContent=tiers[lastTier]+' 가족 카드';
      bar.setAttribute('aria-labelledby',label.id);
      const read=document.createElement('button'),close=document.createElement('button');
      read.type=close.type='button';
      read.textContent='그 뒤 바로의 반응';read.setAttribute('aria-describedby',label.id);
      read.addEventListener('click',()=>readTogether(lastTier));
      close.textContent='×';close.setAttribute('aria-label','가족 카드 접기');
      close.addEventListener('click',()=>{
        foldInvitation();document.getElementById('gs-notes').focus({preventScroll:true});
        say('수첩에서 가족 카드를 다시 볼 수 있어요.');
      });
      bar.append(label,read,close);document.querySelector('#gs-field .gs-hud-top').append(bar);
      invitation=bar;
    }
    function journal() {
      const cards=Object.keys(tiers).filter(sharedCard).map(t=>choose(tiers[t]+' 가족 카드',()=>readTogether(t)));
      let prior=[];
      try {prior=JSON.parse(localStorage.getItem('bo_demo_v1'))?.palace?.firstMarks || [];} catch (_) {}
      const hasOld=Array.isArray(prior) && (prior.includes('jar') || prior.includes('bank'));
      const labels=saved.seen.map(p=>p==='river'?'피로 변한 강물':'파낸 강기슭');
      const focus=['river','bank'].filter(place=>Number.isFinite(saved.focus?.[place])),waterNotes=waterLines();
      const trail=saved.lookout===true?['『탐험대 이야기』 샛길에서 본 물결']:[];
      // 어린이의 두 물가 기록과 샛길이 한꺼번에 쌓일 때는 관측 횟수만 따로 펼친다.
      const separate=saved.tier==='young'&&trail.length&&waterNotes.length===3&&focus.length;
      const counts=()=>show('notes',{eyebrow:'휴의 탐험 수첩',title:'관측틀 기록',
        body:focus.map(place=>(place==='river'?'강물 · ':'파낸 땅 · ')+focusLine(place)),
        choices:[choose('수첩으로',journal)],onClose:journal});
      show('notes',{eyebrow:'휴의 탐험 수첩',title:labels.join(' · ')||'항아리 골목',
        body:[saved.pouch?'삼실 주머니에 여행자 기록을 모았어요.':photos?'그림으로 살펴본 장소가 여기에 남아요.':'걸어가 살펴본 장소가 여기에 남아요.',...trail,...(separate?[]:focus.map(focusLine)),...waterNotes],
        photo:saved.water.fish?saved.water.shot?.image:null,photoMark:saved.water.shot?.mark,photoAlt:'휴가 물가에서 찍은, 물 위에 떠 있는 물고기',
        choices:[choose('탐사 계속',back),...(separate?[choose('관측틀 기록 보기',counts)]:[]),...cards,...(saved.water.fish||saved.water.smell?[choose('물가 기록 · 출 7:21',()=>scroll('7:21',journal))]:[]),...(hasOld?[choose('이전 왕궁 수첩',()=>location.assign(page('#palace-first')))]:[]),...(saved.reward?[choose('내 가족 카드',family)]:[]),...saved.seen.map(p=>{const ref=p==='river'?'7:21':'7:24';return choose('출 '+ref,()=>scroll(ref,journal));})],onClose:back});
    }
    function waterLines() {
      const lines=[];
      if(saved.water.fish)lines.push('물가 · 죽은 물고기 (출 7:21)');
      if(saved.water.smell)lines.push('물가 · 나쁜 냄새, 마실 수 없는 물 (출 7:21)');
      if(saved.water.fish&&saved.water.smell)lines.push('애굽 사람들은 이 물을 마실 수 없어서 강가를 두루 파서 물을 찾았어요 (출 7:24).');
      if(saved.jarClue)lines.push('『탐험대 이야기』 빈 항아리와 이은 단서 · '+(saved.jarClue==='fish'?'물고기 사진':'냄새 기록'));
      return lines;
    }
    function waterside() {
      const young=saved.tier==='young',w=saved.water,count=Number(w.fish)+Number(w.smell);
      const choices=[
        choose((w.fish?'✓ ':'')+'사진 찍어 물고기 짚기',fishPhoto),
        choose((w.smell?'✓ ':'')+'코 가까이 대 보기',smell)
      ];
      if(young)choices.push(choose('듣기',()=>sound.voice.say('강물이 붉게 변했어요. 물가에서 두 가지를 해 봐요.')));
      choices.push(choose('다시 걷기',back));
      show('water',{eyebrow:'『탐험대 이야기』 · 물가 기록 '+count+'/2',title:'붉은 물가에서',
        body:count===2?['물가에서 본 두 가지를 휴의 수첩에 적었어요.',waterLines()[2]]:young?'강물이 붉게 변했어요. 물가에서 두 가지를 해 봐요.':'피로 변한 강의 물가 끝에 섰어요. 사진에서 물고기를 짚고, 냄새를 맡아 기록해요.',
        choices,onClose:back});
    }
    function fishPhoto() {
      sound.effect('shutter');
      const at=info?{x:info.x,z:info.z}:saved.pos;
      saved.water.shot=world.captureEvidence(RiverScenery.fishNear(at.x),false,RiverScenery.fishTargets);
      if(!save())return;
      const young=saved.tier==='young';
      show('fish',{eyebrow:'휴가 찍은 물가',title:'사진에서 물고기를 짚어 봐요',body:young?'물 위에 떠 있는 물고기를 눌러요.':'붉은 물 위에 떠 있는 것을 사진에서 찾아 짚어요.',
        pickPhoto:{src:saved.water.shot.image,label:'내 사진에서 물 위의 물고기 짚기',alt:'휴가 물가에서 찍은 붉은 강물 사진',miss:'다시 살펴봐요. 물 위에 하얀 물고기가 떠 있어요.',
          test:(x,y,bounds)=>{if(!touchesFish(saved.water.shot,x,y,bounds,young))return false;fishFound();return true;}},
        choices:[choose('물가로 돌아가기',waterside)],onClose:waterside});
    }
    function fishFound() {
      sound.effect('find');
      if(saved.tier==='young')return record('fish');
      if(saved.tier==='middle')return pickWord('fish');
      pickVerse('fish');
    }
    function smell() {
      show('smell',{eyebrow:'『탐험대 이야기』 · 물가에서',title:'코 가까이 대 보기',
        body:saved.tier==='young'?'‘냄새 맡기’를 꾹 눌러요.':'‘냄새 맡기’를 길게 눌러 물가의 냄새를 맡아 봐요. 물은 만지지 않아요.',
        mount(box){
          const hold=document.createElement('button');hold.type='button';hold.className='gs-hold';hold.textContent='꾹 누르기 · 냄새 맡기';
          const note=document.createElement('p');note.className='gs-pick-hint';note.setAttribute('role','status');
          let timer=0;
          const done=()=>{clearTimeout(timer);timer=0;smelled();};
          hold.addEventListener('pointerdown',e=>{e.preventDefault();hold.classList.add('holding');clearTimeout(timer);timer=setTimeout(done,700);});
          for(const name of ['pointerup','pointerleave','pointercancel'])hold.addEventListener(name,()=>{
            hold.classList.remove('holding');if(timer){clearTimeout(timer);timer=0;note.textContent='조금 더 길게 눌러요.';}
          });
          // 키보드와 화면 읽기는 한 번 누르면 된다.
          hold.addEventListener('click',e=>{if(e.detail===0)done();});
          hold.addEventListener('contextmenu',e=>e.preventDefault());
          box.append(hold,note);
        },
        choices:[choose('물가로 돌아가기',waterside)],onClose:waterside});
    }
    function smelled() {
      if(panel!=='smell'||disposed)return;
      back();world.gesture();sound.effect('find');
      say('최온이 코를 막고 강물에서 돌아섰어요. 물에서 악취가 났어요 (출 7:21).');
      if(saved.tier==='young'){saved.water.smell=true;save();}
      // 몸짓을 먼저 보여 주고 수첩을 연다.
      setTimeout(()=>{if(disposed||panel)return;saved.tier==='young'?record('smell'):saved.tier==='middle'?pickWord('smell'):pickVerse('smell');},1400);
    }
    function pickWord(kind) {
      const fish=kind==='fish',words=fish?fishWords:smellWords;
      show('word',{eyebrow:'휴의 탐험 수첩 · 출 7:21 낱말 잇기',title:fish?'사진의 물고기와 맞는 말은?':'코를 막게 한 냄새를 말하는 낱말은?',
        verse:verses['7:21'],source:credit,
        choices:words.map((word,i)=>choose(word,()=>{
          if(i===0)return record(kind);
          show('word-retry',{title:'다른 낱말 살펴보기',body:fish?'사진에 찍힌 물고기가 어떻게 되었는지 말하는 낱말을 찾아요.':'코를 막게 한 것을 말하는 낱말을 찾아요.',choices:[choose('다시 고르기',()=>pickWord(kind))]});
        }))});
    }
    function pickVerse(kind) {
      const fish=kind==='fish',refs=fish?['7:17','7:20','7:21']:['7:19','7:21','7:24'];
      show('verse',{eyebrow:'휴의 탐험 수첩 · 장절 찾기',title:fish?'물고기의 일이 적힌 절은?':'냄새와 마시지 못한 일이 함께 적힌 절은?',
        body:'절을 펴 읽고, 맞는 절을 '+(fish?'사진에':'수첩에')+' 붙여요.',
        choices:refs.map(ref=>choose('출 '+ref+' 펴기',()=>show('verse-read',{eyebrow:'말씀 두루마리 · 읽기 전용',title:'출애굽기 '+ref,verse:verses[ref],source:credit,
          choices:[choose('이 절을 붙이기',()=>{
            if(ref==='7:21')return record(kind);
            show('verse-retry',{title:'다른 절 살펴보기',body:fish?'이 절에는 물고기 이야기가 없어요.':ref==='7:24'?'이 절에는 마실 물을 구한 일이 있어요. 냄새 이야기는 다른 절에 있어요.':'이 절에는 냄새 이야기가 없어요.',
              choices:[choose('다른 절 펴기',()=>pickVerse(kind))]});
          }),choose('다른 절 펴기',()=>pickVerse(kind))],onClose:()=>pickVerse(kind)})))});
    }
    function record(kind) {
      saved.water[kind]=true;
      // 항아리를 먼저 짚어도 나중에 발견한 수첩 기록과 이어진다.
      if(saved.jarSeen&&!saved.jarClue)saved.jarClue=kind;
      if(kind==='fish'&&!saved.seen.includes('river'))saved.seen.push('river');
      if(!save())return;
      sound.effect('pack');
      const fish=kind==='fish',young=saved.tier==='young';
      const body=fish?(young?'강의 물고기가 죽었어요.':'피로 변한 강에서 물고기가 죽었어요. 휴가 그 사진을 수첩에 끼웠어요.')
        :(young?'최온이 코를 막았어요. 물에서 나쁜 냄새가 나서 마실 수 없어요.':'최온은 악취 때문에 코를 막고 돌아섰어요. 애굽 사람들은 이 물을 마실 수 없었어요.');
      show('water-note',{eyebrow:'휴의 탐험 수첩 · 물가 기록',title:fish?'물 위의 물고기':'마실 수 없는 물',body,
        photo:fish?saved.water.shot.image:null,photoMark:fish?saved.water.shot.mark:null,photoAlt:'휴가 물가에서 찍은, 물 위에 떠 있는 물고기',
        verse:young?undefined:verses['7:21'],source:young?'출 7:21':'출애굽기 7:21 · '+credit,
        choices:[choose('물가 기록으로',waterside),...(saved.jarSeen?[choose('빈 항아리와 이은 곳 보기',()=>{
          back();world.pointTo(RiverScenery.goalSpots.bank,4);
          say(saved.seen.includes('bank')?'강기슭에서 파낸 땅을 다시 찾아봐요.':'항아리에 담을 물을 어디서 찾았을까요?');
        })]:[]),...(young?[choose('듣기',()=>sound.voice.say(body))]:[]),choose('다시 걷기',back)],onClose:back});
    }
    function askPhoto() {
      const young=saved.tier==='young';
      // 고침 61 (12-18): 11세 이상은 사진에 말씀 절을 잇는 것이 할 일이다. '다시 찍기'가 첫 단추이면 글을 건너뛰는 아이가
      // 그것만 눌러 들판과 이 창을 맴돌았다 (아이 흉내 57판 11~13세, 세 번 다시 찍음). 말씀 단추를 앞에, 다시 찍기를 맨 뒤에 둔다.
      // 고침 62 (12-18): 그래도 글이 가장 긴 다시 찍기가 가장 넓은 단추라 58판 봇 (11~13세, 가장 큰 단추를 누름)이 또 세 번 눌렀다.
      // 다시 찍기는 밑줄 글 단추(quiet)로 작게 두고, 말씀 단추 셋은 같은 폭이다. 문구는 그대로다.
      const choices=young?[]:['7:17','7:21','7:24'].map(ref=>choose('출 '+ref+' 읽기',()=>compare(ref)));
      choices.push({...choose(photos?'그림으로 돌아가기':'현장에서 다시 찍기',()=>{saved.phase='field';if(save())back();}),quiet:true});
      show('photo',{eyebrow:'휴가 찍은 강기슭',title:young?'사진에서 파낸 땅을 짚어 봐요':saved.tier==='middle'?'사람들은 왜 강 옆을 파서 물을 구했을까?':'표징의 목적을 알려 주는 말씀은?',
        body:young?'사진 안에서 구덩이를 눌러요.':saved.tier==='middle'?'토기장이의 손짓을 따라 찍은 사진에, 마실 물을 구한 까닭이 담긴 두 절을 이어요.':'내 사진에 바로가 알아야 했던 일을 밝히는 말씀을 연결해요.',
        source:saved.tier==='middle' && saved.photo.refs.length ? '연결한 말씀 '+saved.photo.refs.map(ref=>'출 '+ref).join(', ')+' · 두 절 중 한 절을 연결했어요.' : '',
        photo:young?null:saved.photo.image,pickPhoto:young?{src:saved.photo.image,spot:middleOf(saved.photo.outline),test:(x,y)=>{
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
      // 앞으로 가는 단추(이야기의 다음)만 진하게 한다. 같은 모양 단추가 넷이면 글을 건너뛰는 아이는 갈 곳을 못 고른다 (12-17 아이 흉내 점검).
      const choices=[choose('출 7:24 말씀 인장',()=>scroll('7:24',family)),{...choose('그 뒤 바로의 반응',ending),primary:true}];
      if(young)choices.push(choose('쉬운 풀이 듣기',()=>sound.voice.say(reading)));
      // 그림 현장(사진 출처 'picture')의 사진은 이 상세 그림 그 자체라 단추를 두지 않는다 (별도 검증 꼭 고침 3, 12-16).
      if(saved.photo.source!=='picture')choices.push(choose('구덩이 상세 사진 보기',()=>{
        show('pit-detail',{eyebrow:'탐험 수첩 · 이전 현장 촬영 자료',title:'강기슭의 구덩이',
          photo:window.RiverPitDetail || '../assets/plague-details/river-pit.png',
          photoAlt:'이전 탐사에서 촬영한 강기슭 구덩이 확대 사진',
          choices:[choose('내 가족 카드로 돌아가기',family)],onClose:family});
      }));
      if(saved.tier==='older')choices.push(choose('도감 보너스 · 표징의 목적',()=>scroll('7:17',family)));
      show('family',{eyebrow:'1분 가족 카드 · 휴의 탐험 수첩',title:'강기슭에 남긴 한 장',photo:saved.photo.image,
        photoAlt:'휴의 사진에 담긴, 애굽 사람들이 파낸 땅',body:'타임머신 부속 조각 1개 · 강기슭 도감 1개',
        verse:young?undefined:verses['7:24'],source:young?'출 7:24 · 애굽 사람들은 마실 물을 찾으려고 강 둘레를 팠어요.':'출애굽기 7:24 · '+credit,
        question:familyQuestion,choices});
    }
    function ending() {
      show('end',{eyebrow:'왕궁의 바로 · 출 7:22–23',title:'왕궁으로 돌아간 바로',body:result,
        // 2차-02: 강기슭 다음은 첫째 재앙의 두 번째 장소인 나일강 부두다. 부두가 남았으면 그 이름으로 부른다.
        choices:[{...choose(window.OnyouCampaign?.quay?.pending(saved.tier)?'나일강 부두로':'둘째 재앙으로',()=>{
          if(window.OnyouCampaign?.go('frogs',{tier:saved.tier,sound:!sound.muted}))return;
          const next=(window.GoshenPacked?'./':'../')+'river-quay.html';
          location.assign(next+'?tier='+saved.tier+'&sound='+(sound.muted?'off':'on')+'#frogs');
        }),primary:true},choose('첫째 재앙 왕궁 기록',()=>location.assign(page('#palace-first'))),choose('내 가족 카드',family),choose(photos?'두 장소 다시 보기':'두 장소 다시 걷기',()=>{saved.phase='revisit';if(save())back();})],onClose:family});
    }
    function act() {
      if(!saved || !info || panel)return;
      idle=performance.now();
      if(!info.near){
        // 꺼진 '가까이 가기' 대신: 누르면 다음 장소 쪽으로 화살표를 2초 보여 준다.
        if(showWay(2.2))say(photos?'빛나는 곳을 눌러요.':saved.tier==='young'?'화살표 쪽 금빛 고리로 걸어가요.':'화살표가 가리키는 금빛 고리까지 걸어가요.');
        return;
      }
      switch(info.near){
        case 'river':
          if(!saved.seen.includes('river')&&saved.phase!=='revisit'){focusRecord('river',()=>notePlace('river'));break;}
          notePlace('river');break;
        case 'bank':
          if(action()!=='강기슭 사진 찍기'){
            if(!saved.seen.includes('bank')&&saved.phase!=='revisit'){focusRecord('bank',()=>notePlace('bank'));break;}
            notePlace('bank');break;
          }
          sound.effect('shutter');
          saved.photo={...world.captureEvidence(),refs:[]};
          saved.phase='photo';if(save())askPhoto();break;
        case 'potter':
          saved.translated=true;if(!save())return;
          show('resident',{eyebrow:'『탐험대 이야기』 · 가방 속 샤론의 통역',title:'토기장이가 가리키는 계단',body:'돌계단 아래, 흙더미 곁으로 가요.',
            choices:[choose('손짓을 따라가기',()=>{back();world.pointTo(RiverScenery.goalSpots.bank,3);nextNudge=performance.now()+9000;})],onClose:back});break;
        case 'cord':
          saved.pouch=true;sound.effect('pack');
          if(save())show('pouch',{eyebrow:'『탐험대 이야기』 · 여행 장비',title:'삼실 허리 주머니',body:'휴가 묶은 끈에 관찰 쪽지를 끼웠어요. 수첩에서 두 장소의 기록을 꺼낼 수 있어요.',
            choices:[choose('주머니에 넣은 쪽지 보기',journal),choose('다시 걷기',back)],onClose:back});
          break;
        case 'water':waterside();break;
        case 'lookout':
          saved.lookout=true;sound.effect('find');if(save())say('샛길에서 바라본 물결을 수첩에 표시했어요.');break;
      }
    }
    function inspect(event) {
      if(!info||panel||!saved||conflict)return;
      const hit=world.pick(event);
      if(!hit){showWay(2);say('금빛 고리를 따라가요. 사람이나 물고기도 짚어 보세요.');return;}
      const {id}=hit;
      if(id==='onwoo')return journal();
      if(id==='hyu'&&action())return act();
      if(id==='guard'){say('지켜보는 사람이에요. 숨기를 눌러요.');return;}
      if(id==='choeon'||id==='hyu'){showWay(3);say(objective());return;}
      if(id==='jar'){
        saved.jarSeen=true;
        const water=saved.water;
        if(water.fish||water.smell){
          saved.jarClue=water.fish?'fish':'smell';
          if(!save())return;
          world.pointTo(RiverScenery.goalSpots.bank,4);
          say((water.fish?'물고기 사진':'냄새 기록')+'과 빈 항아리를 이었어요. 물을 찾은 자리는 어디일까요?');
        }else{
          if(!save())return;
          world.pointTo(RiverScenery.goalSpots.river,3);
          say('빈 항아리예요. 물가 끝에서 물고기나 냄새를 기록해 봐요.');
        }
        sound.effect('pack');return;
      }
      if(info.near===id)return act();
      const label={water:'물고기',bank:'땅을 파는 사람들',potter:'토기장이'};
      world.pointTo(id==='water'?hit:RiverScenery.goalSpots[id],3);
      nextNudge=performance.now()+9000;sound.effect('find');
      say(label[id]+' 쪽으로 걸어가서 다시 눌러 봐요.');
    }
    function frame(next) {
      info=next;if(!saved || panel || document.hidden || disposed)return;
      sound.frame(next);
      if(next.moving){if(invitation)foldInvitation();idle=performance.now();saved.pos={x:next.x,z:next.z};}
      if(!walked){
        // 실제로 움직인 프레임의 거리만 더한다 (한 프레임 최대 0.5: 들켜서 제자리로 돌아가는 것은 걸음이 아니다).
        if(from&&next.moving)travelled+=Math.min(.5,Math.hypot(next.x-from.x,next.z-from.z));
        from={x:next.x,z:next.z};
        if(travelled>=BODY){walked=true;saved.walked=true;save();}
      }
      // 걸리기 직전: 시야에 들어서면 0.55초 동안 부채꼴이 붉게 빛난다. 그 사이에 숨거나 벗어나면 걸리지 않는다.
      if(!next.seenByGuard || performance.now()<=grace)spottedAt=0;
      else if(!spottedAt){spottedAt=performance.now();world.alarm(.6);}
      if(spottedAt && performance.now()-spottedAt>=550) {
        spottedAt=0;
        world.restore(checkpoint);saved.pos={...checkpoint};hidden=false;world.hide(false);grace=performance.now()+3000;
        // 되돌린 뒤 '숨기' 단추를 빛내 다음에는 몸을 낮추면 된다는 것을 보여 준다.
        hideGlowUntil=performance.now()+2200;
        setTimeout(()=>{if(!disposed){lastHud='';paint();}},2250);
        sound.effect('knock');say(saved.tier==='young'?'앗, 들킬 뻔했어요! 숨기를 누르고 가요.':'앗, 들킬 뻔했어요! 붉은 빛 안에 들어갔어요. 숨기를 누르고 지나가요.');save();
      }
      // 한동안 장소에 닿지 못하고 서 있으면 화살표로 한 번 알려 준다.
      if(!next.near && !next.moving && performance.now()-idle>9000 && performance.now()>nextNudge)showWay(2.2);
      if(performance.now()-lastSave>1800)save();
      paint();
    }
    ui.bind({inspect,move:(x,y)=>world.move(x,y),hide(value){hidden=value;if(value)hideGlowUntil=0;world.hide(value);},act,notes:journal,hint:hints,
      mute(){toggleSound();paint();}});
    const events=new AbortController(),options={signal:events.signal};
    document.addEventListener('visibilitychange',()=>{world.move(0,0);sound.pause(document.hidden||!!panel);if(document.hidden)save();},options);
    window.addEventListener('pagehide',save,options);
    window.addEventListener('storage',e=>{if(e.key===key && saved)save();},options);
    if(saved) {
      checkpoint=saved.checkpoint||{...RiverScenery.start};world.setTier(saved.tier);world.restore(saved.pos);
      walked=hasWalked(saved);
      if(entering&&save()&&!full){
        url.searchParams.delete('tier');url.searchParams.delete('sound');
        try{history.replaceState(history.state,'',url.href);}catch(_){}
      }
      window.OnyouCampaign?.enter('blood',{tier:saved.tier,sound:!sound.muted});
      if(saved.reward)window.OnyouCampaign?.complete('blood',saved.tier);
      if(saved.phase==='family')family();
      else if(saved.phase==='photo')askPhoto();
      else {back();offerCard();}
    }else menu();
    return {frame,act,refreshSound(){if(panel==='menu')menu();else if(!panel)paint();},dispose(){foldInvitation();save();disposed=true;events.abort();}};
  }
  window.RiverMission={start};
})();
