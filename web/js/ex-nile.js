/* 나일 강둑. 거리에 따라 같은 메시를 순환시킨다. 길과 바구니 쪽은 열린 채로 둔다. */
(function(){
 'use strict';
 window.BOExpNile=function({T,scene,bend,reduce}){
  const root=new T.Group();root.name='Nile banks';scene.add(root);
  const sun=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const {sin,cos,PI}=Math, tau=PI*2;
  const ocean=0x106d83, jade=0x167371, linen=0xffe6a9, copper=0xae482d, gold=0xf1a72c;
  const palettes=[[0x135c78,0xeb6542,0xffda75],[0x9d372b,0x1d998c,0xffe2a0],[0x254477,0xf2ac33,0x96f2dc],[0x187560,0xd35032,0xf7d278]];
  const ink=new T.Color();
  // A whole boat, shoreline or gateway shares one draw. Every vertex is fixed at construction.
  function bake(draw){
   const xyz=[],rgb=[];
   function tri(c,a,b,d){
    xyz.push(...a,...b,...d);ink.setHex(c);
    for(let j=0;j<3;j++)rgb.push(ink.r,ink.g,ink.b);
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
   draw({tri,face,slab,column,oval,gem});
   const shape=new T.BufferGeometry();
   shape.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   shape.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   shape.computeVertexNormals();shape.computeBoundingSphere();return shape;
  }
  function vessel([a,b,c],tall){
   return bake(({tri,face,slab,column,oval,gem})=>{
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
      tri(0xa6eee0,[side*1.1,.082,3*s],[side*(1.35+f),.082,3*t],[side*1.12,.082,3*t+.65]);
     }
     face(0xc28441,hull(s,-1,.38),hull(s,1,.38),hull(t,1,.38),hull(t,-1,.38));
    }
    for(const z of [-3.21,3.21]){
     column(0x974127,0,1.1,z,.103,.65,.071,6);column(gold,0,1.65,z,.14,.22,.061,6);
    }
    slab(0x803e24,0,.45,1.26,1.25,.56,1.3);
    slab(a,0,.89,1.26,1.41,.19,1.43);
    for(let k=-2;k<=2;k++)slab(k%2?linen:b,k*.288,1.08,1.26,.29,.1,1.56);
    const H=tall?6.37:5.42;
    column(0x71412c,0,.4,-.45,.075,H,.048);
    const sail=(u,v,offset=0)=>{
     const q=u*(2.15-.49*v);
     return [q*.91+.4*sin(PI*v)*(1-u*u)+offset,1.51+(H-1.45)*v+u*.31,-.45+q*.41+.44*sin(PI*v)];
    };
    for(let i=0;i<10;i++){
     const u=i*.2-1,v=u+.2;
     for(const [low,high,col] of [[0,.065,a],[.065,.105,c],[.105,.41,i%2?0xffdf97:linen],[.41,.72,i%2?0xffe3a5:0xfff2cd],[.72,.89,linen],[.89,.96,b],[.96,1,a]])
      face(col,sail(u,low),sail(v,low),sail(v,high),sail(u,high));
     tri(b,sail(u,.002),sail(v,.002),sail((u+v)/2,-.067));
    }
    const emblem=(u,v)=>{const pt=sail(u,v);pt[2]+=.064;return pt;};
    for(let i=0;i<12;i++){
     const q=i*PI/6,r=(i+1)*PI/6;
     tri(b,emblem(0,.61),emblem(.22*cos(q),.1*sin(q)+.61),emblem(.22*cos(r),.1*sin(r)+.61));
    }
    for(let k=-2;k<=2;k++)tri(a,emblem(-.08,.29),emblem(k*.216,.5-.016*k*k),emblem(.08,.29));
    tri(b,[0,H+.42,-.45],[0,H-.1,-.45],[1.38,H+.12,-.32]);
    for(const side of [-1,1]){
     const top=sail(side,1);
     face(0x9d6939,top,[top[0]+.06,top[1],top[2]],[.12,.6,3.01],[.06,.6,3.01]);
    }
   });
  }
  function edge(seed){
   return bake(({tri,face,oval})=>{
    let number=14+seed*473;
    const rnd=()=>((number=Math.imul(number,1664525)+1013904223>>>0)/4294967296);
    for(let j=0;j<11;j++){
     const near=j<5, x=near?5.67+.34*rnd():15.82+rnd()*.89,z=(near?j:j-5)*2.64-6.66+rnd()*1.47;
     const H=(near?.6:1.37)*(.66+rnd()*.56);
     oval(near?0x75953a:0x5b8c4c,x,.067,z,near?.36:.61,.83);
     if(near&&j%2===seed%2)for(let leaf=0;leaf<4;leaf++){
      const a=leaf*2.4,x1=x+.32*cos(a),z1=z+.3*sin(a);
      tri(0x46844b,[x,.08,z],[x-.11,.18,z+.04],[x1,.27,z1]);
      tri(0xa8be38,[x,.08,z],[x+.1,.18,z-.05],[x1,.27,z1]);
     }
     for(let k=0;k<11;k++){
      const angle=k*2.4,u=x+(near?.14:.38)*cos(angle),v=z+.41*sin(angle),r=.19+.22*rnd();
      const apex=[u+r*cos(angle),H*(.56+rnd()*.55),v+r*sin(angle)];
      tri([0x216f4c,0x86b447,0x4d9741,0xbcbc46][(k+j)%4],[u-.067,.049,v],[u+.067,.049,v],apex);
      if(k%4===0){
       const [x,y,z]=apex;
       tri(0x854629,[x-.035,y,z],[x+.035,y,z],[x+.012,y+.28,z]);
       tri(0xe2b14b,[x-.036,y+.23,z],[x+.014,y+.14,z],[x+.03,y+.31,z]);
      }
     }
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
    for(let j=0;j<27;j++){
     const x=7.3+rnd()*8.6,z=15*rnd()-7.5;
     tri(j%2?0x87ddd6:0xc7fff1,[x-.29,.068,z],[x+.29,.068,z-.16],[x+.61,.068,z+.017]);
    }
   });
  }
  function gate([a,b,c],kind){
   return bake(({tri,face,slab,column,oval,gem})=>{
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
     column(gold,x,h+.83,0,.32,.72,.01,6);
     for(let j=0;j<5;j++){
      const v=(j-2)*.126;
      tri(a,[x-.066,2.12,.395],[x+v,3.24-Math.abs(v),.395],[x+.066,2.12,.395]);
     }
     gem(b,x,3.5,.39,.21,.24);
     const xf=x-side*.53;
     const at=(u,v,k=0)=>[xf-side*u,h+.43-v,.16+.08*sin(u*4)+k];
     for(let j=0;j<5;j++){
      const left=j*.236,right=left+.236;
      const height=1.14+.24*cos((j-2)*1.3);
      face(j%2?b:a,at(left,.13),at(right,.13),at(right,height),at(left,height));
      tri(c,at(left,height),at(right,height),at((left+right)*.5,height+.33));
     }
     slab(gold,xf-side*.58,h+.28,.15,1.37,.106,.103);
     const edge=xf-side*.58;
     gem(c,edge,h-.28,.281,.31,.38);
     gem(a,edge,h-.28,.29,.182,.225);
    }
    // Thin, high-slung pennants keep the vanishing point, baskets and lanes visible.
    const p=(u,v)=>[u,h+.78-1.25*(1-u*u/30)-v,.01];
    for(let i=0;i<18;i++){
     const l=10.96*i/18-5.48,r=l+10.96/18;
     face(0x865132,p(l,0),p(r,0),p(r,.045),p(l,.045));
     if(kind%2===0||i<5||i>12)
      tri([a,b,c][i%3],p(l+.023,.044),p(r-.023,.044),p((l+r)/2,i%2?.43:.56));
    }
   });
  }
  function monument(kind){
   return bake(({tri,face,slab,column,gem})=>{
    // The far bank starts beyond the mud houses. Only the landmark silhouettes rise above the date palms.
    slab(0xd9aa58,7,-1.4,0,32,1.47,47);
    slab(0xeab563,9,-4,0,57,3.919,74);
    for(let j=0;j<8;j++){
     const z=-29+j*8;
     const h=1.4+.48*cos(j*.96);
     slab(j%2?0xb98342:0xe0a450,25,-.16,z,21,h,14,9,5);
    }
    if(kind!==1){
     for(const [x,z,w,height] of [[4,-4,22,kind===0?24:19],[.2,14,11,10],[18,5,15,16]]){
      const q=(u,a,b)=>[x+w*(1-u)*a*.5,.07+height*u,z+w*(1-u)*b*.5];
      for(const [lo,hi,col] of [[0,.18,0xb67b45],[.18,.55,0xe1a760],[.55,.855,0xebb772],[.855,.98,0xffdf95],[.98,1,gold]]){
       for(const [a,b] of [[1,1],[1,-1],[-1,-1],[-1,1]])face(col,q(lo,a,b),q(lo,b,-a),q(hi,b,-a),q(hi,a,b));
      }
      for(let j=1;j<14;j++){const u=.056*j;face(0xc59152,q(u,-1.002,1),q(u,-1.002,-1),q(u+.006,-1.002,-1),q(u+.006,-1.002,1));}
     }
    }else{
     for(const side of [-1,1]){
      const z=side*6.25;
      slab(0xd69251,0,.1,z,5,13.5,9.1,3.6,7.77);
      slab(0xf8c372,0,13.6,z,3.92,.77,8.22,4.58,8.78);
      slab(jade,0,13.13,z,3.86,.32,7.98);
      slab(0xffcb5e,0,14.33,z,4.71,.25,8.89);
      for(let j=-1;j<=1;j++){
       const v=z+j*2.38;
       slab(0x92452e,-2.47,2,v,.11,8.81,.135);
       face(j===0?jade:copper,[-2.54,11,v],[-2.54,11,v+1.8],[-2.54,6.87,v+1.8],[-2.54,5.95,v]);
      }
      const x=-4.2;
      slab(0xb77834,x,.2,side*12.5,1.67,13.8,1.67,.72,.72);
      slab(gold,x,14,side*12.5,.72,1.09,.72,.01,.01);
     }
     slab(0xd09c5a,0,8.5,0,4.7,1.22,5.2);
     for(let i=0;i<10;i++){
      const x=-6.22,z=-16+i*3.57;
      column(0xffda89,x,.03,z,.72,6.7,.59);
      column(jade,x,6.7,z,.6,.94,1.05);
      column(gold,x,7.61,z,1.06,.2,1.14);
     }
     slab(0xa75528,-6.22,7.8,0,2.2,.41,35.5);
     slab(0xf9d384,-6.22,8.21,0,2.34,.85,35.8);
    }
   });
  }
  const coast=[edge(0),edge(1),edge(2)];
  const sails=palettes.map((p,i)=>vessel(p,i%2===0));
  const arches=palettes.map(gate), skyline=[monument(0),monument(1),monument(2)];
  const pool=(count,shapes)=>{
   const group=new T.Group();root.add(group);
   return Array.from({length:count},(_,i)=>{
    const m=new T.Mesh(shapes[i%shapes.length],sun);
    m.receiveShadow=false;m.castShadow=false;group.add(m);return m;
   });
  };
  // Retain each geometry in the scene for the race's shared geometry disposal pass.
  const banks=pool(9,coast),boats=pool(4,sails),gates=pool(4,arches),landmarks=pool(3,skyline);
  const mod=(x,n)=>(x%n+n)%n;
  function each(list,d,space,base,draw){
   const first=Math.floor((d-base-15)/space);
   for(let i=0;i<list.length;i++){
    const k=first+i,u=k*space+base,m=list[mod(k,list.length)];
    m.visible=(u-d>=-15&&u-d<=117);
    if(m.visible)draw(m,u,k);
   }
  }
  const banksByReach=[42,64,50,36,64,42,54,36,52,44];
  function update(t,d,here){
   const now=reduce?0:t;
   each(banks,d,16,0,(m,u)=>{
    const lo=bend(u-8),hi=bend(u+8);
    m.position.set((lo+hi)/2-here,0,d-u);m.rotation.y=-Math.atan2(hi-lo,16);
   });
   each(boats,d,44,30,(m,u,k)=>{
    const reach=mod(Math.floor(u/640),10);
    const offset=sin(k*5.31)*3.4;
    if(banksByReach[reach]>=60&&mod(k,2)){m.visible=false;return;}
    u+=offset;
    const rock=reduce?0:sin(now*1.32+k)*.027;
    m.position.set(bend(u)-here+10.92+.55*cos(u*.15),.018,d-u);
    m.rotation.set(reduce?0:.009*sin(now+k),-.14+.16*sin(k*2.37),rock);
   });
   each(gates,d,64,17,(m,u,k)=>{
    const reach=mod(Math.floor(u/640),10);
    if(k<0||k!==0&&mod(k,reach===0||reach===3||reach===9?2:3)!==0){m.visible=false;return;}
    m.position.set(bend(u)-here,0,d-u);
    m.rotation.y=-Math.atan2(bend(u+3)-bend(u-3),6);
   });
   each(landmarks,d,68,59,(m,u,k)=>{
    if(k<0){m.visible=false;return;}
    const chapter=mod(Math.floor(u/1024),10);
    const height=[1,1.12,.9,.94,1.23,.84,1.16,1.25,.95,1.2][chapter];
    m.scale.y=height;
    m.position.set(bend(u)-here+37+sin(k*2.54)*1.1,0,d-u);
   });
  }
  return {update,destroy(){sun.dispose();}};
 };
})();
