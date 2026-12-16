/* 출 7장의 붉은 강과 물을 구하는 강기슭. 여행자의 입력과 무관하게 이미 일어난 현장을 그린다. */
(function () {
  'use strict';

  const tau = Math.PI * 2;
  const start = {x:0, z:1.8};
  // 경비는 오른쪽 샛길을 돈다. 토기장이와 이야기하는 골목이 안전하다.
  const patrolOrigin={x:5.85,z:2.95};
  const target = {x:4.35, y:.075, z:-1.15, rx:1.02, rz:.67};
  const places = [
    {id:'river',x:-4,z:.5,range:1.65},
    // 2차-01: 파낸 땅은 구덩이 둘레 어디에 서도 살필 수 있다 (예전에는 구덩이 앞 길에서만 단추가 켜졌다).
    {id:'bank',x:4.35,z:-1.15,range:2.35},
    {id:'potter',x:0,z:-1.3,range:1.28},
    {id:'cord',x:-5,z:2.7,range:1.15},
    {id:'lookout',x:6.5,z:2.6,range:1.15}
  ];
  // 바닥에 보이는 금빛 고리의 자리와 크기. 고리 안에 서면 그 장소의 단추가 켜진다.
  const goalSpots = {
    river:{x:-4,z:.5,r:.95},
    bank:{x:4.35,z:-1.15,rx:1.85,rz:1.3},
    potter:{x:0,z:-1.3,r:.8}
  };
  const shadows = [[-5.6,-.16,1.25,.95],[-.72,-1.85,.85,.56],
    [3.49,-1.78,1.0,.64],[5.65,-1.72,1.0,.63],[-5.27,2.83,.86,.55],[7.65,-2,1.7,1.3]];

  function shore(x) {
    return -2.78 + .50*Math.sin(-x*.53-.72) + .29*Math.cos(x*.89+2);
  }
  // 젖은 흙 띠(물가 선 양쪽 약 0.6칸) 바깥, 마른 모래 끝에서 멈춘다. 이보다 안쪽은 화면에서 물에 발을 담근 것처럼 보인다.
  const dryEdge = .55;
  function allows(x,z) {
    if (z < shore(x) + dryEdge) return false;
    if (Math.hypot((x-target.x)/1.25,(z-target.z)/.87)<1) return false;
    return !(x<-6.40 && z>2.35 || x>7.05 && z>3.05);
  }

  // 물가 끝에 닿으면 걷기 말고 물가 관찰을 할 수 있다 (출 7:21).
  function waterside(x,z) {
    return z < shore(x) + dryEdge + .6;
  }
  // 물 위에 떠 있는 물고기 무리. 물가 어디에 서도 화면 안에 한 무리가 보이게 2~3칸마다 둔다.
  const fishSchools = [-6.4,-4.2,-1.7,.9,3.2,5.9].map((x,i)=>({x,z:shore(x)-.95-(i%2)*.15}));
  // 실제로 그린 몸통과 꼬리의 위치를 촬영과 현장 짚기에도 쓴다.
  const fish=[[-4.15,-3.10,1],[-3.45,-3.48,.79],[-5.02,-3.61,.82]];
  for(const school of fishSchools){
    if(Math.abs(school.x+4.2)<.1)continue;
    fish.push([school.x-.28,school.z+.06,.86],[school.x+.31,school.z-.13,.74]);
  }
  const fishTargets=fish.map(([x,z,s])=>({id:'water',x:x-.065*s,y:.09,z,rx:.345*s,rz:.19*s}));
  const jars=[[-6.68,1.78,1.18],[-6.32,2.1,.90],[-7.15,2.29,1.21],[-7.26,1.71,.72],
      [-5.68,-.64,1.09],[-5.12,-.81,.78],[-.26,-2.16,.76],[.68,-1.89,.94],[.88,-1.51,.55]];
  const landmarks=[
    ...jars.map(([x,z,s])=>({id:'jar',x,z,height:s*.85})),
    {id:'potter',x:-.73,z:-1.85,height:1.52},
    {id:'bank',x:3.49,z:-1.78,height:1.4},{id:'bank',x:5.65,z:-1.72,height:1.4},
    {id:'bank',...target}, ...fishTargets
  ];
  function fishNear(x) {
    let best=fishSchools[0];
    for(const school of fishSchools)if(Math.abs(school.x-x)<Math.abs(best.x-x))best=school;
    return {x:best.x,y:.09,z:best.z,rx:.78,rz:.42};
  }

  function terrain() {
    const T = window.THREE;
    const rng = window.BO3D._modelKit.rng(724);
    const canvas = document.createElement('canvas');
    canvas.width=1024; canvas.height=768;
    const g=canvas.getContext('2d',{willReadFrequently:true});
    const px=x=>(x+20)*canvas.width/40, pz=z=>(z+15)*canvas.height/30;
    function path(color,width,points) {
      g.lineWidth=width; g.strokeStyle=color; g.lineCap=g.lineJoin='round';
      g.beginPath();
      points.forEach(([x,z],i)=>i?g.lineTo(px(x),pz(z)):g.moveTo(px(x),pz(z)));
      g.stroke();
    }
    const sand=g.createLinearGradient(0,pz(-4),0,pz(10));
    sand.addColorStop(0,'#d4aa75'); sand.addColorStop(.28,'#e8c891'); sand.addColorStop(1,'#c69768');
    g.fillStyle=sand;g.fillRect(0,0,canvas.width,canvas.height);
    const channel=[];
    for (let x=-20;x<=20;x+=.125) channel.push([x,shore(x)]);
    const paths=[
      [[-15,.1],[-6.7,.45],[-4,.48],[-1.9,.27],[0,.48],[2.2,.7],[4,.52],[6.5,.42],[12,1.42]],
      [[-6.7,.45],[-6.35,1.8],[-5,2.7],[-3.65,2.8],[-2.7,1.5],[-1.9,.27]],
      [[3.13,.71],[4.9,1.88],[6.5,2.6],[7.3,1.8],[7.4,.56]],
      [[-.65,1.69],[-.08,.40],[0,-1.3]]
    ];
    paths.forEach((points,i)=>{
      path(i?'#cba676':'#d5b181',i?20:34,points);
      path(i?'#e4c596':'#efd3a4',i?16:29,points);
    });
    path('#d7b183',34,[[-1.8,14],[-1.1,8.5],[-1.7,5.8],[-1.1,3.42],[.15,.50]]);
    path('#e6c79a',29,[[-1.8,14],[-1.1,8.5],[-1.7,5.8],[-1.1,3.42],[.15,.50]]);
    for(let i=0;i<80;i++){
      const x=-14+rng()*28,z=1.1+rng()*12;
      const width=10+rng()*32;
      const patch=g.createRadialGradient(px(x),pz(z),0,px(x),pz(z),width);
      patch.addColorStop(0,i%2?'rgba(161,109,71,.18)':'rgba(249,225,166,.24)');
      patch.addColorStop(1,'rgba(216,179,124,0)');
      g.fillStyle=patch;g.fillRect(px(x)-width,pz(z)-width,width*2,width*2);
    }
    for(let i=0;i<11500;i++){
      const x=rng()*canvas.width,y=rng()*canvas.height;
      g.fillStyle=i%4?'rgba(255,234,185,.18)':'rgba(112,73,42,.16)';
      g.fillRect(x,y,.65+rng()*2.8,.55+rng()*1.3);
    }
    // 세 겹의 물가 띠는 강 표면, 젖은 흙, 걸을 수 있는 모래의 경계를 보여 준다.
    path('#b99468',31,channel);path('#997251',21,channel);path('#cc9b6b',11,channel);
    g.save();g.beginPath();g.moveTo(0,0);g.lineTo(canvas.width,0);
    for(let i=channel.length-1;i>=0;i--)g.lineTo(px(channel[i][0]),pz(channel[i][1]));
    g.closePath();g.clip();
    const water=g.createLinearGradient(0,pz(-15),0,pz(-2));
    water.addColorStop(0,'#82555b');water.addColorStop(.32,'#945155');
    water.addColorStop(.68,'#a53d3a');water.addColorStop(1,'#bb5842');
    g.fillStyle=water;g.fillRect(0,0,canvas.width,canvas.height);
    const shimmer=['rgba(255,199,148,.32)','rgba(99,37,53,.37)','rgba(225,126,90,.50)','rgba(110,58,74,.30)'];
    for(let j=0;j<28;j++){
      const z=-13+j*.40;
      const current=Array.from({length:55},(_,i)=>[i*.78-21,z+.18*Math.sin(i*.41+j*.16)+.08*Math.cos(i*1.2+j*.7)]);
      path(j%2?'rgba(105,51,58,.22)':'rgba(235,156,106,.18)',2.3+rng()*3,current);
    }
    for(let i=0;i<1550;i++){
      const x=rng()*42-21,z=-15+rng()*13.8,w=.055+Math.pow(rng(),2)*1.3;
      path(shimmer[i%4],.55+rng()*1.7,[[x,z],[x+w*.44,z-.055],[x+w,z-.042]]);
    }
    for(let i=0;i<220;i++){
      const z=-13.5+rng()*11.5,x=-5+.19*(z+6)+(rng()-.5)*(1.15+.58*Math.abs(z+2.5));
      path('rgba(255,203,134,.52)',.8+rng()*1.5,[[x,z],[x+.07+rng()*.42,z+.01]]);
    }
    g.restore();
    for(let i=0;i<230;i++){
      const x=-16+rng()*32, z=shore(x)+.08+rng()*.45;
      path(i%3?'#b58a60':'#e5bd89',.65+rng(),[[x,z],[x+.05+rng()*.2,z+.025]]);
    }
    // 먼 강 건너편의 모래톱
    path('#d2ae82',16,Array.from({length:81},(_,i)=>[-20+i*.5,-12.7+.45*Math.sin(i*.18)]));
    const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;
    return texture;
  }

  function riverboat(h,b,x,z,scale) {
    const {point,tri,rod,box}=h;
    const p=(dx,y,dz)=>point(x+dx*scale,y*scale,z+dz*scale);
    // 얕은 목선의 높은 선수·선미와 네모 돛. 안쪽 갑판을 비워 두어 실루엣이 읽힌다.
    const hull=[[-1.64,.47,.025],[-1.25,.33,.23],[-.65,.27,.43],[.62,.27,.43],[1.21,.35,.24],[1.58,.56,.025]];
    for(let i=1;i<hull.length;i++){
      const [xa,ya,wa]=hull[i-1],[xb,yb,wb]=hull[i];
      for(const sign of [-1,1]){
        const a=p(xa,ya,sign*wa),e=p(xb,yb,sign*wb),c=p(xa,.045,sign*wa*.44),d=p(xb,.045,sign*wb*.44);
        tri(b,i%2?'#744837':'#835238',a,c,e);tri(b,'#704634',e,c,d);
        rod(b,'#e1b577',a,e,.040*scale);
      }
      tri(b,'#a57a54',p(xa,ya,wa),p(xb,yb,wb),p(xa,ya,-wa));
      tri(b,'#aa8058',p(xa,ya,-wa),p(xb,yb,wb),p(xb,yb,-wb));
    }
    rod(b,'#72523f',p(.02,.3,0),p(.07,2.63,0),.053*scale);
    rod(b,'#74513d',p(-.92,2.41,0),p(1.06,2.23,0),.040*scale);
    const cloth=(u,v)=>p(-.91+1.93*u+.12*v,2.38-u*.17-1.46*v+.14*Math.sin(u*Math.PI)*v,
      .028+.30*Math.sin(u*Math.PI)*Math.sin(v*Math.PI));
    const stripe=['#ead6aa','#f5e5bb','#e0c99f','#f0dbb2'];
    for(let i=0;i<8;i++)for(let j=0;j<5;j++){
      const a=cloth(i/8,j/5),c=cloth((i+1)/8,j/5),d=cloth(i/8,(j+1)/5),e=cloth((i+1)/8,(j+1)/5);
      const col=j===4?'#b57554':stripe[i%4];
      tri(b,col,a,c,d);tri(b,col,c,e,d);
    }
    for(const x0 of [-1.39,1.36])rod(b,'#886347',p(.07,2.58,0),p(x0,.39,.07),.013*scale);
    box(b,'#83573b',x,.38*scale,z,.37*scale,.2*scale,.39*scale);
  }

  function digSite(h,b){
    const {kit,point,add,tri,orb,pot}=h,rng=kit.rng(91);
    const {x,z,rx,rz}=target;
    // A discontinuous raised spoil heap surrounds a dry hollow. The low lip faces the player.
    const rings=[];
    for(let i=0;i<24;i++){
      const a=i*tau/24,dx=Math.cos(a),dz=Math.sin(a),w=1+.08*Math.sin(3*a)+rng()*.11;
      const mound=(1-dz)*.12+.08+rng()*.16;
      rings.push([point(x+dx*rx*1.32*w,.014,z+dz*rz*1.34*w),
        point(x+dx*rx*w,mound,z+dz*rz*w),point(x+dx*rx*.57,.029,z+dz*rz*.55)]);
    }
    for(let i=0;i<rings.length;i++){
      const [a,c,d]=rings[i],[e,f,j]=rings[(i+1)%rings.length];
      const outside=['#bf9059','#c79e6c','#b58a5c','#d0a36c'][i%4];
      tri(b,outside,a,c,e);tri(b,outside,c,f,e);
      const inside=['#8a5e41','#936744','#75523d','#80563d'][i%4];
      tri(b,inside,c,d,f);tri(b,inside,d,j,f);
      tri(b,'#70523f',d,point(x,.025,z),j);
    }
    for(let i=0;i<20;i++){
      const a=2.9+rng()*3.25;
      const xx=x+Math.cos(a)*(1.3+rng()*.36),zz=z+Math.sin(a)*(.84+rng()*.21);
      const size=.07+rng()*.16;
      orb(b,i%3?'#ad7e50':'#c19161',xx,.046,zz,size,size*.67,size*.72);
    }
    for(const [xx,zz,s] of [[2.67,-1.47,.89],[6.10,-1.18,1.1],[5.91,-.76,.63]])pot(b,xx,zz,s,'#b97548');
    const basket=new h.T.CylinderGeometry(.36,.23,.30,13,1,true);
    add(b,basket,'#b28d54',5.65,.18,-.55,1,1,.83);basket.dispose();
    for(const y of [.09,.17,.28]){
      const hoop=new h.T.TorusGeometry(.239+y*.37,.018,5,16);
      add(b,hoop,'#d6b474',5.65,y,-.55,1,.83,1,Math.PI/2);hoop.dispose();
    }
  }

  function build(h) {
    const {T,kit,point,box,orb,tri,rod,pot,adobe,palm,person,canopy}=h;
    const b=new kit.Builder(),rnd=kit.rng(725);
    riverboat(h,b,-4.18,-6.25,1.14);riverboat(h,b,5.8,-10.6,.60);
    // The far bank is a continuous shelf of silt. Flat-topped sandstone escarpments lie beyond it.
    const ridge=Array.from({length:31},(_,i)=>{
      const x=-30+i*2,edge=-12.15+Math.cos(x*.22)*.39;
      return [point(x,.04,edge),point(x,.16,edge-.51),point(x,.25,edge-1.2),point(x,.29,-22)];
    });
    for(let i=1;i<ridge.length;i++){
      const a=ridge[i-1],e=ridge[i];
      for(let k=0;k<3;k++){
        const tones=['#ba926d','#ceaf7e','#a39f70'];
        tri(b,tones[k],a[k],e[k+1],a[k+1]);tri(b,tones[k],a[k],e[k],e[k+1]);
      }
    }
    for(let layer=0;layer<2;layer++){
      const z=-18-layer*4, basins=[];
      for(let i=0;i<=35;i++){
        const x=i*1.9-32, summit=.68+layer*.8+Math.pow(Math.max(0,Math.cos(x*(.32-layer*.09)+layer*1.7)),.44)*(1.44+layer*.65);
        basins.push([point(x,.16,z+1.5+rnd()*.64),point(x,summit*.68,z-.39+rnd()*.32),point(x,summit,z-1.05)]);
      }
      for(let i=1;i<basins.length;i++){
        const [a,c,d]=basins[i-1],[e,f,j]=basins[i];
        const foot=layer?'#c2a596':['#c49e7f','#cfab88','#c29d81'][i%3];
        const ledge=layer?'#d3b9a5':['#ddbb96','#d1b191','#dbbc9a'][i%3];
        tri(b,foot,a,e,c);tri(b,foot,e,f,c);tri(b,ledge,c,f,d);tri(b,ledge,f,j,d);
      }
    }
    // A low apron behind the finite detailed floor keeps tall phones inside the landscape.
    box(b,'#c79769',0,-.20,18,100,.28,14);
    for(const [x,z,w,d,hgt,seed] of [[-8.4,4.75,2.8,2,2.05,5],[-10.5,1.3,2.5,2.1,2.65,12],
      [10.6,1.5,2.7,2.3,1.85,4],[9.2,5.65,2.10,1.8,1.5,6],[-11,-13.2,1.2,.95,.84,33]])
      adobe(b,x,z,w,d,hgt,seed);
    for(const [x,z,height,seed] of [[-7.7,-1.92,3.9,5],[7.73,-2.15,3.4,7],
      [11.2,-11.9,2.4,6],[-2,-13.4,2.2,9],[-12.5,-13,2.75,12],[8.2,6.7,3.9,3]])
      palm(b,x,z,height,seed);
    for(let i=0;i<28;i++){
      const x=-18+i*1.33,z=-13.08+rnd()*.29;
      const tint=i%2?'#6e8258':'#8b9366';
      for(let j=0;j<6;j++){
        const xx=x+rnd()*.69,ht=.27+rnd()*.45;
        tri(b,tint,point(xx,.13,z),point(xx+.21,.22,z-.05),point(xx+.12,ht+.20,z-.03));
      }
    }
    // Keep the middle of the frame clear so the group can see both landmarks from the fork.
    canopy(b,-8,2.55,2.25,1.4);
    for(const [x,z,s] of jars){
      pot(b,x,z,s,s>.95?'#b86a3f':'#c98d59');
    }
    person(b,-.73,-1.85,-.1,false);
    // The stairs at the potter face the river; the corner stones and jars frame their approach.
    for(let i=0;i<4;i++){
      const z=-1.72-i*.27;
      box(b,i%2?'#bc9e79':'#d9b990',-.01,.037+i*.027,z,.94,.071+i*.054,.28);
      box(b,'#e7cc9f',-.01,.079+i*.054,z+.105,.96,.03,.08);
    }
    for(const side of [-1,1])box(b,'#b29470',side*.55,.18,-2.42,.16,.36,.96);
    digSite(h,b);
    // Twisted flax and a small travel pouch on a mat mark the southern byway.
    box(b,'#9f7660',-5.36,.03,2.83,1.44,.05,.69,0,.08);
    for(let i=0;i<7;i++)box(b,i%2?'#a88560':'#d2b688',-5.94+i*.193,.063,2.83,.046,.018,.63);
    orb(b,'#9f6040',-5.36,.25,2.8,.31,.26,.22);
    box(b,'#675448',-5.36,.37,2.91,.42,.057,.13,0,.07);
    const coil=new T.TorusGeometry(.21,.041,6,18);
    for(let i=0;i<3;i++)h.add(b,coil,i%2?'#a88547':'#ddbd75',-4.95,.10+i*.059,2.87,1.15,.78,1,Math.PI/2);
    const cord=[[-4.85,2.82],[-4.70,2.87],[-4.69,3.01],[-4.55,3.07],[-4.46,3.01]];
    for(let i=1;i<cord.length;i++)rod(b,'#c99f5a',point(cord[i-1][0],.086,cord[i-1][1]),point(cord[i][0],.086,cord[i][1]),.026);
    // Flat stone lip above the second side path.
    for(let j=0;j<3;j++)box(b,j%2?'#caad81':'#ddbf91',6.59+j*.27,.065+j*.017,2.69,.33,.13+j*.034,.92);
    for(let i=0;i<11;i++){
      const x=-10+i*2.1, z=shore(x)-.12;
      if(Math.abs(x+3.8)<1.65 || Math.abs(x)<1.2 || Math.abs(x-4.3)<1.55) continue;
      for(let j=0;j<8;j++){
        const xx=x+(rnd()-.5)*.7, zz=z+(rnd()-.5)*.34, ht=.44+rnd()*.58;
        const stem=point(xx+.10,ht,zz);
        rod(b,'#939258',point(xx,.035,zz),stem,.019);
        rod(b,'#845e3e',point(xx+.082,ht*.81,zz),stem,.035);
        tri(b,j%2?'#839553':'#6d8352',point(xx-.032,.04,zz),point(xx+.115,.26,zz+.02),point(xx+.21,ht*.7,zz+.04));
      }
    }
    // Low pottery drying racks and reeds on the village side give the foreground a second scale.
    for(const [x,z] of [[-3.65,6.5],[5.5,6.1]]){
      for(const side of [-1,1])for(const end of [-1,1])
        rod(b,'#83644c',point(x+side*.95,.03,z+end*.29),point(x+side*.95,.38,z+end*.29),.061);
      for(let j=0;j<9;j++)box(b,j%2?'#ba925d':'#c19b66',x-.94+j*.235,.39,z,.18,.05,.72);
      for(const [dx,dz,s] of [[-.80,.78,.85],[-.38,1.04,.69],[-1.11,-.69,.93],[.98,.81,.57]])
        pot(b,x+dx,z+dz,s,'#b77752');
      // Nesting low bowls are made at shelf height; their open mouths are visible from above.
      for(const dx of [-.62,0,.62]){
        const bowl=new T.LatheGeometry([new T.Vector2(.11,0),new T.Vector2(.21,.09),new T.Vector2(.245,.18),
          new T.Vector2(.21,.18),new T.Vector2(.13,.06)],12);
        h.add(b,bowl,'#bb875c',x+dx,.42,z,1,1,1);bowl.dispose();
      }
    }
    for(let i=0;i<130;i++){
      const x=-12+rnd()*24,z=2.75+rnd()*10.6;
      if(Math.abs(x+1.4)<1.0 || z<3.8 && Math.abs(x)<7.1)continue;
      const tall=.10+rnd()*.23;
      if(i%5===0){orb(b,'#b3946e',x,.041,z,.18,.081,.11);continue;}
      for(let j=0;j<5;j++){
        const angle=tau*(rnd()+j/5),tx=x+Math.cos(angle)*tall,tz=z+Math.sin(angle)*tall;
        tri(b,j%2?'#a49660':'#a09a67',point(x-.025,.012,z),point(x+.037,.014,z+.023),point(tx,tall*.68,tz));
      }
    }
    // Pale, still fish lying at the surface can be seen from the water stop.
    for (const [x,z,s] of fish){
      orb(b,'#c8bd9d',x,.076,z,.23*s,.065*s,.091*s);
      tri(b,'#a89b81',point(x-.17*s,.082,z),point(x-.38*s,.07,z-.12*s),point(x-.35*s,.12,z+.08*s));
      orb(b,'#615e54',x+.15*s,.127,z+.038*s,.018,.012,.016);
    }
    return b.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  }

  // Each person has a single moving upper-body mesh; the knees stay planted on the riverbank.
  function digger(scene,h,x,z,heading,dress,wrap,phase,material) {
    const {T,kit,box,orb,rod,point}=h;
    const legs=new kit.Builder(),upper=new kit.Builder();
    const skin='#a56e4c';
    for(const side of [-1,1]){
      const knee=point(side*.17,.20,.20);
      rod(legs,dress,point(side*.12,.53,-.025),knee,.12);
      rod(legs,'#a76e4b',knee,point(side*.18,.105,-.21),.082);
      orb(legs,'#98664a',side*.18,.091,-.27,.087,.068,.14);
    }
    const hips=legs.mesh(material);
    hips.position.set(x,0,z);hips.rotation.y=heading;hips.castShadow=false;scene.add(hips);
    orb(upper,dress,0,.20,0,.24,.34,.175);
    box(upper,'#cfab79',0,.02,.012,.40,.087,.29);
    orb(upper,skin,0,.66,.013,.16,.198,.151);
    orb(upper,wrap,0,.767,-.012,.17,.125,.157);
    box(upper,wrap,-.135,.62,-.063,.071,.21,.096,0,.06,-.10);
    for(const side of [-1,1]){
      orb(upper,'#503d34',side*.063,.666,.15,.019,.015,.014);
      const elbow=point(side*.24,.29,.18), hand=point(side*.067,.17,.36+side*.06);
      rod(upper,skin,point(side*.176,.38,.04),elbow,.069);
      rod(upper,skin,elbow,hand,.055);orb(upper,skin,hand.x,hand.y,hand.z,.061,.052,.058);
    }
    rod(upper,'#795239',point(0,.32,.18),point(0,-.15,.65),.037);
    rod(upper,'#9c794e',point(0,-.15,.65),point(0,-.31,.62),.050);
    const body=upper.mesh(material);
    const hinge=new T.Group();hinge.position.set(x,.53,z);hinge.rotation.y=heading;
    body.castShadow=false;hinge.add(body);scene.add(hinge);
    return t=>{body.rotation.x=.45+.38*Math.sin(t*1.62+phase);};
  }

  function animate(scene,h) {
    const {T,kit}=h;
    const material=new T.MeshLambertMaterial({vertexColors:true});
    const motions=[
      digger(scene,h,3.49,-1.78,.96,'#817f73','#d4b993',.1,material),
      digger(scene,h,5.65,-1.72,-.99,'#9b644b','#e0c598',2.8,material)
    ];
    const glints=new kit.Builder(),rnd=kit.rng(28);
    for(let i=0;i<115;i++){
      const x=-14+rnd()*28,z=-11+rnd()*7.6;
      if(z>shore(x)-.42)continue;
      const len=.13+rnd()*.64, a=h.point(x,.041,z),c=h.point(x+len,.041,z-.06);
      h.tri(glints,i%3?'#d1785c':'#edb67d',a,c,h.point(x+len*.41,.043,z+.013+rnd()*.04));
    }
    const ripples=glints.mesh(material);ripples.castShadow=false;scene.add(ripples);
    return {setSize(){},update(t){
      ripples.position.x=.085*Math.sin(t*.88);ripples.position.z=.035*Math.cos(t*.55);
      for(const motion of motions)motion(t);
    }};
  }
  window.RiverScenery={build,terrain,animate,places,goalSpots,start,allows,shadows,target,patrolOrigin,shore,waterside,fishSchools,fishNear,fishTargets,landmarks};
})();
