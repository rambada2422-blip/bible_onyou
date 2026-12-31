/* 출애굽기 탐험 · 만나, 시내산, 성막. 상태에는 그림을 그리는 데 필요한 수와 배열만 보관한다. */
(() => {
  'use strict';
  const games = window.EX10 = window.EX10 || {};
  const clamp = (a,b,x) => Math.max(a,Math.min(b,x));
  const pick = n => Math.floor(Math.random()*n);
  const shuffle = list => {
    for (let i=list.length-1;i>0;i--) {
      const j=pick(i+1); [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  };
  const range = n => Array.from({length:n},(_,i)=>i);
  const TAU = Math.PI*2;

  function mount(host, name, html, css) {
    const root = document.createElement('div');
    root.className = 'exCamp '+name;
    const style = document.createElement('style');
    style.textContent = `
.exCamp{position:absolute;inset:0;isolation:isolate;overflow:hidden;line-height:1.3;user-select:none;-webkit-user-select:none;
  color:#fffbeb;background:#1c2a42;container-type:size;font-family:inherit;word-break:keep-all;text-align:center}
.exCamp *{box-sizing:border-box}
.exCamp button{appearance:none;color:inherit;display:flex;align-items:center;justify-content:center;font:inherit;
  touch-action:manipulation;cursor:pointer;outline-offset:-3px;border:none;padding:0;background:none;margin:0;min-width:0;min-height:0}
.exCamp button:focus-visible,.exCamp [tabindex]:focus-visible{outline:3px solid #75fbf0;outline-offset:-3px}
.exCamp button:active{filter:brightness(1.12)}
.exCamp button[disabled]{opacity:1;cursor:default}
.exCamp canvas{display:block}
.exCamp .ecSky{position:absolute;inset:0;width:100%;height:100%;z-index:-2;pointer-events:none}
.exCamp .ecCard{background:linear-gradient(140deg,#233952f2,#101a33ed);border:1px solid #ffecad6b;border-radius:17px;
  box-shadow:inset 0 1px #fff1,0 5px 16px #2813252b;color:#fff7df}
.exCamp b,.exCamp strong{font-weight:800}
.exCamp .ecWarm{color:#ffda83}
.exCamp .ecSR{position:absolute;overflow:hidden;width:1px;height:1px;clip-path:inset(50%)}
.exCamp [hidden]{display:none!important}
/* 아침의 역광과 산의 달빛, 공방의 금빛 가장자리 */
.exCamp.ecManna::before,.exCamp.ecSinai::before,.exCamp.ecLoom::before{
 content:"";position:absolute;inset:0;pointer-events:none;z-index:-1}
.exCamp.ecManna::before{background:
 radial-gradient(ellipse at 32% 22%,#fffbd777,transparent 22%),
 linear-gradient(114deg,transparent 28%,#ffe48429 33%,transparent 39%,#ffeb971c 42%,transparent 53%),
 radial-gradient(ellipse at 52% 50%,transparent 47%,#872e3040 100%)}
.exCamp.ecSinai::before{background:
 radial-gradient(ellipse at 74% 28%,#fff6c740,transparent 24%),
 radial-gradient(ellipse at 41% 41%,transparent 37%,#080f38a1 98%),
 linear-gradient(160deg,#779de71f 25%,transparent 56%,#63327d59)}
.exCamp.ecLoom::before{background:
 repeating-linear-gradient(45deg,#f5b86c0d 0 1px,transparent 1px 4px),
 repeating-linear-gradient(-45deg,#2a0b2a18 0 1px,transparent 1px 4px),
 radial-gradient(ellipse at 48% 44%,#ffd78b35,transparent 53%,#1b092879 100%)}
.exCamp.ecManna .ecField{filter:drop-shadow(0 3px 2px #64273442)}
.exCamp.ecSinai button.ecTile::before{border:1px solid #aa64244d;
 box-shadow:inset 0 2px #fff9,0 1px #fff7;pointer-events:none}
.exCamp.ecSinai button.ecTile:not(.ecDone)::after{content:"";position:absolute;inset:0;
 background:linear-gradient(136deg,#fff5,transparent 32%,transparent 69%,#b2612117);
 border-radius:inherit;pointer-events:none}
.exCamp.ecSinai button.ecBack::before{border:1.5px solid #f2c88e99;
 background:repeating-linear-gradient(-45deg,#ffedbe0e 0 2px,transparent 2px 12px);
 box-shadow:inset 0 0 0 3px #14203d40,inset 0 0 0 4px #efd38a45}
.exCamp.ecSinai .ecTile svg{filter:drop-shadow(0 4px 1px #6d331c30) drop-shadow(0 -1px #fffa)}
.exCamp.ecLoom .ecCloth .ecCell:not(.ecBlank)::before{content:"";position:absolute;inset:0;
 pointer-events:none;background:
 repeating-linear-gradient(135deg,#fff2 0 1px,transparent 1px 4px,#31052c1a 4px 5px,transparent 5px 8px),
 linear-gradient(115deg,#fff2,transparent 40%,#2a092520);
 box-shadow:inset 1px 2px #fff3,inset -1px -2px #2c0a282b}
.exCamp.ecLoom .ecRod{box-shadow:0 3px 5px #20061494,inset 0 2px 2px #ffdc7ca1,inset 0 -2px #3a102180}
.exCamp.ecLoom .ecSpool svg{filter:drop-shadow(0 4px 2px #16091d80)}
.exCamp.ecLoom button.ecSpool:not([aria-pressed=true]){
 background:radial-gradient(ellipse at 42% 28%,#824857,#43253cee 67%,#2c162e);
 box-shadow:inset 0 2px #ffd99d47,inset 0 -4px #25102270,0 4px 5px #24102554}

@media(prefers-reduced-motion:reduce){.exCamp *{transition:none!important;animation:none!important}}`+css;
    root.innerHTML=html;
    root.append(style); host.append(root);
    const ctrl = new AbortController();
    const on = (el, event, fn, options={}) => el.addEventListener(event, e=>{
      if (!host.inert && !host.closest('[inert]')) fn(e);
    }, {...options,signal:ctrl.signal});
    const observer = new ResizeObserver(()=>resize());
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let resize = ()=>{};
    return {root,on, $:sel=>root.querySelector(sel), motion,
      layout(fn){resize=fn;observer.observe(root);fn();},
      destroy(){observer.disconnect();ctrl.abort();root.remove();}
    };
  }

  // 원경은 크기가 바뀔 때만 다시 그린다. 세로·가로 화면마다 산과 야영지 배치를 다시 잡는다.
  function sizeCanvas(canvas,w,h) {
    const d = Math.min(window.devicePixelRatio||1,1.65,1600/Math.max(1,w,h));
    canvas.width=Math.ceil(w*d); canvas.height=Math.ceil(h*d);
    const g=canvas.getContext('2d');
    g.setTransform(d,0,0,d,0,0);
    g.lineJoin='round';g.lineCap='round';
    return g;
  }
  function grad(g,y1,y2,...colors) {
    const f=g.createLinearGradient(0,y1,0,y2);
    colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));
    return f;
  }
  function fill(g,color) { g.fillStyle=color; g.fill(); }
  function line(g,color,w) {g.strokeStyle=color;g.lineWidth=w;g.stroke();}
  function ellipse(g,x,y,rx,ry,c,rot=0) {
    g.beginPath();g.ellipse(x,y,rx,ry,rot,0,TAU);fill(g,c);
  }
  function poly(g,c,...a) {
    g.beginPath();g.moveTo(a[0],a[1]);
    for(let j=2;j<a.length;j+=2)g.lineTo(a[j],a[j+1]);
    g.closePath();fill(g,c);
  }
  function spark(g,x,y,r,c) {
    poly(g,c,x,y-r,x+r*.19,y-r*.21,x+r*.77,y,x+r*.19,y+r*.19,x,y+r,x-r*.18,y+r*.21,x-r*.79,y,x-r*.15,y-r*.15);
  }
  function tent(g,x,y,r,side) {
    g.save();g.translate(x,y);g.scale(side*r/100,r/100);
    ellipse(g,4,1,57,6,'#43192d44');
    poly(g,'#633344',-47,0,-17,-46,19,-1);
    poly(g,'#f5b672',-52,-2,-17,-46,-29,-6,-36,0);
    poly(g,'#f7cd84',-17,-46,14,-39,53,-4,13,1);
    poly(g,'#af4954',-12,-45,-3,-43,30,-1,20,0);
    poly(g,'#bd805b',2,-42,11,-40,47,-4,40,-3);
    poly(g,'#6b3d48',13,0,53,-5,43,1,17,3);
    poly(g,'#f2b274',-17,-40,-22,-1,-17,1,-16,-25,7,0,15,0);
    g.beginPath();g.moveTo(-17,-50);g.lineTo(-17,0);g.moveTo(10,-39);g.lineTo(60,-1);
    line(g,'#733d3b',1.9);g.restore();
  }
  function palm(g,x,y,r,tilt) {
    g.save();g.translate(x,y);g.scale(r/90,r/90);g.rotate(tilt);
    g.beginPath();g.moveTo(-4,0);g.quadraticCurveTo(3,-40,-2,-73);g.lineTo(2,-73);g.quadraticCurveTo(7,-40,5,0);fill(g,'#703c37');
    for(let i=0;i<10;i++) {
      const dx=(i%2?1:-1)*(18+24*Math.sin(i*1.12)**2), dy=(i-4)*4;
      g.beginPath();g.moveTo(0,-71);g.quadraticCurveTo(dx*.56,-94+dy,dx,-69+dy*1.26);
      g.quadraticCurveTo(dx*.5,-79+dy,0,-71);fill(g,['#335955','#25504f','#617247','#8a803c'][i%4]);
    }
    g.restore();
  }
  function scene(canvas,w,h,mountain) {
    const g=sizeCanvas(canvas,w,h);
    const unit=Math.min(w,h), horizon=mountain ? 0.6*h:.39*h;
    let seed=15004;
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    g.fillStyle=mountain ? grad(g,0,h,'#0f2444','#56639b','#ed9372','#78435b') :
      grad(g,0,horizon,'#477eac','#f09b76','#ffe9a6');
    g.fillRect(0,0,w,h);
    const sunX=w*(mountain ? 0.7:.32),sunY=horizon*(mountain ? 0.55:.48),sr=unit*(mountain ? 0.121:.087);
    let glow=g.createRadialGradient(sunX,sunY,0,sunX,sunY,unit*.56);
    glow.addColorStop(0,mountain?'#fff1bde1':'#fffcbb');glow.addColorStop(.4,'#ffcb7766');glow.addColorStop(1,'#ffbe6200');
    g.fillStyle=glow;g.fillRect(0,0,w,horizon);
    if(!mountain) {
      for(let i=0;i<14;i++) {
        const a=i*TAU/14;
        poly(g,'#ffffe51c',sunX,sunY,sunX+Math.cos(a)*w,sunY+Math.sin(a)*w,
          sunX+Math.cos(a+.11)*w,sunY+Math.sin(a+.11)*w);
      }
    }
    ellipse(g,sunX,sunY,sr,sr,mountain?'#ffebcb':'#fff9cf');
    if(mountain)for(let i=0;i<70;i++) spark(g,w*rand(),horizon*rand(),.7+rand()*2,'#fff4c2bf');
    for(let i=0;i<10;i++) {
      let x=rand()*w,y=horizon*(.17+.52*rand());
      for(let j=0;j<6;j++)ellipse(g,x+unit*.04*j,y+rand()*unit*.01,unit*(.08+rand()*.065),unit*(.007+rand()*.016),mountain?'#b9b7ef21':'#fff0c033');
    }
    for(let k=0;k<3;k++) {
      const n=mountain?23:17, base=horizon*(.78+k*.09);
      let prev=0;
      for(let i=0;i<=n;i++){
        const x=w*i/n;
        const ridge=base-(.05+rand()*.24)*horizon*(.47+.66*Math.abs(i/n-.5)*2);
        const c=mountain?['#8480a6','#665f8a','#464266'][k]:['#d78c73','#b96255','#8f504f'][k];
        poly(g,c,x-w/n,prev,x,ridge,x,horizon,x-w/n,horizon);
        poly(g,'#ffdb9e2a',x-w/n,prev,x-w/n+.5*w/n,(prev+ridge)/2,x-2*w/n,horizon);
        prev=ridge;
      }
    }
    if (mountain) {
      g.save();g.translate(.48*w,horizon);g.scale(unit/480,horizon/260);
      poly(g,'#483655',-290,0,-155,-102,-132,-96,-51,-216,-26,-220,-7,-245,8,-243,41,-189,82,-174,118,-96,193,-75,254,0);
      poly(g,'#ad7280',-7,-245,8,-243,41,-189,82,-174,95,-142,40,-176,9,-180);
      poly(g,'#72506d',-7,-245,9,-180,29,-172,75,-91,16,-124,-18,-174);
      poly(g,'#342e51',-112,0,-82,-121,-51,-216,-26,-220,-54,-155,-23,-189,1,-98,59,-48,87,0);
      poly(g,'#7f526c',-188,0,-86,-137,-125,-49,-61,-123,-145,0);
      for(let p=0;p<18;p++)ellipse(g,-154+p*14,-176+Math.sin(p*.37)*21,34+rand()*54,6+rand()*13,'#d2b6cc38');
      g.restore();
    }
    g.fillStyle=mountain ? grad(g,horizon,h,'#343556','#171e34') : grad(g,horizon,h,'#ffd992','#e49c62','#b56149');
    g.fillRect(0,horizon-1,w,h-horizon+1);
    if(!mountain) {
      for(let j=0;j<9;j++)tent(g,(j<5 ? 0.025+j*.085:.74+(j-5)*.078)*w,horizon+unit*(rand()*.046-.014),unit*(.085+rand()*.07),j%2?1:-1);
      palm(g,w*.075,horizon+.04*unit,.19*unit,.11);
      palm(g,w*.94,horizon+.047*unit,.225*unit,-.2);
      palm(g,w*.895,horizon+.058*unit,.145*unit,.11);
      for(let j=0;j<400;j++) {
        const p=rand(), x=rand()*w,y=horizon+(h-horizon)*p;
        ellipse(g,x,y,.4+rand()*unit*.028,p*1.15+.22,j%4?'#ffe2a044':'#93412b32');
      }
      for(let i=0;i<34;i++){
        const x=w*(i%2?rand()*.051:.96+rand()*.04), y=horizon+rand()*(h-horizon), l=unit*(.016+rand()*.041);
        ellipse(g,x,y,l*.86,l*.21,'#7237383d');
        for(let j=0;j<5;j++){
          const dx=l*(j-2)*.31;
          poly(g,j%2?'#976033':'#806737',x,y,x+dx*.71-l*.2,y-l*.54,x+dx*1.88,y-l*(.28+.72*rand()));
        }
      }
    }
    let shade=g.createRadialGradient(.5*w,h*.48,unit*.24,.5*w,h*.5,Math.hypot(w,h)*.53);
    shade.addColorStop(0,'#170c2500');shade.addColorStop(1,mountain?'#160f26ab':'#43153157');
    g.fillStyle=shade;g.fillRect(0,0,w,h);
  }

  // 만나 한 무더기는 한 사람의 하루 몫을 나타내는 게임 기호다.
  games[7] = function(host,api,s) {
    const ui=mount(host,'ecManna',`
      <canvas class="ecSky" aria-hidden="true"></canvas>
      <canvas class="ecField" tabindex="0" aria-label="바구니를 옮겨 흰 만나를 모으세요. 화면을 누르거나 좌우 방향키를 쓰세요."></canvas>
      <div class="ecCard ecNeed" aria-live="polite">
        <div class="ecDate"></div>
        <div class="ecNeedText"><strong></strong><div class="ecGrains"></div></div>
        <div class="ecCount"></div>
      </div>
      <div class="ecNotice"></div>
      <div class="ecCatch"></div>
      <div class="ecRest ecCard" hidden><b></b><span></span></div>`,`
.exCamp.ecManna{background:#ffd791}
.exCamp .ecField{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:ew-resize}
.exCamp .ecNeed{position:absolute;left:50%;transform:translateX(-50%);top:2.2%;width:min(94%,540px);padding:8px 12px;
 display:flex;align-items:center;justify-content:space-between;gap:9px;pointer-events:none}
.exCamp .ecDate{font-size:clamp(12px,3.9cqw,16px);font-weight:bold;color:#ffda8a;white-space:nowrap}
.exCamp .ecNeedText{flex:1;min-width:0;display:grid;gap:6px}
.exCamp .ecNeedText strong{font-size:clamp(13px,4cqw,17px);white-space:nowrap}
.exCamp .ecGrains{display:flex;gap:4px;height:7px}
.exCamp .ecGrains i{background:#ffffff32;flex:1;border-radius:5px}
.exCamp .ecGrains .isFull{background:linear-gradient(#fffadf,#f9b956);box-shadow:0 0 6px #ffd86e76}
.exCamp .ecCount{font-weight:900;font-size:clamp(16px,4.7cqw,21px);white-space:nowrap;color:#86f1d8}
.exCamp .ecNotice,.exCamp .ecCatch{position:absolute;left:50%;transform:translateX(-50%);font-weight:800;
 padding:4px 12px;color:#fff8df;background:#402539d6;border:1px solid #fff4ce59;border-radius:999px;
 font-size:clamp(12px,3.5cqw,14px);white-space:nowrap;pointer-events:none}
.exCamp .ecNotice{top:calc(2.2% + 64px)}
.exCamp .ecCatch{bottom:1.9%;background:#2d283edd;min-width:98px}
.exCamp .ecRest{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:grid;gap:7px;padding:14px 18px;
 min-width:min(290px,90%);background:#251f38ef;pointer-events:none}
.exCamp .ecRest b{color:#ffda8a;font-size:clamp(18px,5.2cqw,24px)}
.exCamp .ecRest span{font-size:14px}
@container (max-height:410px) {
 .exCamp .ecNeed{padding:5px 10px;width:min(63%,430px);left:2%;transform:none;border-radius:12px}
 .exCamp .ecNeedText{gap:3px}.exCamp .ecGrains{height:5px}
 .exCamp .ecNotice{top:4%;right:2%;left:auto;transform:none;font-size:12px}
 .exCamp .ecCatch{font-size:12px;bottom:1%;padding:2px 10px}
}`);
    const {$,on,root}=ui, field=$('.ecField'), card=$('.ecRest');
    const levels=[
      [3,3.05,1.78,0,0,'첫 이슬'],[3,2.82,1.7,.13,0,'작은 돌멩이'],
      [4,2.72,1.52,.15,0,'넓어진 들판'],[4,2.55,1.5,.16,.04,'살랑이는 바람'],
      [4,2.43,1.38,.18,.05,'바쁜 아침'],[5,2.53,1.36,.17,.03,'다섯 갈래 길'],
      [5,2.4,1.34,.19,.06,'바람 부는 들판'],[5,2.28,1.29,.2,.045,'이른 햇살'],
      [5,2.18,1.23,.2,.06,'빠른 발걸음'],[5,2.07,1.18,.22,.072,'마지막 아침']
    ];
    const familyNames=['햇살','새싹','샘물','들꽃','별빛'];
    let g,w,h,unit,stage=api.stage(),notice=0,burst=0;
    const config=()=>levels[stage-1];
    const lane=(i,n)=>(i+.5)/n;
    if (!s.day) Object.assign(s,{day:1,week:1,count:0,need:2,people:2,items:[],x:.5,aim:.5,combo:0,
      next:.58,mode:'field',delay:0,lastRock:false,collected:0,house:0,lastLane:-1});
    function hint(){
      const info=s.day===6?'여섯째 날은 두 배로 모아요.':s.day===7?'일곱째 날은 만나를 거두지 않아요.':'흰 만나 한 무더기가 한 사람의 하루 몫이에요.';
      api.hint(s.day>=6?info:stage>1?'흰 만나를 받고 갈색 돌을 피해요.':s.collected?info:'화면을 눌러 바구니로 흰 만나를 받아요.');
    }
    function display() {
      $('.ecDate').textContent=s.day+'일째';
      $('.ecNeedText strong').textContent=s.day===7?'안식일':familyNames[s.house]+' 가족 '+s.people+'명'+(s.day===6?' × 2':'');
      $('.ecCount').textContent=s.day===7?'쉼':s.count+' / '+s.need;
      $('.ecGrains').innerHTML=range(s.day===7?1:s.need).map(i=>'<i class="'+(i<s.count?'isFull':'')+'"></i>').join('');
      $('.ecNotice').textContent=s.week+'주 · '+config()[5];
      $('.ecCatch').textContent=s.combo>=2?s.combo+'번 연속 성공':s.collected+'몫 모았어요';
      card.hidden=s.mode==='field';
      const rest=s.mode==='rest';
      card.querySelector('b').textContent=rest?'일곱째 날은 안식일':'딱 맞게 모았어요!';
      card.querySelector('span').textContent=rest?'만나를 거두지 않고 함께 쉬어요.':s.day===6?'내일 먹을 몫까지 준비했어요.':familyNames[s.house]+' 가족에게 '+s.need+'몫을 나눠요.';
    }
    function spawn(start=false) {
      const [n,,,bad,wind]=config();
      let i=pick(n);
      if(i===s.lastLane)i=(i+1+pick(n-1))%n;
      const stone=!start&&!s.lastRock&&Math.random()<bad;
      s.items.push({x:lane(i,n),p:start ? 0.51:0,stone,sway:wind*(pick(2)?1:-1)});
      s.lastLane=i;s.lastRock=stone;
    }
    function nextDay() {
      if(++s.day>7){s.day=1;s.week++;}
      s.items=[];s.next=.72;s.count=0;
      if(s.day===7) {s.mode='rest';s.delay=4.2;api.fx('win');}
      else {
        s.house=(s.house+1+pick(4))%5;
        s.people=2+pick(stage<3?2:stage<7?3:4);
        s.need=s.people*(s.day===6?2:1); s.mode='field';move(s.aim);spawn(true);
      }
      display();hint();
    }
    function move(x) {
      if (s.mode!=='field')return;
      const n=config()[0];
      s.aim=lane(clamp(0,n-1,Math.floor(x*n)),n);
    }
    function pointer(e) {const b=field.getBoundingClientRect();move((e.clientX-b.left)/b.width);}
    on(field,'pointerdown',e=>{if(!e.isPrimary)return;field.setPointerCapture(e.pointerId);pointer(e);});
    on(field,'pointermove',e=>{if(e.isPrimary && field.hasPointerCapture(e.pointerId))pointer(e);});
    on(window,'keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight','a','d','A','D'].includes(e.key))return;
      e.preventDefault();move(s.aim+(/Left|^a$/i.test(e.key)?-1:1)/config()[0]);
    });
    function drawFood(x,y,r,rock) {
      g.save();g.translate(x,y);g.scale(r,r);
      ellipse(g,0,.6,1.03,.225,'#602e3441');
      if(rock) {
        poly(g,'#462633',-1,.45,-.86,-.34,-.4,-.83,.42,-.7,.89,-.24,1,.43,.5,.67,-.5,.66);
        poly(g,'#965e50',-.91,.28,-.73,-.28,-.38,-.71,.39,-.62,.79,-.21,.16,.19);
        poly(g,'#bb8a70',-.76,-.28,-.37,-.72,.4,-.63,.02,-.31);
        poly(g,'#713e37',-.9,.31,.08,.16,.52,.49,-.41,.54);
      }else{
        const aura=g.createRadialGradient(0,0,0,0,0,1.58);aura.addColorStop(0,'#fffbd6dd');aura.addColorStop(1,'#fdf68900');
        ellipse(g,0,0,1.58,1.58,aura);
        for(const [a,b,t] of [[-.55,-.1,.45],[.39,-.2,.5],[0,-.51,.49],[-.29,.24,.5],[.53,.24,.44],[.11,.07,.44]]){
          ellipse(g,a,b,t,t*.86,'#cda562');ellipse(g,a,b-.075,t*.93,t*.79,'#fff2cd');
          ellipse(g,a-.08,b-.18,t*.68,t*.51,'#fff');
        }
        spark(g,.81,-.83,.49,'#fff');spark(g,-.82,-.64,.26,'#fff9d8');
      }
      g.restore();
    }
    function drawBasket(x,y,r){
      g.save();g.translate(x,y);g.scale(r/70,r/70);
      ellipse(g,0,42,72,10,'#642e3f46');
      ellipse(g,0,0,69,17,'#6b3028');
      if(s.count)for(let a=-3;a<=3;a++)ellipse(g,a*14,3-Math.min(1,s.count/s.need)*10+Math.abs(a)*2.2,11,8,'#fff4d2');
      g.beginPath();g.moveTo(-69,0);g.quadraticCurveTo(0,21,69,0);g.lineTo(52,36);
      g.quadraticCurveTo(0,54,-52,36);g.closePath();fill(g,grad(g,0,44,'#a95329','#f8b94e','#9b4928'));line(g,'#692e2d',3);
      g.save();g.clip();
      for(let k=-5;k<6;k++) {
        g.beginPath();g.moveTo(k*12,-1);g.lineTo(k*8,47);line(g,'#87422d',5);line(g,'#ffcf63',2);
      }
      for(let k=0;k<4;k++){
        g.beginPath();g.moveTo(-68,k*8+6);g.quadraticCurveTo(0,k*8+24,68,k*8+6);
        line(g,'#823b2e',4);line(g,'#f9c261',1.8);
      }
      g.restore();
      g.beginPath();g.moveTo(-69,-1);g.quadraticCurveTo(0,20,69,-1);line(g,'#803729',11);line(g,'#ffce72',6);
      poly(g,'#983f27',-13,9,0,4,13,9,10,32,0,39,-10,32);
      poly(g,'#217275',-10,9,0,6,10,9,8,30,0,36,-8,30);spark(g,0,20,10,'#ffe49f');
      g.restore();
    }
    const itemX=i=>clamp(.06,.94,i.x+i.sway*Math.sin(i.p*Math.PI*1.2));
    function render(){
      if(!g)return;
      g.clearRect(0,0,w,h);
      const n=config()[0], by=h*.792;
      const radius=Math.min(unit*.128,w/n*.43,73);
      for(let j=0;j<n;j++){
        const x=lane(j,n)*w;
        if (Math.abs(s.aim*w-x)<w/n*.47) {
          poly(g,grad(g,h*.42,by,'#ffedaa03','#fff4c655'),x-w/n*.29,h*.4,x+w/n*.29,h*.4,x+w/n*.47,by,x-w/n*.47,by);
        }
        ellipse(g,x,by+3,radius*.96,radius*.18,'#70373055');
        g.setLineDash([4,6]);line(g,'#ffdda4ab',1.75);g.setLineDash([]);
      }
      for (const food of s.items) {
        const x=itemX(food)*w,y=h*(.316+food.p*.476);
        drawFood(x,y,Math.min(29,unit*.062,w/n*.21)*(.64+.47*food.p),food.stone);
      }
      drawBasket(s.x*w,by,radius);
      if(burst>0&&!ui.motion.matches)for(let j=0;j<7;j++){
        let a=TAU*j/7;
        spark(g,s.x*w+Math.cos(a)*radius*(1-burst),by+Math.sin(a)*radius*(1-burst)-radius*(1-burst),burst*8,'#fff2a4');
      }
    }
    if(s.mode==='field'&&!s.items.length){move(s.aim);spawn(true);}
    ui.layout(()=>{
      w=root.clientWidth;h=root.clientHeight;if(!w||!h){g=null;return;}
      unit=Math.min(w,h);scene($('.ecSky'),w,h,false);g=sizeCanvas(field,w,h);render();
    });
    display();hint();
    return {destroy:ui.destroy,tick(dt){
      if(stage!==api.stage()) {
        stage=api.stage();
        const n=config()[0];
        for(const i of s.items)i.x=lane(Math.min(n-1,Math.floor(i.x*n)),n);
        move(s.aim); display();hint();
      }
      if(s.mode!=='field'){s.delay-=dt;if(s.delay<=0)nextDay();render();return;}
      const [n,travel,gap]=config();
      if (notice>0 && (notice-=dt)<=0)display();
      burst=Math.max(0,burst-dt*2.35);
      s.x+=clamp(-dt*2.42,dt*2.42,s.aim-s.x);
      s.next-=dt;
      if(s.next<=0){s.next+=gap;spawn();}
      for (const item of s.items)item.p+=dt/travel;
      const item=s.items[0];
      if(item&&item.p>=.935) {
        const caught=Math.abs(itemX(item)-s.x)<.46/n;
        if(caught||item.p>1.065) {
          s.items.shift();
          if(caught&&!item.stone) {
            s.count++;s.combo++;s.collected++;burst=1;
            api.add(3+(s.combo%5===0?2:0));
            if(s.count===s.need){
              api.add(7);s.mode='share';s.delay=1.25;s.items=[];api.fx('win');
            } else api.fx('good');
            display();
          } else if (caught||!item.stone) {
            s.combo=0;notice=.95;
            $('.ecCatch').textContent=caught?'돌멩이는 피해요':'다음 만나를 받아요';
            if(caught)api.fx('bad');
          }
        }
      }
      render();
    }};
  };

  // 출 19~20의 장면과 말씀을 연결하는 그림들. 재생 순서는 기억 놀이용이다.
  const pictures=[
    ['장막','19:2','백성이 산 앞에 장막을 쳤어요.',
      '<path fill="#bd573d" d="M8 66 37 18 66 24 94 67 57 72Z"/><path fill="#f1ab49" d="M37 18 66 24 94 67 57 72Z"/><path fill="#fff2c7" d="m46 20 9 2 25 46-9 2Z"/><path fill="#5d3540" d="M20 67 37 33 50 70Z"/><path d="M37 13v11M66 19v6M62 64l-3 11M91 61l4 10"/>'],
    ['번개','19:16','산 위에 우레와 번개가 있었어요.',
      '<path fill="#6b7fa6" d="M20 48a12 12 0 0 1 0-24A17 17 0 0 1 48 14a18 18 0 0 1 29 13q22 2 12 18q-4 5-17 5Z"/><path fill="#ffd150" d="m45 23 20 1-14 18h17L37 77l6-24-16 1Z"/><path d="m14 57 6 8m60-9-5 9" stroke="#c87624"/>'],
    ['구름','19:9','하나님께서 빽빽한 구름 가운데 임하겠다고 하셨어요.',
      '<path fill="#6575a6" d="m10 69 26-34 8 2 11-15 38 47Z"/><path fill="#99accc" d="m36 35-6 20 12-7 7 20h25L55 22 44 37Z"/><path fill="#d4e7ee" d="M62 53H22a14 14 0 1 1 2-28 18 18 0 0 1 33-4q12-4 17 7a12 12 0 1 1 3 24Z"/><path d="M17 37q-9-8 7-9m9-3q7-16 20-2" stroke="#fff" stroke-width="4"/>'],
    ['나팔','19:19','나팔 소리가 점점 커졌어요.',
      '<path fill="#ea9845" d="M11 22q18 43 59 17L60 16l28-6q-2 60-48 60Q6 69 7 27Z"/><path fill="#ffd577" d="m61 18 28-9 3 12-28 9Z"/><path d="M16 38q17 25 53 5M32 53l-3 11m16-10 1 12m12-17 4 10" stroke="#ffe594" stroke-width="4"/><path d="M22 19 15 9m19 13 5-11m7 18 9-4"/>'],
    ['불꽃','19:18','시내산에 연기가 자욱했어요.',
      '<path fill="#e26537" d="M49 73Q8 70 22 27l10 12Q49 31 41 6q23 5 26 30l12-9q16 46-30 46Z"/><path fill="#ffcb48" d="M48 73Q26 68 38 47l5 5q10-8 9-21 29 31-4 42Z"/><path fill="#fff5bd" stroke="none" d="M47 67q-5-6 5-14 10 11-5 14"/><path d="m79 10-4 7M15 13l5 5"/>'],
    ['깨끗한 옷','19:14','백성이 옷을 깨끗이 빨았어요.',
      '<path fill="#f3f5df" d="m38 11-15 6-15 24 16 9 8-13-6 34h48l-6-34 8 13 16-9-15-24-15-6q-11 14-24 0Z"/><path d="M31 44q21 4 38-1l1 7q-19 6-40 0Zm-4 19h46v7H27Z" fill="#38b5b4"/><path stroke="#c28b31" d="M37 14q4 12 13 16l13-16M49 30v15"/>'],
    ['안식일','20:8','안식일을 기억하고 거룩하게 지켜요.',
      '<path fill="#373f78" d="M79 19q-14-11-34-10Q5 17 16 53q14 37 58 15 22-14 5-49Z"/><path fill="#ffe599" stroke="#ffc94b" d="M45 19Q29 55 68 54 57 72 35 58 15 39 45 19Z"/><path fill="#ffdb7d" stroke="none" d="m60 16 3 10 9 2-9 3-3 10-3-10-9-3 9-2Zm15 19 2 5 4 1-4 2-2 6-2-6-4-2 4-1Z"/>'],
    ['부모 공경','20:12','아버지와 어머니를 공경해요.',
      '<path fill="#e66958" d="M50 72 16 42C-3 17 30-4 50 22 67-2 102 16 85 42Z"/><path d="M20 30q0-11 13-11" stroke="#ffe4bf" stroke-width="6"/><path fill="#ffd983" stroke="#ffeba6" d="M49 58 35 43q-8-15 7-14l7 5q14-11 18 1 3 7-18 23Z"/>'],
    ['이웃의 집','20:17','이웃의 것을 탐내지 않아요.',
      '<path fill="#efc07c" d="M21 34h59v37H21Z"/><path fill="#bd5f42" d="M8 36 46 9h10l36 27-5 6-36-22-38 22Z"/><path fill="#765046" d="M29 71V49q8-9 16 0v22Z"/><path fill="#87d8cf" d="M55 44h17v14H55Z"/><path d="M63 44v14m-8-7h17"/>'],
    ['바른 말','20:16','이웃에 대해 거짓 증언을 하지 않아요.',
      '<path fill="#74cbb9" d="M22 12h56q12 0 12 14v19q0 15-16 15H53L28 74l4-14H22q-12 0-12-14V27q0-15 12-15Z"/><path d="m32 35 12 11 24-23" stroke="#245453" stroke-width="10"/><path d="m32 35 12 11 24-23" stroke="#fff5bd" stroke-width="6"/>']
  ];
  function icon(i) {
    const image=i<0?'<path fill="#a78142" d="M50 4 61 30 93 40 61 50 50 76 39 50 7 40 39 30Z"/><path fill="#ffedaa" d="M50 18 56 34 77 40 56 46 50 62 44 46 23 40 44 34Z"/><circle cx="50" cy="40" r="5" fill="#2b6674"/>':pictures[i][3];
    return '<svg aria-hidden="true" viewBox="0 0 100 80" fill="none" stroke="'+(i<0?'#fcd786':'#3a3344')+'" stroke-width="'+(i<0?'1.75':'3.15')+'" stroke-linejoin="round" stroke-linecap="round">'+image+'</svg>';
  }

  games[9]=function(host,api,s) {
    const ui=mount(host,'ecSinai',`
      <canvas class="ecSky" aria-hidden="true"></canvas>
      <div class="ecMemory">
        <div class="ecCard ecPrompt">
          <div class="ecRound"></div>
          <div class="ecMode" role="status"><b></b><span></span></div>
          <button type="button" class="ecReplay">다시 보기</button>
        </div>
        <div class="ecPane">
          <div class="ecChain"></div>
          <div class="ecTiles"></div>
        </div>
      </div>`,`
.exCamp .ecMemory{display:flex;position:absolute;inset:3% 3%;flex-direction:column;align-items:center;gap:12px}
.exCamp .ecPrompt{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:10px;text-align:left;
 padding:10px 12px;width:min(100%,680px);min-height:68px;flex:none}
.exCamp .ecRound{display:grid;gap:3px;text-align:center;color:#81efd8;font-size:clamp(11px,3.2cqw,14px);font-weight:800}
.exCamp .ecMode{display:grid;gap:4px}
.exCamp .ecMode b{font-size:clamp(14px,4.2cqw,20px);color:#ffe39e}
.exCamp .ecMode span{font-weight:600;font-size:clamp(12px,3.36cqw,15px)}
.exCamp .ecReplay{border-radius:12px;font-size:clamp(12px,3.6cqw,15px);padding:10px 12px;
 background:#305576;border:1px solid #7ea4b8;color:#f5ffff;font-weight:bold}
.exCamp .ecReplay:disabled{color:#bdd0d7;background:#22304a}
.exCamp .ecPane{width:100%;min-height:0;flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:10px}
.exCamp .ecChain{flex:none;background:#18223fee;display:flex;align-items:center;gap:8px;padding:7px 14px;
 border:1px solid #c6b79d9e;border-radius:40px;box-shadow:0 5px 12px #191a384f}
.exCamp .ecPip{width:clamp(12px,3cqw,17px);height:clamp(12px,3cqw,17px);border-radius:50%;
 background:#537393;border:2px solid #8cabc3}
.exCamp .ecPip.ecLit{border-color:#ffe4a3;background:#ffc14d;box-shadow:0 0 10px #ffc840ae}
.exCamp .ecPip.ecDone{border-color:#bffff5;background:#43cfa6}
.exCamp .ecChain b{font-size:13px;color:#ffdeb0}
.exCamp .ecTiles{display:grid;gap:var(--spacing);grid-template-columns:repeat(var(--cols),minmax(0,1fr));
 grid-template-rows:repeat(var(--rows),minmax(0,1fr));flex:none}
.exCamp button.ecTile{border:3px solid #efd698;border-radius:clamp(12px,4cqw,21px);min-height:0;padding:6px;gap:2px;
 position:relative;flex-direction:column;isolation:isolate;color:#482839;transition:transform .15s,box-shadow .2s;
 background:radial-gradient(ellipse at 45% 34%,#fffdf4 0%,#ffeecb 71%,#f5c788 100%);box-shadow:0 5px #a56d4b,0 9px 13px #1b142b5c}
.exCamp .ecTile::before{content:'';position:absolute;inset:4px;border:1px solid #a65d363b;border-radius:inherit;pointer-events:none}
.exCamp .ecTile svg{height:calc(100% - 23px);width:90%;min-height:0;filter:drop-shadow(0 3px 0 #6b3d301f);pointer-events:none}
.exCamp .ecTile span{font-size:clamp(13px,3.64cqw,17px);line-height:1.12;font-weight:800;white-space:nowrap}
.exCamp button.ecBack{background:repeating-linear-gradient(45deg,#ffffff00 0 8px,#fff1 8px 10px),linear-gradient(145deg,#315777,#202445);
 border-color:#7795b1;box-shadow:0 5px #172441,0 8px 11px #17142870}
.exCamp .ecBack::before{border-color:#f5dba070}
.exCamp .ecBack svg{height:72%;width:72%}
.exCamp button.ecLit{background:radial-gradient(#fffbe3,#ffcf66);border-color:white;
 box-shadow:0 5px #da7d31,0 0 0 4px #ffa83e,0 0 32px #ffde5ecd;transform:translateY(-3px)}
.exCamp button.ecDone{border-color:#70f2c7;background:linear-gradient(140deg,#f1ffe8,#b6f5d6);box-shadow:0 5px #297d71}
.exCamp button.ecWrong{border-color:#fb746d;background:#ffe0cd;box-shadow:0 5px #b65449}
.exCamp button.ecDone::after{content:'✓';position:absolute;right:-3px;top:-4px;line-height:22px;width:22px;
 border-radius:50%;background:#17765f;color:white;font-size:15px}
@container (max-height:420px) {
 .exCamp .ecMemory{gap:7px;inset:2.8% 2% 4%}
 .exCamp .ecPrompt{min-height:48px;padding:5px 9px}
 .exCamp .ecMode b{font-size:15px}.exCamp .ecMode span{font-size:12px}
 .exCamp .ecChain{padding:3px 10px}.exCamp .ecPane{gap:6px}.exCamp .ecTile span{font-size:12px}
 .exCamp button.ecTile{padding:3px;border-width:2px;border-radius:12px}
 .exCamp .ecTile svg{height:calc(100% - 16px)}.exCamp .ecBack svg{height:78%}
}
@container (max-width:365px) {
 .exCamp .ecPrompt{gap:7px;padding:8px}.exCamp .ecReplay{padding:10px 7px}
 .exCamp .ecTile span{font-size:12px}
}
`);
    const {$,root,on}=ui, pane=$('.ecPane'), tiles=$('.ecTiles'), replay=$('.ecReplay');
    let buttons=[];
    const plan=[
      [3,4,1.06],[2,4,2.5],[4,5,.96],[3,6,2.9],[4,6,.83],
      [4,8,3.3],[5,6,.83],[5,10,3.6],[6,6,.8],[6,12,4.1]
    ];
    if(!s.board)Object.assign(s,{turn:0,wins:0,stage:0});
    function stageData(){return plan[s.stage-1];}
    function layout(){
      if (!s.board||!root.clientHeight)return;
      const count=s.board.length, gap=pane.clientHeight<320?7:11;
      const space=pane.clientHeight-$('.ecChain').offsetHeight-parseFloat(getComputedStyle(pane).rowGap)-5;
      const width=pane.clientWidth;
      let best=null;
      for(let cols=2;cols<=Math.min(6,count);cols++){
        const rows=Math.ceil(count/cols);
        const cardW=Math.min(166,(width-(cols-1)*gap)/cols);
        const cardH=Math.min(184,(space-(rows-1)*gap)/rows);
        const fit=Math.min(cardW,cardH*1.17)*Math.min(cardH,cardW*1.35)*(1-(cols*rows-count)*.08);
        if(!best||fit>best.fit)best={cols,rows,fit,w:Math.min(cardW,cardH*1.43),h:Math.min(cardH,cardW*1.28)};
      }
      tiles.style.setProperty('--cols',best.cols);
      tiles.style.setProperty('--rows',best.rows);
      tiles.style.setProperty('--spacing',gap+'px');
      tiles.style.width=Math.floor(best.w*best.cols+gap*(best.cols-1))+'px';
      tiles.style.height=Math.floor(best.h*best.rows+gap*(best.rows-1))+'px';
    }
    function cardText(i) {
      const [name,ref,text]=pictures[i];
      api.hint(name+' · 출 '+ref+'  '+text);
    }
    function preview(){
      s.phase='preview';s.flash=s.pairs?0:s.hits;s.open=[];s.wrong=-1;s.delay=stageData()[2];
      api.hint(s.pairs?'같은 그림 두 장의 위치를 기억하세요.':'금빛 테두리가 빛난 순서를 기억해요.');
    }
    function newBoard() {
      const stage=api.stage();
      s.stage=stage;s.pairs=stage%2===0;s.turn++;
      const [goal,count]=stageData();
      const list=shuffle(range(stage<=2?6:10));
      if(stage>=4 && !list.slice(0,s.pairs?goal:count).some(i=>i>=6)){
        const i=list.indexOf(6);[list[0],list[i]]=[list[i],list[0]];
      }
      const names=list.slice(0,s.pairs?goal:count);
      s.board=s.pairs?shuffle([...names,...names]):names;
      s.seq=[];
      if(!s.pairs)for(let i=0;i<goal;i++){
        let index=pick(count);
        if(index===s.seq[i-1])index=(index+1+pick(count-1))%count;
        s.seq.push(index);
      }
      s.done=[];s.hits=0;s.strikes=0;s.replays=0;s.show=-1;s.lock=0;
      preview();
    }
    function build(){
      tiles.replaceChildren();
      buttons=s.board.map((id,i)=>{
        const b=document.createElement('button');
        b.type='button';b.className='ecTile';
        b.dataset.index=i;
        tiles.append(b);return b;
      });
      paint();
    }
    function paint(){
      const [goal]=stageData();
      const previewing=s.phase==='preview',complete=s.phase==='won',wrong=s.wrong>=0;
      $('.ecRound').innerHTML='<strong>'+s.stage+'단계</strong><span>'+s.wins+'판 성공</span>';
      $('.ecMode b').textContent=complete?'모두 기억했어요!':s.pairs?'그림 짝 찾기':'순서 기억하기';
      $('.ecMode span').textContent=complete?'다음 그림을 준비해요.':previewing?(s.pairs?'위치를 기억해요.':'금빛 순서를 봐요.'):
        wrong?(s.pairs?'한 번 더 찾아봐요.':'다음 순서를 다시 봐요.'):(s.pairs?'같은 두 장을 열어요.':(s.hits+1)+'번째 그림을 눌러요.');
      replay.disabled=previewing||complete||s.lock>0||s.phase!=='play';
      replay.textContent=previewing?'기억 중':s.lock>0?'잠시만요':'다시 보기';
      const n=previewing&&!s.pairs?s.flash+1:s.hits;
      $('.ecChain').innerHTML=range(goal).map(i=>'<i class="ecPip '+(i<s.hits?'ecDone':i<n?'ecLit':'')+'"></i>').join('')+
        '<b>'+n+' / '+goal+(s.pairs?'쌍':'개')+'</b>';
      buttons.forEach((b,i)=>{
        const id=s.board[i],paired=s.done.includes(i),open=s.open.includes(i);
        const hidden=s.pairs&&!paired&&!open&&!previewing;
        const active=!s.pairs&&((previewing&&s.seq[s.flash]===i)||s.show===i);
        const mismatch=wrong&&(i===s.wrong||open);
        const cls='ecTile'+(hidden?' ecBack':mismatch?' ecWrong':paired||complete?' ecDone':active||open?' ecLit':'');
        if(b.className!==cls)b.className=cls;
        const face=hidden?-1:id;
        if(b.dataset.face!==String(face)){
          b.innerHTML=icon(face)+(hidden?'':'<span>'+pictures[id][0]+'</span>');
          b.dataset.face=face;
        }
        b.setAttribute('aria-label',(i+1)+'번 '+(hidden?'뒤집힌 카드':pictures[id][0])+(paired?' 완료':''));
        b.disabled=s.phase!=='play'||paired||open;
      });
      layout();
    }
    function succeed() {
      s.wins++;
      s.phase='won';s.delay=1.45;api.add(Math.max(4,11-2*s.replays-s.strikes));api.fx('win');
    }
    function choose(i) {
      if(s.phase!=='play'||s.done.includes(i)||s.open.includes(i))return;
      const id=s.board[i];
      s.show=-1;
      if(s.pairs) {
        s.open.push(i);
        if(s.open.length===1) {paint();return;}
        if(s.board[s.open[0]]===id) {
          s.done.push(...s.open);s.open=[];s.hits++;api.add(5);cardText(id);
          if(s.hits===stageData()[0])succeed();else api.fx('good');
        }else{
          s.wrong=i;s.strikes++;s.phase='miss';s.delay=.88;api.fx('bad');
        }
      }else if(i===s.seq[s.hits]){
        s.show=i;s.hits++;s.highlight=.24;api.add(3);cardText(id);
        if(s.hits===stageData()[0])succeed();else api.fx('good');
      }else{
        s.wrong=i;s.strikes++;s.phase='miss';s.delay=.58;api.fx('bad');
      }
      paint();
    }
    on(tiles,'click',e=>{
      const b=e.target.closest('button');
      if(b)choose(+b.dataset.index);
    });
    on(replay,'click',()=>{
      if(s.phase!=='play'||s.lock>0)return;
      s.replays++;s.show=-1;preview();paint();
    });
    if(!s.board||s.stage!==api.stage())newBoard();
    else api.hint(s.pairs?'같은 그림 두 장을 열어요.':'기억이 안 나면 다시 보기를 눌러요.');
    build();
    ui.layout(()=>{
      const w=root.clientWidth,h=root.clientHeight;
      if(w&&h){scene($('.ecSky'),w,h,true);layout();}
    });
    return {destroy:ui.destroy,tick(dt) {
      if(api.stage()!==s.stage){newBoard();build();return;}
      if(s.lock>0){s.lock=Math.max(0,s.lock-dt);if(!s.lock)paint();}
      if(s.phase==='play') {
        if(s.show>=0&&(s.highlight-=dt)<=0){s.show=-1;paint();}
        return;
      }
      s.delay-=dt;
      if(s.delay>0)return;
      if(s.phase==='won'){newBoard();build();return;}
      if(s.phase==='miss') {
        s.open=[];s.wrong=-1;
        if(!s.pairs){s.phase='help';s.show=s.seq[s.hits];s.delay=.79;}
        else s.phase='play';
      }else if(s.phase==='preview'&&!s.pairs&&s.flash<s.seq.length-1) {
        s.flash++;s.delay=stageData()[2];
      }else{
        if(s.phase==='preview')s.lock=1.2;
        s.phase='play';s.show=-1;
        api.hint(s.pairs?'같은 두 장을 짝지어 말씀을 읽어요.':'보았던 순서대로 그림을 눌러요.');
      }
      paint();
    }};
  };

  // 실의 빛깔과 재료는 출 35:25, 36:8을 따르고 연습 무늬는 놀이를 위해 그렸다.
  const threads=[
    ['청색','#248ab5','#12507b','○'],['홍색','#e35b49','#ac243f','▲'],
    ['자색','#9753ac','#632e7d','◆'],['고운 베','#fff0c1','#c9a873','✚']
  ];
  function spool(i) {
    const [,hi,lo,mark]=threads[i];
    return '<svg aria-hidden="true" viewBox="0 0 72 75" stroke-linejoin="round">'+
      '<path d="M51 53Q70 64 61 71" fill="none" stroke="'+hi+'" stroke-width="3"/>'+
      '<ellipse cx="35" cy="60" rx="30" ry="9" fill="#56342c"/><ellipse cx="35" cy="57" rx="30" ry="9" fill="#d7924e"/>'+
      '<path d="M10 13H60V54Q36 64 10 54Z" fill="'+lo+'"/><path d="M15 16H55V55Q36 61 15 55Z" fill="'+hi+'"/>'+
      range(9).map(j=>'<path d="M11 '+(17+j*4)+'q26 '+(10-j*.72)+' 48 1" stroke="#190c2429" stroke-width="2" fill="none"/>').join('')+
      '<path d="M22 17v35" opacity=".16" stroke="white" stroke-width="8"/>'+
      '<ellipse cx="35" cy="14" rx="30" ry="10" fill="#87472c"/><ellipse cx="35" cy="11" rx="30" ry="9" fill="#f1b261"/>'+
      '<ellipse cx="35" cy="10" rx="12" ry="4.2" fill="#aa632e"/><ellipse cx="35" cy="10" rx="7" ry="2.8" fill="#664030"/>'+
      '<circle cx="35" cy="39" r="12" fill="'+lo+'" stroke="'+hi+'" stroke-width="2"/>'+
      '<text x="35" y="45" font-size="17" font-weight="900" text-anchor="middle" fill="'+(i===3?'#503833':'#fff7de')+'">'+mark+'</text></svg>';
  }
  function workshop(canvas,w,h) {
    const g=sizeCanvas(canvas,w,h);
    const unit=Math.min(w,h);
    g.fillStyle=grad(g,0,h,'#4f2341','#793f39','#402339');g.fillRect(0,0,w,h);
    // 별과 격자가 박힌 어두운 천, 가장자리로 드리운 실 타래와 금실 술
    const delta=unit*.155;
    for(let j=0;j<h/delta+1;j++)for(let i=0;i<w/delta+1;i++){
      const x=i*delta,y=j*delta,d=delta/2;
      g.beginPath();g.moveTo(x-d,y);g.lineTo(x,y-d);g.lineTo(x+d,y);g.lineTo(x,y+d);g.closePath();
      line(g,'#ffdc9d15',1.45); spark(g,x,y,d*.38,'#ffcf771f');
    }
    let glow=g.createRadialGradient(w*.45,h*.43,unit*.1,w*.45,h*.43,Math.max(w,h)*.68);
    glow.addColorStop(0,'#ffcc6b38');glow.addColorStop(1,'#190f27a1');g.fillStyle=glow;g.fillRect(0,0,w,h);
    for(const side of [-1,1]) {
      g.save();g.translate(side>0?w:0,0);g.scale(-side,1);
      for(let i=0;i<3;i++) {
        g.beginPath();g.moveTo(0,h*.2+i*8);g.quadraticCurveTo(unit*.12,h*.19,unit*(.23+i*.03),-12);
        line(g,['#f5af58','#aa607e','#e58b45'][i],2.8);
      }
      const x=unit*.032,y=h*.24;
      g.beginPath();g.moveTo(x,.19*h);g.lineTo(x,y);line(g,'#d08b3f',3);
      ellipse(g,x,y,5,5,'#f7be5e');
      poly(g,'#c66a39',x,y+4,x-6,y+30,x+7,y+30);
      g.beginPath();g.moveTo(x,y+5);g.lineTo(x-2,y+28);line(g,'#ffbf58',2);
      g.restore();
    }
  }

  games[10]=function(host,api,s) {
    const ui=mount(host,'ecLoom',`
      <canvas class="ecSky" aria-hidden="true"></canvas>
      <div class="ecBench">
        <div class="ecWeaveTop ecCard">
          <div class="ecPattern"></div><div class="ecStitches"></div>
          <button type="button" class="ecGuide">한 칸 힌트</button>
        </div>
        <div class="ecSwatch">
          <b>본보기</b>
          <div class="ecCloth ecMini" role="img" aria-label="완성 무늬"></div>
          <div class="ecFringe"></div>
        </div>
        <div class="ecPalette" role="group" aria-label="실 고르기"></div>
        <div class="ecWarp">
          <div class="ecFrame">
            <div class="ecRod"></div>
            <div class="ecCloth ecWork" role="group" aria-label="무늬를 짤 베틀"></div>
            <div class="ecRod"></div>
          </div>
        </div>
      </div>
      <div class="ecRibbon" role="status" hidden></div>`,`
.exCamp .ecBench{position:absolute;inset:2.4% 3%;display:grid;gap:9px;
 grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);grid-template-rows:auto minmax(0,34fr) minmax(0,60fr);
 grid-template-areas:"top top" "sample palette" "warp warp";justify-items:center;align-items:center}
.exCamp .ecWeaveTop{grid-area:top;display:flex;align-items:center;gap:10px;justify-content:space-between;
 width:min(100%,740px);padding:7px 12px;text-align:left;border-color:#ffca75a6;
 background:linear-gradient(145deg,#45243ef2,#261633e8);max-height:100%}
.exCamp .ecPattern{font-size:clamp(14px,4.1cqw,18px);font-weight:900}
.exCamp .ecStitches{font-size:clamp(12px,3.8cqw,16px);color:#ffe29c;font-weight:800;white-space:nowrap}
.exCamp button.ecGuide{background:#fcd18b;color:#532845;font-weight:800;padding:9px 10px;border-radius:11px;
 font-size:clamp(12px,3.4cqw,15px);box-shadow:0 3px #95522f;white-space:nowrap}
.exCamp .ecSwatch{grid-area:sample;align-self:stretch;justify-self:stretch;min-height:0;
 display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0}
.exCamp .ecSwatch b{font-size:clamp(13px,4cqw,18px);color:#ffe5a4;margin-bottom:5px}
.exCamp .ecFringe{height:10px;flex:none;background:repeating-linear-gradient(90deg,#ffe5a4 0 2px,#c18454 2px 3px,transparent 3px 5px)}
.exCamp .ecCloth{display:grid;position:relative;isolation:isolate;min-width:0;min-height:0;overflow:hidden;
 grid-template-columns:repeat(var(--cols),minmax(0,1fr));grid-template-rows:repeat(var(--rows),minmax(0,1fr));flex:none}
.exCamp .ecMini{box-shadow:0 0 0 3px #fac780,0 0 0 5px #542332,0 6px 13px #260f2b95}
.exCamp .ecWarp{grid-area:warp;align-self:stretch;justify-self:stretch;display:flex;min-height:0;
 align-items:center;justify-content:center}
.exCamp .ecFrame{position:relative;display:flex;flex-direction:column;gap:2px;padding-inline:9px;
 background:linear-gradient(to right,#74432c,#e6a15d 4px,#4a201c 9px,#59352a 9px,#59352a calc(100% - 9px),#9c5737 calc(100% - 9px),#d99656 calc(100% - 6px),#613020);
 box-shadow:0 13px 19px #220e2399}
.exCamp .ecRod{margin-inline:-20px;position:relative;border-radius:10px;height:17px;
 background:linear-gradient(#71321f,#f6bd71 16%,#c56d39 51%,#884528 60%,#5f261e);box-shadow:0 2px 4px #20061478;z-index:1}
.exCamp .ecRod::before,.exCamp .ecRod::after{content:"";position:absolute;top:-2px;left:10px;
 width:10px;height:calc(100% + 4px);border-radius:3px;border:1px solid #76421b;
 background:linear-gradient(#c08530,#fff4c3 20%,#e8ad47 65%,#a4651e)}
.exCamp .ecRod::after{left:auto;right:10px}
.exCamp .ecWork{background:repeating-linear-gradient(90deg,#472937 0 4px,#b78158 4px 5px,#714039 5px 8px);
 touch-action:none;box-shadow:inset 0 0 7px #120d26;gap:1px}
.exCamp .ecCloth .ecCell{position:relative;display:grid;place-items:center;border-radius:2px;overflow:hidden;
 background:repeating-linear-gradient(90deg,#fff1 0 2px,#12031616 2px 4px),
 repeating-linear-gradient(0deg,#18092b1a 0 1px,#fff1 1px 2px,transparent 2px 4px),
 linear-gradient(165deg,var(--hi),var(--lo));box-shadow:inset 0 0 0 1px #4618253d,inset 1px 1px 2px #fff6;
 color:#fff5d4;font-weight:800;line-height:1;touch-action:none;font-size:var(--mark);text-shadow:0 1px 1px #3f1d36ab}
.exCamp .ecCell.ecPale{color:#60383a;text-shadow:none}
.exCamp .ecCloth .ecBlank{border-radius:4px;border:1px dashed #ffdfb1a3;
 background:#3c25308f;color:#ffebc6a8;box-shadow:none}
.exCamp .ecMini .ecCell{border-radius:0;box-shadow:inset 0 0 0 .5px #1b12273b}
.exCamp .ecCloth .ecCell.ecGuideCell{box-shadow:inset 0 0 0 3px #fff6ce,inset 0 0 0 5px #23203b;z-index:2;color:#fff}
.exCamp .ecCloth .ecError{background:#963036;box-shadow:inset 0 0 0 3px #ff9473;color:#fff0e4}
.exCamp .ecPalette{grid-area:palette;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
 grid-template-rows:repeat(var(--sRows),minmax(0,1fr));width:min(100%,206px);height:min(100%,248px);gap:7px;min-height:0}
.exCamp button.ecSpool{display:flex;flex-direction:column;padding:4px 3px;position:relative;min-height:0;
 border-radius:15px;background:linear-gradient(135deg,#2a1b30e6,#40243dce);border:1px solid #ffdfa66e;font-weight:800;
 font-size:clamp(12px,3.3cqw,15px);gap:1px}
.exCamp .ecSpool .ecLeft{position:absolute;left:-3px;top:-3px;min-width:19px;font-size:12px;padding:0 3px;
 line-height:19px;border-radius:12px;background:#301f35;border:1px solid #ffc883;color:#fff3c5}
.exCamp .ecSpool .ecLeft.ecAll{background:#195e59;color:#c7fff8;border-color:#72e1cf}
.exCamp .ecSpool svg{height:calc(100% - 19px);max-width:96%;max-height:83px;pointer-events:none}
.exCamp .ecSpool[aria-pressed=true]{background:linear-gradient(140deg,#71453b,#51303f);border:2px solid #ffe7a1;
 box-shadow:0 0 0 2px #e79646,0 0 15px #ffc86059}
.exCamp .ecSpool[aria-pressed=true]::after{content:"✓";position:absolute;right:-3px;top:-3px;color:#64351e;
 border-radius:50%;background:#ffe19a;font-size:14px;line-height:20px;width:20px}
.exCamp .ecRibbon{position:absolute;top:47%;left:50%;transform:translate(-50%,-50%);background:#ffdfa5;
 border:3px solid #e6a34a;box-shadow:0 7px 21px #210d32a6;color:#51243d;white-space:nowrap;z-index:5;
 font-weight:900;font-size:clamp(16px,4.8cqw,24px);padding:12px 22px;border-radius:16px}
@container (min-aspect-ratio:1/1) {
 .exCamp .ecBench{inset:2% 4%;grid-template-areas:"top top top" "sample warp palette";
 grid-template-rows:auto minmax(0,1fr);grid-template-columns:minmax(0,1fr) minmax(0,1.64fr) minmax(0,.91fr)}
 .exCamp .ecPalette{height:min(96%,274px);width:min(100%,216px)}
}
@container (max-height:420px) {
 .exCamp .ecBench{gap:6px}.exCamp .ecWeaveTop{padding:4px 10px}
 .exCamp button.ecGuide{font-size:12px;padding:8px 10px;min-height:32px}.exCamp .ecRod{height:12px}
 .exCamp .ecPattern{font-size:15px}.exCamp .ecStitches{font-size:13px}
 .exCamp .ecSwatch b{font-size:12px}.exCamp button.ecSpool{font-size:12px}
}
@container (min-aspect-ratio:3/2) and (max-height:358px) {
 .exCamp .ecBench{inset:2% 2%;grid-template-columns:minmax(0,1fr) minmax(0,1.73fr) minmax(0,1fr);
 grid-template-areas:"top warp palette" "sample warp palette"}
 .exCamp .ecWeaveTop{flex-wrap:wrap;justify-content:center;gap:3px 8px;text-align:center;padding:4px}
 .exCamp .ecPattern{font-size:13px}.exCamp .ecStitches{font-size:12px}
 .exCamp button.ecGuide{padding:6px 10px;min-height:32px}
}
@container (max-aspect-ratio:1/1) and (max-height:494px) {
 .exCamp .ecBench{grid-template-rows:auto minmax(0,31fr) minmax(0,65fr);gap:5px}
 .exCamp .ecRod{height:11px}
}
@container (max-width:350px) {
 .exCamp .ecBench{inset:2% 2.5%;gap:5px}.exCamp .ecWeaveTop{padding:6px 8px;gap:6px}
 .exCamp .ecPalette{gap:5px}.exCamp button.ecSpool{padding:2px}
}
`);
    const {$,root,on}=ui;
    const work=$('.ecWork'),sample=$('.ecMini'),palette=$('.ecPalette'),ribbon=$('.ecRibbon');
    const plans=[
      [3,3,2,'두 빛깔',4],[3,3,3,'사선 띠',5],[4,4,3,'겹 테두리',7],
      [4,4,3,'마름모',9],[4,4,4,'엇갈림',10],[5,4,4,'산마루',12],
      [5,5,4,'꽃잎',14],[5,5,4,'물결',16],[6,5,4,'계단',18],[6,6,4,'별무늬',22]
    ];
    if(!s.pattern)Object.assign(s,{stage:0,round:0,count:0,last:[]});
    let pressed=-1,lastHit=-1,cells=[],pieces=[],skyW=0,skyH=0;
    const plan=()=>plans[s.stage-1];
    function newPattern() {
      s.stage=api.stage();
      const [cols,rows,n,,blanks]=plan();
      const colors=shuffle(range(n));
      const mode=s.round%3;
      const weave=range(cols*rows).map(i=>{
        const x=i%cols,y=Math.floor(i/cols), a=Math.min(x,cols-1-x),b=Math.min(y,rows-1-y);
        return colors[[a+b+mode*x,x+y*(mode===1?2:1),Math.min(a,b)+mode+(a===1?1:0),
          a+b+mode,x+2*y+mode,(a+y+mode),Math.max(a,b)+a*b+mode,
          y+Math.abs(x-2)+mode,Math.floor((x+y)/2)+mode,a+b+(a*b)%3+mode][s.stage-1]%n];
      });
      if (s.last.join()===weave.join())weave.forEach((v,i)=>weave[i]=(v+1)%n);
      s.pattern=weave;s.last=weave.slice();
      s.filled=range(weave.length).map(()=>true);
      const choices=shuffle(range(weave.length));
      // 첫 판부터 본보기에 쓰인 실을 모두 한 번씩 고르게 한다.
      const holes=colors.map(c=>choices.find(i=>weave[i]===c)).filter(i=>i!==undefined);
      for(const i of choices)if(holes.length<blanks&&!holes.includes(i))holes.push(i);
      shuffle(holes);
      for(const i of holes)s.filled[i]=false;
      s.picked=s.pattern[holes[0]];
      s.phase='work';s.help=-1;s.bad=-1;s.errors=0;s.helps=0;s.quiet=0;s.delay=0;
      s.round++;
    }
    function position() {
      const [cols,rows]=plan();
      const w=root.clientWidth,h=root.clientHeight;
      if(!w||!h)return;
      if(w!==skyW||h!==skyH){
        workshop($('.ecSky'),w,h);
        skyW=w;skyH=h;
      }
      const setSize=(el,width,height,max)=>{
        const cell=Math.max(1,Math.floor(Math.min(width/cols,height/rows,max)));
        el.style.width=cell*cols+'px';el.style.height=cell*rows+'px';
        el.style.setProperty('--mark',Math.min(cell*.58,28)+'px');
        return cell*cols;
      };
      const card=$('.ecSwatch');
      const sw=setSize(sample,card.clientWidth-12,card.clientHeight-card.querySelector('b').offsetHeight-21,72);
      $('.ecFringe').style.width=sw+'px';
      const loom=$('.ecWarp');
      setSize(work,loom.clientWidth-45,loom.clientHeight-$('.ecRod').offsetHeight*2-10,122);
    }
    function tell() {
      api.hint(threads[s.picked][0]+' 실로 본보기와 같은 칸을 짜요.');
    }
    function refresh() {
      const [,,,name,total]=plan(), done=s.phase==='won';
      $('.ecPattern').innerHTML='<span class="ecWarm">'+s.stage+'단계</span> '+name;
      $('.ecStitches').textContent=(total-s.filled.filter(x=>!x).length)+' / '+total+'칸';
      $('.ecGuide').disabled=done;
      [...palette.children].forEach((b,i)=>{
        const left=s.pattern.reduce((sum,v,j)=>sum+(v===i&&!s.filled[j]?1:0),0);
        const badge=b.lastElementChild;
        badge.textContent=left||'끝';badge.classList.toggle('ecAll',!left);
        b.setAttribute('aria-pressed',i===s.picked);
        b.setAttribute('aria-label',threads[i][0]+' 실 '+(left?left+'칸 남음':'완성'));
      });
      ribbon.hidden=!done;
      if(done)ribbon.textContent=name+' 완성! · '+s.count+'장';
      cells.forEach((b,i)=>{
        const c=s.pattern[i],filled=s.filled[i],hint=s.help===i,wrong=s.bad===i;
        const mark=filled?threads[c][3]:wrong?'×':hint?threads[c][3]:'·';
        b.textContent=mark;
        b.className='ecCell'+(!filled?' ecBlank':c===3?' ecPale':'')+(hint?' ecGuideCell':'')+(wrong?' ecError':'');
        b.setAttribute('aria-label',(Math.floor(i/plan()[0])+1)+'행 '+(i%plan()[0]+1)+'열 '+threads[c][0]+(filled?' 완성':' 빈칸'));
        b.setAttribute('aria-disabled',String(filled));
        pieces[i].classList.toggle('ecGuideCell',hint||wrong);
      });
    }
    function choose(i) {
      if(s.phase!=='work')return;
      s.picked=i;s.bad=-1;s.help=-1;s.quiet=0;
      tell();refresh();
    }
    function help(){
      if(s.phase!=='work')return;
      let i=s.pattern.findIndex((c,p)=>c===s.picked&&!s.filled[p]);
      if(i<0)i=s.filled.indexOf(false);
      if(i<0)return;
      s.bad=-1;s.help=i;s.picked=s.pattern[i];s.helps++;s.quiet=0;
      api.hint('테두리가 밝은 칸에 '+threads[s.picked][0]+' 실을 넣어요.');
      refresh();
    }
    function thread(i,dragging) {
      if(s.phase!=='work'||s.filled[i]||i===lastHit)return;
      lastHit=i;
      if(s.picked!==s.pattern[i]) {
        if(dragging)return;
        s.bad=i;s.quiet=0;s.errors++;s.help=-1;
        api.fx('bad');api.hint('이 칸은 '+threads[s.pattern[i]][0]+' 실이 필요해요.');
      } else {
        s.filled[i]=true;s.bad=-1;s.help=-1;s.quiet=0;api.add(2);
        if(!ui.motion.matches) {
          const from=Math.floor(i/plan()[0])%2?'inset(0 0 0 94%)':'inset(0 94% 0 0)';
          cells[i].animate?.([{clipPath:from},{clipPath:'inset(0)'}],{duration:220,easing:'ease-out'});
        }
        if(s.filled.every(Boolean)) {
          s.phase='won';s.delay=1.45;s.count++;
          api.add(Math.max(3,9-s.helps-s.errors));api.fx('win');
          api.hint('기쁜 마음으로 실을 잣고 휘장을 짰어요. · 출 35–36장');
        }else{
          api.fx('good');
          if(!s.pattern.some((c,j)=>!s.filled[j]&&c===s.picked))api.hint(threads[s.picked][0]+' 실을 다 짰어요. 다른 실을 골라요.');
          else tell();
        }
      }
      refresh();
    }
    function build(){
      const [cols,rows,n]=plan();
      root.style.setProperty('--cols',cols);root.style.setProperty('--rows',rows);
      root.style.setProperty('--sRows',Math.ceil(n/2));
      palette.replaceChildren();work.replaceChildren();sample.replaceChildren();
      for(let i=0;i<n;i++){
        const b=document.createElement('button');b.className='ecSpool';b.type='button';
        b.dataset.color=i;b.innerHTML=spool(i)+threads[i][0]+'<span class="ecLeft" aria-hidden="true"></span>';
        palette.append(b);
      }
      pieces=[];cells=[];
      s.pattern.forEach((c,i)=>{
        const b=document.createElement('button'),piece=document.createElement('div');
        b.type='button';b.dataset.cell=i;
        for(const el of [b,piece]){
          el.style.setProperty('--hi',threads[c][1]);el.style.setProperty('--lo',threads[c][2]);
        }
        piece.className='ecCell'+(c===3?' ecPale':'');piece.textContent=threads[c][3];
        sample.append(piece);work.append(b);pieces.push(piece);cells.push(b);
      });
      refresh();position();tell();
    }
    on(palette,'click',e=>{
      const b=e.target.closest('button');
      if(b)choose(+b.dataset.color);
    });
    on(work,'pointerdown',e=>{
      const b=e.target.closest('button');
      if(!b||!e.isPrimary||e.button!==0)return;
      pressed=e.pointerId;lastHit=-1;
      work.setPointerCapture(pressed);
      thread(+b.dataset.cell,false);
    });
    on(work,'pointermove',e=>{
      if(pressed!==e.pointerId)return;
      const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell]');
      if(b&&work.contains(b))thread(+b.dataset.cell,true);
    });
    on(work,'lostpointercapture',()=>{pressed=-1;lastHit=-1;});
    on(work,'click',e=>{
      if(e.detail!==0)return;
      const b=e.target.closest('button');
      if(b){lastHit=-1;thread(+b.dataset.cell,false);}
    });
    on($('.ecGuide'),'click',help);
    on(window,'keydown',e=>{
      if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[1-4]$/.test(e.key)&&+e.key<=plan()[2])choose(+e.key-1);
    });
    if(!s.pattern||s.stage!==api.stage())newPattern();
    build();ui.layout(position);
    return {destroy:ui.destroy,tick(dt) {
      if(s.stage!==api.stage()||(s.phase==='won'&&(s.delay-=dt)<=0)){
        pressed=-1;lastHit=-1;newPattern();build();return;
      }
      if(s.phase!=='work')return;
      s.quiet+=dt;
      if(s.bad>=0&&s.quiet>.85){s.bad=-1;refresh();}
      if(s.quiet>9&&s.help<0)help();
    }};
  };
})();

