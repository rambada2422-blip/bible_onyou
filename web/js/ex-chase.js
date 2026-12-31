/* 출 2장의 상황에서 착안한 창작 경주. 성경 본편과 분리된 1번 도전 전용 규칙. */
(function(){
 'use strict';
 const names={logs:'쓰러진 나무',sand:'모래늪',pit:'함정',cobra:'코브라',wind:'모래 회오리',stone:'바위'};
 const high=new Set(['cobra','wind']);
 const jumps=new Set(['logs','pit','stone']);
 const stages=[
  ['갈대밭 입구','별',14,'stars','logs cobra pit sand wind stone'],
  ['야자수 숲','점프',5,'jump','logs pit logs stone sand cobra wind'],
  ['강가의 모래톱','따라잡기',2,'caught','sand logs sand pit wind cobra stone'],
  ['코브라의 고개','옆으로 피하기',8,'dodge','cobra sand wind cobra pit logs'],
  ['모래바람 길','연속',6,'chain','sand wind logs sand pit wind cobra'],
  ['무너진 옛길','점프',8,'jump','pit logs stone pit sand cobra logs'],
  ['갈대숲 굽이','따라잡기',3,'caught','sand cobra pit wind logs stone'],
  ['바람의 절벽','옆으로 피하기',11,'dodge','wind cobra sand logs wind cobra pit'],
  ['피라미드 너머','연속',8,'chain','cobra logs pit sand wind stone'],
  ['마지막 강둑','따라잡기',4,'caught','logs cobra pit wind sand stone']
 ];
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const choose=(s,id,k)=>{const t=Math.sin((id+1)*12.9898+(s.seed+31)*73.243+k*17.377)*43758.5453;return t-Math.floor(t)};
 const opening=[
  [[0,'star']],[[0,'logs'],[1,'star']],[[1,'cobra'],[-1,'star']],
  [[-1,'pit'],[0,'star']],[[0,'sand'],[1,'star']],[[1,'wind'],[0,'star']],
  [[0,'cobra'],[1,'star'],[-1,'logs']],[[1,'pit'],[0,'logs'],[-1,'star']],
  [[0,'star'],[-1,'sand'],[1,'wind']],[[0,'logs'],[1,'star']],
  [[-1,'star'],[0,'wind'],[1,'stone']],[[1,'star'],[-1,'cobra']]
 ];
 function generate(s,level){
  const id=s.seq++,stage=stages[level-1],items=[];
  if(id<opening.length)for(const item of opening[id])items.push([...item]);
  else{
   const pool=stage[4].split(' ');
   const pos=choose(s,id,0),prev=s.prevSafe??0;
   const safe=prev===0?(pos<.4?-1:pos<.8?1:0):pos<.65?0:pos<.91?prev:-prev;
   const lanes=[-1,0,1].filter(k=>k!==safe);
   const a=lanes[choose(s,id,1)>.5?1:0],b=lanes.find(k=>k!==a);
   let type=pool[Math.floor(choose(s,id,2)*pool.length)];
   if(s.lastThreat===type)type=pool[(pool.indexOf(type)+1)%pool.length];
   // A single clear line even in the last chapter. Every twelfth row is a breather.
   if(id%12===0){for(const k of [-1,0,1])items.push([k,'star'])}
   else if(id%9===5&&level>=2){
    items.push([safe,'star'],[a,'logs'],[b,'logs']);
   }else{
    items.push([safe,'star'],[a,type]);
    if(choose(s,id,3)<.35+level*.056){
     let second=high.has(type)?(id%2===0?'pit':'logs'):type==='sand'?'cobra':id%2===0?'sand':'wind';
     items.push([b,second]);
    }
   }
   s.lastThreat=type;
  }
  const safe=items.find(p=>p[1]==='star')[0];
  const row={id,d:s.next,items,passed:false};
  s.rows.push(row);
  const cross=Math.abs(safe-(s.prevSafe??0));
  s.prevSafe=safe;
  const extra=cross===2?5:0;
  const gap=id<6?32:level<3?30:level<6?28:27;
  s.next+=gap+extra+(id%12===11?8:0)+choose(s,id,5)*3;
  return row;
 }
 function init(s){
  // An older race may contain car-only pickups. Keep time, character, score, distance and records.
  if(s.rideVersion!==1){
   s.rows=[];s.next=s.d+(s.d>0?35:44);s.rideVersion=1;s.cool=0;s.jump=0;
   s.power=0;s.slow=0;s.charge=0;s.leaps=0;s.avoided=0;s.dunes=0;s.longest=s.combo||0;
   s.gap=clamp(s.gap,5,72);s.spree=0;s.quest=0;s.stage=0;s.prevSafe=0;s.stride=0;
  }
  // These fields also cover camel saves made before the storm challenge.
  for(const key of ['storm','stormHits','escapes','fever','narrow'])if(!Number.isFinite(s[key]))s[key]=0;
  if(!Number.isInteger(s.stormNo))s.stormNo=-1;
 }
 function classify(type,jump,fast){
  if(type==='star')return 'stars';
  if(!type)return 'safe';
  if(type==='sand')return fast?'skim':'bog';
  if(high.has(type))return 'side';
  if(jumps.has(type))return jump>.27?'jump':'trip';
  return 'safe';
 }
 const scoreNames={logs:'통나무',pit:'함정',stone:'바위'};
 function create({makeWings,s,api,host,root,scene,T,camera,sky,sun,ambient,reduce,markText,spray,bar,boost,keyButton,label,detail,edge,fill}){
  init(s);
  const make=(cls,tag='div')=>{const el=document.createElement(tag);el.className=cls;return el};
  const cue=make('ride-call');cue.hidden=true;cue.setAttribute('aria-live','polite');
  const cueIcon=make('ride-sign','span'),cueName=make('ride-name','span'),cueLine=make('ride-line','b');
  cue.append(cueIcon,cueName,cueLine);
  const streak=make('ride-chain'),trail=make('ride-trail'),kick=make('ride-kick');
  streak.hidden=true;root.append(trail,kick,cue,streak);
  let lastCue='',hurt=0,accelerating=0,dramatic=0,shake=0,autoJump=0;
  const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
  const sound=makeSound();
  const sprint=keyButton('rw-sprint','질주',dash,'질주');
  const wings=makeWings?.();
  const trig=()=>s.rows.find(row=>!row.passed&&row.d-s.d>0);
  // The clock is the saved race time. Pausing, reloading or missing a wave never costs a life.
  let stormLeft=0,nextBeat=0,notice='',until=0;
  const flash=(text,seconds=1.12)=>{notice=text;until=api.time()+seconds};
  function burst(){
   s.fever=4.5;s.charge=0;
   spray(32,true);sound.surge();
  }
  function weatherRace(dt,t){
   const wave=Math.floor((t-18)/30),age=t-18-wave*30;
   const limit=wave<4?11.5:wave<12?10:9;
   if(wave>=0&&s.stormNo!==wave){
    s.stormNo=wave;s.stormHits=0;nextBeat=t;
    if(age<1){flash('모래폭풍! 3번 성공해!',1.5);sound.gust()}
   }
   stormLeft=wave<0||s.stormHits>=3?0:Math.max(0,limit-age);
   const pressure=stormLeft>0?.27+.69*age/limit:0;
   s.storm+=(pressure-s.storm)*(1-Math.exp(-dt*5));
   if(s.storm<.001)s.storm=0;
   if(stormLeft>0&&t>=nextBeat){sound.pulse();nextBeat=t+.44+.41*stormLeft/limit}
   if(stormLeft<=0&&s.storm>.1&&s.stormHits<3&&age>=limit&&age<limit+dt)flash('폭풍이 지나갔어!');
  }
  function stormPoint(){
   if(stormLeft<=0)return;
   if(++s.stormHits===3){
    stormLeft=0;s.escapes++;api.add(80);
    burst();flash('폭풍 탈출!  +80',1.45);api.fx('win');
   }else{flash('폭풍 탈출까지 '+(3-s.stormHits)+'번!');sound.swish()}
  }
  function distanceTime(row){
   return row?(row.d-s.d-.86)/Math.max(8,s.stride):9;
  }
  function watchDodge(){
   // Before lateral interpolation the rider must still be on an actual hazard.
   const row=trig();
   if(distanceTime(row)>.36||row.threatLane!==undefined)return;
   for(const [k,h] of row.items)if(h!=='star'&&Math.abs(s.x-k*2.86)<.84&&s.lane!==k){
    if((h==='sand'&&s.power>0)||(jumps.has(h)&&s.jump>0))continue;
    row.threatLane=k;break;
   }
  }
  function dash(){
   if(host.inert)return;
   if(wings?.launch()){sound.rush();return}
   if(s.charge>0){markText('질주를 준비하고 있어!');return}
   s.slow=0;s.stumble='';s.power=2.5;s.charge=7.2;s.gap=Math.max(0,s.gap-3.2);
   markText('질주!  별 점수 두 배');spray(18,true);sound.rush();
  }
  function stageChange(step){
   const meta=stages[step-1];
   if(s.stage!==step){
    s.quest=0;s.spree=0;s.stage=step;s.picks=0;
    if(step>1){markText(meta[0]+'  ·  '+meta[1]+' '+meta[2]);api.fx('win')}
   }
   s.goal=meta[2];s.chapter=meta[0];
   api.hint('좌우로 별을 모아! 나무와 함정 앞에서 점프!');
  }
  function tally(event){
   const task=stages[s.stage-1][3];
   if(task===event)s.quest++;
   if(task==='chain')s.quest=Math.max(s.quest,s.combo);
   if(s.quest>=s.goal&&!s.spree){
    s.spree=1;api.add(70);markText('구간 목표 달성!  +70');api.fx('win');spray(27,true);
   }
  }
  function pass(row,height){
   row.passed=true;
   const hit=row.items.find(([k])=>Math.abs(s.x-k*2.86)<1.34);
   const type=hit?.[1],outcome=s.flight?.air>0&&type!=='star'?'safe':classify(type,height,s.power>0);
   const danger=row.items.some(([k,h])=>high.has(h));
   if(['side','trip','bog'].includes(outcome)){
    s.fever=0;until=0;
    s.combo=0;s.slow=outcome==='bog'?1.53:.92;s.power=0;s.gap=Math.min(76,s.gap+(outcome==='trip'?3.8:5));
    if(outcome==='bog')s.charge=0;
    s.stumble=outcome;shake=.34;hurt=.46;
    markText(outcome==='side'?names[type]+'! 옆길로 피해':outcome==='bog'?'모래에 빠졌어! 질주!':names[type]+'! 조금 먼저 점프해 봐',true);
    sound.hit();api.fx('bad');return;
   }
   const dodge=row.threatLane!==undefined&&Math.abs(s.x-row.threatLane*2.86)>=1.34;
   const narrow=dodge||(outcome==='jump'&&row.lastLeap===hit[0]);
   if(outcome==='safe'&&!danger&&!dodge)return;
   s.combo++;s.longest=Math.max(s.longest,s.combo);s.picks++;
   let gain=outcome==='stars'?12:outcome==='jump'?16:outcome==='skim'?18:7;
   if(outcome==='jump'){s.leaps++;markText(scoreNames[type]+' 넘기 성공!');dramatic=.29}
   if(outcome==='skim'){s.dunes++;markText('모래 위를 질주했어!')}
   if(danger){s.avoided++;tally('dodge')}
   if(s.power>0&&outcome==='stars')gain*=2;
   if(s.fever>0)gain+=12;
   if(narrow){
    gain+=30;s.narrow++;sound.swish();spray(12,true);
    flash(dodge?'아슬아슬!  +30':'절묘한 점프!  +30');
   }
   gain+=Math.min(8,Math.floor(s.combo/3));
   s.gap=Math.max(0,s.gap-(outcome==='safe'?2.2:4.8));s.charge=Math.max(0,s.charge-.32);
   api.add(gain);api.fx(s.combo%5===0?'win':'good');spray(17,true);tally(outcome);
   if(s.combo%5===0){
    markText(s.combo+'연속!  +'+gain);
    if(!stormLeft||s.stormHits!==2)burst();
   }
   if(outcome!=='safe'||dodge)stormPoint();
   wings?.take(row,outcome==='stars');
  }
  function catchUp(){
   s.gap=49;s.rescues++;tally('caught');api.add(90);
   markText('바구니를 따라잡았어!  +90');api.fx('win');spray(38,true);
   s.catchFlash=1.45;dramatic=.47;
  }
  function velocity(dt,t,level){
   s.fever=Math.max(0,s.fever-dt);
   weatherRace(dt,t);watchDodge();
   s.charge=Math.max(0,s.charge-dt);
   s.catchFlash=Math.max(0,(s.catchFlash||0)-dt);
   if(s.slow<=0)s.stumble='';
   shake=Math.max(0,shake-dt);hurt=Math.max(0,hurt-dt);dramatic=Math.max(0,dramatic-dt);
   accelerating+=((s.power>0?1:0)-accelerating)*(1-Math.exp(-dt*7));
   const target=13.1+.68*level+Math.sin(t*.81)*.47;
   const speed=target*(s.slow>0?.44:1+Math.min(.39,.32*accelerating+(s.fever>0?.17:0)+s.storm*.09))*(t<2?.69:1);
   s.stride+=(speed-s.stride)*(1-Math.exp(-dt*11));
   return Math.max(8,s.stride);
  }
  function jump(){
   if(host.inert||s.cool>0||s.flight?.air>0)return;
   // A short early press is held through the approach, so a young player can respect the cue.
   const row=trig(),ahead=distanceTime(row);
   const early=row&&row.items.some(([k,h])=>k===s.lane&&jumps.has(h));
   if(early&&ahead>0&&ahead<=.30)row.lastLeap=s.lane;
   s.cool=1.02;s.jump=.94;
   autoJump=early?clamp(ahead-.71,0,.27):0;
   api.fx('good');sound.leap();
  }
  function jumpHeight(dt){
   const altitude=wings?.lift(dt)||0;
   if(s.flight?.air>0){autoJump=0;return altitude}
   if(autoJump>0){autoJump-=dt;s.jump=.94;s.cool=1.02}
   return s.jump>0?Math.sin(Math.PI*s.jump/.94)*2.06:0;
  }
  function direction(row){
   let d=row.items.find(([k,h])=>h==='star')?.[0];
   if(d===undefined||d===s.lane)return '↔';
   return d>s.lane?'→':'←';
  }
  function guidance(){
   const row=trig(),seconds=distanceTime(row);
   const threat=row&&row.items.find(([k,h])=>k===s.lane&&h!=='star')?.[1];
   let icon='',text='',tone='',help='',limit=1.55;
   const boostOk=s.charge<=0||s.power>.13;
   if(s.flight?.air>0){help='날개를 펴고 달려! 별길을 따라가 봐.'}
   else if(s.stumble==='bog'){
    icon='»';text='모래 탈출 · 질주';tone='sand';help='질주를 눌러 모래늪에서 빠져나와!';
   }else if(threat&&seconds<=limit&&seconds>=0){
    if(jumps.has(threat)){
     icon='↑';tone='jump';text=names[threat]+(seconds>.93?' · 준비':' · 점프!');
     help='노란 신호에 점프! 옆길로 피할 수도 있어.';
    }else if(threat==='sand'&&boostOk){
     icon='»';tone='sand';text=s.power>0?'모래늪 · 질주 중':'모래늪 · 질주!';
     help='질주로 모래 위를 건너거나 옆길로 피해!';
    }else{
     icon=direction(row);tone='avoid';text=names[threat]+' · 옆길!';
     help=high.has(threat)?'코브라와 회오리는 옆길로 피해!':'질주를 준비하는 동안 옆길로!';
    }
   }
   const id=text+icon+(s.flight?.air>0?'air':s.flight?.feathers||0)+(stormLeft>0?'!':s.fever>0?'*':'')+(api.time()>=18?'2':'1');
   if(id!==lastCue){
    lastCue=id;cue.dataset.tone=tone;set(cueName,text);set(cueIcon,icon);
    cue.hidden=!text;
    if(text){
     api.hint(help);
     if(threat==='cobra')sound.hiss();
    }else api.hint(s.flight?.air>0?'날고 있어! 코브라도 뛰어넘어!':s.flight?.feathers>=3?'날아라를 눌러 봐! 잠시 장애물을 뛰어넘어.':stormLeft>0?'별 모으기, 점프, 모래 돌파로 3번 성공해!':s.fever>0?'불꽃 질주 중! 성공할 때마다 12점 더!':api.time()<18?'별을 따라가! 나무는 점프, 코브라는 옆길!':'← → 길 바꾸기  ·  ↑ 점프  ·  Shift 질주');
   }
   if(text)cueLine.style.transform='scaleX('+clamp(seconds/limit,0,1)+')';
   boost.classList.toggle('go-now',tone==='jump'&&seconds<=.93);
   sprint.classList.toggle('go-now',tone==='sand'&&s.charge<=0);
   root.classList.toggle('ride-danger',tone==='avoid');
  }
  function hud(t,step){
   const hot=s.fever>0,stormy=stormLeft>0;
   root.classList.toggle('ride-fever',hot);
   root.classList.toggle('ride-storm',stormy);
   set(label,stormy?'폭풍 '+s.stormHits+'/3 · '+Math.ceil(stormLeft)+'초':step+' · '+stages[step-1][1]+' '+(s.spree?'성공!':s.quest+'/'+s.goal));
   set(detail,'바구니 '+Math.ceil(s.gap)+'m  ·  '+(s.flight?'깃털 '+s.flight.feathers+'/3':s.rescues+'회'));
   fill.style.width=clamp(100-s.gap*1.21,2,100)+'%';
   set(sprint,s.power>0?'질주 중':s.charge>0?'질주 '+Math.ceil(s.charge):'질주');
   sprint.classList.toggle('rw-cool',s.charge>0);
   set(boost,'점프');boost.classList.toggle('rw-cool',s.cool>0);
   edge.style.opacity=String(accelerating);
   kick.style.opacity=String(hurt*1.5);
   trail.style.opacity=String(reduce?0:Math.min(.93,accelerating*.78+(hot?.48:0)));
   const note=t<until?notice:hot?'불꽃 질주 '+Math.ceil(s.fever)+'초':s.combo>=2?s.combo+' 연속':'';
   set(streak,note);streak.hidden=!note;
   streak.classList.toggle('ride-prize',t<until);
   guidance();
  }

  let tracking,widen=0;
  function cameraPose(t,dt,H,ratio,lean,jump,bend,target){
   const portrait=ratio<.94;
   const width=clamp((H-7.4)/13,0,1);
   const dist=clamp(4.05/ratio,6.15,10.35);
   let height=3.33+width*.81;
   let intro=reduce?0:clamp(1-(t-.44)/2.09,0,1);
   intro=intro*intro*(3-2*intro);
   const boom=dist*(1-intro)+(portrait?5.33:4.94)*intro;
   let fov=62+(reduce?0:accelerating*6+2.8*Math.min(1,s.fever)+s.storm*2.4-dramatic*5);
   const player=s.x*(intro+.635*(1-intro))+(1-intro)*.50;
   // Frame both targets. A fixed yaw put the basket off the edge on narrow phones.
   const curve=Math.atan2(bend(s.d+17)-bend(s.d),17);
   const x=target.x-player,z=Math.max(10,-target.z),r=Math.hypot(x,z);
   const offset=clamp(ratio*.305,.122,.296);
   const aim=Math.atan(offset)-Math.atan2(x,z)+Math.asin(clamp(offset*dist/(r*Math.sqrt(1+offset*offset)),0,.46));
   const goal=clamp(aim,-curve-(portrait?.29:.18),-curve+(portrait?.07:.12));
   if(tracking===undefined||intro>.91)tracking=goal;
   tracking+=(goal-tracking)*(1-Math.exp(-dt*6.5));
   let pan=tracking+(reduce?0:.014*Math.sin(s.d*.035));
   if(portrait){
    // Keep all three paths readable before a decision, even in a tight outside turn.
    const limit=ratio*.562,scale=dist*limit/Math.sqrt(1+limit*limit),alpha=Math.atan(limit);
    for(const ahead of [6,11,17,25,34]){
     const left=bend(s.d+ahead)-bend(s.d)-player-2.86;
     const minYaw=-alpha-Math.atan2(left,ahead)-Math.asin(Math.min(.98,scale/Math.hypot(left,ahead)));
     pan=Math.max(pan,minYaw);
    }
    // The basket has width too. Share any remaining framing error between both
    // edges and widen a little on a hairpin rather than panning past the target.
    const rim=ratio*.477;
    const right=Math.atan(rim)-Math.atan2(x,z)+Math.asin(clamp(rim*dist/(r*Math.sqrt(1+rim*rim)),0,.65));
    const excess=Math.max(0,pan-right);
    pan-=.57*excess;
    const expand=Math.min(11,excess*70);
    widen+=(expand-widen)*(1-Math.exp(-dt*(widen<expand?14:4)));
    fov+=widen;
   }
   const yaw=-intro*2.31+(1-intro)*pan;
   const near=.2+Math.min(1,intro*1.9)*(portrait?2.3:2.04)+(1-intro)*Math.max(0,Math.abs(Math.sin(yaw)*boom+player)-2.6)*.72;
   if(Math.abs(camera.fov-fov)>.1||Math.abs(camera.near-near)>.005){camera.near=near;camera.fov=fov;camera.updateProjectionMatrix()}
   height=height*(1-intro)+1.42*intro;
   const bounce=reduce?0:Math.sin(s.d*.76)*.031+shake*.32*Math.sin(t*57);
   const side=Math.sin(yaw)*boom;
   camera.position.set(player+side,height+bounce+jump*.26,Math.cos(yaw)*boom);
   const back=Math.atan((height-3.38)/dist)+.014*width;
   camera.rotation.order='YXZ';camera.rotation.y=yaw;
   camera.rotation.x=-back*(1-intro)+.096*intro;
   camera.rotation.z=reduce?0:clamp(lean*.0031,-.049,.049)+shake*.016*Math.sin(t*33);
   sound.step(s.d,jump,s.power>0);
  }
  return {wings,generate:level=>generate(s,level),pass,stageChange,velocity,jump,jumpHeight,dash,hud,catchUp,cameraPose,destroy:()=>{wings?.destroy();sound.close()}};
 }
 // Hoofbeats and sand are synthesized noises. No recorded audio, music, or network calls.
 function makeSound(){
  let a,buf,last=-1;
  function play(k,hz,span,loud,sharp=1,to=hz,delay=0){
   if(!window.OnyouCampaign?.sound())return;
   try{
    if(!a){
     a=new (window.AudioContext||window.webkitAudioContext)();
     buf=a.createBuffer(1,a.sampleRate*.6|0,a.sampleRate);
     const data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    }
    if(a.state==='suspended')a.resume().catch(()=>{});
    const src=a.createBufferSource(),filter=a.createBiquadFilter(),amp=a.createGain(),start=a.currentTime+delay;
    src.buffer=buf;filter.type=k;filter.frequency.setValueAtTime(hz,start);filter.Q.value=sharp;
    if(to!==hz)filter.frequency.exponentialRampToValueAtTime(to,start+span);
    amp.gain.setValueAtTime(.00001,start);amp.gain.exponentialRampToValueAtTime(loud,start+.009);
    amp.gain.exponentialRampToValueAtTime(.00001,start+span);
    src.connect(filter).connect(amp).connect(a.destination);src.start(start);src.stop(start+span+.004);
   }catch(e){}
  }
  return {
   // Paired noise thuds speed up as the sand closes in. No pitched playback.
   pulse(){play('lowpass',245,.16,.42,3,115);play('lowpass',185,.12,.28,3,105,.145)},
   swish:()=>play('bandpass',3900,.28,.164,1.3,490),
   gust:()=>play('bandpass',270,.58,.24,.83,2100),
   surge(){play('lowpass',440,.4,.33,2,110);play('bandpass',580,.52,.16,.96,5200,.08)},
   step(d,jump,fast){
    const k=Math.floor(d/2.95);
    if(k!==last&&jump<.09){last=k;play('lowpass',k%2?310:410,.13,fast?.45:.34,2.7)}
   },
   hiss:()=>play('bandpass',5800,.42,.116,1.25),
   rush:()=>play('lowpass',1500,.49,.156,1.7),
   leap:()=>play('lowpass',840,.22,.104),
   hit:()=>play('lowpass',225,.37,.51,3),
   close:()=>{a?.close().catch(()=>{})}
  }
 }
 window.BOExpChase={create,classify,generate,init};
})();

