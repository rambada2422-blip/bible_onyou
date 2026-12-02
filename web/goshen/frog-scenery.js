/* 출 8장의 운하와 빵 굽는 마당. 여행자가 도착하기 전부터 집 안의 반죽 그릇에 개구리가 있다. */
(function () {
  'use strict';
  const tau=Math.PI*2;
  const start={x:0,z:1.8};
  const patrolOrigin={x:5.75,z:2.95};
  const target={x:4.2,y:.88,z:-.9,rx:1.11,rz:.75};
  const places=[
    {id:'canal',x:-4,z:.5,range:1.55}, {id:'bowl',x:4,z:.5,range:1.55},
    {id:'baker',x:0,z:-1.3,range:1.30}, {id:'shoes',x:-5,z:2.7,range:1.12},
    {id:'plank',x:6.5,z:2.6,range:1.22}
  ];
  const shadows=[[-.48,-1.99,.8,.54],[4.2,-.9,2.35,1.47],[4.88,-3.37,2.58,1.91],
    [2.56,-1.60,1.07,.66],[6.28,-1.92,1.1,.65],[-5.12,2.78,1.12,.54]];
  const bank=x=>-.74-8.5/(1+Math.exp(-.68*(x+.45)))+.18*Math.sin(x*1.19);
  const farBank=x=>bank(x)-3.55-.24*Math.cos(x*.53);

  function allows(x,z) {
    if(z<bank(x)+.18 || (x>1.7 && z< -2.45))return false;
    if(Math.hypot((x-target.x)/1.16,(z-target.z)/.83)<1)return false;
    return !(x>7.25 && z>2.30 || x<-6.5 && z>2.40);
  }

  function terrain() {
    const T=window.THREE,rnd=window.BO3D._modelKit.rng(807);
    const c=document.createElement('canvas');c.width=1280;c.height=960;
    const g=c.getContext('2d'),px=x=>c.width*(x+20)/40,pz=z=>c.height*(z+15)/30;
    function stroke(color,width,points) {
      g.beginPath();g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';
      points.forEach(([x,z],i)=>i?g.lineTo(px(x),pz(z)):g.moveTo(px(x),pz(z)));g.stroke();
    }
    function fill(points,color) {
      g.beginPath();points.forEach(([x,z],i)=>i?g.lineTo(px(x),pz(z)):g.moveTo(px(x),pz(z)));
      g.closePath();g.fillStyle=color;g.fill();
    }
    const sand=g.createLinearGradient(0,0,c.width*.7,c.height);sand.addColorStop(0,'#9ea27f');
    sand.addColorStop(.40,'#cfb28b');sand.addColorStop(.72,'#d6a67b');sand.addColorStop(1,'#bf8e6b');
    g.fillStyle=sand;g.fillRect(0,0,c.width,c.height);
    const near=[],far=[];for(let x=-20;x<=20;x+=.2){near.push([x,bank(x)]);far.push([x,farBank(x)]);}
    const water=near.concat(far.slice().reverse());
    fill(far.concat([[20,-15],[-20,-15]]),'#9d9f70');
    fill(water,'#337e7b');stroke('#a2ac86',14,far);stroke('#8c7354',22,near);
    g.save();g.beginPath();
    water.forEach(([x,z],i)=>i?g.lineTo(px(x),pz(z)):g.moveTo(px(x),pz(z)));g.closePath();g.clip();
    for(let i=0;i<22;i++){
      const t=i/21; const row=near.map(([x,z])=>[x,z*(1-t)+farBank(x)*t+.08*Math.sin(x*1.81+i*.5)]);
      stroke(i<3?'#699d84':i>15?'#49918a':i%3?'#337f80':'#398687',5+rnd()*4,row);
    }
    for(let i=0;i<1900;i++) {
      const x=-20+40*rnd(),z=bank(x)-(bank(x)-farBank(x))*rnd(),len=.06+rnd()*.51;
      stroke(i%4===0?'rgba(221,231,179,.46)':'rgba(20,91,98,.35)',.65+rnd()*1.5,[[x,z],[x+len*.6,z-.024],[x+len,z+.007]]);
    }
    g.restore();
    for(const [width,path] of [
      [1.45,[[-11,.6],[-6.6,.3],[-4.0,.5],[-2.2,.52],[.2,.2],[2.2,.34],[4.05,.50],[7.3,.69],[10,2.1]]],
      [.68,[[-6.1,.55],[-5.9,2],[-5,2.7],[-3.57,2.97],[-2,1.75],[-1,.5]]],
      [.72,[[3.25,.55],[4.8,1.99],[6.5,2.6],[7.5,2.37],[7.4,.65]]],
      [1.10,[[-.1,18],[-1.3,12],[-.8,7.2],[-1.02,4.7],[0,1.8],[.18,.19],[0,-1.48]]]
    ]) {
      stroke('#b29171',width*33,path);stroke('#e5c898',width*29,path);
    }
    // Dust, heel prints and pebbles soften the forks, with damp sand on the path towards the towpath.
    for(let i=0;i<95;i++){
      const x=-17+rnd()*34,z=.85+rnd()*14,rad=14+rnd()*39;
      const shade=g.createRadialGradient(px(x),pz(z),0,px(x),pz(z),rad);
      shade.addColorStop(0,i%2?'rgba(146,96,66,.23)':'rgba(255,225,169,.22)');
      shade.addColorStop(1,'rgba(205,164,124,0)');
      g.fillStyle=shade;g.fillRect(px(x)-rad,pz(z)-rad,rad*2,rad*2);
    }
    for(let i=0;i<58;i++){
      const x=-8+i*.25,z=.36+Math.sin(i*.19)*.17+(i%2)*.145;
      g.beginPath();g.fillStyle=i<19?'rgba(116,106,79,.38)':'rgba(138,100,67,.26)';
      g.ellipse(px(x),pz(z),2.6,1.35,i%2?.20:-.14,0,tau);g.fill();
    }
    // The warm tiled floor crosses the threshold at the bakery; flour accumulates along its edges.
    const tileArea=[[1.38,-4.52],[8.02,-4.42],[7.61,-.23],[6.35,.40],[2.15,.33],[1.44,-.38]];
    fill(tileArea,'#b67e5a');g.save();g.clip();
    for(let row=0;row<10;row++)for(let col=0;col<12;col++){
      const x=.84+col*.71+(row%2)*.355,z=-4.65+row*.58;
      g.fillStyle=['#d19f76','#d3a782','#c5916c','#ce9a72','#d6aa85'][Math.floor(rnd()*5)];
      g.fillRect(px(x),pz(z),.69*32,.55*32);
    }
    g.restore();
    for(let i=0;i<130;i++){
      const a=rnd()*tau,d=.28+1.63*rnd();
      g.fillStyle='rgba(251,225,174,.40)';g.beginPath();
      g.ellipse(px(target.x+d*Math.cos(a)),pz(target.z+d*.61*Math.sin(a)),rnd()*4+.5,rnd()*2+.6,0,0,tau);g.fill();
    }
    for(let j=0;j<4700;j++){
      const x=-19+38*rnd(),z=-14+28*rnd();if(z<bank(x) && z>farBank(x))continue;
      g.fillStyle=j%3?'rgba(255,223,179,.22)':'rgba(120,80,50,.17)';
      g.fillRect(px(x),pz(z),.8+rnd()*2.2,.5+rnd()*1.15);
    }
    const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;return tex;
  }

  function lathe(h,b,color,x,y,z,profile,sx,sz) {
    const geo=new h.T.LatheGeometry(profile.map(([r,height])=>new h.T.Vector2(r,height)),24);
    h.add(b,geo,color,x,y,z,sx,1,sz);geo.dispose();
  }

  function bread(h,b,x,y,z,s) {
    h.orb(b,'#99603b',x,y+.032*s,z,.30*s,.100*s,.21*s);
    h.orb(b,'#dfa460',x,y+.065*s,z,.29*s,.105*s,.204*s);
    for(let i=-1;i<=1;i++){
      const dx=i*.105*s,dy=.164*s-Math.abs(i)*.014*s;
      h.rod(b,'#f4c891',h.point(x+dx-.025*s,y+dy,z+.058*s),h.point(x+dx+.043*s,y+dy,z-.037*s),.016*s);
    }
  }

  function hearth(h,b,x,z) {
    const {box,point,rod,tri}=h;
    box(b,'#9b6650',x,.27,z,2.30,.54,1.92);
    box(b,'#c4916e',x,.56,z,2.35,.13,1.96);
    lathe(h,b,'#c4815d',x,.61,z,[[1.1,0],[1.03,.47],[.88,.82],[.61,1.08],[.30,1.22],[.08,1.26]],1,.88);
    lathe(h,b,'#ddb18a',x,.61,z,[[1.115,0],[1.064,.22],[1.018,.35]],1,.88);
    const front=z+1.0,half=.49,spring=.54,opening='#48332c';
    box(b,opening,x,.36,front,half*2,.36,.064);
    for(let i=0;i<13;i++){
      const a=Math.PI*i/13,d=Math.PI*(i+1)/13;
      const p=(r,theta,dz)=>point(x+r*Math.cos(theta),spring+r*Math.sin(theta),front+dz);
      tri(b,opening,point(x,spring,front+.045),p(half,a,.045),p(half,d,.045));
      const brick=i%3===0?'#c79167':'#dba77c';
      const u=p(half+.017,a,.075),v=p(half+.017,d,.075),w=p(half+.205,a+.015,.068),q=p(half+.205,d-.014,.068);
      tri(b,brick,u,v,w);tri(b,brick,v,q,w);
    }
    for(const side of [-1,1])box(b,'#cc936a',x+side*.60,.35,front+.04,.195,.40,.115);
    box(b,'#c49a78',x,.17,front+.19,1.42,.105,.46);
    for(let i=0;i<5;i++)rod(b,i%2?'#603b2a':'#a5613d',point(x-.35+.17*i,.24,front+.13),point(x-.30+.17*i,.25,front-.07),.037);
  }

  function kneadingBowl(h,b) {
    const {x,z}=target;
    h.box(b,'#945e43',x,.13,z,1.69,.26,1.06);
    h.box(b,'#b68158',x,.29,z,1.78,.095,1.13);
    const band=(clr,profile)=>lathe(h,b,clr,x,.32,z,profile,1.17,.80);
    band('#a65940',[[.45,0],[.65,.05],[.83,.21],[.98,.40],[1,.53]]);
    band('#d9925c',[[.81,.194],[.88,.26]]);
    band('#b46646',[[1,.53],[1,.56],[.92,.56],[.92,.48],[.72,.33],[.44,.23],[.01,.23]]);
    band('#e4ad7f',[[.978,.495],[1.022,.51],[1.029,.545],[1.002,.573],[.925,.573],[.908,.55]]);
    for(const side of [-1,1])h.orb(b,'#bf7953',x+side*1.16,.78,z,.16,.07,.19);
    h.orb(b,'#e4bc7a',x-.26,.645,z-.045,.53,.128,.35);
    h.orb(b,'#f3d494',x-.30,.70,z-.10,.37,.095,.24);
    for(const side of [-1,1])h.rod(b,'#d7a569',h.point(x-.29+side*.08,.787,z-.15),h.point(x-.33+side*.08,.782,z-.06),.015);
    // A paddle rests on the back rim; the centre stays open for the observer's camera.
    h.rod(b,'#8a5b3c',h.point(x+.38,.755,z-.28),h.point(x+1.09,1.02,z-.71),.045);
    h.orb(b,'#a77b4f',x+.38,.751,z-.27,.14,.042,.105);
  }

  function reeds(h,b,x,z,seed) {
    const rnd=h.kit.rng(seed),p=h.point;
    for(let i=0;i<8;i++){
      const dx=x+(rnd()-.5)*.75,dz=z+(rnd()-.5)*.43,height=.38+rnd()*.48;
      h.rod(b,'#788a51',p(dx,0,dz),p(dx+.07,height,dz-.08),.016);
      h.rod(b,'#8b613e',p(dx+.055,height*.77,dz-.063),p(dx+.07,height,dz-.08),.030);
      h.tri(b,i%2?'#a1ae61':'#769455',p(dx-.028,.03,dz),p(dx+.08,.24,dz+.025),p(dx+.24,height*.73,dz+.07));
    }
  }

  function build(h) {
    const {T,kit,box,orb,rod,point,palm,adobe,tri,pot}=h;
    const b=new kit.Builder(),rnd=kit.rng(817);
    for(let x=-18;x<16;x+=.84){
      const z=bank(x);
      box(b,rnd()>.5?'#bc9c77':'#cfaf82',x,.06,z+.026,.82,.13,.38,0,-Math.atan((bank(x+.40)-bank(x-.40))/.80));
      if(x<-5.0 || x>-.95){
        if(rnd()<.5)reeds(h,b,x,z-.26,Math.floor((x+21)*176));
      }
    }
    for(let i=0;i<28;i++){
      const x=-17+i*1.25,z=farBank(x)-.21;
      if(i%4===1)reeds(h,b,x,z,i*51);
      for(let j=0;j<7;j++){
        const xx=x+(rnd()-.5)*.86,tall=.22+rnd()*.34;
        tri(b,i%2?'#648259':'#93a567',point(xx,.025,z),point(xx+.07,.035,z+.05),point(xx+.13,tall,z-.12));
      }
    }
    const village=[[-10,-7.9,3,2,1.85],[-6.2,-9.2,3.8,2.3,2.55],[-3.95,-7.6,1.5,1.5,1.40],
      [1.5,-11.8,3.6,2.5,2.35],[5.3,-14.4,3,2.6,2.60],[9.5,-13.3,2.8,2.4,1.92],[10.5,-3.7,3.1,2.6,2.25],[-9,4.8,2.6,1.9,1.82]];
    village.forEach(([x,z,w,d,height],i)=>{
      const inland=i>5?z:Math.min(z,farBank(x+w/2)-d/2-.7,farBank(x-w/2)-d/2-.7);
      adobe(b,x,inland,w,d,height,i+83);
      if(i%2===1){
        box(b,'#547e75',x,height*.61,inland+d/2+.024,w,.11,.034);
        for(const offset of [-.34,0,.34])pot(b,x+offset*w,inland-d*.45,.50,'#a26747');
        h.canopy(b,x-w*.16,inland+d*.5+.73,w*.64,.73);
      }
    });
    // Receding rows of irrigated barley, with a little reed skiff moored under the palms.
    for(let row=0;row<7;row++){
      const x0=-8.2+row*.48,z0=farBank(x0)-1.23;
      box(b,row%2?'#888e59':'#96a369',x0,.025,z0,.39,.045,1.65);
      for(let stalk=0;stalk<9;stalk++){
        const z=z0-.72+.17*stalk,xx=x0+(rnd()-.5)*.30,ht=.23+.19*rnd();
        tri(b,'#bda45a',point(xx-.029,.02,z),point(xx+.047,.05,z+.017),point(xx+.088,ht,z+.02));
        tri(b,'#91a159',point(xx-.025,.02,z),point(xx+.042,.05,z+.034),point(xx-.056,ht*.62,z+.105));
      }
    }
    const boatX=-6.52,boatZ=farBank(boatX)+.71;
    const hull=Array.from({length:9},(_,i)=>{
      const u=(i-4)/4,w=.38*(1-u*u)+.019,lip=.20+.22*Math.pow(Math.abs(u),2);
      return [point(boatX+u*1.45,lip,boatZ-w),point(boatX+u*1.45,.072,boatZ),point(boatX+u*1.45,lip,boatZ+w)];
    });
    for(let i=1;i<hull.length;i++){
      const a=hull[i-1],d=hull[i];
      for(const edge of [0,2]){
        tri(b,'#976941',a[edge],a[1],d[1]);tri(b,'#b78351',a[edge],d[1],d[edge]);rod(b,'#cf9b5a',a[edge],d[edge],.035);
      }
    }
    for(const off of [-.56,.1,.64])box(b,'#c69862',boatX+off,.189,boatZ,.12,.061,.49);
    rod(b,'#826247',point(boatX+1.44,.42,boatZ),point(boatX+1.75,.26,boatZ-.68),.020);
    rod(b,'#916f4c',point(boatX+1.75,0,boatZ-.68),point(boatX+1.75,.36,boatZ-.68),.05);
    for(const [x,z,height,seed] of [[-8.1,-6.0,3.8,7],[-1.48,-9.9,4.5,19],[8.7,-11.8,4.8,48],[8.05,-4.25,3.8,24],[-8.4,.2,3.45,23]])
      palm(b,x,z,height,seed);
    // The open courtyard has a rear wall and a return on the east. The child's sight line stays clear.
    box(b,'#c29472',4.58,.93,-4.72,6.50,1.86,.37);
    box(b,'#e0b68c',4.58,1.88,-4.72,6.63,.13,.45);
    box(b,'#b78968',7.85,.87,-3.08,.33,1.74,3.46);
    for(let i=0;i<13;i++){
      const x=1.56+i*.49;
      box(b,'#a37f62',x,.33,-4.515,.46,.055,.025);
      box(b,'#647f75',x,1.56,-4.515,.48,.105,.025);
      tri(b,'#dfb884',point(x-.19,1.62,-4.493),point(x+.18,1.62,-4.493),point(x,1.48,-4.491));
    }
    for(let i=0;i<7;i++)box(b,'#e2be93',7.85,1.78,-4.7+.5*i,.39,.10,.48);
    hearth(h,b,4.87,-3.37);
    // A low shelf of loaves and nested grain jars along the wall.
    box(b,'#84593e',2.45,.60,-3.15,1.63,.11,.77);
    for(const side of [-1,1])box(b,'#986a4a',2.45+side*.63,.28,-3.15,.18,.56,.55);
    for(let i=0;i<5;i++)bread(h,b,1.94+(i%3)*.45,.67,-3.30+Math.floor(i/3)*.33,.68);
    for(const [x,z,s] of [[6.48,-2.6,1.20],[7.00,-2.29,.82],[6.54,-1.89,.63],[2.57,-1.61,.83]])
      pot(b,x,z,s,'#ad694a');
    // The bread worker puts down a wooden paddle at the mouth of the oven.
    h.person(b,6.0,-3.66,-.64,false);
    rod(b,'#886241',point(6.34,1.00,-3.53),point(5.39,.37,-2.27),.033);
    orb(b,'#af8358',5.39,.36,-2.27,.18,.036,.21);
    kneadingBowl(h,b);
    h.person(b,-.55,-2.03,0,false);
    box(b,'#ae8058',.15,.57,-2.19,.85,.084,.40);
    box(b,'#836344',.15,.26,-2.19,.14,.52,.15);
    for(let i=0;i<3;i++)box(b,'#ecd4a0',-.13+i*.28,.62,-2.19,.04,.025,.23);
    // Reed sandals tied with crossover straps and a second, wet plank reserved for the travellers.
    for(const side of [-1,1]){
      const x=-5.17+side*.22,z=2.77+side*.08;
      orb(b,'#926f46',x,.08,z,.155,.05,.32);
      for(let k=-2;k<=2;k++)rod(b,'#dac186',point(x+k*.048,.12,z-.21),point(x+k*.042,.12,z+.25),.024);
      rod(b,'#997144',point(x-.12,.14,z+.13),point(x+.12,.20,z-.08),.024);
      rod(b,'#ae8958',point(x+.12,.14,z+.14),point(x-.115,.20,z-.09),.024);
    }
    for(let i=0;i<4;i++){
      const x=6.15+i*.20;
      box(b,'#69857c',x,.025,2.64,.26,.04,1.56,0,-.08);
      box(b,i%2?'#8c7157':'#a08664',x,.12,2.61,.185,.14,1.46,0,-.08);
      box(b,'#79918a',x+.04,.193,2.58,.033,.008,.74,0,-.08);
    }
    // Flour stone and spare loaves at the lower edge of the screen give the lane a foreground.
    for(const [x,z] of [[1.4,5.9],[5.94,5.35],[-6.8,3.8]]){
      box(b,'#a27d5c',x,.20,z,1.04,.4,.71);
      box(b,'#cfa77a',x,.435,z,1.12,.08,.78);
      for(let i=0;i<3;i++)bread(h,b,x+(i-1)*.29,.48,z+(i%2)*.15,.56);
      pot(b,x+.76,z-.18,.7,'#ba7652');
    }
    // A low courtyard wall and intervals of reed bundles frame the road without hiding the party.
    for(const [x,z,s] of [[-3.3,5.64,1],[3.67,7.46,.83],[-5.86,8.08,.73]]){
      const shade=['#b99b5c','#d4b66d','#af9459','#ceb17b'];
      box(b,'#ba9d70',x,.028,z,1.75*s,.04,.77*s,0,.09);
      for(let k=0;k<17;k++){
        const zz=z+(k%5)*.071*s-.13*s,y=.069+Math.floor(k/5)*.050*s;
        rod(b,shade[k%4],point(x-.86*s,y,zz),point(x+.72*s,y+.015,zz+.12*s),.039*s);
      }
      for(const off of [-.45,.28])box(b,'#847659',x+off*s,.16*s,z+.06*s,.071*s,.16*s,.46*s,0,.1);
      for(let j=0;j<5;j++){
        const xx=x-1.04*s+rnd()*.23,zz=z+(rnd()-.5)*.50;
        tri(b,'#a28d58',point(xx,.011,zz),point(xx+.12,.028,zz+.026),point(xx+.27,.099,zz-.02));
      }
    }
    for(let i=0;i<19;i++){
      const z=5.42+.46*i,x=8.24+.24*Math.sin(i*.37);box(b,'#bb8b68',x,.30,z,.80,.60,.58);
      box(b,'#d8b28a',x,.63,z,.82,.09,.55);if(i%5===2)pot(b,x-.72,z,.86,'#ae7855');
    }
    box(b,'#cea57f',0,-.14,19,75,.22,10);
    for(let x=-20;x<23;x+=1.35){
      const z=-15+rnd()*.62;orb(b,'#b8a089',x,-.37,z,1.78,1.12+rnd()*.89,1.2);
    }
    return b.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  }

  function frogModel(h,material) {
    const b=new h.kit.Builder(),{orb,rod,point,tri}=h,back='#63884b',belly='#b9b875';
    orb(b,back,0,.145,-.045,.205,.165,.255);
    orb(b,belly,0,.156,.153,.226,.099,.138);
    orb(b,'#799851',0,.204,.144,.227,.102,.151);
    for(const side of [-1,1]){
      const sx=v=>v*side;
      orb(b,'#78954c',sx(.21),.117,-.137,.132,.12,.172);
      rod(b,'#526e43',point(sx(.285),.103,-.05),point(sx(.224),.045,-.30),.048);
      rod(b,'#7d9955',point(sx(.225),.045,-.30),point(sx(.345),.034,-.31),.035);
      orb(b,'#78924f',sx(.156),.275,.177,.080,.089,.075);
      orb(b,'#d6b952',sx(.156),.304,.215,.058,.059,.046);
      orb(b,'#463f2b',sx(.160),.309,.250,.043,.022,.019);
      orb(b,'#eae4a9',sx(.146),.327,.249,.013,.013,.012);
      rod(b,'#779552',point(sx(.143),.17,.066),point(sx(.263),.094,.081),.047);
      rod(b,'#96a65d',point(sx(.261),.094,.081),point(sx(.255),.035,.198),.034);
      const wrist=point(sx(.256),.034,.195);
      for(let j=0;j<3;j++){
        const end=point(sx(.208+j*.053),.026,.272+(1-Math.abs(j-1))*.038);
        tri(b,'#b4ae6a',wrist,end,point(end.x+sx(.034),.028,end.z-.018));
      }
      for(let j=0;j<3;j++)orb(b,'#405d40',sx(.098+.025*(j%2)),.28-j*.012,-.046-j*.045,.033,.014,.029);
    }
    const mesh=b.mesh(material);mesh.castShadow=false;return mesh;
  }

  function animate(scene,h) {
    const {T}=h,material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    // All frogs share one mesh. Size, pose and hop phase vary from the canal shelf to the bakery.
    const frogs=[
      [-5.87,-1.38,.04,.85,.8],[-5.11,-.94,.18,.90,-.2],[-4.30,-1.45,.04,1.04,.5],[-3.69,-.84,.16,.85,1.0],
      [-4.67,-2.22,.02,.73,-.84],[-5.95,-2.62,.025,.65,.4],[-3.54,-2.58,.04,.83,1.18],[-6.42,-.56,.08,.79,-.48],
      [-2.94,-.27,0,.75,.63],[-2.16,-.79,0,.68,1.45],[-1.38,.29,.015,.79,1.72],
      [.78,-2.45,.015,.76,.029],[1.49,-1.23,.016,.78,1.02],[2.55,-.40,.025,.65,2.17],
      [3.10,-2.82,.014,.67,-.65],[3.42,-.25,.046,.67,-1.24],[5.84,-1.42,.015,.67,-.60],
      [4.54,-1.02,.677,1.00,.15],[3.93,-1.14,.745,.66,-.50],[4.02,-.55,.652,.52,.78]
    ];
    const source=frogModel(h,material);
    const crowd=new T.InstancedMesh(source.geometry,material,frogs.length);
    crowd.castShadow=false;crowd.frustumCulled=false;crowd.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(crowd);
    const rings=new h.kit.Builder();
    for(let i=0;i<7;i++){
      const [x,z]=frogs[i];if(z>bank(x))continue;
      const arc=new T.TorusGeometry(.28,.009,4,21,Math.PI*(1.30+(i%3)*.18));
      h.add(rings,arc,'#a4beb0',x,.033,z,1,.68,1,Math.PI/2);arc.dispose();
    }
    const wakes=rings.mesh(material);wakes.castShadow=false;scene.add(wakes);
    const pose=new T.Object3D();
    return {setSize(){},update(t){
      frogs.forEach(([x,z,y,s,heading],i)=>{
        const inside=i>=frogs.length-3;
        const phase=(t*(inside?.25:.42)+(i*.618))%1;
        const arc=Math.max(0,1-Math.pow((phase-.5)/(inside?.12:.21),2));
        const reach=inside?.064:.22;
        const sway=reach*Math.sin(phase*tau);
        pose.position.set(x+sway*Math.sin(heading),y+arc*(inside?.060:.27)*s,z+sway*Math.cos(heading));
        pose.rotation.set(arc*.14*Math.sign(.5-phase),heading+.09*Math.sin(phase*tau),0);
        pose.scale.set(s*(1-.05*arc),s*(1+.14*arc+.019*Math.sin(t*2.4+i)),s);
        pose.updateMatrix();crowd.setMatrixAt(i,pose.matrix);
      });
      crowd.instanceMatrix.needsUpdate=true;wakes.position.x=.022*Math.sin(t*.91);
    }};
  }
  window.FrogScenery={start,places,patrolOrigin,shadows,target,allows,terrain,build,animate};
})();
