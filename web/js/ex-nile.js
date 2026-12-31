/* 나일 강둑. 거리에 따라 같은 메시를 순환시킨다. 길과 바구니 쪽은 열린 채로 둔다. */
(function(){
 'use strict';
 window.BOExpNile=function({T,scene,bend,reduce,desert=false}){
  const root=new T.Group();root.name='Nile banks';scene.add(root);
  const sun=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const {sin,cos,PI}=Math, tau=PI*2;
  const ocean=0x106d83, jade=0x167371, linen=0xffe6a9, copper=0xae482d, gold=0xf1a72c;
  const palettes=[[0x155963,0xbd4523,0xe6b35e],[0x8c2a20,0x237570,0xffda90],[0x25456e,0xe29b35,0x96c7b6],[0x1c5344,0xbe4027,0xe4b76a]];
  // One common shader for monuments, shoreline and rigging. Wind is evaluated in
  // local coordinates so the moving origin cannot make cloth or leaves flicker.
  const clock={value:0},lamps={value:0},gust={value:0};
  const solid=0,reed=1,linenWind=2,banner=3,fire=4,lit=5,wet=6,frond=7,bark=8,silk=9;
  sun.onBeforeCompile=shader=>{
   shader.uniforms.nileClock=clock;shader.uniforms.nileLamp=lamps;shader.uniforms.nileGust=gust;
   shader.vertexShader=`attribute vec2 river;attribute vec2 thread;
   uniform float nileClock,nileGust;varying vec2 vThread;
   varying vec3 vBank;varying vec2 vPigment;
   `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float f=river.x,w=river.y;
   float ph=position.z*1.52+position.x*.36;
   float wind=.62*sin(nileClock*2.21+ph)+.38*sin(nileClock*4.2-ph*2.);
   vPigment=vec2(f,1.);vThread=thread;
   if(f>.5&&f<1.5){
     transformed.x+=w*(.059+.095*wind);
     transformed.z+=w*.032*sin(nileClock*1.75+position.x*1.22);
     vPigment.y=.66+.38*min(w,1.)+.09*wind;
   }else if(f>1.5&&f<3.5){
     float roll=sin(nileClock*3.8-position.x*3.9-position.y*1.15);
     transformed.z+=w*(.25*roll+.102*wind)*(1.+nileGust*.47);
     transformed.y+=w*.052*wind;
     vPigment.y=.96+.102*roll+.055*wind;
   }else if(f>3.5&&f<4.5){
     transformed.x+=w*(.089*sin(nileClock*8.+ph)+.049*wind);
     transformed.y+=w*.112*sin(nileClock*11.-position.z*1.1);
     vPigment.y=.89+.084*sin(nileClock*10.+ph);
   }else if(f>5.5&&f<6.5){
     transformed.z+=.13*wind;
     vPigment.y=.82+.18*wind;
   }else if(f>6.5&&f<7.5){
     float breeze=sin(nileClock*2.44+position.x*.62-position.y*.16);
     float sway=(.6*breeze+.4*wind)*(.88+nileGust*.48);
     transformed.x+=w*(.111+.235*sway);
     transformed.y+=w*(.134*wind+.074*sway);
     transformed.z+=w*.254*sway;
     vPigment.y=.82+.24*w+.116*sway;
   }else if(f>8.5){
     float u=thread.x,v=thread.y;
     float phase=nileClock*5.94-7.5*v+position.x*.94+position.z*.22;
     float whip=sin(phase)*.56+sin(phase*1.62+u*3.18)*.23+sin(phase*.43)*.21;
     float billow=w*v*(.74+nileGust*.52);
     transformed.x+=billow*(.23+.26*whip);
     transformed.y+=billow*(.19+.14*whip+.08*sin(u*4.7+nileClock*5.2));
     transformed.z+=billow*(.41+.55*whip+.13*sin(u*11.+phase));
     vPigment.y=.90+.25*whip+.16*sin(phase+u*12.);
   }
   vBank=position;`);
   shader.fragmentShader=`varying vec3 vBank;varying vec2 vPigment;varying vec2 vThread;
   uniform float nileLamp;
   `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float mat=vPigment.x;
   // Delicate leaflets should dissolve as they approach the tracking camera.
   if(mat>6.5&&mat<7.5){
    float fade=smoothstep(4.1,7.35,gl_FragCoord.w>0.?1./gl_FragCoord.w:40.);
    if(fade<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
   }
   diffuseColor.rgb*=vPigment.y;
   if(mat<.5){
    // Sandstone courses and mottled weathering; slight darkening under cornices.
    vec2 p=vec2(vBank.x*.95+vBank.z*.89,vBank.y);
    vec2 block=floor(p*vec2(1.1,2.75)+vec2(mod(floor(p.y*2.75),2.)*.52,0.));
    float noise=fract(52.98*fract(dot(floor(p*41.),vec2(.06711,.00583))));
    float grain=fract(57.09*fract(dot(block,vec2(.078,.069))));
    diffuseColor.rgb*=.853+.11*grain+.073*noise;
    float edge=1.-smoothstep(.0,.058,fract(p.y*2.75));
    diffuseColor.rgb*=1.-.22*edge;
   }else if(mat>1.5&&mat<3.5){
    float weave=sin(vBank.x*192.)*sin(vBank.y*198.);
    diffuseColor.rgb*=.96+.046*weave;
    totalEmissiveRadiance+=diffuseColor.rgb*.075;
   }else if(mat>3.5&&mat<5.5){
    totalEmissiveRadiance+=vec3(1.,.343,.084)*nileLamp*1.46*vPigment.y;
   }else if(mat>6.5&&mat<7.5){
    diffuseColor.rgb*=.95+.055*sin(vBank.z*65.+vBank.y*121.);
    totalEmissiveRadiance+=vec3(.035,.076,.016)+diffuseColor.rgb*.126;
   }else if(mat>7.5&&mat<8.5){
    float ridges=acos(cos(vThread.x*50.265))*.318;
    float relief=fract(vThread.y*17.+ridges*.49);
    float grain=fract(47.3*fract(dot(floor(vThread*vec2(111.,261.)),vec2(.0341,.098))));
    diffuseColor.rgb*=.63+.23*relief+.20*grain+.19*smoothstep(.82,.97,relief);
   }else if(mat>8.5){
    // Woven gold: border, mirrored chevrons, solar disc and feathered wings.
    vec2 q=vec2(abs(vThread.x-.5),vThread.y);
    float bullion=step(.447,q.x)+step(.95,q.y)+step(q.y,.044);
    bullion+=1.-smoothstep(.007,.013,abs(q.x-.41));
    float radius=length((q-vec2(0.,.308))*vec2(1.,2.15));
    bullion+=step(radius,.109)+step(abs(radius-.134),.009);
    float wing=q.y+.18*q.x;
    bullion+=step(.14,q.x)*step(q.x,.397)*step(.273,wing)*step(wing,.375)*
             step(.19,fract((q.x+.43*q.y)*23.));
    for(int k=0;k<3;k++)
     bullion+=step(abs(q.y+.32*q.x-(.73+float(k)*.053)),.014);
    float petal=abs(length((q-vec2(.0,.52))*vec2(1.,1.7))-.107);
    bullion+=step(petal,.017)+step(q.x,.021)*step(.397,q.y)*step(q.y,.638);
    float g=min(1.,bullion);
    vec3 leafGold=mix(vec3(.94,.48,.093),vec3(1.,.94,.55),smoothstep(.74,1.16,vPigment.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,leafGold,g);
    diffuseColor.rgb*=.965+.035*sin(vThread.y*290.);
    totalEmissiveRadiance+=diffuseColor.rgb*(.10+g*.26);
   }`);
  };
  const ink=new T.Color();
  // A boat, shoreline segment or gate stays a single draw, including its lamps.
  function bake(draw){
   const xyz=[],rgb=[],details=[],lights=[],uv=[];
   let type=solid,weight=1;
   const mark=(k=solid,w=1)=>{type=k;weight=w};
   const light=(x,y,z)=>lights.push(new T.Vector3(x,y,z));
   function tri(c,a,b,d){
    xyz.push(...a,...b,...d);ink.setHex(c);
    for(const p of [a,b,d]){
     rgb.push(ink.r,ink.g,ink.b);
     details.push(type,typeof weight==='function'?weight(...p):weight);
     uv.push(Math.round(255*(p.u||0)),Math.round(255*(p.v||0)));
    }
   }
   const face=(c,a,b,d,e)=>{tri(c,a,b,d);tri(c,a,d,e);};
   const slab=(c,x,y,z,w,h,l,w2=w,l2=l)=>{
    const ring=(Y,W,L)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*W/2,Y,z+b*L/2]);
    const lo=ring(y,w,l),hi=ring(y+h,w2,l2);
    for(let k=0;k<4;k++)face(c,lo[k],hi[k],hi[(k+1)%4],lo[(k+1)%4]);
    face(c,hi[0],hi[3],hi[2],hi[1]);face(c,...lo);
   };
   const column=(c,x,y,z,r,h,r2=r,n=8)=>{
    const pt=(j,v)=>[x+cos(tau*j/n)*(v?r2:r),y+v*h,z+sin(tau*j/n)*(v?r2:r)];
    for(let j=0;j<n;j++)face(c,pt(j,0),pt(j,1),pt(j+1,1),pt(j+1,0));
   };
   const oval=(c,x,y,z,w,l,n=8)=>{
    for(let j=0;j<n;j++)tri(c,[x,y,z],[x+w*cos(tau*j/n),y,z+l*sin(tau*j/n)],[x+w*cos(tau*(j+1)/n),y,z+l*sin(tau*(j+1)/n)]);
   };
   const gem=(c,x,y,z,w,h)=>face(c,[x-w,y,z],[x,y-h,z],[x+w,y,z],[x,y+h,z]);
   // Copper fire bowls with three uneven tongues, each pinned to the rim.
   const bowl=(x,y,z,r)=>{
    column(0x61331d,x,y,z,r*.48,r*.62,r,7);
    column(0xd6934b,x,y+r*.62,z,r*1.03,r*.16,r*1.03,8);
    const floor=y+.8*r;
    light(x,floor+.23,z);
    mark(fire,(a,b)=>Math.max(0,b-floor)*1.8);
    for(let j=-1;j<=1;j++){
     const off=j*.42*r;
     column(j===0?0xffe88a:0xff8e34,x+off,floor,z+off*.35,r*.41,(j===0?1.78:1.25+.22*j)*r,.006,4);
    }
    mark();
   };
   const textile=(p,u,v)=>{p.u=u;p.v=v;return p};
   function pennant(x,y,z,width,length,clr,skew=0,mini=false){
    const cols=mini?4:8,rows=mini?5:11;
    const point=(i,j)=>{
     const u=i/cols,v=j/rows,a=u-.5;
     const taper=1-(mini?.55:.14)*v;
     const fork=Math.max(0,(v-.67)*3.03)*(mini?(.126-.42*Math.abs(a)):(.39*Math.abs(a)-.15));
     const folds=.092*sin(a*11+v*2.3)+v*.16*sin(v*7+a*2);
     return textile([x+width*a*taper+.13*v,y-length*(v+fork)-skew*a,z+width*folds+.21*v],u,v);
    };
    mark(silk,mini?.48:1.08);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
     face(clr,point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1));
    mark();
   }
   // A palm is part of its shoreline batch. Bent annular trunk, braided leaf
   // scars, drooping date clusters and individual leaflets share one mesh.
   function datePalm(x,z,H,lean,seed,small=false,far=false){
    let rng=((seed+131)*6563)>>>0;
    const rnd=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);
    const A=sin(seed*3.94),R=.245+.013*H;
    const centre=t=>[x+lean*(1.36*t-.36*t*t)+A*.29*sin(t*PI),H*t,z+A*.72*t*t];
    const ring=(u,v,r=1)=>{
     const [px,py,pz]=centre(v);
     const w=R*r*(.84+.18*cos(PI*v)+.15*Math.pow(1-v,8)+.23*Math.pow(v,6));
     return textile([px+w*cos(tau*u),py,pz+w*sin(tau*u)],u,v);
    };
    const n=far?5:small?7:9,m=far?5:small?9:15;
    mark(bark);
    for(let j=0;j<m;j++){
     const v=j/m,t=(j+1)/m;
     for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n;
      const c=[0x975935,0xb57548,0x92502d,0x955c3e,0x9f623c][(j*5+i+seed)%5];
      face(c,ring(a,v),ring(a,t),ring(b,t),ring(b,v));
      if(!far&&(!small||j>5)){
       const p=ring((i+.5)/n,t-.2/m,1.18);
       const l=ring(a,v+.45/m,1.02),r=ring(b,v+.45/m,1.02);
       tri(0xcb9359,l,p,r);
       tri(0x754329,l,ring((i+.5)/n,v+.15/m,1.04),r);
      }
     }
    }
    mark();
    const [cx,cy,cz]=centre(1);
    const canopy=(small?2.69:3.72)+rnd()*.45;
    // Curved rachis runs from the crown to the tip. The two rows of pinnae
    // sweep outwards and droop below it; the young fronds stay nearly vertical.
    const arms=small?13:19;
    mark(frond,(px,py,pz)=>Math.min(1.13,Math.hypot(px-cx,pz-cz)/canopy));
    for(let k=0;k<arms;k++){
     rng=((seed+217)*317+8179*k)>>>0;
     const a=k*2.39996+seed*.97+(.16*rnd()),u=cos(a),v=sin(a);
     const tier=k/arms,L=canopy*(.94+.13*rnd())*(1-.55*tier*tier*tier);
     const lift=-.4+3.28*tier+.35*rnd(),fall=2.06+1.16*(1-tier)+.35*rnd();
     const point=(q,w=0,drop=0)=>[
      cx+u*L*q-v*w,cy+lift*q+fall*q*(.57-q)-drop,cz+v*L*q+u*w
     ];
     const tone=tier<.25?[0x35502a,0x486333,0x41612e]:tier<.68?
       [0x3e7536,0x6b8b37,0x578335]:[0x7b9b3f,0x9fae49,0x709141];
     const N=far?6:small?15:22;
     for(let j=0;j<N;j++){
      const p=j/N,q=(j+1)/N;
      if(j%3===0){
       const r=Math.min(1,p+3/N),w=.046*(1-p*.82);
       face(0x98a146,point(p,-w),point(r,-w*.65),point(r,w*.65),point(p,w));
      }
      if(j===0)continue;
      const span=(small?.46:.61)*Math.pow(sin(PI*(p+.014)),.58)*(.87+.25*rnd());
      for(const side of [-1,1]){
       const w=side*span*(.95+.2*rnd()),dip=.12+span*(.3+.47*rnd());
       const tip=point(Math.min(1.12,q+.068+.044*rnd()),w,dip);
       const root1=point(p,side*.008),root2=point(p+.84/N,side*.008);
       const leaf=tone[(j+k+side+2)%3];
       if(!far&&!small&&j%5===1){
        const vein=point(q,w*.58,dip*.21);
        tri(leaf,root1,vein,root2);tri(leaf,vein,tip,root2);
       }else tri(leaf,root1,tip,root2);
      }
     }
    }
    mark();
    if(far)return;
    for(let j=0;j<(small?3:5);j++){
     const a=j*2.4+seed,dx=.47*cos(a),dz=.47*sin(a);
     tri(0x8f6c2c,[cx,cy,cz],[cx+dx+.06,cy-.57,cz+dz],[cx+dx-.06,cy-.57,cz+dz]);
     for(let k=0;k<(small?4:8);k++){
      const b=k*2.4,v=k/(small?4:8);
      const px=cx+dx+.127*cos(b)*(1-v*.67),pz=cz+dz+.127*sin(b)*(1-v*.67);
      const py=cy-.25-v*.63+.065*cos(a);
      const top=[px,py+.139,pz],btm=[px,py-.14,pz];
      const c=[0xb04d1a,0xcd6220,0x873415,0xea902b][(k+j)%4];
      const ring=i=>[px+.089*cos(i*tau/3),py,pz+.093*sin(i*tau/3)];
      for(let i=0;i<3;i++){
       tri(c,top,ring(i),ring(i+1));tri(c,btm,ring(i+1),ring(i));
      }
     }
    }
   }
   draw({tri,face,slab,column,oval,gem,mark,bowl,light,datePalm,pennant});
   const shape=new T.BufferGeometry();
   shape.userData.lights=lights;
   shape.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   shape.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   shape.setAttribute('river',new T.Float32BufferAttribute(details,2));
   shape.setAttribute('thread',new T.Uint8BufferAttribute(uv,2,true));
   shape.computeVertexNormals();shape.computeBoundingSphere();return shape;
  }
  function vessel([a,b,c],tall){
   return bake(({tri,face,slab,column,oval,gem,mark,light})=>{
    // A clinker hull with turned stems. Ribs climb at both ends of the boat.
    const hull=(t,v,k=0)=>[v*(.92-.82*t*t),.07+Math.pow(Math.abs(t),3)*.74+k,3.24*t];
    oval(0x206f77,0,.066,0,1.01,3.34,14);
    for(let j=0;j<12;j++){
     const s=j/6-1,t=s+1/6;
     for(const side of [-1,1]){
      const p=(u,h,v=1)=>hull(u,side*v,h);
      face(j%2?0x995131:0xa45d32,p(s,-.23,.54),p(t,-.23,.54),p(t,.45),p(s,.45));
      for(const [h,k,ink] of [[.24,.35,a],[.35,.42,c],[.42,.5,0x81371e]]){
       face(ink,p(s,h,1.01),p(t,h,1.01),p(t,k,1.01),p(s,k,1.01));
      }
      const f=.14*sin(j*.78);
      mark(wet);
      tri(0x92bcbc,[side*1.1,.082,3*s],[side*(1.35+f),.082,3*t],[side*1.12,.082,3*t+.65]);
      mark();
     }
     face(0xc28441,hull(s,-1,.38),hull(s,1,.38),hull(t,1,.38),hull(t,-1,.38));
    }
    for(const z of [-3.21,3.21]){
     column(0x974127,0,1.1,z,.103,.65,.071,6);column(gold,0,1.65,z,.14,.22,.061,6);
    }
    // Reed cabin: recessed amber apertures, dark timber frame and awning.
    slab(0x562f20,0,.45,1.26,1.22,.21,1.29);
    mark(lit);slab(0x8e542e,0,.65,1.26,1.02,.42,1.14);mark();
    for(const side of [-1,1]){
     for(let k=-1;k<=1;k++)column(0x794324,.56*side,.66,1.26+k*.63,.054,.46,.055,5);
     slab(0x774123,0,.65,1.26+side*.638,.059,.44,.063);
    }
    light(0,.9,1.97);
    slab(a,0,1.08,1.26,1.41,.12,1.43);
    for(let k=-2;k<=2;k++)slab(k%2?linen:b,k*.288,1.2,1.26,.29,.1,1.56);
    const H=tall?6.37:5.42;
    column(0x71412c,0,.4,-.45,.075,H,.048);
    const sail=(u,v,offset=0)=>{
     const q=u*(2.15-.49*v);
     const billow=sin(PI*v)*(1-u*u);
     return [q*.91-.29*billow+offset,1.51+(H-1.45)*v+u*.31+.21*u*u,-.45+q*.41+.52*billow+.055*cos(u*PI*5)*sin(PI*v)];
    };
    mark(linenWind,(x,y)=>Math.max(.03,1.-Math.abs((y-1.57)/(H-1.35)-.52)*1.7));
    for(let i=0;i<10;i++){
     const u=i*.2-1,v=u+.2;
     for(const [low,high,col] of [[0,.046,a],[.046,.091,c],[.091,.17,linen],[.17,.32,i%2?0xe9c88b:linen],[.32,.49,i%2?0xf6d797:0xffe5b6],[.49,.66,i%2?0xfde3b1:0xffedc2],[.66,.78,linen],[.78,.91,i%2?0xe8cda0:linen],[.91,.96,b],[.96,1,a]])
      face(col,sail(u,low),sail(v,low),sail(v,high),sail(u,high));
     tri(b,sail(u,.002),sail(v,.002),sail((u+v)/2,-.067));
    }
    const emblem=(u,v)=>{const pt=sail(u,v);pt[2]+=.113;return pt;};
    for(let i=0;i<12;i++){
     const q=i*PI/6,r=(i+1)*PI/6;
     tri(b,emblem(0,.61),emblem(.22*cos(q),.1*sin(q)+.61),emblem(.22*cos(r),.1*sin(r)+.61));
    }
    for(let k=-2;k<=2;k++)tri(a,emblem(-.08,.29),emblem(k*.216,.5-.016*k*k),emblem(.08,.29));
    mark(banner,x=>x);
    for(let j=0;j<6;j++){
     const point=(k,q)=>[k*.25,H+.42-.26*k/6-q*.48*(1-k/6),-.45+.09*cos(k*2.4)];
     face(j===1?c:b,point(j,0),point(j,1),point(j+1,1),point(j+1,0));
    }
    mark();
    const rope=(p,q,w,col)=>{
     const norm=[q[1]-p[1],p[0]-q[0],.01],f=w/Math.hypot(...norm);
     const shift=a=>a.map((v,j)=>v+f*norm[j]);
     face(col,p,q,shift(q),shift(p));
    };
    rope(sail(-1,1),sail(1,1),.086,0x683c23);
    for(const side of [-1,1]){
     const top=sail(side,1);
     for(const k of [-1,1])rope(top,[.08*side,.65,2.89*k],.031,0x80532e);
     rope(sail(side,0),[side*.7,.58,-1.16],.04,0x956239);
    }
   });
  }
  function edge(seed,far=false){
   return bake(({tri,face,oval,column,slab,mark,bowl,datePalm,pennant})=>{
    let number=14+seed*473;
    const rnd=()=>((number=Math.imul(number,1664525)+1013904223>>>0)/4294967296);
    const nearX=[-8.95,-7.42,-8.58][seed];
    datePalm(nearX,[5.7,-3.33,.64][seed],[7.33,6.27,8.04][seed],[2.54,1.47,2.13][seed],seed,false,far);
    if(desert)datePalm(7.76+seed*.63,-1.56+seed*2,7.51-1.27*seed,-1.31,seed+2,false,far);
    if(!desert)datePalm(18.4+seed,[.12,-3.47,1][seed],[7.93,8.35,6.96][seed],-1.6+seed*.37,seed+3,true,far);
    if(!desert&&seed===0)datePalm(19.8,-5.95,5.25,1.58,7,true,far);
    if(!desert&&seed===2)datePalm(5.25,-4.58,6.81,1.83,8,false,far);
    // Side standards behind the shoulder, with carved finials and double staffs.
    const side=seed===0?1:-1,x=5.36*side,z=seed===0?-4.46:4.15;
    if(seed!==2){
     const h=seed===0?5.76:5.15;
     slab(0x73452a,x,.04,z,.48,.29,.46,.33,.34);
     column(0x71442b,x,.26,z,.086,h+.18,.054);
     for(const y of [.38,1.35,h-2.6,h-.29,h+.22])column(gold,x,y,z,.111,.132,.11);
     column(gold,x,h+.33,z,.15,.42,.006);
     slab(0xe9a441,x+side*.61,h,z,1.71,.071,.09);
     pennant(x+side*.65,h,z+.086,1.18,2.95,seed===0?0x993226:0x14396d);
    }
    if(desert)return;
    if(!far)for(const side of [-1,1]){
     // Wet margins: separate blade clusters at multiple scales give real parallax.
     // Everything shares the bank batch, including the blue Egyptian lotus blooms.
     for(let cl=0;cl<23;cl++){
      const z=-8+(cl+rnd())*.69,x=side*(4.44+.68*rnd()),rise=.22+.75*rnd();
      oval(side===1?0x4e7127:0x736d30,x,.037,z,.44,.72,6);
      mark(reed,(u,y)=>Math.min(y*1.42,1.04));
      for(let k=0;k<19;k++){
       const a=k*2.394+cl,q=.53*rnd(),r=.13+.25*rnd();
       const dx=cos(a),dz=sin(a),bx=x+q*dx,bz=z+q*dz,h=rise*(.38+.69*rnd());
       const width=.022+.061*rnd(),m=[bx+r*dx,.015+h,bz+r*dz];
       const stem=[bx+width*dz,.011,bz-width*dx],rail=[bx-width*dz,.011,bz+width*dx];
       const c=[0x518524,0x77952b,0x204e29,0x97b632,0x246b2b,0x87bc43,0x315f2b][k%7];
       if(k%3){
        tri(c,stem,rail,m);
       }else{
        const bend=[bx+r*.38*dx,.01+h*.89,bz+r*.38*dz];
        const l=[bend[0]+width*dz,bend[1],bend[2]-width*dx],rgt=[bend[0]-width*dz,bend[1],bend[2]+width*dx];
        face(c,stem,rail,rgt,l);
        tri(k%2?0x90bf40:0xb5cb45,l,rgt,[m[0]+dx*.14,m[1]*.87,m[2]+dz*.14]);
       }
      }
      if(cl%3===1){
       const pos=[x-.23*side,rise+.06,z],d=.021;
       face(0x447129,[pos[0]-d,0,z],[pos[0]+d,0,z],[pos[0]+d,pos[1],z],[pos[0]-d,pos[1],z]);
       for(let k=0;k<8;k++){
        const u=cos(k*.7854),v=sin(k*.7854),x0=pos[0],y=pos[1];
        tri(k%2?0xadd4ff:0x856dff,[x0-.083*v,y,z+.083*u],[x0+.083*v,y,z-.083*u],[x0+u*.15,y+.068+(k%2)*.057,z+v*.15]);
       }
       oval(0xffc523,pos[0],pos[1]+.019,z,.071,.071,6);
      }
      mark();
     }
    }
    // Curving leaf blades, with dusky bases and yellow-green lifted tips.
    function flax(x,z,h,shade){
     mark(reed,(u,y)=>Math.min(y*y*.56,1.13));
     for(let k=0;k<10;k++){
      const a=k*2.4+z,dx=Math.cos(a),dz=Math.sin(a);
      const dist=h*(.42+.35*rnd()),height=h*(.67+.39*rnd());
      const leaf=(v,w)=>[x+v*dist*dx+w*dz,.083+height*(v*2.49-v*v*(k%3===0?1.62:2.07)),z+v*dist*dz-w*dx];
      const lo=leaf(0,0),hi=leaf(1,0),width=Math.min(.18,h*.117);
      let l=leaf(.33,-width*.8),r=leaf(.33,width*.8),u=leaf(.68,-width),v=leaf(.68,width);
      tri(shade?0x2c553b:0x4b6427,lo,r,l);
      face(shade?0x4d7748:0x868c31,l,r,v,u);
      tri(k%3===0?0xaab852:shade?0x648a48:0x95a83c,u,v,hi);
     }
     mark();
    }
    for(let k=0;k<6;k++){
     const z=-7+2.55*k+.6*rnd();
     flax(16.95+.41*rnd(),z,.8+1.56*rnd(),true);
     if(k%2===0)flax(-5.81-.86*rnd(),z,.62+rnd()*.85,false);
    }
    for(let j=0;j<11;j++){
     const near=j<5, x=near?5.67+.34*rnd():15.82+rnd()*.89,z=(near?j:j-5)*2.64-6.66+rnd()*1.47;
     const H=(near?.74:1.57)*(.64+rnd()*.72);
     oval(near?0x415c31:0x416045,x,.067,z,near?.32:.57,.68);
     mark(reed,(x,y)=>Math.min(y*y,1.75));
     if(near&&j%2===seed%2)for(let leaf=0;leaf<4;leaf++){
      const a=leaf*2.4,x1=x+.32*cos(a),z1=z+.3*sin(a);
      tri(0x46844b,[x,.08,z],[x-.11,.18,z+.04],[x1,.27,z1]);
      tri(0xa8be38,[x,.08,z],[x+.1,.18,z-.05],[x1,.27,z1]);
     }
     for(let k=0;k<11;k++){
      const angle=k*2.4,u=x+(near?.14:.38)*cos(angle),v=z+.41*sin(angle),r=.19+.22*rnd();
      const apex=[u+r*cos(angle),H*(.56+rnd()*.55),v+r*sin(angle)];
      const col=[0x255a36,0x73994a,0x397049,0x9eaa4b][(k+j)%4];
      const w=.026+rnd()*.033,mid=[u+.23*r*cos(angle),apex[1]*.73,v+.27*r*sin(angle)];
      const a=[mid[0]-w,mid[1],mid[2]],b=[mid[0]+w,mid[1],mid[2]+.013];
      face(col,[u-w,.047,v],[u+w,.047,v],b,a);
      tri(col,a,b,apex);
      if(k%4===0){
       const [x,y,z]=apex;
       if(!near&&j%2===1){
        // Papyrus umbels. Their bending stems stay attached to the fan.
        for(let fan=0;fan<6;fan++){
         const u=cos(fan*1.047),v=sin(fan*1.047);
         tri(fan%2?0x83a548:0x50723c,apex,[x+.33*u-.066,y+.23,z+.35*v],[x+.42*u+.066,y+.185,z+.32*v]);
        }
       }else{
        tri(0x864b28,[x-.035,y,z],[x+.035,y,z],[x+.012,y+.28,z]);
        tri(0xd2a244,[x-.036,y+.23,z],[x+.014,y+.14,z],[x+.03,y+.31,z]);
       }
      }
     }
     mark();
    }
    for(let i=0;i<6;i++){
     const x=i%2?8.14+rnd()*.52:14.3+rnd(), z=-6+i*2.42+rnd();
     for(let j=0;j<4;j++)oval(j%2?0x3e934e:0x86ae44,x+.23*sin(j*2.4),.072+j*.002,z+.25*cos(j*2.4),.21,.17,7);
     const petal=i%3?0xffbcc1:0xfff0db;
     for(let k=0;k<7;k++){
      const u=cos(k*tau/7),v=sin(k*tau/7);
      tri(k%2?petal:0xf27988,[x-.067*v,.088,z+.067*u],[x+.067*v,.088,z-.067*u],[x+.23*u,.24,z+.23*v]);
     }
     oval(0xffff84,x,.155,z,.078,.078);
    }
    // Clumped grasses interrupt the dry edge without spilling into a lane.
    for(let j=0;j<6;j++){
     const x=-5.4-rnd()*1.08,z=j*2.48-6.7+rnd(),H=.22+rnd()*.61;
     mark(reed,(x,y)=>y*y);
     for(let k=0;k<14;k++){
      const dx=.28*cos(k*2.4),dz=.21*sin(k*2.4),h=H*(.35+rnd()*.88);
      tri([0x909041,0x5e7836,0xb3a250,0x525629][k%4],
       [x+dx-.041,.011,z+dz],[x+dx+.042,.014,z+dz+.035],[x+dx*2,h,z+dz*2]);
     }
     mark();
    }
    if(seed!==2){
     const x=seed===1?5.16:-5.16,z=seed===1?3.1:-2.24;
     oval(0x81512e,x,.055,z,.42,.45);
     slab(0xb77d48,x,.04,z,.52,.25,.52,.42,.42);
     column(0x6d3b23,x,.29,z,.13,1.61,.088);
     column(jade,x,.32,z,.15,.29,.137);
     column(0xcd8a35,x,1.52,z,.123,.13,.123);
     bowl(x,1.86,z,.30);
    }
   });
  }
  function gate([a,b,c],kind){
   return bake(({tri,face,slab,column,oval,gem,mark,bowl,pennant})=>{
    const h=kind===0?6.77:5.77;
    for(const side of [-1,1]){
     const x=5.48*side;
     oval(0xa2703f,x,.055,0,.59,.83);
     slab(0xb26838,x,.005,0,1.05,.36,1.15);
     slab(0xffdf88,x,.36,0,1,.21,1.02,.86,.88);
     column(linen,x,.55,0,.39,h-.55,.316,10);
     for(const [y,col,r,hh] of [[.6,b,.423,.31],[.95,c,.405,.12],[1.14,a,.405,.47],[1.67,gold,.398,.115],[h-1.03,a,.37,.43],[h-.59,c,.39,.14],[h-.45,b,.39,.26]])
      column(col,x,y,0,r,hh,r,10);
     column(a,x,h-.18,0,.35,.61,.72,10);slab(c,x,h+.37,0,1.46,.21,1.49);
     slab(b,x,h+.58,0,1.28,.25,1.23);
     bowl(x,h+.83,0,.43);
     // Incised zigzag bands and lotus petals wrap all the way around the shaft.
     for(let k=0;k<12;k++){
      const u=PI*k/6,v=u+PI/6;
      const pt=(angle,y,r)=>[x+r*cos(angle),y,r*sin(angle)];
      tri(k%2?b:c,pt(u,h-.12,.393),pt(v,h-.12,.393),pt((u+v)/2,h+.34,.671));
      tri(k%2?a:gold,pt(u,1.69,.399),pt(v,1.69,.399),pt((u+v)/2,1.89,.396));
     }
     for(const y of [3.96,h-1.17])column(gold,x,y,0,.368,.055,.368,10);
     for(let j=0;j<5;j++){
      const v=(j-2)*.126;
      tri(a,[x-.066,2.12,.395],[x+v,3.24-Math.abs(v),.395],[x+.066,2.12,.395]);
     }
     gem(b,x,3.5,.39,.21,.24);
     const xf=x-side*.53;
     const edge=xf-side*.57;
     slab(gold,edge,h+.28,.15,1.46,.096,.112);
     pennant(edge,h+.28,.17,1.24,2.48,kind%2?0x1f4676:0xa43224);
    }
    // Thin, high-slung pennants keep the vanishing point, baskets and lanes visible.
    const p=(u,v)=>[u,h+.86-.53*(1-u*u/30)-v,.11];
    for(let i=0;i<13;i++){
     const l=10.96*i/13-5.48,r=l+10.96/13;
     face(0xb08a43,p(l,0),p(r,0),p(r,.046),p(l,.046));
     if(i<2||i>10||kind%2===1&&i>3&&i<9)continue;
     const y=(p(l,0)[1]+p(r,0)[1])*.5;
     pennant((l+r)/2,y,.14,.698,.86+.35*Math.abs(i-6)/4,
      [0x113768,0x962122,0x08635a][(i+kind)%3],p(l,0)[1]-p(r,0)[1],true);
    }
    if(kind===1||kind===3){
     // Carved lintel on alternate gateways. Keep its soffit above a mounted jump.
     const Y=h+1.9;
     for(const side of [-1,1]){
      slab(0xc38b4f,side*6.49,0,-.68,1.02,Y,1.3,.89,1.08);
      slab(a,side*6.49,Y-.78,-.68,1.29,.65,1.5,1.67,1.77);
     }
     slab(0xc39055,0,Y-.12,-.67,14.54,.9,1.48,14.78,1.69);
     slab(a,0,Y+.28,-.67,14.88,.22,1.8);
     slab(0xeabd76,0,Y+.78,-.67,14.8,.35,1.71,15.15,1.97);
     for(let k=-13;k<=13;k++)gem(k%2?a:c,k*.52,Y+.07,.245,.105,.14);
     for(const side of [-1,1])for(let k=0;k<9;k++){
      const q=k*.32;
      face([gold,jade,a,c][k%4],[side*(q+.33),Y+.68,.26],[side*(q+.65),Y+.72,.26],[side*(q+.84),Y+.059+q*.12,.26],[side*(q+.56),Y+.07+q*.12,.26]);
     }
     for(let j=0;j<16;j++){
      const pt=i=>[.53*cos(PI*i/8),Y+.36+.53*sin(PI*i/8),.29];
      tri(gold,[0,Y+.36,.29],pt(j),pt(j+1));
     }
    }
   });
  }
  function monument(kind){
   return bake(({tri,face,slab,column,gem,mark,light,bowl})=>{
    // The far bank starts beyond the mud houses. Only the landmark silhouettes rise above the date palms.
    slab(0xd9aa58,7,-1.4,0,32,1.47,47);
    slab(0xeab563,9,-4,0,57,3.919,74);
    for(let j=0;j<8;j++){
     const z=-29+j*8;
     const h=1.4+.48*cos(j*.96);
     slab(j%2?0xb98342:0xe0a450,25,-.16,z,21,h,14,9,5);
    }
    if(kind===0){
     for(const [x,z,w,height] of [[4,-4,22,kind===0?24:19],[.2,14,11,10],[18,5,15,16]]){
      const q=(u,a,b)=>[x+w*(1-u)*a*.5,.07+height*u,z+w*(1-u)*b*.5];
      for(const [lo,hi,col] of [[0,.18,0xb67b45],[.18,.55,0xe1a760],[.55,.855,0xebb772],[.855,.98,0xffdf95],[.98,1,gold]]){
       for(const [a,b] of [[1,1],[1,-1],[-1,-1],[-1,1]])face(col,q(lo,a,b),q(lo,b,-a),q(hi,b,-a),q(hi,a,b));
      }
      for(let j=1;j<14;j++){const u=.056*j;face(0xc59152,q(u,-1.002,1),q(u,-1.002,-1),q(u+.006,-1.002,-1),q(u+.006,-1.002,1));}
     }
    }else if(kind===1){
     for(const side of [-1,1]){
      const z=side*6.25;
      slab(0xd69251,0,.1,z,5,13.5,9.1,3.6,7.77);
      slab(0xf8c372,0,13.6,z,3.92,.77,8.22,4.58,8.78);
      slab(jade,0,13.13,z,3.86,.32,7.98);
      slab(0xffcb5e,0,14.33,z,4.71,.25,8.89);
      for(let j=-1;j<=1;j++){
       const v=z+j*2.38;
       slab(0x92452e,-2.47,2,v,.11,8.81,.135);
       mark(banner,(x,y)=>Math.max(0,11-y)*.53);
       face(j===0?jade:copper,[-2.54,11,v],[-2.54,11,v+1.8],[-2.54,6.87,v+1.8],[-2.54,5.95,v]);
       mark();
      }
      const x=-4.2;
      slab(0xb77834,x,.2,side*12.5,1.67,13.8,1.67,.72,.72);
      slab(gold,x,14,side*12.5,.72,1.09,.72,.01,.01);
     }
     slab(0xd09c5a,0,8.5,0,4.7,1.22,5.2);
     for(let i=0;i<10;i++){
      const x=-6.22,z=-16+i*3.57;
      column(0xffda89,x,.03,z,.72,6.7,.59);
      column(copper,x,.22,z,.76,.53,.75);
      column(jade,x,1.15,z,.74,.19,.74);
      column(gold,x,6.4,z,.64,.25,.64);
      column(jade,x,6.7,z,.6,.94,1.05);
      column(gold,x,7.61,z,1.06,.2,1.14);
     }
     slab(0xa75528,-6.22,7.8,0,2.2,.41,35.5);
     slab(0xf9d384,-6.22,8.21,0,2.34,.85,35.8);
     for(const z of [-15.9,15.9])bowl(-6.22,9.06,z,.82);
    }else{
     // A terraced riverside district with recessed windows and a high courtyard.
     for(let j=0;j<7;j++){
      const x=-4+cos(j*2.43)*1.66,z=-20+j*6.52,h=5+(j*7)%6;
      slab(j%2?0xb97143:0xd99e5d,x,0,z,6.7,h,6.37,6.32,6.03);
      slab(0xf4c482,x,h,z,6.62,.42,6.4);
      slab(j%2?jade:copper,x,h-.33,z,6.46,.16,6.28);
      if(j%2===0){
       slab(0xc08c54,x,h+.42,z,5.1,2.81,5.32);
       slab(0xe3b275,x,h+3.23,z,5.37,.28,5.56);
      }
      for(let k=-1;k<=1;k++){
       const v=z+k*1.69;
       slab(0x492d2b,x-3.23,h-2.91,v,.23,1.76,1.12);
       if((j+k)%3!==0)mark(lit);
       slab(0x6c4026,x-3.359,h-2.72,v,.04,1.41,.89);mark();
       slab(0x3e251e,x-3.415,h-2.87,v,.07,1.62,.078);
       slab(0xcc9650,x-3.415,h-1.21,v,.33,.18,1.21);
      }
      if(j%2===0)light(x-3.86,h-2,z);
      if(j===3||j===5){
       for(const s of [-1,1]){
        slab(0xd4984c,x-2,h,z+s*2.47,.32,3.09,.32);
        mark(banner,(x,y)=>Math.max(0,y-h)*.31);
        tri(s>0?jade:copper,[x-2,h+3.08,z+s*2.47],[x-2,h+2.09,z+s*2.47],[x-2,h+2.54,z+s*4.54]);
        mark();
       }
      }
     }
    }
   });
  }
  const coast=[edge(0),edge(1),edge(2)],horizon=coast.map((_,i)=>edge(i,true));
  const sails=desert?[]:palettes.map((p,i)=>vessel(p,i%2===0));
  const arches=palettes.map(gate), skyline=[monument(0),monument(1),monument(2)];
  const pool=(count,shapes)=>{
   const group=new T.Group();root.add(group);
   return Array.from({length:count},(_,i)=>{
    const m=new T.Mesh(shapes[i%shapes.length],sun);
    m.receiveShadow=false;m.castShadow=false;group.add(m);return m;
   });
  };
  // Retain each geometry in the scene for the race's shared geometry disposal pass.
  const banks=pool(9,coast),boats=pool(desert?0:4,sails),gates=pool(4,arches),landmarks=pool(3,skyline);
  // One depth-tested additive pass. Light anchors share their owner's transform;
  // the full-size billboards are reserved for the few lamps near the rider.
  const anchors=[...banks,...boats,...gates,...landmarks].filter(m=>m.geometry.userData.lights.length);
  const count=anchors.reduce((n,m)=>n+m.geometry.userData.lights.length,0)+56;
  const haloGeo=new T.BufferGeometry();
  const xyz=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const size=new T.BufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage);
  haloGeo.setAttribute('position',xyz);haloGeo.setAttribute('radius',size);
  const glow=new T.PointsMaterial({size:1,color:0xffaf48,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  glow.onBeforeCompile=s=>{
   s.vertexShader='attribute vec2 radius; varying vec2 vLight;\n'+s.vertexShader.replace(
    '#include <logdepthbuf_vertex>',`#include <logdepthbuf_vertex>
    vLight=radius;
    vLight.y*=1.-smoothstep(22.,75.,-mvPosition.z);
    gl_PointSize=clamp(gl_PointSize*radius.x,1.,170.);
   `);
   s.fragmentShader='varying vec2 vLight;\n'+s.fragmentShader.replace(
    '#include <color_fragment>',`#include <color_fragment>
    vec2 p=2.*(gl_PointCoord-.5);
    float u=max(0.,1.-dot(p,p));
    float spot=u*u*u;
    diffuseColor.a*=vLight.y*(.45*spot+.86*pow(spot,9.));
    if(vLight.x<1.)diffuseColor.rgb=mix(vec3(.71,.95,.43),vec3(1.,.91,.59),spot);
   `);
  };
  const halos=new T.Points(haloGeo,glow),v=new T.Vector3();
  halos.frustumCulled=false;root.add(halos);
  function lanterns(now){
   let cursor=0;
   for(const m of anchors)if(m.visible&&m.position.z>-79){
    m.updateMatrix();
    for(const a of m.geometry.userData.lights){
     v.copy(a).applyMatrix4(m.matrix);
     xyz.setXYZ(cursor,v.x,v.y,v.z+.19);
     size.setXY(cursor++,3+.26*sin(now*6.9+v.x),.24+.76*lamps.value);
    }
   }
   if(!reduce&&lamps.value>.08)for(const m of banks){
    if(!m.visible||m.position.z< -59)continue;
    for(let k=0;k<6;k++){
     const u=now*1.27+k*27+m.id;
     const x=k%3===0?-5.59:6.23+sin(k*1.87);
     xyz.setXYZ(cursor,m.position.x+x+.33*cos(u),1.03+.71*sin(u*1.27),m.position.z+1.87*(k-3)+sin(u));
     size.setXY(cursor++,.26+.071*cos(u*1.83),(.63+.39*sin(u*2.71))*lamps.value);
    }
   }
   haloGeo.setDrawRange(0,cursor);xyz.needsUpdate=size.needsUpdate=true;
  }
  const mod=(x,n)=>(x%n+n)%n;
  function each(list,d,space,base,draw){
   // Keep the opening vessel behind the camera until the orbit has completed.
   const back=list===boats?32:15;
   const first=Math.ceil((d-base-back)/space);
   for(let i=0;i<list.length;i++){
    const k=first+i,u=k*space+base,m=list[mod(k,list.length)];
    m.visible=(u-d>=-back&&u-d<=117);
    if(m.visible)draw(m,u,k);
   }
  }
  const banksByReach=[42,64,50,36,64,42,54,36,52,44];
  function update(t,d,here,night=0,dusk=0,speed=16){
   const now=reduce?0:t;
   clock.value=now;
   gust.value=reduce?0:Math.min(1.3,Math.max(.04,(speed-10)/14));
   lamps.value=Math.min(1,.045+night+.76*dusk);
   each(banks,d,16,0,(m,u,k)=>{
    const lo=bend(u-8),hi=bend(u+8);
    // A stable silhouette at distance without submitting each individual date.
    m.geometry=(u-d>41?horizon:coast)[mod(k,3)];
    m.position.set((lo+hi)/2-here,0,d-u);m.rotation.y=-Math.atan2(hi-lo,16);
    m.castShadow=Math.abs(d-u)<17;
   });
   each(boats,d,44,30,(m,u,k)=>{
    const reach=mod(Math.floor(u/640),10);
    const offset=k===-1?6.2:sin(k*5.31)*3.4+1.45*sin(now*.42+k*2.44);
    if(banksByReach[reach]>=60&&mod(k,2)){m.visible=false;return;}
    u+=offset;
    const rock=reduce?0:sin(now*1.32+k)*.027;
    m.position.set(bend(u)-here+10.92+.55*cos(u*.15),.028+.022*sin(now*1.38+k),d-u);
    m.rotation.set(reduce?0:.017*sin(now+k),k===-1?-.88:-.26+.26*sin(k*2.37)+.04*sin(now*.39+k),rock);
   });
   each(gates,d,64,17,(m,u,k)=>{
    const reach=mod(Math.floor(u/640),10);
    if(k<0||k!==0&&mod(k,reach===0||reach===3||reach===9?2:3)!==0){m.visible=false;return;}
    m.position.set(bend(u)-here,0,d-u);
    m.castShadow=Math.abs(d-u)<26;
    m.rotation.y=-Math.atan2(bend(u+3)-bend(u-3),6);
   });
   each(landmarks,d,68,59,(m,u,k)=>{
    // Clear the opening panorama for the tracking shot above the river.
    if(k<0){m.visible=false;return;}
    const chapter=mod(Math.floor(u/1024),10);
    const height=[1,1.12,.9,.94,1.23,.84,1.16,1.25,.95,1.2][chapter];
    m.scale.y=height;
    m.position.set(bend(u)-here+37+sin(k*2.54)*1.1,0,d-u);
   });
   lanterns(now);
  }
  return {update,destroy(){
   for(const shape of [...coast,...horizon])if(!banks.some(m=>m.geometry===shape))shape.dispose();
   sun.dispose();glow.dispose();
  }};
 };
})();
