/* 고센의 흙손, 광야의 첫 이슬. 3·7번의 기존 저장 자료에는 좌표와 숫자만 남긴다. */
(() => {
 'use strict';
 const games=window.EX10, T=window.THREE;
 if(!games||!T)return;
 const {PI,sin,cos,min,max,abs,sqrt,floor,round}=Math,tau=2*PI,clamp=(x,a,b)=>max(a,min(x,b)),
  many=(n,f)=>Array.from({length:n},(_,i)=>f(i)),pick=n=>floor(Math.random()*n),deg=PI/180;
 const CSS=`
.ex-ten .hv{position:absolute;inset:0;overflow:hidden;isolation:isolate;touch-action:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;color:#fff6de;background:#f6ae65;container-type:size}
.hv>.rw-sky{position:absolute;left:-6%;width:112%;top:0;height:32%;background-size:100% 305%;background-position:50% 0%}
.hv canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}
.hv .hv-head,.hv .hv-sub,.hv .hv-msg,.hv button span,.hv .hv-step{display:flex;align-items:center;justify-content:center;gap:.45em;white-space:nowrap;position:absolute;line-height:1.12;pointer-events:none;box-shadow:0 2px 3px #26111859,inset 0 1px 0 #fff3;color:#ffefce;background:#291b23e8;border:1px solid #ffd58995;border-radius:18px;font:clamp(13px,min(4cqw,3.5cqh),21px)/1.12 var(--f-display),sans-serif;padding:.47em .83em;letter-spacing:0}
.hv .hv-head{top:2%;left:3%}.hv .hv-sub{top:2%;right:3%;background:#133937ec;border-color:#72e6d3;color:#eeffde}
.hv .hv-msg,.hv .hv-step{left:50%;top:24.2%;transform:translate(-50%,-50%);font-size:clamp(16px,min(5cqw,4.4cqh),24px);color:#fff7d5;background:linear-gradient(#227770,#083630);border:1px solid #ffdc76}
.hv .hv-msg{z-index:3;top:24.2%;color:#502514;background:linear-gradient(#fff9af,#ffb22d);border:2px solid #fff5cf;box-shadow:0 3px 0 #77320b,0 4px 14px #70351666}
.ex-ten .hv button{border:0;padding:0;margin:0;box-shadow:none;position:absolute;transform:translate(-50%,-50%);background:none;border-radius:30px;touch-action:none}
.ex-ten .hv button[disabled]{opacity:1;pointer-events:none}.hv button span{font-size:clamp(12px,min(3.6cqw,3.9cqh),19px);border-radius:13px;padding:.32em .58em;left:50%;transform:translate(-50%,-50%);top:92%;min-height:1.9em}
.hv button:not([disabled]) span{background:linear-gradient(#fff3b0,#ffbb44);border:1.5px solid #fff9de;color:#632d13;box-shadow:0 2px 0 #7b3016,0 3px 6px #48131977}
.hv button[data-ready] span{background:#123d39dc;border-color:#92dab3;color:#bcffce}
.hv button[data-form] span{font-size:clamp(14px,min(5cqw,5cqh),22px);top:50%;padding:.2em;min-width:1.7em;min-height:1.7em;border-radius:50%}
.hv button[data-form]:not([data-now]):not([disabled]) span{background:#56270fd1;color:#ffdcad;border:1px solid #df9d56;box-shadow:none}
.hv .hv-drop{position:absolute;left:50%;bottom:2%;transform:translateX(-50%);font:clamp(12px,min(3.5cqw,4cqh),19px)/1 var(--f-display),sans-serif;color:#fffbdb;pointer-events:none;text-shadow:0 2px 3px #39182c}
.hv .hv-pips{position:absolute;left:50%;top:2.8%;transform:translateX(-50%);display:flex;gap:4px;pointer-events:none}
.hv .hv-pips b{width:clamp(13px,4.3cqw,26px);height:8px;background:#1a283cad;border-radius:99px;border:1px solid #fff3ce}
.hv .hv-pips b.full{background:#ffcb48;box-shadow:0 0 9px #ffcc3d}
.hv7 .hv-msg{top:34%}.hv [hidden]{display:none!important}
@container (min-aspect-ratio: 11/10){.hv button[data-mat] span{top:77%}.hv .hv-step,.hv3 .hv-msg{top:11%}.hv .hv-pips{top:5%}.hv .hv-head,.hv .hv-sub{padding:.34em .6em}.hv .hv-drop{bottom:1%}}

.ex-ten .hv .hv-rhythm,.hv .hv-cart,.hv .hv-parcel,.hv .hv-aegis,.hv .hv-call,.hv .hv-breeze{
 position:absolute;left:50%;transform:translate(-50%,-50%);font:clamp(13px,min(3.8cqw,4cqh),21px)/1.16 var(--f-display),sans-serif;white-space:nowrap;text-align:center;pointer-events:none;
 padding:.34em .53em;color:#fff6d8;border-radius:12px;background:#132935ee;box-shadow:0 2px 4px #451c144b;border:1px solid #fff5c47d
}
.hv .hv-cart{font-size:clamp(11px,min(3.24cqw,3.8cqh),17px);background:#401f15df;color:#ffdb85;padding:.26em .39em}
.hv .hv-parcel{top:78%;background:#642b11ee;color:#ffea93}
.ex-ten .hv .hv-rhythm{top:77%;width:48%;max-width:310px;padding:.32em .65em .22em;background:#0a3045e6;z-index:3}
.hv .hv-track{position:relative;width:100%;height:.79em;border-radius:8px;border:1px solid #ead496;background:linear-gradient(to right,#071621 31%,#ffbb30 31% 69%,#071621 69%)}
.hv .hv-needle{position:absolute;top:-.18em;height:1.09em;width:.38em;background:white;box-shadow:0 1px 3px #4e1000,0 0 4px white;border-radius:4px;transform:translateX(-50%)}
.hv .hv-caption{margin-top:.25em;font-size:.9em}
.ex-ten .hv .hv-ready{background:#135d48;color:#fffedd;border-color:#ffda66;box-shadow:0 0 12px #ffda42}
.hv .hv-step{background:linear-gradient(155deg,#136d67,#083339);border:1.5px solid #ffde85;box-shadow:0 2px 0 #092a34}
@container (min-aspect-ratio: 11/10){.ex-ten .hv .hv-rhythm{width:27%;top:90%;font-size:13px}.hv .hv-parcel{top:24%}}

.hv7 .hv-call{color:#3b2515;background:linear-gradient(153deg,#fffad0,#ffc935);box-shadow:0 1px 0 #a75401,0 0 14px #ffbd26eb;border-color:#fff;font-size:clamp(15px,min(5cqw,5.9cqh),23px)}
.hv7 .hv-aegis{top:94%;left:20%;background:#124959ed;border-color:#abffea;color:#b9fffd}
.hv7 .hv-breeze{top:16%;background:#323441dd}
.hv7 .hv-msg{top:19%}
.hv7 .hv-drop{bottom:2.1%;color:#ffebac;text-shadow:0 1px 3px #4b2515}
@container (max-aspect-ratio: 9/10){.hv7 .hv-aegis{top:93%;left:50%}.hv7 .hv-drop{bottom:.45%;margin:0}}
.hv7 .hv-pips{top:9.63%;transform:translateX(-50%);max-width:76%;width:min(53%,256px);justify-content:center;gap:3px}
.hv7 .hv-pips b{height:7px;flex:0 1 24px;box-shadow:0 2px 4px #704d1266}
.hv7 .hv-drop{bottom:13.55%;left:50%;font-size:clamp(12px,3.82cqw,17px);border-radius:18px;border:1px solid #fff5bf69;padding:.45em .93em;background:#211925c7;max-width:96%;white-space:nowrap}
.hv7 .hv-call{font-size:clamp(13px,4.2cqw,20px);border-radius:22px;padding:.432em .652em}
.hv7 .hv-call.danger{background:#9d2f19;color:white;box-shadow:none}
.hv7 .hv-pads{position:absolute;left:0;right:0;bottom:2%;height:clamp(44px,9.78cqh,74px);padding:0 2.17%;display:flex;gap:1.5%;justify-content:center;align-items:stretch}
.ex-ten .hv7 .hv-pads button{position:relative;transform:none;flex:1;max-width:184px;min-width:0;font:clamp(13px,min(3.96cqw,4cqh),22px)/1.16 var(--f-display),sans-serif;color:#fff7db;border:2px solid #eee4bb;box-shadow:0 3px 0 #381c0a,0 3px 13px #381c0a66;background:linear-gradient(#28576cee,#0d283bee);border-radius:18px;pointer-events:auto}
.ex-ten .hv7 .hv-pads button.chosen{background:linear-gradient(#16b0ad,#06585d);border-color:#9dfbff}
.ex-ten .hv7 .hv-pads button.match{background:linear-gradient(#fffaaf,#ffb031);color:#502210;box-shadow:0 3px #6b3013,0 0 14px #ffde65}
.ex-ten .hv7 .hv-pads button.alert{background:#a5321c;color:white}
.hv7 .hv-aegis,.hv7 .hv-wings{font:clamp(12px,min(3.8cqw,4cqh),19px)/1 var(--f-display),sans-serif;position:absolute;left:2%;top:15%;background:#0f595fee;color:#c6fbff;border:1px solid #9bf5ef;border-radius:25px;padding:.485em .72em;transform:none;pointer-events:none}
.hv7 .hv-wings{left:auto;right:2%}
@container(min-aspect-ratio:1.1){.hv7 .hv-pips{top:4.9%}.hv7 .hv-drop{left:initial;right:2%;top:15%;bottom:auto;transform:none;font-size:12px}.hv7 .hv-msg{top:14%;font-size:13px}.hv7 .hv-wings{top:26%}.hv7 .hv-call{font-size:13px}.hv7 .hv-pads{bottom:1.86%;height:41px}}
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
  sun.position.set(-4,7,5);rim.position.set(4,3,-6);scene.add(sun,skyLight,rim);
  scene.fog=new T.FogExp2(0xffd794,bench?.012:.016);
  const noon=window.BOSummer?.sky(scene,cam,no);
  if(noon)noon.fraction=bench?.221:.216;
  const wind={value:0};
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
  const shade=own(new T.MeshBasicMaterial({color:0x321717,map:soft,transparent:true,opacity:.71,depthWrite:false}));
  function shadow(p,x,y,z,w,h){const o=mesh(p,planeG,shade,x,y,z,w,h,1);o.rotation.x=-PI/2;return o}
  const glowMaterial=own(new T.SpriteMaterial({map:soft,color:0xffd566,transparent:true,blending:T.AdditiveBlending,opacity:.7,depthWrite:false}));
  const glow=(p,x,y,z,w)=>{let g=new T.Sprite(glowMaterial);g.position.set(x,y,z);g.scale.setScalar(w);p.add(g);return g};
  function surface(type){
   const wood=type==='wood',carpet=type==='rug';
   const map=texture((g,w)=>{
    g.fillStyle=wood?'#6a3927':carpet?'#842113':'#d49255';g.fillRect(0,0,w,w);
    const num=wood?660:7200;
    for(let i=0;i<num;i++){
     const x=rnd()*w,y=rnd()*w;
     g.fillStyle=g.strokeStyle=rnd()<.5?'#37151c52':'#fff6bd28';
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

  if(no===7){
   // The day counter and its items still belong to the original campaign.
   const g={root,canvas,head,sub,msg,tag,on,toast,reduce,scene,cam,sun,skyLight,rim,noon,group,mesh,box,ball,rock,tube,hoop,shadow,glow,spray,mat,own,glint,texture,freeze,point,span,light,spark,rnd,planeG,rockG,sky};
   let current;
   const observer=new ResizeObserver(()=>{
    if(w!==root.clientWidth||h!==root.clientHeight){resize();current?.layout(w,h,wide)}
   });
   const tick=dt=>{
    if(host.inert)return;
    if(w!==root.clientWidth||h!==root.clientHeight){resize();current.layout(w,h,wide)}
    const time=reduce?0:api.time();
    current.update(dt,time);
    noon?.update(time);
    for(const m of dots)if(m.visible){
     const d=m.userData;
     d.age+=dt;d.vy-=dt*8;
     m.position.x+=dt*d.vx;m.position.y+=dt*d.vy;m.position.z+=dt*d.vz;
     m.rotation.z+=dt*6;m.scale.setScalar(max(0,(1-d.age*1.4)*d.size));
     if(d.age>.69||m.position.y<0)m.visible=false
    }
    if(notice>0&&(notice-=dt)<=0)msg.hidden=true;
    renderer.render(scene,cam)
   };
   function destroy(){
    events.abort();observer.disconnect();current?.destroy?.();noon?.dispose();
    for(const list of [geos,mats,maps])for(const x of list)x.dispose();
    renderer.dispose();renderer.forceContextLoss();root.remove()
   }
   return {launch(fn,s){current=fn(g,api,s);current.layout(w,h,wide);observer.observe(root);tick(0);return {tick,destroy}},destroy}
  }
  // Layered cliffs, painted shelters, dates and pennants at the far end of the field.
  const ground=mesh(scene,planeG,surface(bench?'wood':'sand'));ground.rotation.x=-PI/2;
  if(!bench)ground.material.color.setHex(0xc9b69d);
  const band=mesh(scene,planeG,surface('rug'));band.rotation.x=-PI/2;
  const horizon=bench?.318:.283;
  // Palm shadows and hand-dyed runner. The bevelled gold border stays on the actual board.
  function artisans(){
   const frame=group(),edges=group(frame),scales=bench?[0x14343d,0x1c6e75,0x80432c]:[0x7a3617,0xab531a,0xa96e20];
   for(const side of [-1,1]){
    for(let j=0;j<4;j++){
     const x=side*(.501-j*.008);box(edges,j===1||j===3?0xffba47:scales[j],x,.027,0,.009,.04,1);
    }
    for(let j=0;j<50;j++){
     box(edges,j%4===0?0xffd578:0xc1773c,side*.492,.058,(j-25)*.02,.005,.015,.003).rotation.y=.7;
    }
   }
   freeze(edges);
   const rug=texture((ctx,n)=>{
    const pal=bench?['#152336','#154955','#196468','#064150','#db9238','#ffe39c']:['#42243b','#873538','#742234','#a43a33','#d08633','#ffdf80'];
    ctx.fillStyle=pal[1];ctx.fillRect(0,0,n,n);
    for(let i=0;i<19000;i++){
     ctx.fillStyle=i%2?'rgba(15,4,4,.14)':'rgba(255,216,138,.16)';
     ctx.fillRect(rnd()*n,rnd()*n,rnd()*6,1+rnd()*2)
    }
    function diamond(x,y,a,col){
     ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(x-a,y);ctx.lineTo(x,y-a);ctx.lineTo(x+a,y);ctx.lineTo(x,y+a);ctx.closePath();ctx.fill()
    }
    ctx.fillStyle=pal[0];ctx.fillRect(0,0,n,63);ctx.fillRect(0,n-63,n,63);
    for(const edge of [0,n-63]){
     for(let i=0;i<4;i++){
      ctx.fillStyle=pal[[4,3,5,4][i]];ctx.fillRect(0,edge+[0,9,17,58][i],n,i===0?8:3);
     }
     for(let j=0;j<16;j++){
      const x=16+j*32,y=edge+38;
      diamond(x,y,15,pal[4]);diamond(x,y,10,j%2?pal[3]:pal[1]);diamond(x,y,5,pal[5]);
     }
    }
    for(let j=0;j<6;j++)for(let i=0;i<8;i++){
     let x=32+i*64,y=96+j*64;
     diamond(x,y,30,pal[3]);diamond(x,y,24,pal[2]);
     diamond(x,y,18,pal[1]);diamond(x,y,7,pal[4]);
    }
   },512);
   rug.wrapS=T.RepeatWrapping;band.material.map=rug;
   const motes=texture((c,n)=>{
    const l=c.createRadialGradient(n/2,n/2,0,n/2,n/2,n*.54);
    l.addColorStop(0,'#ffffff');l.addColorStop(.11,'#fffac7e1');l.addColorStop(.32,'#ffd6546f');l.addColorStop(.62,'#ff9d1a28');l.addColorStop(1,'#ff830000');
    c.fillStyle=l;c.fillRect(0,0,n,n);
   },256);
   const disk=new T.Sprite(own(new T.SpriteMaterial({map:motes,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.97})));
   scene.add(disk);
   const beams=[];
   for(let i=0;i<7;i++){
    
    const light=texture((c,n)=>{
     const l=c.createLinearGradient(0,0,0,n);l.addColorStop(0,'#ffe7aaba');l.addColorStop(.7,'#ffce6d70');l.addColorStop(1,'#ffbd6500');
     c.fillStyle=l;c.beginPath();c.moveTo(n*.46,0);c.lineTo(n*.54,0);c.lineTo(n,n);c.lineTo(0,n);c.fill()
    },64);
    const shaft=new T.Sprite(own(new T.SpriteMaterial({map:light,transparent:true,opacity:.08,blending:T.AdditiveBlending,depthWrite:false})));
    shaft.material.rotation=.3+rnd()*.47;
    scene.add(shaft);beams.push(shaft)
   }
   const uv=new T.Vector3();
   function skyLock(o,x,y,d){
    uv.set((2*x-1)*f*cam.aspect*d,(1-2*y)*f*d,-d);
    uv.applyQuaternion(cam.quaternion);o.position.copy(cam.position).add(uv)
   }
   function layout(){
    const begin=point(.5,horizon+.006),end=point(.5,1.36),across=span(.654);
    frame.position.z=(begin.z+end.z)/2;
    frame.scale.set(across,1,end.z-begin.z);
    if(!bench)frame.visible=false;
    const height=Math.min(.42,.56*cam.aspect)*2*f*(dist*.39);
    skyLock(disk,wide?.235:.176,wide?.07:.091,dist*.39);
    disk.scale.setScalar(height);
    for(const [i,b] of beams.entries()){
     skyLock(b,(wide?.235:.261)+.03*(i-3)+.158/max(cam.aspect,.8),.26,dist*.405);
     b.scale.set(height*(.178+i*.017),height*1.84,1);
    }
   }
   function step(t,stage){
    const night=bench?stage>=9:stage===8||stage===9;
    disk.material.opacity=noon?.10:night?.39:.67+.09*sin(.96*t);
    for(const [i,b] of beams.entries())b.material.opacity=night?.018:.043+.022*sin(t*.7+i*3)
   }
   return {layout,step}
  }
  const finish=artisans();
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
    const shade=[0x0a5240,0x269d55,0x537f24,0xa5c926][i%4];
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
   const x=rnd()*27-13.5,h=.12+rnd()*.34+abs(sin(x*1.2))*.19;
   const r=.84+rnd()*.54,d=-1.4-rnd();
   const mountain=group(back,x*.73,-.26,d);mountain.rotation.z=rnd()*.5-.25;
   for(let k=0;k<5;k++){
    const rr=r*(1-.11*k);
    const b=rock(mountain,[0x467585,0x356c76,0x4c8d87,0x668d52,0x8aaa49][k],0,h*(.056+k*.207),0,rr,h*(k===4?.17:.24),rr*.83);b.rotation.y=rnd()*.38
   }
  }
  for(let j=-13;j<=13;j++)if(abs(j)>2)camp(j*.61+rnd()*.12,-.3-rnd()*.26,.27+rnd()*.26);
  for(const x of [-6,-4,-2.73,-1.65,-1.36,1.31,1.91,2.63,3.2,4.44,6.2])palm(x,-.28,.67+rnd()*.72,x<0?.22:-.19);
  freeze(back);
  // A shallow inlet separates the workbench from the village. The reflection
  // uses the same crop of the summer sky as the background, with moving ripples.
  const inlet=group();
  const shimmer=own(new T.ShaderMaterial({
   side:T.DoubleSide, uniforms:{wind,cloud:{value:noon?.texture||soft},crop:noon?.uniforms?.skyRect||{value:new T.Vector4(0,0,1,1)}},
   vertexShader:`varying vec2 p;
   void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 p;
   uniform sampler2D cloud;uniform vec4 crop;uniform float wind;
   void main(){
    vec2 u=vec2(p.x,1.-p.y);
    float t=wind*1.26;
    float r=sin(54.*u.y+9.1*u.x+t)+.55*cos(134.*u.y+27.*u.x+t*1.7)+.46*sin(93.*u.y-13.*u.x-t);
    float s=sin(192.*u.y+28.*u.x+t)+cos(107.*u.y-14.*u.x+t);
    vec2 uv=crop.xy+crop.zw*vec2(u.x+.014*r,.79+.168*u.y+.016*r);
    vec3 reflection=texture2D(cloud,clamp(uv,.01,.99)).rgb;
    vec3 blue=mix(vec3(.02,.32,.47),vec3(.035,.69,.72),u.y);
    blue=mix(blue,reflection,.33+.08*r);
    float gleam=exp(-24.*pow(abs(u.x-.20+.071*r),2.));
    blue+=smoothstep(1.51,1.97,r)*vec3(.28,.37,.41)+(.89*gleam+.16)*smoothstep(1.34,1.8,s);
    gl_FragColor=vec4(blue,1.);
   }`
  }));
  const pool=mesh(inlet,planeG,shimmer);pool.rotation.x=-PI/2;
  const sails=many(3,i=>{
   const p=group(inlet);
   ball(p,0x4c3033,0,0,0,.39,.046,.08);
   box(p,0x854934,0,.24,0,.012,.49,.012);
   const sail=keep(new T.BufferGeometry());
   sail.setAttribute('position',new T.Float32BufferAttribute([-.286,.063,0,-.017,.449,0,-.017,.052,0,.015,.315,0,.211,.059,0,.015,.055,0],3));
   sail.computeVertexNormals();mesh(p,sail,glint(i===2?0xffc779:0xfffdf2));
   p.rotation.x=-beta*.6;return p
  });
  // A batched stand of shoreline reeds, lit by the water. The upper blades
  // and palm fronds move in travelling gusts. No per-plant frame calls.
  const lush=group(scenery);
  for(let i=0;i<112;i++){
   const x=(i%2?1:-1)*(.63+rnd()*4.33),z=.02+rnd()*.32;
   for(let j=0;j<4;j++){
    const y=.039+rnd()*.085;
    const a=rock(lush,[0x1c634a,0x519f37,0x89bd28,0xd0d749][j],x,y*.42,z,.014,y,.021);
    a.rotation.set(.14+rnd()*.98,0,(rnd()-.5)*1.64);
   }
   if(i%3===0)rock(lush,i%2?0xffeffe:0xffc13b,x,.122,z,.029,.019,.027)
  }
  freeze(lush);
  // Each swallow banks as its joined primaries lift above the head.
  const tips=keep(new T.BufferGeometry());
  tips.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.49,.27,0,.49,.018,0,.49,.018,0,.49,.27,0,1,.17,.17,.49,.018,0,.76,.138,.08,.89,.083,.126],3));
  const feathers=glint(0x143f5b),belly=glint(0xd2f7ff);
  const birds=many(6,i=>{
   const o=group();
   ball(o,feathers,0,0,0,.097,.092,.286);
   ball(o,belly,0,-.051,.078,.082,.064,.139);
   const wings=[-1,1].map(side=>mesh(o,tips,feathers,0,0,0,side,1,1));
   return {o,wings}
  });
  const fly=new T.Vector3();
  for(const node of [back,lush]){
   const material=node.children.find(m=>m.isMesh&&m.material.vertexColors).material;
   material.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind;shader.uniforms.breeze={value:node===back?.84:.015};
    shader.vertexShader='uniform float wind,breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float sw=smoothstep(breeze,breeze+.32,position.y);
     transformed.x+=sw*(.024*sin(2.45*wind+position.x*4.)+.012*sin(6.*wind+position.z*24.));`);
   }
  }
  ground.material.onBeforeCompile=shader=>{
   shader.uniforms.wind=wind;
   shader.vertexShader='varying vec2 hvUv;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n hvUv=uv;');
   shader.fragmentShader='uniform float wind;varying vec2 hvUv;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float x=hvUv.x,y=hvUv.y;
    float shade=smoothstep(.1,.94,.55+.37*sin(12.*x-9.*y+.61*wind)+.22*sin(23.*x+17.*y+.96*wind));
    diffuseColor.rgb*=mix(vec3(.56,.69,.92),vec3(1.25,1.18,1.),.33+.67*shade);`);
  };
  // Tiny chimney smoke and pollen traverse the shade. These never enter saved state.
  const flecks=many(42,i=>{const m=mesh(decor,rockG,i%2?spark:light);m.scale.setScalar(.012+rnd()*.016);return m});
  const track=group(),sides=group(track);
  for(const sign of [-1,1])for(let i=0;i<45;i++){
   const x=sign*(bench?.994:.93+rnd()*.12),z=.015+i*.0182;
   if(bench){
    box(sides,0xc7984a,x,.001,z,.018,.008,.014).rotation.y=PI/4;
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
   const q=point(.5,bench?.332:.924);
   band.position.set(0,.012,q.z);band.scale.set(v*1.08,bench?.65:.85,1);
   band.material.map.repeat.x=max(2,round(cam.aspect*4));
   scenery.position.copy(a);scenery.scale.setScalar((bench?.596:.683)*clamp(cam.aspect+.61,.97,1.26));
   const bank=point(.5,horizon-(bench?.063:.058));
   scenery.position.copy(bank);
   pool.position.set(0,-.011,(a.z+bank.z)/2);
   pool.scale.set(span(horizon-.08)*1.06,a.z-bank.z+.16,1);
   for(const [i,p] of sails.entries())p.scale.setScalar(span(horizon)*[.114,.071,.068][i]);
   finish.layout();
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
   sun.position.x=stage-5.5;scene.fog.color.setHex(night?0x514a87:dusk?0xff935b:0xc6faff);
   if(noon){
    skyLight.color.setHex(0xdceeff);skyLight.groundColor.setHex(0xc78e72);
    rim.color.setHex(0xffface);skyLight.intensity=.56;
    sun.color.setHex(0xfff7e9);scene.fog.color.setHex(0xa4e1f4);
    scene.fog.density=bench?.010:.012;
   }
  }
  const tools={root,canvas,head,sub,msg,tag,on,toast,reduce,scene,group,mesh,box,ball,rock,tube,hoop,shadow,glow,spray,mat,own,glint,texture,freeze,point,span,light,spark,rnd,planeG,rockG,sky};
  let game;
  function destroy(){
   events.abort();watch.disconnect();game?.destroy?.();
   noon?.dispose();
   for(const list of [geos,mats,maps])for(const x of list)x.dispose();
   renderer.dispose();renderer.forceContextLoss();root.remove()
  }
  let age=0,lastDraw=0;
  function tick(dt){
   if(host.inert)return;
   age+=dt;shift(api.stage());game.update(dt,age);finish.step(reduce?0:age,api.stage());
   if(dt>0&&age-lastDraw<1/49)return;lastDraw=age;
   wind.value=reduce?0:age;noon?.update(wind.value);
   for(const [i,{o,wings}] of birds.entries()){
    const t=wind.value,phase=i*2.431,d=dist*.41;
    const u=((t*.055+i*.077+.16)%1.58)-.14;
    const v=(wide?.102:.127)+.015*sin(t*.86+phase)+.013*cos(phase);
    fly.set((2*u-1)*f*cam.aspect*d,(1-2*v)*f*d,-d);
    o.position.copy(cam.position).add(fly.applyQuaternion(cam.quaternion));
    o.quaternion.copy(cam.quaternion);o.rotateZ(.146*sin(t*.84+phase));
    o.scale.setScalar(min(.019,.032*cam.aspect)*f*d*(i%3===0?1.52:.91));
    for(const [j,p] of wings.entries())p.rotation.z=(j?1:-1)*(.275*sin(t*5.3+phase)+.084)
   }
   for(const [i,p] of sails.entries()){
    const v=horizon-(bench?.026:.028)-i*.01;
    p.position.copy(point([.69,.28,.54][i]+.085*sin(.137*wind.value+i),v));p.position.y=.007;
    p.rotation.z=.039*sin(wind.value*1.7+i*3)
   }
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
 // Wind, canvas and the explorer use the same game clock as the food and the tools.
 function campLife(g,s,workshop){
  const root=g.group(),actor=g.group(),shade=g.shadow(actor,0,.041,.02,.52,.21);
  const kid=window.BO3D?.models?.trioKid?.(['choeon','hyu','onwoo'][s.kid]||'choeon',{lite:true});
  actor.visible=!!kid;
  if(kid){
   kid.group.scale.setScalar(1/kid.size.height);actor.add(kid.group);
   kid.group.rotation.y=workshop?.54:0;
   for(const prop of Object.values(kid.parts.props))prop.visible=false;
  }
  function cleanup(){
   const seen=new Set();
   kid?.group.traverse(o=>{
    for(const mat of [].concat(o.material||[]))if(!seen.has(mat)){mat.map?.dispose();mat.dispose();seen.add(mat)}
    if(o.geometry&&!seen.has(o.geometry)){o.geometry.dispose();seen.add(o.geometry)}
   })
  }
  const waves=[];
  for(const side of [-1,1]){
   const pole=g.group(root),base=g.group(pole),h=.83;
   g.tube(base,0x462017,0,h*.5,0,.021,.026,h);
   g.rock(base,0xffb72f,0,h,0,.048,.079,.048);
   for(let j=0;j<7;j++)g.tube(base,j%3?0x00666b:0xe49523,0,.34+j*.017,0,.028,.028,.019,9);
   g.box(base,0x803c16,-side*.102,h-.04,0,.254,.018,.024);
   g.rock(base,0xfdb62a,-side*.229,h-.038,0,.022);
   g.freeze(base);
   const banner=g.group(pole,-side*.029,h-.061,0);
   const ribbons=many(10,j=>{
    const col=j===0||j===9?0xf5af31:side<0?0x037480:0xad2719;
    const strip=g.group(banner,-side*.017*j,0,0);
    const len=.311+(.5-abs((j-4.5)/9))*.119;
    g.box(strip,col,0,-len*.5,0,.018,len,.009);
    for(let k=0;k<2;k++)g.box(strip,k?0xe18a19:0xffce60,0,-len+.014+k*.018,0,.018,.009,.013);
    const diamond=.092-abs(j-4.5)*.021;
    if(diamond>0){
     g.box(strip,0xffc149,0,-.132,.005,.018,diamond,.01);
     if(diamond>.051)g.box(strip,0xfbf5af,0,-.132,.008,.018,diamond-.042,.013)
    }
    g.freeze(strip);return strip
   });
   waves.push({pole,ribbons,side})
  }
  // A woven shade cloth overhead catches the light in each corner.
  const veil=g.texture((ctx,n)=>{
   const path=(x0,y0,x1,y1,thickness,c)=>{
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);
    ctx.lineWidth=thickness;ctx.strokeStyle=c;ctx.stroke()
   };
   for(let j=0;j<3;j++){
    const width=n*.4,xx=width*.6,yy=-.006*n;
    const a=.05+j*.71;
    for(let k=0;k<20;k++){
     const d=k/20;
     const x=xx+width*d*cos(a),y=yy+width*d*sin(a);
     path(xx,yy,x,y,2,'#753d24aa');
     for(const q of [-1,1]){
      const b=.137*n*sin(PI*d)*q;
      path(x,y,x-b*sin(a)+width*.07,y+b*cos(a),4,'#522d2688')
     }
    }
   }
   ctx.globalCompositeOperation='destination-in';
   const gr=ctx.createLinearGradient(0,0,0,n);
   gr.addColorStop(0,'#fff');gr.addColorStop(.5,'#fff0');ctx.fillStyle=gr;ctx.fillRect(0,0,n,n);
  },384);
  const canopy=g.own(new T.MeshBasicMaterial({map:veil,transparent:true,opacity:.34,depthWrite:false}));
  const shadows=[-1,1].map(side=>{
   const a=g.mesh(root,g.planeG,canopy);a.rotation.set(-PI/2,0,0);a.scale.set(2,2,1);return a
  });
  const fire=g.own(new T.SpriteMaterial({map:g.texture((c,w)=>{
   const grad=c.createRadialGradient(64,64,0,64,64,64);
   for(const [v,k] of [[0,'white'],[.087,'#fffeca'],[.21,'#ffbd4499'],[1,'#ff862100']])grad.addColorStop(v,k);
   c.fillStyle=grad;c.fillRect(0,0,w,w)
  },128),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  const glow=many(13,i=>{let a=new T.Sprite(fire);root.add(a);return a});
  function layout(w,h,wide){
   for(const [i,{pole,side}] of waves.entries()){
    const pos=g.point(.5+side*(wide?.398:.411),workshop?.335:.292),k=g.span(.28);
    pole.position.copy(pos);pole.scale.setScalar(k*(wide?.071:.286));
    const shade=shadows[i];
    shade.position.copy(g.point(.5+.49*side,.47,.046));shade.scale.setScalar(k*(wide?.51:1.02));
   }
   actor.position.copy(g.point(workshop?(wide?.344:.16):.5,workshop?(wide?.77:.743):.931));
   actor.scale.setScalar(workshop?min(g.span(.728)*(wide?.141:.399),3.36):min(g.span(.91)*.247,2.08));
   for(const [i,f] of glow.entries()){
    f.position.copy(g.point((i*.618+.073)%1,.26+.03*sin(i*1.7),.13));
    f.scale.setScalar(.68)
   }
  }
  function update(dt,t,wind=0,speed=0){
   for(const {side,ribbons} of waves)for(const [j,l] of ribbons.entries()){
    l.rotation.set(-.23+.18*sin(t*4+side*2+j*.21),0,side*.14+.09*sin(t*2+j*.39)+wind*.41)
   }
   for(const [i,shadow] of shadows.entries())shadow.rotation.z=(i?-.46:.67)+.05*sin(t*.92+i*2);
   for(const [i,f] of glow.entries())f.scale.setScalar((.32+.29*sin(t*1.41+i*3.31))*(i%3===0?1.6:1));
   kid?.update(g.reduce?0:dt,speed);
  }
  return {kid,actor,layout,update,cleanup}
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
  const life=campLife(g,s,true);
  const pace=g.tag('hv-rhythm'),runway=g.tag('hv-track','','div',pace),needle=g.tag('hv-needle','','i',runway);
  const bonusTag=g.tag('hv-caption','금빛에 맞춰 톡','div',pace);
  const cartTag=g.tag('hv-cart'),cart=g.group(),axle=g.group(cart),warms=g.group(cart);
  const banner=g.tag('hv-parcel','수레 출발!');
  banner.hidden=pace.hidden=true;
  let departure=0,slide=0;
  const wheels=[-1,1].map(side=>{
   const wheel=g.group(cart,side*.911,.359,0);
   const tire=g.group(wheel);tire.rotation.z=PI/2;
   g.hoop(tire,0x301c10,0,0,0,.354,.054);
   g.hoop(tire,0xf9b52b,0,0,0,.33,.032);
   g.tube(tire,0x442315,0,0,0,.103,.103,.218,16);
   g.ball(tire,0xf4c141,0,-side*.099,0,.089);
   for(let j=0;j<6;j++)g.box(tire,0xaf5b23,0,0,0,.675,.053,.03).rotation.y=j*PI/6;
   g.freeze(tire);return wheel
  });
  g.shadow(cart,0,.039,0,2.21,2.431);
  g.box(axle,0x743311,0,.342,0,2.11,.119,.085);
  g.box(axle,0x4d2012,0,.474,0,1.88,.23,1.474);
  for(const q of [-1,1]){
   g.box(axle,0x8e361a,q*.6,.355,1.06,.116,.109,1.08);
   g.box(axle,0xfebb47,q*.6,.361,1.496,.151,.132,.201);
   g.box(axle,0x0c7877,0,.468,q*.741,1.87,.15,.061);
   g.box(axle,0xffba31,0,.59,q*.703,1.89,.042,.134);
   for(const k of [-1,1]){
    g.box(axle,0x613018,q*.86,.745,k*.633,.101,.741,.132);
    g.rock(axle,0xf8b12d,q*.86,1.146,k*.633,.091,.12,.091)
   }
   for(let k=0;k<2;k++)g.box(axle,0xb76525,q*.887,.69+k*.235,0,.058,.12,1.4);
   for(let k=0;k<7;k++)g.rock(axle,0xffde83,(k-3)*.261,.472,q*.786,.051,.066,.027)
  }
  g.freeze(axle);
  const cargo=many(12,i=>{
   const layer=floor(i/4),b=g.group(warms,(i%2-.5)*.779,.717+layer*.249,(floor(i/2)%2-.5)*.59);
   g.box(b,0x963d16,0,0,0,.754,.231,.566);
   g.box(b,i%3===0?0xffb44a:0xe88739,0,.103,0,.725,.046,.545);
   for(let x=0;x<5;x++)g.rock(b,x%2?0xbc6421:0xffce72,g.rnd()*.61-.341,.132,g.rnd()*.48-.24,.038,.019,.026);
   g.freeze(b);return b
  });
  const stamp=g.group(),hammer=g.group(stamp);
  g.tube(hammer,0x4d2218,.654,.155,0,.072,.076,1.48,10).rotation.z=PI/2;
  g.box(hammer,0xaf561f,0,.092,0,.756,.733,.57);
  for(const d of [-1,1]){
   g.box(hammer,0x106761,0,.093+d*.227,0,.771,.136,.606);
   g.box(hammer,0xf2ae48,0,.094+d*.311,0,.782,.047,.629);
   g.box(hammer,0xffc761,0,.093,d*.312,.162,.163,.032).rotation.z=.785;
  }
  for(let j=0;j<6;j++)g.tube(hammer,j%2?0xf6ab31:0x0a6064,.91+j*.082,.155,0,.099,.099,.09,8).rotation.z=PI/2;
  g.freeze(hammer);stamp.visible=false;
  let aim=0,hitTime=0;
  const wet=g.hoop(v,g.spark,0,.829,0,.69,.025);
  const splash=many(10,j=>{
   const a=tau*(j/10);
   return g.rock(v,j%2?0xe98127:0xffc443,.77*cos(a),.849,.77*sin(a),.09,.109,.077)
  });
  // Only the second and later batches offer a timing challenge. It is always optional.
  const beat=()=>.5+.488*sin((api.time()-(s.mixStart||0))*(2.34+stage*.09)-PI/2);
  const golden=()=>abs(beat()-.5)<=.19;
  function loadCargo(){for(const [i,b] of cargo.entries())b.visible=i<(departure>0?12:api.score()%12)}
  function impact(i){
   aim=i;hitTime=.38;life.kid?.act('press');
   const p=forms[i].p;g.spray(p.position.x,p.scale.x*.85,p.position.z,8,.79)
  }
  function ship(){
   if(!g.reduce)departure=1.85;
   life.kid?.act('wave');life.kid?.express('smile',1.6);
   g.spray(cart.position.x,cart.position.y+.64,cart.position.z,16,.56)
  }
  function setCart(){
   const wide=rect.wide,scale=g.span(.70);
   cart.position.copy(g.point(wide?.665:.854,wide?.664:.651));
   cart.scale.setScalar(min(wide?1.14:.84,scale*(wide?.068:.096)));
   cart.rotation.y=-.88;
   cartTag.style.left=wide?'67%':'85%';
   cartTag.style.top=wide?'84%':'73%';
  }
  function smithy(dt,t){
   life.update(dt,t);
   if(life.kid){
    const bone=life.kid.parts;
    bone.head.rotation.x-=.506;
    life.kid.group.rotation.x=-.128;
    life.kid.group.rotation.y=.439;
    bone.head.rotation.y+=.099*sin(2*t);
   }
   if(departure>0){
    departure=max(0,departure-dt);
    const a=1-departure/1.85;
    if(a<.24)slide=0;
    else if(a<.63)slide=((a-.24)/.39)**2;
    else slide=-(((1-a)/.37)**2);
    setCart();cart.position.z+=slide*g.span(.56)*.905;cart.position.x-=slide*g.span(.56)*.45;
    if(a>.63)for(const [j,b] of cargo.entries())b.visible=j<api.score()%12;
    for(const q of wheels)q.rotation.x=t*8
   }
   banner.hidden=departure<=.45||!pace.hidden;
   stamp.visible=!g.reduce&&hitTime>0;
   if(hitTime>0){
    const a=1-hitTime/.38,where=forms[aim].p,span=where.scale.x;
    stamp.position.copy(where.position);
    stamp.position.y=span*(.93+1.542*abs(.28-a)**1.55+.89*max(0,1-a*4.2));
    stamp.scale.setScalar(span*1.019);
    stamp.rotation.z=.117+.59*max(0,.37-a)*-3;
    if(aim===level()[3]-1)stamp.rotation.y=PI;else stamp.rotation.y=0;
    hitTime=max(0,hitTime-dt);
   }
   if(!pace.hidden){
    if(bonusTag.dataset.last!==String(s.knead>=level()[4]-1)){
     bonusTag.dataset.last=String(s.knead>=level()[4]-1);
     bonusTag.textContent=s.knead>=level()[4]-1?'금빛에서 톡! +2장':'계속 저어 봐요';
    }
    needle.style.left=beat()*100+'%';
    const now=golden();pace.classList.toggle('hv-ready',now);
    if(g.reduce&&s.knead>=level()[4]-1)bonusTag.textContent=now?'지금 톡!':'금빛에 맞춰 톡!';
   }
   const wave=spinning>0&&s.phase===1&&!g.reduce;
   wet.visible=wave;wet.scale.setScalar(.52+(1-spinning)*.67);
   for(const [j,d] of splash.entries()){
    d.visible=wave;
    if(wave){
     const a=j*tau/10+t*5;
     d.position.set(.671*cos(a),.82+max(0,sin(t*11+j))*spinning*.318,.69*sin(a));
     d.scale.setScalar(.043+spinning*.039)
    }
   }
  }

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
   const large=wide?min(2.13,g.span(.55)*.112):min(1.52,scale*.179);
   arrange({p:v,b:mix},.5,wide?.64:.655,large,wide?.38:.52,wide?.64:.243,wide?-.035:-.027);
   life.layout(w,h,wide);setCart()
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
   loadCargo();
   cartTag.textContent=floor(api.score()/12)?(floor(api.score()/12)+1)+'호 '+api.score()%12+'/12':'수레 '+api.score()%12+'/12';
   pace.hidden=!s.batches||s.phase!==1;
   mix.firstChild.hidden=!pace.hidden;
   if(!pace.hidden){
    api.hint('금빛 칸에서 저어 봐요! 마지막에 맞히면 +2장!');
   }
  }
  function take(b,n=1){
   if(!b||b.disabled||b.hidden||g.root.parentElement.inert||api.time()>=600)return;
   const before=api.score();
   if(s.phase===0){
    const k=+b.dataset.mat,m=mats[k];
    if(!m||!need(k)||!allowed(k))return;
    s.got[k]|=1<<many(level()[k],i=>i).find(i=>!(s.got[k]&(1<<i)));
    life.kid?.act('reach');m.lift=.24;const flight=streams[k+3*(seq++%3)];
    flight.life=.44;flight.from.copy(m.p.position);flight.from.y=m.p.scale.x;flight.p.visible=true;
    if(!need(k))api.fx('good');
    if(need(0)+need(1)+need(2)===0){s.phase=1;s.mixStart=api.time()}
   }else if(s.phase===1){
    if(b!==mix)return;
    s.knead=min(level()[4],s.knead+n);spinning=min(1.2,spinning+.48*n);
    if(s.knead>=level()[4]){
     s.gilt=s.batches>0&&golden();life.kid?.act('press');
     if(s.gilt){g.toast('황금 반죽! 완성하면 +2장');life.kid?.express('smile',.8)}
     api.fx('good');s.phase=2;g.spray(v.position.x,v.scale.x,v.position.z)
    }
   }else{
    const k=+b.dataset.form,m=forms[k];if(!m||s.done&(1<<k))return;
    if(next()!==k){s.clean=false;s.chain=0}
    s.done|=1<<k;m.lift=.29;impact(k);
    if(next()===undefined){
     const extra=(s.clean?(s.chain>=5?3:s.chain>=2?2:1):0)+(s.gilt?2:0);
     s.gilt=false;life.kid?.express('smile',1);
     api.add(1+extra);api.fx('win');s.batches++;if(s.clean)s.chain++;
     s.best=max(s.best,s.chain);
     g.toast(level()[3]+'장 완성!'+(extra?'  보너스 +'+extra+'장':''));
     reset();layout(rect.w,rect.h,rect.wide)
    }else{api.add(1);api.fx('good')}
   }
   if(floor(api.score()/12)>floor(before/12))ship();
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
  return {layout,destroy:life.cleanup,update(dt,t){
   if(stage!==api.stage()){
    stage=api.stage();if(!s.phase&&!s.got.some(Boolean)){reset();layout(rect.w,rect.h,rect.wide)}
    show()
   }
   if(g.reduce)t=0;
   smithy(dt,t);spinning=max(0,spinning-dt);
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
 // True perspective run on the open ground. The runner stays near the
 // origin. Six independent stretches scroll past without moving saved items.
 function dawn(g){
  const {scene,cam}=g,leaf=0x548530,gold=0xffc641,rand=g.rnd,pick=a=>a[floor(rand()*a.length)];
  const clock={value:0},sun={value:.29},travel={value:0},tracks={value:new T.Vector4(0,0,0,0)},head={value:new T.Vector4()};
  const uniforms={clock,sun,travel,tracks,head};
  const grain=`uniform float clock,sun,travel;uniform vec4 tracks,head;
    float hash(vec2 p){
     vec3 q=fract(p.xyx*vec3(.1737,.1394,.1571));q+=dot(q,q.zyx+23.97);return fract((q.x+q.y)*q.z);
    }
    float noise2(vec2 p){
     vec2 u=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(u),hash(u+vec2(1.,0.)),f.x),mix(hash(u+vec2(0.,1.)),hash(u+1.),f.x),f.y);
    }`;
  const tint=`vec3 tint(vec3 c,float d) {
   vec3 hot=c*vec3(1.097,.81,.684)+vec3(.092,.027,.034);
   vec3 fog=mix(vec3(.82,.911,.981),vec3(1.,.721,.465),sun);
   return mix(mix(c,hot,sun),fog,.929*smoothstep(26.,68.,d));
  }`;
  const floorMat=g.own(new T.ShaderMaterial({uniforms,
   vertexShader:`varying vec3 v;
    void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
   fragmentShader:grain+tint+`
   varying vec3 v;
   void main(){
    vec2 p=v.xz-vec2(0.,travel);
    float r=abs(v.x);
    float fine=noise2(p*17.2),grit=noise2(p*3.14),slope=noise2(p*.56);
    float shore=smoothstep(2.49,4.82,r+(slope-.5)*2.72+.27*grit);
    float shine=noise2(p*vec2(1.41,5.22)+vec2(clock*.51,clock*.38));
    float pools=smoothstep(.58,.894,slope+.117*grit+.041*fine);
    vec3 sand=mix(vec3(.687,.389,.225),vec3(1.,.843,.532),slope*.51+.27*fine+.33*grit);
    sand*=.94+.05*sin(24.*p.y+4.*sin(p.x*1.97)+.78*grit)+.039*cos(p.y*4.11);
    vec3 edge=mix(vec3(.155,.286,.128),vec3(.642,.765,.24),slope*.67+fine*.39);
    vec3 wet=mix(vec3(.126,.493,.594),vec3(.751,.961,1.),shine*shine+.13);
    wet+=.44*smoothstep(.75,.94,shine+.124*grit);
    vec3 soil=mix(sand,edge,shore);
    soil=mix(soil,wet,pools*smoothstep(1.31,3.1,r));
    soil*=1.-.18*smoothstep(.54,.81,noise2(p*.23+clock*.031));
    float x=v.x/tracks.z;float h=abs(fract(x+tracks.w*.5)-.5);
    float road=(1.-smoothstep(3.46,3.66,r))*(1.-smoothstep(13.,25.,-v.z));
    float dash=smoothstep(.4,.46,h);
    soil=mix(soil,vec3(.592,.351,.152),dash*.27*road);
    float center=abs(v.x-tracks.x)/tracks.z;
    float gap=abs(v.x-tracks.y)/tracks.z;
    float band=1.-smoothstep(.32,.474,center);
    float side=1.-smoothstep(.018,.045,abs(center-.416));
    vec3 color=head.x>.5?vec3(1.,.168,.059):vec3(.16,1.,.951);
    float u=fract((-v.z+travel)*.791-abs(v.x-tracks.y)*.32);
    float trails=smoothstep(.66,.83,u)*(1.-smoothstep(.87,1.,u))*(1.-smoothstep(.26,.37,gap));
    float alive=smoothstep(-1.,1.,-v.z)*(1.-smoothstep(13.,28.,-v.z));
    soil=mix(soil,vec3(.138,.814,.841),.184*road*band);
    soil+=road*vec3(.073,.226,.177)*side;
    soil=mix(soil,color,alive*trails*.81*head.y);
    soil+=.147*color*head.y*alive*(1.-smoothstep(.1,.31,gap));
    soil*=1.-.44*(1.-smoothstep(.28,1.4,length(vec2(v.x-tracks.x,v.z*.82))));
    gl_FragColor=vec4(tint(soil,length(v-cameraPosition)),1.);
   }`
  }));
  g.mesh(scene,g.planeG,floorMat,0,0,-20,78,84,1).rotation.x=-PI/2;
  const hillMat=g.own(new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`attribute vec2 detail;attribute vec3 dye;uniform float clock;
     varying vec3 tone,point;varying float kind,depth;
     void main(){
      vec3 p=position;kind=detail.x;tone=dye;
      float q=sin(clock*2.53+p.z*.43+p.x*.82)+.32*sin(clock*4.+2.6*p.z);
      if(kind>1.5&&kind<2.5){p.x+=.183*q*detail.y;p.z+=.114*q*detail.y;p.y+=.08*sin(clock*3.4+p.x)*detail.y;}
      if(kind>2.5&&kind<3.5){p.x+=.26*q*detail.y;p.z+=.092*q*detail.y;p.y+=.085*detail.y*sin(3.76*clock+4.3*p.z);}
      point=p;
      vec4 mv=modelViewMatrix*vec4(p,1.);depth=-mv.z;gl_Position=projectionMatrix*mv;
     }`,
    fragmentShader:grain+tint+`
     varying vec3 tone,point;varying float kind,depth;
     void main(){
      vec3 c=tone;
      vec2 st=vec2(point.x+point.z*.81,point.y);
      if(kind>5.5){
       float s=noise2(st*1.67),k=fract(point.y*.72+.67*noise2(st*.49)+s*.17);
       c*=.74+.274*s+.24*noise2(st*vec2(2.,18.))-.26*smoothstep(.88,.985,k);
       c+=vec3(.138,.084,.041)*(1.-smoothstep(.04,.164,k));
      }else if(kind>3.5){
       float s=noise2(st*vec2(7.,38.));
       c*=.65+.27*s+.21*fract(point.y*4.63+.293*sin(7.*point.z));
      }else if(kind>2.5){
       c*=.893+.094*sin(12.34*point.z+.51*sin(clock*1.11))+.161*noise2(st*53.);
      }
      if(kind>1.5&&kind<2.5)c*=.623+.511*smoothstep(.01,.48,point.y);
      if(kind>.1)c*=.64+.36*smoothstep(.01,1.547,point.y);
      gl_FragColor=vec4(tint(c,depth),1.);
     }`
  }));
  let xyz=[],rgb=[],modes=[];
  const color=new T.Color();
  function tri(hex,a,b,c,key=0,gain=1){
   const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],i=c[0]-a[0],j=c[1]-a[1],k=c[2]-a[2];
   const x=v*k-w*j,y=w*i-u*k,z=u*j-v*i;
   const lum=abs((-.44*x+.78*y+.39*z)/(sqrt(x*x+y*y+z*z)||1));
   const l=(key===2?.69+.42*lum:.7+.40*lum)*gain;
   color.setHex(hex);
   for(const p of [a,b,c]){xyz.push(p[0],p[1],p[2]);rgb.push(color.r*l,color.g*l,color.b*l);modes.push(key,p[3]||0)}
  }
  const quad=(c,a,b,d,e,m=0,k=1)=>{tri(c,a,b,d,m,k);tri(c,a,d,e,m,k)};
  function pack(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   g.setAttribute('dye',new T.Float32BufferAttribute(rgb,3));
   g.setAttribute('detail',new T.Float32BufferAttribute(modes,2));
   xyz=[];rgb=[];modes=[];g.computeBoundingSphere();return g
  }
  function box(c,x,y,z,w,h,d,m=0,taper=1){
   const ring=(v,f)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,k])=>[x+i*w*.5*f,v,z+k*d*.5*f]);
   const a=ring(y,1),b=ring(y+h,taper);
   for(let k=0;k<4;k++)quad(c,a[k],a[(k+1)%4],b[(k+1)%4],b[k],m,[.77,.69,1,1.11][k]);
   quad(c,...b,m,1.1)
  }
  const axes=(x,y,z,r,d,count,h=0)=>Array.from({length:count},(_,i)=>[x+r*cos(i*tau/count),y,z+d*sin(i*tau/count),h]);
  function tube(c,x,y,z,r,h,s=r,n=8,m=0){
   const a=axes(x,y,z,r,r,n),b=axes(x,y+h,z,s,s,n);
   for(let i=0;i<n;i++)quad(c,a[i],a[(i+1)%n],b[(i+1)%n],b[i],m);
   if(s>.018)for(let i=1;i<n-1;i++)tri(c,b[0],b[i],b[i+1],m);
  }
  function palm(x,z,h,lean,low=false){
   const span=h*.277+.326,dir=rand()*tau;
   const point=(f,i)=>[x+lean*f*f+cos(i*tau/8)*(.142-.052*f),h*f,z+.542*sin(f*PI)+sin(i*tau/8)*(.142-.052*f)];
   const cuts=low?3:6;
   for(let j=0;j<cuts;j++){
    const a=j/cuts,b=(j+1)/cuts;
    for(let i=0;i<8;i++)quad(i%2?0xb67b4d:0x966139,point(a,i),point(a,i+1),point(b,i+1),point(b,i),4);
   }

   const cx=x+lean;
   for(let j=0;j<(low?9:12);j++){
    const angle=j*2.39986+dir,dx=cos(angle),dz=sin(angle),tilt=.11+j*.047;
    const length=span*(.784+.31*rand())*(1.18-.312*tilt);
    const stem=(v,side=0,off=0,w=0)=>[cx+dx*length*v+side*dz,h+span*(v*tilt*1.54-.988*v*v)+off,z+dz*length*v-side*dx,w];
    const cnt=low?4:9;
    const shadeA=pick([0x18472a,0x286633,0x3b742d,0x517c25]),shadeB=pick([0xa7b934,0x76b633,0x519537]);
    for(let k=0;k<cnt;k++){
     const f=k/cnt,v=(k+1)/cnt;
     const l=span*.215*(.173+.85*sin(v*PI*.93))*(1.21-f*.5);
     const a=stem(f,0,0,f),b=stem(v,0,0,v),col=k<cnt*.47?shadeA:shadeB;
     for(const d of [-1,1]){
      const tip=stem(v+.061,d*l,-l*(.55+rand()*.49),v+.3);
      if(low)tri(col,a,tip,b,2);
      else{
       const edge=stem(f+.111,d*l*.738,-l*.31,f+.22);
       quad(k%5?col:0x83ac2d,a,b,tip,edge,2,.92+rand()*.26);
      }
     }
    }
   }
   if(!low)for(let i=0;i<3;i++){
    const u=i*2.39;
    tube(i%3?0xc7791c:0x944317,cx+.246*cos(u),h-.475-rand()*.159,z+.24*sin(u),.064,.49,.128,5);
   }
  }
  function tuft(x,z,h,flower=false,low=false){
   const count=low?7:9;
   const palette=[0x607f2f,0x356832,0x7d992e,0x4e8a28,0x387532,0xaac13e];
   for(let i=0;i<count;i++){
    const a=i*2.4+h,dx=cos(a),dz=sin(a),r=h*(.34+.62*rand()),w=.015+h*.043;
    const y=h*(.42+rand()*.52);
    const lo=[x+dz*w,.01,z-dx*w],ro=[x-dz*w,.015,z+dx*w];
    const top=[x+dx*r,y,z+dz*r,.67*h],clr=pick(palette);
    if(low||i%4===2)tri(clr,lo,ro,top,2);
    else if(i%4!==0){
     const a=[x+dx*r*.34+dz*w,.63*y,z+dz*r*.34-dx*w,.31*h];
     const b=[a[0]-2*dz*w,a[1],a[2]+2*dx*w,.31*h];
     quad(clr,lo,ro,b,a,2,.925);
     tri(clr,a,b,[top[0],y*.919,top[2],h*.911],2,1.21);
    }else{
     const m=[x+dx*r*.45+dz*w,y*.89,z+dz*r*.45-dx*w,.29*h],n=[m[0]-2*dz*w,m[1],m[2]+2*dx*w,.29*h];
     quad(clr,lo,ro,n,m,2,.925);
     tri(0x9dc646,m,n,[top[0]+.14*dx,top[1]*.81,top[2]+.14*dz,h*.79],2);
    }
   }
   if(flower){
    const color=pick([0xffdb2e,0xff6964,0xfff1c9,0xffcae8,0xde83ff]);
    for(let t=0;t<2;t++){
     const u=x+.153*cos(t*2.16),v=z+.121*sin(t*2.16),y=h*(.79+.44*rand());
     const center=[u,y,v,.46*h];
     tri(leaf,[x-.024,0,z],[x+.024,0,z],center,2);
     const radius=.056+min(h,.48)*.093;
     for(let j=0;j<6;j++){
      const dx=sin(j*tau/6),dz=cos(j*tau/6),w=radius*.36;
      const a=[u+.38*radius*dx+dz*w,y+.027,v+.38*radius*dz-dx*w,.46*h];
      const b=[a[0]-2*w*dz,a[1],a[2]+2*w*dx,.46*h];
      const c=[u+dx*radius+dz*w*.54,y+.028+.014*dz,v+dz*radius-dx*w*.54,.48*h];
      const d=[c[0]-1.08*w*dz,c[1],c[2]+1.08*w*dx,.48*h];
      tri(gold,center,a,b,2,1.25);
      quad(color,a,b,d,c,2,1.21);
     }
    }
   }
  }
  function mesa(x,z,r,h){
   const n=7+floor(rand()*3),rock=pick([0xd7804a,0xe89356,0xca793c,0xffbd79]),tilt=rand()*.6;
   const vertices=Array.from({length:n},(_,j)=>[r*cos(j*tau/n+tilt)*(.83+.27*rand()),r*sin(j*tau/n+tilt)*(.82+.27*rand()),.92+.106*rand()]);
   const contour=(v,y,w)=>[x+w*v[0]+tilt*y,y*v[2],z+w*v[1]];
   let a=vertices.map(p=>contour(p,-.35,1.28));
   for(const [y,w,c] of [[.28,1,rock],[.32,.95,0xc17649],[.59,.856,rock],[.73,.718,rock],[.923,.689,0xe19762],[1,.565,rock]]){
    const b=vertices.map(p=>contour(p,y*h,w));for(let j=0;j<n;j++){const next=(j+1)%n;quad(c,a[j],a[next],b[next],b[j],6,.852+.22*rand())}a=b
   }
   for(let i=1;i<n-1;i++)tri(cream,a[0],a[i],a[i+1],6)
  }
  const cream=0xffdf9c,red=0xbb3021,teal=0x07787a,blue=0x143765,bark=0x643016;
  function canopy(x,z,d,col){
   const height=3.318+.72*rand();
   // Tent carpets and shaded entry, with a scalloped valance catching the wind.
   const P=(u,v)=>[x+d*v*5,height-1.382*abs(u)-.106*sin(v*PI)-.212*sin(abs(u)*PI),z+2.796*u,v*.33];
   for(let i=0;i<22;i++){
    const a=i/11-1,b=(i+1)/11-1,dye=i===10||i===11?col:i%4===1?cream:i%4===2?gold:col;
    for(let j=0;j<4;j++)quad(dye,P(a,j/4),P(a,(j+1)/4),P(b,(j+1)/4),P(b,j/4),3);
    const v=P(a,0),w=P(b,0);
    tri(i%2?col:cream,v,w,[x-d*.14,(v[1]+w[1])/2-.251,z+1.398*(a+b),.47],3);
    if(abs((a+b)*.5)>.36)quad(dye,v,w,[x,.017,w[2],.32],[x,.017,v[2],.31],3);
    quad(0x391915,P(a,.82),P(b,.82),[x+4.1*d,0,w[2]],[x+4.1*d,0,v[2]]);
   }
   for(const side of [-1,1]){
    for(let j=0;j<12;j++){
     const a=P(side,j/12),b=P(side,(j+1)/12);
     quad(j%2?col:j%4?bark:cream,a,b,[b[0],.014,b[2]],[a[0],.014,a[2]],3);
    }
    for(const dz of [1.034,2.78]){
     const h=dz>2?height-1.18:height-.57;
     tube(bark,x,.01,z+side*dz,.071,h,.064,6,4);tube(gold,x,h-.153,z+side*dz,.111,.35,0,6)
    }
    const x0=x-d*.41,zz=z+side*2.341;
    tube(0xb2582d,x0,.011,zz,.204,.378,.334,8);
    tube(0xc45e27,x0,.385,zz,.331,.316,.173,8);tube(gold,x0,.609,zz,.269,.074,.239,8);
    tube(0x67281a,x0,.714,zz,.155,.04,.17);
   }
   box(blue,x,.023,z,2.7,.014,1.584);
   for(const q of [-1,1])box(gold,x,.039,z+q*.666,2.69,.009,.071)
  }
  function festival(z,base,dyed){
   for(const d of [-1,1]){
    const x=4.77*d;
    tube(bark,x,.01,z,.084,base,.066,7,4);
    tube(gold,x,base,z,.138,.331,0,7);
    for(let k=0;k<5;k++)tube(k%2?cream:dyed,x,base-.82+.157*k,z,.109,.12,.11,6);
   }
   for(let j=0;j<21;j++){
    const p=(a,y=0)=>[(a/21-.5)*9.54,base-.22-.874*sin(PI*a/21)+y,z+.085*sin(a*.71)];
    const a=p(j),b=p(j+1),c=p(j+.5,-.548);
    quad(bark,a,b,p(j+1,-.032),p(j,-.032));c.push(1);
    tri([dyed,red,cream,gold,blue][j%5],a,b,c,3);
   }
  }
  // Two distinct sun gates divide each pass. The hand-woven roof and the
  // hanging fronds share the same wind and world motion as the tents.
  function pergola(z,pigment){
   for(const d of [-1,1]){
    for(const u of [-1,1]){
     const x=d*4.23,p=z+u*1.18;
     tube(0x653024,x,0,p,.18,6.26,.125,9,4);
     tube(pigment,x,.26,p,.235,1.43,.226,9);
     for(let i=0;i<9;i++)tube(i%2?cream:gold,x,[.16,.32,.91,1.47,1.72,4.33,4.69,5.21,5.39][i],p,.23,.091,.221,9);
     tube(0xf7a126,x,5.42,p,.25,.31,.311,8);
     tube(gold,x,5.75,p,.31,.71,.006,9);
     for(let i=0;i<5;i++){
      const tip=(j)=>[x+d*(.13+.88*cos(j)),5.82+1.07*sin(j),p];
      const angle=.24+i*.68;
      tri([teal,gold,red,teal,cream][i],[x,5.72,p],tip(angle),tip(angle+.48))
     }
    }
    for(let j=0;j<4;j++){
     const x=d*(3.71+.21*j),p=z-1.1+j*.66,h=4.17+.82*sin(j*2.5);
     tube(bark,x,h,p,.028,5.81-h,.022,6);
     tube(0xaa5324,x,h-.17,p,.102,.19,.268,7);
     tube(0xffd644,x,h,p,.247,.464,.181,8);
     tube(gold,x,h+.45,p,.282,.132,.061,8);
     tube(0xff8b25,x,h-.63,p,.017,.476,.162,7)
    }
   }
   for(let i=0;i<24;i++){
    const flat=(e,j)=>[8.48*(i+e)/24-4.24,5.74-.64*abs(sin(PI*(i+e)/6))+.174*cos(j*1.34),z-1.18+j*.394,.22];
    for(let j=0;j<6;j++){
     quad([pigment,pigment,gold,cream,red,cream][i%6],flat(0,j),flat(1,j),flat(1,j+1),flat(0,j+1),3);
    }
    const a=flat(0,6),b=flat(1,6);
    tri(i%2?gold:pigment,a,b,[(a[0]+b[0])*.5,min(a[1],b[1])-.35,a[2]+.03,.81],3)
   }
  }
  function bloomBank(x,z){
   const height=.69+rand()*.77;
   for(let j=0;j<28;j++){
    const phi=j*2.4,y=height*(.55+.54*rand()),u=x+.5*sin(phi),v=z+.57*cos(phi);
    const r=.102+rand()*.13,a=[u,y,v,.56],b=[u+r*.8,y+.17,v+.12,.72],c=[u-r,y+.171,v-.05,.68];
    tri(j%2?0x559620:0x25602e,[u,.07,v],b,c,2);
    const tone=pick([0xffe6be,0xf6484e,0xe11963,0xee882c,0xffed31]);
    for(let i=0;i<4;i++){
     const p=i*PI*.5;
     tri(tone,a,[u+r*cos(p),y+r,v+r*sin(p),.58],[u+r*cos(p+.97),y+.147,v+r*sin(p+.97),.55],2,1.34)
    }
   }
  }
  const stretches=[];
  for(let k=0;k<6;k++){
   const color=[red,teal,blue,0xc46817,0x9a2b45,0x06716d][k];
   for(const d of [-1,1]){
    const gap=d===1?-1:1;
    for(let i=0;i<4;i++)mesa(d*(17.75+rand()*10),i*4.5-8,3.88+rand()*5.3,5.16+rand()*9.7);
    if(k===1||k===3||k===4)mesa(d*11.79,3*gap,4.41,5.33+5.91*rand());
    if(k!==1||d===1)canopy(d*(5.42+rand()*1.04),gap*3,d,color);
    if(k===2||k===5)canopy(d*8.67,-3*gap,d,d<0?blue:teal);
    palm(d*(4.81+rand()),-gap*2.13,5.13+2.11*rand(),-d*(.542+.82*rand()));
    palm(d*(7.82+rand()),-gap*6,6.24+rand()*2.45,-d*(.6+rand()),true);
    if(k%2===0)palm(4.93*d,6.562,5.06,-.744*d,true);
    for(let j=0;j<43;j++){
     const z=j*16/43-8,x=d*(3.64+rand()*1.6);
     tuft(x,z,.24+rand()*.583,j%6===0,j%3!==0);
     if(j%4===0){
      const r=.094+rand()*.279;
      tube(pick([0x9a6048,0x86412c,0x956036,0xc4834b]),x,-.036,z,r,r*.826,r*.647,5,6)
     }
    }
    for(let j=0;j<6;j++){
     const x=d*(5.4+rand()*4.9),z=-gap*(1.32+rand()*5.61);
     mesa(x,z,rand()*1.21+.381,.48+rand()*1.26)
    }
   }
   if(k%2===1)festival(-6.41,7.832,color);
   if(k===1||k===4)pergola(k===1?1.8:-4.6,k===1?teal:red);
   for(const d of [-1,1])for(let i=0;i<3;i++)bloomBank((4.46+rand()*.45)*d,-6.75+i*5.1+rand()*2.28);
   const m=g.mesh(scene,pack(),hillMat);m.frustumCulled=false;stretches.push(m)
  }
  // Water beads catch the light at the feet and along the edges of the path.
  const dew=new T.BufferGeometry(),v=[];
  for(let i=0;i<864;i++)v.push((rand()-.5)*11.5,(i%5===0?2.41:.264)*rand(),rand()*42);
  dew.setAttribute('position',new T.Float32BufferAttribute(v,3));
  const dewMat=g.own(new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock,travel;varying float shine;
     void main(){
      vec3 p=position;p.z=mod(p.z+travel,42.)-34.;
      float a=.5+.5*sin(clock*3.9+position.x*86.);
      float g=pow(a,3.);
      p.y+=.026*g;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((41.+95.*g)/max(1.,-mv.z),2.,17.);
      shine=(.25+.67*g)*smoothstep(1.,6.,-mv.z);
     }`,fragmentShader:`varying float shine;
     void main(){
      vec2 s=abs(gl_PointCoord-.5);
      float flare=exp(-36.*dot(s,s))+.59*exp(-34.*min(s.x,s.y)-max(s.x,s.y)*4.);
      gl_FragColor=vec4(.76,.981,1.,flare*shine);
     }`
  }));
  const sparks=new T.Points(dew,dewMat);sparks.frustumCulled=false;scene.add(sparks);
  const sky=scene.getObjectByName('Onyou • Summer');
  if(sky){
   sky.material.uniforms.dawn=sun;
   sky.material.fragmentShader='uniform float dawn;\n'+sky.material.fragmentShader.replace('gl_FragColor=vec4(rgb,summerLight);',`
    float v=smoothstep(.18,.84,rgb.r);
    vec3 rose=mix(vec3(.262,.273,.604),vec3(1.,.514,.16),v);
    rose+=vec3(.27,.46,.231)*smoothstep(.69,.96,rgb.r);
    rose+=vec3(1.,.68,.36)*.008/(.016+dot(st-vec2(.438,.768),st-vec2(.438,.768)));
    gl_FragColor=vec4(mix(rgb,rose,dawn),summerLight);`);
  }
  return {
   update(t,d,x,item,width,lanes,morning){
    clock.value=t;travel.value=d;sun.value=morning;
    tracks.value.set(x,item?.x||0,width,lanes%2);
    head.value.set(item?.stone?1:0,item?1:0,0,0);
    for(const [i,m] of stretches.entries())m.position.z=((d+96-16*i+73)%96)-73;
   },
   dispose(){dew.dispose();for(const m of stretches)m.geometry.dispose()}
  };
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
  function drift(i){
   const k=clamp((i.p-.135)/.474,0,1);
   // A crosswind changes one lane only. Always settle early enough to move the basket.
   return clamp(i.x+(i.sway||0)*sin(i.p*PI*1.2)-(i.wind||0)*(1-k*k*(3-2*k))/n(),.05,.95)
  }
  if(!s.day)Object.assign(s,{day:1,week:1,count:0,need:2,people:2,items:[],x:.5,aim:.5,combo:0,
    next:.61,mode:'field',delay:0,lastRock:false,collected:0,house:0,lastLane:-1});
  if(!Number.isInteger(s.bullseye))s.bullseye=0;
  if(!Number.isFinite(s.march))s.march=0;if(!Number.isFinite(s.wings))s.wings=0;
  if(!Number.isInteger(s.skies))s.skies=0;
  s.landIn??=0;s.vaults??=0;s.twists??=0;
  const canTwist=o=>!!o?.sky&&!o.twirl&&o.p<.917;
  const inReach=i=>!!i.laced||abs(drift(i)-s.x)<(i.twirl?1.26:.455)/n();
  let lean=0,driving=0;
  const canVault=o=>o?.stone&&!o.soar&&o.p<=.911;
  const pips=g.tag('hv-pips'),drop=g.tag('hv-drop');
  const basket=g.group(),food=g.group(basket);vessel(g,basket,'basket');
  const pile=many(26,i=>{
   let a=i*2.4,r=.77*sqrt(i/26);
   return g.ball(food,i%3?0xffe39c:0xfffce5,r*cos(a),.71+(1-r)*.38,r*sin(a),.19,.15,.18)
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
  // Travelling rugs, catch lights and a shield grown from a precisely timed golden drop.
  const dome=g.group(basket);
  let bump=0;
  const aid=g.tag('hv-aegis','이슬 방패'),tapNow=g.tag('hv-call','지금 톡!'),storm=g.tag('hv-breeze','');
  aid.hidden=tapNow.hidden=storm.hidden=true;
  if(!Number.isInteger(s.wards))s.wards=0;
  const shell=g.own(new T.MeshPhongMaterial({color:0x6efaff,emissive:0x137d90,side:T.FrontSide,opacity:.20,transparent:true,depthWrite:false,shininess:78}));
  g.ball(dome,shell,0,.7,0,1.41,1.294,1.4);
  const cyan=g.glint(0x94fcff),crosses=many(5,i=>{
   const root=g.group(dome);
   g.box(root,g.light,0,0,0,.255,.038,.053);g.box(root,cyan,0,0,0,.034,.35,.03);
   return root
  });
  const orbit=many(3,i=>{
   const a=g.hoop(dome,i===1?g.light:cyan,0,.7,0,1.39,i===1?.013:.024);
   a.rotation.x=i===2?.26:1.44;
   return a;
  });
  // Carved wings with individual primaries and split tail feathers.
  const dove=g.group(),bird=g.group(dove),wings=[];
  g.ball(bird,0xffedd5,0,.011,0,.145,.154,.347);
  g.ball(bird,0xfffbef,0,.107,.223,.141,.141,.151);
  g.tube(bird,0xf58923,0,.094,.385,.004,.064,.138,7).rotation.x=1.53;
  for(const d of [-1,1]){
   g.ball(bird,0x151328,d*.111,.137,.282,.031);
   g.ball(bird,0xffffff,d*.129,.149,.29,.012);
   for(let j=0;j<3;j++)g.rock(bird,j?0xf4e5e7:0xfffbed,d*.041*j,.014,-.351,.051,.047,.24).rotation.y=-d*.127*j;
   const wing=g.group(dove,d*.082,.031,.04);
   for(let j=0;j<10;j++){
    const q=j/9,w=.48-.156*q;
    g.rock(wing,j%2?0xfff4e7:0xe6e5ff,d*w*.54,0,.067-q*.316,w,.042,.076).rotation.y=d*(q*.434-.127);
    g.rock(wing,j%2?0xffe4ae:0xfffdf6,d*.19,.047,.064-.24*q,.241,.036,.058).rotation.y=d*.131
   }
   g.freeze(wing);wings.push(wing)
  }
  g.freeze(bird);
  const shine=g.glow(dove,0,.02,0,2.252);
  const wake=many(7,i=>{
   const m=g.glow(g.scene,0,0,0,.372);
   m.material=g.own(m.material.clone());m.material.opacity=.7-i*.085;
   return m
  });
  const env=dawn(g),{scene,cam,sun,skyLight,rim,noon}=g;
  const explorer=window.BO3D.models.trioKid(['choeon','hyu','onwoo'][s.kid]||'choeon',{lite:true});
  const player=g.group(),body=explorer.group;
  player.add(body);body.scale.setScalar(2.43/explorer.size.height);player.rotation.y=PI;
  for(const p of Object.values(explorer.parts.props))p.visible=false;
  const footShade=g.shadow(g.scene,0,.042,0,1.43,.863);
  // The dove's colours run through each articulated feather. Wings attach to
  // the shoulder harness and fold away without intercepting touch input.
  const fans=[-1,1].map(side=>{
   const rig=g.group(player,.28*side,1.34,-.227),outer=g.group(rig,.63*side,.22,0);
   for(const [part,tip] of [[rig,false],[outer,true]]){
    const p=g.group(part);
    for(let j=0;j<9;j++){
     const k=j/8,h=(tip?.63:.54)*(1-.34*k);
     const blade=g.ball(p,j%3?0xfffde7:0xffd480,side*(.272+.12*cos(k*PI)),.132-.41*k,.108*k,h,.154-.052*k,.056);
     blade.rotation.z=side*(.67-.91*k);
     const border=g.rock(p,j%2?0xf39628:0x0bb6c7,side*(.177+.08*cos(k*PI)),.139-.31*k,-.042+.1*k,.307,.118,.077);
     border.rotation.z=side*(.721-.87*k)
    }
    g.freeze(p)
   }
   const flare=g.glow(outer,.63*side,.25,0,.78);
   return {rig,side,outer,flare}
  });
  const feathers=many(16,i=>{
   const m=g.rock(g.scene,i%3?0xffefb3:0x73fef8,0,0,0,.05,.16,.041);
   return m
  });
  const scarf=g.group(explorer.parts.chest,-.147*explorer.size.height,.097*explorer.size.height,-.121*explorer.size.height);
  const silk=many(11,i=>{
   const a=g.box(scarf,i===1||i===9?0xffb318:0xe32312,0,0,0,.068*explorer.size.height,.013*explorer.size.height,.067*explorer.size.height);
   return a
  });
  const routeX=x=>(x-.5)*7.2, projected=new T.Vector3();
  function itemZ(i){return (wide?.617:2.51)-(.938-i.p)*6.54*config()[1]}
  let wide=false,w=1,h=1,dist=10,baseY=4.72,tiltCam=.17,camX=0;
  const keys=g.tag('hv-pads'),buttons=many(5,i=>{
   const b=g.tag('',String(i+1),'button',keys);b.type='button';b.setAttribute('aria-label',(i+1)+'번 길로 달리기');
   g.on(b,'click',()=>target(lane(i),true));return b
  });
  const buttonsText=['왼쪽','가운데','오른쪽'];
  const aimRing=g.hoop(g.scene,g.glint(0x9cfff9),0,.069,1.54,.77,.042);
  const pathMark=g.group(),scoreCol=g.glint(0xffe376),alertCol=g.glint(0xff4c2e),mint=g.glint(0x8bfff8);
  const forward=[-1,1].map(k=>g.box(pathMark,mint,.248*k,.176,0,.611,.069,.148));
  forward[0].rotation.y=.481;forward[1].rotation.y=-.481;
  const rings=many(3,i=>g.hoop(g.scene,g.own(new T.MeshBasicMaterial({color:0xfefbd7,transparent:true,opacity:.69,depthWrite:false})),0,.06,1,.6,.038));
  const ripples=many(2,i=>g.hoop(g.scene,g.own(new T.MeshBasicMaterial({color:0xfff1c1,transparent:true,opacity:.48,depthWrite:false})),0,.055,1,1,.037));
  const medallion=g.tag('hv-wings','');
  const shield=g.hoop(basket,mint,0,.42,0,1.26,.039);
  const windWake=g.glow(player,0,.324,-.63,1.6);
  windWake.material=g.own(windWake.material.clone());windWake.material.color.setHex(0x74feff);
  const dayNow=()=>s.mode==='field';
  if(noon)noon.fraction=.39;
  scene.background=new T.Color(0xb4daff);scene.fog.density=.018;
  skyLight.intensity=.771;rim.intensity=.61;sun.intensity=.97;
  sun.position.set(-5,9,-2);rim.position.set(6,4,7);
  let sceneD=s.march||0,hop=0,backward=0;
  function layout(width=w,height=h){
   w=width;h=height;wide=w/h>1.125;
   cam.aspect=w/h;
   const portrait=clamp((1.41-w/h)/.932,0,1);
   cam.fov=47+portrait*18;
   dist=max(8.74,2.04+3.85/(cam.aspect*Math.tan(cam.fov*deg*.5)));
   baseY=4.01+max(0,dist-8.74)*.39;
   tiltCam=.231-.054*portrait;
   cam.updateProjectionMatrix();
   size=clamp(1.77/n(),.446,.587);
   basket.scale.setScalar(size);
   keys.style.setProperty('--lanes',n());
   for(let i=0;i<buttons.length;i++){
    buttons[i].hidden=i>=n();buttons[i].textContent=n()===3?buttonsText[i]:String(i+1);
   }
  }
  function joy(special){
   if(special)hop=.62;
   explorer.act(special?'wave':'reach');explorer.express(special?'smile':'attentive',special?1.25:.54);
  }
  function glade(dt,t){
   const move=dayNow(),first=s.items[0],idle=s.mode==='rest',show=!!first;
   const targetX=first?routeX(first.x):0;
   const run=move?(s.wings>0?1.21:1):0;
   s.march=(s.march+dt*6.54*run)%96;
   if(!g.reduce)sceneD=s.march;
   const shift=routeX(s.x),laneWidth=7.2/n();
   const morning=clamp(.344-.228*cos((s.day-1)*.92)+.105*cos(api.time()*.14),.089,.62);
   env.update(t,sceneD,routeX(s.aim),show?{x:targetX,stone:first.stone}:null,laneWidth,n(),morning);
   hop=max(0,hop-dt);bump=max(0,bump-dt);
   const flight=first?.soar?clamp((first.p-.633)/.3,0,1):0;
   const loft=max(sin(1.571*flight),s.landIn>0?sin(1.571*s.landIn/.479):0);
   // A timed second tap sets up a wider scoop. The hero turns on the
   // running axis while the basket arcs around the same hand.
   const age=api.time()-(s.twirlAt??-10);
   const coil=g.reduce?0:clamp((age-.055)/.87,0,1),spin=coil*coil*(3-2*coil);
   const roll=4*coil*(1-coil),turnAngle=(s.twirlSide||1)*(spin+.12*sin(spin*tau))*tau;
   const brace=g.reduce?0:max(0,1-abs(age-.073)/.076,1-abs(age-.964)/.154);
   const open=max(roll,loft,s.wings>0?min(1,s.wings*3.1):first?.sky ? .41:0);
   const lift=g.reduce?0:max(1.32*roll,.473*sin(PI*hop/.62),1.624*loft)-.125*brace;
   const stride=g.reduce?0:abs(sin(8.147*t))*.108*run;
   const turn=clamp((routeX(s.aim)-shift)*.76,-1,1);
   const party=shift*.888;
   player.position.set(party-.414,.035+lift+stride,wide?.412:2.491);
   const wave=s.mode==='share'&&!g.reduce;
   backward+=((wave?.948:0)-backward)*(1-Math.exp(-dt*8.4));
   lean+=((g.reduce?0:turn)-lean)*(1-Math.exp(-dt*15.1));
   player.rotation.y=PI*(1.-backward)-.52*lean+turnAngle;
   player.rotation.z=.24*lean-.23*sin(PI*spin*2);
   footShade.position.set(player.position.x,.042,player.position.z);
   footShade.scale.set(1.46-.45*max(roll,loft),.92-.24*max(loft,roll),1);
   for(const {rig,side,outer,flare} of fans){
    rig.visible=open>.01&&!idle;
    const size=.152+.867*open;
    rig.scale.set(size,size,size);
    rig.rotation.z=side*(.37+.316*sin(t*8.9)-.91*(1-open));
    outer.rotation.z=side*(-.1+.38*sin(t*8.9-1.34));flare.visible=loft>.11
   }
   for(const [i,feather] of feathers.entries()){
    feather.visible=open>.1&&!g.reduce;
    const q=(t*1.84+i*.381)%1,r=(1-q)*open;
    feather.position.set(player.position.x+(i%2?1:-1)*(.47+1.44*open+.36*cos(i+t*2.3)),player.position.y+1.79-1.56*q+.38*sin(i+t),player.position.z+.15+1.89*q);
    feather.rotation.set(q*5.97,1.22*i,t+i*1.38);
    feather.scale.set(.055*r,.183*r,.053*r)
   }
   explorer.update(g.reduce?0:dt,run*2.63);
   if(backward<.45)for(const arm of explorer.parts.arms)if(arm.side===-1){
    arm.sh.rotation.z=-.87;arm.sh.rotation.x=-.173;arm.el.rotation.x=-.316;
   }
   if(!g.reduce){
    const pose=max(loft,roll);
    for(const [i,leg] of explorer.parts.legs.entries()){
     leg.hip.rotation.x+=( (i?-.993:-.398)-leg.hip.rotation.x)*pose;
     leg.knee.rotation.x+=( (i?1.31:1.67)-leg.knee.rotation.x)*pose;
     leg.hip.rotation.x-=.53*brace;leg.knee.rotation.x+=.89*brace;
     leg.hip.rotation.z+=(i?1:-1)*roll*.21;
    }
    const arm=explorer.parts.arms.find(a=>a.side===1);
    if(arm)arm.sh.rotation.z+=(1.681-arm.sh.rotation.z)*pose;
    explorer.parts.chest.rotation.x+=.173*loft-.18*roll+.28*brace;
    explorer.parts.head.rotation.x-=.26*roll;
    explorer.parts.chest.rotation.z+=lean*.16;
    explorer.parts.head.rotation.y+=turn*.24+.19*sin(tau*coil);
    for(const [j,a] of silk.entries()){
     const p=j/10;
     a.position.set(-p*(.116+.043*sin(t*5.39-p*2)),-p*(.137+.049*sin(t*5.61-p*6)),p*-.202);
     a.rotation.set(.462+.313*sin(t*7.1-5*p),.481+.17*cos(t*4+p*3),.27*sin(t*5.-p*3.44))
    }
    if(drawNet?.dragging&&drawNet.item===first){
     const hand=explorer.parts.arms.find(a=>a.side===1);
     hand.sh.rotation.x=-1.08;hand.sh.rotation.z=.55+abs(drawNet.x-.5)*1.78;
     hand.el.rotation.x=-.22;explorer.parts.chest.rotation.z+=(drawNet.x-.5)*.61;
     explorer.parts.head.rotation.y+=clamp(.5-drawNet.x,-.4,.4)
    }
   }else scarf.visible=false;
   basket.position.set(player.position.x+1.029*cos(turnAngle)+.068*turn,.638+lift+stride+.36*roll+sin(PI*burst/.36)*.231,(wide?.621:2.57)-sin(turnAngle));
   basket.rotation.set(.334,0,g.reduce?0:tilt+sin(t*51)*bump*.361);
   streak.visible=s.combo>=3;streak.scale.setScalar(1+.072*sin(t*7));
   dome.visible=!!s.ward&&!idle;
   if(dome.visible){
    dome.rotation.y=t*.638;
    for(const [i,q] of crosses.entries())q.position.set(1.13*sin(i*tau/5),.75+.47*cos(i*3.+t),1.13*cos(i*tau/5));
   }
   shield.visible=!!s.ward;aid.hidden=!s.ward||!move;
   if(!g.reduce)camX+=(shift*(wide?.883:.38)-camX)*(1-Math.exp(-dt*5.41));
   const bob=g.reduce?0:.047*sin(6.48*t)*run;
   cam.position.set(camX,baseY+bob+.39*roll,dist-1.06*roll);
   cam.lookAt(camX*.58,baseY-Math.tan(tiltCam)*16+.66*roll,dist-16);
   if(!g.reduce)cam.rotateZ(tilt*.069+.035*sin(spin*tau));
   cam.updateMatrixWorld();
   const canTime=show&&!first.stone&&!first.gold&&!first.sky&&first.p>=.368&&first.p<=.757;
   const goldTime=show&&first.gold&&!first.timed&&first.p>=.69&&first.p<.95;
   const arriving=show?index(first.x):-1;
   for(let i=0;i<n();i++){
    const b=buttons[i];
    b.classList.toggle('chosen',index(s.aim)===i);
    b.classList.toggle('alert',i===arriving&&first.stone&&!canVault(first)&&!first.soar);
    b.classList.toggle('match',i===arriving&&(canTime||goldTime||canVault(first)||canTwist(first)));
    const text=i===arriving?(first.soar?'비행!':canVault(first)?'점프!':first.stone?'피해!':goldTime?'지금 톡!':canTime?'날개 톡!':canTwist(first)?'회전 톡!':first.twirl?'회전!':first.sky?'날개!':'만나'):n()===3?buttonsText[i]:String(i+1);
    if(b.textContent!==text)b.textContent=text;
   }
   keys.hidden=!move;
   aimRing.visible=move;aimRing.position.z=wide?.47:2.45;aimRing.position.x=routeX(s.aim);aimRing.scale.setScalar(min(laneWidth*.593,.986));
   pathMark.visible=show;
   if(show){
    pathMark.position.set(targetX,0,min(-.08,itemZ(first)+.92));
    forward.forEach(a=>a.material=first.stone?alertCol:first.gold?scoreCol:mint)
   }
   for(let i=0;i<rings.length;i++){
    const a=rings[i],p=(.36-burst)/.36-i*.138;
    a.visible=!g.reduce&&p>=0&&p<=.66&&!!burst;
    if(a.visible){
     a.position.set(basket.position.x,1.31+2*p,basket.position.z);a.scale.setScalar(.45+p*1.46);a.material.opacity=.9*(1-p)
    }
   }
   for(const [i,a] of ripples.entries()){
    a.visible=!g.reduce&&move;
    if(!a.visible)continue;
    const phase=(t*1.707+i*.5)%1;
    a.position.set(player.position.x+(i?1:-1)*.208,.034,player.position.z+.14+phase*1.41);a.scale.setScalar(.124+phase*.47);a.material.opacity=.62*(1-phase)
   }
   const select=first&&first.wind&&first.p<.61;
   storm.hidden=!select||!g.msg.hidden;
   if(!storm.hidden)storm.textContent=first.wind>0?'바람  →':'←  바람';
   windWake.visible=!g.reduce&&!!s.wings&&move;windWake.material.opacity=.42+.15*cos(t*8.72);
   medallion.hidden=!s.wings||!move;
   if(s.wings>0)medallion.textContent=first?.twirl?'옆길까지 잡아!':'날개 질주  '+Math.ceil(s.wings)+'초';
   tapNow.hidden=!!first?.twirl||!!first?.soar||!(canTime||goldTime||first?.stone)&&!first?.sky;
   if(show&&!tapNow.hidden){
    const point=projected.set(routeX(drift(first)),1.422,itemZ(first)).project(cam);
    tapNow.style.left=100*clamp(.5+.5*point.x,.162,.838)+'%';
    tapNow.style.top=100*clamp(.5-.5*point.y-.054,.262,.478)+'%';
    tapNow.textContent=canVault(first)?'점프!':first.stone?'옆길로!':canTwist(first)?'한 번 더!':first.sky?'새와 함께':goldTime?'방패 톡!':'날개 톡!';
    tapNow.classList.toggle('danger',!!first.stone&&!first.soar&&!canVault(first));
   }
   const swoop=first&&first.sky?clamp((first.p-.437)/.563,0,1):0;
   const dx=first&&!first.stone?routeX(drift(first)):0;
   const pos=first?itemZ(first):-4.31;
   const dX=dx*.57-1.48*cos(t*.69),dY=3.372+.41*sin(t*2.66)+.541*swoop,dZ=min(-.14,pos-.43);
   const eager=show&&!first.stone&&!first.gold&&!first.sky&&first.p>.2;
   if(!g.reduce){
    const a=1-Math.exp(-dt*(swoop?14:4.47));
    dove.position.lerp(projected.set(eager||swoop?dX:1.68*cos(t*.87),eager||swoop?dY:2.93+.325*cos(t*1.28),eager||swoop?dZ:-3.65+sin(t*1.4)),a);
    dove.rotation.y=-.56*sin(t*1.3);dove.rotation.z=.18*cos(t*1.2);
   }else dove.position.set(-2.04,2.71,-3.72);
   dove.scale.setScalar(1.27+.21*swoop);
   for(const [i,wing] of wings.entries())wing.rotation.z=(i===0?-1:1)*(sin(t*11.31)*.772+.217);
   shine.visible=!!swoop;
   for(let j=0;j<wake.length;j++){
    const p=wake[j];
    p.visible=!g.reduce&&!!swoop;
    p.position.lerp(j?wake[j-1].position:dove.position,.45)
   }
   for(const [i,piece] of pieces.entries()){
    const item=s.items[i],{p,m,dark,sparkles,aura}=piece;
    p.visible=!!item;if(!item)continue;
    const z=itemZ(item),y=item.stone?.597:.552+.267*sin(3.27*t+3*i)+.371*item.p;
    const hook=!item.stone&&inReach(item)?clamp((item.p-.719)/.218,0,1):0;
    const slip=hook*hook*(3-2*hook);
    const rad=(item.stone?1.022:(item.gold?.729:.698))*(1-slip*.348);
    const foodY=y+(basket.position.y+size*.87-y)*slip+(g.reduce?0:1.13*sin(PI*hook));
    p.position.set(routeX(drift(item))*(1-slip)+basket.position.x*slip,.018,z);
    p.scale.setScalar(rad);
    const pp=projected.set(p.position.x,foodY,p.position.z).project(cam);
    piece.ux=.5+.5*pp.x;piece.uy=.5-.5*pp.y;
    piece.bonus.visible=!!item.gold;piece.bonus.rotation.y=t*1.83;
    aura.material.color.setHex(item.gold?0xffc41c:item.sky?0x37faff:0xffe491);aura.material.opacity=item.gold?.50:.304;
    for(const a of [m,dark,sparkles,aura,piece.bonus])a.position.y=foodY/rad;
    m.visible=sparkles.visible=aura.visible=!item.stone;dark.visible=!!item.stone;
    m.rotation.y=t*1.4;dark.rotation.x=item.p*2;dark.rotation.y=item.p*1.73;
    sparkles.rotation.y=t*2;aura.scale.setScalar((item.gold?4.7:3.13)+.29*sin(t*6));
   }
   liftNet(t);
  }
  function cleanup(){
   env.dispose();
   const seen=new Set();
   explorer.group.traverse(o=>{
    for(const m of [].concat(o.material||[]))if(!seen.has(m)){seen.add(m);m.map?.dispose();m.dispose()}
    if(o.geometry&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose()}
   })
  }
  function spawn(early=false){
   let i=pick(n());if(i===s.lastLane)i=(i+1+pick(n()-1))%n();
   if(s.collected===0&&s.count===0&&s.lastLane===-1)i=floor(n()/2);
   // Once the child has learned to gather two portions, the first stone is
   // announced on an empty lane. Never put two stones back to back.
   const intro=s.collected>=2&&!s.firstBoulder;
   const stone=!early&&s.collected>=2&&!s.lastRock&&(intro||(s.dryRun||0)>=6||Math.random()<(stage<=2?.134:config()[3]));
   if(!early)s.dryRun=stone?0:(s.dryRun||0)+1;
   if(stone)s.firstBoulder=true;
   const gold=!stone&&(s.collected+1)%3===0&&!s.items.some(a=>a.gold);
   const windy=!early&&!stone&&s.collected>=3&&s.collected%4===3&&!s.items.some(a=>a.wind);
   const wind=windy?(i===0?-1:i===n()-1?1:(pick(2)?1:-1)):0;
   s.items.push({x:lane(i),p:early?.39:0,stone,sway:wind?0:config()[4]*(pick(2)?1:-1),gold,wind});
   s.lastLane=i;s.lastRock=stone
  }
  function display(){
   const rest=s.day===7,double=s.day===6;
   g.head.textContent=s.week+'주  ·  '+s.day+'일째';
   g.sub.textContent=rest?'안식일':names[s.house]+' 가족 '+(double?s.people+'명 × 2':s.people+'명')+'   '+s.count+'/'+s.need;
   drop.textContent=rest?'함께 쉬는 날':s.combo>1?'연속 '+s.combo+'    ✦    정확히 '+s.bullseye+'번':'받은 만나 '+s.collected+'몫';
   pips.replaceChildren();for(let i=0;i<s.need&&!rest;i++)g.tag(i<s.count?'full':'','','b',pips);
   api.hint(rest?'일곱째 날은 만나를 거두지 않아요.':double?'여섯째 날은 내일 먹을 몫까지 두 배로!':
    s.items[0]?.soar?'날개가 펼쳐지면 바위를 훌쩍 넘어요!':s.items[0]?.stone?'옆길로 피하거나, 노란 점프를 눌러 넘어요!':s.items[0]?.wind?'바람이 불어! 화살표가 빛나는 길로 옮겨요.':s.items[0]?.gold?'금빛 만나가 바구니에 닿을 때 한 번 더 톡!':
    s.mode==='share'?'가족이 먹을 만큼 모았어요!':s.ward?'이슬 방패가 돌을 한 번 막아 줘요!':s.collected<2?'만나를 손으로 끌어서 아이의 바구니에 담아요!':'바위는 피하고 만나를 받아요. 5연속이면 보너스!');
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
   if(tap&&canVault(item)&&index(item.x)===index(s.aim)){
    item.soar=true;explorer.express('smile',1.09);api.fx('good');display()
   }
   if(tap&&canTwist(item)&&index(item.x)===index(s.aim)){
    item.twirl=true;s.twirlAt=api.time();s.twirlSide=s.aim<s.x?-1:1;s.wings=max(1.17,s.wings);
    explorer.express('smile',1.2);api.fx('good');
    g.spray(player.position.x,.71,player.position.z,18,.83);
   }
   if(tap&&item&&!item.gold&&!item.stone&&item.p>=.368&&item.p<=.757&&abs(item.x-s.aim)<.47/n()&&!item.sky){
    item.sky=true;explorer.act('wave');api.fx('good');g.spray(player.position.x,1.5,1.14,9,.45);
   }
   if(tap&&item?.gold&&item.p>=.69&&item.p<=1.04&&abs(drift(item)-s.aim)<.47/n())item.timed=true;
  }
  // A falling portion may also be caught by hand. The glowing braid is
  // bound to the moving basket, never to a fixed lane or a saved pointer.
  let drawNet=null;
  const net=document.createElementNS('http://www.w3.org/2000/svg','svg');
  net.setAttribute('aria-hidden','true');
  net.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;display:none';
  net.innerHTML='<g fill="none" stroke-linecap="round"><path stroke="#0c4b55" stroke-width="6"/><path stroke="#a6fff9" stroke-width="4" stroke-dasharray="9 7"/><circle r="28" stroke="#fff3a1" stroke-width="4"/><ellipse rx="42" ry="23" stroke="#fffc9c" stroke-width="4"/></g>';
  g.root.append(net);
  const [strand,cord,finger,mouth]=net.firstChild.children;
  const mouthAt=()=>{
   const b=basket.position;
   projected.set(b.x,b.y+.41,b.z).project(cam);
   return {x:.5+.5*projected.x,y:.5-.5*projected.y}
  };
  const onBasket=(q,b)=>Math.hypot((q.x-b.x)*w,(q.y-b.y)*h)<clamp(h*.112,45,86);
  function liftNet(t){
   const q=drawNet;
   if(!q||!q.dragging||q.item!==s.items[0]||!ready()){net.style.display='none';return}
   const b=mouthAt(),p=pieces[0],X=q.x*w,Y=q.y*h;
   net.style.display='';
   const path='M'+p.ux*w+' '+p.uy*h+' Q'+(X+p.ux*w)/2+' '+((Y+p.uy*h)/2-41)+' '+X+' '+Y+' L'+b.x*w+' '+b.y*h;
   strand.setAttribute('d',path);cord.setAttribute('d',path);cord.setAttribute('stroke-dashoffset',-t*81);
   finger.setAttribute('cx',X);finger.setAttribute('cy',Y);
   mouth.setAttribute('cx',b.x*w);mouth.setAttribute('cy',b.y*h);
   mouth.setAttribute('fill',onBasket(q,b)?'#66ffb866':'#ff9e1430')
  }
  function unhook(){drawNet=null;net.style.display='none'}
  g.on(g.canvas,'pointercancel',unhook);g.on(g.canvas,'lostpointercapture',unhook);
  g.on(g.canvas,'pointerup',e=>{
   const q=drawNet;
   if(!q||e.pointerId!==q.id)return;
   const box=g.canvas.getBoundingClientRect();
   q.x=(e.clientX-box.x)/box.width;q.y=(e.clientY-box.y)/box.height;
   const item=s.items[0];
   unhook();
   if(!q.dragging||!ready()||item!==q.item||item.stone||item.laced||item.p>.932)return;
   if(!onBasket(q,mouthAt())){g.toast('바구니 위에서 손을 떼요!',.76);return}
   item.laced=true;item.p=max(.78,item.p);swipe=.25;
   explorer.express('smile',.83);explorer.act('reach');api.fx('good');
   g.spray(basket.position.x,.99,basket.position.z,16,.64)
  });
  function pointer(e){
   if(!e.isPrimary||!ready())return;
   if(e.type==='pointerdown')g.canvas.setPointerCapture(e.pointerId);
   if(!g.canvas.hasPointerCapture(e.pointerId))return;
   const r=g.canvas.getBoundingClientRect();
   const y=(e.clientY-r.top)/r.height,x=(e.clientX-r.left)/r.width;
   const item=s.items.find((q,i)=>pieces[i]&&abs(pieces[i].ux-x)<min(.135,.49/n())&&abs(pieces[i].uy-y)<.157);
   const first=s.items[0];
   if(e.type==='pointerdown'&&first&&!first.stone&&!first.laced&&first.p<.868&&
      (item===first||!tapNow.hidden&&abs(x-parseFloat(tapNow.style.left)/100)<.119&&abs(y-parseFloat(tapNow.style.top)/100)<.057)){
    drawNet={item:first,id:e.pointerId,x,y,bx:x,by:y,dragging:false};
   }
   if(e.type==='pointermove'&&drawNet?.id===e.pointerId&&drawNet.item===first){
    const q=drawNet;q.x=x;q.y=y;
    if(Math.hypot((q.bx-x)*w,(q.by-y)*h)>12)q.dragging=true;
    if(q.dragging)return
   }
   if(e.type==='pointerdown'&&!tapNow.hidden&&abs(x-parseFloat(tapNow.style.left)/100)<.129&&abs(y-parseFloat(tapNow.style.top)/100)<.062){
    target(s.items[0]?.x??x,true);return
   }
   target(item?item.x:x,e.type==='pointerdown')
  }
  g.on(g.canvas,'pointerdown',pointer);g.on(g.canvas,'pointermove',pointer);
  g.on(window,'keydown',e=>{
   if(e.key.toLowerCase()==='f'&&ready()&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&canVault(s.items[0])){
    e.preventDefault();target(s.items[0].x,true);return
   }
   if(!ready()||e.altKey||e.metaKey||e.ctrlKey||e.repeat&&e.key===' '||!['ArrowLeft','ArrowRight','a','A','d','D',' '].includes(e.key))return;
   e.preventDefault();target(s.aim+(e.key===' '?0:/Left|^a$/i.test(e.key)?-1:1)/n(),true)
  });
  if(s.mode==='field'&&s.lastLane===-1&&!s.items.length)spawn(true);
  display();
  return {layout,destroy:cleanup,update(dt,t){
   if(stage!==api.stage()){
    stage=api.stage();for(const item of s.items)item.x=lane(index(item.x));
    s.aim=lane(index(s.aim));layout();display()
   }
   swipe=max(0,swipe-dt);burst=max(0,burst-dt);s.wings=max(0,s.wings-dt);s.landIn=max(0,s.landIn-dt);
   if(s.mode==='field'){
    const d=s.aim-s.x,top=s.wings>0?4.41:3.24;
    driving=abs(d)<.002?0:min(top,driving+dt*17,1.54+12*abs(d));
    const step=dt*max(1.62,driving);s.x+=clamp(d,-step,step);
    tilt+=(clamp(-d*1.7,-.28,.28)-tilt)*min(1,dt*10);
    s.next-=dt;
    if(s.next<=0){s.next+=config()[2];spawn();display()}
    for(const item of s.items)item.p+=dt/config()[1]*(drawNet?.dragging&&item===drawNet.item&&item.p<.773?.47:1);
    const item=s.items[0];
    if(item&&item.p>=.933){
     const caught=inReach(item);
     if(caught||item.p>1.056){
      s.items.shift();
      if(item.stone&&item.soar&&caught){
       s.vaults++;s.landIn=.479;s.wings=max(s.wings,1.24);
       api.add(12);api.fx('win');g.spray(player.position.x,1.64,player.position.z,24,.82);
       display();g.toast('바위 넘기! +12',.87)
      }else if(caught&&!item.stone){
       s.count++;s.combo++;s.collected++;burst=.36;
       if(item.timed){s.bullseye++;s.ward=true;s.wards++}
       if(item.sky){s.skies++;s.wings=2.4}
       if(item.twirl)s.twists++;
       if(item.laced)s.nets=(s.nets||0)+1;
       joy(item.timed||item.sky||s.count===s.need);
       const bonus=(s.combo%5===0?2:0)+(item.timed?4:0)+(item.wind?3:0)+(item.sky?3:0)+(item.twirl?5:0)+(item.laced?8:0);
       api.add(3+bonus);
       const v=basket.position;
       g.spray(v.x,1.74,v.z,item.timed||item.sky?26:16,1.14);
       if(s.count===s.need){api.add(7);s.mode='share';s.delay=1.32;s.items=[];api.fx('win')}
       else{api.fx('good');g.toast(item.laced?'손으로 잡았어! +'+(3+bonus):item.twirl?'회전 받기! +'+(3+bonus):item.sky?'새와 함께! +'+(3+bonus):item.timed?'이슬 방패! +'+(3+bonus):item.wind?'바람 돌파! +'+(3+bonus):s.combo%5===0?'5연속! +5':'한 몫! +3',.69)}
       display()
      }else if(caught||!item.stone){
       if(caught&&s.ward){
        s.ward=false;api.fx('good');g.toast('이슬 방패가 막았어!',.92);
        g.spray(basket.position.x,1,basket.position.z,17,.64);
       }else{
        if(caught){api.fx('bad');bump=.29}
        s.combo=0;explorer.express('wonder',.62);
        g.toast(caught?'갈색 돌은 옆으로 피해요!':'다음 만나를 받아 봐요',.88)
       }
       display()
      }else api.add(1)
     }
    }
   }else if((s.delay-=dt)<=0)nextDay();
   if(g.reduce)t=0;
   glade(dt,t)
  }}
 }
 window.BOMannaPreview=function(host,kid){
  let t=0,last=0,raf=0;
  const api={time:()=>t,add(){},hint(){},fx(){},score:()=>0,stage:()=>1};
  const s={kid},game=games[7](host,api,s);
  const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root=host.querySelector('.hv7');
  root?.classList.add('manna-preview');
  if(root)for(const el of root.children)if(!el.classList.contains('rw-sky')&&el.tagName!=='CANVAS')el.style.display='none';
  function paint(now){
   raf=requestAnimationFrame(paint);
   if(!host.isConnected||document.hidden){last=0;return}
   if(last&&now-last<44)return;
   const dt=rm||!last?0:min(.078,(now-last)/1000);last=now;t+=dt;
   if(s.items[0])s.aim=s.items[0].x;
   game.tick(dt)
  }
  raf=requestAnimationFrame(paint);
  return {destroy(){cancelAnimationFrame(raf);game.destroy()}}
 };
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


