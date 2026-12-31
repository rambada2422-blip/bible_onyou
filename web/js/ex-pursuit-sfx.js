/* 병거 추격전 효과음. 장면별로 짧은 충격음과 굴러가는 소리를 한 번 만들고 재사용한다. */
(()=>{
 'use strict';
 window.BOExpPursuitSound=function({host}){
  const Context=window.AudioContext||window.webkitAudioContext;
  const noop=()=>{};
  if(!Context)return {update:noop,event:noop,destroy:noop};
  const {abs,exp,sin,min,max,PI}=Math,tau=2*PI;
  const limit=(v,a=0,b=1)=>min(b,max(a,Number.isFinite(v)?v:0));
  let graph,dead=false,failed=false,hidden=false,enabled=false;
  let pace=0,inAir=false,nextStep=0,nextHoof=0,nextWheel=0,nextHeart=0;
  const footTime=[0,.16,.352,.513],footWeight=[.87,.54,1,.69];
  let nextSqueak=0,nextRead=-1,nextMix=0,foot=0,hooves=0,watch;
  let seed=0x28d95011;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const noise=()=>rand()*2-1;
  function soundOn(){try{return !!window.OnyouCampaign?.sound()}catch(_){return false}}
  function audible(){return !dead&&!failed&&enabled&&!hidden&&!host.inert&&!document.hidden}
  function close(){
   const g=graph;
   graph=null;
   if(!g)return;
   try{g.master?.disconnect();g.ctx.close()?.catch(noop)}catch(_){}
  }
  function safe(fn){
   try{fn()}catch(_){failed=true;close()}
  }
  // 독립 난수로 소리 변주가 코스나 아이템 추첨에 영향을 주지 않는다.
  function makeBank(ctx){
   const hz=24000,bank=Object.create(null);
   function sample(id,duration,emit){
    const b=ctx.createBuffer(1,Math.ceil(hz*duration),hz),a=b.getChannelData(0);
    let peak=.001;
    for(let i=0;i<a.length;i++){
     const x=i/hz;
     a[i]=emit(x,i)*min(1,i/14,(a.length-1-i)/73);
     peak=max(peak,abs(a[i]));
    }
    for(let i=0;i<a.length;i++)a[i]*=.88/peak;
    bank[id]=b;
   }
   // 말발굽의 앞굽과 뒤굽이 순차적으로 닿아 서로 다른 공명과 모래 마찰음을 낸다.
   for(let k=0;k<4;k++){
    const f=108+rand()*33,rim=344+rand()*96,delay=.013+rand()*.011;
    let sand=0;
    sample('hoof'+k,.22,t=>{
     const a=noise(),q=max(0,t-delay);
     sand+=.52*(a-sand);
     const body=sin(tau*(f*t+1.27*(1-exp(-61*t))))*exp(-28*t);
     const edge=sin(tau*rim*t)*.65*exp(-66*t)+a*.84*exp(-124*t);
     const heel=q>0?(.41*sin(tau*(rim*1.73)*q)+.41*a)*exp(-75*q):0;
     return body+edge+heel+.33*sand*exp(-19*t);
    });
   }
   let low=0,grit=0;
   sample('foot',.178,t=>{
    const a=noise();low+=.063*(a-low);grit+=.52*(a-grit);
    return (sin(tau*(116*t+.83*(1-exp(-58*t))))+.75*low)*exp(-41*t)
      +(grit-low)*(.47*exp(-76*t)+.4*exp(-25*abs(t-.061)));
   });
   sample('spoke',.16,t=>noise()*.55*exp(-147*t)+
    (.86*sin(tau*239*t)+.5*sin(tau*461*t))*exp(-44*t)+.22*sin(tau*1807*t)*exp(-23*t));
   sample('link',.215,t=>noise()*.55*exp(-88*t)+
    (.57*sin(tau*1963*t)+.26*sin(tau*3185*t)+.22*sin(tau*1428*t))*exp(-29*t));
   let rough=0,phase=0;
   sample('leather',.216,t=>{
    rough+=.12*(noise()-rough);
    phase+=tau*(388+49*sin(41*t)+87*rough+154*t)/hz;
    return (sin(phase)+.49*sin(phase*2.8)+1.4*rough)*sin(PI*t/.216)**2*(.73+.27*sin(311*t));
   });
   sample('pulse',.18,t=>(sin(tau*(60*t+.6*(1-exp(-90*t))))+.36*sin(tau*118*t))*exp(-28*t));
   sample('impact',.395,t=>sin(tau*(66*t+1.21*(1-exp(-70*t))))*exp(-16*t)
    +(sin(tau*188*t)*.43+noise()*.74)*exp(-31*t)+noise()*.32*exp(-16*abs(t-.079)));
   for(const [id,duration,weight] of [['wind',1.73,.022],['gravel',1.39,.087],['flyby',.5,.062]]){
    let slow=0,mid=0,fine=0;
    sample(id,duration,t=>{
     const a=noise(),p=t/duration;
     slow+=.009*(a-slow);mid+=weight*(a-mid);fine+=.56*(a-fine);
     const crest=exp(-8*abs(p-.46));
     const sound=mid-slow+(fine-mid)*(id==='flyby'?.37*crest:id==='wind'?.009:.095);
     if(id==='flyby')return sound*crest;
     // 루프 끝의 짧은 이음새와 덜컹거림은 서로 다른 주기를 갖는다.
     return sound*(.76+.12*sin(17*t)+.12*sin(39*t))*(id==='gravel'?.66+.34*sin(103*t)**2:1);
    });
   }
   return bank;
  }
  function setup(){
   const ctx=new Context({latencyHint:'interactive'});
   const g=graph={ctx,shots:new Set(),muted:true};
   g.bank=makeBank(ctx);
   function gain(target,value){
    const a=ctx.createGain();a.gain.value=value;a.connect(target);return a;
   }
   const master=g.master=gain(ctx.destination,0);
   const guard=ctx.createDynamicsCompressor();
   guard.threshold.value=-13;guard.knee.value=8;guard.ratio.value=5;
   guard.attack.value=.004;guard.release.value=.17;guard.connect(master);
   const leftRight=ctx.createStereoPanner?.()||gain(guard,1);
   if(leftRight.pan){leftRight.connect(guard);g.pan=leftRight.pan}
   g.player=guard;
   const filter=ctx.createBiquadFilter();
   filter.type='lowpass';filter.Q.value=-2;filter.frequency.value=810;filter.connect(leftRight);
   g.chase=filter;g.cut=filter.frequency;
   function bed(id,target){
    const src=ctx.createBufferSource(),volume=gain(target,0);
    src.buffer=g.bank[id];src.loop=true;src.connect(volume);src.start();
    return {src,level:volume.gain,rate:src.playbackRate};
   }
   g.wind=bed('wind',guard);g.road=bed('gravel',filter);
  }
  function mute(){
   const g=graph;
   if(!g||g.muted)return;
   g.muted=true;
   const now=g.ctx.currentTime;
   g.master.gain.cancelScheduledValues(now);g.master.gain.setValueAtTime(0,now);
   for(const a of g.shots){try{a.stop()}catch(_){}}
   g.shots.clear();
   for(const b of [g.wind,g.road]){
    b.level.cancelScheduledValues(now);b.level.setValueAtTime(0,now);
   }
   try{g.ctx.suspend()?.catch(noop)}catch(_){}
  }
  function sync(gesture=false){
   if(!audible()){mute();return}
   if(!graph)setup();
   const g=graph,now=g.ctx.currentTime;
   if(g.muted){
    g.muted=false;g.master.gain.setTargetAtTime(.62,now,.012);
    nextStep=nextHoof=nextMix=now;nextHeart=now+.08;nextWheel=now+.143;
    nextSqueak=now+.53;inAir=false;
   }
   if(gesture&&g.ctx.state!=='running')g.ctx.resume()?.catch(noop);
  }
  function shot(id,level,rate=1,delay=0,behind=false){
   const g=graph;
   if(!g||g.muted||level<.001||g.shots.size>=28)return;
   const source=g.ctx.createBufferSource(),vol=g.ctx.createGain();
   source.buffer=g.bank[id];source.playbackRate.value=rate;vol.gain.value=level;
   source.connect(vol);vol.connect(behind?g.chase:g.player);
   g.shots.add(source);source.onended=()=>{g.shots.delete(source);source.disconnect();vol.disconnect()};
   source.start(g.ctx.currentTime+delay);
  }
  function step(t,dt,speed,threat,side,air){
   if(dead||failed)return;
   if(t>=nextRead||t<nextRead-1){nextRead=t+.45;enabled=soundOn()}
   const wasMuted=!graph||graph.muted;
   sync(wasMuted);
   if(!graph||graph.muted)return;
   const g=graph,now=g.ctx.currentTime;
   if(g.ctx.state!=='running')return;
   const u=limit(threat),v=pace=limit(speed/21),running=speed>1,pan=limit(side,-1,1);
   if(now>=nextMix){
    nextMix=now+.045;
    const mix=(a,b)=>a.setTargetAtTime(b,now,.075);
    mix(g.wind.level,running?.015+.119*v*v:.003);
    mix(g.wind.rate,.72+.58*v);
    mix(g.road.level,running?.016+.088*u*u:.001);
    mix(g.road.rate,.74+.62*v+.14*u);
    if(g.pan)mix(g.pan,pan*.69);
    mix(g.cut,720+6180*u*u);
   }
   if(!running)return;
   if(!air&&inAir){shot('foot',.147,.72);shot('gravel',.049,2.11);nextStep=now+.17}
   inAir=!!air;
   if(!air&&now>=nextStep){
    nextStep=now+.304-v*.127;
    shot('foot',.057+v*.041,((foot++)%2?.98:1.08)+noise()*.047);
   }
   const pressure=.041+.118*u**1.35;
   if(now+.035>=nextHoof){
    const start=max(now,nextHoof),offset=start-now,period=.595-.177*v-.064*u;
    nextHoof=start+period+noise()*.016;
    const k=hooves++;
    // 앞발과 뒷발의 착지 간격을 다르게 하고 바짝 붙으면 두 번째 말의 발굽도 들려준다.
    for(let j=0;j<4;j++){
     const a=offset+footTime[j]*period+rand()*.011;
     shot('hoof'+((j+k)%4),pressure*footWeight[j],.93+noise()*.096,a,true);
     if(u>.34&&j%2===0)shot('hoof'+((j+k+1)%4),pressure*.45,1.1+noise()*.07,a+.048,true);
    }
   }
   if(now>=nextWheel){
    nextWheel=now+.135+.15*(1-v)+rand()*.058;
    shot('spoke',.016+.043*u,.85+rand()*.41,0,true);
    if(rand()<.31)shot('link',.006+.017*u,.85+rand()*.33,.026,true);
   }
   if(now>=nextSqueak){
    nextSqueak=now+1+rand()*2.45;
    shot('leather',.007+.023*u,.79+rand()*.42,0,true);
   }
   if(u>.63&&now>=nextHeart){
    const strength=limit((u-.63)/.37);
    nextHeart=now+.73-.29*strength;
    shot('pulse',strength*.115,.98);shot('pulse',strength*.078,1.21,.118);
   }
  }
  function fire(kind){
   if(!audible()||!graph||graph.muted)return;
   switch(kind){
    case 'hit':shot('impact',.24);shot('spoke',.11,.85,.05);shot('link',.046,.8,.09);break;
    case 'leap':shot('foot',.105,1.21);shot('flyby',.093,1.48);break;
    case 'near':shot('flyby',.19,1.08+pace*.43);shot('link',.024,1.3,.157,true);break;
    case 'escape':shot('flyby',.172,.72);shot('gravel',.035,1.8);break;
    case 'dash':shot('foot',.124,.86);shot('flyby',.245,.965);shot('flyby',.097,1.45,.25);break;
    case 'alert':shot('link',.056,1.22,0,true);shot('spoke',.107,1.07,.049,true);shot('leather',.058,1,.113,true);break;
    case 'catch':shot('impact',.224,.83);shot('spoke',.172,1.08,.092,true);shot('gravel',.087,1.74);break;
    case 'open':shot('spoke',.154,.59);shot('leather',.048,.65,.065);shot('impact',.16,.78,.279);break;
   }
  }
  function toggle(e){enabled=typeof e.detail==='boolean'?e.detail:soundOn();safe(()=>sync(true))}
  function resume(){safe(()=>sync(true))}
  function hide(){hidden=true;safe(mute)}
  function show(){hidden=false;resume()}
  function unlock(){if(!graph||graph.ctx.state!=='running')resume()}
  window.addEventListener('onyou-soundchange',toggle);
  window.addEventListener('pagehide',hide);
  window.addEventListener('pageshow',show);
  document.addEventListener('visibilitychange',resume);
  document.addEventListener('pointerdown',unlock,true);
  document.addEventListener('keydown',unlock,true);
  if(window.MutationObserver){
   watch=new MutationObserver(resume);watch.observe(host,{attributes:true,attributeFilter:['inert']});
  }
  enabled=soundOn();resume();
  return {
   update(...args){safe(()=>step(...args))},
   event(kind){safe(()=>fire(kind))},
   destroy(){
    if(dead)return;
    dead=true;watch?.disconnect();
    window.removeEventListener('onyou-soundchange',toggle);
    window.removeEventListener('pagehide',hide);
    window.removeEventListener('pageshow',show);
    document.removeEventListener('visibilitychange',resume);
    document.removeEventListener('pointerdown',unlock,true);
    document.removeEventListener('keydown',unlock,true);
    safe(mute);close();
   }
  };
 };
})();
