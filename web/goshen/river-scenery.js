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
  // 창작 미술 연출. 출 7장의 붉은 강과 죽은 물고기는 그대로 둔다.
  const boats=[[-4.18,-6.94,1.14],[5.8,-10.6,.60]];
  // 시야가 낮은 탐험대 앞을 가리지 않게 가까운 나무는 길에서 떨어진 곳에만 둔다.
  const palms=[[-7.7,-1.92,3.9,5],[7.73,-2.15,3.4,7],[-4.82,10.7,3.26,11],[4.6,10.35,3.29,4]];
  const awnings=[[-4.99,7.91,'#ae4b29','#e69e40'],[5.62,8.19,'#1f5c62','#db7136']];
  const trays=[[-3.65,6.5],[5.5,6.1]];
  const potsByTray=[[-.80,.78,.85],[-.38,1.04,.69],[-1.11,-.69,.93],[.98,.81,.57]];
  const potsByPit=[[2.67,-1.47,.89],[6.10,-1.18,1.1],[5.91,-.76,.63]];
  const light={
    background:'#ebbf94',fog:['#f6cdaa',.013],bakedFloor:true,
    sky:[0xfff7f2,0xc6b9ca,.72],sun:[0xffcd99,.94,[-8.5,11.5,3.75]]
  };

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
    const scale=canvas.width/40;
    function oval(ink,x,z,w,d,tilt=0){
      g.beginPath();g.ellipse(px(x),pz(z),w*scale,d*scale,tilt,0,tau);
      g.fillStyle=ink;g.fill();
    }
    const sand=g.createLinearGradient(0,pz(-4),0,pz(10));
    sand.addColorStop(0,'#ae6f4e'); sand.addColorStop(.28,'#ceab84'); sand.addColorStop(1,'#bf894e');
    g.fillStyle=sand;g.fillRect(0,0,canvas.width,canvas.height);
    const channel=[];
    for (let x=-20;x<=20;x+=.125) channel.push([x,shore(x)]);
    const paths=[
      [[-15,.1],[-6.7,.45],[-4,.48],[-1.9,.27],[0,.48],[2.2,.7],[4,.52],[6.5,.42],[12,1.42]],
      [[-6.7,.45],[-6.35,1.8],[-5,2.7],[-3.65,2.8],[-2.7,1.5],[-1.9,.27]],
      [[3.13,.71],[4.9,1.88],[6.5,2.6],[7.3,1.8],[7.4,.56]],
      [[-.65,1.69],[-.08,.40],[0,-1.3]]
    ];
    paths.push([[-1.8,14],[-1.1,8.5],[-1.7,5.8],[-1.1,3.42],[.15,.50]]);
    // 밝은 모래가 번지는 길, 사람 발자국과 닳은 가장자리.
    g.save();g.filter='blur(4px)';
    paths.forEach((route,i)=>path(i?'#e5c595':'#eccda2',i?23:33,route));
    g.restore();
    const sandRng=window.BO3D._modelKit.rng(93);
    for(const route of paths){
      for(let i=1;i<route.length;i++){
        const [x,z]=route[i-1],dx=route[i][0]-x,dz=route[i][1]-z,theta=Math.atan2(dz,dx);
        const steps=Math.ceil(Math.hypot(dx,dz)/.4);
        for(let j=0;j<steps;j++){
          const side=(j%2?1:-1)*(.09+.05*sandRng());
          const u=x+dx*j/steps,v=z+dz*j/steps;
          if(sandRng()>.38){
            const xx=u-side*Math.sin(theta),zz=v+side*Math.cos(theta);
            oval('#96523242',xx,zz,.115,.048,theta);
            oval('#fff4cd73',xx-.018,zz+.04,.093,.025,theta);
          }
          for(let k=0;k<14;k++){
            const d=side*(2.6+3.6*sandRng());
            oval(k%2?'#fff3bb4f':'#a55b3030',u-d*Math.sin(theta)+sandRng()*.24,v+d*Math.cos(theta)+sandRng()*.22,.025+sandRng()*.084,.015+sandRng()*.04,theta);
          }
        }
      }
    }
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
    path('#d69865',31,channel);path('#8e5840',19,channel);path('#703b31',10,channel);
    g.save();g.beginPath();g.moveTo(0,0);g.lineTo(canvas.width,0);
    for(let i=channel.length-1;i>=0;i--)g.lineTo(px(channel[i][0]),pz(channel[i][1]));
    g.closePath();g.clip();
    const water=g.createLinearGradient(0,pz(-15),0,pz(-2));
    water.addColorStop(0,'#704053');water.addColorStop(.32,'#862d3e');
    water.addColorStop(.68,'#9d2830');water.addColorStop(1,'#cf5034');
    g.fillStyle=water;g.fillRect(0,0,canvas.width,canvas.height);
    // 붉은 물 위로 길게 떨어지는 아침빛, 물결에 끊기는 돛의 반영.
    const glow=g.createLinearGradient(px(-7),0,px(-3),0);
    for(const [t,ink] of [[0,'#ffb45600'],[.5,'#ffb45688'],[1,'#ffb45600']]) glow.addColorStop(t,ink);
    g.fillStyle=glow;g.fillRect(0,0,canvas.width,canvas.height);
    for(const [x,z,s] of boats){
      oval('#4e1b32b8',x+.06*s,z+.09*s,1.64*s,.51*s);
      oval('#471c39b8',x+.45*s,z-.16*s,1.34*s,.34*s);
      for(let i=0;i<56;i++){
        const u=(i/56)*2.36,v=z+u*s;
        const w=(u<.84?.06:u<1.13?.83:.95)*s;
        const shift=x+s*(.12*Math.sin(22*u)+.14*sandRng());
        path(u<.84?'#74283392':u<1.13?'#54334375':'#ffd8986c',.5+1.65*sandRng(),[[shift-w,v],[shift+w,v-.015]]);
      }
      oval('#471b29cc',x,z,1.50*s,.37*s);
    }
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
    path('#ffbd7a',2.8,channel);
    for(let i=0;i<160;i++){
      const x=-13+sandRng()*26;
      path(i%3?'#ffd99cb0':'#ffe7ae78',.8+sandRng()*1.1,[[x,shore(x)-.08],[x+.11,shore(x+.11)-.08]]);
    }
    for(const [x,z,s] of fish){
      oval('#4e1233b8',x+.034,z,.35*s,.13*s);
      for(let i=0;i<3;i++){
        g.beginPath();g.strokeStyle=i===1?'#742130b0':'#ffcb9694';g.lineWidth=1.27;
        g.ellipse(px(x-.04),pz(z),(.37+i*.11)*s*scale,(.18+i*.08)*s*scale,.02,i*2.6,i*2.6+3.3);g.stroke();
      }
    }
    g.restore();
    for(let i=0;i<230;i++){
      const x=-16+rng()*32, z=shore(x)+.08+rng()*.45;
      path(i%3?'#b58a60':'#e5bd89',.65+rng(),[[x,z],[x+.05+rng()*.2,z+.025]]);
    }
    // 먼 강 건너편의 모래톱
    path('#d2ae82',16,Array.from({length:81},(_,i)=>[-20+i*.5,-12.7+.45*Math.sin(i*.18)]));
    // 휴대폰에서도 항아리와 야자수에 방향이 있는 그림자가 보이도록 바닥 한 장에 함께 그린다.
    const cast='#4823386e';
    for(const sign of [-1,1]){
      const x=1.32+sign*1.4;
      path(cast,2.8,[[x,8.45],[x+1.04,7.99]]);
    }
    for(const [x,z] of [[2.08,9.28],[2.36,9.48]])oval(cast,x+.17,z-.06,.28,.14,-.27);
    const shade=(x,z,s)=>{
      oval(cast,x+.27*s,z-.11*s,.57*s,.31*s,-.36);
      oval('#42182ba6',x,z,.26*s,.202*s);
    };
    for(const args of jars)shade(...args);
    for(const [x,z] of awnings){
      g.fillStyle=cast;g.fillRect(px(x-.36),pz(z-.55),3.09*scale,1.04*scale);
      for(const sign of [-1,1]){
        const xx=x+sign*1.49;
        path(cast,2.3,[[xx,z],[xx+1.47,z-.65]]);
        path(cast,2.3,[[xx,z+.93],[xx+1.09,z+.44]]);
      }
    }
    for(const args of [[-.73,-1.85,1.18],[3.49,-1.78,1],[5.65,-1.72,1],...potsByPit,[5.65,-.55,.45]])shade(...args);
    // 직조 무늬를 지면에 함께 찍어 실을 하나씩 그릴 필요가 없다.
    function textile(x,z,w,d,tilt,cool){
      g.save();g.translate(px(x),pz(z));g.rotate(tilt);g.scale(scale,scale);
      const fabric=cool?'#206969':'#9b402b',border=cool?'#143e49':'#672632';
      g.fillStyle='#52302b88';g.fillRect(-w/2+.05,-d/2+.04,w,d+.038);
      g.fillStyle=fabric;g.fillRect(-w/2,-d/2,w,d);
      for(const side of [-1,1]){
        g.fillStyle=border;g.fillRect(-w/2,side*(d/2-.09)-.07,w,.14);
        g.fillStyle='#fed399';g.fillRect(-w/2,side*(d/2-.17)-.02,w,.043);
        g.fillStyle='#dc9a55';g.fillRect(side*(w/2-.16)-.047,-d/2,.094,d);
        for(let i=.06;i<d;i+=.104)g.fillRect(side*(w/2+.06)-.075,i-d/2,.15,.037);
        for(let i=.34;i<w-.24;i+=.31){
          const xx=i-w/2,yy=side*(d/2-.31);
          g.beginPath();g.moveTo(xx-.14,yy);g.lineTo(xx,yy-.105);
          g.lineTo(xx+.14,yy);g.lineTo(xx,yy+.105);g.fill();
        }
      }
      g.restore();
    }
    textile(-5.36,2.83,1.85,1.23,-.08,true);
    textile(-6.87,1.88,2.15,1.34,.05,false);
    textile(1.32,9.08,3.82,2.24,.09,true);
    for(const [x,z] of trays){
      textile(x,z+.11,2.72,1.88,x>0?-.2:.08,x>0);
      g.fillStyle=cast;g.fillRect(px(x-.73),pz(z-.48),2.07*scale,.71*scale);
      for(const [a,b,s] of potsByTray)shade(x+a,z+b,s);
    }
    g.fillStyle=cast;g.fillRect(px(-7.48),pz(.46),2.26*scale,1.49*scale);
    for(const [x,z,h,seed] of palms){
      const rnd=window.BO3D._modelKit.rng(seed);
      const cx=x+.18+rnd()*.28+.74*h,cz=z-.33*h;
      path(cast,4,[[x,z],[cx,cz]]);
      // 갈라진 잎새마다 다른 길이와 기울기. 물 위는 반영을 살짝 비춘다.
      g.save();g.globalAlpha=cz < -2 ? .24 : .65;
      for(let k=0;k<9;k++){
        const a=k*tau/9+rnd()*.17,span=h*(.35+rnd()*.14);
        const blade=t=>[cx+span*t*Math.cos(a)+.74*(.49*Math.sin(t*Math.PI)-.34*t*t),
          cz+span*t*Math.sin(a)-.33*(.49*Math.sin(t*Math.PI)-.34*t*t)];
        for(let n=0;n<8;n++){
          const [u,v]=blade(n/9),[dx,dz]=blade((n+1)/9);
          const edge=span*(.035+.15*Math.sin(Math.PI*(n/9+.12)));
          path('#351b327e',2.25,[[u,v],[dx,dz]]);
          for(const side of [-1,1])
            path('#351b328f',2.4,[[u,v],[dx-Math.sin(a)*side*edge-.074,dz+Math.cos(a)*side*edge+.065]]);
        }
      }
      g.restore();
    }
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
    const stripe=['#e7c693','#fff1ca','#e2be8a','#f9dfa4'];
    const seam=[0,.045,.072,.10,.15,.76,.81,.85,.91,.95,1];
    for(let i=0;i<12;i++)for(let j=0;j<seam.length-1;j++){
      const u=i/12,v=(i+1)/12,a=cloth(u,seam[j]),c=cloth(v,seam[j]),d=cloth(u,seam[j+1]),e=cloth(v,seam[j+1]);
      const col=['#a44f2b','#267373','#efb363','#f5dc94',stripe[i%4],'#f6cf72','#bd6032','#39757a','#1c4e51','#ebbb62'][j];
      tri(b,col,a,c,d);tri(b,j===7?'#e8cb8a':col,c,e,d);
    }
    // 가느다란 밧줄·황토 띠·갑판의 노.
    for(let i=1;i<hull.length;i++){
      const [xa,ya,wa]=hull[i-1],[xb,yb,wb]=hull[i];
      rod(b,'#16777a',p(xa,ya-.06,wa),p(xb,yb-.06,wb),.026*scale);
    }
    for(const sign of [-1,1]){
      rod(b,'#573421',p(sign*.53,.49,-.34),p(sign*.87,.093,.92),.033*scale);
      rod(b,'#b26939',p(sign*.84,.12,.81),p(sign*.94,.033,1.12),.073*scale);
      rod(b,'#be854e',p(sign*.79,.335,-.38),p(sign*.79,.335,.38),.054*scale);
    }
    for(const x0 of [-1.39,1.36])rod(b,'#886347',p(.07,2.58,0),p(x0,.39,.07),.013*scale);
    box(b,'#83573b',x,.38*scale,z,.37*scale,.2*scale,.39*scale);
  }

  function paintedPot(h,b,x,z,s){
    h.pot(b,x,z,s,s>.95?'#b45930':'#cd783d');
    const stripe=s>.94?'#19575e':'#793525';
    const p=(a,y,r)=>h.point(x+Math.sin(a)*r*s,y*s,z+Math.cos(a)*r*s);
    for(let i=0;i<14;i++){
      const a=i*tau/14,c=(i+1)*tau/14;
      const u=p(a,.36,.397),v=p(c,.36,.397),w=p(a,.50,.377),q=p(c,.50,.377);
      h.tri(b,stripe,u,v,w);
      h.tri(b,i%2?'#ffdc8f':'#eab368',w,v,q);
      h.tri(b,'#f0ba72',p(a,.74,.269),p(c,.74,.269),p(c,.79,.268));
    }
  }

  function digSite(h,b){
    const {kit,point,add,tri,orb}=h,rng=kit.rng(91);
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
    // 파낸 벽의 건조한 흙층과 금. 바닥은 끝까지 마른 상태로 보인다.
    for(let i=0;i<rings.length;i++){
      const [,c,d]=rings[i],[,f,j]=rings[(i+1)%rings.length];
      const layer=(a,e,t)=>a.clone().lerp(e,t).add(point(0,.009,0));
      const ink=i%3?'#bf8854':'#d49c68';
      tri(b,ink,layer(c,d,.31),layer(f,j,.31),layer(c,d,.42));
      if(i%4===0){
        const a=point(x+.42*Math.cos(i),.034,z+.27*Math.sin(i));
        const end=point(x+.14*Math.cos(i+.16),.035,z+.11*Math.sin(i+.16));
        tri(b,'#45283a',a,end,point(a.x+.02,.035,a.z+.02));
      }
    }
    for(let i=0;i<20;i++){
      const a=2.9+rng()*3.25;
      const xx=x+Math.cos(a)*(1.3+rng()*.36),zz=z+Math.sin(a)*(.84+rng()*.21);
      const size=.07+rng()*.16;
      orb(b,i%3?'#ad7e50':'#c19161',xx,.046,zz,size,size*.67,size*.72);
    }
    for(const [xx,zz,s] of potsByPit)paintedPot(h,b,xx,zz,s);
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
    for(const args of boats)riverboat(h,b,...args);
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
    box(b,'#bf894e',0,-.20,18,100,.28,14);
    for(const [x,z,w,d,hgt,seed] of [[-8.4,4.75,2.8,2,2.05,5],[-10.5,1.3,2.5,2.1,2.65,12],
      [10.6,1.5,2.7,2.3,1.85,4],[9.2,5.65,2.10,1.8,1.5,6],[-11,-13.2,1.2,.95,.84,33]])
      adobe(b,x,z,w,d,hgt,seed);
    for(const [x,z,height,seed] of [...palms,[11.2,-11.9,2.4,6],[-2,-13.4,2.2,9],[-12.5,-13,2.75,12]])
      palm(b,x,z,height,seed);
    // 강 건너편의 낮은 흙집들과 수풀. 먼 곳은 면 몇 개로 윤곽만 잡는다.
    const far=kit.rng(233);
    for(const x of [-8.9,-7.25,-5.9,1.2,3.35,4.65,7.2]){
      const z=-14-far(),ht=.84+far()*1.04,w=1.1+far()*.78;
      box(b,'#c79d74',x,ht/2+.15,z,w,ht,1.3);
      box(b,'#e1b884',x,ht+.22,z,w+.15,.15,1.36);
      box(b,'#806452',x+.18,.59,z+.66,.34,.76,.045);
      if(ht>1)box(b,'#735d53',x-.32,ht-.21,z+.66,.2,.22,.044);
    }
    const scrub=new T.DodecahedronGeometry(1,0);
    for(let i=0;i<28;i++){
      const x=-18+i*1.33,z=-13.08+rnd()*.29;
      const tint=i%2?'#567249':'#86924a';
      if(i%3)h.add(b,scrub,i%2?'#406853':'#75935d',x,.18,z+.04,.47+far()*.62,.23+far()*.29,.41,0,.19*Math.sin(i));
      for(let j=0;j<6;j++){
        const xx=x+rnd()*.69,ht=.27+rnd()*.45;
        tri(b,tint,point(xx,.13,z),point(xx+.21,.22,z-.05),point(xx+.12,ht+.20,z-.03));
      }
    }
    scrub.dispose();
    // 물고기가 보이는 수면과 인물의 얼굴은 비워 두고, 잎·열매로 물가에 굴곡을 준다.
    const reeds=kit.rng(947);
    for(const [x,spread] of [[-7.35,.68],[-5.52,.27],[-2.58,.33],[2.13,.30],[6.89,.64],[8.29,.76]]){
      for(let j=0;j<11;j++){
        const xx=x+spread*(reeds()-.5), zz=shore(xx)+.04+reeds()*.39;
        const hh=(.35+.76*reeds())*(spread>.5?1.13:.62);
        for(let k=0;k<5;k++){
          const a=k*tau/5+.39*j,dx=Math.cos(a),dz=Math.sin(a);
          const width=.026+.041*reeds(),len=hh*(.38+reeds()*.55);
          const base=point(xx,.003,zz);
          const tip=point(xx+dx*.64*len,len*.78,zz+dz*.55*len);
          const mid=point(xx+dx*.24*len,.58*len,zz+dz*.22*len);
          const side=point(mid.x-width*dz,mid.y-.07,mid.z+width*dx);
          tri(b,k%2?'#365b48':'#4c7d4f',base,mid,side);
          tri(b,k%3?'#86a646':'#b9b942',side,mid,tip);
        }
        if(j%3===0) {
          const end=point(xx+.12,hh,zz);
          rod(b,'#657b35',point(xx,.01,zz),end,.018);
          for(let k=0;k<8;k++){
            const blade=(a,y)=>point(end.x+Math.cos(a)*.13,hh+y,zz+Math.sin(a)*.13);
            tri(b,k%2?'#bbab3c':'#c69136',end,blade(k*tau/8,.13),blade((k+1)*tau/8,.12));
          }
        }
      }
    }
    // Keep the middle of the frame clear so the group can see both landmarks from the fork.
    canopy(b,-8,2.55,2.25,1.4);
    for(const [x,z,s] of jars)paintedPot(h,b,x,z,s);
    // 토기장이의 옷자락과 두 손, 바라보는 눈을 가까이서도 읽을 수 있게 한다.
    const ox=-.73,oz=-1.85;
    person(b,ox,oz,-.1,false);
    for(const side of [-1,1]){
      orb(b,'#653324',ox+side*.105,.126,oz+.03,.083,.14,.128);
      orb(b,'#352329',ox+side*.068,1.23,oz+.14,.024,.024,.018);
      orb(b,'#f7ca7d',ox+side*.162,1.16,oz,.03,.052,.028);
    }
    rod(b,'#af7248',point(ox-.16,.97,oz),point(ox-.36,.71,oz+.02),.067);
    rod(b,'#af7248',point(ox-.36,.71,oz+.02),point(ox-.18,.66,oz+.15),.056);
    orb(b,'#f9d899',ox,1.4,oz-.055,.194,.121,.19);
    orb(b,'#f0b668',ox-.155,1.27,oz-.106,.074,.18,.106);
    h.add(b,h.unitRod,'#984224',ox,1.34,oz,.19,.044,.169);
    h.add(b,h.unitRod,'#23545b',ox,.28,oz,.31,.09,.26,0,-.1);
    h.add(b,h.unitRod,'#f7ce83',ox,.35,oz,.30,.046,.252,0,-.1);
    h.add(b,h.unitRod,'#a15132',ox,.71,oz,.246,.088,.215,0,-.1);
    orb(b,'#f1bb52',ox,.71,oz+.204,.058,.058,.027);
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
        const xx=x+(rnd()-.5)*.7, zz=z+(rnd()-.5)*.34;
        const scale=fishTargets.some(f=>Math.abs(f.x+.19-xx)<f.rx+.19) ? .37 : 1;
        const ht=(.44+rnd()*.58)*scale;
        const stem=point(xx+.10,ht,zz);
        rod(b,'#939258',point(xx,.035,zz),stem,.019);
        rod(b,'#845e3e',point(xx+.082,ht*.81,zz),stem,.035);
        tri(b,j%2?'#839553':'#6d8352',point(xx-.032,.04,zz),point(xx+.115,.26,zz+.02),point(xx+.21,ht*.7,zz+.04));
      }
    }
    // Low pottery drying racks and reeds on the village side give the foreground a second scale.
    for(const [x,z] of trays){
      for(const side of [-1,1])for(const end of [-1,1])
        rod(b,'#83644c',point(x+side*.95,.03,z+end*.29),point(x+side*.95,.38,z+end*.29),.061);
      for(let j=0;j<9;j++)box(b,j%2?'#ba925d':'#c19b66',x-.94+j*.235,.39,z,.18,.05,.72);
      for(const [dx,dz,s] of potsByTray)
        pot(b,x+dx,z+dz,s,'#b77752');
      // Nesting low bowls are made at shelf height; their open mouths are visible from above.
      for(const dx of [-.62,0,.62]){
        const bowl=new T.LatheGeometry([new T.Vector2(.11,0),new T.Vector2(.21,.09),new T.Vector2(.245,.18),
          new T.Vector2(.21,.18),new T.Vector2(.13,.06)],12);
        h.add(b,bowl,'#bb875c',x+dx,.42,z,1,1,1);bowl.dispose();
      }
    }
    // 솥을 말리는 자리 양옆의 빛바랜 베천. 가장 높은 모서리도 길을 가리지 않는다.
    for(const [x,z,ink,accent] of awnings){
      for(const sign of [-1,1]){
        rod(b,'#704429',point(x+sign*1.49,0,z),point(x+sign*1.49,2.02,z),.054);
        rod(b,'#885032',point(x+sign*1.49,0,z+.93),point(x+sign*1.49,1.49,z+.93),.042);
      }
      const cloth=(u,v)=>point(x+(u-.5)*3,1.97-.15*Math.sin(u*Math.PI)-v*.53-.16*Math.sin(Math.PI*v),z+v*.95);
      for(let i=0;i<11;i++){
        const u=i/11,v=(i+1)/11;
        const col=i%2?'#f8d698':ink;
        for(let j=0;j<4;j++){
          const a=cloth(u,j*.25),t=cloth(v,j*.25),d=cloth(u,(j+1)*.25),e=cloth(v,(j+1)*.25);
          tri(b,col,a,t,d);tri(b,col,d,t,e);
        }
        const a=cloth(u,1),t=cloth(v,1),tip=point((a.x+t.x)/2,t.y-.22,t.z);
        tri(b,col,a,t,tip);
        tri(b,accent,a,t,point(t.x,t.y-.06,t.z+.014));
      }
    }
    // 그물 손질 자리와 묶어 둔 갈대. 이동 가능한 구역 밖이며 길과 사진 단서에 겹치지 않는다.
    for(const sign of [-1,1])rod(b,'#684531',point(1.32+sign*1.4,.01,8.45),point(1.32+sign*1.4,1.41,8.45),.058);
    const net=(u,v)=>point(1.32+(u-.5)*2.8,1.31-.22*Math.sin(Math.PI*u)-v*.82,8.45+.18*v*v);
    for(let i=0;i<20;i++){
      const u=i/20;
      const top=net(u,0),foot=net(u,1);
      tri(b,'#86592d',top,foot,point(foot.x+.026,foot.y,foot.z));
      for(let j=0;j<7;j++){
        const a=net(u,j/6),end=net(u+.05,j/6);
        tri(b,j===0?'#84572f':'#c69956',a,end,point(a.x,a.y-(j===0?.055:.034),a.z));
      }
    }
    for(let i=0;i<7;i++){
      const a=point(.32+.093*i,.12,9.56),end=point(.52+.097*i,.17,8.97);
      rod(b,i%2?'#bd8539':'#eabc6e',a,end,.059);
    }
    for(const [x,z] of [[2.08,9.28],[2.36,9.48]]){
      h.add(b,h.unitRod,'#984a37',x,.18,z,.16,.36,.16);
      h.add(b,h.unitRod,'#ce8053',x,.33,z,.18,.065,.18);
      h.add(b,h.unitRod,'#442435',x,.366,z,.128,.02,.128);
    }
    const stone=new T.DodecahedronGeometry(1,0);
    // 물기 어린 흙과 부딪히는 자갈. 마른 땅 바깥으로만 모은다.
    for(let i=0;i<13;i++){
      const x=-9.5+1.52*i;
      if(Math.abs(x)<1.25||Math.abs(x-4.35)<1.51)continue;
      for(let j=0;j<3;j++){
        const xx=x+far()*.67,zz=shore(xx)+.05+far()*.18;
        const w=.069+far()*.16;
        h.add(b,stone,j===0?'#92523f':'#c68056',xx,.032,zz,w,.56*w,.8*w,0,far()*3);
      }
    }
    for(let i=0;i<130;i++){
      const x=-12+rnd()*24,z=2.75+rnd()*10.6;
      if(Math.abs(x+1.4)<1.0 || z<3.8 && Math.abs(x)<7.1)continue;
      const tall=.10+rnd()*.23;
      if(i%5===0){h.add(b,stone,'#ac835d',x,.041,z,.18,.081,.11,0,i*.74);continue;}
      for(let j=0;j<5;j++){
        const angle=tau*(rnd()+j/5),tx=x+Math.cos(angle)*tall,tz=z+Math.sin(angle)*tall;
        tri(b,j%2?'#a49660':'#a09a67',point(x-.025,.012,z),point(x+.037,.014,z+.023),point(tx,tall*.68,tz));
      }
    }
    stone.dispose();
    // Pale, still fish lying at the surface can be seen from the water stop.
    for (const [x,z,s] of fish){
      orb(b,'#fff1c2',x,.076,z,.23*s,.065*s,.091*s);
      tri(b,'#b2ad93',point(x-.17*s,.082,z),point(x-.38*s,.07,z-.12*s),point(x-.35*s,.12,z+.08*s));
      tri(b,'#628082',point(x-.10*s,.11,z-.05*s),point(x-.24*s,.09,z-.15*s),point(x+.07*s,.10,z-.07*s));
      tri(b,'#d6ad63',point(x-.04*s,.126,z+.03*s),point(x-.18*s,.112,z+.16*s),point(x+.08*s,.123,z+.05*s));
      orb(b,'#463841',x+.15*s,.127,z+.038*s,.022,.016,.022);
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
    h.add(upper,h.unitRod,dress,0,.739,0,.177,.05,.157);
    h.add(upper,h.unitRod,'#f4ce85',0,.775,0,.166,.023,.158);
    box(upper,wrap,-.135,.62,-.063,.071,.21,.096,0,.06,-.10);
    for(const side of [-1,1]){
      orb(upper,'#503d34',side*.063,.666,.15,.019,.015,.014);
      const elbow=point(side*.24,.29,.18), hand=point(side*.067,.17,.36+side*.06);
      rod(upper,skin,point(side*.176,.38,.04),elbow,.069);
      rod(upper,dress,point(side*.164,.39,.041),point(side*.217,.315,.131),.087);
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
      digger(scene,h,3.49,-1.78,.96,'#365c64','#ebca98',.1,material),
      digger(scene,h,5.65,-1.72,-.99,'#8d443b','#f4ca88',2.8,material)
    ];
    const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(still)for(const motion of motions)motion(0);
    const glints=new kit.Builder(),rnd=kit.rng(28);
    for(let i=0;i<115;i++){
      const x=-14+rnd()*28,z=-11+rnd()*7.6;
      if(z>shore(x)-.42)continue;
      const len=.13+rnd()*.64, a=h.point(x,.041,z),c=h.point(x+len,.041,z-.06);
      h.tri(glints,i%3?'#da7659':'#ffe294',a,c,h.point(x+len*.41,.043,z+.013+rnd()*.04));
    }
    const ripples=glints.mesh(material);ripples.castShadow=false;scene.add(ripples);
    // 물고기는 고정하고 반사광만 가늘게 길어졌다 사라지게 한다. 한 번 만든 버퍼만 갱신.
    const flash=ripples.geometry.attributes.position,base=flash.array.slice();
    if(!still)flash.setUsage(T.DynamicDrawUsage);
    return {setSize(){},update(t){
      if(still)return;
      for(let i=0;i<base.length;i+=9){
        const width=.53+.46*Math.sin(1.7*t+i*2.51);
        flash.array[i+3]=base[i]+(base[i+3]-base[i])*width;
        flash.array[i+6]=base[i]+(base[i+6]-base[i])*width;
      }
      flash.needsUpdate=true;
      ripples.position.x=.085*Math.sin(t*.88);ripples.position.z=.035*Math.cos(t*.55);
      for(const motion of motions)motion(t);
    }};
  }
  window.RiverScenery={
    light,compass:T=>window.VillageScenery?.compass?.(T),shadows:[],
    build,terrain,animate,places,goalSpots,start,allows,target,patrolOrigin,shore,
    waterside,fishSchools,fishNear,fishTargets,landmarks
  };
})();
