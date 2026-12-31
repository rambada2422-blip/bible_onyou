/* 출애굽기 5장 · 마을에서 줍고, 옮기고, 반죽하고, 찍는다. */
(function(){
 'use strict';
 const games=window.EX10,old=games?.[3],T=window.THREE;
 if(!old||!T)return;
 const {PI,abs,sin,cos,atan2,min,max,hypot,floor}=Math;
 const clamp=(v,a,b)=>max(a,min(b,v)),tau=PI*2;
 const sites=[[-3.5,-2],[0,-4.5],[3.5,-2],[0,1],[3.2,1.9],[-3.3,1.9]];
 const names=['그루터기','흙','물','반죽터','벽돌 틀'],verb=['줍기','담기','긷기','젓기','찍기'];
 const levels=[
  [3,1,1,3,3,'','normal'],[3,3,1,3,3,'','reverse'],[3,2,2,4,4,'','normal'],
  [5,1,1,4,4,'','zigzag'],[4,2,2,4,4,'102','reverse'],[4,3,1,5,5,'','shuffle'],
  [4,2,2,4,5,'201','zigzag'],[5,3,2,5,5,'012','shuffle'],[4,3,2,5,6,'mix','shuffle'],[5,3,2,5,6,'mix','shuffle']
 ];
 const bits=v=>(v>>>0).toString(2).split('1').length-1;
 const seq=n=>Array.from({length:n},(_,i)=>i);
 function shuffle(n){
  const a=seq(n);
  for(let i=n-1;i;i--){let j=floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a
 }
 const icon=[
  'M5 21 17 5M7 18l-1-7 5 2-2-6 5 2 1-6 5-1-1 5-5 2 4 3-7 1 3 4-7 1Z',
  'M2 16l4-8 6-3 6 3 4 9-5 3H7l-5-4ZM6 8l6 5 6-5M12 13v6',
  'M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13ZM8 15q0 3 3 3',
  'M4 12a8 8 0 1 1 2 6m-2-1V12l5 1M10 10a3 3 0 1 1 1 5',
  'M2 10 15 4l7 4-13 7-7-5Zm0 0v5l7 5 13-7V8M9 15v5',
  'M2 4h3l3 13h11l3-10H6M11 8v6m6-6v6M8 20h2m7 0h2'
 ];
 const glyph=k=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="'+icon[k]+'"/></svg>';
 games[3]=(host,api,s)=>{
  let r;
  try{r=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})}
  catch(e){return old(host,api,s)}
  try{return yard(host,api,s,r)}catch(e){r.dispose();throw e}
 };
 // The cat has its own job. It can fetch one bundle while the child works elsewhere.
 function tabby(scene){
  const add=(p,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g};
  const root=add(scene),body=add(root),head=add(body,0,.495,.194),eyes=add(head),legs=[],tail=[];
  const sphere=new T.SphereGeometry(1,14,10).toNonIndexed(),ear=new T.ConeGeometry(1,2,9).toNonIndexed();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78}),gs=[];
  const tawny=0xd57224,chest=0xffedc2,cocoa=0x6a2914,gold=0xffbd37,cyan=0x08858c,coal=0x26171b;
  function model(p,fn){
   const vs=[],cs=[],ns=[],q=new T.Vector3(),m=new T.Object3D(),n=new T.Matrix3();
   function piece(c,x,y,z,w,h,d,rz=0,rx=0,g=sphere){
    const col=new T.Color(c),a=g.attributes;
    m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,0,rz);m.updateMatrix();n.getNormalMatrix(m.matrix);
    for(let i=0;i<a.position.count;i++){
     q.fromBufferAttribute(a.position,i).applyMatrix4(m.matrix);vs.push(q.x,q.y,q.z);
     q.fromBufferAttribute(a.normal,i).applyMatrix3(n).normalize();ns.push(q.x,q.y,q.z);
     cs.push(col.r,col.g,col.b)
    }
   }
   fn(piece);const g=new T.BufferGeometry();gs.push(g);
   for(const [key,ar] of [['position',vs],['color',cs],['normal',ns]])g.setAttribute(key,new T.Float32BufferAttribute(ar,3));
   const o=new T.Mesh(g,mat);p.add(o);
  }
  model(body,d=>{
   d(tawny,0,.293,-.04,.167,.169,.325);d(chest,0,.297,.145,.138,.155,.106);
   for(let i=0;i<3;i++)d(cocoa,0,.343,-.18+.104*i,.154,.121,.034);
   d(cyan,0,.368,.145,.191,.059,.175);d(gold,0,.37,.297,.057,.062,.021);d(cyan,0,.37,.311,.034,.036,.011)
  });
  model(head,d=>{
   d(tawny,0,.023,0,.244,.201,.195);d(chest,0,-.017,.027,.232,.157,.186);
   for(const s of [-1,1]){
    d(tawny,s*.104,.071,.089,.126,.135,.09,s*.4);
    d(cocoa,s*.164,.196,0,.116,.155,.087,-s*.33,.08,ear);
    d(0xffab96,s*.164,.199,.028,.082,.116,.087,-s*.33,.08,ear);
    d(chest,s*.052,-.043,.201,.069,.054,.04);d(0xeb925a,s*.16,-.036,.166,.031,.013,.009);
    d(cocoa,s*.049,.158,.123,.019,.065,.021,-s*.26,-.53);
    for(let k=0;k<3;k++)d(0x994a26,s*.166,-.052+k*.022,.197,.105,.0025,.003,s*(k-1)*.16)
   }
   d(cocoa,0,.174,.116,.019,.054,.019,0,-.61);
   d(0x79332b,0,-.03,.239,.032,.02,.016);d(0x8b3939,0,-.085,.208,.025,.015,.013)
  });
  model(eyes,d=>{for(const s of [-1,1]){
   d(coal,s*.103,.044,.174,.058,.066,.031);d(0x33ada1,s*.103,.04,.181,.051,.056,.033);
   d(coal,s*.103,.048,.194,.036,.05,.025);d(0xffffff,s*.103-.013,.072,.216,.013,.013,.006)
  }});
  for(let j=0;j<4;j++){
   const leg=add(body,j%2?.103:-.103,.27,j<2?.14:-.222);legs.push(leg);
   model(leg,d=>{d(tawny,0,-.085,0,.061,.14,.065);d(chest,0,-.207,.017,.066,.067,.076);d(chest,0,-.23,.043,.07,.043,.078)})
  }
  for(let j=0;j<9;j++){
   const link=tail.length?add(tail[j-1],0,.061,0):add(body,0,.31,-.288);
   model(link,d=>{d(j>=7?chest:j%3===1?cocoa:tawny,0,.03,0,.043,.068,.045)});tail.push(link)
  }
  const sheaf=add(head,0,-.085,.247);
  model(sheaf,d=>{for(let i=0;i<11;i++)d(i%2?gold:0xc17a27,0,.014*sin(i*2),.025*cos(i*2),.216+(i%4)*.022,.009,.009,sin(i)*.174);d(0xab3b23,0,0,0,.041,.059,.053)});
  const shade=new T.Mesh(new T.CircleGeometry(.28,24),new T.MeshBasicMaterial({color:0x623116,transparent:true,opacity:.36,depthWrite:false}));
  shade.rotation.x=-PI/2;shade.position.y=.018;shade.scale.y=1.43;root.add(shade);sphere.dispose();ear.dispose();
  let phase=0;
  return {root,animate(t,dt,run,lift,bring,attention){
   phase+=dt*run*16;body.position.y=lift+.041*run*abs(sin(phase));
   body.rotation.x=.082*run*sin(phase*2);
   head.rotation.y=attention?-.48+.16*sin(t*3):.14*sin(t*1.9);head.rotation.x=attention?-.3:-.08+.069*cos(t*3);
   head.rotation.z=.088*sin(t*2.7);eyes.scale.y=(t+.18)%3.38<.102?.07:1;
   for(const [i,leg] of legs.entries())leg.rotation.x=sin(phase+(i%2)*PI+(i>1?PI:0))*.86*run+(i>1?1:-1)*lift;
   for(const [i,link] of tail.entries()){link.rotation.x=i?.16:-1.1;link.rotation.z=(i?.072:.32)*sin(t*3.25-i*.45);}
   shade.material.opacity=.36-lift*.55;sheaf.visible=bring;
  },dispose(){scene.remove(root);shade.geometry.dispose();shade.material.dispose();mat.dispose();gs.forEach(g=>g.dispose())}}
 }
 function yard(host,api,s,renderer){
  const root=document.createElement('div');root.className='brick-yard';host.append(root);
  const events=new AbortController(),on=(node,type,fn)=>node.addEventListener(type,fn,{signal:events.signal});
  const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function element(cls,parent=root,type='div'){
   const o=document.createElement(type);o.className=cls;if(type==='button')o.type=type;parent.append(o);return o
  }
  const canvas=renderer.domElement;canvas.className='yard-view';root.append(canvas);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(57,1,.05,155);
  const sun=new T.DirectionalLight(0xffe3ba,.91),hemi=new T.HemisphereLight(0xfffaff,0xffcf88,.77),rim=new T.DirectionalLight(0xffefcf,.26);
  sun.position.set(-8,13,6);rim.position.set(1,5,-9);scene.add(sun,hemi,rim);
  scene.background=new T.Color(0x45bafa);scene.fog=new T.FogExp2(0xb7e5f6,.024);
  const sky=window.BOSummer.sky(scene,cam,3);
  const land=window.BOYardLand(T,scene,cam,sky),tools=window.BOYardTools(T,scene),hero=window.BOYardHero(T,scene,s.kid??0);
  const day=window.BOYardSun(T,scene,sky,sun,hemi,rim,rm),sounds=window.BOYardFoley();
  const people=window.BOYardLife(T,scene),hut=window.BOYardBuild(T,scene);
  on(root,'pointerdown',sounds.unlock);on(root,'keydown',sounds.unlock);
  const body=hero.root;
  // Track just the explorer with a small shadow map, independent of the village shaders.
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  sun.castShadow=true;sun.shadow.mapSize.set(512,512);
  Object.assign(sun.shadow.camera,{left:-1.7,right:1.7,top:1.7,bottom:-1.7,near:13,far:20});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0008;sun.shadow.normalBias=.012;
  scene.add(sun.target);
  const shade=new T.Mesh(new T.PlaneGeometry(4.2,4.2),new T.ShadowMaterial({opacity:.34,color:0x382449,depthWrite:false}));
  shade.rotation.x=-PI*.5;shade.receiveShadow=true;shade.renderOrder=-3;scene.add(shade);
  let stage=api.stage(),w=1,h=1,prevTime=0,notice=0,ship=0,showCart=false,focus=0,footTimer=0;
  let mode='idle',life=0,duration=0,carry=-1,travel=-1,active=-1,goal=null,route=[],face=0;
  const lv=()=>levels[s.round-1], count=k=>bits(s.got[k]), need=k=>lv()[k]-count(k);
  const next=()=>s.orderMold.find(i=>!(s.done&(1<<i)));
  const allowed=k=>!s.order||Number([...s.order].find(j=>need(+j)>0))===k;
  function reset(){
   Object.assign(s,{v:1,catSent:false,round:stage,phase:0,knead:0,done:0,got:[0,0,0],clean:true,seed:floor(Math.random()*999999),gilt:false});
   const [,,,n,,pattern,dir]=lv();
   s.order=pattern==='mix'?shuffle(3).join(''):pattern;
   s.orderMold=dir==='zigzag'?[0,3,1,2]:dir==='shuffle'?shuffle(n):seq(n).map(i=>dir==='reverse'?n-1-i:i);
  }
  if(s.v!==1||!lv()||!Array.isArray(s.got)||s.got.length!==3||!Array.isArray(s.orderMold)||s.orderMold.length!==lv()[3]){
   Object.assign(s,{batches:0,chain:0,best:0});reset()
  }
  s.batches=s.batches||0;s.chain=s.chain||0;s.best=s.best||0;s.done|=0;s.knead=s.knead||0;
  // Prior versions save per-ingredient bit masks. Restore the player's position independently.
  const old=s.yard;
  const restored=Number.isFinite(old?.x)&&Number.isFinite(old?.z);
  body.position.set(restored?clamp(old.x,-5.45,5.45):0,0,restored?clamp(old.z,-5.45,4.75):4.6);
  if(restored){face=Number.isFinite(old.yaw)?old.yaw:0;carry=Number.isInteger(old.carry)?clamp(old.carry,-1,2):-1}
  let welcome=!restored&&api.time()<.5;
  if(welcome)face=PI+.19;
  const pos=body.position;
  const persist=()=>{s.yard={x:pos.x,z:pos.z,yaw:face,carry}};
  const sitePos=k=>({x:sites[k][0],z:sites[k][1]+(k===3||k===4?.83:1.02)});
  const distance=(k)=>{const p=sitePos(k);return hypot(pos.x-p.x,pos.z-p.z)};
  const eligible=k=>s.phase===0?k<3&&need(k)>0&&allowed(k):s.phase===1?k===3:k===4;
  function work(){
   if(s.phase!==0)return s.phase+2;
   if(travel>=0&&eligible(travel))return travel;
   if(active>=0&&eligible(active)&&distance(active)<.6)return active;
   return [0,1,2].find(eligible)??3;
  }
  const guide=element('yard-guide'),progress=element('yard-count'),msg=element('yard-toast');
  msg.hidden=true;msg.setAttribute('role','status');
  const buttons=names.map((name,i)=>{
   const b=element('yard-mark',root,'button');
   if(i<3)b.dataset.mat=i;
   b.setAttribute('aria-label',name+' 찾아가기');
   b.innerHTML=glyph(i)+'<span></span>';
   on(b,'click',e=>{if(!e.detail||swallowTap!==i||api.time()>tapUntil)select(i);swallowTap=-1});return b;
  });
  const pointText=(b,txt)=>{if(b.textContent!==txt)b.textContent=txt};
  const action=element('yard-do',root,'button');
  action.innerHTML='<span></span><strong></strong>';
  const meter=element('yard-meter'),needle=element('yard-tick',meter);
  const molds=element('yard-forms');
  const forms=seq(5).map(i=>{let b=element('yard-seal',molds,'button');b.dataset.form=i;
   on(b,'click',()=>stamp(i));return b});
  const stick=element('yard-stick');stick.setAttribute('aria-hidden','true');const nub=element('yard-nub',stick);
  function say(text,ms=.81){msg.textContent=text;msg.hidden=false;notice=ms}
  const milestones=[12,36,72,120,180],titles=['터 닦기','기초 완성','벽 쌓기','문과 창문','지붕 올리기','창고 완성'];
  const tour=element('yard-hut',root,'button'),placard=element('yard-placard');
  const wing=window.BOYardWing(T,scene,cam),catcher=element('yard-wing',root,'button'),power=element('yard-power');
  catcher.setAttribute('aria-label','황금 나비 잡기 · 재료 한 번에 모으기');
  catcher.innerHTML='<span>나비 잡기</span>';catcher.hidden=true;power.hidden=true;
  const powered=()=>s.butterflyUntil>api.time()&&s.butterflyUntil<=api.time()+18.1;
  function catchWing(){
   if(!ready()||catcher.hidden||view||s.phase!==0)return;
   s.butterfly=Math.floor(api.time()/48);s.butterflyUntil=api.time()+18;
   catcher.hidden=true;api.fx('win');puff(0,25,pos.x,1.66,pos.z);
   if(h>360)say('18초 동안 한 번에 모아요!',1.47);refresh()
  }
  on(catcher,'click',catchWing);
  let occupied=[],wingSide=1;
  function flutter(t){
   const magic=powered(),cycle=floor(t/48),clock=t-cycle*48;
   const visible=clock>3.35&&clock<29&&s.butterfly!==cycle&&!s.phase&&!view&&!showCart&&!magic&&(msg.hidden||h>360);
   if(catcher.hidden===visible)catcher.hidden=!visible;
   if(power.hidden===magic)power.hidden=!magic;
   if(magic)pointText(power,'한 번에! '+Math.ceil(s.butterflyUntil-t)+'초');
   if(!visible){wing.update(t,0,0,.1,false);return}
   const size=clamp(w*.156,50,71);
   const dx=rm?.243:.248+.083*sin(t*.83-.86);
   const y=rm?.535:.538+min(.052,27/h)*cos(t*1.41);
   let py=clamp(h*y,Math.min(135,h*.39),h-107),x=.5+dx*wingSide;
   const fits=(x,y)=>!(h>360&&w*x>w-164&&y<144)&&!(w*x<150&&y>h-(h>300?156:122))&&!(w*x>w-208&&y>h-(h>300?151:120))&&!occupied.some(b=>abs(w*x-b.x)<b.half+size*.5+8&&abs(y-b.y)<size*.5+43);
   if(!fits(x,py)){
    const lo=min(88,h*.34),hi=h-124;
    let ok=false;
    seek:for(const side of [wingSide,-wingSide])for(const row of [py,py+59,py-60,hi,lo])for(const off of [dx,.35,.23]){
     const xx=.5+off*side;
     if(row>=lo&&row<=hi&&fits(xx,row)&&(!(!msg.hidden&&row<h*.34))){
      x=xx;py=row;wingSide=side;ok=true;break seek
     }
    }
    if(!ok){catcher.hidden=true;wing.update(t,0,0,.1,false);return}
   }
   catcher.style.setProperty('--butterfly',size+'px');
   catcher.style.transform='translate3d('+Math.round(w*x-size*.5)+'px,'+Math.round(py-size*.5)+'px,0)';
   wing.update(t,x,py/h,size/w,true);
  }
  let view=0,viewTime=0,delayed=0,pan=0,panTo=0,zoom=0,zoomTo=0,drag=null,returnIn=0;
  const tier=()=>milestones.filter(i=>api.score()>=i).length;
  const badge='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 11 12 3l10 8M5 10v11h14V10M9 21v-7h6v7M4 5h3v2"/></svg>';
  function updateTour(){
   const i=tier(),num=api.score(),end=milestones[i]||180,start=milestones[i-1]||0;
   tour.innerHTML=badge+'<span>창고 '+(i===5?'완성':num+'/'+end)+'</span>';
   tour.setAttribute('aria-label','창고 보기 · '+titles[i]);
   tour.style.setProperty('--progress',i===5?'100%':(num-start)*100/(end-start)+'%');
   placard.innerHTML='<small>마을 창고  ·  '+i+'/5</small><strong>'+titles[i]+'</strong><span>'+(i===5?'모두 힘을 모아 완성했어!':(end-num)+'장 더 만들면 '+titles[i+1])+'</span>';
  }
  function displayHut(seconds=0){
   view=seconds;viewTime=0;initialized=false;showCart=false;delayed=0;notice=0;msg.hidden=true;
   root.classList.toggle('seeing-hut',view>0);
   if(view){pan=panTo=zoom=zoomTo=0;actionHold=null;tour.innerHTML='↩  돌아가기';tour.setAttribute('aria-label','마당으로 돌아가기');api.hint('화면을 누르면 바로 마당으로 돌아가요')}
   else refresh()
  }
  on(tour,'click',()=>{if(ready()){stop();displayHut(view?0:6)}});
  let actionHold=null,heldClick=false;
  const beat=()=>.5+.488*sin((api.time()-(s.mixStart||0))*(2.34+stage*.09)-PI/2);
  const arrived=k=>distance(k)<.23&&travel<0;
  function refresh(){
   trip.updateButton();
   const k=work(),near=arrived(k),mix=s.phase===1,stamping=s.phase===2&&near;
   const a=lv();
   if(!view)updateTour();
   pointText(guide,stage+'단계  ·  '+(s.phase===0?'재료 '+(count(0)+count(1)+count(2))+'/'+(a[0]+a[1]+a[2]):mix?'반죽 '+floor(s.knead)+'/'+a[4]:'벽돌 '+bits(s.done)+'/'+a[3]));
   progress.innerHTML=glyph(5)+'<span>'+api.score()%12+' / 12</span>';
   progress.setAttribute('aria-label','수레 '+api.score()%12+'장, 출발 '+floor(api.score()/12)+'번');
   for(let i=0;i<5;i++){
    const b=buttons[i];b.hidden=!eligible(i)||(i===k&&near);
    b.classList.toggle('yard-dest',i===k);
    if(!b.hidden)pointText(b.lastChild,names[i]+(i<3?' '+count(i)+'/'+a[i]:''));
   }
   action.hidden=stamping;
   action.classList.toggle('hv-mix',mix&&near);
   action.classList.toggle('yard-walking',travel>=0);
   action.firstChild.innerHTML=glyph(k);
   pointText(action.lastChild,travel>=0?names[k]+' 가는 중':near?verb[k]+(k<3?' '+count(k)+'/'+a[k]:''):names[k]+'로');
   if(k===0&&!near&&travel<0)pointText(action.lastChild,'그루터기 찾기');
   if(k===1&&!near&&travel<0)pointText(action.lastChild,'흙 찾기');
   if(k===2&&!near&&travel<0)pointText(action.lastChild,'물가로');
   if(k===3&&!near&&travel<0)pointText(action.lastChild,'반죽하러 가기');
   if(k===4&&!near&&travel<0)pointText(action.lastChild,'틀로 가기');
   action.setAttribute('aria-label',action.lastChild.textContent);
   meter.hidden=!(mix&&near&&s.batches>0);
   molds.hidden=!stamping;
   for(const [i,b] of forms.entries()){
    b.hidden=i>=a[3];b.disabled=!!(s.done&1<<i);b.classList.toggle('yard-now',i===next());
    if(!b.hidden){const id=s.orderMold.indexOf(i)+1;b.textContent=b.disabled?'✓':String(id);b.setAttribute('aria-label',id+'번 틀 누르기')}
   }
   api.hint(stamping?'빛나는 번호를 차례로 눌러 벽돌을 찍어요':mix&&near?(s.batches?'금빛 칸에 맞춰 마지막 반죽을 저어요!':'젓기를 누르거나 화면을 빙빙 문질러요'):near&&k<3?'길게 누르면 '+names[k]+(k===0?'를':'을')+' 한 번에 모아요':s.phase===0?'재료 이름 세 개를 손으로 쭉 이으면 한 번에 모아요!':mix?'반죽터로 가서 재료를 섞어요':'나무 틀로 가서 벽돌을 찍어요');
  }
  const sparkGeo=new T.OctahedronGeometry(1,0),gold=new T.MeshBasicMaterial({color:0xffe372}),drop=new T.MeshBasicMaterial({color:0x8deaff}),clay=new T.MeshBasicMaterial({color:0xd27d39});
  const sparks=seq(40).map(i=>{const o=new T.Mesh(sparkGeo,gold);scene.add(o);o.visible=false;return {o,v:new T.Vector3(),life:0}});
  let si=0;
  function puff(k,num,x,y,z){
   if(rm)return;
   for(let i=0;i<num;i++){
    const q=sparks[si++%sparks.length],a=i*2.4+prevTime,u=.42+Math.random()*.64;
    q.o.visible=true;q.o.material=k===2?drop:k===1?clay:gold;q.o.position.set(x,y,z);
    q.v.set(u*sin(a),1+Math.random()*.85,u*cos(a));q.life=.42+Math.random()*.18;
   }
  }
  function pose(kind,time){mode=kind;life=duration=time}
  function collect(k){
   if(!eligible(k)||api.time()>=600)return;
   sounds.play(k);
   if(k<3){
    if(powered())s.got[k]=(1<<lv()[k])-1;
    else s.got[k]|=1<<seq(lv()[k]).find(i=>!(s.got[k]&(1<<i)));
    if(Number.isInteger(s.boundCredit)&&s.boundCredit===s.batches&&need(k)>0){
     s.got[k]|=1<<seq(lv()[k]).find(i=>!(s.got[k]&(1<<i)));s.boundCredit=-1;
     puff(0,12,pos.x,1,pos.z);say('두 줌을 모았어!',1)
    }
    pose('take',.61);carry=k;api.fx('good');
    puff(k,13,pos.x,.53,pos.z-.65);
    if(!need(k)){say(names[k]+' 완료');}
    if(!need(0)&&!need(1)&&!need(2)){s.phase=1;s.mixStart=api.time();say('재료를 다 모았어! 반죽터로 가자',1.45)}
   }else if(k===3){
    carry=-1;pose('mix',.48);puff(1,9,pos.x,.65,pos.z-.62);
    s.knead=min(lv()[4],s.knead+1);api.fx('good');
    if(s.knead>=lv()[4]){
     s.gilt=s.batches>0&&abs(beat()-.5)<=.19;s.phase=2;
     say(s.gilt?'황금 반죽! 이번 판 +2장':'반죽 완성! 나무 틀로 가자',1.35);
    }
   }
   persist();refresh()
  }
  function stamp(i){
   if(!ready()||s.phase!==2||!arrived(4)||(s.done&(1<<i))||i>=lv()[3])return;
   const before=api.score(),was=tier();carry=-1;sounds.play(4);
   if(next()!==i){s.clean=false;s.chain=0}
   s.done|=1<<i;
   pose('press',.47);puff(1,12,pos.x,.64,pos.z-.64);
   if(next()===undefined){
    const bonus=(s.clean?(s.chain>=5?3:s.chain>=2?2:1):0)+(s.gilt?2:0);
    api.add(1+bonus);api.fx('win');s.batches++;if(s.clean)s.chain++;
    s.best=max(s.best,s.chain);say(lv()[3]+'장 완성!'+(bonus?'  보너스 +'+bonus+'장':''),1.48);
    puff(0,26,pos.x,1.38,pos.z);reset();pose('cheer',.87);
   }else{api.add(1);api.fx('good')}
   if(floor(api.score()/12)>floor(before/12)){ship=2.8;sounds.play(5);showCart=!rm&&before<12&&!s.phase;say('수레 가득 12장! 출발!',1.7)}
   if(tier()>was){
    const id=tier();
    if(!s.phase&&!rm)delayed=showCart?1.28:.83;
    else say('창고 '+titles[id]+'!',1.4);
   }
   persist();refresh()
  }
  // One path through open ground. Keep the player clear of vats, molds and the wagon.
  const obstacles=sites.map(([x,z],k)=>({x,z,r:[.78,.74,.75,.73,.73,1.12][k]}));
  function clampStep(p){
   p.x=clamp(p.x,-5.45,5.45);p.z=clamp(p.z,-5.45,4.75);
   for(const a of obstacles){
    const dx=p.x-a.x,dz=p.z-a.z,d=hypot(dx,dz);
    if(d<a.r){p.x=a.x+dx*a.r/(d||1);p.z=a.z+(d?dz/d:1)*a.r}
   }
   p.x=min(p.x,land.shore(p.z)-.22);
   return p
  }
  function blocked(p,b){
   for(const a of obstacles){
    const x=b.x-p.x,z=b.z-p.z,t=clamp(((a.x-p.x)*x+(a.z-p.z)*z)/(x*x+z*z||1),0,1);
    if(hypot(p.x+x*t-a.x,p.z+z*t-a.z)<a.r-.008)return true;
   }return false
  }
  function pathway(end){
   if(!blocked(pos,end))return [end];
   const nodes=[{x:pos.x,z:pos.z},end];
   for(const a of obstacles)for(let i=0;i<8;i++){
    const x=a.x+(a.r+.14)*cos(tau*i/8),z=a.z+(a.r+.14)*sin(tau*i/8);
    if(abs(x)<5.45&&z>=-5.45&&z<=4.75&&x<land.shore(z)-.22)nodes.push({x,z})
   }
   const cost=nodes.map(()=>Infinity),prev=[],used=new Set();cost[0]=0;
   for(let l=0;l<nodes.length;l++){
    let k=-1;for(let j=0;j<nodes.length;j++)if(!used.has(j)&&isFinite(cost[j])&&(k<0||cost[j]<cost[k]))k=j;
    if(k===1||k<0)break;used.add(k);
    const p=nodes[k];
    for(let j=1;j<nodes.length;j++){
     if(used.has(j))continue;
     const v=nodes[j],d=cost[k]+hypot(v.x-p.x,v.z-p.z);
     if(d<cost[j]&&!blocked(p,v)){cost[j]=d;prev[j]=k}
    }
   }
   const out=[end];for(let k=prev[1];k>0;k=prev[k])out.unshift(nodes[k]);return out;
  }
  const ready=()=>!trip.active&&!host.inert&&api.time()<600;
  function stop(){travel=-1;goal=null;route=[];}
  // Let a child draw the order of errands with one stroke. Use the village
  // path finder and regular pickup at each stop, with manual steering always winning.
  let ink=null,swallowTap=-1,tapUntil=-1;
  const skyTrail=document.createElementNS('http://www.w3.org/2000/svg','svg');
  skyTrail.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;overflow:visible';
  skyTrail.innerHTML='<polyline fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="#07394f" stroke-width="10"/><polyline fill="none" stroke="#ffdf59" stroke-width="6" stroke-linecap="round" stroke-dasharray="3 12"/>';
  root.append(skyTrail);
  function endInk(){
   ink=null;for(const b of buttons)b.classList.remove('yard-linked');
   for(const p of skyTrail.children)p.removeAttribute('points')
  }
  function inkMove(e){
   if(!ink||e.pointerId!==ink.id||!ready())return;
   const a=ink,dx=e.clientX-a.x,dy=e.clientY-a.y;
   if(!a.moved&&hypot(dx,dy)<10)return;
   a.moved=true;
   const rect=root.getBoundingClientRect();
   const points=[];
   for(let i=0;i<3;i++){
    const b=buttons[i];if(!eligible(i)||b.hidden)continue;
    const r=b.getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*.5;
    if(!a.list.includes(i)&&abs(e.clientX-x)<r.width*.5+4&&abs(e.clientY-y)<r.height*.5+9){
     a.list.push(i);sounds.play(i);api.hint(a.list.map(j=>names[j]).join(' → ')+'  ·  손을 떼면 출발!')
    }
    const slot=a.list.indexOf(i);
    if(slot>=0){
     b.classList.add('yard-linked');points[slot]=[x-rect.left,y-rect.top].join(',')
    }
   }
   points.push([e.clientX-rect.left,e.clientY-rect.top].join(','));
   for(const p of skyTrail.children)p.setAttribute('points',points.join(' '))
  }
  function cancelRun(){delete s.relay}
  for(let i=0;i<3;i++){
   const b=buttons[i];b.style.touchAction='none';
   on(b,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!ready())return;
    swallowTap=-1;
    if(goal||view||s.phase||s.order||!eligible(i))return;
    ink={id:e.pointerId,list:[i],x:e.clientX,y:e.clientY,moved:false};b.setPointerCapture(e.pointerId)
   });
   on(b,'pointermove',inkMove);
   on(b,'pointerup',e=>{
    if(!ink||e.pointerId!==ink.id)return;
    inkMove(e);const plan=ink.list;endInk();
    if(plan.length<2||!ready()||goal||view||s.phase||s.order)return;
    swallowTap=i;tapUntil=api.time()+.6;
    s.relay={list:plan,seed:s.seed,index:0,wait:0};
    walkTo(sitePos(i),i);say(plan.map(j=>names[j]).join(' → '),1.16);
   });
   for(const q of ['lostpointercapture','pointercancel'])on(b,q,endInk)
  }
  const arrowShape=new T.BufferGeometry();
  arrowShape.setAttribute('position',new T.Float32BufferAttribute([-.21,0,.12,0,0,-.13,0,0,.01,0,0,.01,0,0,-.13,.21,0,.12],3));
  const arrowPaint=new T.MeshBasicMaterial({color:0xffdf69,side:T.DoubleSide});
  const tracks=seq(15).map(()=>{const m=new T.Mesh(arrowShape,arrowPaint);scene.add(m);m.visible=false;return m});
  function trailRun(dt,t){
   const a=s.relay;
   for(const m of tracks)m.visible=false;
   if(!a)return;
   if(!Array.isArray(a.list)||a.list.length>3||a.seed!==s.seed||s.phase||view||s.order||joy!==-1||keys.size){cancelRun();return}
   const k=a.list[a.index];
   if(![0,1,2].includes(k)||!eligible(k)||goal&&travel!==k){cancelRun();return}
   if(!goal){if((a.wait-=dt)>0)return;walkTo(sitePos(k),k)}
   let p=pos,total=.25+(rm?0:t*1.9%.48),idx=0;
   for(const q of [goal,...route]){
    const x=q.x-p.x,z=q.z-p.z,length=hypot(x,z);
    while(total<length&&idx<tracks.length){
     const m=tracks[idx++];m.visible=true;
     m.position.set(p.x+x*total/length,.058+(rm?0:.025*sin(total*4-t*7)),p.z+z*total/length);
     m.rotation.y=atan2(-x,-z);m.scale.setScalar(1.08+.14*(rm?0:sin(idx*.8-t*7)));
     total+=.48
    }
    p=q;total-=length
   }
  }
  function arrive(k){
   stop();active=k;if(k>=0){face=0;
    if(k<3){
     const a=s.relay,relayed=a&&k===a.list[a.index]&&eligible(k)&&s.seed===a.seed;
     collect(k);
     if(relayed){
      a.index++;a.wait=.29;hop.boost=.94;api.fx('good');puff(0,12,pos.x,1.35,pos.z);
      if(a.index===a.list.length){
       cancelRun();s.relayRuns=(s.relayRuns||0)+1;
       if(a.list.length===3&&s.phase===0){
        const pick=a.list.find(j=>need(j)>0);
        if(pick!==undefined)collect(pick)
       }
       if(!s.phase)say(a.list.length===3?'세 곳 한 바퀴! 한 줌 더':'두 곳 한 바퀴!',1.2)
      }else if(!s.phase)say('다음은 '+names[a.list[a.index]]+'!',.68)
     }
    }
    else {carry=-1;api.fx('good');refresh()}
   }else refresh()
  }
  function walkTo(p,k=-1){
   welcome=false;delayed=0;panTo=zoomTo=0;stop();life=0;active=-1;mode='run';travel=k;route=pathway(clampStep(p));goal=route.shift();
   refresh()
  }
  function select(k){
   if(ready()&&s.relay&&k!==travel)cancelRun();
   if(!ready())return;
   if(view)displayHut();
   delayed=0;
   if(!eligible(k)||k===travel)return;
   if(arrived(k)){
    stop();active=k;face=0;
    if(k<4)collect(k);else stamp(next());
   }else walkTo(sitePos(k),k);
  }
  // A running vault keeps the ground collision path. Its timed second press
  // earns one extra handful on the next eligible pickup, never a free brick.
  const bound=element('yard-bound',root,'button');
  const hop={age:-1,start:-1,land:0,boost:0,air:0,spin:0};
  let drive=0;
  const vaultSpan=.96;
  function boundLabel(label){
   if(bound.textContent!==label)bound.textContent=label
  }
  boundLabel('도약 ↑');
  function vault(){
   if(!ready()||view||showCart||s.phase===2&&arrived(4))return;
   if(hop.age>=0){
    if(hop.start<0&&hop.age>=.105&&hop.age<=.58){
     hop.start=hop.age;api.fx('good');boundLabel('회전!');
     puff(0,10,pos.x,.8,pos.z)
    }
    return
   }
   if(hop.land>.06)return;
   welcome=false;hop.age=0;hop.start=-1;life=0;delayed=0;
   if(!goal&&joy===-1&&!keys.size){
    const k=work();if(eligible(k))walkTo(sitePos(k),k)
   }
   boundLabel('한 번 더');puff(1,7,pos.x,.09,pos.z);sounds.play('step');
  }
  on(bound,'click',vault);
  function flight(dt){
   hop.boost=max(0,hop.boost-dt);hop.land=max(0,hop.land-dt);
   if(hop.age>=0){
    hop.age+=dt;
    if(hop.age>=vaultSpan){
     const perfect=hop.start>=0;
     hop.age=-1;hop.land=.24;hop.boost=perfect?2.1:.34;
     if(perfect){
      s.boundCount=(s.boundCount||0)+1;
      if(s.phase===0)s.boundCredit=s.batches;
      say(s.phase===0?'회전 착지! 한 줌 더':'회전 착지! 가속',1.12);api.fx('good')
     }
     puff(1,perfect?19:8,pos.x,.04,pos.z);sounds.play('step')
    }
   }
   const u=clamp(hop.age/vaultSpan,0,1);
   hop.air=4*u*(1-u);
   hop.spin=hop.start>=0?clamp((hop.age-hop.start)/(vaultSpan-hop.start),0,1):0;
   bound.hidden=showCart||s.phase===2&&arrived(4);
   bound.classList.toggle('ready',hop.age>=.105&&hop.age<=.58&&hop.start<0);
   if(hop.age<0)boundLabel(hop.boost>.4?'가속 ↑':'도약 ↑');
   else if(hop.age>.58&&hop.start<0)boundLabel('착지 ↓')
  }
  // A short tap still takes one. Holding never auto-selects the next task or material.
  on(action,'pointerdown',e=>{
   heldClick=false;if(!ready()||!e.isPrimary||e.button!==0)return;
   const k=work();if(k>2)return;
   action.setPointerCapture(e.pointerId);actionHold={k,left:.29,id:e.pointerId};
  });
  function endHold(){actionHold=null;action.classList.remove('yard-holding')}
  on(action,'pointercancel',endHold);on(action,'lostpointercapture',endHold);
  on(action,'click',e=>{if(!heldClick||!e.detail)select(work());heldClick=false});
  function repeatGather(dt){
   if(!actionHold||!ready())return;
   const q=actionHold;
   if(!eligible(q.k)||work()!==q.k){endHold();return}
   if((q.left-=dt)>0)return;
   heldClick=true;
   if(travel<0){
    heldClick=true;action.classList.add('yard-holding');
    select(q.k);q.left=.46;
   }else q.left=.37
  }
  const keys=new Set(),moveKeys=['a','w','d','s','arrowleft','arrowup','arrowright','arrowdown'];
  on(window,'keydown',e=>{
   if(!ready()||e.target.closest?.('.ex-stop')||e.altKey||e.metaKey||e.ctrlKey)return;
   const k=e.key.toLowerCase();
   if(view&&(moveKeys.includes(k)||k==='escape'||k===' '||k==='enter')){displayHut();e.preventDefault();return}
   if(moveKeys.includes(k)){e.preventDefault();keys.add(k);return}
   if(e.repeat||e.target.closest?.('.ex-strip'))return;
   if(k==='f'){e.preventDefault();vault();return}
   if(k===' '||k==='enter'){if(e.target.tagName==='BUTTON')return;e.preventDefault();select(work())}
   if(/^[1-5]$/.test(k)){
    if(s.phase===2&&arrived(4)){const id=s.orderMold[+k-1];if(id!==undefined)stamp(id)}
    else if(+k<=3)select(+k-1)
   }
  });
  on(window,'keyup',e=>keys.delete(e.key.toLowerCase()));
  const axis={x:0,z:0};let joy=-1,hand=null;
  function resetInput(){endInk();keys.clear();endHold();drag=null;joy=-1;axis.x=axis.z=0;hand=null;nub.style.transform=''}
  on(window,'blur',resetInput);on(document,'visibilitychange',resetInput);
  const watchPause=new MutationObserver(()=>{if(host.inert)resetInput()});watchPause.observe(host,{attributes:true,attributeFilter:['inert']});
  function steer(e){
   if(e.pointerId!==joy||!ready())return;
   const b=stick.getBoundingClientRect(),x=(e.clientX-b.x-b.width/2)/(b.width*.33),z=(e.clientY-b.y-b.height/2)/(b.width*.33),d=max(1,hypot(x,z));
   axis.x=x/d;axis.z=z/d;nub.style.transform='translate('+axis.x*58+'%,'+axis.z*58+'%)'
  }
  on(stick,'pointerdown',e=>{if(!ready())return;e.preventDefault();joy=e.pointerId;stick.setPointerCapture(joy);steer(e)});
  on(stick,'pointermove',steer);
  on(stick,'lostpointercapture',resetInput);
  const ray=new T.Raycaster(),floorPlane=new T.Plane(new T.Vector3(0,1,0),0);
  on(canvas,'pointerdown',e=>{
   if(!ready()||!e.isPrimary||e.button!==0)return;
   const b=canvas.getBoundingClientRect(),x=e.clientX-b.x,y=e.clientY-b.y;
   if(view){displayHut();return}
   if(s.phase===1&&arrived(3)){
    canvas.setPointerCapture(e.pointerId);hand={x,y,dist:0};collect(3);return;
   }
   if(s.phase===2&&arrived(4)){stamp(next());return}
   cancelRun();drag={id:e.pointerId,x,y,start:pan,height:zoom,moved:false};canvas.setPointerCapture(e.pointerId);
  });
  on(canvas,'pointerup',e=>{
   if(!drag||e.pointerId!==drag.id||!ready())return;
   const {x,y,moved}=drag;drag=null;
   if(moved){returnIn=1.85;return}
   ray.setFromCamera({x:x/w*2-1,y:1-y/h*2},cam);
   if(available()&&ray.intersectObject(cat.root,true).length){summon();return}
   const v=ray.ray.intersectPlane(floorPlane,new T.Vector3());
   if(!v)return;
   for(let k=0;k<5;k++)if(eligible(k)&&hypot(v.x-sites[k][0],v.z-sites[k][1])<1.32){select(k);return}
   walkTo({x:v.x,z:v.z})
  });
  on(canvas,'pointermove',e=>{
   if(drag&&drag.id===e.pointerId&&ready()){
    const rect=canvas.getBoundingClientRect(),dx=e.clientX-rect.x-drag.x,dy=e.clientY-rect.y-drag.y;
    if(drag.moved||hypot(dx,dy)>8){
     drag.moved=true;panTo=clamp(drag.start-dx*3.4/w,-1.23,1.23);zoomTo=clamp(drag.height+dy*3.2/h,-.75,1.5)
    }
    return;
   }
   if(!hand||!ready()||s.phase!==1||!arrived(3)||!canvas.hasPointerCapture(e.pointerId))return;
   const b=canvas.getBoundingClientRect(),x=e.clientX-b.x,y=e.clientY-b.y;
   hand.dist+=hypot(hand.x-x,hand.y-y);hand.x=x;hand.y=y;
   if(hand.dist>max(59,min(w,h)*.22)){hand.dist=0;collect(3)}
  });
  on(canvas,'lostpointercapture',()=>{hand=null;drag=null});
  const aim=new T.Vector3(),desired=new T.Vector3(),target=new T.Vector3(),lens=new T.Vector3(),tagPos=new T.Vector3();
  let initialized=false,walkSpeed=0,prevNear=-1,pivot=1,portrait=welcome?1:0;
  function aimCamera(dt,t){
   const a=cam.aspect,narrow=clamp((1-a)*1.97,0,1),wide=clamp((a-1)*.7,0,1);
   const task=(active===3||active===4)&&distance(active)<.35||s.phase===1&&arrived(3)||s.phase===2&&arrived(4);
   const side=!!task&&life>0&&mode==='cheer'||!!task&&s.phase>0;
   const want=side?1:0;
   if(side)pivot=pos.x>2?-1:1;
   portrait+=((welcome?1:0)-portrait)*(rm?1:1-Math.exp(-dt*4.5));
   const ease=1-Math.exp(-dt*6);
   focus+=((want-focus)*(rm?1:ease));
   const intro=rm||restored?0:1-clamp((t-.15)/2.64,0,1);
   const sweep=intro*intro*(3-2*intro);
   let fov=56+narrow*12-wide*5+(rm?0:walkSpeed*2.35+hop.air*4.1+min(1,hop.boost)*2);
   cam.fov=fov;cam.updateProjectionMatrix();
   const d=4.05+narrow*.18+wide*.4,look=clamp(pos.x*.93,-5,5);
   desired.set(look+(.49+.5*sweep)*portrait,2.17-(.39+.24*sweep)*portrait+(rm?0:.024*sin(t*11)*walkSpeed),pos.z+d-(.68+.21*narrow+.74*sweep)*portrait);
   target.set(pos.x+(.23-.09*sweep)*portrait,.93+narrow*.04+.055*sweep*portrait,pos.z-3.1+1.44*portrait);
   if(!rm){desired.x+=sin(t*.49)*.062+hop.air*.32;target.y+=hop.air*.45;desired.y+=hop.air*.16;target.x+=sin(t*.52)*.083}
   if(focus>.002){
    const arc=focus*(2.04+.07*narrow),radius=d+(2.64+narrow*.68-d)*focus;
    desired.x+=(pos.x-desired.x)*focus+pivot*radius*sin(arc);
    desired.y+=(1.71+narrow*.27-desired.y)*focus;desired.z=pos.z+radius*cos(arc);
    lens.set(pos.x,.86,pos.z-.45);target.lerp(lens,focus)
   }
   if(!drag&&(returnIn-=dt)<=0){panTo=zoomTo=0}
   pan+=(panTo-pan)*(rm?1:1-Math.exp(-dt*8));zoom+=(zoomTo-zoom)*(rm?1:1-Math.exp(-dt*8));
   if(abs(pan)+abs(zoom)>.001&&!side&&!showCart){
    const dis=desired.z-pos.z;
    desired.x=clamp(desired.x+dis*sin(pan),-6.01,7.2);
    desired.z=pos.z+dis*cos(pan);
    desired.y+=zoom;target.lerp(lens.set(pos.x,1.01,pos.z-.36),min(1,abs(pan)*2.4+abs(zoom)*.36))
   }
   if(view){
    const sweep=rm?0:sin(viewTime*.79-.65);
    const far=clamp(3.66/cam.aspect,5.21,10.77);
    cam.fov=cam.aspect>1?55:66;cam.updateProjectionMatrix();
    desired.set(1.76+sweep*1.41,2.44+.36*sweep,-7.8+far);
    target.set(.15,1.24,-7.8);
   }
   if(showCart){
    if(ship<=1.62||goal||walkSpeed>.095){showCart=false;initialized=false}
    else{
     const u=clamp((2.8-ship)/1.288,0,1),x=-3.3-5.87*u*u*(3-2*u);
     desired.set(-5.67-.76*u,1.34+.48*wide+.36*u,5.07+wide*.45-(.95+wide*.45)*u);
     target.set(max(-9.18,x-.2),.64,1.94);
     initialized=false;
    }
   }
   if(!initialized||rm){cam.position.copy(desired);aim.copy(target);initialized=true}
   else{cam.position.lerp(desired,1-Math.exp(-dt*7.8));aim.lerp(target,1-Math.exp(-dt*10))}
   cam.lookAt(aim);cam.updateMatrixWorld();
   sky.fraction=.36+focus*.04;sky.update(t);
  }
  function layout(){
   w=max(1,root.clientWidth);h=max(1,root.clientHeight);
   renderer.setPixelRatio(min(devicePixelRatio||1,2,Math.sqrt(1970000/(w*h))));
   renderer.setSize(w,h,false);cam.aspect=w/h;initialized=false;
  }
  const ro=new ResizeObserver(()=>{if(w!==root.clientWidth||h!==root.clientHeight){layout();tick(0)}});ro.observe(root);
  function setMarker(b,x,y){
   b.style.left=roundPx(x)+'px';b.style.top=roundPx(y)+'px'
  }
  const roundPx=v=>Math.round(v*2)/2;
  function project(){
   const visible=[];
   for(let i=0;i<5;i++){
    const b=buttons[i];if(b.hidden)continue;
    const [x,z]=sites[i];tagPos.set(x,i===2?1.66:i===0?1.27:1.06,z).project(cam);
    const behind=tagPos.z>1;
    const half=b.offsetWidth*.5+6;
    let px=behind?w/2:(tagPos.x*.5+.5)*w;
    let py=behind?h*.64:(.5-.5*tagPos.y)*h-23;
    if(behind||py>h*.75){py=h*.65;px=(pos.x>x?w*.19:w*.81)}
    px=clamp(px,half,w-half);py=clamp(py,72,h-113);
    if(abs(px-w*.5)<half+25&&py>h*.48&&travel<0)px=clamp(px+(px<w*.5?-1:1)*(half+35),half,w-half);
    if(showCart||view){px=clamp(w*.5+(i-1)*min(w*.339,178),half,w-half);py=clamp(h*.29,75,h-105)}else if(portrait>.005){
     const row=clamp(h*.267,w<=445&&h>300?127:70,h-105);
     px+=(clamp(w*.5+(i-1)*min(w*.339,178),half,w-half)-px)*portrait;
     py+=(row-py)*portrait;
    }
    visible.push({b,i,x:px,y:py,half})
   }
   tagPos.set(pos.x,.88+hop.air,pos.z).project(cam);
   const kidX=(tagPos.x*.5+.5)*w,kidY=(.5-.5*tagPos.y)*h;
   const tight=w<=445&&h>300,placed=[],top=tight?(msg.hidden?126:172):63,bottom=max(top,h-(tight?128:106));
   for(const b of visible){
    const fit=(x,y)=>y>=top&&y<=bottom&&!(hop.age>=0&&abs(x-kidX)<b.half+48&&abs(y-kidY)<h*.16)&&!(x<119+b.half&&y>h-(h<400?151:205))&&!placed.some(e=>abs(e.x-x)<e.half+b.half&&abs(e.y-y)<52);
    const candidates=[b.x,clamp(b.x-133,b.half,w-b.half),clamp(b.x+133,b.half,w-b.half),b.half,w-b.half,w*.5];
    const rows=[clamp(b.y,top,bottom),b.y-54,b.y+54,b.y-108,b.y+108,top,bottom];
    pick:for(const x of candidates)for(const y of rows)if(fit(x,y)){b.x=x;b.y=y;break pick}
    placed.push(b);setMarker(b.b,b.x,b.y);
   }
   occupied=placed;
  }
  function walk(dt){
   let x=axis.x+Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a')),
       z=axis.z+Number(keys.has('arrowdown')||keys.has('s'))-Number(keys.has('arrowup')||keys.has('w'));
   let d=hypot(x,z),speed=0;
   drive+=((goal||d>.12?1:0)-drive)*(1-Math.exp(-dt*14));
   const rate=(s.relay?1.41:1)*(.62+.38*drive)*(1+.54*hop.air+.51*min(1,hop.boost*2));
   if(d>.12){
    if(goal){stop();refresh()}
    if(view)displayHut();delayed=0;welcome=false;life=0;active=-1;speed=min(1,d);
    x/=d;z/=d;
    const frame=clamp(focus,0,1);
    if(frame>.03){
     const forward=new T.Vector3();cam.getWorldDirection(forward);
     const angle=atan2(-forward.x,-forward.z);
     const xx=x*cos(angle)+z*sin(angle);z=-x*sin(angle)+z*cos(angle);x=xx
    }
    pos.x+=x*dt*4.28*speed*rate;pos.z+=z*dt*4.28*speed*rate;clampStep(pos)
   }else if(goal){
    x=goal.x-pos.x;z=goal.z-pos.z;d=hypot(x,z);
    if(d<max(.03,dt*4.48*rate)){
     if(!route.length&&hop.age>=0){pos.x=goal.x;pos.z=goal.z;persist();return}
     pos.x=goal.x;pos.z=goal.z;goal=route.shift()||null;
     if(!goal)arrive(travel);
    }else{
     speed=1;x/=d;z/=d;
     pos.x+=x*dt*4.48*rate;pos.z+=z*dt*4.48*rate
    }
   }
   if(speed>0){
    const yaw=atan2(-x,-z);
    face+=atan2(sin(yaw-face),cos(yaw-face))*(1-Math.exp(-dt*16));
    footTimer-=dt;
    if(footTimer<0&&hop.age<0){sounds.play('step');puff(1,3,pos.x,.03,pos.z);footTimer=.16}
   }else if(life>0)face=0;
   walkSpeed+=(speed-walkSpeed)*(1-Math.exp(-dt*12));body.rotation.y=face;
   if(travel<0){
    const k=[0,1,2,3,4].find(i=>eligible(i)&&distance(i)<.23);
    if(k!==prevNear){prevNear=k;if(k!=null){active=k;face=0} refresh()}
   }
   persist();
  }
  const cat=tabby(scene),paw=element('yard-paw',root,'button'),catPos=cat.root.position;
  const pawIcon='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><ellipse cx="4" cy="10" rx="2.2" ry="3"/><ellipse cx="20" cy="10" rx="2.2" ry="3"/><ellipse cx="9" cy="5" rx="2.3" ry="3.3"/><ellipse cx="15" cy="5" rx="2.3" ry="3.3"/><path d="M5 18Q12 3 19 18Q21 24 12 21Q3 24 5 18"/></svg>';
  paw.innerHTML=pawIcon+'<span>냥이 출동</span>';
  const pet=s.tabby||(s.tabby={missions:0,job:-1}),toPile=sitePos(0);
  catPos.set(pos.x+.76,0,pos.z-.07);
  let run=0,bounce=0;
  const working=()=>pet.job===s.batches&&pet.seed===s.seed;
  const available=()=>!view&&!showCart&&eligible(0)&&!working()&&!powered()&&!s.catSent;
  function summon(){
   if(!ready()||!available())return;
   pet.job=s.batches;pet.seed=s.seed;pet.back=false;s.catSent=true;
   bounce=.45;api.fx('good');api.hint('냥이가 그루터기를 가져와요. 다른 재료도 찾아봐요!');
  }
  on(paw,'click',summon);
  function follow(dt,t){
   paw.hidden=!!(view||showCart||powered()||!working()&&!available());
   paw.disabled=working();
   pointText(paw.lastChild,working()?(pet.back?'가져와요!':'달려가요'):'냥이 출동');
   cat.root.visible=!view&&!showCart;
   const skip=working()&&!eligible(0);
   if(skip)pet.job=-1;
   const away=working()&&!pet.back,left=pos.x>4.3?-1:1;
   const dx=(away?toPile.x:pos.x+left*(welcome?.76:.69))-catPos.x;
   const dz=(away?toPile.z:pos.z+(welcome?-.07:.36))-catPos.z;
   const gap=hypot(dx,dz),rate=min(1,dt*(working()?6.5:5.54)/max(.001,gap));
   if(gap>.035){
    catPos.x+=dx*rate;catPos.z+=dz*rate;
    catPos.y=0;
   }
   if(working()&&gap<.41){
    if(!pet.back){pet.back=true;bounce=.53;puff(0,8,catPos.x,.38,catPos.z)}
    else{
     pet.job=-1;pet.missions++;bounce=.6;api.fx('good');
     s.got[0]|=1<<seq(lv()[0]).find(i=>!(s.got[0]&(1<<i)));
     puff(0,15,catPos.x,.64,catPos.z);say('냥이가 그루터기를 가져왔어!',1.24);
     if(!need(0)&&!need(1)&&!need(2)){s.phase=1;s.mixStart=api.time();if(travel>=0)stop()}
     else if(travel===0&&!eligible(0))stop();
     refresh()
    }
   }
   run+=(min(1,gap*3)-run)*(1-Math.exp(-dt*14));
   const a=gap>.2?atan2(dx,dz):welcome?-.17:atan2(pos.x-catPos.x,pos.z-catPos.z);
   const yaw=cat.root.rotation.y;
   cat.root.rotation.y+=atan2(sin(a-yaw),cos(a-yaw))*(1-Math.exp(-dt*10));
   bounce=max(0,bounce-dt);
   cat.animate(rm?1:t,dt,rm?0:run,rm?0:.22*sin(PI*clamp(bounce/.6,0,1)),working()&&pet.back,!working()&&gap<.18&&!welcome);
  }
  const trip=window.BOYardTrip(T,root,renderer,host,api,s,bonus=>{
   resetInput();initialized=false;
   if(!s.phase&&!s.got.some(Boolean)&&api.stage()!==stage){stage=api.stage();reset()}
   refresh();
   if(bonus)say('무사히 도착! 벽돌 +'+bonus+'장',1.52)
  },sounds);
  function launch(){
   if(!ready())return;
   if(view)displayHut();
   delayed=0;notice=0;msg.hidden=true;showCart=false;
   cancelRun();stop();resetInput();Object.assign(hop,{age:-1,start:-1,air:0,boost:0,land:0});persist();trip.open()
  }
  on(trip.enter,'click',launch);
  function tick(dt){
   if(w!==root.clientWidth||h!==root.clientHeight)layout();
   if(trip.active){trip.tick(dt);return}
   const t=api.time();
   prevTime=t;life=max(0,life-dt);notice=max(0,notice-dt);ship=max(0,ship-dt);
   if(notice<=0)msg.hidden=true;
   if(api.stage()!==stage){
    stage=api.stage();if(!s.phase&&!s.got.some(Boolean)){reset();if(travel>=0&&!eligible(travel))stop()}refresh()
   }
   if(delayed>0&&(delayed-=dt)<=0&&!goal&&!s.phase)displayHut(1.95);
   if(view){viewTime+=dt;view=max(0,view-dt);if(!view)displayHut()}
   trailRun(dt,t);flight(dt);walk(dt);if(hop.age<0)repeatGather(dt);
   if(!meter.hidden)needle.style.left=beat()*100+'%';
   const state={hop,speed:walkSpeed,action:life>0?mode:walkSpeed>.09?'run':'idle',phase:life>0?1-life/duration:0,carry,wind:.58+.23*sin(t*1.8),
    active:life>0?active:travel,straw:count(0)/lv()[0],what:carry,wet:(count(2)+count(1))/(lv()[1]+lv()[2]),mix:s.knead/lv()[4],pressed:bits(s.done),total:api.score(),dispatch:ship>0?1-ship/2.8:0};
   aimCamera(dt,t);
   state.greeting=welcome;state.sunset=day.update(t,cam);state.x=pos.x;state.z=pos.z;
   body.visible=!view;shade.visible=!view;
   land.update(dt,t,state.sunset);hero.update(dt,t,state);tools.update(dt,t,state);
   people.update(dt,t,state);hut.update(dt,t,state);
   for(const q of sparks)if(q.o.visible){
    q.life-=dt;if(q.life<=0){q.o.visible=false;continue}
    q.o.position.addScaledVector(q.v,dt);q.v.y-=dt*5.35;q.o.rotation.z+=dt*4;q.o.scale.setScalar(q.life*.047);
   }
   shade.position.set(pos.x,.008,pos.z);
   sun.target.position.set(pos.x,.72,pos.z);sun.position.set(pos.x-8,13.72,pos.z+6);
   msg.style.top=showCart?'65%':'';
   follow(dt,t);project();flutter(t);renderer.render(scene,cam);
  }
  layout();refresh();persist();if(api.toRiver||s.onRiver)launch();tick(0);
  return {tick,destroy(){
   events.abort();watchPause.disconnect();ro.disconnect();resetInput();
   arrowShape.dispose();arrowPaint.dispose();skyTrail.remove();
   shade.material.dispose();shade.geometry.dispose();sun.shadow.dispose?.();
   cat.dispose();trip.destroy();wing.dispose();sounds.dispose();day.dispose();hut.dispose();people.dispose();
   hero.dispose();tools.dispose();land.dispose();sky.dispose();
   sparkGeo.dispose();gold.dispose();clay.dispose();drop.dispose();renderer.dispose();root.remove()
  }}
 }
})();
