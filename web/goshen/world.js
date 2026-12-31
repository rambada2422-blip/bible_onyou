/* 『탐험대 이야기』의 관찰 지형. 파리는 처음부터 애굽 쪽 좌표에만 있다. */
(function () {
  'use strict';
  const T = window.THREE;
  const kit = window.BO3D._modelKit;
  const places = [
    {id:'house', x:-4.8, z:0, range:1.85},
    {id:'pack', x:0, z:1.4, range:1.7},
    {id:'resident', x:2.2, z:-1.8, range:1.65},
    {id:'field', x:4.5, z:0, range:1.95},
    {id:'material', x:-6, z:2.5, range:1.35},
    {id:'lookout', x:6.5, z:-2.3, range:1.55}
  ];
  const start = {x:-4.4, z:1.1};
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const tau = Math.PI * 2;
  const unitBox = new T.BoxGeometry(1,1,1);
  const unitOrb = new T.SphereGeometry(1,8,6);
  const unitRod = new T.CylinderGeometry(1,1,1,8);
  const matrix = new T.Object3D();

  // One vertex-colour mesh for the stationary set. Do not allocate scene nodes per stalk or brick.
  function add(builder, geometry, color, x,y,z, sx,sy,sz, rx=0,ry=0,rz=0) {
    matrix.position.set(x,y,z); matrix.scale.set(sx,sy,sz); matrix.rotation.set(rx,ry,rz);
    matrix.updateMatrix(); builder.add(geometry,color,matrix.matrix);
  }
  function box(b,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    add(b,unitBox,color,x,y,z,w,h,d,rx,ry,rz);
  }
  function orb(b,color,x,y,z,rx,ry,rz) {
    add(b,unitOrb,color,x,y,z,rx,ry,rz);
  }
  function rod(b,color,a,c,r) {
    const delta = c.clone().sub(a);
    matrix.position.copy(a).add(c).multiplyScalar(.5);
    matrix.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize());
    matrix.scale.set(r,delta.length(),r);matrix.updateMatrix();b.add(unitRod,color,matrix.matrix);
  }
  const point = (x,y,z) => new T.Vector3(x,y,z);

  function tri(b,color,a,c,d) {
    const g = new T.BufferGeometry().setFromPoints([a,c,d]);
    g.computeVertexNormals(); b.add(g,color); g.dispose();
  }
  function pot(b,x,z,s,color) {
    const profile = [[.18,0],[.31,.08],[.39,.37],[.36,.55],[.24,.68],[.21,.72],[.26,.74],[.26,.79],[.17,.79],[.16,.70]];
    const geo = new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),14);
    add(b,geo,color,x,0,z,s,s,s);
    add(b,unitRod,'#493423',x,.704*s,z,.17*s,.015*s,.17*s);
    add(b,unitRod,'#e2b17a',x,.57*s,z,.352*s,.028*s,.352*s);
    geo.dispose();
  }
  function adobe(b,x,z,w,d,h,seed) {
    const rnd = kit.rng(seed), mortar = '#e3c198';
    box(b,'#ae7954',x,.2,z,w+.04,.4,d+.04);
    box(b,mortar,x,h/2+.16,z,w,h,d);
    box(b,'#c49a72',x,h+.16,z,w+.14,.18,d+.13);
    box(b,'#ead2a6',x,h+.28,z,w+.17,.12,d+.16);
    box(b,'#c59973',x,h+.32,z,w-.09,.07,d-.12);
    const front=z+d/2+.015, dx=x-w*.16;
    box(b,'#634637',dx,.62,front,.66,1.25,.04);
    box(b,'#4e4140',dx,.55,front+.03,.46,1.06,.016);
    box(b,'#95714e',dx,1.31,front+.03,.94,.14,.16);
    box(b,'#d5bb94',dx,.055,front+.19,.8,.11,.42);
    for (const side of [-1,1]) {
      const wx=x+side*w*.36, wy=h*.64;
      box(b,'#b58b65',wx,wy,front,.39,.48,.06);
      box(b,'#55483d',wx,wy,front+.034,.29,.38,.02);
      for(let j=-1;j<2;j++)box(b,'#ad8961',wx+.075*j,wy,front+.05,.027,.39,.025);
    }
    for (let i=0;i<Math.ceil(w*2);i++) {
      const bx=x+(rnd()-.5)*(w-.25), by=.32+rnd()*(h-.3);
      if(Math.abs(bx-dx)<.53 && by<1.4)continue;
      box(b,'#d2ac82',bx,by,front,.12+rnd()*.22,.025,.009);
    }
    for (let i=0;i<Math.ceil(w/.55);i++)
      add(b,unitRod,'#8c684c',x-w/2+.22+.53*i,h+.08,front+.08,.065,.24,.065,Math.PI/2);
  }

  function canopy(b,x,z,w,d) {
    const y=2.12, h=.36;
    for(const sign of [-1,1])rod(b,'#805c44',point(x+sign*w/2,0,z),point(x+sign*w/2,y+.16,z),.049);
    const cols=8;
    for(let i=0;i<cols;i++) {
      const left=x-w/2+w*i/cols, right=left+w/cols;
      const lat=t=>y+h*t-.18*Math.sin(Math.PI*t);
      const clr=i%2?'#bb7566':'#e9cea1';
      for(let j=0;j<3;j++){
        const t=j/3,u=(j+1)/3;
        const a=point(left,lat(t),z-d*t),c=point(right,lat(t),z-d*t),e=point(left,lat(u),z-d*u),f=point(right,lat(u),z-d*u);
        tri(b,clr,a,c,e); tri(b,clr,c,f,e);
      }
      box(b,clr,(left+right)/2,y-.09,z,w/cols,.18,.035);
      tri(b,clr,point(left,y-.18,z),point(right,y-.18,z),point((left+right)/2,y-.24,z+.01));
    }
  }

  function palm(b,x,z,h,seed,turn=0) {
    // turn: 줄기가 기우는 쪽과 잎 방향을 함께 돌린다. 0이면 예전 그대로 (동쪽으로 기움, 고센 마을 P2-3).
    const rnd=kit.rng(seed),bend=.18+rnd()*.28,cx=Math.cos(turn),cz=Math.sin(turn);
    for(let i=0;i<7;i++) {
      const a=i/7,c=(i+1)/7;
      const p=point(x+bend*a*a*cx,h*a,z+bend*a*a*cz),q=point(x+bend*c*c*cx,h*c,z+bend*c*c*cz);
      rod(b,i%2?'#ad8254':'#916f49',p,q,.16-.055*a);
    }
    const tones=['#375d4b','#4b7255','#5e8258','#72905a'],tx=x+bend*cx,tz=z+bend*cz;
    for(let k=0;k<9;k++) {
      const angle=k*tau/9+rnd()*.17+turn, ax=Math.cos(angle), az=Math.sin(angle), span=h*(.35+rnd()*.14);
      const spine=t=>point(tx+span*ax*t,h+.49*Math.sin(Math.PI*t)-.34*t*t,tz+span*az*t);
      rod(b,'#807a4d',spine(0),spine(.43),.028);
      for(let j=0;j<8;j++){
        const t=j/9, u=(j+1)/9, a=spine(t), e=spine(u);
        const wide=span*(.035+.15*Math.sin(Math.PI*(t+.12)));
        for(const sign of [-1,1]){
          const end=point(e.x-az*wide*sign+ax*.11,e.y-.13-.09*t,e.z+ax*wide*sign+az*.11);
          tri(b,tones[(k+(sign===1?1:0))%tones.length],a,e,end);
        }
      }
    }
    for(let k=0;k<3;k++) orb(b,'#99623e',tx+.13*Math.cos(k*2),h-.25,tz+.13*Math.sin(k*2),.095,.18,.075);
  }

  function person(b,x,z,turn,guard) {
    const robe=guard?'#a86547':'#75908a';
    const clothes=new T.CylinderGeometry(.19,.30,.8,8);
    add(b,clothes,robe,x,.64,z,1,1,.84,0,turn);clothes.dispose();
    box(b,'#d8be93',x,.7,z,.46,.065,.34,0,turn);
    orb(b,'#ad7653',x,1.22,z,.16,.21,.155);
    orb(b,guard?'#3e5054':'#d6bd90',x,1.37,z,.18,.11,.17);
    if(guard) {
      box(b,'#f0d9ad',x,1.36,z,.34,.045,.29,0,turn);
      box(b,'#d8b56b',x+.21,.84,z,.10,.27,.18,0,turn);
    } else {
      rod(b,'#ad7653',point(x+.16,.96,z),point(x+.51,.97,z+.07),.055);
      rod(b,'#ad7653',point(x+.50,.97,z+.07),point(x+.68,1.02,z+.09),.042);
    }
  }

  function terrainTexture(){
    const c=document.createElement('canvas');c.width=1024;c.height=768;
    // 수천 번 채운 흙 무늬를 마지막에 한 번 읽어 입체 장면의 바닥으로 쓴다.
    // 2D 그리기와 3D 표시가 같은 그래픽 대기열을 길게 점유하지 않게 한다.
    const g=c.getContext('2d',{willReadFrequently:true}),rnd=kit.rng(36);
    const px=x=>(x+20)*c.width/40,py=z=>(z+15)*c.height/30;
    g.fillStyle='#bea37e';g.fillRect(0,0,c.width,c.height);
    g.fillStyle='#73936c';g.beginPath();g.moveTo(px(.5),0);
    for(let z=-15;z<=15;z+=.4)g.lineTo(px(.4+.35*Math.sin(z*1.6)),py(z));
    g.lineTo(c.width,c.height);g.lineTo(c.width,0);g.fill();
    for(let i=0;i<10000;i++){
      const x=rnd()*c.width,y=rnd()*c.height;
      g.fillStyle=i%3?'rgba(255,242,194,.11)':'rgba(85,68,44,.09)';
      g.beginPath();g.ellipse(x,y,.9+rnd()*4,.4+rnd()*1.4,rnd()*.3,0,tau);g.fill();
    }
    function path(ink,thick,pts) {
      g.strokeStyle=ink;g.lineWidth=thick;g.lineJoin='round';g.lineCap='round';g.beginPath();
      pts.forEach(([x,z],i)=>i?g.lineTo(px(x),py(z)):g.moveTo(px(x),py(z)));g.stroke();
    }
    const main=[[-15,.25],[-8,.45],[-3,.45],[.1,.39],[3.5,.54],[6,.04],[12,-.8]];
    path('#bca47e',55,main);path('#d8c39a',47,main);
    for(const pathPts of [[[-7,.55],[-6,2.3],[-2,2.6],[.6,1.4]],[[1,.3],[2,-1.6],[5.3,-2.5],[7.2,-2.4]]])
      path('#c5b48a',24,pathPts);
    for(let i=0;i<650;i++){
      const x=75+rnd()*835,y=py(.39)+(rnd()-.5)*40;
      g.fillStyle=i%4?'#c4ad86':'#dfcdaa';g.fillRect(x,y,1+rnd()*3,.7+rnd()*1.3);
    }
    const fields=[[1.43,2.1,3.15,3.95],[3.5,2,8.5,4.8],[3.5,-5,8.7,-3]];
    for(const [x0,z0,x1,z1] of fields) {
      g.fillStyle='#796750';g.fillRect(px(x0),py(z0),px(x1)-px(x0),py(z1)-py(z0));
      for(let z=z0+.1;z<z1;z+=.33)path('#89955c',3,[[x0+.1,z],[x1-.1,z+.08]]);
    }
    for(const [z0,z1] of [[-15,-.95],[2.75,15]]) {
      path('#7c8067',18,[[.30,z0],[.30,z1]]);
      path('#4b9db0',11,[[.30,z0],[.30,z1]]);
      for(let i=0;i<13;i++){
        const z=z0+rnd()*(z1-z0);path('#9ed0cd',1.4,[[.22,z],[.33,z+.20]]);
      }
    }
    const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;return tex;
  }

  function scenery() {
    const b=new kit.Builder(), rnd=kit.rng(112);
    adobe(b,-4.7,-3.2,3.2,2.6,2.1,12);adobe(b,-7.3,-2.9,1.85,2.3,1.75,14);
    adobe(b,-1.75,-5.1,2.3,2,2.28,18);adobe(b,-7.1,-6.4,2.9,2.4,3.1,19);
    adobe(b,-4.3,-7.8,2,1.8,2.7,20);adobe(b,8.4,-6.8,2.6,2,1.45,21);
    canopy(b,-4.7,-1.01,2.3,1.0);
    box(b,'#a3714f',-4.8,.39,-1.16,1.62,.12,.56);
    for(const x of [-5.47,-4.13]) box(b,'#885d41',x,.18,-1.16,.1,.34,.44);
    for(const [x,z,s,col] of [[-5.72,-1.13,.96,'#ad6549'],[-5.48,-.82,.7,'#ca8e5f'],[-3.76,-1.14,.88,'#985f46'],[-4.0,-1.74,.62,'#c48958'],[-6.9,1.95,.71,'#ae7350']])pot(b,x,z,s,col);
    for(const x of [-5.2,-4.86,-4.55]) add(b,unitRod,'#dbb07a',x,.49,-1.14,.12,.065,.12);
    box(b,'#b68461',-2.45,.34,-2.7,1.55,.68,.22);
    box(b,'#e3c597',-2.45,.72,-2.7,1.65,.08,.28);
    // A folded cloth over the food gives the first observation a human scale.
    box(b,'#51827a',-4.67,.49,-1.17,.46,.043,.63);
    box(b,'#446e67',-4.67,.38,-.86,.46,.20,.03,-.08);
    person(b,-5.6,-1.58,.22,false);
    pot(b,4.38,1.57,.88,'#a7684e');
    for(const [x,z] of [[3.65,1.67],[3.87,1.69],[4.02,1.68]]){
      box(b,'#a3805f',x,.13,z,.25,.24,.38);
      box(b,'#c2a97a',x,.27,z,.25,.035,.38);
    }
    // Travellers' parcels: a packed satchel at the crossing and folded cloth in the side lane.
    for(const [x,z,ink] of [[-6.15,2.64,'#b5955b']]){
      orb(b,ink,x,.25,z,.43,.25,.28);
      box(b,'#dbbd82',x-.14,.28,z,.07,.39,.48);box(b,'#dbbd82',x+.14,.28,z,.07,.39,.48);
    }
    for(let i=0;i<3;i++)box(b,['#b8a175','#789089','#bc8d60'][i],-6.16,.12+i*.1,2.44,.73-.06*i,.09,.42,0,.08*i);
    for(let i=0;i<4;i++)box(b,'#ba9470',-7+i*.58,.19,3.21,.55,.38,.34);
    box(b,'#b18e58',6.6,.13,-2.45,1.25,.26,.68);
    for(let i=0;i<5;i++)box(b,'#d2b17b',6.04+.28*i,.28,-2.45,.24,.05,.72);
    person(b,2.28,-2.06,.6,false);
    for (const [x,z,h,seed] of [[1.1,-3.75,3.5,1],[7.55,-2.9,3.7,4],[8.8,2.3,2.95,2],[-8.5,-.6,2.95,6],[-2,-7.6,3,3],[4.9,-6.55,3.4,10],[8.1,7.65,2.45,8]])palm(b,x,z,h,seed);
    for(const [x0,z0,cols,rows] of [[1.48,2.16,5,5],[3.52,2.05,13,7],[3.55,-4.9,13,5]]){
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const x=x0+i*.38+rnd()*.08,z=z0+j*.34+rnd()*.05;
        const tone=['#4c7445','#698c47','#869a4d','#6b8443'][Math.floor(rnd()*4)];
        const a=point(x,.02,z), h=.26+rnd()*.22;
        tri(b,tone,a,point(x-.15,h*.65,z+.02),point(x-.17,h,z-.06));
        tri(b,tone,a,point(x+.09,h*.78,z+.06),point(x+.15,h*.91,z-.08));
        const tip=point(x+.04,h+.16,z+.07);
        tri(b,'#abc176',a,point(x-.052,h*.59,z+.06),tip);
        tri(b,'#849e54',a,tip,point(x+.13,h*.55,z+.07));
        if(j%2===0)orb(b,'#c5ae63',tip.x,tip.y,tip.z,.037,.1,.032);
      }
    }
    for(let j=0;j<10;j++){const x=3.25+j*.56;box(b,'#9c8862',x,.29,1.83,.055,.55,.055,0,0,.07*Math.sin(j));}
    rod(b,'#b29d71',point(3.18,.39,1.83),point(8.37,.41,1.83),.026);
    for(let i=0;i<6;i++)box(b,i%2?'#bdac91':'#a89c88',.32,.088,-2.12+i*.22,1.12,.168,.20,0,.01*Math.sin(i));
    for (const x of [-.17,.81])for(const z of [-2.18,-.92]){
      box(b,'#ad9a7b',x,.21,z,.16,.42,.19);
      box(b,'#d8c6a9',x,.46,z,.21,.08,.24);
    }
    // Small date-fruit baskets and the recessed, shaded doorway remain readable through the swarm.
    pot(b,-5.05,-.96,.42,'#ac7957');
    for(const [x,z] of [[-6.35,-1.8],[-4.0,-1.8]])box(b,'#80654c',x,.23,z,.24,.46,.29);
    // Low scrub and stones mark the edges of the traversable path and the lookout.
    for(let i=0;i<78;i++){
      const x=-8.4+rnd()*17.2,z=(i%2?.92:-.88)*(1.7+rnd()*4.0);
      if(x>1.3 && z>1.9 && z<5.1 || x>3.2 && z< -2.8)continue;
      if(x<0 && z<-.66 || Math.abs(x)<.7)continue;
      const scale=.050+rnd()*.095;
      if(i%4===0)orb(b,'#b09a80',x,.052,z,scale*1.8,scale*.62,scale);
      else for(let j=0;j<4;j++){
        const ang=j*Math.PI*.5+i;
        tri(b,x>0?'#758657':'#ad9961',point(x,.01,z),point(x+.07,.02,z+.035),
          point(x+scale*Math.cos(ang),scale*(1.35+rnd()),z+scale*Math.sin(ang)));
      }
    }
    // Distant bluffs give the lane a horizon even on a landscape tablet.
    for(let i=0;i<23;i++){
      const x=-28+i*2.58, z=-12-rnd()*2.6;
      orb(b,i%2?'#c3ae93':'#d0b598',x,.24,z,2.4+rnd()*2,1.5+rnd()*2.3,1.7+rnd()*1.8);
    }
    return b.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  }

  function swarmImage(){
    const c=document.createElement('canvas');c.width=64;c.height=48;
    const g=c.getContext('2d');
    for(const side of [-1,1]){
      g.fillStyle='#b2bdaa';g.strokeStyle='#40433a';g.lineWidth=2.8;
      g.beginPath();g.ellipse(32+side*11,19,11,5.5,side*-.53,0,tau);g.fill();g.stroke();
    }
    g.fillStyle='#252e2d';g.beginPath();g.ellipse(32,27,5.6,10,.1,0,tau);g.fill();
    g.fillStyle='#171f20';g.beginPath();g.arc(32,16.7,4,0,tau);g.fill();
    const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;return tex;
  }

  function flies(scene) {
    const rnd=kit.rng(8), cells=[];
    for(const [cx,cz,n,reach] of [[-4.8,-.9,38,1.05],[-6,.47,20,.85],[-3.2,.37,39,1.08],[-1.24,.45,34,.79],[-3.2,-1.55,15,.85]]){
      for(let i=0;i<n;i++)cells.push([cx+(rnd()-.5)*reach*1.65,.35+rnd()*1.6,cz+(rnd()-.5)*reach*1.6,rnd()*tau,.85+rnd()*1.4]);
    }
    const visitors=7;
    const positions = new Float32Array((cells.length+visitors)*3);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
    const material=new T.PointsMaterial({map:swarmImage(),size:1,transparent:true,depthWrite:false,sizeAttenuation:false});
    const flock=new T.Points(geometry,material);flock.frustumCulled=false;scene.add(flock);
    return {setSize(w,width){material.size=clamp(w/width*.215,3.9,9);},update(t,bag){
      geometry.setDrawRange(0,cells.length+(bag?visitors:0));
      if(bag)for(let i=0;i<visitors;i++){
        const a=t*(2.4+i*.46)+i*3.13,offset=(cells.length+i)*3;
        positions[offset]=Math.min(-.18,bag.x+.32*Math.cos(a));
        positions[offset+1]=bag.y+.43+.14*Math.cos(a*1.6);
        positions[offset+2]=bag.z+.32*Math.sin(a);
      }
      for(let i=0;i<cells.length;i++){
        const [x,y,z,phase,speed]=cells[i],a=t*speed+phase;
        positions[3*i]=Math.min(-.18,x+.27*Math.cos(a*2.2)+.08*Math.sin(a*4.7));
        positions[3*i+1]=y+.14*Math.sin(a*3.5);
        positions[3*i+2]=z+.24*Math.sin(a*2.2);
      }
      geometry.attributes.position.needsUpdate=true;
    }};
  }

  function create(canvas,{onFrame=()=>{}, field=null, paper=false}={}) {
    const helpers={T,kit,point,add,box,orb,tri,rod,pot,adobe,canopy,palm,person,unitRod};
    const origin=field?.start || start;
    const patrolOrigin=field?.patrolOrigin || {x:-2.5,z:-1.7};
    const stops=field?.places || places;
    // 두 화면은 위치·지면·보폭·관찰과 근접 판정·동료·짐·숨기 상태를 공유한다.
    // 그림 지도로 시작하는 동안에는 WebGL 문맥을 만들지 않는다.
    let renderer=null,resolution=null,drawing=null,onlyPaper=false;
    function enable3D(){
      if(renderer)return true;
      if(onlyPaper)return false;
      try{
        renderer=new T.WebGLRenderer({canvas,antialias:OnyouFieldResolution.antialias(),alpha:false,powerPreference:'low-power',preserveDrawingBuffer:false});
      }catch(error){
        if(field)throw error;
        onlyPaper=true;return false;
      }
      // 호렙과 같이 CPU가 그리는 기기에서는 발·짐에 붙인 접지 그림자를 유지하고
      // 고정 지형의 깊이 지도와 기본 배율을 넘는 확대만 생략한다. 기기 정보는 저장하지 않는다.
      let software=false;
      try{
        const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        software=!!ext&&/SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
      }catch(_){}
      resolution=OnyouFieldResolution.bind(renderer,canvas,software?1:1.5);renderer.outputEncoding=T.sRGBEncoding;
      renderer.shadowMap.enabled=!software;renderer.shadowMap.type=T.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
      return true;
    }
    function selectMap(next){
      if(!field&&(next||!enable3D())){
        drawing??=GoshenPaperMap.create(canvas);
      }else{
        if(field)enable3D();
        drawing?.dispose();drawing=null;
      }
      return Boolean(drawing);
    }
    selectMap(paper);
    kit.config.srgbOutput=true;
    // 현장마다 빛을 따로 둘 수 있다(field.light). 없으면 지금까지의 한낮 빛 그대로 (담길·강기슭).
    const tone={background:'#e8d8b8',fog:['#d6c7a4',.012],sky:[0xfff5dd,0x9aaba0,.91],sun:[0xffe8c6,.94,[-10,16,-5]],...field?.light};
    const scene=new T.Scene();scene.background=new T.Color(tone.background);scene.fog=new T.FogExp2(kit.K(tone.fog[0]),tone.fog[1]);
    const camera=new T.OrthographicCamera(-8,8,5,-5,.1,95);
    scene.add(new T.HemisphereLight(...tone.sky));
    const sun=new T.DirectionalLight(tone.sun[0],tone.sun[1]);sun.position.set(...tone.sun[2]);scene.add(sun);
    // Only stationary geometry is rendered into this shadow map, once.
    sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-14,right:14,bottom:-11,top:11,near:.5,far:47});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025;sun.shadow.bias=-.0005;
    const landscape=field ? field.build(helpers) : scenery();landscape.receiveShadow=true;scene.add(landscape);
    const ground=new T.Mesh(new T.PlaneGeometry(...(field?.terrainSize||[40,30])),new T.MeshLambertMaterial({map:field ? field.terrain(landscape) : terrainTexture()}));
    ground.rotation.x=-Math.PI/2;ground.receiveShadow=!tone.bakedFloor;scene.add(ground);
    // Soft shadows are small decals; no depth-map pass on a mobile GPU.
    const stamp=document.createElement('canvas');stamp.width=stamp.height=64;
    const g=stamp.getContext('2d'),shade=g.createRadialGradient(32,32,2,32,32,31);
    shade.addColorStop(0,'rgba(48,44,32,.52)');shade.addColorStop(.58,'rgba(59,50,33,.26)');shade.addColorStop(1,'rgba(59,50,33,0)');
    g.fillStyle=shade;g.fillRect(0,0,64,64);
    if (tone.bakedFloor) {
      // A small directional shadow plus contact under both feet in one draw, shared by the village.
      stamp.width=128; stamp.height=96;
      const contact=g.createRadialGradient(36,63,0,36,63,29);
      contact.addColorStop(0,'rgba(46,28,40,.58)');
      contact.addColorStop(.62,'rgba(72,34,48,.26)');
      contact.addColorStop(1,'rgba(60,31,52,0)');
      g.fillStyle=contact;g.fillRect(0,0,128,96);
      g.filter='blur(3px)';g.fillStyle='rgba(60,35,63,.34)';
      g.beginPath();g.ellipse(65,46,37,18,-.54,0,tau);
      g.ellipse(96,26,12,14,-.54,0,tau);g.fill();
    }
    const shadowMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),transparent:true,depthWrite:false});
    const tile=new T.PlaneGeometry(1,1);
    if(tone.bakedFloor){
      tile.scale(2.2,2.25,1).translate(.48125,.3515625,0);
      helpers.footShade={tile,shade:shadowMaterial};
    }
    function shadow(x,z,w,d) {
      const m=new T.Mesh(tile,shadowMaterial);m.rotation.x=-Math.PI/2;m.scale.set(w,d,1);m.position.set(x,.016,z);scene.add(m);return m;
    }
    for(const [x,z,w,d] of field?.shadows || [[-4.8,-2.5,5,3],[-6.8,-2.4,3,2],[-2,-4.1,3,2],[1.1,-3.6,2,1.7],[7.4,-2.9,2.2,1.9],[2.3,-2.1,.9,.6],[0,1.6,1.35,.69],[-6.1,2.55,1.5,.8]])shadow(x,z,w,d);
    const party=['hyu','choeon','onwoo'].map(name=>{
      const kid=window.BO3D.models.kid(name,{goshen:true});
      kid.group.traverse(part=>{if(part.isMesh){part.castShadow=false;part.receiveShadow=true;}});
      scene.add(kid.group);kid.shadow=shadow(0,0,1.02,.61);return kid;
    });
    // 담길에서는 하나의 실제 가방을 들고 간다. 대화판이 열려도 옮기기 전 가방이 남지 않는다.
    let parcel,parcelShadow,strap,flap,resting=false,parcelPhase='scout',tension=null;
    if(!field){
      const pack=new kit.Builder(),cloth=new kit.Builder();
      box(pack,'#804d38',0,0,0,.82,.43,.46);
      box(pack,'#bf7441',0,.09,0,.88,.29,.53);
      const lid=new kit.Builder();
      box(lid,'#337b71',0,0,.225,.85,.07,.47);
      box(lid,'#92b99a',0,.01,.444,.86,.07,.041);
      flap=lid.mesh(landscape.material);flap.position.set(0,.222,-.138);
      for(const x of [-.23,.23])box(pack,'#ebc57a',x,.02,0,.082,.50,.58);
      box(pack,'#ffdc88',0,.045,.29,.15,.12,.05);
      for(const side of [-1,1])rod(cloth,'#694029',point(.24*side,0,0),point(.16*side,.24,0),.042);
      rod(cloth,'#f6c575',point(-.16,.24,0),point(.16,.24,0),.047);
      parcel=pack.mesh(landscape.material);strap=cloth.mesh(landscape.material);
      strap.position.y=.21;parcel.add(strap,flap);scene.add(parcel);
      parcel.position.set(.02,.26,2.22);parcelShadow=shadow(.02,2.22,1.25,.77);
    }
    const guardBuilder=new kit.Builder();person(guardBuilder,0,0,0,true);
    const guard=guardBuilder.mesh(landscape.material);guard.castShadow=false;scene.add(guard);
    const guardShadow=shadow(0,0,.83,.48);
    const arc=new T.Shape();arc.moveTo(0,0);
    const angle=.44, radius=2.35;
    for(let i=0;i<=14;i++){const a=-angle+i*angle/7;arc.lineTo(Math.sin(a)*radius,-Math.cos(a)*radius);}
    arc.closePath();
    const cone=new T.Mesh(new T.ShapeGeometry(arc),new T.MeshBasicMaterial({color:'#ba6a25',side:T.DoubleSide,transparent:true,opacity:.39,depthWrite:false}));
    const edgePoints=[];
    for(const p of arc.getPoints(14))edgePoints.push(point(p.x,.01,-p.y));
    const outline=new T.Line(new T.BufferGeometry().setFromPoints(edgePoints),new T.LineBasicMaterial({color:'#764322'}));
    const vision=new T.Group();cone.rotation.x=-Math.PI/2;vision.add(cone,outline);scene.add(vision);
    const atmosphere=field ? field.animate(scene,helpers) : flies(scene);
    const tracks=Array.from({length:10},()=>{
      const m=new T.Mesh(new T.CircleGeometry(.080,8),new T.MeshBasicMaterial({color:'#926f4b',transparent:true,depthWrite:false}));
      m.rotation.x=-Math.PI/2;m.scale.set(.67,1.4,1);m.visible=false;scene.add(m);
      return {m,born:-10};
    });
    // 물가 끝에서 더 밀면 발밑에 모래빛 고리가 한 번 번진다. 글 없이 '여기서 멈춤'을 알린다.
    const edgeRing=new T.Mesh(new T.RingGeometry(.30,.40,28),new T.MeshBasicMaterial({color:'#fbe7bd',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
    edgeRing.rotation.x=-Math.PI/2;edgeRing.visible=false;scene.add(edgeRing);
    let edgeAt=-10,gestureUntil=-10;
    // 2차-01: 강 현장에서만 쓰는 길잡이. 다음 장소 바닥의 금빛 고리, 인물 앞 방향 화살표, 감시 시야 경고.
    const compass=field?.compass?.(T);
    const goalRings=field ? Array.from({length:3},()=>{
      const ring=compass
        ?new T.Mesh(new T.PlaneGeometry(2.52,2.52),new T.MeshBasicMaterial({map:compass.map,transparent:true,opacity:0,depthWrite:false}))
        :new T.Mesh(new T.RingGeometry(.70,1,48),new T.MeshBasicMaterial({color:'#ffc933',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
      const rim=new T.Mesh(new T.RingGeometry(1,1.07,48),new T.MeshBasicMaterial({color:'#6b3d0c',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
      const glow=new T.Mesh(new T.CircleGeometry(.70,48),new T.MeshBasicMaterial({color:'#fff1b8',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
      // 멀리서도 보이게 고리 위로 옅은 빛기둥을 세운다.
      const beam=new T.Mesh(new T.CylinderGeometry(1,1,1.5,40,1,true),new T.MeshBasicMaterial({color:'#ffe27a',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
      if(compass)beam.material.map=compass.beam;
      ring.rotation.x=rim.rotation.x=glow.rotation.x=-Math.PI/2;
      for(const m of [ring,rim,glow,beam]){m.visible=false;m.renderOrder=2;scene.add(m);}
      return {ring,rim,glow,beam};
    }) : [];
    let goals=[];
    const arrowShape=new T.Shape();
    [[0,-.62],[.42,-.08],[.17,-.08],[.17,.46],[-.17,.46],[-.17,-.08],[-.42,-.08]].forEach(([x,y],i)=>i?arrowShape.lineTo(x,y):arrowShape.moveTo(x,y));
    arrowShape.closePath();
    const pointer=new T.Group(),pointerMesh=new T.Mesh(new T.ShapeGeometry(arrowShape),new T.MeshBasicMaterial({color:'#ff8f1f',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
    // 모래 위에서도 읽히게 짙은 밤색 그림자를 화살표 밑에 조금 크게 깐다.
    const pointerEdge=new T.Mesh(new T.ShapeGeometry(arrowShape),new T.MeshBasicMaterial({color:'#5a2c0c',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
    pointerMesh.rotation.x=pointerEdge.rotation.x=-Math.PI/2;pointerEdge.scale.set(1.22,1.18,1);pointerEdge.position.set(0,-.01,.02);
    pointerEdge.renderOrder=3;pointerMesh.renderOrder=4;pointer.add(pointerEdge,pointerMesh);pointer.scale.setScalar(1.35);pointer.visible=false;scene.add(pointer);
    let pointerTarget=null,pointerUntil=-10,pointerDuration=0,alarmUntil=-10;
    // 자동 길 안내와 같은 단조 시계를 써서 느린 기기에서도 다음 안내 전에 화살표를 거둔다.
    const pointing=()=>pointerTarget!==null&&performance.now()<pointerUntil;
    const coneColor=new T.Color('#ba6a25'),warnColor=new T.Color('#ff2414');
    const p={...origin},input={x:0,y:0},look=point(origin.x+1.6,.73,.15);
    // 최종판 P3 (12-16) · 고센 마을만 켜는 현장 선택 사항. 담길·강기슭에는 이 값들이 없어 예전과 똑같이 움직인다.
    // bounds: 걸을 수 있는 사각 범위. camera: {offset, span:[최소 폭, 화면비 배수], follow, lead, limits}.
    // motion: {speed, accel, decel} 출발·정지 시간(초). guard:false면 감시자와 시야를 두지 않는다.
    // occluders: build()가 채우는 [{mesh,minX,maxX,minZ,maxZ,h}]. 인물을 가린 집 한 채만 옅게 한다.
    const bounds=field?.bounds||{minX:-7.55,maxX:7.85,minZ:-3.7,maxZ:3.35};
    const view=field?.camera||null, motion=field?.motion||null, noGuard=field?.guard===false;
    const camOffset=view?point(...view.offset):point(2.8,9.8,14.2);
    const flat=Math.hypot(camOffset.x,camOffset.z);
    // 손가락 방향은 카메라가 보는 방향에서 구한다. 남동쪽 카메라에서 화면 오른쪽은 북동(↗), 아래는 남동(↘)이다.
    const [rightX,rightZ,downX,downZ]=view?[camOffset.z/flat,-camOffset.x/flat,camOffset.x/flat,camOffset.z/flat]:[.981,-.194,.194,.981];
    const vel={x:0,z:0},want={x:0,z:0};
    let turnUntil=-10;
    const trail=[];
    let tier='young',hidden=false,paused=false,halt=false,last=0,time=0,frame=0,step=0,trailIndex=0;
    let insideBowl=false, angleOffset=0;
    function frameBowl() {
      const target=field.target;
      look.set(target.x,target.y,target.z);
      camera.position.set(target.x+5*Math.sin(angleOffset),target.y+12,target.z+5*Math.cos(angleOffset));
      camera.lookAt(look);
    }
    let canvasWidth=0,canvasHeight=0;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function size() {
      const w=Math.max(2,Math.round(canvas.clientWidth)),h=Math.max(2,Math.round(canvas.clientHeight));
      if(w===canvasWidth && h===canvasHeight)return false;
      canvasWidth=w;canvasHeight=h;
      const aspect=w/h, span=view?Math.max(view.span[0],view.span[1]*aspect):Math.max(field ? 8.7 : 11.6,(field ? 7.1 : 8.0)*aspect);
      camera.left=-span/2;camera.right=span/2;camera.top=span/aspect/2;camera.bottom=-camera.top;
      if(insideBowl)camera.zoom=span/Math.max(3.65,3.2*aspect);
      camera.updateProjectionMatrix();if(!drawing)renderer.setSize(w,h,false);atmosphere.setSize(w,span);
      return true;
    }
    function placeParty(instant,dt,moving,dx,dz) {
      // 짐을 들고 내릴 때 오른쪽 친구가 가방과 덮개를 가리지 않도록 한 발 비켜 선다.
      const packing=parcel&&(parcelPhase==='carry'||parcelPhase==='load');
      const companions=packing?[[-.78,.48],[1.38,.56]]:[[-.54,.55],[.53,.80]];
      party.forEach((member,i)=>{
        const pos=member.group.position;
        const offset=i?companions[i-1]:[0,0],gap=hidden?.38:1;
        let x=p.x+offset[0]*gap,z=p.z+offset[1]*gap;
        // 강 현장에서는 따라오는 두 인물도 걸을 수 있는 땅에만 선다.
        if(field && i && !terrainAllows(x,z)){x=p.x;z=p.z+Math.abs(offset[1])*gap;if(!terrainAllows(x,z)){x=p.x;z=p.z;}}
        const settled=Math.hypot(x-pos.x,z-pos.z)<.055;
        const blend=instant||i===0?1:1-Math.exp(-dt*8);
        pos.x+=(x-pos.x)*blend;pos.z+=(z-pos.z)*blend;
        const targetY=hidden?.74:1.12;member.group.scale.x=1.12;member.group.scale.z=1.12;
        member.group.scale.y+= (targetY-member.group.scale.y)*(instant?1:1-Math.exp(-dt*16));
        const turning=i===1 && time<gestureUntil;
        if(turning){
          // 최온이 코를 막고 강물에서 돌아선다 (출 7:21). 소리를 꺼도 몸짓으로 보인다.
          const diff=Math.atan2(Math.sin(-member.group.rotation.y),Math.cos(-member.group.rotation.y));
          member.group.rotation.y+=diff*(1-Math.exp(-dt*9));
        }else if(moving||pointing()) {
          const head=moving?Math.atan2(dx,dz):Math.atan2(pointerTarget.x-pos.x,pointerTarget.z-pos.z);
          const diff=Math.atan2(Math.sin(head-member.group.rotation.y),Math.cos(head-member.group.rotation.y));
          member.group.rotation.y+=diff*(instant?1:1-Math.exp(-dt*10));
        }
        const lean=i===0&&time-edgeAt<.5?-.16:turning?.14:0;
        member.group.rotation.x+=(lean-member.group.rotation.x)*(instant?1:1-Math.exp(-dt*12));
        member.shadow.position.x=pos.x;member.shadow.position.z=pos.z;
        member.update(dt,moving||(!instant&&!settled)?(hidden?.8:2.2):0);
      });
    }
    // 마을(field.motion): 두 친구는 앞사람이 지나간 길을 그대로 밟는다. 집 모서리를 가로지르지 않는다.
    // 몸은 실제로 움직인 쪽을 보고, 다리 박자에는 실제 속도를 준다 (GPT C 움직임표 · 발 미끄럼 줄이기).
    const spacing=[0,.82,1.58];
    function trailPoint(distance){
      let left=distance,prev={x:p.x,z:p.z};
      for(const c of trail){
        const d=Math.hypot(c.x-prev.x,c.z-prev.z);
        if(d>=left&&d>0){const f=left/d;return {x:prev.x+(c.x-prev.x)*f,z:prev.z+(c.z-prev.z)*f};}
        left-=d;prev=c;
      }
      return prev;
    }
    function seedTrail(){
      // 다시 놓일 때는 화면 안쪽(카메라 반대쪽)으로 두 친구를 세운다. 막혔으면 옆, 그것도 막혔으면 같은 자리.
      trail.length=0;
      const directions = [[-downX,-downZ],[-rightX,-rightZ],[rightX,rightZ],[downX,downZ]];
      // 입구의 열린 북쪽 골목에 동료를 세워 가족의 집 지붕과 앞사람을 피한다.
      if (Math.hypot(p.x-origin.x, p.z-origin.z) < .05) directions.unshift([0,-1]);
      for(const [ax,az] of directions){
        const far={x:p.x+ax*spacing[2],z:p.z+az*spacing[2]},mid={x:p.x+ax*spacing[1],z:p.z+az*spacing[1]};
        if(terrainAllows(mid.x,mid.z)&&terrainAllows(far.x,far.z)){trail.push(mid,far);return;}
      }
    }
    function placeTrail(instant,dt){
      const head=trail[0];
      if(!head||Math.hypot(p.x-head.x,p.z-head.z)>.12){trail.unshift({x:p.x,z:p.z});if(trail.length>48)trail.length=48;}
      party.forEach((member,i)=>{
        const pos=member.group.position,spot=trailPoint(spacing[i]);
        const mx=spot.x-pos.x,mz=spot.z-pos.z,moved=Math.hypot(mx,mz);
        pos.x=spot.x;pos.z=spot.z;
        member.group.scale.set(1.12,1.12,1.12);
        const pace=instant||dt<=0?0:Math.min(3.4,moved/dt);
        if(!instant&&pace>.03){
          const turn=Math.atan2(mx,mz),diff=Math.atan2(Math.sin(turn-member.group.rotation.y),Math.cos(turn-member.group.rotation.y));
          member.group.rotation.y+=clamp(diff*(1-Math.exp(-dt*14)), -8*dt, 8*dt);
        }else if(!instant&&pointing()){
          const turn=Math.atan2(pointerTarget.x-pos.x,pointerTarget.z-pos.z),diff=Math.atan2(Math.sin(turn-member.group.rotation.y),Math.cos(turn-member.group.rotation.y));
          member.group.rotation.y+=clamp(diff*(1-Math.exp(-dt*10)), -8*dt, 8*dt);
        }
        member.group.rotation.x=0;
        member.shadow.position.x=pos.x;member.shadow.position.z=pos.z;
        member.update(dt, instant || dt <= 0 ? 0 : moved / (dt * member.group.scale.z));
      });
    }
    function terrainAllows(x,z) {
      if(field) return field.allows(x,z);
      // The houses and palms stand outside the lane. Cross the channel on its dry road or short plank bridge.
      if(z < -1.36 && x < -3.53)return false;
      if(z < -2.46 && x < -1.20)return false;
      if(x>.04 && x<.61 && (z>2.68 || z< -2.26))return false;
      return true;
    }
    const ahead = {x:0,z:0};
    function lookTarget(){
      if(!view)return point(p.x+(field ? 0 : 1.05+1.58*clamp(-p.x/4,0,1)),.77,p.z-.55);
      // 가는 쪽으로 앞 여백(최고 속도에서 view.lead). 돌아서도 카메라 방위는 돌지 않는다.
      // 가장자리에서는 시야 중심만 view.limits 안에 둔다 (추적 보간이 부드럽게 만든다).
      const lead=(view.lead||0)/Math.max(.001,motion?.speed||2.7),lim=view.limits;
      let x=p.x+ahead.x*lead,z=p.z+ahead.z*lead;
      // While the child asks for a direction, reveal a little of the next stretch of alley.
      if (!reduced && motion && pointing()) {
        const dx = pointerTarget.x - p.x, dz = pointerTarget.z - p.z;
        const scale = Math.min(.32, .65 / (Math.hypot(dx,dz) || 1));
        x += dx * scale; z += dz * scale;
      }
      if(lim){x=clamp(x,lim.minX,lim.maxX);z=clamp(z,lim.minZ,lim.maxZ);}
      return point(x,.77,z);
    }
    // 카메라 쪽으로 몸통(높이 .9)과 다리(높이 .35)에서 쏜 선이 지나는 집을 모두 .18까지 옅게 한다 (GPT C: 진입 .12초·복원 .20초).
    // GPT 최종 품질 검증 P1-1 (12-17): 앞집 한 채만 .33으로 옅게 하던 때는 모퉁이(0.61, 0.04)에서 뒷집이 몸통·다리를 가렸다.
    // 이미 옅어진 집은 상자를 .25 넓혀 판정해 가장자리에서 깜빡이지 않는다. 옅어진 동안만 그 집 재질을 반투명으로 둔다.
    // 다른 집과 땅은 그대로다. 발밑에는 옅은 고리를 남긴다. faded는 가장 앞의 집(예전과 같은 값), occluded는 옅게 할 집 전부다.
    const occluders=field?.occluders||[],toCamera=camOffset.clone().normalize();
    for(const o of occluders)o.alpha=1;
    let faded=null,occluded=[];
    const footRing=occluders.length?new T.Mesh(new T.RingGeometry(.34,.42,28),new T.MeshBasicMaterial({color:'#fff3d6',transparent:true,opacity:.75,depthWrite:false,depthTest:false,side:T.DoubleSide})):null;
    if(footRing){footRing.rotation.x=-Math.PI/2;footRing.renderOrder=5;footRing.visible=false;scene.add(footRing);}
    function crossing(o,height,grow){
      let t0=0,t1=Infinity;
      for(const [from,d,lo,hi] of [[p.x,toCamera.x,o.minX-grow,o.maxX+grow],[height,toCamera.y,0,o.h],[p.z,toCamera.z,o.minZ-grow,o.maxZ+grow]]){
        if(Math.abs(d)<1e-9){if(from<lo||from>hi)return Infinity;continue;}
        let a=(lo-from)/d,b=(hi-from)/d;if(a>b)[a,b]=[b,a];
        t0=Math.max(t0,a);t1=Math.min(t1,b);
      }
      return t0<=t1?t0:Infinity;
    }
    function fadeOccluders(dt){
      let hit=null,best=Infinity;
      occluded=[];
      for(const o of occluders){
        const grow=o.alpha<.999?.25:0,t=Math.min(crossing(o,.9,grow),crossing(o,.35,grow));
        if(t===Infinity)continue;
        occluded.push(o);
        if(t<best){best=t;hit=o;}
      }
      faded=hit;
      for(const o of occluders){
        const target=occluded.includes(o)?.18:1;
        o.alpha=target<o.alpha?Math.max(target,o.alpha-dt*.82/.12):Math.min(target,o.alpha+dt*.82/.20);
        const m=o.mesh.material;m.opacity=o.alpha;m.transparent=o.alpha<.999;m.depthWrite=o.alpha>=.999;
      }
      footRing.visible=Boolean(hit);
      if(hit)footRing.position.set(p.x,.03,p.z);
    }
    let lastNear=null;
    function nearest() {
      let near=null,best=Infinity;
      for(const place of stops) {
        // exit이 있는 장소는 들어갈 때 range, 나올 때 exit (마을: 1.15/1.40). 경계에서 행동 단추가 깜빡이지 않는다.
        const d=Math.hypot(place.x-p.x,place.z-p.z),reach=place.id===lastNear&&place.exit?place.exit:place.range;
        if(d<reach && d<best){near=place.id;best=d;}
      }
      if(!near && field?.waterside?.(p.x,p.z))near='water';
      lastNear=near;
      return near;
    }
    let prevDx=0,prevDz=0;
    function animate(now) {
      if(halt)return;
      frame=requestAnimationFrame(animate);const resized=size();
      const elapsed=last?Math.max(0,(now-last)/1000):0,dt=Math.min(elapsed,.09);last=now;
      if(document.hidden)return;
      if(paused){if(resized&&!drawing)renderer.render(scene,camera);return;}
      time+=dt;
      const mag=Math.min(1,Math.hypot(input.x,input.y));
      const speed=insideBowl?0:hidden?1.22:motion?motion.speed:2.7;
      let dx=(rightX*input.x+downX*input.y)*speed, dz=(rightZ*input.x+downZ*input.y)*speed;
      if(motion){
        // 마을: 0→최고 속도 motion.accel초, 정지 motion.decel초. 90° 넘게 꺾으면 0.10초 동안 새 방향은 60%까지만.
        if(mag>.03&&(want.x||want.z)&&dx*want.x+dz*want.z<0)turnUntil=time+.1;
        if(mag>.03){want.x=dx;want.z=dz;}
        const cut=time<turnUntil?.6:1,wx=dx*cut,wz=dz*cut,ox=vel.x,oz=vel.z;
        const faster=Math.hypot(wx,wz)>=Math.hypot(ox,oz)-1e-6;
        const limit=motion.speed/(faster?motion.accel:motion.decel)*dt;
        let ex=wx-ox,ez=wz-oz;const gap=Math.hypot(ex,ez);
        if(gap>limit){ex*=limit/gap;ez*=limit/gap;}
        vel.x=ox+ex;vel.z=oz+ez;
        // 앞뒤 속도의 평균으로 옮긴다. 30·60fps의 멈춤 거리가 거의 같다.
        dx=(ox+vel.x)/2;dz=(oz+vel.z)/2;
      }
      // 담길에서 프레임이 늦어도 긴 직선의 걸음을 잃지 않는다. 한 번에 0.49m 이내로
      // 제한하고 기존 0.09초 이하로 쪼개 매 걸음 지면을 확인한다. 목표 쪽 마지막 한 걸음과
      // 가림·정지·복귀와 초소의 시간은 원래처럼 처리한다.
      const oldX=p.x,oldZ=p.z;
      let travel=dt;
      if(!field&&!hidden&&mag>.03&&elapsed>.09&&elapsed<1.5){
        const approaching=stops.some(s=>{
          const x=s.x-p.x,z=s.z-p.z;
          return x*dx+z*dz>0 && x*x+z*z<1.4*1.4;
        });
        // 초소가 있는 측면 통로에 발이 닿을 때에는 원래 보폭을 지킨다.
        const span=Math.min(.18,elapsed);
        const inLane=Math.min(p.z,p.z+dz*span)>patrolOrigin.z+radius*1.12*Math.sin(angle);
        if(!approaching&&inLane)travel=span;
      }
      if(field&&!hidden&&elapsed>.09&&elapsed<1.5&&mag>.65){
        // 강기슭도 직전 걸음과 방향이 이어진 길에서만 보충한다.
        // 강가와 토기장이 옆의 짧은 조작과 꺾는 모퉁이에서는 예전 보폭을 유지한다.
        const straight=prevDx*dx+prevDz*dz>speed*speed*mag*.9;
        const careful=stops.some(q=>{
          const x=q.x-p.x,z=q.z-p.z;
          return x*x+z*z<Math.max(1.45,q.range)**2;
        });
        if(straight&&!careful)travel=Math.min(.165,elapsed);
      }
      prevDx=dx;prevDz=dz;
      for(let left=travel;left>0;left-=.09){
        const stride=Math.min(.09,left);
        const nx=clamp(p.x+dx*stride,bounds.minX,bounds.maxX),nz=clamp(p.z+dz*stride,bounds.minZ,bounds.maxZ);
        // 마을에서는 막힌 축의 속도를 버린다. 벽에 비스듬히 밀면 열린 쪽으로만 미끄러진다.
        if(terrainAllows(nx,p.z))p.x=nx;
        else if(motion)vel.x=0;
        if(terrainAllows(p.x,nz))p.z=nz;
        else if(motion)vel.z=0;
        else if(field?.shore && dz<-.3 && p.z<field.shore(p.x)+1.2)edgeAt=time;
      }
      const travelled=Math.hypot(p.x-oldX,p.z-oldZ),moving=motion?travelled>.03*Math.max(dt,.001):mag>.03&&travelled>.0001;
      if(motion)placeTrail(false,dt);
      else placeParty(false,dt,moving,dx,dz);
      step+=travelled;
      if(step>.39){
        const track=tracks[trailIndex++%tracks.length],side=trailIndex%2===0?-.09:.09;
        // A step can slide along a wall even while the stick points into it.
        const stepX=motion?p.x-oldX:dx,stepZ=motion?p.z-oldZ:dz;
        const len=Math.hypot(stepX,stepZ)||1;
        track.m.position.set(p.x+side*stepZ/len,.025,p.z-side*stepX/len);
        track.m.rotation.z=-Math.atan2(stepX,stepZ);track.born=time;track.m.visible=true;step=0;
      }
      for(const t of tracks)if(t.m.visible){const age=time-t.born;t.m.material.opacity=.48*Math.max(0,1-age/2.4);if(age>=2.4)t.m.visible=false;}
      const patrol=tier==='young'?.54:tier==='middle'?.70:.84;
      const phase=time*patrol;
      guard.position.set(patrolOrigin.x+.82*Math.sin(phase),0,patrolOrigin.z);
      const facing=Math.cos(phase)>=0?Math.PI*.5:-Math.PI*.5;
      guard.rotation.y=facing;guardShadow.position.set(guard.position.x,.016,guard.position.z);
      vision.position.set(guard.position.x,.032,guard.position.z);
      vision.rotation.y=facing;
      const reach=tier==='young'?.79:tier==='older'?1.12:1;
      vision.scale.setScalar(reach);
      const gx=p.x-guard.position.x,gz=p.z-guard.position.z,dist=Math.hypot(gx,gz);
      const inCone=!noGuard && dist<radius*reach && dist>.001 && (gx*Math.sin(facing)+gz*Math.cos(facing))/dist>Math.cos(angle);
      const near=nearest();
      let danger=false;
      if(field){
        // 걸리기 직전: 시야보다 조금 넓은 자리에 들어서면 부채꼴이 붉게 깜빡인다.
        const wide=dist<radius*reach*1.45 && dist>.001 && (gx*Math.sin(facing)+gz*Math.cos(facing))/dist>Math.cos(angle*1.35);
        danger=!noGuard&&((wide&&!hidden)||time<alarmUntil);
        const blink=.5+.5*Math.sin(time*(reduced?6:15));
        cone.material.color.copy(danger?warnColor:coneColor);
        cone.material.opacity=danger?(time<alarmUntil?.85:.5+.35*blink):.39;
        outline.material.color.set(danger?'#7d1410':'#764322');
        const pulse=.5+.5*Math.sin(time*(reduced?1.2:3.2));
        goalRings.forEach(({ring,rim,glow,beam},i)=>{
          const goal=goals[i];ring.visible=rim.visible=glow.visible=beam.visible=Boolean(goal);
          if(!goal)return;
          if(compass)rim.visible=false;
          ring.position.set(goal.x,.034,goal.z);rim.position.set(goal.x,.033,goal.z);glow.position.set(goal.x,.03,goal.z);
          beam.position.set(goal.x,.75,goal.z);
          const sx=(goal.rx||goal.r||.9)*(1+.06*pulse),sz=(goal.rz||goal.r||.9)*(1+.06*pulse);
          ring.scale.set(sx,sz,1);rim.scale.set(sx,sz,1);glow.scale.set(sx,sz,1);beam.scale.set(sx,1,sz);
          ring.material.opacity=compass ? .9+.1*pulse : .7+.3*pulse;rim.material.opacity=.55;glow.material.opacity=.14+.14*pulse;beam.material.opacity=.10+.08*pulse;
        });
      }
      pointer.visible=pointing();
      if(pointer.visible){
        const tx=pointerTarget.x-p.x,tz=pointerTarget.z-p.z,len=Math.hypot(tx,tz)||1;
        const lead=1.35+.2*Math.sin(time*(reduced?2:7));
        pointer.position.set(p.x+tx/len*lead,.05,p.z+tz/len*lead);pointer.rotation.y=Math.atan2(tx,tz);
        const fade=clamp((pointerUntil-performance.now())/400,0,1);
        pointerMesh.material.opacity=.95*fade;pointerEdge.material.opacity=.8*fade;
      }
      const bump=time-edgeAt;
      edgeRing.visible=Boolean(field?.shore)&&bump<.9;
      if(edgeRing.visible){
        if(bump<dt*1.5)edgeRing.position.set(p.x,.035,field.shore(p.x)+.12);
        edgeRing.material.opacity=.85*(1-bump/.9);edgeRing.scale.setScalar(.8+.6*bump);
      }
      const concealed=hidden;
      if(insideBowl){
        angleOffset=clamp(angleOffset+input.x*dt*1.1,-1.05,1.05);frameBowl();
      }else{
        if (motion) {
          const ease = 1 - Math.exp(-dt * 7);
          ahead.x += ((reduced ? 0 : vel.x) - ahead.x) * ease;
          ahead.z += ((reduced ? 0 : vel.z) - ahead.z) * ease;
        }
        look.lerp(lookTarget(),1-Math.exp(-dt*(view?.follow||4.5)));
        camera.position.copy(look).add(camOffset);camera.lookAt(look);
      }
      if(occluders.length)fadeOccluders(dt);
      let visitedBag=null;
      if(parcel){
        const carrying=parcelPhase==='carry',delivered=['album','read','complete'].includes(parcelPhase);
        const bob=!reduced&&moving&&carrying?.045*Math.sin(time*12):0;
        const down=carrying&&resting&&!moving;
        const egypt=down&&p.x<0;
        const dx=down?.25:.56;
        const x=carrying?(egypt?Math.min(-.46,p.x+dx):p.x+dx):delivered?4.12:.02;
        const z=carrying?p.z+(down?1.08:.38):delivered?1.25:2.22;
        const lift=carrying&&!down?(hidden?.5:.85):.26;
        const ease=reduced?1:1-Math.exp(-dt*14);
        parcel.position.set(x,parcel.position.y+(lift+bob-parcel.position.y)*ease,z);
        if(egypt)visitedBag=parcel.position;
        const angle=down?(egypt?-.14*(reduced?1:1+Math.sin(time*9)):-.71):0;
        flap.rotation.x+=(angle-flap.rotation.x)*ease;
        parcel.rotation.z=carrying&&!down?-.10:tension===null?0:(tension-.5)*.34;
        strap.scale.y=carrying?1:tension===null?.6:.6+tension;
        parcelShadow.position.set(x,.016,z);
      }
      atmosphere.update(time*(reduced?.6:1),visitedBag);
      if(drawing){
        drawing.paint({width:canvasWidth,height:canvasHeight,time,p,party,guard:guard.position,facing,
          reach:radius*reach,angle,near,moving,hidden,parcel:parcel.position,phase:parcelPhase,tension,resting,
          pointer:pointer.visible?pointerTarget:null,reduced,dx,dz,tracks});
      }else{
        resolution.frame();
        renderer.render(scene,camera);
      }
      // 실제 화살표가 그려진 첫 화면부터 안내 시간을 센다.
      if(pointer.visible&&pointerDuration){
        pointerUntil=performance.now()+pointerDuration;
        pointerDuration=0;
      }
      onFrame({x:p.x,z:p.z,lookAngle:angleOffset,region:field?.region ? field.region(p.x,p.z) : field ? (p.x < -1.8 ? 'river' : p.x > 1.8 ? 'bank' : 'lane') : (p.x<0?'egypt':'goshen'),moving,near,seenByGuard:inCone&&!concealed,concealed,danger,
        pointing:pointer.visible,goals:goals.length,
        edge:bump<.9,party:party.map(k=>[k.group.position.x,k.group.position.z]),gesture:time<gestureUntil,
        ...(motion?{speed:Math.hypot(vel.x,vel.z),facing:party[0].group.rotation.y,faded:faded?.id||null,occluded:occluded.map(o=>o.id)}:{})});
    }
    function restore(pos) {
      if(!pos || !Number.isFinite(pos.x)||!Number.isFinite(pos.z))return;
      p.x=clamp(pos.x,bounds.minX,bounds.maxX);p.z=clamp(pos.z,bounds.minZ,bounds.maxZ);
      if(!terrainAllows(p.x,p.z)){p.x=origin.x;p.z=origin.z;}
      input.x=0;input.y=0;step=0;vel.x=vel.z=want.x=want.z=0;
      for(const t of tracks)t.m.visible=false;
      if(motion){ahead.x=ahead.z=0;seedTrail();placeTrail(true,0);}
      else placeParty(true,0,false,0,0);
      look.copy(lookTarget());
      // 마을: 복원 직후 기록 창이 열려 화면이 멈춰도 새 자리가 보이게 카메라와 한 장면을 바로 맞춘다.
      if(motion&&renderer){camera.position.copy(look).add(camOffset);camera.lookAt(look);if(canvasWidth)renderer.render(scene,camera);}
    }
    restore(origin);
    if(motion&&Number.isFinite(origin.turn))party.forEach(k=>{k.group.rotation.y=origin.turn;});
    guard.position.set(patrolOrigin.x,0,patrolOrigin.z);guard.rotation.y=Math.PI/2;
    guardShadow.position.set(patrolOrigin.x,.016,patrolOrigin.z);vision.position.set(patrolOrigin.x,.032,patrolOrigin.z);vision.rotation.y=Math.PI/2;
    if(noGuard){guard.visible=guardShadow.visible=vision.visible=false;}
    camera.position.copy(look).add(camOffset);camera.lookAt(look);
    size();atmosphere.update(0);
    // 담길은 곧바로 복원 위치에서 첫 프레임을 그린다. 강기슭은 입구 뒤에 서 있을 수 있다.
    if(field)renderer.render(scene,camera);
    frame=requestAnimationFrame(animate);
    return {
      get paper(){return Boolean(drawing);},
      get onlyPaper(){return onlyPaper;},
      setPaper(value){
        if(field)return false;
        const result=selectMap(value);
        canvasWidth=canvasHeight=0;last=0;
        return result;
      },
      parcel(phase,pull,down=false){parcelPhase=phase;tension=pull;resting=down;},
      move(x,y){if(!x&&!y)prevDx=prevDz=0;const len=Math.max(1,Math.hypot(x,y));input.x=x/len;input.y=y/len;},
      hide(value){hidden=Boolean(value);},
      gesture(){gestureUntil=time+2.4;},
      // 2차-01: 강 현장의 길잡이. 고센 현장(field 없음)에서는 아무 일도 하지 않는다.
      setGoals(list){goals=field&&Array.isArray(list)?list.filter(g=>g&&Number.isFinite(g.x)&&Number.isFinite(g.z)).slice(0,goalRings.length):[];},
      stickAngle(target) {
        const dx = target.x - p.x, dz = target.z - p.z;
        return Math.atan2(dx * downX + dz * downZ, dx * rightX + dz * rightZ) * 180 / Math.PI;
      },
      pointTo(target,seconds=2){
        if(!target)return;
        pointerTarget={x:target.x,z:target.z};pointerDuration=seconds*1000;pointerUntil=Infinity;
      },
      alarm(seconds=.9){if(field)alarmUntil=time+seconds;},
      // 땅 위 한 점이 화면의 어디에 있는지 (0~1). 화면 밖 장소에 가장자리 화살표를 그릴 때 쓴다.
      // 현재 카메라와 같은 좌표계에서, 사람은 발~머리, 물건은 바닥 너비까지 짚을 수 있다.
      pick(event,spots=field?.landmarks||places){
        if(drawing)return drawing.pick(event);
        const bounds=canvas.getBoundingClientRect(), w=bounds.width,h=bounds.height;
        const px=event.clientX-bounds.left,py=event.clientY-bounds.top;
        const scale=w*camera.zoom/(camera.right-camera.left);
        let match=null,best=1;
        const characters=party.map(({group},i)=>({id:['hyu','choeon','onwoo'][i],...group.position,height:1.55*group.scale.y}));
        for(const item of [...characters,...(noGuard?[]:[{id:'guard',...guard.position,height:1.46}]),...spots,
          ...(parcel?[{id:'pack',x:parcel.position.x,z:parcel.position.z,y:parcel.position.y,rx:.52,rz:.65}]:[])]){
          const v=this.project(item.x,item.z,item.height?item.height*.54:item.y??.1);
          const dx=(v.x*w-px)/Math.max(22,(item.rx||.34)*scale+5);
          const dy=(v.y*h-py)/Math.max(22,(item.height ? .5*item.height:(item.rz||.4)*.65)*scale+6);
          const d=dx*dx+dy*dy;
          if(d<best){match=item;best=d;}
        }
        return match;
      },
      project(x,z,y=.1){const v=point(x,y,z).project(camera);return {x:(v.x+1)/2,y:(1-v.y)/2};},
      restore,
      inspectBowl(value,angle=0){
        insideBowl=Boolean(value);angleOffset=clamp(angle,-1.05,1.05);input.x=0;input.y=0;
        camera.zoom=insideBowl?Math.max(1,(camera.right-camera.left)/Math.max(3.65,3.2*canvasWidth/canvasHeight)):1;
        camera.updateProjectionMatrix();
        if(insideBowl)frameBowl();
        else {restore(p);camera.position.copy(look).add(camOffset);camera.lookAt(look);}
        renderer.render(scene,camera);
      },
      capture(){
        size();resolution.photo();renderer.render(scene,camera);
        const shot=document.createElement('canvas'),scale=Math.min(1,800/Math.max(canvas.width,canvas.height));
        shot.width=Math.max(1,Math.round(canvas.width*scale));shot.height=Math.max(1,Math.round(canvas.height*scale));
        shot.getContext('2d').drawImage(canvas,0,0,shot.width,shot.height);
        return shot.toDataURL('image/jpeg',.83);
      },
      // 마을 수첩의 작은 사진 (GPT 최종 품질 검증 P1-4, 12-17): 지금 장면에서 땅 위 (x,z)를 가운데 둔 4:3을 오려
      // 가로 max 화소 JPEG로 돌려준다. 사람이 보는 화면 그대로이며 진행 상태는 바꾸지 않는다.
      snapshot(x,z,max=320,quality=.72){
        if(!renderer||drawing)return null;
        size();resolution.photo();renderer.render(scene,camera);
        const w=canvas.width,h=canvas.height,v=this.project(x,z,.8);
        const cw=Math.min(w,h*4/3),ch=cw*3/4;
        const left=clamp(v.x*w-cw/2,0,w-cw),top=clamp(v.y*h-ch*.55,0,h-ch);
        const shot=document.createElement('canvas');
        shot.width=Math.max(1,Math.round(Math.min(cw,max)));shot.height=Math.max(1,Math.round(shot.width*3/4));
        shot.getContext('2d').drawImage(canvas,left,top,cw,ch,0,0,shot.width,shot.height);
        try{return shot.toDataURL('image/jpeg',quality);}catch(_){return null;}
      },
      captureEvidence(target,recordSubjects=false,subjects=[]) {
        // 휴가 보고 있는 장면에서 수평 사진을 오린다. 적중 영역도 같은 구도로 환산한다.
        size();resolution.photo();renderer.render(scene,camera);
        const polygon=this.photoTarget(target);
        const w=canvas.width,h=canvas.height;
        const cw=Math.min(w,h*1.55), ch=Math.min(h,cw*.74);
        const center=polygon.reduce((s,p)=>[s[0]+p[0]/polygon.length,s[1]+p[1]/polygon.length],[0,0]);
        const left=clamp(center[0]*w-cw*.5,0,w-cw),top=clamp(center[1]*h-ch*.55,0,h-ch);
        const shot=document.createElement('canvas');
        shot.width=Math.round(Math.min(cw,800));shot.height=Math.round(shot.width*ch/cw);
        shot.getContext('2d').drawImage(canvas,left,top,cw,ch,0,0,shot.width,shot.height);
        const result={image:shot.toDataURL('image/jpeg',.85),outline:polygon.map(([x,y])=>[(x*w-left)/cw,(y*h-top)/ch])};
        if(subjects.length){
          // 같은 셔터의 카메라와 오려 낸 영역만 사용한다. 사진이 회전·축소되어도 다시 투영하지 않는다.
          result.subjects=subjects.map(item=>this.photoTarget(item).map(([x,y])=>
            [Math.round((x*w-left)/cw*10000)/10000,Math.round((y*h-top)/ch*10000)/10000]
          )).filter(poly=>poly.some(([x,y])=>x>=0&&x<=1&&y>=0&&y<=1));
          // 이전 수첩을 읽는 쪽에도 무리 사이의 빈 공간 대신 중앙에 가까운 한 마리를 준다.
          const distance=poly=>Math.min(...poly.map(([x,y])=>Math.hypot(x-.5,y-.55)));
          result.subjects.sort((a,b)=>distance(a)-distance(b));
          if(result.subjects.length)result.outline=result.subjects[0];
        }else if(recordSubjects){
          // 저장한 사진 좌표에 그 순간 실제로 그린 동물들의 외곽을 함께 기록한다.
          result.subjects=[];
          const axes=Array.from({length:12},(_,i)=>[Math.cos(i*tau/12),Math.sin(i*tau/12)]);
          const vertex=new T.Vector3();
          scene.traverse(group=>{
            if(!group.userData.photoSubject)return;
            const scores=axes.map(()=>-Infinity),outline=[];
            group.traverse(part=>{
              const pos=part.geometry?.attributes.position;
              if(!pos)return;
              for(let i=0;i<pos.count;i++){
                vertex.fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld).project(camera);
                const x=((vertex.x+1)*w/2-left)/cw,y=((1-vertex.y)*h/2-top)/ch;
                for(let j=0;j<axes.length;j++){
                  const dot=axes[j][0]*x+axes[j][1]*y;
                  if(dot>scores[j]){scores[j]=dot;outline[j]=[x,y];}
                }
              }
            });
            if(outline.length)result.subjects.push(outline);
          });
        }
        return result;
      },
      photoTarget(target=field?.target) {
        if (!target) return null;
        const {x,y,z,rx,rz}=target;
        function project(px,pz) {
          const v=point(px,y,pz).project(camera);
          return [(v.x+1)/2,(1-v.y)/2];
        }
        const outline=[];
        for(let i=0;i<24;i++){
          const a=i*tau/24;
          outline.push(project(x+rx*Math.cos(a),z+rz*Math.sin(a)));
        }
        return outline;
      },
      setPaused(value){paused=Boolean(value);input.x=0;input.y=0;prevDx=prevDz=0;last=0;vel.x=vel.z=0;},
      setTier(value){tier=['young','middle','older'].includes(value)?value:'young';},
      dispose(){
        halt=true;cancelAnimationFrame(frame);
        const geometry=new Set(),materials=new Set();
        scene.traverse(o=>{if(o.geometry)geometry.add(o.geometry);if(o.material)materials.add(o.material);});
        geometry.forEach(g=>g.dispose());
        // Original character materials belong to BO3D and may be used by the next scene.
        const shared=new Set();party.forEach(k=>k.group.traverse(o=>{if(o.material)shared.add(o.material);}));
        materials.forEach(m=>{if(!shared.has(m)){m.map?.dispose();m.dispose();}});
        sun.shadow.map?.dispose();drawing?.dispose();renderer?.dispose();
      }
    };
  }
  window.GoshenWorld={create};
})();
