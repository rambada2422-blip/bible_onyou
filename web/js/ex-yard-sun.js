/* A day on the Nile. Only the village's own sky instance is modified. */
(function(){
 'use strict';
 window.BOYardSun=function(T,scene,sky,sun,hemi,rim,quiet){
  const warm={value:0},tm={value:0},angle={value:0},air=scene.getObjectByName('Onyou • Summer');
  const horizon=new T.Color(0xbcddec),honey=new T.Color(0xffac77),skyBlue=new T.Color(0xfffaff),peach=new T.Color(0xffbba3);
  if(air){
   const m=air.material;
   m.uniforms.dusk=warm;m.uniforms.rot=angle;
   m.fragmentShader='uniform float dusk,rot;\n'+m.fragmentShader.replace('gl_FragColor=vec4(rgb,summerLight);',`
    float elev=clamp(st.y,0.,1.);
    float gleam=smoothstep(.53,.97,rgb.r);
    float hor=1.-elev;
    vec3 heavens=mix(vec3(.80,.275,.231),vec3(.102,.12,.36),smoothstep(.14,.98,elev));
    vec3 sunset=mix(heavens, mix(vec3(.99,.371,.135),vec3(.45,.219,.397),elev),smoothstep(.13,.79,rgb.r));
    sunset+=vec3(.54,.34,.109)*gleam+vec3(.48,.213,.076)*hor*hor;
    vec2 p=vec2((st.x-.381)*2.45+rot,st.y-(.802-.282*dusk));
    float d=max(length(p),.003);
    float rays=sin(24.*atan(p.y,p.x)+clock*.043);
    float scatter=.047/(.077+d*d*7.4)+.010/(.027+d*d*7.3);
    sunset+=vec3(1.,.689,.185)*scatter*(.9+rays*.082);
    vec3 cr=mix(rgb,sunset,dusk)+vec3(.098,.045,.011)*scatter;
    cr+=smoothstep(.81,.98,dusk)*(1.-smoothstep(.034,.039,d))*vec3(.93,.72,.27);
    gl_FragColor=vec4(cr,summerLight);`);
   m.needsUpdate=true;
  }
  // World-space pollen and drifting dust, with depth testing around the players and trees.
  const n=205,geometry=new T.BufferGeometry(),verts=[],kinds=[];
  let seed=314;
  function rand(){seed=Math.imul(seed,16807)>>>0;return seed/4294967296}
  for(let i=0;i<n;i++){verts.push((rand()-.5)*16,.14+rand()*4.8,rand()*16-9);kinds.push(rand()*6.283)}
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(kinds,1));
  const dust=new T.ShaderMaterial({
   uniforms:{clock:tm,dusk:warm},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`attribute float seed; uniform float clock,dusk; varying float a;
    void main(){
     vec3 p=position;
     p.x+=sin(clock*.41+seed*2.6)*.64+sin(p.z+clock*.7)*.2;
     p.z+=sin(clock*.46+seed)*.29;
     p.y+=sin(p.x*1.44+seed*4.+clock*.47)*.21+.1;
     vec4 center=modelViewMatrix*vec4(p,1.);
     float flash=pow(.5+.5*sin(seed*18.+clock*2.23),5.);
     a=(.089+.66*flash+dusk*.11)*smoothstep(.97,2.5,-center.z)*(1.-smoothstep(8.,15.,-center.z));
     gl_Position=projectionMatrix*center;
     gl_PointSize=clamp((19.+11.*flash)/max(1.,-center.z),1.5,11.);
    }`,
   fragmentShader:`varying float a;
    void main(){vec2 p=gl_PointCoord-.5;float u=dot(p,p);
     gl_FragColor=vec4(1.,.794,.348,a*(exp(-16.*u)+.52*exp(-120.*u)));}`
  });
  const pollen=new T.Points(geometry,dust);pollen.visible=!quiet;pollen.frustumCulled=false;scene.add(pollen);
  return {update(t,cam){
   // 10 minutes, from sunlight to the last apricot glow.
   const k=Math.min(1,Math.max(0,(t-38)/520)),l=k*k*(3-2*k)+.52*Math.pow(Math.max(0,1-t/67),2);
   warm.value=l;tm.value=quiet?0:t;
   angle.value=Math.sin(cam.rotation.y)*.035;
   scene.fog.color.copy(horizon).lerp(honey,l);scene.fog.density=.0215+.009*l;
   sun.color.setRGB(1,.822-.237*l,.603-.32*l);sun.intensity=.99+.18*l;
   hemi.color.copy(skyBlue).lerp(peach,l*.64);hemi.intensity=.834-.15*l;
   rim.intensity=.39+.29*l;rim.color.setRGB(1,.84-.31*l,.56-.26*l);
   return l
  },dispose(){scene.remove(pollen);dust.dispose();geometry.dispose()}}
 };
 // Tiny, non-musical foley engine. The campaign's sound switch remains authoritative.
 window.BOYardFoley=function(){
  let audio,buf,disabled=false;
  function unlock(){
   if(disabled||!window.OnyouCampaign?.sound())return;
   try{
    if(!audio){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
     audio=new Audio();buf=audio.createBuffer(1,audio.sampleRate*.66|0,audio.sampleRate);
     const v=buf.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
   }catch(e){disabled=true}
  }
  function hit(freq,dur,vol,delay=0,q=.8){
   if(!audio||audio.state!=='running'||!window.OnyouCampaign?.sound())return;
   const at=audio.currentTime+delay,s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();
   s.buffer=buf;f.type='bandpass';f.frequency.setValueAtTime(freq,at);f.frequency.exponentialRampToValueAtTime(freq*.55,at+dur);
   f.Q.value=q;g.gain.setValueAtTime(.00004,at);g.gain.exponentialRampToValueAtTime(vol,at+.008);
   g.gain.exponentialRampToValueAtTime(.00003,at+dur);s.connect(f);f.connect(g);g.connect(audio.destination);
   s.start(at);s.stop(at+dur+.01)
  }
  return {unlock,play(k){
   if(k==='step'){hit(214,.115,.137);hit(1800,.11,.043,.026)}
   if(k===0){hit(3800,.39,.091);hit(6100,.24,.063,.08)}
   if(k===1){hit(510,.28,.21);hit(2220,.19,.06,.05)}
   if(k===2){for(let i=0;i<6;i++)hit(1150+Math.random()*1950,.22,.12,i*.053,3.1)}
   if(k===3){hit(435,.38,.23);hit(1360,.32,.14,.082,2.7)}
   if(k===4){hit(169,.26,.58);hit(758,.092,.23,.026,2);hit(235,.13,.29,.11)}
   if(k===5){for(let i=0;i<6;i++)hit(181+i%2*74,.19,.31,.12*i)}
  },dispose(){if(audio&&audio.state!=='closed')audio.close().catch(()=>{});buf=null}}
 };
})();
