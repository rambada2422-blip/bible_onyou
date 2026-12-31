/* An articulated jewel butterfly. The player's finger follows normalized screen coordinates. */
(function(){
 'use strict';
 window.BOYardWing=function(T,scene,cam){
  const {sin,cos,PI,min,max,exp}=Math;
  const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items=[],keep=a=>(items.push(a),a);
  const pivot=(p)=>{const o=new T.Group();p.add(o);return o};
  const rig=pivot(scene),body=pivot(rig);
  rig.name='고센 · 황금 나비';rig.visible=false;
  const basic=props=>keep(new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,fog:false,side:T.DoubleSide,...props}));
  function mesh(parent,g,m,order){
   const o=new T.Mesh(keep(g),m);parent.add(o);o.renderOrder=order;o.frustumCulled=false;return o
  }
  function paint(w,h,draw){
   const c=document.createElement('canvas');c.width=w;c.height=h;
   draw(c.getContext('2d'));
   const map=keep(new T.CanvasTexture(c));map.anisotropy=2;return map
  }
  // One cuticular membrane with forewing and hindwing cells.
  const wingInk=paint(512,768,c=>{
   c.lineJoin='round';c.lineCap='round';
   function path(p,ink,stroke,width){
    const a=new Path2D(p);if(ink){c.fillStyle=ink;c.fill(a)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(a)}
   }
   function spot(x,y,rx,ry,color,angle=0){
    c.beginPath();c.ellipse(x,y,rx,ry,angle,0,2*PI);c.fillStyle=color;c.fill()
   }
   const outline='M15 373 Q104 149 421 44 C474 34 481 102 463 143 C482 213 448 246 445 280 C430 344 364 375 309 393 Q405 399 391 454 Q434 496 373 527 Q387 578 325 603 Q321 647 258 631 Q211 620 188 694 Q172 716 165 666 Q161 627 123 610 Q63 590 15 373Z';
   c.shadowColor='#ffb300';c.shadowBlur=39;path(outline,'#ffdc42','#ffc41d',36);c.shadowBlur=0;
   path(outline,'#271320','#fff3a0',16);
   const flame=c.createLinearGradient(14,374,367,162);
   flame.addColorStop(0,'#ff7808');flame.addColorStop(.49,'#ffb814');flame.addColorStop(.87,'#fff153');flame.addColorStop(1,'#fff9ad');
   const ink='#361224';
   for(const p of [
    'M21 376 Q175 153 406 98 Q385 137 332 169 Q227 216 21 376',
    'M21 376 Q201 234 317 180 Q376 214 21 376',
    'M21 381 Q294 253 333 217 Q377 194 376 256 Q292 320 21 381',
    'M21 389 Q235 342 353 291 Q322 357 21 389',
    'M28 396 Q201 369 286 401 Q322 441 284 456 Q154 430 28 396',
    'M28 401 Q291 477 307 469 Q346 536 218 507 Q101 458 28 401',
    'M28 409 Q218 521 251 526 Q287 614 194 565 Q109 496 28 409',
    'M32 428 Q113 529 179 567 Q113 655 32 428'
   ])path(p,flame,ink,8);
   for(const [x,y,r] of [[426,107,12],[422,154,15],[427,194,11],[407,238,14],[404,277,10],[374,313,12],[346,344,10],[354,425,11],[361,473,13],[353,510,11],[318,555,14],[285,578,12],[215,602,9]]){
    spot(x,y,r,r*1.4,'#fff8ae',.46)
   }
   for(const [x,y,r,a] of [[278,255,41,-.57],[223,491,51,.6],[127,527,19,.73]]){
    spot(x,y,r*1.38,r,ink,a);spot(x,y,r*1.02,r*.726,'#03d9ca',a);
    spot(x-5,y+4,r*.59,r*.47,'#08567a',a);spot(x+9,y-9,r*.34,r*.28,'#d2fff5')
   }
  });
  const membrane=basic({map:wingInk});
  const wings=[-1,1].map(s=>{
   const g=new T.PlaneGeometry(.548,.823,10,12),p=g.attributes.position;
   for(let i=0;i<p.count;i++){
    const x=p.getX(i)+.274,y=p.getY(i);
    p.setXYZ(i,s*x,y,-.074*sin(x*5.8)+.137*x*y)
   }
   const wing=mesh(body,g,membrane,3070);
   return {wing,s}
  });
  const shape=basic({color:0x311733}),gold=basic({color:0xffc123});
  const abdomen=mesh(body,new T.SphereGeometry(1,10,10),shape,3072);
  abdomen.scale.set(.043,.204,.052);abdomen.position.set(0,-.046,.023);
  const center=mesh(body,new T.SphereGeometry(1,10,9),gold,3073);
  center.scale.set(.026,.113,.041);center.position.set(0,.039,.058);
  const lines=[];
  for(const s of [-1,1]){
   let x=s*.009,y=.085;
   for(let i=1;i<=6;i++){
    const q=i/6,u=s*(.016+.099*q*q),v=.115+.13*q;
    lines.push(x,y,.036,u,v,.036);x=u;y=v
   }
   const tip=mesh(body,new T.SphereGeometry(.022,6,5),gold,3074);tip.position.set(x,y,.042)
  }
  const lineGeo=keep(new T.BufferGeometry());lineGeo.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  const antenna=new T.LineSegments(lineGeo,keep(new T.LineBasicMaterial({color:0x45201c,depthTest:false,depthWrite:false,transparent:true})));
  antenna.renderOrder=3071;body.add(antenna);
  const aura=mesh(body,new T.PlaneGeometry(1.68,1.43),basic({map:paint(128,128,c=>{
   const g=c.createRadialGradient(64,64,3,64,64,64);
   g.addColorStop(0,'rgba(255,252,191,.81)');g.addColorStop(.43,'rgba(255,189,31,.51)');g.addColorStop(.7,'rgba(254,158,6,.21)');g.addColorStop(1,'rgba(241,128,4,0)');
   c.fillStyle=g;c.fillRect(0,0,128,128)
  }),blending:T.AdditiveBlending}),3060);
  const stars=16,g=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(stars*12),3);
  const uv=[],index=[];
  for(let i=0;i<stars;i++){
   const n=i*4;index.push(n,n+1,n+2,n,n+2,n+3);uv.push(0,0,1,0,1,1,0,1)
  }
  g.setAttribute('position',positions);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
  const tail=mesh(rig,g,basic({map:paint(72,72,c=>{
   const a=c.createRadialGradient(36,36,2,36,36,35);
   a.addColorStop(0,'#fffab6');a.addColorStop(.34,'rgba(255,190,21,.7)');a.addColorStop(1,'rgba(255,191,11,0)');
   c.fillStyle=a;c.fillRect(0,0,72,72);c.fillStyle='#fffbe4';
   c.fill(new Path2D('M36 0 Q39 33 72 36 Q39 39 36 72 Q33 39 0 36 Q33 33 36 0'))
  }),opacity:.92}),3062);
  tail.visible=!quiet;
  let prev=0,xx=.5,yy=.5,tilt=0,idx=0,born=-1;
  const drops=Array.from({length:stars},()=>({t:-3,x:0,y:0}));
  function clear(){born=-1;for(const v of drops)v.t=-3;tilt=0;idx=0}
  return {update(t,x,y,width,visible){
    if(!visible||!(width>0)){if(rig.visible)clear();rig.visible=false;return}
    if(!rig.visible||t<prev||t-prev>.5||Math.hypot(x-xx,y-yy)>.29){clear();xx=x;yy=y}
    rig.visible=true;
    const dt=min(.1,max(.001,t-prev));prev=t;
    const plane=cam.projectionMatrix.elements,w=2/plane[0],h=2/plane[5],scale=width*w*.958;
    rig.position.copy(cam.position);rig.quaternion.copy(cam.quaternion);
    body.position.set((x-.5)*w,(.5-y)*h,-1);body.scale.setScalar(scale);
    tilt+=(max(-.58,min(.58,(xx-x)*2/dt))-tilt)*(1-exp(-dt*7.5));
    body.rotation.set(-.17,0,quiet?0:tilt+.117*sin(t*4.48));
    const flutter=quiet?0:sin(t*22.6+.76*sin(t*4.68));
    for(const {wing,s} of wings)wing.rotation.y=-s*(.347+.708*flutter);
    aura.material.opacity=quiet?.8:.72+.16*cos(t*8.13);
    if(!quiet){
     if(born<0||t-born>.037){
      const d=drops[idx++%stars];d.t=born=t;d.x=x;d.y=y
     }
     for(let j=0;j<stars;j++){
      const d=drops[j],u=min(1,max(0,(t-d.t)/.81));
      const cx=(d.x-.5)*w+scale*.32*sin(j*4.87)*u,cy=(.5-d.y)*h-scale*(.18+u*.76+.22*cos(6.73*j)*u);
      const r=scale*(1-u*u)*(.057+.057*sin(t*11+j*3.)**2);
      positions.setXYZ(4*j,cx-r,cy-r,-1.03);
      positions.setXYZ(4*j+1,cx+r,cy-r,-1.03);
      positions.setXYZ(4*j+2,cx+r,cy+r,-1.03);
      positions.setXYZ(4*j+3,cx-r,cy+r,-1.03);
     }
     positions.needsUpdate=true
    }
    xx=x;yy=y;
   },dispose(){scene.remove(rig);for(const o of items)o.dispose()}
  }
 };
})();
