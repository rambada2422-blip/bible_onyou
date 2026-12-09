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

  function palm(b,x,z,h,seed) {
    const rnd=kit.rng(seed),bend=.18+rnd()*.28;
    for(let i=0;i<7;i++) {
      const a=i/7,c=(i+1)/7;
      const p=point(x+bend*a*a,h*a,z),q=point(x+bend*c*c,h*c,z);
      rod(b,i%2?'#ad8254':'#916f49',p,q,.16-.055*a);
    }
    const tones=['#375d4b','#4b7255','#5e8258','#72905a'];
    for(let k=0;k<9;k++) {
      const angle=k*tau/9+rnd()*.17, ax=Math.cos(angle), az=Math.sin(angle), span=h*(.35+rnd()*.14);
      const spine=t=>point(x+bend+span*ax*t,h+.49*Math.sin(Math.PI*t)-.34*t*t,z+span*az*t);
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
    for(let k=0;k<3;k++) orb(b,'#99623e',x+bend+.13*Math.cos(k*2),h-.25,z+.13*Math.sin(k*2),.095,.18,.075);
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
    const g=c.getContext('2d'),rnd=kit.rng(36);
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
    for(const [x,z,ink] of [[.02,1.6,'#a56847'],[-6.15,2.64,'#b5955b']]){
      orb(b,ink,x,.25,z,.43,.25,.28);
      box(b,'#dbbd82',x-.14,.28,z,.07,.39,.48);box(b,'#dbbd82',x+.14,.28,z,.07,.39,.48);
    }
    for(let i=0;i<3;i++)box(b,['#b8a175','#789089','#bc8d60'][i],-6.16,.12+i*.1,2.44,.73-.06*i,.09,.42,0,.08*i);
    for(let i=0;i<4;i++)box(b,'#ba9470',-7+i*.58,.19,3.21,.55,.38,.34);
    box(b,'#b18e58',6.6,.13,-2.45,1.25,.26,.68);
    for(let i=0;i<5;i++)box(b,'#d2b17b',6.04+.28*i,.28,-2.45,.24,.05,.72);
    person(b,2.28,-2.06,.6,false);
    for (const [x,z,h,seed] of [[1.1,-3.75,3.5,1],[7.55,-2.9,3.7,4],[8.8,2.3,2.95,2],[-8.5,-.6,2.95,6],[-2,-7.6,3,3],[4.9,-6.55,3.4,10],[1.15,4.7,2.45,8]])palm(b,x,z,h,seed);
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
    const positions = new Float32Array(cells.length*3);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
    const material=new T.PointsMaterial({map:swarmImage(),size:1,transparent:true,depthWrite:false,sizeAttenuation:false});
    const flock=new T.Points(geometry,material);flock.frustumCulled=false;scene.add(flock);
    return {setSize(w,width){material.size=clamp(w/width*.215,3.9,9);},update(t){
      for(let i=0;i<cells.length;i++){
        const [x,y,z,phase,speed]=cells[i],a=t*speed+phase;
        positions[3*i]=Math.min(-.18,x+.27*Math.cos(a*2.2)+.08*Math.sin(a*4.7));
        positions[3*i+1]=y+.14*Math.sin(a*3.5);
        positions[3*i+2]=z+.24*Math.sin(a*2.2);
      }
      geometry.attributes.position.needsUpdate=true;
    }};
  }

  function create(canvas,{onFrame=()=>{}, field=null}={}) {
    const helpers={T,kit,point,add,box,orb,tri,rod,pot,adobe,canopy,palm,person,unitRod};
    const origin=field?.start || start;
    const patrolOrigin=field?.patrolOrigin || {x:-2.5,z:-1.7};
    const stops=field?.places || places;
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputEncoding=T.sRGBEncoding;
    kit.config.srgbOutput=true;
    const scene=new T.Scene();scene.background=new T.Color('#e8d8b8');scene.fog=new T.FogExp2(kit.K('#d6c7a4'),.012);
    const camera=new T.OrthographicCamera(-8,8,5,-5,.1,95);
    scene.add(new T.HemisphereLight(0xfff5dd,0x9aaba0,.91));
    const sun=new T.DirectionalLight(0xffe8c6,.94);sun.position.set(-10,16,-5);scene.add(sun);
    // Only stationary geometry is rendered into this shadow map, once.
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
    sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-14,right:14,bottom:-11,top:11,near:.5,far:47});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025;sun.shadow.bias=-.0005;
    const landscape=field ? field.build(helpers) : scenery();landscape.receiveShadow=true;scene.add(landscape);
    const ground=new T.Mesh(new T.PlaneGeometry(40,30),new T.MeshLambertMaterial({map:field ? field.terrain() : terrainTexture()}));
    ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
    // Soft shadows are small decals; no depth-map pass on a mobile GPU.
    const stamp=document.createElement('canvas');stamp.width=stamp.height=64;
    const g=stamp.getContext('2d'),shade=g.createRadialGradient(32,32,2,32,32,31);
    shade.addColorStop(0,'rgba(48,44,32,.52)');shade.addColorStop(.58,'rgba(59,50,33,.26)');shade.addColorStop(1,'rgba(59,50,33,0)');
    g.fillStyle=shade;g.fillRect(0,0,64,64);
    const shadowMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),transparent:true,depthWrite:false});
    const tile=new T.PlaneGeometry(1,1);
    function shadow(x,z,w,d) {
      const m=new T.Mesh(tile,shadowMaterial);m.rotation.x=-Math.PI/2;m.scale.set(w,d,1);m.position.set(x,.016,z);scene.add(m);return m;
    }
    for(const [x,z,w,d] of field?.shadows || [[-4.8,-2.5,5,3],[-6.8,-2.4,3,2],[-2,-4.1,3,2],[1.1,-3.6,2,1.7],[7.4,-2.9,2.2,1.9],[2.3,-2.1,.9,.6],[0,1.6,1.35,.69],[-6.1,2.55,1.5,.8]])shadow(x,z,w,d);
    const party=['hyu','choeon','onwoo'].map(name=>{
      const kid=window.BO3D.models.kid(name);
      kid.group.traverse(part=>{if(part.isMesh){part.castShadow=false;part.receiveShadow=true;}});
      scene.add(kid.group);kid.shadow=shadow(0,0,1.02,.61);return kid;
    });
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
    const p={...origin},input={x:0,y:0},look=point(origin.x+1.6,.73,.15);
    const rightX=.981, rightZ=-.194, downX=.194, downZ=.981;
    let tier='young',hidden=false,paused=false,halt=false,last=0,time=0,frame=0,step=0,trailIndex=0;
    let pushing=null,cueSmell=-1,edgePulse=-1;
    // 물가 표시: 강물 선을 따라 발 앞에 놓이는 흰 점선과, 강 쪽으로 밀 때 발 앞에서 번지는 고리. 글 없이 '여기까지'를 알린다.
    const waterline=field?.shore ? (()=>{
      const dashes=10,pos=new Float32Array(dashes*18),geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
      const dash=new T.Mesh(geo,new T.MeshBasicMaterial({color:'#fff3d2',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
      dash.frustumCulled=false;dash.renderOrder=2;scene.add(dash);
      const ring=new T.Mesh(new T.RingGeometry(.2,.3,28),new T.MeshBasicMaterial({color:'#fff6dc',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
      ring.rotation.x=-Math.PI/2;ring.renderOrder=2;ring.visible=false;scene.add(ring);
      return {parts:[dash,ring],update(){
        const near=clamp((.95-field.edge(p.x,p.z))/.6,0,1);
        dash.visible=near>0;
        if(dash.visible){
          let k=0;const w=.05;
          for(let i=0;i<dashes;i++){
            const x0=p.x-1.55+i*.32,x1=x0+.2,z0=field.shore(x0)+.17,z1=field.shore(x1)+.17;
            for(const [x,z] of [[x0,z0-w],[x1,z1-w],[x1,z1+w],[x0,z0-w],[x1,z1+w],[x0,z0+w]]){pos[k++]=x;pos[k++]=.034;pos[k++]=z;}
          }
          geo.attributes.position.needsUpdate=true;
          dash.material.opacity=near*(edgePulse>time?1:.75);
        }
        ring.visible=edgePulse>time;
        if(ring.visible){
          const age=1-(edgePulse-time)/.7;
          ring.position.set(p.x,.036,p.z-.04);ring.scale.setScalar(1.1+.8*age);ring.material.opacity=.95*(1-age);
        }
      }};
    })() : null;
    // 냄새 표시: 강물에서 피어오르는 세 줄 물결. 최온이 돌아서는 동안만 보인다.
    const smell=(()=>{
      const c=document.createElement('canvas');c.width=c.height=96;
      const g=c.getContext('2d');g.lineCap='round';
      for(const [ink,width] of [['#fff8e6',9],['#66724a',4.2]]){
        g.strokeStyle=ink;g.lineWidth=width;
        for(let k=0;k<3;k++){
          g.beginPath();
          for(let j=0;j<=16;j++){const y=86-j*4.6,x=22+k*26+6*Math.sin(j*.75+k);j?g.lineTo(x,y):g.moveTo(x,y);}
          g.stroke();
        }
      }
      const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;
      const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:0}));
      sprite.scale.set(.78,.78,1);sprite.visible=false;sprite.renderOrder=3;scene.add(sprite);
      return sprite;
    })();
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
      const aspect=w/h, span=Math.max(field ? 8.7 : 11.6,(field ? 7.1 : 8.0)*aspect);
      camera.left=-span/2;camera.right=span/2;camera.top=span/aspect/2;camera.bottom=-camera.top;
      if(insideBowl)camera.zoom=span/Math.max(3.65,3.2*aspect);
      camera.updateProjectionMatrix();renderer.setSize(w,h,false);atmosphere.setSize(w,span);
      return true;
    }
    function onLand(x,z) {
      // 따라오는 두 인물도 앞장선 인물과 같은 물가 선에서 멈춘다. 막히면 뭍 쪽(+z)으로 물러선 자리에 선다.
      if(!field || terrainAllows(x,z))return [x,z];
      for(let k=1;k<=16;k++)if(terrainAllows(x,z+k*.1))return [x,z+k*.1];
      return [p.x,p.z];
    }
    function placeParty(instant,dt,moving,dx,dz) {
      const companions=[[-.54,.55],[.53,.80]];
      const flinch=cueSmell>time?Math.min(1,(cueSmell-time)/.35,(time-(cueSmell-2.6))/.3):0;
      party.forEach((member,i)=>{
        const pos=member.group.position;
        const offset=i?companions[i-1]:[0,0],gap=hidden?.38:1;
        let [x,z]=i?onLand(p.x+offset[0]*gap,p.z+offset[1]*gap):[p.x,p.z];
        if(i===1 && flinch>0)z+=.32*flinch;
        const settled=Math.hypot(x-pos.x,z-pos.z)<.055;
        const blend=instant||i===0?1:1-Math.exp(-dt*8);
        pos.x+=(x-pos.x)*blend;pos.z+=(z-pos.z)*blend;
        const targetY=hidden?.74:1.12;member.group.scale.x=1.12;member.group.scale.z=1.12;
        member.group.scale.y+= (targetY-member.group.scale.y)*(instant?1:1-Math.exp(-dt*16));
        const facing=i===1&&flinch>0?0:moving?Math.atan2(dx,dz):i===0&&pushing?Math.atan2(pushing.x,pushing.z):null;
        if(facing!==null) {
          const diff=Math.atan2(Math.sin(facing-member.group.rotation.y),Math.cos(facing-member.group.rotation.y));
          member.group.rotation.y+=diff*(instant?1:1-Math.exp(-dt*10));
        }
        // 최온은 냄새가 나는 강물에서 돌아서며 몸을 뒤로 젖힌다. 소리를 꺼도 보이는 몸짓이다.
        if(i===1)member.group.rotation.x+=((flinch>0?-.16*flinch:0)-member.group.rotation.x)*(instant?1:1-Math.exp(-dt*12));
        member.shadow.position.x=pos.x;member.shadow.position.z=pos.z;
        member.update(dt,moving||(!instant&&!settled)?(hidden?.8:2.2):0);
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
    function nearest() {
      let near=null,best=Infinity;
      for(const place of stops) {
        const d=Math.hypot(place.x-p.x,place.z-p.z);
        if(d<place.range && d<best){near=place.id;best=d;}
      }
      if(!near && field?.edge && field.edge(p.x,p.z)<(field.edgeRange||.8))near='water';
      return near;
    }
    function animate(now) {
      if(halt)return;
      frame=requestAnimationFrame(animate);const resized=size();
      const dt=last?Math.min((now-last)/1000,.09):0;last=now;
      if(document.hidden)return;
      if(paused){if(resized)renderer.render(scene,camera);return;}
      time+=dt;
      const mag=Math.min(1,Math.hypot(input.x,input.y));
      const speed=insideBowl?0:hidden?1.22:2.7;
      const dx=(rightX*input.x+downX*input.y)*speed, dz=(rightZ*input.x+downZ*input.y)*speed;
      const oldX=p.x,oldZ=p.z,nx=clamp(p.x+dx*dt,-7.55,7.85),nz=clamp(p.z+dz*dt,-3.7,3.35);
      if(terrainAllows(nx,p.z))p.x=nx;if(terrainAllows(p.x,nz))p.z=nz;
      pushing=field?.edge && mag>.03 && dz<0 && p.z===oldZ && field.edge(p.x,p.z)<.12 ? {x:dx,z:dz} : null;
      if(pushing && edgePulse<time)edgePulse=time+.7;
      const travelled=Math.hypot(p.x-oldX,p.z-oldZ),moving=mag>.03&&travelled>.0001;
      placeParty(false,dt,moving,dx,dz);
      step+=travelled;
      if(step>.39){
        const track=tracks[trailIndex++%tracks.length],side=trailIndex%2===0?-.09:.09;
        const len=Math.max(.01,Math.hypot(dx,dz));
        track.m.position.set(p.x+side*dz/len,.025,p.z-side*dx/len);
        track.m.rotation.z=-Math.atan2(dx,dz);track.born=time;track.m.visible=true;step=0;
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
      const inCone=dist<radius*reach && dist>.001 && (gx*Math.sin(facing)+gz*Math.cos(facing))/dist>Math.cos(angle);
      const near=nearest();
      const concealed=hidden;
      if(insideBowl){
        angleOffset=clamp(angleOffset+input.x*dt*1.1,-1.05,1.05);frameBowl();
      }else{
        look.lerp(point(p.x+(field ? 0 : 1.05+1.58*clamp(-p.x/4,0,1)),.77,p.z-.55),1-Math.exp(-dt*4.5));
        camera.position.copy(look).add(point(2.8,9.8,14.2));camera.lookAt(look);
      }
      atmosphere.update(time*(reduced?.6:1));
      waterline?.update();
      smell.visible=cueSmell>time;
      if(smell.visible){
        const age=1-(cueSmell-time)/2.6,kid=party[1].group.position;
        smell.position.set(kid.x+.12,1.2+.55*age,kid.z-.6);
        smell.material.opacity=Math.min(1,age/.15,(1-age)/.25);
      }
      renderer.render(scene,camera);
      onFrame({x:p.x,z:p.z,lookAngle:angleOffset,region:field ? (p.x < -1.8 ? 'river' : p.x > 1.8 ? 'bank' : 'lane') : (p.x<0?'egypt':'goshen'),moving,near,seenByGuard:inCone&&!concealed,concealed,
        edge:field?.edge?field.edge(p.x,p.z):null,pushing:Boolean(pushing),
        party:party.map(m=>[m.group.position.x,m.group.position.z])});
    }
    function restore(pos) {
      if(!pos || !Number.isFinite(pos.x)||!Number.isFinite(pos.z))return;
      p.x=clamp(pos.x,-7.55,7.85);p.z=clamp(pos.z,-3.7,3.35);
      if(!terrainAllows(p.x,p.z)){p.x=origin.x;p.z=origin.z;}
      input.x=0;input.y=0;step=0;
      for(const t of tracks)t.m.visible=false;
      placeParty(true,0,false,0,0);look.set(p.x+(field ? 0 : 1.05+1.58*clamp(-p.x/4,0,1)),.77,p.z-.55);
    }
    restore(origin);
    guard.position.set(patrolOrigin.x,0,patrolOrigin.z);guard.rotation.y=Math.PI/2;
    guardShadow.position.set(patrolOrigin.x,.016,patrolOrigin.z);vision.position.set(patrolOrigin.x,.032,patrolOrigin.z);vision.rotation.y=Math.PI/2;
    camera.position.copy(look).add(point(2.8,9.8,14.2));camera.lookAt(look);
    size();atmosphere.update(0);renderer.render(scene,camera);
    frame=requestAnimationFrame(animate);
    return {
      move(x,y){const len=Math.max(1,Math.hypot(x,y));input.x=x/len;input.y=y/len;},
      hide(value){hidden=Boolean(value);},
      restore,
      inspectBowl(value,angle=0){
        insideBowl=Boolean(value);angleOffset=clamp(angle,-1.05,1.05);input.x=0;input.y=0;
        camera.zoom=insideBowl?Math.max(1,(camera.right-camera.left)/Math.max(3.65,3.2*canvasWidth/canvasHeight)):1;
        camera.updateProjectionMatrix();
        if(insideBowl)frameBowl();
        else {restore(p);camera.position.copy(look).add(point(2.8,9.8,14.2));camera.lookAt(look);}
        renderer.render(scene,camera);
      },
      capture(){
        size();renderer.render(scene,camera);
        const shot=document.createElement('canvas'),scale=Math.min(1,800/Math.max(canvas.width,canvas.height));
        shot.width=Math.max(1,Math.round(canvas.width*scale));shot.height=Math.max(1,Math.round(canvas.height*scale));
        shot.getContext('2d').drawImage(canvas,0,0,shot.width,shot.height);
        return shot.toDataURL('image/jpeg',.83);
      },
      captureEvidence(target,recordSubjects=false,{zoom=1,hideParty=false}={}) {
        // 휴가 보고 있는 장면에서 수평 사진을 오린다. 적중 영역도 같은 구도로 환산한다.
        // zoom: 관찰경처럼 표적을 가운데 두고 당겨 찍는다. hideParty: 찍는 사람 앞의 세 아이를 사진에서 뺀다.
        const keep={zoom:camera.zoom,position:camera.position.clone()};
        const marks=[...(waterline?.parts||[]),smell].map(m=>[m,m.visible]);
        if(hideParty)party.forEach(m=>{m.group.visible=false;m.shadow.visible=false;});
        marks.forEach(([m])=>{m.visible=false;});
        if(zoom!==1){
          const t=target||field.target,at=point(t.x,t.y,t.z);
          camera.zoom=zoom;camera.position.copy(at).add(point(2.8,9.8,14.2));camera.lookAt(at);camera.updateProjectionMatrix();
        }
        try {
          return this.shoot(target,recordSubjects);
        } finally {
          party.forEach(m=>{m.group.visible=true;m.shadow.visible=true;});
          marks.forEach(([m,visible])=>{m.visible=visible;});
          if(zoom!==1){camera.zoom=keep.zoom;camera.position.copy(keep.position);camera.lookAt(look);camera.updateProjectionMatrix();}
          renderer.render(scene,camera);
        }
      },
      shoot(target,recordSubjects) {
        size();renderer.render(scene,camera);
        const polygon=this.photoTarget(target);
        const w=canvas.width,h=canvas.height;
        const cw=Math.min(w,h*1.55), ch=Math.min(h,cw*.74);
        const center=polygon.reduce((s,p)=>[s[0]+p[0]/polygon.length,s[1]+p[1]/polygon.length],[0,0]);
        const left=clamp(center[0]*w-cw*.5,0,w-cw),top=clamp(center[1]*h-ch*.55,0,h-ch);
        const shot=document.createElement('canvas');
        shot.width=Math.round(Math.min(cw,800));shot.height=Math.round(shot.width*ch/cw);
        shot.getContext('2d').drawImage(canvas,left,top,cw,ch,0,0,shot.width,shot.height);
        const result={image:shot.toDataURL('image/jpeg',.85),outline:polygon.map(([x,y])=>[(x*w-left)/cw,(y*h-top)/ch])};
        if(recordSubjects){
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
      setPaused(value){paused=Boolean(value);input.x=0;input.y=0;last=0;},
      cue(kind){if(kind==='smell')cueSmell=time+2.6;},
      setTier(value){tier=['young','middle','older'].includes(value)?value:'young';},
      dispose(){
        halt=true;cancelAnimationFrame(frame);
        const geometry=new Set(),materials=new Set();
        scene.traverse(o=>{if(o.geometry)geometry.add(o.geometry);if(o.material)materials.add(o.material);});
        geometry.forEach(g=>g.dispose());
        // Original character materials belong to BO3D and may be used by the next scene.
        const shared=new Set();party.forEach(k=>k.group.traverse(o=>{if(o.material)shared.add(o.material);}));
        materials.forEach(m=>{if(!shared.has(m)){m.map?.dispose();m.dispose();}});
        sun.shadow.map?.dispose();renderer.dispose();
      }
    };
  }
  window.GoshenWorld={create};
})();
