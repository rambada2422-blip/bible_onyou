/* Three separate moving courses. All models, scenery and controls are local. */
(function(){
 'use strict';
 const games=window.EX10=window.EX10||{};
 for(const n of [1,4,5])games[n]=(host,api,s)=>journey(n,host,api,s);
 // A silent, isolated attract shot. No game clock, input events or saved data.
 window.BOExpParade=function(host,kid,sky){
  let time=0,raf=0,last=0;
  const s={kid,atmosphere:sky},idle=()=>{};
  const view=journey(1,host,{parade:true,time:()=>time,stage:()=>1,add:idle,hint:idle,fx:idle},s);
  function shot(now){
   raf=requestAnimationFrame(shot);
   if(document.hidden||!host.isConnected){last=0;return}
   if(last&&now-last<40)return;
   const dt=last?Math.min(.081,(now-last)/1000):0;
   last=now;time+=dt;view.tick(dt);
  }
  raf=requestAnimationFrame(shot);
  return {light:id=>{s.atmosphere=id},destroy(){cancelAnimationFrame(raf);view.destroy()}};
 };
 function journey(n,host,api,s){
  const parade=!!api.parade;
  let regular='',trial='';
  const original=api.hint;
  api={...api,hint:msg=>{regular=msg;if(!trial)original(msg)}};
  function challengeHint(msg){if(msg!==trial){trial=msg;original(msg||regular)}}
  const T=window.THREE,ride=n===1,run=n===4,sea=n===5;
  const node=(cls,txt='',tag='div')=>{const x=document.createElement(tag);x.className=cls;x.textContent=txt;return x};
  const root=node('runway rw'+n),styles=node('','', 'style');
  styles.textContent='.runway{position:relative;overflow:hidden;width:100%;height:100%;background:#68bade;touch-action:none;user-select:none;--key:clamp(54px,9vh,82px)}.runway canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}.rw-scene{position:absolute;inset:0 0 auto;display:flex;justify-content:space-between;align-items:flex-start;gap:6px;padding:10px;pointer-events:none}.rw-label,.rw-metric,.rw-beads{color:#fff4cd;line-height:1.22;background:#082a43dc;border:1.5px solid #fff3b1b5;border-radius:16px;box-shadow:0 3px 7px #09233836;text-shadow:0 2px 2px #02182d;font-size:clamp(15px,1.9vw,22px);padding:7px 12px}.rw-metric{background:#164945ee;color:#bcffed;white-space:nowrap}.rw4 .rw-metric{background:#672818dd;color:#ffe4a2}.rw-gauge{height:8px;background:#00192f;border-radius:8px;margin-top:5px;overflow:hidden}.rw-gauge div{height:100%;background:linear-gradient(90deg,#47ebd6,#ffea8f);border-radius:8px}.ex-ten button.rw-key{position:absolute;display:grid;place-items:center;bottom:3%;background:linear-gradient(160deg,#184869ed,#061d34ed);border-radius:50%;width:var(--key);height:var(--key);border:2px solid #ffea9b;box-shadow:inset 0 2px 1px #fff6,0 4px 0 #061728aa;color:white;font-size:calc(var(--key) * .48);line-height:1;font-family:var(--f-display);touch-action:none}.ex-ten .rw-key.rw-pressed{transform:translateY(3px);background:#026e6e}.ex-ten .rw-key.rw-left{left:3%}.ex-ten .rw-key.rw-right{right:3%}.ex-ten .rw-key.rw-action{border-radius:24px;background:linear-gradient(#fff3a8,#ffac26);width:calc(var(--key) * 1.85);color:#682507;left:50%;margin-left:calc(var(--key) * -.925);font-size:clamp(18px,2.2vw,25px);height:calc(var(--key) * .83);box-shadow:0 4px 0 #a2481b}.ex-ten .rw-action.rw-cool{background:#0d3747df;color:#fff5cc;border-color:#facd8b;box-shadow:0 3px 0 #15273f}.rw-beads{position:absolute;left:50%;top:19%;transform:translateX(-50%);white-space:nowrap;opacity:0;transition:opacity .22s;background:#142439db;color:#ffdf73;pointer-events:none}.rw-beads.rw-bad{color:#ffd7ac;background:#712d18ee}.rw-pulse{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 45px #2ef5ff96;transition:opacity .2s}.rw-map{position:absolute;top:0;right:0;pointer-events:none}.rw-map:empty{display:none}@media(max-height:500px){.runway{--key:50px}.rw-scene{padding:4px}.rw-label,.rw-metric,.rw-beads{padding:4px 9px;font-size:14px;border-radius:10px}.rw-gauge{height:5px}.rw-beads{top:13%}.ex-ten .rw-key.rw-action{font-size:17px;min-height:44px}.ex-ten .rw-key.rw-left{left:10%}.ex-ten .rw-key.rw-right{right:10%}}@media(max-width:355px){.rw-label,.rw-metric{font-size:14px;padding:6px 8px}}';
  styles.textContent+='.ex-ten .rw-key.rw-sun-ready{background:linear-gradient(#fffeca,#ffc22e);border-color:#fff;box-shadow:0 0 0 3px #fc8110,0 0 21px 7px #fff59c}';
  const hud=node('rw-scene'),label=node('rw-label'),metric=node('rw-metric'),detail=node(''),bar=node('rw-gauge'),fill=node(''),note=node('rw-beads'),edge=node('rw-pulse');
  bar.append(fill);metric.append(detail,bar);hud.append(label,metric);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.15,208);
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})}catch(_){throw Error('WebGL')}
  if(parade){root.classList.add('rw-parade');root.inert=true}
  const canvas=renderer.domElement;canvas.setAttribute('aria-label',ride?'나일강 낙타 추격전':run?'사막 달리기':'홍해 길 안내');
  root.append(styles,canvas,edge,hud,note);host.append(root);
  const {sin,cos,PI,abs,min,max}=Math,tau=PI*2,clamp=(x,a,b)=>max(a,min(b,x));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!Number.isFinite(s.d))Object.assign(s,{d:0,x:0,lane:0,jump:0,next:28,seq:0,rows:[],cool:0,power:0,slow:0,combo:0,gap:ride?55:52,rescues:0,stage:0,picks:0,family:0,delivered:0,record:0});
  const add=(parent,x=0,y=0,z=0)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g};
  const flat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const geo=[new T.BoxGeometry(),new T.DodecahedronGeometry(.5,0),new T.CylinderGeometry(.5,.5,1,12),new T.ConeGeometry(.52,1,7),new T.SphereGeometry(.5,12,8),new T.TorusGeometry(.46,.045,6,24)];
  const cube=0,rock=1,tub=2,cone=3,ball=4,rim=5;
  const unit=geo.map(g=>g.index?g.toNonIndexed():g);
  const v=new T.Vector3(),mat=new T.Matrix4(),q=new T.Quaternion(),pos=new T.Vector3(),scale=new T.Vector3(),angles=new T.Euler(),ink=new T.Color();
  const basket=add(scene),crags=window.BOExpCrags();
  // Bake static parts into one vertex-coloured draw call per moving assembly.
  function mesh(g,draw,bright=false){
   const xyz=[],rgb=[],areas=[];
   function part(type,color,x,y,z,w,h,l,rx=0,ry=0,rz=0){
    const src=unit[type].getAttribute('position');
    pos.set(x,y,z);scale.set(w,h,l);q.setFromEuler(angles.set(rx,ry,rz));mat.compose(pos,q,scale);ink.set(color);
    if(ride){
     let region=0;
     if(type===0&&y<=.012)region=1;
     else if(type===1&&w>2.2&&h>1.1)region=3;
     else if(type===1&&abs(x)>5&&y<.65&&h>.34)region=3;
     else if(type===0&&abs(x)>8&&(h>1||w>1.7))region=2;
     else if(type===6)region=5;
     for(let j=0;j<src.count;j++)areas.push(region);
    }
    for(let i=0;i<src.count;i++){v.fromBufferAttribute(src,i).applyMatrix4(mat);xyz.push(v.x,v.y,v.z);rgb.push(ink.r,ink.g,ink.b)}
   }
   part.crag=crags.bind(xyz,rgb,areas);
   draw(part);
   const shape=new T.BufferGeometry();
   if(ride)shape.setAttribute('region',new T.Float32BufferAttribute(areas,1));
   shape.setAttribute('position',new T.Float32BufferAttribute(xyz,3));shape.setAttribute('color',new T.Float32BufferAttribute(rgb,3));shape.computeVertexNormals();
   const m=new T.Mesh(shape,bright?glow:flat);m.castShadow=!bright;m.receiveShadow=!bright;g.add(m);return m;
  }
  const shadowMat=new T.MeshBasicMaterial({color:0x31162a,transparent:true,opacity:.23,depthWrite:false});
  const shade=new T.CircleGeometry(.5,20);
  function shadow(parent,x,z,w,l){const a=new T.Mesh(shade,shadowMat);a.rotation.x=-PI/2;a.scale.set(w,l,1);a.position.set(x,.035,z);parent.add(a);return a}
  const sun=new T.DirectionalLight(0xffe8c4,.63);sun.position.set(-8,14,6);scene.add(sun);
  const ambient=new T.HemisphereLight(sea?0xc8faff:0xd5eaff,sea?0x8388ac:0xffb58a,.63);scene.add(ambient);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.position.set(run?-12:ride?-9:9,14,-8);sun.intensity=sea?.71:.81;
  sun.castShadow=true;
  sun.shadow.mapSize.set(parade?512:1024,parade?512:1024);
  Object.assign(sun.shadow.camera,{left:-22,right:22,bottom:-21,top:21,near:.4,far:79});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00035;sun.shadow.normalBias=.035;
  sun.target.position.set(0,0,-10);sun.position.z-=10;scene.add(sun.target);
  const bounce=new T.DirectionalLight(sea?0x61dbff:0xffb872,.32);bounce.position.set(0,5,8);scene.add(bounce);
  const scroll={value:0},offset={value:0},lightTime={value:0};
  flat.onBeforeCompile=shader=>{
   shader.uniforms.raceScroll=scroll;shader.uniforms.raceOffset=offset;shader.uniforms.raceTime=lightTime;
   shader.vertexShader='varying vec3 vTrackPt;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTrackPt=(modelMatrix*vec4(position,1.)).xyz;');
   shader.fragmentShader=`
   #define EXODUS_TRACK ${run?1:0}
   varying vec3 vTrackPt;uniform float raceScroll;uniform float raceOffset;uniform float raceTime;
   float exhash(vec2 p){vec3 q=fract(p.xyx*vec3(.1373,.1231,.1717));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
   float exsand(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(exhash(i),exhash(i+vec2(1,0)),f.x),mix(exhash(i+vec2(0,1)),exhash(i+1.),f.x),f.y);}
   `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 pos2=vTrackPt.xz+vec2(raceOffset,-raceScroll);
   float closeUp=1.-smoothstep(8.,42.,-vTrackPt.z);
   if(vTrackPt.y<.055){
     float grain=exsand(pos2*14.);
     float patches=exsand(pos2*vec2(.85,1.5));
     float pathX=pos2.x-(sin(-pos2.y*.028)*4.+sin(-pos2.y*.0125)*8.+sin(-pos2.y*.077)*.51)*${reduce?'0.55':'1.0'};
     float pathEdge=smoothstep(2.52,5.2,abs(pathX));
     float scree=exsand(pos2*vec2(10.,4.));
     if(diffuseColor.b>diffuseColor.r*1.8){
       float wave=exsand(pos2*vec2(1.4,8.)+raceTime*.85);
       diffuseColor.rgb*=.73+.37*patches;
       diffuseColor.rgb+=vec3(.6,.85,.83)*smoothstep(.69,.92,wave)*closeUp;
     }else{
       float drift=sin(pos2.y*16.+6.*sin(pos2.x*1.8)+patches*6.);
       diffuseColor.rgb*=.845+.15*patches+(.095*(grain-.48)+.033*drift)*closeUp;
       float dune=.5+.5*cos(pos2.y*7.9+pos2.x*2.72+patches*3.4);
       diffuseColor.rgb-=vec3(.021,.046,.071)*smoothstep(.61,.93,dune)*closeUp;
       diffuseColor.rgb+=vec3(.07,.054,.025)*smoothstep(.8,.99,grain)*closeUp;
       diffuseColor.rgb*=.90+.065*patches-.14*pathEdge+.17*(scree-.45)*pathEdge;
       diffuseColor.rgb+=vec3(.15,.117,.062)*smoothstep(.718,.85,scree)*pathEdge;
       diffuseColor.rgb+=vec3(.011,.021,.076)*(1.-patches);
       #if EXODUS_TRACK == 1
        // Paired bronze-rim tracks, running in the same coordinates as the road.
        float axle=abs(pathX+sin(pos2.y*.22)*.35+.27*sin(pos2.y*.54)+.03*patches);
        float furrow=abs(axle-1.02);
        float track=(1.-smoothstep(.026,.116,furrow))*(.46+.54*patches);
        float lip=(1.-smoothstep(.02,.052,abs(furrow-.122)))*(.37+.63*scree);
        diffuseColor.rgb+=closeUp*(vec3(.134,.082,.048)*lip-vec3(.211,.163,.118)*track);
        float hoof=length(vec2((axle-.31)*7.4,(fract(pos2.y*.74+step(.0,pathX)*.52)-.5)*5.2));
        diffuseColor.rgb*=1.-.16*closeUp*(1.-smoothstep(.06,.24,abs(hoof-.74)))*patches;
       #endif
     }
   }else{
     vec2 stonePos=vec2(pos2.x*.9+pos2.y*.56,vTrackPt.y);
     float pore=exsand(stonePos*4.);
     diffuseColor.rgb*=.967+.076*pore;
     if(diffuseColor.r>diffuseColor.b*1.35&&abs(vTrackPt.x)>7.5){
       float layer=stonePos.y*2.04+.074*pore;
       float seam=1.-smoothstep(0.,.071,fract(layer));
       float relief=exsand(vec2(stonePos.x*.65,floor(layer)));
       diffuseColor.rgb*=.89+.136*relief-.096*seam;
     }
   }
   `);
  };
  scene.fog=new T.Fog(sea?0x94b8fc:run?0xffbe84:0xffe7b9,37,110);
  const paint=['#2699df','#8de8ff','#fff2c8'],dusk=['#644fa1','#f98661','#ffda93'],ice=['#155795','#57cff4','#f7ffdc'];
  let ratio=1,H=7;
  function horizon(){
   const tint=sea?ice:run?dusk:paint;
   root.style.background='radial-gradient(circle at '+(run?31:67)+'% 17%,#fffde0 0 3%,#fff59988 3.5%,transparent 15%),linear-gradient('+tint[0]+','+tint[1]+' 21%,'+tint[2]+' 39%,'+tint[1]+')';
  }horizon();
  let quality=1.86;
  function resize(){
   const w=host.clientWidth||390,h=host.clientHeight||680;
   ratio=w/h;H=max(7.4,10.9/ratio);
   camera.aspect=ratio;camera.fov=58;camera.updateProjectionMatrix();
   renderer.setPixelRatio(min(devicePixelRatio||1,quality,Math.sqrt(1650000/(w*h))));
   renderer.setSize(w,h,false);
  }
  const observer=new ResizeObserver(()=>{resize();if(run)path.render();else renderer.render(scene,camera)});observer.observe(host);resize();
  const cloth=[0x26b6ba,0xce432a,0x384071,0xffbb42],boots=0x45282a,skin=0xedab71;
  function person(parent,x,z,mode=0,small=1){
   const g=add(parent,x,0,z),body=add(g),limbs=[],c=cloth[mode%4];
   g.scale.setScalar(small);
   mesh(body,p=>{
    p(tub,c,0,1,0,.68,.6,.46);
    p(tub,0xffc55a,0,.86,0,.71,.095,.48);p(ball,c,0,1.12,0,.775,.662,.535);
    for(let i=0;i<7;i++)p(ball,i===1?0xf8cf81:c,0,.637+i*.043,0,.763-.016*i,.083,.55-.016*i);
    p(ball,skin,0,1.58,-.04,.67,.68,.625);p(ball,mode===1?0x482221:0xf9dfb9,0,1.72,.022,.76,.62,.74);
    for(let j=0;j<7;j++){
     const u=j*.431-1.295;
     p(ball,j%2?0xffffff:0xf0dfb7,.27*sin(u),1.595,.224*cos(u),.213,.52+.19*cos(2*u),.197,.19,0,-.16*sin(u));
    }
    p(tub,mode===1?0xed5930:0x8b4135,0,1.77,0,.769,.106,.7,0,0,.04);
    p(cube,0x744930,0,1.11,.24,.42,.37,.18);p(cube,0xba7644,0,1.19,.348,.44,.18,.081);
    p(cube,0xffd25c,0,1.12,.399,.08,.1,.03);
    p(tub,0xde3431,0,1.36,0,.707,.128,.518,.076);p(tub,0xffad35,0,1.41,0,.708,.038,.526,.076);
    for(const a of [-1,1]){
     p(rock,skin,.315*a,1.52,0,.11,.18,.14);
     p(cube,0xf8d894,.188*a,1.24,.156,.057,.37,.116,-.4);
    }
   });
   for(const a of [-1,1]){
    const leg=add(g,.16*a,.71,0),arm=add(body,.36*a,1.251,0);
    mesh(leg,p=>{p(ball,0x99482b,0,-.3,0,.23,.599,.231);p(ball,boots,0,-.6,-.037,.27,.24,.39);p(ball,0xaa6433,0,-.662,-.047,.286,.134,.409)});
    mesh(arm,p=>{p(tub,c,0,-.15,.026,.21,.34,.22,-.15);p(tub,skin,0,-.378,-.066,.16,.28,.16,.78);p(rock,skin,0,-.47,-.172,.2,.2,.22)});
    limbs.push({a,leg,arm});
   }
   const scarf=mesh(body,p=>{p(cube,0xd63024,0,0,.29,.17,.054,.59);p(cube,0xffcb64,0,0,.49,.17,.056,.045)});
   scarf.position.set(-.12,1.36,.18);shadow(g,0,.1,1.09,.8);
   return {g,move(t,j){
    body.position.y=.059*abs(cos(t));body.rotation.y=.075*sin(t);scarf.rotation.set(.26+.2*sin(t*1.1),.22*sin(t*.55)-.18,.04);
    for(const {a,leg,arm} of limbs){leg.rotation.x=a*(j?.68:sin(t)*.77);arm.rotation.x=j?-1.5:-a*sin(t)*.83+.28}
   }};
  }
  const hero=add(scene),frame=add(hero),party=[];
  const heroId=Number.isInteger(s.kid)&&s.kid>=0&&s.kid<=2?s.kid:0;
  const friend=window.BO3D.models.trioKid(['choeon','hyu','onwoo'][heroId],{lite:false});
  const scout=friend.group;
  frame.add(scout);scout.rotation.y=PI;scout.traverse(m=>{if(m.isMesh)m.castShadow=true});
  const mount=ride?window.BOExpCamel(frame,friend,{T,shadow,reduce}):null;
  if(!ride){
   scout.scale.setScalar(2.84/friend.size.height);shadow(hero,0,.1,1.28,1.1);
   if(sea)for(let i=0;i<4;i++)party.push(person(frame,(i%2?1:-1)*(.9+i*.09),.8+Math.floor(i/2)*.95,[0,2,3,1][i],.69+i*.045));
  }
  let seed=19701+n;function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
  if(!Number.isInteger(s.seed))s.seed=Math.floor(Math.random()*147);
  const lane=2.86;
  function bend(d){return (reduce?.55:1)*(sin(d*.028)*4+sin(d*.0125)*8+sin(d*.077)*.51)}
  const segments=[];
  function village(p,x,z,i){
   const h=2.5+rand()*4,w=3.9+rand()*3.4;
   for(const a of [-1,1]){
    p(cube,0xb26d42,x+a*(w*.5-.15),h*.49,z+2,.32,h+.23,.47);
    p(cube,0xfac779,x+a*(w*.5-.15),h+.22,z+2,.39,.31,.52);
   }
   for(let j=0;j<7;j++)p(cube,0x73462d,x+(j-3)*w*.135,h-.28,z+2.12,.16,.18,.6);
   p(cube,0x2f786c,x,h-.65,z+2.027,w-.28,.138,.08);
   p(cube,0xb44225,x,h-.846,z+2.028,w-.28,.079,.085);
   p(cube,0xd59554,x,h/2,z,w,h,4);p(cube,0xffc77d,x,h,z,w+.25,.31,4.35);
   p(cube,0x804529,x,h*.48,z+2,w+.03,.34,.14);
   for(let j=-1;j<=1;j++)p(cube,0x5e3930,x+j*1.331,h*.69,z+2.04,.54,.76,.094);
   p(cube,0x643527,x,.92,z+2.04,1.1,1.84,.09);
   for(let j=-2;j<=2;j++)p(cube,j%2?0xffdc91:i%2?0x138c89:0xbd4731,x+j*.573,2.23,z+2.66,.58,.135,1.5,.28);
  }
  const sky=node('rw-sky');
  root.insertBefore(sky,canvas);
  sky.style.cssText='position:absolute;inset:-.35% -8% auto;height:43%;background-size:100% 305%;background-position:50% '+(run?'50%':sea?'100%':'0%')+';mask-image:linear-gradient(#000 0% 87%,transparent)';
  function cloudDrift(t,here){
   sky.style.height=(ratio<.77?'48%':ratio<1.2?'38%':'29%');
   if(run||sea){sky.style.backgroundSize=ratio<.76?'auto 305%':'100% 305%';sky.style.backgroundRepeat='no-repeat';sky.style.backgroundPositionX=ratio<.76?(run?'40%':'74%'):'50%'}
   if(!reduce)sky.style.transform='translate3d('+(sin(t*.058)*2-here*.2)+'%,0,0)';
  }
  // Water curtains bend towards the road. The blue bands travel at different speeds.
  const walls=[];
  if(sea){
   for(const side of [-1,1]){
    const steps=188,layers=16,len=(steps+1)*(layers+1);
    const geom=new T.BufferGeometry(),wxyz=new T.BufferAttribute(new Float32Array(len*3),3),tone=new T.BufferAttribute(new Float32Array(len*3),3),idx=[];
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
    for(let i=0;i<=steps;i++)for(let j=0;j<=layers;j++){
     const a=i*(layers+1)+j,b=a+layers+1;
     if(i<steps&&j<layers)idx.push(a,b,a+1,a+1,b,b+1);
    }
    geom.setAttribute('position',wxyz);geom.setAttribute('color',tone);geom.setIndex(idx);
    const wall=new T.Mesh(geom,mat);wall.frustumCulled=false;scene.add(wall);
    const shades=[0xfffce7,0x8bf6ef,0x36dcd8,0x159eb8,0x14629c,0x17417a,0x145492,0x12669e,0x097da6,0x0e95b4,0x1ebacb,0x43dbd7,0xa0f9ed,0xe6fffc,0x86eedf,0x34bcb8,0x307dc0].map(x=>new T.Color(x));
    walls.push({geom,mat,update(t,here){
     const phase=reduce?0:t;
     for(let i=0;i<=steps;i++){
      const z=i-75,d=s.d+z,off=bend(d)-here,u=sin(.41*d+phase*.95),r=sin(.87*d-phase*1.1),h=9.45+1.68*sin(d*.16)+.7*u;
      for(let j=0;j<=layers;j++){
       const f=j/13,k=i*(layers+1)+j,v=sin(f*6.7+d*.51+phase*.89);
       let x=6.61+.46*u+.16*r+.11*v+.72*sin(f*4.92)-.9*max(0,1-j*.62)+(j>13?(j-13)*.65:0);
       const y=j===0?.05:j<=13?h*f+.15*v:h-.37*(j-13)**2;
       wxyz.setXYZ(k,off+side*x,y,-z);
       const c=shades[j],a=.95+.12*v+.059*sin(d*1.22+j*.2)+.069*r;
       tone.setXYZ(k,c.r*a,c.g*a,c.b*a);
      }
     }
     tone.needsUpdate=wxyz.needsUpdate=true;
    }});
   }
  }
  function sector(i){
   const g=add(scene);
   mesh(g,p=>{
    p(cube,sea?0xc2a480:run?0xc18859:0xde9c53,0,-.23,0,25,.38,16.07);
    if(ride){
     p(cube,0xd59c5b,-28,-.72,0,43,1.12,22);
     p(cube,0xd6a064,49,-.72,0,48,1.12,24);
     for(let j=0;j<2;j++){
      const a=i*1.21+j*3.54;
      p.crag('far',j?0xb66e51:0xd39058,54+j*5,-.35,3*j,34,7+4.25*cos(a),34,a);
     }
    }
    p(cube,sea?0xccb386:run?0xc9824c:0xf2bd79,0,-.064,0,9.6,.15,16.04);

    for(const a of [-1,1]){

     for(let j=0;j<16;j++){
      const x=a*(4.74+.19*sin(j*5.1)),w=.22+.18*sin(i+j*4);
      p(rock,j%2?0xc68548:0xe9ad66,x,.023,j-7.7,w,w*.21,.15+w,.03,a*j*.46);
     }
    }
    for(let j=0;j<52;j++){
     const x=(rand()-.5)*9.6;
     p(rock,rand()>.45?0xd58e55:0xffeb9c,x,.021,(rand()-.5)*15,.09+rand()*.23,.013,.06+rand()*.32,0,rand()*.7);
    }
    for(const side of [-1,1]){
     // The river bank has windblown edges.
     if(sea){
      for(let j=0;j<7;j++){
       const z=j*2.31-6.9,crest=rand();
       p(rock,j%2?0xe4ffff:0x7ae6ea,side*(5.87+crest*.35),.19,z,1.15,.31+rand()*.58,2.6);
       p(rock,0xffffff,side*(5.4+rand()*.85),.57+rand()*1.15,z,.17,.29,.23);
       p(rock,0x93ffff,side*(5.95+rand()*.66),3+rand()*4,z,.14,.48,.24);
      }
     }else if(ride&&side===1){
      p(cube,0xa6a350,25,-.46,0,16,1.1,16.2);
      for(let j=0;j<9;j++)p(rock,j%3===0?0x66762c:0x84923c,17.8+rand()*1.8,.081,rand()*15-7,1+rand(),.35+rand()*.36,1.21);
      p.crag('near',0xcb9159,18.05,-.1,2.5,2.38,.98,2.21,rand());
      p.crag('near',0xb07246,17.87,-.11,5.05,1.64,.57,2.26,rand());
      if(i%2)village(p,24,2,i);
      if(i%3===0){
       for(let j=0;j<18;j++){
        const side=19*(1-j/18);
        p(cube,j>15?0xffde80:j%2?0xdda360:0xd39658,40,.29+j*.67,2,side,.69,side,0,.42);
       }
      }
     }else{

      if(ride){
       for(let j=0;j<4;j++){
        const x=-(5.98+rand()*1.73),z=-6.5+3.85*j+rand();
        const size=.7+rand()*1.5;
        p.crag('near',j%2?0xbb653b:0xd89c61,x,-.045,z,size*1.11,.38+.6*size,size*1.27,rand()*3.);
       }
       for(let j=0;j<3;j++){
        const m=.35+rand()*.76;
        p.crag('near',0xc0834d,5.24+rand()*.27,-.06,5.3*j-5.9,m,.42*m,m*1.37,rand());
       }
      }else{
       const ht=5+rand()*7;
       p.crag('far',i%3?0xae5132:0x9c4833,side*15,-.6,0,11,ht,16,i);
       p.crag('far',0xd97a40,side*23,-.7,5,16,ht*1.59,21,3.68*i);
      }
      if(ride){
       const x=(12+rand())*side;
       if(!ride||i%4!==0)village(p,x,1,i);
       else{
        for(let j=-1;j<=1;j++){p(tub,0x915536,x+1.94*j,1.52,4,.13,3.02,.13)}
        for(let j=-4;j<=4;j++)p(cube,j%2?0xffefb2:0x1d8381,x+.485*j,3.1,2,.49,.1,4.6,.11);
        for(let j=0;j<7;j++){
         const a=x+(j%4-1.5)*.78,b=3.8-Math.floor(j/4)*1.22;
         p(ball,j%2?0xa44d26:0xe88543,a,.59,b,.73,1.05,.72);
         p(tub,0xffc673,a,1.06,b,.38,.14,.39);
        }
       }
      }

      if(ride){
       const x=side*(25+rand()*15);
       p.crag('far',0xd48d56,x,-.5,0,22,4.5+rand()*5,24,i*.94);
       if(i%3===0){
        const ht=i%2?16:21;
        for(let k=0;k<22;k++){
         const w=ht*(1-k/22)*1.52;
         p(cube,k>=19?0xffd471:k%2?0xd7995e:0xe1ad78,x,ht*(k+.49)/22,1,w,ht/21.7,w,0,.23);
        }
       }
      }
     }
    }
   });

   segments.push(g);
  }
  for(let i=0;i<(run?13:11);i++)sector(i);


  // White river birds bank across the blue. A tapered leading edge,
  // layered primary feathers and a flexing wrist replace the old dark chevrons.
  const flock=[];
  for(let j=0;j<(sea?3:5);j++){
   const bird=add(scene),wrist=[],elbow=[];
   const bone=run?0xefe1b3:0xfffdf3,ink=run?0x542b19:0x1a3049;
   mesh(bird,p=>{
    p(ball,bone,0,0,0,.305,.28,.82);
    p(ball,bone,0,.041,-.374,.193,.197,.238);
    p(cone,0xf6a514,0,.037,-.543,.08,.203,.094,-1.48);
    p(ball,bone,0,.012,.408,.319,.058,.347);
    for(const k of [-1,1])p(rock,ink,k*.09,.063,-.405,.03,.032,.032)
   });
   for(const a of [-1,1]){
    const arm=add(bird,a*.056,0,-.055),end=add(arm,a*.631,.124,-.11);
    mesh(arm,p=>{
     p(rock,bone,a*.324,.057,-.052,.853,.134,.428,0,a*.175,a*.179);
     for(let f=0;f<7;f++)p(rock,f%2?0xe4edf5:bone,a*(.119+.076*f),.023*f,.092-.022*f,.154,.052,.326,.018,a*.12,a*.166);
    });
    mesh(end,p=>{
     p(rock,0xe9eef8,a*.21,-.06,.096,.645,.067,.296,0,-a*.41,-a*.234);
     for(let f=0;f<6;f++){
      const p0=.153+.079*f;
      p(rock,f<3?0xe5ebee:ink,a*p0,-.013-.024*f,.202+.037*f,.133,.056,.425+.044*f,.034,-a*(.27+.107*f),-a*.22)
     }
    });
    wrist.push(end);elbow.push(arm)
   }
   const scale=j===0?1.17:.75+.085*(j%3);bird.scale.setScalar(scale);flock.push({bird,wrist,elbow});
  }





  const ark=ride?window.BOExpArk({T,basket,scene,reduce}):null;
  const prototypes={};
  const traps=ride?window.BOExpTraps({T,shadow,reduce}):null;
  const nile=ride?window.BOExpNile({T,scene,bend,shadow,reduce}):null;
  if(ride)Object.assign(prototypes,traps.prototypes);
  function model(id,fn,lit=false){
   const g=new T.Group();mesh(g,fn,lit);prototypes[id]=g;
  }
  model('star',p=>{
   p(tub,0xffaf05,0,0,0,1.21,.218,1.21,PI/2);
   p(tub,0xfff193,0,0,.124,1.04,.052,1.04,PI/2);
   p(tub,0xffab06,0,0,.162,.94,.044,.94,PI/2);
   p(cube,0xffffda,0,.015,.21,.49,.49,.07,0,0,PI/4);
   for(let i=0;i<4;i++)p(cone,0xffe985,.29*sin(i*PI/2),.29*cos(i*PI/2),.24,.29,.33,.09,0,0,-i*PI/2);
  },true);
  model('stone',p=>{
   if(!sea)return p.crag('hazard',0x99513a,0,0,0,2.32,1.39,1.82,.05);
   p.crag('hazard',0x855046,0,0,0,2.21,1.28,1.53,.13);
   p.crag('near',0x524350,-.282,0,.196,1.58,.91,1.33,.25);
   p(rock,0xa96b56,.52,.24,.402,.876,.56,.633);
   p(cube,0x4f313d,0,1.19,.79,.826,.826,.122,0,0,PI/4);
   p(cube,0xeb411c,0,1.19,.866,.75,.75,.071,0,0,PI/4);
   for(const a of [-1,1])p(cube,0xfff8d9,0,1.195,.91,.115,.686,.052,0,0,a*.785);
  });
  model('gate',p=>{
   for(const side of [-1,1]){
    p(tub,0x074770,side*1.29,1.6,0,.257,3.2,.26);p(tub,0x45fff5,side*1.29,1.61,.07,.149,3.3,.15);
    p(rock,0xffde5a,side*1.29,3.26,0,.59,.69,.6);
   }
   p(cube,0x0e739e,0,3.17,0,2.55,.47,.241);p(cube,0x6cfff2,0,3.43,0,2.58,.091,.245);
   for(const a of [-1,1])p(cube,0xfffcbd,a*.211,3.16,.16,.56,.113,.09,0,0,-a*.48);
  },true);
  for(const k of ['stone','star'])shadow(prototypes[k],0,0,1.8,1.05);
  const objs=new Map(),free={};
  // Dust puffs stay in the world behind the hoof that kicked them up.
  function hoofDust(){
   const c=document.createElement('canvas');c.width=c.height=64;
   const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(32,32,1,32,32,32);
   grad.addColorStop(0,'#fff');grad.addColorStop(.54,'#ffffff65');grad.addColorStop(1,'#ffffff00');
   ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
   const map=new T.CanvasTexture(c),count=24,puffs=[];
   for(let i=0;i<count;i++){
    const mat=new T.SpriteMaterial({map,color:i%3?0xffde9d:0xc27d3d,depthWrite:false,transparent:true});
    const smoke=new T.Sprite(mat);smoke.visible=false;scene.add(smoke);puffs.push(smoke);
   }
   let cursor=0,prev=0,wasAir=false;
   return {update(dt,height,here){
    const air=height>.12;
    if(!air&&(s.d-prev>.63||wasAir)){
     prev=s.d;
     for(let j=0;j<(wasAir?9:s.power>0?3:2);j++){
      const smoke=puffs[cursor++%count],dir=cursor%2?1:-1;
      smoke.userData={x:here+s.x+dir*(.29+random()*.21),d:s.d,life:.31+random()*.25,dx:dir*(.8+random()*1.5),age:0,r:.44+random()*.55};
      smoke.visible=true;
     }
    }
    wasAir=air;
    for(const a of puffs)if(a.visible){
     const v=a.userData,u=(v.age+=dt)/v.life;
     if(u>=1){a.visible=false;continue}
     a.position.set(v.x-here+v.age*v.dx,.1+u*v.r*.48,1.11+(s.d-v.d)*.64);
     const size=v.r*(.68+1.6*u);
     a.scale.set(size*1.28,size,1);a.material.opacity=(s.power>0?.86:.64)*(1-u);
    }
   },destroy(){for(const a of puffs)a.material.dispose();map.dispose()}};
  }
  const dust=!sea&&!reduce?hoofDust():null;
  const sparkGeo=new T.BufferGeometry(),dots=new Float32Array(54*3),particles=[];
  const pt=new T.BufferAttribute(dots,3);sparkGeo.setAttribute('position',pt);
  const fxMat=new T.PointsMaterial({color:0xfff3a2,size:ride?.34:.24,transparent:true,opacity:.9,depthWrite:false});
  {
   const surface=document.createElement('canvas');surface.width=surface.height=64;
   const pen=surface.getContext('2d'),aura=pen.createRadialGradient(32,32,0,32,32,32);
   for(const [r,a] of [[0,1],[.15,.99],[.33,.54],[.62,.12],[1,0]])aura.addColorStop(r,'rgba(255,255,255,'+a+')');
   pen.fillStyle=aura;pen.fillRect(0,0,64,64);pen.fillStyle='#fff';
   pen.beginPath();pen.moveTo(32,0);
   for(const [x,y] of [[35,29],[64,32],[35,35],[32,64],[29,35],[0,32],[29,29]])pen.lineTo(x,y);
   pen.fill();fxMat.map=new T.CanvasTexture(surface);fxMat.blending=T.AdditiveBlending;
  }
  const spark=new T.Points(sparkGeo,fxMat);spark.frustumCulled=false;scene.add(spark);
  for(let k=0;k<54;k++)particles.push({age:1});
  let burst=0,mark=0,locked=false;
  function spray(total,high){
   if(reduce)return;
   for(let j=0;j<total;j++){
    const a=particles[burst++%particles.length],m=random()*tau;
    a.age=0;a.x=s.x+(j%2?1:-1)*(ride?.83:.29);a.y=high?1.25:.17;a.z=ride?1.51:.6;
    a.dx=sin(m)*(high?4:1.14);a.dy=high?random()*5:random()*.8+.1;a.dz=2+random()*4;
   }
  }
  function random(){return Math.random()}
  function generate(){
   if(ride)return chase.generate(api.stage());
   if(run)return path.generate(api.stage());
   const i=s.seq++,stage=api.stage(),v=s.next,key=(i*13+stage*7+Math.floor(i/7)*3+s.seed+Math.floor(i/11)*(s.seed%7+1))%17;
   const good=i===0?0:[0,1,-1,0,-1,1,-1,0,1,0,1,-1,1,0,-1,1,0][key];
   const items=[];
   if(run&&i%max(4,9-Math.floor(stage/2))===3){items.push([0,'fence'])}
   else{
    const type=sea?(i%4===3?'gate':'friend'):'star';
    items.push([good,type]);
    if(i>0&&type!=='gate'){
     const others=[-1,0,1].filter(x=>x!==good);
     items.push([others[key%2],run&&i%3===2?'wheel':'stone']);
     if(stage>=3&&key%3<=(stage>=7?1:0))items.push([others[1-key%2],'stone']);
    }
   }
   s.rows.push({id:i,d:v,items,passed:false});
   const spacing=run?17.6:16.7;
   s.next+=spacing*(stage>=5&&i%7===2?1.24:1)+(items[0][1]==='fence'?4:0);
  }
  function markText(str,negative=false){
   note.textContent=str;note.classList.toggle('rw-bad',negative);note.style.opacity=1;mark=api.time()+1.24;
  }
  const actionName=sea?'모여라':'점프';
  function action(){
   if(host.inert||locked||s.cool>0)return;
   if(s.airStep?.left>0&&!sea)return vault?.go();
   if(ride)return chase.jump();
   if(run)return path.leap();
   if(sea){s.cool=6.8;s.power=2.65;markText('옆길 가족도 모여요!');path.whistle()}
   api.fx('good');spray(9,true);
  }
  function move(k){if(host.inert||locked)return;s.lane=clamp(s.lane+k,-1,1)}
  function keyButton(cls,txt,fn,aria){
   const b=node('rw-key '+cls,txt,'button');b.type='button';b.setAttribute('aria-label',aria);
   b.addEventListener('pointerdown',e=>{e.preventDefault();fn();b.classList.add('rw-pressed')});
   b.addEventListener('click',e=>{if(!e.detail)fn()});
   for(const ev of ['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>b.classList.remove('rw-pressed'));
   root.append(b);return b;
  }
  keyButton('rw-left','‹',()=>move(-1),'왼쪽 길');
  keyButton('rw-right','›',()=>move(1),'오른쪽 길');
  const boost=keyButton('rw-action',actionName,action,actionName);
  const summer=window.BOSummer?.sky(scene,camera,n);
  const light=ride?window.BOExpLight({summer,T,scene,camera,renderer,root,sky,sun,bounce,ambient,flat,s,reduce,segments,basket,scroll,offset,lightTime,bend}):null;
  // Narrow, discontinuous pools at the river edge and in the damp sand.
  // A separate small render includes the party, never the floor or the river banks.
  function shorePools(){
   const clip=new T.PerspectiveCamera(),eye=new T.Vector3(),up=new T.Vector3();
   const waterline=.022,mask=7;
   const reflection=new T.WebGLRenderTarget(176,288,{minFilter:T.LinearFilter,stencilBuffer:false});
   for(const group of [hero,sun,bounce,ambient])group.traverse(m=>{
    if((m.isMesh&&!m.material?.transparent)||m.isLight)m.layers.enable(mask);
   });
   clip.layers.set(mask);
   const U={d:scroll,clock:lightTime,here:offset,surf:{value:reflection.texture},dry:{value:sea?1:0},day:{value:0},
    skymap:{value:summer?.texture||null},rect:summer?.uniforms?.skyRect||{value:new T.Vector4(0,0,1,1)},
    vp:{value:new T.Matrix4()},actor:{value:new T.Vector2()},moon:{value:0},gloss:{value:0}};
   const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
     uniform float d,here;uniform mat4 vp;
     varying vec4 vClip;varying vec3 vPool;
     void main(){
      float z=position.y*33.-19.,h=d-z;
      float x=(sin(h*.028)*4.+sin(h*.0125)*8.+sin(h*.077)*.51)*SCALE-here;
      vPool=vec3(position.x*5.,h,x);
      vec4 a=vec4(x+vPool.x,.022,z,1.);
      vClip=vp*a;
      gl_Position=projectionMatrix*viewMatrix*a;
     }`.replace('SCALE',reduce?'0.55':'1.0'),
    fragmentShader:`
     uniform sampler2D surf,skymap;uniform vec4 rect;
     uniform float clock,day,d,dry,moon,gloss;
     uniform vec2 actor;
     varying vec4 vClip;varying vec3 vPool;
     float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1173,.1547,.1892));a+=dot(a,a.yzx+31.71);return fract((a.x+a.y)*a.z);}
     float noise2(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
     }
     void main(){
      vec2 p=vPool.xy;
      float x=abs(p.x);
      float edge=smoothstep(1.37,4.74,x),wet=noise2(p*vec2(.575,.31))+.26*noise2(p*2.26)+.081*noise2(p*9.);
      wet+=.37*edge+.137*sin(p.y*.32)-.775-(.272-.122*edge)*dry;
      if(wet<-.09)discard;
      vec2 q=vClip.xy/vClip.w*.5+.5;
      float ripple=noise2(p*vec2(1.8,11.)+.9*clock),wave=noise2(p*vec2(2.7,31.)+2.7*clock);
      vec2 contact=vec2(p.x+vPool.z-actor.x,d-p.y);
      float wake=length(contact*vec2(1.,.74));
      float kick=actor.y*exp(-wake*.94);
      float rings=sin(wake*24.-clock*15.)*kick;
      q+=vec2(.009*(ripple-.5),.022*(wave-.57)+.013*rings);
      vec4 layer=texture2D(surf,clamp(q,.002,.998));
      vec3 cloud=mix(vec3(.56,.89,1.),vec3(.04,.25,.53),smoothstep(.42,1.,q.y));
      if(day>.005){
       vec2 uv=clamp(rect.xy+vec2(q.x,clamp(1.-q.y,.56,.996))*rect.zw,.003,.997);
       cloud=mix(cloud,texture2D(skymap,uv).rgb,day);
      }
      cloud=mix(cloud,vec3(.99,.45,.156),moon*.83);
      cloud=mix(cloud,vec3(.041,.142,.32),smoothstep(.59,1.,moon));
      vec3 reflectColor=mix(cloud,layer.rgb,layer.a*.98);
      vec3 c=mix(vec3(.02,.69,.72),reflectColor,.845)-.07*(1.-ripple);
      c+=vec3(.43,.73,.88)*(smoothstep(.72,.99,wave)+max(0.,rings))*.59;
      c+=vec3(.92,.95,1.)*pow(max(0.,1.-abs(q.x-.32)),18.)*(.36+.66*wave);
      float w=smoothstep(-.006,.068,wet);
      c=mix(vec3(.14,.087,.061),c,w);
      float rim=(1.-smoothstep(.0,.023,abs(wet-.019)))*smoothstep(.34,.87,ripple);
      gl_FragColor=vec4(c+vec3(.77,.94,1.)*rim,(.39+.44*w)*smoothstep(-.09,-.01,wet)*(1.-smoothstep(24.,46.,p.y-d))*gloss);
     }`});
   const m=new T.Mesh(new T.PlaneGeometry(2,2,1,88),mat);m.frustumCulled=false;m.renderOrder=-4;scene.add(m);
   // Match the shallow-water mask on the CPU for footfall spray.
   const fract=x=>x-Math.floor(x),curve=x=>x*x*(3-2*x);
   function hash(x,y){
    const a=fract(x*.1173),b=fract(y*.1547),c=fract(x*.1892),d=a*(b+31.71)+b*(c+31.71)+c*(a+31.71);
    return fract((a+b+2*d)*(c+d))
   }
   function sample(x,y){
    const i=Math.floor(x),j=Math.floor(y),f=curve(fract(x)),g=curve(fract(y));
    return ((1-f)*hash(i,j)+f*hash(i+1,j))*(1-g)+((1-f)*hash(i,j+1)+f*hash(i+1,j+1))*g
   }
   const beads=new T.BufferGeometry(),seeds=Array.from({length:92},()=>({age:1}));
   const locations=new T.BufferAttribute(new Float32Array(seeds.length*3),3).setUsage(T.DynamicDrawUsage);
   beads.setAttribute('position',locations);
   const pearl=new T.PointsMaterial({color:0xe8ffff,map:fxMat.map,transparent:true,opacity:.91,blending:T.AdditiveBlending,depthWrite:false,size:.181});
   const drops=new T.Points(beads,pearl);drops.frustumCulled=false;scene.add(drops);
   let seq=0,last=-1;
   function footfalls(jump){
    const now=lightTime.value;
    if(!reduce&&now>=last+.092&&jump<.13){
     last=now;
     const a=s.x,b=s.d,verge=curve(clamp((abs(a)-1.37)/3.37,0,1));
     if(sample(a*.575,b*.31)+.26*sample(a*2.26,b*2.26)+.081*sample(a*9,b*9)+.37*verge+.137*sin(b*.32)>.755+(sea?.272-.122*verge:0)){
      for(let j=0;j<19;j++){
       const i=seq++%seeds.length,dir=i%2?1:-1;
       Object.assign(seeds[i],{age:0,t:now,x:a+offset.value+dir*(ride?.34:.18),v:dir*(1.3+2.96*fract(i*.613)),z:b-.35*fract(i*.53),lift:2.05+3.6*fract(i*.31)});
      }
     }
    }
    let cnt=0;
    for(const k of seeds)if(k.age<.46){
     const v=k.age=now-k.t,h=.06+v*(k.lift-v*12.5);
     if(h>.025)locations.setXYZ(cnt++,k.x-offset.value+v*k.v,h,(s.d-k.z)*.49)
    }
    drops.visible=cnt>0;beads.setDrawRange(0,cnt);locations.needsUpdate=true;
   }
   let step=0;
   return {render(jump){
    footfalls(jump);
    U.actor.value.set(s.x,jump>0||reduce?0:1);
    U.day.value=summer?.texture?.image?(ride?summer.opacity:1):0;
    U.moon.value=light?light.phase.night+.52*light.phase.dusk:0;
    U.gloss.value=ride?1-.83*(s.storm||0):.89;
    if(!sun.shadow.map)return;
    if(quality<=1&&step++%2)return;
    const h=camera.aspect>.97?144:272,w=clamp(Math.round(camera.aspect*h),112,344);
    if(w!==reflection.width||h!==reflection.height)reflection.setSize(w,h);
    camera.updateMatrixWorld();
    clip.position.copy(camera.position);clip.position.y=2*waterline-camera.position.y;
    camera.getWorldDirection(eye);eye.y*=-1;
    up.set(0,1,0).applyQuaternion(camera.quaternion);up.y=-up.y;clip.up.copy(up);
    clip.lookAt(eye.add(clip.position));clip.projectionMatrix.copy(camera.projectionMatrix);clip.updateMatrixWorld();
    U.vp.value.multiplyMatrices(clip.projectionMatrix,clip.matrixWorldInverse);
    const dest=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate=false;
    try{renderer.setRenderTarget(reflection);renderer.clear();renderer.render(scene,clip)}
    finally{renderer.setRenderTarget(dest);renderer.shadowMap.autoUpdate=auto}
   },destroy(){reflection.dispose();mat.dispose();pearl.dispose()}};
  }
  const pools=!run&&!parade?shorePools():null;
  const chase=ride?window.BOExpChase.create({makeWings:parade?null:()=>window.BONileWings({T,scene,frame,root,api,s,reduce,bend,markText,spray}),s,api,host,root,scene,T,camera,sky,sun,ambient,reduce,markText,spray,bar,boost,keyButton,label,detail,edge,fill}):null;
  const path=!ride?window.BOExpPassage({host,renderer,friend,keyButton,note,objs,segments,label,detail,fill,sky,bar,T,scene,camera,root,run,s,api,add,mesh,shadow,frame,hero,heroId,reduce,bend,prototypes,walls,scroll,lightTime,markText,spray,edge,boost,sun,bounce,ambient}):null;
  // Each optional challenge is keyed to existing track rows. No separate clock or input map.
  function trials(){
   const sat=x=>clamp(x,0,1),mix=(a,b,t)=>a+t*(b-a);
   const saved=s.courier||(s.courier={wins:0,paired:-1});
   const follow=new T.Vector3(),next=new T.Vector3();
   let swimming=false,lastRing=null;
   const owns=[],keep=o=>(owns.push(o),o),world=add(scene);
   let win=0,pulse=0,priorJump=0,settle=0,flick=0,stance=0,behind=-1e4;
   const teal=0x007581,midnight=0x092444,coral=0xca331e,linen=0xffefb9,amber=0xff9d13,aqua=0x5bffe9,pearl=0xfff8dc;
   const base=add(world),badge=add(base),halo=add(base),marker=add(world),guide=add(base);
   const fire=keep(new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,color:ride?0xffc530:run?0xff711f:0x29faff}));
   const targetLight=new T.Mesh(new T.TorusGeometry(1,.09,8,64),fire);halo.add(targetLight);
   const floorRing=new T.Mesh(new T.RingGeometry(.52,1,48),fire);
   floorRing.rotation.x=-PI/2;floorRing.scale.set(1.14,1.72,1);floorRing.position.y=.092;marker.add(floorRing);
   const burstClock={value:0},moon={value:0};
   // Directional shafts and air flecks use road coordinates, keeping both views in sync.
   const dustMat=keep(new T.PointsMaterial({map:fxMat.map,color:ride?0xffee8a:run?0xffb445:0x78ffff,size:ride?.237:run?.182:.22,depthWrite:false,transparent:true,blending:T.AdditiveBlending}));
   const N=176,buf=new T.BufferAttribute(new Float32Array(N*3),3).setUsage(T.DynamicDrawUsage);
   const floaters=new T.Points(new T.BufferGeometry().setAttribute('position',buf),dustMat);
   floaters.frustumCulled=false;floaters.visible=!reduce;world.add(floaters);
   const uvMat=keep(new T.ShaderMaterial({
    uniforms:{phase:burstClock,charge:moon,hue:{value:new T.Color(ride?0xffd875:run?0xff982f:0x65f7ff)}},
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 q;uniform float phase,charge;uniform vec3 hue;
    void main(){
     float i=q.x+.34*q.y+.014*sin(phase*.51);
     float band=.45+.32*sin(i*47.+phase*.16)+.23*sin(77.*i-.4*phase);
     float window=smoothstep(.12,.47,q.x)*(1.-smoothstep(.52,.92,q.x));
     float cut=smoothstep(.0,.38,q.y)*(1.-smoothstep(.77,1.,q.y));
     float light=(.53+charge*.8)*window*cut*(.042+.287*band*band);
     gl_FragColor=vec4(hue,light);
    }`
   }));
   const sheets=[];
   const rayGeo=new T.PlaneGeometry(17,14);
   for(let i=0;i<4;i++){const plane=new T.Mesh(rayGeo,uvMat);world.add(plane);sheets.push(plane)}
   // A winged solar torc, with double enamel rim and inset sun stones.
   const pinions=[];
   if(ride){
    mesh(badge,p=>{
     for(let i=0;i<36;i++){
      const a=i*tau/36,b=a+tau/72;
      p(cube,i%3?teal:coral,2.46*cos(a),2.46*sin(a),0,.31,.46,.27,0,0,a);
      p(cube,amber,2.46*cos(b),2.46*sin(b),.03,.36,.06,.31,0,0,b);
     }
     for(const r of [2.29,2.64])p(rim,amber,0,0,.04,r/.46,r/.46,1.37);
    });
    mesh(badge,p=>{
     for(let i=0;i<36;i++){
      const a=i*tau/36;
      p(rock,i%3?linen:aqua,2.46*cos(a),2.46*sin(a),.16,.163,.17,.18,0,0,a);
     }
     p(rim,pearl,0,0,.12,4.86,4.86,.67);
    },true);
    mesh(guide,p=>{
     for(const k of [-1,1])p(cube,pearl,.23*k,-.06,.31,.62,.146,.125,0,0,-k*.69);
    },true);
    for(const k of [-1,1]){
     const wing=add(base,2.32*k,.43,0);pinions.push({wing,k});
     mesh(wing,p=>{
      for(let j=0;j<14;j++){
       const u=j/13,x=k*(.08+2.78*u),h=.65+1.04*sin(u*2.57)-.82*u;
       p(rock,j%2?midnight:teal,x,1.31*u-h*.42,-u*.23,.47,h,.245,0,0,-k*(.44+.67*u));
       p(rock,j%3?aqua:coral,x,1.31*u-h*.25,.13-u*.23,.31,h*.57,.156,0,0,-k*(.44+.67*u));
       p(rock,amber,x,.11+1.34*u,-u*.23,.51,.23,.33,0,0,.49*k);
      }
      p(ball,amber,0,0,.34,.74,.74,.39);p(ball,coral,0,0,.47,.56,.56,.31);
     });
    }
    halo.scale.setScalar(2.14);
   }
   // A descending lattice and two inlaid pressure switches. The crossbar falls behind the runner.
   let plate,gate,shutter,dustGate;
   const winches=[],pennants=[];
   if(run){
    gate=add(world);shutter=add(gate);plate=add(badge);
    mesh(plate,p=>{
     for(let i=0;i<4;i++)p(tub,[midnight,amber,teal,midnight][i],0,.054+i*.022,0,2.54-.195*i,.041,2.54-.195*i);
     for(let i=0;i<18;i++)p(rock,i%3?pearl:coral,1.13*sin(i*tau/18),.114,1.13*cos(i*tau/18),.16,.1,.16);
    });
    mesh(plate,p=>{for(let j=0;j<2;j++)for(const k of [-1,1])p(cube,0xcffff1,k*.29,.143,.49*j-.21,.77,.062,.16,0,-k*.48)},true);
    base.scale.set(1,.98,1.44);halo.rotation.x=-PI/2;halo.position.y=.16;halo.scale.setScalar(1.04);
    mesh(gate,p=>{
     for(const k of [-1,1]){
      const x=4.99*k;
      p(cube,0x612d1a,x,3.22,0,.89,6.56,1.01);
      for(let j=0;j<8;j++)p(cube,j%2?0x803120:0x99411e,x,.41+j*.77,0,1.07,.73,1.25);
      for(const y of [.53,1.05,4.59,5.66,6.31])p(cube,amber,x,y,0,1.27,.16,1.38);
      for(const a of [-1,1]){
       p(cube,midnight,x,3.17,a*.655,.71,2.49,.052);
       for(let i=-2;i<=2;i++)p(cube,i%2?amber:teal,x,3.16+i*.468,a*.693,.32,.32,.091,0,0,.785);
       p(cube,0x632118,x-k*.82,5.46,a*.57,.31,2.62,.36,0,0,-.8*k);
      }
      p(tub,amber,x,6.79,0,.14,2.03,.14);
      p(cone,amber,x,7.92,0,.27,.53,.27);
      p(cube,coral,x+k*.53,7.14,0,1.03,1.01,.116,0,-.19*k,.094*k)
     }
     for(let j=0;j<4;j++)p(cube,[amber,coral,midnight,amber][j],0,6+j*.234,0,11.68,.246,1.52);
     for(let j=-11;j<=11;j++)p(cube,j%3?linen:teal,j*.465,6.36,.794,.241,.241,.09,0,0,.785);
    });
    for(const k of [-1,1]){
     const gear=add(gate,k*4.86,4.09,1.08);
     winches.push({gear,k});
     mesh(gear,p=>{
      p(tub,midnight,0,0,-.27,1.48,.35,1.48,PI*.5);
      p(rim,amber,0,0,0,1.64,1.64,1.55);
      p(rim,teal,0,0,.13,1.18,1.18,1.68);
      p(tub,amber,0,0,.04,.49,.56,.49,PI*.5);
      p(rock,coral,0,0,.29,.36,.36,.27);
      for(let j=0;j<10;j++){
       const a=j*tau/10;
       p(cube,amber,.78*sin(a),.78*cos(a),-.032,.19,.26,.188,0,0,-a);
       p(cube,linen,.38*sin(a),.38*cos(a),.039,.054,.36,.139,0,0,-a);
      }
     });
     const flag=add(gate,k*4.85,3.46,.941);
     pennants.push({flag,k});
     mesh(flag,p=>{
      p(cube,midnight,0,-1.12,0,1.07,2.36,.112);
      for(const i of [-1,1])p(cube,amber,i*.469,-1.12,.067,.065,2.37,.062);
      p(cube,midnight,0,-2.28,0,.754,.754,.112,0,0,.785);
      for(let j=0;j<3;j++)for(const i of [-1,1])p(cube,j===1?aqua:linen,i*.182,-.73-.54*j,.1,.49,.12,.052,0,0,-i*.63);
     });
    }
    mesh(shutter,p=>{
     for(let j=-8;j<=8;j++){
      p(cube,0x49202a,j*.54,2.63,0,.183,5.32,.224);
      p(cube,0x99472a,j*.54,2.69,.11,.099,5.14,.073);
      p(cone,amber,j*.54,.11,0,.33,.376,.32,PI);
     }
     for(let i=0;i<5;i++){
      p(cube,midnight,0,.59+i*1.13,0,9.2,.16,.35);
      for(let j=-8;j<=8;j++)p(rock,amber,j*.54,.59+i*1.13,-.177,.146,.15,.091)
     }
     for(const k of [-1,1])p(cube,0xae4333,0,2.68,.24,10.12,.21,.21,0,0,k*.49);
    });
    dustGate=new T.Mesh(new T.PlaneGeometry(12,4),uvMat);dustGate.position.y=1.54;gate.add(dustGate);
   }

   // Manta rays. Flexible pectoral fins join the head, taper into a diamond, then sweep backwards.
   let calf,mother,manta;
   if(sea){
    manta=function(parent,baby){
     const root=add(parent),P=[],C=[],I=[],W=36,L=16;
     const coat=keep(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:36,specular:0x449abb}));
     const clock={value:0};
     coat.onBeforeCompile=sh=>{
      sh.uniforms.t=clock;
      sh.vertexShader='uniform float t; varying vec3 manta;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        manta=position;float f=abs(position.x);
        transformed.y+=pow(f,1.37)*.297*sin(t-1.67*f-.71*position.z);
        transformed.z+=.094*f*f*cos(t-1.36*f);`);
      sh.fragmentShader='varying vec3 manta;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 body=vec2(abs(manta.x),manta.z);
        vec2 a=body*vec2(8.,6.)+.23*sin(body.yx*14.);
        float dots=1.-smoothstep(.086,.18,length(fract(a)-.5));
        float band=sin(body.x*16.+body.y*11.+.71*sin(5.*body.y));
        diffuseColor.rgb+=vec3(.19,.61,.58)*dots*smoothstep(.17,.72,body.x);
        diffuseColor.rgb*=1.+.09*band;
       `);
     };
     for(let i=0;i<=W;i++){
      const x=i/W*2-1,u=abs(x),z0=-1.06+1.23*Math.pow(u,1.19),z1=1.15-.98*Math.pow(u,.66);
      for(let j=0;j<=L;j++){
       const a=tau*j/L,f=.5+.5*cos(a);
       const y=(1-u)*(.064+.289*Math.exp(-10*u*u))*sin(a)*(.83+f*.33)+.081*u;
       P.push(x*2.29,y,mix(z1,z0,f));
       const col=new T.Color(j>=L/2?(baby?(i%3?0xff91a6:0xffbc8b):(i%3===0?0xb5fff8:0xe5faff)):j===L/2-1||u>.92?(baby?0xffb148:0x63fbee):baby?(u<.29?0xeb285f:0xc3154b):(u<.29?0x193c76:0x046686));
       C.push(col.r,col.g,col.b);
       const at=i*(L+1)+j;if(i&&j)I.push(at-L-2,at-1,at,at-L-2,at,at-L-1);
      }
     }
     const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(P,3)).setAttribute('color',new T.Float32BufferAttribute(C,3));
     g.setIndex(I);g.computeVertexNormals();root.add(new T.Mesh(g,coat));
     mesh(root,p=>{
      for(const k of [-1,1]){
       p(ball,baby?0xc53556:midnight,k*.44,.09,-.655,.35,.26,.432);
       p(ball,midnight,k*.515,.112,-.814,.18,.19,.17);
       p(ball,pearl,k*.54,.161,-.871,.058,.07,.06);
       p(ball,baby?amber:teal,k*.322,.006,-1.051,.169,.19,.56,-.16,k*.21);
       for(let i=0;i<5;i++)p(rock,0x2486a8,k*.16,-.266,-.615+i*.114,.178,.025,.052,.08,0,k*.142);
      }
      p(cone,baby?0x92204a:midnight,0,.052,1.716,.114,1.717,.119,1.45);
      p(ball,midnight,0,-.027,-1.031,.439,.068,.071);
     });
     return {root,clock}
    };
    calf=manta(world,true);mother=manta(world,false);
    mesh(badge,p=>{
     for(const side of [-1,1])for(let i=0;i<9;i++){
      const f=i/8,a=f*2.38+.18;
      p(rock,(i%2)?aqua:linen,side*1.47*sin(a),-1.5*cos(a),0,.155,.194,.142,0,0,-a*side);
     }
    },true);
    halo.scale.setScalar(1.36);
   }
   // A chain of luminous arrowheads bends to the chosen lane in world space.
   const glyph=new T.Group();world.add(glyph);
   mesh(glyph,p=>{for(const k of [-1,1]){
    p(cube,ride?0xffaf13:run?0x19ffe8:0xff75a5,k*.21,.091,0,.542,.04,.19,0,-k*.58);
    p(cube,0xfff4bf,k*.21,.115,0,.52,.012,.064,0,-k*.58);
   }},true);
   const line=[glyph];for(let i=0;i<6;i++){const a=glyph.clone();line.push(a);world.add(a)}
   const spot=new T.Sprite(keep(new T.SpriteMaterial({map:fxMat.map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:ride?0xffc648:run?0x62ffdc:0xffc989})));
   spot.scale.setScalar(ride?7:4);spot.position.z=-.56;base.add(spot);
   const posX=row=>lane*(row.items.find(pair=>pair[1]===(sea?'friend':'star'))?.[0]??0);
   function key(row){
    if(!row)return 0;
    const m=row.id%(ride?4:run?12:8);
    if(ride)return m===0?1:0;
    if(run){
     // On the harder tracks the second switch in pair two may be a fence.
     if(m===4&&!s.rows.some(q=>q.id===row.id+1&&q.items[0][1]==='star'))return 0;
     return m===0||m===4||m===9?1:m===1||m===5||m===10?2:0;
    }
    return m===0?1:m===2?2:0
   }
   function relevant(row){
    if(!row||row.passed)return false;
    const k=key(row);
    if(!k||!row.items.some(p=>p[1]===(sea?'friend':'star')))return false;
    return k===1||saved.paired===row.id;
   }
   function check(row,jump){

    if(ride)lastRing=row;
    const k=key(row),close=abs(s.x-posX(row))<1.26;
    const success=close&&(ride?jump>=.88:run?jump<.42&&!s.runaway.catch&&!s.runaway.fail:true);
    if(!success){saved.paired=-1;return}
    if(!ride&&k===1){
     saved.paired=row.id+(sea?2:1);
     pulse=.91;api.fx('good');spray(16,true);
     markText(run?'발판 하나! 다음 발판으로':'아기 가오리가 따라와!');
     return
    }
    saved.paired=-1;win=ride?1.47:run?1.73:2.48;saved.wins++;
    const bonus=ride?35:run?46:50;
    api.add(bonus);api.fx('win');spray(38,true);
    if(ride){
     s.gap=max(0,s.gap-7);s.charge=max(0,s.charge-1.35);
     markText('태양 고리!  7m 더 가까이  +35');
    }else if(run){
     s.runaway.barrier=1.19;behind=row.d;
     markText('문을 닫았어!  병거 지연  +46')
    }else{
     s.safe=1;
     markText('가오리 가족 상봉!  보호막  +50')
    }
   }

   function animate(dt,t,here,jump,speed,lean){
    const u=reduce?0:t;
    win=max(0,win-dt);pulse=max(0,pulse-dt);
    const flash=reduce?0:sat(win+.5*pulse);
    const clearing=ride&&lastRing&&s.d-lastRing.d<4.6;
    const q=clearing?lastRing:s.rows.find(relevant),target=q?.d||0,range=q?target-s.d:1e3;
    const x=q?posX(q):0,z=bend(target)-here+x;
    const gateRow=run&&s.rows.find(r=>!r.passed&&key(r)===2&&r.items[0][1]==='star');
    const bearing=range/max(1,speed),approach=range<(ride?52:run?38:48),aligned=q&&abs(x-s.x)<1.29;
    let help='';
    if(q&&approach&&!clearing){
     const next=s.rows.find(r=>!r.passed),k=key(q),dir=x-s.x>1.28?'오른쪽':x-s.x< -1.28?'왼쪽':'앞';
     if(ride&&next===q){
      help=!aligned?dir+' 태양 고리로 가자!':s.jump>0?'고리 가운데로!':bearing<.88?'지금 점프! 고리를 통과해 봐':'태양 고리 앞에서 점프!';
     }else if(run&&next===q&&!s.runaway.catch&&!s.runaway.fail&&s.gap>3.8){
      help=k===1?'청록 발판 두 개를 밟아 문을 닫자!':dir+'의 발판을 밟아 병거를 막자!';
     }else if(sea&&next===q){
      help=k===1?dir+'의 아기 가오리를 만나자!':dir+'의 엄마 가오리에게 데려다줘!';
     }
    }
    challengeHint(help);
    boost.classList.toggle('rw-sun-ready',!!(ride&&q&&!clearing&&aligned&&bearing<.88&&s.jump===0&&s.cool===0&&!s.flight?.air));
    base.visible=marker.visible=approach;
    const lit=reduce?.5:.5+.5*cos(u*6.53);
    if(approach){
     const y=ride?4.09:run?0:3.53;
     base.position.set(z,y,-range);
     marker.position.set(z,0,-range);
     fire.opacity=.49+.27*lit;
     spot.material.opacity=run?.29:.33+.15*lit;
     if(ride){
      badge.rotation.z=.136*u;guide.visible=range>5;
      spot.material.opacity*=sat(range*.15);
      base.scale.setScalar(clearing&&!reduce?1+.44*sat(-range/4.6):1);
      halo.scale.setScalar(2.03+.12*lit);
      for(const {wing,k} of pinions)wing.rotation.z=k*(.057+.218*sin(u*4.91));
     }
     if(sea)badge.rotation.z=.88*u;
    }
    for(let j=0;j<line.length;j++){
     const piece=line[j],d=range-.99-j*1.38;
     piece.visible=approach&&d>.65&&(!sea||key(q)===1||d<18.2);
     if(!piece.visible)continue;
     piece.position.set(x+bend(s.d+d)-here,0,-d);
     piece.rotation.y=-Math.atan2(bend(s.d+d+1)-bend(s.d+d-1),2);
     piece.scale.setScalar(1+.16*cos(j+u*7.6));
    }
    if(run){
     const dropping=s.d-behind<25,at=dropping?behind:gateRow?.d;
     gate.visible=at!==undefined&&at-s.d<65;
     if(gate.visible){
      const dz=s.d-at;
      gate.position.set(bend(at)-here,0,dz-.9);
      gate.rotation.y=-Math.atan2(bend(at+3)-bend(at-3),6);
      const f=dropping?sat((dz-1.46)/3.93)*sat((s.gap+1.57-dz)/2.92):0;
      for(const {gear,k} of winches)gear.rotation.z=k*(reduce?0:f*5.7+.86*u);
      for(const {flag,k} of pennants)flag.rotation.set(-.25-.14*sin(u*6.1+k),.13*sin(u*4.24-k),k*.067);
      shutter.position.y=reduce?(f>.7?0:5.29):5.29*(1-f*f)+.17*max(0,sin((dz-5.39)*2.23))*sat(7.21-dz)*sat(dz-5.39);
      // A closed gate behind the player belongs only in the rear-view camera.
      shutter.visible=f>0;for(const part of shutter.children)part.layers.set(6);
      dustGate.visible=!reduce&&dropping&&f>.59;
      dustGate.scale.set(1,max(.1,sat((dz-5.03)/4)*1.6),1);
     }
    }
    if(sea){
     const returning=saved.paired>=0,success=win>0;
     const baby=calf.root,adult=mother.root;
     baby.visible=approach||returning||success;
     adult.visible=returning||success;
     calf.clock.value=u*4.7+2.8;mother.clock.value=u*2.61;
     if(success){
      const f=1-win/2.48,dir=saved.wins%2?1:-1;
      const xpos=dir*(2.42+3.89*f),y=3.07+1.15*sin(3.02*f);
      adult.position.set(xpos,y,-4.3-3.1*f);adult.rotation.set(.49,dir*-.946,-dir*.57);
      baby.position.set(xpos-1.11*dir,y-.88,-2.8-3.1*f);baby.rotation.set(.48,dir*-.97,-dir*.57);
     }else if(returning){
      adult.position.set(z,4.29+.34*sin(u*2.86),-range-2.83);
      adult.rotation.set(-.046,PI-.31*cos(u*1.6),.17*cos(u*2.3));
      next.set(s.x>1.16?s.x-1.64:s.x+1.64,1.71+.39*sin(u*4.12),-.13);
      if(!swimming||reduce)follow.copy(next);else follow.lerp(next,1-Math.exp(-dt*8));
      baby.position.copy(follow);
      baby.rotation.set(.09*sin(u*3.72),.129*sin(u*2.613),.26*sin(u*4.01));
     }else if(approach){
      baby.position.set(z,3.51+.24*sin(u*3.38),-range);
      baby.rotation.set(-.16,PI+.38*sin(u*1.97),.25*sin(u*2.1));
     }
     swimming=returning;
     adult.scale.setScalar(1.28);baby.scale.setScalar(returning?.54:.632);
     const tide=.5+.5*cos(s.d*.021);
     scene.fog.color.setRGB(.46+.22*tide,.76+.17*tide,.99);
     bounce.color.setHex(0x68fff8);bounce.intensity=.19+.14*tide+.19*flash;
    }
    // Light shafts pass across the road and the airborne glitter moves with its local wind.
    burstClock.value=u;moon.value=flash;
    for(let j=0;j<sheets.length;j++){
     const plane=sheets[j],d=((j*14.89+61-s.d%59.56)%59.56)-3;
     plane.position.set(bend(s.d+d)-here+(j%2?-2.8:3.8),4.29,-d);
     plane.rotation.y=(j%2?-.31:.34);
     plane.scale.x=j%2?-1:1;
     plane.visible=d>1.3&&d<51;
    }
    if(!reduce){
     dustMat.opacity=.67+.17*flash;
     for(let i=0;i<N;i++){
      const d=((i*19.043-s.d%43+43)%43)-3.2,a=u*(.39+.26*sin(i))+i;
      const side=i%2?1:-1,p=(i*.618+u*.25)%1;
      let lateral=side*(2.19+2.83*sin(i*7.095)+1.53*sin(a));
      let y=(sea?6.68:4.53)*p+.29*sin(a*4);
      if(run&&s.d-behind<25&&i<64){const f=sat((s.d-behind-5)*.15);
       lateral=4.27*cos(i);y=f*2.8*(1+.41*sin(i*1.24))-.49;
       buf.setXYZ(i,bend(behind)-here+lateral,y,s.d-behind-1.3+1.1*sin(i*2));continue}
      buf.setXYZ(i,bend(s.d+d)-here+lateral,y,-d)
     }
     buf.needsUpdate=true;
    }
    // Landing uses a short compression/rebound. The shoulders counter-steer against the feet.
    const bendY=clamp((bend(s.d+7)-2*here+bend(s.d-7))*.21,-.16,.16);
    if(priorJump>.03&&jump<=.03)settle=.38;
    priorJump=jump;settle=max(0,settle-dt);
    const punch=sin(PI*settle/.38),impact=sat(s.slow*1.35);
    stance+=(clamp(lean*.047,-1,1)-stance)*(1-Math.exp(-dt*13));
    flick+=((s.power>0?1:0)-flick)*(1-Math.exp(-dt*7));
    if(!reduce){
     const load=.12*punch+.049*impact,arc=sat(jump/2);
     frame.scale.y=1-load*.36;
     frame.rotation.z+=-.107*stance-.36*bendY;
     frame.rotation.x=ride?.131*arc*(s.jump>.47?1:-1)-load*.54:.089*arc-.039*punch;
     const bones=friend.parts;
     bones.head.rotation.y-=.29*stance+.14*bendY;
     bones.head.rotation.x-=.076*punch;
     if(!ride){
      bones.chest.rotation.z+=stance*.176;
      bones.chest.rotation.x+=.15*punch+.044*flick;
      if(sea&&saved.paired>=0){
       const k=follow.x<s.x?1:-1;
       const hand=bones.arms.find(a=>a.side===k);
       if(hand){hand.sh.rotation.z=k*1.22;hand.sh.rotation.x=-.52;hand.el.rotation.x=-.49}
       bones.head.rotation.y+=.43*k;
      }
     }
     camera.position.y-=punch*.083;
     camera.rotation.z-=stance*.012;
    }
   }
   return {check,relevant,animate,manta,destroy(){for(const mat of owns)mat.dispose()}}
  }

  // Optional techniques use a single control in the thumb area. Only plain numbers in the save.
  // The caller still owns all ten-minute timing, lane movement and existing actions.
  function feature(){
   const sat=x=>clamp(x,0,1),ease=x=>sat(x)**2*(3-2*sat(x)),mix=(a,b,x)=>a+(b-a)*x;
   const d=s.duet||(s.duet={left:0,wait:0,hit:0,wins:0,relay:0,opened:0});
   const own=[],keep=a=>(own.push(a),a);
   let ready=false,praise='';
   const group=add(scene),hot=new T.Color(run?0xff542c:sea?0x31dcff:0xffae16);
   const navy=0x102242,amber=0xffb124,pearl=0xfff5c5,lagoon=0x0a978d;
   const baseName=ride?'이어달리기':run?'숙이기':'파도 타기';
   const key=keyButton('rw-feat','',use,baseName+' (F)');
   const icon=node('rw-seal'),title=node('rw-move'),caption=node('rw-tap');
   const symbol=ride?'M2 4l10 8L2 20M12 4l10 8-10 8':run?'M3 5l9 9 9-9M3 20h18':'M1 16q4-6 10-2t12-3M4 10q6-11 15-6-4 1-3 6';
   icon.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+symbol+'"/></svg>';
   key.append(icon,title,caption);
   styles.textContent+=`
    .ex-ten .runway .rw-key.rw-feat{--rune:#acf7ff;position:absolute;right:3%;bottom:calc(3% + var(--key) + 13px);border-radius:16px;width:clamp(83px,23vw,116px);height:62px;min-height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:clamp(14px,3.6vw,18px)/1.05 var(--f-display);letter-spacing:-.3px;z-index:6;color:#faffff;background:linear-gradient(152deg,#255275ef,#081e3af8);border:1.7px solid #bdeaff;padding:2px 1px;box-shadow:inset 0 0 0 2px #fffbce30,0 3px 0 #061a2fe6}
    .ex-ten .rw-key.rw-feat .rw-tap{font:12px/1.2 var(--f-display);color:var(--rune)}
    .ex-ten .rw-key.rw-feat .rw-seal{display:grid;place-items:center;position:absolute;top:-10px;right:-4px;background:#092947;color:var(--rune);border:1px solid var(--rune);box-shadow:0 1px 2px #09254d55;width:24px;height:24px;border-radius:50%}
    .ex-ten .rw-key.rw-feat.now{--rune:#ffe690;color:#fffce1;background:linear-gradient(151deg,#127e78,#064545);border-color:#fff6ad;box-shadow:0 2px 0 #041e33,0 0 12px #77fcda80}
    .ex-ten .rw4 .rw-key.rw-feat.now{background:linear-gradient(150deg,#b43467,#601c63);--rune:#fff1af}
    .ex-ten .rw-key.rw-feat.active{background:linear-gradient(148deg,#fff9c4,#ffbf33);color:#482319;--rune:#7a3314}
    .ex-ten .rw-key.rw-feat.active .rw-seal{--rune:#ffd864}
    @media(hover:hover){.ex-ten .rw-key.rw-feat .rw-tap:before{content:"F · "}}
    @media(max-height:500px){.ex-ten .runway .rw-key.rw-feat{right:3%;bottom:calc(3% + 64px);font-size:14px;width:89px;height:46px;border-radius:13px}.ex-ten .rw-key.rw-feat .rw-tap{font-size:11px}}
   `;
   const span=ride?6.25:run?1.32:5.65,delay=ride?15.4:run?2.35:13.5;
   const can=()=>d.wait<=.001&&(!run||!s.runaway.catch&&!s.runaway.fail&&s.jump<=.05);
   function use(){
    if(locked||host.inert||!can())return;
    d.left=span;d.wait=delay;d.hit=0;d.opened++;
    api.fx('good');spray(19,true);friend.express('smile',.84);
    markText(ride?'친구와 별 두 개를 모아!':run?'낮게 미끄러져!':'파도를 타고 가족을 모아!');
   }
   function resolve(type){
    if(!d.left)return;
    if(run){
     if(type!=='slide'||d.hit)return;
     d.hit++;d.wins++;api.add(30);s.runaway.energy=min(1,s.runaway.energy+.49);
     s.runaway.fast=max(.59,s.runaway.fast);
     markText('낮은 문 통과!  +30');
    }else{
     if(type!==(ride?'star':'friend'))return;
     d.hit++;
     if(d.hit!==2)return;
     d.wins++;api.add(ride?28:32);
     if(ride){
      s.gap=max(0,s.gap-4.2);d.relay=.98;
      praise='이어달리기 성공!  +28'
     }else{
      s.cool=0;praise='파도 구조 성공!  +32'
     }
    }
    api.fx('win');spray(31,true)
   }
   function impact(row,jump){
    if(!d.left||run)return false;
    const part=row.items.find(([k])=>abs(s.x-lane*k)<(ride?1.34:1.42))?.[1];
    if(sea&&part==='stone'&&s.power<=0&&d.left>.235){
     row.passed=true;api.fx('good');spray(12,true);
     markText('파도를 타고 바위를 넘었어!');
     return true
    }
    if(ride&&part==='star')resolve('star');
    if(sea&&row.items[0][1]==='friend'&&(part==='friend'||s.power>0))resolve('friend');
    return false
   }
   const N=76,streamG=new T.BufferGeometry(),streamP=new T.BufferAttribute(new Float32Array(N*3),3).setUsage(T.DynamicDrawUsage);
   streamG.setAttribute('position',streamP);
   const stream=new T.Points(streamG,keep(new T.PointsMaterial({color:hot,map:fxMat.map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,size:sea?.33:.46})));
   stream.frustumCulled=false;group.add(stream);
   let pose=()=>{},end=()=>{},distance=1e3,drive=0;
   if(ride){
    // A second articulated dromedary with a different rider and tack. A wide approach
    // gives way to a side-by-side gallop while leaving the centre lane clear.
    const buddy=add(group),rider=window.BO3D.models.trioKid(['choeon','hyu','onwoo'][(heroId+1)%3],{lite:true});
    buddy.add(rider.group);rider.group.rotation.y=PI;
    const camel=window.BOExpCamel(buddy,rider,{T,shadow,reduce,companion:true});
    const sails=[],clothM=keep(new T.ShaderMaterial({
     side:T.DoubleSide,uniforms:{clock:lightTime},
     vertexShader:`uniform float clock;varying vec2 q;varying float gloss;
     void main(){
      q=uv;vec3 p=position;
      float bend=sin(q.x*3.1415926),wind=clock*4.9+q.x*22.+q.y*2.56;
      p.y+=bend*(-.84+.192*sin(wind)+.13*sin(clock*2.62+q.y*9.));
      p.z+=bend*.21*sin(wind*1.4);
      gloss=.83+.11*sin(wind+.45)+.095*sin(q.x*52.+clock*4.-q.y*1.5);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
     fragmentShader:`varying vec2 q;varying float gloss;
      void main(){
       vec2 st=q*vec2(17.,4.);
       float a=abs(fract(st.x)-.5)+abs(fract(st.y)-.5);
       vec3 col=mix(vec3(.03,.184,.341),vec3(.02,.563,.632),step(.5,fract(q.x*8.5)));
       float y=abs(q.y-.5);
       if(a<.21)col=vec3(.998,.636,.13);
       if(y>.33)col=vec3(.741,.089,.093);
       if(y>.446||abs(y-.32)<.024)col=vec3(1.,.773,.287);
       gl_FragColor=vec4(gloss*col,1.);
      }`
    }));
    const mast=add(group);
    const sail=new T.Mesh(new T.PlaneGeometry(10.68,3.72,64,13).rotateX(-PI/2),clothM);
    sail.position.y=7.28;mast.add(sail);
    mesh(mast,p=>{
     for(const k of [-1,1]){
      p(tub,navy,k*5.34,3.63,0,.153,7.6,.153);
      p(tub,amber,k*5.34,6.45,0,.234,1.18,.234);
      p(cone,amber,k*5.34,7.81,0,.53,1.12,.53);
     }
     for(let j=-11;j<=11;j++){
      const h=7.29-.83*cos(j*.138);
      p(tub,amber,j*.446,h-.24,1.81,.031,.618,.031);
      p(rock,j%2?amber:lagoon,j*.446,h-.49,1.838,.156,.39,.156);
     }
    });
    sails.push(mast);
    const second=mast.clone();sails.push(second);group.add(second);
    const source=new T.Vector3(),goal=new T.Vector3();
    const satchel=add(group);
    mesh(satchel,p=>{
     p(tub,0x17406d,0,0,0,.142,.74,.14,.19);
     for(const k of [-1,1]){
      p(tub,amber,0,k*.34,0,.17,.093,.17);
      p(rock,lagoon,0,k*.445,0,.215,.146,.215);
     }
     for(let j=-2;j<=2;j++)p(tub,pearl,0,j*.082,0,.15,.031,.151);
    });
    const beacon=add(group);
    mesh(beacon,p=>{
     for(const k of [-1,1])p(cube,0xffe487,.08*k,0,0,.276,.068,.04,0,0,k*.63);
    },true);
    let crossing=1,reins=0,flank=1;
    pose=(dt,t,here,jump,lean,speed,u,b)=>{
     for(const [i,m] of sails.entries()){
      const dz=((i*67+61+134-s.d%134)%134)-6.5;
      m.visible=dz<76;
      m.position.set(bend(s.d+dz)-here,0,-dz);
      m.rotation.y=-Math.atan2(bend(s.d+dz+2)-bend(s.d+dz-2),4);
     }
     const approach=ease((t-.4)/2.2);
     const phase=d.wait===0?1:ease((7.36-d.wait)*.74);
     const on=d.left>3?1:b+phase*(1-b);
     buddy.visible=on>.001||t<5;
     satchel.visible=beacon.visible=buddy.visible;
     if(!buddy.visible)return;
     // Split wide when the hero switches lanes to keep the children distinct.
     if(s.lane>0)crossing=-1;else if(s.lane<0)crossing=1;else if(t>2.44)crossing=-1;
     flank+=(crossing-flank)*(1-Math.exp(-dt*6.6));
     const lateral=clamp(s.x+flank*(1.92+.26*cos(u*2.54)),-3.51,3.51);
     const depth=-(1.81-1.27*approach+.53*cos(u*1.84)+.42*b)+9*(1-on)-3.07*(1-Math.abs(flank))+3.7*(1-approach);
     reins+=(clamp(lean,-23,23)-reins)*(1-Math.exp(-dt*8));
     buddy.position.set(lateral+bend(s.d-depth)-here,jump*.83,depth);
     buddy.rotation.set(.084*jump*(s.jump>.4?1:-1),clamp(-reins*.011,-.28,.28)+.044*sin(u*1.54),-.046*reins/18);
     buddy.scale.setScalar(.87+.042*b);
     camel.update(dt,speed*1.037,jump*.83,reins,b>.15,u+.89);
     const face=rider.parts.head;
     face.rotation.y+=crossing*(.398+.21*cos(u*2.63))*(1-.41*b);
     rider.parts.chest.rotation.y+=crossing*.23*(1-b);
     const send=d.relay?1-d.relay:0;
     const to=friend.parts.arms.find(a=>a.side===-crossing),from=rider.parts.arms.find(a=>a.side===crossing);
     from.wr.getWorldPosition(source);to.wr.getWorldPosition(goal);
     satchel.position.copy(source).lerp(goal,send);satchel.position.y+=.052+.96*sin(PI*send);
     satchel.rotation.set(.21,0,.31*crossing+send*PI*2);
     satchel.visible=d.hit<2||d.relay>0;
     beacon.position.copy(buddy.position);beacon.position.y+=3.89+.15*sin(u*3.57);
     beacon.rotation.z=PI;
     if(!reduce){
      if(t<2.4){
       // Pull along the lens, not the road. Otherwise the orbit cuts the rider out on phones.
       const pull=1-ease((t-1.32)/1.08);
       camera.position.z+=cos(camera.rotation.y)*1.72*pull;
       camera.position.x+=sin(camera.rotation.y)*1.72*pull;
      }
      friend.parts.head.rotation.y-=crossing*.21*(1-b);
      frame.rotation.z+=.044*sin(u*6.2)*b;
      const reveal=ease((t-1.71)/1.14)*sat(on);
      camera.position.x+=crossing*(ratio<.8?.58:.77)*reveal;
      camera.position.z+=reveal*(.58+b*.64);
     }
     drive=abs(1.2-b);
    };
    end=()=>{camel.destroy();rider.group.traverse(o=>{if(o.material?.name?.startsWith('trio-face-'))o.material.dispose()})};
   }

   if(run){
    // The ribbons form a slalom immediately after the two pressure switches.
    // They swing up at contact: a missed slide cannot take a heart or damage a save.
    const bridge=add(group),curtain=add(bridge,0,5.63,0);
    const velvet=0x702256,plum=0x360d47,ruby=0xd83952;
    mesh(bridge,p=>{
     for(const k of [-1,1]){
      const x=k*4.19;
      for(let j=0;j<7;j++){
       p(cube,j%2?0x7f3943:0xad4f3c,x,.44+j*.855,0,.78,.86,1.13);
       p(cube,0xf4a14b,x,.048+j*.855,0,.845,.085,1.21)
      }
      for(const j of [1.04,4.83,5.37,5.98])p(cube,0xfaba41,x,j,0,1.06,.144,1.39);
      p(tub,navy,x,6.78,0,.19,1.85,.19);
      p(cone,amber,x,7.77,0,.47,.74,.47);
      for(let i=0;i<3;i++){
       p(cube,plum,x,2.18+i*.81,.598,.51,.51,.117,0,0,PI/4);
       p(cube,lagoon,x,2.18+i*.81,.679,.314,.314,.094,0,0,PI/4);
      }
     }
     for(let i=0;i<3;i++)p(cube,[amber,plum,amber][i],0,5.66+i*.19,0,9.9,.19,1.02);
     for(let i=-8;i<=8;i++)p(cube,i%2?pearl:ruby,.52*i,5.85,.515,.244,.244,.056,0,0,PI/4);
    });
    mesh(curtain,p=>{
     for(let i=-8;i<=8;i++){
      const c=i%2?velvet:plum,x=i*.443,y=-3.36-.261*cos(i*.76);
      p(cube,c,x,y*.5,0,.453,-y,.104);
      p(cube,amber,x,y+.198,.057,.436,.099,.039);
      p(cube,ruby,x,y+.411,.057,.438,.208,.041);
      p(cone,c,x,y-.134,0,.438,.356,.113,PI);
      p(rock,amber,x,y-.289,0,.158,.189,.143);
     }
     for(let j=-7;j<=7;j++)p(cube,j%3?amber:pearl,j*.466,-.36,.067,.289,.289,.059,0,0,.785);
     for(let j=-1;j<=1;j++){
      const x=j*lane;
      p(cube,0x102543,x,-2.01,.101,1.36,1.36,.035,0,0,.785);
      for(const k of [-1,1])for(let i=0;i<2;i++)p(cube,i?amber:pearl,x+.289*k,-1.81-.36*i,.167,.768,.175,.073,0,0,k*.61);
     }
    });
    mesh(bridge,p=>{
     for(const k of [-1,1])for(let i=0;i<12;i++){
      const x=k*(3.63-.14*sin(i*.695)),z=i*1.089;
      p(cube,i%3?0xffd150:0xff5797,x,.09,z,.12,.04,.94)
     }
    },true);
    const tiles=new T.Group();bridge.add(tiles);
    mesh(tiles,p=>{
     for(let i=-1;i<=1;i++)for(let j=0;j<5;j++){
      for(const k of [-1,1])p(cube,j>=3?0xf3458f:amber,i*lane+k*.27,.107,j*1.79+1.13,.688,.052,.195,0,-k*.55)
     }
    },true);
    // A moving wall of wind in the upper canyon. Two nested, twisted surfaces enclose
    // an instanced spiral of sandstone fragments. Never used as a collision zone.
    const dust=add(group);
    const fogM=keep(new T.ShaderMaterial({
     uniforms:{clock:lightTime},transparent:true,depthWrite:false,side:T.DoubleSide,
     vertexShader:`uniform float clock;varying vec2 q;
      void main(){
       q=uv;vec3 p=position;float h=q.y;
       float r=.52+pow(h,1.69)*5.36+.24*sin(q.x*12.566-h*11.+clock*2.63);
       p.xz*=r;
       p.x+=h*(2.08*sin(4.*h+1.31*clock)-1.52);
       p.z+=.79*sin(6.1*h-clock);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
     fragmentShader:`varying vec2 q;uniform float clock;
      void main(){
       float y=q.y,x=6.283185*q.x-clock*2.66;
       float a=sin(3.*x+y*21.+sin(x*3.-y*16.)+4.51*sin(6.*y-clock));
       float b=sin(x*5.+y*84.+3.*a+clock*4.7);
       float c=sin(14.*x+y*181.+b*1.71);
       float h=clamp(.47+.24*a+.18*b+.09*c,0.,1.);
       vec3 ink=mix(vec3(.49,.137,.077),vec3(1.,.681,.321),h);
       ink+=vec3(.24,.14,.03)*smoothstep(.84,.944,h);
       float taper=smoothstep(.0,.14,y)*(1.-smoothstep(.72,1.,y));
       gl_FragColor=vec4(ink,(.16+.39*h)*taper);
      }`
    }));
    const funnel=new T.Mesh(new T.CylinderGeometry(1,1,19,38,41,true),fogM);
    funnel.position.y=9;funnel.frustumCulled=false;dust.add(funnel);
    const small=funnel.clone();small.scale.set(.83,.97,.79);dust.add(small);
    const stones=keep(new T.InstancedMesh(new T.DodecahedronGeometry(.5,0),keep(new T.MeshLambertMaterial({color:0xce6133})),78));
    const cursor=new T.Object3D();dust.add(stones);stones.frustumCulled=false;
    const storm=(here,u)=>{
     const cycle=132,road=(s.d+28)%cycle-18;
     dust.position.set(bend(s.d-road)-here-1.26,0,road);
     dust.visible=road<54;
     if(!dust.visible)return;
     dust.scale.setScalar(.81+.31*ease(road/25));
     small.rotation.y=u*.94;
     for(let j=0;j<78;j++){
      const f=(u*.153+j*.618)%1,angle=j*17.17-u*3.7;
      const r=.87+f*f*6.78;
      cursor.position.set(Math.sin(angle)*r+f*(1.97*sin(4.*f+1.31*u)-1.52),f*16.91,cos(angle)*r);
      cursor.rotation.set(u*3.78+j*7.3,angle,.72*angle);
      const h=(.09+.39*((j*.734)%1))*sin(f*PI);
      cursor.scale.set(h*.7,h,h*1.26);cursor.updateMatrix();stones.setMatrixAt(j,cursor.matrix)
     }
     stones.instanceMatrix.needsUpdate=true;
    };
    if(api.time()<1.05)friend.express('wonder',1.68);
    let deck=-1,turn=1;
    pose=(dt,t,here,jump,lean,speed,u,b)=>{
     storm(here,u);
     const row=s.rows.find(r=>r.id%6===2&&r.d-s.d>4.8&&!r.passed);
     const at=row?.d-11;
     distance=at-s.d;
     bridge.visible=!!row&&distance<78;
     if(bridge.visible){
      bridge.position.set(bend(at)-here,0,-distance);
      bridge.rotation.y=-Math.atan2(bend(at+2)-bend(at-2),4);
      const pulse=ease((4.05-distance)/3.91);
      curtain.rotation.x=reduce?0:.175+.084*sin(u*2.87)+pulse*(b>.32?.091:1.34);
      curtain.visible=distance>-.01&&(!reduce||distance>1.74||b>.32);
      tiles.visible=distance>0;
      if(distance<.44&&d.passed!==row.id){
       d.passed=row.id;
       if(d.left>.07&&!s.runaway.fail&&!s.runaway.catch&&jump<.14){
        resolve('slide');deck=.92
       }
      }
     }
     turn+=((s.x>0?-1:1)-turn)*(1-Math.exp(-dt*8));
     deck=max(0,deck-dt);
     if(jump>.14||s.runaway.catch||s.runaway.fail){b=0;d.left=0}
     const parts=friend.parts,H=friend.size.height;
     if(b>.001){
      const {rig,chest,head,arms,legs}=parts;
      rig.position.y=mix(rig.position.y,.46/2.84*H-legs[0].hip.position.y,b);
      chest.rotation.x=mix(chest.rotation.x,-.585,b);
      chest.rotation.y=mix(chest.rotation.y,-.47,b);
      chest.rotation.z=mix(chest.rotation.z,-.14,b);
      head.rotation.x=mix(head.rotation.x,.54,b);
      head.rotation.y=mix(head.rotation.y,.37,b);
      for(const [i,leg] of legs.entries()){
       leg.hip.rotation.x=mix(leg.hip.rotation.x,i?-1.405:-2.18,b);
       leg.hip.rotation.z=mix(leg.hip.rotation.z,i?.126:-.193,b);
       leg.knee.rotation.x=mix(leg.knee.rotation.x,i?.19:1.879,b);
       leg.foot.rotation.x=mix(leg.foot.rotation.x,i?.14:-.62,b);
       const arm=arms[i];
       arm.sh.rotation.x=mix(arm.sh.rotation.x,i?1.44:-.21,b);
       arm.sh.rotation.z=mix(arm.sh.rotation.z,arm.side*(i?.31:1.13),b);
       arm.el.rotation.x=mix(arm.el.rotation.x,-.37,b)
      }
      if(!reduce){
       const tilt=b*(ratio<1?.73:1);
       camera.position.y-=1.42*tilt;camera.position.z-=.78*tilt;
       camera.rotation.x+=.126*tilt;
       camera.rotation.z+=turn*.073*tilt;
       camera.fov+=4*b;camera.updateProjectionMatrix()
      }
     }
     if(!reduce&&bridge.visible){
      const near=ease((25-abs(distance))/24);
      bounce.color.setHex(0xff8cde);
      bounce.intensity=.25+.57*near+.83*deck;
     }
     drive=turn;
    };
   }

   if(sea){
    const water=add(group),wing=trialGame.manta(water,false),board=add(water),garden=[];
    const fuchsia=0xff4771;
    wing.root.scale.set(1.046,1.2,1.286);
    mesh(board,p=>{
     p(ball,navy,0,.37,.08,1.37,.228,1.83);
     p(ball,amber,0,.432,.08,1.28,.196,1.685);
     p(ball,lagoon,0,.478,.08,1.18,.15,1.53);
     for(const k of [-1,1]){
      for(let i=0;i<8;i++){
       const a=i*.34+.17;
       p(rock,i%2?amber:pearl,k*.571*sin(a),.473,.708*cos(a)+.094,.091,.095,.091);
      }
      for(let i=0;i<4;i++)p(cube,i%2?0xffb441:0xf84f4b,.22*k,.551,-.145+i*.149,.32,.024,.068,0,.47*k)
     }
    });
    const curlM=keep(new T.ShaderMaterial({
     transparent:true,side:T.DoubleSide,depthWrite:false,
     uniforms:{clock:lightTime},
     vertexShader:`uniform float clock; varying vec2 q;
      void main(){
       q=uv;
       vec3 at=position;
       at.y+=.043*sin(5.1*at.x+clock*8.+at.z*4.);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
      }`,
     fragmentShader:`uniform float clock;varying vec2 q;
      void main(){
       float x=abs(q.x-.5)*2.,d=1.-q.y;
       float a=x*4.+sin(q.y*17.+clock*4.);
       float h=sin(26.*x+4.*a+5.*sin(clock*5.+q.y*32.));
       float k=smoothstep(.24,.77,h);
       float lip=1.-smoothstep(.0,.14,abs(x-.41-.53*d-.063*sin(20.*q.y+clock*8.)));
       float fog=smoothstep(.0,.26,d)*(1.-smoothstep(.45,.98,d))*(1.-smoothstep(.75,1.,x));
       vec3 c=mix(vec3(.03,.72,.96),vec3(.86,1.,1.),.5*k+.5*lip);
       gl_FragColor=vec4(c,(.53+.27*k+.41*lip)*fog);
      }`
    }));
    const curl=new T.Mesh(new T.PlaneGeometry(5.7,6.3,17,31).rotateX(-PI/2),curlM);
    water.add(curl);curl.position.set(0,-.204,1.84);
    // Reefs on both walls. The branching and floral tips are drawn once, all instances share geometry.
    const fan=add(group),sprig=add(fan);
    mesh(sprig,p=>{
     function coral(x,y,z,a,h,j){
      const k=sin(a)*h,b=cos(a)*h;
      p(tub,j===0?0xff8a32:j===1?fuchsia:0xf24748,x+.5*k,y+.5*b,z,.075+j*.047,h+.02,.075+j*.047,0,0,-a);
      const X=x+k,Y=y+b;
      if(j>0){
       coral(X,Y,z+.048,a-.5,h*.67,j-1);
       coral(X,Y,z-.047,a+.48,h*.77,j-1)
      }else p(rock,pearl,X,Y,z,.092,.145,.092)
     }
     for(let i=-2;i<=2;i++)coral(i*.246,0,.27*cos(i*2.4),i*.32,.77+.24*sin(i*2.09),2);
     for(let j=0;j<9;j++)p(rock,j%2?lagoon:0x00c2cd,.7*sin(j*6.98),.42,.316*cos(3.4*j),.14,1.03,.23,.241*cos(j),0,.71*sin(j*6.98));
     p(rock,0x207887,0,.083,0,1.91,.51,.88);
    });
    garden.push(fan);for(let i=1;i<8;i++){const f=fan.clone();garden.push(f);group.add(f)}
    pose=(dt,t,here,jump,lean,speed,u,b)=>{
     for(const [i,g] of garden.entries()){
      const k=i%2?1:-1,z=((i*9.2-s.d%73.6+73.6)%73.6)-5.1;
      g.position.set(bend(s.d+z)-here+k*5.21,.083,-z);
      g.scale.setScalar(.79+.19*sin(i*37.64)+.094*cos(i*39.54));
      g.rotation.set(.11*cos(u+i),k*.62,-k*(.17+.082*sin(2.07*u+i)));
     }
     const turn=clamp(lean/14,-1,1);
     drive+=(turn-drive)*(1-Math.exp(-dt*7));
     const roll=reduce?0:.112*drive+.055*sin(u*3.85);
     const rise=.406+.118*cos(u*5.3);
     water.visible=b>.001;
     water.position.set(s.x,rise*b,-.03);
     water.scale.setScalar(max(.01,b));water.rotation.set(.024*sin(u*5.47),-.32*drive,roll);
     wing.clock.value=4.7*u;
     curl.visible=!reduce;
     scout.position.set(-b*.51*roll,b*(rise+.512),0);
     for(const [i,p] of party.entries()){
      p.g.position.z=.8+Math.floor(i/2)*.95+b*.811;
      p.g.position.x=(i%2?1:-1)*(.9+i*.09+.57*b);
     }
     if(!water.visible)return;
     const {arms,legs,chest,head,rig}=friend.parts;
     rig.position.y=mix(rig.position.y,.409*friend.size.height-legs[0].hip.position.y,b);
     const fold=.089*sin(u*5.33)+.161*abs(drive);
     for(let i=0;i<2;i++){
      const leg=legs[i],arm=arms[i];
      leg.hip.rotation.x=mix(leg.hip.rotation.x,(i?-.83:-.34)-fold,b);
      leg.hip.rotation.z=mix(leg.hip.rotation.z,Math.sign(leg.hip.position.x)*.319,b);
      leg.knee.rotation.x=mix(leg.knee.rotation.x,1.03+1.92*fold,b);
      leg.foot.rotation.x=mix(leg.foot.rotation.x,i?-.21-fold:-.67-fold,b);
      arm.sh.rotation.set(mix(arm.sh.rotation.x,-.248+.17*drive,b),mix(arm.sh.rotation.y,i?.47:-.38,b),mix(arm.sh.rotation.z,arm.side*1.38+.23*cos(3.7*u),b));
      arm.el.rotation.x=mix(arm.el.rotation.x,-.413,b)
     }
     chest.rotation.x=mix(chest.rotation.x,.27+.17*fold,b);
     chest.rotation.z=mix(chest.rotation.z,drive*.25+.12*sin(u*3.85),b);
     chest.rotation.y=mix(chest.rotation.y,-.38+.27*drive,b);
     head.rotation.y=mix(head.rotation.y,.34-.49*drive,b);
     if(!reduce){
      camera.position.y+=b*.45;camera.position.z+=b*.88;
      camera.rotation.z-=drive*.057*b;
     }
    };
   }
   function update(dt,t,here,jump,lean,speed){
    const u=reduce?0:t;
    d.wait=max(0,d.wait-dt);d.left=max(0,d.left-dt);d.relay=max(0,d.relay-dt);
    const b=ease(min(span-d.left,d.left)/(run?.246:sea?.423:.35));
    pose(dt,t,here,jump,lean,speed,u,b);
    stream.visible=!reduce&&b>.036;
    if(stream.visible){
     for(let i=0;i<N;i++){
      const f=(u*(1.34+.23*sin(i))+i*.618)%1,k=i%2?-1:1;
      const span=run?.44+f*.67:sea?1.32+.73*f:.47+.89*f;
      let x=s.x+k*(span+.237*sin(17*i)),l=.14+(run?.51:sea?.87:1.73)*4*f*(1-f)*abs(cos(7*i)),z=.32+f*3.14;
      if(ride&&i<40){x=s.x-1.81+k*.57;l=.27+1.23*sin(f*PI);z-=.416}
      streamP.setXYZ(i,x,l,z)
     }
     streamP.needsUpdate=true;
    }
    if(praise){markText(praise);praise=''}
    ready=can();
    const arch=run&&distance>.33&&distance<speed*1.29;
    key.classList.toggle('now',ready&&(!run||arch));
    key.classList.toggle('active',d.left>0);
    let primary=baseName,secondary='F  ·  누르기';
    if(ready){secondary=run?(arch?'지금 눌러!':'분홍 문 앞'):(ride?'별 두 개':'바위 넘기')}
    else if(d.left>0){
     primary=ride?'함께 질주':run?'슬라이드':'타는 중';
     secondary=run?'미끄러져!':(d.hit>=2?'성공':'★ '+d.hit+'/2')+' · '+Math.ceil(d.left)+'초';
    }else secondary=d.wait>0?Math.ceil(d.wait)+'초 뒤':'잠시 후';
    setText(title,primary);setText(caption,secondary);
   }
   return {use,impact,update,destroy(){end();for(const mat of own)mat.dispose();key.remove()}};
  }

  const trialGame=parade?null:trials();
  const feat=parade?null:feature();
  // A two-beat, steerable vault. Timers live in the run so suspending the page cannot
  // complete a landing. The tuck, countersteer, camera and trail only read this state.
  function aerial(){
   const a=s.airStep||(s.airStep={left:0,wait:0,press:0,spring:0,clean:0,chain:0,best:0,stunt:0,precision:0,bank:0});
   const duration=1.16,readyAt=.19,until=.79;
   const sat=x=>clamp(x,0,1),ease=x=>sat(x)**2*(3-2*sat(x)),mix=(a,b,t)=>a+(b-a)*t;
   const title=ride?'낙타 묘기':run?'앞구르기':'물살 회전';
   const key=keyButton('rw-air','',go,title+' (E), 빛날 때 한 번 더');
   const face=node('rw-move',title),line=node('rw-tempo'),meter=node('rw-arc');
   key.append(face,line,meter);
   styles.textContent+=`
    .ex-ten .runway .rw-key.rw-air{left:3%;bottom:calc(3% + var(--key) + 13px);border-radius:16px;width:clamp(83px,23vw,116px);height:62px;min-height:46px;display:flex;flex-direction:column;justify-content:center;gap:3px;font:clamp(14px,3.6vw,18px)/1.05 var(--f-display);letter-spacing:-.3px;z-index:6;color:#fff6df;background:linear-gradient(150deg,#7b3560,#271537ef);border:1.7px solid #ffe7a6;padding:2px 1px;box-shadow:inset 0 0 0 2px #fffbce30,0 3px 0 #250d2c}
    .ex-ten .runway .rw-key.rw-air .rw-tempo{font-size:12px;color:#ffdda0}
    .ex-ten .runway .rw-key.rw-air .rw-arc{position:relative;width:77%;height:4px;border-radius:6px;background:#160e26;overflow:hidden}
    .ex-ten .rw-key.rw-air .rw-arc:before{content:"";display:block;position:absolute;inset:0 auto 0 0;width:var(--count,100%);background:#ffce60}
    .ex-ten .runway .rw-key.rw-air.ready{background:linear-gradient(#fff7b9,#ffc451);border-color:#fff;box-shadow:0 2px 0 #77221a,0 0 15px #ffb600b8;color:#421923}
    .ex-ten .runway .rw-key.rw-air.ready .rw-tempo{color:#542518}
    .ex-ten .runway .rw-key.rw-air.ready .rw-arc{background:linear-gradient(90deg,#784223 0 27%,#028876 27% 73%,#784223 73%)}
    .ex-ten .rw-key.rw-air.ready .rw-arc:before{width:5px;left:var(--count);background:#fff}
    @media(hover:hover){.ex-ten .rw-key.rw-air .rw-tempo:before{content:"E · "}}
    @media(max-height:500px){.ex-ten .runway .rw-key.rw-air{bottom:calc(3% + 64px);font-size:14px;width:89px;height:46px;gap:2px}}
   `;
   const stopped=()=>run&&(s.runaway.fail||s.runaway.catch)||ride&&s.flight?.air>0;
   function go(){
    if(locked||host.inert||stopped())return;
    if(a.left>0){
     const elapsed=duration-a.left;
     if(!a.press&&elapsed>=readyAt&&elapsed<=until){
      a.press=elapsed;a.direction=s.x<-.3?1:-1;
      a.clean=+(abs(elapsed-.49)<=.142);
      friend.express('smile',.8);api.fx('good');
      markText(a.clean?'정확해!':ride?'균형을 잡아!':run?'몸을 둥글게!':'빙글빙글!');
     }
     return;
    }
    if(a.wait>0||s.jump>.01||s.slow>.02)return;
    a.left=duration;a.wait=3.5;a.press=0;a.start=s.lane;a.clean=0;a.clear=0;a.bonk=0;
    friend.express('wonder',.39);api.fx('good');
    if(!reduce)spray(8,false);
    markText('빛날 때 한 번 더!');
   }
   function land(){
    a.spring=.36;
    if(!reduce)spray(a.press?21:8,false);
    if(!a.press||a.bonk||stopped()){
     a.chain=0;
     if(!a.press&&!a.bonk&&!stopped())markText('뛰고, 빛날 때 한 번 더!');
     return
    }
    a.stunt++;a.precision+=a.clean;
    a.chain++;a.best=max(a.best,a.chain);
    const switched=abs(a.start*lane-s.x)>2.1;
    const gain=7+a.clean*6+min(5,a.chain)+4*switched+6*a.clear;
    a.bank+=gain;api.add(gain);
    if(ride)s.gap=max(0,s.gap-(a.clean?3.8:1.8));
    if(run)s.runaway.fast=max(s.runaway.fast,a.clean?1.04:.56);
    if(sea)s.cool=max(0,s.cool-(a.clean?2.6:1.2));
    friend.express('smile',.7);api.fx('win');
    markText((a.clear?'훌쩍 넘었어':switched?'옆길 착지':ride?'바구니 추격':run?'착지 가속':s.cool?'모여라 충전':'회전 착지')+(a.chain>1?' ×'+a.chain:'!')+'  +'+gain);
   }
   let wave=0,turn=0,coil=0,shock=0,arc=0,steer=0,actual=0,slide=0;
   const motion={};
   function height(dt){
    a.spring=max(0,a.spring-dt);a.wait=max(0,a.wait-dt);
    if(stopped()||s.slow>.02){a.chain=0;a.bonk=1}
    if(a.left>0){
     a.left=max(0,a.left-dt);
     if(!a.left)land()
    }
    const age=duration-a.left,p=age/duration;
    arc=a.left?sin(PI*p):0;
    turn=a.press&&a.left?ease((age-a.press)/(duration-a.press)):0;
    coil=sin(PI*turn);
    wave=arc*(1-p*2);
    shock=a.spring?sin(PI*(1-a.spring/.36))**2:0;
    Object.assign(motion,{arc,wave,coil,shock});
    const once=a.left>0&&!a.press&&age>=readyAt&&age<=until;
    key.classList.toggle('ready',once);
    setText(face,once?'한 번 더!':a.left&&a.press?'착지 준비':title);
    setText(line,once?'초록에 맞춰':a.left?(a.press?(a.clean?'완벽!':'좋아!'):'기다려'):a.wait>0?Math.ceil(a.wait)+'초':stopped()||s.slow>.02||s.jump>.01?'잠깐!':'두 번 눌러');
    const fraction=once?sat((age-readyAt)/(until-readyAt)):sat(1-a.wait/3.5);
    key.style.setProperty('--count',Math.round(97*fraction)+'%');
    actual=(ride?2.14:run?2.6:2.25)*arc+.23*coil;
    return actual;
   }
   function crossed(row,jump){
    if(!a.left||jump<.45)return;
    const hit=row.items.find(([k])=>abs(s.x-k*lane)<(ride?1.34:1.42))?.[1];
    if(hit&&['stone','logs','pit','wheel','fence','fall'].includes(hit))a.clear=1
   }
   // A pair of tapered, broken sun ribbons swept around the moving body.
   const N=36,points=new T.BufferAttribute(new Float32Array((N+1)*2*3),3),indices=[];
   for(let j=0;j<N;j++){const i=j*2;indices.push(i,i+1,i+2,i+2,i+1,i+3)}
   const strip=new T.BufferGeometry();strip.setAttribute('position',points);strip.setIndex(indices);
   const silk=new T.MeshBasicMaterial({color:sea?0xbefeff:ride?0xffea83:0xffb54f,transparent:true,depthWrite:false,side:T.DoubleSide});
   const ribbon=new T.Mesh(strip,silk);scene.add(ribbon);ribbon.frustumCulled=false;
   const ring=new T.Mesh(new T.RingGeometry(.896,1,48),silk);scene.add(ring);ring.rotation.x=-PI/2;
   // Pivot at the hips. World-space contacts still use the lane and feet.
   const roll=ride?null:add(frame,0,1.18);
   if(roll)add(roll,0,-1.18).add(scout);
   function animate(dt,t,jump,lean){
    const soft=reduce?.2:1;
    steer=mix(steer,clamp(lean/19,-1,1),1-Math.exp(-dt*12));
    // Countersteer over a planted outside leg, then let the shoulders catch up.
    slide=mix(slide,steer,1-Math.exp(-dt*7));
    if(!ride){
     const {arms,legs,chest,head}=friend.parts,b=max(arc,shock*.83);
     const plant=soft*abs(slide)*(1-b);
     if(plant>.015){
      const outside=legs[slide<0?1:0],inside=legs[slide<0?0:1];
      outside.hip.rotation.z+=.43*slide*soft;
      inside.knee.rotation.x+=.51*plant;
      chest.rotation.y-=.53*slide*soft;
      head.rotation.y-=.39*steer*soft;
      chest.rotation.x+=.23*plant;
     }
     if(sea)for(const [i,p] of party.entries()){
      // The families follow in small delayed skips, without being attached to the vault.
      const h=sat((duration-a.left-.085*(i+1))/.67);
      p.g.position.y=-(actual||0)+(a.left>0?.38*sin(PI*h):0);
     }
     const tuck=run?coil:0,curl=sea?coil:0;
     roll.rotation.set(run&&!reduce?-tau*turn:0,sea&&!reduce?tau*turn*(a.direction||1):0,-(.134*arc+.059)*steer*soft);
     if(b>.001){
      chest.rotation.x=mix(chest.rotation.x,.21+1.04*tuck+.47*shock-.24*curl,b);
      chest.rotation.y=mix(chest.rotation.y,sea?.44*curl:.34*wave,b);
      head.rotation.y=mix(head.rotation.y,-.51*steer+(sea?.33*curl:.15),b);
      head.rotation.x=mix(head.rotation.x,-.12+.72*tuck+.22*curl,b);
      for(let i=0;i<2;i++){
       const leg=legs[i],arm=arms[i];
       leg.hip.rotation.x=mix(leg.hip.rotation.x,(i?-1.05:-.09)-1.35*tuck-.59*shock+(i?-.44:.36)*curl,b);
       leg.knee.rotation.x=mix(leg.knee.rotation.x,(i?.86:1.15)+.71*tuck+.3*shock+.41*curl,b);
       leg.foot.rotation.x=mix(leg.foot.rotation.x,-.38+.21*shock,b);
       arm.sh.rotation.x=mix(arm.sh.rotation.x,(i?.32:-.63)-1.19*tuck,b);
       arm.sh.rotation.z=mix(arm.sh.rotation.z,arm.side*(1.21-.91*tuck+(i?1.03:-.48)*curl),b);
       arm.el.rotation.x=mix(arm.el.rotation.x,-.32-1.11*tuck,b);
      }
      roll.position.y=1.18-.17*shock-.12*plant
     }else roll.position.y=1.18-.12*plant
    }
    if(reduce){ribbon.visible=ring.visible=false;return}
    camera.position.y+=.23*arc-.135*shock;
    camera.position.x+=.27*steer+.17*coil-(ride&&t<2.4?0:.31*slide);
    camera.position.z-=.36*coil-.23*arc;
    camera.rotation.z+=.021*steer-.026*wave;
    camera.rotation.x+=.035*arc-.012*shock;
    ribbon.visible=coil>.01&&actual>.02;
    ring.visible=a.spring>0;
    silk.opacity=.69*(ring.visible?a.spring/.36:coil);
    if(ribbon.visible){
     ribbon.position.set(s.x,jump+(ride?2.39:1.12),0);
     for(let i=0;i<=N;i++){
      const k=i/N,angle=tau*(turn*1.34-.91*k),size=.12*sin(PI*k);
      for(let side=0;side<2;side++){
       const r=(ride?1.39:1.17)+(side*2-1)*size+.33*k;
       const x=cos(angle)*r,z=sin(angle)*r;
       points.setXYZ(i*2+side,run?.41+.61*k:x,run?x:(.54-k)*1.7,run?z:z+.3*k)
      }
     }
     points.needsUpdate=true
    }
    if(ring.visible){
     ring.position.set(s.x,.078,0);const r=.62+(1-a.spring/.36)*1.95;
     ring.scale.set(r,r*(ride?1.27:.86),1)
    }
   }
   return {go,height,crossed,animate,motion,destroy(){silk.dispose()}};
  }
  const vault=parade?null:aerial();
  // Three gestures with independent rules. Only gameplay data expires on the
  // 600-second clock. Pointer coordinates and held inputs never survive a pause.
  function makeGesture(){
   const root3=add(scene),sat=x=>clamp(x,0,1),mix=(a,b,q)=>a+(b-a)*q;
   const mode=s.routeSkill||(s.routeSkill={wins:0,cool:0,side:1});
   const pt3=new T.Vector3(),w3=new T.Vector3(),z3=new T.Vector3();
   let pulling=0,shift=0;
   const quiet=reduce?.2:1;
   const emit=(message)=>{mode.wins++;api.fx('win');markText(message);spray(26,true);friend.express('smile',.95)};
   if(ride){
    // Cross the trail under the falcon, then bank back under the other wing.
    // The player can adjust position continuously between lane centres.
    const gilded=add(root3),hawk=add(gilded),wings=[];
    mesh(hawk,p=>{
     p(ball,0xa9481c,0,.04,0,.37,.32,.75);
     p(ball,0xfff1cd,0,.105,-.32,.29,.27,.28);
     p(cone,0xf29521,0,.093,-.49,.12,.15,.16,-PI/2);
     for(const side of [-1,1]){
      p(ball,0x23102a,side*.123,.123,-.388,.052,.051,.053);
      for(let j=1;j<4;j++)p(ball,0xf9b132,j*.033*side,.013,.36,.115,.054,.63,.09,.11*j*side)
     }
    });
    for(const side of [-1,1]){
     const wing=add(hawk,.073*side,.086,0);wings.push(wing);
     mesh(wing,p=>{
      for(let j=0;j<10;j++){
       const x=.115*j+.062;
       p(ball,j%3===0?0xdd6b13:j<7?0xffc238:0xf2ead0,x*side,.087*sin(j*.36),.072*cos(j*.59),.237,.096,.73-j*.017,-.1,side*(-.28-j*.063));
       p(ball,0x643327,(x-.052)*side,.087*sin(j*.36),-.096+.075*cos(j*.59),.18,.13,.34,-.15,side*-.49)
      }
     })
    }
    const totem=add(gilded);
    mesh(totem,p=>{
     for(let j=0;j<9;j++){
      const a=j*tau/9;
      p(rock,j%2?0xffde51:0xafffff,.86*cos(a),.81*sin(a),0,.13,.23,.115,0,0,a-.47);
     }
     p(rim,0xffb616,0,0,0,1.61,1.61,1);
     p(rim,0xffefaa,0,0,0,1.43,1.43,.85);
     for(let k=-1;k<=1;k+=2)for(let j=0;j<5;j++){
      const h=.27-j*.04;
      p(ball,j%2?0xeded9d:0x47cede,k*(.34-j*.052),.16-j*.12,0,h,.065,.08,0,0,.57*k);
     }
     p(rock,0x42fff6,0,.1,.1,.31,.73,.2);
    },true);
    const rays=Array.from({length:13},(_,i)=>{
     const gem=add(root3);mesh(gem,p=>{for(const k of [-1,1])p(rock,i%3===1?0xfcffb1:0xffbb28,.145*k,0,0,.43,.08,.14,0,.68*k)},true);return gem
    });
    let bank=0,flight=0;
    function steer(e,touch){
     if(touch.axis)return;
     const delta=e.clientX-touch.x;
     if(abs(delta)<6&&!touch.rein)return;
     touch.rein=clamp(touch.startX+delta*lane/(touch.w*.235),-lane,lane);
     touch.changed=true;
     s.lane=clamp(Math.round(touch.rein/lane),-1,1);
    }
    return {steer,goal:(g)=>g?.rein??lane*s.lane,offset:()=>shift,bank:()=>bank,
     update(dt,t,here,jump){
      mode.cool=max(0,mode.cool-dt);mode.left=max(0,(mode.left||0)-dt);
      if(!mode.left)mode.first=0;
      const active=touch?.rein!=null;
      flight=min(1,flight+dt*(active?3.6:0));
      shift=flight*1.92;
      bank+=((active?touch.rein/lane:0)-bank)*(1-Math.exp(-dt*8));
      const side=mode.first?-mode.first:mode.side;
      const contact=side*s.x>lane*.66&&active&&mode.cool===0;
      if(contact){
       if(!mode.first){
        mode.first=side;mode.left=3.8;markText('첫 깃털! 반대로 꺾어!');spray(9,true);api.fx('good');
       }else{
        mode.side=-mode.side;mode.first=mode.left=0;mode.cool=7;
        s.power=max(s.power,1.5);s.gap=max(0,s.gap-5.5);s.charge=max(0,s.charge-2);
        api.add(28);emit('매의 날개!  질주 +28')
       }
      }
      root3.visible=mode.cool<=0&&!(s.flight?.air>0);
      if(!root3.visible)return;
      const u=reduce?0:t;
      const distance=5.6+.69*sin(2.12*u),destination=bend(s.d+distance)-here+side*lane*.91;
      gilded.position.set(destination,1.69+.13*sin(3*u),-distance);
      hawk.position.set(-side*.75+.22*sin(u*2),2.11+.18*cos(u*3.61),-.17);hawk.scale.setScalar(1.31);
      hawk.rotation.set(.09*sin(3*u),.24*cos(u*2.3),-.29*side+.13*sin(u*2));
      for(let i=0;i<2;i++)wings[i].rotation.z=(i?1:-1)*(.18+.67*sin(8.12*u));
      totem.rotation.z=-.27*u;
      const turn=mode.first?mode.left/3.8:1;
      totem.scale.setScalar(.84+.25*turn+.044*cos(u*7));
      for(let i=0;i<rays.length;i++){
       const a=rays[i],p=(i+1-(s.d*1.44)%1)/rays.length,z=p*distance;
       a.position.set(mix(s.x,side*lane*.91,p*p*(3-2*p))+bend(s.d+z)-here,.063+.06*p,-z);
       a.rotation.y=-.54*sin(p*PI)*side;a.scale.setScalar(1+.39*cos(19*p-6.3*u))
      }
      if(t<7||active||mode.first)challengeHint(mode.first?(side>0?'오른쪽':'왼쪽')+'으로 밀어!  '+mode.left.toFixed(1)+'초':(side>0?'오른쪽':'왼쪽')+'으로 밀고 반대로 꺾어 매를 따라가!');
     }};
   }
   if(run){
    // Toss a decoy scarf into an empty lane. Choose the opposite lane before
    // the cloth touches down. The actual chariot follows it and loses speed.
    const r=s.runaway;
    const gem=add(root3);
    mesh(gem,p=>{
     p(ball,0xebb35b,0,0,0,.37,.34,.26);
     p(rim,0xffd731,0,0,0,.54,.54,.43);
     p(rock,0x35fff2,0,0,.096,.17,.34,.2)
    });
    // A continuous, double-sided silk sheet with woven edges. Its arc follows
    // the moving chariot even while the view cuts to the rear mirror.
    const N=32,cols=[-.55,-.46,-.39,.39,.46,.55],colors=[0xffbf21,0xfff088,0xd71623,0xe4251b,0xffed71,0xff9922];
    const clothShape=new T.BufferGeometry(),pts=new T.BufferAttribute(new Float32Array((N+1)*cols.length*3),3);
    const index=[],rgb=[];
    for(let i=0;i<=N;i++)for(let j=0;j<cols.length;j++){
     const u=i*cols.length+j,m=u+cols.length;
     if(i<N&&j<cols.length-1)index.push(u,m,m+1,m+1,u+1,u);
     ink.set(i===1||i===N-1||i===N-3?0xffed96:colors[j]);rgb.push(ink.r,ink.g,ink.b)
    }
    clothShape.setAttribute('position',pts);clothShape.setAttribute('color',new T.Float32BufferAttribute(rgb,3));clothShape.setIndex(index);
    const silk=new T.Mesh(clothShape,glow);silk.frustumCulled=false;root3.add(silk);
    function cast(side){
     if(mode.cool>0||r.fail||r.catch)return false;
     mode.cool=8;mode.cast=2.28;mode.aim=side;mode.start=s.x;
     r.lure=side;r.lureTime=2.34;api.fx('good');
     markText(side>0?'왼쪽으로 피해!':'오른쪽으로 피해!');friend.express('attentive',1.5);
     return true
    }
    return {cast,update(dt,t,here,jump){
     mode.cool=max(0,mode.cool-dt);const before=mode.cast||0;
     mode.cast=max(0,before-dt);
     const drag=touch?.cast||0,side=before>0?mode.aim:drag;
     if(mode.cast>0&&r.fail){mode.cast=r.lureTime=0}
     const h=1-mode.cast/2.28,flight=sat(h*1.73);
     root3.visible=!!side;
     if(!before&&!drag){
      if(t<4&&!r.fail&&!r.catch)challengeHint('화면을 길게 옆으로 쓸어 빨간 천을 던져!');
      return
     }
     const wind=reduce?0:t;
     if(mode.cast>0||drag){
      const {chest,head,arms}=friend.parts;
      const coil=drag?.73:sin(PI*sat(flight*1.8));
      chest.rotation.y-=side*coil*.92*quiet;head.rotation.y-=side*coil*.55*quiet;
      const arm=arms.find(a=>a.side===-side);
      arm.sh.rotation.z-=1.6*side*coil;arm.sh.rotation.x+=1.12*coil;
      arm.el.rotation.x-=.44*coil;
     }
     for(let i=0;i<=N;i++){
      const v=i/N;
      const u=drag?0:sat(flight-.31*v);
      const x=mix(drag?s.x:mode.start,side*lane,u);
      const z=drag?1+v*2.6:.62+u*(r.horse>0?s.gap+1.5:6)+v*(.91-4*flight);
      const y=1.83+jump*(1-u)+sin(PI*u)*2.68-.49*v+.18*sin(9*wind+v*12);
      const xx=x+side*(.68+.38*sin(PI*v))+.32*sin(6*wind-v*6)+bend(s.d-z)-here;
      if(i===0)gem.position.set(xx,y,z);
      const angle=1.29*cos(5*wind-v*6)+side*.39;
      for(let j=0;j<cols.length;j++){
       const q=cols[j]*(.68+.23*sin(v*PI));
       pts.setXYZ(i*cols.length+j,xx+q*sin(angle),y+q*cos(angle),z+.14*q)
      }
     }
     pts.needsUpdate=true;
     challengeHint(drag?'손을 떼고 반대쪽으로 피하자!':(side>0?'왼쪽':'오른쪽')+' 길로!  '+mode.cast.toFixed(1)+'초');
     if(before>0&&mode.cast===0){
      if(!r.fail&&!r.catch&&s.x*side<-.57*lane){
       r.barrier=1.19;r.fast=max(r.fast,1.1);r.energy=min(1,r.energy+.45);
       s.gap=min(20,s.gap+3.5);api.add(35);emit('병거가 속았어! +35');
      }else if(!r.fail&&!r.catch)markText('다음엔 던진 쪽 반대로!',true)
     }
    }};
   }
   // A child drifting beside the wall offers a rope. The anchor points
   // actually project from the raft and shoulder in the active chase camera.
   const ferry=add(root3),rider=person(ferry,0,0,1,.99),tow=add(root3);
   mesh(ferry,p=>{
    for(let i=-2;i<=2;i++){
     p(tub,i%2?0x98411c:0xbd6a23,.267*i,.024,0,.29,1.88-.171*abs(i),.27,PI*.5);
     for(let j=-1;j<=1;j+=2)p(tub,0xf5ce7e,.267*i,.024,.49*j,.318,.13,.31,PI*.5)
    }
    for(let j=0;j<8;j++){
     const a=j*PI/4;
     p(ball,j%2?0xfff0be:0xd83e21,0,.593+.346*sin(a),.59+.346*cos(a),.22,.25,.26)
    }
    p(tub,0x583724,.48,.62,0,.068,1.75,.068);
    for(let i=0;i<6;i++)p(cube,i%2?0xf76317:0xfdc339,.48+.056*i,1.3-.021*i,.041*sin(i),.09,.36,.08)
   });
   rider.g.position.y=.094;rider.g.rotation.y=PI;
   mesh(rider.g,p=>{
    for(const k of [-1,1]){
     p(ball,0x391a1a,k*.12,1.566,-.354,.068,.091,.062);
     p(ball,0xffefd7,k*.12+.013,1.585,-.381,.029,.03,.016);
     p(ball,0x853d20,k*.125,1.651,-.342,.097,.026,.036,0,0,.16*k);
     p(ball,0xe97755,k*.153,1.494,-.334,.082,.051,.039);
    }
    p(ball,0x7c2414,0,1.466,-.34,.086,.056,.041);
    p(ball,0xfce8ce,0,1.48,-.36,.056,.021,.019);
   });
   const lifeRing=add(ferry);
   mesh(lifeRing,p=>{
    p(rim,0x22dfec,0,0,0,2,2,1,PI*.5);
    for(let i=0;i<24;i++){
     const a=i*tau/24;
     p(rock,i%3?0xd3ffff:0x57cffb,cos(a),0,sin(a),.22,.13,.19)
    }
   },true);
   const cords=Array.from({length:22},(_,i)=>{
    const o=add(tow);
    mesh(o,p=>p(tub,i%4===0?0x3d9f89:0xffe090,0,0,0,.06,1,.06),true);return o
   });
   styles.textContent+='.runway .rw-line-target,.runway .rw-line-home{position:absolute;pointer-events:none;transform:translate(-50%,-50%);border-radius:50%;display:grid;place-items:center;color:#ffe8a5;width:clamp(56px,10vmin,85px);aspect-ratio:1;border:2px solid #fff2b8;box-shadow:0 0 11px #006497,inset 0 0 11px #ffce4a92;text-shadow:0 0 4px #002658;font-size:16px;font-family:var(--f-display)}.runway .rw-line-target:after{content:"구조";position:absolute;top:100%;background:#062b4ce6;padding:4px 10px;border-radius:17px;white-space:nowrap;border:1px solid #ffd060;font-size:14px}.runway .rw-line-home{border-style:dashed;color:#fff;border-color:#b2fff6;box-shadow:0 0 12px #26ffed,inset 0 0 15px #2ffeefbd}.runway .rw-line-home.active{background:#0f4d67ac;box-shadow:0 0 17px #fff78e,inset 0 0 15px #2ffeefbd}.runway .rw-line-target[hidden],.runway .rw-line-home[hidden]{display:none}';
   const knot=node('rw-line-target'),home=node('rw-line-home');
   knot.hidden=home.hidden=true;root.append(knot,home);
   const childPoint={x:0,y:0},goalPoint={x:0,y:0},screen=new T.Vector3();
   const unitY=new T.Vector3(0,1,0),offset=new T.Vector3(),startPoint=new T.Vector3();
   let line=null;
   function locate(o,world,x,y){
    const p=screen.copy(world).project(camera);
    o.x=(.5+p.x*.5)*x;o.y=(.5-p.y*.5)*y;
   }
   function put(k,p){
    k.style.left=p.x+'px';k.style.top=p.y+'px'
   }
   function grab(e,r){
    if(knot.hidden||line||host.inert||mode.cool>0)return false;
    const gap=Math.hypot(e.clientX-r.left-childPoint.x,e.clientY-r.top-childPoint.y);
    if(gap>max(52,knot.offsetWidth*.78))return false;
    line={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};
    friend.express('attentive',1.4);return true
   }
   function drag(e,r,drop=false){
    if(!line||line.id!==e.pointerId)return;
    line.x=e.clientX-r.left;line.y=e.clientY-r.top;
    if(!drop)return;
    const won=Math.hypot(line.x-goalPoint.x,line.y-goalPoint.y)<max(74,home.offsetWidth);
    line=null;
    if(won){
     s.family=min(9,s.family+1);mode.cool=6.9;mode.sail=.72;mode.side=-mode.side;
     api.add(18);emit('손을 잡았어! 가족 +1팀  +18');
    }else markText('아이까지 이어 봐!',true)
   }
   return {grab,drag,cancel(){line=null},update(dt,t,here,jump){
    mode.cool=max(0,mode.cool-dt);mode.sail=max(0,(mode.sail||0)-dt);
    root3.visible=t>=1.86&&(mode.cool<=0||mode.sail>0)&&s.family<9;
    if(!root3.visible){line=null;knot.hidden=home.hidden=true;return}
    if(!touch||host.inert)line=null;
    const w=canvas.clientWidth,h=canvas.clientHeight,returning=mode.sail>0;
    const side=returning?-mode.side:mode.side;
    const u=reduce?0:t;
    const a=returning?1-mode.sail/.72:0;
    const b=a*a*(3-2*a);
    camera.updateMatrixWorld();
    const atX=side*clamp(ratio*.83+.33,.63,.74);
    // Clamp to the visible water's edge even when the player changes lanes.
    const anchor=pt3.set(atX,-.046+.061*sin(u*1.42),.4).unproject(camera).sub(camera.position).normalize();
    anchor.multiplyScalar((-3.84-camera.position.z)/min(-.1,anchor.z)).add(camera.position);
    const border=bend(s.d+3.84)-here;
    anchor.x=clamp(anchor.x,border-4.34,border+4.34);
    ferry.position.set(mix(anchor.x,s.x+side*.84,b),.19+.103*sin(u*4)+.67*sin(a*PI),mix(-3.84,.44,b));
    ferry.rotation.set(.09*cos(u*3.9),-.49*side,.113*sin(u*4.1));
    ferry.scale.setScalar((1.42-.25*sat((ratio-.63)*2))*(1-b*b));
    rider.move(t*7,true);
    lifeRing.position.y=.018;lifeRing.rotation.y=u*.75;
    w3.copy(ferry.position);w3.y+=1.52*(1-b);
    locate(childPoint,w3,w,h);
    z3.set(s.x,1.57+jump,0);
    locate(goalPoint,z3,w,h);
    goalPoint.x=clamp(goalPoint.x,.19*w,.81*w);goalPoint.y=clamp(goalPoint.y,.39*h,.73*h);
    childPoint.y=clamp(childPoint.y,.28*h,.67*h);
    put(knot,childPoint);put(home,goalPoint);
    knot.hidden=home.hidden=returning;
    if(!returning)challengeHint(line?'내 캐릭터 동그라미에 놓아 줘!':'구조 원을 내 캐릭터까지 끌어와!');
    if(line){
     z3.set(line.x*2/w-1,1-line.y*2/h,.42).unproject(camera).sub(camera.position).normalize();
     z3.multiplyScalar(-camera.position.z/min(-.1,z3.z)).add(camera.position)
    }
    const near=line&&Math.hypot(line.x-goalPoint.x,line.y-goalPoint.y)<max(74,home.offsetWidth);
    home.classList.toggle('active',!!near);home.textContent=near?'놔!':'';
    tow.visible=!!line||returning;
    if(!tow.visible)return;
    const {arms,chest,head}=friend.parts;
    const arm=arms.find(p=>p.side===-side);
    const cast=returning?1-b:1;
    arm.sh.rotation.z=-side*(.46+cast);arm.sh.rotation.x=-1.23*cast;arm.el.rotation.x=-1.45+.97*cast;
    chest.rotation.y-=side*.61*cast;head.rotation.y-=side*.34*cast;
    if(returning)z3.x+=side*.71;
    startPoint.copy(w3);
    for(let i=0;i<cords.length;i++){
     const v=(i+1)/cords.length,p=cords[i];
     pt3.lerpVectors(w3,z3,v);pt3.y-=sin(PI*v)*(.49+.084*sin(u*8+v*7));
     offset.subVectors(pt3,startPoint);p.position.copy(pt3).lerp(startPoint,.5);
     p.scale.y=offset.length()+.019;p.quaternion.setFromUnitVectors(unitY,offset.normalize());
     startPoint.copy(pt3)
    }
   }}
  }
  const gesture=parade?null:makeGesture();
  function shortcuts(e){
   if(host.inert||locked||e.repeat||e.target.closest?.('.ex-strip,.ex-stop'))return;
   const k=e.key.toLowerCase();
   if(k==='e'&&!e.ctrlKey&&!e.altKey&&!e.metaKey)vault?.go();
   else if(k==='f'&&!e.ctrlKey&&!e.altKey&&!e.metaKey)feat?.use();
   else if(k==='arrowleft'||k==='a')move(-1);
   else if(k==='arrowright'||k==='d')move(1);
   else if(k==='arrowup'||k===' '||k==='w')action();
   else if((ride||run)&&(k==='shift'||k==='arrowdown'||k==='s'))(run?path:chase).dash();
   else return;
   e.preventDefault();
  }
  if(!parade)document.addEventListener('keydown',shortcuts);
  let touch=null;
  canvas.addEventListener('pointerdown',e=>{
   if(parade||host.inert||touch||e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);
   const r=canvas.getBoundingClientRect();
   touch={x:e.clientX,y:e.clientY,id:e.pointerId,changed:false,w:r.width,startX:s.x,rope:sea&&gesture.grab(e,r)};
  });
  canvas.addEventListener('pointermove',e=>{
   if(host.inert||!touch||touch.id!==e.pointerId)return;
   if(touch.rope){gesture.drag(e,canvas.getBoundingClientRect());return}
   if(ride)gesture.steer(e,touch);
   if(run){
    const dx=e.clientX-touch.x;
    if(!touch.axis&&!s.routeSkill.cool&&abs(dx)>min(106,canvas.clientWidth*.18)&&abs(dx)>abs(touch.y-e.clientY)){
     touch.cast=Math.sign(dx);touch.changed=true;return
    }
    if(touch.cast){touch.cast=0;touch.changed=false}
   }
   if(touch.y-e.clientY>38){action();touch.changed=true;touch.y=e.clientY}
   else if((ride||run)&&e.clientY-touch.y>38){(run?path:chase).dash();touch.changed=true;touch.y=e.clientY}
   const dx=e.clientX-touch.x;
   if(!ride&&!run&&abs(dx)>32){move(Math.sign(dx)*(abs(dx)>64?2:1));touch.x=e.clientX;touch.changed=true}
  });
  canvas.addEventListener('pointerup',e=>{
   if(!touch||touch.id!==e.pointerId)return;
   if(!host.inert&&touch.rope){
    gesture.drag(e,canvas.getBoundingClientRect(),true);touch.changed=true
   }
   if(run&&!host.inert){
    const dx=e.clientX-touch.x;
    if(abs(dx)>min(106,touch.w*.18)&&abs(dx)>abs(touch.y-e.clientY)&&gesture.cast(Math.sign(dx)))touch.changed=true;
    else if(abs(dx)>32){move(Math.sign(dx)*(abs(dx)>64?2:1));touch.changed=true}
   }
   if(!touch.changed&&!host.inert){
    const r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)*2/r.width-1;
    let best=1e9;
    for(const k of [-1,0,1]){
     const distance=abs(v.set(k*lane,.8,0).project(camera).x-u);
     if(distance<best){best=distance;s.lane=k}
    }
   }
   touch=null;
  });
  function release(e){if(!e||touch?.id===e.pointerId){touch=null;gesture?.cancel?.()}}
  canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
  const pauseCheck=new MutationObserver(()=>{if(host.inert)release()});pauseCheck.observe(host,{attributes:true,attributeFilter:['inert']});
  function objective(kind){
   const mode=s.stage%3;
   if(kind==='star'&&mode===1||kind==='special'&&mode===0)s.quest++;
   if(kind==='star'&&mode===2)s.quest=max(s.quest,s.combo);
   if(s.quest>=s.goal&&!s.spree){
    s.spree=1;api.add(70);markText('구간 목표 달성!  +70');api.fx('win');spray(33,true);
   }
  }
  function pass(row,jump){
   if(ride)return chase.pass(row,jump);
   if(run)return path.pass(row,jump);
   row.passed=true;
   const close=row.items.find(([k])=>abs(s.x-k*lane)<1.42);
   let type=row.items[0][1]==='fence'?'fence':close?.[1]||'empty';
   if(type==='fence'&&jump>=.43)type='jump';
   if(sea&&s.power>0&&row.items[0][1]==='friend')type='friend';
   if(type==='wheel')type='stone';
   if(type==='stone'&&jump>.54)type='jump';
   
   if((type==='stone'||type==='fence')){
    if(path.shield())return;
    s.combo=0;s.slow=.85;s.gap=52;
    api.fx('bad');markText(type==='fence'?'장벽 앞에서 점프!':'바위를 피해 봐!',true);return;
   }
   if(type==='empty'||type==='stone'){s.combo=0;return}
   if(type==='gate'&&!s.family){markText('먼저 가족을 데려오자!');return}
   s.combo++;s.picks++;
   const extra=min(5,Math.floor(s.combo/3));
   let points=10+extra;
   if(type==='jump'){points+=6;s.gap+=7;markText('멋진 점프!  +'+points)}
   else if(type==='friend'){s.family=min(9,s.family+1);markText('가족이 모였어!  '+s.family+'팀')}
   else if(type==='gate'){points+=s.family*24;for(let i=0;i<s.family;i++)objective('special');markText(s.family?'가족 '+s.family+'팀 도착!  +'+points:'길을 찾았어!  +'+points);s.delivered+=s.family;s.family=0}
   if(s.combo%5===0&&type==='star')markText('★  '+s.combo+'연속  +'+points);
   path.reward(type,row,jump,points);
   api.add(points);api.fx(s.combo%5?'good':'win');spray(18,true);
   objective('star');if(type==='jump')objective('special');
  }
  function stageChange(step){
   if(ride)return chase.stageChange(step);
   if(run)return path.stageChange(step);
   if(s.stage!==step){s.picks=0;s.quest=0;s.spree=0}
   s.stage=step;
   if(!Number.isFinite(s.quest)){s.quest=0;s.spree=0}
   s.goal=[0,12,4,6,15,6,7,19,7,9,22][step];
   if(step>1){markText(step+'구간  ·  '+assignment()+' '+s.goal+'번');api.fx('win')}
   api.hint('가족을 모아 푸른 문으로! 문 앞에서 모여라를 눌러 봐.');
  }
  let lastSpeed=0,slowFrames=0,samples=0,windowStart=0;
  function setText(elem,str){if(elem.textContent!==str)elem.textContent=str}
  function assignment(){
   return s.stage%3===2?'연속':s.stage%3===0?'가족 도착':'안내';
  }
  function frameTick(dt){
   const t=api.time(),level=api.stage();
   if(s.stage!==level)stageChange(level);
   s.cool=max(0,s.cool-dt);s.slow=max(0,s.slow-dt);s.jump=max(0,s.jump-dt);s.power=max(0,s.power-dt);
   const speed=parade?7.65:ride?chase.velocity(dt,t,level):run?path.speed(dt,t,level):(8.8+level*.65)*(s.slow>0?.51:1);
   const ease=clamp((H-7)/15,0,1);
   const prevX=s.x,targetX=ride&&!parade?gesture.goal(touch):s.lane*lane; s.x+=(targetX-s.x)*(1-Math.exp(-dt*(touch?.rein!=null?16:11.2)));s.d+=speed*dt;
   const jump=max(ride?chase.jumpHeight(dt):(s.jump>0?sin(PI*s.jump/.92)*2.24:0),vault?.height(dt)||0);
   const here=bend(s.d);scroll.value=s.d;offset.value=here;lightTime.value=reduce?0:t;
   while(!parade&&s.next<s.d+119)generate();
   while(s.rows.length&&s.rows[0].d<s.d-14){
    const row=s.rows.shift(),a=objs.get(row.id);
    if(a)for(const item of a){item.visible=false;(free[item.name]||(free[item.name]=[])).push(item)}
    objs.delete(row.id);
   }
   for(const row of s.rows){
    if(!row.passed&&row.d-s.d<(ride?.86:.54)){
     const bonus=trialGame?.relevant(row);
     if(!feat?.impact(row,jump))pass(row,jump);
     vault?.crossed(row,jump);
     if(bonus)trialGame.check(row,jump);
    }
    let objects=objs.get(row.id);
    if(!objects){
     objects=row.items.map(([k,type])=>{
      let m=free[type]?.pop();if(!m){m=prototypes[type].clone();scene.add(m)}
      m.name=type;return m;
     });objs.set(row.id,objects);
    }
    for(let j=0;j<row.items.length;j++){
     const [k,type]=row.items[j],g=objects[j];
     g.visible=!(row.passed&&(type==='star'||type==='friend'));
     g.position.set(bend(row.d)-here+k*lane,type==='star'?1.1+.14*sin(t*4+j):0,s.d-row.d);
     if(type==='star')g.rotation.y=sin(t*3)*.96;
     if(!ride)path.item(g,type,t,row.d-s.d,row,k);
    if(ride&&traps.prototypes[type])traps.animate(g,type,t,row.d-s.d,clamp(1-(row.d-s.d)/28,0,1));
    }
   }
   for(const wall of walls)wall.update(t,here);
   for(let i=0;i<segments.length;i++){
    const count=segments.length,idx=Math.floor(s.d/16)-(run?4:2),d=(idx+(i-idx%count+count)%count)*16;
    const g=segments[i],left=bend(d-8),right=bend(d+8);
    g.position.set((left+right)/2-here,0,s.d-d);g.rotation.y=-Math.atan2(right-left,16);
    g.scale.z=Math.hypot(16,right-left)/16+.016;
   }
   if(!ride){
    cloudDrift(t,here);
    if(run)dust?.update(dt,jump,here);
   }
   if(ride){
    const lightNow=light.weather(t,dt);
    dust?.update(dt,jump,here);
    nile.update(t,s.d,here,lightNow.night,lightNow.dusk,speed);
   }
   for(let j=0;j<flock.length;j++){
    const {bird,wrist,elbow}=flock[j],u=reduce?0:t,phase=u*.436+j*1.12;
    const close=j===0,loop=.5+.5*cos(.343*u-2.01),depth=close?6.48+14.*(1-loop):27+j*3.32;
    const x=close?4.17*sin(phase+.085):9.3*sin(.48*phase)+j*3.25-9;
    bird.position.set(x,close?6.82+.82*cos(phase)+.61*sin(phase*.32):10.46+1.49*cos(phase),-depth);
    bird.rotation.set(.07*cos(phase),-.64*cos(phase)-.22,.288*sin(phase));
    const beat=sin((5.23+j*.2)*u+j),glide=.32+.68*max(0,sin(phase*1.87));
    for(let k=0;k<2;k++){
     const side=k?1:-1;
     elbow[k].rotation.z=side*(.195+beat*.49*glide);
     wrist[k].rotation.z=side*(-.193+.31*glide*sin((5.23+j*.2)*u+j-1.25));
    }
   }




   const lean=(s.x-prevX)/max(.01,dt);
   frame.position.y=jump;
   hero.position.set(s.x,0,0);
   if(ride)mount.update(dt,speed,jump,lean,s.power>0||s.fever>0,t,vault?.motion,gesture?.bank?.()||0);
   else{
    // Keep the foot-plant solver continuous even on the longest allowed frame.
    const steps=max(1,Math.ceil(dt*72)),pace=run?min(3.88,speed*.25):min(3.72,speed*.33);
    for(let i=0;i<steps;i++)friend.update(dt/steps,pace);
   }
   hero.rotation.y=clamp(-lean*.013,-.26,.26);
   frame.rotation.z=clamp(-lean*.008,-.17,.17);
   if(ride){
    if(s.gap>0)s.gap=clamp(s.gap+dt*(s.power>0?-2.4:.8),0,79);
   if(s.gap<=0)chase.catchUp();
    if(parade)basket.visible=false;
    else ark.update(t,dt,s,ratio,bend,here);
   }else {
    for(let i=0;i<party.length;i++){
     const p=party[i];p.g.visible=i<s.family;
     p.move(s.d*(run?1.01:1.12)+i*.42,jump>0)
    }
   }
   if(!reduce&&dt>0&&(!ride||(!jump&&s.power)))spray(s.power?3:1,false);
   for(let j=0;j<particles.length;j++){
    const a=particles[j];a.age+=dt;
    if(a.age>=.57){pt.setXYZ(j,0,-10,0);continue}
    a.x+=a.dx*dt;a.y+=a.dy*dt;a.dy-=dt*9;a.z+=a.dz*dt;
    pt.setXYZ(j,a.x,a.y,a.z);
   }pt.needsUpdate=true;
   const y=H*(.497-ease*.207),distance=H*.85;
   camera.position.set(s.x*.15,y,distance);
   camera.rotation.order='YXZ';camera.rotation.x=-(.305-.20*ease);camera.rotation.y=-clamp((bend(s.d+16)-here)*.024,-.097,.097);
   camera.rotation.z=reduce?0:clamp(lean*.0014,-.032,.032);
   if(parade){
    ambient.intensity+=.09;
    const side=-1.881-.43*cos(t*.685),radius=4.93;
    camera.position.set(sin(side)*radius,1.57+.31*sin(t*.59),cos(side)*radius);
    camera.rotation.set(.019,side,0,'YXZ');
    if(camera.near!==2.62){camera.near=2.62;camera.updateProjectionMatrix()}
   }else if(ride)chase.cameraPose(t+gesture.offset(),dt,H,ratio,lean,jump,bend,basket.position);
   path?.animate(t,dt,ratio,lean,jump,speed,here);
   if(summer){
    const line=clamp(.518+.5*Math.tan(camera.rotation.x)/Math.tan(camera.fov*PI/360),.335,.544);
    if(abs(summer.fraction-line)>.018)summer.fraction=line;
    summer.update(t);
   }
   if(sea){sun.color.set(0xfff7df);sun.intensity=.87;ambient.color.set(0xd7eeff);ambient.intensity=.63;bounce.intensity=.16;scene.fog.color.set(0xb1e5ff)}
   lastSpeed+=dt;
   if(lastSpeed>.1||!label.textContent){
    if(ride){if(!parade)chase.hud(t,level)}else if(run)path.hud(t);else{
    setText(label,level+'구간 · '+assignment()+' '+(s.spree?'성공!':s.quest+'/'+s.goal));
    setText(detail,'함께 '+s.family+'팀 · 도착 '+s.delivered);
    fill.style.width=clamp(s.family*100/3,1,100)+'%';
    setText(boost,boost.classList.contains('tide-now')?'지금 모여라':s.cool>0?actionName+' '+Math.ceil(s.cool):actionName);
    boost.classList.toggle('rw-cool',s.cool>0);
    edge.style.opacity=s.power>0?'1':'0';
    }
    if(mark<t)note.style.opacity=0;
    lastSpeed=0;
   }
   trialGame?.animate(dt,t,here,jump,speed,lean);
   feat?.update(dt,t,here,jump,lean,speed);
   vault?.animate(dt,t,jump,lean);
   gesture?.update(dt,t,here,jump);
   if(ride)chase.wings?.render(t,dt,here,ratio);
   samples++;if(dt>.04)slowFrames++;
   if(t-windowStart>3){
    if(quality>1&&samples>8&&slowFrames>samples*.48){quality=1;resize()}
    samples=slowFrames=0;windowStart=t;
   }
   pools?.render(jump);
   light?.reflect(parade?1:quality);
   if(run)path.render();else renderer.render(scene,camera);
  }
  try{stageChange(api.stage());frameTick(0)}catch(err){destroy();throw err}
  return {tick:frameTick,destroy};
  function destroy(){
   locked=true;pauseCheck.disconnect();observer.disconnect();document.removeEventListener('keydown',shortcuts);
   vault?.destroy();feat?.destroy();trialGame?.destroy();pools?.destroy();
   summer?.dispose();
   path?.destroy();ark?.destroy();light?.destroy();dust?.destroy();mount?.destroy();nile?.destroy();traps?.destroy();chase?.destroy();
   const disposed=new Set();
   scout.traverse(obj=>{for(const m of [].concat(obj.material||[])){if(!disposed.has(m)){disposed.add(m);m.map?.dispose();m.dispose()}}});
   for(const c of [scene,...Object.values(prototypes)])c.traverse(g=>{if(g.geometry&&!disposed.has(g.geometry)){disposed.add(g.geometry);g.geometry.dispose()}});
   fxMat.map?.dispose();
   for(const o of [...new Set([...unit,...geo,flat,glow,shadowMat,fxMat])])o.dispose();
   for(const wall of walls)wall.mat.dispose();
   renderer.dispose();renderer.forceContextLoss();root.remove();
  }
 }
})();

