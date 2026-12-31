/* 시내산 입체 기억판과 성막 베틀. ex-camp의 시간, 문제, 저장 방식과 접근성 입력은 그대로 쓴다.
   모든 모형과 직물은 이 파일 안에서 만들며 장면을 떠날 때 GPU 자원을 반납한다. */
(()=>{
 'use strict';
 const T=window.THREE, games=window.EX10;
 if(!T||!games)return;
 const {sin,cos,PI,min,max,abs,exp}=Math, TAU=2*PI,
   clamp=(x,a=0,b=1)=>min(b,max(a,x)),range=n=>Array.from({length:n},(_,i)=>i);
 const colors=[0x1486bc,0xde3644,0x9a4abd,0xffe3a3],marks=['○','▲','◆','✚'];
 const css=`
.exCamp.atelier3d .at3d{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.exCamp.atelier3d .ecSky,.exCamp.atelier3d::before{display:none}
.exCamp.atelier3d .ecCard{background:linear-gradient(155deg,#122944ef,#152041ec 69%,#2d3049ee);border:1px solid #ffdd90a8;box-shadow:inset 0 1px #fffdc347,0 5px 15px #040b27a1}
.exCamp.atelier3d .ecReplay,.exCamp.atelier3d .ecGuide{color:#3c1e19;background:linear-gradient(#fff4bc,#f4c456);border:1px solid #fff2b4;box-shadow:0 3px #955729;font-weight:900}
.exCamp.atelier3d .ecReplay:disabled{color:#bbd7e6;background:#244064;border-color:#83a4c8;box-shadow:0 3px #0e1d32}
.exCamp.atelier3d .ecChain{background:linear-gradient(#102541ee,#142147ee);border-color:#e5ba65}
.exCamp.atelier3d button.ecTile,.exCamp.atelier3d button.ecSpool,.exCamp.atelier3d .ecFrame,.exCamp.atelier3d .ecRod,
.exCamp.atelier3d .ecWork, .exCamp.atelier3d .ecWork button.ecCell{background:none!important;box-shadow:none!important;transform:none!important;border-color:transparent!important;transition:none}
.exCamp.atelier3d button.ecTile svg,.exCamp.atelier3d button.ecTile::before,.exCamp.atelier3d button.ecTile::after,.exCamp.atelier3d .ecWork .ecCell::before,
.exCamp.atelier3d .ecRod::before,.exCamp.atelier3d .ecRod::after,.exCamp.atelier3d button.ecSpool svg{display:none!important}
.exCamp.atelier3d button.ecTile span{position:absolute;bottom:9%;color:#fff5d6;text-shadow:0 1px 3px #100d1b,0 0 5px #16042766;letter-spacing:.02em;line-height:1.15;font-weight:900;pointer-events:none}
.exCamp.atelier3d .ecPrompt{min-height:59px}
.exCamp.atelier3d .ecWork button.ecCell{color:transparent;text-shadow:none}
.exCamp.atelier3d .ecSpool{justify-content:flex-end;padding-bottom:6px;color:#fff6d8;text-shadow:0 1px 3px #221321;font-weight:800;touch-action:none}
.exCamp.atelier3d .ecPalette:has(> :last-child:nth-child(2)){height:min(96%,144px)}
.exCamp.atelier3d .ecSpool .ecLeft{font-variant-numeric:tabular-nums;min-width:22px;text-shadow:none}
.exCamp.atelier3d .ecPalette:has(> :last-child:nth-child(3)){grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:1fr;height:min(96%,132px)}
.exCamp.atelier3d button.ecSpool[aria-pressed=true]{color:#fff0a0}
.exCamp.atelier3d.ecLoom .ecCard{background:linear-gradient(140deg,#442338f5,#21162fea)}
.exCamp.atelier3d .ecSwatch b{text-shadow:0 1px 4px #130d1d}
.exCamp.atelier3d .ecRibbon{top:31%;font-size:clamp(14px,4cqw,21px);pointer-events:none}
.exCamp.atelier3d .atChain{position:absolute;left:50%;transform:translate(-50%,-50%);background:linear-gradient(135deg,#084859f4,#172445f7);color:#fff6b9;border:1px solid #ffdc80;border-radius:18px;box-shadow:0 3px 10px #1a081c80;white-space:nowrap;font-size:clamp(12px,3.7cqw,16px);font-weight:900;padding:6px 13px;pointer-events:none;z-index:10}
.exCamp.atelier3d .ecSwatch .ecMini .ecCell.ecGuideCell{box-shadow:inset 0 0 0 3px #fff851,inset 0 0 0 5px #111327}
@container (max-height:420px){.exCamp.atelier3d .ecPrompt{min-height:44px}.exCamp.atelier3d button.ecTile span{font-size:12px;bottom:6%}.exCamp.atelier3d .ecMemory{inset:2% 2% 4%;gap:4px}.exCamp.atelier3d .ecPane{gap:5px}}
@container (max-height:317px) and (min-aspect-ratio:1.4) {
 .exCamp.atelier3d .ecMemory{display:grid;grid-template-columns:23% 1fr;grid-template-rows:minmax(0,1fr) auto;gap:4px 10px}
 .exCamp.atelier3d .ecPrompt{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:8px;padding:7px 4px;min-height:0}
 .exCamp.atelier3d .ecPrompt .ecRound{display:flex;gap:4px;align-items:center;white-space:nowrap}
 .exCamp.atelier3d .ecPrompt .ecMode span{font-size:11px}
 .exCamp.atelier3d .ecPrompt button.ecReplay{padding:7px 10px}
 .exCamp.atelier3d .ecPane{grid-column:2;grid-row:1/3;height:100%;gap:3px;justify-content:center}
 .exCamp.atelier3d .ecChain{padding:3px 10px}
}
`;
 for(const id of [9,10]){
  const legacy=games[id];
  if(typeof legacy!=='function')continue;
  games[id]=(host,api,s)=>{
   let renderer;
   try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})}
   catch(_){return legacy(host,api,s)}
   let art;
   const base=legacy(host,{...api,fx(tag){api.fx(tag);art?.award(tag)}},s);
   const root=host.querySelector('.exCamp');
   const clean=()=>{root.classList.remove('atelier3d');renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()};
   try{art=studio(renderer,root,s,id===10,api)}
   catch(err){console.warn('Atelier 3D',err);clean();return base}
   return {tick(dt){base.tick(dt);art.tick(dt)},destroy(){art.destroy();clean();base.destroy()}};
  };
 }
 function studio(renderer,root,s,loom,api){
  const $=q=>root.querySelector(q),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const style=document.createElement('style');style.textContent=css;
  const canvas=renderer.domElement; canvas.className='at3d';canvas.setAttribute('aria-hidden','true');
  const label=document.createElement('div');label.className='atChain';label.hidden=true;label.setAttribute('role','status');
  root.append(style,canvas,label);root.classList.add('atelier3d');
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,4500);
  camera.position.z=1900;
  const sky=new T.HemisphereLight(0xfff5dc,0xc799a8,.68);
  const sun=new T.DirectionalLight(0xffebd3,.84);sun.position.set(-4,7,5);
  const rim=new T.DirectionalLight(loom?0xffbe57:0xa7e2ff,.61);rim.position.set(3,4,-2);scene.add(sky,sun,rim);
  let W,H,t=0,playing=0,last=null,rebuild=true,boost=0,clock=0,wave=0,draw=0,seed=1024,stamp=0,live=true;
  const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g};
  const board=group(scene),world=group(scene),fx=group(scene);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const materials=new Map(),geom=[],textures=[],scratch=[];
  function mat(color,flat=false){
   if(color?.isMaterial)return color;
   const k=String(color)+(flat?'f':'p');
   if(!materials.has(k)) materials.set(k,flat?new T.MeshBasicMaterial({color}):new T.MeshPhongMaterial({color,shininess:32,specular:0x39322a}));
   return materials.get(k);
  }
  const obj=(p,g,c,x=0,y=0,z=0,w=1,h=1,d=1)=>{const m=new T.Mesh(g,mat(c));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m};
  function geo(v){geom.push(v);return v}
  const cube=geo(new T.BoxGeometry()),ball=geo(new T.SphereGeometry(1,16,10)),disk=geo(new T.CylinderGeometry(1,1,1,28)),
   gem=geo(new T.OctahedronGeometry()),rock=geo(new T.DodecahedronGeometry(1,0)),spire=geo(new T.CylinderGeometry(.08,1,1,8)),
   ring=geo(new T.TorusGeometry(1,.075,7,32)),plane=geo(new T.PlaneGeometry());
  const box=(p,c,...a)=>obj(p,cube,c,...a),orb=(p,c,...a)=>obj(p,ball,c,...a),rod=(p,c,x,y,z,r,h)=>obj(p,disk,c,x,y,z,r,h,r);
  function relief(points,depth,bevel=1){
   const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   shape.closePath();
   return geo(new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:4}));
  }
  const slab=relief([[-43,-46],[43,-46],[47,-42],[47,40],[40,46],[-40,46],[-47,40],[-47,-42]],5,2.1),
    bolt=relief([[-15,-26],[0,-3],[-16,-3],[1,23],[16,23],[4,5],[17,5]],5,1),
    star=relief(range(16).map(i=>{let r=i%2?.45:1;return [r*cos(i*PI/8),r*sin(i*PI/8)]}),.1,.015),
    heart=relief(range(42).map(i=>{let a=i*TAU/42;return [16*sin(a)**3,13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)]}),4,.7),
    tent=relief([[-24,-16],[0,21],[24,-16]],16,1),
    flame=relief([[-3,-18],[-13,-15],[-19,-4],[-10,10],[-9,0],[3,26],[13,8],[14,13],[19,-1],[13,-14],[6,-18]],4,1.4),
    cloth=relief([[-15,-20],[-14,5],[-21,-1],[-25,12],[-13,20],[0,15],[13,20],[25,12],[21,-1],[14,5],[15,-20]],6,.9);
  // Bake each rigid assembly once. Hundreds of tiny facets and stitches cost one call per assembly.
  const porcelain=new T.MeshPhongMaterial({vertexColors:true,shininess:38,specular:0x35322e});
  function bake(p){
   p.updateMatrixWorld(true);
   const inv=new T.Matrix4().copy(p.matrixWorld).invert(),pos=[],norm=[],col=[];
   let v=new T.Vector3(),m=new T.Matrix4(),n=new T.Matrix3();
   p.traverse(piece=>{
    if(!piece.isMesh)return;
    const g=piece.geometry,{position:A,normal:B}=g.attributes,ci=piece.material.color,ix=g.index;
    m.multiplyMatrices(inv,piece.matrixWorld);n.getNormalMatrix(m);
    for(let i=0,size=ix?ix.count:A.count;i<size;i++){
     const j=ix?ix.getX(i):i;
     v.fromBufferAttribute(A,j).applyMatrix4(m);pos.push(v.x,v.y,v.z);
     v.fromBufferAttribute(B,j).applyNormalMatrix(n);norm.push(v.x,v.y,v.z);
     col.push(ci.r,ci.g,ci.b);
    }
   });
   p.clear();const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
   scratch.push(g);return obj(p,g,porcelain);
  }
  function texture(size,draw){
   const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);
   const tx=new T.CanvasTexture(c);textures.push(tx);return tx;
  }
  const air=texture(96,(g,n)=>{const r=n/2,gl=g.createRadialGradient(r,r,0,r,r,r);gl.addColorStop(0,'#fff');gl.addColorStop(.25,'#ffffff80');gl.addColorStop(.7,'#ffffff16');gl.addColorStop(1,'#fff0');g.fillStyle=gl;g.fillRect(0,0,n,n)});
  function light(p,x,y,z,w,h,c,opacity=.75,shade=false){
   const material=new T.MeshBasicMaterial({map:air,color:c,transparent:true,depthWrite:false,opacity,blending:shade?T.NormalBlending:T.AdditiveBlending});
   scratch.push(material);return obj(p,plane,material,x,y,z,w,h,1);
  }
  const skyTexture=texture(512,(g,n)=>{
   const colors=loom?['#35162f','#673039','#9c5634','#472039','#210f25']:['#091738','#423982','#fc9066','#2c3971','#0c1939'];
   const gradient=g.createLinearGradient(0,0,0,n);
   [0,.215,.349,.56,1].forEach((s,i)=>gradient.addColorStop(s,colors[i]));g.fillStyle=gradient;g.fillRect(0,0,n,n);
   for(let i=0;i<17000;i++){g.fillStyle=random()>.5?'#ffa67312':'#140b2317';g.fillRect(random()*n,random()*n,loom?1:3,1)}
   if(loom)for(let j=-1;j<21;j++)for(let i=-1;i<21;i++){
    g.save();g.translate(i*28+14*(j%2),j*28);g.rotate(PI/4);
    g.strokeStyle='#ffcd7644';g.strokeRect(-8,-8,16,16);g.fillStyle='#ffb67245';g.fillRect(-3,-3,6,6);g.restore();
   }
  });
  scene.background=skyTexture;
  const honey=0xffbb4d,gold=0xe39a33,cream=0xffe8a7,bronze=0x72321b,wood=0x773222,dark=0x25152d,indigo=0x192655;
  const wisps=[],lights=[],embers=[];
  function landscape(){
   seed=75;
   const back=group(world,0,0,-680),unit=min(W,H);
   if(!loom){
    const moon=group(back,W*.29,H*.266,-112);orb(moon,0xfff3c2,0,0,0,unit*.058,unit*.058,5);
    light(world,W*.29,H*.266,-766,unit*.49,unit*.49,0xffd897,.8);
    // Split ridges into lit and shaded stone faces. Separate bands sit at different depths.
    for(let layer=0;layer<3;layer++){
     const positions=[],tints=[],tri=(u,v,w,c)=>{
      positions.push(...u,...v,...w);for(let j=0;j<3;j++)tints.push(c.r,c.g,c.b);
     };
     const levels=8,count=74,band=[],top= [0xc06b75,0x84425a,0x48294a][layer],
       side= [0x704676,0x472f5a,0x171933][layer],ridge= [0xfbb387,0xfd8658,0x9a5560][layer];
     for(let i=0;i<=count;i++){
      const x=i/count-.5,a=x*1.13,
       amp=layer===1?.205:.068,
       peak=(layer===1?-.137:.28+layer*.2),
       silhouette=.115-.082*layer+amp*max(0,1-abs(a-peak)*4.55)+.023*cos(i*.35+layer)+.018*sin(i*.73+layer*4)+(random()-.5)*.034;
      const row=[];
      for(let j=0;j<=levels;j++){
       const u=j/levels,xv=(a+u*.16*(a-peak)+.009*sin(i*.5+j*.8)+(j>0?random()*.008:0))*W,
         yv=(silhouette*(1-u)-.59*u+(j===0?0:random()*.032))*H,
         zv=sin(i*.83+u*3)*10+random()*8+120*u-651+layer*172;
       row.push([xv,yv,zv]);
      }
      band.push(row);
     }
     for(let i=0;i<count;i++)for(let j=0;j<levels;j++){
      const a=band[i][j],b=band[i+1][j],c=band[i][j+1],d=band[i+1][j+1],
       k=.55+(b[2]-a[2])*.05+(a[1]-b[1])/max(1,W)*5;
      const base=new T.Color(side).lerp(new T.Color(top),clamp(k)).lerp(new T.Color(ridge),j===0&&k>.5?.55:.03)
       .lerp(new T.Color(0x1b1b41),j*.085);
      tri(a,b,c,base);tri(d,b,c,base.clone().multiplyScalar(.87+random()*.21));
     }
     const shape=new T.BufferGeometry();scratch.push(shape);
     shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));shape.setAttribute('color',new T.Float32BufferAttribute(tints,3));
     const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});scratch.push(m);obj(world,shape,m);
    }
    for(let j=0;j<3;j++){
     const cloud=group(back,(j*.42-.46)*W,H*(.232+.078*random()),-85);
     for(let k=0;k<6;k++)orb(cloud,0xffb18b,k*W*.031,random()*H*.013,0,W*(.046+.021*random()),H*(.003+random()*.009),6)
    }
    light(world,-W*.13,H*.222,-489,unit*.75,unit*.32,0xff8417,.74);
    light(world,W*.23,H*.087,-482,unit*1.14,unit*.12,0xdb864e,.35);
    // A distant seam of storm light, never a full-screen flash.
    const lightning=new T.BufferGeometry().setFromPoints([[.052,.4],[.021,.354],[.048,.37],[-.042,.295],[-.014,.298],[-.109,.239]]
      .map(([x,y])=>new T.Vector3(W*x,H*y,-586)));
    const lm=new T.LineBasicMaterial({color:0xfff3ab,transparent:true,opacity:.84});scratch.push(lightning,lm);
    world.add(new T.Line(lightning,lm));
    for(let i=0;i<10;i++){
     const h=group(back,(i/9-.5)*W,-H*(.24+random()*.19),542);
     const u=unit*(.001+random()*.0015);h.scale.setScalar(u);h.rotation.y=-.35;
     obj(h,tent,i%3?0xc5562b:0xe09938,0,0,0,1,1,1.8);obj(h,tent,0xffdc80,0,-6,30,.46,.52,.2);
    }
   }else{
    for(let side of [-1,1])for(let i=0;i<6;i++){
     const x=side*W*(.39+i*.026),g=group(back,x,0,0);
     rod(g,[0x62243a,0xb13d48,0x872636,0x56122d][i%4],0,0,i*26,W*.023,H*1.22);
     g.rotation.z=side*(.13+i*.016);
     rod(g,honey,0,H*.16,i*26,W*.024,H*.008);
     rod(g,gold,0,H*.14,i*26,W*.024,H*.027);
    }
   }
   for(let side of [-1,1]){
    const x=W*.454*side,y=H*(loom?.289:.185);const p=group(back,x,y,374),u=unit*.0019;p.scale.setScalar(u);
    rod(p,gold,0,160,0,1.55,300);rod(p,bronze,0,-1,0,19,28);rod(p,honey,0,0,0,18,25);
    obj(p,spire,gold,0,27,0,25,31,25);
    rod(p,gold,0,-16,0,23,5);obj(p,gem,honey,0,-27,0,8,12,8);
    for(let i=0;i<6;i++)rod(p,bronze,19*cos(i*TAU/6),1,19*sin(i*TAU/6),1.6,33);
    lights.push(light(world,x,y,-270,unit*.34,unit*.34,0xffad43,.87));
   }
   bake(back);
   for(let i=0;i<29;i++){
    const q=obj(fx,star,mat(i%3?0xffce78:0xfff8d8,true),0,0,128);q.visible=false;embers.push(q)
   }
   for(let i=0;i<38;i++){
    const q=obj(world,star,mat(i%4?0xffe2a6:0xffffff,true),random()*W-W/2,random()*H-H/2,-151);
    q.userData={base:q.position.x,r:.67+random()*2,sp:4+random()*8};wisps.push(q);
   }
  }
  function motif(p,id){
   const blue=0x1067ad,white=0xfff8da,red=0xe4452d;
   if(id===0){
    obj(p,tent,red,0,0,-10,1,1,1.3);obj(p,tent,0x501933,0,-6,11,.46,.56,.12);rod(p,gold,0,20,-4,1.8,14);
    for(const x of [-1,1])box(p,cream,x*13,2,13,2.8,41,1).rotation.z=x*.58;
   }else if(id===1){obj(p,bolt,0xa74c05,1,-1,0);obj(p,bolt,0xffc41d,-1,1,3);obj(p,star,white,15,17,9,5,5,5)}
   else if(id===2){
    for(const [x,y,z,r] of [[-14,0,2,10],[2,6,0,15],[16,1,6,10],[1,-2,7,11]])orb(p,0xb7e1fa,x,y,z,r,r,r);
    for(const i of [-1,0,1])obj(p,gem,blue,i*11,-18,6,3,6,4)
   }else if(id===3){
    p.rotation.z=.45;obj(p,spire,honey,8,3,0,16,26,16).rotation.z=PI/2;
    let e=rod(p,bronze,22,3,0,16,2);e.rotation.z=PI/2;
    e=obj(p,ring,cream,23,3,0,16,16,16);e.rotation.y=PI/2;
    rod(p,gold,-15,3,0,4,24).rotation.z=PI/2;obj(p,ring,gold,-6,-7,0,9,9,18);
    rod(p,red,1,3,0,8,5).rotation.z=PI/2;
   }else if(id===4){obj(p,flame,red);obj(p,flame,0xffb123,1,-5,6,.6,.65,.7);obj(p,flame,white,0,-10,10,.29,.38,.5)}
   else if(id===5){obj(p,cloth,white);box(p,blue,0,-12,8,31,4,1);box(p,blue,0,3,8,4,26,1);obj(p,gem,honey,0,3,11,5,6,3)}
   else if(id===6){
    orb(p,honey,-2,0,-5,21,21,4);orb(p,indigo,2,1,-1,17,17,4);
    for(let x of [-8,0,8])obj(p,star,cream,x,x===0?5:-4,5,4.5,4.5,6)
   }else if(id===7){obj(p,heart,red,0,1,0,1.45,1.36,1);orb(p,0xffb191,-12,11,5,4,3,2)}
   else if(id===8){box(p,cream,0,-5,0,35,30,21);obj(p,tent,red,0,15,-10,1,.54,1.5);box(p,wood,-5,-11,11,10,19,4);box(p,blue,8,-3,11,8,8,4)}
   else{orb(p,blue,0,0,0,26,17,8);obj(p,gem,blue,-13,-13,0,6,12,6).rotation.z=-.5;for(let i of [-1,0,1])orb(p,white,i*10,1,9,3,3,2)}
  }
  const silk=[];
  function fabric(index){
   if(silk[index])return silk[index];
   const tx=texture(192,(g,n)=>{
    const base=['#0877b8','#db293b','#8b34a4','#f7d083','#382136','#ffbd49','#b42032'][index];
    g.fillStyle=base;g.fillRect(0,0,n,n);
    const grad=g.createLinearGradient(0,0,70,n);grad.addColorStop(0,'#fff9bc58');grad.addColorStop(.52,'#fff2c500');grad.addColorStop(1,'#19082a75');
    g.fillStyle=grad;g.fillRect(0,0,n,n);
    if(index===4){
     for(let i=4;i<192;i+=16){
      g.fillStyle='#ce865452';g.fillRect(i,0,6,n);g.fillStyle='#f4bf8364';g.fillRect(i+1,0,2,n);
     }
    }else{
     for(let i=0;i<n;i+=8)for(let j=0;j<n;j+=8){
      const horizontal=(i+j)%16===0;
      g.fillStyle='#23142532';g.fillRect(i,j,8,8);g.fillStyle='#fff4cd44';
      g.fillRect(i+.5,j+.5,horizontal?8:5,horizontal?5:8);
      g.fillStyle='#fffbd155';g.fillRect(i,j+1,horizontal?7:1,horizontal?1:7);
     }
    }
    g.strokeStyle=index===5?'#ffffcd':'#ffe4b5af';g.lineWidth=index===5?12:2;g.setLineDash(index===5?[]:[5,4]);
    g.strokeRect(9,9,174,174);
    g.setLineDash([]);
    g.textAlign='center';g.textBaseline='middle';g.shadowColor='#2b0e2999';g.shadowBlur=6;g.shadowOffsetY=4;
    g.fillStyle=[3,5].includes(index)?'#4c2431':index===4?'#fff1c590':'#fffcdc';g.font='900 96px Arial,sans-serif';
    g.fillText([...marks,'·','?','×'][index],96,99);
   });
   const material=new T.MeshPhongMaterial({map:tx,shininess:18,specular:0x282223});
   materials.set('silk'+index,material);silk[index]=material;return material;
  }
  function bounds(b){
   const a=b.getBoundingClientRect(),x=a.left-rootBox.left+a.width*.5-W*.5,y=H*.5-a.top+rootBox.top-a.height*.5;
   return {x,y,w:a.width,h:a.height};
  }
  let rootBox,tiles=[],threads=[],spools=[],carriage,shuttle,wires,pointer=null,barrier,track=-1,fringe,beater;
  function makeTablets(){
   const r=bounds($('.ecTiles')),shelf=group(board,r.x,r.y,-54);
   obj(shelf,slab,0x432b30,0,0,0,(r.w+20)/96,(r.h+15)/96,1);
   obj(shelf,slab,0xae7330,0,0,6,(r.w+17)/96,(r.h+12)/96,1);
   obj(shelf,slab,0x20213d,0,0,11,(r.w+10)/96,(r.h+7)/96,1);
   bake(shelf);
   tiles=[...$('.ecTiles').children].map((btn,i)=>{
    const {x,y,w,h}=bounds(btn),unit=min(w,h)/100,p=group(board,x,y),card=group(p),cap=group(card),rear=group(card);
    p.scale.set(w/100,h/100,unit);rear.rotation.y=PI;
    const tint=[0x5b3351,0x27426f,0x185269,0x68315b,0x783732,0x1f5260,0x372e63,0x753553,0x674037,0x224667][s.board[i]];
    obj(cap,slab,0x562c19,0,0,-6,.994,.994,1.7);
    obj(cap,slab,honey,0,0,1,.992,.994,.65);
    obj(cap,slab,tint,0,0,4,.931,.935,.42);
    obj(cap,slab,0xb77025,0,9,6,.846,.686,.43);
    obj(cap,slab,0xffdf99,0,9,7,.79,.634,.56);
    obj(cap,slab,0xffebb8,0,9,9,.723,.586,.28);
    for(let x of [-1,1])for(let y of [-1,1]){
     obj(cap,gem,cream,x*40,y*38,8,4,4,3);obj(cap,gem,honey,x*40,y*38,9,2,2,2);
    }
    for(let x of [-1,1])box(cap,gold,x*34,-34,8,4,1,1);
    obj(rear,slab,gold,0,0,5,.98,.978,.52);
    obj(rear,slab,0x1c305d,0,0,7,.91,.91,.52);
    for(const a of [0,PI*.25])box(rear,gold,0,0,10,46,46,1).rotation.z=a;
    for(let k=0;k<8;k++){const a=k*PI/4;obj(rear,gem,cream,37*cos(a),37*sin(a),10,3,5,3).rotation.z=a+PI*.5}
    obj(rear,star,indigo,0,0,11,30,30,9);obj(rear,star,cream,0,0,12,24,24,9);obj(rear,gem,0x10bfc3,0,0,14,9,12,6);
    bake(card);
    const icon=group(card,0,9,17);
    icon.scale.set(unit*100/w,unit*100/h,1);motif(icon,s.board[i]);bake(icon);
    const glow=light(p,0,0,-22,185,185,0xffc236,1);
    const shadow=light(card,0,5,13,72,40,0x32182c,.65,true);
    const neon=group(card);obj(neon,slab,cream,0,0,-3,1.035,1.035,.24);
    for(const a of [-1,1]){
     for(const b of [-1,1])obj(neon,star,cream,a*42,b*40,13,6,6,14);
    }
    bake(neon);
    const done=group(card,34,30,18);orb(done,0x08776b,0,0,0,11,11,3);
    box(done,cream,-4,-1,4,3,7,2).rotation.z=.7;box(done,cream,2,1,4,3,13,2).rotation.z=-.64;
    bake(done);
    btn.style.setProperty('transition','none');
    return {x,y,w,h,p,card,icon,glow,shadow,neon,done,btn,a:btn.classList.contains('ecBack')?PI:0,lift:0};
   });
  }
  function showTablets(dt){
   for(let i=0;i<tiles.length;i++){
    const a=tiles[i],cl=a.btn.classList,down=cl.contains('ecBack'),bad=cl.contains('ecWrong'),
     success=cl.contains('ecDone'),bright=cl.contains('ecLit')||success||bad,active=cl.contains('ecLit');
    const to=down?PI:0;
    a.a+=clamp(to-a.a,-dt*12,dt*12);
    a.lift+=((active?1:0)-a.lift)*(1-exp(-dt*15));if(reduced){a.a=to;a.lift=+active}
    const angle=a.a,up=a.lift,turn=sin(angle),pulse=reduced?0:sin(t*6);
    a.p.position.y=a.y+up*min(a.h*.04,5);
    a.p.position.x=a.x+(bad&&!reduced?sin(t*46)*3:0);
    a.p.position.z=up*23+turn*a.w*.54;
    a.card.rotation.x=-.15+.09*up;
    a.card.rotation.y=angle;
    a.card.rotation.z=!reduced&&active?.026*sin(t*5):0;
    a.card.scale.setScalar(.93+.043*up-.105*turn);
    a.icon.rotation.y=playing?.18*sin(t*1.45+i)+up*.15:0;
    a.icon.rotation.x=-.1+.06*cos(playing+i);
    a.icon.position.z=17+up*8;
    a.icon.position.y=9+(reduced?0:up*(1.5+pulse*1.4));
    a.icon.scale.x=min(a.w,a.h)/a.w*(1+up*.07);
    a.icon.scale.y=min(a.w,a.h)/a.h*(1+up*.07);
    a.shadow.visible=angle<1.3;
    a.neon.visible=active||bad;
    a.done.visible=success;
    a.glow.visible=bright;
    a.glow.material.color.set(bad?0xef2513:success?0x1addb9:0xffc42d);
    a.glow.material.opacity=success?.77:1.5+.3*pulse;
    const caption=a.btn.lastElementChild;
    if(caption?.tagName==='SPAN'){
     const opacity=angle>.9?'0':'1',size=min(19,max(10,min(a.w*.168,a.h*.134)))+'px';
     if(caption.style.opacity!==opacity)caption.style.opacity=opacity;
     if(caption.style.fontSize!==size)caption.style.fontSize=size;
    }
   }
  }
  function makeLoom(){
   const r=bounds($('.ecWork')),u=clamp(min(r.w,r.h)*.044,7,15),frame=group(board,r.x,r.y,-20);
   box(frame,dark,0,0,-11,r.w+14,r.h+7,19);
   for(let i=3;i<r.w;i+=6)rod(frame,0x9b6331,i-r.w/2,0,3,.77,r.h+12);
   for(let side of [-1,1]){
    const x=side*(r.w/2+u*.55),y=side*(r.h/2+u*.7);
    rod(frame,bronze,x,0,11,u*.52,r.h+u*2);
    rod(frame,gold,x,0,12,u*.34,r.h+u*2);
    rod(frame,wood,x,0,14,u*.23,r.h+u*2);
    rod(frame,wood,0,y,14,u*.75,r.w+u*2.5).rotation.z=PI/2;
    rod(frame,gold,0,y,17,u*.54,r.w+u*2.7).rotation.z=PI/2;
    rod(frame,0x8b3919,0,y,19,u*.42,r.w+u*2.14).rotation.z=PI/2;
    for(let j=0;j<14;j++)rod(frame,0xeeb36b,(j-6.5)*r.w/14,y,15,u*.78,2).rotation.z=PI/2;
    for(let sign of [-1,1]){
     const j=sign*(r.w/2+u*.43);
     rod(frame,honey,j,y,15,u*.93,u*.93).rotation.z=PI/2;
     obj(frame,gem,0x28c3b5,j,y,24,u*.53,u*.74,u*.45);
    }
   }
   bake(frame);
   fringe=group(board,r.x,r.y-r.h*.5,19);
   for(let i=0;i<33;i++){
    const a=(i/32-.5)*r.w*.96,h=u*(.87+.22*cos(i*PI/4));
    rod(fringe,i%2?cream:gold,a,-h*.5,0,u*.083,h);
    obj(fringe,gem,cream,a,-h,0,u*.15,u*.26,u*.15);
   }
   bake(fringe);
   beater=group(board,r.x,r.y,41);
   rod(beater,wood,0,0,0,u*.38,r.w+u).rotation.z=PI/2;
   rod(beater,honey,0,0,2,u*.24,r.w+u).rotation.z=PI/2;
   for(let i=0;i<2;i++){
    const x=(i-.5)*r.w;
    rod(beater,gold,x,0,0,u*.64,u*1.34).rotation.z=PI/2;
    obj(beater,gem,0x30daac,x,0,u*.56,u*.46,u*.49,u*.33);
   }
   bake(beater);
   // One subdivided patch per swatch, rolled into place from alternate directions.
   const swatch=new T.PlaneGeometry(1,1,12,12);scratch.push(swatch);
   const pos=swatch.attributes.position;
   for(let j=0;j<pos.count;j++)pos.setZ(j,.059*cos(pos.getX(j)*PI)*cos(pos.getY(j)*PI)+.004*sin(pos.getY(j)*PI*10));
   swatch.computeVertexNormals();
   threads=[...$('.ecWork').children].map((b,i)=>{
    const {x,y,w,h}=bounds(b),shade=obj(board,plane,fabric(4),x,y,-3,w*.98,h*.98,1);
    const sample=obj(board,swatch,fabric(s.pattern[i]),x,y,0,w*.99,h*.99,w);
    return {x,y,w,h,shade,sample,filled:s.filled[i],progress:1};
   });
   spools=[...$('.ecPalette').children].map((b,i)=>{
    const {x,y,w,h}=bounds(b);const flat=group(board,x,y,-37),p=group(board,x,y+8,0);
    const scale=min(w*.0086,(h-21)*.0089);
    obj(flat,slab,0xaa653b,0,0,-12,w*.00996,h*.0102,.8);
    obj(flat,slab,0x361d35,0,0,-8,w*.0095,h*.0097,.8);bake(flat);
    const yarn=group(p),c=colors[i];
    rod(yarn,c,0,0,0,31,64);
    for(let y=-30;y<=30;y+=4){
     const ring=rod(yarn,y%3===0?c:new T.Color(c).multiplyScalar(.77).getHex(),0,y,0,32+sin(y)*.42,2.7);
     ring.rotation.z=.044*cos(y*.1);
    }
    for(let side of [-1,1]){
     rod(yarn,0x4d241c,0,side*33,0,37,7);
     rod(yarn,gold,0,side*36,0,39,4);
     rod(yarn,cream,0,side*39,0,35,2.3);
     rod(yarn,wood,0,side*42,0,21,5);
     rod(yarn,bronze,0,side*45,0,12,1);
    }
    bake(yarn);
    const seal=group(p,0,0,33);orb(seal,cream,0,0,0,17,17,3);orb(seal,0x422033,0,0,2,14,14,3);
    if(i===0)obj(seal,ring,cream,0,0,6,8,8,15);
    if(i===1)obj(seal,tent,cream,0,0,5,.39,.4,.1);
    if(i===2)obj(seal,gem,cream,0,0,5,9,10,4);
    if(i===3)for(const a of [0,PI/2])box(seal,cream,0,0,6,5,18,1).rotation.z=a;
    bake(seal);
    const rim=group(board,x,y,-43);obj(rim,slab,cream,0,0,-5,w*.0106,h*.0107,.5);
    const glow=light(board,x,y,-29,w*1.5,h*1.7,c,1);
    return {p,x,y,w,h,yarn,scale,rim,glow};
   });
   carriage=group(board,0,0,90);shuttle=group(carriage);
   obj(shuttle,gem,gold,0,0,0,29,9,8);orb(shuttle,wood,0,0,7,15,6,5);orb(shuttle,cream,0,0,10,9,4,3);bake(shuttle);
   carriage.visible=false;
   const g=new T.BufferGeometry().setFromPoints(range(25).map(()=>new T.Vector3()));
   scratch.push(g);
   const m=new T.LineBasicMaterial({color:cream,linewidth:2});scratch.push(m);wires=new T.Line(g,m);wires.frustumCulled=false;board.add(wires);
   for(const i of [0,1,2,3,4,5,6])fabric(i);
   barrier=r;track=-1;
  }
  function showLoom(dt){
   const pulse=reduced?0:sin(t*6);
   const waving=s.phase==='won'&&!reduced;
   const lift=waving?sin(clamp(1-s.delay/1.45)*PI):0;
   fringe.visible=waving;
   fringe.position.y=barrier.y-barrier.h*.5+lift*min(barrier.h*.083,17);
   beater.visible=waving;
   beater.position.y=barrier.y+barrier.h*(.5-clamp((1.45-s.delay)*2.24));
   for(let i=0;i<threads.length;i++){
    const a=threads[i],ok=s.filled[i],highlight=s.help===i,bad=s.bad===i;
    if(ok&&!a.filled){a.progress=reduced?1:0;track=i}
    a.filled=ok;
    a.shade.material=fabric(bad?6:highlight?5:4);
    a.shade.scale.set(a.w*.98,a.h*.98,1);
    a.shade.position.z=highlight?3+2*pulse:-3;
    a.sample.visible=ok;
    if(ok){
     a.progress=min(1,a.progress+dt*3.8);
     const dir=(Math.floor(i/(barrier.w/a.w+.001))%2)?-1:1;
     a.sample.scale.x=a.w*.99*a.progress;
     a.sample.position.x=a.x+dir*a.w*.5*(a.progress-1);
     const wave=playing*6+(a.x-barrier.x)/barrier.w*TAU+(a.y-barrier.y)*.007;
     a.sample.position.z=sin(a.progress*PI)*6+lift*(12+7*sin(wave));
     a.sample.position.y=a.y+lift*(min(barrier.h*.083,17)*(1-(a.y-barrier.y)/barrier.h-.5)+sin(wave)*1.1);
     a.sample.rotation.y=lift*cos(wave)*.163;
     a.sample.scale.y=a.h*(.99-lift*.058);
     if(track===i&&a.progress<1){
      carriage.position.set(a.x+dir*(a.progress-.5)*a.w,a.y,90);carriage.scale.setScalar(min(1,a.w/65));carriage.rotation.z=sin(a.progress*PI)*.13;
     }
    }
   }
   const moving=track>=0&&threads[track].progress<1;
   carriage.visible=moving;
   for(let i=0;i<spools.length;i++){
    const a=spools[i],on=s.picked===i;a.glow.visible=on;a.rim.visible=on;
    a.p.rotation.set(.29,on?.1*sin(playing*2):0,on?-.26:.18);a.p.scale.setScalar(a.scale*(on?1.04+.014*pulse:.92));
    a.yarn.rotation.y+=reduced?0:(on?(moving?dt*9:dt*.4):0);
    a.p.position.y=a.y+8+(on?pulse*1.2:0);
   }
   wires.visible=!!pointer||moving;
   if(wires.visible){
    const a=spools[s.picked],b=pointer||carriage.position,attr=wires.geometry.attributes.position;
    wires.material.color.set(colors[s.picked]).lerp(new T.Color(0xfff4d2),.53);
    for(let i=0;i<25;i++){const u=i/24;attr.setXYZ(i,a.x*(1-u)+b.x*u,a.y*(1-u)+b.y*u-sin(PI*u)*25,86)}
    attr.needsUpdate=true;
   }
  }
  function clear(){
   for(const p of [world,board,fx])p.clear();
   scratch.forEach(x=>x.dispose());scratch.length=0;lights.length=wisps.length=embers.length=0;
  }
  const target=loom?$('.ecWork'):$('.ecTiles');
  const observe=new ResizeObserver(()=>{rebuild=true});
  observe.observe(root);observe.observe(target);
  const bubble=document.createElement('div');
  bubble.style.cssText='position:absolute;pointer-events:none;background:linear-gradient(#fff7b1,#ffbd47);color:#431d19;font-weight:900;box-shadow:0 2px #ac5218,0 0 14px #ffba35;border:2px solid #fffddf;border-radius:50%;display:grid;place-items:center;transform:translate(-50%,-50%);z-index:2';
  bubble.hidden=true;root.append(bubble);
  function layout(){
   if(!root.clientWidth||!root.clientHeight)return;
   W=root.clientWidth;H=root.clientHeight;rootBox=root.getBoundingClientRect();
   camera.left=-W/2;camera.right=W/2;camera.top=H/2;camera.bottom=-H/2;camera.updateProjectionMatrix();
   renderer.setPixelRatio(min(window.devicePixelRatio||1,1.85,Math.sqrt(1460000/(W*H))));
   renderer.setSize(W,H,false);clear();
   landscape();
   if(loom)makeLoom();else makeTablets();
   last=target.firstElementChild;
   rebuild=false;pointer=null;wave=0;
  }
  function award(tag){
   if(!live)return;
   if(tag==='bad'){s.atRun=0;boost=0;label.hidden=true;return}
   if(tag!=='good'&&tag!=='win')return;
   const win=tag==='win';
   const run=s.atRun=1+(Number.isSafeInteger(s.atRun)?s.atRun:0);
   const clean=loom?(!s.errors&&!s.helps):(!s.strikes&&!s.replays);
   const bonus=(run%3===0?min(6,2+Math.floor(run/3)):0)+(win&&clean?4:0);
   if(bonus){
    api.add(bonus);
    label.textContent=(win&&clean?'빈틈없이 성공!':run+'연속 성공!')+'  +'+bonus+'점';
    label.hidden=false;boost=1.12;
    label.style.top=(loom?54:(H<320?78:24))+'%';
   }
   const at=loom?threads.find((a,i)=>!a.filled&&s.filled[i]):tiles[s.pairs?s.done.at(-1):s.show];
   const origin=at||{x:0,y:0};wave=.8;
   embers.forEach((q,i)=>{
    const a=TAU*i/embers.length,r=(win?.34:.15)*min(W,H)*(.45+random());
    q.visible=!reduced&&(win||i%2===0);q.userData={x:origin.x,y:origin.y,dx:cos(a)*r,dy:sin(a)*r,sz:(win?6:3)*(random()+.55)};
   });
  }
  const stop=new AbortController();
  const listen=(q,f)=>root.addEventListener(q,e=>{if(!root.closest('[inert]'))f(e)},{signal:stop.signal});
  listen('click',e=>{if(e.target.closest('.ecReplay,.ecGuide'))s.atRun=0});
  if(loom){
   // Pull a thread straight off the spindle. Taps, keyboard and the original swipe path remain available.
   const pick=(e)=>{const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ecWork [data-cell]');
    if(cell&&root.contains(cell)&&!s.filled[+cell.dataset.cell])cell.click()};
   listen('pointerdown',e=>{
    const b=e.target.closest('.ecSpool');if(!b||!e.isPrimary||e.button!==0||s.phase!=='work')return;
    if(+b.dataset.color!==s.picked)b.click();
    const a=spools[s.picked];
    if(!a)return;
    pointer={id:e.pointerId,x:a.x,y:a.y,startX:e.clientX,startY:e.clientY};
    b.setPointerCapture(e.pointerId);
   });
   listen('pointermove',e=>{
    if(pointer?.id!==e.pointerId)return;
    pointer.x=e.clientX-rootBox.left-W*.5;pointer.y=H*.5-e.clientY+rootBox.top;
    const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('.ecWork [data-cell]');
    if(cell&&root.contains(cell)&&s.pattern[+cell.dataset.cell]===s.picked&&!s.filled[+cell.dataset.cell])cell.click();
   });
   listen('pointerup',e=>{
    if(pointer?.id!==e.pointerId)return;
    if(abs(e.clientX-pointer.startX)+abs(e.clientY-pointer.startY)>6)pick(e);
    pointer=null;
   });
   for(const q of ['pointercancel','lostpointercapture'])listen(q,()=>{pointer=null});
  }
  function tick(dt){
   if(!live)return;
   t+=dt;playing=reduced?0:t;
   if(last!==target.firstElementChild||rebuild)layout();
   if(rebuild)return;
   draw+=dt;
   if(draw<.029&&t>0&&stamp)return;
   dt=draw;draw=0;stamp++;
   if(boost>0){boost-=dt;if(boost<=0)label.hidden=true}
   if(loom)showLoom(dt);
   else{
    showTablets(dt);
    const a=s.phase==='preview'&&!s.pairs?tiles[s.seq[s.flash]]:null;
    bubble.hidden=!a;
    if(a){
     const dim=clamp(min(a.w,a.h)*.227,19,39);
     if(bubble.textContent!==String(s.flash+1))bubble.textContent=s.flash+1;
     bubble.style.left=W*.5+a.x-a.w*.375+'px';bubble.style.top=H*.5-a.y-a.h*.377+'px';
     bubble.style.width=bubble.style.height=dim+'px';bubble.style.fontSize=Math.floor(dim*.64)+'px';
    }
   }
   if(wave>0){
    wave=max(0,wave-dt);const p=1-wave/.8;
    for(const q of embers){if(!q.visible)continue;
     const d=q.userData;
     q.position.set(d.x+p*d.dx,d.y+p*d.dy+sin(p*PI)*16,150);q.scale.setScalar((1-p)*d.sz);q.rotation.z=p*3;
    }
   }
   for(let i=0;i<wisps.length;i++){
    const q=wisps[i],d=q.userData;
    q.scale.setScalar(d.r*(1+.31*sin(d.sp*playing+i)));
    q.position.x=d.base+sin(playing*.52+i)*6;
    if(!reduced){q.position.y+=d.sp*dt;if(q.position.y>H*.5)q.position.y=-H*.5}
   }
   world.position.x=sin(playing*.56)*min(W*.01,7);
   for(let i=0;i<lights.length;i++)lights[i].material.opacity=.87+.11*sin(playing*4+i);
   sun.position.x=-3.9+sin(playing*.8)*1.14;
   renderer.render(scene,camera);
  }
  tick(0);
  return {award,tick,destroy(){
   live=false;stop.abort();observe.disconnect();clear();geom.forEach(g=>g.dispose());textures.forEach(g=>g.dispose());
   materials.forEach(m=>m.dispose());porcelain.dispose();scene.clear();style.remove();label.remove();bubble.remove();
  }};
 }
})();

