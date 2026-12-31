/* 3D 호렙 산자락. 하나의 시드로 같은 목초지를 재현한다.
   양과 목자의 동선은 평평하게, 카메라가 지나는 남쪽에는 낮은 식생만 둔다. */
(function(){
 'use strict';
 window.BOExpHorebLand=function({T,scene,reduce,summer}){
  const land=new T.Group();land.name='Horeb valley';scene.add(land);
  let seed=31993;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,PI,abs,pow,floor,min,max,sqrt}=Math,tau=2*PI;
  const mix=(a,b,t)=>a+(b-a)*t,choose=arr=>arr[floor(rand()*arr.length)];
  const time={value:0},dark={value:0},sunset={value:0};
  const shaders={hbTime:time,hbNight:dark,hbDusk:sunset};
  // A shallow wadi winds across the pasture. The same curve shapes the stream,
  // damp soil and reed edge, so footsteps, hoof wakes and flowers all line up.
  const river=z=>-2.6+4.64*Math.tanh((z-1.31)*.37)-.91*cos(z*.65)+.42*sin(z*.89);
  const width=z=>1.11+.23*cos(z*1.26)+.125*sin(.57*z);
  const dry=(x,z)=>abs(river(z)-x)-width(z);
  const waterVars={
   ...shaders,hbSky:{value:summer?.texture||null},
   hbRect:summer?.uniforms.skyRect||{value:new T.Vector4(0,0,1,1)},
   hbRipples:{value:Array.from({length:6},()=>new T.Vector4(0,0,-8,0))}
  };
  const waterMaterial=new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:waterVars,
   vertexShader:`
     varying vec3 wP;
     varying vec4 reflection;
     varying float distToBank;
     attribute vec2 hbPart;
     void main(){
       wP=position;
       distToBank=hbPart.y;
       // Mirror the water point through the observer's horizontal plane.
       reflection=projectionMatrix*viewMatrix*vec4(position.x,2.*cameraPosition.y-position.y,position.z,1.);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
    uniform float hbTime,hbNight,hbDusk;
    uniform sampler2D hbSky;
    uniform vec4 hbRect,hbRipples[6];
    varying vec3 wP;
    varying vec4 reflection;
    varying float distToBank;
    float hashW(vec2 p){
      vec3 a=fract(vec3(p.xyx)*vec3(.1123,.1047,.1561));
      a+=dot(a,a.yxz+15.712);return fract((a.x+a.y)*a.z);
    }
    float noiseW(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hashW(i),hashW(i+vec2(1.,0.)),f.x),mix(hashW(i+vec2(0.,1.)),hashW(i+vec2(1.)),f.x),f.y);
    }
    void main(){
      float t=hbTime;
      vec2 st=wP.xz;
      float ripple=noiseW(st*vec2(3.,15.)+vec2(t*.61,-t*2.3));
      float f=noiseW(st*vec2(2.,7.)-vec2(t*.51,t*1.43));
      float r=noiseW(st*vec2(5.,43.)+vec2(t*.71,-t*4.07));
      float crest=ripple*.48+f*.31+r*.21;
      float bank=distToBank+(.48-ripple)*.13+.16*(f-.5);
      if(bank<-.02)discard;
      vec2 uv=reflection.xy/reflection.w*.5+.5;
      float ring=0.;
      for(int i=0;i<6;i++){
        vec4 mark=hbRipples[i];float life=t-mark.z;
        float d=length(st-mark.xy)-life*mark.w;
        ring+=(1.-smoothstep(.49,.95,life))*(1.-smoothstep(.001,.025,abs(d))+.41*(1.-smoothstep(.001,.012,abs(d+.144))));
      }
      vec2 offset=vec2((f-.5)*.052,.015*(r-.5)+.071*(crest-.45)-.027*ring);
      vec2 texUV=hbRect.xy+(uv+offset)*hbRect.zw;
      texUV.x+=.042*sin(st.y*1.43+.062*t)+.019*sin(st.x*3.27+.081*t);
      vec3 haze=vec3(.75,.927,1.);
      vec3 sky=mix(haze,vec3(.106,.469,.887),clamp(texUV.y,0.,1.));
      ${summer?'sky=mix(sky,texture2D(hbSky,clamp(texUV,vec2(.002),vec2(.998))).rgb,smoothstep(.0,.11,texUV.y));':''}
      float elevation=abs(normalize(cameraPosition-wP).y);
      float fresnel=.81-.36*elevation+.12*f;
      vec3 blue=mix(vec3(.11,.682,.689),vec3(.081,.427,.637),.94-crest*.33);
      float line=texUV.y+.093*sin(st.x*1.7+.11*sin(st.y))+.04*(r-.5);
      vec3 creek=mix(blue,sky,fresnel);
      vec3 mirage=mix(vec3(.045,.347,.374),vec3(.045,.632,.358),f*crest);
      creek=mix(mirage,creek,smoothstep(-.01,.23,line));
      creek+=vec3(.051,.087,.076)*(ripple+f-.53);
      vec3 sand=mix(vec3(.81,.79,.53),vec3(.23,.777,.732),.82*crest);
      creek=mix(sand,creek,smoothstep(.015,.26,bank));
      creek=mix(creek,mix(vec3(.99,.54,.26),vec3(.32,.38,.73),crest),.52*hbDusk);
      creek=mix(creek,vec3(.028,.145,.32)+vec3(.12,.2,.2)*crest,hbNight*.91);
      float sparkle=smoothstep(.76,.91,.32*f+.47*r+.32*ripple);
      float ray=pow(max(.0,1.-abs(uv.x-.16+sin(t*.5+st.y)*.06)),4.);
      float seam=(1.-smoothstep(.012,.042,abs(bank-.058)))*(.15+.39*r);
      creek+=vec3(1.,.95,.73)*(sparkle*(.4+1.22*ray)+.76*ring+seam)*(.96-hbNight*.42);
      gl_FragColor=vec4(creek,1.);
    }`
  });
  const common='uniform float hbTime,hbNight,hbDusk;varying vec3 hbP;varying float hbID;';
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  material.onBeforeCompile=s=>{
   Object.assign(s.uniforms,shaders);
   s.vertexShader=common+'attribute vec2 hbPart;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    hbID=hbPart.x;
    float w=hbPart.y;
    vec3 p=position;
    float sway=.62*sin(1.86*hbTime+p.x*.93+p.z*.38)+.38*sin(3.14*hbTime+.62*p.z-p.x*1.13);
    if(hbID>1.5&&hbID<2.5){
     transformed.x+=w*(.07+.14*sway);
     transformed.z+=w*.048*sin(hbTime*1.83-p.z);
     transformed.y+=w*.031*sway;
    }else if(hbID>2.5&&hbID<3.5){
     transformed.z+=w*(.082*sin(p.y*2.7+hbTime*6.+p.x*5.)+.045*sway);
    }else if(hbID>4.5&&hbID<5.5){
     transformed.y+=w*.056*sway;
     transformed.x+=w*.063*sin(hbTime*2.68+p.z*1.61);
    }
    hbP=transformed;
   `);
   s.fragmentShader=common+`
    float grainH(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1221,.1257,.1478));a+=dot(a,a.yzx+19.78);return fract((a.x+a.y)*a.z);}
    float valueH(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(grainH(i),grainH(i+vec2(1,0)),f.x),mix(grainH(i+vec2(0,1)),grainH(i+1.),f.x),f.y);
    }
   `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 p=hbP;
    vec2 q=p.xz;
    float id=hbID;
    if(id<.5){
     float field=valueH(q*.31),tuft=valueH(q*2.47),speck=valueH(q*vec2(17.,28.));
     float sand=smoothstep(11.,14.8,max(abs(q.x),abs(q.y)+.86)+field*1.86);
     float path=abs(q.x+4.65+2.72*sin(q.y*.29)+field*.67);
     float fork=abs(q.y-2.5+sin(.71+q.x*.28)*3.6+field*.63);
     float trail=1.-smoothstep(.11,1.75,min(path,fork)+tuft*.31);
     float meadowShade=valueH(q*.37+vec2(-hbTime*.24,hbTime*.12));
     vec3 meadow=mix(vec3(.037,.275,.203),vec3(.656,.872,.202),field*.94+tuft*.23);
     meadow*=mix(vec3(.57,.73,.93),vec3(1.04,1.03,1.),smoothstep(.13,.74,meadowShade));
     vec3 clay=mix(vec3(.71,.487,.251),vec3(.987,.805,.494),field);
     vec3 base=mix(meadow,clay,max(sand,trail*.81));
     float river=-2.6+4.64*(2./(1.+exp(-.74*(q.y-1.31)))-1.)-.91*cos(q.y*.65)+.42*sin(q.y*.89);
     float width=1.11+.23*cos(q.y*1.26)+.125*sin(.57*q.y);
     float bank=smoothstep(.01,.42,abs(river-q.x)-width+tuft*.14);
     base=mix(mix(vec3(.187,.334,.221),vec3(.57,.561,.31),tuft),base,bank);
     base*=.789+.26*speck+.103*tuft;
     float fleck=step(.846,speck)*smoothstep(.45,.62,field);
     diffuseColor.rgb=base+vec3(.112,.14,.066)*fleck;
    }else if(id<1.5){
     vec2 stone=vec2(.54*p.x+.78*p.z,p.y);
     float rough=valueH(stone*4.6),grain=valueH(stone*.79);
     float band=sin(p.y*4.6+grain*1.67+p.x*.42+rough*.43);
     diffuseColor.rgb*=.783+.17*grain+.17*rough+.062*band;
     diffuseColor.rgb*=.73+.27*smoothstep(0.,1.6,p.y);
     diffuseColor.rgb+=vec3(.096,.072,.046)*smoothstep(.82,.96,band);
     if(p.z < -21.){
      vec2 rock=vec2(p.x+p.z*.61,p.y);
      float b=rock.y*1.7+grain*.94+rough*.22+.37*sin(rock.x*.87);
      float fleck=valueH(rock*vec2(4.6,16.));
      diffuseColor.rgb*=.79+.29*fleck+.135*rough-.35*smoothstep(.84,.976,fract(b));
      diffuseColor.rgb+=vec3(.147,.113,.053)*(1.-smoothstep(.0,.127,fract(b)));
      float wet=valueH(rock*vec2(1.74,.34));
      float moss=smoothstep(.55,.84,wet+.217*fleck)*smoothstep(.66,.96,clamp((rock.y-6.)*.2,0.,1.)+.12*rough);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.156,.276,.06)+vec3(.235,.38,.154)*fleck,moss*.94);
     }
    }else if(id<2.5){
     float hbShade=valueH(p.xz*.47+vec2(-hbTime*.24,hbTime*.12));
     float blade=smoothstep(.01,.27,p.y);
     diffuseColor.rgb*=mix(vec3(.37,.59,.57),vec3(1.08,1.,.96),smoothstep(.07,.72,hbShade)*.53+blade*.51);
     totalEmissiveRadiance+=diffuseColor.rgb*(.12+.17*blade);
    }else if(id<3.5){
     float stream=valueH(vec2(p.x*14.+p.z*5.,p.y*1.62+hbTime*5.8));
     float m=valueH(vec2(p.x*4.34,p.y*.75+hbTime*3.5));
     diffuseColor.rgb=mix(vec3(.049,.54,.67),vec3(.83,.998,1.),smoothstep(.26,.88,stream*.62+m*.46));
     totalEmissiveRadiance+=diffuseColor.rgb*.37;
    }else if(id<4.5){
     float wave=valueH(q*vec2(1.6,12.3)+vec2(hbTime*.51,hbTime*1.57));
     float sun=smoothstep(.69,.91,wave);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,1.,.94),sun*.86);
     diffuseColor.rgb*=.88+.29*wave;totalEmissiveRadiance+=vec3(.14,.39,.39)*.25+vec3(.52,.46,.33)*sun;
    }else if(id<5.5){
     totalEmissiveRadiance+=diffuseColor.rgb*.25;
    }else if(id<6.5){
     totalEmissiveRadiance+=vec3(1.,.521,.12)*(.25+hbNight+hbDusk*.68);
    }else{
     diffuseColor.rgb*=.911+.147*valueH((q+vec2(.35*p.y,p.y))*14.);
    }
   `);
  };
  let vs=[],cs=[],fx=[],id=7,weight=0;
  const ink=new T.Color(),mark=(i,w=0)=>{id=i;weight=w};
  function tri(c,a,b,d){
   ink.setHex(c);vs.push(...a,...b,...d);
   for(const p of [a,b,d]){
    cs.push(ink.r,ink.g,ink.b);fx.push(id,typeof weight==='function'?weight(...p):weight);
   }
  }
  function panel(c,a,b,d,e){tri(c,a,b,d);tri(c,a,d,e)}
  function batch(name,cast=false,receive=true,mat=material){
   if(!vs.length)return;
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(vs,3));
   g.setAttribute('color',new T.Float32BufferAttribute(cs,3));
   g.setAttribute('hbPart',new T.Float32BufferAttribute(fx,2));g.computeVertexNormals();
   const o=new T.Mesh(g,mat);o.name=name;o.receiveShadow=receive;o.castShadow=cast;
   land.add(o);vs=[];cs=[];fx=[];mark(7);return o;
  }
  // Tapered branch, pole or rail between any two points.
  function beam(c,a,b,r,r2=r,n=6){
   const A=new T.Vector3(...a),B=new T.Vector3(...b),dir=B.clone().sub(A).normalize();
   const u=new T.Vector3(...(abs(dir.y)<.89?[0,1,0]:[1,0,0])).cross(dir).normalize(),v=dir.clone().cross(u);
   const pt=(j,s)=>{const t=tau*j/n;return (s?B:A).clone().addScaledVector(u,cos(t)*(s?r2:r)).addScaledVector(v,sin(t)*(s?r2:r)).toArray()};
   for(let j=0;j<n;j++)panel(c,pt(j,0),pt(j+1,0),pt(j+1,1),pt(j,1));
  }
  function lump(c,x,y,z,w,h,d,n=6){
   const ring=[];
   for(let i=0;i<n;i++){
    const t=tau*i/n;ring.push([x+cos(t)*w*(.76+rand()*.34),y+h*(rand()-.5)*.39,z+sin(t)*d*(.76+rand()*.34)]);
   }
   for(let j=0;j<n;j++){
    const a=ring[j],b=ring[(j+1)%n];
    tri(c,a,[x+w*.1,y+h,z],b);tri(c,b,[x,y-h,z],a);
   }
  }
  mark(0);
  panel(0xffffff,[-70,0,35],[70,0,35],[70,0,-88],[-70,0,-88]);
  batch('Meadow, cattle trails and dunes');
  for(let j=0;j<194;j++){
   const z=-18.4+j*.161,q=z+.161;
   const bank=(z,s)=>[river(z)+s*width(z),.024,z];
   mark(4,(x,y,p)=>width(p)-abs(x-river(p)));
   for(const [a,b] of [[-1,0],[0,1]])panel(0,bank(z,a),bank(z,b),bank(q,b),bank(q,a));
  }
  batch('Reflections of high summer',false,false,waterMaterial);
  const shadows=[];
  function shade(x,z,w,l){shadows.push([x,z,w,l])}
  const ochre=[0x52645b,0x7c805e,0x798266,0x878876,0x665c54,0xab9277];
  // Broken faces meet at a shared ring. Asymmetric spurs make a non-repeating skyline.
  function massif(x,z,w,d,h,far=false){
   mark(1);
   const n=far?10:14,turn=rand()*.55,dx=(rand()-.5)*w*.62,dz=(rand()-.5)*d*.62;
   const silhouette=Array.from({length:n},()=>.77+rand()*.32);
   const tops=Array.from({length:n},()=>.85+rand()*.27);
   const base=far?choose([0x237896,0x388897,0x1b6989,0x3e7394]):choose(ochre);
   const levels=far?[[0,1],[.37,.73],[.721,.39],[.92,.151],[1,.003]]:
    [[0,1],[.14,.85],[.36,.74],[.401,.71],[.42,.62],[.71,.53],[.76,.534],[.81,.42],[.95,.27],[1,.037]];
   let old;
   for(let j=0;j<levels.length;j++){
    const [t,r]=levels[j],ring=[];
    for(let k=0;k<n;k++){
     const a=tau*k/n+turn+.17*t;
     const f=r*silhouette[k]*(.91+rand()*.145);
     ring.push([x+cos(a)*w*f+dx*t*t,h*t*(1+(tops[k]-1)*(.65+.31*t))-.24,z+sin(a)*d*f+dz*t*t]);
    }
    if(old)for(let k=0;k<n;k++){
     const b=(k+1)%n;
     const c=far?base:j===4||j===7?0x938867:rand()<.27?choose(ochre):base;
     panel(c,old[k],ring[k],ring[b],old[b]);
    }
    old=ring;
   }
   for(let i=1;i<n-1;i++)tri(base,old[0],old[i+1],old[i]);
  }
  for(let j=0;j<20;j++){
   const x=-57+j*5.98;
   massif(x,-53+rand()*7,8+rand()*7,11+rand()*8,5+pow(abs(x)*.038,1.31)*6+rand()*4,true);
  }
  batch('Far violet mountain ridges',false,false);
  for(let j=0;j<19;j++){
   const x=-36+j*4.1,H=1.7+min(1.2,abs(x)*.075)*(2.9+rand()*4.1);
   massif(x,-30+rand()*5,4+rand()*5,6+rand()*4,H);
   if(j%2===0)massif(x+2,-23,2.7,3.26,H*.66);
  }
  for(const s of [-1,1]){
   for(let j=0;j<9;j++){
    const z=-20+j*3.17,fall=1-.6*j/8;
    massif(s*(20+rand()*2.1),z,5.42,3.55,(4+rand()*4)*fall);
    massif(s*(26+rand()*5),z-3,7,5,7+rand()*9);
   }
   for(let j=0;j<6;j++)massif(s*(7.52+j*2.14),-17.8-rand()*1.67,2.88,3.48,1.75+rand()*3.21);
  }
  batch('Stratified granite escarpment',false,false);
  // Tiers of granite and mist follow the spring down to the existing pool.
  const stableSeed=seed;
  for(const d of [-1,1]){
   for(let j=0;j<5;j++)massif(d*(7.2+j*4.07),-39+j*1.08,6+rand()*3,8,13.8+j*1.25+rand()*3.14,true);
  }
  for(const [x,z,w,h] of [[-10.2,-34,6.2,16.2],[-4.1,-31,5.3,11.6],[-7.1,-33,6.68,13.4],
                            [8.81,-32,6.44,15.14],[4.1,-32,5.49,10.32],[14.36,-30,5.2,13.81]]){
   massif(x,z,w,5.17,h);
  }
  // Worn horizontal ledges at the top of both chutes.
  for(const [x,h,w,z] of [[-6.99,11.87,1.55,-25.74],[5.82,9.72,1.36,-25.1]]){
   for(let k=-3;k<=3;k++){
    const s=h+cos(k*3.74)*.35-.16;
    const cx=x+k*1.284,cz=z-.816+rand()*.37,r=1.148+rand()*.27;
    mark(1);
    const cliff=[[-.4,r*1.972,0x695245],[s*.34,r*1.41,0x88624a],[s*.73,r*1.222,0x986947],
                 [s*.765,r*1.14,0x693b31],[s*.794,r*1.28,0xb79067],[s*.966,r*1.26,0xa47253],[s,r,0xd3a063]];
    for(let i=1;i<cliff.length;i++){
     const [y0,a]=cliff[i-1],[y1,b,c]=cliff[i];
     beam(c,[cx,y0,cz],[cx,y1,cz],a,b,9)
    }
    mark(2);
    lump(k%2?0x66ad45:0x548138,cx,s-.034,cz,1.67,.349,1.46,7);
    for(let i=0;i<6;i++){
     const xx=cx+rand()*1.67-.72,zz=cz+rand()*1.49-.55;
     mark(1);lump(0x735440,xx,s-.053,zz,.547,.46,.482);
     if(abs(k)<2&&i%2)continue;
     const crown=s+.461+rand()*.493;
     mark(2);
     for(let q=0;q<4;q++)lump(choose([0x5a9340,0x3c7b54,0x377455,0x93b24a]),xx+cos(q*1.56)*.28,crown+rand()*.224,zz+sin(q*1.56)*.271,.528,.327+rand()*.283,.484);
     mark(1);beam(0x614629,[xx,s-.023,zz],[xx,crown,zz],.087,.056,5)
    }
   }
   for(let k=0;k<37;k++){
    const xx=x-4.67+k*.266,zz=z+.982+rand()*.197;
    if(abs(x-xx)<w*1.1)continue;
    mark(2);const len=2.44*rand()+.33;
    lump(0x557738,xx,h-.164,z+.174,.67,.361,1.046);
    for(let j=0;j<9;j++){
     const a=j/9,f=xx+.06*cos(k+a*7),y=h-.146-len*a;
     const r=(1-a)*.154+.05,b=j%2?-1:1,p=[f,y,zz-.22*a];
     tri(choose([0x295c39,0x95ae49,0x719031]),[f-.096,y,zz],[f+.096,y,zz],[f+r*b,y-r*2.3,zz+.09]);
     if(j>0)tri(0x6d742e,p,[f-.062,y+.05,zz],[xx,y+len/8,zz+.062])
    }
   }
   const pos=(i,j)=>{
    const u=i/24,v=j/20;
    return [x+(u-.5)*(1.91+v*v*.82)*w+.12*cos(62*u),h*(1-v*v)-.18+.162*sin(u*12),z+1.11+3.346*v+.296*sin(v*PI)+.146*sin(38*u)];
   };
   mark(3,1);
   for(let i=0;i<24;i++)for(let j=0;j<20;j++)if(i!==2&&i!==21)panel(0x8cdbff,pos(i,j),pos(i+1,j),pos(i+1,j+1),pos(i,j+1));
  }
  seed=stableSeed;
  batch('Sunlit cascades',false,false);
  // A fine spray diffracts sun and moonlight over the valley. The arc is fixed in the world.
  const prismMat=new T.ShaderMaterial({
   uniforms:shaders,side:T.DoubleSide,transparent:true,depthWrite:false,
   vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float hbTime,hbNight,hbDusk;varying vec2 v;
    void main(){
     vec2 p=v-vec2(0.,-6.58);
     float r=length(p),a=atan(p.x,p.y);
     float m=.48+.5*sin(a*39.+hbTime*.72);
     float x=(16.35-r)*1.84;
     vec3 tint=.54+.50*cos(x+vec3(0.,-2.05,-4.31));
     tint=mix(tint,vec3(.37,.684,1.),hbNight*.67);
     vec3 c=mix(tint,vec3(1.,1.,.92),.27+.068*m);
     float core=1.-smoothstep(.31,1.71,abs(r-15.05));
     float second=1.-smoothstep(0.,1.291,abs(r-18.56));
     float sheen=.118*exp(-.213*abs(r-14.41))+.064*second;
     float arc=smoothstep(.63,4.86,p.y)*(.594*core+sheen)*(.95+.05*m);
     gl_FragColor=vec4(mix(c,vec3(.99,.79,.63),.23*hbDusk),arc*(1.-.48*hbNight));
    }`
  });
  const prism=new T.Mesh(new T.PlaneGeometry(44,30),prismMat);
  prism.position.set(0,6.58,-22.28);prism.renderOrder=-1;land.add(prism);
  // A hanging spring and two chutes, foam, turquoise plunge pool and slick stones.
  for(let j=-3;j<=3;j++)massif(-6+j*1.43,-19.4,2.15,2.27,4.65+.69*cos(j*1.27));
  batch('Spring ledge');
  mark(4);
  for(let j=0;j<56;j++){
   const rim=(a,r,y)=>[-5.96+6.07*r*cos(a)*(1+.051*sin(6*a)),y,-15.88+3.26*r*sin(a)];
   const l=tau*j/56,r=tau*(j+1)/56;
   tri(0x087e86,[-5.96,.055,-15.88],rim(r,.71,.062),rim(l,.71,.062));
   panel(0x18aca7,rim(l,.71,.062),rim(r,.71,.062),rim(r,.943,.051),rim(l,.943,.051));
   panel(0x73dccc,rim(l,.943,.051),rim(r,.943,.051),rim(r,1,.042),rim(l,1,.042));
  }
  for(const [x,w,h] of [[-6.16,1.16,4.41],[-4.46,.49,3.8],[-7.93,.42,3.51]]){
   mark(3,(u,y)=>min(1,max(0,(h-y)/1.21)));
   const point=(i,j)=>{
    const a=i/12-.5,t=j/14;
    return [x+a*w*(1.56+t*.76)+.153*sin(i*2.76+t*8.),h*(1-t*t),-18.21+t*2.56+.147*sin(i*2.35)+.47*sin(t*PI)+.11*sin(t*14.)];
   };
   for(let j=0;j<14;j++)for(let i=0;i<12;i++)panel(0x6dfff2,point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1));
   mark(5,1);
   for(let j=0;j<41;j++)lump(choose([0xbef4ea,0x75d6d8,0xf4fffe]),x+(rand()-.5)*w*2.25,.085+rand()*.21,-15.61+(rand()-.5)*.73,.11+rand()*.25,.14+rand()*.26,.23,4);
  }
  batch('Cold spring, cataract and foam');
  function palm(x,z,h,side){
   const dx=side*1.28,pt=t=>[x+dx*(t+.24*sin(t*PI)),t*h,z+.45*t*t];
   shade(x,z,.81,.65);
   mark(1);
   for(let i=0;i<14;i++)beam(i%3?0x9a5e37:0xbd8256,pt(i/14),pt((i+1)/14),.241-i*.004,.282-i*.005,8);
   const [u,v,l]=pt(1);
   for(let j=0;j<23;j++)lump(choose([0xb44a21,0xe09228]),u+.36*cos(j*2.4),v-.16-rand()*.57,l+.36*sin(j*2.4),.113,.176,.127,4);
   mark(2,(a,b,d)=>min(1.16,Math.hypot(a-u,d-l)*.41));
   for(let j=0;j<16;j++){
    const a=j*2.4,U=cos(a),V=sin(a),q=j/16,L=(2.91+rand()*.35)*(1-.41*q*q);
    const leaf=(t,w=0,d=0)=>[u+L*t*U-w*V,v+t*(1.47+q*2.92)-3.22*t*t-d,l+L*t*V+w*U];
    for(let i=0;i<14;i++){
     const t=i/14,r=(i+1)/14;
     panel(0x889943,leaf(t,-.026),leaf(t,.026),leaf(r,.026),leaf(r,-.026));
     for(const k of [-1,1]){
      const w=.49*pow(sin((t+.01)*PI),.61);
      tri(choose([0x346534,0x71a23b,0x477335,0x63813a]),leaf(t),leaf(r),leaf(r+.05,k*w,.14+w*rand()*.52));
     }
    }
   }
  }
  // Leaves in sun and shade are baked into a reusable procedural branch texture.
  // Each tuft has a different pitch and size, with a moving silhouette instead of a solid cap.
  const stems=document.createElement('canvas');stems.width=stems.height=384;
  const ctx=stems.getContext('2d');
  function leaf(cx,cy,angle,q,shade){
   ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);
   ctx.fillStyle=shade;
   ctx.beginPath();ctx.moveTo(0,0);
   ctx.bezierCurveTo(-q*.31,-q*.24,-q*.32,-q*.57,0,-q);
   ctx.bezierCurveTo(q*.34,-q*.57,q*.31,-q*.24,0,0);ctx.fill();
   ctx.fillStyle='rgba(249,255,194,.21)';ctx.beginPath();ctx.moveTo(0,0);
   ctx.bezierCurveTo(-q*.31,-q*.24,-q*.32,-q*.57,0,-q);ctx.fill();
   ctx.restore();
  }
  const tones=[['#073735','#115638','#28662f','#487028'],['#207c32','#457d26','#509827','#66ac28'],['#7ebb20','#a1ce29','#9ed823','#d4e453']];
  for(let level=0;level<3;level++){
   for(let q=0;q<42;q++){
    const a=rand()*tau,r=(1-.14*level)*143*sqrt(rand()),x=192+r*cos(a),y=229+r*.73*sin(a)-level*36;
    const b=(x-192)/99+rand()*.43;
    for(let j=0;j<11;j++){
     const l=rand()*42;
     const tangent=b*.41+sin(3.3*j)*1.71+rand()*.5-.25;
     leaf(x+l*sin(tangent),y-l*cos(tangent),tangent,.57*(18+rand()*33),choose(tones[level]));
    }
   }
  }
  const leafMap=new T.CanvasTexture(stems);
  const leafMat=new T.MeshBasicMaterial({map:leafMap,vertexColors:true,side:T.DoubleSide,alphaTest:.31});
  leafMat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,shaders);
   shader.vertexShader='uniform float hbTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float wave=sin(position.x*.71+position.z*1.1+hbTime*1.42)+.49*sin(hbTime*2.76+position.y*5.);
    transformed.x+=.079*wave*uv.y;transformed.y+=.025*wave*uv.y;
   `);
   shader.fragmentShader='uniform float hbNight, hbDusk;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb*=mix(mix(vec3(1.),vec3(1.13,.76,.49),hbDusk),vec3(.21,.31,.62),hbNight);
   `);
  };
  const leafV=[],leafUV=[],leafC=[];
  function tuft(x,y,z,w,h,azimuth,rise,lum){
   const c=cos(azimuth),s=sin(azimuth),lean=.21*(rand()-.5);
   for(const ix of [0,1,2,0,2,3]){
    const a=(ix===1||ix===2)?1:0,b=ix>=2?1:0;
    const dx=(a-.5)*w+lean*b,dz=(b-.5)*rise;
    leafV.push(x+c*dx-s*dz,y+h*(b-.5),z+s*dx+c*dz);
    leafUV.push(a,b);
    const l=lum*(b?.99:.64);
    leafC.push(l,l*1.04,l*.9+.09);
   }
  }
  function leaves(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(leafV,3));
   g.setAttribute('color',new T.Float32BufferAttribute(leafC,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(leafUV,2));
   const tree=new T.Mesh(g,leafMat);tree.name='Acacia leaves';land.add(tree);
  }
  function acacia(x,z,h){
   shade(x,z,2.74,1.68);
   mark(1);beam(0x5c4636,[x,0,z],[x+.21,h*.54,z-.14],.29,.187,8);
   for(let j=0;j<6;j++){
    const a=2.4*j;
    beam(0x53402f,[x+.15,.81,z-.07],[x+.84*cos(a),.034,z+.78*sin(a)],.17,.04,5);
   }
   for(let j=0;j<7;j++){
    mark(1);
    const a=j*2.4,d=j===0?.4:1.4+rand()*1.36;
    const u=x+cos(a)*d,v=h*(.85+rand()*.19),l=z+sin(a)*d;
    const fork=[mix(x,u,.42),v*.68,mix(z,l,.42)];
    beam(0x6e472c,[x+.21,h*.49,z-.14],fork,.14,.086,5);
    beam(0x70462f,fork,[u,v,l],.105,.039,5);
    for(let k=0;k<4;k++){
     const a=tau*rand(),r=.74+rand()*.42;
     beam(0x4c3b2a,fork,[u+cos(a)*r,v-.18+rand()*.28,l+sin(a)*r],.062,.015,4);
    }
    mark(2,.44);
    lump(0x143f24,u,v,l,1.36,.35,1.08,8);
    for(let k=0;k<17;k++){
     const a=k*2.4,d=1.28*sqrt(rand()),dx=cos(a)*d,dz=sin(a)*d;
     const y=v+.36-.51*d*d+rand()*.57;
     tuft(u+dx,y,l+dz,1.91+rand()*.9,1.27+rand()*.48,(rand()-.5)*2.1,.27+rand()*.8,.73+.37*(y-v)+rand()*.17);
    }
    tuft(u,v+.18,l,2.65,1.6,.1,.45,1.09);
   }
  }
  for(const S of [-1,1]){
   palm(S*8.17,-14.38,6.95,S);palm(S*9.15,-15,4.48,-S);
   palm(S*14.36,3.67,5.67,S);palm(S*15.62,1.02,7.25,-S);
   acacia(S*13.52,-8.32,6.17);acacia(S*15.72,7.02,3.61);
   for(let j=0;j<4;j++)acacia(S*(8.22+j*1.91),-17.96-rand()*1.52,3.7+rand()*3.48);
   batch('Date palms and umbrella acacias',true);
  }
  // Isolated trees frame the pen without occupying playable positions.
  acacia(-4.38,-13.14,5.14);acacia(4.49,-12.6,4.45);
  batch('Dappled shade at the waterline',true);
  for(let j=0;j<178;j++){
   const x=rand()*52-26,z=-18.8-rand()*3,y=abs(x)>.6?rand()*2.7:1.44;
   tuft(x,y,z,2.96+rand()*1.4,1.43+rand()*1.85,rand()*1.4-.7,.1,.53+rand()*.39);
  }
  leaves();
  for(let i=0;i<176;i++){
   const side=i%2?1:-1;
   const x=i<93?side*(13.88+rand()*2.41):rand()*27-13.5,z=i<93?-13+rand()*22.5:-13.68-rand()*3.67;
   if(i>=93&&abs(x+5.96)<5.7&&z<-14.22)continue;
   const r=rand()*.66+.21;
   mark(1);lump(choose(ochre),x,.129,z,r,r*(.61+rand()*.56),r*.889,7);shade(x,z,r*1.26,r*.95);
   mark(2,.4);
   for(let j=0;j<5;j++)lump(choose([0x6d9639,0x738732,0x375533]),x+cos(2.41*j)*.53,.242,z+sin(2.41*j)*.51,.414,.243+rand()*.29,.33,5);
  }
  batch('Rock garden and sage');
  function tent(x,z,w,c){
   const h=2.91,front=z+1.71,back=z-1.71;
   shade(x,z,w*.81,2.12);mark(7);
   for(const k of [-1,1]){
    const edge=x+k*w*.5;
    panel(c,[edge,.057,back],[edge,1.69,back],[edge,1.69,front],[edge,.057,front]);
    panel(c,[edge,1.65,front],[x,h,front],[x+k*.63,.023,front],[edge,.023,front]);
    beam(0x784327,[edge,.05,front+.04],[edge,1.8,front+.04],.064);
    beam(0x7c522e,[edge,1.69,front],[edge+k*.61,.035,front+.3],.018);
    for(let j=0;j<12;j++){
     const u=back-.25+.33*j;
     const left=[x,h,u],right=[edge+k*.22,1.61,u];
     panel(j%4===1?0xf5d69b:c,left,right,[right[0],1.61,u+.332],[x,h,u+.332]);
     if(j%2===0)tri(0xeab953,[edge,1.73,front+.05],[edge,1.54,front+.05],[x+k*.42,1.37,front+.05]);
    }
   }
   panel(0x542820,[x-.94,0,front-.15],[x+.94,0,front-.15],[x+.94,2.91,front-.15],[x-.94,2.91,front-.15]);
   beam(0x593528,[x,0,front],[x,h+.37,front],.069);
   mark(6);lump(0xffb253,x+.29,1.73,front+.06,.143,.23,.147,6);
   mark(2,(a,b,d)=>abs(a-x));tri(0xb34226,[x,h+.12,front],[x,h+.69,front],[x+.92,h+.43,front]);
   mark(7);beam(0x7a4421,[x,h,front],[x,h+.75,front],.04);
  }
  tent(-10.11,-15.39,4.51,0xb94926);tent(10.44,-15.44,4.43,0x1c6568);
  for(const side of [-1,1]){
   const x=side*13.52;
   for(let i=0;i<13;i++){
    if(i===6||i===7)continue;
    const z=-12.41+1.68*i,h=1.02+rand()*.23;
    beam(0x925b34,[x,0,z],[x,h,z],.098,.076);
    if(i===5||i===12)continue;
    for(const y of [.41,.87]){
     beam(0xb37d46,[x,y,z],[x,y+.04,z+1.68],.067,.06);
     beam(0xd0a75a,[x,y-.057,z],[x,y+.093,z],.116,.116);
    }
   }
  }
  batch('Canvas tents, wool dyes and cedar rails',true);
  // Irregular wildflower sprays instead of star markers, with flexible blade tips.
  const fieldColors=[0x6aab2a,0x699334,0x296326,0x5c9936,0xabbf31,0x287a33,0x5da02d];
  const petals=[0xff6432,0xffaf17,0xfff3cb,0xeef6ff,0x85b5ff,0xa691fa,0xff4c43];
  function flower(x,z,h,r,c){
   mark(2,(a,b)=>max(.0,b*1.12));
   const y=h*1.22;
   tri(0x3d7c24,[x-.009,.0,z],[x+.011,.0,z],[x,y+.013,z]);
   const lean=rand()*.41+.39;
   for(let j=0;j<5;j++){
    const dx=r*cos(tau*j/5),dz=r*sin(tau*j/5);
    tri(c,[x,y,z],[x+dx-.57*dz,y+.038+dz*lean,z+dz+.53*dx],[x+dx+.57*dz,y+.038+dz*lean,z+dz-.53*dx]);
   }
   tri(0xffd62e,[x-r*.42,y+.013,z+.011],[x+r*.42,y+.013,z+.011],[x,y+.054,z-.014]);
  }
  for(let patch=0;patch<4;patch++){
   for(let i=0;i<1670;i++){
    const x=(patch%2?1:-1)*rand()*13.18,z=(patch<2?-1:1)*rand()*13.3;
    if(abs(x+4.31+2.72*sin(z*.29))<.82||abs(z-2.25+3.6*sin(.71+x*.28))<.81||dry(x,z)<.008)continue;
    const h=(.136+rand()*.21)*(.76+.29*sin(.46*x+z)),angle=rand()*tau;
    mark(2,(a,b)=>b*1.63);
    for(let j=0;j<7;j++){
     const dx=.17*cos(j*2.4+angle),dz=.17*sin(j*2.4+angle);
     const base=[x+.49*dx,.006,z+.49*dz];
     tri(choose(fieldColors),base,[base[0]+.052,.006,base[2]+.031],[x+dx,h*(.49+rand()*.73),z+dz]);
    }
    if(i%5===0&&z<12.2){
     const c=choose(petals);flower(x,z,h+.11,.053+rand()*.046,c);
     if(i%15===0)flower(x+.161,z+.083,h+.13,.066,c);
    }
   }
   batch('Meadow flowers and windblown grass');
  }
  for(let i=0;i<620;i++){
   const u=i%2?1:-1,z=rand()*24-12,x=river(z)+u*(width(z)+rand()*.51);
   if(i%3===0){
    mark(1);const r=.045+.106*rand();lump(choose([0x6f8684,0x846b59,0x4e5957,0xb4b1a4,0xa4987b]),x-.29*u,.035,z,r*1.68,r*.68,r,6);
   }else{
    mark(2,(a,b)=>b*1.42);
    for(let j=0;j<7;j++){
     const w=.047+rand()*.022;
     tri(choose(fieldColors),[x,.009,z],[x+w,.009,z-.013],[x+(rand()-.5)*.75,.13+rand()*.33,z+.22*sin(j*1.59)]);
    }
    if(i%2)flower(x,z,.31+rand()*.16,.065,choose(petals));
   }
  }
  batch('Flat river stones, reeds and iris');
  // Migrating storks bank over the stream, alternating a power stroke and a long glide.
  // One articulated flock in one draw, with black primary feathers and elongated legs.
  const flockMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
  const flyers=[];
  for(let i=0;i<5;i++){
   const first=vs.length;
   mark(7);
   beam(0xf9f9fa,[0,0,-.45],[0,0,.27],.034,.122,7);
   beam(0xd1dbe1,[0,0,.27],[0,.025,.43],.122,.048,7);
   beam(0xfcffff,[0,.01,.28],[0,.135,.68],.07,.046,7);
   lump(0xfffbef,0,.13,.67,.079,.083,.12,7);
   beam(0xef733d,[0,.135,.73],[0,.089,1.03],.036,.005,6);
   for(const side of [-1,1]){
    beam(0x94281e,[side*.043,-.012,-.29],[side*.05,-.06,-.91],.021,.009,5);
    const v=(x,y,z)=>[side*x,y,z];
    panel(0xffffff,v(.012,0,.24),v(.61,.13,.22),v(.71,.07,-.33),v(0,0,-.32));
    panel(0xf9feff,v(.61,.13,.22),v(1.03,.061,.05),v(.92,.01,-.29),v(.71,.07,-.33));
    for(let j=0;j<10;j++){
     const t=j*.105,x=.6+.37*t,y=.079-.062*t,z=-.11+.14*t;
     const wing=v(1.06+.16*t+.104*sin(3*t),-.02-.18*t,-.42+.51*t);
     tri(j%2?0x17253b:0x2e3950,v(x-.12,y,z),wing,v(wing[0]*side-.14,wing[1],wing[2]-.083));
    }
   }
   flyers.push([first,vs.length]);
  }
  const baseFlight=vs;
  const flock=batch('Storks over the spring',false,false,flockMaterial);
  flock.frustumCulled=false;flock.visible=!reduce;
  const flightBuffer=flock.geometry.attributes.position;
  flightBuffer.setUsage(T.DynamicDrawUsage);
  function flight(t){
   if(reduce)return;
   for(let i=0;i<flyers.length;i++){
    const [a,b]=flyers[i],offset=t-i*.43;
    const path=offset*.153+.409;
    const x=sin(path)*26-9.1,z=cos(path)*16-22.8-i*1.1;
    const y=7.48+sin(path*2)*1.22+.43*i+1.15*cos(i*1.81);
    const yaw=path+PI*.5,bank=.24+.14*sin(offset*.97);
    const flap=.79*max(0,cos(t*1.28+i*.41))*sin(t*8.9+i*.97);
    const scale=1.15-.128*i;
    for(let k=a;k<b;k+=3){
     const u=baseFlight[k],q=baseFlight[k+1],p=baseFlight[k+2];
     const A=bank+Math.sign(u)*(flap+.17),c=cos(A),s=sin(A);
     const lv=scale*(u*c-q*s),lp=p*scale;
     flightBuffer.setXYZ(k/3,x+lv*cos(yaw)+lp*sin(yaw),y+scale*(q*c+u*s),z+lp*cos(yaw)-lv*sin(yaw));
    }
   }
   flightBuffer.needsUpdate=true;
  }
  const contact=new T.MeshBasicMaterial({color:0x381e15,side:T.DoubleSide,transparent:true,opacity:.235,depthWrite:false});
  for(const [x,z,w,d] of shadows)for(let j=0;j<10;j++){
   const pt=i=>[x+w*cos(tau*i/10),.012,z+d*sin(tau*i/10)];
   tri(0,[x,.012,z],pt(j),pt(j+1));
  }
  batch('Ambient contact',false,false,contact);
  const sparkle=new T.BufferGeometry(),count=186;
  const stars=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  sparkle.setAttribute('position',stars);
  const bright=new T.PointsMaterial({size:.17,color:0xfff9c6,depthWrite:false,transparent:true,blending:T.AdditiveBlending});
  bright.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 a=abs(gl_PointCoord-.5)*2.;
    diffuseColor.a*=max(0.,1.-length(a))+.5*max(0.,1.-min(a.x,a.y)*8.);
   `);
  };
  const dots=new T.Points(sparkle,bright);dots.frustumCulled=false;land.add(dots);
  function update(t,dt,night=0,dusk=0){
   const now=reduce?0:t;
   time.value=now;dark.value=night;sunset.value=dusk;
   flight(now);flock.visible=!reduce&&night<.71;
   for(let j=0;j<count;j++){
    const a=j*1.718+now*.73;
    if(j<78){
     stars.setXYZ(j,-5.93+2.53*sin(j*4.77)+.18*cos(a),.19+1.52*abs(sin(a*2.11)),-15.68+cos(j*.89)*.61+sin(a)*.31);
    }else{
     const arg=j*28.4;
     stars.setXYZ(j,12.89*sin(arg)+.27*cos(a),.44+.65*(1+cos(a*1.17)),9.76*cos(j*33.5)+.42*sin(a));
    }
   }
   stars.needsUpdate=true;bright.opacity=.54+.39*night+.17*dusk;
  }
  update(0,0);
  let rippleIndex=0;
  function step(actor,now,scale=1){
   if(reduce||dry(actor.x,actor.z)>.03)return false;
   waterVars.hbRipples.value[rippleIndex++%6].set(actor.x,actor.z,now,.82*scale);
   return true;
  }
  return {update,destroy,step,dry};
  function destroy(){
   scene.remove(land);
   land.traverse(o=>{if(o.geometry)o.geometry.dispose()});
   material.dispose();contact.dispose();bright.dispose();waterMaterial.dispose();leafMat.dispose();leafMap.dispose();flockMaterial.dispose();prismMat.dispose();
  }
 };
})();
