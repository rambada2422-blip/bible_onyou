/* 바로의 군대를 피해 · 실제 같은 공간의 앞과 뒤를 서로 다른 렌즈로 본다.
   거리 기준점은 주자에서 선두 말코까지, 굽은 주로를 따르는 진행축이다. */
(function(){
 'use strict';
 window.BOExpPursuit=function({T,scene,renderer,camera,root,host,friend,keyButton,note,objs,segments,label,detail,fill,sky,bar,s,api,add,mesh,shadow,frame,hero,reduce,bend,prototypes,markText,spray,edge,boost,sun,bounce,ambient},cloth){
  const {sin,cos,PI,max,min,abs,exp,round,floor,hypot}=Math,tau=PI*2;
  const clamp=(x,a=0,b=1)=>max(a,min(b,x)),blend=(a,b,k)=>a+(b-a)*k;
  function ease(v){const a=clamp(v);return a*a*(3-2*a)}
  const box=0,rock=1,tube=2,cone=3,orb=4,ring=5;
  const seed=s.seed||31;
  if(!s.runaway){
   const fresh=s.d<.01;
   if(fresh&&!s.rows.length)s.next=44;
   s.gap=fresh?9.6:clamp(s.gap*.209+2,3,16);
   s.power=0;
   s.runaway={version:1,energy:1,breaks:0,rescue:0,lost:0,streak:0,fast:0,horse:0,
    x:0,catch:0,fail:0,recover:0,warning:0,stars:0,cleared:0,last:0,phase:1,doors:0,charge:0,second:0};
  }
  s.chains=s.chains||0;s.perfect=s.perfect||0;
  const r=s.runaway,owned=[],own=a=>(owned.push(a),a);
  const troop=add(scene);
  const teams=[0,1,2].map(variant=>window.BOExpWarhorse({T,add,mesh,shadow,root:troop,reduce,variant}));
  const world=window.BOExpCanyon({T,scene,bend,reduce,add,mesh,shadow,s,root});
  const look=new T.PerspectiveCamera(30,2.4,.14,69);
  look.layers.enable(6);
  const c1=new T.Color(0xd7e9f7),c2=new T.Color(0xec9560),c3=new T.Color(0xffecce);
  const pop=(name,text='')=>{const el=document.createElement('div');el.className='esc-'+name;el.textContent=text;root.append(el);return el};
  const halo=pop('heat'),mirror=pop('glass'),meter=pop('meter'),danger=pop('danger'),notice=pop('tip'),impact=pop('impact');
  const token=pop('prize'),rush=keyButton('esc-dash','질주',dash,'질주');
  const set=(node,str)=>{if(node.textContent!==str)node.textContent=str};
  let pace=0,shake=0,glow=0,flash=0,zoom=0,stumble=0;
  let clip=false,normalSpeed=13,viewW=0,viewH=0,rect=null,eyeX=0,stop=false;
  let prevJump=0,displayed=false;
  const carry=add(scene);
  // Broad sand stream from each axle. World-space anchor points do not move laterally with the camera.
  const mistCanvas=document.createElement('canvas');mistCanvas.width=mistCanvas.height=96;
  const pen=mistCanvas.getContext('2d'),mist=pen.createRadialGradient(48,48,0,48,48,48);
  mist.addColorStop(0,'#fff');mist.addColorStop(.21,'#ffffffd5');mist.addColorStop(.61,'#ffffff4a');mist.addColorStop(1,'#ffffff00');pen.fillStyle=mist;pen.fillRect(0,0,96,96);
  const dustMap=own(new T.CanvasTexture(mistCanvas)),cloud=own(new T.ShaderMaterial({
   uniforms:{m:{value:dustMap},height:{value:600}},depthWrite:false,transparent:true,
   vertexShader:`attribute float rad;attribute float age;varying float hue;varying float d;
    uniform float height;void main(){vec4 pos=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*pos;gl_PointSize=clamp(height*rad/max(.06,-pos.z),1.,180.);
    hue=fract(rad*3.45);d=age;}`,
   fragmentShader:`varying float hue;varying float d;uniform sampler2D m;void main(){
    gl_FragColor=vec4(mix(vec3(.86,.37,.097),vec3(1.,.925,.671),.44+.56*hue),texture2D(m,gl_PointCoord).a*d);}`
  }));
  const g=new T.BufferGeometry(),num=174,pos=new T.BufferAttribute(new Float32Array(num*3),3),age=new T.BufferAttribute(new Float32Array(num),1),rad=new T.BufferAttribute(new Float32Array(num),1);
  g.setAttribute('position',pos);g.setAttribute('age',age);g.setAttribute('rad',rad);
  const sand=new T.Points(g,cloud);sand.frustumCulled=false;carry.add(sand);
  function clouds(t,here,pace){
   for(let i=0;i<num;i++){
    const team=teams[i%3].base,side=i%2?-1:1,f=(t*.96+i*.61803399)%1,j=i*.073;
    const u=team.position.z+f*(pace*.49+3)-1.54;
    pos.setXYZ(i,team.position.x+side*(1.16+f*2.17+.24*sin(13*j+4*f)),.08+f*(.66+1.97*abs(cos(j*15))),u);
    rad.setX(i,.26+f*(1.8+2.71*abs(cos(j*7.8))));
    age.setX(i,(1-f)*.72);
   }
   pos.needsUpdate=age.needsUpdate=rad.needsUpdate=true;
  }
  // Dynamic lines on the ground lead to the next clear opening.
  const rail=new T.Group();scene.add(rail);
  const lightMat=own(new T.MeshBasicMaterial({color:0xffee7c,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false}));
  const stream=new T.Group();scene.add(stream);
  const strips=Array.from({length:9},(_,i)=>{
   const o=add(rail);for(const side of [-1,1]){
    const strip=new T.Mesh(new T.BoxGeometry(.71,.032,.104),lightMat);
    strip.position.x=.272*side;strip.rotation.y=-side*.61;o.add(strip);
   }return o;
  });
  function geometry(kind,draw){
   const p=prototypes[kind]=new T.Group();mesh(p,draw);return p;
  }
  // No two archways share the whole road. Posts at the edges leave a genuine running corridor.
  geometry('cut',p=>{
   for(const a of [-1,1]){
    const x=1.32*a;
    for(let j=0;j<2;j++)p(tube,j?0xdf842c:0x4c2821,x+.112*a*j,1.86,-.15*j,.18,3.8,.18);
    for(let k=0;k<6;k++)p(tube,k%2?0x0e706a:0xffcd52,x,.32+k*.6,0,.238,.22,.238);
    p(box,0xb0281c,x+.394*a,2.62,0,.535,1.94,.097);
    p(box,0xfbc247,x+.394*a,2.55,.064,.329,.327,.069,0,0,.785);
    p(cone,0xffc96f,x,4.04,0,.417,.962,.42);
    p(box,0xffcf5d,a*.409,3.62,.23,1.11,.182,.14,0,0,a*.41);
   }
   p(box,0x084c4d,0,3.68,0,2.76,.62,.32);
   for(const y of [3.38,3.99])p(box,0xffac2e,0,y,0,2.82,.067,.37);
   p(orb,0xffbf47,0,3.62,.313,.67,.67,.21);p(box,0xfffada,0,3.66,.434,.325,.32,.083,0,0,.785);
  });
  const fall=geometry('fall',p=>{
   p.crag('hazard',0xa9572b,0,0,0,2.28,2.17,2.39,.29);
   for(let i=0;i<4;i++)p(rock,0xf5ba67,cos(i*2.4)*.86,.7+i*.34,.9*sin(i*2.4),.24,.22,.28,.23);
  });
  const warning=add(fall);
  mesh(warning,p=>{
   for(let i=0;i<16;i++)p(box,i%2?0xf85c1e:0xffb82a,1.1*sin(tau*i/16),.09,1.1*cos(tau*i/16),.328,.057,.115,0,tau*i/16);
   for(const a of [-1,1])p(box,0xffcb55,0,.08,0,.158,.06,1.43,0,a*.776);
  },true);
  const log=geometry('barricade',p=>{
   for(let j=-2;j<=2;j++){
    const x=j*.465;
    p(box,j%2?0x964420:0x78321a,x,.91,0,.432,1.89-.08*(j%2),.42);
    p(cone,0xeaa04a,x,2.09,0,.57,.62,.55);
   }
   for(const y of [.38,1.6]){p(box,0x4a2a2a,0,y,.234,2.52,.28,.21);for(let j=-2;j<=2;j++)p(orb,0xffc76c,j*.47,y,.37,.106,.106,.099)}
   for(const a of [-1,1])p(box,0xffbb4c,0,.99,.384,.174,1.57,.088,0,0,a*.88);
  });shadow(log,0,0,2.55,.85);
  const shafts=new T.BufferGeometry(),count=89,lines=new T.BufferAttribute(new Float32Array(count*6),3);
  shafts.setAttribute('position',lines);
  const windMat=own(new T.LineBasicMaterial({color:0xffdf9d,transparent:true,opacity:.4,depthWrite:false,blending:T.AdditiveBlending}));
  const wind=new T.LineSegments(shafts,windMat);wind.frustumCulled=false;stream.add(wind);
  const sound=window.BOExpPursuitSound({host});
  function generate(level){
   const i=s.seq++,d=s.next,items=[],seq=i%12;
   const pick=(i*31+seed*13+floor(i/3)*7+floor(i/5))%13;
   let good=[0,-1,-1,0,1,1,0,-1,0,1,1,0,-1][pick];
   if(i<4)good=[0,1,0,0][i];
   if(abs(good-r.last)>1&&level<6)good=0;
   const other=[-1,0,1].filter(x=>x!==good);
   if(seq===3||seq===8||(level>5&&seq===5)){
    items.push([0,'fence']);
   }else if(seq===11){
    items.push([good,'cut'],[other[0],'barricade'],[other[1],'barricade']);
   }else{
    items.push([good,'star']);
    const hazard=seq===1?'wheel':seq===2||seq===6?'fall':seq===7?'barricade':seq%2?'wheel':'stone';
    const a=i===1?0:other[pick%2];
    if(i)items.push([a,hazard]);
    if(i>1&&(seq===2||seq===6||level>=3||seq===10))items.push([a===other[0]?other[1]:other[0],seq%2?'stone':'wheel']);
   }
   s.rows.push({id:i,d,items,passed:false});
   r.last=good;
   s.next+=max(18.3,22.8-level*.36)+(seq===3||seq===8?4.45:seq===11?7:0);
  }
  function stageChange(n){
   if(s.stage!==n){s.stage=n;s.quest=0;s.spree=0;s.picks=0}
   s.goal=[0,12,4,3,15,5,4,18,6,5,21][n];
   if(n>1)markText(n+'구간 · '+['돌문','연속','점프'][((n-1)%3)]+' 도전');
   api.hint('별을 따라 달려! 울타리는 점프, 잡히기 전에 질주!');
  }
  function reward(type){
   const mode=(s.stage-1)%3;
   if(mode===0)s.quest++;
   if(mode===1)s.quest=max(s.quest,s.combo);
   if(mode===2&&type==='jump')s.quest++;
   if(s.quest>=s.goal&&!s.spree){s.spree=1;api.add(70);markText('구간 성공! +70');spray(29,true)}
  }
  function leap(){
   if(r.fail||host.inert||s.cool>0)return;
   s.cool=.93;s.jump=.92;sound.event('leap');spray(7,false);
  }
  function dash(){
   if(stop||host.inert||r.fail||s.power>.2)return;
   if(r.energy<.998&&!r.catch){markText('별을 더 모아 힘을 채워!');return}
   const panic=r.catch>0||s.gap<3.8;
   if(panic){r.rescue++;api.add(32)}
   r.catch=0;r.energy=0;s.slow=0;s.power=1.63;r.charge=panic?.69:0;shake=.11;glow=.91;
   sound.event(panic?'escape':'dash');spray(34,true);
   markText(panic?'아슬아슬 탈출! +32':'전력 질주!');
   friend.express('smile',.73);
  }
  function pass(row,jump){
   row.passed=true;if(r.fail||r.catch)return;
   const close=row.items.find(([k])=>abs(s.x-k*2.86)<1.42);
   let type=row.items[0][1]==='fence'?'fence':close?.[1]||'empty';
   if(['fence','stone','wheel','fall'].includes(type)&&jump>(type==='fall'?1.46:.55))type='jump';
   if(['fence','stone','wheel','fall','barricade'].includes(type)){
    if(s.power>.12&&type!=='barricade'){spray(26,true);sound.event('near');api.add(8);return}
    s.slow=.67;s.power=0;s.combo=0;stumble=.55;shake=.44;flash=.79;r.streak=0;
    sound.event('hit');markText(type==='fence'?'울타리 앞에서 점프!':type==='barricade'?'열린 문으로!':'부딪혔어!',true);return;
   }
   if(type==='empty'){s.combo=r.streak=0;return}
   s.combo++;s.picks++;r.streak++;r.stars++;
   const nearMiss=s.gap<4.6,exact=type==='jump'&&jump>1.74;
   if(type==='jump'){s.perfect+=+exact;r.fast=max(r.fast,.72);markText(exact?'완벽한 점프! +24':'뛰어넘었어! +16')}
   if(type==='cut'){r.doors++;r.breaks++;r.fast=1.76;glow=.79;markText('협곡 통과!  +60');sound.event('escape')}
   if(s.combo%3===0){s.chains++;r.fast=max(r.fast,1.05);if(type==='star')markText('3연속! 가속 +15')}
   r.energy=clamp(r.energy+(exact?.43:type==='cut'?.65:.33));
   if(type==='star'){r.fast=max(r.fast,.29);sound.event('near')}
   if(nearMiss&&type==='star'){markText('아슬아슬! +18');sparkle()}
   api.add((type==='cut'?60:exact?24:type==='jump'?16:nearMiss?18:10)+(s.combo%3===0?15:0));
   reward(type);spray(type==='star'?12:26,true);
  }
  function sparkle(){glow=.56;shake=.065}
  function speed(dt,t,level){
   r.fast=max(0,r.fast-dt);r.charge=max(0,r.charge-dt);r.recover=max(0,r.recover-dt);
   r.energy=min(1,r.energy+dt*.062);
   normalSpeed=13.5+.39*level+sin(t*.65)*.43;
   const phase=(t+3)%18,dispatch=phase>13.5||t%60>51;
   let velocity=normalSpeed+(s.power>0?7.1:r.fast>0?2.28:0);
   if(s.slow>0)velocity*=.51;
   if(r.fail>0){
    r.fail=max(0,r.fail-dt);r.horse=0;
    if(!r.fail){
     // Restart this chase leg at an open stretch. Completed points and the 10-minute timer survive.
     s.gap=11;r.energy=1;s.slow=0;r.recover=1.68;s.combo=0;r.streak=0;
     for(const row of s.rows)if(row.d<s.d+24)row.passed=true;
     markText('다시 출발! 별을 따라가자');
    }
    return 0;
   }
   if(r.catch>0){
    r.catch=max(0,r.catch-dt);
    r.horse=normalSpeed*.19;
    if(!r.catch){
     r.fail=1.82;r.lost++;r.streak=0;s.combo=0;r.energy=0;s.jump=0;s.power=0;
     r.stars=0;if(!s.spree)s.quest=0;
     sound.event('catch');friend.express('wonder',1.82);flash=.99;
    }
    return normalSpeed*.19;
   }
   const charge=dispatch&&r.recover===0&&s.power===0;
   const diff=.72+.052*level+(charge?1.64:0)+max(0,s.gap-12)*.81;
   if(charge&&!r.warning)sound.event('alert');
   r.warning=charge?1:0;
   let horse=normalSpeed+diff;
   if(r.barrier>0){
    // The falling lattice checks the chariot's stride, then the team regains full speed.
    r.barrier=max(0,r.barrier-dt);
    horse*=1-.67*ease(min((1.19-r.barrier)*3.2,r.barrier*2.4));
   }
   // The chariot cannot overtake the hero. One final, player-controlled escape window.
   const next=clamp(s.gap+dt*(velocity-horse),.72,20);
   if(dt>0)horse=velocity-(next-s.gap)/dt;
   r.horse=horse;
   s.gap=next;
   if(next<=.721&&!s.power){
    r.catch=1.98;r.warning=1;shake=.32;flash=.68;
    friend.express('wonder',1.98);sound.event('alert');
   }
   return velocity;
  }
  function item(o,kind,t,ahead,row,k){
   if(row.passed&&ahead<-.95)o.visible=false;
   if(kind==='wheel'){
    o.children[0].rotation.z=-t*5.6;o.rotation.y=.39*sin(t*1.8);o.position.y=.111*abs(sin(t*10));
    if(ahead>0)o.position.x+=.27*sin(ahead*.32);
   }
   if(kind==='fall'){
    const a=ease((ahead-11)/12),h=6.79*a+(ahead<11&&ahead>6?.47*abs(sin((11-ahead)*PI/5)):0);
    o.children[0].position.y=h;o.children[0].rotation.y=(a+.14)*1.52;
    o.children[1].visible=ahead>7&&ahead<37;
    o.children[1].scale.setScalar(.82+.21*abs(sin(9.37*t)));
   }
   if(kind==='star'){o.scale.setScalar(1.02+.061*sin(t*6));o.rotation.y=.79*sin(t*5)}
   if(kind==='barricade'&&ahead>0)o.position.y=3.2*ease((ahead-21)/13);
   if(row.passed&&r.recover)o.visible=false;
  }
  function hud(t){
   const guard=r.catch>0,wait=r.fail>0,surge=s.power>0;
   const ready=r.energy>.998||guard;
   set(label,s.stage+'구간  '+['돌파','연속','점프'][(s.stage-1)%3]+' '+(s.spree?'성공':s.quest+'/'+s.goal));
   set(detail,'병거 '+max(.7,s.gap).toFixed(1)+'m 뒤');
   fill.style.width=clamp(s.gap/14)*100+'%';
   fill.style.background=s.gap<4.5?'#ff5243':s.gap<8?'#ffb23e':'#7afbe1';
   set(rush,guard?'탈출!':surge?'질주 중':ready?'질주':floor(r.energy*100)+'%');
   rush.style.setProperty('--fuel',round(r.energy*100)+'%');
   rush.classList.toggle('ready',ready);
   rush.classList.toggle('urgent',guard||s.gap<4.3&&ready);
   rush.setAttribute('aria-label',guard?'지금 탈출':ready?'질주':'질주 충전 '+round(r.energy*100)+'%');
   boost.classList.toggle('rw-cool',s.cool>.27);
   const upcoming=s.rows.find(q=>!q.passed);
   const kind=upcoming?.items[0][1],dist=upcoming?.d-s.d;
   const left=(dist-.54)/max(1,pace);
   const aligned=upcoming?.items.find(([k])=>k===s.lane)?.[1];
   const jump=!s.cool&&!s.jump&&left<(aligned==='fall'?.685:.80)&&left>(aligned==='fall'?.223:.1)&&(kind==='fence'||['stone','wheel','fall'].includes(aligned));
   const urgent=guard||s.gap<4.3;
   const text=wait?'따라잡혔어!':guard?'지금 탈출을 눌러!':jump&&!s.power?'지금 점프!':kind==='cut'&&left<1.7?'황금 문으로!':urgent&&!surge&&ready?'병거가 코앞이야! 질주!':r.warning&&!surge?'뒤에서 돌진해!':'';
   set(danger,text);
   set(meter,guard?(r.catch).toFixed(1)+'초':wait?'연속 기록 종료 · '+Math.ceil(r.fail)+'초 후 재출발':'');
   root.classList.toggle('esc-last',guard||wait);
   root.classList.toggle('esc-critical',urgent);
   root.classList.toggle('esc-dead',wait);
   boost.classList.toggle('esc-now',jump);
   if(guard||wait){
    api.hint(guard?'탈출을 누르거나 아래로 쓸어 빠져나가!':'점수는 그대로야. 다음 추격에서는 별로 힘을 모아!');
    note.style.opacity=0;
   }else{
    api.hint(t<4?'별을 따라 달려! 울타리는 점프, 잡히기 전에 질주!':r.warning&&ready?'병거가 가까워질 때 질주하면 탈출 보너스!':kind==='cut'?'막힌 길은 뛰어넘지 못해! 황금 문으로 들어가!':r.energy<.99?'별과 점프로 질주를 충전해!':'점프는 위로, 질주는 아래로 쓸어도 돼!');
   }
   set(token,wait?'':guard?'':s.power>0?'전력 질주':r.streak>=3?r.streak+' 연속':'');
   token.hidden=!token.textContent;
   set(notice,wait?'':guard?'':clip&&!r.charge?'뒤를 봐! 병거가 온다!':'');
  }
  function animate(t,dt,aspect,lean,jump,v,here){
   pace=v;
   const intro=t<1.9&&!reduce;
   const close=r.catch>0||r.fail>0;
   const backwards=intro||(close||r.charge>0)&&!reduce;
   clip=backwards;
   const urgency=ease(1-(s.gap-.72)/11.5),u=reduce?0:t;
   const shocked=!!r.fail;
   const rush=s.power>0,air=jump>.16;
   if(!displayed){sound.event('open');displayed=true}
   zoom=blend(zoom,rush?1:0,1-exp(-dt*6));
   r.lureTime=max(0,(r.lureTime||0)-dt);
   const chaseX=r.lureTime>0?2.28*r.lure:s.x*.87;
   r.x=clamp(blend(r.x,chaseX,1-exp(-dt*(r.lureTime>0?3.82:.84+urgency*2.95))),-2.28,2.28);
   const lag=sin(u*.96)*.22*(1-urgency);
   const nose=s.gap+4.12;
   for(let i=0;i<3;i++){
    const team=teams[i],a=team.base;
    const pos=nose+(i===0?0:i===1?6.66:8.15);
    const x=bend(s.d-pos)-here;
    const line=i?(i===1?-1:1)*(2.04+.26*cos(u*.63)):r.x+lag;
    a.position.set(x+line,.019,pos);
    const theta=Math.atan2(bend(s.d-pos+4.12)-bend(s.d-pos),-4.12);
    a.rotation.y=theta>0?theta-PI:theta+PI;
    team.update(u,r.horse,s.d-pos,urgency);
   }
   world.update(u,dt,here,v,urgency);clouds(u,here,r.horse);
   sound.update(t,dt,v,urgency,clamp((r.x-s.x)/3,-1,1),air);
   for(const target of cloth.ribbons)target(u,v,lean);
   const jumpArc=clamp(jump/2.24),bones=friend.parts;
   if(jumpArc>0){
    for(let i=0;i<2;i++){
     const leg=bones.legs[i],angle=jumpArc*(i?1:.55);
     leg.hip.rotation.x-=angle;leg.knee.rotation.x+=angle*1.094;
    }
   }
   if(!reduce){
    const sprint=shocked?0:1;
    const swing=clamp((bones.legs[0].z-bones.legs[1].z)*2.62,-1,1);
    for(let i=0;i<2;i++){
     const arm=bones.arms[i],armDrive=swing*(i?-1:1);
     const cycle=r.catch?armDrive*.79:armDrive;
     arm.sh.rotation.set((.42+cycle*.97)*sprint+stumble*.16,-arm.side*.136,arm.side*(.2+.3*jumpArc+.42*stumble));
     arm.el.rotation.x=-.33-sprint*(.95-.32*cycle);
    }
    bones.chest.rotation.x+=.14+.11*zoom+stumble*.56;
    bones.chest.rotation.y+=swing*.134*sprint;
    bones.head.rotation.x-=.115+.11*zoom;
    bones.head.rotation.y+=urgency*.73*sin(u*1.9)*ease((4.4-s.gap)/2);
   }
   if(prevJump>.06&&!air&&prevJump>.16){shake=max(shake,.083)}
   prevJump=jump;stumble=max(0,stumble-dt);
   // Wind streaks are world-space, not a painted zoom overlay.
   stream.visible=!reduce&&(rush||urgency>.38||r.warning>0)&&!backwards;
   if(stream.visible){
    for(let i=0;i<count;i++){
     const q=(((u*.686+i*.618)%1)*23)-17,step=(i%2?1:-1);
     const x=step*(3.37+cos(i*37.18)*.69)+bend(s.d-q)-here,y=.13+3.88*((i*.8192)%1);
     lines.setXYZ(i*2,x,y,q);lines.setXYZ(i*2+1,x+.05*step,y+.018,q+(.48+2.76*zoom)*(.85+.26*sin(i)));
    }
    lines.needsUpdate=true;windMat.opacity=.093+.49*zoom+.082*urgency;
   }
   const opening=s.rows.find(m=>!m.passed&&m.items[0][1]==='cut');
   rail.visible=!!opening&&opening.d-s.d<37;
   if(rail.visible){
    const end=opening.d-s.d;
    for(const [i,obj] of strips.entries()){
     const ahead=end-1.26*i+((u*2.2)%1)-.26;
     obj.visible=ahead>0;
     obj.position.set(bend(s.d+ahead)-here+opening.items[0][0]*2.86,.098,-ahead);
    }
    lightMat.opacity=.63+.35*sin(u*5.7);
   }
   const pressure=ease((5.3-s.gap)/4.6);
   const portrait=ease((1.25-aspect)*1.46);
   const shakeFx=reduce?0:shake;
   const leanFx=reduce?0:clamp(lean,-17,17);
   const fov=backwards?(intro?48+7*portrait:52+5*portrait):58.5+5.9*portrait+5*zoom;
   camera.fov=fov;
   camera.near=.16;
   if(backwards){
    const side=clamp(s.x,-2.3,2.3);
    const focus=bend(s.d-nose)-here+r.x;
    const track=clamp((focus-side)/nose,-.29,.29);
    const a=intro?ease(t/1.9):0;
    const zoomIn=r.fail?1:r.catch?ease((1.98-r.catch)/1.98):0;
    const distance=(intro?3.93+1.16*a:4.9)+portrait*(intro?1.23+1.24*a:1.25)-zoomIn*1.13;
    const aimX=side+(intro?1.52-.25*a:(side>0?-1:1)*(2.09+.32*zoomIn))-track*distance;
    camera.position.set(clamp(aimX,-3.81,3.81),1.26+.867*a+.117*sin(10*u)+shakeFx*.1,-distance);
    camera.lookAt(side+(intro?.32:side>0?-.43:.43),1.53+portrait*.063,0);
    if(backwards&&!intro)camera.rotation.z=.015*sin(31*u);
   }else{
    const back=blend(5.26,8.35,portrait)+pressure*(portrait*2.52+.95);
    eyeX=blend(eyeX,s.x*blend(.43,.59,portrait),1-exp(-dt*7.8));
    const tilt=.176-.116*portrait+.12*pressure;
    const elevation=2.82+portrait*.61+pressure*1.63+.136*jump;
    const rock=reduce?0:.027*sin(t*14.85)+shakeFx*.21*cos(43*t);
    const far=clamp((bend(s.d+16)-here)*.021,-.095,.095);
    camera.position.set(eyeX-.012*leanFx+shakeFx*.2*sin(t*52),elevation+rock,back);
    camera.rotation.set(-tilt,-far,.0021*leanFx+shakeFx*.037*sin(t*35),'YXZ');
   }
   camera.updateProjectionMatrix();
   const nearFog=.64*urgency+.15*zoom;
   scene.fog.color.copy(c1).lerp(c2,nearFog*.31);
   sun.color.copy(c3);sun.intensity=.963+.056*sin(t*.11);
   ambient.color.set(0xc4ddff);ambient.groundColor.set(0xe49563);ambient.intensity=.63;bounce.intensity=.25;
   if(!reduce){
    halo.style.opacity=String(clamp(.11+.54*urgency+.24*pressure*sin(t*7.5)+flash));
    impact.style.opacity=String(clamp(flash*.57+glow*.25));
    impact.style.background=flash>0?'#ff5a2b':'#ffe191';
    edge.style.opacity=String(zoom*.82);
   }
   shake=max(0,shake-dt*1.35);flash=max(0,flash-dt*2.61);glow=max(0,glow-dt*2.95);
  }
  function render(){
   if(stop)return;
   const w=root.clientWidth,h=root.clientHeight;
   if(!w||!h)return;
   if(viewW!==w||viewH!==h){
    viewW=w;viewH=h;
    const top=w<585?56:8,mw=round(min(w*(w<585?.65:.36),428,h*.97)),mh=round(min(mw/2.77,h*.215));
    rect={x:round((w-mw)/2),y:top,mw,mh};
    Object.assign(mirror.style,{left:rect.x+'px',top:top+'px',width:mw+'px',height:mh+'px'});
    root.style.setProperty('--esc-top',(top+mh+10)+'px');
   }
   const hidden=[];
   function hideRows(){
    for(const parts of objs.values())for(const part of parts)if(part.visible){hidden.push(part);part.visible=false}
   }
   function restore(){for(const part of hidden)part.visible=true}
   const {x,y,mw,mh}=rect;
   mirror.hidden=clip;
   troop.visible=carry.visible=clip||s.gap<5.3;
   cloud.uniforms.height.value=h*renderer.getPixelRatio();
   if(clip)hideRows();
   renderer.setViewport(0,0,w,h);renderer.setScissorTest(false);renderer.setClearColor(0,0);
   renderer.render(scene,camera);
   if(clip){restore();return}
   const oldShadow=renderer.shadowMap.autoUpdate,windVisible=stream.visible;
   renderer.shadowMap.autoUpdate=false;
   troop.visible=carry.visible=true;hero.visible=stream.visible=false;
   hideRows();
   const front=teams[0].base.position;
   look.position.set(s.x*.36,1.83,-1.77);
   look.aspect=mw/mh;
   look.fov=2*Math.atan(2.18/min(11.2,s.gap*.58+3.89))*180/PI;
   look.lookAt(front.x,1.68,front.z-2.45);look.updateProjectionMatrix();
   cloud.uniforms.height.value=mh*renderer.getPixelRatio();
   renderer.setViewport(x,h-mh-y,mw,mh);renderer.setScissor(x,h-mh-y,mw,mh);
   renderer.setScissorTest(true);renderer.setClearColor(0xffbb79,1);
   renderer.render(scene,look);
   renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);renderer.setClearColor(0,0);
   renderer.shadowMap.autoUpdate=oldShadow;
   hero.visible=true;stream.visible=windVisible;restore();
  }
  function destroy(){
   if(stop)return;
   stop=true;sound.destroy();world.destroy();cloth.dispose();
   for(const team of teams)team.destroy();
   for(const mat of owned)mat.dispose();
  }
  return {speed,item,hud,animate,render,generate,stageChange,leap,dash,pass,destroy};
 };
})();

