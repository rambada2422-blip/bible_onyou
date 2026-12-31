/* 고센의 여섯 작업터. 세계 좌표는 m, 도구의 시간은 게임 시계의 초.
   저장·판정·카메라와 분리된 장면 소품으로 정지 부분은 작업터별 1회 병합한다. */
(function () {
 'use strict';
 window.BOYardTools=function(T,scene){
  const {PI,sin,cos,sqrt,abs,min,max,pow}=Math,TAU=2*PI,
   clamp=x=>min(1,max(0,x||0)),smooth=q=>q*q*(3-2*q),V=(...args)=>new T.Vector3(...args);
  let seed=314929,disposed=false;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const geos=new Set(),keep=g=>(geos.add(g),g),bank=new Map(),mats=new Set(),own=m=>(mats.add(m),m);
  const group=(p,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g};
  const world=group(scene);world.name='고센 · 벽돌 일터';
  const [sheaves,mine,spring,kiln,rack,road]=[[-3.5,-2],[0,-4.5],[3.5,-2],[0,1],[3.2,1.9],[-3.3,1.9]].map(([x,z])=>group(world,x,0,z));
  const grain=new Uint8Array(256*256*4);
  for(let j=0;j<grain.length;j+=4){
   grain[j]=rnd()*255;grain[j+1]=rnd()*255;grain[j+2]=rnd()*255;grain[j+3]=255
  }
  const texture=new T.DataTexture(grain,256,256,T.RGBAFormat);
  texture.wrapT=texture.wrapS=T.RepeatWrapping;texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter;texture.needsUpdate=true;
  const time={value:0},soak={value:0},stir={value:0};
  const clay=own(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:24,specular:0x282320}));
  clay.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{yrGrain:{value:texture},yrClock:time,yrWet:soak,yrStir:stir});
   shader.vertexShader='attribute float yrSurface;varying float yrKind;varying vec3 yrLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     yrKind=yrSurface;yrLocal=position;
   `);
   shader.fragmentShader='varying float yrKind;varying vec3 yrLocal;uniform sampler2D yrGrain;uniform float yrClock,yrWet,yrStir;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 p=yrLocal;
     vec2 q=p.xz+vec2(.451,.864)*p.y;
     vec3 fine=texture2D(yrGrain,q*.73).rgb-.5;
     vec3 plaster=texture2D(yrGrain,q*.059+.5).rgb-.5;
     float weather=.17*fine.g+.066*plaster.b;
     if(yrKind>.5&&yrKind<1.5){
       float curl=sin(p.x*16.2+p.z*7.6)*.006+sin(p.y*81.+12.*p.z)*.002;
       vec2 board=vec2(p.x*.11+p.z*.147,(p.y+p.z*.34+curl)*1.42);
       weather+=(texture2D(yrGrain,board).r-.5)*.34;
       weather+=.044*sin((p.y+p.z*.34+curl)*240.);
     }else if(yrKind>2.5&&yrKind<3.5){
       weather+=.056*sin(p.y*156.+plaster.y*.33)+.085*fine.r;
     }else if(yrKind>3.5&&yrKind<4.5){
       weather+=.033*cos(p.x*453.)+.05*cos(p.z*216.);
     }else if(yrKind>4.5&&yrKind<5.5){
       float waves=cos(53.*q.x+31.*q.y+yrClock*1.5)+sin(97.*q.y-40.*q.x+yrClock*3.1);
       diffuseColor.rgb+=vec3(.68,.87,1.)*smoothstep(1.57,2.,waves)+.039*waves;
     }else if(yrKind>6.5){
       float d=length(p.xz);
       float folds=sin(d*40.-yrClock*yrStir*6.+plaster.x+.6*sin(14.*p.x));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.315,.117,.054),yrWet*.47);
       weather+=.084*folds-.12*plaster.y;
       diffuseColor.rgb+=vec3(.17,.16,.128)*yrWet*smoothstep(.89,1.0,folds+plaster.y*.24);
     }
     diffuseColor.rgb*=1.+weather;
    `).replace('#include <specularmap_fragment>',`
      #include <specularmap_fragment>
      specularStrength*=yrKind>6.5?.39+yrWet*1.1:yrKind>4.5?1.47:yrKind>2.5&&yrKind<3.5?.37:.12;
    `);
  };
  const unitUp=V(0,1,0),cache=(key,maker)=>{if(!bank.has(key))bank.set(key,keep(maker()));return bank.get(key)};
  const cube=cache('cube',()=>new T.BoxGeometry()),ell=cache('ell',()=>new T.SphereGeometry(1,14,9)),
    peb=cache('peb',()=>new T.DodecahedronGeometry(1));
  const drum=(n,k)=>cache('d'+n+'-'+k,()=>new T.CylinderGeometry(k,1,1,n)),ring=(k,n)=>cache('r'+k+'-'+n,()=>new T.TorusGeometry(1,k,6,n));
  const colours=new Map(),rgb=c=>{if(!colours.has(c))colours.set(c,new T.Color(c));return colours.get(c)};
  // Retain indexed vertices. The mixed material tag lets wood, clay, bronze,
  // water and linen share one draw without a large image atlas.
  function batch(){
   let xyz=[],norm=[],colour=[],kind=[],idx=[];
   const p=V(),s=V(),v=V(),axis=new T.Quaternion(),rot=new T.Euler(),m=new T.Matrix4(),nm=new T.Matrix3();
   function put(g,c,k,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(rx!==null)axis.setFromEuler(rot.set(rx,ry,rz));
    m.compose(p.set(x,y,z),axis,s.set(w,h,d));nm.getNormalMatrix(m);
    const a=g.attributes.position,b=g.attributes.normal,q=g.index,base=xyz.length/3,l=rgb(c);
    for(let i=0;i<a.count;i++){
     v.fromBufferAttribute(a,i).applyMatrix4(m);xyz.push(v.x,v.y,v.z);
     v.fromBufferAttribute(b,i).applyMatrix3(nm).normalize();norm.push(v.x,v.y,v.z);
     colour.push(l.r,l.g,l.b);kind.push(k);
    }
    for(let j=0;j<(q?q.count:a.count);j++)idx.push(base+(q?q.getX(j):j))
   }
   const box=(c,...a)=>put(cube,c,1,...a);
   const rock=(c,...a)=>put(peb,c,0,...a);
   const ball=(c,...a)=>put(ell,c,3,...a);
   const disk=(c,x,y,z,r,h,k=1,n=18,surf=3)=>put(drum(n,k),c,surf,x,y,z,r,h,r);
   const hoop=(c,x,y,z,r,th,surf=6,rx=PI/2,ry=0,rz=0)=>put(ring(Math.round(th/r*100)/100,24),c,surf,x,y,z,r,r,r,rx,ry,rz);
   function rod(c,a,b,r,k=1,n=7,surf=1){
    const d=v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length();
    axis.setFromUnitVectors(unitUp,d.normalize());
    put(drum(n,k),c,surf,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,len,r,null);
   }
   function tri(c,a,b,d,surf=2){
    const n=V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))).normalize(),o=xyz.length/3,l=rgb(c);
    for(const point of [a,b,d]){xyz.push(...point);norm.push(n.x,n.y,n.z);colour.push(l.r,l.g,l.b);kind.push(surf)}
    idx.push(o,o+1,o+2)
   }
   function mesh(parent,x=0,y=0,z=0){
    const g=keep(new T.BufferGeometry());
    for(const [k,v] of [['position',xyz],['normal',norm],['color',colour],['yrSurface',kind]])g.setAttribute(k,new T.Float32BufferAttribute(v,k==='yrSurface'?1:3));
    g.setIndex(idx);const o=new T.Mesh(g,clay);o.position.set(x,y,z);parent.add(o);return o;
   }
   return {put,box,rock,ball,disk,hoop,rod,tri,mesh}
  }
  const soft=own(new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p;void main(){float d=dot(p,p);gl_FragColor=vec4(.119,.082,.089,.51*(1.-smoothstep(.08,.98,d)));}'
  }));
  const plane=keep(new T.PlaneGeometry());
  const shade=(parent,w,d,x=0,z=0,y=.016)=>{
   const o=new T.Mesh(plane,soft);o.rotation.x=-PI/2;o.position.set(x,y,z);o.scale.set(w,d,1);parent.add(o)
  };
  const split=0x542b22,bark=0x744021,honey=0xb46c32,cedar=0x92502b,reed=0xfada82,
   flax=0xd5a050,sun=0xffc74f,copper=0xb15b29,lapis=0x135668,jade=0x159591,salt=0xffedc5,dark=0x31252a;
  function band(b,x,y,z,r,h=.054){
   for(let j=0;j<3;j++)b.disk(j===1?lapis:reed,x,y+(j-1)*h*.37,z,r,j===1?h*.63:h*.12,1,24)
  }
  function jug(b,x,y,z,h){
   const profile=[[0,.168],[.042,.186],[.125,.262],[.355,.322],[.532,.306],[.736,.179],[.817,.135],[.917,.129],[.965,.161],[1,.153]];
   for(let i=0;i<profile.length-1;i++){
    const [a,r]=profile[i],[n,k]=profile[i+1];
    b.disk(i===0?0x673125:i===7?reed:0xc56436,x,y+h*(a+n)/2,z,h*r,h*(n-a),k/r,32)
   }
   b.disk(dark,x,y+h*1.001,z,.124*h,.004,1,24);
   b.disk(0x37bad1,x,y+h*1.005,z,.102*h,.005,1,24,5);
   band(b,x,y+.432*h,z,h*.323,h*.136);
   for(const sign of [-1,1])b.put(ring(.17,22),copper,3,x+sign*.268*h,y+.671*h,z,.115*h,.185*h,.119*h,0,0,-.46*sign)
  }
  function edge(b,x,z,rx,rz,col){
   for(let j=0;j<36;j++){
    const t=j*2.4,s=.62+rnd()*.62,v=.043+rnd()*.118;
    b.rock(col[j%col.length],x+rx*s*sin(t),.011,z+rz*s*cos(t),v,v*(.16+rnd()*.32),v*.7,.12,t)
   }
  }
  // 0. Half-cut barley and a group of tied sheaves. Stalk tips and the
  // weighted cereal heads are distinct so they remain readable up close.
  const reeds=batch();shade(sheaves,2.55,1.97,.03,.04);
  reeds.put(ell,0xa47644,0,0,.016,0,1.04,.039,.811);
  edge(reeds,0,0,.83,.61,[0x875539,0xdcaa64,0xbb8c4e]);
  for(let i=0;i<184;i++){
   let a=rnd()*TAU,r=sqrt(rnd()),x=.93*r*sin(a),z=.714*r*cos(a),y=.064+rnd()*.19;
   const c=[reed,flax,0xb37726][i%3];
   reeds.tri(c,[x-.013,.02,z],[x+.013,.02,z],[x+.08*sin(a),y,z+.055*cos(a)]);
   if(i%2)reeds.tri(c,[x,y,z],[x+.022,y,z],[x+.088,y+.025,z+.119])
  }
  reeds.mesh(sheaves);
  function hay(parent,x,z,h,roll){
   const b=batch();
   for(let i=0;i<64;i++){
    const t=i*2.4,v=sqrt((i+.5)/64),dx=sin(t)*v,dz=cos(t)*v,a=.745+rnd()*.246;
    const f=(r,y)=>[dx*r,y,dz*r];
    const col=[0xf5c044,0xf5d893,0xad641d,0xec9d36][i%4];
    b.rod(col,f(.265,0),f(.103,.463),.016,.77,4,2);
    b.rod(col,f(.103,.46),f(.243,a),.013,.58,4,2);
    b.tri(col,f(.118,.474),f(.133,.538),[dx*.364+.055*cos(t),a-.105,dz*.364]);
    b.rod(i%3===0?reed:0xe99820,f(.241,a-.044),f(.311,a+.101),.021,.14,5,2)
   }
   for(let i=0;i<6;i++)b.hoop(i===2||i===4?flax:bark,0,.405+.019*i,0,.122+abs(3-i)*.004,.014,2);
   b.rock(bark,0,.459,.122,.049,.043,.051);
   b.rod(reed,[0,.447,.113],[.082,.236,.214],.016,.5);
   const obj=b.mesh(parent,x,.036,z);obj.scale.setScalar(h);obj.rotation.z=roll;return obj
  }
  const straw=[hay(sheaves,-.407,-.177,.83,.207),hay(sheaves,.43,-.242,.904,-.21),hay(sheaves,.018,.216,.806,.013)];
  // 1. Excavation, thrown clods and a copper-edged spade.
  const pit=batch();shade(mine,2.54,2.08);pit.put(ell,0x7c452c,0,0,.033,0,1.077,.106,.837);
  pit.put(ell,0x734130,7,0,.12,0,.941,.052,.702);
  edge(pit,0,0,.89,.706,[split,0x90552f,0xaf7451]);
  for(let i=0;i<32;i++){
   const a=i*TAU/32,r=.112+rnd()*.133,h=.096+rnd()*.18;
   pit.rock(i%2?0xa05932:0xaa6841,.882*sin(a),.057,.716*cos(a),r,h*(.92-.38*cos(a)),r*.85,.34,a);
   if(i%3===0)pit.put(ell,0x9d5a2e,7,.54*sin(a),.14,.49*cos(a),r,.046,r*.63)
  }
  for(let i=0;i<13;i++){
   const a=i*2.4;pit.put(ell,0x916656,5,.38*sin(a),.172,.36*cos(a),.039+rnd()*.086,.006,.022,0,a)
  }
  pit.mesh(mine);
  const shovel=batch();
  shovel.rod(honey,[0,.131,0],[0,1.054,0],.035,.872,12);
  shovel.rod(copper,[0,.141,0],[0,.291,0],.046,1,12,6);
  for(const k of [-1,1]){
   shovel.rod(cedar,[0,1.04,0],[.12*k,1.17,0],.026);
   shovel.tri(0xaf6c47,[0,-.139,0],[.151*k,.021,0],[.137*k,.189,.043],6);
   shovel.tri(0xad6040,[0,-.139,0],[0,.2,.064],[.137*k,.189,.043],6);
   shovel.rod(sun,[0,-.139,0],[.151*k,.021,0],.011,.87,6,6)
  }
  shovel.rod(bark,[-.135,1.174,0],[.135,1.174,0],.033,.97,12);
  const spade=shovel.mesh(mine,-.283,.19,.028);spade.rotation.order='YXZ';
  // 2. A dry-stone well with a turning winch, braided cord and stave bucket.
  const well=batch();shade(spring,2.782,2.09,.072,-.039);
  const basin=group(spring,.12,0,-.28);
  edge(well,0,0,.86,.61,[0x7c6454,0xb09675,0xe2c8a3]);
  well.disk(0x116478,0,.139,0,.481,.02,1,36,5);
  for(let k=0;k<3;k++){
   const n=16,r=.527;
   for(let i=0;i<n;i++){
    const a=(i+.5*k)*TAU/n;
    well.put(cube,[0xc6a179,0xb28e72,0xe9c99d,0xb08a69,0xc59c69][(i+3*k)%5],0,r*sin(a),.102+k*.177,r*cos(a),.188,.171,k===2?.211:.178,.01,a,.01*sin(i));
   }
  }
  for(const k of [-1,1]){
   const x=.655*k;
   well.box(bark,x,.913,0,.131,1.804,.128,0,.064,-.004);
   well.rod(honey,[x,1.34,0],[k*.824,1.77,0],.04);
   well.rod(cedar,[x,.12,k*.47],[x,.779,0],.05);
   for(let j=0;j<3;j++){
    well.box(j===1?lapis:flax,x,1.428+j*.066,0,.146,.06,.149);
    well.box(j===1?lapis:flax,x,.385+j*.062,0,.146,.058,.149)
   }
   well.ball(sun,x,1.77,.066,.042,.046,.017)
  }
  well.box(cedar,0,1.82,0,1.85,.139,.162);well.box(honey,0,1.915,0,1.947,.063,.216);
  for(let i=-5;i<=5;i++)well.box(i%2?lapis:sun,i*.149,1.819,.092,.069,.071,.021,0,0,PI/4);
  well.mesh(basin);
  const roller=batch();
  roller.rod(cedar,[-.837,1.262,0],[.914,1.262,0],.083,1,18);
  for(let i=-6;i<=6;i++)roller.hoop(flax,i*.034,1.262,0,.092,.018,2,0,PI/2);
  roller.box(bark,.923,1.125,0,.06,.372,.064);
  roller.rod(honey,[.936,.972,0],[1.082,.972,0],.033);
  const crank=group(basin,0,1.262,0);roller.mesh(crank,0,-1.262,0);
  const pail=batch();
  for(let i=0;i<13;i++){
   const a=i*TAU/13;
   pail.box(i%2?honey:cedar,.174*sin(a),.143,.174*cos(a),.081,.286,.026,.067,a)
  }
  for(let j=0;j<2;j++)pail.hoop(j?copper:dark,0,.048+.195*j,0,.184,.015);
  pail.disk(0x38cfed,0,.224,0,.161,.032,1,24,5);
  for(let j=0;j<10;j++){
   const p=k=>[.169*cos(k*PI/10),.25+.183*sin(k*PI/10),0];
   pail.rod(dark,p(j),p(j+1),.012,1,5,6)
  }
  const bucket=pail.mesh(basin,0,.282,.071),rope=batch();rope.disk(flax,0,-.5,0,.014,1,1,7,2);
  const cord=rope.mesh(basin,0,1.261,.071);
  const jars=batch();jug(jars,-.563,0,.32,.72);jug(jars,.465,0,.473,.49);
  jars.mesh(spring);shade(spring,.73,.59,-.559,.35);shade(spring,.61,.516,.464,.46);
  // 3. Throwing rings, chips of straw pressed into the clay, and a linen
  // awning. Only the rim sits in front of the player; canvas opens at the side.
  kiln.scale.set(.92,1,.92);
  const claypit=batch();shade(kiln,2.42,1.947,0,.019);
  edge(claypit,0,0,.95,.684,[bark,0xad6238,0xb57d4c]);
  function basinSide(b,x,y,z,r1,r2,h,c){
   const wall=cache('basin'+r1,()=>new T.CylinderGeometry(r2,r1,h,48,1,true));
   b.put(wall,c,3,x,y+h*.5,z,1,1,1)
  }
  basinSide(claypit,0,.036,0,.469,.588,.088,0x844128);
  basinSide(claypit,0,.124,0,.588,.747,.252,0xa95531);
  basinSide(claypit,0,.376,0,.747,.783,.081,0xbe6636);
  claypit.hoop(0xc9774a,0,.456,0,.76,.046,3);
  claypit.hoop(0xf4c581,0,.337,0,.729,.009,3);
  claypit.hoop(0xf4c581,0,.208,0,.648,.012,3);
  for(let j=0;j<52;j++){
   const tip=(k,y,r)=>[r*sin(k*TAU/52),y,r*cos(k*TAU/52)];
   claypit.tri(j%2?0x266671:0xf1c679,tip(j,.224,.662),tip(j+.49,.322,.723),tip(j+.987,.224,.662),3);
   if(j%2===0)claypit.rock(0xe6bc78,.773*sin(j*TAU/52),.441,.773*cos(j*TAU/52),.024,.02,.025)
  }
  for(const sign of [-1,1])claypit.put(ring(.207,26),0xb65d34,3,.757*sign,.328,0,.097,.129,.17,PI*.41,0,.04);
  claypit.disk(0x74331c,0,.097,0,.547,.068,1,32);
  claypit.mesh(kiln);
  const dough=batch();
  dough.put(ell,0xad6333,7,0,-.031,0,.705,.107,.705);
  for(let i=0;i<75;i++){
   const a=i*2.399,r=sqrt(i/75)*.64,x=r*sin(a),z=r*cos(a),h=.036+.022*rnd();
   dough.put(peb,[0xa95832,0x914824,0xb6673d][i%3],7,x,h+.012,z,.058+rnd()*.112,.032+rnd()*.032,.067,.14,a);
   if(i%3!==0)dough.box(i%2?flax:reed,x,.105,z,.091+rnd()*.086,.009,.012,.011,a+.9,.131)
  }
  const dry=batch();
  for(let i=0;i<134;i++){
   const a=i*2.4,r=.495*sqrt(i/134);
   dry.box([0xca8d32,reed,0x9f6224][i%3],r*sin(a),.061+rnd()*.049,r*cos(a),.116+.159*rnd(),.018,.023,rnd()*.64,a+1.3,.33*rnd())
  }
  const strawFill=dry.mesh(kiln);
  const mixture=dough.mesh(kiln),paddle=batch();
  paddle.rod(honey,[0,-.11,0],[0,.442,0],.024,.89,9);
  paddle.box(0x70321d,0,-.072,0,.145,.192,.033);
  paddle.disk(bark,0,.393,0,.028,.104,1,10);
  const spoon=paddle.mesh(kiln);
  const tent=batch();
  for(const x of [-.99,-.331]){
   const h=x<-.9?1.56:1.198;
   tent.rod(bark,[x,.016,-.594],[x,h+.064,-.594],.033,1,9);
   tent.rod(cedar,[x,h,-.926],[x,h,-.185],.022);
   for(let j=0;j<4;j++)tent.disk(j===1?lapis:flax,x,h-.038-.028*j,-.594,.04,.026,1,10);
   tent.ball(sun,x,h+.082,-.594,.036,.059,.036)
  }
  tent.rod(cedar,[-.99,1.553,-.594],[-.331,1.194,-.594],.022);
  tent.mesh(kiln);
  const sail=batch(),sailPos=(u,v)=>[-.99+.66*u,1.57-.36*u-.071*sin(PI*u),-.90+.707*v];
  for(let k=0;k<12;k++)for(let j=0;j<10;j++){
   const pt=(i,l)=>sailPos((j+i)/10,(k+l)/12),c=k%4===0?lapis:k%4===1?jade:k%4===2?salt:reed;
   sail.tri(c,pt(0,0),pt(0,1),pt(1,1),4);sail.tri(c,pt(0,0),pt(1,1),pt(1,0),4);
   if(k===11){const v=sailPos((j+.5)/10,1);v[1]-=.117;v[2]+=.016;sail.tri(j%2?lapis:reed,pt(0,1),v,pt(1,1),4)}
  }
  const shadeCloth=sail.mesh(kiln),clothPoints=shadeCloth.geometry.attributes.position,rest=clothPoints.array.slice();
  // 4. Finger-jointed brick mould, a wooden press with a raised crossbar
  // and a drying mat holding the last row of bricks.
  const drier=batch();shade(rack,2.622,2.134,0,-.041);
  for(let i=0;i<38;i++)drier.rod(i%2?0xcea16a:0xb28344,[-1,.057,-.786+i*.034],[1,.057,-.786+i*.034],.019,1,6,2);
  for(let i=0;i<12;i++)drier.rod(split,[-.958+i*.173,.078,-.82],[-.958+i*.173,.078,.516],.008,1,4);
  for(const side of [-1,1]){
   drier.box(split,side*.525,.113,.164,.098,.117,.776);
   drier.box(cedar,0,.326,.166+side*.264,1.246,.218,.064);
   drier.box(honey,side*.481,.333,.166,.081,.21,.596);
   for(let k=0;k<3;k++)drier.box(k===1?honey:bark,0,.207,.164+.179*(k-1),1.323,.079,.175);
   for(const x of [-.582,.582])drier.ball(copper,x,.35,.166+side*.296,.024,.028,.011)
  }
  drier.box(0x824525,0,.314,.166,.033,.155,.514);
  for(const side of [-1,1])drier.put(cube,0xb26943,7,side*.228,.31,.163,.403,.108,.441);
  for(let j=0;j<49;j++)drier.rock(j%2?flax:reed,rnd()*1.936-.971,.095,-rnd()*.64-.112,.043,.006,.014,0,rnd()*TAU);
  drier.mesh(rack);
  const beater=batch();
  beater.box(cedar,0,.012,.166,.818,.082,.418);
  beater.box(honey,0,.037,.166,.784,.062,.392);
  for(const side of [-1,1]){
   beater.box(bark,side*.155,.109,.166,.051,.174,.074);
   beater.rod(flax,[side*.177,.177,.166],[side*.107,.177,.166],.036)
  }
  beater.rod(honey,[-.18,.176,.166],[.18,.176,.166],.032,1,12);
  const press=beater.mesh(rack);
  function brick(c){
   const b=batch();b.put(cube,c,3,0,0,0,.354,.111,.192);
   b.put(cube,c,3,0,.052,0,.339,.018,.177);
   for(let i=0;i<5;i++){
    const x=.268*rnd()-.13,z=.146*rnd()-.068;
    b.box(i%2?0xe89c62:0x844326,x,.063,z,.027,.004,.007,.012,1.64*rnd())
   }
   return b
  }
  const row=[];
  for(let i=0;i<10;i++)row.push(brick([0xc6703a,0xb35a34,0xd28b52][i%3]).mesh(rack,(i%5-2)*.383,.149,i<5?-.666:-.387));
  // 5. Axle runs along Z. Two large spoke wheels turn according to distance.
  // Bricks are laid in staggered courses, six to each level.
  const cart=group(road),wagon=batch();shade(cart,2.519,1.676,.048,.04);
  for(let j=-2;j<=2;j++)wagon.box(j%2?honey:cedar,.096,.488,j*.164,1.36,.084,.158);
  wagon.rod(split,[.097,.357,-.718],[.097,.357,.718],.049,1,12);
  for(const sign of [-1,1]){
   const z=sign*.355;
   wagon.box(bark,.104,.405,z,1.468,.114,.091);
   wagon.box(cedar,-.759,.463,z,.757,.063,.06,0,0,-.178);
   wagon.box(split,-1.101,.526,z,.184,.064,.079,0,0,-.178);
   wagon.rod(flax,[-1.153,.533,z],[-1.069,.516,z],.047,1,9,2);
   for(const x of [-.506,.701]){
    wagon.box(bark,x,.646,z,.054,.416,.067);
    wagon.box(sun,x,.859,z,.068,.037,.079);
    wagon.ball(copper,x,.626,z+sign*.051,.021,.023,.013)
   }
   for(let i=0;i<2;i++){
    wagon.box(i?cedar:honey,.097,.596+i*.151,sign*.409,1.346,.125,.047);
    wagon.box(i?lapis:cedar,.096+.637*sign,.596+i*.151,0,.063,.117,.865)
   }
   wagon.box(lapis,.097,.762,sign*.437,1.257,.076,.021);
   for(let j=-6;j<=6;j++)wagon.box(j%2?reed:sun,.097+j*.091,.762,sign*.45,.042,.041,.012,0,0,.785);
   for(const x of [-.537,.73])wagon.rod(flax,[x,.627,sign*.458],[x,.826,sign*.458],.018)
  }
  wagon.mesh(cart);
  const wheels=[-1,1].map(k=>{
   const b=batch();
   for(let j=0;j<12;j++){
    const a=j*TAU/12;
    b.rod(j%2?honey:cedar,[.068*sin(a),.068*cos(a),0],[.327*sin(a),.327*cos(a),0],.019,.933,7);
    b.ball(flax,.316*sin(a),.316*cos(a),.034*k,.013,.013,.009)
   }
   b.hoop(bark,0,0,0,.322,.039,1,0);b.hoop(copper,0,0,0,.348,.015,6,0);
   b.hoop(honey,0,0,.031*k,.298,.012,1,0);
   b.rod(cedar,[0,0,-.081],[0,0,.081],.083,1,15);b.rod(copper,[0,0,.063*k],[0,0,.112*k],.063,.84,12,6);
   b.ball(reed,0,0,.119*k,.028,.028,.012);
   return b.mesh(cart,.097,.357,.542*k)
  });
  const load=Array.from({length:12},(_,i)=>{
   const b=brick([0xd3834a,0xdc8650,0xc5693b,0xd57942][i%4]).mesh(cart,.091+(i%3-1)*.391,.597+floorRow(i)*.124,(Math.floor(i/3)%2-.5)*.264);
   b.rotation.y=.056*sin(13*i);return b
  });
  function floorRow(i){return Math.floor(i/6)}
  const glints=batch();
  glints.put(peb,0xd6ebed,5,0,0,0,.017,.038,.017);
  const waterDrops=glints.mesh(spring);
  const splashes=Array.from({length:13},(_,i)=>{
   if(!i)return waterDrops;
   const v=waterDrops.clone();spring.add(v);return v
  });
  const flecks=batch();flecks.put(peb,0xd7914f,0,0,0,0,.021,.024,.019);
  const dust=flecks.mesh(world),flurry=Array.from({length:20},(_,i)=>{
   if(!i)return dust;
   const v=dust.clone();world.add(v);return v
  });
  let turns=0,justPressed=0;
  const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  function update(dt,t,state={}){
   if(disposed)return;
   const {action,what}=state,p=clamp(state.phase),swing=sin(PI*p),haul=clamp(state.dispatch);
   const grab=(id)=>action==='take'&&what===id?swing:0;
   t=Number.isFinite(t)&&!reduced?t:0;dt=clamp(dt);
   time.value=t;soak.value=clamp(state.wet);
   const wet=soak.value,mix=clamp(state.mix),pour=grab(2),work=action==='mix'?swing:0;
   for(const [j,plant] of straw.entries()){
    plant.rotation.z=[.207,-.21,.013][j]+.021*sin(t*2.8+j*2.)+(j===2?grab(0)*.35:0);
    if(j===2)plant.position.y=.036+.134*grab(0)
   }
   spade.rotation.set(.084+grab(1)*.58,-.29,-.456+.67*grab(1),'YXZ');
   spade.position.y=.192+grab(1)*.223;
   bucket.position.y=.253+pour*.472;
   crank.rotation.x=pour*5.36;cord.scale.y=1.262-bucket.position.y-.423;
   for(let i=0;i<splashes.length;i++){
    const u=(p*2.5+.731*i)%1,b=splashes[i];b.visible=pour>.19;
    if(!b.visible)continue;
    b.position.set(.12+.23*sin(i*5.3)*u,bucket.position.y+.287+.075*sin(u*PI)-.52*u*u,-.21+.26*cos(i*5.3)*u);
    b.scale.setScalar(.3+pour*(1.-u));b.rotation.z=.59*sin(i*5.3)
   }
   stir.value=work;turns+=dt*work*7.75;
   const strawReady=clamp(state.straw);
   strawFill.visible=strawReady>0&&wet<1;
   strawFill.position.y=.105+.101*strawReady+.065*wet;
   strawFill.scale.setScalar(.632+.381*strawReady);
   mixture.visible=wet>0||mix>0;
   spoon.visible=action!=='mix';
   press.visible=action!=='press';
   mixture.rotation.y=-turns*.5;
   mixture.position.y=.222+.079*wet+.051*mix+.018*work;
   mixture.scale.setScalar(.861+.094*wet+.021*mix);
   spoon.position.set(.389*sin(turns+1.01),.358+work*.071,.389*cos(turns+1.01));
   spoon.rotation.set(.618*cos(turns+1.01),turns,-.515*sin(turns+1.01),'YXZ');
   for(let j=0;j<clothPoints.count;j++){
    const x=rest[3*j],y=rest[3*j+1],z=rest[3*j+2];
    const ripple=(.034*sin(4.3*t+10.*x+9.4*z)+.014*sin(7.2*t+14.*z))*sin((x+.99)*PI/.66);
    clothPoints.setXYZ(j,x,y+ripple,z+ripple*.7);
   }
   clothPoints.needsUpdate=true;
   const stroke=action==='press'?swing:0;
   press.position.y=.469-.074*stroke+.021*sin(p*TAU)*stroke;
   press.rotation.z=stroke*.046*cos(p*PI);
   if(stroke>.84)justPressed=.28;else justPressed=max(0,justPressed-dt);
   const pressed=min(5,Math.max(0,state.pressed||0)),total=Math.max(0,state.total||0);
   for(const [i,b] of row.entries()){
    b.visible=i<5||i-5<pressed;
    if(i>=5){
     const h=i===4+pressed?justPressed:0;
     b.position.y=.149+h*.36;b.rotation.z=h*.26
    }
   }
   let travelled=0;
   if(haul>0){
    // Exit to the left, then return empty from the same side.
    const out=haul<.51;
    const q=out?min(1,haul/.46):min(1,(1-haul)/.46);
    travelled=(reduced?.82:5.87)*smooth(q);
   }
   cart.position.x=-travelled;
   cart.rotation.z=.013*sin(travelled*13);
   cart.position.y=.011*abs(sin(travelled*11));
   for(const wheel of wheels)wheel.rotation.z=travelled/.357;
   const onboard=haul>0&&haul<.51?12:total%12;
   for(const [i,b] of load.entries())b.visible=i<onboard;


   const use=haul>0||work>.12||grab(1)>.17||justPressed>.024;
   for(const [i,d] of flurry.entries()){
    d.visible=use&&!reduced;if(!d.visible)continue;
    const u=(i*.639+t*1.88)%1,a=i*2.4;
    const pivot=haul?road:work>.12?kiln:grab(1)>.17?mine:rack;
    const radius=haul?.58+.36*u:.34+.29*u;
    d.position.copy(pivot.position);
    d.position.x+=radius*cos(a)+(haul?-travelled+.2:0);
    d.position.z+=radius*sin(a);
    d.position.y=(haul?.072:pivot===mine?.199:.379)+sin(PI*u)*(haul?.22:.29);
    d.scale.setScalar((.32+.88*sin(PI*u))*(haul?1.83:1.));d.rotation.y=a+u*4;
   }
  }
  function dispose(){
   if(disposed)return;disposed=true;world.parent?.remove(world);
   geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());texture.dispose();
   geos.clear();mats.clear();bank.clear();colours.clear()
  }
  update(0,0);
  return {update,dispose};
 };
})();
