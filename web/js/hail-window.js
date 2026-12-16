/* 『탐험대 이야기』 들판과 고센을 관찰하는 기록 창.
   창은 탐험대가 그린 두 장소의 그림이다. 시선을 바꾸어도 성경 사건과 원래 사진은 변하지 않는다. */
(function(){
  'use strict';
  const app=BO.app2d,el=app.el;
  const {sin,cos,PI}=Math,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const W=960,H=540,levels=['흙','이삭','먼 곳'],centers=[425,278,150],travel=[335,282,202];
  function canvas(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  // 가까운 흙, 이삭과 먼 풍경을 각기 다른 거리의 화판에 그린다. 같은 장소는 늘 같은 씨앗으로 복원한다.
  function meadow(hail){
    let seed=hail?701:726;
    const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const range=(a,b)=>a+roll()*(b-a),pick=xs=>xs[Math.floor(roll()*xs.length)];
    const layers=[];
    let g;
    function plane(depth){
      const pad=travel[depth]+28,c=canvas(W+2*pad,H);g=c.getContext('2d');g.translate(pad,0);
      return ()=>{
        const blur=canvas(c.width,H),b=blur.getContext('2d');
        b.filter='blur('+(depth===0?5:3.5)+'px)';b.drawImage(c,0,0);
        layers[depth]={pad,c,blur};
      };
    }
    function gradient(x,y,x2,y2,...colors){
      const a=g.createLinearGradient(x,y,x2,y2);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
    }
    function path(d,fill,stroke,k=1){
      const p=new Path2D(d);
      if(fill){g.fillStyle=fill;g.fill(p);}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=k;g.stroke(p);}
    }
    function blob(x,y,w,h,color,tilt=0){
      g.beginPath();g.ellipse(x,y,w,h,tilt,0,2*PI);g.fillStyle=color;g.fill();
    }
    function box(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h);}
    function stroke(x,y,u,v,c,k=1){
      g.strokeStyle=c;g.lineWidth=k;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
    }
    // broken: 우박이 들의 나무를 꺾었다 (출 9:25). 줄기 아랫동만 서 있고 윗동과 잎은 땅에 쓰러져 있다.
    // 난수를 쓰는 횟수는 선 나무와 같게 두어 그림의 나머지 자리가 바뀌지 않게 한다.
    function palm(x,y,size,broken=false){
      g.save();g.translate(x,y);g.scale(size,size);
      const bark=gradient(0,0,16,0,'#644030','#d39552','#694835');
      if(broken){
        path('M-7 2Q10 -34 9 -58L12 -51L14 -63L17 -54Q23 -30 6 2Z',bark);
        path('M9 -58L12 -51L14 -63L17 -54L16 -49L10 -50Z','#ecd09a');
        for(let i=5;i<=50;i+=6){
          const px=15-i*.08;
          stroke(px-4,-i,px+5,-i-3,'#6844328a',1.5);
        }
        // 윗동은 오른쪽 땅 위에 거의 눕고, 잎은 그 끝에서 땅에 납작하게 퍼진다.
        g.save();g.translate(16,-2);g.rotate(1.5);
        path('M-5 0Q3 -38 -1 -78L6 -78Q10 -38 5 0Z',gradient(0,0,10,0,'#5b3a2b','#b98049','#5e4030'));
        path('M-5 0L-2 -6L1 1L5 -5L5 0Z','#ecd09a');
        g.translate(2,-76);g.rotate(-1.5);g.scale(.9,.35);
      }else{
        path('M-7 2Q18 -62 8 -138L15 -138Q25 -68 6 2Z',bark);
        for(let i=5;i<=120;i+=6){
          const px=15-i*.08;
          stroke(px-4,-i,px+5,-i-3,'#6844328a',1.5);
        }
        g.translate(11,-131);
      }
      for(let j=0;j<14;j++){
        g.save();g.rotate(-1.15+2.3*(j%7)/6);g.scale(j<7?1:-1,1);
        const len=range(52,88),dy=range(-13,35);
        for(let n=1;n<25;n++){
          const u=n/25,v=(n+1)/25,t=sin(u*PI);
          const x=len*u,y=-88*u*(1-u)+u*dy;
          path('M'+x+' '+y+'l'+(6*t+2)+' '+(26*t+1)+'L'+(len*v)+' '+(-88*v*(1-v)+v*dy)+'Z',
            pick(broken?['#5d5a35','#6a5d38','#7b6b3b','#8a7440','#51512f']:['#425a36','#426451','#687939','#8c973c','#36573e']));
        }
        path('M0 0Q'+len*.5+' -44 '+len+' '+dy,null,broken?'#b59a5e':'#d1b86e',1.3);
        g.restore();
      }
      if(broken)g.restore();
      g.restore();
    }
    function village(x,y){
      for(const [dx,dy,w,h] of [[-60,-5,67,39],[48,1,52,50],[4,10,56,64],[-32,13,53,41]]){
        const a=x+dx-w/2,b=y+dy-h;
        box(a,b,w,h,gradient(a,b,a,y,'#e5bb83','#c99768'));
        path('M'+(a+w)+' '+b+'l16 7v'+(h-4)+'l-16 -3Z','#865c49');
        box(a-2,b,w+4,5,'#ffe0a7');box(a+15,b+h-22,12,22,'#644535');box(a+3,b+10,6,7,'#664837');
        stroke(a,b+7,a+w,b+7,'#835846',2);
        for(let n=0;n<15;n++)box(a+range(0,w-6),b+range(12,h-3),range(2,6),1,'#734b3344');
      }
    }
    function ear(x,y,scale,tilt,lit=false){
      g.save();g.translate(x,y);g.rotate(tilt);g.scale(scale,scale);
      const stem=hail?'#83552e':'#665a23',body=hail?'#c49353':'#b7b542';
      stroke(0,8,0,-80,stem,3);
      for(let j=0;j<11;j++)for(const side of [-1,1]){
        g.save();g.translate(0,-6*j+(side===1?3:0));g.scale(side,1);
        const w=(1-j*.037);
        g.scale(w,w);
        stroke(9,-13,range(9,25),range(-47,-24),lit?'#ffe9a6':body,1.25);
        path('M0 3Q12 1 10 -17Q-1 -12 0 3Z',gradient(1,-9,11,-5,stem,body,lit?'#fff4ab':'#f2cf76'),stem,.6);
        path('M2 0Q4 -7 9 -15',null,'#fff0a1',1.15);g.restore();
      }
      g.restore();
    }
    function reed(x,y,h,bend,ink,lit){
      g.save();g.translate(x,y);
      const d='M0 0Q'+bend*.15+' '+(-.7*h)+' '+bend+' '+(-h);
      path(d,null,'#534426ab',Math.max(2,h*.044));path(d,null,ink,Math.max(1,h*.03));
      if(lit)path('M-2 0Q'+(bend*.15-2)+' '+(-.7*h)+' '+(bend-2)+' '+(-h),null,'#fff0a5',1.5);
      const dx=bend<0?1:-1;
      g.scale(dx,1);g.translate(dx*bend*.21,-h*.32);g.scale(h/120,h/120);
      path('M0 6Q8 -40 53 -44Q19 -33 0 6Z',ink);
      if(lit)path('M0 4Q14 -37 52 -44',null,'#fde28a',1.15);
      g.restore();
    }
    function ice(x,y,r){
      blob(x+5,y+3,r*1.22,r*.43,'#33233289');
      g.save();g.translate(x,y);g.scale(r,r);
      path('M-1 0Q-1.09 -.6 -.68 -1.08Q-.14 -1.5 .6 -1.05Q1 -.72 .94 -.06Q.38 .32 -1 0Z',
        gradient(-.4,-1.12,.25,.12,'#fffffb','#cbe5f0','#6491ac','#a6d4d6'),'#efffff',.045);
      path('M-.86 -.62L-.45 -1.04L.08 -.7L-.28 -.45Z','#ffffffab');
      path('M.24 -.8L.7 -.9L.63 -.32L.38 -.14Z','#fff8');
      blob(-.51,-.93,.21,.12,'#fff');g.restore();
    }
    let finish=plane(2);
    box(-300,0,1600,H,gradient(0,0,0,260,...(hail?['#414e69','#98adbd','#f5d9aa']:['#388999','#99c9c5','#ffe7a7'])));
    for(let n=0;n<28;n++){
      const cx=range(-300,1300),cy=range(0,128);
      for(let k=0;k<20;k++)blob(cx+range(-81,81),cy+range(-16,16),range(24,96),range(6,26),hail?'#313e5317':'#fff4cf13');
    }
    const sun=g.createRadialGradient(637,72,8,637,72,186);
    sun.addColorStop(0,'#fff5cef0');sun.addColorStop(1,'#ffebaa00');box(420,-120,450,420,sun);
    for(let n=0;n<4;n++){
      let d='M-320 220';
      for(let x=-320;x<=1340;x+=40)d+='L'+x+' '+(168+n*14+14*sin(x*.017+n)+range(-9,9));
      path(d+'V280H-320Z',['#927f7459','#b48969aa','#9a6d54d0','#776756'][n]);
    }
    box(-300,213,1600,327,gradient(0,213,0,408,...(hail?['#83654b','#a18055','#665341']:['#61743d','#aaa03d','#627031'])));
    for(let k=0;k<19;k++){
      const x=-360+k*102;
      path('M'+x+' 213l'+((x-480)*.56)+' 169h48Z',k%2?'#43342241':'#f8c45e47');
    }
    // 고센에도 이스라엘 자손의 집이 있었다 (출 12:27). 집은 두 창에 똑같이 두어 단서가 되지 않게 한다.
    // 고센 집은 앞쪽의 작은 나무보다 먼저 그리고, 난수 차례를 되돌려 나머지 그림이 바뀌지 않게 한다.
    if(!hail){const keep=seed;village(332,197);seed=keep;}
    for(let i=0;i<40;i++){
      const x=range(-250,1210);
      if(Math.abs(x-(hail?332:638))>116)palm(x,219,range(.08,.29),hail);
    }
    // 먼 곳의 단서는 나무다. 우박 맞은 들의 나무는 꺾였고 (출 9:25) 고센의 나무는 서 있다 (9:26).
    // 우박 쪽에 더한 나무 둘도 난수 차례를 되돌려 그린다.
    if(hail){
      village(332,197);palm(640,212,.69,true);
      const keep=seed;palm(589,214,.47,true);palm(686,213,.42,true);seed=keep;
    }
    else{palm(640,206,.69);palm(686,209,.42);palm(589,210,.47);}
    for(let i=0;i<2750;i++){
      const x=range(-280,1240),y=range(196,324);
      stroke(x,y,x+range(-8,6),y+range(0,10),pick(['#d7aa6b52','#f1cb6e70','#42392947']),range(.7,2));
    }
    finish();
    finish=plane(1);
    for(let i=0;i<690;i++){
      const x=range(-335,1295),y=range(272,432),s=(y-268)/164;
      const h=range(.4,1)*(hail?19+40*s:44+141*s);
      const bend=hail?-range(17,48):range(-32,8);
      reed(x,y,h,bend,pick(hail?['#ad8951','#76512b','#7b632e']:['#a6a23d','#6b782d','#697f3e','#77872f']),false);
      if(i%6===0)ear(x+bend,y-h,.18+.37*s,hail?-1.69:-.34);
    }
    if(hail){
      reed(454,422,131,-85,'#b49451',true);
      path('M367 292Q335 240 249 270',null,'#482f1e',10);
      path('M367 292Q335 240 249 270',null,'#d1a35e',6);
      path('M367 292Q335 240 249 270',null,'#fff1be',2);
      path('M413 360Q322 316 290 367Q337 331 413 367Z','#ac813e','#694022',2);
      ear(258,267,1.32,-1.84,true);ear(470,347,.69,-1.46);
    }else{
      reed(766,441,207,-61,'#c1ae33',true);ear(705,234,1.18,-.34,true);
      reed(855,453,173,-42,'#99a540',true);ear(813,280,.84,-.26,true);
    }
    finish();
    finish=plane(0);
    path('M-400 387Q-120 381 70 398T514 385T947 391T1380 376V570H-400Z',
      gradient(0,368,0,550,...(hail?['#55392d','#967052','#493531']:['#876041','#c0965d','#62422e'])));
    for(let n=0;n<3500;n++){
      const x=range(-376,1336),y=range(396,549),s=range(.2,2.8)*(1+(y-396)/80);
      blob(x,y,1.4*s,s*.54,pick(['#ebc68d7c','#57342196','#be8b4e88','#311d1975']),range(-.37,.37));
    }
    if(hail){
      for(let i=0;i<7;i++){
        const x=range(-176,1172),y=range(437,527);
        blob(x,y,110,13,'#34212684');
        blob(x,y-3,103,10,gradient(x,y-15,x,y+11,'#8d9bab','#656c75','#ffc788'));
        for(let k=0;k<14;k++)box(x+range(-82,69),y+range(-11,5),range(5,31),1,'#fff4c587');
      }
      for(let i=0;i<45;i++){
        const x=range(-345,1296),y=range(399,527);
        if(Math.abs(x-247)>145)ice(x,y,range(3,10));
      }
      ice(714,449,24);ice(755,458,16);ice(676,440,12);
      for(let k=0;k<12;k++)stroke(299+k,475,172,425+k,'#ac753e',2);
      ear(201,441,.9,-1.22,true);
    }else{
      for(let i=0;i<56;i++){
        const x=range(-344,1240),y=range(425,567);
        if(Math.abs(x-267)<137)continue;
        reed(x,y,range(25,103),range(-35,40),pick(['#616a2c','#49723e','#95a539']),true);
      }
      for(const [x,y,r] of [[218,445,22],[258,432,14],[285,456,29],[167,458,13]]){
        blob(x+6,y+5,r*1.2,r*.56,'#271a1566');
        blob(x,y,r,r*.66,gradient(x,y-r*.65,x,y+r*.65,'#fce3b0','#b79068','#70432d'),-.16);
        blob(x-4,y-4,r*.57,r*.17,'#fae1b1a1',-.29);
      }
    }
    finish();
    return layers;
  }
  // 좌우로 옮길 때 가까운 쪽이 더 많이 움직인다. 다른 초점은 처음 그릴 때 준비한 흐린 층을 쓴다.
  function draw(c,scene,focus,aim,flip,sight){
    const g=c.getContext('2d'),dir=flip?-1:1;
    g.setTransform(c.width/W,0,0,c.height/H,0,0);
    g.save();
    if(flip){g.translate(W,0);g.scale(-1,1);}
    for(let d=2;d>=0;d--){
      const {c,blur,pad}=scene[d];
      const x=-pad-(aim-50)*travel[d]/50*dir;
      g.drawImage(d===focus?c:blur,Math.round(x),0);
    }
    g.restore();
    const vignette=g.createRadialGradient(480,273,195,480,273,570);
    vignette.addColorStop(0,'#65370a00');vignette.addColorStop(1,'#2c1f1e88');
    g.fillStyle=vignette;g.fillRect(0,0,W,H);
    if(!sight)return;
    g.save();g.translate(W/2,centers[focus]);g.lineCap='round';
    const radius=sight.radius;
    for(const [color,width] of [['#151920bf',13],[sight.found?'#ffe16b':'#fff9df',6]]){
      g.lineWidth=width;g.strokeStyle=color;
      for(let i=0;i<4;i++){
        g.beginPath();g.arc(0,0,radius,.38,1.18);g.stroke();
        g.beginPath();g.moveTo(8,0);g.lineTo(22,0);g.stroke();g.rotate(PI/2);
      }
    }
    g.restore();
  }
  const notes=[
    ['흙 위에 하얀 우박이 녹고 있어요.','둥근 돌의 표면에 햇빛이 닿았어요.'],
    ['이삭이 달린 줄기가 아래로 꺾였어요.','이삭이 달린 줄기가 곧게 서 있어요.'],
    ['나무가 꺾여 쓰러졌어요.','나무가 곧게 서 있어요.']
  ];
  const names=[['흰 우박','둥근 돌'],['꺾인 보리','선 보리'],['꺾인 나무','선 나무']];
  // 먼 곳의 과녁은 두 창 모두 같은 자리의 나무다 (우박 쪽은 꺾여 쓰러진 나무, 고센 쪽은 선 나무).
  const rangeGoal=[[714,245],[235,705],[650,638]];
  function set(n,items){n.replaceChildren(...items);}
  const button=(title,onClick,cls='')=>el('button',{class:cls,type:'button',on:{click:onClick}},title);
  const actual=(s,v)=>s.hail===v?0:1;
  const flipped=(s,v)=>s.mirror===v;
  const has=(s,v,d)=>Number.isFinite(s.shots[v][d]);
  const pair=(s,d)=>has(s,0,d)&&has(s,1,d);
  function card(s,layers,v,d){
    const c=canvas(400,225),side=actual(s,v);
    draw(c,layers[side],d,s.shots[v][d],flipped(s,v),null);
    c.setAttribute('role','img');c.setAttribute('aria-label',notes[d][side]);
    return el('figure',{},c,el('figcaption',{},(v?'둘째':'첫')+' 창 · '+names[d][side]));
  }
  function album(s,layers,all){
    const grid=el('div',{class:'hw-pairs'});
    for(const d of [1,0,2]){
      if(pair(s,d)||all&&(has(s,0,d)||has(s,1,d))){
        for(let v=0;v<2;v++)grid.append(has(s,v,d)?card(s,layers,v,d):
          el('span',{class:'hw-space'},(v?'둘째':'첫')+' 창 · '+levels[d]+' 사진 자리'));
      }
    }
    return grid;
  }
  function valid(s){
    return [0,1].includes(s?.hail)&&[0,1].includes(s.mirror)&&[0,1].includes(s.v)&&
      [0,1,2].includes(s.d)&&Array.isArray(s.aim)&&s.aim.length===2&&s.aim.every(a=>Number.isFinite(a)&&a>=0&&a<=100)&&
      Array.isArray(s.shots)&&s.shots.length===2&&s.shots.every(a=>Array.isArray(a)&&a.length===3&&
        a.every(n=>n===null||Number.isFinite(n)&&n>=0&&n<=100));
  }
  function start(ice){
    return {v:0,d:ice?0:1,aim:[50,50],hail:Math.random()<.5?0:1,mirror:Math.random()<.5?0:1,
      shots:[[null,null,null],[null,null,null]]};
  }
  function journal(){
    const p=app.state.palace,win=p.hailMatch,s=valid(p.hailWindows)?p.hailWindows:null;
    const last=valid(win)?win:s;
    if(!last||!last.shots.some(r=>r.some(Number.isFinite)))return null;
    const lab=el('details',{class:'hw-journal'},el('summary',{},win===last?'두 창에서 찾은 고센 · 출 9:26':'두 창에 담은 단서'));
    const description=win===last?(last.hail?'첫':'둘째')+' 창이 고센이에요. 우박이 내리지 않았어요.':'같은 높이의 두 단서를 살펴봐요.';
    lab.append(el('p',{},description));
    lab.addEventListener('toggle',()=>{
      if(lab.open&&!lab.querySelector('.hw-pairs'))lab.append(album(last,[meadow(true),meadow(false)],true));
    });
    return lab;
  }
  function trigger(tools,openMediaDialog,shutter,view){
    const p=app.state.palace,tier=app.state.tier,young=tier==='t1',older=tier==='t3';
    const entry=button(young?'창가':'두 창 견주기',open,'pf-action hw-open');
    entry.setAttribute('aria-label','창가에서 두 밭 견주기');entry.setAttribute('aria-haspopup','dialog');
    function updateEntry(){
      entry.dataset.kept=String(valid(p.hailMatch));
      entry.title=valid(p.hailMatch)?'두 밭을 구분했어요. 내 사진을 다시 봐요.':'앞과 뒤의 초점을 바꿔 두 장소를 비교해요.';
    }
    updateEntry();
    function open(){
      if(document.querySelector('.hw-window'))return;
      const marks=p.hailMarks||{};
      const ice=!!(view==='field'&&marks.ice&&!marks.barley);
      let s=valid(p.hailWindows)?p.hailWindows:start(ice);
      const layers=[],radius=young?106:older?65:82;
      let animation=0,drag=null;
      const dialog=el('dialog',{class:'hw-window','aria-label':'창가에서 두 밭 견주기'});
      const close=button('닫기',()=>dialog.close());
      const header=el('header',{},el('h2',{},el('small',{},'『탐험대 이야기』'), '어느 창이 고센일까?'),close);
      const content=el('div',{class:'hw-body'});
      const work=el('div',{class:'hw-work'});
      const status=el('p',{class:'hw-result',role:'status'});
      const guide=el('p',{class:'hw-hint'});
      const scene=canvas(W,H);scene.tabIndex=0;
      scene.setAttribute('role','group');
      scene.setAttribute('aria-label','창가 관찰 · 좌우로 밀거나 방향키로 움직여요. 위아래로 초점을 바꾸고 Enter로 찍어요.');
      const board=el('div',{class:'hw-board'},scene);
      const pan=el('input',{type:'range',min:0,max:100,step:1,'aria-label':'창을 보는 위치'});
      const left=button('첫 창',()=>change(0)),right=button('둘째 창',()=>change(1));
      const snap=button('사진 찍기',capture,'hw-snap');
      const compare=button('견주기',()=>showAlbum(true),'hw-compare');
      const visits=el('div',{class:'hw-switch'},left,right,compare);
      const focuses=levels.map((label,d)=>button(label,()=>focus(d)));
      const lens=el('div',{class:'hw-levels',role:'group','aria-label':'초점 맞추기'},...focuses);
      const strip=el('div',{class:'hw-pan'},pan,snap);
      const rack=el('div',{class:'hw-rack'},board,strip);
      function save(){
        p.hailWindows=s;
        if(s.solved)p.hailMatch={...s,shots:s.shots.map(row=>row.slice()),aim:s.aim.slice()};
        app.save();
      }
      function ready(){return !!layers[0]&&!!layers[1];}
      function aim(){return s.aim[s.v];}
      function offset(){
        const target=rangeGoal[s.d][actual(s,s.v)]-W/2;
        return (flipped(s,s.v)?-target:target)-(aim()-50)*travel[s.d]/50;
      }
      function found(){return Math.abs(offset())<=radius;}
      function request(){
        if(animation||!ready())return;
        animation=requestAnimationFrame(()=>{
          animation=0;if(!dialog.open)return;
          draw(scene,layers[actual(s,s.v)],s.d,aim(),flipped(s,s.v),{radius,found:found()});
        });
      }
      function prompt(){
        if(found())return names[s.d][actual(s,s.v)]+' · '+(has(s,s.v,s.d)?'이미 찍었어요.':'찍어 볼까요?');
        if(young)return (offset()<0?'왼쪽':'오른쪽')+'을 짚어요.';
        if(s.d===0)return '흙 위에 둥글고 밝은 것이 있나요?';
        if(s.d===1)return '앞쪽의 굵은 보리 줄기를 눈으로 따라가요.';
        return '지평선 가까운 나무를 찾아요.';
      }
      function count(v){return s.shots[v].filter(Number.isFinite).length;}
      // 흙·이삭·먼 곳 모두 단서가 된다. 우박은 들의 나무도 꺾었다 (출 9:25).
      function total(){return Number(pair(s,0))+Number(pair(s,1))+Number(pair(s,2));}
      function need(){return older?2:1;}
      function sync(message=''){
        pan.value=aim();pan.setAttribute('aria-valuetext',levels[s.d]+' · 왼쪽부터 '+aim()+'%');
        [left,right].forEach((b,v)=>{
          b.setAttribute('aria-pressed',String(s.v===v));b.textContent=(v?'둘째':'첫')+' 창 '+count(v);
        });
        focuses.forEach((b,d)=>{
          b.setAttribute('aria-pressed',String(s.d===d));b.textContent=(has(s,s.v,d)?'✓ ':'')+levels[d];
        });
        compare.textContent='견주기 '+total()+'/'+need();
        if(total()>=need())compare.textContent='견주기 ✓';
        const tip=message||prompt();
        if(status.textContent!==tip)status.textContent=tip;
        const brief=has(s,s.v,s.d)&&!has(s,1-s.v,s.d)?'옆 창에서도 '+levels[s.d]+' 사진을 찍어요.':
          total()>=need()?'견주기를 열고 고센을 골라요.':
          older?'흙, 이삭, 먼 곳 가운데 두 가지를 두 창에서 각각 찍어요.':'흙이나 이삭, 먼 곳을 두 창에서 찍어요.';
        guide.textContent=brief+' '+(young?'그림을 짚어요.':'그림을 짚거나 옆으로 밀어요.');
        request();
      }
      function focus(d){
        s.d=clamp(d,0,2);sync();save();
      }
      function move(to,finish){
        s.aim[s.v]=clamp(Math.round(to),0,100);sync();if(finish)save();
      }
      function change(v){
        s.v=v;sync();save();
      }
      function explore(message='',focusBack=false){
        set(work,[visits,lens,guide,status]);set(content,[rack,work]);
        content.className='hw-body';sync(message);
        if(focusBack)scene.focus({preventScroll:true});
      }
      function capture(){
        if(!ready())return;
        if(!found()){
          const side=offset()<0?'왼쪽':'오른쪽';
          const miss=s.d===0?'빛만 보면 물과 돌을 헷갈려요.':s.d===1?'작은 줄기는 모양이 잘 안 보여요.':'먼 나무는 작아서 잘 안 보여요.';
          status.textContent=young?side+'에서 더 찾아봐요.':miss+' '+side+'을 살펴봐요.';
          return;
        }
        s.shots[s.v][s.d]=aim();save();shutter();
        sync(notes[s.d][actual(s,s.v)]);
      }
      function keyboard(e){
        if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)capture();return;}
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
        e.preventDefault();
        if(e.key==='ArrowUp'||e.key==='ArrowDown')focus(s.d+(e.key==='ArrowUp'?1:-1));
        else move(e.key==='Home'?0:e.key==='End'?100:aim()+(e.key==='ArrowRight'?5:-5),true);
      }
      scene.addEventListener('keydown',keyboard);
      pan.addEventListener('input',()=>move(+pan.value,false));pan.addEventListener('change',save);
      pan.addEventListener('keydown',e=>{if(e.key==='Enter')keyboard(e);});
      scene.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0||!ready())return;
        const r=scene.getBoundingClientRect();
        drag={id:e.pointerId,start:e.clientX,u:(e.clientX-r.left)/r.width-.5,rate:50*W/(r.width*travel[s.d]),aim:aim()};
        scene.setPointerCapture(e.pointerId);
      });
      scene.addEventListener('pointermove',e=>{
        if(e.pointerId===drag?.id&&Math.abs(drag.start-e.clientX)>5){
          drag.moved=true;move(drag.aim+(drag.start-e.clientX)*drag.rate,false);
        }
      });
      scene.addEventListener('pointerup',e=>{
        if(e.pointerId!==drag?.id)return;
        if(!drag.moved)move(drag.aim+drag.u*W/travel[s.d]*50,false);
        drag=null;save();
      });
      scene.addEventListener('lostpointercapture',e=>{if(e.pointerId===drag?.id){drag=null;save();}});
      function showAlbum(focusBack){
        content.className='hw-body hw-album';
        const match=total()>=need(),done=!!s.solved;
        const explain=el('p',{class:'hw-hint'},done?'우박이 내리지 않은 곳은 고센이에요. · 출 9:26':
          match?'우박이 내리지 않은 고센은 어느 창일까요?':
          older?'흙, 이삭, 먼 곳 가운데 두 가지를 각각 두 창에서 찍어야 견줄 수 있어요.':'두 창에서 똑같이 흙이나 이삭, 먼 곳을 찍어 봐요.');
        const line=el('div',{class:'hw-guess'});
        const info=el('p',{class:'hw-result',role:'status'});
        const back=button('창가로',()=>explore('',true));
        line.append(back);
        if(match&&!done){
          for(let v=0;v<=1;v++)line.append(button((v?'둘째':'첫')+' 창 선택',()=>{
            if(s.hail===v){
              info.textContent=pair(s,0)?'흙 위 흰 알이 우박이에요. 반대편에는 무엇이 있나요?':
                pair(s,1)?'아래로 꺾인 이삭이 있는 곳이에요. 두 줄기를 다시 견줘요.':'나무가 꺾여 쓰러진 곳이에요. 두 창의 나무를 다시 견줘요.';
              return;
            }
            s.solved=true;
            save();showAlbum(true);
          }));
        }
        if(done){
          const next=button('다시 견주기',()=>{
            const prior=s;
            s=start(!s.d);s.hail=1-prior.hail;s.mirror=1-prior.mirror;
            save();explore('기록 순서를 바꿨어요. 다시 찾아봐요.',true);
          });
          line.append(next);
          info.textContent=(s.hail?'첫':'둘째')+' 창이 고센이에요. 사진을 탐험 일지에 남겼어요.';
        }
        const grid=album(s,layers,true);
        if(!grid.childNodes.length)grid.append(el('p',{},'아직 보관한 사진이 없어요.'));
        set(content,[explain,grid,line,...(match?[info]:[])]);
        if(grid.scrollHeight>grid.clientHeight){
          grid.tabIndex=0;
          grid.setAttribute('role','region');
          grid.setAttribute('aria-label','사진 모음 · 위아래로 더 보기');
        }
        dialog.scrollTop=0;
        if(focusBack)back.focus({preventScroll:true});
      }
      dialog.append(header,content);
      content.append(el('p',{},'두 창을 열고 있어요.'));
      tools.append(dialog);
      dialog.addEventListener('close',()=>{
        cancelAnimationFrame(animation);drag=null;dialog.remove();updateEntry();
        if(entry.isConnected){entry.focus({preventScroll:true});entry.scrollIntoView({block:'nearest'});}
      },{once:true});
      openMediaDialog(dialog);
      function prepare(){
        animation=0;if(!dialog.open)return;
        layers.push(meadow(!layers.length));
        if(!ready()){animation=requestAnimationFrame(prepare);return;}
        if(s.solved)showAlbum(false);
        else{
          const carry=view==='field'?(ice?'흰 알':marks.barley?'보리 이삭':''):marks.crop?'고센의 보리':'';
          save();explore(carry&&!count(0)&&!count(1)?'찍어 둔 '+carry+'도 찾아봐요.':'');
        }
      }
      animation=requestAnimationFrame(prepare);
    }
    return entry;
  }
  BO.hailWindow={trigger,journal};
})();
