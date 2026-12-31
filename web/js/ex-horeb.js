/* 호렙의 양 떼 · 출 3:1의 목양을 떠올리는 창작 놀이. 옛 목장의 420 단위 저장 좌표를 계속 사용한다. */
(function(){
 'use strict';
 const games=window.EX10=window.EX10||{},classic=games[2];
 const clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),tau=Math.PI*2,{sin,cos,abs,min,max,hypot,exp,atan2}=Math;
 const near=(a,b)=>hypot(a.x-b.x,a.z-b.z);
 const unpack=a=>({x:(a.x-210)/16,z:(a.y-210)/17});
 const pack=(a,p)=>{a.x=210+p.x*16;a.y=210+p.z*17};
 const limit=p=>{p.x=clamp(p.x,-11.22,11.22);p.z=clamp(p.z,-10.51,10.5);return p};
 function toward(p,q,speed,dt){
  const d=near(p,q);if(d<.034)return 0;
  const a=Math.min(1,speed*dt/d);
  p.x+=(q.x-p.x)*a;p.z+=(q.z-p.z)*a;limit(p);return a*d;
 }
 const acts=['첫 휘파람','꽃길을 따라','금방울 양','동생 양과 함께','바람 부는 골짜기','샘가의 소풍','쌍둥이 방울','노을 언덕','별을 찾는 길','호렙의 별밤'];
 function meadow(api,s,emit){
  // Local vectors are copied into the previous format at each tick. Nothing from Three enters a save.
  let hero,home,flock,free,dest,stage=0,party=0,wait=0,callAt=null;
  let count=0,spawn=0,special=0,arches=[];
  const progress=()=>s.found/max(1,count);
  const lead=()=>free.filter(a=>a.follow).length;
  const next=()=>free.filter(a=>!a.follow).sort((a,b)=>near(a,hero)-near(b,hero))[0];
  const speak=(text,p,kind='good')=>emit(text,p,kind);

  function minute(){
   stage=api.stage();
   if(!s.minute||s.minute.stage!==stage)s.minute={stage,quota:stage+4,value:0};
  }
  function spawnHerd(old){
   minute();
   let seed=411+stage*827+s.wave*353;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   if(!old){
    s.found=0;s.cool=0;s.herd=[];s.gust=0;
    if(s.dog){s.dog.target=null;s.dog.rest=0}
    const first=s.wave===0;
    const x=first?0:[-6.4,6.4,-4.2,5.3,0][(s.wave+stage)%5];
    s.home={};pack(s.home,{x,z:-6.9+1.2*rand()});
    s.hero={};pack(s.hero,{x:first?0:-x*.65,z:7.2});
    const n=min(8,4+Math.floor((stage-1)/2)),spots=[[-2.43,3.69],[2.19,3.42],[-4.68,-.65],[4.3,-1.3]];
    for(let i=0;i<n;i++){
     let p;
     for(let j=0;j<56;j++){
      p=first?{x:spots[i%4][0],z:spots[i%4][1]}:{x:rand()*19.8-9.9,z:-6.3+rand()*15.1};
      if(!first&&i===0)p={x:unpack(s.hero).x+1.81,z:3.84};
      if(i>=4&&first)p={x:-9.6+rand()*19.2,z:-6.5+rand()*15.4};
      if(near(p,unpack(s.home))>5.2&&near(p,unpack(s.hero))>2.6&&s.herd.every(b=>near(unpack(b),p)>3.25))break;
     }
     const v={id:i,bell:stage>=3&&(i===n-1||(stage>=7&&i===1)),phase:rand()*tau,follow:false};
     pack(v,p);s.herd.push(v);
    }
   }
   s.found=s.found||0;s.cool=s.cool||0;
   hero={...unpack(s.hero),heading:Math.PI,speed:0};home=unpack(s.home);
   if(!old&&s.dog){s.dog.x=hero.x+1.4;s.dog.z=hero.z+.8;s.dog.yaw=0}
   count=s.herd.length+s.found;
   const used=new Set(s.herd.filter(a=>Number.isInteger(a.id)).map(a=>a.id));
   let serial=0;
   free=s.herd.map(v=>{
    if(!Number.isInteger(v.id)){while(used.has(serial))serial++;v.id=serial++}
    return {...unpack(v),id:v.id,speed:0,heading:!old&&s.wave===0?(unpack(v).x<0?.24:-.35):v.phase*.32-.82,bell:!!v.bell,joy:0,follow:!!v.follow,home:false,ref:v,base:unpack(v)};
   });
   flock=[...free];
   for(let k=0;k<s.found;k++){
    while(flock.some(a=>a.id===serial))serial++;
    flock.push({...stall(k),id:serial++,speed:0,heading:0,home:true,joy:0,bell:false,follow:false});
   }
   dest=null;party=0;callAt=null;spawn=api.time();special=0;
   if(!old||!s.quest||typeof s.quest!=='object'){
    const flowerX=home.x>0?-5.1:5.1;
    s.quest={born:spawn,flower:s.wave||stage>1?{x:flowerX,z:1.3*cos(s.wave*2.4)}:null,bells:0,perfect:true,boost:0,record:0};
   }
   const fork=home.x*.125;
   arches=[{side:-1,x:fork-2.39,z:1.24},{side:1,x:fork+2.39,z:1.24}];
   if(old&&s.quest.road&&!s.quest.crossed)dest=arches[s.quest.road<0?0:1];
   if(old&&s.quest.runHome)dest=home;
  }
  function stall(n){return {x:home.x+((n%3)-1)*1.38,z:home.z+Math.floor(n/3)*1.27-1.47}}
  s.total=s.total||0;s.wave=s.wave||0;
  if(s.done&&!s.herd?.length)s.done=false;
  spawnHerd(s.hero&&s.home&&s.herd?.length);
  const d=s.dog||(s.dog={x:hero.x-1.15,z:hero.z+.36,yaw:0,target:null,rest:0,saves:0,flash:0,bonuses:0});
  const target=()=>d.target!=null?free.find(a=>a.id===d.target&&!a.follow):null;
  function send(){
   if(wait||d.rest>0||target())return;
   const goal=free.filter(a=>!a.follow).sort((a,b)=>near(hero,b)-near(hero,a))[0];
   if(!goal)return;
   d.target=goal.id;d.rest=6;emit('',hero,'whistle');
   speak('콩이가 먼 양을 데리러 가!',goal,'guide');
  }
  function shepherd(dt){
   d.rest=max(0,d.rest-dt);d.flash=max(0,d.flash-dt*1.22);
   const animal=target(),a=hero.heading;
   const follow=hero.speed>.1?1.47:1.11,span=hero.speed>.1?.73:.23;
   const out=animal||limit({x:hero.x+follow*cos(a)-span*sin(a),z:hero.z-follow*sin(a)-span*cos(a)});
   const distance=near(d,out);
   if(distance>.13){
    const heading=atan2(out.x-d.x,out.z-d.z);
    d.yaw+=atan2(sin(heading-d.yaw),cos(heading-d.yaw))*(1-exp(-13*dt));
    toward(d,out,animal?10.2:9.53,dt);
   }else if(!animal){
    const heading=hero.speed<.14?.35*sin(api.time()*2.3):a;
    d.yaw+=atan2(sin(heading-d.yaw),cos(heading-d.yaw))*(1-exp(-7*dt));
   }
   if(!animal){d.target=null;return}
   if(near(d,animal)<1.28){
    join(animal);d.saves++;d.flash=1;d.target=null;
    animal.ref.pupUntil=api.time()+8;
    if(dest===animal)dest=null;
    speak('찾았어! 8초 안에 우리로!',animal,'stage');
   }
  }
  function join(a){
   a.follow=true;a.ref.follow=true;a.joy=1;emit('',a,'heart');
  }
  // The second call is available only in the original whistle cooldown.
  // Its phase lives in the existing quest, so a pause cannot reset the window.
  let chord=null;
  const echoReady=()=>!wait&&s.quest.echo===1&&s.cool>=.31&&s.cool<=1.82;
  function answer(){
   if(!echoReady())return;
   const stray=free.filter(a=>!a.follow&&near(hero,a)<13.8).sort((a,b)=>near(hero,b)-near(hero,a))[0];
   if(stray){join(stray);if(dest===stray)dest=null}
   chord={x:hero.x,z:hero.z,t:api.time()};
   callAt=chord;
   for(const a of free)if(a.follow)a.answerAt=chord.t+min(.55,near(hero,a)*.042);
   s.quest.echo=2;s.gust=max(4.4,s.gust||0);s.cool=.76;
   special=1;
   api.add(18);emit('',hero,'whistle');speak(stray?'먼 양이 대답했어! +18':'메아리 달리기! +18',hero,'stage')
  }
  // A lead shepherd can turn a stray on either side, then steer through a gate.
  function whirl(){
   const t=api.time();
   if(wait||t-(s.whirlAt??-10)<5)return;
   s.whirls=(s.whirls||0)+1;s.whirlAt=t;s.whirlSide=sin(hero.heading)<-.1?-1:1;
   const linked=free.filter(a=>!a.follow&&near(a,hero)<6.23);
   for(const a of linked)join(a);
   if(dest?.follow)dest=null;
   for(const [i,a] of free.filter(a=>a.follow).entries())a.archAt=t+.12+.105*i;
   s.gust=max(s.gust||0,2.63);callAt={x:hero.x,z:hero.z,t};
   emit('',hero,'whistle');
   if(linked.length)api.add(4*linked.length);
   speak(linked.length?'회전 몰이! '+linked.length+'마리 +'+4*linked.length:'바람 타고 달려!',hero,'stage')
  }
  function whistle(){
   if(wait)return;if(s.cool>0){answer();return}
   if(s.quest.echo===1)s.quest.echo=0;
   callAt={x:hero.x,z:hero.z,t:api.time()};emit('',hero,'whistle');
   const range=s.quest.boost>0?12.8:stage===1?6.6:5.75;
   const arrived=free.filter(a=>!a.follow&&near(hero,a)<range);
   for(const a of arrived)join(a);
   if(arrived.length){
    s.cool=2.45;s.quest.boost=0;if(s.quest.echo!==2)s.quest.echo=1;
    if(dest?.follow)dest=null;
    speak(arrived.length+'마리가 따라와!',hero);
   }else if(lead()){
    s.cool=1.65;s.gust=max(s.gust||0,2.5);dest=home;speak('함께 우리로 달려!',hero);
   }else{
    dest=next();s.cool=.48;speak('가까운 양에게 갈게!',dest,'guide');
   }
  }
  function archOpen(){return !wait&&!s.quest.crossed&&lead()>0}
  function cross(q){
   if(!archOpen()||!q?.side)return;
   const k=s.quest;
   s.crossings=(s.crossings||0)+1;
   k.crossed=q.side;k.jumped=api.time();k.runHome=true;k.road=0;
   const who=q.side<0?next():null;
   if(who)join(who);
   const gold=q.side>0;
   k.until=gold?api.time()+5.12:0;
   const points=gold?7:who?12:16;
   api.add(points);s.gust=max(s.gust||0,3.51);dest=home;
   for(const a of free)if(a.follow)a.archAt=k.jumped+.16+min(.71,near(a,hero)*.052);
   emit('',hero,'whistle');
   speak(gold?'5초 안에 도착하면 마리당 +10!':who?'먼 양이 합류했어! +12':'다 함께 건넜어! +16',q,'stage')
  }
  function choose(p){
   if(wait||!p||p.side&&!archOpen())return;
   s.quest.road=p.side||0;s.quest.runHome=false;
   if(p===home&&lead()===0){dest=next();speak('먼저 이 양에게 다가가자!',dest,'guide');return}
   if(p.home){dest=home;return}
   dest=p;
  }
  // The string joins the actual sheep under the finger, in stroke order.
  // Each animal can earn its ribbon once, and only after entering its pen.
  function braid(list,homeward){
   const animals=list.filter(a=>free.includes(a)&&!a.follow);
   if(wait||!animals.length)return;
   const t=api.time();
   for(const [i,a] of animals.entries()){
    join(a);a.archAt=t+.13*i;
    if(animals.length>=2)a.ref.ribbon=3+min(animals.length,5)
   }
   s.links=(s.links||0)+1;s.strung=max(s.strung||0,animals.length);
   s.weaveAt=t;callAt={x:hero.x,z:hero.z,t};s.gust=max(s.gust||0,2.33);
   if(!target())d.flash=1;
   if(dest?.follow)dest=null;
   if(homeward){
    choose(home);s.quest.runHome=true;
   }
   emit('',hero,'whistle');
   speak(animals.length+'마리 연결! '+(homeward?'우리로!':'꽃문을 골라 봐!'),hero,'stage')
  }
  function deliver(a){
   const helped=a.ref.pupUntil>=api.time();
   if(helped){d.bonuses++;d.flash=1}
   const sprint=s.quest.crossed===1&&s.quest.until>api.time();
   const n=s.found,bonus=10+(sprint?10:0)+(helped?25:0)+(a.bell?7:0)+min(3,party)+(a.ref.ribbon||0);
   party++;s.found++;s.total++;s.minute.value++;
   if(a.bell)s.quest.bells++;
   if(!s.quest.record){
    s.quest.record=1;
    s.quest.perfect=free.every(q=>q.follow);
   }
   api.add(bonus);if(s.minute.value===s.minute.quota)api.add(15);
   a.follow=false;a.home=true;a.joy=1;a.slot=n;a.speed=0;
   s.herd.splice(s.herd.indexOf(a.ref),1);
   free.splice(free.indexOf(a),1);
   speak((sprint?'황금 질주! ':a.ref.ribbon?'한 줄 몰이! ':helped?'콩이와 함께! ':a.bell?'금방울 양! ':'도착! ')+'+'+bonus,a,'arrival');
   if(!free.length){
    const quick=api.time()-s.quest.born<=min(24,12+stage*1.5);
    const bonus=s.quest.perfect?40:s.quest.bells>=2?30:quick?20:0;
    s.wave++;api.add(16+bonus);wait=1.82;dest=null;
    for(const p of flock)p.joy=1;
    speak((s.quest.perfect?'한 번에 모두 구조!':s.quest.bells>=2?'쌍둥이 양을 찾았어!':quick?'빠른 귀환!':'모두 돌아왔어!')+'  +'+(16+bonus),home,'win');
   }
  }
  function tick(dt,dx,dz){
   if(stage!==api.stage()){minute();speak(acts[stage-1],hero,'stage')}
   const now=api.time();s.cool=max(0,s.cool-dt);s.gust=max(0,(s.gust||0)-dt);
   if(wait>0){
    wait-=dt;hero.speed=0;shepherd(dt);
    for(const a of flock){a.joy=max(0,a.joy-dt*1.24);a.speed=0;toward(a,stall(a.slot??flock.indexOf(a)),4,dt)}
    if(wait<=0){wait=0;spawnHerd(false);speak('다음 무리가 기다려!',hero,'stage')}
    return;
   }
   if(dx||dz){dest=null;s.quest.road=0;s.quest.runHome=false}
   const q=dx||dz?{x:hero.x+dx*6,z:hero.z+dz*6}:dest;
   const crossing=now-(s.quest.jumped??-10);
   const topSpeed=((s.gust>0?9.6:6.71)+.083*stage)*(crossing>=0&&crossing<1.19?.664:1);
   const drive=hero.speed;
   const speed=min(topSpeed,max(.67*topSpeed,drive+dt*18.5));
   hero.speed=0;
   if(q){
    const x=q.x-hero.x,z=q.z-hero.z,d=hypot(x,z);
    if(d>.075)hero.heading=Math.atan2(x,z);
    if(q.ref&&!q.follow&&d<1.95){
     join(q);speak(q.bell?'금방울 양을 찾았어!':'같이 갈래!',q);dest=null;
    }else if(d<.12){dest=null}
    else hero.speed=toward(hero,q,min(speed,3.1+5.1*d),dt)/max(.001,dt);
   }
   if(q?.side&&near(hero,q)<1.02)cross(q);
   if(s.quest.road&&!dest?.side)s.quest.road=0;
   if(s.quest.runHome&&dest!==home)s.quest.runHome=false;
   pack(s.hero,hero);shepherd(dt);
   s.quest.boost=max(0,s.quest.boost-dt);
   if(s.quest.flower&&near(hero,s.quest.flower)<1.16){
    if(dest===s.quest.flower)dest=null;
    s.quest.flower=null;s.quest.boost=8;s.cool=0;api.add(12);
    speak('황금꽃! 휘파람이 두 배 멀리 퍼져!',hero,'stage');
   }
   const atHome=near(hero,home)<3.28;
   if(!atHome)party=0;
   const followers=free.filter(a=>a.follow);let f=0;
   for(const a of flock){
    const px=a.x,pz=a.z;
    a.joy=max(0,a.joy-dt*1.52);
    if(a.home){
     toward(a,stall(a.slot??flock.indexOf(a)),3.75,dt);
    }else if(a.follow){
     const whirlPhase=clamp((now-(s.whirlAt??-10))/1.22,0,1),circle=sin(whirlPhase*Math.PI);
     const i=f++,angle=hero.heading+Math.PI+(i%2?1:-1)*(.61+.08*sin(i*2)+circle*1.31)+circle*.36*(s.whirlSide||1),len=1.95+Math.floor(i/2)*1.74+circle*.44;
     const aim=atHome?home:limit({x:hero.x+sin(angle)*len,z:hero.z+cos(angle)*len});
     if(atHome||near(a,aim)>.17)toward(a,aim,max(6.94,hero.speed+.4)+min(4,near(a,aim)*.58),dt);
     if(atHome&&near(a,home)<3.31)deliver(a);
    }else{
     const tm=now-spawn,phase=a.ref.phase+tm*(.41+stage*.032);
     const roam=(stage===1?.78:1.12+.14*stage)*(a.bell?1.34:1);
     const lure=near(a,hero)<2.1&&a!==dest&&stage>=3?1.2:0;
     const aim=limit({x:a.base.x+cos(phase)*roam+(a.x-hero.x)*lure,z:a.base.z+sin(phase*1.65)*roam+(a.z-hero.z)*lure});
     if(near(aim,home)<4.2)aim.z+=aim.z>=home.z?3:-3;
     if(tm>2.1&&near(a,aim)>.24)toward(a,aim,(a.bell?1.31:.72)+stage*.088,dt);
     if(!a.follow&&near(a,hero)<1.47){join(a);if(dest===a)dest=null;speak('따라갈게!',a)}
    }
    if(!a.home){
     // Separation for moving flocks, without moving a rescued sheep back out.
     for(const b of flock)if(b!==a&&!b.home){
      const d=near(a,b);
      if(d<1.38&&d>.001){const k=(1.38-d)*min(.42,dt*5.1)/d;a.x+=(a.x-b.x)*k;a.z+=(a.z-b.z)*k}
     }
     limit(a);pack(a.ref,a);
    }
    a.speed=hypot(a.x-px,a.z-pz)/max(.001,dt);
    if(a.speed>.12)a.heading=Math.atan2(a.x-px,a.z-pz);
    else if(a.home)a.heading=.25*sin(a.id+now*.5);
   }
   // Leading a large flock in one journey earns a burst of speed.
   if(followers.length>=3&&!special){special=1;s.gust=4.5;speak('세 마리 동행! 힘차게 달려!',hero,'stage')}
  }
  return {tick,whirl,braid,choose,archOpen,get arches(){return arches},send,target,whistle,lead,next,progress,echoReady,get chord(){return chord},get hero(){return hero},get home(){return home},get flock(){return flock},
   get dest(){return dest},get callAt(){return callAt},get wait(){return wait},get count(){return count}};
 }
 function play(host,api,s,preview=false){
  const T=window.THREE;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root=document.createElement('div');root.className='hb3'+(preview?' hb3-preview':'');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.15,140);
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:true})}
  catch(e){if(preview)throw e;return classic(host,api,s)}
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label','호렙의 양 떼. 여러 양을 손으로 이어 우리까지 긋기. 양이나 땅을 누르거나 방향키로 이동, 스페이스로 휘파람, R로 회전 몰이.');
  root.append(canvas);
  const add=(tag,cls,txt='')=>{const o=document.createElement(tag);o.className=cls;o.textContent=txt;root.append(o);return o};
  const stage=add('div','hb-stage'),score=add('div','hb-counter');
  const title=add('div','hb-toast');title.setAttribute('role','status');
  const sign=add('button','hb-sign','우리'),tag=add('button','hb-target','양 찾기');
  const homeKey=add('button','hb-go','우리로'),callKey=add('button','hb-call','휘파람');
  const spin=add('button','hb-spin','회전 몰이');
  spin.style.cssText='bottom:calc(3% + clamp(46px,8.4vh,67px) + 9px);left:max(1.8%,50% - 291px);z-index:2;width:min(31%,184px);height:clamp(40px,6.8vh,58px);padding:0 2px;border:2px solid #ffefb2;border-radius:19px;color:#fffce7;background:linear-gradient(#048881,#01525a);box-shadow:0 3px #103548,0 0 17px #88ffe957;font-size:clamp(13px,3.7vw,19px)';
  const map=add('canvas','hb-map'),marker=map.getContext('2d'),mission=add('div','hb-goal');
  map.width=map.height=180;map.setAttribute('aria-label','양과 우리의 위치. 지도를 눌러 이동');
  function mapPoint(p){return [90+6.25*p.x,90+6.25*p.z]}
  function dot(p,r,color){
   marker.beginPath();marker.arc(...mapPoint(p),r,0,tau);marker.fillStyle=color;marker.fill();
   marker.lineWidth=2;marker.strokeStyle='#153e36';marker.stroke();
  }
  function mapPaint(){
   marker.clearRect(0,0,180,180);
   dot(game.home,19,'#ffbf3a');dot(game.home,11,'#6f9222');
   if(s.quest.flower)dot(s.quest.flower,8,'#fff283');
   if(game.archOpen())for(const q of game.arches)dot(q,7,q.side<0?'#5cffff':'#ffa22f');
   for(const a of game.flock)if(!a.home)dot(a,7.4,a.follow?'#68fedc':a.bell?'#ffba4d':'#fff');
   if(s.dog)dot(s.dog,6,'#4aaaff');
   dot(game.hero,9,'#ef5221');
   marker.strokeStyle='white';marker.lineWidth=3;marker.stroke();
  }
  map.onpointerdown=e=>{
   if(!able())return;
   e.preventDefault();
   const b=map.getBoundingClientRect(),p={x:((e.clientX-b.left)/b.width-.5)*28.8,z:((e.clientY-b.top)/b.height-.5)*28.8};
   const nearest=[game.home,...(game.archOpen()?game.arches:[]),...game.flock.filter(a=>!a.follow&&!a.home),s.quest.flower].filter(Boolean).sort((a,b)=>near(a,p)-near(b,p))[0];
   game.choose(near(nearest,p)<4?nearest:limit(p));
  };
  root.querySelectorAll('button').forEach(n=>n.type='button');
  host.append(root);
  scene.fog=new T.Fog(0xc2eeff,18,74);
  const summer=window.BOSummer?.sky(scene,camera,2);
  const sky=new T.HemisphereLight(0xfff7ed,0xffd1ac,.77),sun=new T.DirectionalLight(0xffe2ab,.88);
  const rim=new T.DirectionalLight(0xffecde,.28);
  rim.position.set(2,3,8);sun.position.set(-9.5,13.1,-4.5);
  scene.add(sky,sun,rim);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;sun.shadow.mapSize.set(preview?512:1024,preview?512:1024);
  Object.assign(sun.shadow.camera,{left:-17,right:17,bottom:-15,top:15,near:.2,far:50});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0004;sun.shadow.normalBias=.025;
  const land=window.BOExpHorebLand({T,scene,root,reduce,summer});
  const flock=window.BOExpFlock({T,scene,reduce});
  const pen=window.BOExpPen({T,scene,reduce});
  const kid=window.BO3D.models.trioKid(['choeon','hyu','onwoo'][s.kid]||'choeon',{lite:true});
  // Let only the free ends move, keeping the front hairline, eyes and hat clips attached.
  const breeze={value:0},speed={value:0};
  let animatedHair=null;
  const hero=kid.group;hero.scale.setScalar(2.43/kid.size.height);hero.rotation.y=0;
  hero.traverse(m=>{
   if(!m.isMesh)return;
   m.castShadow=true;
   if(m.material.name!=='trio-hair')return;
   if(animatedHair){m.material=animatedHair;return}
   const setup=m.material.onBeforeCompile;
   const mat=m.material=animatedHair=m.material.clone();
   mat.customProgramCacheKey=()=> 'bo-horeb-hair-2026';
   mat.onBeforeCompile=function(shader,device){
    setup.call(mat,shader,device);
    Object.assign(shader.uniforms,{hbBreeze:breeze,hbRun:speed});
    shader.vertexShader='uniform float hbBreeze,hbRun;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     float hem=smoothstep(-.025,.158,-position.y)*smoothstep(-.021,.113,-position.z+abs(position.x)*.45);
     float bend=hbBreeze*4.1+position.x*22.+position.y*9.;
     transformed.x+=hem*(.019+.018*sin(bend)+.007*sin(bend*2.4));
     transformed.z-=hem*(.013+.058*hbRun+.013*cos(bend));
     transformed.y+=hem*(.015+.026*hbRun+.009*sin(bend*1.74));
    `);
   };
  });
  // A short, two-tailed signal scarf sits on the shoulder strap. The furthest
  // seam samples earlier wind, delaying each crest as the child accelerates.
  const tails=[];
  for(let row=0;row<2;row++){
   const geo=new T.BufferGeometry(),count=21,across=5;
   const points=new T.BufferAttribute(new Float32Array(3*across*count),3).setUsage(T.DynamicDrawUsage);
   const colors=[],indices=[];
   for(let i=0;i<count;i++)for(let j=0;j<across;j++){
    const k=i*across+j;
    const col=new T.Color(i===17||j===0||j===4?0xffc755:(row?0xd62921:0xff411f));
    colors.push(col.r,col.g,col.b);
    if(i>0&&j>0)indices.push(k-across-1,k-across,k-1,k-across,k,k-1);
   }
   geo.setAttribute('position',points);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);
   const strip=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x270406}));
   strip.frustumCulled=false;
   const H=kid.size.height;
   strip.position.set(-.074*H,kid.parts.head.position.y-.027*H,-.044*H);
   kid.parts.chest.add(strip);
   tails.push((t,k)=>{
    for(let i=0;i<count;i++){
     const u=i/(count-1),span=u*(row?.74:1),ph=t*(3.65+row*.27)-u*5.45+row*.84;
     const twist=sin(ph*.86)*.59+.43;
     for(let j=0;j<across;j++){
      const v=[-.034,-.029,.0,.029,.034][j]*(row?.74:1)*(.81+.2*sin(u*2.4));
      const x=-span*(.233-.104*k+.066*sin(ph)+row*.03);
      const y=span*((row?-.21:-.14)+.13*k+.073*sin(ph+.42));
      const z=-span*(.21+.172*k+.027*cos(ph))+.024*u**6*(j===2?1:.0);
      points.setXYZ(i*across+j,H*(x+v*sin(twist)),H*(y+v*cos(twist)),H*(z+.013*cos(j*.84)*sin(ph)));
     }
    }
    points.needsUpdate=true;geo.computeVertexNormals();
   });
  }
  scene.add(hero);
  const circle=new T.CircleGeometry(1,36),ring=new T.RingGeometry(.95,1,72);
  function disk(g,c,opacity){
   const m=new T.Mesh(g,new T.MeshBasicMaterial({color:c,transparent:true,opacity,depthWrite:false,side:T.DoubleSide}));
   m.rotation.x=-Math.PI/2;scene.add(m);return m;
  }
  const shade=disk(circle,0x321a0d,.31),signal=disk(ring,0xfff8ac,1),pointer=disk(ring,0xfff8c2,.9);
  // The response draws a low, prismatic wave across the pasture. Staggered
  // beacons travel from the shepherd to each ear and die out at the animal.
  const wave=new T.Mesh(new T.RingGeometry(.58,1,84,7),new T.ShaderMaterial({
   side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{age:{value:0}},
   vertexShader:`varying vec2 st;uniform float age;
    void main(){
      st=position.xy;vec3 p=position;
      p.z+=.84*sin(3.14159*(1.-length(st))/.42)*sin(3.14159*age);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`varying vec2 st;uniform float age;void main(){
    float u=(length(st)-.58)/.42;
    vec3 hue=.61+.385*cos(4.95*(1.-u)+vec3(0.,-2.,-4.1));
    float band=pow(max(0.,cos(24.9*u)),10.);
    float spark=pow(max(0.,sin(61.*atan(st.x,st.y)+age*14.)),12.);
    float alpha=(.315+.29*band+.166*spark)*sin(3.14159*u)*(1.-age*age);
    gl_FragColor=vec4(hue+vec3(.25,.23,.1)*(spark+band),alpha);
   }`
  }));wave.rotation.x=-Math.PI*.5;wave.visible=false;scene.add(wave);
  const gleamGeo=new T.BufferGeometry(),gleamV=new T.BufferAttribute(new Float32Array(96*3),3);
  gleamGeo.setAttribute('position',gleamV);
  const gleam=new T.Points(gleamGeo,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;gl_PointSize=clamp(154./max(1.,-p.z),1.5,37.);
   }`,
   fragmentShader:`void main(){
    vec2 uv=abs(gl_PointCoord-.5);
    float a=exp(-16.*dot(uv,uv))+.95*exp(-46.*min(uv.x,uv.y)-max(uv.x,uv.y)*4.);
    gl_FragColor=vec4(1.,.87,.31,a);
   }`
  }));gleam.frustumCulled=false;scene.add(gleam);
  function flash(t){
   const e=game.chord,u=e?t-e.t:10;wave.visible=gleam.visible=!reduce&&u>=0&&u<1.22;
   if(!wave.visible)return;
   const age=u/1.22;
   wave.material.uniforms.age.value=age;
   wave.position.set(e.x,.12,e.z);const r=.51+13.84*age;
   wave.scale.set(r,r,1);
   let n=0;
   for(const a of game.flock)if(a.answerAt){
    for(let j=0;j<12;j++){
     const k=(t-a.answerAt+.34-j*.017)/.71;if(k<=0||k>=1)continue;
     const phi=k*8.2+.88*j;
     gleamV.setXYZ(n++,e.x+(a.x-e.x)*k+.147*cos(phi),1.37+sin(Math.PI*k)*1.27+.13*sin(phi),e.z+(a.z-e.z)*k+.15*cos(phi))
    }
   }
   gleamGeo.setDrawRange(0,n);gleamV.needsUpdate=true;
   const hop=clamp(u/.58,0,1);
   hero.position.y=.337*sin(Math.PI*hop);hero.rotation.z=.074*sin(tau*hop);
  }
  const halos=Array.from({length:8},()=>disk(ring,0xffef7c,.85));
  const dots=new T.InstancedMesh(circle,new T.MeshBasicMaterial({color:0xfff5a1,transparent:true,opacity:.93,depthWrite:false,side:T.DoubleSide}),26);
  const pebble=new T.Object3D();pebble.rotation.x=-Math.PI/2;dots.frustumCulled=false;scene.add(dots);
  const bloom=new T.Group();scene.add(bloom);
  const petal=new T.SphereGeometry(1,10,6),petalMat=new T.MeshPhongMaterial({color:0xffcb33,emissive:0xaa4d02,shininess:20});
  const petals=new T.InstancedMesh(petal,petalMat,9);
  const centre=new T.Mesh(petal,new T.MeshBasicMaterial({color:0xffffb8}));
  centre.scale.set(.32,.32,.32);bloom.add(petals,centre);
  for(let i=0;i<9;i++){
   const a=i*tau/9;pebble.position.set(cos(a)*.48,sin(a)*.48,0);
   pebble.rotation.set(0,0,a);pebble.scale.set(.374,.216,.16);pebble.updateMatrix();petals.setMatrixAt(i,pebble.matrix);
  }
  pebble.rotation.set(-Math.PI/2,0,0);
  const pollen=disk(ring,0xffe060,.96);
  const fx=new T.BufferGeometry(),dust=[];
  for(let i=0;i<216;i++)dust.push(sin(i*67.4)*11.8,.09+abs(cos(i*33.7))*2.61,sin(5.47*i)*10.7);
  fx.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  const motes=new T.Points(fx,new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   uniforms:{now:{value:0},night:{value:0}},
   vertexShader:`uniform float now,night; varying float alpha;
    void main(){
     vec3 p=position;
     p.y+=.19*sin(2.*now+p.x+p.z);
     p.x+=.46*sin(now+p.z);p.z+=.4*cos(1.5*now+p.x);
     vec4 q=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*q;gl_PointSize=clamp((99.+night*56.)/max(-q.z,1.),1.,20.);
     alpha=(.43+.55*night)*(.52+.48*sin(3.62*now+position.x*14.+position.y*77.));
    }`,
   fragmentShader:`varying float alpha;void main(){
    vec2 q=abs(gl_PointCoord-.5);
    float glow=exp(-dot(q,q)*45.)+.58*exp(-min(q.x,q.y)*40.-max(q.x,q.y)*7.);
    gl_FragColor=vec4(1.,.95,.44,glow*alpha);
   }`
  }));motes.visible=!reduce;scene.add(motes);
  let w=0,h=0,aspect=1,quality=preview?1.09:1.48,slow=0,frames=0;
  function size(){
   w=host.clientWidth||390;h=host.clientHeight||690;aspect=w/h;
   // Keep the high sun unobscured in portrait. In landscape leave the right thumb map.
   const tall=aspect<.95&&h>490;
   map.style.left=tall?'13px':'';
   map.style.right=tall?'auto':'';
   map.style.top=tall?'86px':'';
   map.style.width=tall?'clamp(62px,9.7vh,82px)':'';
   camera.aspect=aspect;camera.fov=67-14*clamp((aspect-.51)/1.31,0,1);camera.updateProjectionMatrix();
   renderer.setPixelRatio(min(quality,devicePixelRatio||1,Math.sqrt(1390000/(w*h))));
   renderer.setSize(w,h,false);
  }
  const observer=new ResizeObserver(size);observer.observe(host);size();
  let until=0,hint='',drag=null,locked=false,audio;
  const keys=new Set(),fxTag=[],proj=new T.Vector3(),look=new T.Vector3();
  const project=(p,y=1)=>{proj.set(p.x,y,p.z).project(camera);return {x:(proj.x+1)*w*.5,y:(1-proj.y)*h*.5,back:proj.z>1}};
  function say(t){if(hint!==t){api.hint(t);hint=t}}
  function whistleSound(){
   if(!window.OnyouCampaign?.sound())return;
   try{
    audio=audio||new (window.AudioContext||window.webkitAudioContext)();
    const b=audio.currentTime,o=audio.createOscillator(),amp=audio.createGain();
    o.type='sine';o.frequency.setValueAtTime(1020,b);o.frequency.exponentialRampToValueAtTime(1850,b+.16);o.frequency.exponentialRampToValueAtTime(1370,b+.34);
    amp.gain.setValueAtTime(0,b);amp.gain.linearRampToValueAtTime(.055,b+.045);amp.gain.linearRampToValueAtTime(0,b+.35);
    o.connect(amp);amp.connect(audio.destination);o.start(b);o.stop(b+.37);
   }catch(e){}
  }
  function emit(text,p,type){
   if(preview)return;
   if(type==='whistle'){kid.act('wave');whistleSound();return}
   if(type==='heart'||type==='arrival'){
    if(!reduce&&fxTag.length<10)fxTag.push({el:add('span','hb-pop',type==='heart'?'♥':'✦'),p,born:api.time()});
    if(type==='heart')return;
   }
   if(type==='win'){kid.act('wave');api.fx('win')}
   else if(type!=='guide')api.fx('good');
   title.textContent=text;title.hidden=false;
   until=api.time()+(type==='win'?1.72:1.14);
  }
  const game=meadow(api,s,emit);
  const pup=window.BOHorebPup({T,scene,reduce,game,s,api,root,preview});
  // Two living arches grow from the meadow. A turquoise path calls one
  // straggler, while the gold path rewards a fast return with a large flock.
  const gates=game.arches.map((pt,idx)=>{
   const key=add('button','hb-branch',idx?'황금 질주':'양 부르기');
   key.type='button';key.hidden=true;
   key.style.cssText='position:absolute;left:0;top:0;white-space:nowrap;font:clamp(13px,3.4vw,18px)/1.1 var(--f-display),sans-serif;min-height:36px;border-radius:20px;padding:6px 10px;border:2px solid #fffed3;box-shadow:0 3px 0 #693212,0 4px 11px #2c210c4d;touch-action:manipulation;background:'+(idx?'linear-gradient(#fffdb5,#ffa514);color:#532704':'linear-gradient(#149eae,#054058);color:#fffbea');
   key.onclick=()=>{if(able())game.choose(game.arches[idx])};
   const group=new T.Group();scene.add(group);
   const grass=idx?0x775220:0x126057,leaves=idx?0xeb9324:0x21ae86,lamp=idx?0xffed78:0x76ffea;
   const blossom=idx?[0xff3042,0xff7625,0xffa72c,0xffffe3]:[0xfffdd6,0x5bfbe5,0x13bcca,0x85b4ff];
   const mat=new T.MeshPhongMaterial({color:0xffffff,shininess:18});
   const flowers=new T.InstancedMesh(new T.SphereGeometry(1,6,4),mat,400);
   const dummy=new T.Object3D(),tint=new T.Color();let total=0;
   const draw=(c,x,y,z,a,b,d,r=0)=>{
    dummy.position.set(x,y,z);dummy.rotation.set(0,0,r);dummy.scale.set(a,b,d);dummy.updateMatrix();
    flowers.setMatrixAt(total,dummy.matrix);flowers.setColorAt(total++,tint.setHex(c))
   };
   for(const d of [-1,1]){
    for(let i=0;i<14;i++){
     const v=i/14,y=v*1.36;
     draw(i%4?grass:leaves,d*1.33,y,0,.111,.146,.113);
     draw(i%2?0x589139:0xaacf32,d*(1.33+.096*sin(i*2.34)),y,.07,.093,.21,.057,d*.85*cos(i*2.22));
    }
    draw(lamp,1.331*d,.132,.015,.19,.114,.18);
    for(let i=0;i<7;i++)draw(i%2?grass:leaves,d*(1.33+.203*cos(i*2)),.147,.091*sin(i),.088,.29,.063,-d*1.1*cos(i*2))
   }
   for(let i=0;i<35;i++){
    const v=i/34*Math.PI,x=1.33*cos(v),y=1.323+1.423*sin(v);
    draw(i%2?leaves:grass,x,y,0,.101,.146,.12,v);
    draw(i%2?0x46842f:0xacbb35,x+.072*cos(v),y+.071*sin(v),.01,.113,.253,.079,v+.745);
   }
   for(let i=0;i<21;i++){
    const r=(i+.11)*Math.PI/20.21,sz=i===10?1.26:1;
    const x=1.35*cos(r),y=1.33+1.42*sin(r);
    for(let j=0;j<5;j++){
     const u=tau*j/5+i;
     draw(blossom[i%4],x+.116*cos(u)*sz,y+.117*sin(u)*sz,.133,.112*sz,.079*sz,.057,u)
    }
    draw(0xffcf27,x,y,.172,.093*sz,.092*sz,.089)
   }
   flowers.count=total;flowers.frustumCulled=false;group.add(flowers);
   const path=[[-1.32,0],[-1.32,1.37],[-.91,2.31],[0,2.714],[.91,2.31],[1.32,1.37],[1.32,0]].map(([x,y])=>new T.Vector3(x,y,.212));
   const archMesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),54,.036,6,false),new T.MeshBasicMaterial({color:lamp}));
   group.add(archMesh);
   const field=disk(ring,lamp,.92);field.scale.set(1.41,1.04,1);
   const dust=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:lamp}),32);
   dust.frustumCulled=false;group.add(dust);
   return {group,key,field,flowers,dust,dummy,show:0}
  });
  const confetti=new T.InstancedMesh(new T.SphereGeometry(1,5,3),new T.MeshBasicMaterial({color:0xffffff}),116);
  const scratch=new T.Object3D();
  for(let i=0;i<116;i++)confetti.setColorAt(i,new T.Color([0xffcd2f,0xfd5b3c,0x51ffff,0xfffcde,0xffa728][i%5]));
  confetti.frustumCulled=false;scene.add(confetti);
  function garden(t,dt){
   const choice=s.quest.crossed,heroPos=game.hero,life=t-(s.quest.jumped??-99);
   const hop=reduce?0:clamp(life/.823,0,1),lift=4*hop*(1-hop);
   for(const [i,o] of gates.entries()){
    const q=game.arches[i],active=game.archOpen(),wasHere=choice===q.side&&life<.228;
    const visible=active&&!preview&&(!game.dest||game.dest===q||game.dest.ref||game.dest.side)&&heroPos.z>q.z-.73;
    const scale=wasHere&&!reduce?1-(life/.228)**2:visible?1:0;
    o.show=reduce?scale:o.show+(scale-o.show)*(1-exp(-dt*12.4));
    o.group.visible=o.field.visible=o.show>.035&&heroPos.z>q.z-.414;
    o.group.position.set(q.x,.042,q.z);o.group.scale.set(1,o.show,1);
    o.field.position.set(q.x,.093,q.z);
    if(o.group.visible)for(let j=0;j<32;j++){
     const a=tau*j/32+(reduce?0:t*2.12),d=o.dummy;
     const x=1.19*cos(a),y=1.25+1.26*sin(a);
     d.position.set(x,y,.282+.121*cos(j*3.4));d.rotation.set(a,j,a);
     d.scale.set(.029,.071,.033);d.updateMatrix();o.dust.setMatrixAt(j,d.matrix)
    }
    o.dust.instanceMatrix.needsUpdate=o.group.visible;
   }
   confetti.visible=!!choice&&life<1.45&&!reduce;
   if(!confetti.visible)return;
   if(lift>0){
    hero.position.y+=1.11*lift;
    hero.rotation.z+=.271*lift*choice;
    for(const a of kid.parts.arms)a.sh.rotation.z+=(1.92*a.side-a.sh.rotation.z)*lift;
    for(const [i,a] of kid.parts.legs.entries()){
     a.hip.rotation.x+=((i?-.97:-.313)-a.hip.rotation.x)*lift;
     a.knee.rotation.x+=((i?1.47:1.13)-a.knee.rotation.x)*lift
    }
   }
   for(let i=0;i<116;i++){
    const a=i*2.39,age=clamp((life-.161*cos(i*6.67))/1.29,0,1),r=.54+age*(1.33+abs(cos(i*3.21))*1.98);
    scratch.position.set(heroPos.x+r*sin(a),.12+(.87+3.61*(i%9)/9)*sin(Math.PI*age),heroPos.z+r*cos(a)+.41);
    scratch.rotation.set(t*7+a,a,t*5-i);scratch.scale.set(.096*(1-age),.042,.061*(1-age));
    scratch.updateMatrix();confetti.setMatrixAt(i,scratch.matrix)
   }
   confetti.instanceMatrix.needsUpdate=true
  }
  // Keep steering yaw separate from take-off, turn and landing, even when the
  // player changes destination during the jump. The flock fans around the leap.
  let yaw=hero.rotation.y,lean=0,pace=0;
  const swirl=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffffff}),56);
  for(let i=0;i<56;i++)swirl.setColorAt(i,new T.Color([0xffe765,0xb8fff0,0xffed96,0x5dfff9][i%4]));
  swirl.frustumCulled=false;scene.add(swirl);
  function turn(t,p,dt,dx){
   const age=t-(s.whirlAt??-10),dir=s.whirlSide||1;
   const u=clamp((age-.09)/.87,0,1),arc=4*u*(1-u),spin=u*u*(3-2*u);
   const crouch=max(0,1-abs(age-.09)/.093,1-abs(age-1)/.149);
   const parts=kid.parts;
   lean+=(clamp(dx,-.65,.65)*min(1,p.speed/6)-lean)*(1-exp(-14*dt));
   pace+=(p.speed-pace)*(1-exp(-10*dt));
   const brake=clamp((pace-p.speed)/7,0,1);
   swirl.visible=!reduce&&age>0&&age<1.19;
   if(reduce)return 0;
   hero.rotation.y=yaw+tau*dir*(spin+.112*sin(spin*tau));
   hero.rotation.z+=-.32*lean+arc*dir*(.17-.34*u);
   hero.position.y+=1.07*arc-.123*crouch-.062*brake;
   parts.head.rotation.y+=lean*.44-dir*.26*sin(u*tau);
   parts.head.rotation.x-=.19*arc;
   parts.chest.rotation.x+=crouch*.3+brake*.16-.2*arc;
   for(const arm of parts.arms)arm.sh.rotation.z+=(arm.side*(1.59+dir*arm.side*.26)-arm.sh.rotation.z)*arc;
   for(const [i,l] of parts.legs.entries()){
    const knee=(i===Number(dir>0)?1:.36)*arc;
    l.hip.rotation.x+=(-1.38-l.hip.rotation.x)*knee-.47*crouch;
    l.knee.rotation.x+=(1.63-l.knee.rotation.x)*knee+.85*crouch
   }
   if(swirl.visible){
    for(let i=0;i<56;i++){
     const a=i>>1,life=clamp((age-a*.008)/.95,0,1),b=sin(life*Math.PI),az=(i%2)*Math.PI+dir*(life*8.9+a*.043);
     const r=1.08+a*.026+.16*b;
     scratch.position.set(p.x+cos(az)*r,.18+b*(1.2+.61*(i%2))+.1*cos(i*5),p.z+r*sin(az));
     scratch.rotation.set(.2,-az,life*7);scratch.scale.set(.064*b,.057*b,.177*b);scratch.updateMatrix();swirl.setMatrixAt(i,scratch.matrix);
    }
    swirl.instanceMatrix.needsUpdate=true;
   }
   return arc;
  }
  let nextSplash=0;
  let focusX=game.hero.x,focusZ=game.hero.z,clock=0,bank=0,pullback=0;
  const skyA=new T.Color(0xb1d8ff),skyB=new T.Color(0x93baff),gold=new T.Color(0xffb367),sunA=new T.Color(0xfff0d2),sunB=new T.Color(0xabbdfd),mistA=new T.Color(0xc2eaff),mistB=new T.Color(0x464687);

  function render(dt){
   const t=api.time(),p=game.hero,cycle=t%136;
   pollen.visible=bloom.visible=!!s.quest.flower;
   if(s.quest.flower){
    const f=s.quest.flower,beat=reduce?0:t;
    bloom.position.set(f.x,1.31+.17*sin(4*beat),f.z);
    bloom.rotation.set(-.49,.41*sin(3.2*beat),.58*beat);
    pollen.position.set(f.x,.091,f.z);pollen.scale.setScalar(.94+.13*sin(beat*5));
   }
   const dusk=clamp(min((cycle-43)/12,(96-cycle)/19),0,1);
   const night=api.stage()===10?clamp((t-540)/12,0,1):clamp(min((cycle-71)/18,(136-cycle)/16),0,1);
   const light=reduce?0:t;
   sky.color.copy(skyA).lerp(skyB,night);sky.intensity=.604-.083*night-.041*dusk;
   sun.color.copy(sunA).lerp(gold,dusk).lerp(sunB,night);sun.intensity=.989-.51*night-.15*dusk;
   scene.fog.color.copy(mistA).lerp(gold,.55*dusk).lerp(mistB,night);
   root.style.setProperty('--hb-sky',night>.5?'99.5%':dusk>.48?'50%':'.5%');
   motes.material.uniforms.now.value=light;motes.material.uniforms.night.value=night;
   if(t>nextSplash){
    if(p.speed>.16)land.step(p,t);
    if(s.dog)land.step(s.dog,t,.63);
    for(const a of game.flock)if(!a.home)land.step(a,t,.69);
    nextSplash=t+.31;
   }
   land.update(t,dt,night,dusk);pen.update(game.home,t,dt,game.progress(),night,min(1,game.wait));flock.update(game.flock,t,dt);
   pup.update(t,dt,night);
   const dx=Math.atan2(sin(p.heading-yaw),cos(p.heading-yaw));
   yaw+=dx*(1-exp(-dt*13));hero.rotation.y=yaw;hero.position.set(p.x,0,p.z);
   breeze.value=light;speed.value=reduce?0:min(1,p.speed*.16);
   kid.update(dt,min(3.3,p.speed*.49));hero.rotation.z=0;flash(t);garden(t,dt);
   const flying=turn(t,p,dt,dx);
   if(!reduce&&drag?.lasso){
    const v=clamp((drag.x/w-.5)*2,-1,1);
    kid.parts.chest.rotation.z=-v*.23;kid.parts.head.rotation.y=.54*v;
    for(const arm of kid.parts.arms){
     arm.sh.rotation.z=arm.side*(arm.side*v>0?1.77:.59);
     arm.sh.rotation.x=-1.14;arm.el.rotation.x=-.27;
    }
   }
   for(const tail of tails)tail(light,speed.value);
   shade.position.set(p.x,.036,p.z);shade.scale.set(.64,.44,1);
   const pulse=game.callAt?(t-game.callAt.t)/.89:2;
   signal.visible=pulse<1&&!reduce;
   if(signal.visible){
    signal.position.set(game.callAt.x,.09,game.callAt.z);
    signal.scale.setScalar(.3+pulse*6);signal.material.opacity=.97*(1-pulse*pulse);
   }
   for(let i=0;i<halos.length;i++){
    const a=game.flock[i],o=halos[i];o.visible=!!(a&&!a.home&&(a.follow||a.bell||a===game.dest||drag?.targets?.includes(a)));
    if(o.visible){o.material.color.setHex(a.follow?0x9affdb:drag?.targets?.includes(a)?0x5ff6ff:0xffdb36);o.position.set(a.x,.078,a.z);o.scale.setScalar(.93+.046*sin(5*light))}
   }
   const aim=game.dest;
   pointer.visible=!!aim&&aim!==game.home;
   dots.count=0;
   if(aim){
    pointer.position.set(aim.x,.083,aim.z);pointer.scale.setScalar(.61+.13*sin(light*5.4));
    const d=near(p,aim);
    for(let i=0;i<26;i++){
     const step=.5*i+.9+(light*1.5)%.5;
     if(step>d-.7)break;
     const q=step/max(.001,d);
     pebble.position.set(p.x+(aim.x-p.x)*q,.075,p.z+(aim.z-p.z)*q);
     pebble.scale.setScalar(i%3===0?.13:.086);pebble.updateMatrix();
     dots.setMatrixAt(dots.count++,pebble.matrix);
    }dots.instanceMatrix.needsUpdate=true;
   }
   // A low tracking shot with enough headroom to see the sky and the opposite shore.
   const cut=reduce?0:max(0,1-clock/4.8);
   const intro=preview?1:cut*cut;
   const wide=clamp((aspect-.54)/1.31,0,1);
   const retreat=max(game.lead()?.34:0,clamp((2.9-p.z)/7.1,0,1));
   const a=1-exp(-dt*8.8);
   focusX+=(p.x-focusX)*a;focusZ+=(p.z-focusZ)*a;
   bank+=((reduce?0:clamp((p.x-focusX)*.068,-.034,.034))-bank)*(1-exp(-dt*4));
   pullback+=(max(retreat,game.wait?1:0)-pullback)*(1-exp(-dt*4));
   const x=focusX,z=focusZ;
   const vaultTime=clamp((t-(s.quest.jumped??-5))/1.44,0,1);
   const vaultCam=reduce?0:sin(vaultTime*Math.PI);
   const distance=6.77+1.11*wide+2.62*pullback-.39*intro-.69*vaultCam-.53*flying;
   const high=3.19+.81*wide+4.31*pullback-.33*intro;
   const drift=(reduce?0:sin(light*.45)*.22)+.59*intro+1.57*vaultCam*(s.quest.crossed||0);
   const offset=drift-.19*x+flying*.92*(s.whirlSide||1);
   camera.position.set(x+offset,high,z+distance);
   look.set(x-.54*offset,2.19-1.11*pullback+.37*wide+.47*flying,z-3.6);
   camera.lookAt(look);camera.rotateZ(bank);
   camera.updateMatrixWorld();
   if(summer){summer.opacity=1-max(dusk,night);summer.update(light)}
   renderer.render(scene,camera);
   if(!preview){hud(t);paintRope(t)}
  }
  function place(node,p,pad=42,top=54,bottom=101){
   const x=clamp(p.x,pad,w-pad),y=clamp(p.y,top,h-bottom);
   node.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-50%)';
   return hypot(p.x-x,p.y-y)>28;
  }
  function set(el,text){if(el.textContent!==text)el.textContent=text}
  function hud(t){
   if(t>until)title.hidden=true;
   const qt=s.quest;
   const f=game.lead(),missing=game.count-s.found-f,next=game.next(),inside=game.dest===game.home;
   set(stage,acts[api.stage()-1]+'  ·  '+(s.wave+(game.wait?0:1))+'판');
   set(score,'도착 '+s.found+'/'+game.count+'   ·   동행 '+f);
   mapPaint();
   set(mission,qt.boost>0?'황금꽃 '+Math.ceil(qt.boost)+'초':s.minute.value>=s.minute.quota?'★ 1분 목표 달성':'1분 목표  '+s.minute.value+'/'+s.minute.quota);
   map.hidden=game.wait>0;
   const signPoint=project(game.home,3.62);
   const out=place(sign,signPoint,52,h<340?51:67,h<340?72:94);
   sign.hidden=out&&f===0||!title.hidden&&abs(signPoint.y-(h<340?.03:.23)*h)<52&&abs(signPoint.x-w/2)<145;
   set(sign,(out?(signPoint.x>w?'→ ':signPoint.x<0?'← ':'↑ '):'')+'우리'+(f?'  '+f+'마리':''));
   sign.classList.toggle('lit',!!f);homeKey.classList.toggle('lit',!!f);
   set(homeKey,f?'우리로  '+f+'마리':'양 찾기');
   const cooldown=5-(t-(s.whirlAt??-10));
   spin.disabled=cooldown>0||!!game.wait;
   set(spin,cooldown>0?'회전 '+Math.ceil(cooldown)+'초':'회전 몰이');
   const armed=qt.echo===1&&s.cool>0&&!game.wait,windowOpen=game.echoReady();
   set(callKey,armed?(windowOpen?'메아리 톡!':s.cool<.31?'다시 준비':'메아리 준비'):s.cool>0?'휘파람 '+Math.ceil(s.cool):'휘파람');
   callKey.disabled=s.cool>0&&!windowOpen;
   callKey.classList.toggle('ready',windowOpen||!!next&&near(game.hero,next)<(api.stage()===1?6.6:5.75)&&s.cool<=0);
   if(armed){
    const p=reduce?50:100-100*clamp(s.cool/2.45,0,1);
    callKey.style.cssText='opacity:1;color:white;padding:0 2px 7px;background:linear-gradient('+(windowOpen?'#0bbfa0,#005744':'#234971,#09293d')+');border-color:'+(windowOpen?'#fff8b2':'#9edfd9')+';box-shadow:0 3px 0 #0d3850,0 0 11px #88ffec85';
    callKey.style.backgroundImage='linear-gradient(90deg,white,white),linear-gradient(90deg,#112f48 0% 25.7%,#ffb622 25.7% 87.35%,#112f48 87.35% 100%),'+callKey.style.backgroundImage;
    callKey.style.backgroundSize='4px 11px,88% 6px,100% 100%';
    callKey.style.backgroundRepeat='no-repeat';callKey.style.backgroundPosition=(reduce?'50%':(6+.88*p)+'%')+' calc(100% - 3px),center calc(100% - 5px),center';
   }else if(callKey.style.length)callKey.removeAttribute('style');

   const branching=game.archOpen()&&!game.dest&&!inside&&game.hero.z>2.21;
   for(const [i,o] of gates.entries()){
    const q=game.arches[i],pt=project(q,3.33);
    o.key.hidden=!branching||pt.back||pt.x<4||pt.x>w-4;
    if(!o.key.hidden){
     if(i===0)set(o.key,missing?'양 부르기':'함께 점프');
     pt.x=i?max(w*.5+75,pt.x):min(w*.5-75,pt.x);
     pt.x=clamp(pt.x,52,w-52);pt.y=clamp(pt.y,h<350?68:136,h-(h<350?81:132));
     if(!sign.hidden&&abs(clamp(signPoint.x,52,w-52)-pt.x)<96&&abs(signPoint.y-pt.y)<45)sign.hidden=true;
     if(!title.hidden&&abs(pt.x-w*.5)<150&&abs(pt.y-(h<350?.02:.23)*h)<46)pt.y=max(pt.y,(h<350?.02:.23)*h+48);
     if(w>500&&h<350&&i===0)pt.x=max(pt.x,w*.5-78);
     place(o.key,pt,52,h<350?66:135,h<350?77:132)
    }
   }
   const focus=game.dest?.ref?game.dest:next;
   tag.hidden=!focus||!!game.wait||!!f&&!game.dest?.ref;
   if(!tag.hidden){
    const u=project(focus,2.03);
    if(aspect<.95&&h>490){if(u.y<179&&u.x<119)u.y=184}
    else if(u.y<140&&u.x>w-102)u.y=146;
    if(!title.hidden&&abs(u.y-h*.23)<48&&abs(u.x-w/2)<143)u.y=h*.23+54;
    if(!sign.hidden&&abs(u.x-signPoint.x)<100&&abs(u.y-signPoint.y)<42)u.y=signPoint.y+48;
    const edge=place(tag,u,43,h<340?53:86,u.x<w*.4?(h<340?126:159):(h<340?81:103));
    const arrows=['→','↘','↓','↙','←','↖','↑','↗'];
    const arrow=arrows[(Math.round(Math.atan2(u.y-h*.52,u.x-w*.5)*4/Math.PI)+8)%8];
    set(tag,edge?arrow+' 양 찾기':focus.bell?'금방울 ↓':'여기 ↓');
   }
   for(let i=fxTag.length-1;i>=0;i--){
    const a=fxTag[i],age=t-a.born;
    if(age>.94){a.el.remove();fxTag.splice(i,1);continue}
    place(a.el,project(a.p,1.74+age*1.35),6,11,10);a.el.style.opacity=String(min(1,(.94-age)*2));
   }
   const bonusReady=qt.flower&&game.dest!==game.home&&t-qt.born>1.5&&t-qt.born<5.8;
   const due=max(0,...game.flock.map(a=>!a.home&&a.ref?.pupUntil>t?a.ref.pupUntil-t:0));
   if(drag?.lasso){say(drag.targets.length+'마리! 다른 양을 이은 뒤 우리에서 손을 떼 봐.');return}
   if(!f&&!game.wait&&!game.dest&&!s.links&&t-qt.born<8){say('양을 손으로 쭉 이어서 우리까지 끌어 봐!');return}
   say(armed?(windowOpen?'지금 메아리를 눌러! 먼 양도 들을 수 있어.':'초록색으로 바뀌면 한 번 더 눌러 봐!'):due>0?'콩이와 함께! '+Math.ceil(due)+'초 안에 우리로 데려가면 +25점!':qt.boost>0?'지금 휘파람을 불면 두 배 멀리 들려!':bonusReady?'황금꽃을 누르면 휘파람이 멀리 퍼져!':game.wait?'양들이 모두 무사히 돌아왔어!':qt.road?'꽃문으로 달려가요!':qt.until>t&&inside?'금빛 질주! 5초 안에 우리로 가면 한 마리에 +10점!':branching?(missing?'파란 문은 양을 불러요. 금빛 문은 빨리 가면 보너스!':'금빛 문으로 달려가서 5초 안에 도착해 봐요!'):inside?'금빛 원 안에서 양들이 들어올 때까지 기다려 줘.':f?
    missing?'다른 양도 모을까? 우리로 데려갈까?':'모두 모였어! ‘우리로’를 눌러 봐.':
    next&&near(game.hero,next)<(api.stage()===1?6.6:5.75)?'휘파람을 불어 가까운 양을 모아 봐!':'양을 누르면 걸어가. 가까이 가서 휘파람을 불어 봐!');
  }
  function able(){return !locked&&!host.inert&&!preview&&!game.wait}
  const caster=new T.Raycaster(),pt=new T.Vector3(),plane=new T.Plane(new T.Vector3(0,1,0),0);
  function tap(e,dragging=false){
   if(!able())return;
   const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
   if(!dragging){
    if(game.archOpen())for(const [i,o] of gates.entries()){
     if(o.key.hidden)continue;
     const q=game.arches[i],center=project(q,1.67),r=abs(project(q,2.74).y-center.y);
     if(hypot(x-center.x,y-center.y)<max(25,1.14*r)){game.choose(q);return}
    }
    if(s.quest.flower){
     const flower=project(s.quest.flower,1.34);
     if(hypot(x-flower.x,y-flower.y)<clamp(h*.068,32,53)){game.choose(s.quest.flower);return}
    }
    let chosen,range=clamp(h*.075,33,62);
    for(const a of game.flock)if(!a.follow&&!a.home){
     const q=project(a,.87),d=hypot(x-q.x,y-q.y);
     if(d<range&&!q.back){range=d;chosen=a}
    }
    if(chosen){game.choose(chosen);return}
   }
   caster.setFromCamera({x:x/w*2-1,y:1-y/h*2},camera);
   if(caster.ray.intersectPlane(plane,pt)){
    const p=limit({x:pt.x,z:pt.z});game.choose(near(p,game.home)<3.9?game.home:p);
   }
  }
  const rope=document.createElementNS('http://www.w3.org/2000/svg','svg');
  rope.setAttribute('aria-hidden','true');
  rope.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden;z-index:1';
  rope.innerHTML='<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path stroke="#134c54" stroke-width="8"/><path stroke="#f5ffce" stroke-width="5"/><path stroke="#30cfbd" stroke-dasharray="5 10" stroke-width="3"/></g><g fill="none" stroke="#fff796" stroke-width="3"></g>';
  const rings=rope.lastChild;
  for(let j=0;j<9;j++)rings.append(document.createElementNS(rope.namespaceURI,'circle'));
  if(!preview)root.append(rope);
  let shown=null;
  function paintRope(t){
   if(shown&&t>shown.until)shown=null;
   const trace=drag?.lasso?drag:shown;
   if(!trace){rope.style.display='none';return}
   rope.style.display='';rope.style.opacity=trace===shown?clamp((trace.until-t)*2,0,1):1;
   const path=trace.targets.map(a=>project(a,1.11));
   if(trace===shown)path.push(project(trace.homeward?game.home:game.hero,1.01));
   else path.push(trace);
   let cmd='M'+path[0].x+' '+path[0].y;
   for(const [i,c] of [...rings.children].entries()){
    const p=path[i];c.style.display=p?'':'none';if(!p)continue;
    c.setAttribute('cx',p.x);c.setAttribute('cy',p.y);c.setAttribute('r',i===path.length-1?13:23);
    if(i){const q=path[i-1];cmd+=' Q'+(p.x+q.x)*.5+' '+((p.y+q.y)*.5+31)+' '+p.x+' '+p.y}
   }
   for(const e of rope.firstChild.children)e.setAttribute('d',cmd);
   if(!reduce)rope.firstChild.lastChild.setAttribute('stroke-dashoffset',-t*43)
  }
  function strand(x,y){
   const vx=x-drag.x,vy=y-drag.y;
   const matches=[];
   for(const a of game.flock){
    if(a.follow||a.home||drag.targets.includes(a))continue;
    const p=project(a,.87);
    if(p.back||p.x<0||p.y<0||p.x>w||p.y>h)continue;
    const lam=clamp(((p.x-drag.x)*vx+(p.y-drag.y)*vy)/(vx*vx+vy*vy||1),0,1);
    if(hypot(drag.x+lam*vx-p.x,drag.y+lam*vy-p.y)<clamp(h*.065,26,48))matches.push({a,lam});
   }
   for(const {a} of matches.sort((a,b)=>a.lam-b.lam))drag.targets.push(a);
   drag.x=x;drag.y=y
  }
  canvas.onpointerdown=e=>{
   if(!able()||!e.isPrimary||e.button!==0)return;
   e.preventDefault();canvas.setPointerCapture(e.pointerId);
   const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
   drag={x,y,id:e.pointerId,targets:[],startX:x,startY:y};strand(x,y);
   if(!drag.targets.length)tap(e)
  };
  canvas.onpointermove=e=>{
   if(drag?.id!==e.pointerId||!able())return;
   const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
   if(hypot(drag.startX-x,drag.startY-y)>10){
    if(drag.targets.length){drag.lasso=true;strand(x,y)}
    else tap(e,true)
   }
  };
  canvas.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return;
   if(able()&&drag.targets.length){
    if(drag.lasso){
     const b=canvas.getBoundingClientRect();strand(e.clientX-b.left,e.clientY-b.top);
     const nearSign=sign.getBoundingClientRect(),goal=project(game.home,1.62);
     const homeward=(!sign.hidden&&hypot(e.clientX-nearSign.x-nearSign.width*.5,e.clientY-nearSign.y-nearSign.height*.5)<69)||
      (!goal.back&&hypot(goal.x-drag.x,goal.y-drag.y)<max(61,h*.096));
     shown={targets:drag.targets,until:api.time()+.83,homeward};
     game.braid(drag.targets,homeward);
    }else tap(e)
   }
   drag=null
  };
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null};
  function doSpin(){
   if(!able()||api.time()-(s.whirlAt??-10)<5)return;
   game.whirl();kid.express?.('smile',1.24)
  }
  spin.onclick=doSpin;
  callKey.onclick=()=>{if(able())game.whistle()};
  homeKey.onclick=()=>{if(able())game.choose(game.lead()?game.home:game.next()||game.home)};
  sign.onclick=()=>{if(able())game.choose(game.home)};
  tag.onclick=()=>{if(able()&&game.next())game.choose(game.dest?.ref?game.dest:game.next())};
  function down(e){
   const k=e.key.toLowerCase();
   if(!able()||e.metaKey||e.ctrlKey||e.altKey)return;
   if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)game.whistle()}
   else if((k==='1'||k==='2')&&game.archOpen()){e.preventDefault();game.choose(game.arches[Number(k)-1])}
   else if(k==='r'){e.preventDefault();if(!e.repeat)doSpin()}
   else if(k==='h'){e.preventDefault();game.choose(game.home)}
   else if(['arrowright','arrowleft','arrowup','arrowdown','a','s','d','w'].includes(k)){
    keys.add(k);e.preventDefault();
   }
  }
  const up=e=>keys.delete(e.key.toLowerCase()),clear=()=>{keys.clear();drag=null};
  const check=new MutationObserver(()=>{if(host.inert)clear()});
  if(!preview){
   document.addEventListener('keydown',down);document.addEventListener('keyup',up);window.addEventListener('blur',clear);
   check.observe(host,{attributes:true,attributeFilter:['inert']});
  }
  function tick(dt){
   if(locked)return;
   if(w!==host.clientWidth||h!==host.clientHeight)size();
   const move=(a,b)=>Number(keys.has(a)||keys.has(b));
   if(!preview){
    const dx=move('arrowright','d')-move('arrowleft','a'),dz=move('arrowdown','s')-move('arrowup','w');
    game.tick(dt,dx,dz);if(game.dest||game.hero.speed>0)clock+=dt*2;
   }
   clock+=dt;render(dt);
   frames++;if(dt>.046)slow++;
   if(frames===34&&slow>20&&quality>1){quality=1;size()}
  }
  function destroy(){
   if(locked)return;locked=true;check.disconnect();observer.disconnect();clear();
   document.removeEventListener('keydown',down);document.removeEventListener('keyup',up);window.removeEventListener('blur',clear);
   pup.destroy();audio?.close().catch(()=>{});flock.destroy();land.destroy();pen.destroy();summer?.dispose();
   for(const o of gates){o.flowers.dispose?.();o.dust.dispose?.()}
   swirl.dispose?.();confetti.dispose?.();petals.dispose?.();const res=new Set();
   scene.traverse(m=>{if(m.geometry)res.add(m.geometry);if(m.material)for(const q of [].concat(m.material)){if(q.map)res.add(q.map);res.add(q)}});
   for(const a of res)a.dispose();
   sun.shadow.map?.dispose();dots.dispose?.();renderer.dispose();renderer.forceContextLoss();root.remove();
  }
  tick(0);return {tick,destroy};
 }
 games[2]=(host,api,s)=>window.THREE?play(host,api,s):classic(host,api,s);
 window.BOExpHorebPreview=(host,kid)=>{
  let t=0,last=0,raf=0;
  const demo=play(host,{time:()=>t,stage:()=>1},{kid},true);
  function animate(now){
   raf=requestAnimationFrame(animate);
   if(document.hidden||!host.isConnected){last=0;return}
   if(last&&now-last<48)return;
   const dt=last?Math.min(.079,(now-last)/1000):0;
   last=now;t+=dt;demo.tick(dt);
  }
  raf=requestAnimationFrame(animate);
  return {destroy(){cancelAnimationFrame(raf);demo.destroy()}};
 };
})();

