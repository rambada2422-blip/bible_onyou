/* Delivery by water · a playable, fictional interlude in the brick yard.
   Boat, scenery and cargo share world coordinates. Distances are metres. */
(function(){
 'use strict';
 const {max,min,exp,abs,round,floor,sin,cos}=Math;
 const clamp=(v,a,b)=>max(a,min(b,v)), finish=172, spacing=3.05;
 const quiet=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const arrow='<svg viewBox="0 0 48 48" width="39" height="39" aria-hidden="true"><path d="M34 7 15 24l19 17" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="7"/></svg>';
 const ship='<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2v12H4L12 2Zm3 4 5 8h-5zM2 17h20l-3 4H6Z"/></svg>';
 const lily='<svg viewBox="0 0 32 28" width="24" height="22" aria-hidden="true" fill="#ffc035" stroke="#fff4a1" stroke-width="1.4"><path d="M16 25C9 17 10 9 16 2c6 7 7 15 0 23ZM2 9q12 2 14 16Q5 25 2 9Zm28 0Q18 11 16 25q11 0 14-16Z"/></svg>';
 function route(number){
  const items=[],dir=number%2===0?1:-1;
  function put(kind,lane,distance){
   items.push({kind,x:dir*spacing*lane,z:-distance,active:true,hit:0});
  }
  const turn=number%4<2?1:-1;
  put('lotus',0,11);put('lotus',1,22);put('rock',-1,23);
  put('boost',1,30);put('log',0,32);
  put('arch',0,45);put('lotus',-1,57);put('rock',1,57);
  put('boost',-1,65);put('log',0,69);
  put('arch',-turn,81);put('lotus',0,91);put('rock',turn,93);
  put('boost',turn,102);put('rock',0,104);put('log',-turn,104);
  put('lotus',turn,115);put('arch',0,126);
  put('rock',turn,135);put('lotus',-turn,139);put('boost',-turn,148);
  put('log',0,149);put('rock',turn,149);
  return items
 }
 function region(T,kid,rm){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(61,1,.075,212);
  scene.background=new T.Color(0x9ad8ea);scene.fog=new T.FogExp2(0xffdfb6,.018);
  const sun=new T.DirectionalLight(0xffdd9f,1.02),hemi=new T.HemisphereLight(0xfafaff,0xffd28e,.84),rim=new T.DirectionalLight(0xffce86,.52);
  sun.position.set(-7,11,7);rim.position.set(6,4,-9);scene.add(sun,hemi,rim);
  const sky=window.BOSummer.sky(scene,cam,3),day=window.BOYardSun(T,scene,sky,sun,hemi,rim,rm);
  const banks=window.BOYardRiver(T,scene,cam,sky),boat=window.BOYardBoat(T,scene,kid);
  sky.fraction=.427;
  function paint(renderer,dt,t,x,distance,steer,speed,boost,hit,light,salute=0){
   const sunset=day.update(light,cam);
   scene.fog.density=.014+.005*sunset;
   const state={speed,steer,boost,hit,distance,sunset,quiet:rm,salute};
   boat.root.position.set(x,0,-distance);boat.root.rotation.y=-steer*.32;
   sky.update(t);banks.update(dt,t,state);boat.update(dt,t,state);
   renderer.render(scene,cam)
  }
  return {scene,cam,paint,dispose(){boat.dispose();banks.dispose();day.dispose();sky.dispose()}}
 }
 // Flower petals flutter around the bow at the gates and settle over the quay.
 function garland(T,scene){
  const geo=new T.OctahedronGeometry(1),paper=new T.MeshBasicMaterial({color:0xffffff});
  const pieces=new T.InstancedMesh(geo,paper,96),dummy=new T.Object3D();
  const palette=[0xffe06b,0xffa144,0xffca51,0xfffaf1,0xff7a61,0x67f8e0];
  pieces.frustumCulled=false;pieces.visible=false;scene.add(pieces);
  for(let i=0;i<96;i++)pieces.setColorAt(i,new T.Color(palette[i%6]));
  let age=10;
  return {pick(){age=0},
   update(dt,x,z,celebrate,end){
    age+=dt;
    pieces.visible=celebrate||age<.83;
    if(!pieces.visible)return;
    pieces.count=celebrate?96:27;
    for(let i=0;i<pieces.count;i++){
     const phi=i*2.39996,v=(i*41%103)/103,j=(i*61%107)/107;
     const a=celebrate?(end*(.24+v*.2)+j)%1:age/.83;
     const radius=celebrate?1.49+2.43*j:.4+a*(1.38+j);
     const h=celebrate?.12+3.85*(1-a)+.19*sin(phi+end*3):.68+(1+v)*sin(a*2.75);
     const size=celebrate?.055+.042*v:.068*(1-a);
     dummy.position.set(x+radius*sin(phi+a*.53),h,z+radius*cos(phi+a*.47)+(celebrate?0:a*4.1-1.42));
     dummy.rotation.set(phi+a*7,phi*.6+a*6,phi*.3+a*9);
     dummy.scale.set(.54*size,size,.11*size);
     dummy.updateMatrix();pieces.setMatrixAt(i,dummy.matrix);
    }
    pieces.instanceMatrix.needsUpdate=true;
   },dispose(){scene.remove(pieces);geo.dispose();paper.dispose();pieces.dispose?.()}
  }
 }
 // In the guide we use the exact models and water from the game, without touching the clock.
 window.BOYardPier=function(card,kid){
  const T=window.THREE,rm=quiet(),r=new T.WebGLRenderer({antialias:true,alpha:false});
  let zone;try{zone=region(T,kid,rm)}catch(e){r.dispose();throw e}
  const {cam}=zone;
  const el=r.domElement;el.className='ferry-card';card.append(el);
  let request=0,last=-1,time=0,disposed=false,w=0,h=0;
  function frame(now){
   if(disposed)return;
   request=requestAnimationFrame(frame);
   if(document.hidden||!card.isConnected||now-last<40)return;
   const dt=last<0?0:min((now-last)/1000,.07);last=now;
   if(!rm)time+=dt;
   if(w!==card.clientWidth||h!==card.clientHeight){
    w=max(1,card.clientWidth);h=max(1,card.clientHeight);
    r.setPixelRatio(min(devicePixelRatio||1,1.5));r.setSize(w,h,false);
    cam.aspect=w/h;cam.fov=47;cam.updateProjectionMatrix()
   }
   const a=1.13+.26*sin(time*.52),radius=4.05+max(0,1.84-cam.aspect)*1.67;
   cam.position.set(-radius*sin(a),1.44+.13*cos(time*.8),-4-radius*cos(a));
   cam.lookAt(0,.655,-4.18);
   zone.paint(r,dt,time,0,4,0,.41,0,0,14);
  }
  request=requestAnimationFrame(frame);
  return {destroy(){disposed=true;cancelAnimationFrame(request);el.remove();zone.dispose();r.dispose()}}
 };
 window.BOYardTrip=function(T,root,renderer,host,api,s,onHome,sounds){
  const rm=quiet(),events=new AbortController(),on=(el,k,fn)=>el.addEventListener(k,fn,{signal:events.signal});
  const node=(tag,cls,parent,html='')=>{let el=document.createElement(tag);el.className=cls;if(tag==='button')el.type='button';el.innerHTML=html;parent.append(el);return el};
  const enter=node('button','yard-launch',root,ship+'<span>나일강</span><small></small>');
  enter.setAttribute('aria-label','나일강 배 타기');
  const layer=node('div','ferry',root),readout=node('div','ferry-readout',layer);
  const ticker=node('div','ferry-track',readout,'<i></i><span></span>');
  const tray=node('div','ferry-gems',readout,lily+'<b>0/6</b>');
  const leave=node('button','ferry-exit',readout,'↩ 일터');
  const signal=node('div','ferry-signal',layer),row=node('div','ferry-oars',layer);
  const left=node('button','ferry-left',row,arrow),right=node('button','ferry-right',row,arrow);
  left.setAttribute('aria-label','왼쪽으로 노 젓기');right.setAttribute('aria-label','오른쪽으로 노 젓기');
  const finishPanel=node('div','ferry-finish',layer);
  const record=node('div','ferry-result',finishPanel);
  const home=node('button','ferry-home',finishPanel,'일터로 돌아가기');
  const again=node('button','ferry-again',finishPanel,'한 번 더 타기');
  let zone,cargo,petals,items,run,alive=false,ending=0,notice=0,guide='',drag=null;
  let w=1,h=1,camLead=0,camX=0;
  const nav=()=>s.nav||{done:0,best:0,gifts:0,paid:0};
  const canPay=()=>!nav().done||api.score()-nav().gifts>=max(1,nav().paid)*12;
  function updateButton(){
   const paid=canPay()&&nav().done>0;
   enter.classList.toggle('ferry-shine',paid);
   enter.children[1].textContent=s.sailing?'항해 계속':paid?'운송 출발':'나일강';
   enter.lastChild.textContent=s.sailing||paid?'':!nav().done?'출발':(api.score()-nav().gifts)%12+'/12';
  }
  function show(text,hold=1.12){
   signal.textContent=text;signal.hidden=false;notice=hold;
  }
  function hint(text){if(guide!==text){api.hint(text);guide=text}}
  function finishTrip(){
   if(run.done)return;
   const result=run.flowers+run.gates,history=nav();
   run.reward=canPay()?3+result:0;
   run.done=true;history.done++;history.best=max(history.best,result);
   if(run.reward){history.gifts+=run.reward;history.paid++;api.add(run.reward)}
   s.nav=history;api.fx('win');showResult();
  }
  function showResult(){
   row.hidden=signal.hidden=true;finishPanel.hidden=false;
   ending=0;
   const title=run.flowers===6&&run.gates===3&&run.bump===0?'완벽한 항해!':'무사히 도착했어!';
   record.innerHTML='<small>나일강  ·  '+nav().done+'번째 도착</small><strong>'+title+'</strong><div>금빛 연꽃 '+run.flowers+'/6　깃발 문 '+run.gates+'/3</div><b>'+(run.reward?'벽돌 보너스 +'+run.reward+'장':'이번 항해는 연습이야')+'</b>';
   again.textContent=canPay()?'한 번 더 운송하기':'다시 연습하기';
   hint('일터에서 벽돌 12장을 만들 때마다 운송 보너스가 생겨요');
  }
  function open(){
   if(alive||host.inert)return;
   if(!zone){zone=region(T,s.kid??0,rm);cargo=window.BOYardCargo(T,zone.scene);if(!rm)petals=garland(T,zone.scene)}
   renderer.shadowMap.enabled=false;root.classList.add('sailing');alive=true;
   const old=s.sailing;
   run=old&&old.v===1&&old.d>=0&&old.d<=finish?old:{v:1,d:0,x:0,lane:0,boost:0,hit:0,gates:0,flowers:0,bump:0,mask:0,course:nav().done,done:false};
   s.sailing=run;s.onRiver=true;
   items=route(run.course);
   items.forEach((it,i)=>{if(run.mask&(1<<i))it.active=false});
   cargo.set(items);ending=0;drag=null;camLead=0;camX=run.x;guide='';row.hidden=false;finishPanel.hidden=true;
   if(run.done)showResult();
   else{show(run.d>0?'항해를 이어 가자!':canPay()?'금빛 연꽃을 따라가자!':'연습 항해 · 금빛 연꽃을 모아 봐!',2.5);hint('왼쪽과 오른쪽을 눌러 바위와 통나무를 피해요')}
   host.focus({preventScroll:true});
  }
  function exit(){
   if(!alive||host.inert)return;
   alive=false;renderer.shadowMap.enabled=true;root.classList.remove('sailing');
   s.onRiver=false;if(run.done)delete s.sailing;
   drag=null;updateButton();onHome(run.done?run.reward:0);
   host.focus({preventScroll:true});
  }
  function steer(by){
   if(!alive||run.done||host.inert)return;
   run.lane=clamp(run.lane+by,-1,1);
   (by>0?right:left).animate?.([{transform:'scale(.88)'},{transform:'scale(1)'}],{duration:172});
   sounds.play(2);
  }
  on(leave,'click',exit);on(home,'click',exit);
  on(again,'click',()=>{if(host.inert||!alive)return;delete s.sailing;alive=false;open()});
  on(left,'click',()=>steer(-1));on(right,'click',()=>steer(1));
  on(layer,'pointerdown',e=>{
   if(e.target!==layer||!alive||run.done||host.inert||!e.isPrimary||e.button!==0)return;
   layer.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,moved:false}
  });
  on(layer,'pointermove',e=>{
   if(!drag||drag.id!==e.pointerId||host.inert)return;
   const dx=e.clientX-drag.x;
   if(abs(dx)>clamp(w*.105,24,80)){steer(dx>0?1:-1);drag.x=e.clientX;drag.moved=true}
  });
  on(layer,'pointerup',e=>{
   if(drag&&drag.id===e.pointerId&&!drag.moved)steer(e.clientX<layer.getBoundingClientRect().x+w/2?-1:1);
   drag=null
  });
  on(layer,'lostpointercapture',()=>{drag=null});on(window,'blur',()=>{drag=null});
  on(window,'keydown',e=>{
   if(!alive||host.inert||e.altKey||e.ctrlKey||e.metaKey)return;
   const k=e.key.toLowerCase();if(!['arrowleft','arrowright','a','d'].includes(k))return;
   e.preventDefault();if(!e.repeat)steer(k==='arrowleft'||k==='a'?-1:1)
  });
  function updateHits(before){
   for(const [i,it] of items.entries()){
    if(run.mask&(1<<i))continue;
    const dist=-it.z,offset=it.kind==='rock'||it.kind==='log'?1.71:.68;
    if(!it.active||run.d+offset<dist||before+offset>dist+.15)continue;
    const diff=abs(run.x-it.x),near=diff<(it.kind==='arch'?1.47:it.kind==='boost'?1.49:1.57);
    run.mask|=1<<i;
    if(!near)continue;
    if(it.kind==='arch'||it.kind==='lotus')petals?.pick();
    if(it.kind==='arch'){run.gates++;show('깃발 문 통과!  '+run.gates+' / 3');api.fx('good')}
    else {
     it.active=false;it.hit=1;
     if(it.kind==='lotus'){run.flowers++;show('연꽃 +1',.67);api.fx('good')}
     else if(it.kind==='boost'){run.boost=1.47;show('물살 타기!',.82);sounds.play(2)}
     else {run.bump++;run.hit=.89;run.boost=0;api.fx('bad');show('괜찮아, 다시 출발!',.9)}
    }
   }
  }
  function tick(dt){
   const t=api.time();notice=max(0,notice-dt);
   if(notice<=0)signal.hidden=true;
   w=max(1,root.clientWidth);h=max(1,root.clientHeight);
   const {cam}=zone,a=w/h,vertical=clamp((1.26-a)*1.45,0,1);
   const prev=run.d,dx=run.lane*spacing-run.x;
   const steer=clamp(dx/2.9,-1,1);
   run.hit=max(0,run.hit-dt);run.boost=max(0,run.boost-dt);
   const boost=min(1,run.boost*3),hit=min(1,run.hit*2),pace=run.done?0:(1+boost*.49-hit*.75);
   if(!run.done){
    run.x+=dx*(1-exp(-dt*7.7));run.d=min(finish,prev+dt*(6.45+min(1.3,run.course*.38))*pace);
    updateHits(prev);
    if(run.d>=finish)finishTrip()
   }
   for(const it of items)if(it.hit>0)it.hit=max(0,it.hit-dt*2);
   if(!run.done){
    const next=items.find(o=>-o.z>run.d+1.7&&-o.z<run.d+15.8&&o.kind!=='log'&&o.kind!=='rock');
    const line=next?next.kind==='boost'?'파란 물살 위로 가면 빨라져요':next.kind==='arch'?'두 깃발 사이를 통과해요':'금빛 연꽃을 모아요':'왼쪽과 오른쪽을 눌러 바위와 통나무를 피해요';
    const side=next?Math.round(next.x/spacing)-run.lane:0;
    left.classList.toggle('aim',side<0);right.classList.toggle('aim',side>0);
    hint(run.d>=151?'신전 수문까지 조금만 더!':line)
   }
   const metres=Math.ceil(finish-run.d);
   ticker.firstChild.style.width=(run.d/finish*100)+'%';
   ticker.lastChild.textContent=metres+' m';
   tray.lastChild.textContent=run.flowers+'/6';
   layer.style.setProperty('--rush',rm?0:boost*.83);
   if(cam.view?.enabled)cam.clearViewOffset();
   cam.aspect=a;cam.fov=52+vertical*18+(rm?0:boost*5);cam.updateProjectionMatrix();
   camX+=(run.x*(.78+vertical*.18)-camX)*(1-exp(-dt*9.8));
   camLead+=(steer-camLead)*(1-exp(-dt*4.4));
   const bob=rm?0:sin(t*3.6)*.039+hit*.052*sin(t*21);
   cam.position.set(camX-camLead*.23,2.51+vertical*.59+bob,-run.d+5.24+vertical*.54+boost*.14);
   cam.lookAt(camX*.75+run.x*.21,.84,-run.d-2.34-vertical*1.48);
   if(!rm)cam.rotateZ(-camLead*.048);
   if(run.done){
    ending+=dt;
    const f=rm?1:min(1,ending/1.55),ease=f*f*(3-2*f);
    const angle=-(2.63+(rm?0:.13*sin(ending*.84)))*ease;
    const radius=(5.24+vertical*.54)*(1-ease)+(vertical>0?3.23:4.33)*ease;
    cam.fov+=(52-cam.fov)*ease;
    cam.position.set(run.x-radius*sin(angle),(2.51+vertical*.59)*(1-ease)+1.74*ease,-finish+radius*cos(angle));
    cam.lookAt(run.x,.84*(1-ease)+(.37+.46*(1-vertical))*ease,-finish-(2.34+vertical*1.48)*(1-ease));
    if(a>1.38)cam.setViewOffset(w,h,w*.23*ease,0,w,h);
    cam.updateProjectionMatrix()
   }
   petals?.update(dt,run.x,-run.d,run.done,ending);
   cam.updateMatrixWorld();
   const light=run.course%3===1?485:run.course%3===2?233:5+run.d*.29;
   cargo.update(dt,t,{distance:run.d,sunset:light>400?.9:.17,quiet:rm});
   zone.paint(renderer,dt,t,run.x,run.d,steer,clamp(pace*.76,0,1),boost,hit,light,run.done?(rm?1:min(1,ending*1.3)):0)
  }
  updateButton();
  return {enter,open,updateButton,tick,get active(){return alive},destroy(){events.abort();petals?.dispose();cargo?.dispose();zone?.dispose();layer.remove();enter.remove()}}
 }
})();
