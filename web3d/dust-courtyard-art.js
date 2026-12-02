/* Exodus 8:16–19. Original inspection courtyard for the three child witnesses. */
(function () {
  'use strict';
  const T=window.THREE,{Builder,TR,rng,K}=window.BO3D._modelKit;
  const TAU=Math.PI*2;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const clay='#b98363',cream='#ead1a3',deep='#344e59',turquoise='#387c7b';
  const wood='#8c6b4d',flax='#d3b376',gold='#cf9d5c';
  const surface=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const solid=new T.MeshLambertMaterial({vertexColors:true});

  function box(b,x,y,z,w,h,d,c,yaw=0) {
    b.add(new T.BoxGeometry(w,h,d),c,TR(x,y,z,0,yaw,0));
  }
  function ellipse(b,x,y,z,rx,ry,rz,c,pitch=0,yaw=0,tilt=0) {
    b.add(new T.SphereGeometry(1,12,8),c,TR(x,y,z,pitch,yaw,tilt,rx,ry,rz));
  }
  function ring(b,x,y,z,r1,r0,h,c,n=12) {
    b.add(new T.CylinderGeometry(r1,r0,h,n),c,TR(x,y,z));
  }
  function ceramic(b,x,y,z,points,color) {
    b.add(new T.LatheGeometry(points.map(pair=>new T.Vector2(pair[1],pair[0])),16),color,TR(x,y,z));
  }
  function beam(b,a,end,r,c,rEnd=r) {
    const delta=end.clone().sub(a),length=delta.length();
    if(!length)return;
    const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.normalize());
    b.add(new T.CylinderGeometry(rEnd,r,length,7),c,new T.Matrix4().compose(a.clone().lerp(end,.5),q,V(1,1,1)));
  }
  function sheet(b,pts,color) {
    const p=[];
    for(let i=1;i<pts.length-1;i++)p.push(...pts[0].toArray(),...pts[i].toArray(),...pts[i+1].toArray());
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.computeVertexNormals();b.add(g,color);
  }
  function groundTexture(){
    if(typeof document==='undefined')return null;
    const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024;
    const ctx=canvas.getContext('2d'),r=rng(8163),w=32,h=20,x0=-16,z0=-8;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,-x0*canvas.width/w,-z0*canvas.height/h);
    const gradient=ctx.createLinearGradient(-12,0,12,-2);
    gradient.addColorStop(0,'#c8aa80');gradient.addColorStop(.32,'#dab888');
    gradient.addColorStop(.56,'#c6a17d');gradient.addColorStop(1,'#c3ad8b');
    ctx.fillStyle=gradient;ctx.fillRect(x0,z0,w,h);
    const dot=(x,z,rx,rz,rotation,color)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,z,rx,rz,rotation,0,TAU);ctx.fill();
    };
    const streak=(points,color,width)=>{
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(...points[0]);
      points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.stroke();
    };
    // Wear is layered into the surface, so the lens can move without selecting any part of the set.
    for(let j=0;j<3600;j++) {
      const x=x0+r()*w,z=z0+r()*h,sz=.018+r()*.14;
      dot(x,z,sz,sz*.24,r()*Math.PI,r()>.49?'rgba(114,76,59,.11)':'rgba(247,218,170,.25)');
    }
    for(let j=0;j<900;j++){
      const a=TAU*r(),rad=Math.sqrt(r()),x=Math.cos(a)*rad*3.2,z=-.84+Math.sin(a)*rad*2.1;
      dot(x,z,.08+r()*.20,.036+r()*.07,r()*Math.PI,r()>.50?'rgba(212,165,129,.14)':'rgba(167,111,88,.13)');
    }
    for(let j=0;j<27;j++){
      const a=r()*TAU,rad=.2+Math.sqrt(r())*2.7;
      let x=Math.cos(a)*rad,z=-.8+Math.sin(a)*rad*.72;
      const pts=[[x,z]];const dir=r()*TAU;
      for(let k=0;k<3;k++) {x+=Math.cos(dir)*.13+(r()-.4)*.20;z+=Math.sin(dir)*.12+(r()-.5)*.14;pts.push([x,z]);}
      streak(pts,'rgba(116,82,69,.38)',.018);
      streak([[pts[1][0],pts[1][1]],[pts[1][0]+.065,pts[1][1]-.13]],'rgba(119,84,70,.28)',.012);
    }
    for(let j=0;j<34;j++){
      const t=j/33,x=-7.3+t*6.4,z=1.11-.64*Math.sin(t*5)+Math.cos(t*2)*.32+(j%2)*.16;
      for(const k of [-1,1])dot(x,z+k*.023,.075,.019,k*.21-.18,'rgba(112,87,63,.37)');
    }
    // Cast shadows integrate the irregular pen, canvas strips, and stage architecture with the soil.
    for(let j=0;j<25;j++){
      const x=-11.88+j*.23,z=-.49+(j%3)*.01;
      streak([[x,z],[x+.87,z+1.69]],'rgba(71,75,70,.19)',.083);
    }
    for(let j=0;j<9;j++) {
      const x=-11.37+j*.69;
      streak([[x,-1.77],[x+.94,.10]],'rgba(76,69,61,.23)',.10);
    }
    streak([[-4.02,2.1],[-2.78,3.43]],'rgba(75,63,57,.24)',.20);
    streak([[4.00,-2.65],[4.74,-1.23]],'rgba(73,68,63,.24)',.34);
    streak([[7.48,-2.81],[8.43,-1.13]],'rgba(73,68,63,.23)',.45);
    for(const [x,z,rx,rz] of [[-7.74,-.24,.27,.43],[-9.04,-.71,.27,.43],[-8.55,-1.43,.18,.31],
      [-7.04,.39,.23,.13],[2.8,1.5,.23,.14],[-3.23,2.12,.91,.46],[-4.16,2.95,.31,.24]]) {
      dot(x+.10,z+.11,rx*1.21,rz*1.20,-.16,'rgba(100,83,66,.17)');
      dot(x+.04,z+.04,rx,rz,-.16,'rgba(98,79,60,.22)');
    }
    const texture=new T.CanvasTexture(canvas);
    if(window.BO3D.models.config.srgbOutput)texture.encoding=T.sRGBEncoding;
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map:texture}));
    plane.rotation.x=-Math.PI/2;plane.position.set(0,.004,z0+h*.5);return plane;
  }
  function earthenJar(b,x,z,s,y=0) {
    const profile=[[0,.19],[.04,.21],[.24,.32],[.48,.29],[.59,.161],[.71,.13],[.74,.164],[.78,.153],[.78,.112],[.68,.107]];
    ceramic(b,x,y,z,profile.map(([h,r])=>[h*s,r*s]),clay);
    ring(b,x,y+.685*s,z,.10*s,.11*s,.013*s,'#695146');
    ring(b,x,y+.423*s,z,.307*s,.31*s,.028*s,'#e4c28b',16);
    ring(b,x,y+.384*s,z,.315*s,.316*s,.018*s,'#9c654d',16);
  }
  function oilLamp(b,x,y,z,s) {
    ceramic(b,x,y,z,[[0,.074],[.035,.13],[.077,.159],[.092,.142],[.065,.10],[.047,.061]].map(([h,r])=>[h*s,r*s]),'#ad7553');
    ring(b,x,y+.049*s,z,.065*s,.065*s,.004*s,'#72543b');
    sheet(b,[V(x+.05*s,y+.057*s,z+.025*s),V(x+.235*s,y+.08*s,z+.052*s),V(x+.09*s,y+.069*s,z+.111*s)],'#bf865d');
  }
  function reedFence(b,x1,z1,x2,z2,sections,h=.94) {
    for(let i=0;i<=sections;i++){
      const t=i/sections,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;
      beam(b,V(x,0,z),V(x+.017*Math.sin(i),h+.045*Math.sin(i*1.7),z+.023),.066,wood,.046);
      if(i<sections)for(let j=0;j<3;j++) {
        const w=(i+(j+1)/4)/sections,px=x1+(x2-x1)*w,pz=z1+(z2-z1)*w;
        beam(b,V(px,.065,pz),V(px+.04,.72*h+.13*Math.sin(i+j),pz+.015),.021,'#b89762',.014);
      }
    }
    for(const y of [.32,.68])beam(b,V(x1,y*h,z1),V(x2,y*h,z2),.044,'#ad895b');
  }
  function shade(b) {
    const posts=[[-11.77,-2.84,2.87],[-6.49,-2.84,2.82],[-11.77,-.27,2.33],[-6.49,-.27,2.31]];
    for(const [x,z,h] of posts)beam(b,V(x,0,z),V(x,h+.08,z),.070,'#856848',.050);
    const p=(u,v)=>V(-11.77+5.28*u,2.87-.52*v-.29*Math.sin(Math.PI*v)-.09*Math.sin(Math.PI*u),-2.84+2.57*v);
    for(let j=0;j<24;j++)for(let k=0;k<6;k++){
      const color=['#5f8382','#4a7475','#76918a','#c2ad89','#e1c99d','#b6a383'][j%6];
      sheet(b,[p(j/24,k/6),p((j+1)/24,k/6),p((j+1)/24,(k+1)/6),p(j/24,(k+1)/6)],color);
      if(k===5&&j%2===0)beam(b,p((j+.3)/24,1),p((j+.3)/24,1).add(V(.026,-.13,.03)),.013,flax,.007);
    }
  }
  function column(b,x,y,z,r,h) {
    ring(b,x,y+.11,z,r*1.41,r*1.51,.22,'#c4a47c',16);
    ring(b,x,y+h*.46,z,r*.86,r,h*.81,'#d3b48b',16);
    for(let j=0;j<5;j++){
      const a=j*TAU/5;
      beam(b,V(x+Math.cos(a)*r*.91,y+.27,z+Math.sin(a)*r*.91),V(x+Math.cos(a)*r*.79,y+h*.79,z+Math.sin(a)*r*.79),.028,'#c4a57f');
    }
    for(const [f,c] of [[.19,'#b48d5d'],[.76,turquoise],[.79,gold],[.85,'#b56e4e']])ring(b,x,y+h*f,z,r*.94,r*.95,.054,c,16);
    ring(b,x,y+h*.905,z,r*1.44,r*.86,h*.14,'#d2b587',16);
    ring(b,x,y+h*.977,z,r*1.42,r*1.45,.092,cream,16);
  }
  function barleyBasket(b,x,z,s,y=0) {
    ring(b,x,y+.19*s,z,.34*s,.25*s,.38*s,'#b9915e',16);
    for(let i=0;i<5;i++)ring(b,x,y+s*(.077+i*.065),z,s*(.272+i*.015),s*(.272+i*.015),.019*s,'#d4b982',16);
    ellipse(b,x,y+.365*s,z,.30*s,.055*s,.29*s,'#d2b376');
  }
  function palm(b,x,z,h,lean,random) {
    const center=t=>V(x+lean*t*t,h*t,z-.22*t);
    for(let i=0;i<8;i++)beam(b,center(i/8),center((i+1)/8),.054*h*(1-i*.045),i%2?'#8c7156':'#a08662',.044*h*(1-i*.045));
    const top=center(1);
    for(let i=0;i<11;i++){
      const a=i*TAU/11+.18*random(),dir=V(Math.cos(a),0,Math.sin(a)),side=V(-dir.z,0,dir.x),len=h*(.39+.14*random());
      const at=t=>top.clone().addScaledVector(dir,t*len).add(V(0,len*(.43*t-.63*t*t),0));
      for(let j=0;j<7;j++){
        const t=j/7,m=at(t),n=at(t+.11),w=(.065+.12*Math.sin(Math.PI*t))*len;
        for(const s of [-1,1]) sheet(b,[m,n.clone().addScaledVector(side,s*w).addScaledVector(dir,.09*len).add(V(0,-.065*len,0)),n],s===1?'#5e8c6a':'#497d6b');
      }
    }
  }

  function livestock(kind) {
    const root=new T.Group(),body=new Builder(),neck=new T.Group(),head=new Builder();
    const goat=kind==='goat',coat=goat?'#b79b75':'#d6c8a7',dark=goat?'#785d48':'#7b6d57';
    for(const side of [-1,1])for(const rear of [-1,1]){
      const x=side*.156,z=rear*.278;
      beam(body,V(x,.61,z),V(x+side*.022,.30,z-rear*.040),.078,coat,.054);
      beam(body,V(x+side*.022,.30,z-rear*.040),V(x+side*.023,.08,z+.016),.049,dark,.031);
      ellipse(body,x+side*.023,.059,z+.039,.048,.049,.074,'#51483c');
    }
    ellipse(body,0,.653,-.024,.245,.253,.462,coat,-.03);
    if(!goat)for(let i=0;i<28;i++){
      const angle=i*2.4,z=-.335+(i%7)*.102,r=Math.sqrt(Math.max(0,1-Math.pow(z/.5,2)));
      ellipse(body,Math.sin(angle)*r*.211,.68+Math.cos(angle)*r*.182,z,.110,.105,.120,
        ['#d5c8ae','#e0d3b9','#d9c6a8','#d3c1a0'][i%4]);
    }
    if(goat)for(const s of [-1,1])ellipse(body,s*.197,.653,-.17,.052,.162,.172,'#a2896c',-.24);
    beam(body,V(0,.71,-.407),V(.009,.78,-.532),.048,coat,.031);
    root.add(body.mesh(solid));neck.position.set(0,.76,.274);root.add(neck);
    beam(head,V(0,-.017,-.009),V(0,.244,.139),.125,coat,.117);
    ellipse(head,0,.268,.194,.123,.142,.184,coat,-.31);
    ellipse(head,0,.212,.327,.081,.084,.102,goat?'#a38c71':'#8a7b64',.13);
    if(goat) {
      beam(head,V(0,.158,.299),V(0,.044,.299),.050,'#79674e',.008);
      for(const side of [-1,1]){
        const c1=V(side*.079,.383,.142),c2=V(side*.104,.48,.096),c3=V(side*.120,.530,-.006),c4=V(side*.113,.525,-.083);
        beam(head,c1,c2,.035,'#71624d',.031);beam(head,c2,c3,.031,'#8f7c5b',.021);beam(head,c3,c4,.020,'#a8926f',.006);
      }
    }
    for(const side of [-1,1]){
      ellipse(head,side*.145,.271,.112,.098,.031,.042,dark,0,side*.38,side*.23);
      ellipse(head,side*.105,.320,.246,.018,.017,.024,'#3c3931');
    }
    neck.add(head.mesh(solid));
    root.userData.pose=(t)=>{
      neck.rotation.x=goat?.09+.19*Math.sin(t*2.8):.10+.16*Math.sin(t*.83+1.8);
      neck.rotation.z=goat?.13+.08*Math.sin(t*2.8):.012*Math.sin(t*1.1);
      root.rotation.z=goat?.043*Math.sin(t*2.8):0;
    };
    return root;
  }

  function person(kind) {
    const actor=new T.Group(),body=new Builder(),headGroup=new T.Group(),head=new Builder();
    const royal=kind==='king',sage=kind==='magician',pastoral=kind==='shepherd';
    const skin=({shepherd:'#ab7957',worker:'#ab7456',magician:'#a97857',king:'#a9704d',elder:'#ac805c'})[kind];
    const cloth=royal?'#355c69':sage?'#d5c399':pastoral?'#a37b62':kind==='worker'?'#bf8a69':'#c5a57a';
    const band=royal?gold:sage?'#567a75':'#906743';
    for(const side of [-1,1]){
      const px=side*.091;
      beam(body,V(px,.66,0),V(px,.37,.023),.074,skin,.057);
      beam(body,V(px,.37,.023),V(px,.087,0),.055,skin,.041);
      ellipse(body,px,.057,.047,.065,.043,.118,'#786044');
    }
    ring(body,0,.659,0,.144,.224,.40,pastoral?'#c3a57e':'#decdb0',14);
    ring(body,0,.906,0,.194,.145,.21,cloth,14);
    ring(body,0,1.075,0,.216,.190,.21,cloth,14);
    ring(body,0,.828,0,.155,.162,.054,band,14);
    beam(body,V(0,1.127,0),V(0,1.257,0),.074,skin);
    if(royal||sage){
      ring(body,0,1.146,0,.090,.19,.082,band,16);
      ring(body,0,1.113,0,.183,.198,.022,royal?'#ddbd72':'#ba9e71',16);
    }
    if(royal) {
      sheet(body,[V(-.078,.812,.151),V(.078,.812,.151),V(.072,.454,.230),V(0,.415,.232),V(-.072,.454,.230)],deep);
      for(let j=0;j<4;j++){
        const y=.50+j*.065,z=.226-j*.014;
        sheet(body,[V(-.065,y,z),V(.063,y+.008,z),V(.063,y+.021,z),V(-.065,y+.014,z)],gold);
      }
    }
    if(kind==='elder')beam(body,V(-.247,.01,.075),V(-.260,1.60,.088),.027,wood,.021);
    actor.add(body.mesh(solid));
    headGroup.position.y=1.218;actor.add(headGroup);
    ellipse(head,0,.129,0,.137,.177,.13,skin);
    ellipse(head,0,.248,-.027,.147,.085,.136,royal?deep:sage?'#423d34':kind==='worker'?'#4f4239':'#ceba98');
    if(royal||sage){
      ring(head,0,.247,-.012,.149,.153,.043,royal?gold:'#bea475');
      for(const side of [-1,1])ellipse(head,side*.116,.123,-.059,.047,.113,.078,royal?deep:'#514736');
    }
    if(royal)for(const side of [-1,1]) {
      const x=side*.122;
      sheet(head,[V(x,.225,.076),V(x+side*.036,.217,.017),V(x+side*.075,-.076,.042),V(x+side*.016,-.11,.114)],deep);
      for(let j=0;j<4;j++)beam(head,V(x+side*(.004+j*.004),.156-j*.048,.091+j*.004),
        V(x+side*(.046+j*.006),.159-j*.048,.038+j*.003),.006,gold);
    }
    ellipse(head,0,.138,.120,.029,.038,.043,skin,-.17);
    for(const side of [-1,1]){
      ellipse(head,side*.055,.166,.114,.018,.009,.012,'#393932');
      ellipse(head,side*.137,.119,-.007,.025,.042,.024,skin);
    }
    headGroup.add(head.mesh(solid));
    const arms=[];
    for(const side of [-1,1]){
      const shoulder=new T.Group(),elbow=new T.Group(),upper=new Builder(),lower=new Builder();
      shoulder.position.set(side*.189,1.113,0);elbow.position.set(side*.027,-.223,.004);
      beam(upper,V(0,0,0),V(side*.027,-.223,.004),.069,skin,.048);
      beam(upper,V(0,0,0),V(side*.012,-.084,.001),.076,cloth,.068);
      beam(lower,V(0,0,0),V(side*.008,-.193,.02),.050,skin,.032);
      ellipse(lower,side*.01,-.216,.035,.040,.049,.046,skin);
      if(royal)ring(lower,side*.01,-.145,.013,.040,.040,.035,gold,10);
      shoulder.add(upper.mesh(solid),elbow);elbow.add(lower.mesh(solid));actor.add(shoulder);arms.push({shoulder,elbow});
    }
    actor.userData.pose=(pose,t,p)=>{
      const left=arms[0],right=arms[1],breath=Math.sin(t*1.47+p)*.013;
      left.shoulder.rotation.set(-.055+breath,0,-.13);right.shoulder.rotation.set(-.065-breath,0,.13);
      left.elbow.rotation.set(-.19,0,0);right.elbow.rotation.set(-.21,0,0);
      headGroup.rotation.set(.018*Math.sin(t*1.11+p),.055*Math.sin(t*.69+p),0);
      if(pose==='scratch'){
        // From the near shoulder to the opposite collar; only the fingertips move around the cloth.
        right.shoulder.rotation.set(-.86,.22,-.49);
        right.elbow.rotation.set(-1.94+.18*Math.sin(t*4.4),-.06,-.79);
        headGroup.rotation.z=.07;
      } else if(pose==='point'){
        right.shoulder.rotation.set(-.58,.1,.96);
        right.elbow.rotation.set(-.56,0,.20);
        headGroup.rotation.y=.46;
      } else if(pose==='attempt'){
        const motion=.5+.5*Math.sin(t*3.2+p);
        left.shoulder.rotation.set(-.64-.29*motion,-.09,-.19);right.shoulder.rotation.set(-1.03+.24*motion,.12,.22);
        left.elbow.rotation.x=-.68+.24*motion;right.elbow.rotation.x=-.58-.20*motion;
        headGroup.rotation.x=.16;
      } else if(pose==='speak') {
        left.shoulder.rotation.set(-.60-.11*Math.sin(t*3),-.05,-.18);
        left.elbow.rotation.x=-1.09;
        headGroup.rotation.x=.067*Math.sin(t*3.6);
      }
    };
    return actor;
  }
  function place(scene,obj,x,y,z,yaw=0,scale=1) {
    obj.position.set(x,y,z);obj.rotation.y=yaw;obj.scale.setScalar(scale);scene.add(obj);return obj;
  }

  function create(scene) {
    const random=rng(819),b=new Builder();
    scene.background=new T.Color('#dfc6a3');
    const sky=new T.HemisphereLight(0xf6f0df,0xbda58b,.67),sun=new T.DirectionalLight(0xffe7c5,.80);
    sun.position.set(-7,12,-5);scene.add(sky,sun);
    box(b,0,-.50,1.8,48,.986,32,'#d2b18b');
    const ground=groundTexture();if(ground)scene.add(ground);

    // Fieldstone foundation, rubbed limewash, two blue-ochre bands, and broad gates.
    const wallColors=['#d0ac86','#d7b28c','#cba784','#d8b58c'];
    function wall(x,z,w,h,level=.00) {
      box(b,x,level+h/2,z,w,h,.63,'#ceab87');
      for(let j=0;j<Math.ceil(w/.81);j++){
        const len=w/Math.ceil(w/.81),cx=x-w/2+(j+.5)*len;
        box(b,cx,level+.185,z+.321,len-.026,.33,.054,wallColors[j%4]);
        box(b,cx,level+.414,z+.322,len-.017,.081,.054,j%3?'#ad8b67':'#b69573');
      }
      box(b,x,level+h-.17,z+.323,w,.075,.05,'#627e77');
      box(b,x,level+h-.253,z+.324,w,.045,.052,'#bc905e');
      box(b,x,level+h+.013,z,w+.084,.135,.73,'#e9c99c');
    }
    // The animal pen is lower than the eye of the camera, with gaps to inspect from both sides.
    wall(-8.18,-3.70,7.92,1.58);
    reedFence(b,-10.68,-2.35,-10.68,.16,3);reedFence(b,-10.68,.16,-8.38,.16,3,.68);
    reedFence(b,-7.61,.16,-6.41,.16,2,.68);reedFence(b,-6.41,.16,-6.41,-2.35,3,.81);
    // Loose plaited cord on the rubbing post.
    for(let i=0;i<4;i++)ring(b,-7.61,.25+i*.049,.16,.083,.083,.025,flax,10);
    shade(b);
    box(b,-9.34,.166,-1.88,1.31,.32,.51,'#95775a');
    box(b,-9.34,.330,-1.88,1.14,.027,.37,'#b59c6a');
    for(let i=0;i<43;i++){
      const x=-10.31+random()*3.62,z=-2.16+random()*2.16;
      beam(b,V(x,.014,z),V(x+.06+random()*.12,.023,z+(random()-.5)*.16),.011,'#c6ac70',.007);
    }
    // Actual tucked-away workbench: a clay lamp, wound thread below the edge, and a low stool.
    box(b,-3.23,.61,2.12,1.66,.14,.81,'#a7805b');
    for(const x of [-3.87,-2.58])for(const z of [1.84,2.42])box(b,x,.28,z,.097,.56,.10,'#886745',.035);
    box(b,-3.20,.25,2.05,1.36,.056,.42,'#a58762');
    oilLamp(b,-3.48,.681,2.14,1.33);earthenJar(b,-2.65,1.97,.49,.68);
    for(let j=0;j<5;j++)b.add(new T.TorusGeometry(.116+j*.010,.013,5,18),flax,
      TR(-3.02,.291+j*.008,2.00,Math.PI/2,0,.12,1,.83,1));
    beam(b,V(-3.13,.289,2.04),V(-3.21,.052,2.34),.016,'#d6b779',.009);
    box(b,-4.16,.21,2.95,.57,.093,.40,'#a78363');
    for(const x of [-4.37,-3.95])box(b,x,.10,2.95,.074,.2,.31,'#947554');
    for(const [x,z,s] of [[-4.06,1.60,.68],[-4.44,1.91,.57],[-2.28,1.84,.48]])earthenJar(b,x,z,s);
    // A small limestone rise, with an open view back to the shepherd and the rubbing goat.
    for(const [x,z,w,d,h] of [[-8.0,4.02,1.24,.63,.18],[-8.63,3.73,.68,.54,.12],[-8.43,4.19,1.34,.52,.22]])
      box(b,x,h/2,z,w,h,d,'#c5ad8f',.09);
    // Crisp drying ridges and fragments lie beyond the clear reach of the observation patch.
    for(let j=0;j<16;j++){
      const a=TAU*j/16,r=2.29+.39*random(),x=Math.cos(a)*r,z=-.80+Math.sin(a)*r*.68;
      if(j%4===0)ellipse(b,x,.025,z,.10,.029,.075,'#b49577',0,.32*j);
      else sheet(b,[V(x,.013,z),V(x+.080,.013,z+.039),V(x+.039,.013,z+.104)],'#c49d79');
    }

    // The same platform is visible before and after observation. Actions at ground level
    // only move a camera; nothing in the platform casts a spell or creates an insect.
    wall(.03,-4.43,7.21,1.62);
    wall(9.36,-3.24,4.12,2.25);
    const lift=1.16;
    box(b,6.26,lift*.5,-5.80,6.15,lift,4.56,'#bd9c7e');
    for(let k=0;k<7;k++){
      const top=(k+1)*lift/7,z=-2.17-k*.275,w=2.58+.062*(6-k);
      box(b,5.40,top/2,z,w,top,.30,wallColors[(k+1)%4]);
      box(b,5.40,top-.033,z+.151,w,.053,.057,k%2?'#d8bc98':'#e3c7a2');
    }
    for(const side of [-1,1]){
      const x=5.4+side*1.55;
      for(let k=0;k<7;k++){
        const h=.16*(k+1)+.23,z=-2.2-k*.274;
        box(b,x,h*.5,z,.23,h,.31,'#b99c7f');
        box(b,x,h-.016,z,.28,.057,.33,cream);
      }
    }
    // Long colonnade frames the court behind the opening. Capitals are lotus geometry,
    // with no personification or emblem for divine power.
    wall(5.99,-7.14,6.82,2.54,lift);
    // Repeated reeds are conventional painted architectural decoration on the rear plaster.
    const face=-6.79;
    for(let i=0;i<19;i++){
      const x=3.01+i*.333,tip=lift+.94+.11*Math.sin(i*.93);
      box(b,x,lift+.69,face,.012,.47,.012,'#af926c');
      sheet(b,[V(x,tip,face),V(x-.074,tip+.11,face),V(x-.083,tip+.18,face),V(x,tip+.09,face)],'#9c9d7f');
      sheet(b,[V(x,tip,face),V(x,tip+.095,face),V(x+.082,tip+.155,face),V(x+.060,tip+.073,face)],'#a8a486');
    }
    const columns=[3.15,5.09,7.09,8.89];
    for(const x of columns)column(b,x,lift,-6.33,.249,2.35);
    box(b,6.04,lift+2.43,-6.31,6.51,.285,.67,'#daba8d');
    box(b,6.04,lift+2.46,-5.959,6.42,.112,.033,deep);
    box(b,6.04,lift+2.615,-6.31,6.66,.085,.72,cream);
    for(let j=0;j<30;j++){
      const x=2.99+j*.210,c=j%2?'#cf9e61':'#829689',z=-5.933,y=lift+2.462;
      sheet(b,[V(x-.062,y,z),V(x,y+.044,z),V(x+.061,y,z),V(x,y-.044,z)],c);
    }
    // A throne, not a writing desk: the tall colored back and footstool mark the receiver of the report.
    box(b,7.22,lift+.12,-5.46,1.12,.24,1.14,'#b99c7c');
    box(b,7.22,lift+.48,-5.68,.65,.15,.40,'#bf9663');
    box(b,7.22,lift+.73,-5.86,.72,.98,.13,deep);
    box(b,7.22,lift+1.19,-5.84,.78,.079,.15,gold);
    for(const s of [-1,1])box(b,7.22+s*.31,lift+.58,-5.66,.063,.32,.40,gold);
    // Small matte contact marks keep the distant soles anchored to the two platform levels.
    for(const [x,y,z,rx,rz] of [[4.73,lift,-4.76,.24,.15],[5.48,lift,-5.17,.20,.14],
      [7.22,lift+.24,-5.18,.23,.14]]) {
      ellipse(b,x+.04,y+.004,z+.03,rx,.005,rz,'#a58d70');
      ellipse(b,x+.019,y+.008,z+.012,rx*.71,.005,rz*.75,'#988368');
    }
    // Quiet contextual staff, screened several metres beyond the inspection area.
    const distant=new Builder();beam(distant,V(0,.02,0),V(.027,1.57,-.018),.028,'#765b47',.021);
    place(scene,distant.mesh(solid),10.1,0,-3.91,.13,.96);
    for(const [x,z,s] of [[-12,-1.52,.86],[-11.5,-1.46,.61],[8.64,-2.17,.72],[9.2,-2.28,.92],[1.65,-3.71,.66]])
      barleyBasket(b,x,z,s);
    for(const [x,z,h,l] of [[-12.3,-3.9,4.9,.33],[-4.72,-4.42,3.9,-.39],[.61,-6.6,4.2,.43],[10.57,-4.21,4.6,.42],[13.2,2.99,4.9,-.31]])palm(b,x,z,h,l,random);
    for(let j=0;j<8;j++){
      const x=-14+j*3.11,h=2.30+random()*.95,z=-8.1-random()*1.8;
      box(b,x,h*.5,z,2.6,h,2.02,'#c2a58a');box(b,x,h,z,2.75,.15,2.14,'#dfc7a4');
      box(b,x+.33,h-.72,z+1.033,.38,.47,.04,'#998776');
    }
    const set=b.mesh(surface);set.name='우리 곁의 흙마당';scene.add(set);

    const goat=place(scene,livestock('goat'),-7.74,0,-.24,.24,1.00);
    const sheep=place(scene,livestock('sheep'),-9.04,0,-.71,.48,.98);
    const lamb=place(scene,livestock('sheep'),-8.55,0,-1.43,-.63,.66);
    const shepherd=place(scene,person('shepherd'),-7.04,0,.39,-.58,1.04);
    const worker=place(scene,person('worker'),2.80,0,1.50,1.72,.99);
    const m1=place(scene,person('magician'),4.73,lift,-4.76,.48,1.02);
    const m2=place(scene,person('magician'),5.48,lift,-5.17,-.13,.97);
    const king=place(scene,person('king'),7.22,lift+.245,-5.18,-.87,1.06);
    const elder=place(scene,person('elder'),10.25,0,-3.94,-.48,.94);
    // A replay can begin anywhere in the walk. The natural first account continues even if
    // nobody is watching. During a replay we show those poses again without changing its outcome.
    let start=null;
    const witnessTarget=V(5.90,lift+.90,-5.04);
    function update(t,witnessElapsed) {
      if(start===null)start=t;
      const moment=Number.isFinite(witnessElapsed)?witnessElapsed:Math.max(0,t-start-4);
      const active=Number.isFinite(witnessElapsed)||t-start>=4;
      const p=Math.max(0,Math.min(1,(moment-2.15)/.88));
      const eased=p*p*(3-2*p);
      m1.rotation.y=.40+eased*1.39;m2.rotation.y=-.33+eased*2.01;
      const pose=!active?'idle':moment<2.15?'attempt':moment<5.7?'speak':'idle';
      m1.userData.pose(pose,moment,.11);m2.userData.pose(pose,moment,1.72);
      king.userData.pose('idle',t,2.4);
      king.rotation.y=moment>4.30?-.87-.43*Math.min(1,(moment-4.30)/1.20):-.87;
      shepherd.userData.pose('scratch',t,0);worker.userData.pose('point',t,.48);elder.userData.pose('idle',t,.96);
      goat.userData.pose(t);sheep.userData.pose(t);lamb.userData.pose(t+1.93);
      goat.position.z=-.24+.066*Math.sin(t*2.8);
    }
    update(0,null);
    return {update,witnessTarget};
  }
  window.DustCourtyardArt={create};
})();
