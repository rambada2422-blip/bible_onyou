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
  const Waterside = window.FirstPlagueWaterside;
  const initial = () => ({x:-10,z:0,started:false,dock:false,talk:false,palace:false,bank:false,completed:false,bonus:false,flax:false,reed:false,checkpoint:0,water:Waterside.blank()});
  // 첫째 재앙 물가: 부두 앞 물(z −3.5부터)에 닿는 줄. 물고기 두 무리는 부두 옆과 삽자국 너머 물 위에 떠 있다.
  const waterLine = -2.75, quayEdge = -3.1;
  const fishSchools = [
    {view:{x:-2.3,z:-4.75}, fish:[[-2.4,-4.4,.8],[-1.85,-4.85,.7],[-2.75,-5.0,.72]]},
    {view:{x:8.4,z:-5.2}, fish:[[8.3,-4.95,.8],[8.85,-5.3,.7],[7.95,-5.45,.72]]}
  ];
  const landEdge = x => x < 5.9 ? -3.74 : -4.28-.31*Math.sin(x*1.27)-.17*Math.cos(x*2.61);
  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storage));
      if (saved && Array.isArray(saved.slots)) return { age:clamp(Number(saved.age)||0,0,2)|0, sound:saved.sound!==false,
        slots:ages.map((_,i)=>{const s=Object.assign(initial(),saved.slots[i]);s.x=Number.isFinite(s.x)?clamp(s.x,-11.8,11.8):-10;s.z=Number.isFinite(s.z)?clamp(s.z,-3.1,5.4):0;s.water=Waterside.normalize(s.water);return s;}) };
    } catch (_) { /* Storage may be unavailable when opened as a local file. */ }
    return {age:1,sound:true,slots:ages.map(initial)};
  }
  const game = restore();
  let age = game.age, s = game.slots[age], active = false, hidden = false, near = '', focus = null;
  let scene, camera, renderer, art, party, guardModel, cone, marker, mapContext, planCanvas;
  let t = 0, previous = 0, idle = 0, toastUntil = 0, invincible = 0, hintUntil = 0, nextSave = 0, lastFrame = 0;
  let camX = -9, camZ=0, guard = {x:.6,z:-.8,angle:0}, fx = 0, fz = 0, stickId = null, modalClose = null, silentStore = false;
  let captureClock=0, voice=null, audioContext=null, smell=0, pushEdge=0, edgeDots=[];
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
    nodes.push(...waterNotes());
    show('퀘스트 수첩','부두에서 끊긴 물길',nodes,[button('듣기',()=>age===0?speak(k==='dock'?scriptLines.dock:scriptLines.bank,k==='dock'?'dock':'bank'):readVerses(refs)),button('현장으로',dismiss,true),...(s.water.photo?[button('물가 관찰경 기록',lens)]:[])]);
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
      show('이 기기의 기록','부모·교사 수첩',[sel,ages[i]+' · '+(r.completed?'첫째 재앙 완료':r.started?'탐험 중':'시작 전')+' · 부속 '+Number(r.completed)+'/1 · 도감 '+Number(r.completed)+'/1',...Waterside.lines(r.water,i).map(line=>'첫째 재앙 물가 · '+line),textNode('blockquote','출 7:24　'+verse(24)),textNode('p',attr,'credit'),question,i===2?'출 7:22–24에서 바로는 듣지 않고 궁으로 돌아갔다. 물을 구하려고 강가를 판 사람들과 행동이 다르다.':'출 7:24에서 애굽 사람들은 마실 물을 구하려고 강가를 팠다.',...window.FrogField.report(i),...window.DustField.report(i),...window.PastureField.report(i)],controls);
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
  // 물 위에 떠 있는 물고기 (강기슭 장면과 같은 모양). 아이들이 도착했을 때 이미 이렇게 떠 있다.
  function addFish(T){
    const body=new T.SphereGeometry(1,10,7), eye=new T.SphereGeometry(1,6,4);
    const pale=new T.MeshLambertMaterial({color:0xc8bd9d}), fin=new T.MeshLambertMaterial({color:0xa89b81,side:T.DoubleSide}), dark=new T.MeshLambertMaterial({color:0x615e54});
    for(const school of fishSchools)for(const [x,z,k] of school.fish){
      const g=new T.Group();g.position.set(x,-.255,z);
      const b=new T.Mesh(body,pale);b.scale.set(.23*k,.065*k,.091*k);g.add(b);
      const tail=new T.BufferGeometry().setFromPoints([new T.Vector3(-.17*k,.006,0),new T.Vector3(-.38*k,-.006,-.12*k),new T.Vector3(-.35*k,.045,.08*k)]);
      tail.computeVertexNormals();g.add(new T.Mesh(tail,fin));
      const e=new T.Mesh(eye,dark);e.scale.set(.018,.012,.016);e.position.set(.15*k,.05,.038*k);g.add(e);
      g.name='first-plague-fish';scene.add(g);
    }
  }
  function lensPhoto(){
    if(!renderer)return Waterside.flatPhoto();
    const school=fishSchools.reduce((best,f)=>Math.abs(f.view.x-s.x)<Math.abs(best.view.x-s.x)?f:best);
    const T=window.THREE,{x:cx,z:cz}=school.view;
    const hide=[...party,guardModel,cone,marker,...edgeDots],shown=hide.map(o=>o.visible);hide.forEach(o=>{o.visible=false;});
    const a=world.clientWidth/world.clientHeight,h=Math.max(1.9,1.25/a);
    camera.left=-h*a;camera.right=h*a;camera.top=h;camera.bottom=-h;camera.position.set(cx,15.72,cz+14);camera.lookAt(cx,-.28,cz-.46);camera.updateProjectionMatrix();
    art.update(t);renderer.render(scene,camera);
    const c=renderer.domElement,w=c.width,ht=c.height,cw=Math.min(w,ht*1.4),ch=Math.min(ht,cw*.75),left=(w-cw)/2,top=(ht-ch)/2;
    const shot=document.createElement('canvas');shot.width=Math.round(Math.min(cw,720));shot.height=Math.round(shot.width*ch/cw);
    shot.getContext('2d').drawImage(c,left,top,cw,ch,0,0,shot.width,shot.height);
    const project=(x,y,z)=>{const v=new T.Vector3(x,y,z).project(camera);return [((v.x+1)/2*w-left)/cw,((1-v.y)/2*ht-top)/ch];};
    const ellipse=(x,y,z,rx,rz)=>Array.from({length:16},(_,i)=>{const q=i*Math.PI/8;return project(x+rx*Math.cos(q),y,z+rz*Math.sin(q));});
    const rect=(x0,x1,z0,z1)=>[project(x0,0,z0),project(x1,0,z0),project(x1,0,z1),project(x0,0,z1)];
    const water=[];for(let x=cx-7;x<=cx+7.001;x+=.25)water.push(project(x,-.28,landEdge(x)));
    water.push(project(cx+7,-.28,-16),project(cx-7,-.28,-16));
    const result={image:shot.toDataURL('image/jpeg',.84),fish:school.fish.map(([x,z,k])=>ellipse(x-.07*k,-.25,z,.36*k,.24*k)),water,
      // 물 위에 놓인 부두 널판, 궁 앞 돌단, 물로 내려가는 돌계단은 물이 아니다.
      block:[rect(-9.45,-6.55,-2.9,-5.55),rect(.4,7.05,-2.6,-5.9),rect(-5.65,-3.1,-3.5,-4.6)]};
    hide.forEach((o,i)=>{o.visible=shown[i];});
    return result;
  }
  function lens(){
    stopStick();
    if(!s.water.photo){
      const photo=lensPhoto();
      if(!Waterside.validPhoto(photo)){say('관찰경 사진을 찍지 못했다. 자리를 조금 옮겨 다시 찍어 보자.');return;}
      s.water.photo=photo;store();
    }
    const view=Waterside.lens({tier:age,record:s.water,verses:window.BO.palaceFirstVerses,save:()=>{store();return true;},
      sound:kind=>chime(kind==='miss'?'caught':kind==='done'?'reward':'found'),speak:text=>speak(text),
      onDone:()=>{if(!s.bank)hintUntil=t+12;}});
    show('휴의 관찰경 · 출 7:20–21','붉은 물가',[view],[button('현장으로',dismiss,true),...(s.bank?[button('물길 지도',()=>drawMap(age===2&&s.completed&&s.palace&&!s.bonus))]:[])]);
  }
  function waterNotes(){
    const lines=Waterside.lines(s.water,age);
    return lines.length?[textNode('p','물가 관찰 기록','map-note'),...lines.map(line=>textNode('p','· '+line))]:[];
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
  function interact(){
    if(!active||panel.open||focus)return;
    const k=near;
    if(!k){if(s.bank){drawMap(age===2&&s.completed&&s.palace&&!s.bonus);return;}say('단서 곁으로 조금 더 다가가 보자.');return;}
    if(k==='dock'){if(!s.dock)focusOn(k);else lens();return;}
    if(k==='water'){lens();return;}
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
      ...(s.completed?[button('가족 카드',family)]:[]),...(s.water.photo?[button('물가 관찰경 기록',lens)]:[]),button('첫 화면',home)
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
      marker=new T.Mesh(new T.RingGeometry(.44,.51,38),new T.MeshBasicMaterial({color:0xffdb88,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;scene.add(marker);world.dataset.renderer='3d';
      addFish(T);
      edgeDots=Array.from({length:9},()=>{const m=new T.Mesh(new T.CircleGeometry(.1,12),new T.MeshBasicMaterial({color:0xfff3d2,transparent:true,opacity:0,depthWrite:false}));
        m.rotation.x=-Math.PI/2;m.visible=false;scene.add(m);return m;});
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
    // 다른 단서가 없는 물가에서는 관찰경을 쓴다.
    if(!id && s.z<=waterLine)id='water';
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
    const atWater=active&&s.z<=waterLine;
    smell=clamp(smell+(atWater&&!panel.open?dt*2.2:-dt*1.4),0,1);
    if(atWater&&move&&!s.water.smell){s.water.smell=true;store();say('최온이 코를 막았다. 강물에서 나쁜 냄새가 난다 · 출 7:21',5);if(age===0)speak('최온이 코를 막았어요. 강물에서 나쁜 냄새가 나요.');}
    pushEdge=move&&fz<-.3&&s.z<=quayEdge+.001?Math.min(1.2,pushEdge+dt):Math.max(0,pushEdge-dt*1.6);
    el('act').textContent=({boatman:'통역',dock:s.dock?'관찰경':'관측',bank:'관측',reed:'살피기',flax:'제작',palace:'살피기',water:'관찰경'})[near]||(s.bank?'수첩':'관찰');
    el('act').classList.toggle('near-young',age===0&&!!near);world.dataset.near=near; world.dataset.x=s.x.toFixed(2);world.dataset.z=s.z.toFixed(2);world.dataset.party=companions.map(p=>p.x.toFixed(2)+','+p.z.toFixed(2)).join(' ');
    if(t>=toastUntil)el('message').textContent='';
    const targetId=target(),hint=el('direction');let sign=null;
    if(!s.completed&&sites[targetId]&&(age===0||hintUntil>t)){sign=sites[targetId];const dx=sign.x-s.x,dz=sign.z-s.z;hint.textContent=(Math.abs(dx)>Math.abs(dz)?dx>0?'오른쪽':'왼쪽':dz>0?'아래쪽':'위쪽')+' · '+sign.name;
      if(distance(sign,s)<levels[age].radius)hint.textContent=sign.icon+'　'+sign.name+' · 액션';}
    hint.hidden=!sign||!!focus||panel.open;
    if(marker){marker.visible=!!sign||!!near;const at=sign||sites[near];if(at)marker.position.set(at.x,.14,at.z);marker.scale.setScalar(1+Math.sin(t*3)*.07);}
    if(focus){captureClock+=dt;const w=Math.cos(captureClock*Math.PI/2.6);const circle=el('focus').querySelector('b');circle.style.transform='scale('+(1+.49*w)+')';circle.style.borderColor=aligned()?'#9ff2b8':'#edba61';}
    const lead= Math.hypot(fx,fz)>.08&&move;let last=s;
    companions.forEach((p,i)=>{const dx=last.x-p.x,dz=last.z-p.z,d=Math.hypot(dx,dz);p.moving=d>1.05;if(p.moving){const step=Math.min(d-1.02,dt*(4.25+i*.15));p.x+=dx/d*step;p.z+=dz/d*step;p.angle=Math.atan2(dx,dz);}last=p;});
    if(renderer){
      if(lead)party[0].rotation.y=Math.atan2(fx,fz);
      party.forEach((p,i)=>{const pos=i?companions[i-1]:s;p.position.set(pos.x,0,pos.z);if(i&&pos.angle!==undefined)p.rotation.y=pos.angle;p.userData.update?.(t,i?!!pos.moving:lead,hidden);
        // 물가 끝에서 앞장선 아이는 몸을 뒤로 젖혀 멈추고, 최온은 냄새에 코를 막는다 (출 7:21).
        if(i===0)p.rotation.x+=(.16*Math.min(1,pushEdge/.35)-p.rotation.x)*Math.min(1,dt*12);
        if(i===1)Waterside.coverNose(p.children[0],smell);});
      edgeDots.forEach((dot,i)=>{const fade=Math.min(1,pushEdge/.25);dot.visible=fade>0;if(!dot.visible)return;
        dot.position.set(s.x+(i-4)*.3,.03,-3.4);dot.material.opacity=.85*fade*(.75+.25*Math.sin(t*6+i));});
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
