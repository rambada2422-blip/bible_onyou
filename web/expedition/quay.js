// The Nile is already red when the travellers arrive. Only their fieldwork is saved.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const world = el('world'), canvas = el('view'), panel = el('panel');
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const distance = (a, b) => Math.hypot(a.x-b.x, a.z-b.z);
  const ages = ['8~10세','11~13세','14~19세'];
  const sites = {
    dock:{x:-8,z:-2.6,name:'나무 부두',icon:'≈'}, boatman:{x:-4,z:1.9,name:'뱃사공',icon:'◒'},
    palace:{x:3.5,z:-1.8,name:'왕궁으로 난 길',icon:'♜'}, bank:{x:8,z:-2.4,name:'강가의 삽자국',icon:'⛏'},
    flax:{x:-1,z:2.5,name:'옹기 밑 아마끈',icon:'∞'}, reed:{x:10,z:1.3,name:'갈대 사이 샛길',icon:'≋'}
  };
  const levels = [
    {radius:2.15, speed:.65, angle:.54, capture:1.5, idle:20},
    {radius:1.65, speed:1, angle:.69, capture:.9, idle:25},
    {radius:1.4, speed:1.1, angle:.76, capture:.6, idle:30}
  ];
  const cover = {x:-1,z:.4};
  const storage = 'onyou.nile-quay.v1';
  const initial = () => ({x:-10,z:0,started:false,dock:false,talk:false,palace:false,bank:false,completed:false,bonus:false,flax:false,reed:false,checkpoint:0,waterFish:false,waterSmell:false});
  // 마지막으로 읽거나 쓴 저장 원문과, 읽지 못한 예전 기록 (12-16 저장 점검 H3).
  // 세 나이의 부두 기록이 한 키에 있고 원정은 이 키로 첫째 재앙을 마쳤는지 본다. 그래서 다른 창이 새로 쓴 기록은 덮지 않고,
  // 읽지 못한 기록은 따로 남긴 뒤에만 덮는다. 열 때는 원정이 주소로 넘긴 나이·소리처럼 바뀐 것이 있을 때만 쓴다.
  let stored = null, unread = null, staleStore = false;
  function restore() {
    try {
      stored = localStorage.getItem(storage);
      const saved = JSON.parse(stored);
      if (stored !== null && !(saved && Array.isArray(saved.slots))) unread = stored;
      if (saved && Array.isArray(saved.slots)) return { age:clamp(Number(saved.age)||0,0,2)|0, sound:saved.sound!==false,
        slots:ages.map((_,i)=>{
          const s=Object.assign(initial(),saved.slots[i]);
          s.x=Number.isFinite(s.x)?clamp(s.x,-11.8,11.8):-10;
          s.z=Number.isFinite(s.z)?clamp(s.z,-3.1,5.4):0;
          s.completed=s.completed===true;
          return s;
        }) };
    } catch (_) {
      // 깨진 JSON이면 원문을 기억해 두고 처음 상태로 연다. 저장소를 못 쓰는 환경(파일로 열기)이면 원문도 없다.
      if (typeof stored === 'string') unread = stored;
    }
    return {age:1,sound:true,slots:ages.map(initial)};
  }
  const game = restore();
  let age = game.age, s = game.slots[age], active = false, hidden = false, near = '', focus = null;
  let scene, camera, renderer, resolution, art, party, guardModel, cone, marker, mapContext, planCanvas;
  let t = 0, previous = 0, idle = 0, toastUntil = 0, invincible = 0, hintUntil = 0, nextSave = 0, lastFrame = 0;
  // 들킨 뒤에는 아이가 다시 걷기 시작할 때부터 2.5초 동안 경비병이 보지 않는다. 되돌아온 옹기 뒤에서 강둑 고리로 곧장 걸으면
  // 1.1~1.7초 만에 늘 다시 시야에 들어가, 1초쯤 머뭇거리는 아이는 끝없이 되돌아왔다 (12-17 아이 흉내 점검).
  let graceOnMove = false;
  let camX = -9, camZ=0, guard = {x:.6,z:-.8,angle:0}, fx = 0, fz = 0, stickId = null, modalClose = null, silentStore = false;
  let captureClock=0, voice=null, audioContext=null;
  // 물가 끝 (출 7:21): 발밑 고리, 물고기 짚기, 최온의 몸짓.
  let edgeAt=-10, gestureUntil=-10, fishing=false, edgeRing=null, fishMeshes=[];
  const waterLine=-2.45;
  const fishSpots=[-11.2,-5.6,-3.1,-.6,1.9,4.4,6.9,9.4,11.6].map((x,i)=>({x,z:(x>6.2?-5.25:-4.85)-(i%2)*.25}));
  const fishWords=['하수의 고기가 죽고','그 물에서는 악취가 나니','애굽 온 땅에는 피가 있으나'];
  const smellWords=['그 물에서는 악취가 나니','하수의 고기가 죽고','애굽 온 땅에는 피가 있으나'];
  const verse = ref => window.BO.palaceFirstVerses['7:'+ref];
  const attr='성경전서 개역한글판 © 대한성서공회 1961. Korean Revised Version © Korean Bible Society 1961.';
  const audioFiles = {boatman:'assets/audio/nile-quay/sharon-boatman.mp3',verse20:'assets/audio/nile-quay/verse20.mp3',verse21:'assets/audio/nile-quay/verse21.mp3',verse22:'assets/audio/nile-quay/verse22.mp3',verse23:'assets/audio/nile-quay/verse23.mp3',dock:'assets/audio/nile-quay/sharon-dock.mp3',bank:'assets/audio/nile-quay/sharon-bank.mp3',map:'assets/audio/nile-quay/sharon-map.mp3',verse24:'assets/audio/nile-quay/verse24.mp3'};
  const scriptLines={dock:'나일강 부두로 가자. 붉은 물 가까이에서 관측틀을 맞춰 봐.',bank:'물을 마실 수 없게 되자 사람들은 강가를 팠어. 강둑의 삽자국을 찾아봐.',map:'물이 있던 곳과 사람들이 땅을 판 곳을 차례로 짚어 봐.'};
  function store(){
    if(staleStore)return;
    const campaign=window.OnyouCampaign;
    try{
      // 이 페이지가 읽은 뒤 다른 창(또는 뒤로 가기로 되살아난 이전 페이지)이 새로 썼으면 덮지 않는다.
      if(localStorage.getItem(storage)!==stored){staleStore=true;campaign?.warnStorage('stale');return;}
      const next=JSON.stringify(game);
      if(next===stored)return;
      // 읽지 못한 예전 기록은 이 기기 안에 따로 남긴 뒤에만 덮는다. 남길 수 없으면 쓰지 않는다.
      if(unread!==null&&!campaign?.keepUnreadable(storage,unread,3)){silentStore=true;campaign?.warnStorage('full');return;}
      localStorage.setItem(storage,next);
      if(unread!==null)campaign?.warnStorage('damaged');
      stored=next;unread=null;silentStore=false;
    }catch(_){silentStore=true;campaign?.warnStorage('full');}
  }
  function stopAudio(){if(voice){voice.pause();voice=null;}if('speechSynthesis' in window) window.speechSynthesis.cancel();}
  function readText(text){if(!game.sound || !('speechSynthesis' in window))return;const u=new SpeechSynthesisUtterance(text);u.lang='ko-KR';u.rate=.94;speechSynthesis.speak(u);}
  function speak(text, clip){stopAudio();if(!game.sound)return;if(clip && audioFiles[clip]){const a=new Audio(audioFiles[clip]); voice=a; a.play().catch(()=>{if(voice===a)readText(text);});}else readText(text);}
  function readVerses(refs){
    stopAudio();if(!game.sound)return;
    function next(index){if(index>=refs.length)return;const n=refs[index],a=new Audio(audioFiles['verse'+n]);voice=a;
      a.onended=()=>{if(voice===a)next(index+1);};a.play().catch(()=>{if(voice===a)readText(refs.slice(index).map(verse).join(' '));});}
    next(0);
  }
  function chime(kind){if(!game.sound||!audioContext)return;try{const notes=kind==='caught'?[180,130]:kind==='reward'?[392,494,587]:[440,556];notes.forEach((n,i)=>{const o=audioContext.createOscillator(),g=audioContext.createGain(),at=audioContext.currentTime+i*.08;o.type='sine';o.frequency.value=n;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.035,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+.2);o.connect(g).connect(audioContext.destination);o.start(at);o.stop(at+.21);});}catch(_){}}
  function stopStick(){fx=fz=0;stickId=null;el('stick').firstElementChild.style.transform='';}
  function stand(){hidden=false;el('hide').setAttribute('aria-pressed','false');}
  function target(){return !s.dock?'dock':age===1&&!s.talk?'boatman':!s.bank?'bank':'map';}
  // 이미 기록을 마쳤고 지금 갈 곳이 아닌 장소: 단추 이름은 남겨 다시 읽게 하되 8~10세에게 크게 키우지는 않는다.
  // 강둑은 수첩 물길을 다 이을 때까지 지금 할 일이다 (12-17 아이 흉내 점검, 강기슭과 같은 규칙).
  function settled(k){const done={dock:s.dock,boatman:s.talk,bank:s.completed,palace:s.palace,flax:s.flax,reed:s.reed}[k];return !!done&&k!==target();}
  let mapPin='';
  const directionTarget=()=>mapPin&&hintUntil>t?mapPin:target();
  function progress(){mapPin='';idle=0;hintUntil=0;el('bag').classList.remove('beckon');store();hud();}
  function hud(){const k=target();world.dataset.stage=s.completed?'done':k;el('goal').textContent=s.completed?'남은 흔적 탐험':({dock:'부두에서 강물 살피기',boatman:'빈 항아리의 주인 찾기',bank:'사람들이 물을 구한 자리 찾기',map:'수첩에서 물길 잇기'})[k];tellCampaign();}
  // 열 재앙 원정: 강기슭을 마친 아이에게 부두는 첫째 재앙의 둘째 장소다. 하던 일과 마친 순간을 원정 기록에 알린다 (2차-02).
  function tellCampaign(){
    updateEntries();
    const tour=window.OnyouCampaign&&window.OnyouCampaign.quay;
    if(!tour||!active)return;
    if(s.completed)tour.finish(age);else tour.progress('부두 · '+el('goal').textContent,age);
  }
  function say(text,secs=4){el('message').textContent=text;toastUntil=t+secs;}
  function textNode(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
  function button(label,fn,primary=false){const b=textNode('button',label,primary?'primary':'');b.onclick=fn;return b;}
  function dismiss(){if(panel.open)panel.close();modalClose=null;stopAudio();idle=0;stopStick();}
  function show(tag,title,nodes,buttons,onCancel=dismiss){
    stopStick();stopAudio();el('panel-tag').textContent=tag;el('panel-name').textContent=title;
    el('content').replaceChildren(...nodes.map(n=>typeof n==='string'?textNode('p',n):n));el('choices').replaceChildren(...buttons);
    modalClose=onCancel;if(!panel.open)panel.showModal(); panel.scrollTop=0;
  }
  panel.addEventListener('cancel',e=>{e.preventDefault();(modalClose||dismiss)();});
  function updateEntries(){
    // 강기슭을 거쳐 부두에 도착한 경우에만 지금 고른 연령의 완료를 확인한다.
    const locked=fromRiverbank&&!s.completed;
    for(const gate of entries)gate.hidden=locked;
  }
  function selectAge(i){
    age=game.age=i;s=game.slots[age];ages.forEach((_,j)=>el('age'+j).setAttribute('aria-pressed',String(j===i)));
    el('enter').textContent=s.completed?'부두 다시 둘러보기':s.started?'탐험 이어 하기':'부두로 들어가기';
    updateEntries();
    // 열 때도 저장한다. 원정이 주소로 넘긴 나이·소리는 주소에서 지운 뒤라 여기서 남겨야 새로 고침 뒤에도 같다 (quay-dust 시험).
    // store()는 바뀐 것이 없으면 쓰지 않고, 읽지 못한 기록은 따로 남긴 뒤에 쓴다.
    store();
  }
  ages.forEach((_,i)=>{el('age'+i).onclick=()=>selectAge(i);});
  const entry = new URL(location.href);
  const entryHash = entry.hash || (document.body.dataset.entry ? '#'+document.body.dataset.entry : '');
  const passedSound = entry.searchParams.has('sound');
  const riverTier = ['young','middle','older'].indexOf(entry.searchParams.get('tier'));
  if(['','#frogs','#dust8','#pasture9','#quay'].includes(entryHash) && riverTier>=0){
    age=riverTier;
    if(entry.searchParams.has('sound'))game.sound=entry.searchParams.get('sound')!=='off';
    entry.searchParams.delete('tier');entry.searchParams.delete('sound');
    try {history.replaceState(history.state,'',entry.href);} catch (_) {}
  }
  if(!passedSound&&window.OnyouCampaign?.sound()===false)game.sound=false;
  function verseNodes(refs,child){
    if(age===0)return [textNode('p','어린이 풀이 · 출 '+refs.map(i=>'7:'+i).join(', '),'credit'),child];
    return [...refs.map(i=>textNode('blockquote','출 7:'+i+'　'+verse(i))),textNode('p',attr,'credit')];
  }
  function quest(){
    const k=target(), refs=k==='dock'?[20,21]:k==='boatman'?[24]:age===2?[22,23,24]:[24];
    const child=k==='dock'?'모세와 아론이 하나님이 말씀하신 대로 했어요. 강물이 피로 변해서 마실 수 없었어요.':'사람들은 강가를 파서 마실 물을 찾았어요.';
    const nodes=verseNodes(refs,child);if(age===0)nodes.push(textNode('p',k==='dock'?'≈　붉은 물결 그림':'⛏　삽자국 그림','trail-icon'));
    const clues=riverClue(),water=waterLines().map(line=>textNode('p',line,'water-line'));
    // 어린이의 두 현장 기록이 겹칠 때도 물고기와 냄새는 첫 장에 나란히 남긴다.
    const flax=s.flax===true,reed=s.reed===true;
    const split=age===0&&(flax||reed)&&(water.length===3||(clues.length>0&&water.length>0));
    if(flax||reed){
      const found=[];
      if(flax)found.push('아마끈 손목띠');
      if(reed)found.push(split?'갈대 사이의 낮은 창':'갈대 사이의 낮은 창 · 부두와 강둑');
      const notes=textNode('div','',age===0?'quay-notes young':'quay-notes');
      notes.append(...(split?water.slice(0,2):[...clues,...water]),textNode('p','『탐험대 이야기』 '+found.join(' / '),'water-line'));
      nodes.push(notes);
    }else nodes.push(...clues,...water);
    const choices=[button('듣기',()=>age===0?speak(k==='dock'?scriptLines.dock:scriptLines.bank,k==='dock'?'dock':'bank'):readVerses(refs)),button('현장으로',dismiss,true)];
    if(split)choices.push(button('강기슭 쪽지 보기',()=>{
      const extra=textNode('div','','quay-river-note');
      extra.append(...clues,...water.slice(2));
      show('퀘스트 수첩','강기슭 쪽지',[extra],[button('수첩으로',quest,true)],quest);
    }));
    show('퀘스트 수첩','부두에서 끊긴 물길',nodes,choices);
  }
  function bag(){
    const k=target(), key=k;
    const details=k==='boatman'?'빈 물항아리가 놓인 곳에서 뱃사공의 이야기를 들어 봐.':scriptLines[k];
    const name=k==='map'?'수첩':sites[k].name;
    const guide=()=>{mapPin='';hintUntil=t+12;say(name+' 방향을 따라가 보자.',4);};
    const again=()=>{dismiss();guide();};
    const choices=[button('다시 듣기',()=>speak(details,key)),button('길 안내',again),button('닫기',dismiss)];
    if(mapContext)choices.push(BO.riverMap.friends({canvas:planCanvas,dialog:show,dismiss,button,
      observe:interact,guide,journal:quest,gear:s.flax?'band':null}));
    show('가방 속 통역기','샤론의 단서',[details],choices);
    speak(details,key);
  }
  function keepSound(value){
    game.sound=value;store();
    window.OnyouCampaign?.enter(null,{sound:value});
  }
  window.addEventListener('onyou-soundchange',event=>{
    const previous=game.sound;game.sound=event.detail===true;
    if(!game.sound)stopAudio();
    if(previous!==game.sound&&active&&panel.open&&panel.textContent.includes('부두에서 잠시 쉬기'))pause();
  });
  function atScene(hash){try{history.replaceState(null,'',location.pathname+location.search+hash);}catch(_){/* 주소를 쓸 수 없는 환경 */}}
  function openPastures(){
    home();atScene('#pasture9');
    window.OnyouCampaign?.enter('livestock',{tier:age,sound:game.sound});
    world.hidden=true;
    window.PastureField.open(age,{sound:game.sound,soundChanged:keepSound,onExit:()=>{
      world.hidden=false;home();el('pastureOpen').focus();
    }});
  }
  function openDust(){
    home();atScene('#dust8');
    world.hidden=true;
    window.OnyouCampaign?.enter('gnats',{tier:age,sound:game.sound});
    const toGoshen=window.OnyouCampaign?()=>window.OnyouCampaign.go('flies',{tier:age,sound:game.sound}):null;
    window.DustField.open(age,{sound:game.sound,soundChanged:keepSound,nextMission:toGoshen||openPastures,
      nextLabel:toGoshen?'넷째 재앙 · 고센 담길로':'다섯째 재앙 · 두 목장으로',onExit:()=>{
      world.hidden=false;home();el('dustOpen').focus();
    }});
  }
  function openFrogs(){
    home();atScene('#frogs');
    window.OnyouCampaign?.enter('frogs',{tier:age,sound:game.sound});
    window.FrogField.open(age, {sound:game.sound, wrist:s.flax, soundChanged:keepSound, nextMission:openDust});
  }
  function openKiln(params){
    const url=new URL(document.body.dataset.kilnLookout,document.baseURI);
    url.hash=new URLSearchParams(params).toString();
    location.assign(url);
  }
  // 강기슭에서 건너온 아이(#quay)에게는 부두가 남은 동안 둘째 재앙 이후의 입구를 숨긴다. 부두를 마쳐야 둘째 재앙이 열린다.
  const fromRiverbank=entryHash==='#quay';
  const entries=['frogsOpen','dustOpen','pastureOpen'].map(el);
  if(fromRiverbank){
    document.body.classList.add('quay-cover');
    el('landing').querySelector('.eyebrow').textContent='출애굽기 7장　/　첫째 재앙 · 두 번째 장소';
    el('landing').querySelector('.lead').textContent='강기슭 다음은 나일강 부두예요. 피로 변한 강물과 사람들이 물을 구한 자리를 기록해요.';
  }
  if(document.body.dataset.kilnLookout && !['#frogs','#dust8','#pasture9'].includes(entryHash)){
    const kiln=button('여섯째 재앙 · 작업장 바깥',()=>openKiln({age:String(age),sound:game.sound?'1':'0'}));
    kiln.id='kilnOpen';
    el('pastureOpen').after(kiln);
    entries.push(kiln);
  }
  selectAge(age);
  // 개구리 현장을 포함한 나머지 표지 스크립트도 끝나야 첫 조작을 받는다.
  document.addEventListener('DOMContentLoaded',()=>{
    el('landing').querySelector('.cover-copy').hidden=false;
    el('adult').hidden=false;
  },{once:true});
  el('frogsOpen').onclick=openFrogs;
  el('dustOpen').onclick=openDust;
  el('pastureOpen').onclick=openPastures;
  if(entryHash==='#dust8'||entryHash==='#pasture9'){
    const pastures=entryHash==='#pasture9';
    const start=el(pastures?'pastureOpen':'dustOpen');
    document.body.classList.add(pastures?'pasture-cover':'dust-cover');
    el('landing').querySelector('h1').textContent=pastures?'두 목장의 기록':'티끌과 술객의 증언';
    el('landing').querySelector('.eyebrow').textContent=pastures?'출애굽기 9장　/　다섯째 재앙':'출애굽기 8장　/　셋째 재앙';
    el('landing').querySelector('.lead').textContent=pastures?'두 목장이 보이는 언덕이에요. 두 목장은 어떻게 다를까요?':'땅의 티끌이 무엇이 되었을까요? 확대경으로 찾아봐요.';
    start.textContent=pastures?'언덕으로':'흙마당으로';
    el('enter').classList.remove('primary');
    start.classList.add('primary');
  }
  function family(){
    const next=button('둘째 재앙으로',openFrogs,true);next.id='frogContinue';
    const nodes=verseNodes([24],'강물을 마실 수 없게 되자 사람들은 강가를 파서 물을 찾았어요.');
    nodes.push(textNode('p','물을 구하던 애굽 사람들은 어디에서 무엇을 했을까?'));
    show('1분 가족 카드','함께 읽는 출애굽기 7장',nodes,[button('듣기',()=>age===0?speak(scriptLines.bank,'bank'):speak(verse(24),'verse24')),next,button('더 탐험하기',dismiss),button('첫 화면',home)],home);
  }
  function rewards(){
    const familyLine=age===0?'출 7:24 · 어린이 풀이　강물을 마실 수 없게 되자 사람들은 강가를 파서 물을 찾았어요.':'출 7:24　'+verse(24);
    show('첫째 재앙 · 탐험 기록','부두에서 찾은 두 흔적',[s.bonus?'궁으로 향한 바로와 강가를 판 사람들의 발걸음을 구별해 기록했다.':'강의 물빛과 사람들이 물을 구한 자리가 한 줄로 이어졌다.',textNode('blockquote','부속 조각 1개 · 수신 안테나 고리\n도감 기록 1개 · 강물과 강가의 구덩이'),...(s.bonus?['보너스 · 근거 메모와 갈대 문양을 수첩에 새겼다.']:[]),textNode('p','1분 가족 카드 · 사람들은 어디에서 무엇을 했을까?'),textNode('blockquote',familyLine),...(age>0?[textNode('p',attr,'credit')]:[]),...(silentStore?['이 브라우저에서는 닫은 뒤 기록을 보관할 수 없어요.']:[])],[button('1분 가족 카드',family,true)],family);chime('reward');
  }
  function dashboard(){
    let i=game.age;
    function draw(){
      const r=game.slots[i],sel=document.createElement('div');
      ages.forEach((a,j)=>sel.append(button(a,()=>{i=j;draw();},j===i)));
      const controls=[button('닫기',dismiss)];
      if(document.body.dataset.kilnLookout)controls.push(button('여섯째 재앙 · 부모·교사 수첩',()=>openKiln({report:String(i)})));
      const question=['사람들이 물을 찾으러 간 곳은 어디였을까?','뱃사공의 빈 항아리와 24절은 어떤 장소를 함께 가리킬까?','술객들이 비슷하게 행했을 때 바로가 하나님의 말씀을 들었다는 증거가 있을까?'][i];
      show('이 기기의 기록','부모·교사 수첩',[sel,ages[i]+' · '+(r.completed?'첫째 재앙 완료':r.started?'탐험 중':'시작 전')+' · 부속 '+Number(r.completed)+'/1 · 도감 '+Number(r.completed)+'/1',textNode('blockquote','출 7:24　'+verse(24)),textNode('p',attr,'credit'),question,i===2?'출 7:22–24에서 바로는 듣지 않고 궁으로 돌아갔다. 물을 구하려고 강가를 판 사람들과 행동이 다르다.':'출 7:24에서 애굽 사람들은 마실 물을 구하려고 강가를 팠다.',...window.FrogField.report(i),...window.DustField.report(i),...window.PastureField.report(i)],controls);
    }draw();
  }
  el('adult').onclick=dashboard;
  function drawMap(royal=false){
    let first=null,misses=0;const map=document.createElement('div');map.className='field-map';
    const note=textNode('p',royal?'바로가 있던 강가를 짚고, 그가 돌아간 곳을 짚자.':'물을 길으러 왔던 곳을 짚고, 사람들이 다시 물을 찾은 곳을 짚자.','map-note');
    const marks=[['dock','부두',15,56],['palace','궁문',53,25],['boatman','물항아리',44,80],['bank',age===0?'⛏ 삽자국':'파인 둑',85,53]];
    // 같은 단계에서 두 번 빗나가면 지금 짚을 핀에 금빛 원을 띄운다. 글을 건너뛰는 아이도 다음 핀을 찾게 한다 (12-17 아이 흉내 점검).
    const hintPin=want=>{for(const pin of map.querySelectorAll('[data-pin]'))pin.classList.toggle('pin-hint',pin.dataset.pin===want);};
    const miss=()=>{misses++;if(misses>=2)hintPin(first===null?'dock':(royal?'palace':'bank'));};
    function choose(id,b){
      if(first===null){
        if(id!=='dock'){note.textContent='출 7:20을 다시 떠올려 봐. 물이 변한 현장은 어디였지?';miss();return;}
        first=id;misses=0;hintPin('');b.setAttribute('aria-pressed','true');note.textContent=royal?'바로가 돌이킨 곳은 어디였을까?':'이제 물을 구하려 사람들이 향한 곳을 짚어 봐.';return;
      }
      if(id==='dock'){first=null;misses=0;hintPin('');b.setAttribute('aria-pressed','false');note.textContent='첫 위치를 다시 고를 수 있어.';return;}
      if(id!==(royal?'palace':'bank')){note.textContent=royal?'출 7:23에서 바로가 들어간 곳을 살펴봐.':'그 자리에서는 흙을 판 흔적을 보지 못했어. 출 7:24를 보고 다시 이어 보자.';miss();return;}
      if(royal)s.bonus=true;s.completed=true;progress();
      if(age===2&&s.palace&&!s.bonus&&!royal){
        show('현장 수첩 · 물길 완성','두 갈래의 발걸음',['사람들이 강가에서 물을 구한 길을 기록했다. 궁문에서 살핀 바로는 어디로 갔을까?',textNode('blockquote','출 7:23　'+verse(23)),textNode('p',attr,'credit')],[button('바로의 발걸음 잇기',()=>drawMap(true),true),button('기본 보상 받기',rewards)],rewards);
      }else rewards();
    }
    for(const [id,label,x,y] of marks){const b=button(label,()=>choose(id,b));b.dataset.pin=id;b.style.left=x+'%';b.style.top=y+'%';b.setAttribute('aria-pressed','false');map.append(b);}
    const refs=royal?[23]:[24];const content=verseNodes(refs,'사람들은 강가를 파서 마실 물을 찾았어요.');
    // 핀이 먼저 눈에 띄게 '현장 다시 보기'는 연한 단추로 둔다 (강기슭 사진 짚기 창과 같은 규칙).
    const back=button('현장 다시 보기',dismiss);back.classList.add('quiet');
    show('아이들의 현장 수첩',royal?'바로의 발걸음':'강가의 두 흔적', [...content,map,note],[back]);
    if(age===0)speak(scriptLines.map,'map');
  }
  function waterLines(){
    const lines=[];
    if(s.waterFish)lines.push('물가 · 죽은 물고기 (출 7:21)');
    if(s.waterSmell)lines.push('물가 · 나쁜 냄새, 마실 수 없는 물 (출 7:21)');
    if(s.waterFish&&s.waterSmell)lines.push('애굽 사람들은 이 물을 마실 수 없어서 강가를 두루 파서 물을 찾았어요 (출 7:24).');
    return lines;
  }
  function waterside(){
    fishing=false;
    const count=Number(s.waterFish)+Number(s.waterSmell);
    const body=count===2?['물가에서 본 두 가지를 수첩에 적었다.',waterLines()[2]]:[age===0?'강물이 붉게 변했어요. 물가에서 두 가지를 해 봐요.':'피로 변한 강의 부두 끝에 섰다. 물 위의 물고기를 짚고, 냄새를 맡아 기록하자.'];
    show('물가 기록 '+count+'/2','붉은 물가에서',body,[button((s.waterFish?'✓ ':'')+'물고기 짚기',startFishing,!s.waterFish),button((s.waterSmell?'✓ ':'')+'코 가까이 대 보기',smell),
      ...(age===0?[button('듣기',()=>speak(body[0]))]:[]),button('현장으로',dismiss)]);
    if(age===0)speak(body[0]);
  }
  function startFishing(){
    dismiss();fishing=true;
    say(age===0?'물 위에 떠 있는 하얀 물고기를 눌러요.':'붉은 물 위에 떠 있는 것을 화면에서 짚어 보자.',8);
  }
  // 물고기 무리의 화면 좌표 (CSS 픽셀). 3D가 없으면 평면 지도의 좌표.
  function fishScreen(){
    const r=(renderer?canvas:planCanvas).getBoundingClientRect(),list=[];
    for(const f of renderer?fishMeshes.map(g=>g.position):fishSpots){
      let x,y;
      if(renderer){const v=new window.THREE.Vector3(f.x,-.24,f.z).project(camera);x=(v.x+1)/2*r.width;y=(1-v.y)/2*r.height;}
      else{const W=planCanvas.width,H=planCanvas.height,k=Math.min(W/14,H/8.5);x=(W/2+(f.x-camX)*k)*r.width/W;y=(H*.52+(f.z-camZ)*k*.82)*r.height/H;}
      if(x>=0&&x<=r.width&&y>=0&&y<=r.height)list.push([x+r.left,y+r.top]);
    }
    return list;
  }
  function tapWater(e){
    if(!fishing||!active||panel.open||focus||!e.isPrimary)return;
    const hit=fishScreen().some(([x,y])=>Math.hypot(e.clientX-x,e.clientY-y)<(age===0?58:44));
    if(!hit){say('다시 살펴봐요. 물 위에 하얀 물고기가 떠 있어요.',4);return;}
    fishing=false;chime('found');
    if(age===0)waterNote('fish');else if(age===1)pickWord('fish');else pickVerse('fish');
  }
  // 물가의 사진과 단서는 수첩에서 가져온다. 목격한 내용을 덧붙일 뿐 부두의 조건을 대신하지 않는다.
  function riverClue(){
    try{
      const save=JSON.parse(localStorage.getItem('bo_riverbank_v1'));
      const tier=['young','middle','older'][age],record=save?.tier===tier?save:save?.otherTiers?.[tier];
      const water=record?.water;
      if(!water?.fish&&!water?.smell)return [];
      const nodes=[textNode('p','강기슭 기록 · 출 7:21 · '+[water.fish?'물고기 사진':'',water.smell?'냄새 기록':''].filter(Boolean).join(' · '),'water-line')];
      if(water.fish&&/^data:image\/jpeg;base64,/.test(water.shot?.image)){
        const img=new Image();img.src=water.shot.image;img.alt='휴가 강기슭에서 찍은 물고기';img.className='panel-photo';nodes.unshift(img);
      }
      return nodes;
    }catch(_){return [];}
  }
  function pickQuay(event){
    if(!active||panel.open||focus||!event.isPrimary||event.button!==0)return;
    ripple(world,event);
    if(fishing){tapWater(event);return;}
    if(fishScreen().some(([x,y])=>Math.hypot(x-event.clientX,y-event.clientY)<30)){
      if(near==='water')waterside();
      else say('물고기가 떠 있어요. 붉은 물가 끝으로 걸어가요.',4);
      return;
    }
    const screen=renderer?(x,z,y)=>project(canvas,camera,x,z,y):(x,z)=>{
      const w=planCanvas.width,h=planCanvas.height,k=Math.min(w/14,h/8.5);
      return [w/2+(x-camX)*k,h*.52+(z-camZ)*k*.82];
    };
    const people=[s,...companions,guard].map((p,i)=>({x:p.x,z:p.z,y:.73,ry:1,member:i,id:['lead','hint','notes','guard'][i]}));
    const hit=pick(event,screen,[...people,...Object.entries(sites).map(([id,spot])=>({...spot,id})),
      {id:'boatman',x:-4.53,z:1.5,y:.76,ry:1},{id:'palace',x:3.7,z:-2.94,y:.8,ry:1},
      {id:'palace',x:2.42,z:-2.94,y:.76,ry:1},{id:'palace',x:4.91,z:-3.19,y:.76,ry:1}]);
    mapPin='';
    if(hit?.id==='lead'||hit?.id===near)return interact();
    if(hit?.id==='notes')return quest();
    if(hit?.id==='guard')return say('옹기 뒤에서 숨기를 눌러요.',3);
    hintUntil=t+7;
    if(!hit||hit.id==='hint')return say(sites[target()]?sites[target()].name+' 쪽으로 걸어가요.':'수첩에서 물길을 이어요.',3);
    if(mapContext&&sites[hit.id])mapPin=hit.id;
    const dx=hit.x-s.x,dz=hit.z-s.z;
    say((Math.abs(dx)>Math.abs(dz)?dx<0?'←':'→':dz<0?'↑':'↓')+' '+sites[hit.id].name+' 가까이 가서 다시 눌러요.',4);
  }
  canvas.addEventListener('pointerdown',pickQuay);
  // 자동 조작 시험이 화면에 보이는 물고기 한 마리를 찾는다.
  window.__quayFish=Object.assign(()=>fishScreen().sort((a,b)=>Math.abs(a[0]-innerWidth/2)-Math.abs(b[0]-innerWidth/2))[0]||null,{all:fishScreen});
  world.addEventListener('pointerdown',e=>{if(e.target!==canvas&&e.target.id==='plan-view')pickQuay(e);});
  function smell(){
    fishing=false;
    const hold=button('꾹 누르기 · 냄새 맡기',()=>{});hold.className='hold';
    const note=textNode('p','','map-note');note.setAttribute('role','status');
    let timer=0;
    const done=()=>{clearTimeout(timer);timer=0;smelled();};
    hold.onclick=e=>{if(e.detail===0)done();};
    hold.addEventListener('pointerdown',e=>{e.preventDefault();hold.classList.add('holding');clearTimeout(timer);timer=setTimeout(done,700);});
    for(const name of ['pointerup','pointerleave','pointercancel'])hold.addEventListener(name,()=>{hold.classList.remove('holding');if(timer){clearTimeout(timer);timer=0;note.textContent='조금 더 길게 눌러요.';}});
    hold.addEventListener('contextmenu',e=>e.preventDefault());
    show('물가에서','코 가까이 대 보기',[age===0?'아래 단추를 꾹 누르고 있어요.':'아래 단추를 길게 눌러 물가의 냄새를 맡아 보자. 물은 만지지 않는다.',hold,note],[button('물가로',waterside)]);
  }
  function smelled(){
    if(!panel.open)return;
    dismiss();gestureUntil=t+2.4;chime('found');
    say('최온이 코를 막고 강물에서 돌아섰어요. 물에서 악취가 났어요 (출 7:21).',5);
    if(age===0){s.waterSmell=true;progress();}
    setTimeout(()=>{if(!active||panel.open)return;age===0?waterNote('smell'):age===1?pickWord('smell'):pickVerse('smell');},1400);
  }
  function pickWord(kind){
    const fish=kind==='fish',words=fish?fishWords:smellWords;
    show('수첩 · 출 7:21 낱말 잇기',fish?'짚은 물고기와 맞는 말은?':'코를 막게 한 냄새를 말하는 낱말은?',[textNode('blockquote','출 7:21　'+verse('21')),textNode('p',attr,'credit')],
      words.map((w,i)=>button(w,()=>{if(i===0)return waterNote(kind);
        show('다시 살펴보기','다른 낱말 살펴보기',[fish?'물 위의 물고기가 어떻게 되었는지 말하는 낱말을 찾아요.':'코를 막게 한 것을 말하는 낱말을 찾아요.'],[button('다시 고르기',()=>pickWord(kind),true)]);})));
  }
  function pickVerse(kind){
    const fish=kind==='fish',refs=fish?['17','20','21']:['19','21','24'];
    show('수첩 · 장절 찾기',fish?'물고기의 일이 적힌 절은?':'냄새와 마시지 못한 일이 함께 적힌 절은?',['절을 펴 읽고, 맞는 절을 수첩에 붙여요.'],
      refs.map(n=>button('출 7:'+n+' 펴기',()=>show('말씀 두루마리 · 읽기 전용','출애굽기 7:'+n,[textNode('blockquote',verse(n)),textNode('p',attr,'credit')],[
        button('이 절을 붙이기',()=>{if(n==='21')return waterNote(kind);
          show('다시 살펴보기','다른 절 살펴보기',[fish?'이 절에는 물고기 이야기가 없어요.':n==='24'?'이 절에는 마실 물을 구한 일이 있어요. 냄새 이야기는 다른 절에 있어요.':'이 절에는 냄새 이야기가 없어요.'],[button('다른 절 펴기',()=>pickVerse(kind),true)]);},true),
        button('다른 절 펴기',()=>pickVerse(kind))],()=>pickVerse(kind)))));
  }
  function waterNote(kind){
    const fish=kind==='fish';
    if(fish)s.waterFish=true;else s.waterSmell=true;progress();chime('found');
    const text=fish?(age===0?'강의 물고기가 죽었어요.':'피로 변한 강에서 물고기가 죽었다. 온우가 수첩에 그 자리를 적었다.')
      :(age===0?'최온이 코를 막았어요. 물에서 나쁜 냄새가 나서 마실 수 없어요.':'최온은 악취 때문에 코를 막고 돌아섰다. 애굽 사람들은 이 물을 마실 수 없었다.');
    show('수첩 · 물가 기록',fish?'물 위의 물고기':'마실 수 없는 물',[text,...verseNodes([21],'').filter(n=>n!=='')],
      [button('물가 기록으로',waterside,true),...(age===0?[button('듣기',()=>speak(text))]:[]),button('현장으로',dismiss)]);
  }
  function finishFocus(){
    const id=focus;focus=null;el('focus').hidden=true;el('hud').hidden=false;s[id]=true;
    if(id==='dock')el('act').focus({preventScroll:true});
    if(id==='dock')s.checkpoint=1;if(id==='bank')s.checkpoint=2;progress();chime('found');
    if(id==='bank')drawMap();else say(age===1?'휴가 빈 항아리 옆 사람을 가리킨다. 샤론으로 말을 들어 보자.':'온우가 강의 물빛을 수첩에 남겼다. 이제 사람들이 걸어간 자리를 찾아보자.',6);
  }
  function focusOn(id){stopStick();stand();focus=id;captureClock=0;el('focus').hidden=false;el('hud').hidden=true;
    drawFocus(0);
    el('focus-note').textContent='움직이는 금빛 원이 흰 원과 겹칠 때 기록하세요.';
    el('shutter').focus({preventScroll:true});}
  function closeFocus(){focus=null;el('focus').hidden=true;el('hud').hidden=false;idle=0;el('act').focus({preventScroll:true});}
  el('cancelFocus').onclick=closeFocus;
  function aligned(){return Math.abs(captureClock%2.6-1.3)<=(levels[age].capture+(s.flax ? .24 : 0))/2;}
  function drawFocus(elapsed){
    // 걸음은 큰 화면 간격에서 벽을 넘지 않게 80ms로 자른다. 관측틀 시계는 따로 잰다.
    // 가장 짧은 기회(0.6초)도 세 화면 이상 보이게 하며, 멈춘 탭의 시간은 제외한다.
    captureClock+=Math.min(.2,elapsed);
    const circle=el('focus').querySelector('b'),ready=aligned();
    circle.style.transform='scale('+(1+.49*Math.cos(captureClock*Math.PI/2.6))+')';
    circle.style.borderColor=ready?'#9ff2b8':'#edba61';
    const signal=String(ready);
    if(el('focus').dataset.ready!==signal)el('focus').dataset.ready=signal;
  }
  function capture(){if(!focus)return;if(aligned())finishFocus();else{el('focus-note').textContent='두 원의 크기가 맞고 테두리가 연둣빛이 될 때 눌러 봐.';chime('caught');}}
  el('shutter').addEventListener('pointerdown',e=>{if(e.isPrimary){e.preventDefault();capture();}});
  el('shutter').onclick=e=>{if(e.detail===0)capture();};
  function interact(){
    if(!active||panel.open||focus)return;
    mapPin='';const k=near;
    if(k==='water'){waterside();return;}
    if(!k){if(s.bank){drawMap(age===2&&s.completed&&s.palace&&!s.bonus);return;}say('단서 곁으로 조금 더 다가가 보자.');return;}
    if(k==='dock'){if(!s.dock)focusOn(k);else quest();return;}
    if(k==='boatman'){
      s.talk=true;progress();show('뱃사공 · 샤론의 통역','빈 물항아리',[...riverClue(),'“여기서 길을 수가 없어서, 항아리를 그대로 들고 갔지.”',textNode('p','휴가 강둑 쪽으로 이어진 발자국을 살핀다.','controls-tip')],[button('발자국 따라가기',dismiss,true)]);return;
    }
    if(k==='bank'){
      if(!s.dock || (age===1&&!s.talk)){say(!s.dock?'물길을 잇기 전에 부두에서 강물의 흔적을 담아 보자.':'빈 항아리의 주인을 찾아 그가 본 길도 확인하자.');return;}
      if(s.bank)drawMap(age===2&&s.completed&&s.palace&&!s.bonus);else focusOn(k);return;
    }
    if(k==='palace'){
      s.palace=true;progress();if(art&&art.replayPalace)art.replayPalace();
      const plate=document.createElement('img');plate.src='assets/palace-watch/magicians.jpg';plate.alt='왕궁에서 행동하는 애굽 술객들의 장면';plate.className='panel-photo';
      const nodes=verseNodes([22,23],'술객들도 비슷한 일을 했어요. 바로는 듣지 않고 궁으로 들어갔어요.');
      show('온우의 현장 기록','궁문으로 난 발자국',[plate,...nodes],[...(age>0?[button('본문 듣기',()=>readVerses([22,23]))]:[]),button('현장으로',dismiss,true),...(s.completed&&age===2&&!s.bonus?[button('바로의 길 기록',()=>drawMap(true))]:[])]);return;
    }
    if(k==='flax'){s.flax=true;progress();chime('found');show('숨은 재료 · 제작','아마끈 손목띠',['옹기 받침 밑의 여분 아마끈을 관측틀에 묶었다. 이제 두 원이 조금 덜 겹쳐도 흔들림 없이 기록할 수 있다.'],[button('손목에 차기',dismiss,true)]);return;}
    s.reed=true;progress();show('숨은 관찰점','갈대 사이의 낮은 창',['물동이를 들던 부두와 사람들이 땅을 판 강둑이 같은 물줄기 곁에 보인다.'],[button('강둑으로',dismiss,true)]);
  }
  el('quest').onclick=()=>s.bank&&!s.completed?drawMap():quest();el('act').onclick=interact;el('bag').onclick=bag;
  el('hide').onclick=()=>{hidden=!hidden;el('hide').setAttribute('aria-pressed',String(hidden));say(hidden?'몸을 낮췄다. 옹기 뒤에서는 시야가 끊긴다.':'다시 일어섰다.',2);};
  function home(){dismiss();if(focus)closeFocus();active=false;store();stopStick();stand();el('hud').hidden=true;el('landing').hidden=false;selectAge(age);}
  // 대화를 다시 그리면 키보드 초점이 사라진다. 누른 단추의 이름만 바꾼다.
  function pauseSound(enabled,change){
    const label=()=>enabled?'소리 끄기':'소리 켜기';
    const toggle=button(label(),()=>{
      enabled=!enabled;change(enabled);toggle.textContent=label();
    });
    toggle.type='button';
    return toggle;
  }
  function pause(){
    show('탐험 일시정지','부두에서 잠시 쉬기',['출 7:14–25 · 세 아이의 장비와 관찰 기록은 이 기기에 저장됩니다.'],[
      button('계속 탐험',dismiss,true),pauseSound(game.sound,keepSound),
      ...(s.completed?[button('가족 카드',family)]:[]),button('첫 화면',home)
    ]);
  }
  el('pause').onclick=pause;
  // 네 현장의 조이스틱과 같은 이동량. 창 전환·대화·손가락 입력이 시작되면 키를 놓는다.
  function keyboard(stick,enabled,move,act,hide){
    const held=new Set(),axes={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
      KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]};
    stick.tabIndex=0;stick.setAttribute('role','group');
    stick.title='방향키 또는 WASD로 이동 · E로 행동 · H로 숨기';
    stick.setAttribute('aria-label',stick.title);
    function apply(){
      let x=0,z=0;
      for(const code of held){x+=axes[code][0];z+=axes[code][1];}
      const len=Math.max(1,Math.hypot(x,z));
      move(x/len,z/len);
      stick.firstElementChild.style.transform='translate('+x/len*21+'px,'+z/len*21+'px)';
    }
    function stop(){if(held.size){held.clear();apply();}}
    window.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||!enabled()||document.querySelector('dialog[open]'))return;
      if(axes[e.code]){e.preventDefault();held.add(e.code);apply();return;}
      if(e.repeat)return;
      if(e.code==='KeyH'||e.code==='KeyE'||(e.code==='Space'&&!e.target.closest('button,a,input'))){
        e.preventDefault();stop();if(e.code==='KeyH')hide();else act();
      }
    });
    window.addEventListener('keyup',e=>{if(held.delete(e.code))apply();});
    window.addEventListener('blur',stop);
    document.addEventListener('visibilitychange',stop);
    document.addEventListener('pointerdown',stop,true);
    document.addEventListener('focusin',e=>{if(e.target.closest('dialog'))stop();});
  }
  function project(canvas,camera,x,z,y=0){
    const v=new THREE.Vector3(x,y,z).project(camera);
    return [(v.x+1)*canvas.clientWidth/2,(1-v.y)*canvas.clientHeight/2];
  }
  // 포인터가 닿은 화면에서 월드의 물체와 사람을 고른다. 로우 사양의 평면 지도도 자체 투영을 넘긴다.
  function pick(event,screen,items){
    const r=event.target.getBoundingClientRect();
    const x=event.clientX-r.left,y=event.clientY-r.top;
    const drawing=BO.riverMap.choose(event.target,x,y,items);
    if(drawing)return drawing;
    let match=null,best=1;
    for(const spot of items){
      const [u,v]=screen(spot.x,spot.z,spot.y||0);
      const [right]=screen(spot.x+(spot.rx||.52),spot.z,spot.y||0);
      const [,top]=screen(spot.x,spot.z,(spot.y||0)+(spot.ry||.55));
      const score=((x-u)/Math.max(24,Math.abs(right-u)))**2+((y-v)/Math.max(24,Math.abs(v-top)))**2;
      if(score<best){match=spot;best=score;}
    }
    return match;
  }
  function ripple(field,event){
    const ring=document.createElement('i');ring.className='quay-ripple';ring.setAttribute('aria-hidden','true');
    ring.style.left=event.clientX+'px';ring.style.top=event.clientY+'px';field.append(ring);
    setTimeout(()=>ring.remove(),640);
  }
  // 셋째와 다섯째 현장 관찰은 보행 속도와 별개의 실제 경과 시간으로 진행한다.
  // 일시 정지나 탭 전환 때 마지막으로 본 위치에서 이어 가고, 완료는 직접 선택한다.
  function observation(prefix,duration,restart){
    const progress=document.createElement('progress'),again=document.createElement('button');
    progress.max=duration;progress.setAttribute('aria-label','현장 관찰');
    again.textContent='장면 다시 보기';again.onclick=restart;
    const strip=document.createElement('div');strip.className='field-observation';
    strip.append(progress,again);el(prefix+'Hud').append(strip);
    const act=el(prefix+'Act');
    let start=0;
    function update(){
      const elapsed=Math.min(duration,Math.max(0,(performance.now()-start)/1000));
      const waiting=elapsed<duration;
      progress.value=elapsed;progress.hidden=!waiting;again.hidden=waiting;act.disabled=waiting;
      return elapsed;
    }
    return {update,begin(time){start=performance.now()-time*1000;act.textContent='계속';update();}};
  }
  // 세 친구도 이동 후 실제로 보이는 위치를 짚는다. 첫 아이는 현장 행동, 뒤따르는 친구는 단서와 수첩.
  function partySpots(stage,leader){
    return [leader,...stage.companions].map((p,i)=>({x:p.x,z:p.z,y:.63,rx:.27,ry:.74,member:i}));
  }
  // 느린 3D 화면에서 스틱을 놓는 사이 목적지를 지나치지 않도록 긴 걸음만 줄인다.
  // 진행선과 중심 사이의 거리와 남은 거리를 따로 본다. 지나가거나 옆으로 비키면 원래 속도다.
  function approachStep(mode,pointer,actor,target,x,z,step,easeLongSteps=false){
    if(mode!=='3d'||pointer===null||!target)return step;
    const strength=Math.hypot(x,z),extra=strength*step-.08;
    if(extra<=0)return step;
    const u=target.x-actor.x,v=target.z-actor.z;
    const ahead=(u*x+v*z)/strength,side=Math.abs(u*z-v*x)/strength;
    if(ahead<=.6*side||ahead>=1.25||side>=.6)return step;
    const fade=n=>{const a=clamp(n,0,1);return a*a*(3-2*a);};
    const weight=fade((1.25-ahead)/.55)*fade((ahead-.6*side)/.17)*fade((.6-side)/.35);
    // 스틱을 더 밀수록 실제 걸음도 늘어나며, 계속 밀면 중심을 통과한다.
    // 흙마당은 스틱을 놓은 입력이 몇 프레임 늦게 올 때가 있다. 초속 3.8칸 기준
    // 20fps보다 느린 긴 걸음에서만 더 감속하고, 중심을 지나면 곧장 원래 속도로 걷는다.
    const response=easeLongSteps ? .2-.08*fade((step-.19)/.19) : .2;
    return step*(1-weight*extra/(response+extra));
  }
  window.BO.quayControls={keyboard,project,pick,ripple,observation,partySpots,approachStep,pauseSound};

  const stick=el('stick');
  keyboard(stick,()=>active&&!focus&&stickId===null,(x,z)=>{fx=x;fz=z;},interact,()=>el('hide').click());
  function setStick(e){const b=stick.getBoundingClientRect(),r=b.width*.38,dx=(e.clientX-b.left-b.width/2)/r,dz=(e.clientY-b.top-b.height/2)/r,mag=Math.max(1,Math.hypot(dx,dz));
    fx=dx/mag;fz=dz/mag;stick.firstElementChild.style.transform='translate('+fx*r*.67+'px,'+fz*r*.67+'px)';}
  stick.addEventListener('pointerdown',e=>{if(stickId!==null)return;e.preventDefault();stickId=e.pointerId;stick.setPointerCapture(stickId);setStick(e);});
  stick.addEventListener('pointermove',e=>{if(e.pointerId===stickId)setStick(e);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(evt=>stick.addEventListener(evt,e=>{if(e.pointerId===stickId)stopStick();}));
  document.addEventListener('visibilitychange',()=>{previous=0;if(document.hidden){stopStick();stopAudio();store();if(active&&!panel.open&&!focus)pause();}});
  window.addEventListener('pagehide',store);
  function startWorld(){
    if(renderer||mapContext)return;
    try{
      const T=window.THREE;renderer=new T.WebGLRenderer({canvas,antialias:OnyouFieldResolution.antialias(),alpha:false,powerPreference:'low-power'});
      resolution=OnyouFieldResolution.bind(renderer,canvas,1.6);renderer.outputEncoding=T.sRGBEncoding;window.BO3D.models.config.srgbOutput=true;
      scene=new T.Scene();camera=new T.OrthographicCamera(-8,8,4,-4,.1,130);art=window.NileHarborArt.create(scene);
      party=['hero','curious','scribe'].map(k=>window.NileHarborArt.character(k));guardModel=window.NileHarborArt.character('guard');scene.add(...party,guardModel);
      const points=[0,0,0], idx=[];for(let i=0;i<=32;i++){const a=-levels[age].angle+i/32*2*levels[age].angle;points.push(Math.sin(a)*3.4,0,Math.cos(a)*3.4);if(i)idx.push(0,i,i+1);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(idx);
      cone=new T.Mesh(g,new T.MeshBasicMaterial({color:0xe29c46,side:T.DoubleSide,transparent:true,opacity:.39,depthWrite:false}));scene.add(cone);
      marker=new T.Mesh(new T.RingGeometry(.44,.51,38),new T.MeshBasicMaterial({color:0xffdb88,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;scene.add(marker);world.dataset.renderer='3d';
      edgeRing=new T.Mesh(new T.RingGeometry(.30,.40,28),new T.MeshBasicMaterial({color:0xfbe7bd,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));edgeRing.rotation.x=-Math.PI/2;edgeRing.visible=false;scene.add(edgeRing);
      // 물 위에 떠 있는 작고 흐린 물고기 (출 7:21). 8~10세도 볼 수 있게 피 표현 없이 단순한 몸통만 둔다.
      const body=new T.SphereGeometry(1,10,7),fin=new T.ConeGeometry(.6,1,3),skin=new T.MeshLambertMaterial({color:0xbfb294}),tail=new T.MeshLambertMaterial({color:0x9c8f77});
      fishMeshes=fishSpots.flatMap((f,i)=>[[-.22,.05,.95],[.27,-.12,.78]].map(([dx,dz,k])=>{
        const g=new T.Group(),m=new T.Mesh(body,skin);m.scale.set(.19*k,.05*k,.075*k);const c=new T.Mesh(fin,tail);c.scale.set(.11*k,.15*k,.11*k);c.rotation.z=Math.PI/2;c.position.x=-.23*k;
        g.add(m,c);g.position.set(f.x+dx,-.25,f.z+dz);g.rotation.y=.4*(i%3)-.3;scene.add(g);return g;}));
    }catch(error){
      if(renderer)renderer.dispose();renderer=null;
      planCanvas=document.createElement('canvas');planCanvas.id='plan-view';planCanvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:-1';canvas.replaceWith(planCanvas);mapContext=planCanvas.getContext('2d');world.dataset.renderer='map';
    }
    resize();
  }
  function resize(){if(renderer){renderer.setSize(world.clientWidth,world.clientHeight,false);}else if(mapContext){planCanvas.width=world.clientWidth;planCanvas.height=world.clientHeight;}}
  window.addEventListener('resize',resize);
  const companions=[{x:0,z:0},{x:0,z:0}];
  function start(){
    mapPin='';const first=!s.started;s.started=true;active=true;stopStick();stand();camX=s.x;camZ=s.z;hintUntil=idle=0;invincible=t+1.5;
    companions.forEach((p,i)=>{p.x=s.x-.7-i*.45;p.z=s.z+.8;});store();startWorld();
    if(cone){const pos=cone.geometry.attributes.position;for(let i=0;i<=32;i++){const a=(-1+i/16)*levels[age].angle;pos.setXYZ(i+1,Math.sin(a)*3.4,0,Math.cos(a)*3.4);}pos.needsUpdate=true;}
    window.OnyouCampaign?.enter(null,{sound:game.sound});
    el('landing').hidden=true;el('hud').hidden=false;hud();if(game.sound&&!audioContext){try{const AC=window.AudioContext||window.webkitAudioContext;if(AC)audioContext=new AC();}catch(_){}}
    const arrival=fromRiverbank?'강기슭을 살핀 세 아이가 강을 따라 나일강 부두에 닿았다. 샤론은 가방 속에 숨어 계속 통역한다. 이제 부두에서 귀환 부속의 신호를 따라간다.':'창세기로 향하던 타임머신이 시공간의 틈을 만나 출애굽 현장에 불시착했다. 샤론은 가방 속에 숨어 통역한다. 세 아이는 이제 부두에서 귀환 부속의 신호를 따라간다.';
    if(first){show('최현 박사의 수신 메모',fromRiverbank?'강기슭에서 부두로':'세 아이가 도착한 곳',[arrival,textNode('p','왼손 원으로 걷고, 오른손으로 관찰하거나 숨으세요. 위쪽 목표를 누르면 본문이 열립니다.','controls-tip'),...(mapContext?['이 기기에서는 평면 현장 지도로 탐험합니다.']:[])],[button('현장으로',()=>{dismiss();if(age===0)speak(scriptLines.dock,'dock');say('휴가 붉은 물결이 보이는 부두 쪽을 가리킨다.',4);},true)]);}
    else say(s.completed?'탐험 기록을 불러왔다. 숨은 장소도 둘러볼 수 있다.':'마지막으로 머문 자리에서 이어간다.',3);
    if(!lastFrame){lastFrame=requestAnimationFrame(frame);}
  }
  el('enter').onclick=start;
  function activeSite(){
    let id='',best=levels[age].radius;
    for(const [k,p] of Object.entries(sites)){const d=distance(s,p);
      if(d<best){id=k;best=d;}}
    if(!id&&s.z<waterLine)id='water';
    return id;
  }
  function blocked(x,z){return Math.hypot(x-cover.x,z-cover.z)<.72;}
  function patrol(dt,canDetect){
    const cycle=t*levels[age].speed*.56;guard.x=.65+Math.sin(cycle)*.75;guard.z=-.95;guard.angle=.12+Math.sin(cycle*.91)*1.5;
    if(!canDetect||invincible>t||graceOnMove)return;
    const dx=s.x-guard.x,dz=s.z-guard.z,d=Math.hypot(dx,dz);
    const along=clamp(((cover.x-guard.x)*dx+(cover.z-guard.z)*dz)/(d*d||1),0,1);
    const obscured=Math.hypot(guard.x+along*dx-cover.x,guard.z+along*dz-cover.z)<.89;
    if(d>3.4||obscured||(hidden&&distance(s,cover)<2.1))return;
    if(Math.cos(guard.angle)*dz+Math.sin(guard.angle)*dx<Math.cos(levels[age].angle)*d)return;
    const back=s.checkpoint>=2?{x:6.7,z:.4}:s.checkpoint?{x:-3.2,z:.55}:{x:-10,z:0};
    s.x=back.x;s.z=back.z;stopStick();stand();invincible=t+2;graceOnMove=true;el('knock').hidden=false;chime('caught');store();
  }
  function update(dt){
    const move=active&&!panel.open&&!focus;
    if(move){
      if(graceOnMove&&(fx||fz)){graceOnMove=false;invincible=Math.max(invincible,t+2.5);}
      const speed=hidden?1.8:3.7;
      const dx=clamp(s.x+fx*speed*dt,-11.8,11.8),dz=clamp(s.z+fz*speed*dt,-3.1,5.4),ox=s.x,oz=s.z;
      if(!blocked(dx,s.z))s.x=dx;if(!blocked(s.x,dz))s.z=dz;
      // 12-18 고침 69: 두 축이 함께 막혀 제자리면 물항아리 둘레를 따라 미끄러진다. 뱃사공 곁에서 강둑·궁문 쪽으로 곧장 밀면
      // 항아리 왼쪽 위에 닿아 그대로 멈췄다 (아이 흉내 67판). 미는 힘에서 항아리 쪽 몫만 빼므로 한가운데로 밀면 그대로 선다.
      if(s.x===ox&&s.z===oz&&blocked(dx,dz)){const nx=ox-cover.x,nz=oz-cover.z,nl=Math.hypot(nx,nz)||1,inward=((dx-ox)*nx+(dz-oz)*nz)/nl;
        const sx=clamp(dx-inward*nx/nl,-11.8,11.8),sz=clamp(dz-inward*nz/nl,-3.1,5.4);if(inward<0&&!blocked(sx,sz)){s.x=sx;s.z=sz;}}
      if(fz<-.3&&s.z<=-3.099)edgeAt=t;
      idle+=dt;if(!s.completed&&idle>=levels[age].idle){el('bag').classList.add('beckon');if(idle-dt<levels[age].idle){say('가방이 반짝인다. 샤론에게 다음 단서를 들을 수 있다.',5);hintUntil=t+6;}}
      if(t>=nextSave&&(fx||fz)){store();nextSave=t+1;}
    }
    patrol(dt,move);
    if(!el('knock').hidden&&invincible-t<1.15)el('knock').hidden=true;
    near=activeSite();
    el('act').textContent=({boatman:'통역',dock:'관측',bank:'관측',reed:'살피기',flax:'제작',palace:'살피기',water:'물가'})[near]||(s.bank?'수첩':'관찰');
    if(fishing&&near!=='water'){fishing=false;say('물가에서 멀어져 물고기 짚기를 접었다.',3);}
    el('act').classList.toggle('near-young',age===0&&!!near&&!settled(near));world.dataset.near=near; world.dataset.x=s.x.toFixed(2);world.dataset.z=s.z.toFixed(2);
    world.dataset.party=JSON.stringify([s,...companions].map(p=>[+p.x.toFixed(2),+p.z.toFixed(2)]));world.dataset.edge=String(t-edgeAt<.9);
    world.dataset.gesture=String(t<gestureUntil);world.dataset.fishing=String(fishing);
    if(t>=toastUntil)el('message').textContent='';
    const targetId=directionTarget(),hint=el('direction');let sign=null;
    if(!s.completed&&sites[targetId]&&(age===0||hintUntil>t)){sign=sites[targetId];const dx=sign.x-s.x,dz=sign.z-s.z;hint.textContent=(Math.abs(dx)>Math.abs(dz)?dx>0?'오른쪽':'왼쪽':dz>0?'아래쪽':'위쪽')+' · '+sign.name;
      if(distance(sign,s)<levels[age].radius)hint.textContent=sign.icon+'　'+sign.name+' · '+(mapContext&&near===targetId?el('act').textContent:'액션');}
    hint.hidden=!sign||!!focus||panel.open;
    if(marker){marker.visible=!!sign||!!near;const at=sign||sites[near];if(at)marker.position.set(at.x,.14,at.z);marker.scale.setScalar(1+Math.sin(t*3)*.07);}
    const lead= Math.hypot(fx,fz)>.08&&move;let last=s;
    companions.forEach((p,i)=>{const dx=last.x-p.x,dz=last.z-p.z,d=Math.hypot(dx,dz);p.moving=d>1.05;if(p.moving){const step=Math.min(d-1.02,dt*(4.25+i*.15));p.x+=dx/d*step;p.z+=dz/d*step;p.angle=Math.atan2(dx,dz);}last=p;});
    if(renderer){
      if(lead)party[0].rotation.y=Math.atan2(fx,fz);
      party.forEach((p,i)=>{const pos=i?companions[i-1]:s;p.position.set(pos.x,0,pos.z);if(i&&pos.angle!==undefined)p.rotation.y=pos.angle;p.userData.update?.(t,i?!!pos.moving:lead,hidden);});
      // 최온(두 번째 인물)이 코를 막고 강물에서 돌아선다. 앞장선 인물은 물가 끝에서 몸을 뒤로 젖혀 멈춘다.
      if(t<gestureUntil){party[1].rotation.y=0;party[1].rotation.x=.14;}else party[1].rotation.x=0;
      party[0].rotation.x+=((t-edgeAt<.5?-.16:0)-party[0].rotation.x)*Math.min(1,dt*12);
      const bump=t-edgeAt;edgeRing.visible=bump<.9;
      if(edgeRing.visible){if(bump<dt*1.5)edgeRing.position.set(s.x,.03,-3.42);edgeRing.material.opacity=.85*(1-bump/.9);edgeRing.scale.setScalar(.8+.6*bump);}
      guardModel.position.set(guard.x,0,guard.z);guardModel.rotation.y=guard.angle;guardModel.userData.update?.(t,true,false);
      cone.position.set(guard.x,.055,guard.z);cone.rotation.y=guard.angle;
    }
  }
  function drawFlat(){
    const ctx=mapContext,W=planCanvas.width,H=planCanvas.height,k=Math.min(W/14,H/8.5);
    const xy=p=>[W/2+(p.x-camX)*k,H*.52+(p.z-camZ)*k*.82];
    BO.riverMap.harbor(ctx,{W,H,k,xy,t,spots:fishSpots,sites,cover,guard,
      angle:levels[age].angle,team:[{x:s.x,z:s.z,moving:Math.hypot(fx,fz)>.08},...companions],
      sign:!s.completed&&(age===0||hintUntil>t)?sites[directionTarget()]:null,low:hidden,nose:t<gestureUntil,gear:s.flax?'band':null,focus});
  }
  function frame(now){
    lastFrame=0;if(!active){previous=0;return;}
    const elapsed=previous&&!document.hidden?Math.max(0,(now-previous)/1000):0;
    const dt=Math.min(.08,elapsed);previous=document.hidden?0:now;t+=dt;
    if(focus)drawFocus(elapsed);
    update(dt);
    const pos=focus?sites[focus]:s,lerp=1-Math.exp(-dt*6);
    camX+=(pos.x-camX)*lerp;camZ+=(pos.z-camZ)*lerp;
    if(renderer){const a=world.clientWidth/world.clientHeight;const h=focus?3.1:Math.max(4.45,3.35/a);
      camera.left=-h*a;camera.right=h*a;camera.top=h;camera.bottom=-h;camera.position.set(camX,16,camZ+14);camera.lookAt(camX,0,camZ-.46);camera.updateProjectionMatrix();art.update(t);resolution.frame();renderer.render(scene,camera);}
    else drawFlat();
    lastFrame=requestAnimationFrame(frame);
  }
  window.addEventListener('blur',stopStick);
})();
