/* 아침의 만나 · 자유롭게 걷는 들판. The runner uses the same session clock.
   No runner objects are consumed in this optional activity. */
(function(){
 'use strict';
 const T=window.THREE;if(!T)return;
 const {sin,cos,min,max,abs,sqrt,hypot,atan2,exp,PI,floor}=Math,tau=PI*2;
 const range=(n,f)=>Array.from({length:n},(_,i)=>f(i)),clamp=(n,a,b)=>max(a,min(n,b));
 window.BOMeadow=function(host,api,s){
  const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events=new AbortController(),on=(el,n,f)=>el.addEventListener(n,f,{signal:events.signal});
  const el=(tag,cls,parent,txt='')=>{const q=document.createElement(tag);q.className=cls;q.textContent=txt;parent.append(q);return q};
  const root=el('div','dew',host);
  const style=el('style','',root,`
.dew{position:absolute;inset:0;isolation:isolate;overflow:hidden;touch-action:none;user-select:none;color:#fff9d8;font-weight:900}
.dew canvas{position:absolute;inset:0;width:100%;height:100%;z-index:-1;touch-action:none}
.dew-top,.dew-bottom{position:absolute;left:3%;right:3%;display:flex;align-items:center;justify-content:space-between;gap:7px;pointer-events:none}
.dew-top{top:2%;align-items:flex-start}
.dew-info,.dew-bag,.dew-toast{background:linear-gradient(155deg,#133b49ed,#071e36f0);border:1.5px solid #ffe89d;box-shadow:0 4px 12px #10091942,inset 0 1px 1px #ffefa133;padding:8px 14px;font-size:clamp(14px,3.7vw,20px);line-height:1.29;border-radius:19px}
.dew-info small,.dew-bag small{display:block;font-size:.85em;color:#ffdb81;margin-top:2px}
.dew-toast{position:absolute;left:50%;transform:translateX(-50%);top:16%;font-size:clamp(15px,4vw,21px);white-space:nowrap;color:#fff9cb;pointer-events:none}
.dew-bottom{bottom:max(3%,env(safe-area-inset-bottom))}
.dew-bottom .dew-reach,.dew-bottom .dew-scout,.dew-bottom .dew-wind{pointer-events:auto;min-height:56px;padding:10px 17px;border-radius:22px;border:2px solid #fff2ac;background:linear-gradient(165deg,#fffea6,#ffb231);box-shadow:0 4px #97491d,0 7px 16px #47271366;color:#542917;font-size:clamp(16px,4.4vw,21px);font-weight:900}
.dew-bottom .dew-wind{color:#edffff;border-color:#beffff;background:linear-gradient(161deg,#0b9c9e,#06314b);box-shadow:0 4px #13292e,0 6px 16px #47271366}
.dew-bottom .dew-wind:disabled{opacity:.75}
.dew-bottom .dew-wind.ready{color:#143847;background:linear-gradient(#fff9b8,#88ffec);border-color:white;box-shadow:0 4px #056e72,0 0 15px #9efffd}
.dew-bottom .dew-scout{background:linear-gradient(155deg,#bcf6ff,#87d5ff 44%,#58aae7);color:#11335a;border-color:#eafffa;box-shadow:0 4px #0d4878,0 7px 16px #47271366}
.dew-bottom .dew-scout:disabled{color:#e8f9ff;background:linear-gradient(155deg,#2c6993,#144267)}
@media(max-width:460px){.dew-bottom{gap:4px}.dew .dew-bottom button{font-size:clamp(13px,3.96vw,17px);flex:1;padding:7px 0;white-space:nowrap;border-radius:16px}.dew .dew-bottom .dew-reach{flex:1.12}}
.dew-marker{position:absolute;left:0;top:0;pointer-events:none;will-change:transform;color:#352714;font-size:14px;white-space:nowrap;line-height:1.3;border-radius:16px;padding:3px 9px;border:1.5px solid #fffddc;background:linear-gradient(#fffede,#ffc646);box-shadow:0 3px 5px #45220b69}
.dew-marker:after{content:"";position:absolute;top:100%;left:50%;transform:translateX(-50%);border-top:7px solid #fff5ab;border-right:6px solid transparent;border-left:6px solid transparent}
@media(max-height:480px){.dew-info,.dew-bag{font-size:13px;padding:5px 10px}.dew-bottom .dew-wind,.dew-bottom .dew-scout,.dew-bottom .dew-reach{min-height:43px;font-size:16px;padding:6px 13px}.dew-toast{top:4%;font-size:15px}.dew-marker{font-size:12px}}
`);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false}),canvas=renderer.domElement;root.append(canvas);
  const ui=el('div','dew-top',root),info=el('div','dew-info',ui),bag=el('div','dew-bag',ui);
  const toast=el('div','dew-toast',root),marker=el('div','dew-marker',root),bottom=el('div','dew-bottom',root);
  const wind=el('button','dew-wind',bottom,'바람 질주'),reach=el('button','dew-reach',bottom,'만나 찾기');
  const scout=el('button','dew-scout',bottom,'토끼 출동');bottom.insertBefore(scout,reach);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(56,1,.08,158);
  const hemi=new T.HemisphereLight(0xfff6e6,0xf7b37e,.52),sun=new T.DirectionalLight(0xffedcb,.81),rim=new T.DirectionalLight(0xffe9d6,.31);
  scene.background=new T.Color(0x8edef5);scene.fog=new T.FogExp2(0xebb58a,.026);sun.position.set(-7,11,5);rim.position.set(5,4,-11);
  scene.add(hemi,sun,rim);const sky=window.BOSummer.sky(scene,cam,7);sky.fraction=.34;
  let seed=738621;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const owned=new Set(),own=o=>{owned.add(o);return o};
  const gp=(parent=scene,x=0,y=0,z=0)=>{const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o};
  const rock=own(new T.DodecahedronGeometry(1)),egg=own(new T.SphereGeometry(1,12,8)),stick=own(new T.CylinderGeometry(1,1,1,9)),cone=own(new T.ConeGeometry(1,1,6)),gem=own(new T.OctahedronGeometry(1)),cube=own(new T.BoxGeometry()),hoop=own(new T.TorusGeometry(1,.068,6,32));
  const instances=new Map(),dummy=new T.Object3D(),mats=new Map();
  const material=c=>{if(c.isMaterial)return c;if(!mats.has(c))mats.set(c,own(new T.MeshPhongMaterial({color:c,shininess:9})));return mats.get(c)};
  function part(g,c,x,y,z,a,b,d,rz=0,ry=0,rx=0){
   if(!instances.has(g))instances.set(g,[]);
   dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(a,b,d);dummy.updateMatrix();
   instances.get(g).push([dummy.matrix.clone(),new T.Color(c)])
  }
  function mesh(p,g,c,x,y,z,a,b,d){
   const v=new T.Mesh(g,material(c));v.position.set(x,y,z);v.scale.set(a,b,d);p.add(v);return v
  }
  function bake(){
   // Bind the weave only to the tent and rug shapes. A single repeating
   // strip supplies warp, weft, seams and knotted diamond embroidery.
   const weave=picture(256,(c,n)=>{
    c.fillStyle='#fffdf5';c.fillRect(0,0,n,n);
    for(let j=0;j<n;j++){
     c.fillStyle=j%3?'#64102b11':'#72231724';c.fillRect(0,j,n,.71);
     c.fillStyle=j%13?'#62153c0e':'#48162b24';c.fillRect(j,0,.62,n)
    }
    c.strokeStyle='#45132566';c.lineWidth=2;
    for(const y of [13,243]){
     for(const i of [-11,-8,8,11])c.fillRect(0,y+i,256,2);
     for(let x=0;x<n;x+=16){
      c.beginPath();c.moveTo(x,y);c.lineTo(x+8,y-6);c.lineTo(x+16,y);c.lineTo(x+8,y+6);c.closePath();c.stroke()
     }
    }
    c.fillStyle='#48172239';c.fillRect(0,0,4,256);c.fillRect(252,0,4,256)
   });weave.anisotropy=4;
   const loom=own(new T.MeshPhongMaterial({map:weave,shininess:2}));
   for(const [g,list] of instances){
    const m=own(new T.InstancedMesh(g,g===cube?loom:material(0xffffff),list.length));
    list.forEach(([t,c],i)=>{m.setMatrixAt(i,t);m.setColorAt(i,c)});m.frustumCulled=false;scene.add(m)
   }
   instances.clear()
  }
  function picture(n,draw){
   const c=document.createElement('canvas');c.width=c.height=n;draw(c.getContext('2d'),n);
   return own(new T.CanvasTexture(c))
  }
  const soft=picture(96,(c,n)=>{const g=c.createRadialGradient(48,48,0,48,48,47);g.addColorStop(0,'#fff');g.addColorStop(.46,'#ffffff88');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,n,n)});
  const sunMat=own(new T.SpriteMaterial({map:soft,color:0xffdb83,opacity:.37,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  const shadeMat=own(new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,color:0x43201b,opacity:.53}));
  const plane=own(new T.PlaneGeometry());
  function shade(parent,x,z,w,h){const q=mesh(parent,plane,shadeMat,x,.024,z,w,h,1);q.rotation.x=-PI/2;return q}
  function glow(parent,x,y,z,r){const q=new T.Sprite(sunMat);q.scale.set(r,r,1);q.position.set(x,y,z);parent.add(q);return q}
  // A broad sunlit wadi. Wind combs the grassy banks and the dew pools
  // collect between paths. World measurements and hit testing are in metres.
  const sand=picture(1536,(c,n)=>{
   c.fillStyle='#dfa45e';c.fillRect(0,0,n,n);
   for(let i=0;i<180;i++){
    const x=rand()*n,y=rand()*n,r=38+rand()*142,g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,['#fae6a5','#bc813d','#aac14d','#cbcc62','#fff2be'][i%5]);g.addColorStop(1,'#ffc95000');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
   }
   // Warm tracks cut through the meadow. Sparse stripes follow the wind.
   for(let j=0;j<540;j++){
    const u=rand()*n,v=rand()*n;
    if(abs((u/n-.5)*36)<1.9+sin(v*.019)*1.1)continue;
    const g=c.createRadialGradient(u,v,0,u,v,84);
    g.addColorStop(0,j%2?'#73953599':'#9cb535aa');g.addColorStop(1,'#98a32300');
    c.fillStyle=g;c.fillRect(u-84,v-84,168,168)
   }
   c.lineCap='round';c.strokeStyle='#f5d68750';c.lineWidth=30;
   c.beginPath();c.moveTo(226,610);c.bezierCurveTo(712,732,408,378,516,239);c.stroke();
   for(let j=0;j<230;j++){
    const x=rand()*n,y=rand()*n;
    c.lineWidth=rand()*3;c.strokeStyle='#ffe3a52e';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+48,y-11,x+65,y-7);c.stroke()
   }
   for(let i=0;i<126000;i++){
    const u=rand()*n,v=rand()*n;
    c.fillStyle=i%3?'#79431224':'#ffffcb46';c.fillRect(u,v,1+rand()*4,rand()*2+.4)
   }
   for(let i=0;i<2500;i++){
    const u=rand()*n,v=rand()*n;
    c.fillStyle=i%3?'#94551f55':'#ffeda491';c.beginPath();c.ellipse(u,v,rand()*4,rand()*2,0,0,tau);c.fill()
   }
  });
  sand.anisotropy=4;
  const ground=mesh(scene,plane,own(new T.MeshBasicMaterial({map:sand,color:0xe1e6d0})),0,0,-4,36,37,1);ground.rotation.x=-PI/2;
  const far=mesh(scene,plane,0x966633,0,-.1,-15,170,130,1);far.rotation.x=-PI/2;
  function palm(x,z,k,dir=1){
   const a=rand()*tau;
   for(let i=0;i<15;i++){
    const v=i/15,rx=x+dir*k*(v*.5+sin(v*PI)*.19);
    part(stick,i%2?0x774229:0x955434,rx,k*(v*3.66+.1),z,k*(.19-v*.093),k*.27,k*(.19-v*.093),-.16*dir);
   }
   for(let i=0;i<11;i++){
    const phi=i*tau/11+a,R=1.62+.31*sin(i);
    for(let j=0;j<5;j++){
     const v=(j+.5)/5,r=v*R,y=3.62+sin(v*2.8)*(.56+cos(i*2)*.37)-v*v*(i%3)*.39;
     const col=[0x228449,0x52983a,0x7dba38,0xb6cb3b][(j+i%2)%4];
     part(rock,col,x+dir*.5*k+k*r*sin(phi),y*k,z+k*r*cos(phi),k*(.13+.19*sin(PI*v)),.069*k,k*.348,0,phi,.94*v-.52)
    }
   }
   for(let i=0;i<6;i++)part(rock,0xc46525,x+dir*.5*k+k*.21*cos(i),k*3.48,z+.21*k*sin(i),.16*k,.241*k,.18*k)
  }
  function tent(x,z,k,c){
   part(cube,0x95472a,x,1.05*k,z,4*k,2.1*k,3.51*k);
   part(cube,0x351927,x,1*k,z+1.77*k,1.77*k,k*2.02,.079*k);
   for(let d of [-1,1]){
    for(let j=0;j<9;j++){
     const col=j%4===0?0xffce78:j%2?c:0xdf7840;
     part(cube,col,x+d*k*1.09,2.46*k,z+(j-4)*k*.47,k*2.62,.083*k,k*.489,-d*.502);
    }
    for(let i=0;i<3;i++)part(cube,i===1?0xffcb6e:c,x+d*k*(1.015+.38*i),.98*k,z+k*1.84,k*.38,k*2.07,.12*k,.071*d);
    part(stick,0x643820,x+d*2.08*k,1.07*k,z+2.08*k,.072*k,2.14*k,.072*k);
    part(gem,0xefba47,x+d*2.08*k,2.23*k,z+2.08*k,.16*k,.31*k,.16*k);
    for(let i=0;i<4;i++)part(cube,i%2?0x72331e:0xffcd70,x+d*1.41*k,k*(.15+.49*i),z+k*1.93,k*1.21,.08*k,.045*k)
   }
   part(stick,0x763a1a,x,1.63*k,z+2.12*k,.065*k,3.42*k,.065*k);
   part(gem,0xffcf4c,x,3.49*k,z+2.12*k,.13*k,.24*k,.13*k);
   part(cube,c,x,.021,z+3.1*k,k*1.95,.025,k*2.4);
   for(let i=0;i<7;i++)part(cube,i%2?0xfacf6a:0x4c2048,x,.043,z+(i*.28+2.3)*k,k*1.95,.013,k*.047);
   shade(scene,x+1.06*k,z-1,8*k,7*k)
  }
  for(let i=0;i<82;i++){
   const a=i*tau/82,r=18+rand()*11,k=.63+rand()*4.43;
   for(let j=0;j<3;j++){
    part(rock,[0x9e6151,0xcc8058,0xe6a675][j],sin(a)*r,k*j*.25,r*cos(a)-3,4.8-j*.77,k*(.79-j*.124),3.86-j*.51,.08*i,rand()*PI);
   }
  }
  for(let i=0;i<9;i++){
   const u=i*2.94-11.7;
   tent(u,i%2?-18:-16,1.04,[0x91323a,0x176571,0xbc5134][i%3])
  }
  tent(-6.95,-9.6,1.1,0xa33737);tent(6.87,-9.5,1.04,0x14818b);
  for(let i=0;i<12;i++)palm((i%2?1:-1)*(8.22+rand()*3.7),-13+floor(i/2)*3,1.23+rand()*.56,i%2?-1:1);
  palm(-3.94,-10.5,1.78,-1);palm(4.94,-12.3,1.5,1);
  const party=[];
  for(let j=0;j<2;j++){
   const line=gp();party.push(line);
   for(let i=0;i<19;i++){
    const x=-8.24+i*.91,y=3.59+.92*(x/8.24)**2,z=-10.6-j*4;
    part(cube,0x5c321c,x,y,z,.946,.031,.033,x*.034);
    const flag=mesh(line,cone,[0xd44b24,0xffbc27,0x118f97,0xb42845,0xffecb1][i%5],x,y-.32,z,.267,.69,.044);flag.rotation.z=PI
   }
  }
  for(let i=0;i<700;i++){
   const x=rand()*23-11.5,z=rand()*20-12.5,k=.39+rand()*.71;
   if((abs(x)<5.7&&z>-7&&i%5)||(abs(x)<.71&&z>2.92))continue;
   if(i%5===0)part(rock,i%2?0xb06a42:0xd19a62,x,.039*k,z,.197*k,.15*k,.22*k);
   for(let j=0;j<7;j++){
    const a=j*tau/7;
    part(cone,j%2?0x899835:0x5f9137,x+.099*cos(a),k*.081,z+.11*sin(a),k*.034,k*(.19+rand()*.238),k*.057,.68,a);
   }
   if(i%3===0){
    part(stick,0x427638,x,.184*k,z,.013,.36*k,.017);
    for(let j=0;j<5;j++)part(gem,[0xfaf7df,0xea6a26,0xcd49af][floor(i/3)%3],x+.07*cos(j*1.26),.36*k,z+.07*sin(j*1.26),.079,.056,.105,0,j*1.26);
    part(rock,0xffc443,x,.399*k,z,.052,.064,.052)
   }
  }
  for(const side of [-1,1])for(let i=0;i<22;i++){
   const x=side*(6.6+rand()*.8),z=-7.6+rand()*14.6,v=.34+rand()*.47;
   part(rock,i%2?0xca7952:0xd9a06b,x,v*.21,z,v,v*.71,v*.94,.08,rand()*2)
  }
  for(let i=0;i<1720;i++){
   const x=rand()*14-7,z=rand()*17-10,sz=.05+rand()*.09;
   if(abs(x)<.83&&rand()>.15)continue;
   const u=sin(x*1.76+z*.44)+sin(z*1.57-x*.69);
   if(u<-.9)continue;
   for(let j=-1;j<=1;j++)part(gem,[0x8b9829,0x697d22,0xacc33c,0x949f34][i%4],x+j*.047,sz*.64,z,sz*.22,sz*.94,sz*.29,-j*.48,rand()*PI)
  }
  // Project soft contact and palm shadows straight into the sand. One texture
  // handles all the static occluders without a second mobile render pass.
  {
   const ctx=sand.image.getContext('2d'),n=sand.image.width;
   ctx.save();ctx.translate(n/2,n/2);ctx.scale(n/36,n/37);ctx.translate(0,4);
   function print(x,z,w,h,phi,alpha){
    ctx.save();ctx.translate(x,z);ctx.rotate(phi);ctx.scale(w,h);
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'rgba(44,27,48,'+alpha+')');shade.addColorStop(.71,'rgba(47,32,47,'+(alpha*.64)+')');shade.addColorStop(1,'rgba(60,29,34,0)');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore()
   }
   for(const [g,pieces] of instances){
    for(let i=0;i<pieces.length;i++){
     const m=pieces[i][0].elements,x=m[12],y=m[13],z=m[14];
     if(abs(x)>13.5||z<-14||z>9)continue;
     const w=hypot(m[0],m[2]),d=hypot(m[8],m[10]);
     if(g===rock&&y>2.39&&w<.7){
      print(x-y*1.05,z+y*.43,w*1.46,d*1.33,-atan2(m[8],m[10]),.22);
     }else if(y<.97&&w<1.21&&i%2===0)print(x-.61*y,z+y*.33,max(w*1.5,.125)+y*.73,max(.048,d*1.35),-.45,.26)
    }
   }
   for(let i=0;i<2;i++)print((i?6.95:-6.95)-.58,-8.77,3.1,2.85,-.37,.55);
   for(let i=0;i<12000;i++){
    const x=rand()*18-9,z=rand()*19-11;
    if(Math.abs(x)<.9||sin(x*1.76+z*.44)+sin(z*1.57-x*.69)<-.4)continue;
    ctx.fillStyle=i%2?'#30492473':'#fff1b739';ctx.fillRect(x,z,rand()*.041+.023,.038)
   }
   ctx.restore();sand.needsUpdate=true
  }
  // An oasis frames the family camp. Paint the shallows in the ground map
  // and place reeds, date-fronds, spring flowers and stones along both banks.
  {
   const c=sand.image.getContext('2d'),n=sand.image.width;
   c.save();c.translate(n/2,n/2);c.scale(n/36,n/37);c.translate(0,4);
   for(const side of [-1,1]){
    c.save();c.translate(6.37*side,-1.52);c.scale(2.79,7.35);
    const pool=c.createRadialGradient(.14*side,0,.14,0,0,1);
    ['#104a66','#118f9c','#44cabb','#acefd3','#f6cd76','#76923f00'].forEach((k,i)=>pool.addColorStop([0,.69,.85,.89,.92,1][i],k));
    c.fillStyle=pool;c.fillRect(-1,-1,2,2);c.restore();
    for(let i=0;i<172;i++){
     const z=rand()*13-8,x=6.37*side+(rand()-.5)*3.94*sqrt(max(0,1-((z+1.52)/6.72)**2));
     c.fillStyle=i%3?'#f6fffa70':'#a5fee83b';c.fillRect(x,z,.11+.29*rand(),.033);
    }
    for(let i=0;i<88;i++){
     const u=i*2.4,z=-1.55+6.6*cos(u),x=side*(6.37+(2.48+rand()*.37)*sin(u)),r=.18+.34*rand();
     if(i%3===0)part(rock,i%2?0x9b5b47:0xd38e58,x,r*.31,z,r,r*.76,r);
     for(let j=0;j<5;j++)part(cone,[0x6f9c3a,0xa3b632,0x487634][j%3],x+.11*sin(j),r*.49,z+.125*cos(j),.056,r*(.82+.84*rand()),.11,.41,j*2.51);
     if(i%2===0)for(let j=0;j<6;j++)part(gem,j===5?0xffbb11:[0xfb6082,0xe5f6ff,0xffedb6][i%3],x+.08*cos(j*1.256),r+.08,z+.083*sin(j*1.256),.102,.112,.099)
    }
    for(let i=0;i<3;i++)palm(side*(4.81+rand()*.64),-6.69+i*4.9,1.31+rand()*.37,-side);
    // The two tall poles hold a woven awning in front of the camp.
    for(const j of [-1,1]){
     const x=side*3.38,z=-8.66+.84*j;
     part(stick,0x77341c,x,1.99,z,.071,4.01,.071);
     for(let k=0;k<7;k++)part(stick,k%2?0xffac2a:0x00666b,x,1.81+k*.36,z,.089,.14,.089);
     part(gem,0xffbd4d,x,4.07,z,.18,.42,.18);
    }
   }
   c.restore();sand.needsUpdate=true
  }
  const drapes=range(13,i=>{
   const z=-9.58+i*.179,strip=own(new T.PlaneGeometry(6.84,.189,24,1));
   const pos=strip.attributes.position;
   for(let j=0;j<pos.count;j++){
    const x=pos.getX(j),u=PI*(x+3.42)/6.84;
    pos.setXYZ(j,x,-.72*sin(u)+.16*sin(i*.52)+.096*cos(u*8),pos.getY(j))
   }
   strip.computeVertexNormals();
   return mesh(scene,strip,own(new T.MeshPhongMaterial({color:[0x9d2527,0xffaf2e,0x03626f,0x13847f,0xffe7a2,0xac3433][i%6],side:T.DoubleSide})),0,3.97,z,1,1,1)
  });
  const baubles=range(9,i=>{
   const a=i/8*PI,x=(i-4)*.79,y=3.86-.78*sin(a),z=-7.342;
   part(stick,0x6e2917,x,y-.175,z,.012,.39,.012);
   part(stick,0x9b481a,x,y-.196,z,.148,.071,.148);
   part(stick,0x9b481a,x,y-.584,z,.099,.083,.099);
   part(gem,0xff8d32,x,y-.733,z,.057,.24,.057);
   part(rock,i%2?0xffb525:0xffe242,x,y-.387,z,.145,.242,.145);
   return glow(scene,x,y-.37,z+.09,1.12)
  });
  bake();
  const held=window.BOYardHero(T,scene,s.kid??0),other=window.BOYardHero(T,scene,((s.kid||0)+1)%3);
  const ash=shade(scene,0,0,1.78,.83),friendShade=shade(scene,0,0,1.6,.96);
  // A companion with its own feet, ears, head and shadow. The basket hangs
  // behind the scarf, so the ears and the face stay readable on a phone.
  const hare=gp(),bun=gp(hare),muzzle=gp(bun,0,.65,.103),rabbitShadow=shade(scene,0,0,.94,.76);
  bun.scale.setScalar(.862);
  const fluff=0xffefc8,peach=0xfb9b7a,coffee=0x3a1825;
  const bead=(p,c,x,y,z,a,b,d)=>mesh(p,egg,c,x,y,z,a,b,d);
  bead(bun,fluff,0,.372,-.095,.298,.317,.398);
  bead(bun,0xfffdfd,0,.364,-.452,.175,.158,.17);
  bead(muzzle,fluff,0,.04,.08,.357,.334,.311);
  bead(muzzle,coffee,0,-.047,.401,.044,.029,.026);
  bead(muzzle,0xffe0cc,0,-.105,.363,.037,.042,.024);
  bead(bun,0x029e9a,0,.487,.06,.311,.092,.291);
  bead(bun,0xffbd17,0,.453,.354,.073,.088,.074);
  const ears=[],hind=[],paws=[];
  for(const d of [-1,1]){
   const ear=gp(muzzle,.137*d,.249,.024);ears.push(ear);
   bead(ear,fluff,0,.253,0,.101,.326,.087);
   bead(ear,peach,0,.272,.051,.063,.245,.046);
   bead(muzzle,coffee,.149*d,.05,.356,.058,.079,.047);
   bead(muzzle,0xfffafa,.143*d,.074,.395,.018,.024,.013);
   bead(muzzle,0xff9f8d,.209*d,-.043,.318,.058,.037,.02).rotation.y=.67*d;
   bead(muzzle,0xfff9ed,.059*d,-.082,.358,.08,.062,.045);
   hind.push(bead(bun,fluff,.196*d,.131,-.137,.134,.131,.239));
   paws.push(bead(bun,0xfffbeb,.174*d,.277,.226,.097,.155,.104));
  }
  const rabbitToken=mesh(bun,gem,0xffde60,0,1.58,0,.1,.199,.09),trailDust=own(new T.InstancedMesh(gem,material(0xffffff),28));scene.add(trailDust);trailDust.frustumCulled=false;
  const basket=gp();mesh(basket,stick,0xa45121,0,.25,0,.41,.31,.41);
  for(let i=0;i<5;i++)mesh(basket,hoop,i%2?0x883f1d:0xe4963e,0,.12+.062*i,0,.401,.401,.41).rotation.x=1.57;
  mesh(basket,hoop,0xffb943,0,.405,0,.438,.417,.438).rotation.x=1.57;
  const handle=mesh(basket,hoop,0xef932b,0,.47,0,.41,.433,.41);handle.rotation.y=.38;
  const serving=range(9,i=>mesh(basket,rock,0xfff3b7,.228*cos(i*2.4),.47+i*.008,.228*sin(i*2.4),.106,.117,.119));
  const frost=own(new T.MeshBasicMaterial({color:0xf9ffff})),pollen=own(new T.MeshBasicMaterial({color:0xffc21d})),ice=own(new T.MeshBasicMaterial({color:0xa9f6f7}));
  const piles=range(7,i=>{
   const root=gp(),jewels=gp(root),ray=glow(root,0,.42,0,1.97);
   const rim=mesh(root,hoop,ice,0,.043,0,.604,.604,.6);rim.rotation.x=-PI/2;
   const kernels=range(9,j=>{const a=j*2.396,q=sqrt(j)*.115;
    return mesh(jewels,rock,j%2?frost:0xffdfa3,q*cos(a),.2-.014*j,q*sin(a),.17,.104,.159)});
   shade(root,0,0,1.51,1.46);const prize=mesh(jewels,gem,pollen,0,.62,0,.139,.247,.14);
   const glints=range(4,()=>mesh(root,gem,frost,0,0,0,.031,.081,.035));
   return {root,jewels,ray,rim,kernels,prize,glints}
  });
  // Use one instanced draw for each repeated shape, even when a child is
  // animated in its parent's local space. The originals keep their transforms
  // for picking and motion, but are never submitted individually to WebGL.
  const compact=[];
  const plain=own(new T.MeshBasicMaterial({color:0xffffff}));
  for(const [shape,roots] of [[rock,piles.map(x=>x.root)],[gem,piles.map(x=>x.root)],[cone,party],[egg,[hare]],[hoop,[basket]]]){
   const items=[];
   for(const r of roots)r.traverse(o=>{if(o.geometry===shape){o.layers.disable(0);items.push({o,r})}});
   const batch=own(new T.InstancedMesh(shape,shape===rock||shape===gem?plain:material(0xffffff),items.length));
   batch.frustumCulled=false;scene.add(batch);
   compact.push(()=>{
    for(const r of roots)if(r.visible)r.updateMatrixWorld(true);
    let j=0;
    for(const {o,r} of items)if(r.visible&&o.visible){
     batch.setColorAt(j,o.material.color);batch.setMatrixAt(j++,o.matrixWorld)
    }
    batch.count=j;batch.instanceMatrix.needsUpdate=true;
    if(j)batch.instanceColor.needsUpdate=true
   })
  }
  // A tiny flock of butterflies is drawn as a single articulated mesh.
  const wingG=own(new T.BufferGeometry()),wpos=[],wcols=[];
  for(let i=0;i<14;i++)for(let s of [-1,1]){
   const tone=new T.Color([0x19d3fc,0xff8d21,0xffefb5,0xf4849e][i%4]);
   for(let j=0;j<6;j++){wpos.push(0,0,0);const c=tone.clone().multiplyScalar(j===0||j===4?.42:1);wcols.push(c.r,c.g,c.b)}
  }
  const verts=new T.Float32BufferAttribute(wpos,3);wingG.setAttribute('position',verts);wingG.setAttribute('color',new T.Float32BufferAttribute(wcols,3));
  const flock=mesh(scene,wingG,own(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})),0,0,0,1,1,1);
  flock.frustumCulled=false;
  function butterflies(t){
   let j=0;
   for(let i=0;i<14;i++){
    const phase=i*7.16+t*.73,x=sin(phase)*4.98,z=-3+cos(i*2.94+t*.62)*4.11,y=1.08+.45*sin(phase*3.1)+.11*cos(t*7+i);
    const flap=.72+.62*sin(20*t+9*i),w=.115*cos(flap),h=.13*sin(flap);
    for(const side of [-1,1]){
     const tip=x+side*w;
     verts.setXYZ(j++,x,y,z-.047);verts.setXYZ(j++,tip,y+h,z-.078);verts.setXYZ(j++,tip,y+h*.7,z+.041);
     verts.setXYZ(j++,x,y,z+.053);verts.setXYZ(j++,x,y,z-.051);verts.setXYZ(j++,tip,y+h*.7,z+.041)
    }
   }
   verts.needsUpdate=true
  }
  const breeze=own(new T.InstancedMesh(gem,ice,78));breeze.frustumCulled=false;scene.add(breeze);
  const beacon=mesh(scene,hoop,pollen,0,.058,0,.9,.9,.9);beacon.rotation.x=-PI/2;
  const trail=range(12,()=>mesh(scene,gem,frost,0,0,0,.084,.049,.119));

  const burst=own(new T.InstancedMesh(gem,pollen,48));burst.frustumCulled=false;scene.add(burst);

  const a=s.grove??(s.grove={day:1,week:1,x:0,z:3.7,yaw:PI,tx:0,tz:3.7,mode:'pick',delay:0,mask:0,count:0,delivered:0,total:0,boost:0,cd:0,streak:0,last:-20});
  const buddy=a.bunny??(a.bunny={x:a.x+.87,z:a.z-.32,face:-.51,job:-1,cd:0,score:0});
  let w=1,h=1,px=a.x,pz=a.z,hold=0,pick=0,cheer=0,fly=0,wx=0,wz=0,pointer=null;
  const names=['햇살','들꽃','새싹','물결','별빛'],loc=[[-1,-.3],[1.28,-1.3],[-2.5,-2.8],[.28,-3.25],[2.36,-4.46],[-1.06,-5.16],[.72,-5.75]];
  const count=()=>a.need??(a.need=a.day===6?6:api.stage()>=8?5:api.stage()>=5?4:3);
  const blocked=()=>host.inert||a.mode==='rest'||a.mode==='dance'||api.time()>=600;
  const family=()=>names[(a.week*2+a.day-3)%5],campX=()=>a.day%2?1.51:-1.51;
  const shining=()=>((a.week*7+a.day-8)%5);
  const way=new T.Vector3(),v=new T.Vector3(),raycast=new T.Raycaster(),flat=new T.Plane(new T.Vector3(0,1,0),0);
  const key=new Set(),target=(x,z)=>{a.tx=clamp(x,-5.16,5.16);a.tz=clamp(z,-7.86,4.15)};
  function say(txt,ttl=.98){toast.hidden=false;toast.textContent=txt;hold=ttl}
  function status(){
   const dancing=a.mode==='dance',done=a.mode==='share'||a.mode==='dance',rest=a.mode==='rest';
   info.innerHTML=a.week+'주 · '+a.day+'일째<small>'+(rest?'함께 쉬는 날':family()+' 가족'+(a.day===6?' · 두 배':''))+'</small>';
   bag.innerHTML=rest?'안식일':'만나 '+a.count+' / '+count()+'<small>'+(dancing?'나누기 성공!':done?'나누러 가자':a.streak>1?a.streak+'연속!':'건넨 몫 '+a.delivered)+'</small>';
   marker.textContent=done?'나눠 주기':'여기!';
   reach.textContent=dancing?'잘했어!':rest?'함께 쉬어요':done?'가족에게 가기':'만나로 달려!';
   reach.disabled=rest||a.mode==='dance';
   api.hint(dancing?'다 함께 먹을 만큼 모았어요!':rest?'일곱째 날은 만나를 거두지 않고 함께 쉬어요.':done?'가족에게 달려가거나 아이에게서 가족까지 그어 전달해요.':a.day===6?'여섯째 날! 내일 몫까지 두 배로 모아요.':'아이에게서 만나까지 쭉 그어 바구니를 던져요!')
  }
  function arrange(){
   for(const [i,p] of piles.entries()){
    const [x,z]=loc[i],j=a.day+a.week*7-8;
    p.root.position.set(x*(a.day%2?1:-1)+.67*sin(2.97*j+i*1.16)*min(j,1),0,z+.35*sin(3*j+i)*min(j,1));
    p.root.visible=a.mode==='pick'&&!(a.mask&(1<<i));p.prize.visible=i===shining();
    p.rim.material=i===shining()?pollen:ice
   }
   other.root.position.set(campX(),0,-7.03);other.root.rotation.y=PI+.09*campX();
   basket.position.set(campX()+.76,0,-6.97);friendShade.position.set(campX(),.02,-7);
   beacon.position.set(campX(),.051,-7);beacon.visible=a.mode==='share';
   serving.forEach((q,i)=>q.visible=i<a.count);status()
  }
  function near(){
   if(a.mode!=='pick')return other.root.position;
   let best=Infinity,index=-1;
   for(let i=0;i<piles.length;i++)if(piles[i].root.visible){
    const p=piles[i].root.position,cost=(buddy.job===i?28:0)+hypot(p.x-a.x,p.z-a.z)+(p.z>a.z+.2?1.55:0)-(i===shining()?.55:0);
    if(cost<best){best=cost;index=i}
   }
   return piles[index]?.root.position||other.root.position
  }
  function scoutRun(){
   if(blocked()||a.mode!=='pick'||buddy.cd>0||buddy.job>=0)return;
   const mine=near(),choices=piles.map((p,i)=>({i,p:p.root.position,show:p.root.visible})).filter(v=>v.show);
   if(!choices.length)return;
   // Split up. An unclaimed golden portion is the rabbit's first choice,
   // otherwise it fetches a distant portion while the child goes for a near one.
   const weight=o=>(o.p===mine?-42:0)+(o.i===shining()?30:0)+hypot(o.p.x-a.x,o.p.z-a.z);
   choices.sort((a,b)=>weight(b)-weight(a));
   buddy.job=choices[0].i;buddy.cd=5.94;
   say('토끼는 저쪽! 나는 이쪽!',1.16);api.fx('good')
  }
  function rabbitStep(dt,t){
   const goal=piles[buddy.job]?.root;
   if(a.mode!=='pick'||!goal?.visible)buddy.job=-1;
   buddy.cd=max(0,buddy.cd-dt);
   const out=buddy.job>=0,tx=out?goal.position.x:a.x+(a.x>3.61?-1:1)*.87,tz=out?goal.position.z:a.z-.32;
   const dx=tx-buddy.x,dz=tz-buddy.z,len=hypot(dx,dz),f=min(1,dt*(out?6.11:7.84)/max(.001,len));
   const speed=min(1,len*3.88);
   buddy.x+=f*dx;buddy.z+=f*dz;
   const aim=len>.098?atan2(dx,dz):-.41+.19*sin(t*2.01);
   buddy.face+=atan2(sin(aim-buddy.face),cos(aim-buddy.face))*(1-exp(-dt*14));
   const hop=rm?0:speed*abs(sin(t*9.02)),earsBack=out?.48:.07;
   hare.position.set(buddy.x,.008,buddy.z);hare.rotation.y=buddy.face;
   bun.position.y=.292*hop+.024*(.5+.5*sin(t*4));
   bun.rotation.x=rm?0:-.198*speed*sin(t*18.04);
   muzzle.rotation.set(.05-.08*cos(t*5),.14*sin(t*3.91),.147*sin(t*1.93));
   ears.forEach((q,i)=>{
    q.rotation.set(-earsBack-.61*hop+.14*cos(t*5+i),0,(i?-.24:.24)+.12*cos(t*3.3+i));
    hind[i].rotation.x=-.87*hop;hind[i].position.z=-.135-.179*hop;
    paws[i].position.z=.201+.164*hop;paws[i].rotation.x=-1.52*hop;
   });
   rabbitShadow.position.set(buddy.x,.03,buddy.z);
   rabbitToken.visible=out;rabbitToken.rotation.y=t*4;
   trailDust.visible=out&&!rm;
   if(out){
    for(let j=0;j<28;j++){
     const u=(j/28+t*1.46)%1,r=.073*(1-u);
     dummy.position.set(buddy.x-1.77*u*sin(buddy.face)+.256*cos(87*j),.14+.47*sin(PI*u),buddy.z-1.77*u*cos(buddy.face)+.21*sin(74*j));
     dummy.rotation.set(j,t,0);dummy.scale.set(r,r*1.827,r);dummy.updateMatrix();trailDust.setMatrixAt(j,dummy.matrix);
     trailDust.setColorAt(j,j%2?ice.color:pollen.color)
    }
    trailDust.instanceMatrix.needsUpdate=trailDust.instanceColor.needsUpdate=true;
    if(hypot(tx-buddy.x,tz-buddy.z)<.5&&!blocked()){
     const id=buddy.job;buddy.job=-1;
     take(id,goal.position,true)
    }
   }
   scout.disabled=blocked()||a.mode!=='pick'||out||buddy.cd>0;
   scout.textContent=a.mode!=='pick'?'함께 가요':out?'달리는 중':buddy.cd>0?'토끼 '+Math.ceil(buddy.cd)+'초':'토끼 출동'
  }
  function go(){if(blocked())return;const q=near();target(q.x,q.z)}
  const canFly=()=>a.boost>.14&&a.jumpReady;
  function dash(){
   if(blocked())return;
   if(canFly()){
    a.jumpReady=false;a.chain=0;a.glideAt=api.time();a.glides=(a.glides||0)+1;
    a.boost=max(a.boost,1.35);pick=0;
    if(hypot(a.x-a.tx,a.z-a.tz)<.3)go();
    a.glideDir=a.tx<a.x?-1:1;
    say('날개 점프! 옆의 만나도 모아요',1.13);api.fx('good');return
   }
   if(a.cd>0||airTime()<1.29)return;
   a.boost=2.15;a.cd=5.8;a.jumpReady=true;
   if(hypot(a.x-a.tx,a.z-a.tz)<.3)go();
   say('한 번 더 누르면 날개 점프!',1.16);api.fx('good')
  }
  const airTime=()=>api.time()-(a.glideAt??-10);
  const soaring=()=>airTime()<1.29&&a.mode==='pick';
  // Layered primaries and short coverts pivot separately. One mesh is used
  // for both wings so the whole jump costs only two extra draws on mobile.
  const plumage=own(new T.InstancedMesh(egg,own(new T.MeshPhongMaterial({color:0xffffff,shininess:18})),32));
  const comets=own(new T.InstancedMesh(gem,own(new T.MeshBasicMaterial({color:0xffffff})),42));
  for(let i=0;i<32;i++)plumage.setColorAt(i,new T.Color(i%8===0?0xffbf39:i%16<8?(i%2?0x76dbf8:0x53b2e6):(i%2?0xfffcdd:0xffedb9)));
  for(let i=0;i<42;i++)comets.setColorAt(i,i%3?ice.color:pollen.color);
  plumage.frustumCulled=comets.frustumCulled=false;scene.add(plumage,comets);
  let bank=0,drive=0,zoom=0;
  function glide(t,age,h){
   const u=clamp((age-.07)/1.12,0,1),q=4*u*(1-u);
   const open=min(1,q*3.3),dir=a.glideDir||1;
   plumage.visible=comets.visible=q>0&&!rm;
   if(!plumage.visible)return;
   const yaw=held.root.rotation.y;
   for(let j=0;j<32;j++){
    const side=j<16?-1:1,k=(j%8)/7,row=(j%16)<8?0:1;
    const angle=.74-1.32*k+.26*sin(12.5*u-k*.81);
    const len=(row?.73:1.2)*(1-.398*k)*open;
    const x=side*(.125+cos(angle)*len*.65),z=.141+.21*k*open+.057*row;
    dummy.position.set(a.x+x*cos(yaw)+z*sin(yaw),h+.965+sin(angle)*len*.61+.075*row,a.z-x*sin(yaw)+z*cos(yaw));
    dummy.rotation.set(.12,yaw,side*angle,'YXZ');
    dummy.scale.set(.58*len,.132*open,.041*open);
    dummy.updateMatrix();plumage.setMatrixAt(j,dummy.matrix)
   }
   for(let j=0;j<42;j++){
    const side=j%2?1:-1,p=(j/42+u*2.42)%1,rad=(1-p)*.055*open;
    dummy.position.set(a.x+side*(.91+.38*sin(7*t+j)+.63*p)+dir*p*.35,h+.92-1.63*p+.11*sin(j*8+t),a.z+.48*p+1.78*p*cos(a.yaw));
    dummy.rotation.set(p*3.41,j,1.12);dummy.scale.set(rad*.72,rad*2.11,rad);
    dummy.updateMatrix();comets.setMatrixAt(j,dummy.matrix)
   }
   plumage.instanceMatrix.needsUpdate=comets.instanceMatrix.needsUpdate=true
  }
  function move(e,press=false){
   if(blocked())return;
   const b=canvas.getBoundingClientRect(),u=(e.clientX-b.left)/w,y=(e.clientY-b.top)/h;
   if(press){
    if(a.mode==='pick'&&buddy.cd<=0&&buddy.job<0){
     v.set(buddy.x,.62,buddy.z).project(cam);
     if(v.z<1&&hypot((u-.5-v.x*.5)*w,(y-.5+v.y*.5)*h)<min(49,h*.105)){
      scoutRun();pointer=null;return
     }
    }
    let q=null,r=47;
    for(const p of a.mode==='share'?[other.root]:piles.map(o=>o.root)){
     if(!p.visible)continue;
     v.copy(p.position);v.y=p===other.root?.87:.34;v.project(cam);
     const d=hypot((u-.5-v.x*.5)*w,(y-.5+v.y*.5)*h);
     if(v.z<1&&d<r){q=p.position;r=d}
    }
    if(q){target(q.x,q.z);return}
   }
   raycast.setFromCamera({x:u*2-1,y:1-2*y},cam);
   if(raycast.ray.intersectPlane(flat,way))target(way.x,way.z)
  }
  // Aim from the child's body to a live portion (or to the family).
  // Project only visible targets. A miss always flies out and comes back empty.
  const disc=gp(),payload=gp(disc),plumes=[];
  mesh(disc,stick,0xb85824,0,0,0,.445,.24,.445);
  for(let j=0;j<5;j++)mesh(disc,hoop,[0x773419,0xffb42a,0x18706e,0xe69429,0xffdc71][j],0,-.105+j*.058,0,.423+j*.014,.423+j*.014,.43).rotation.x=PI*.5;
  for(let j=0;j<7;j++)mesh(payload,rock,j===2?pollen:frost,.245*cos(j*2.4),.16+.037*(j%3),.245*sin(j*2.4),.15,.091,.14);
  for(const dir of [-1,1])for(let i=0;i<4;i++){
   const q=mesh(disc,egg,i%2?ice:pollen,dir*(.65-.064*i),.077*i,-.067*i,.37,.083,.121);
   plumes.push({q,dir,i})
  }
  const dots=own(new T.InstancedMesh(egg,plain,19));scene.add(dots);dots.frustumCulled=false;
  const goalRim=mesh(scene,hoop,ice,0,.08,0,.82,.82,.82);goalRim.rotation.x=-PI*.5;
  const arcAt=(o,u)=>new T.Vector3(
   (a.x+.41)*(1-u)+o.x*u+.52*sin(u*PI),
   1.08*(1-u)+(o.gift?1.1:.38)*u+(rm?.2:1.71)*4*u*(1-u),
   a.z*(1-u)+o.z*u);
  let aim=null;
  function sight(e){
   const b=canvas.getBoundingClientRect(),x=e.clientX-b.x,y=e.clientY-b.y;
   if(!aim||blocked())return;
   if(!aim.active&&hypot(x-aim.sx,y-aim.sy)<14)return;
   aim.active=true;
   let reach=min(47,max(27,h*.069)),hit=null;
   const gift=a.mode==='share';
   for(let i=0;i<(gift?1:piles.length);i++){
    const q=gift?other.root:piles[i].root;
    if(!q.visible)continue;
    v.copy(q.position);v.y=gift?.87:.34;v.project(cam);
    const d=hypot(x-w*(.5+v.x*.5),y-h*(.5-v.y*.5));
    if(v.z<1&&d<reach){hit={x:q.position.x,z:q.position.z,i,gift,valid:true};reach=d}
   }
   raycast.setFromCamera({x:x/w*2-1,y:1-y/h*2},cam);
   const hitFloor=raycast.ray.intersectPlane(flat,way);
   aim.shot=hit||{x:hitFloor?clamp(way.x,-5,5):0,z:hitFloor?clamp(way.z,-8,4):-8,i:-1,valid:false}
  }
  on(canvas,'pointerdown',e=>{
   if(e.button||!e.isPrimary||blocked())return;
   pointer=e.pointerId;canvas.setPointerCapture(pointer);
   const b=canvas.getBoundingClientRect(),x=e.clientX-b.x,y=e.clientY-b.y;
   v.set(a.x,.93,a.z).project(cam);
   if(!a.cast&&!soaring()&&v.z<1&&abs(x-w*(.5+v.x*.5))<clamp(h*.071,24,49)&&abs(y-h*(.5-v.y*.5))<clamp(h*.147,44,110)){
    aim={sx:x,sy:y};target(a.x,a.z);return
   }
   move(e,true)
  });
  on(canvas,'pointermove',e=>{if(e.pointerId===pointer){if(aim)sight(e);else move(e)}});
  on(canvas,'pointerup',e=>{
   if(e.pointerId!==pointer||!aim||blocked())return;
   sight(e);
   if(aim.active&&aim.shot){
    a.cast={...aim.shot,age:0};a.yaw=atan2(a.x-a.cast.x,a.z-a.cast.z);hold=0;
    say(a.cast.valid?'바구니 출발!':'한 번 더 겨눠 봐!',.68);
   }else move(e,true);
   aim=null
  });
  const stop=()=>{key.clear();pointer=null;aim=null};
  on(canvas,'lostpointercapture',stop);on(canvas,'pointercancel',stop);on(window,'blur',stop);
  function casting(dt){
   const c=a.cast;if(!c)return;
   if(blocked()){delete a.cast;return}
   c.age+=dt;
   if(c.age>=.59&&!c.passed){
    c.passed=true;
    if(c.valid&&c.gift&&a.mode==='share'){
     a.tosses=(a.tosses||0)+1;api.add(9);delete a.cast;share();say('바구니 나눔! +21',1.6);return
    }
    const p=piles[c.i]?.root;
    if(!c.gift&&p?.visible&&a.mode==='pick'){
     c.caught=true;a.tosses=(a.tosses||0)+1;
     take(c.i,p.position);api.add(5);pick=0;
     if(a.mode==='pick')say('공중 회수! 추가 +5',.8)
    }
   }
   if(c.age>=1.23)delete a.cast
  }
  function sail(t){
   const c=a.cast||aim?.shot;
   disc.visible=!!a.cast;dots.visible=!!c;goalRim.visible=!!aim?.shot;
   if(!c)return;
   const u=a.cast?clamp(c.age/.59,0,1)-clamp((c.age-.59)/.64,0,1):1;
   if(a.cast){
    disc.position.copy(arcAt(c,u));disc.rotation.set(.21,rm?0:c.age*9,.22*sin(PI*u));payload.visible=!!(c.caught||c.gift);
    for(const {q,dir,i} of plumes)q.rotation.z=dir*(.17+.25*sin(t*13-i*.6)+i*.09);
    if(!rm)held.root.rotation.x+=.24*sin(PI*clamp(c.age/.51,0,1));
   }else{
    goalRim.position.set(c.x,.106,c.z);goalRim.material=c.valid?pollen:ice;
    goalRim.scale.setScalar(.61+.06*sin(t*7));if(!rm)held.root.rotation.z-=.14
   }
   const colour=c.valid?ice.color:pollen.color;
   for(let i=0;i<19;i++){
    const v=a.cast?clamp(u+(c.passed?1:-1)*i*.019,0,1):i/18;
    dummy.position.copy(arcAt(c,v));dummy.rotation.set(0,0,0);
    dummy.scale.setScalar(a.cast?.088*(1-i/19):.058+.017*sin(t*4+i));
    dummy.updateMatrix();dots.setMatrixAt(i,dummy.matrix);dots.setColorAt(i,i%3===0?frost.color:colour)
   }
   dots.instanceMatrix.needsUpdate=dots.instanceColor.needsUpdate=true
  }
  on(scout,'click',scoutRun);on(reach,'click',go);on(wind,'click',dash);
  on(window,'keydown',e=>{
   if(host.inert||e.ctrlKey||e.metaKey||e.altKey)return;
   const k=e.key.toLowerCase();
   if(['arrowup','arrowdown','arrowright','arrowleft','a','w','d','s'].includes(k)){key.add(k);e.preventDefault()}
   if(k==='f'&&!e.repeat)scoutRun();
   if(e.target.tagName==='BUTTON')return;
   if(k===' '||k==='enter'){e.preventDefault();if(!e.repeat)(k===' '?dash:go)()}
  });
  on(window,'keyup',e=>key.delete(e.key.toLowerCase()));
  const heldKey=(a,b)=>key.has(a)||key.has(b)?1:0;
  function flare(x,z){fly=.72;wx=x;wz=z}
  function take(i,p,help=false){
   a.mask|=1<<i;a.count++;a.total++;a.streak=api.time()-a.last<3.25?a.streak+1:1;a.last=api.time();
   const glidePick=soaring()&&!help;
   if(glidePick)a.chain=(a.chain||0)+1;
   const gold=i===shining(),bonus=(glidePick?5:0)+(help?4:0)+(gold?6:0)+(a.streak%3===0?4:0);
   if(gold)a.cd=0;
   api.add(4+bonus);api.fx('good');flare(p.x,p.z);
   if(help)buddy.score++;
   else if(glidePick){a.glidePicks=(a.glidePicks||0)+1;pick=.16}
   else{pick=.54;target(a.x,a.z)}
   if(a.count===count()){a.mode='share';buddy.job=-1;say('다 모았다! 가족에게 달려가자',1.6)}
   else say((help?'토끼와 한 팀! ':glidePick?'날개로 잡았다! ':gold?'금빛 이슬! ':bonus?'세 번 연속! ':'만나 한 몫! ')+'+'+(4+bonus),.68);
   arrange();
   if(glidePick){
    // Chain the take into the next unclaimed pile. A new pointer/key can
    // change course immediately. The player still chooses when to deliver.
    if(a.mode==='pick'&&a.chain===1)go();else target(a.x,a.z)
   }
  }
  function share(){
   a.mode='dance';a.delay=2.05;cheer=1.89;a.delivered+=a.count;target(a.x,a.z);
   api.add(12);api.fx('win');say(family()+' 가족에게 '+a.count+'몫 전달! +12',1.81);flare(campX(),-6.75);arrange()
  }
  function tomorrow(){
   a.day++;if(a.day>7){a.week++;a.day=1}
   if(a.day===7){
    a.mode='rest';a.delay=4.8;say('일곱째 날 · 함께 쉬어요',4.6)
   }else{
    a.mode='pick';a.need=null;a.mask=0;a.count=0;a.yaw=PI;a.x=px=0;a.z=pz=3.7;a.streak=0;a.cd=a.boost=drive=0;a.jumpReady=false;target(0,a.z);
    Object.assign(buddy,{x:a.x+.87,z:a.z-.32,face:-.51,job:-1,cd:0})
    say(a.day===6?'여섯째 날 · 두 배로 모아요!':family()+' 가족의 만나를 찾자!',1.28)
   }
   arrange()
  }
  function update(dt){
   if(host.inert||api.time()>=600)return 0;
   if(a.mode==='dance'||a.mode==='rest'){stop();if((a.delay-=dt)<=0)tomorrow();return 0}
   const x=heldKey('arrowright','d')-heldKey('arrowleft','a'),z=heldKey('arrowdown','s')-heldKey('arrowup','w');
   if(x||z)target(a.x+x*.54,a.z+z*.54);
   const u=a.tx-a.x,v=a.tz-a.z,d=hypot(u,v);
   const top=soaring()?7.55:a.boost>0?6.85:3.75;
   drive=d<.04?0:min(top,max(top*.71,drive+dt*14));
   const speed=min(max(2.31,drive),x||z?top:2.71+7.8*d)*(pick>.16?.1:1);
   const heading=atan2(-u,-v),turn=d>.06?atan2(sin(heading-a.yaw),cos(heading-a.yaw)):0;
   bank+=(clamp(turn,-.79,.79)-bank)*(1-exp(-dt*9.5));
   const f=d>.008?min(1,dt*speed/d):0;
   a.x+=u*f;a.z+=v*f;
   a.yaw+=turn*(1-exp(-dt*12));
   if(a.mode==='share'&&hypot(a.x-campX(),a.z+7.03)<1.21)share();
   else if(a.mode==='pick'&&pick<=0){
    for(let i=0;i<piles.length;i++){
     const p=piles[i].root.position;
     if(piles[i].root.visible&&hypot(a.x-p.x,a.z-p.z)<(soaring()&&(a.chain<2||d>.01)?1.74:a.boost>0?1.29:.746)){take(i,p);break}
    }
   }
   return d>.018?min(1,speed/3.7):0
  }
  function tick(dt){
   const t=rm?0:api.time();hold=max(0,hold-dt);toast.hidden=hold<=0;
   pick=max(0,pick-dt);cheer=max(0,cheer-dt);fly=max(0,fly-dt);a.boost=max(0,a.boost-dt);a.cd=max(0,a.cd-dt);
   casting(dt);const run=update(dt);rabbitStep(dt,t);
   for(const [i,x] of drapes.entries())x.position.y=3.97+.044*sin(t*4.86+i*.51);
   for(const [i,x] of baubles.entries())x.scale.setScalar(1.42+.245*cos(t*5+i*17.2));
   held.root.position.set(a.x,0,a.z);held.root.rotation.y=a.yaw;
   const age=airTime(),u=rm?0:clamp((age-.07)/1.12,0,1),arc=4*u*(1-u);
   const bend=rm?0:max(0,1-abs(age-.07)/.071,1-abs(age-1.22)/.164);
   if(!rm){
    const spring=(a.boost>0?.084:.033)*run*abs(sin(t*9.61));
    held.root.position.y=spring+1.13*arc-.081*bend;
    held.root.rotation.order='YXZ';
    held.root.rotation.z=-.045*run*sin(t*9.61)-.33*bank*run+.18*arc*sin(u*tau);
    held.root.rotation.x=-.085*run-.16*arc-.21*bend;
    // Open the wings towards the camera for a beat around the apex.
    const flightTurn=u<.44?.5*(1-(1-u/.44)**2):u<.56?.5:.5+.5*((u-.56)/.44)**2;
    held.root.rotation.y+=(a.glideDir||1)*tau*flightTurn;
    if(cheer>0)other.root.rotation.z=.08*sin(t*14);else other.root.rotation.z=0
   }
   ash.position.set(a.x+.11,.018,a.z);
   held.update(dt,t,{speed:run,action:a.cast||aim?.active?'cheer':cheer>0||arc>0?'cheer':pick>0?'take':run?'run':'idle',phase:a.cast?clamp(a.cast.age/.81,0,1):aim?.active?.31:cheer>0?1-cheer/1.89:arc>0?u:1-pick/.54,wind:a.boost>0?1:.08,greeting:api.time()<2&&a.boost<=0});
   glide(t,age,held.root.position.y);sail(t);
   other.update(dt,t,{speed:0,action:cheer>0?'cheer':'idle',phase:cheer>0?1-cheer/1.89:0,greeting:a.mode==='share'||a.mode==='rest'});
   wind.textContent=canFly()?'날개 점프':age<1.29?'활강 중!':a.boost>0&&a.cd>0?'질주 중!':a.cd>0?'질주 '+Math.ceil(a.cd)+'초':'바람 질주';
   wind.classList.toggle('ready',!!canFly()&&!blocked());
   wind.disabled=age<1.29||a.cd>0&&!canFly()||blocked();
   for(const [i,p] of piles.entries())if(p.root.visible){
    p.jewels.rotation.y=t*1.12+i;p.jewels.position.y=.069+.04*sin(t*3.11+i);
    p.ray.scale.setScalar((i===shining()?1.66:1.14)+.23*cos(t*3+i));
    p.rim.scale.setScalar(.54+.036*sin(t*4.14+i));
    p.glints.forEach((g,j)=>{const b=t*1.41+j*PI*.5;g.position.set(.39*cos(b),.31+.27*sin(b*2.4+i),.37*sin(b));g.rotation.z=t})
   }
   for(const l of party)l.children.forEach((f,j)=>{f.rotation.x=.48*sin(4*t+j*.49);f.rotation.z=PI+.19*cos(t*3+j*.28)});
   const dest=near(),markMoving=hypot(a.tx-a.x,a.tz-a.z)>.21;
   for(const [i,d] of trail.entries()){
    d.visible=markMoving&&!blocked();if(!d.visible)continue;
    const f=(i+(rm?0:t*3%1))/12;
    d.position.set(a.x+(a.tx-a.x)*f,.083,a.z+(a.tz-a.z)*f);
    d.scale.setScalar(.029+.044*sin(PI*f))
   }
   burst.visible=fly>0&&!rm;
   if(burst.visible){
    const a=1-fly/.72;
    for(let i=0;i<48;i++){
     const b=i*2.4,r=(.3+i%7*.13)*a;
     dummy.position.set(wx+r*cos(b),.22+sin(PI*a)*(1+i%6*.18),wz+r*sin(b));
     dummy.rotation.set(a*3,b,b+a);dummy.scale.set(.051*(1-a),.111*(1-a),.043*(1-a));
     dummy.updateMatrix();burst.setMatrixAt(i,dummy.matrix)
    }
    burst.instanceMatrix.needsUpdate=true
   }
   for(let j=0;j<78;j++){
    const a=j*2.4+t*.41,q=(j*.618+t*.297)%1;
    dummy.position.set(5.2*sin(a+j*.42),.05+.54*q,-1.6+6.8*cos(j*51.69)+sin(a*.76));
    if(j%3===0){
     const z=-1.38+6.24*cos(j*2.7);
     dummy.position.set((j%2?1:-1)*(5.18-.27*cos(4.93*j+t)),.047,z+.16*sin(t+j))
    }
    const d=(.009+.017*sin(j*4.12)**2)*sin(q*PI);
    dummy.rotation.set(0,a,.06*sin(a));dummy.scale.set(d,2.17*d,d);if(j%3===0){dummy.rotation.set(0,.02,0);dummy.scale.set(9*d,.63*d,d)}dummy.updateMatrix();breeze.setMatrixAt(j,dummy.matrix)
   }
   breeze.instanceMatrix.needsUpdate=true;
   const W=host.clientWidth,H=host.clientHeight;
   if(!W||!H)return;
   if(w!==W||h!==H){
    w=W;h=H;renderer.setPixelRatio(min(devicePixelRatio||1,1.68,sqrt(1340000/(w*h))));
    renderer.setSize(w,h,false);cam.aspect=w/h
   }
   const wide=w/h>1.32,follow=rm?1:1-exp(-dt*6);
   px+=(a.x-px)*follow;pz+=(a.z-pz)*follow;
   zoom+=((rm?0:a.boost>0?3:0)-zoom)*(1-exp(-dt*8));
   cam.fov=(wide?49:62)+zoom;
   cam.updateProjectionMatrix();
   cam.position.set(px*.95+.77*arc*(a.glideDir||1),(wide?3.24:2.68)+.59*arc,pz+(wide?4.86:3.79)+arc*.41);
   cam.lookAt(px*.98,.78+.79*arc,pz-(wide?1.97:2.68));
   if(!rm)cam.rotateZ(.043*bank*run);
   cam.updateMatrixWorld();sky.update(t);butterflies(t);
   v.copy(dest);v.y=a.mode==='share'?1.89:.88;v.project(cam);
   const left=(.5+v.x*.5)*w,top=(.5-v.y*.5)*h;
   marker.hidden=!!aim?.active||!!a.cast||arc>.03||blocked()||v.z>1||top>h*.81||left<16||left>w-16||top<45;
   marker.style.transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px) translate(-50%,-100%)';
   for(const updateBatch of compact)updateBatch();
   renderer.render(scene,cam)
  }
  arrange();tick(0);
  return {tick,destroy(){
   events.abort();held.dispose();other.dispose();sky.dispose();scene.clear();
   for(const r of owned)r.dispose?.();
   renderer.dispose();renderer.forceContextLoss();root.remove()
  }}
 }
})();

