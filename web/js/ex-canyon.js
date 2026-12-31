/* 병거 협곡. 주로의 거리만 읽어 절벽, 다리, 깃발, 바람을 배치한다.
   길의 굽이는 구역이 바뀔 때만 정점에 반영한다. 앞뒤 카메라는 같은 지형을 본다. */
(function(){
 'use strict';
 window.BOExpCanyon=function({T,scene,bend,reduce,s}){
  const {PI,cos,sin,abs,max,min,exp,floor,sqrt,hypot}=Math,TAU=2*PI;
  const mod=(x,p)=>((x%p)+p)%p, sat=x=>min(1,max(0,x));
  const group=new T.Group();scene.add(group);group.name='Canyon corridor';
  const time={value:0},wind={value:0};
  let seed=23401;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const choose=arr=>arr[floor(rand()*arr.length)];
  const grit=new Uint8Array(128*128*4);
  for(let i=0;i<grit.length;i+=4){
   const x=(i/4)%128,y=floor(i/512),t=y+1.87*sin(x*.049+2.3*sin(y*.098))+1.1*sin(x*.098);
   grit[i]=rand()*255;grit[i+1]=128+59*sin(t*.49)+32*cos(t*1.18)+28*sin(t*2.45)+9*rand();
   grit[i+2]=128+76*cos(x*.93+2.9*sin(y*.098))+(rand()-.5)*84;grit[i+3]=255;
  }
  const tex=new T.DataTexture(grit,128,128,T.RGBAFormat);
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const rock=1,wood=2,cloth=3,leaves=4,fire=5,metal=6,scroll=7;
  mat.onBeforeCompile=sh=>{
   Object.assign(sh.uniforms,{canyonT:time,canyonWind:wind,canyonNoise:{value:tex}});
   const common='varying vec3 vCanyon;varying vec2 vKind;uniform float canyonT,canyonWind;\n';
   sh.vertexShader=common+'attribute vec2 detail;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float k=detail.x,w=detail.y;vCanyon=position;vKind=vec2(k,1.);
    if(k>2.5 && k<5.5){
      float a=position.z*.91+position.x*1.26;
      float gust=sin(canyonT*3.42+position.y*1.85+a)+.4*cos(canyonT*6.2+position.z*2.+position.y*3.84);
      if(k<3.5){
       float whip=sin(canyonT*5.58+position.y*4.7+a);
       float billow=w*(.51+.32*canyonWind);
       transformed.z+=billow*(1.34+.54*gust+.48*whip);
       transformed.x+=billow*(.18*whip+.25*gust);
       transformed.y+=billow*(.41+.17*gust);
       vKind.y=.86+.16*whip+.11*gust;
      }else if(k<4.5){
       transformed.x+=.15*w*gust;
       transformed.y+=.087*w*gust;
       transformed.z+=.189*w*gust;
       vKind.y=.9+.13*gust;
      }else{
       transformed.z+=w*(.16+.14*gust);
       transformed.y+=w*.16*sin(canyonT*17.+a);
      }
    }
   `);
   sh.fragmentShader=common+'uniform sampler2D canyonNoise;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float kind=vKind.x;
    vec2 uvC=vec2(vCanyon.z+.88*vCanyon.x,vCanyon.y);
    vec3 gritC=texture2D(canyonNoise,uvC*vec2(.21,.28)).rgb;
    if(kind<1.5){
     vec2 shoulder=vec2(vCanyon.z+vCanyon.x*.64,vCanyon.y-vCanyon.z*.053);
     float seam=texture2D(canyonNoise,shoulder*vec2(.072,.136)).g;
     float lap=1.-smoothstep(.01,.099,abs(seam-.22));
     diffuseColor.rgb*=.795+.145*gritC.r+.255*seam-.085*lap;
     diffuseColor.rgb+=vec3(.072,.039,.017)*smoothstep(.68,.91,gritC.g);
    }else if(kind<2.5){
     diffuseColor.rgb*=.72+.29*gritC.b+.16*gritC.r;
    }else if(kind<4.5){
     diffuseColor.rgb*=vKind.y*(.937+.11*gritC.r);
    }else if(kind<5.5){
     diffuseColor.rgb+=vec3(1.,.55,.09);
    }else if(kind<6.5){
     diffuseColor.rgb+=vec3(.24,.2,.09)*pow(max(0.,cos(uvC.y*3.+uvC.x*1.4)),14.);
    }else{
     vec2 course=uvC*vec2(1.36,2.7);
     course.x+=.5*floor(course.y);
     diffuseColor.rgb*=.85+.17*gritC.r-.17*(1.-smoothstep(.0,.05,min(fract(course.x),fract(course.y))));
    }
   `);
  };
  const rust=0x99432a,gold=0xf5ae39,ivory=0xffe096,dark=0x502118,cedar=0x87401e,red=0xb91e14,
   indigo=0x0d3557,lapis=0x087578,linen=0xffda8b,bark=0x7e401a;
  const span=14;
  function stamp(which,detailLevel){
   const xyz=[],rgb=[],uv=[],lamps=[];
   const col=new T.Color();
   let shade=1,kind=rock;
   function pt(v){
    xyz.push(v[0],v[1],v[2]);rgb.push(col.r*shade,col.g*shade,col.b*shade);
    uv.push(kind,v[3]||0);
   }
   function tri(c,a,b,d,k=1){col.setHex(c);shade=k;pt(a);pt(b);pt(d)}
   function quad(c,a,b,d,e,k=1){tri(c,a,b,d,k);tri(c,a,d,e,k)}
   function log(c,a,b,r,tip=r,parts=5){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    const len=hypot(dx,dy,dz),f=hypot(dx,dz);
    const ux=f?dz/f:1,uz=f?-dx/f:0;
    const vx=-dy*uz/len,vy=(dx*uz-dz*ux)/len,vz=dy*ux/len;
    const at=(p,r,u,v)=>[p[0]+r*(ux*u+vx*v),p[1]+r*vy*v,p[2]+r*(uz*u+vz*v),p[3]||0];
    let A=at(a,r,1,0),B=at(b,tip,1,0);
    for(let i=1;i<=parts;i++){
     const co=cos(i*TAU/parts),si=sin(i*TAU/parts),C=at(a,r,co,si),D=at(b,tip,co,si);
     quad(c,A,C,D,B);if(tip>.074)tri(c,D,B,b,1.1);A=C;B=D;
    }
   }
   function slab(c,x,y,z,w,h,l,top=1){
    const row=(q,v)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>[x+q*a*w/2,y+v*h,z+b*q*l/2]);
    const bot=row(1,0),cap=row(top,1);
    for(let i=0;i<4;i++)quad(c,bot[i],bot[(i+1)%4],cap[(i+1)%4],cap[i]);
    quad(c,...cap,1.09);quad(c,...bot,.53);
   }
   function gem(x,y,z,w,h,c,sign=1){
    for(const k of [-1,1])for(const j of [-1,1])tri(c,[x+k*w,y,z],[x,y+j*h,z],[x,y,z+sign*.15],j===1?k===1?1.3:1:.68);
   }
   // Stratified, fractured rock. Each tower has its own bed widths and joint cuts.
   function cliff(side,offset,z,h,r,l,overhang=0){
    kind=rock;
    const lip=rand()*.42,randX=()=>.51+rand()*.41;
    const contour=[[.91,-.85],[-.21,-1],[-randX(),-.82],[-1,-.19],[-.80,.09],[-.95,.38],[-.73,.86],[.012,.99],[1,.7]];
    const ring=contour.map(([x,z])=>[x,z,rand()*.093,rand()*.27+.79]);
    const profile=detailLevel?
     [[-.081,1,.62],[.138,.997,.88],[.257,.91,.87],[.276,.846,.57],[.315,.992,1.22],[.61,.85,.93],[.621,.81,.74],[.663,.969,1.14],[.793,.858,1.03],[.918,.81,.96],[1,.63,1.21]]:
     [[-.081,1,.66],[.29,.94,.84],[.31,1.01,1.15],[.62,.8,.9],[.66,.947,1.15],[1,.676,1.23]];
    let last;
    for(const [v,q,k] of profile){
     const color=choose([0xbd5e32,0xb9552e,0xc56838,0xd0703c,0xab4928]);
     const row=ring.map(([x,w,tilt,br])=>{
      const gap=offset+x*q*r+lip*v-.09*rand()-overhang*Math.pow(max(0,v),3);
      return [side*max(4.46,gap),h*(v-tilt*max(0,v))+w*.137,z+w*q*l+(rand()-.5)*.128,0,br];
     });
     if(last)for(let i=0;i<row.length;i++){
      const j=(i+1)%row.length;
      quad(color,last[i],last[j],row[j],row[i],k*last[i][4]);
     }
     last=row;
    }
    for(let i=0;i<last.length;i++)tri(0xea8951,last[i],last[(i+1)%last.length],[side*(offset-overhang*.76),h*.968,z]);
   }
   function rockDoor(){
    kind=rock;
    const N=14;
    for(let j=0;j<N;j++){
     const arc=(i,q,z)=>{const a=PI*i/N;return [cos(a)*(5.14+1.48*q),5.42+2.31*sin(a)+(1.39+.46*sin(a*5))*q+.21*sin(a*9),z*(1.83+.52*sin(a*6+q))]};
     for(let band=0;band<3;band++){
      const q=band/3,r=(band+1)/3;
      for(const z of [-1,1])quad([rust,0xb74a24,0xe48449][band],arc(j,q,z),arc(j+1,q,z),arc(j+1,r,z),arc(j,r,z),.86+rand()*.24);
     }
     quad(0x87371c,arc(j,0,-1),arc(j,0,1),arc(j+1,0,1),arc(j+1,0,-1));
     quad(0xed9452,arc(j,1,-1),arc(j,1,1),arc(j+1,1,1),arc(j+1,1,-1));
    }
   }
   function palm(side,z,h,r){
    const x=7.39*side,crown=x-1.02*side;
    kind=wood;
    const a=i=>[x-(i/9)**1.8*side,h*i/9,z+.23*sin(i*.3)];
    for(let i=0;i<9;i++)log(i%2?0x965128:bark,a(i),a(i+1),.287-i*.008,.219-i*.01,6);
    kind=leaves;
    for(let i=0;i<13;i++){
     const an=i*2.4,dx=cos(an),dz=sin(an),rise=i%3*.23,len=r*(.91+rand()*.19);
     const at=(u,v=0)=>[crown+len*dx*u+dz*v,h+len*u*(1.4+rise-1.88*u)-.51*abs(v),z+len*dz*u-dx*v,u];
     const clr=choose([0x748f26,0x235a27,0x386d33,0x61802b,0x7e9631]);
     const steps=detailLevel?10:6;
     for(let j=0;j<steps;j++){
      const u=j/steps,F=sin((u+.025)*PI),w=.53*F;
      for(const a of [-1,1]){
       const edge=at(u+.073,w*a),tip=at(u+.18,.79*w*a),end=at(u+1/steps);
       quad(clr,at(u),edge,tip,end,a>0?1.2:.84);
       if(detailLevel&&u<.81)tri(0x9caf32,edge,tip,at(u+.26,w*a*1.14),a>0?1.12:.85);
      }
     }
    }
   }
   function standard(side,z,color,h){
    kind=wood;
    const x=5.58*side,stick=(y,xx=x)=>[xx,y,z];
    log(cedar,stick(0),stick(h+.14),.098,.064);
    log(gold,stick(h,x-1.03),stick(h,x+1.03),.051);
    kind=metal;
    for(const v of [1.23,h-.19,h+.16])log(gold,stick(v),stick(v+.156),.14,.13,7);
    log(gold,stick(h+.265),stick(h+.99),.186,.014,6);
    kind=cloth;
    const pt=(v,u)=>[x+u*.77+v*.12*side,h-.05-(v*3.44)+(v**7)*abs(u)*.52,z+.11+.073*u*sin(v*7.82)+.07*v,v];
    const heights=[0,.043,.096,.224,.358,.479,.611,.75,.86,.91,.973,1];
    for(let j=0;j<heights.length-1;j++)for(let i=-4;i<4;i++){
     const u=i/4,w=(i+1)/4,a=heights[j],b=heights[j+1];
     const border=j===0||j===9||i===-4||i===3,seal=(j===4||j===5)&&abs(i+.5)<1.9||(j===6||j===3)&&abs(i+.5)<.9;
     quad(border?gold:seal?ivory:color,pt(a,u),pt(a,w),pt(b,w),pt(b,u));
    }
   }
   function brokenAxle(side,z){
    kind=wood;
    const x=side*5.73,y=.91,at=(t,r,d=0)=>[x+r*cos(t)*.77+side*d,y+sin(t)*r,z+r*cos(t)*.59];
    log(cedar,[x,y,z],[side*7.44,.39,z-.69],.18);
    for(let i=0;i<15;i++){
     const a=i*TAU/18,b=(i+1)*TAU/18;
     log(0x6f3519,at(a,1),at(b,1),.123,.123,5);
     quad(i%2?gold:rust,at(a,1.04,-.127),at(b,1.04,-.127),at(b,.982,-.125),at(a,.982,-.125));
     if(!(i%2))log(0xcca45a,[x,y,z],at(a,.92),.076,.057,4);
    }
    kind=metal;
    log(gold,[x+side*.16,y,z],[x-side*.27,y,z],.23,.15,7);
    kind=wood;
    for(let k=0;k<4;k++)log(cedar,[x,.1,z+1.7+rand()],[x+side*.77,.21+rand()*.91,z-.34],.104,.19,4);
   }
   function flame(side,x,y,z){
    kind=wood;log(dark,[x,.02,z],[x,y,z],.14,.084,6);
    kind=metal;
    log(gold,[x,y-.58,z],[x,y-.41,z],.12,.17,6);
    log(0x67270e,[x,y-.32,z],[x,y,z],.105,.357,7);
    log(gold,[x,y-.068,z],[x,y+.014,z],.37,.37,7);
    lamps.push([x,y+.32,z]);
    kind=fire;
    for(let i=0;i<4;i++){
     const a=i*2.399;
     log(i%2?0xfc731c:0xfec03e,[x+cos(a)*.12,y,z+sin(a)*.12],[x+cos(a)*.173,y+1.02-i*.133,z+.07,1],.188,.008,5);
    }
   }
   function pylon(side){
    const x=side*6.68;
    kind=scroll;
    slab(0xc37e40,x,-.1,0,3.89,8.82,3.23,.68);
    for(const [y,w,h,c] of [[.17,4,.45,dark],[.62,4.01,.16,gold],[.84,3.81,.22,lapis],[7.68,2.994,.16,red],[7.89,3.1,.49,indigo],[8.44,3.47,.23,gold],[8.77,3.77,.385,0xd58844]])slab(c,x,y,0,w,h,w*.88);
    kind=metal;
    for(const sign of [-1,1]){
     const z=sign*1.615;
     for(let i=-1;i<=1;i++)log(i?lapis:indigo,[x+i*.56,1.11,z],[x+i*.56,7.74,z-.42*sign],.285,.192,7);
     for(const y of [1.72,5.96,7.41])slab(gold,x,y,z-.046*y*sign,1.706,.152,.628);
     gem(x,4.18,z+.118*sign,.937,1.35,gold,sign);
     gem(x,4.18,z+.22*sign,.638,.879,lapis,sign);
     for(let j=0;j<9;j++){const px=x+(j-4)*.315;slab(j%2?gold:ivory,px,7.991,sign*1.398,.124,.29,.12)}
    }
    for(let i=0;i<5;i++){
     const w=.23,xx=side*(4.84+w*i*.85);
     log(i%2?gold:lapis,[xx,.34,-.64],[xx,8.55,-.64],w*.64,w*.61,6);
    }
    flame(side,side*5.27,3.13,2.41);
   }
   function portal(){
    kind=scroll;
    slab(0xba6f31,0,7.57,0,11.72,1.18,1.74);
    kind=metal;
    for(const [a,h,c] of [[7.49,.19,0xe88f24],[7.73,.32,0x0d4a50],[8.07,.13,gold],[8.21,.48,red],[8.89,.35,gold]])slab(c,0,a,0,11.48,h,1.88);
    for(const sign of [-1,1]){
     const z=sign*.99;
     for(let i=0;i<12;i++)for(const a of [-1,1]){
      const x=a*(i*.274+.934);
      quad(i%2?gold:ivory,[x,8.61,z],[x+.29*a,8.61,z],[x-.05*a,7.64+.056*i,z],[x-.24*a,7.64+.056*i,z]);
     }
     for(let i=0;i<20;i++){
      const at=(j,k)=>[sin(j*TAU/20)*k,8.06+cos(j*TAU/20)*k,z];
      quad(gold,at(i,1.11),at(i+1,1.11),at(i+1,.796),at(i,.796));
      tri(i%2?0xe54c1f:0xf47724,at(i,.819),at(i+1,.819),[0,8.06,z+sign*.227]);
     }
    }
    for(const side of [-1,1])pylon(side);
   }
   function planks(){
    kind=wood;
    const h=x=>6.92+.024*x*x;
    for(let j=-10;j<=10;j++){
     const x=j*.498;
     if(j!==4&&j!==-7)slab(j%2?cedar:0xac6333,x,h(x),0,.473,.139,1.799+rand()*.16);
     for(const a of [-1,1]){
      if(j%2===0)log(cedar,[x,h(x),a*.84],[x,h(x)+1.23,a*.84],.067,.053);
      for(const r of [.0,1.13])log(0x9a5724,[x,h(x)+r,a*.84],[x+.498,h(x+.498)+r,a*.84],.047,.047,4);
     }
    }
    for(const side of [-1,1]){
     for(const a of [-1,1]){
      log(cedar,[5.16*side,0,a*.95],[5.16*side,9.227,a*.95],.202,.149);
      log(bark,[5.16*side,5.81,a*.95],[3.64*side,h(3.64),a*.95],.127);
      for(let j=0;j<5;j++)log(gold,[5.16*side,j*1.872,a*.95],[5.16*side,j*1.872+.13,a*.95],.218,.204);
     }
     for(let j=0;j<4;j++)slab(cedar,5.16*side,2+j*1.96,0,.25,.163,2.3);
    }
   }
   function pennants(){
    for(let i=-10;i<=10;i++){
     const u=i*.51,y=7.83+.038*u*u,a=[u-.26,y,0],b=[u+.26,y+.019*u,0];
     kind=wood;log(dark,a,b,.031,.031,4);
     kind=cloth;
     tri([lapis,red,ivory,indigo][mod(i,4)],a,b,[u+.09,y-.813,.052,1]);
    }
   }
   const first=which%6,sceneKind=which===0?0:which%11;
   const narrow=sceneKind===3||sceneKind===4||sceneKind===9;
   const bridge=sceneKind===4||sceneKind===8;
   const door=sceneKind===2||sceneKind===9,city=sceneKind===6;
   for(const a of [-1,1]){
    const h=door?10:narrow?11:3.11+rand()*3;
    cliff(a,narrow?7.13:8.04,door?0:rand()*1.8-.91,h+rand()*2.94,2.53,4.21,narrow?1.8:.2);
    for(const j of [-1,1])cliff(a,7.09+rand()*1.23,j*5.13,h*(.45+rand()*.45),1.88+rand()*.713,3.74);
    if(!city&&!door&&!bridge){
     if(first%2===0||a===1)palm(a,a<0?-4.53:3.91,6.13+rand()*2.01,2.38);
     if(which%2===0||a===-1)standard(a,a>0?-2.99:3.95,choose([lapis,red,indigo]),4.83+rand()*1.75);
     if(a===(which%2?1:-1)&&which%3!==1)brokenAxle(a,-a*1.1);
    }else if(door||bridge)flame(a,a*4.889,1.91,3.33);
    for(let i=0;i<11;i++){
     const x=(4.811+rand()*.985)*a,z=-6.9+i*1.31;
     if(i%3===0)cliff(a,abs(x)+.142,z,.234+rand()*.689,.25+rand()*.381,.45+rand()*.18);
     else if(detailLevel){
      kind=leaves;
      for(let j=0;j<8;j++){
       const th=rand()*TAU;
       tri(choose([0xc0872c,0x6b7227,0x9f9836,0x6b6921]),[x-.069,.023,z],[x+.069,.023,z+.008],[x+.32*cos(th),.17+rand()*.5,z+.32*sin(th),.31]);
      }
     }
    }
   }
   if(door)rockDoor();else if(city)portal();else if(bridge)planks();else if(sceneKind===1||sceneKind===5)pennants();
   // Reserve the whole ground corridor, including the maximum shader excursion.
   for(let i=0,j=0;i<xyz.length;i+=3,j+=2){
    const y=xyz[i+1],flex=uv[j]===leaves?.29*uv[j+1]:uv[j]===cloth?.56*uv[j+1]:0;
    if(y<6.7&&abs(xyz[i])<4.44+flex)xyz[i]=Math.sign(xyz[i])*(4.44+flex);
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   geo.setAttribute('detail',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
   return {geo,lamps,local:Float32Array.from(xyz)};
  }
  // A deck follows the actual bend of the road. Cached x offsets avoid per-frame vertex work.
  const deck=[],beacons=[];
  for(let i=0;i<11;i++){
   const piece=stamp(i,i!==3&&i!==7);
   const model=new T.Mesh(piece.geo,mat);
   model.receiveShadow=true;model.frustumCulled=true;
   group.add(model);deck.push({...piece,model,number:NaN});
   for(const a of piece.lamps)beacons.push({model,at:a});
  }
  const hills=new Float32Array(33);
  function seat(tile,k){
   const d=k*span,x=bend(d),buf=tile.geo.attributes.position,a=buf.array,plain=tile.local;
   for(let i=0;i<33;i++)hills[i]=bend(d+16-i)-x;
   for(let j=0;j<a.length;j+=3){
    const z=plain[j+2]+16,lo=floor(z);
    a[j]=plain[j]+hills[lo]+(hills[lo+1]-hills[lo])*(z-lo);
   }
   tile.geo.computeBoundingSphere();buf.needsUpdate=true;
   tile.number=k;tile.offset=x;
  }
  const wings=[];
  // Map the gold leaf gate to the same slot as its pylons. The hinged pieces remain outside the playable lanes.
  const wingG=new T.BoxGeometry(.17,.17,.17),luster=new T.MeshBasicMaterial({color:0xffdd83});
  function wing(side){
   const g=new T.Group();group.add(g);
   for(let j=0;j<7;j++){
    const rib=new T.Mesh(wingG,luster);g.add(rib);
    rib.position.set(.67*side,-.13*j,0);rib.rotation.z=.34*side;
    rib.scale.set(7.92-j*.434,.45,1);
   }
   wings.push({g,side});
  }
  wing(-1);wing(1);
  // Coarse sprites, fine sand, airborne chaff and torch halos share one dynamic position buffer.
  const dustCount=44,grainCount=172,count=dustCount+grainCount+beacons.length;
  const airflow=new T.BufferGeometry(),positions=new T.Float32BufferAttribute(new Float32Array(3*count),3);
  const params=new T.Float32BufferAttribute(new Float32Array(3*count),3);
  positions.setUsage(T.DynamicDrawUsage);params.setUsage(T.DynamicDrawUsage);
  airflow.setAttribute('position',positions);airflow.setAttribute('mist',params);
  const motes=Array.from({length:dustCount+grainCount},(_,i)=>({
   side:i%2?1:-1,phase:rand()*TAU,at:rand()*95,speed:rand()*1.31+.19,h:.29+rand()*2.51,
   radius:i<dustCount?1.48+rand()*3.2:.032+.079*rand(),heat:rand()*.69+.27
  }));
  const haze=new T.ShaderMaterial({
   uniforms:{windT:time,noiseMap:{value:tex}},transparent:true,depthWrite:false,
   vertexShader:`attribute vec3 mist;varying vec3 vMist;
    void main(){
     vec4 p=modelViewMatrix * vec4(position,1.);
     float dist=max(.1,-p.z);
     gl_Position=projectionMatrix*p;
     gl_PointSize=clamp(465.*mist.x/dist,1.,168.);
     vMist=mist;
     vMist.y*=smoothstep(.75,3.4,dist)*(1.-smoothstep(36.,72.,dist));
    }`,
   fragmentShader:`uniform float windT;uniform sampler2D noiseMap;varying vec3 vMist;
    void main(){
     vec2 xy=gl_PointCoord*2.-1.;
     float r2=dot(xy,xy);
     if(r2>.995)discard;
     float density=1.-r2;
     vec3 clr=vec3(1.,.749,.49);
     if(vMist.z<.5){
      vec2 p=xy*vec2(.16,.44)+vec2(vMist.x-.27*windT,windT*.125);
      float turbulence=texture2D(noiseMap,p).g;
      density=density*density*mix(.5,1.3,turbulence);
     }else if(vMist.z<1.5){
      density*=1.-smoothstep(.12,.49,abs(xy.x+.14*xy.y));
      clr=vec3(1.,.86,.62);
     }else{
      clr=mix(vec3(1.,.4,.043),vec3(1.,.93,.53),density*density);
      density=pow(density,3.)*.43+pow(density,12.)*.84;
     }
     gl_FragColor=vec4(clr,vMist.y*density);
    }`
  });
  const breeze=new T.Points(airflow,haze);group.add(breeze);breeze.frustumCulled=false;breeze.renderOrder=2;
  function update(t,dt,here,speed,urgency=0){
   const d=s.d,now=reduce?0:t;
   time.value=now;
   const charge=reduce?0:sat(urgency*.67+.041*(speed-10));
   wind.value+=((charge||0)-wind.value)*(1-exp(-dt*5));
   const first=floor(d/span)-3;
   for(let j=0;j<11;j++){
    const k=first+j,tile=deck[mod(k,11)];
    if(tile.number!==k)seat(tile,k);
    const z=d-k*span;
    tile.model.position.set(tile.offset-here,0,z);
    tile.model.castShadow=abs(z+6)<21;
   }
   const gate=deck[6].model.position;
   for(const w of wings){
    w.g.position.set(gate.x+w.side*4.85,6.61,gate.z+1.21);
    const v=sat((gate.z+25)/16);
    w.g.rotation.z=reduce?0:w.side*v*v*(3-2*v)*.971;
   }
   let q=0;
   if(!reduce){
    const storm=sat((sin(d*.045-.4)-.43)*2);
    for(let j=0;j<motes.length;j++){
     const m=motes[j],big=j<dustCount;
     const z=mod(d-m.at-now*m.speed,95)-67;
     const a=m.phase+now*m.speed;
     const gust=sin(a)*.47+.37*sin(.83*now+m.at);
     const local=big?5.08+gust:4.53+1.253*cos(a+m.at);
     const x=bend(d-z)-here+m.side*local;
     const y=big?.24+.42*m.h+.31*gust:.36+m.h*(.61+.34*sin(a));
     const opacity=big?(.124+wind.value*.13+storm*.081):(.39+.43*wind.value);
     params.setXYZ(q,m.radius,opacity*m.heat,big?0:1);
     positions.setXYZ(q++,x,y,z);
    }
   }
   for(const {model,at} of beacons){
    const [x,y,z]=at;
    params.setXYZ(q,2.63+.28*cos(11*now+x),.73,2);
    positions.setXYZ(q++,x+bend(d-model.position.z-z)-here,y,z+model.position.z);
   }
   positions.needsUpdate=true;params.needsUpdate=true;airflow.setDrawRange(0,q);
  }
  function destroy(){
   scene.remove(group);
   for(const p of deck)p.geo.dispose();
   mat.dispose();tex.dispose();airflow.dispose();haze.dispose();wingG.dispose();luster.dispose();
  }
  return {update,destroy};
 };
})();
