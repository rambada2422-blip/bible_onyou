/* 3D 호렙 산자락. 하나의 시드로 같은 목초지를 재현한다.
   양과 목자의 동선은 평평하게, 카메라가 지나는 남쪽에는 낮은 식생만 둔다. */
(function(){
 'use strict';
 window.BOExpHorebLand=function({T,scene,reduce}){
  const land=new T.Group();land.name='Horeb valley';scene.add(land);
  let seed=31993;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,PI,abs,pow,floor,min,max,sqrt}=Math,tau=2*PI;
  const mix=(a,b,t)=>a+(b-a)*t,choose=arr=>arr[floor(rand()*arr.length)];
  const time={value:0},dark={value:0},sunset={value:0};
  const shaders={hbTime:time,hbNight:dark,hbDusk:sunset};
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
     vec3 meadow=mix(vec3(.225,.426,.202),vec3(.68,.771,.303),field*.89+tuft*.29);
     vec3 clay=mix(vec3(.71,.487,.251),vec3(.987,.805,.494),field);
     vec3 base=mix(meadow,clay,max(sand,trail*.81));
     base*=.875+.22*speck+.084*tuft;
     float fleck=step(.846,speck)*smoothstep(.45,.62,field);
     diffuseColor.rgb=base+vec3(.112,.14,.066)*fleck;
    }else if(id<1.5){
     vec2 stone=vec2(.54*p.x+.78*p.z,p.y);
     float rough=valueH(stone*4.6),grain=valueH(stone*.79);
     float band=sin(p.y*4.6+grain*1.67+p.x*.42+rough*.43);
     diffuseColor.rgb*=.783+.17*grain+.17*rough+.062*band;
     diffuseColor.rgb*=.73+.27*smoothstep(0.,1.6,p.y);
     diffuseColor.rgb+=vec3(.096,.072,.046)*smoothstep(.82,.96,band);
    }else if(id<2.5){
     totalEmissiveRadiance+=diffuseColor.rgb*.087;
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
   land.add(o);vs=[];cs=[];fx=[];mark(7);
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
  const shadows=[];
  function shade(x,z,w,l){shadows.push([x,z,w,l])}
  const ochre=[0xbd7044,0xe2a570,0xb3754a,0xd38450,0xa56543,0xeca864];
  // Broken faces meet at a shared ring. Asymmetric spurs make a non-repeating skyline.
  function massif(x,z,w,d,h,far=false){
   mark(1);
   const n=far?10:14,turn=rand()*.55,dx=(rand()-.5)*w*.62,dz=(rand()-.5)*d*.62;
   const silhouette=Array.from({length:n},()=>.77+rand()*.32);
   const tops=Array.from({length:n},()=>.85+rand()*.27);
   const base=far?choose([0x886591,0x795d75,0x996977,0xae7363]):choose(ochre);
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
     const c=far?base:j===4||j===7?0xf0b981:rand()<.27?choose(ochre):base;
     panel(c,old[k],ring[k],ring[b],old[b]);
    }
    old=ring;
   }
   for(let i=1;i<n-1;i++)tri(base,old[0],old[i+1],old[i]);
  }
  for(let j=0;j<20;j++){
   const x=-57+j*5.98;
   massif(x,-53+rand()*7,8+rand()*7,11+rand()*8,19+rand()*21,true);
  }
  batch('Far violet mountain ridges',false,false);
  for(let j=0;j<19;j++){
   const x=-36+j*4.1,H=(abs(x)<7?11:15)+rand()*10;
   massif(x,-30+rand()*5,4+rand()*5,6+rand()*4,H);
   if(j%2===0)massif(x+2,-23,2.7,3.26,H*.66);
  }
  for(const s of [-1,1]){
   for(let j=0;j<9;j++){
    const z=-20+j*3.17,fall=1-.6*j/8;
    massif(s*(20+rand()*2.1),z,5.42,3.55,(8+rand()*11)*fall);
    massif(s*(26+rand()*5),z-3,7,5,12+rand()*16);
   }
   for(let j=0;j<6;j++)massif(s*(7.52+j*2.14),-17.8-rand()*1.67,2.88,3.48,4.2+rand()*7.42);
  }
  batch('Stratified granite escarpment',false,false);
  // A hanging spring and two chutes, foam, turquoise plunge pool and slick stones.
  for(let j=-3;j<=3;j++)massif(j*1.42,-19.4,2.15,2.27,7.93+1.1*cos(j*1.27));
  batch('Spring ledge');
  mark(4);
  for(let j=0;j<56;j++){
   const rim=(a,r,y)=>[6.07*r*cos(a)*(1+.051*sin(6*a)),y,-15.88+3.26*r*sin(a)];
   const l=tau*j/56,r=tau*(j+1)/56;
   tri(0x087e86,[0,.055,-15.88],rim(r,.71,.062),rim(l,.71,.062));
   panel(0x18aca7,rim(l,.71,.062),rim(r,.71,.062),rim(r,.943,.051),rim(l,.943,.051));
   panel(0x73dccc,rim(l,.943,.051),rim(r,.943,.051),rim(r,1,.042),rim(l,1,.042));
  }
  for(const [x,w,h] of [[-.27,1.14,8.22],[1.78,.54,6.98],[-2.17,.38,5.74]]){
   mark(3,(u,y)=>min(1,max(0,(h-y)/1.21)));
   const point=(i,j)=>{
    const a=i/12-.5,t=j/14;
    return [x+a*w*(1.5+t*.82)+.079*sin(i),h*(1-t*t),-18.21+t*2.56+.145*sin(i*2.35)+.38*sin(t*PI)];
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
  function acacia(x,z,h){
   shade(x,z,2.74,1.68);
   mark(1);beam(0x76432b,[x,0,z],[x+.21,h*.54,z-.14],.32,.19,8);
   for(let j=0;j<7;j++){
    mark(1);
    const a=j*2.4,d=j===0?.4:1.4+rand()*1.36;
    const u=x+cos(a)*d,v=h*(.85+rand()*.19),l=z+sin(a)*d;
    const fork=[mix(x,u,.52),v*.68,mix(z,l,.52)];
    beam(0x6e472c,[x+.21,h*.49,z-.14],fork,.14,.086,5);
    beam(0x70462f,fork,[u,v,l],.105,.039,5);
    mark(2,.44);
    lump(0x36572b,u,v,l,1.83,.62,1.52,8);
    for(let k=0;k<19;k++){
     const dx=rand()*2.75-1.37,dz=rand()*2.12-1.06;
     const col=choose([0x557a2e,0x648632,0x70922d,0x8ea438,0x48712a]);
     lump(col,u+dx,v+.54-.22*abs(dx)+.17*sin(k*3.25),l+dz,.45+rand()*.49,.231+rand()*.35,.43+rand()*.42,6);
    }
   }
  }
  for(const S of [-1,1]){
   palm(S*5.97,-14.38,6.35,S);palm(S*7.28,-15,4.4,-S);
   palm(S*14.36,3.67,5.67,S);palm(S*15.62,1.02,7.25,-S);
   acacia(S*14.72,-8.32,4.41);acacia(S*15.72,7.02,3.61);
   for(let j=0;j<4;j++)acacia(S*(8.22+j*1.91),-17.96-rand()*1.52,3.19+rand()*3.71);
   batch('Date palms and umbrella acacias',true);
  }
  for(let i=0;i<176;i++){
   const side=i%2?1:-1;
   const x=i<93?side*(13.88+rand()*2.41):rand()*27-13.5,z=i<93?-13+rand()*22.5:-13.68-rand()*3.67;
   if(i>=93&&abs(x)<5.7&&z<-14.22)continue;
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
  // The floor remains flat. Tufts and blossoms stay below the lambs’ knees.
  for(let patch=0;patch<4;patch++){
   for(let i=0;i<1050;i++){
    const x=(patch%2?1:-1)*rand()*13.18,z=(patch<2?-1:1)*rand()*12.53;
    if(abs(x+4.31+2.72*sin(z*.29))<.93||abs(z-2.25+3.6*sin(.71+x*.28))<.92)continue;
    const h=(.101+rand()*.19)*(z>11?.55:1),angle=rand()*tau;
    mark(2,(a,b)=>b*1.13);
    for(let j=0;j<6;j++){
     const dx=.17*cos(j*2.4+angle),dz=.17*sin(j*2.4+angle);
     const base=[x+.54*dx,.006,z+.54*dz];
     tri(choose([0x799936,0x829336,0x46692b,0x638134,0x9da953]),base,[base[0]+.062,.006,base[2]+.039],[x+dx,h*(.49+rand()*.73),z+dz]);
    }
    if(i%8===0&&z<11){
     const c=choose([0xe38a46,0xffca3e,0xfff3cb,0xf6f4d8,0xa49cef]);
     for(let j=0;j<5;j++){
      const dx=.092*cos(tau*j/5),dz=.092*sin(tau*j/5);
      tri(c,[x,h,z],[x+dx-.47*dz,h+.06,z+dz+.47*dx],[x+dx+.47*dz,h+.06,z+dz-.47*dx]);
     }
    }
   }
   batch('Meadow flowers and windblown grass');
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
   for(let j=0;j<count;j++){
    const a=j*1.718+now*.73;
    if(j<78){
     stars.setXYZ(j,2.53*sin(j*4.77)+.18*cos(a),.19+1.52*abs(sin(a*2.11)),-15.68+cos(j*.89)*.61+sin(a)*.31);
    }else{
     const arg=j*28.4;
     stars.setXYZ(j,12.89*sin(arg)+.27*cos(a),.44+.65*(1+cos(a*1.17)),9.76*cos(j*33.5)+.42*sin(a));
    }
   }
   stars.needsUpdate=true;bright.opacity=.54+.39*night+.17*dusk;
  }
  update(0,0);
  return {update,destroy(){
   scene.remove(land);
   land.traverse(o=>{if(o.geometry)o.geometry.dispose()});
   material.dispose();contact.dispose();bright.dispose();
  }};
 };
})();
