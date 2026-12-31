/* 고센의 흙손, 광야의 첫 이슬. 3·7번의 기존 저장 자료에는 좌표와 숫자만 남긴다. */
(() => {
 'use strict';
 const games=window.EX10, T=window.THREE;
 if(!games||!T)return;
 const {PI,sin,cos,min,max,abs,sqrt,floor,round}=Math,tau=2*PI,clamp=(x,a,b)=>max(a,min(x,b)),
  many=(n,f)=>Array.from({length:n},(_,i)=>f(i)),pick=n=>floor(Math.random()*n),deg=PI/180;
 const CSS=`
.ex-ten .hv{position:absolute;inset:0;overflow:hidden;isolation:isolate;touch-action:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;color:#fff6de;background:#f6ae65;container-type:size}
.hv>.rw-sky{position:absolute;left:-6%;width:112%;top:0;height:27%;background-size:100% 305%;background-position:50% 0%}
.hv canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}
.hv .hv-head,.hv .hv-sub,.hv .hv-msg,.hv button span,.hv .hv-step{display:flex;align-items:center;justify-content:center;gap:.45em;white-space:nowrap;position:absolute;line-height:1.12;pointer-events:none;box-shadow:0 2px 3px #26111859,inset 0 1px 0 #fff3;color:#ffefce;background:#291b23e8;border:1px solid #ffd58995;border-radius:18px;font:clamp(13px,min(4cqw,3.5cqh),21px)/1.12 var(--f-display),sans-serif;padding:.47em .83em;letter-spacing:0}
.hv .hv-head{top:2%;left:3%}.hv .hv-sub{top:2%;right:3%;background:#133937ec;border-color:#72e6d3;color:#eeffde}
.hv .hv-msg,.hv .hv-step{left:50%;top:16%;transform:translate(-50%,-50%);font-size:clamp(16px,min(5cqw,4.4cqh),24px);color:#fff7d5;background:linear-gradient(#227770,#083630);border:1px solid #ffdc76}
.hv .hv-msg{z-index:3;top:16%;color:#502514;background:linear-gradient(#fff9af,#ffb22d);border:2px solid #fff5cf;box-shadow:0 3px 0 #77320b,0 4px 14px #70351666}
.ex-ten .hv button{border:0;padding:0;margin:0;box-shadow:none;position:absolute;transform:translate(-50%,-50%);background:none;border-radius:30px;touch-action:none}
.ex-ten .hv button[disabled]{opacity:1;pointer-events:none}.hv button span{font-size:clamp(12px,min(3.6cqw,3.9cqh),19px);border-radius:13px;padding:.32em .58em;left:50%;transform:translate(-50%,-50%);top:92%;min-height:1.9em}
.hv button:not([disabled]) span{background:linear-gradient(#fff3b0,#ffbb44);border:1.5px solid #fff9de;color:#632d13;box-shadow:0 2px 0 #7b3016,0 3px 6px #48131977}
.hv button[data-ready] span{background:#123d39dc;border-color:#92dab3;color:#bcffce}
.hv button[data-form] span{font-size:clamp(14px,min(5cqw,5cqh),22px);top:50%;padding:.2em;min-width:1.7em;min-height:1.7em;border-radius:50%}
.hv button[data-form]:not([data-now]):not([disabled]) span{background:#56270fd1;color:#ffdcad;border:1px solid #df9d56;box-shadow:none}
.hv .hv-drop{position:absolute;left:50%;bottom:2%;transform:translateX(-50%);font:clamp(12px,min(3.5cqw,4cqh),19px)/1 var(--f-display),sans-serif;color:#fffbdb;pointer-events:none;text-shadow:0 2px 3px #39182c}
.hv .hv-pips{position:absolute;left:50%;top:10%;transform:translateX(-50%);display:flex;gap:4px;pointer-events:none}
.hv .hv-pips b{width:clamp(13px,4.3cqw,26px);height:8px;background:#1a283cad;border-radius:99px;border:1px solid #fff3ce}
.hv .hv-pips b.full{background:#ffcb48;box-shadow:0 0 9px #ffcc3d}
.hv7 .hv-msg{top:34%}.hv [hidden]{display:none!important}
@container (min-aspect-ratio: 11/10){.hv button[data-mat] span{top:77%}.hv .hv-step,.hv3 .hv-msg{top:11%}.hv .hv-pips{top:5%}.hv .hv-head,.hv .hv-sub{padding:.34em .6em}.hv .hv-drop{bottom:1%}}
`;
 function world(host,api,no,renderer){
  const bench=no===3,root=document.createElement('div');root.className='hv runway hv'+no;
  const sky=document.createElement('div'),style=document.createElement('style');
  style.textContent=CSS;sky.className='rw-sky';
  const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');
  root.append(style,sky,canvas);host.append(root);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,events=new AbortController();
  const on=(el,k,f)=>el.addEventListener(k,f,{signal:events.signal});
  function tag(cls,txt='',kind='div',parent=root){
   const b=document.createElement(kind);b.className=cls;b.textContent=txt;parent.appendChild(b);return b
  }
  const head=tag('hv-head'),sub=tag('hv-sub'),msg=tag('hv-msg');
  msg.hidden=true;msg.setAttribute('role','status');
  let notice=0;
  function toast(str,d=1.1){msg.textContent=str;notice=d;msg.hidden=false}
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(bench?36:43,1,.05,140);
  const beta=deg*(bench?45:26),dist=bench?17:11,f=Math.tan(cam.fov*deg/2);
  cam.position.set(0,dist*sin(beta),dist*cos(beta));cam.lookAt(0,0,0);
  const sun=new T.DirectionalLight(0xffe5bf,.714),skyLight=new T.HemisphereLight(0xfff4e7,0xe79878,.47),rim=new T.DirectionalLight(0xffc472,.37);
  sun.position.set(-4,8,3);rim.position.set(4,3,-6);scene.add(sun,skyLight,rim);
  scene.fog=new T.FogExp2(0xffd794,bench?.012:.016);
  let seed=bench?19111:90211;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const cache=new Map(),geos=new Set(),mats=new Set(),maps=new Set();
  const keep=g=>(geos.add(g),g),own=m=>(mats.add(m),m);
  const mat=c=>{if(c?.isMaterial)return c;if(!cache.has(c))cache.set(c,own(new T.MeshLambertMaterial({color:c,side:T.DoubleSide})));return cache.get(c)};
  const glint=c=>own(new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));
  const group=(p=scene,x=0,y=0,z=0)=>{const o=new T.Group();o.position.set(x,y,z);p.add(o);return o};
  const boxG=keep(new T.BoxGeometry()),ballG=keep(new T.SphereGeometry(1,14,9)),rockG=keep(new T.DodecahedronGeometry(1)),planeG=keep(new T.PlaneGeometry(1,1));
  const mesh=(p,g,c,x=0,y=0,z=0,a=1,b=1,d=1)=>{const o=new T.Mesh(g,mat(c));o.scale.set(a,b,d);o.position.set(x,y,z);p.add(o);return o};
  const box=(p,c,x,y,z,a,b,d)=>mesh(p,boxG,c,x,y,z,a,b,d);
  const ball=(p,c,x,y,z,a,b=a,d=a)=>mesh(p,ballG,c,x,y,z,a,b,d);
  const rock=(p,c,x,y,z,a,b=a,d=a)=>mesh(p,rockG,c,x,y,z,a,b,d);
  const geometry=(key,get)=>{if(!cache.has(key))cache.set(key,keep(get()));return cache.get(key)};
  const tube=(p,c,x,y,z,top,base,h,n=20)=>mesh(p,geometry([top,base,n].join(),()=>new T.CylinderGeometry(top,base,1,n)),c,x,y,z,1,h,1);
  const hoop=(p,c,x,y,z,r,b=.025)=>{let m=mesh(p,geometry('R'+r+','+b,()=>new T.TorusGeometry(r,b,6,36)),c,x,y,z);m.rotation.x=PI/2;return m};
  // Bake small sculpted pieces once. Avoid hundreds of draw calls for reeds, fronds and wicker strands.
  function freeze(p){
   const model=new T.BufferGeometry(),pos=[],norm=[],color=[],v=new T.Vector3(),n=new T.Matrix3();
   p.updateWorldMatrix(true,true);
   const undo=p.matrixWorld.clone().invert(),mx=new T.Matrix4(),remove=[];
   p.traverse(o=>{
    if(!o.isMesh||!o.material.isMeshLambertMaterial||o.material.map||o.material.vertexColors)return;
    const g=o.geometry,a=g.attributes.position,b=g.attributes.normal,c=o.material.color;
    mx.multiplyMatrices(undo,o.matrixWorld);n.getNormalMatrix(mx);
    for(let j=0,count=g.index?g.index.count:a.count;j<count;j++){
     const i=g.index?g.index.getX(j):j;
     v.fromBufferAttribute(a,i).applyMatrix4(mx);pos.push(v.x,v.y,v.z);
     v.fromBufferAttribute(b,i).applyNormalMatrix(n);norm.push(v.x,v.y,v.z);
     color.push(c.r,c.g,c.b);
    }
    remove.push(o);
   });
   if(!pos.length)return;
   for(const o of remove)o.parent.remove(o);
   for(const [k,a] of [['position',pos],['normal',norm],['color',color]])model.setAttribute(k,new T.Float32BufferAttribute(a,3));
   mesh(p,keep(model),own(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  }
  function texture(draw,size=256){
   const a=document.createElement('canvas');a.width=a.height=size;draw(a.getContext('2d'),size);
   const map=new T.CanvasTexture(a);maps.add(map);return map
  }
  const soft=texture((g,w)=>{const l=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);l.addColorStop(0,'white');l.addColorStop(.56,'#ffffff93');l.addColorStop(1,'#fff0');g.fillStyle=l;g.fillRect(0,0,w,w)},64);
  const shade=own(new T.MeshBasicMaterial({color:0x481622,map:soft,transparent:true,opacity:.58,depthWrite:false}));
  function shadow(p,x,y,z,w,h){const o=mesh(p,planeG,shade,x,y,z,w,h,1);o.rotation.x=-PI/2;return o}
  const glowMaterial=own(new T.SpriteMaterial({map:soft,color:0xffd566,transparent:true,blending:T.AdditiveBlending,opacity:.7,depthWrite:false}));
  const glow=(p,x,y,z,w)=>{let g=new T.Sprite(glowMaterial);g.position.set(x,y,z);g.scale.setScalar(w);p.add(g);return g};
  function surface(type){
   const wood=type==='wood',carpet=type==='rug';
   const map=texture((g,w)=>{
    g.fillStyle=wood?'#9e5833':carpet?'#a43822':'#e4a256';g.fillRect(0,0,w,w);
    const num=wood?660:7200;
    for(let i=0;i<num;i++){
     const x=rnd()*w,y=rnd()*w;
     g.fillStyle=g.strokeStyle=rnd()<.5?'#67382530':'#fff6bd29';
     if(wood){
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+50,y+rnd()*8-3,x+100+rnd()*100,y+2);g.lineWidth=.3+rnd()*1.3;g.stroke();
     }else g.fillRect(x,y,1+rnd()*2,rnd()*1.9);
    }
    if(!wood&&!carpet)for(let j=0;j<34;j++){
     g.strokeStyle=j%2?'#ffd67f44':'#86472023';g.lineWidth=rnd()*1.4+1.2;
     const y=rnd()*256,x=112*rnd();
     g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+30,y+12,x+84,y-15,x+139,y);g.stroke()
    }
    if(wood)for(let y=0;y<w;y+=64){
     g.fillStyle='#4d2317';g.fillRect(0,y,w,3);g.fillStyle='#ffc576';g.fillRect(0,y+3,w,1.5)
    }
    if(carpet)for(let i=0;i<5;i++){g.fillStyle=['#f3b558','#104c4f','#fff2ae','#115a58','#5a1916'][i];for(let j=0;j<4;j++){
     g.save();g.translate(32+64*j,128);g.rotate(PI/4);let d=38-6*i;g.fillRect(-d/2,-d/2,d,d);g.restore()
    }g.fillRect(0,6+i*6,w,6);g.fillRect(0,w-12-i*6,w,6)}
   });
   map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(wood?4:carpet?2:4,wood?2.1:carpet?1:5);
   return own(new T.MeshLambertMaterial({map}))
  }
  let w,h,wide,particleId=0;
  // Resolve a normalised tap point to the horizontal plane, including perspective.
  function point(u,v,y=0){
   const t=(v*2-1)*f,d=(cam.position.y-y)/(sin(beta)+t*cos(beta));
   return new T.Vector3((u*2-1)*f*cam.aspect*d,y,cam.position.z-d*(cos(beta)-t*sin(beta)));
  }
  const span=(v=.5)=>point(1,v).x*2;
  const spark=glint(0xffe884),light=glint(0xfffbea);
  const dots=many(28,j=>{const m=mesh(scene,rockG,j%3?spark:light);m.visible=false;return m});
  function spray(x,y,z,n=12,scale=1){
   if(reduce)return;
   for(let i=0;i<n;i++){
    const m=dots[(particleId++)%dots.length],a=i*tau/n,r=(.5+rnd()*2.6)*scale;
    m.position.set(x,y,z);m.visible=true;m.scale.setScalar(.01);
    m.userData={vx:cos(a)*r,vz:sin(a)*r,vy:(1+rnd()*3)*scale,size:scale*(.045+rnd()*.085),age:0}
   }
  }
  const scenery=group(),decor=group();
  let palette=0;
  function resize(){
   if(!root.clientWidth||!root.clientHeight)return;
   w=root.clientWidth;h=root.clientHeight;wide=w/h>=1.1;
   cam.aspect=w/h;cam.updateProjectionMatrix();
   renderer.setPixelRatio(min(1.65,devicePixelRatio||1,sqrt(1180000/(w*h))));renderer.setSize(w,h,false);
  }
  resize();

  // Layered cliffs, painted shelters, dates and pennants at the far end of the field.
  const ground=mesh(scene,planeG,surface(bench?'wood':'sand'));ground.rotation.x=-PI/2;
  if(!bench)ground.material.color.setHex(0xdfba8e);
  const band=mesh(scene,planeG,surface('rug'));band.rotation.x=-PI/2;
  const horizon=bench?.262:.229;
  const back=group(scenery);
  function palm(x,z,scale,lean){
   const base=group(back,x,0,z);base.scale.setScalar(scale);
   for(let j=0;j<10;j++){
    const d=j/10;
    tube(base,j%2?0x834025:0x74301c,lean*d*d,d+.04,0,.033+.04*(1-d),.045+.04*(1-d),.136,7).rotation.z=-lean*d*2;
   }
   const leaves=group(base,lean,1,0);
   for(let i=0;i<12;i++){
    const a=i*2.4,blade=group(leaves);
    blade.rotation.y=a;blade.rotation.z=.49-(i%4)*.223;
    const shade=[0x1c5428,0x507c26,0x356828,0x7d9c2d][i%4];
    for(let j=0;j<10;j++){
     const t=j/10,y=.21*t-.54*t*t,x=.63*t;
     const stem=box(blade,0x929339,x,y,0,.103,.009,.012);
     stem.rotation.z=.32-1.44*t;
     for(const side of [-1,1]){
      const k=.112*sin(PI*(j+1)/11);
      const l=box(blade,shade,x+.011,y-.011,side*k*.32,.051,.008,k);
      l.rotation.order='ZXY';l.rotation.z=stem.rotation.z;l.rotation.x=side*.36;l.rotation.y=side*.51;
     }
    }
   }
   for(let j=0;j<6;j++)rock(base,0xbc6028,lean+sin(j)*.054,.919-rnd()*.06,cos(j)*.06,.032,.058,.036);
  }
  function camp(x,z,size){
   const h=group(back,x,0,z);h.scale.setScalar(size);h.rotation.y=(rnd()<.5?-1:1)*(.34+rnd()*.39);
   const c=[0x176771,0xa53624,0xdd7023,0x99503d][pick(4)];
   if(bench){
    box(h,0xce7636,0,.39,0,.98,.8,.79);box(h,0xdd964d,0,.81,0,1.06,.12,.86);
    box(h,0x431d22,.03,.22,.4,.2,.46,.02);
    for(let i=0;i<4;i++)box(h,0x984724,.3-i*.2,.65,.4,.1,.12,.02);
    for(let j=0;j<3;j++)box(h,c,j*.25-.24,.53,.55,.24,.035,.35).rotation.x=.33;
   }else{
    for(let j=0;j<7;j++)for(const sign of [-1,1]){
     box(h,j===0||j===6||j===3?0xffd397:c,sign*.32,.43,j*.158-.5,1.07,.036,.162).rotation.z=-sign*.9;
    }
    for(let j=0;j<9;j++)box(h,0x532028,0,.043+j*.088,-.39,1.26-j*.138,.092,.07);
    box(h,0x4c241c,0,.43,.4,.041,.86,.042);
    for(let k=0;k<4;k++)box(h,k%2?0xffdb96:c,0,.49+k*.067,.4,.058,.071,.052);
    for(const side of [-1,1])box(h,0xfae6b4,side*.477,.43,.44,.019,1.26,.017).rotation.z=side*.88;
   }
   box(h,0x68331a,0,1.02,0,.025,.5,.025);box(h,c,.15,1.18,0,.31,.142,.01);
  }
  for(let j=0;j<82;j++){
   const x=rnd()*27-13.5,h=.22+rnd()*.95+abs(sin(x*1.2))*.46;
   const r=.59+rnd()*.61,d=-1.4-rnd();
   const mountain=group(back,x*.73,-.26,d);mountain.rotation.z=rnd()*.5-.25;
   for(let k=0;k<5;k++){
    const rr=r*(1-.11*k);
    const b=rock(mountain,[0xac6241,0xc07048,0xd77a40,0xc57744,0xdf9357][k],0,h*(.056+k*.207),0,rr,h*(k===4?.17:.24),rr*.83);b.rotation.y=rnd()*.38
   }
  }
  for(let j=-13;j<=13;j++)camp(j*.61+rnd()*.12,.15-rnd()*.43,.35+rnd()*.34);
  for(const x of [-6,-4,-2.73,-1.65,-1.34,-.82,.74,1.36,1.91,2.63,3.2,4.44,6.2])palm(x,.15,.74+rnd()*.71,x<0?.22:-.19);
  freeze(back);
  // Tiny chimney smoke and pollen traverse the shade. These never enter saved state.
  const flecks=many(42,i=>{const m=mesh(decor,rockG,i%2?spark:light);m.scale.setScalar(.015+rnd()*.021);return m});
  const track=group(),sides=group(track);
  for(const sign of [-1,1])for(let i=0;i<45;i++){
   const x=sign*((bench?.96:.93)+rnd()*.12),z=.015+i*.0182;
   if(bench){
    box(sides,0xc7984a,x,.001,z,.027,.01,.014).rotation.y=PI/4;
   }else{
    const k=1-.55*min(z,1);
    rock(sides,[0xbf7b3e,0xd38b48,0x9f532d][i%3],x,.009,z,.032*k,.02+rnd()*.044,.023*k);
    for(let j=-2;j<=2;j++){
     const t=box(sides,j?0x778e25:0x345922,x+.009*j,.036,z,.014,.06+rnd()*.1,.006);
     t.rotation.z=-j*.47;t.rotation.x=rnd()*.7
    }
    if(i%2===0){
     for(let k=0;k<5;k++)rock(sides,i%3?0xffc629:0xffedbc,x+sin(k*1.26)*.014,.09,z+.004*cos(k*1.26),.009,.012,.003);
     rock(sides,0xce541f,x,.097,z,.011,.017,.005)
    }
   }
  }
  freeze(sides);
  const rail=sides.children[0],coords=rail.geometry.attributes.position,base=coords.array.slice();
  function place(){
   const a=point(.5,horizon),b=point(.5,1.2),v=span(horizon);
   ground.position.set(0,0,(b.z+a.z)/2);ground.scale.set(v*1.07,b.z-a.z,1);
   const q=point(.5,bench?.29:.924);
   band.position.set(0,.012,q.z);band.scale.set(v*1.08,bench?.65:.85,1);
   band.material.map.repeat.x=max(2,round(cam.aspect*4));
   scenery.position.copy(a);scenery.scale.setScalar((bench?1.15:1.73)*clamp(cam.aspect+.53,.97,1.9));
   // Plant both borders beside the visible lanes instead of past the edges of a portrait viewport.
   for(let i=0;i<coords.count;i++){
    const x=base[3*i],y=base[3*i+1],z=base[3*i+2];
    const line=point(.5+x*(bench?.475:.47),horizon+.015+z*(bench?.85:.767));
    coords.setXYZ(i,line.x,y*(bench?8:2.95)+.021,line.z)
   }
   coords.needsUpdate=true;rail.geometry.computeBoundingSphere();
  }
  function shift(stage){
   if(palette===stage)return;palette=stage;
   const night=bench?stage>=9:stage===8||stage===9,dusk=bench?stage>=5:stage>=4;
   sky.style.backgroundPosition='50% '+(night?'100%':dusk?'50%':'0%');
   skyLight.color.setHex(night?0x9fb8fc:0xfff7e9);rim.color.setHex(night?0x8de1ff:0xffcf83);
   sun.color.setHex(night?0xf9dba7:dusk?0xffd1a4:0xffe7c4);
   sun.position.x=stage-5.5;scene.fog.color.setHex(night?0x514a87:dusk?0xff935b:0xffcf88);
  }
  const tools={root,canvas,head,sub,msg,tag,on,toast,reduce,scene,group,mesh,box,ball,rock,tube,hoop,shadow,glow,spray,mat,own,glint,texture,freeze,point,span,light,spark,rnd,planeG,rockG,sky};
  let game;
  function destroy(){
   events.abort();watch.disconnect();game?.destroy?.();
   for(const list of [geos,mats,maps])for(const x of list)x.dispose();
   renderer.dispose();renderer.forceContextLoss();root.remove()
  }
  let age=0,lastDraw=0;
  function tick(dt){
   if(host.inert)return;
   age+=dt;shift(api.stage());game.update(dt,age);
   if(dt>0&&age-lastDraw<1/49)return;lastDraw=age;
   for(const m of dots){
    if(!m.visible)continue;
    const d=m.userData;d.age+=dt;d.vy-=dt*8;
    m.position.x+=dt*d.vx;m.position.y+=dt*d.vy;m.position.z+=dt*d.vz;
    m.rotation.z+=dt*6;m.scale.setScalar(max(0,(1-d.age*1.4)*d.size));
    if(d.age>.69||m.position.y<0)m.visible=false;
   }
   if(notice>0&&(notice-=dt)<=0)msg.hidden=true;
   if(!reduce){
    sky.style.transform='translateX('+sin(age*.1)*2+'%)';
    for(let i=0;i<flecks.length;i++){
     const m=flecks[i],a=.5+.47*sin(42*i+age*.11),b=.19+.69*((i*.67+age*.029)%1);
     m.position.copy(point(a,b,.23+.12*sin(i+age)));m.visible=sin(age*2+i*27)>.36;
    }
   }
   renderer.render(scene,cam);
  }
  const watch=new ResizeObserver(()=>{if(w!==root.clientWidth||h!==root.clientHeight){resize();place();game?.layout(w,h,wide)}});
  return {launch(fn,s){place();game=fn(tools,api,s);game.layout(w,h,wide);watch.observe(root);tick(0);return {tick,destroy}},destroy}
 }
 // A thrown-clay mixing bowl also supplies the profile of the wicker basket.
 function vessel(g,p,kind){
  const woven=kind==='basket',r=1,body=0xa34320,lite=0xffb953,teal=0x056c74;
  const base=g.group(p);
  g.tube(base,woven?0x9b4a1a:body,0,.34,0,r,.68,.61,36);
  g.hoop(base,0x63260e,0,.086,0,.69,.045);
  g.hoop(base,lite,0,.123,0,.71,.026);
  g.hoop(base,0x5a230f,0,.68,0,1,.085);
  g.hoop(base,woven?0xf2a645:0xf89132,0,.712,0,1,.061);
  g.hoop(base,0xffdf92,0,.744,0,1,.02);
  g.tube(base,0x50201a,0,.662,0,.962,.964,.03,36);
  g.tube(base,0x783920,0,.682,0,.86,.86,.014,36);
  if(woven){
   // Woven arched carrying handle behind the catching edge.
   for(let j=0;j<24;j++){
    const a=(j+.5)*PI/24;
    const cane=g.tube(base,j%3?0xd88c31:0x80431d,.96*cos(a),.635+.976*sin(a),-.31*sin(a),.073,.073,.157,8);
    cane.rotation.order='XZY';cane.rotation.x=-.306;cane.rotation.z=a;
    const loop=g.tube(base,0xffd372,.96*cos(a),.635+.976*sin(a),-.31*sin(a),.084,.084,.024,8);
    loop.rotation.order='XZY';loop.rotation.x=-.306;loop.rotation.z=a;
   }
   for(let i=0;i<42;i++){const a=tau*i/42,t=g.box(base,0xffcb58,sin(a)*.846,.367,cos(a)*.846,.025,.635,.043);t.rotation.order='YXZ';t.rotation.y=a;t.rotation.x=.46}
   for(let i=0;i<7;i++)g.hoop(base,i%2?0xc68132:0xf8bf5b,0,.18+i*.07,0,.77+i*.035,.033)
  }else{
   for(let side of [-1,1])g.hoop(base,0xc16025,side*.99,.5,0,.231,.074).rotation.x=0;
   for(let j=0;j<36;j++){const a=tau*j/36,m=g.box(base,j%2?0xf4c469:teal,.92*sin(a),.48,.92*cos(a),.13,.14,.054);m.rotation.order='YXZ';m.rotation.y=a;m.rotation.x=.46;m.rotation.z=PI/4}
  }
  g.hoop(base,teal,0,.295,0,.84,.059);
  g.hoop(base,lite,0,.341,0,.866,.014);
  g.ball(base,0x682318,0,.488,.974,.21,.218,.08);g.ball(base,0xffcc48,0,.49,1.012,.17,.18,.08);g.rock(base,0x09aeae,0,.498,1.065,.116,.138,.063);
  g.freeze(base);g.shadow(p,.05,.034,.06,2.34,2.04)
 }
 function bundle(g,p){
  for(let i=0;i<35;i++){
   const a=i*2.4,r=.28*sqrt(i/35),x=cos(a)*r,z=sin(a)*r;
   const stalk=g.tube(p,[0xea9b20,0xfcba24,0xffd768,0xb96912][i%4],x,0,z,.019,.027,1.42+g.rnd()*.46,5);
   stalk.rotation.z=-x*.47;
   for(const s of [-1,1])g.rock(p,0xffcc49,x+s*.038,.707+g.rnd()*.19,z,.035,.12,.037).rotation.z=-s*.43
  }
  for(let j=-1;j<=1;j++)g.hoop(p,j?0xb1341f:0xf56925,0,j*.074,0,.31,.062)
  g.freeze(p)
 }
 function clay(g,api,s){
  // Requirements and bit masks are compatible with the original three-stage challenge.
  const levels=[
   [3,1,1,3,3,'','normal'],[3,3,1,3,3,'','reverse'],[3,2,2,4,4,'','normal'],
   [5,1,1,4,4,'','zigzag'],[4,2,2,4,4,'102','reverse'],[4,3,1,5,5,'','shuffle'],
   [4,2,2,4,5,'201','zigzag'],[5,3,2,5,5,'012','shuffle'],[4,3,2,5,6,'mix','shuffle'],[5,3,2,5,6,'mix','shuffle']
  ];
  const shuffle=n=>{const a=many(n,i=>i);for(let i=n-1;i>0;i--){let j=pick(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
  let stage=api.stage();
  const level=()=>levels[s.round-1];
  function reset(){
   Object.assign(s,{round:stage,phase:0,knead:0,done:0,got:[0,0,0],clean:true,seed:pick(999999)});
   const [, , ,n,,seq,dir]=level();
   s.order=seq==='mix'?shuffle(3).join(''):seq;
   s.orderMold=dir==='zigzag'?[0,3,1,2]:dir==='shuffle'?shuffle(n):many(n,i=>dir==='reverse'?n-1-i:i)
  }
  if(s.v!==1||!level()||!Array.isArray(s.got)||!Array.isArray(s.orderMold)){
   Object.assign(s,{v:1,batches:0,chain:0,best:0});reset()
  }
  const count=k=>s.got[k].toString(2).replace(/0/g,'').length,need=k=>level()[k]-count(k);
  const next=()=>s.orderMold.find(i=>!(s.done&(1<<i)));
  const allowed=k=>!s.order||Number([...s.order].find(i=>need(+i)))===k;
  const materials=['그루터기','흙','물'],button=(cls,name)=>{
   const b=g.tag(cls,'','button');b.type='button';
   b.setAttribute('aria-label',name);g.tag('','', 'span',b);return b
  };
  const task=g.tag('hv-step'),mix=button('hv-mix','반죽 젓기'),v=g.group(),mud=g.group(v),paddle=g.group(v);
  vessel(g,v,'bowl');
  g.tube(mud,0x85391b,0,.675,0,.895,.85,.05,32);
  for(let i=0;i<64;i++){
   const a=2.4*i,r=sqrt(i/64)*.74;
   g.rock(mud,[0xc67a37,0xbc6431,0x98431c,0xd8944a][i%4],r*cos(a),.717,r*sin(a),.16,.052+g.rnd()*.09,.123).rotation.y=a;
   if(i%4===0)g.box(mud,0xffd374,r*cos(a),.817,r*sin(a),.105,.018,.018).rotation.y=a
  }
  g.freeze(mud);
  const tool=g.group(paddle,.55,.81,0);tool.rotation.z=-.69;
  g.tube(tool,0x763619,0,.46,0,.046,.061,1.07,9);
  g.ball(tool,0xc36e29,0,.046,0,.1,.28,.187);g.ball(tool,0xffbc45,0,1,0,.071);
  for(let j=0;j<4;j++)g.tube(tool,j%2?0x0b7b7a:0xffba4b,0,.78+j*.056,0,.058,.06,.055,9);
  g.freeze(tool);
  const dry=g.group(v),mixingWater=g.group(v),lumps=g.group(v);
  for(let i=0;i<38;i++){
   const a=i*2.4,r=.52*sqrt(i/38),b=g.box(dry,i%2?0xf6b844:0xd68924,r*sin(a),.728+g.rnd()*.09,r*cos(a),.308+g.rnd()*.24,.027,.027);
   b.rotation.y=a*2.3
  }
  for(let i=0;i<8;i++)g.rock(lumps,i%2?0xa6411b:0xc25821,.47*sin(i*2.4),.80,.44*cos(i*2.4),.24,.114,.19);
  g.tube(mixingWater,0x249ab2,0,.731,0,.825,.738,.035,28);g.hoop(mixingWater,0xa5eaff,0,.752,0,.67,.018);
  g.freeze(dry);g.freeze(mixingWater);g.freeze(lumps);
  const mudGlint=g.glow(v,0,.91,0,1.55),halo=g.hoop(v,g.spark,0,.088,0,1.18,.024);
  const mats=many(3,k=>{
   const p=g.group(),o=g.group(p),b=button('hv-material',materials[k]+' 모으기');b.dataset.mat=k;
   const tray=g.group(p);
   g.tube(tray,0x622810,0,.133,0,.973,.81,.25,24);
   g.hoop(tray,0xfdb948,0,.235,0,.98,.042);g.tube(tray,0xa95a22,0,.262,0,.87,.87,.03,24);
   g.freeze(tray);g.shadow(p,.06,.04,.04,2.5,2.4);
   if(k===0){
    bundle(g,o);o.rotation.z=-.97;o.rotation.x=.13;
   }else if(k===1){
    for(let i=0;i<17;i++){
     const r=.62*sqrt(i/17),a=i*2.4;
     const c=g.rock(o,[0xa84c27,0xab5123,0xec8b3f,0xc75a29][i%4],r*sin(a),.063-r*.64,r*cos(a),.33,.26,.38);c.rotation.set(g.rnd()*.8,g.rnd()*3,g.rnd()*.1);
     for(let j=0;j<2;j++)g.rock(o,0xfbae65,r*sin(a)+j*.1,.291-r*.63,r*cos(a),.042,.025,.023)
    }
    g.freeze(o)
   }else{
    g.tube(o,0x085976,0,-.117,0,.681,.48,.77,32);g.hoop(o,0x50dadd,0,.24,0,.67,.074);
    g.hoop(o,0x0a727c,.615,-.002,0,.293,.081).rotation.x=0;
    g.tube(o,0x27bcec,0,.248,0,.611,.611,.028,32);
    for(let j=0;j<15;j++){let a=tau*j/15;g.rock(o,0xffce62,.627*sin(a),.023,.627*cos(a),.069,.087,.067)}
    g.hoop(o,0xffda83,0,-.243,0,.571,.042);g.freeze(o);
    g.ball(o,g.light,-.23,.276,.07,.203,.024,.051);
    g.ball(o,g.light,-.017,.276,.205,.09,.022,.024)
   }
   const hi=g.hoop(p,g.spark,0,.119,0,1.064,.02);
   return {p,o,b,hi,k,lift:0}
  });
  const forms=many(5,i=>{
   const p=g.group(),frame=g.group(p),block=g.group(p),b=button('hv-mold',(i+1)+'번 틀 누르기');
   b.dataset.form=i;g.shadow(p,.12,.04,.06,2.35,1.81);
   g.box(frame,0x43190d,0,.134,0,1.94,.252,1.3);
   for(const side of [-1,1]){
    g.box(frame,0xba5e20,side*.87,.34,0,.17,.378,1.48);
    g.box(frame,0x974719,0,.35,side*.64,1.8,.35,.185);
    g.box(frame,0xe69b48,0,.539,side*.65,1.86,.033,.178);
    for(const sign of [-1,1]){
     g.box(frame,0x109295,side*.88,.319,sign*.58,.21,.46,.18);
     g.ball(frame,0xffc658,side*.876,.57,sign*.585,.047)
    }
   }
   g.box(block,0xc7551d,0,.48,0,1.592,.496,1.08);g.box(block,0xec893a,0,.746,0,1.521,.036,1.04);
   for(let j=0;j<19;j++)g.rock(block,j%2?0xc16031:0xffbd68,g.rnd()*1.38-.69,.76,g.rnd()*.97-.48,.041,.013,.025);
   g.freeze(frame);g.freeze(block);
   const beacon=g.glow(p,0,.65,0,2.38);
   return {p,block,b,beacon,i,lift:0}
  });
  const pile=g.group(),stack=many(12,i=>{
   const b=g.group(pile,(i%3-1)*.62,.18+floor(i/3)*.278,0);
   g.box(b,0xa94119,0,0,0,.608,.255,.37);g.box(b,0xd47331,0,.122,0,.58,.04,.342);g.freeze(b);return b
  });
  const streams=many(9,j=>{
   const p=g.group(),which=j%3;
   if(which===0){for(let i=-2;i<=2;i++)g.tube(p,0xffb322,i*.044,0,0,.027,.021,.73,6);g.hoop(p,0x97211a,0,0,0,.112,.041);g.freeze(p)}
   if(which===1)g.rock(p,0xd4631f,0,0,0,.27,.21,.25);
   if(which===2){g.ball(p,0x55e8fe,0,0,0,.174,.268,.186);g.ball(p,g.light,-.08,.11,.11,.056)}
   p.visible=false;return {p,j,life:0,from:new T.Vector3()}
  });
  let seq=0,spinning=.05,rect={w:0,h:0,wide:false},hand=null;
  function arrange({p,b},u,y,size,bw,bh,dy=0){
   p.position.copy(g.point(u,y));p.scale.setScalar(size);
   Object.assign(b.style,{left:u*100+'%',top:(y+dy)*100+'%',width:bw*100+'%',height:bh*100+'%'});
  }
  function layout(w,h,wide){
   rect={w,h,wide};const n=level()[3];
   const scale=min(g.span(.5),11.8);
   const large=wide?min(2.72,g.span(.55)*.19):min(1.59,scale*.185);
   arrange({p:v,b:mix},.5,wide?.64:.655,large,wide?.38:.52,wide?.64:.243,wide?-.035:-.027);
   pile.position.copy(g.point(wide?.64:.89,wide?.365:.695));pile.scale.setScalar(min(.713,scale*.096));
   mats.forEach((m,k)=>{
    const y=wide?.33+k*.259:.413,u=wide?.178:.174+.326*k;
    const r=wide?min(g.span(y)*.105,1.28):min(g.span(y)*.124,1.07);
    arrange(m,u,y,r,wide?.26:.315,wide?.28:.21,-.04)
   });
   forms.forEach((m,i)=>{
    const y=wide?.284+(.56/(n-1))*i:.899,u=wide?.827:.5+((i+.5)/n-.5)*.979;
    const r=wide?min(g.span(y)*.103,3.43/n):min(g.span(y)*.454/n,1.13);
    arrange(m,u,y,r,wide?.255:.96/n,wide?.81/n:.16,-.013);
    m.p.visible=i<n;m.b.hidden=i>=n;
   })
  }
  function show(){
   const now=next(),lv=level(),remaining=need(0)+need(1)+need(2),required=lv[0]+lv[1]+lv[2];
   g.head.textContent=stage+'단계  ·  '+(s.batches+1)+'판';
   g.sub.textContent='연속 '+s.chain+'  ·  최고 '+s.best;
   task.textContent=s.phase===0?'재료 모으기   '+(required-remaining)+' / '+required:s.phase===1?'반죽 젓기   '+floor(s.knead)+' / '+lv[4]:'벽돌 찍기  ·  '+(s.orderMold.indexOf(now)+1)+'번';
   const named=[...s.order].find(k=>need(+k)>0);
   api.hint(s.phase===0?(named===undefined?'그루터기, 흙, 물을 눌러 그릇에 담아요.':materials[+named]+'부터 차례대로 담아요!'):s.phase===1?'그릇을 빙빙 젓거나 여러 번 눌러요.':'반짝이는 번호 순서로 찍으면 보너스!');
   mats.forEach(({b,k,hi})=>{
    b.disabled=s.phase!==0||!need(k)||!allowed(k);b.toggleAttribute('data-ready',!need(k));
    b.firstChild.textContent=materials[k]+' '+(!need(k)?'✓':count(k)+'/'+lv[k]);
    hi.visible=!b.disabled;
   });
   mix.disabled=s.phase!==1;mix.firstChild.textContent=s.phase===0?'반죽 그릇':s.phase===1?'빙빙 젓기 ↻':'반죽 완성 ✓';
   mix.toggleAttribute('data-ready',s.phase===2);mud.visible=s.phase===2||s.knead>0;mudGlint.visible=halo.visible=s.phase===1;
   dry.visible=!mud.visible&&!!s.got[0];lumps.visible=!mud.visible&&!!s.got[1];mixingWater.visible=!mud.visible&&!!s.got[2];
   forms.forEach(({b,block,i,beacon})=>{
    const done=Boolean(s.done&(1<<i)),idx=s.orderMold.indexOf(i)+1;
    b.toggleAttribute('data-ready',done);b.toggleAttribute('data-now',i===now);b.disabled=s.phase!==2||done;
    b.firstChild.textContent=done?'✓':idx;b.setAttribute('aria-label',idx+'번 틀 누르기');block.visible=done;
    beacon.visible=s.phase===2&&now===i
   });
   stack.forEach((item,i)=>item.visible=i<min(api.score(),12))
  }
  function take(b,n=1){
   if(!b||b.disabled||b.hidden||g.root.parentElement.inert||api.time()>=600)return;
   if(s.phase===0){
    const k=+b.dataset.mat,m=mats[k];
    if(!m||!need(k)||!allowed(k))return;
    s.got[k]|=1<<many(level()[k],i=>i).find(i=>!(s.got[k]&(1<<i)));
    m.lift=.24;const flight=streams[k+3*(seq++%3)];
    flight.life=.44;flight.from.copy(m.p.position);flight.from.y=m.p.scale.x;flight.p.visible=true;
    if(!need(k))api.fx('good');
    if(need(0)+need(1)+need(2)===0)s.phase=1
   }else if(s.phase===1){
    if(b!==mix)return;
    s.knead=min(level()[4],s.knead+n);spinning=min(1.2,spinning+.48*n);
    if(s.knead>=level()[4]){
     api.fx('good');s.phase=2;g.spray(v.position.x,v.scale.x,v.position.z)
    }
   }else{
    const k=+b.dataset.form,m=forms[k];if(!m||s.done&(1<<k))return;
    if(next()!==k){s.clean=false;s.chain=0}
    s.done|=1<<k;m.lift=.29;g.spray(m.p.position.x,m.p.scale.x,m.p.position.z,8);
    if(next()===undefined){
     const extra=s.clean?(s.chain>=5?3:s.chain>=2?2:1):0;
     api.add(1+extra);api.fx('win');s.batches++;if(s.clean)s.chain++;
     s.best=max(s.best,s.chain);
     g.toast(level()[3]+'장 완성!'+(extra?'  보너스 +'+extra+'장':''));
     reset();layout(rect.w,rect.h,rect.wide)
    }else{api.add(1);api.fx('good')}
   }
   show()
  }
  for(const b of [...mats.map(m=>m.b),mix,...forms.map(m=>m.b)])g.on(b,'click',e=>{if(!e.detail)take(b)});
  function hit(x,y){return document.elementFromPoint(x,y)?.closest('.hv3 button')}
  g.on(g.root,'pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return;
   const b=hit(e.clientX,e.clientY);if(!b||b.disabled)return;
   e.preventDefault();g.root.setPointerCapture(e.pointerId);
   hand={id:e.pointerId,b,x:e.clientX,y:e.clientY,phase:s.phase,batch:s.batches};
   take(b)
  });
  g.on(g.root,'pointermove',e=>{
   if(!hand||hand.id!==e.pointerId||hand.phase!==s.phase||hand.batch!==s.batches)return;
   const b=hit(e.clientX,e.clientY),d=Math.hypot(e.clientX-hand.x,e.clientY-hand.y);
   if(b===mix&&s.phase===1){take(mix,min(1,d/74))}
   else if(b&&b!==hand.b)take(b);
   hand.b=b;hand.x=e.clientX;hand.y=e.clientY
  });
  g.on(g.root,'lostpointercapture',()=>hand=null);
  show();
  return {layout,update(dt,t){
   if(stage!==api.stage()){
    stage=api.stage();if(!s.phase&&!s.got.some(Boolean)){reset();layout(rect.w,rect.h,rect.wide)}
    show()
   }
   if(g.reduce)t=0;
   spinning=max(0,spinning-dt);
   paddle.rotation.y+=g.reduce?0:dt*(spinning*9+(s.phase===1?.56:.1));mud.rotation.y=paddle.rotation.y*.67;
   mudGlint.material.opacity=.62+.2*sin(4*t);
   for(const m of mats){
    m.lift=max(0,m.lift-dt);m.o.position.y=(m.k?.73:.79)+(m.b.disabled?-.11:.06+.053*sin(t*3+m.k))+m.lift;
    m.o.rotation.y=sin(t*.93+m.k)*.13;m.o.scale.setScalar(m.b.disabled?.83:1);
    m.hi.scale.setScalar(1.035+.04*sin(t*4))
   }
   for(const m of forms){m.lift=max(0,m.lift-dt);m.block.position.y=m.lift;m.beacon.scale.setScalar(2.14+.55*sin(t*6))}
   for(const q of streams)if(q.p.visible){
    q.life=max(0,q.life-dt);const u=1-q.life/.44;
    q.p.position.lerpVectors(q.from,v.position,u);q.p.position.y+=u*v.scale.x*.95+1.07*sin(PI*u);
    q.p.rotation.z=t*7;q.p.visible=!g.reduce&&q.life>0
   }
  }}
 }
 function manna(g,api,s){
  // Preserve the daily allotment and all in-flight items across the old and 3D views.
  const levels=[
   [3,3.05,1.78,0,0],[3,2.82,1.7,.13,0],[4,2.72,1.52,.15,0],[4,2.55,1.5,.16,.04],
   [4,2.43,1.38,.18,.05],[5,2.53,1.36,.17,.03],[5,2.4,1.34,.19,.06],[5,2.28,1.29,.2,.045],
   [5,2.18,1.23,.2,.06],[5,2.07,1.18,.22,.072]
  ];
  let stage=api.stage(),size=1,swipe=0,tilt=0,burst=0;
  const config=()=>levels[stage-1],names=['햇살','새싹','샘물','들꽃','별빛'],span=.91;
  const n=()=>config()[0],index=x=>clamp(floor(x*n()),0,n()-1),lane=i=>(i+.5)/n(),u=x=>.5+span*(x-.5);
  const ready=()=>s.mode==='field'&&!g.root.parentElement.inert&&api.time()<600;
  const drift=i=>clamp(i.x+(i.sway||0)*sin(i.p*PI*1.2),.05,.95);
  if(!s.day)Object.assign(s,{day:1,week:1,count:0,need:2,people:2,items:[],x:.5,aim:.5,combo:0,
    next:.61,mode:'field',delay:0,lastRock:false,collected:0,house:0,lastLane:-1});
  if(!Number.isInteger(s.bullseye))s.bullseye=0;
  const pips=g.tag('hv-pips'),drop=g.tag('hv-drop');
  const basket=g.group(),food=g.group(basket);vessel(g,basket,'basket');
  const pile=many(26,i=>{
   let a=i*2.4,r=.77*sqrt(i/26);
   return g.ball(food,i%3?0xffe39c:0xfffce5,r*cos(a),.71+(1-r)*.38,r*sin(a),.19,.15,.18)
  });
  const trails=g.group(),sand=g.own(new T.MeshBasicMaterial({color:0xffedaa,transparent:true,opacity:.10,depthWrite:false}));
  const gold=g.own(new T.MeshBasicMaterial({color:0xffd763,transparent:true,opacity:.55,depthWrite:false}));
  const lanes=many(5,i=>{
   const p=g.group(trails),tiles=many(14,j=>g.mesh(p,g.planeG,sand,0,0,0,.54,1,1));
   const ring=g.hoop(p,g.light,0,.045,0,1,.029);
   const cursor=g.hoop(p,g.spark,0,.049,0,1,.057);
   return {p,tiles,ring,cursor,i}
  });
  // A warning band is modelled on the stone, so the silhouette and colour both identify a hazard.
  const pieces=many(6,j=>{
   const p=g.group(),m=g.group(p),dark=g.group(p),sparkles=g.group(p);
   const aura=g.glow(p,0,0,0,3.5),z=g.shadow(p,0,0,0,2.2,1.67);
   aura.material=g.own(aura.material.clone());aura.material.color.setHex(0x9aefff);aura.material.opacity=.47;
   const bonus=g.group(p);
   for(let k=0;k<10;k++){
    const a=k*tau/10;g.rock(bonus,0xffba16,1.05*sin(a),.2,1.05*cos(a),.137,.132,.136)
   }
   g.hoop(bonus,g.spark,0,.15,0,1.066,.063);g.freeze(bonus);
   for(let k=0;k<12;k++){
    let a=k*2.4,r=.59*sqrt(k/12);
    const b=g.ball(m,k%3?0xfffcdf:0xffe0a4,r*cos(a),.2-r*.31,r*sin(a),.29,.265,.28);
    g.ball(m,g.light,b.position.x-.06,b.position.y+.215,b.position.z+.047,.101,.062,.093);
   }
   const leaf=g.rock(dark,0x4b2624,0,0,0,.72,.64,.69);
   for(let i=0;i<6;i++){
    const a=i*tau/6;
    g.rock(dark,i%2?0x87442a:0x62322a,.42*cos(a),.14*sin(i*5),.38*sin(a),.39,.44,.51)
   }
   g.hoop(dark,0xd84a1c,0,.03,0,.797,.065);
   for(let j=0;j<2;j++)g.box(dark,0xffb660,0,.589,.25,.67,.064,.11).rotation.set(-.4,j?-.8:.8,0);
   for(const k of [-1,1]){
    const star=g.group(sparkles,k*.88,.4,k*.43);
    g.box(star,g.light,0,0,0,.42,.06,.046);g.box(star,g.spark,0,0,0,.07,.66,.048);
    g.box(star,g.light,0,0,0,.06,.05,.42)
   }
   g.freeze(m);g.freeze(dark);p.visible=false;
   return {p,m,dark,aura,sparkles,z,bonus}
  });
  const streak=g.hoop(basket,g.spark,0,.14,0,1.19,.049);
  function spawn(early=false){
   let i=pick(n());if(i===s.lastLane)i=(i+1+pick(n()-1))%n();
   if(s.collected===0&&s.count===0&&s.lastLane===-1)i=floor(n()/2);
   const stone=!early&&!s.lastRock&&Math.random()<config()[3];
   const gold=!stone&&(s.collected+1)%3===0;
   s.items.push({x:lane(i),p:early?.39:0,stone,sway:config()[4]*(pick(2)?1:-1),gold});
   s.lastLane=i;s.lastRock=stone
  }
  function display(){
   const rest=s.day===7,double=s.day===6;
   g.head.textContent=s.week+'주  ·  '+s.day+'일째';
   g.sub.textContent=rest?'안식일':names[s.house]+' 가족 '+(double?s.people+'명 × 2':s.people+'명')+'   '+s.count+'/'+s.need;
   drop.textContent=rest?'함께 쉬는 날':s.combo>1?'연속 '+s.combo+'    ✦    정확히 '+s.bullseye+'번':'받은 만나 '+s.collected+'몫';
   pips.replaceChildren();for(let i=0;i<s.need&&!rest;i++)g.tag(i<s.count?'full':'','','b',pips);
   api.hint(rest?'일곱째 날은 만나를 거두지 않아요.':double?'여섯째 날은 내일 먹을 몫까지 두 배로!':
    s.items.some(i=>i.gold)?'금빛 만나가 바구니에 닿을 때 한 번 더 톡!':
    s.collected<2?'흰 만나가 오는 길을 눌러 바구니를 옮겨요.':'흰 만나를 받고 갈색 돌을 피해요. 5연속이면 보너스!');
   if(rest)g.toast('일곱째 날  ·  함께 쉬어요',s.delay||4.2);
   if(s.mode==='share')g.toast(double?'내일 몫까지 모았어요!':names[s.house]+' 가족에게 '+s.need+'몫!',s.delay||1.2);
   for(const [i,b] of pile.entries())b.visible=s.mode!=='rest'&&i<26*(s.count/max(s.need,1));
  }
  function nextDay(){
   s.day++;if(s.day>7){s.day=1;s.week++}
   s.items=[];s.next=.76;s.count=0;
   if(s.day===7){s.mode='rest';s.delay=4.2;api.fx('win')}
   else{
    s.house=(s.house+1+pick(4))%5;s.people=2+pick(stage<3?2:stage<7?3:4);
    s.need=s.people*(s.day===6?2:1);s.mode='field';s.aim=lane(index(s.aim));spawn(true)
   }
   display()
  }
  function target(x,tap){
   if(!ready())return;
   s.aim=lane(index(x));swipe=.25;
   const item=s.items[0];
   if(tap&&item?.gold&&item.p>=.72&&item.p<=1.04&&abs(drift(item)-s.aim)<.47/n())item.timed=true;
  }
  function pointer(e){
   if(!e.isPrimary||!ready())return;
   if(e.type==='pointerdown')g.canvas.setPointerCapture(e.pointerId);
   if(!g.canvas.hasPointerCapture(e.pointerId))return;
   const r=g.canvas.getBoundingClientRect();
   const y=clamp((e.clientY-r.top)/r.height,.32,.84),x=(e.clientX-r.left)/r.width;
   const item=s.items.find(i=>abs(u(drift(i))-x)<.41/n()&&abs(.27+.55*i.p-y)<.17);
   target(item?drift(item):.5+(x-.5)/span,e.type==='pointerdown')
  }
  g.on(g.canvas,'pointerdown',pointer);g.on(g.canvas,'pointermove',pointer);
  g.on(window,'keydown',e=>{
   if(!ready()||e.altKey||e.metaKey||e.ctrlKey||!['ArrowLeft','ArrowRight','a','A','d','D',' '].includes(e.key))return;
   e.preventDefault();target(s.aim+(e.key===' '?0:/Left|^a$/i.test(e.key)?-1:1)/n(),true)
  });
  function layout(){
   size=min(g.span(.83)*.384/n(),.86);
   for(const laneObj of lanes){
    const {i,p,tiles,ring,cursor}=laneObj;
    p.visible=i<n();if(!p.visible)continue;
    const x=u(lane(i));
    for(let j=0;j<tiles.length;j++){
     const y=.287+j*.0375,tile=tiles[j],a=g.point(x,y,.029),b=g.point(x,y+.036,.029);
     tile.position.lerpVectors(a,b,.5);
     tile.scale.set(g.span(y)*.46/n(),b.distanceTo(a)*.941,1);
     tile.rotation.order='YXZ';tile.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);tile.rotation.x=-PI/2
    }
    for(const ringObj of [ring,cursor]){
     ringObj.position.copy(g.point(x,.82,.055));ringObj.scale.setScalar(size*1.075)
    }
   }
   basket.scale.setScalar(size)
  }
  if(s.mode==='field'&&s.lastLane===-1&&!s.items.length)spawn(true);
  display();
  return {layout,update(dt,t){
   if(stage!==api.stage()){
    stage=api.stage();for(const item of s.items)item.x=lane(index(item.x));
    s.aim=lane(index(s.aim));layout();display()
   }
   swipe=max(0,swipe-dt);burst=max(0,burst-dt);
   if(s.mode==='field'){
    const d=s.aim-s.x;s.x+=clamp(d,-dt*2.76,dt*2.76);
    tilt+=(clamp(-d*1.7,-.28,.28)-tilt)*min(1,dt*10);
    s.next-=dt;
    if(s.next<=0){s.next+=config()[2];spawn();display()}
    for(const item of s.items)item.p+=dt/config()[1];
    const item=s.items[0];
    if(item&&item.p>=.933){
     const caught=abs(drift(item)-s.x)<.455/n();
     if(caught||item.p>1.056){
      s.items.shift();
      if(caught&&!item.stone){
       s.count++;s.combo++;s.collected++;burst=.36;
       if(item.timed)s.bullseye++;
       const bonus=(s.combo%5===0?2:0)+(item.timed?4:0);
       api.add(3+bonus);
       const v=basket.position;
       g.spray(v.x,size*.7,v.z,item.timed?24:13,.8);
       if(s.count===s.need){api.add(7);s.mode='share';s.delay=1.32;s.items=[];api.fx('win')}
       else{api.fx('good');g.toast(item.timed?'정확해요! +'+(3+bonus):s.combo%5===0?'5연속! +5':'한 몫! +3',.69)}
       display()
      }else if(caught||!item.stone){
       if(caught)api.fx('bad');s.combo=0;g.toast(caught?'갈색 돌은 옆으로 피해요!':'다음 만나를 받아 봐요',.88);display()
      }else api.add(1)
     }
    }
   }else if((s.delay-=dt)<=0)nextDay();
   if(g.reduce)t=0;
   basket.position.copy(g.point(u(s.x),.834));basket.position.y=.025+sin(PI*burst/.36)*.18;
   basket.rotation.z=g.reduce?0:tilt;
   streak.visible=s.combo>=3;streak.scale.setScalar(1+.06*sin(t*7));
   for(const laneObj of lanes)if(laneObj.p.visible){
    const selected=laneObj.i===index(s.aim);
    laneObj.cursor.visible=selected;
    for(const [k,tile] of laneObj.tiles.entries()){
     tile.material=selected?gold:sand;tile.visible=s.mode!=='rest'
    }
   }
   gold.opacity=.26+swipe*.4+.08*sin(t*4);
   for(const [i,piece] of pieces.entries()){
    const item=s.items[i],{p,m,dark,sparkles,z,aura}=piece;
    p.visible=!!item;if(!item)continue;
    const progress=item.p,y=.301+.523*progress,x=u(drift(item)),rad=min(g.span(y)*.252/n(),.65);
    piece.bonus.visible=!!item.gold;piece.bonus.rotation.y=t*1.83;
    aura.material.color.setHex(item.gold?0xffc41c:0x9de8ff);aura.material.opacity=item.gold?.9:.46;
    const v=g.point(x,y),hover=item.stone?.57:1+.54*sin(PI*progress)+.11*sin(5*t);
    p.position.copy(v);p.scale.setScalar(rad);
    for(const a of [m,dark,sparkles,aura,piece.bonus])a.position.y=hover;
    m.visible=sparkles.visible=aura.visible=!item.stone;dark.visible=!!item.stone;
    m.rotation.y=t*1.4;dark.rotation.x=progress*11;dark.rotation.y=progress*5;
    sparkles.rotation.y=t*2;aura.scale.setScalar((item.gold?4.7:3.13)+.29*sin(t*6));
    if(item.gold){sparkles.scale.setScalar(1.3);m.scale.setScalar(1.18)}else{sparkles.scale.setScalar(.84);m.scale.setScalar(1)}
   }
  }}
 }
 for(const [id,run] of [[3,clay],[7,manna]]){
  const fallback=games[id];
  games[id]=(host,api,s)=>{
   let renderer;
   try{renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})}
   catch(e){return fallback(host,api,s)}
   const stage=world(host,api,id,renderer);
   try{return stage.launch(run,s)}catch(e){stage.destroy();throw e}
  }
 }
})();
