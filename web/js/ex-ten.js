/* 출애굽기 열 장면의 시간, 재개, 원문 안내와 기록. 기존 본편 저장은 읽거나 쓰지 않는다. */
(function(){
 'use strict';
 const el=BO.app2d.el;
 const scenes=[null,
  ['나일강 추격전','출 2:1–10','모세의 어머니는 갈대 상자를 강가 갈대 사이에 놓았고 누이가 멀리서 지켜봤어.','매를 따라 한쪽으로 고삐를 당겨! 손을 떼지 않고 반대로 확 꺾으면 추격이 빨라져.','낙타 추격과 날개, 장애물은 탐험대가 상상한 놀이야.'],
  ['호렙의 양 떼','출 3:1–6','모세는 장인의 양 떼를 이끌고 하나님의 산 호렙에 이르렀어.','양들을 손으로 쭉 이어 우리까지 끌어 봐! 길을 다 그린 뒤 손을 떼면 함께 달려.','목장의 풍경과 강아지 콩이, 금방울 양은 상상한 거야.'],
  ['짚 없는 벽돌 일터','출 5:6–19','출애굽기 1장에서 이미 강제 노동이 시작됐어. 5장에서는 바로가 짚도 주지 않고 같은 수의 벽돌을 요구했어.','그루터기 · 흙 · 물을 손으로 이어 봐. 그 길을 달리면서 ‘도약’을 두 번 눌러 한 줌 더 모아!','고양이와 배 운반, 창고 짓기는 놀이야. 힘든 일을 강요받은 사람들의 마음도 기억하자.'],
  ['바로의 군대를 피해','출 14:5–14','바로의 군대가 병거를 타고 바닷가에 머물던 이스라엘 백성을 뒤쫓았어.','옆으로 쓸어 천을 던져! 병거가 따라오면 반대쪽으로 재빨리 빠져나가.','협곡 추격전과 탈출 방법은 상상한 놀이야.'],
  ['홍해 사이로','출 14:21–22','물이 양쪽에 벽처럼 서고 백성은 바다 가운데 마른 땅으로 걸어갔어.','물 위의 뗏목에서 내 쪽으로 구조 줄을 끌어 봐. 가족을 데리고 빛의 문을 통과하자!','가오리와 고래, 진주, 빛의 문은 상상한 거야.'],
  ['마라에서 엘림까지','출 15:22–27','마라의 쓴 물이 단물로 바뀌었어. 이후 엘림에는 샘 열둘과 종려나무 일흔 그루가 있었어.','왼쪽 샘에서 오른쪽 나무까지 손으로 물길을 그려 봐. 길이 맞으면 파도를 타!','수로로 샘을 잇는 일은 탐험대가 만든 놀이야.'],
  ['아침의 만나','출 16:13–30','사람들은 먹을 만큼 만나를 거뒀어. 여섯째 날에는 두 배를 거두고 일곱째 날엔 쉬었어.','들판에서는 아이에게서 만나까지 그어 바구니를 던져! 광야에서는 만나를 아이에게 끌어와.','달리기와 토끼, 가족에게 전하는 장면은 놀이로 꾸몄어.'],
  ['르비딤 물 배달','출 17:1–7','르비딤에서 백성이 목말라했어. 하나님이 말씀하신 대로 모세가 반석을 치자 물이 나왔어.','장막의 물방울을 가운데 샘까지 끌었다 놓아 봐! 밧줄을 타고 물을 배달할 수 있어.','미로와 매, 배달 순서는 상상한 거야.'],
  ['시내산 기억 여행','출 19–20장','시내산에 우레가 울리고 번개가 쳤어. 하나님은 백성에게 지킬 말씀을 들려주셨어.','빛나는 순서를 기억해. 그림을 고를 때 절벽 위 아이를 그 그림까지 끌어 내려 봐!','그림과 순서 맞추기는 탐험대의 기억 놀이야.'],
  ['성막의 직조공','출 35:25–26, 36:8','사람들이 실을 잣고 솜씨 좋은 이들이 여러 빛깔의 실로 성막의 휘장을 만들었어.','색실을 고르고 위쪽 물레를 빙글빙글 돌려 봐. 한 바퀴마다 그 색을 한 칸씩 짤 수 있어!','나비와 색실 퍼즐은 놀이를 위해 꾸몄어.']
 ];
 const DURATION=600,ns='bo:ex10:v1:',cache=new Map();
 let volatile=false;
 const clock=t=>Math.floor(Math.ceil(t)/60)+':'+String(Math.ceil(t)%60).padStart(2,'0');
 const unit=n=>n===3?'장':'점';
 function read(key){
  try{if(!volatile)return JSON.parse(localStorage.getItem(ns+key)||'null')}catch(e){}
  return cache.get(key)??null;
 }
 function set(key,value){
  cache.set(key,value);
  try{if(value===null)localStorage.removeItem(ns+key);else localStorage.setItem(ns+key,JSON.stringify(value))}catch(e){volatile=true}
 }
 function saved(n){
  const r=read('run'+n);
  return r&&r.scene===n&&Number.isFinite(r.elapsed)&&r.elapsed>=0&&r.elapsed<DURATION&&Number.isInteger(r.score)&&r.score>=0&&r.data&&typeof r.data==='object'&&!Array.isArray(r.data)?r:null;
 }
 function record(n){const r=read('best'+n);return r&&Number.isSafeInteger(r.best)&&r.best>=0?r:null}
 // 별은 성경 지식이나 이스라엘 백성의 성취를 평가하지 않는다. 저장한 최고 점수만 사용한다.
 const goals=[null,[1000,3200],[780,2250],[72,180],[860,2810],[1040,3630],[490,1760],[390,1040],[710,2390],[400,1200],[270,910]];
 const activities=['','낙타 경주','무리 모으기','마을에서 벽돌 만들기','협곡 탈출','가족 구출','수로 퍼즐','달리기와 들판 탐험','길 찾기','기억 퍼즐','무늬 짜기'];
 const crew=['choeon','hyu','onwoo'];
 function rank(n,x){return !x?0:x>=goals[n][1]?3:x>=goals[n][0]?2:1}
 function stars(n,x){
  const count=rank(n,x);
  const row=el('span',{class:'ex-stars',role:'img','aria-label':'별 '+count+'개'});
  for(let j=0;j<3;j++)row.append(el('i',{class:j<count?'ex-glint':''}));
  return row;
 }
 function stats(n){const r=saved(n),best=record(n);return r?'이어서 '+clock(DURATION-r.elapsed):best?'완주 · '+best.best+unit(n):activities[n]+' · 10분'}
 // The collection is independent of the ten saved runs. A pin commemorates
 // a particular action in the game, never a rating of biblical characters.
 const medals=[null,
  ['나일강의 별','친구 낙타와 이어달리며 별 두 개를 모아 봐.',s=>s.duet?.wins>0,'#126bc0','M0-31 8-10 30-9 13 6 18 28 0 16-18 28-13 6-30-9-8-10Z'],
  ['호렙의 꽃','양을 불러 모아 꽃문을 넘어 봐.',s=>s.crossings>0,'#16805c','M0-14C-22-52-47-4-14 0C-53 17-10 47 0 13C18 50 49 8 14 0C52-16 7-51 0-14ZM0-6A6 6 0 1 1 0 6A6 6 0 1 1 0-6Z'],
  ['고센의 발자국','냥이를 보내 그루터기를 받아 봐.',s=>s.tabby?.missions>0,'#ba5723','M-22 16Q0-24 22 16C30 35 13 25 0 24C-13 25-30 35-22 16ZM-13-6a6 10 -18 1 1 0-19a6 10 -18 1 1 0 19M9-6a6 10 18 1 1 0-19a6 10 18 1 1 0 19M-25 5a5 8 -28 1 1 0-15a5 8 -28 1 1 0 15M25 5a5 8 28 1 1 0-15a5 8 28 1 1 0 15'],
  ['바람의 날개','분홍 장막 밑으로 몸을 숙여 지나가 봐.',s=>s.duet?.wins>0,'#af3032','M-26 24Q-17-13 27-29L21-11 6-5 19-5 13 5-4 9 8 11Q1 22-19 19L-25 29Z'],
  ['홍해의 물결','가오리의 등에 올라 두 가족을 구해 봐.',s=>s.duet?.wins>0,'#0c7e96','M-31 17Q-18 12-13-9Q3-39 26-12Q0-19 10 5Q16 17 31 8Q18 30-2 17Q-8 25-31 17ZM-27 23Q-17 29-1 22Q10 31 23 22Q11 35-1 28Q-19 32-27 23Z'],
  ['엘림의 잉어','물길을 잇고 피어난 금빛 연꽃을 눌러 봐.',s=>s.currentKoi?.chain>0,'#9c4673','M-16 0Q7-30 32 0Q7 28-16 0L-31 13-27 0-31-14ZM12-4a3 3 0 1 0 6 0a3 3 0 1 0-6 0M-9-12Q-11-26-17-27Q-5-30 4-17ZM-7 12-14 25 6 16Z'],
  ['광야의 선물','토끼와 만나를 거두거나 바위를 뛰어넘어 봐.',s=>s.grove?.bunny?.score>0||s.vaults>0,'#217a6d','M-10-6C-35-41-8-44-3-10L3-10C8-44 35-41 10-6C34 1 24 27 0 26C-24 27-34 1-10-6ZM-12 6a3 4 0 1 0 6 0a3 4 0 1 0-6 0M6 6a3 4 0 1 0 6 0a3 4 0 1 0-6 0M-4 13 0 18 4 13Z'],
  ['르비딤의 물방울','물동이를 매에게 맡기거나 두 장막에 이어서 배달해 봐.',s=>s.relay?.earned>0||s.falcon?.used===true,'#216d9e','M0-32C4-18 23-6 22 8A22 22 0 0 1-22 8C-23-6-5-18 0-32ZM-7-6Q-24 12-4 19Q-13 6-7-6Z'],
  ['시내산의 번개','기억한 그림 두 장을 손가락으로 한 번에 이어 봐.',s=>s.traceWins>0,'#6846c9','M-4-30H18L2-5H23L-15 32-5 7H-23Z'],
  ['성막의 나비','실을 고르고 나비에게 한 칸을 부탁해 봐.',s=>s.helpers>0,'#992866','M0-4C-35-49-44-3-18 2C-45 29-4 34 0 6C4 34 45 29 18 2C44-3 35-49 0-4ZM9-4 21-13 15-3ZM-9-4-21-13-15-3Z']
 ];
 const stamped=n=>read('badge'+n)===1;
 const badges=()=>medals.slice(1).reduce((sum,_,i)=>sum+Number(stamped(i+1)),0);
 const pinCache=new Map();
 function coin(n){
  if(pinCache.has(n))return pinCache.get(n);
  const c=document.createElement('canvas');c.width=c.height=300;
  const g=c.getContext('2d');g.translate(150,150);g.scale(3,3);
  const metal=g.createLinearGradient(-33,-38,28,44);
  for(const [a,c] of [[0,'#c17a25'],[.2,'#fffed4'],[.4,'#f9c65d'],[.63,'#c47a2b'],[.86,'#ffec9a'],[1,'#e7981a']])metal.addColorStop(a,c);
  const jewel=g.createRadialGradient(-12,-31,6,2,0,54);
  jewel.addColorStop(0,'#9fdadf');jewel.addColorStop(.54,medals[n][3]);jewel.addColorStop(1,'#171537');
  function oval(r,ink,x=0,y=0){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=ink;g.fill()}
  oval(49,'#69361d');oval(48,metal);oval(44,'#612c19');oval(42,metal);oval(38,jewel);
  for(let i=0;i<24;i++){
   g.save();g.rotate(Math.PI*i/12);oval(i%3?1.2:2.56,'#88472d',0,41.3);
   oval(i%3?.75:1.9,i%3?'#fff8d2':'#3ee7d2',0,41);g.restore()
  }
  const sign=new Path2D(medals[n][4]);g.translate(0,2);g.fillStyle='#432835';g.fill(sign,'evenodd');
  g.translate(0,-3);g.fillStyle=metal;g.fill(sign,'evenodd');g.lineWidth=.7;g.strokeStyle='#fff6bf';g.stroke(sign);
  pinCache.set(n,c);return c
 }
 function pin(n){
  const c=el('canvas',{class:'bo-pin','aria-hidden':'true'});c.width=c.height=192;
  c.getContext('2d').drawImage(coin(n),0,0,192,192);return c
 }
 function exhibition(host,n,owned){
  const T=window.THREE,quiet=matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(!T||!window.BO3D?.models?.trioKid)return null;
  let renderer;
  try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})}catch(_){return null}
  const sc=new T.Scene(),cam=new T.PerspectiveCamera(31,1,.1,23),sun=new T.DirectionalLight(0xffdfb4,1),sky=new T.HemisphereLight(0xfff7f3,0xb9ddf3,.84);
  const rim=new T.DirectionalLight(0xace8ff,.9);rim.position.set(2,3,-3);sun.position.set(-4,5,4);sc.add(sun,sky,rim);
  const size=host.getBoundingClientRect();renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.8));
  const dims=()=>{const w=host.clientWidth||size.width,h=host.clientHeight||size.height;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};
  dims();host.append(renderer.domElement);const roster=crew.map((name,i)=>{
   const a=window.BO3D.models.trioKid(name,{lite:false});
   a.group.scale.setScalar([1.36,1.53,1.72][i]/a.size.height);
   a.group.position.set((i-1)*.69,-.87,i===1?-.15:.04);a.group.rotation.y=(1-i)*.25;
   sc.add(a.group);a.express('smile');return a
  });
  const collection=new T.Group();sc.add(collection);
  const gold=new T.MeshPhongMaterial({color:0xe5aa44,shininess:65}),ink=new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(coin(n))});
  const round=new T.Mesh(new T.CylinderGeometry(.407,.407,.086,48),gold);
  round.rotation.x=Math.PI/2;collection.add(round);
  const label=new T.CircleGeometry(.426,48);
  for(let i of [-1,1]){
   const face=new T.Mesh(label,ink);face.position.z=.046*i;face.rotation.y=i>0?0:Math.PI;collection.add(face)
  }
  const rings=[];
  for(let i=0;i<2;i++){const ring=new T.Mesh(new T.TorusGeometry(.465+.052*i,.008,6,56),gold);collection.add(ring);rings.push(ring)}
  const star=new T.OctahedronGeometry(.03),glints=Array.from({length:21},(_,i)=>{const m=new T.Mesh(star,i%3?gold:new T.MeshBasicMaterial({color:0xfffcde}));sc.add(m);return m});
  const base=new T.Mesh(new T.CylinderGeometry(1.38,1.44,.097,64),gold);base.scale.z=.57;base.position.y=-.92;sc.add(base);
  const dais=new T.Mesh(new T.CylinderGeometry(1.32,1.34,.05,64),new T.MeshPhongMaterial({color:0x0a4d5e}));
  dais.position.y=-.89;dais.scale.z=.56;sc.add(dais);
  let t=0,last=0,raf=0,spin=0,friend=-1,dead=false;
  function draw(now){
   if(dead)return;
   if(!quiet)raf=requestAnimationFrame(draw);
   if(now&&now-last<32)return;
   const dt=quiet?0:Math.min(.08,(now-last)*.001);last=now;t+=dt;
   const i=Math.floor(t/2.26)%3;
   if(i!==friend){roster[i].act('wave');friend=i}
   cam.position.set(0,.34,Math.max(4.3,5.32/cam.aspect));cam.lookAt(0,-.03,0);
   const mult=cam.aspect>1.68?1.44:1;
   roster.forEach((a,j)=>{
    a.update(dt,0);a.group.position.x=(j-1)*.73*mult;
    a.parts.head.rotation.y+=.13*Math.sin(2*t+j);a.group.rotation.y=(1-j)*.17+.06*Math.sin(t+.32*j)
   });
   collection.position.set(.17+.058*Math.sin(t),-.34+.047*Math.sin(2.12*t),.78);
   collection.rotation.y=.31*Math.sin(t*2.12)+spin;spin*=Math.exp(-dt*3.45);
   collection.scale.setScalar(owned?.85:.73);
   rings[0].rotation.y=.66*Math.sin(t*1.3);rings[1].rotation.x=.64*Math.cos(t*1.5);
   glints.forEach((o,j)=>{const a=j*2.41+.39*t;o.position.set(.13+Math.cos(a)*(.59+j*.019),-.09+Math.sin(a)*.71,.54);o.scale.setScalar((.43+.39*Math.sin(t*4+j))*Number(owned))});
   renderer.render(sc,cam)
  }
  const ro=new ResizeObserver(()=>{dims();if(quiet)draw(0)});ro.observe(host);
  const turn=()=>{if(!quiet){spin=Math.PI*2;for(const a of roster)a.act('wave')}};
  host.addEventListener('click',turn);draw(0);
  return {destroy(){dead=true;cancelAnimationFrame(raf);ro.disconnect();host.removeEventListener('click',turn);
   const geometry=new Set(),mats=new Set();sc.traverse(o=>{if(o.geometry)geometry.add(o.geometry);if(o.material)[o.material].flat().forEach(m=>mats.add(m))});
   geometry.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());ink.map.dispose();
   renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()
  }}
 }

 function done(){return scenes.slice(1).filter((_,i)=>record(i+1)).length}
 function btn(cls,label,click){return el('button',{type:'button',class:cls,text:label,on:{click}})}
 function tile(n){
  return el('div',{class:n===1?'ex-art ex-camel-art':n===3?'ex-art yard-photo':'ex-art','aria-hidden':'true',style:'--ex-x:'+((n-1)%2*100)+'%;--ex-y:'+Math.floor((n-1)/2)*25+'%'});
 }
 let soundContext;
 function unlockAudio(){
  if(!soundContext||soundContext.state==='closed')soundContext=new (window.AudioContext||window.webkitAudioContext)();
  if(soundContext.state!=='running')soundContext.resume().catch(()=>{});
  return soundContext;
 }
 function fx(type,overMusic=false){
  if(!window.OnyouCampaign?.sound())return;
  try{
   const a=unlockAudio();
   const t=a.currentTime,f=a.createOscillator(),v=a.createGain();
   const low=type==='bad',length=type==='win'?.42:.17;
   f.type=low?'triangle':'sine';f.frequency.setValueAtTime(low?184:480,t);
   f.frequency.exponentialRampToValueAtTime(low?88:type==='win'?1290:820,t+length*.7);
   const peak=overMusic?.073:.049;
   v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(peak,t+.012);
   if(overMusic)v.gain.exponentialRampToValueAtTime(.055,t+length*.22);
   v.gain.exponentialRampToValueAtTime(.0001,t+length);
   f.connect(v).connect(a.destination);f.start(t);f.stop(t+length+.01);
  }catch(e){}
 }
 // 한 판에 한 곡만 스트리밍한다. 화면을 열어 둔 채 쉬면 재생 위치도 그대로 멈춘다.
 function soundtrack(n,screen,host,session,voice){
  const track=el('audio',{class:'ex-score-audio',preload:'none',loop:true,hidden:true,'aria-hidden':'true'});
  const url='assets/score/'+String(n).padStart(2,'0')+'.mp3';
  const title=window.BOExAlbum?.titles?.[n]||scenes[n][0];
  let enabled=read('music')!==false,disposed=false,failed=false,blocked=false;
  // 병거 소리와 말발굽이 함께 울리는 4번은 음악에 조금 더 여유를 둔다.
  const base=n===4?.55:.64;
  let input,gain,ctx,level=base,attempt=0;
  screen.append(track);
  const toggle=btn('ex-nav ex-music','',()=>{
   if(failed){failed=false;track.removeAttribute('src')}
   else enabled=!enabled;
   set('music',enabled);sync();
  });
  toggle.setAttribute('aria-label','배경음악');
  function label(){
   toggle.setAttribute('aria-pressed',String(enabled));
   const status=failed?'음악 다시 불러오기':!enabled?'음악 꺼짐':!window.OnyouCampaign?.sound()?'전체 음소거 중':'음악 켜짐';
   toggle.textContent='♫  '+title+'  ·  '+status;
   toggle.setAttribute('aria-description',title+' · '+status);
  }
  function setup(){
   // 스트리밍 볼륨을 직접 조정할 수 없는 기기에서도 효과음 뒤로 음악을 살짝 낮춘다.
   if(!ctx){
    try{
     ctx=unlockAudio();
     if(location.protocol!=='file:'&&ctx.createMediaElementSource){
      const bus=ctx.createGain();bus.connect(ctx.destination);
      input=ctx.createMediaElementSource(track);
      input.connect(bus);gain=bus;
     }
    }catch(_){/* Web Audio를 지원하지 않는 경우 기본 재생기를 사용한다. */}
   }else if(ctx.state!=='running')ctx.resume().catch(()=>{});
   if(gain){
    const g=gain.gain,t=ctx.currentTime;
    g.cancelScheduledValues(t);g.setValueAtTime(0,t);g.setTargetAtTime(level,t,.04);
   }else track.volume=level;
  }
  function hold(){
   ++attempt;blocked=false;track.muted=true;track.pause();
  }
  function sync(){
   if(disposed)return;
   voice();label();
   if(session.paused||!enabled||document.hidden||!window.OnyouCampaign?.sound()){hold();return}
   if(!track.paused||failed)return;
   const token=++attempt;
   blocked=false;
   if(!track.hasAttribute('src'))track.src=url;
   function missed(error){
    if(disposed||token!==attempt)return;
    blocked=error?.name==='NotAllowedError'||error?.name==='AbortError';
    failed=!blocked;label();
   }
   try{
    setup();track.muted=false;
    track.play()?.catch(missed);
   }catch(e){missed(e)}
  }
  function gesture(){
   if(session.paused||disposed||document.hidden||!enabled)return;
   if(blocked||(!track.muted&&track.paused))sync();
   else if(ctx&&ctx.state!=='running'&&!track.paused)ctx.resume().catch(()=>{});
  }
  function stored(event){
   if(event.key===ns+'music'){enabled=read('music')!==false;sync()}
  }
  function duck(kind){
   if(disposed||track.paused||track.muted)return false;
   if(!gain)return true;
   const g=gain.gain,t=ctx.currentTime,long=kind==='win';
   g.cancelScheduledValues(t);
   g.setTargetAtTime(level*(long?.46:.61),t,.011);
   g.setTargetAtTime(level,t+(long?.29:.12),long?.20:.14);
   return true;
  }
  function ending(seconds){
   if(!gain||seconds>30)return;
   const next=base*(seconds<=4?Math.max(0,seconds-1)/3:1.16);
   if(next===level)return;
   level=next;gain.gain.setTargetAtTime(level,ctx.currentTime,.36);
  }
  function dispose(){
   disposed=true;hold();
   window.removeEventListener('onyou-soundchange',sync);
   window.removeEventListener('storage',stored);
   host.removeEventListener('pointerup',gesture,true);
   host.removeEventListener('keydown',gesture,true);
   input?.disconnect();gain?.disconnect();
   track.removeAttribute('src');track.load();track.remove();
  }
  window.addEventListener('onyou-soundchange',sync);
  window.addEventListener('storage',stored);
  host.addEventListener('pointerup',gesture,true);
  host.addEventListener('keydown',gesture,true);
  // play()는 시작 단추의 사용자 동작 안에서, 무거운 3D 장면을 만들기 전에 호출한다.
  sync();
  return {hold,sync,duck,ending,dispose,toggle};
 }
 function entry(){
  const b=btn('btn wide hub-first ex-open','',()=>open(b));b.id='ex-open';
  b.append(el('span',{text:'10가지 모험 시작'}),el('span',{class:'ex-count',text:'한 판 10분'}));
  return b;
 }
 function open(opener,first){
  const d=el('dialog',{class:'ex-ten','aria-label':'출애굽기 열 가지 모험'});
  let active=null,scroll=0,preview,spinner=0;
  window.BOSummer?.warm(1);
  function retire(){
   window.BOExAlbum?.stop?.();
   if(spinner)cancelAnimationFrame(spinner);
   spinner=0;preview?.destroy();preview=null;
  }
  document.body.append(d);d.showModal();
  d.addEventListener('cancel',e=>{e.preventDefault();if(active){if(active.paused)active.resume();else active.pause()}else if(d.querySelector('.ex-hall'))d.close();else menu()});
  d.addEventListener('close',()=>{retire();active?.stop();d.remove();opener?.focus({preventScroll:true})},{once:true});
  function swap(...nodes){retire();d.replaceChildren(...nodes);d.scrollTop=0}
  function cabinet(n=1){
   const owned=stamped(n),k=badges();
   const portrait=tile(n);portrait.classList.add('bo-theatre');portrait.dataset.n=n;
   const card=el('section',{class:'bo-cabinet'},el('header',{},el('h2',{text:'탐험 배지'}),el('b',{text:k+' / 10'}),btn('ex-nav','목록',menu)),portrait);
   const tray=el('div',{class:'bo-medals',role:'group','aria-label':'모험별 배지'});
   for(let i=1;i<=10;i++){
    const b=btn('bo-brass','',()=>{if(i!==n)cabinet(i)});
    b.setAttribute('aria-pressed',i===n?'true':'false');
    b.setAttribute('aria-label',i+'번 '+medals[i][0]+(stamped(i)?' 받음':' 도전'));
    b.classList.toggle('earned',stamped(i));b.dataset.pin=i;b.append(pin(i),el('small',{text:String(i)}));tray.append(b)
   }
   const foot=el('footer',{},el('div',{},el('small',{text:(owned?'받았어요':'배지 도전')+'   ·   '+scenes[n][0]}),el('h2',{text:medals[n][0]})),
    btn('ex-gold','모험 열기',()=>info(n)));
   card.append(foot,el('p',{text:medals[n][1]}),tray);
   swap(el('div',{class:'ex-center'},card));
   spinner=requestAnimationFrame(()=>{spinner=0;if(portrait.isConnected)preview=exhibition(portrait,n,owned)});
  }
  function menu(){
   const list=el('div',{class:'ex-grid'}),cleared=done();
   const hero=el('div',{class:'ex-summer-poster'},el('div',{class:'ex-series'},el('span',{text:'성경 탐험대'}),el('h2',{text:'바이블 온유'})));
   const breeze=el('div',{class:'ex-breeze','aria-hidden':'true'});
   for(let i=0;i<12;i++)breeze.append(el('i',{style:'--x:'+(4+((i*23)%90))+'%;--lag:-'+(i*1.15)+'s;--span:'+(7+i%6)+'s;--petal:'+(4+i%5*1.5)+'px'}));
   hero.append(breeze);
   const head=el('div',{class:'ex-heading'},el('div',{},el('small',{text:'출애굽기  ·  한 판에 10분'}),el('h2',{text:'열 가지 모험'})),el('strong',{text:'완주 '+cleared+' / 10'}),btn('ex-nav','닫기',()=>d.close()));
   for(let n=1;n<=10;n++){
    const b=btn('ex-card','',()=>{scroll=d.scrollTop;info(n)});
    b.dataset.scene=n;
    b.append(tile(n),el('i',{text:String(n)}),el('div',{class:'ex-caption'},el('b',{text:scenes[n][0]}),el('small',{text:stats(n)})));
    if(record(n)){b.classList.add('ex-clear');b.firstChild.append(stars(n,record(n).best))}
    if(stamped(n)){b.classList.add('bo-stamped');b.append(pin(n))}
    list.append(b);
   }
   const shelf=btn('bo-collection','',()=>{scroll=d.scrollTop;cabinet(medals.findIndex((q,i)=>q&&!stamped(i))>0?medals.findIndex((q,i)=>q&&!stamped(i)):1)});
   const trio=el('div',{class:'bo-coins'}),earned=badges();
   for(let i of [1,7,9])trio.append(pin(i));
   shelf.append(trio,el('b',{text:'탐험 배지'}),el('span',{text:earned+' / 10'}),el('strong',{text:earned===10?'모두 모았어!  ›':'모아 보기  ›'}));
   swap(el('div',{class:'ex-hall'},hero,el('div',{class:'ex-shelf'},head,shelf,list,cleared===10?btn('ex-gold ex-postcard','열 장면을 모두 완주했어!  기념사진 보기',postcard):null,el('div',{class:'ex-note',text:volatile?'이 브라우저에서는 창을 닫으면 도전 기록이 사라져요.':'성경에서 떠올린 창작 놀이 · 어느 장면부터 시작해도 좋아요.'}))));
   window.BOExAlbum?.mount?.(d.querySelector('.ex-shelf'),info);
   d.scrollTop=scroll;
  }
  function postcard(){
   const total=scenes.slice(1).reduce((a,_,i)=>a+rank(i+1,record(i+1)?.best),0);
   const trio=el('div',{class:'ex-photo-crew'});
   for(const kid of crew)trio.append(BO.app2d.pic(kid+'-full','ex-photo-kid',''));
   swap(el('div',{class:'ex-center'},el('section',{class:'ex-finale'},
     el('small',{text:'출애굽기  ·  탐험대의 기념사진'}),el('h2',{text:'열 장면을 함께 걸었어!'}),
     el('p',{text:'모은 별 '+total+'개   ·   완주 10 / 10'}),trio,btn('ex-nav','모험 목록으로',menu))));
  }
  function info(n){
   const [name,verse,bible,goal,note]=scenes[n],r=saved(n);
   window.BOSummer?.warm(n);
   const run=[1,2,3,4,5,7,8,9,10].includes(n),names=['최온','휴','온우'];
   let chosen=r?.data?.kid??(n===4?1:n===5?2:0);
   const cardArt=tile(n);
   function showcase(){
    if(n===7&&cardArt.isConnected&&window.BOMannaPreview&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     retire();spinner=requestAnimationFrame(()=>{spinner=0;if(!cardArt.isConnected)return;
      try{preview=window.BOMannaPreview(cardArt,chosen)}catch(e){cardArt.replaceChildren();console.warn('Dawn preview unavailable',e.message)}
     });return
    }
    if(n===3&&cardArt.isConnected&&window.BOYardPier&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     retire();spinner=requestAnimationFrame(()=>{spinner=0;if(!cardArt.isConnected)return;
      try{preview=window.BOYardPier(cardArt,chosen)}catch(e){cardArt.replaceChildren();console.warn('River preview unavailable',e.message)}
     });return
    }
    if((n!==1&&n!==2)||!window.BOExpParade||!cardArt.isConnected||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    retire();
    spinner=requestAnimationFrame(()=>{
     spinner=0;
     if(!cardArt.isConnected)return;
     try{preview=n===2?window.BOExpHorebPreview(cardArt,chosen):window.BOExpParade(cardArt,chosen,skyMode)}
     catch(e){cardArt.replaceChildren();console.warn('3D preview unavailable',e.message)}
    });
   }
   const choices=el('div',{class:'ex-actors',role:'group','aria-label':'함께 갈 탐험대원'});
   if(run&&!r){
    const pick=j=>{if(j!==chosen){chosen=j;showcase()}[...choices.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===chosen)))};
    for(let i=0;i<3;i++){
     const b=btn('ex-actor',names[i],()=>pick(i));
     b.prepend(BO.app2d.pic(['choeon','hyu','onwoo'][i]+'-avatar','ex-face',''));
     choices.append(b);
    }
    pick(chosen);
   }
   let skyMode=r?.data?.atmosphere||'auto';
   const skies=el('div',{class:'ex-sky-switch',role:'group','aria-label':'나일강 하늘'});
   if(n===1){
    const options=[['auto','하늘 자동'],['dusk','해 질 녘'],['night','별이 뜬 밤']];
    const select=id=>{skyMode=id;skies.dataset.sky=id;preview?.light(id);[...skies.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(id===options[i][0])))};
    for(const [id,txt] of options)skies.append(btn('ex-sky',txt,()=>select(id)));
    select(skyMode);
   }
   const go=btn('ex-gold ex-launch',r?'이어서 하기 · '+clock(600-r.elapsed):'10분 도전 시작',()=>play(n,r,chosen,skyMode));
   let valley=null;
   if(n===7){
    go.textContent=(r?.data?.scouting?'들판 탐험':'광야 달리기')+(r?' · '+clock(600-r.elapsed):'');
    valley=btn('ex-sail ex-meadow',r?.data?.scouting?'광야 달리기':'들판 탐험',()=>play(n,r,chosen,skyMode,false,!r?.data?.scouting));
   }
   const sail=n===3&&!r?.data?.onRiver?btn('ex-sail',r?.data?.sailing?'항해 이어가기':'나일강 배 타기',()=>play(n,r,chosen,skyMode,true)):null;
   if(n===3&&r?.data?.onRiver)go.textContent='항해 이어서 하기 · '+clock(600-r.elapsed);
   let ask=false;
   const reset=btn('ex-nav','새로 하기',()=>{if(ask)return play(n,null,chosen,skyMode,false,!!r?.data?.scouting);ask=true;reset.textContent='기존 판을 지우고 시작할까요?'});
   swap(el('div',{class:'ex-center'},el('section',{class:'ex-pre'},cardArt,
    el('div',{class:'ex-txt'},el('small',{text:'모험 '+n+' / 10  ·  '+(record(n)?'최고 '+record(n).best+unit(n):'별 셋 목표 '+goals[n][1]+unit(n))}),el('h2',{text:name}),demo(n,goal),run&&!r?choices:null,n===1?skies:null,
    el('p',{},el('b',{text:verse+'  '}),bible),el('p',{class:'ex-imagine',text:'창작 놀이 · '+note}),
    el('div',{class:'ex-actions'},go,valley,sail,btn('ex-nav','목록',menu),r?reset:null)))));
   showcase();
  }
  // Explain the gesture before play. The strokes and moving fingertip use
  // local SVG paths so the demonstration also works on offline tablets.
  function demo(n,text){
   const outlines=['','M9 21 Q28 3 56 13 Q39 34 16 28','M9 26 Q18 12 31 25 T56 17 L46 6','M8 26 L32 9 56 26','M29 13 H56 M44 25 H8','M51 8 Q49 25 15 29','M7 8 H52 V28','M13 29 Q23 -5 55 20','M53 30 L26 13','M16 6 Q48 8 48 29','M48 19 A14 14 0 1 1 20 19 A14 14 0 1 1 48 19'];
   const a=el('strong',{text}),d=outlines[n],motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
   const glyph=document.createElementNS('http://www.w3.org/2000/svg','svg');
   glyph.style.cssText='display:inline-block;vertical-align:middle;width:3.3em;height:1.85em;background:#07394f;border-radius:.65em;margin-right:.5em';
   glyph.setAttribute('viewBox','0 0 64 38');glyph.setAttribute('aria-hidden','true');
   glyph.innerHTML='<path d="'+d+'" stroke-width="3" fill="none" stroke="#6cead8" stroke-linecap="round" stroke-dasharray="1 5"/><circle r="5.7" fill="#ffe791" stroke="#ffad5c" stroke-width="1.6">'+(motion?'<animateMotion dur="2.1s" repeatCount="indefinite" path="'+d+'"/>':'')+'</circle>';
   if(!motion){glyph.lastChild.setAttribute('cx','32');glyph.lastChild.setAttribute('cy','19')}
   a.prepend(glyph);return a
  }
  function highlights(n,d){
   switch(n){
    case 3:return '재료 잇기 '+(d.relayRuns||0)+'회 · 벽돌 틀 '+(d.batches||0)+'판 완성 · 최고 '+(d.best||0)+'판 연속'+(d.nav?.done?' · 나일강 '+d.nav.done+'회 도착 · 항해 최고 '+d.nav.best+'/9':'');
    case 6:return '파도 타기 '+(d.waves||0)+'회 · 샘까지 이어진 물길 '+(d.round||0)+'개';
    case 7:return '거둔 만나 '+((d.collected||0)+(d.grove?.total||0))+'몫 · '+(d.grove?'나눈 만나 '+d.grove.delivered+'몫':'황금 만나 '+(d.bullseye||0)+'번');
    case 8:return '밧줄 타기 '+(d.cables||0)+'회 · 배달한 물 '+(d.total||0)+'동이 · 야영지 '+(d.round||0)+'곳 완료';
    case 9:return '별빛 착지 '+(d.soaring||0)+'회 · 기억 여행 '+(d.wins||0)+'판 성공';
    case 10:return '물레로 짠 칸 '+(d.windWins||0)+'개 · 완성한 직물 '+(d.count||0)+'장';
    case 1:case 4:case 5:return (n===1?'고삐 전환 ':n===4?'병거 유인 ':'뗏목 구조 ')+(d.routeSkill?.wins||0)+'회';
    default:return '';
   }
  }
  function summary(n,score,prior,who,data){
   const best=record(n);
   swap(el('div',{class:'ex-center'},el('section',{class:'ex-pre ex-summary'},tile(n),
    el('div',{class:'ex-txt'},stars(n,score),el('small',{text:scenes[n][0]+'  ·  10분 완주'}),el('h2',{text:score.toLocaleString('ko')+unit(n)}),
    el('strong',{text:prior&&score>prior.best?'최고 기록을 깼어요!':'최고 '+(best?.best||0)+unit(n)+'  ·  완주 '+done()+'/10'}),
    n===1?el('p',{text:'바구니 '+data.rescues+'회 · 점프 '+data.leaps+'회 · 모래 돌파 '+data.dunes+'회 · 최고 '+data.longest+'연속 · 폭풍 탈출 '+(data.escapes||0)+'회 · 아슬아슬 '+(data.narrow||0)+'회 · 날갯짓 '+(data.flight?.flights||0)+'회'}):null,
    score<goals[n][1]?el('p',{text:'다음 별까지 '+((!score?1:score<goals[n][0]?goals[n][0]:goals[n][1])-score)+unit(n)+' 남았어!'}):null,
    highlights(n,data)?el('p',{text:highlights(n,data)}):null,
    n===4&&data.chains!=null?el('p',{text:'따돌리기 '+(data.runaway?.breaks||0)+'회 · 아슬아슬 탈출 '+(data.runaway?.rescue||0)+'회 · 정확한 점프 '+data.perfect+'회'}):null,
    n===5&&data.gates!=null?el('p',{text:'가족 '+data.delivered+'팀 도착 · 빛의 문 보너스 '+data.perfect+'회 · 고래의 응원 '+(data.tide?.waves||0)+'회'}):null,
    n===2?el('p',{text:'돌아온 양 '+(data.total||0)+'마리 · 완성한 목장 '+(data.wave||0)+'곳 · 콩이와 귀환 '+(data.dog?.bonuses||0)+'마리'}):null,
    done()===10?btn('ex-gold','탐험대 기념사진 보기',postcard):null,
    stamped(n)?btn('ex-nav bo-trophy',medals[n][0]+'  ·  배지 보기',()=>cabinet(n)):null,
    el('p',{text:scenes[n][2]}),el('p',{class:'ex-imagine',text:scenes[n][1]+(volatile?' · 이 창에서만 기록돼요.':'')}),
    el('div',{class:'ex-actions'},btn('ex-gold','다시 도전',()=>play(n,null,who,data.atmosphere,false,!!data.scouting)),n<10?btn('ex-nav','다음 모험',()=>info(n+1)):null,btn('ex-nav','목록',menu))))));
  }
  function play(n,prior,who,skyMode,toRiver=false,scouting=prior?.data?.scouting){
   const r=prior||{scene:n,elapsed:0,score:0,data:{kid:who??((n-1)%3)}};
   if(n===1&&skyMode)r.data.atmosphere=skyMode;
   const host=el('div',{class:'ex-host',tabindex:'-1'});
   const hint=el('div',{class:'ex-hint',text:scenes[n][3]});
   const score=el('b',{class:'ex-score',text:r.score+unit(n)});
   const timer=el('time',{text:clock(600-r.elapsed)});
   const bar=el('div',{class:'ex-fill'});
   const sound=btn('ex-nav ex-sound','',()=>{const a=window.OnyouCampaign;if(a){a.enter(null,{sound:!a.sound()});voice();fx('good')}});
   function voice(){
    const on=window.OnyouCampaign?.sound();
    sound.setAttribute('aria-label',on?'소리 끄기':'소리 켜기');
    sound.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3Z"/><path d="'+(on?'M16 8q4 4 0 8M19 5q7 7 0 14':'m16 9 6 6m0-6-6 6')+'"/></svg>';
   }voice();
   const halt=btn('ex-nav ex-pause','Ⅱ',pause);halt.setAttribute('aria-label','일시정지');
   const strip=el('div',{class:'ex-strip'},el('div',{class:'ex-name',text:n+'  '+scenes[n][0]}),timer,score,sound,halt,bar);
   const screen=el('div',{class:'ex-round'},strip,host,hint);
   if([1,2,3,4,5,6,7,8,9,10].includes(n)){
    const view=btn('ex-nav ex-lens','',()=>wide(!screen.classList.contains('ex-wide')));
    const label=strip.querySelector('.ex-name');
    const icon='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="';
    function wide(on){
     const text=on?'기본 화면 보기':'풍경 크게 보기';
     screen.classList.toggle('ex-wide',on);view.setAttribute('aria-pressed',String(on));
     view.setAttribute('aria-label',text);view.title=text;
     view.innerHTML=icon+(on?'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6':'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6')+'"/></svg>';
     if(on)host.focus({preventScroll:true});
     if(screen.isConnected)requestAnimationFrame(()=>{if(screen.isConnected)window.dispatchEvent(new Event('resize'))});
    }
    label.title=scenes[n][0];strip.insertBefore(view,sound);wide(false);
   }
   screen.style.setProperty('--bo-gem',medals[n][3]);
   let mint=stamped(n),showUntil=0;
   const gem=pin(n);gem.classList.toggle('owned',mint);
   const title=strip.querySelector('.ex-name');title.prepend(gem);
   const announce=el('div',{class:'bo-stamp',role:'status'});announce.hidden=true;
   announce.append(pin(n),el('b',{text:medals[n][0]+' 배지 획득!'}));strip.append(announce);
   function reward(){
    if(!mint&&medals[n][2](r.data)){
     mint=true;set('badge'+n,1);gem.classList.add('owned');
     showUntil=r.elapsed+2.05;announce.hidden=false;
    }
    if(!announce.hidden&&r.elapsed>=showUntil)announce.hidden=true
   }
   swap(screen);
   let raf=0,last=0,checkpoint=r.elapsed,game,stopped=false,overlay,tickSec=-1;
   const session=active={paused:false,stop,pause,resume};
   const music=soundtrack(n,screen,host,session,voice);
   const api={
    time:()=>r.elapsed,stage:()=>Math.min(10,1+Math.floor(r.elapsed/60)),score:()=>r.score,
    add:k=>{if(stopped||session.paused||!Number.isSafeInteger(k)||k<=0)return;r.score+=k;score.textContent=r.score+unit(n);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)score.animate?.([{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:210})},
    toRiver,fx:type=>{if(stopped||session.paused)return;fx(type,music.duck(type))},hint:text=>{if(hint.textContent!==text)hint.textContent=text}
   };
   function stash(){if(!stopped&&r.elapsed<600){set('run'+n,r);checkpoint=r.elapsed}}
   function update(){
    const left=Math.ceil(600-r.elapsed);
    if(left===tickSec)return;
    tickSec=left;timer.textContent=clock(600-r.elapsed);timer.classList.toggle('ex-late',left<=30);
    bar.style.width=(r.elapsed/6)+'%';music.ending(left);
   }
   function frame(now){
    if(stopped||session.paused)return;
    const delta=last>0?Math.max(0,(now-last)/1000):0;last=now;
    if(document.hidden||delta>3){pause();return}
    r.elapsed=Math.min(600,r.elapsed+delta);update();
    game.tick(Math.min(delta,.1));reward();
    if(stopped||session.paused)return;
    if(r.elapsed>=600){
     const best=record(n);
     set('best'+n,{best:Math.max(best?.best||0,r.score),plays:(best?.plays||0)+1});
     set('run'+n,null);stop();fx('win');summary(n,r.score,best,r.data.kid,r.data);return;
    }
    if(r.elapsed-checkpoint>=5)stash();
    raf=requestAnimationFrame(frame);
   }
   function pause(){
    if(stopped||session.paused)return;
    session.paused=true;music.hold();cancelAnimationFrame(raf);host.inert=strip.inert=true;stash();
    const more=btn('ex-gold ex-resume','계속하기',resume);
    overlay=el('div',{class:'ex-stop'},el('div',{style:'max-height:100%;overflow-y:auto'},el('small',{text:scenes[n][0]}),el('h2',{text:'잠깐 쉬는 중'}),el('p',{text:'남은 시간 '+clock(600-r.elapsed)+'  ·  '+r.score+unit(n)}),
      more,music.toggle,btn('ex-nav ex-leave',volatile?'목록으로 · 닫으면 사라져요':'저장하고 목록으로',()=>{stop();menu()})));
    screen.append(overlay);more.focus({preventScroll:true});
   }
   function resume(){
    if(!session.paused||stopped)return;
    overlay.remove();session.paused=false;host.inert=strip.inert=false;last=0;
    music.sync();
    host.focus({preventScroll:true});raf=requestAnimationFrame(frame);
   }
   function visibility(){if(document.hidden)pause()}
   function stop(){
    if(stopped)return;
    stash();stopped=true;music.dispose();cancelAnimationFrame(raf);active=null;
    document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pause);
    game?.destroy?.();
   }
   update();
   try{
    if(n===7)r.data.scouting=!!scouting;
    game=(n===7&&scouting?window.BOMeadow:window.EX10[n])(host,api,r.data);
    if(!game||!game.tick)throw Error('준비 중');
   }catch(e){
    stop();swap(el('div',{class:'ex-center'},el('div',{class:'ex-error'},el('h2',{text:'화면을 준비하지 못했어요.'}),el('p',{text:e.message==='WebGL'?'이 브라우저에서는 3D를 켜야 해요.':'다시 시도하거나 다른 모험을 골라 봐요.'}),btn('ex-nav','목록',menu))));console.error(e);return;
   }
   document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pause);
   host.focus({preventScroll:true});stash();raf=requestAnimationFrame(frame);
  }
  if(first>=1&&first<=10)info(first);else menu();
 }
 BO.exodusTen={entry,open};
 // Open the game shelf directly from the phone link, without creating a saved run.
 const target=new URLSearchParams(location.search).get('adventure');
 const focus=new URLSearchParams(location.search).get('play');
 if((/^(?:[1-9]|10)$/.test(target)||/^(?:[1-9]|10)$/.test(focus))&&!location.hash){
  window.addEventListener('load',()=>{const b=document.getElementById('ex-open');if(b&&!document.querySelector('dialog[open]'))open(b,/^(?:[1-9]|10)$/.test(focus)?Number(focus):target==='10'?0:Number(target))},{once:true});
 }
})();

