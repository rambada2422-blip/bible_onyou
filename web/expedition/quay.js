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
  // 첫째 재앙 물가 기록 (동시10-01). 세 아이는 부두 끝에서 멈춘다. 물에 들어가지 않고 사진과 수첩으로만 본 것을 남긴다.
  const edgeZ = -3.1, photoStore = 'onyou.nile-quay.edge-photo.v1';
  const edgeOrder = ['fish','tint','smell'];
  // 11~13세 낱말 잇기의 네 번째 보기. 같은 7:21에 있지만 세 칸 어느 것의 일도 아니다.
  const edgeDrink = '애굽 사람들이 하수 물을 마시지 못하며';
  const edgeFacts = {
    fish:{label:'물고기',ref:'7:21',phrase:'하수의 고기가 죽고',easy:'강의 물고기가 죽었어요.',found:'휴의 사진에서 짚은 물 위의 물고기',obj:'물 위의 물고기 사진을'},
    tint:{label:'강물',ref:'7:20',phrase:'그 물이 다 피로 변하고',easy:'강물이 피로 변했어요.',found:'견본으로 남긴 붉은 강물',obj:'붉은 견본을'},
    smell:{label:'냄새',ref:'7:21',phrase:'그 물에서는 악취가 나니',easy:'물에서 나쁜 냄새가 났어요.',found:'물가에서 최온이 맡고 돌아선 냄새',obj:'최온이 냄새에 돌아선 기록을'}
  };
  const swatches = [{id:'blue',name:'파란빛',color:'#4f8fa3'},{id:'grass',name:'풀빛',color:'#6f8d4c'},{id:'red',name:'붉은빛',color:'#9a3732'},{id:'sand',name:'모랫빛',color:'#e2c48e'}];
  // Pale, still fish just past the quay, clear of the pier, the water steps, the palace path and the reeds.
  const fishGroups = [
    {x:-10.9,z:-4.2,members:[[-10.78,-3.98,.95],[-11.45,-4.36,.8]]},
    {x:-4.6,z:-4.85,members:[[-4.4,-4.74,.9],[-5.05,-5.02,.8]]},
    {x:-1.9,z:-4.2,members:[[-2.02,-3.97,.95],[-1.35,-4.34,.8]]},
    {x:.9,z:-4.25,members:[[1.03,-4.02,.95],[.36,-4.38,.8]]},
    {x:4.95,z:-4.22,members:[[4.85,-3.98,.9],[5.48,-4.36,.8]]},
    {x:6.3,z:-4.85,members:[[6.5,-4.74,.9],[5.9,-5.02,.8]]},
    {x:10,z:-4.65,members:[[10.3,-4.52,.9],[9.62,-4.84,.8]]}
  ];
  function edgeState(value) {
    const e=value&&typeof value==='object'?value:{};
    const spots=Array.isArray(e.spots)?e.spots.filter(p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)):[];
    return {photo:!!e.photo&&spots.length>0,spots,fish:!!e.fish,
      mark:Array.isArray(e.mark)&&e.mark.length===2&&e.mark.every(Number.isFinite)?e.mark:null,
      tint:e.tint==='red'?'red':null,smell:!!e.smell,links:Array.isArray(e.links)?edgeOrder.filter(id=>e.links.includes(id)):[]};
  }
  const initial = () => ({x:-10,z:0,started:false,dock:false,talk:false,palace:false,bank:false,completed:false,bonus:false,flax:false,reed:false,checkpoint:0,edge:edgeState()});
  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storage));
      if (saved && Array.isArray(saved.slots)) return { age:clamp(Number(saved.age)||0,0,2)|0, sound:saved.sound!==false,
        slots:ages.map((_,i)=>{const s=Object.assign(initial(),saved.slots[i]);s.x=Number.isFinite(s.x)?clamp(s.x,-11.8,11.8):-10;s.z=Number.isFinite(s.z)?clamp(s.z,-3.1,5.4):0;s.edge=edgeState(s.edge);return s;}) };
    } catch (_) { /* Storage may be unavailable when opened as a local file. */ }
    return {age:1,sound:true,slots:ages.map(initial)};
  }
  const game = restore();
  let age = game.age, s = game.slots[age], active = false, hidden = false, near = '', focus = null;
  let scene, camera, renderer, art, party, guardModel, cone, marker, mapContext, planCanvas;
  let t = 0, previous = 0, idle = 0, toastUntil = 0, invincible = 0, hintUntil = 0, nextSave = 0, lastFrame = 0;
  let camX = -9, camZ=0, guard = {x:.6,z:-.8,angle:0}, fx = 0, fz = 0, stickId = null, modalClose = null, silentStore = false;
  let captureClock=0, voice=null, audioContext=null;
  let decor=null, fishMesh=null, smellSprite=null, atEdge=false, pushing=false, smellUntil=0, smellNext=0, flinchUntil=0;
  let edgeImages={};
  try{const kept=JSON.parse(localStorage.getItem(photoStore));if(kept&&typeof kept==='object')edgeImages=kept;}catch(_){/* 사진은 이 기기에만 둔다 */}
  const verse = ref => window.BO.palaceFirstVerses['7:'+ref];
  const attr='성경전서 개역한글판 © 대한성서공회 1961. Korean Revised Version © Korean Bible Society 1961.';
  const audioFiles = {boatman:'assets/audio/nile-quay/sharon-boatman.mp3',verse20:'assets/audio/nile-quay/verse20.mp3',verse21:'assets/audio/nile-quay/verse21.mp3',verse22:'assets/audio/nile-quay/verse22.mp3',verse23:'assets/audio/nile-quay/verse23.mp3',dock:'assets/audio/nile-quay/sharon-dock.mp3',bank:'assets/audio/nile-quay/sharon-bank.mp3',map:'assets/audio/nile-quay/sharon-map.mp3',verse24:'assets/audio/nile-quay/verse24.mp3'};
  const scriptLines={dock:'나일강 부두로 가자. 붉은 물 가까이에서 관측틀을 맞춰 봐.',bank:'물을 마실 수 없게 되자 사람들은 강가를 팠어. 강둑의 삽자국을 찾아봐.',map:'물이 있던 곳과 사람들이 땅을 판 곳을 차례로 짚어 봐.'};
  function store(){try{localStorage.setItem(storage, JSON.stringify(game));}catch(_){silentStore=true;}}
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
  function progress(){idle=0;hintUntil=0;el('bag').classList.remove('beckon');store();hud();}
  function hud(){const k=target();world.dataset.stage=s.completed?'done':k;el('goal').textContent=s.completed?'남은 흔적 탐험':({dock:'부두에서 강물 살피기',boatman:'빈 항아리의 주인 찾기',bank:'사람들이 물을 구한 자리 찾기',map:'수첩에서 물길 잇기'})[k];}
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
  function selectAge(i){
    age=game.age=i;s=game.slots[age];ages.forEach((_,j)=>el('age'+j).setAttribute('aria-pressed',String(j===i)));
    el('enter').textContent=s.completed?'부두 다시 둘러보기':s.started?'탐험 이어 하기':'부두로 들어가기';store();
  }
  ages.forEach((_,i)=>{el('age'+i).onclick=()=>selectAge(i);});
  const entry = new URL(location.href);
  const entryHash = entry.hash || (document.body.dataset.entry ? '#'+document.body.dataset.entry : '');
  const riverTier = ['young','middle','older'].indexOf(entry.searchParams.get('tier'));
  if(['#frogs','#dust8','#pasture9'].includes(entryHash) && riverTier>=0){
    age=riverTier;
    if(entry.searchParams.has('sound'))game.sound=entry.searchParams.get('sound')!=='off';
    entry.searchParams.delete('tier');entry.searchParams.delete('sound');
    try {history.replaceState(history.state,'',entry.href);} catch (_) {}
  }
  selectAge(age);
  function verseNodes(refs,child){
    if(age===0)return [textNode('p','어린이 풀이 · 출 '+refs.map(i=>'7:'+i).join(', '),'credit'),child];
    return [...refs.map(i=>textNode('blockquote','출 7:'+i+'　'+verse(i))),textNode('p',attr,'credit')];
  }
  function quest(){
    const k=target(), refs=k==='dock'?[20,21]:k==='boatman'?[24]:age===2?[22,23,24]:[24];
    const child=k==='dock'?'모세와 아론이 하나님이 말씀하신 대로 했어요. 강물이 피로 변해서 마실 수 없었어요.':'사람들은 강가를 파서 마실 물을 찾았어요.';
    const nodes=verseNodes(refs,child);if(age===0)nodes.push(textNode('p',k==='dock'?'≈　붉은 물결 그림':'⛏　삽자국 그림','trail-icon'));
    const filledEdge=edgeCount(s.edge);
    nodes.push(textNode('p',edgeDone()?'물가 기록 3/3 · 다 채웠어요.':'물가 기록 '+filledEdge+'/3 · 부두 끝 물가에서 살펴 채워요.','edge-status'));
    show('퀘스트 수첩','부두에서 끊긴 물길',nodes,[button('듣기',()=>age===0?speak(k==='dock'?scriptLines.dock:scriptLines.bank,k==='dock'?'dock':'bank'):readVerses(refs)),...(filledEdge?[button('물가 기록 '+filledEdge+'/3',()=>edgeNotes(quest))]:[]),button('현장으로',dismiss,true)]);
  }
  function bag(){
    const k=target(), key=k;
    const details=k==='boatman'?'빈 물항아리가 놓인 곳에서 뱃사공의 이야기를 들어 봐.':scriptLines[k];
    const name=k==='map'?'수첩':sites[k].name;
    const again=()=>{dismiss();hintUntil=t+12;say(name+' 방향을 따라가 보자.',4);};
    show('가방 속 통역기','샤론의 단서',[details],[button('다시 듣기',()=>speak(details,key)),button('길 안내',again),button('닫기',dismiss)]);
    speak(details,key);
  }
  function keepSound(value){game.sound=value;store();}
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
    const url=new URL(document.body.dataset.kilnLookout,location.href);
    url.hash=new URLSearchParams(params).toString();
    location.assign(url);
  }
  if(document.body.dataset.kilnLookout && !['#frogs','#dust8','#pasture9'].includes(entryHash)){
    const kiln=button('여섯째 재앙 · 작업장 바깥',()=>openKiln({age:String(age),sound:game.sound?'1':'0'}));
    kiln.id='kilnOpen';
    el('pastureOpen').after(kiln);
  }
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
    show('첫째 재앙 · 탐험 기록','부두에서 찾은 두 흔적',[s.bonus?'궁으로 향한 바로와 강가를 판 사람들의 발걸음을 구별해 기록했다.':'강의 물빛과 사람들이 물을 구한 자리가 한 줄로 이어졌다.',textNode('blockquote','부속 조각 1개 · 수신 안테나 고리\n도감 기록 1개 · 강물과 강가의 구덩이'+(edgeDone()?'\n물가 기록 3칸 · 물고기, 강물, 냄새 (출 7:20–21)':'')),...(s.bonus?['보너스 · 근거 메모와 갈대 문양을 수첩에 새겼다.']:[]),textNode('p','1분 가족 카드 · 사람들은 어디에서 무엇을 했을까?'),textNode('blockquote',familyLine),...(age>0?[textNode('p',attr,'credit')]:[]),...(silentStore?['이 브라우저에서는 닫은 뒤 기록을 보관할 수 없어요.']:[])],[button('1분 가족 카드',family,true)],family);chime('reward');
  }
  function dashboard(){
    let i=game.age;
    function draw(){
      const r=game.slots[i],sel=document.createElement('div');
      ages.forEach((a,j)=>sel.append(button(a,()=>{i=j;draw();},j===i)));
      const controls=[button('닫기',dismiss)];
      if(document.body.dataset.kilnLookout)controls.push(button('여섯째 재앙 · 부모·교사 수첩',()=>openKiln({report:String(i)})));
      const question=['사람들이 물을 찾으러 간 곳은 어디였을까?','뱃사공의 빈 항아리와 24절은 어떤 장소를 함께 가리킬까?','술객들이 비슷하게 행했을 때 바로가 하나님의 말씀을 들었다는 증거가 있을까?'][i];
      show('이 기기의 기록','부모·교사 수첩',[sel,ages[i]+' · '+(r.completed?'첫째 재앙 완료':r.started?'탐험 중':'시작 전')+' · 부속 '+Number(r.completed)+'/1 · 도감 '+Number(r.completed)+'/1 · 물가 기록 '+edgeCount(r.edge)+'/3',textNode('blockquote','출 7:24　'+verse(24)),textNode('p',attr,'credit'),question,i===2?'출 7:22–24에서 바로는 듣지 않고 궁으로 돌아갔다. 물을 구하려고 강가를 판 사람들과 행동이 다르다.':'출 7:24에서 애굽 사람들은 마실 물을 구하려고 강가를 팠다.',...window.FrogField.report(i),...window.DustField.report(i),...window.PastureField.report(i)],controls);
    }draw();
  }
  el('adult').onclick=dashboard;
  function drawMap(royal=false){
    let first=null;const map=document.createElement('div');map.className='field-map';
    const note=textNode('p',royal?'바로가 있던 강가를 짚고, 그가 돌아간 곳을 짚자.':'물을 길으러 왔던 곳을 짚고, 사람들이 다시 물을 찾은 곳을 짚자.','map-note');
    const marks=[['dock','부두',15,56],['palace','궁문',53,25],['boatman','물항아리',44,80],['bank',age===0?'⛏ 삽자국':'파인 둑',85,53]];
    function choose(id,b){
      if(first===null){
        if(id!=='dock'){note.textContent='출 7:20을 다시 떠올려 봐. 물이 변한 현장은 어디였지?';return;}
        first=id;b.setAttribute('aria-pressed','true');note.textContent=royal?'바로가 돌이킨 곳은 어디였을까?':'이제 물을 구하려 사람들이 향한 곳을 짚어 봐.';return;
      }
      if(id==='dock'){first=null;b.setAttribute('aria-pressed','false');note.textContent='첫 위치를 다시 고를 수 있어.';return;}
      if(id!==(royal?'palace':'bank')){note.textContent=royal?'출 7:23에서 바로가 들어간 곳을 살펴봐.':'그 자리에서는 흙을 판 흔적을 보지 못했어. 출 7:24를 보고 다시 이어 보자.';return;}
      if(royal)s.bonus=true;s.completed=true;progress();
      if(age===2&&s.palace&&!s.bonus&&!royal){
        show('현장 수첩 · 물길 완성','두 갈래의 발걸음',['사람들이 강가에서 물을 구한 길을 기록했다. 궁문에서 살핀 바로는 어디로 갔을까?',textNode('blockquote','출 7:23　'+verse(23)),textNode('p',attr,'credit')],[button('바로의 발걸음 잇기',()=>drawMap(true),true),button('기본 보상 받기',rewards)],rewards);
      }else rewards();
    }
    for(const [id,label,x,y] of marks){const b=button(label,()=>choose(id,b));b.dataset.pin=id;b.style.left=x+'%';b.style.top=y+'%';b.setAttribute('aria-pressed','false');map.append(b);}
    const refs=royal?[23]:[24];const content=verseNodes(refs,'사람들은 강가를 파서 마실 물을 찾았어요.');
    show('아이들의 현장 수첩',royal?'바로의 발걸음':'강가의 두 흔적', [...content,map,note],[button('현장 다시 보기',dismiss)]);
    if(age===0)speak(scriptLines.map,'map');
  }
  function finishFocus(){
    const id=focus;focus=null;el('focus').hidden=true;el('hud').hidden=false;s[id]=true;
    if(id==='dock')s.checkpoint=1;if(id==='bank')s.checkpoint=2;progress();chime('found');
    if(id==='bank')drawMap();else say(age===1?'휴가 빈 항아리 옆 사람을 가리킨다. 샤론으로 말을 들어 보자.':'온우가 강의 물빛을 수첩에 남겼다. 이제 사람들이 걸어간 자리를 찾아보자.',6);
  }
  function focusOn(id){stopStick();stand();focus=id;captureClock=0;el('focus').hidden=false;el('hud').hidden=true;
    el('focus-note').textContent='움직이는 금빛 원이 흰 원과 겹칠 때 기록하세요.';}
  function closeFocus(){focus=null;el('focus').hidden=true;el('hud').hidden=false;idle=0;}
  el('cancelFocus').onclick=closeFocus;
  function aligned(){return Math.abs(captureClock%2.6-1.3)<=(levels[age].capture+(s.flax ? .24 : 0))/2;}
  function capture(){if(!focus)return;if(aligned())finishFocus();else{el('focus-note').textContent='두 원의 크기가 맞고 테두리가 연둣빛이 될 때 눌러 봐.';chime('caught');}}
  el('shutter').addEventListener('pointerdown',e=>{if(e.isPrimary){e.preventDefault();capture();}});
  el('shutter').onclick=e=>{if(e.detail===0)capture();};
  // ── 첫째 재앙 물가 기록 (동시10-01) ──────────────────────────────────────
  function edgeCount(e){return [e.fish,e.tint==='red',e.smell].filter(Boolean).length;}
  function edgeDone(){const e=s.edge;return e.fish&&e.tint==='red'&&e.smell&&(age===0||edgeOrder.every(id=>e.links.includes(id)));}
  function edgeImage(){const src=edgeImages[age];return s.edge.photo&&typeof src==='string'&&src.startsWith('data:image/')?src:null;}
  function keepPhoto(src){edgeImages[age]=src;try{localStorage.setItem(photoStore,JSON.stringify(edgeImages));}catch(_){silentStore=true;}}
  function nearestFish(x){return fishGroups.reduce((a,b)=>Math.abs(b.x-x)<Math.abs(a.x-x)?b:a);}
  function edgeLabel(){
    const e=s.edge;
    if(!edgeImage())return '사진';if(!e.fish)return '짚기';if(!e.tint)return '물빛';
    if(age&&!edgeDone())return age===1?'잇기':'장절';
    return '물가 수첩';
  }
  function smellCue(){
    // 최온이 냄새에 놀라 강에서 돌아선다. 글을 읽지 않아도 몸짓과 냄새 표시로 알 수 있다.
    smellUntil=t+2.6;flinchUntil=t+1.1;smellNext=t+12;
    const c=companions[0];c.z=Math.min(5.4,c.z+.32);c.angle=0;c.moving=false;
    say(age===0?'최온: “윽, 냄새!” 물에서 나쁜 냄새가 나요 · 출 7:21':age===1?'최온이 강물 냄새에 놀라 돌아섰어요 · 출 7:21 냄새 칸':'최온이 강물 냄새에 놀라 돌아섰어요 · 수첩 냄새 칸',4);
    if(!s.edge.smell){s.edge.smell=true;store();}
  }
  function snapEdge(){
    const g=nearestFish(s.x);
    if(!renderer)return flatPhoto();
    // 휴가 관찰경으로 당겨 찍는다. 세 아이와 표시는 사진에 넣지 않는다.
    const hide=[...party,guardModel,cone,marker,decor.group,decor.ring,smellSprite],was=hide.map(o=>o.visible);
    hide.forEach(o=>{o.visible=false;});
    const W=canvas.width,H=canvas.height,a=W/H,wide=a>=1.5,halfW=wide?.8*a:1.2,halfH=wide?.8:1.2/a;
    camera.left=-halfW;camera.right=halfW;camera.top=halfH;camera.bottom=-halfH;
    camera.position.set(g.x,16,g.z+14);camera.lookAt(g.x,-.25,g.z);camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    const cw=wide?H*1.5:W,ch=cw/1.5,ox=(W-cw)/2,oy=(H-ch)/2,out=document.createElement('canvas');out.width=360;out.height=240;
    out.getContext('2d').drawImage(canvas,ox,oy,cw,ch,0,0,360,240);
    const v=new window.THREE.Vector3();
    const spots=g.members.map(([x,z,k])=>{v.set(x-.07*k,-.25,z).project(camera);
      return [+(((v.x+1)/2*W-ox)/cw).toFixed(3),+(((1-v.y)/2*H-oy)/ch).toFixed(3),+(.15*k).toFixed(3),+(.13*k).toFixed(3)];});
    hide.forEach((o,i)=>{o.visible=was[i];});
    return {image:out.toDataURL('image/jpeg',.84),spots};
  }
  function flatPhoto(){
    const out=document.createElement('canvas');out.width=360;out.height=240;const g=out.getContext('2d');
    g.fillStyle='#8f3d39';g.fillRect(0,0,360,240);g.strokeStyle='#c9796a';g.lineWidth=2;
    for(let i=0;i<9;i++){const y=20+i*25;g.beginPath();g.moveTo(0,y);g.quadraticCurveTo(90,y-8,180,y);g.quadraticCurveTo(270,y+8,360,y);g.stroke();}
    const spots=[[.42,.5,.15,.13],[.64,.36,.13,.11]];
    for(const [u,v,rx] of spots){
      const x=u*360,y=v*240,l=rx*270;g.fillStyle='#e6dcc3';
      g.beginPath();g.ellipse(x,y,l*.6,l*.22,0,0,Math.PI*2);g.fill();
      g.beginPath();g.moveTo(x-l*.5,y);g.lineTo(x-l*.95,y-l*.22);g.lineTo(x-l*.95,y+l*.22);g.closePath();g.fill();
      g.fillStyle='#3b322d';g.beginPath();g.arc(x+l*.38,y-2,2.4,0,Math.PI*2);g.fill();
    }
    return {image:out.toDataURL('image/jpeg',.84),spots};
  }
  function hitFish(x,y){
    // 8~10세는 손가락 끝이 조금 비껴도 물고기로 친다.
    const grow=age===0?1.3:1.1;
    return s.edge.spots.some(([u,v,rx,ry])=>((x-u)/(rx*grow))**2+((y-v)/(ry*grow))**2<=1);
  }
  function edgeStep(){
    const e=s.edge;
    if(!e.smell)smellCue();
    if(!edgeImage()){
      const shot=snapEdge();chime('found');
      e.photo=true;e.spots=shot.spots;e.fish=false;e.mark=null;keepPhoto(shot.image);store();
      pickFish();return;
    }
    if(edgeDone())edgeNotes();else continueEdge();
  }
  function retake(){const e=s.edge;e.photo=false;e.spots=[];e.fish=false;e.mark=null;store();dismiss();say('물가에서 다시 사진을 찍어 봐요.',3);}
  function pickFish(){
    const young=age===0;
    const aim=document.createElement('button');aim.type='button';aim.className='edge-pick';aim.setAttribute('aria-label','내 물가 사진에서 물고기 짚기');
    const img=document.createElement('img');img.src=edgeImage();img.alt='휴가 관찰경으로 당겨 찍은 붉은 강물 사진';
    const dot=document.createElement('i');dot.hidden=true;dot.setAttribute('aria-hidden','true');aim.append(img,dot);
    const hint=textNode('p','','edge-hint');hint.setAttribute('role','status');
    let x=.5,y=.5;
    const mark=()=>{dot.hidden=false;dot.style.left=(100*x)+'%';dot.style.top=(100*y)+'%';};
    aim.addEventListener('keydown',ev=>{
      const d={ArrowLeft:[-.04,0],ArrowRight:[.04,0],ArrowUp:[0,-.04],ArrowDown:[0,.04]}[ev.key];
      if(!d)return;ev.preventDefault();x=clamp(x+d[0],0,1);y=clamp(y+d[1],0,1);mark();
    });
    aim.onclick=ev=>{
      if(ev.detail>0){const r=img.getBoundingClientRect();x=(ev.clientX-r.left)/r.width;y=(ev.clientY-r.top)/r.height;dot.hidden=true;}else mark();
      if(!hitFish(x,y)){hint.textContent='다시 살펴봐요. 붉은 물 위에 물고기가 떠 있어요.';return;}
      s.edge.fish=true;s.edge.mark=[+x.toFixed(3),+y.toFixed(3)];store();chime('found');afterFish();
    };
    show('휴의 관찰경 사진',young?'사진에서 물고기를 짚어 봐요':'물 위에 뜬 물고기를 사진에서 짚어요',
      [young?'붉은 물 위에 가만히 떠 있는 물고기를 눌러요.':'휴가 관찰경으로 당겨 찍은 물가예요. 물 위에 가만히 떠 있는 것을 짚어 수첩 칸에 붙여요.',aim,hint],
      [button('현장으로',dismiss),button('다시 찍기',retake)]);
  }
  function afterFish(){
    if(age){linkPanel('fish');return;}
    show('휴의 탐험 수첩 · 물가 기록','물고기 칸을 채웠어요',[edgeFacts.fish.easy+' (출 7:21)'],
      [button('물빛 대 보기',matchTint,true),button('듣기',()=>speak(edgeFacts.fish.easy)),button('현장으로',dismiss)]);
  }
  function matchTint(){
    const young=age===0;
    const wrap=document.createElement('div');wrap.className='edge-tint';
    const frame=document.createElement('div');frame.className='edge-tint-photo';
    const img=document.createElement('img');img.src=edgeImage();img.alt='휴가 찍은 붉은 강물 사진';
    const card=textNode('span','','edge-tint-card');card.hidden=true;card.setAttribute('aria-hidden','true');frame.append(img,card);
    const row=document.createElement('div');row.className='edge-chips';row.setAttribute('role','group');row.setAttribute('aria-label','수첩 색 견본');
    const status=textNode('p','','edge-hint');status.setAttribute('role','status');
    for(const w of swatches){
      const chip=document.createElement('button');chip.type='button';chip.dataset.swatch=w.id;chip.style.setProperty('--swatch',w.color);
      chip.setAttribute('aria-label',w.name+' 견본 대 보기');
      const swatch=document.createElement('i');swatch.setAttribute('aria-hidden','true');chip.append(swatch,w.name);
      chip.onclick=()=>{
        card.hidden=false;card.style.background=w.color;card.textContent=w.name;
        if(w.id!=='red'){status.textContent=w.name+' 견본과 사진의 물빛이 달라요. 다른 견본을 대 봐요.';return;}
        s.edge.tint='red';store();chime('found');
        if(young)edgeNotes(dismiss,edgeFacts.tint.label+' 칸을 채웠어요. '+edgeFacts.tint.easy+' (출 7:20)');else linkPanel('tint');
      };
      row.append(chip);
    }
    wrap.append(frame,row,status);
    show('수첩 색 견본',young?'사진의 물빛과 같은 색 견본을 대 봐요':'수첩 색 견본을 사진의 물빛에 대 봐요',[wrap],[button('현장으로',dismiss)]);
  }
  function continueEdge(){
    const e=s.edge;
    if(!edgeImage()){dismiss();say('물가에서 먼저 사진을 찍어 봐요.',3);return;}
    if(!e.fish){pickFish();return;}
    if(!e.tint){matchTint();return;}
    const next=edgeOrder.find(id=>!e.links.includes(id)&&(id!=='smell'||e.smell));
    if(age&&next){linkPanel(next);return;}
    edgeNotes(dismiss,edgeDone()?'물가 기록 세 칸을 모두 채웠어요.'+(age===2?' 출 7:21 한 절에 물고기와 냄새 두 칸의 일이 함께 적혀 있어요.':''):'');
  }
  function link(id){if(!s.edge.links.includes(id))s.edge.links.push(id);store();chime('found');continueEdge();}
  function linkPanel(id,note=''){
    const f=edgeFacts[id],told=note?[textNode('p',note,'edge-hint')]:[];
    if(age===1){
      // 11~13세: 출 7:20–21의 세 낱말 가운데 이 칸에 맞는 것을 잇는다.
      show('휴의 탐험 수첩 · 낱말 잇기 · 출 7:20–21',f.label+' 칸에 맞는 말씀 낱말은?',
        [f.label+' 칸에 '+f.obj+' 붙였어요. 출애굽기 7:20–21에서 이 칸에 맞는 낱말을 골라 이어요.',...told],
        [...[...edgeOrder.map(other=>edgeFacts[other].phrase),edgeDrink].map(phrase=>button(phrase,()=>{
          if(phrase===f.phrase)link(id);
          else linkPanel(id,'“'+phrase+'”는 '+f.label+' 칸의 일이 아니에요. 사진과 칸을 다시 보고 골라 봐요.');
        })),button('현장으로',dismiss)]);
      return;
    }
    // 14~19세: 장절을 펴서 읽고, 이 칸의 일이 적힌 절을 찾아 넣는다.
    show('휴의 탐험 수첩 · 장절 찾아 넣기',f.label+' 칸의 근거가 되는 장절은?',
      [f.label+' 칸에 '+f.obj+' 붙였어요. 두루마리를 펴서 이 일이 적힌 절을 찾아 칸에 넣어요.',...told],
      [...['7:20','7:21','7:23','7:24'].map(ref=>button('출 '+ref+' 펴기',()=>openRef(id,ref))),button('현장으로',dismiss)]);
  }
  function openRef(id,ref){
    const f=edgeFacts[id];
    show('말씀 두루마리 · 읽기 전용','출애굽기 '+ref,[textNode('blockquote','출 '+ref+'　'+window.BO.palaceFirstVerses[ref]),textNode('p',attr,'credit')],
      [button('이 장절을 '+f.label+' 칸에 넣기',()=>{
        if(ref===f.ref){link(id);return;}
        linkPanel(id,id==='tint'&&ref==='7:21'?'7:21에도 피 이야기가 있어요. 강물이 피로 변한 일은 바로 앞 절에 적혀 있어요.':
          '출 '+ref+'에는 '+f.label+' 칸의 일이 적혀 있지 않아요. 다른 장절을 펴 봐요.');
      },true),button('듣기',()=>readVerses([Number(ref.slice(2))])),button('다른 장절 펴기',()=>linkPanel(id))],()=>linkPanel(id));
  }
  function edgeNotes(closed=dismiss,note=''){
    const e=s.edge,young=age===0,src=edgeImage(),nodes=[];
    const filled=id=>id==='fish'?e.fish:id==='tint'?e.tint==='red':e.smell;
    if(note){const told=textNode('p',note,'edge-note');told.setAttribute('role','status');nodes.push(told);}
    if(src){
      const shot=document.createElement('figure');shot.className='edge-shot';
      const img=document.createElement('img');img.src=src;img.alt='휴가 관찰경으로 찍은 붉은 강물 사진';shot.append(img);
      if(e.mark){const ring=document.createElement('i');ring.setAttribute('aria-hidden','true');ring.style.left=(100*e.mark[0])+'%';ring.style.top=(100*e.mark[1])+'%';shot.append(ring);}
      nodes.push(shot);
    }
    const list=document.createElement('ul');list.className='edge-slots';
    for(const id of edgeOrder){
      const f=edgeFacts[id],item=document.createElement('li'),linked=young?filled(id):e.links.includes(id);
      item.dataset.slot=id;item.dataset.filled=String(filled(id));item.dataset.linked=String(linked);
      const icon=document.createElement('span');icon.className='edge-icon';icon.dataset.icon=id;icon.setAttribute('aria-hidden','true');
      if(id==='tint'&&e.tint)icon.style.background=swatches.find(w=>w.id===e.tint).color;
      item.append(icon,textNode('b',f.label),textNode('span',!filled(id)?'아직 비어 있어요':young?f.easy:linked?'“'+f.phrase+'”':f.found,'edge-text'),
        textNode('em',linked?'출 '+f.ref:young?'':'장절 · ?'));
      list.append(item);
    }
    nodes.push(list,textNode('p',young?'어린이 풀이 · 출 7:20, 7:21':attr,'credit'));
    show('휴의 탐험 수첩 · 물가 기록','붉은 강 물가에서',nodes,[button(closed===dismiss?'현장으로':'수첩으로',closed),
      ...(age&&!edgeDone()&&e.fish&&e.tint?[button(age===1?'말씀 낱말 잇기':'장절 찾아 넣기',continueEdge,true)]:[]),
      ...(age===2&&!edgeDone()?[]:[button(young?'듣기':'출 7:20–21 듣기',()=>young?speak(edgeOrder.filter(filled).map(id=>edgeFacts[id].easy).join(' ')):readVerses([20,21]))])],closed);
  }
  function edgeFish(T){
    const group=new T.Group(),body=new T.MeshLambertMaterial({color:0xc8bd9d}),fin=new T.MeshLambertMaterial({color:0xa89b81,side:T.DoubleSide});
    const eye=new T.MeshBasicMaterial({color:0x615e54}),orb=new T.SphereGeometry(1,12,8),dot=new T.SphereGeometry(1,6,4),tail=new T.BufferGeometry();
    tail.setAttribute('position',new T.Float32BufferAttribute([-.17,.006,0,-.38,-.006,-.12,-.35,.044,.08],3));tail.computeVertexNormals();
    for(const g of fishGroups)for(const [x,z,k] of g.members){
      const one=new T.Group(),b=new T.Mesh(orb,body),e=new T.Mesh(dot,eye);
      one.position.set(x,-.255,z);one.scale.setScalar(k);one.rotation.y=Math.sin(x*3.1)*.25;
      b.scale.set(.23,.065,.091);e.position.set(.15,.05,.038);e.scale.set(.018,.012,.016);
      one.add(b,new T.Mesh(tail,fin),e);group.add(one);
    }
    return group;
  }
  function edgeDecor(T){
    // 물가 앞 점선과 발밑 원: 더 가면 물이라는 것을 글 없이 보여 준다.
    const group=new T.Group(),mat=new T.MeshBasicMaterial({color:0xfff3c4,transparent:true,opacity:0,depthWrite:false}),dash=new T.PlaneGeometry(.2,.06);
    for(let i=0;i<9;i++){const d=new T.Mesh(dash,mat);d.rotation.x=-Math.PI/2;group.add(d);}
    const ring=new T.Mesh(new T.RingGeometry(.22,.31,32),new T.MeshBasicMaterial({color:0xfff0b0,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.visible=false;group.visible=false;
    return {group,mat,ring};
  }
  function smellMark(T){
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.lineCap='round';
    for(const [w,color] of [[12,'#fff8e8'],[6,'#66724a']]){
      g.lineWidth=w;g.strokeStyle=color;
      for(const x of [34,64,94]){g.beginPath();g.moveTo(x,116);g.bezierCurveTo(x-18,96,x+18,80,x,60);g.bezierCurveTo(x-18,40,x+18,26,x,10);g.stroke();}
    }
    const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;
    const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:false}));sprite.scale.set(.66,.66,1);sprite.visible=false;sprite.renderOrder=5;
    return sprite;
  }
  function interact(){
    if(!active||panel.open||focus)return;
    const k=near;
    if(k==='edge'){edgeStep();return;}
    if(!k){if(s.bank){drawMap(age===2&&s.completed&&s.palace&&!s.bonus);return;}say('단서 곁으로 조금 더 다가가 보자.');return;}
    if(k==='dock'){if(!s.dock)focusOn(k);else quest();return;}
    if(k==='boatman'){
      s.talk=true;progress();show('뱃사공 · 샤론의 통역','빈 물항아리',['“여기서 길을 수가 없어서, 항아리를 그대로 들고 갔지.”',textNode('p','휴가 강둑 쪽으로 이어진 발자국을 살핀다.','controls-tip')],[button('발자국 따라가기',dismiss,true)]);return;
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
  function pause(){
    show('탐험 일시정지','부두에서 잠시 쉬기',['출 7:14–25 · 세 아이의 장비와 관찰 기록은 이 기기에 저장됩니다.'],[
      button('계속 탐험',dismiss,true),button(game.sound?'소리 끄기':'소리 켜기',()=>{game.sound=!game.sound;store();pause();}),
      ...(s.completed?[button('가족 카드',family)]:[]),button('첫 화면',home)
    ]);
  }
  el('pause').onclick=pause;
  const stick=el('stick');
  function setStick(e){const b=stick.getBoundingClientRect(),r=b.width*.38,dx=(e.clientX-b.left-b.width/2)/r,dz=(e.clientY-b.top-b.height/2)/r,mag=Math.max(1,Math.hypot(dx,dz));
    fx=dx/mag;fz=dz/mag;stick.firstElementChild.style.transform='translate('+fx*r*.67+'px,'+fz*r*.67+'px)';}
  stick.addEventListener('pointerdown',e=>{if(stickId!==null)return;e.preventDefault();stickId=e.pointerId;stick.setPointerCapture(stickId);setStick(e);});
  stick.addEventListener('pointermove',e=>{if(e.pointerId===stickId)setStick(e);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(evt=>stick.addEventListener(evt,e=>{if(e.pointerId===stickId)stopStick();}));
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopStick();stopAudio();store();if(active&&!panel.open&&!focus)pause();}});
  window.addEventListener('pagehide',store);
  function startWorld(){
    if(renderer||mapContext)return;
    try{
      const T=window.THREE;renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.outputEncoding=T.sRGBEncoding;window.BO3D.models.config.srgbOutput=true;
      scene=new T.Scene();camera=new T.OrthographicCamera(-8,8,4,-4,.1,130);art=window.NileHarborArt.create(scene);
      party=['hero','curious','scribe'].map(k=>window.NileHarborArt.character(k));guardModel=window.NileHarborArt.character('guard');scene.add(...party,guardModel);
      const points=[0,0,0], idx=[];for(let i=0;i<=32;i++){const a=-levels[age].angle+i/32*2*levels[age].angle;points.push(Math.sin(a)*3.4,0,Math.cos(a)*3.4);if(i)idx.push(0,i,i+1);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(idx);
      cone=new T.Mesh(g,new T.MeshBasicMaterial({color:0xe29c46,side:T.DoubleSide,transparent:true,opacity:.39,depthWrite:false}));scene.add(cone);
      marker=new T.Mesh(new T.RingGeometry(.44,.51,38),new T.MeshBasicMaterial({color:0xffdb88,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;scene.add(marker);
      fishMesh=edgeFish(T);decor=edgeDecor(T);smellSprite=smellMark(T);scene.add(fishMesh,decor.group,decor.ring,smellSprite);world.dataset.renderer='3d';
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
    const first=!s.started;s.started=true;active=true;stopStick();stand();camX=s.x;camZ=s.z;hintUntil=idle=0;invincible=t+1.5;
    companions.forEach((p,i)=>{p.x=s.x-.7-i*.45;p.z=s.z+.8;});store();startWorld();
    if(cone){const pos=cone.geometry.attributes.position;for(let i=0;i<=32;i++){const a=(-1+i/16)*levels[age].angle;pos.setXYZ(i+1,Math.sin(a)*3.4,0,Math.cos(a)*3.4);}pos.needsUpdate=true;}
    el('landing').hidden=true;el('hud').hidden=false;hud();if(game.sound&&!audioContext){try{const AC=window.AudioContext||window.webkitAudioContext;if(AC)audioContext=new AC();}catch(_){}}
    if(first){show('최현 박사의 수신 메모','세 아이가 도착한 곳',['창세기로 향하던 타임머신이 시공간의 틈을 만나 출애굽 현장에 불시착했다. 샤론은 가방 속에 숨어 통역한다. 세 아이는 이제 부두에서 귀환 부속의 신호를 따라간다.',textNode('p','왼손 원으로 걷고, 오른손으로 관찰하거나 숨으세요. 위쪽 목표를 누르면 본문이 열립니다.','controls-tip'),...(mapContext?['이 기기에서는 평면 현장 지도로 탐험합니다.']:[])],[button('현장으로',()=>{dismiss();if(age===0)speak(scriptLines.dock,'dock');say('휴가 붉은 물결이 보이는 부두 쪽을 가리킨다.',4);},true)]);}
    else say(s.completed?'탐험 기록을 불러왔다. 숨은 장소도 둘러볼 수 있다.':'마지막으로 머문 자리에서 이어간다.',3);
    if(!lastFrame){lastFrame=requestAnimationFrame(frame);}
  }
  el('enter').onclick=start;
  function activeSite(){
    let id='',best=levels[age].radius;
    for(const [k,p] of Object.entries(sites)){const d=distance(s,p);
      if(d<best){id=k;best=d;}}
    return id;
  }
  function blocked(x,z){return Math.hypot(x-cover.x,z-cover.z)<.72;}
  function patrol(dt,canDetect){
    const cycle=t*levels[age].speed*.56;guard.x=.65+Math.sin(cycle)*.75;guard.z=-.95;guard.angle=.12+Math.sin(cycle*.91)*1.5;
    if(!canDetect||invincible>t)return;
    const dx=s.x-guard.x,dz=s.z-guard.z,d=Math.hypot(dx,dz);
    const along=clamp(((cover.x-guard.x)*dx+(cover.z-guard.z)*dz)/(d*d||1),0,1);
    const obscured=Math.hypot(guard.x+along*dx-cover.x,guard.z+along*dz-cover.z)<.89;
    if(d>3.4||obscured||(hidden&&distance(s,cover)<2.1))return;
    if(Math.cos(guard.angle)*dz+Math.sin(guard.angle)*dx<Math.cos(levels[age].angle)*d)return;
    const back=s.checkpoint>=2?{x:6.7,z:.4}:s.checkpoint?{x:-3.2,z:.55}:{x:-10,z:0};
    s.x=back.x;s.z=back.z;stopStick();stand();invincible=t+2;el('knock').hidden=false;chime('caught');store();
  }
  function update(dt){
    const move=active&&!panel.open&&!focus;
    if(move){
      const speed=hidden?1.8:3.7;
      const dx=clamp(s.x+fx*speed*dt,-11.8,11.8),dz=clamp(s.z+fz*speed*dt,-3.1,5.4);
      if(!blocked(dx,s.z))s.x=dx;if(!blocked(s.x,dz))s.z=dz;
      idle+=dt;if(!s.completed&&idle>=levels[age].idle){el('bag').classList.add('beckon');if(idle-dt<levels[age].idle){say('가방이 반짝인다. 샤론에게 다음 단서를 들을 수 있다.',5);hintUntil=t+6;}}
      if(t>=nextSave&&(fx||fz)){store();nextSave=t+1;}
    }
    patrol(dt,move);
    if(!el('knock').hidden&&invincible-t<1.15)el('knock').hidden=true;
    near=activeSite();
    // 부두 끝(물가)에 서면 물가 기록을 할 수 있다. 처음 닿을 때 최온이 냄새에 놀라 돌아선다.
    const gap=s.z-edgeZ;
    if(!near&&gap<.45)near='edge';
    if(move&&gap<.45&&!atEdge&&t>=smellNext){atEdge=true;smellCue();}
    if(gap>.9)atEdge=false;
    pushing=move&&fz<-.25&&gap<.001;
    el('act').textContent=near==='edge'?edgeLabel():({boatman:'통역',dock:'관측',bank:'관측',reed:'살피기',flax:'제작',palace:'살피기'})[near]||(s.bank?'수첩':'관찰');
    el('act').classList.toggle('near-young',age===0&&!!near);world.dataset.near=near; world.dataset.x=s.x.toFixed(2);world.dataset.z=s.z.toFixed(2);
    world.dataset.edge=gap.toFixed(2);world.dataset.pushing=String(pushing);world.dataset.party=companions.map(p=>p.x.toFixed(2)+','+p.z.toFixed(2)).join(' ');
    if(t>=toastUntil)el('message').textContent='';
    const targetId=target(),hint=el('direction');let sign=null;
    if(!s.completed&&sites[targetId]&&(age===0||hintUntil>t)){sign=sites[targetId];const dx=sign.x-s.x,dz=sign.z-s.z;hint.textContent=(Math.abs(dx)>Math.abs(dz)?dx>0?'오른쪽':'왼쪽':dz>0?'아래쪽':'위쪽')+' · '+sign.name;
      if(distance(sign,s)<levels[age].radius)hint.textContent=sign.icon+'　'+sign.name+' · 액션';}
    hint.hidden=!sign||!!focus||panel.open;
    if(marker){marker.visible=!!sign||!!near;const water=near==='edge',at=water?nearestFish(s.x):sign||sites[near];if(at)marker.position.set(at.x,water?-.2:.14,at.z);marker.scale.setScalar(1+Math.sin(t*3)*.07);}
    if(focus){captureClock+=dt;const w=Math.cos(captureClock*Math.PI/2.6);const circle=el('focus').querySelector('b');circle.style.transform='scale('+(1+.49*w)+')';circle.style.borderColor=aligned()?'#9ff2b8':'#edba61';}
    // 물가에서 물 쪽으로 밀면 휴는 제자리에 서서 물을 바라본다. 걷는 몸짓을 하지 않는다.
    const lead= Math.hypot(fx,fz)>.08&&move&&!(pushing&&Math.abs(fx)<.35);let last=s;
    companions.forEach((p,i)=>{
      if(!i&&flinchUntil>t){p.moving=false;last=p;return;}
      const dx=last.x-p.x,dz=last.z-p.z,d=Math.hypot(dx,dz);p.moving=d>1.05;
      if(p.moving){const step=Math.min(d-1.02,dt*(4.25+i*.15));p.x+=dx/d*step;p.z=Math.max(edgeZ,p.z+dz/d*step);p.angle=Math.atan2(dx,dz);}
      last=p;
    });
    if(renderer){
      if(lead||pushing)party[0].rotation.y=Math.atan2(fx,fz);
      party[1].rotation.x=flinchUntil>t?.12:0;
      const near1=clamp((.9-gap)/.6,0,1),base=Math.floor(s.x/.32)-4;
      decor.group.visible=near1>0;decor.mat.opacity=near1*(pushing?1:.75);
      decor.group.children.forEach((d,i)=>d.position.set((base+i)*.32,.03,-3.33));
      decor.ring.visible=pushing;if(pushing){decor.ring.position.set(s.x,.04,s.z-.04);decor.ring.scale.setScalar(1+.18*Math.sin(t*9));}
      smellSprite.visible=smellUntil>t;
      if(smellSprite.visible){const c=companions[0];smellSprite.position.set(c.x+.34,1.72+.06*Math.sin(t*4),c.z+.05);smellSprite.material.opacity=clamp((smellUntil-t)/.5,0,1);}
      fishMesh.position.y=Math.sin(t*1.1)*.008;
      party.forEach((p,i)=>{const pos=i?companions[i-1]:s;p.position.set(pos.x,0,pos.z);if(i&&pos.angle!==undefined)p.rotation.y=pos.angle;p.userData.update?.(t,i?!!pos.moving:lead,hidden);});
      guardModel.position.set(guard.x,0,guard.z);guardModel.rotation.y=guard.angle;guardModel.userData.update?.(t,true,false);
      cone.position.set(guard.x,.055,guard.z);cone.rotation.y=guard.angle;
    }
  }
  function drawFlat(){
    const ctx=mapContext,W=planCanvas.width,H=planCanvas.height,k=Math.min(W/14,H/8.5);
    const xy=p=>[W/2+(p.x-camX)*k,H*.52+(p.z-camZ)*k*.82];
    ctx.fillStyle='#ddbc84';ctx.fillRect(0,0,W,H);const water=xy({x:0,z:-3.45})[1];ctx.fillStyle='#9d4543';ctx.fillRect(0,0,W,water);
    ctx.lineWidth=1;ctx.strokeStyle='#dea48d';for(let i=0;i<17;i++){const x=(i*97+t*5)%(W+40)-40,y=water-8-(i*21)%91;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+8,y+3,x+20,y);ctx.stroke();}
    ctx.textAlign='center';ctx.font='bold 15px sans-serif';for(const p of Object.values(sites)){const [x,y]=xy(p);ctx.fillStyle='#584d36';ctx.beginPath();ctx.ellipse(x,y,13,7,0,0,Math.PI*2);ctx.fill();ctx.fillText(p.icon+' '+p.name,x,y-12);}
    const [gx,gy]=xy(guard);ctx.save();ctx.translate(gx,gy);ctx.scale(1,.82);ctx.fillStyle='#b7662999';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,3.4*k,Math.PI/2-guard.angle-levels[age].angle,Math.PI/2-guard.angle+levels[age].angle);ctx.closePath();ctx.fill();ctx.restore();
    ctx.fillStyle='#e6dcc3';for(const g of fishGroups)for(const [mx,mz,k] of g.members){const [x,y]=xy({x:mx,z:mz});ctx.beginPath();ctx.ellipse(x,y,9*k,3.5*k,0,0,Math.PI*2);ctx.fill();}
    const gap=s.z-edgeZ;if(gap<.9){const [ex,ey]=xy({x:s.x,z:-3.33});ctx.save();ctx.globalAlpha=clamp((.9-gap)/.6,0,1);ctx.setLineDash([7,6]);ctx.lineWidth=3;ctx.strokeStyle='#fff3c4';ctx.beginPath();ctx.moveTo(ex-1.3*k,ey);ctx.lineTo(ex+1.3*k,ey);ctx.stroke();ctx.restore();}
    if(pushing){const [rx,ry]=xy(s);ctx.strokeStyle='#fff0b0';ctx.lineWidth=3;ctx.beginPath();ctx.arc(rx,ry,14+2*Math.sin(t*9),0,Math.PI*2);ctx.stroke();}
    if(smellUntil>t){const [sx,sy]=xy(companions[0]);ctx.strokeStyle='#66724a';ctx.lineWidth=3;for(const o of [-8,0,8]){ctx.beginPath();ctx.moveTo(sx+o,sy-14);ctx.quadraticCurveTo(sx+o-6,sy-22,sx+o,sy-30);ctx.quadraticCurveTo(sx+o+6,sy-38,sx+o,sy-46);ctx.stroke();}}
    const [cx,cy]=xy(cover);ctx.fillStyle='#9e5a36';ctx.beginPath();ctx.ellipse(cx,cy,.75*k,.52*k,0,0,Math.PI*2);ctx.fill();
    [guard,...companions.slice().reverse(),s].forEach((p,i)=>{const [x,y]=xy(p);ctx.fillStyle=['#81542c','#f0cc79','#3a7474','#c65d47'][i];ctx.beginPath();ctx.arc(x,y,hidden&&i===3?7:10,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff1ce';ctx.stroke();});
  }
  function frame(now){
    lastFrame=0;if(!active){previous=0;return;}
    const dt=previous?Math.min(.08,(now-previous)/1000):0;previous=now;if(!document.hidden)t+=dt;
    update(dt);
    const pos=focus?sites[focus]:s,lerp=1-Math.exp(-dt*6);
    camX+=(pos.x-camX)*lerp;camZ+=(pos.z-camZ)*lerp;
    if(renderer){const a=world.clientWidth/world.clientHeight;const h=focus?3.1:Math.max(4.45,3.35/a);
      camera.left=-h*a;camera.right=h*a;camera.top=h;camera.bottom=-h;camera.position.set(camX,16,camZ+14);camera.lookAt(camX,0,camZ-.46);camera.updateProjectionMatrix();art.update(t);renderer.render(scene,camera);}
    else drawFlat();
    lastFrame=requestAnimationFrame(frame);
  }
  window.addEventListener('blur',stopStick);
})();
