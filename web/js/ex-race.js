/* Three separate moving courses. All models, scenery and controls are local. */
(function(){
 'use strict';
 const games=window.EX10=window.EX10||{};
 for(const n of [1,4,5])games[n]=(host,api,s)=>journey(n,host,api,s);
 // A silent, isolated attract shot. No game clock, input events or saved data.
 window.BOExpParade=function(host,kid,sky){
  let time=0,raf=0,last=0;
  const s={kid,atmosphere:sky==='auto'?'dusk':sky},idle=()=>{};
  const view=journey(1,host,{parade:true,time:()=>time,stage:()=>1,add:idle,hint:idle,fx:idle},s);
  function shot(now){
   raf=requestAnimationFrame(shot);
   if(document.hidden||!host.isConnected){last=0;return}
   if(last&&now-last<40)return;
   const dt=last?Math.min(.081,(now-last)/1000):0;
   last=now;time+=dt;view.tick(dt);
  }
  raf=requestAnimationFrame(shot);
  return {light:id=>{s.atmosphere=id==='auto'?'dusk':id},destroy(){cancelAnimationFrame(raf);view.destroy()}};
 };
 function journey(n,host,api,s){
  const parade=!!api.parade;
  const T=window.THREE,ride=n===1,run=n===4,sea=n===5;
  const node=(cls,txt='',tag='div')=>{const x=document.createElement(tag);x.className=cls;x.textContent=txt;return x};
  const root=node('runway rw'+n),styles=node('','', 'style');
  styles.textContent='.runway{position:relative;overflow:hidden;width:100%;height:100%;background:#68bade;touch-action:none;user-select:none;--key:clamp(54px,9vh,82px)}.runway canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}.rw-scene{position:absolute;inset:0 0 auto;display:flex;justify-content:space-between;align-items:flex-start;gap:6px;padding:10px;pointer-events:none}.rw-label,.rw-metric,.rw-beads{color:#fff4cd;line-height:1.22;background:#082a43dc;border:1.5px solid #fff3b1b5;border-radius:16px;box-shadow:0 3px 7px #09233836;text-shadow:0 2px 2px #02182d;font-size:clamp(15px,1.9vw,22px);padding:7px 12px}.rw-metric{background:#164945ee;color:#bcffed;white-space:nowrap}.rw4 .rw-metric{background:#672818dd;color:#ffe4a2}.rw-gauge{height:8px;background:#00192f;border-radius:8px;margin-top:5px;overflow:hidden}.rw-gauge div{height:100%;background:linear-gradient(90deg,#47ebd6,#ffea8f);border-radius:8px}.ex-ten button.rw-key{position:absolute;display:grid;place-items:center;bottom:3%;background:linear-gradient(160deg,#184869ed,#061d34ed);border-radius:50%;width:var(--key);height:var(--key);border:2px solid #ffea9b;box-shadow:inset 0 2px 1px #fff6,0 4px 0 #061728aa;color:white;font-size:calc(var(--key) * .48);line-height:1;font-family:var(--f-display);touch-action:none}.ex-ten .rw-key.rw-pressed{transform:translateY(3px);background:#026e6e}.ex-ten .rw-key.rw-left{left:3%}.ex-ten .rw-key.rw-right{right:3%}.ex-ten .rw-key.rw-action{border-radius:24px;background:linear-gradient(#fff3a8,#ffac26);width:calc(var(--key) * 1.85);color:#682507;left:50%;margin-left:calc(var(--key) * -.925);font-size:clamp(18px,2.2vw,25px);height:calc(var(--key) * .83);box-shadow:0 4px 0 #a2481b}.ex-ten .rw-action.rw-cool{background:#0d3747df;color:#fff5cc;border-color:#facd8b;box-shadow:0 3px 0 #15273f}.rw-beads{position:absolute;left:50%;top:19%;transform:translateX(-50%);white-space:nowrap;opacity:0;transition:opacity .22s;background:#142439db;color:#ffdf73;pointer-events:none}.rw-beads.rw-bad{color:#ffd7ac;background:#712d18ee}.rw-pulse{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 45px #2ef5ff96;transition:opacity .2s}.rw-map{position:absolute;top:0;right:0;pointer-events:none}.rw-map:empty{display:none}@media(max-height:500px){.runway{--key:50px}.rw-scene{padding:4px}.rw-label,.rw-metric,.rw-beads{padding:4px 9px;font-size:14px;border-radius:10px}.rw-gauge{height:5px}.rw-beads{top:13%}.ex-ten .rw-key.rw-action{font-size:17px;min-height:44px}.ex-ten .rw-key.rw-left{left:10%}.ex-ten .rw-key.rw-right{right:10%}}@media(max-width:355px){.rw-label,.rw-metric{font-size:14px;padding:6px 8px}}';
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
  const basket=add(scene),crags=ride?window.BOExpCrags():null;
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
   if(ride)part.crag=crags.bind(xyz,rgb,areas);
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
   varying vec3 vTrackPt;uniform float raceScroll;uniform float raceOffset;uniform float raceTime;
   float exhash(vec2 p){vec3 q=fract(p.xyx*vec3(.1373,.1231,.1717));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
   float exsand(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(exhash(i),exhash(i+vec2(1,0)),f.x),mix(exhash(i+vec2(0,1)),exhash(i+1.),f.x),f.y);}
   `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 pos2=vTrackPt.xz+vec2(raceOffset,-raceScroll);
   float closeUp=1.-smoothstep(8.,42.,-vTrackPt.z);
   if(vTrackPt.y<.055){
     float grain=exsand(pos2*14.);
     float patches=exsand(pos2*vec2(.85,1.5));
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
  let quality=1.45;
  function resize(){
   const w=host.clientWidth||390,h=host.clientHeight||680;
   ratio=w/h;H=max(7.4,10.9/ratio);
   camera.aspect=ratio;camera.fov=58;camera.updateProjectionMatrix();
   renderer.setPixelRatio(min(devicePixelRatio||1,quality,Math.sqrt(1650000/(w*h))));
   renderer.setSize(w,h,false);
  }
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  const cloth=[0x26b6ba,0xce432a,0x384071,0xffbb42],boots=0x45282a,skin=0xedab71;
  function person(parent,x,z,mode=0,small=1){
   const g=add(parent,x,0,z),body=add(g),limbs=[],c=cloth[mode%4];
   g.scale.setScalar(small);
   mesh(body,p=>{
    p(tub,c,0,1,0,.68,.6,.46);
    p(tub,0xffc55a,0,.86,0,.71,.095,.48);p(cone,c,0,1.06,0,.86,.92,.68);
    p(rock,skin,0,1.58,-.04,.65,.7,.63);p(rock,mode===1?0x482221:0xf9dfb9,0,1.72,.022,.76,.62,.74);
    p(tub,mode===1?0xed5930:0x8b4135,0,1.77,0,.769,.106,.7,0,0,.04);
    p(cube,0x744930,0,1.11,.24,.42,.37,.18);p(cube,0xba7644,0,1.19,.348,.44,.18,.081);
    p(cube,0xffd25c,0,1.12,.399,.08,.1,.03);
    for(const a of [-1,1]){
     p(rock,skin,.315*a,1.52,0,.11,.18,.14);
     p(cube,0xf8d894,.188*a,1.24,.156,.057,.37,.116,-.4);
    }
   });
   for(const a of [-1,1]){
    const leg=add(g,.16*a,.71,0),arm=add(body,.36*a,1.251,0);
    mesh(leg,p=>{p(tub,0x99482b,0,-.3,0,.22,.55,.22);p(rock,boots,0,-.6,-.037,.27,.25,.39)});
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
  const friend=window.BO3D.models.trioKid(['choeon','hyu','onwoo'][heroId],{lite:true});
  const scout=friend.group;
  frame.add(scout);scout.rotation.y=PI;scout.traverse(m=>{if(m.isMesh)m.castShadow=true});
  const mount=ride?window.BOExpCamel(frame,friend,{T,shadow,reduce}):null;
  if(!ride){
   scout.scale.setScalar(2.69/friend.size.height);shadow(hero,0,.1,1.28,1.1);
   if(sea)for(let i=0;i<4;i++)party.push(person(frame,(i%2?1:-1)*(.9+i*.09),.8+Math.floor(i/2)*.95,[0,2,3,1][i],.69+i*.045));
  }
  let seed=19701+n;function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
  if(!Number.isInteger(s.seed))s.seed=Math.floor(Math.random()*147);
  const lane=2.86;
  function bend(d){return (reduce?.55:1)*(sin(d*.028)*4+sin(d*.0125)*8+sin(d*.077)*.51)}
  const segments=[];
  function palm(p,x,z,h){
   p(tub,0x865433,x,h/2,z,.34,h,.32,0,0,.069);for(let i=1;i<9;i++)p(tub,0xb47739,x-.069*(h*i/10-h*.5),h*i/10,z,.391,.12,.378,0,0,.069);
   for(let k=0;k<8;k++){const y=k*.785;
    p(rock,k%2?0x3c8439:0x73aa36,x+sin(y)*1.04-.13,h+(k%3)*.25,z+cos(y)*1.04,.97,.35,3.45,.25-k%3*.3,y,0);p(cone,k%2?0x499b4e:0x5f962b,x+sin(y)*1.88-.14,h-.155+(k%3)*.12,z+cos(y)*1.88,.63,1.88,.5,PI*.695,y,.125)}
   p(rock,0xbb6b2a,x+.25,h-.26,z+.28,.56,.62,.62);
  }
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
   if(run||sea){sky.style.backgroundSize=ratio<.76?'auto 305%':'100% 305%';sky.style.backgroundPositionX=ratio<.76?(run?'40%':'74%'):'50%'}
   if(!reduce)sky.style.transform='translate3d('+(sin(t*.058)*2-here*.2)+'%,0,0)';
  }
  // Water curtains bend towards the road. The blue bands travel at different speeds.
  const walls=[];
  if(sea){
   for(const side of [-1,1]){
    const steps=126,layers=16,len=(steps+1)*(layers+1);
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
      const z=i-13,d=s.d+z,off=bend(d)-here,u=sin(.41*d+phase*.95),r=sin(.87*d-phase*1.1),h=9.45+1.68*sin(d*.16)+.7*u;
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
    p(cube,sea?0xebbd7a:run?0xc47c49:0xde9c53,0,-.23,0,25,.38,16.07);
    if(ride){
     p(cube,0xd59c5b,-28,-.72,0,43,1.12,22);
     p(cube,0xd6a064,49,-.72,0,48,1.12,24);
     for(let j=0;j<2;j++){
      const a=i*1.21+j*3.54;
      p.crag('far',j?0xb66e51:0xd39058,54+j*5,-.35,3*j,34,7+4.25*cos(a),34,a);
     }
    }
    p(cube,sea?0xe4b474:run?0xe2a060:0xf2bd79,0,-.064,0,9.6,.15,16.04);
    if(!ride)for(const x of [-4.72,4.72])p(cube,0xffdf9c,x,.021,0,.12,.027,15.95);
    for(const a of [-1,1]){
     if(!ride)p(cube,sea?0x9faca2:0xc98950,a*4.44,.012,0,.52,.008,16);
     if(ride)for(let j=0;j<16;j++){
      const x=a*(4.74+.19*sin(j*5.1)),w=.22+.18*sin(i+j*4);
      p(rock,j%2?0xc68548:0xe9ad66,x,.023,j-7.7,w,w*.21,.15+w,.03,a*j*.46);
     }
    }
    for(let j=0;j<31;j++){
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
      if(i%2===0)for(let k=0;k<4;k++){
       const z=-5+k*1.26,y=3+sin(k*.8);
       p(rock,0x18436c,5.63*side,y,z,.21,.39,.87);
       p(cone,0x18436c,5.63*side,y,z-.51,.46,.38,.39,1.57);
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
      const rockColor=run?0xa34636:0xba6836;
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
      }else for(let k=0;k<6;k++){
       const x=side*(6.25+rand()*3.18),z=rand()*15-7.4;
       p(rock,k%2?0x965232:0xeb9f59,x,.29,z,.67+rand()*1.8,.45+rand()*1.19,1.34,0,rand());
       if(!run||k<2)for(let j=0;j<4;j++)p(cone,j%2?0x4d842f:0x9db331,x+j*.16,.239,z-.45,.33,.97,.42,0,0,j*.39-.72);
      }
      if(!ride&&i%3===0)palm(p,6.7*side,-4,3.2+rand()*4.1);
      if(ride||i%4===1){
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
      if(run){p(rock,rockColor,side*15,1.5,0,12,7+rand()*11,14);p(rock,0xf59b50,side*14.6,1,2,10,5,11)}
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
      }else p(rock,0x8e4948,side*(26+rand()*22),2,1,26,15+rand()*27,21);
      if(!ride&&i%2===1){
       p(tub,0x633329,side*5.46,1.9,-6,.112,3.8,.112);
       for(let a=0;a<3;a++)p(cube,a===1?0xf6ca66:0xa82b25,side*(5.85+a*.39),3.3,-6,.41,.88-a*.1,.11,0,0,.03*a);
      }
     }
    }
   });
   if(run)for(const side of [-1,1]){const sh=shadow(g,side*4.98,-3,5,1.91);sh.rotation.z=side*.35}
   segments.push(g);
  }
  for(let i=0;i<11;i++)sector(i);

  const pursuit=[];
  const gulls=[];
  if(!sea)for(let j=0;j<7;j++){
   const bird=add(scene);
   const wings=[-1,1].map(a=>{const wing=add(bird);mesh(wing,p=>{p(rock,0x44334b,a*.56,0,0,1.29,.123,.42,0,a*.29,a*.18);p(rock,0x403148,a*1.43,.05,.08,.91,.091,.275,0,-a*.5,-a*.25)});return wing});
   gulls.push({bird,wings});
  }
  const ark=ride?window.BOExpArk({T,basket,scene,reduce}):null;
  if(run){
   for(const side of [-1,1]){
    const team=add(scene);
    mesh(team,p=>{
     p(cube,0xab5022,0,.78,0,1.45,1.13,1.27);
     for(const sign of [-1,1]){
      p(tub,0x4d2e28,.74*sign,.59,0,1.33,.12,1.33,0,0,PI/2);
      p(tub,0xefa947,.82*sign,.59,0,.9,.14,.9,0,0,PI/2);
      p(cube,0xffcc43,.66*sign,1.26,-.41,.13,.18,2.8);
     }
     p(rock,0x532d25,0,.97,-1.67,1.05,1.19,2.29);
     p(rock,0x713922,0,1.57,-2.48,.68,1.4,.95,.44);
     p(rock,0xc37944,0,1.92,-2.9,.58,.72,1.05);
     p(rock,0xe9b260,0,1.9,-2.6,.78,.29,.72);
     p(tub,0x144f62,0,1.66,0,.82,.91,.68);
     p(rock,skin,0,2.29,0,.66,.74,.66);p(rock,0xd49a37,0,2.59,0,.89,.45,.88);p(cube,0xe6ae37,0,2.33,.37,.71,.72,.1);
    });
    const legs=[];
    for(let k=0;k<4;k++){
     const l=add(team,(k%2?1:-1)*.28,.87,k<2?-1.18:-2.18);
     mesh(l,p=>{p(tub,0x633023,0,-.38,0,.187,.84,.2);p(rock,0x241c2a,0,-.79,0,.27,.23,.35)});legs.push(l);
    }
    pursuit.push({side,team,legs});
   }
  }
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
   if(ride)return p.crag('hazard',0x99513a,0,0,0,2.32,1.39,1.82,.05);
   p(rock,0x713f36,0,.49,0,2.14,1.33,1.36,.05,.28,-.322);
   p(rock,0xb2613d,-.29,.68,.1,1.53,1.32,1.37,.15);
   p(rock,0x8f5145,.53,.4,.482,1,.9,.86);
   p(cube,0xff6623,0,1,.697,.96,.63,.112);
   for(const a of [-1,1])p(cube,0xfff0bd,0,1,.776,.115,.686,.052,0,0,a*.82);
  });
  model('fence',p=>{
   for(const a of [-1,1]){
    p(cube,0x63333a,a*4.08,.64,0,.37,1.36,.4);
    p(tub,0xffcc38,a*4.08,1.361,0,.61,.3,.61);
   }
   p(cube,0x923622,0,.455,0,8.8,.675,.36);
   for(let j=-7;j<=7;j++)p(cube,0xffdb7d,j*.56,.45,.212,.22,.679,.071,0,0,-.37);
   for(let j=-1;j<2;j++)for(const a of [-1,1])p(cube,0xabffce,j*2.86+a*.23,1.2,.22,.69,.164,.23,0,0,-a*.73);
  });
  model('gate',p=>{
   for(const side of [-1,1]){
    p(tub,0x074770,side*1.29,1.6,0,.257,3.2,.26);p(tub,0x45fff5,side*1.29,1.61,.07,.149,3.3,.15);
    p(rock,0xffde5a,side*1.29,3.26,0,.59,.69,.6);
   }
   p(cube,0x0e739e,0,3.17,0,2.55,.47,.241);p(cube,0x6cfff2,0,3.43,0,2.58,.091,.245);
   for(const a of [-1,1])p(cube,0xfffcbd,a*.211,3.16,.16,.56,.113,.09,0,0,-a*.48);
  },true);
  model('friend',p=>{
   for(const a of [-1,1]){
    const x=a*.35,k=a<0?.77:1;
    p(cone,a===1?0xac402d:0x148c87,x,.75*k,0,.842,k*1.7,.8);p(rock,skin,x,1.57*k,0,.57,.63,.63);
    p(rock,0xffe0a6,x,1.73*k,-.01,.72,.62,.65);
    p(tub,0x773637,x,1.71*k,0,.71,.094,.67);
    p(tub,skin,x+a*.4,1.3*k,.09,.14,.78,.15,0,0,-a*.7);
   }
   p(rock,0xffff8a,0,2.4,0,.648,.645,.57);
   p(cube,0xffb029,0,2.38,.272,.361,.36,.057,0,0,.77);
  });
  for(const k of ['stone','fence','friend','star'])shadow(prototypes[k],0,0,k==='fence'?8.7:1.8,1.05);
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
  const dust=ride&&!reduce?hoofDust():null;
  const sparkGeo=new T.BufferGeometry(),dots=new Float32Array(54*3),particles=[];
  const pt=new T.BufferAttribute(dots,3);sparkGeo.setAttribute('position',pt);
  const fxMat=new T.PointsMaterial({color:0xfff3a2,size:ride?.34:.11,transparent:true,opacity:.9,depthWrite:false});
  if(ride){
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
   const i=s.seq++,stage=api.stage(),v=s.next,key=(i*13+stage*7+Math.floor(i/7)*3+s.seed+Math.floor(i/11)*(s.seed%7+1))%17;
   const good=i===0?0:[0,1,-1,0,-1,1,-1,0,1,0,1,-1,1,0,-1,1,0][key];
   const items=[];
   if(run&&i%max(4,9-Math.floor(stage/2))===3){items.push([0,'fence'])}
   else{
    const type=sea?(i%4===3?'gate':'friend'):'star';
    items.push([good,type]);
    if(i>0&&type!=='gate'){
     const others=[-1,0,1].filter(x=>x!==good);
     items.push([others[key%2],'stone']);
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
   if(ride)return chase.jump();
   if(run){s.cool=1.04;s.jump=.92}
   if(sea){s.cool=6.8;s.power=2.65;markText('옆길 가족도 모여요!')}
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
  const light=ride?window.BOExpLight({T,scene,camera,renderer,root,sky,sun,bounce,ambient,flat,s,reduce,segments,basket,scroll,offset,lightTime,bend}):null;
  const chase=ride?window.BOExpChase.create({s,api,host,root,scene,T,camera,sky,sun,ambient,reduce,markText,spray,bar,boost,keyButton,label,detail,edge,fill}):null;
  function shortcuts(e){
   if(host.inert||locked||e.repeat||e.target.closest?.('.ex-strip,.ex-stop'))return;
   const k=e.key.toLowerCase();
   if(k==='arrowleft'||k==='a')move(-1);
   else if(k==='arrowright'||k==='d')move(1);
   else if(k==='arrowup'||k===' '||k==='w')action();
   else if(ride&&(k==='shift'||k==='arrowdown'||k==='s'))chase.dash();
   else return;
   e.preventDefault();
  }
  if(!parade)document.addEventListener('keydown',shortcuts);
  let touch=null;
  canvas.addEventListener('pointerdown',e=>{if(host.inert)return;canvas.setPointerCapture(e.pointerId);touch={x:e.clientX,y:e.clientY,id:e.pointerId,changed:false}});
  canvas.addEventListener('pointermove',e=>{
   if(host.inert||!touch||touch.id!==e.pointerId)return;
   if(touch.y-e.clientY>38){action();touch.changed=true;touch.y=e.clientY}
   else if(ride&&e.clientY-touch.y>38){chase.dash();touch.changed=true;touch.y=e.clientY}
   const dx=e.clientX-touch.x;
   if(abs(dx)>32){move(Math.sign(dx)*(abs(dx)>64?2:1));touch.x=e.clientX;touch.changed=true}
  });
  canvas.addEventListener('pointerup',e=>{
   if(touch&&!touch.changed&&!host.inert){
    const r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)*2/r.width-1;
    let best=1e9;
    for(const k of [-1,0,1]){
     const distance=abs(v.set(k*lane,.8,0).project(camera).x-u);
     if(distance<best){best=distance;s.lane=k}
    }
   }
   touch=null;
  });
  canvas.addEventListener('pointercancel',()=>touch=null);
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
   row.passed=true;
   const close=row.items.find(([k])=>abs(s.x-k*lane)<1.42);
   let type=row.items[0][1]==='fence'?'fence':close?.[1]||'empty';
   if(type==='fence'&&jump>=.43)type='jump';
   if(sea&&s.power>0&&row.items[0][1]==='friend')type='friend';
   if(run&&type==='stone'&&jump>.64)type='jump';
   if((type==='stone'||type==='fence')){
    s.combo=0;s.slow=.85;s.gap-=9;
    api.fx('bad');markText(type==='fence'?'장벽 앞에서 점프!':'바위를 피해 봐!',true);return;
   }
   if(type==='empty'||type==='stone'){s.combo=0;return}
   if(type==='gate'&&!s.family){markText('먼저 가족을 데려오자!');return}
   s.combo++;s.picks++;
   const extra=min(5,Math.floor(s.combo/3));
   let points=10+extra;
   if(type==='star'){

    if(run)s.gap+=5;
   }else if(type==='jump'){points+=6;s.gap+=7;markText('멋진 점프!  +'+points)}
   else if(type==='friend'){s.family=min(9,s.family+1);markText('가족이 모였어!  '+s.family+'팀')}
   else if(type==='gate'){points+=s.family*24;for(let i=0;i<s.family;i++)objective('special');markText(s.family?'가족 '+s.family+'팀 도착!  +'+points:'길을 찾았어!  +'+points);s.delivered+=s.family;s.family=0}
   if(s.combo%5===0&&type==='star')markText('★  '+s.combo+'연속  +'+points);
   api.add(points);api.fx(s.combo%5?'good':'win');spray(18,true);
   objective('star');if(type==='jump')objective('special');
  }
  function stageChange(step){
   if(ride)return chase.stageChange(step);
   if(s.stage!==step){s.picks=0;s.quest=0;s.spree=0}
   s.stage=step;
   if(!Number.isFinite(s.quest)){s.quest=0;s.spree=0}
   s.goal=[0,12,4,run?2:6,15,6,run?3:7,19,7,run?4:9,22][step];
   if(step>1){markText(step+'구간  ·  '+assignment()+' '+s.goal+'번');api.fx('win')}
   api.hint(run?'좌우로 바위를 피해! 가로로 긴 장벽은 점프해.':'가족을 모아 푸른 문으로! 모여라를 누르면 옆길까지 닿아.');
  }
  let lastSpeed=0,slowFrames=0,samples=0,windowStart=0;
  function setText(elem,str){if(elem.textContent!==str)elem.textContent=str}
  function assignment(){
   return s.stage%3===2?'연속':s.stage%3===0?(run?'점프 성공':'가족 도착'):(run?'돌파':'안내');
  }
  function frameTick(dt){
   const t=api.time(),level=api.stage();
   if(s.stage!==level)stageChange(level);
   s.cool=max(0,s.cool-dt);s.slow=max(0,s.slow-dt);s.jump=max(0,s.jump-dt);s.power=max(0,s.power-dt);
   const speed=parade?7.65:ride?chase.velocity(dt,t,level):(run?10.78+level*.664:8.8+level*.65)*(s.slow>0?.51:1);
   const ease=clamp((H-7)/15,0,1);
   const prevX=s.x; s.x+=(s.lane*lane-s.x)*(1-Math.exp(-dt*11.2));s.d+=speed*dt;
   const jump=ride?chase.jumpHeight(dt):(s.jump>0?sin(PI*s.jump/.92)*2.24:0);
   const here=bend(s.d);scroll.value=s.d;offset.value=here;lightTime.value=reduce?0:t;
   while(!parade&&s.next<s.d+119)generate();
   while(s.rows.length&&s.rows[0].d<s.d-14){
    const row=s.rows.shift(),a=objs.get(row.id);
    if(a)for(const item of a){item.visible=false;(free[item.name]||(free[item.name]=[])).push(item)}
    objs.delete(row.id);
   }
   for(const row of s.rows){
    if(!row.passed&&row.d-s.d<(ride?.86:.54))pass(row,jump);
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
    if(ride&&traps.prototypes[type])traps.animate(g,type,t,row.d-s.d,clamp(1-(row.d-s.d)/28,0,1));
    }
   }
   for(const wall of walls)wall.update(t,here);
   for(let i=0;i<segments.length;i++){
    const idx=Math.floor(s.d/16)-2,d=(idx+(i-idx%11+11)%11)*16;
    const g=segments[i],left=bend(d-8),right=bend(d+8);
    g.position.set((left+right)/2-here,0,s.d-d);g.rotation.y=-Math.atan2(right-left,16);
    g.scale.z=Math.hypot(16,right-left)/16+.016;
   }
   if(!ride)cloudDrift(t,here);
   if(ride){
    const lightNow=light.weather(t,dt);
    dust?.update(dt,jump,here);
    nile.update(t,s.d,here,lightNow.night,lightNow.dusk,speed);
   }
   for(let j=0;j<gulls.length;j++){
    const {bird,wings}=gulls[j],u=reduce?0:t;
    bird.position.set(sin(u*.145)*14+(j-3)*3.25,10+sin(u*.34+j*.45)*1.18,-31-Math.abs(3-j)*3.45);
    wings[0].rotation.z=.43*sin(u*4.1+j);wings[1].rotation.z=-wings[0].rotation.z;
   }
   const lean=(s.x-prevX)/max(.01,dt);
   frame.position.y=jump;
   hero.position.set(s.x,0,0);
   if(ride)mount.update(dt,speed,jump,lean,s.power>0||s.fever>0,t);else friend.update(dt,(run?2.54:2.07)*(s.slow>0?.68:1));
   hero.rotation.y=clamp(-lean*.013,-.26,.26);
   frame.rotation.z=clamp(-lean*.008,-.17,.17);
   if(ride){
    if(s.gap>0)s.gap=clamp(s.gap+dt*(s.power>0?-2.4:.8),0,79);
   if(s.gap<=0)chase.catchUp();
    if(parade)basket.visible=false;
    else ark.update(t,dt,s,ratio,bend,here);
   }else {
    if(run){
     s.gap=clamp(s.gap-dt*(1+.093*level),1,80);
     if(s.gap<=1){s.combo=0;s.gap=26;s.slow=0;markText('샛길로 피했어! 다시 달리자.',true)}
     for(const {side,team,legs} of pursuit){
      team.position.set(side*(3.37+.33*ease),.052*abs(sin(t*12)),1.37+ease*.85+s.gap*.029);
      team.scale.setScalar(.86);
      team.rotation.y=.036*sin(t*4);
      legs.forEach((g,k)=>g.rotation.x=sin(t*14+k*1.7)*.59);
     }
    }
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
   }else if(ride)chase.cameraPose(t,dt,H,ratio,lean,jump,bend,basket.position);
   if(sea)scene.fog.color.setHSL(.594,.61,.72+.053*sin(t*.13));
   lastSpeed+=dt;
   if(lastSpeed>.1||!label.textContent){
    if(ride){if(!parade)chase.hud(t,level)}else{
    setText(label,level+'구간 · '+assignment()+' '+(s.spree?'성공!':s.quest+'/'+s.goal));
    setText(detail,run?'추격대 '+Math.ceil(s.gap)+'m 뒤':'함께 '+s.family+'팀 · 도착 '+s.delivered);
    fill.style.width=clamp(run?s.gap*1.25:s.family*100/9,1,100)+'%';
    setText(boost,s.cool>0&&(!run||s.cool>.4)?(run?'점프':actionName+' '+Math.ceil(s.cool)):actionName);
    boost.classList.toggle('rw-cool',s.cool>0);
    edge.style.opacity=s.power>0?'1':'0';
    }
    if(mark<t)note.style.opacity=0;
    lastSpeed=0;
   }
   samples++;if(dt>.04)slowFrames++;
   if(t-windowStart>3){
    if(quality>1&&samples>8&&slowFrames>samples*.48){quality=1;resize()}
    samples=slowFrames=0;windowStart=t;
   }
   light?.reflect(parade?1:quality);
   renderer.render(scene,camera);
  }
  stageChange(api.stage());
  frameTick(0);
  return {tick:frameTick,destroy(){
   locked=true;observer.disconnect();document.removeEventListener('keydown',shortcuts);
   ark?.destroy();light?.destroy();dust?.destroy();mount?.destroy();nile?.destroy();traps?.destroy();chase?.destroy();
   const disposed=new Set();
   scout.traverse(obj=>{for(const m of [].concat(obj.material||[])){if(!disposed.has(m)){disposed.add(m);m.map?.dispose();m.dispose()}}});
   for(const c of [scene,...Object.values(prototypes)])c.traverse(g=>{if(g.geometry&&!disposed.has(g.geometry)){disposed.add(g.geometry);g.geometry.dispose()}});
   fxMat.map?.dispose();
   for(const o of [...new Set([...unit,...geo,flat,glow,shadowMat,fxMat])])o.dispose();
   for(const wall of walls)wall.mat.dispose();
   renderer.dispose();renderer.forceContextLoss();root.remove();
  }};
 }
})();

