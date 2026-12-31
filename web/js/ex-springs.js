/* 출애굽기 6 · 8번 모험. ex-oasis의 같은 길찾기/급수/채점기를 입체 무대에서 사용한다.
   풍경, 기술, 연속 보상은 창작 놀이이며 원정/성경 본문과 분리한다. */
(()=>{
 'use strict';
 const {sin,cos,min,max,sqrt,hypot,floor,PI,pow,exp}=Math, TAU=2*PI;
 const clamp=(x,a,b)=>min(b,max(a,x)),rng=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 const css=`
 .sp3d{position:absolute;inset:0;overflow:hidden;isolation:isolate;container-type:size;touch-action:none;user-select:none;-webkit-user-select:none;color:#fffce1;font-weight:850;background:#268f99;letter-spacing:-.3px;font-family:inherit}
 .sp3d *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
 .sp3d canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block;cursor:pointer}
 .sp3d .sp3-bar,.sp3d .sp3-ctl{position:absolute;display:flex;align-items:center;justify-content:space-between;gap:6px;left:0;right:0;padding:9px;pointer-events:none}
 .sp3d .sp3-bar{top:0;align-items:flex-start;background:linear-gradient(#18152657,transparent)}
 .sp3d .sp3-ctl{bottom:0;justify-content:center;gap:12px;padding:12px 8px 15px;background:linear-gradient(transparent,#14152d4d)}
 .sp3d .sp3-bar>div,.sp3d .sp3-float{padding:8px 12px;border-radius:17px;font-size:clamp(13px,3.65cqw,17px);line-height:1.4;background:#072d38eb;box-shadow:0 2px 4px #31162952;border:1px solid #ffedb48a}
 .sp3d .sp3-bar>div span{display:block;color:#ffdf87;font-size:.9em}
 .sp3d .sp3-meter{height:5px;border-radius:10px;background:#0d6566;display:block;margin-top:6px;overflow:hidden}
 .sp3d .sp3-meter i{display:block;height:100%;background:linear-gradient(90deg,#45ddd3,#fefd85);transform-origin:left;transition:transform .2s}
 .sp3d button{cursor:pointer;pointer-events:auto;position:relative;min-width:110px;width:39%;max-width:210px;min-height:clamp(48px,8cqh,66px);padding:7px 6px;border-radius:20px;box-shadow:0 4px 0 #3a2925bd,0 6px 12px #1b141c66;color:#fffde6;background:linear-gradient(#13777b,#063948);border:2px solid #bbf6de;font:inherit;font-size:clamp(14px,4.2cqw,18px);line-height:1.2;overflow:hidden}
 .sp3d button:active{transform:translateY(3px)}
 .sp3d button.sp3-action{background:linear-gradient(#fff4aa,#ffbb44);color:#4b240d;border-color:#fff6c4;box-shadow:0 4px 0 #a3551e,0 6px 12px #1b141c66}
 .sp3d button:disabled{background:#183f46d9;color:#d5e4de;border-color:#779898}
 .sp3d .sp3-float{position:absolute;top:calc(50% - min(42cqw,32cqh) - 50px);left:50%;width:max-content;max-width:96%;text-align:center;pointer-events:none;transform:translate(-50%,0);word-break:keep-all;border:1px solid #ffe693;background:#492419ed}
 .sp3d .sp3-float[hidden]{display:none}
 @container (min-aspect-ratio: 21/20){
  .sp3d .sp3-bar,.sp3d .sp3-ctl{inset:0 auto 0 0;flex-direction:column;justify-content:center;width:23%;padding:6px;gap:9px;text-align:center}
  .sp3d .sp3-ctl{inset:0 0 0 auto}
  .sp3d button{width:100%;min-width:0;font-size:clamp(12px,2.5cqw,17px);border-radius:15px}
  .sp3d .sp3-bar>div{font-size:clamp(11px,2.4cqw,15px);padding:7px;width:100%;word-break:keep-all}
  .sp3d .sp3-float{top:2%;font-size:14px;max-width:52%}
 }
 @container (max-height: 500px) and (max-aspect-ratio: 21/20){
  .sp3d .sp3-ctl{padding:5px 8px 9px}.sp3d .sp3-bar{padding:6px}.sp3d .sp3-bar>div{padding:5px 10px;font-size:12px}
 }
 .sp3d .sp3-bar .sp3-quest{pointer-events:none;position:absolute;left:50%;top:calc(100cqh - clamp(48px,8cqh,66px) - 64px);transform:translateX(-50%);max-width:91%;display:block;word-break:keep-all;line-height:1.2;overflow:hidden;white-space:nowrap;color:#fffbe1;font-size:clamp(13px,3.65cqw,17px);padding:8px 15px 10px;background:linear-gradient(160deg,#184450ee,#022934df);border:1.5px solid #dcffffa8;border-radius:25px}
 .sp3d .sp3-bar .sp3-quest.warn{background:linear-gradient(155deg,#bb4c0a,#822a18f5);color:white;border-color:#fff2a8}
 .sp3d .sp3-bar .sp3-quest i{position:absolute;bottom:0;left:0;right:0;height:5px;transform-origin:left;background:linear-gradient(90deg,#ffab22,#fffbbf)}
 .sp3d button.sp3-dash.sp3-hot{border-color:#fff9ad;background:linear-gradient(165deg,#fa681b,#992205);box-shadow:0 0 0 3px white,0 0 19px 6px #ff9f1c}
 .sp3d[data-game="8"] .sp3-bar>div:not(.sp3-quest){background:linear-gradient(135deg,#421e30f2,#601e10e8)}
 .sp3d[data-game="8"] .sp3-meter{background:#9e532b}
 .sp3d .sp3-bar .sp3-quest[hidden]{display:none}
 @container (min-aspect-ratio: 21/20){
  .sp3d .sp3-bar .sp3-quest{position:relative;top:auto;left:auto;transform:none;max-width:100%;white-space:normal;padding:8px 5px 10px;font-size:clamp(11px,2.4cqw,15px);border-radius:14px}
 }
 @container (max-aspect-ratio: 21/20) and (min-aspect-ratio: 76/100){
  .sp3d .sp3-bar .sp3-quest{display:none}
 }
 @container (max-height: 585px) and (max-aspect-ratio: 21/20){
  .sp3d .sp3-bar .sp3-quest{display:none}
 }

 .sp3d .sp3-ctl{gap:8px;padding-inline:9px}
 .sp3d .sp3-ctl button{flex:1;min-width:0;max-width:190px;font-size:clamp(12px,3.9cqw,17px);padding-inline:2px}
 .sp3d button.sp3-power{display:flex;align-items:center;justify-content:center;gap:5px;flex-direction:column;border:2px solid #fff6bf;background:linear-gradient(#087e9b,#133b61 67%,#102540);color:#fffae9;position:relative;box-shadow:0 4px #001c35,0 4px 14px #07334577}
 .sp3d[data-game="8"] button.sp3-power{background:linear-gradient(#cb462c,#821b33);color:#fff4d6;flex-direction:row;gap:3px}
 .sp3d button.sp3-power svg{width:1.48em;height:1.48em;flex-shrink:0}
 .sp3d button.sp3-power i{display:block;position:relative;width:78%;height:9px;background:linear-gradient(90deg,#031324 0% 34%,#ffd11b 34% 66%,#031324 66% 100%);border:1px solid #92dcf7;border-radius:10px;overflow:visible;margin-bottom:2px}
 .sp3d button.sp3-power i span{position:absolute;width:5px;top:-4px;bottom:-4px;background:white;box-shadow:0 0 2px 1px #041b30a8;border-radius:2px;transform:translateX(-50%)}
 .sp3d button.sp3-power.ready{box-shadow:0 0 0 2px #ed8b19,0 0 16px 2px #ffd64d;color:#ffebb4}
 .sp3d button.sp3-power:disabled{color:#efe6c9;background:linear-gradient(#1d3f48f4,#09253adf);border-color:#a4c7c6aa;box-shadow:0 3px #08261eb0}
 .sp3d button.sp3-power[disabled] i{display:none}
 .sp3d .sp3-prompt{position:absolute;left:50%;top:calc(50% - min(41cqw,28cqh) - 44px);width:max-content;max-width:95%;padding:7px 13px;color:#fffcf1;transform:translateX(-50%);font-size:clamp(13px,3.6cqw,17px);line-height:1.3;background:linear-gradient(#984034,#621326);border:2px solid #ffda67;border-radius:30px;box-shadow:0 3px 9px #45172288;pointer-events:none}
 .sp3d[data-game="6"] .sp3-prompt{background:linear-gradient(#066f83,#073946)}
 .sp3d .sp3-prompt b{color:#ffeb91}
 .sp3d .sp3-prompt:not([hidden])~.sp3-float{display:none}
 @container (min-aspect-ratio:21/20){
  .sp3d .sp3-ctl button{flex:0 1 auto;width:100%;min-height:42px;font-size:clamp(12px,2.6cqw,17px)}
  .sp3d .sp3-prompt{top:2%;font-size:clamp(12px,2.5cqw,16px);max-width:51%}
 }
 @media(prefers-reduced-motion:reduce){.sp3d *{transition:none!important}}
 /* Reserve a clear band above the controls for all live notices. No text floats
    over the playfield, the wheel or the bird, even during a celebration. */
 .sp3d{--deep:#042d41;--glass:#006a7c;--foil:#fedb88;--accent:#7afae0;--bar:clamp(46px,8cqh,62px)}
 .sp3d[data-game="8"]{--deep:#33162e;--glass:#853729;--foil:#ffda80;--accent:#ffd077}
 .sp3d .sp3-bar{padding:8px 10px;gap:4px;background:none}
 .sp3d .sp3-bar>div:not(.sp3-quest),.sp3d[data-game="8"] .sp3-bar>div:not(.sp3-quest){
  position:relative;border-radius:16px;background:linear-gradient(152deg,var(--glass),var(--deep) 77%);
  color:white;border:1px solid var(--foil);padding:7px 11px;box-shadow:inset 0 0 0 2px #13051e30,0 3px 7px #04132745;
  font-size:clamp(12px,3.53cqw,16px);text-shadow:0 1px 2px #151425
 }
 .sp3d .sp3-bar>div:first-child{display:grid;grid-template-columns:auto auto;align-items:center;gap:0 8px;padding-left:6px}
 .sp3d .sp3-bar>div:first-child>img{
  background:linear-gradient(170deg,#ffe464,#e47d2e);object-fit:cover;object-position:center center;display:block;border-radius:50%;
  width:clamp(34px,10cqw,50px);height:clamp(34px,10cqw,50px);grid-row:span 2;border:1.6px solid #ffde88
 }
 .sp3d .sp3-bar span{color:var(--accent)}
 .sp3d .sp3-bar .sp3-quest{display:none!important}
 .sp3d .sp3-voice{position:absolute;display:flex;flex-direction:column;justify-content:center;align-items:center;bottom:calc(var(--bar) + 19px);width:100%;padding:0 8px;pointer-events:none}
 .sp3d .sp3-voice p{position:relative;margin:0;padding:8px 14px 9px;font-size:clamp(12px,3.76cqw,17px);line-height:1.18;word-break:keep-all;border:1px solid var(--foil);background:linear-gradient(165deg,var(--glass),var(--deep));box-shadow:0 3px 8px #10072059;border-radius:16px;overflow:hidden;text-align:center}
 .sp3d .sp3-voice p.sp3-alert,.sp3d .sp3-voice p.sp3-award{background:linear-gradient(145deg,#c25112,#7f1922);border-color:#fff0c2}
 .sp3d .sp3-voice p i{position:absolute;bottom:0;left:0;right:0;transform-origin:left;height:4px;background:linear-gradient(90deg,#19dfdc,#ffec91)}
 .sp3d .sp3-float,.sp3d .sp3-prompt{display:none}
 .sp3d .sp3-ctl{padding:6px 8px 10px;gap:7px}
 .sp3d .sp3-ctl button{min-height:var(--bar);border-radius:15px;font-size:clamp(12px,3.61cqw,17px);padding:4px 3px;background:linear-gradient(167deg,var(--glass),var(--deep));border:1.6px solid #baffff;box-shadow:0 3px 0 #0a2731ea,inset 0 2px #ffffff2e,0 4px 9px #04142857}
 .sp3d .sp3-ctl .sp3-action{color:#4a190b;border-color:#fff6bd;background:linear-gradient(#fff9ad,#ffc448 57%,#fda439);box-shadow:0 3px #8a3813,inset 0 2px #fffce2,0 4px 10px #38130677}
 .sp3d .sp3-ctl .sp3-power{border:1.6px solid var(--foil);background:linear-gradient(#026886,#071f4e)}
 .sp3d .sp3-ctl .sp3-power.koi{background:linear-gradient(165deg,#ea7135,#902022);border-color:#ffdc62}
 .sp3d .sp3-ctl .sp3-power.koi i{display:none}
 .sp3d .sp3-ctl button:disabled{background:linear-gradient(150deg,#344351,#16273bec);box-shadow:0 3px #0b2334;color:#d6e4e5;border-color:#839aa6}
 .sp3d .sp3-bar .sp3-meter{height:6px;margin-top:5px;background:#0000005e}
 .sp3d .sp3-bar .sp3-meter i{background:linear-gradient(90deg,#17fcff,#fff596)}
 @container (max-height:480px) and (max-aspect-ratio:21/20){
  .sp3d .sp3-bar {padding:5px 7px}
  .sp3d .sp3-bar>div:not(.sp3-quest),.sp3d[data-game="8"] .sp3-bar>div:not(.sp3-quest){padding:4px 7px;font-size:12px}
  .sp3d .sp3-voice p{font-size:12px;padding:5px 10px 7px}
 }
 @container (min-aspect-ratio:21/20){
  .sp3d .sp3-bar,.sp3d .sp3-ctl{width:23%;gap:7px;padding:5px 6px}
  .sp3d .sp3-bar{bottom:23%;padding-top:6px}
  .sp3d .sp3-bar>div:not(.sp3-quest),.sp3d[data-game="8"] .sp3-bar>div:not(.sp3-quest){font-size:clamp(11px,1.91cqw,15px);padding:6px 5px}
  .sp3d .sp3-bar>div:first-child{display:block;padding-left:5px}
  .sp3d .sp3-bar>div:first-child>img{display:block;margin:0 auto 3px;width:min(13cqh,8cqw);height:min(13cqh,8cqw)}
  .sp3d .sp3-voice{left:0;bottom:auto;top:calc(38.5cqh + min(6.5cqh,4cqw) + 69px);width:23%;padding-inline:6px}
  .sp3d .sp3-voice p{width:100%;font-size:clamp(11px,1.95cqw,15px);padding:8px 5px 10px}
  .sp3d .sp3-ctl button{min-height:clamp(40px,17cqh,62px);padding-block:6px;font-size:clamp(12px,2.2cqw,17px)}
 }
 @container (min-aspect-ratio:21/20) and (max-height:250px){
  .sp3d .sp3-bar>div:first-child>img{display:none}
  .sp3d .sp3-voice{top:calc(38.5cqh + 52px)}
  .sp3d .sp3-bar>div:not(.sp3-quest),.sp3d[data-game="8"] .sp3-bar>div:not(.sp3-quest){padding:3px;font-size:11px}
  .sp3d .sp3-voice p{font-size:11px;padding-block:5px}
 }
 @container (max-aspect-ratio:21/20){
  .ex-wide .sp3d .sp3-bar>div:nth-child(2){margin-top:48px;padding:5px 9px}
  .ex-wide .sp3d .sp3-bar>div:first-child{max-width:calc(100cqw - 167px)}
  .ex-wide .sp3d .sp3-bar>div:first-child img{max-width:34px;max-height:34px}
 }
 @container (min-aspect-ratio:21/20) and (max-height:330px){
  .ex-wide .sp3d .sp3-ctl{padding-top:49px}
 }
 .sp3d .sp3-stick{position:absolute;pointer-events:none;margin:-32px 0 0 -32px;width:64px;height:64px;border-radius:50%;background:#03304c57;border:1px solid #effeffa8}
 .sp3d .sp3-stick:after{content:"";position:absolute;top:19px;left:19px;width:20px;height:20px;background:#09baccbd;border:2px solid white;border-radius:50%;transform:translateY(calc(-1 * var(--reach)))}
 .sp3d .sp3-ctl .sp3-leap{background:linear-gradient(150deg,#05766f,#044367);border-color:#87ffed;color:#fff9df;position:relative;box-shadow:0 3px #012d41,0 3px 9px #07224170;touch-action:manipulation}
 .sp3d .sp3-ctl .sp3-leap.ready{background:linear-gradient(145deg,#cf4932,#802045);border-color:#ffef83;box-shadow:0 0 0 2px #ffe584,0 0 12px #fff6a7}
 .sp3d .sp3-leap i{display:block;position:absolute;overflow:hidden;inset:auto 12% 9%;height:4px;border-radius:5px;background:#0013227a}
 .sp3d .sp3-leap i::after{display:block;content:"";height:100%;background:#7df9ed;transform-origin:left;transform:scaleX(var(--cast,1))}
 .sp3d .sp3-leap.ready i::after{background:#ffec84}
 @container (max-aspect-ratio:21/20){
  .sp3d .sp3-ctl{gap:5px;padding-inline:6px}
  .sp3d .sp3-ctl button{font-size:clamp(11px,3.25cqw,17px);line-height:1.15;white-space:normal;word-break:keep-all;padding-inline:1px}
  .sp3d[data-game="8"] button.sp3-power{flex-direction:column;gap:1px}
 }
 @container (min-aspect-ratio:21/20) and (max-height:300px){
  .sp3d .sp3-ctl{gap:4px}
  .sp3d .sp3-ctl button{padding-block:2px;min-height:max(32px,17cqh)}
 }

 `;
 // Batch all small carved parts of a static object in a single draw call.
 function atelier(T,material){
  const cache=new Map(),colors=new Map(),m=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler(),p=new T.Vector3(),s=new T.Vector3(),up=new T.Vector3(0,1,0);
  function group(){
   const pos=[],col=[];
   function colour(c){
    if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c);
   }
   function tri(c,a,b,d,f=1){
    const k=colour(c);pos.push(...a,...b,...d);
    for(let i=0;i<3;i++)col.push(k.r*f,k.g*f,k.b*f);
   }
   function quad(c,a,b,d,z,f=1){tri(c,a,b,z,f);tri(c,b,d,z,f*.985)}
   function piece(c,g,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(rx!==null)q.setFromEuler(e.set(rx,ry,rz));
    m.compose(p.set(x,y,z),q,s.set(w,h,d));
    const k=colour(c),a=g.attributes.position,b=g.index;
    for(let i=0,sz=b?b.count:a.count;i<sz;i++){
     v.fromBufferAttribute(a,b?b.getX(i):i).applyMatrix4(m);
     pos.push(v.x,v.y,v.z);col.push(k.r,k.g,k.b);
    }
   }
   function geo(key,make){if(!cache.has(key))cache.set(key,make());return cache.get(key)}
   const slab=(c,...a)=>piece(c,geo('b',()=>new T.BoxGeometry(1,1,1)),...a);
   const nug=(c,...a)=>piece(c,geo('n',()=>new T.DodecahedronGeometry(1)),...a);
   function drum(c,x,y,z,r,h,t=1,n=10,rx=0,ry=0,rz=0){
    piece(c,geo(t+'_'+n,()=>new T.CylinderGeometry(t,1,1,n)),x,y,z,r,h,r,rx,ry,rz);
   }
   function rod(c,a,b,r,t=1,n=6){
    v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=v.length();
    q.setFromUnitVectors(up,v.normalize());drum(c,(b[0]+a[0])/2,(b[1]+a[1])/2,(b[2]+a[2])/2,r,len,t,n,null);
   }
   function hoop(c,x,y,z,r,w,n=20){
    piece(c,geo('r'+n+'-'+w,()=>new T.TorusGeometry(1,w,4,n)),x,y,z,r,r,r,PI/2);
   }
   function mesh(parent,x=0,y=0,z=0,mat=material){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
    const a=new T.Mesh(g,mat);parent.add(a);a.position.set(x,y,z);return a;
   }
   return {slab,nug,drum,rod,hoop,tri,quad,mesh};
  }
  return {group,release(){for(const g of cache.values())g.dispose()}};
 }
 function palm(b,x,y,z,h,a=0){
  const dx=h*.085*cos(a),dz=h*.08*sin(a);
  for(let i=0;i<8;i++){
   const j=i/8,k=(i+1)/8;
   b.rod(i%2?'#85492b':'#a05c32',[x+dx*j,y+h*j,z+dz*j],[x+dx*k,y+h*k,z+dz*k],h*(.047-.017*j),.75,7);
  }
  const top=y+h;x+=dx;z+=dz;
  for(let i=0;i<11;i++){
   const angle=i*2.4+a,ux=cos(angle),uz=sin(angle),r=h*(.45-i*.022),lift=.36+i*.07;
   const pt=(u,v=0,w=0)=>[x+ux*u*r-uz*v*r,top+(lift*u-.81*u*u+w)*r,z+uz*u*r+ux*v*r];
   const c=['#36895b','#6fa62a','#23836a','#9bc63d'][i%4];
   for(let j=0;j<7;j++)for(const sign of [-1,1]){
    const t=j/7;const sw=sign*(.048+.108*sin(t*PI));
    b.quad(c,pt(t),pt(t+.13),pt(t+.2,sw,-.05),pt(t+.1,sw,-.062),sign>0?1.1:.85);
   }
  }
  for(let i=0;i<3;i++)b.nug('#ce6021',x+h*.046*cos(i*2),top-h*.062,z+h*.046*sin(i*2),h*.037,h*.058,h*.035);
 }
 function flower(b,x,y,z,r,c){
  for(let i=0;i<6;i++){const a=i*TAU/6;b.nug(c,x+cos(a)*r*.68,y,z+sin(a)*r*.68,r*.61,r*.43,r*.4,0,-a,.28)}
  b.nug('#ffbd30',x,y+.23*r,z,r*.48,r*.4,r*.48);
 }
 function leaves(b,x,y,z,h,k){
  for(let i=0;i<7;i++){
   const a=i*2.4+k,u=cos(a),v=sin(a),l=h*(.55+.084*i);
   const bottom=[x,y,z],point=[x+u*l,y+(1.36-i*.14)*l,z+v*l],mid=[x+u*l*.42,y+l*.65,z+v*l*.42];
   for(const s of [-1,1])b.quad(s>0?'#38895c':'#7ebd37',bottom,mid,point,[mid[0]-v*h*s*.19,mid[1]-h*.1,mid[2]+u*h*s*.19]);
  }
 }
 // Two contrasting biomes. Pools sit below the playable slab so no foliage covers a tile.
 function valley(make,scene,camp){
  const b=make(),rnd=rng(camp?80:47);
  b.slab('#007b86',0,-1.45,12,100,.3,39.7);
  for(let i=0;i<90;i++){
   const x=(rnd()-.5)*40,z=rnd()*21-7;
   if(Math.abs(x)>5.75||Math.abs(z)>5.7)b.nug('#adb952',x,-1.02,z,.062+rnd()*.11,.023,.13+rnd()*.09,0,rnd()*PI);
  }
  // Canyon walls, wind-carved ledges and hanging meadows.
  const rock=camp?['#863c2c','#b35f31','#d98645','#ebaa58']:['#404c71','#65768c','#859787','#d1a35e'];
  for(let i=0;i<33;i++){
   const x=(i-16)*1.36,z=-6.45-rnd()*.41,r=1.34+rnd()*.61,h=1.55+rnd()*.91;
   for(let j=0;j<5;j++)b.drum(rock[min(j,3)],x+.15*sin(i+j),-1.5+(j+.5)*h/5,z,r*(1-.084*j),h*.22,.9,7,0,i*.77);
   b.nug('#547b31',x,h-1.52,z,r*.73,.36,r*.61);
   if(i%3===0&&Math.abs(x)>3.0)palm(b,x,h-1.43,z,1.6+rnd(),i);
   for(let j=0;j<5;j++)leaves(b,x+rnd()*1.9-1,h-1.3,z+.7,.22+rnd()*.28,j);
  }
  for(const side of [-1,1]){
   for(let i=0;i<11;i++){
    const x=side*(7.8+rnd()*1.2+(side<0&&i>=4&&i<=10?3.57:0)),z=-7+i*1.4,h=1.45+rnd()*.9;
    b.nug(rock[1],x,-1,z,2.3,h,2.2,0,rnd());b.nug(rock[3],x,h-1.86,z,2.25,.92,2.12,0,rnd());
    b.nug(camp?'#a8a040':'#629e47',x,h-1.73,z,1.96,.91,1.83,0,rnd());
    if(i%2===0)palm(b,x,h-.95,z,2.5+rnd()*2,i*1.4);
    for(let k=0;k<7;k++){const a=x-side*(.5+rnd()),d=z+rnd();leaves(b,a,h-1.28,d,.4+rnd()*.42,i+k);if(k%2)flower(b,a,h-.98,d,.19,k===1?'#ff5e47':'#ffc959')}
   }
  }
  for(let i=0;i<46;i++){
   const x=rnd()*24-12,z=5.75+rnd()*5;
   b.nug('#5ead60',x,-1.02,z,.14+rnd()*.4,.035,.13+rnd()*.35,0,rnd()*PI);
   if(i%3===0)flower(b,x,-.94,z,.18,i%2?'#fa81aa':'#fff5dc');
  }
  const flows=[];
  for(let f=0;f<3;f++){
   const x=(f-1)*4.48,z=-5.91,top=f===1?2.64:1.52,w=f===1?2.14:1.02;
   for(const side of [-1,1]){
    const xx=x+side*(w*.5+.59);
    b.nug('#a56838',xx,top-.64,z-.65,.89,.78,.61);
    b.nug('#579f46',xx,top-.35,z-.71,1.064,.4,.56);
    for(let j=0;j<6;j++)leaves(b,xx+.47*sin(j),top-.13,z-.59+.27*cos(j),.443,side);
   }
   for(let k=0;k<4;k++)b.slab(rock[k],x,-.68+(top+1)*k/4,-6.74,w+.34,(top+1)*.27,1.56);
   for(const side of [-1,1]){
    for(let k=0;k<4;k++){
     const dx=x+side*(.52*w+.38);
     b.nug(rock[k],dx,-.99+(top+.5)*k/4,z-.028,.67,.67,.56,0,k*.7);
     b.nug('#b76841',dx-side*.15,-.88+(top+.5)*k/4,z+.16,.41,.37,.41,0,k*.95);
     leaves(b,dx,.019+(top+.5)*k/4,z+.22,.28,k);
     if(k===3)palm(b,dx-side*.14,.12+(top+.5)*k/4,z+.05,1.23,side);
    }
    b.nug('#447c3d',x+side*(.53*w+.51),top-.64,z-.06,.79,.43,.66);
    for(let k=0;k<9;k++)leaves(b,x+side*(.54*w+.98*rnd()),top-.33,z-.52*rnd(),.29+rnd()*.25,k);
   }
   for(let j=0;j<14;j++){
    const cx=x+(j-6.5)*w/14;
    const p=[cx,top+.29,-7.055],q=[cx,top+.29,z-.42],r=[cx,top-.49,z+.09],u=[cx,-1,z+.36];
    const line=(a,d,c)=>b.quad(c,a,[a[0]+w/14,a[1],a[2]],[d[0]+w/14,d[1],d[2]],d);
    line(p,q,['#3bcede','#24b4ce','#66d8e9'][j%3]);line(q,r,j%2?'#b6fff5':'#86fcf8');line(r,u,['#49e0ed','#11b5d2','#7be3ff','#069fc3','#72dbf8'][j%5]);
    b.nug('#ecffef',cx,-.71,z+.37,.27,.12+rnd()*.26,.32);
    b.nug('#90eafa',cx+.041,-.79,z+.655,.24,.17,.25);
   }
   flows.push({x,z,top,w});
  }
  // A living fringe in the foreground frames the board, with a clear centre for the controls.
  for(const side of [-1,1]){
   const x=side*5.85,z=7.96;
   b.nug('#986043',x,-1.06,z,2.61,.83,1.91);
   b.nug('#d79857',x,-.92,z,2.54,.83,1.86);
   b.nug('#6c983d',x,-.87,z,2.47,.85,1.79);
   if(camp){
    b.rod('#593025',[x,-.4,z],[x,2.34,z],.071);
    b.nug('#f9b644',x,2.36,z,.17,.21,.17);
   }else palm(b,x,-.02,z,3.1,side);
   for(let j=0;j<21;j++){
    const a=x-side*(1.4+rnd()*.96),d=z-1+rnd()*1.9;
    leaves(b,a,-.47,d,.36+rnd()*.46,j);
    if(j%2)flower(b,a,-.092,d,.186,j%3?'#fff2a6':'#ff824d');
   }
  }
  if(camp){
   // Rugged cloth banners across the cliff pass and a wooden crossing at the waterfront.
   for(const side of [-1,1]){
    const x=side*3.83;
    b.rod('#7d3f21',[x,.2,-5.45],[x,3.94,-5.45],.065);
    b.nug('#ffce58',x,3.96,-5.45,.134,.185,.134);
   }
   const line=t=>[(t-.5)*7.66,3.75-sin(t*PI)*1.39,-5.39];
   for(let i=0;i<15;i++){
    const a=line(i/15),c=line((i+1)/15),d=line((i+.5)/15),tip=[d[0]+.105,d[1]-.59,d[2]+.15];
    b.rod('#663922',a,c,.022);
    b.tri(['#f9b139','#c32519','#008f95'][i%3],a,c,tip);
    b.tri('#ffe295',a,c,[d[0]+.021,d[1]-.131,d[2]+.072]);
   }
   for(let j=0;j<16;j++){
    const x=(j-7.5)*.494;
    b.slab(j%2?'#af6334':'#bf7e3c',x,-.423,7.15,.471,.193,1.52,0,.018*sin(j),.016*cos(j));
    if(j%3===0)for(const z of [6.57,7.72]){
     b.rod('#762e17',[x,-1.31,z],[x,.081,z],.094);
     b.drum('#ffbd52',x,.018,z,.106,.118);
    }
   }
  }else{
   for(let j=0;j<17;j++){
    const a=TAU*j/17,x=1.23*cos(a),z=7.68+.51*sin(a);
    b.nug('#488f57',x,-.996,z,.38,.045,.317,0,a);
    if(j%4===0)flower(b,x,-.921,z,.21,'#ffa5bf');
   }
  }
  b.mesh(scene);return flows;
 }

 function waterSurface(T,scene,noon){
  const wave={value:0};
  const mat=new T.ShaderMaterial({
   uniforms:{wave,cloud:{value:noon?.texture||null},crop:noon?.uniforms?.skyRect||{value:new T.Vector4(0,0,1,1)},summer:{value:noon?1:0}},
   vertexShader:`
    varying vec2 flowPos;
    void main(){
     vec4 w=modelMatrix*vec4(position,1.);
     flowPos=w.xz;
     gl_Position=projectionMatrix*viewMatrix*w;
    }`,
   fragmentShader:`
    varying vec2 flowPos;
    uniform float wave;
    uniform sampler2D cloud;
    uniform vec4 crop;
    uniform float summer;
    void main(){
     vec2 p=flowPos;
     float t=wave*.8;
     p+=.12*vec2(sin(p.y*3.96+t)+sin(p.x*1.28-.4*t),sin(p.x*3.85+.6*t)+cos(p.y*2.7+t));
     float r=sin(p.y*6.7+p.x*1.03+t*2.)+cos(p.y*11.3-p.x*4.14+t)+.61*cos(p.x*7.3+p.y*5.51-2.4*t);
     float depth=smoothstep(4.34,7.7,max(abs(p.x),abs(p.y)));
     vec3 water=mix(vec3(.013,.269,.517),vec3(.047,.732,.725),depth);
     water+=vec3(.011,.036,.052)*r;
     water+=vec3(.19,.206,.171)*smoothstep(1.75,2.27,r);
     water+=vec3(.68,.59,.45)*smoothstep(2.29,2.55,r);
     vec2 wr=vec2(clamp(.5+.058*p.x+.016*r,.011,.989),.774+.14*clamp((p.y-3.2)/7.,.0,1.)+.032*r);
     vec3 reflection=texture2D(cloud,clamp(crop.xy+crop.zw*wr,.002,.998)).rgb;
     float gleam=.4*smoothstep(4.4,7.2,p.y)+.16*smoothstep(4.6,5.7,abs(p.x));
     float sparkle=sin(36.*p.y+4.*p.x+t)+sin(28.*p.y-6.*p.x+2.*t);
     water=mix(water,reflection,summer*clamp(.17+gleam+.07*r,0.,.71));
     water+=vec3(.97,.93,.78)*smoothstep(1.72,2.,sparkle)*(.31+.65*exp(-.61*abs(p.x-1.7)));
     water+=vec3(.048,.071,.092)*pow(.5+.5*cos(19.*p.y-3.*p.x+sin(6.*p.x-2.*t)+r),9.);
     water*=.71+.29*smoothstep(4.5,5.85,max(abs(p.x),abs(p.y)));
     gl_FragColor=vec4(water,1.);
    }`
  });
  const pool=new T.Mesh(new T.PlaneGeometry(70,39.78),mat);
  pool.rotation.x=-PI*.5;pool.position.set(0,-1.103,12);scene.add(pool);return wave;
 }
 // The glass garden and the caravan pass never share a cliff or water surface.
 function outpost(make,scene,T){
  const rnd=rng(521588),b=make(),wall=['#5f545c','#956756','#b07b60','#dca05e','#f8c97f'];
  const post=(x,y,z,h,r=.058)=>b.rod('#692d1b',[x,y,z],[x,y+h,z],r,.84);
  b.slab('#cc905b',0,-1.47,12,100,.7,40);
  for(let i=0;i<28;i++){
   const x=(i-14)*2.15,z=4+rnd()*3;
   b.nug('#ce643d',x,-1.31,z,2.65,.42,1.6,0,rnd());
   for(let j=0;j<4;j++)b.nug(j%2?'#e6884e':'#fbbd68',x,-1.28,9+j*1.1+rnd(),1.75,.36,1.43,0,rnd());
  }
  for(let i=0;i<82;i++){
   const x=-17+rnd()*34,y=-1.08,z=5.8+rnd()*5.45;
   b.nug(i%3?'#bb562b':'#f7c668',x,y,z,.045+rnd()*.122,.034,.045+rnd()*.112,0,rnd());
   if(i%7===0)leaves(b,x,-1.11,z,.29,rnd());
  }
  function stack(x,z,r,h){
   const a=rnd()*PI;
   for(let j=0;j<5;j++)b.drum(wall[j],x+.32*sin(j*.75+a),-1.18+(j+.5)*h/5,z,r*(1-.081*j),h*.208,j%2?.974:.822,7,0,a);
   b.nug('#f8a84f',x,h-1.28,z,r*.708,.2,r*.715);
  }
  for(let i=-12;i<=12;i++){
   const x=1.78*i,h=(Math.abs(x)>5.1?2.4:.69)+1.7*rnd();
   if(Math.abs(x)<2.6)continue;
   stack(x,-6.24-rnd()*.3,1.35,h);
  }
  for(let i=-7;i<=7;i++){
   const x=i*.637;
   const z=-7.34+.19*cos(i);
   if(i!==0)b.drum('#597056',x,-.996,z,.827,.59+Math.abs(x)*.47,.057,5,0,.71*i);
   b.nug('#919940',x,-.953,z,.86,.06+.102*Math.abs(x),.49);
  }
  function awning(x,y,z,r,c){
   const cloth=(j,k)=>[x+(j/6-.5)*r*2,y+r*(1.37+.57*cos(j/3*PI)*cos(j/3*PI)+.075*sin(k*PI/2)),z+k*r*.66];
   for(let j=0;j<6;j++){
    const p=cloth(j,1),q=cloth(j+1,1);
    b.quad(j%2?'#ffda95':c,cloth(j,-1),cloth(j+1,-1),q,p);
    b.tri(j%2?'#ffe891':c,p,q,[(p[0]+q[0])*.5,(p[1]+q[1])*.5-r*.38,p[2]+.09]);
   }
   for(const k of [-1,1])for(const j of [0,6]){
    const [X,Y,Z]=cloth(j,k);
    post(X,y,Z,Y-y+.076,.057);
    b.nug('#ffc150',X,Y+.094,Z,.118,.17,.118);
   }
   b.slab('#6b3728',x,y+.38*r,z,r*1.72,.72*r,r);
   b.slab('#f09349',x,y+.74*r,z,r*1.84,.057,r*1.095);
   for(let j=0;j<5;j++){
    b.drum(j%2?'#ab4228':'#2c8380',x+(j-2)*.32*r,y+.89*r,z,.145*r,.3*r,.83,8);
    b.nug(j%2?'#ffb11f':'#d73f15',x+(j-2)*.32*r,y+1.028*r,z,.136*r,.116*r,.137*r);
   }
  }
  for(const side of [-1,1]){
   for(let j=0;j<9;j++){
    const x=side*(8+rnd()),z=-7+j*1.86;
    stack(x,z,1.85,2.6+1.56*rnd());
    if(j%3===0)palm(b,x,2.46,z,2.85,side);
    for(let i=0;i<5;i++)leaves(b,x-side*1.94,.122,z+i*.21,.3+rnd()*.2,i);
   }
   for(let j=0;j<15;j++){
    const x=side*(7.24+rnd()*11),z=-8.42+rnd()*17;
    stack(x,z,1.7,2.1+1.4*rnd());
   }
   // Two staggered guard towers flank an open sunlit pass.
   const x=side*2.47,z=-6.743;
   for(let j=0;j<3;j++){
    b.slab(['#994326','#c45c2e','#ef9947'][j],x,.1+j*1.23,z,1.79-.16*j,1.27,1.82-.19*j);
    b.slab('#f9ba67',x,.72+j*1.23,z,1.83-.14*j,.13,1.87-.2*j);
   }
   b.slab('#235667',x,2.32,z+.75,.464,.79,.039);
   for(let k=-1;k<=1;k++)b.slab('#f9b754',x+.56*k,3.43,z+.57,.34,.42,.28);
   b.slab('#0e7b7c',x,.98,z+.89,1.68,.32,.035);
   for(let j=-2;j<=2;j++)b.slab('#ffc356',x+j*.314,.98,z+.921,.156,.156,.032,0,0,PI*.25);
   awning(side*4.63,-1.12,-6.93,1.31,side===1?'#b52121':'#00878a');
   palm(b,side*3.448,-.84,-6.45,3.76,side);
   for(let j=0;j<3;j++)awning(side*11.8,.86,-4+j*5.32,1.96,j%2?'#b12618':'#036b70');
   awning(side*4.998,-1.11,9.16,1.47,side===1?'#b13227':'#037680');
  }
  for(const k of [-1,1])for(let j=0;j<4;j++){
   const x=k*(1.26+j*.96),z=-6.45;
   b.rod('#df934a',[x,-1.02,z],[x,.09,z],.14);
   b.nug('#e58d37',x,-.832,z,.39,.47,.39);
  }
  for(let i=0;i<24;i++){
   const z=-7.75+i*.1;
   b.slab('#de7752',0,-1.086,z,.28+3.85*i/24,.118,.25);
   b.slab('#f9b057',0,-1.015,z,.135+2.48*i/24,.02,.19);
  }
  // Irrigated gardens frame the dusty path. No new squares or collision rules.
  for(let i=0;i<148;i++){
   const x=(i%2?1:-1)*(.85+5.4*rnd()),z=-6.45+.98*rnd(),r=.09+.37*rnd();
   b.nug(i%2?'#127163':'#79942a',x,-1.014,z,r,r*.73,r*.85,0,6*rnd());
   for(let j=0;j<4;j++){
    const a=TAU*rnd(),u=.06+rnd()*.17;
    b.tri(['#117c54','#73962a','#d3e244','#25a455'][j],[x-u,-1,z],[x+u,-1,z],[x+.35*sin(a),-.68+r*.91,z+.3*cos(a)]);
   }
   if(i%4===0)flower(b,x,-.55,z,.102,i%8?'#ff4924':'#fff9dd');
  }
  b.mesh(scene);
 }
 function skyDome(T,scene,camp,noon){
  const clock={value:0},night={value:0};
  const glow=new T.ShaderMaterial({uniforms:{clock,night,camp:{value:camp?1:0}},
   vertexShader:`varying vec2 pos;
    void main(){pos=position.xy*vec2(7.,7.)-vec2(0.,2.2);gl_Position=vec4(position.xy,1.,1.);}`,
   fragmentShader:`varying vec2 pos;uniform float clock,night,camp;
    float noise(vec2 p){vec2 q=fract(p);q=q*q*(3.-2.*q);vec2 i=floor(p);
     vec4 h=fract(sin((i.x+i.y*57.)+vec4(0.,1.,57.,58.))*4375.5453);
     return mix(mix(h.x,h.y,q.x),mix(h.z,h.w,q.x),q.y);}
    void main(){
     vec2 p=pos+vec2(0.,3.);vec2 sun=vec2(.07+.21*sin(.15*clock),3.7+.28*night);
     float day=clamp((p.y-1.)*.166,0.,1.);
     vec3 sky=mix(mix(vec3(.97,.69,.37),vec3(1.,.33,.11),camp),mix(vec3(.098,.55,.77),vec3(.46,.24,.57),camp),day);
     sky=mix(sky,mix(vec3(.47,.28,.55),vec3(.025,.038,.185),day),night);
     vec2 m=vec2(p.x*.117-clock*.022,p.y*.47);
     float f=noise(m)*.46+.34*noise(2.3*m)+.15*noise(4.5*m)+.05*noise(m*8.);
     sky=mix(sky,mix(vec3(1.,.78,.48),vec3(.98,.52,.42),day),smoothstep(.44,.76,f)*(.91-.7*night));
     float d=length((p-sun)*vec2(1.59,1.));
     vec3 burn=mix(vec3(1.,.48,.17),vec3(.78,.84,1.),night);
     sky+=burn*(.73*exp(-d*.52)+.93*(1.-smoothstep(1.,1.1,d)));
     sky+=night*step(.983,noise(floor(p*2.6)))*(1.-smoothstep(.035,.16,length(fract(p*2.6)-.5)));
     gl_FragColor=vec4(sky,1.);
    }`});
  const wall=new T.Mesh(new T.PlaneGeometry(2,2),glow);
  wall.frustumCulled=false;wall.renderOrder=-414;glow.depthWrite=false;glow.depthTest=false;scene.add(wall);
  return(t,twilight)=>{
    const ready=Boolean(noon?.texture?.image?.width);
    wall.visible=!ready;
    if(ready)noon.update(t);
    else{clock.value=t;night.value=twilight}
   };
 }
 // Travelling dromedaries. Each animal carries a single hump, a woven saddle, provisions and a bell.
 function caravan(make,T,scene,group){
  const root=group(scene),b=make(),fur='#c97023',light='#ffaa50',umber='#7f3525';
  b.nug(fur,.01,.92,0,.665,.319,.267);
  b.nug(light,-.036,1.121,0,.346,.297,.216);
  b.rod(fur,[.39,.79,0],[.659,1.118,0],.167,.89);
  b.rod(fur,[.659,1.109,0],[.755,1.563,0],.135,.71);
  b.nug(light,.816,1.602,0,.221,.132,.127,0,0,-.065);
  b.nug('#ffd283',.978,1.552,0,.13,.081,.117);
  b.nug(umber,.98,1.521,0,.13,.033,.116);
  for(const k of [-1,1]){
   b.nug('#27171c',.856,1.621,k*.11,.027,.034,.024);
   b.nug(fur,.68,1.735,k*.093,.052,.095,.03,0,0,.43);
   b.slab('#027978',-.117,1.07,k*.235,.664,.347,.07);
   b.slab('#de321a',-.117,.897,k*.248,.685,.087,.079);
   for(let i=-2;i<=2;i++)b.slab('#ffe182',-.117+i*.13,1.045,k*.281,.083,.083,.028,0,0,PI/4);
   b.nug('#98502c',-.33,1.304,.132*k,.176,.157,.13);
   b.rod('#f8ce58',[.994,1.611,k*.066],[.76,1.48,k*.118],.021);
  }
  b.nug('#ffc128',.687,1.131,.168,.067,.083,.064);
  b.rod(umber,[-.542,.94,0],[-.675,.463,0],.028);
  const leg=make();leg.rod(fur,[0,0,0],[0,-.706,0],.091,.56);leg.nug(umber,.028,-.701,0,.085,.049,.07);
  const body=b.mesh(root),shank=leg.mesh(root);const line=[];
  for(let i=0;i<4;i++){
   const animal=i?body.clone():body;root.add(animal);
   const legs=Array.from({length:4},(_,j)=>{
    const a=j||i?shank.clone():shank;
    root.add(a);a.position.set((j%2?1:-1)*.37-2.23*i,.758,j<2?-.13:.13);return a;
   });
   line.push({animal,legs});
  }
  return t=>{
   const x=((t*.791+12.64)%31)-10;
   root.position.set(x,-1.052,7.68);
   for(let i=0;i<4;i++){
    const {animal,legs}=line[i],phase=t*3.46+i*2.12;
    animal.position.set(-2.23*i,.032*sin(phase*2),.12*sin(i));
    legs.forEach((a,j)=>{a.rotation.z=.356*sin(phase+(j%2?PI:0)+(j<2?0:2.85));a.position.z=(j<2?-.13:.13)+animal.position.z});
   }
  };
 }
 // Flowing whitewater with a sheet of mist, a double rainbow and a small reed skiff.
 function waterGarden(T,scene,make,group,falls,kid){
  const t0={value:0},open={value:0};
  const veil=new T.ShaderMaterial({
   uniforms:{t0,open},transparent:true,side:T.DoubleSide,depthWrite:false,
   vertexShader:`varying vec2 u;uniform float t0;
    void main(){u=uv;
     vec3 p=position;p.z+=.06*sin(8.*u.x+u.y*13.+t0*4.)+.13*(1.-u.y);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
   fragmentShader:`varying vec2 u;uniform float t0,open;
    void main(){
     float m=u.y+.069*sin(u.x*26.4)+t0*.91;
     float a=sin(3.2*m+u.x*23.)+.65*cos(m*4.+u.x*73.)+.48*sin(9.*m+u.x*159.)+.37*cos(3.*m+u.x*314.);
     float mist=.68*smoothstep(.78,1.,u.y)+1.-smoothstep(.0,.23,u.y)+.86*smoothstep(.68,2.,a);
     vec3 c=mix(vec3(.03,.42,.64),vec3(.26,.89,.93),u.y+.25*a);
     c=mix(c,vec3(.93,1.,.98),clamp(mist,0.,1.));
     gl_FragColor=vec4(c,.87+.083*open);
    }`
  });
  const arc=new T.ShaderMaterial({
   uniforms:{open},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
   vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 u;uniform float open;void main(){
    float k=(length(vec2(u.x-.5,u.y*.469))-.365)*13.;
    vec3 col=.54+.46*cos(4.6*k+vec3(.12,1.95,3.7));
    gl_FragColor=vec4(col,smoothstep(.0,.22,k)*(1.-smoothstep(.77,1.,k))*(.32+.39*open));
   }`
  });
  
  const arch=new T.Mesh(new T.PlaneGeometry(10.4,4.1),arc);
  arch.position.set(0,2.18,-5.53);arch.rotation.x=-.63;scene.add(arch);
  const temple=make();
  for(const {x,z,top,w} of falls){
   const mesh=new T.Mesh(new T.PlaneGeometry(w,top+.93,21,14),veil);
   mesh.position.set(x,top*.5-.31,z+.316);scene.add(mesh);
   for(const k of [-1,1]){
    const dx=x+k*(w*.5+.285),dz=z+.073;
    temple.drum('#b15d2b',dx,top*.5,dz,.183,top+.8,.85,9);
    for(let i=0;i<6;i++){
     temple.drum(i%2?'#ffd260':'#117473',dx,top*(i+.3)/6,dz,.215,.18,.98,12);
    }
    temple.nug('#ffda77',dx,top+.36,dz,.246,.342,.247);
   }
   for(let i=-1;i<=1;i++)temple.slab(i?'#ffcd69':'#0b545b',x,top+.596+i*.117,z-.03,w+.93,.104,.509);
   temple.nug('#ffca31',x,top+.613,z+.246,.37,.382,.19);
   temple.nug('#127692',x,top+.608,z+.403,.232,.219,.125);
  }
  temple.mesh(scene);
  const root=group(scene),craft=make(),passenger=window.BOYardHero?.(T,scene,kid);
  // Reed hull, weathered plank seats, rattan gunwales and coral pennant.
  const edge=(v,k)=>[v*2.15,-.03+.61*pow(v,4),k*(.51-.48*pow(v,4))];
  for(let i=-12;i<12;i++){
   const v=i/12,u=v+1/12;
   for(const k of [-1,1]){
    const a=edge(v,k),b=edge(u,k),c=[b[0]*.88,b[1]-.28,b[2]*.46],d=[a[0]*.88,a[1]-.28,a[2]*.46];
    craft.quad(i%2?'#ad5122':'#d38331',a,b,c,d);
    craft.rod('#ffd169',a,b,.043);
    if(i%3===0)craft.rod('#6b331c',a,d,.024);
   }
   const w=edge(v,1);
   craft.slab('#995520',w[0],w[1]-.093,0,.191,.068,w[2]*1.8);
  }
  for(const x of [-.85,.95])craft.slab('#d58231',x,.033,0,.29,.109,.96);
  craft.rod('#94502c',[-1.39,.011,0],[-1.39,1.51,0],.046);
  craft.tri('#d82c32',[-1.39,1.47,0],[-1.39,.91,0],[-2.31,.85,.09]);
  craft.rod('#ffdf74',[-1.39,1.48,0],[-2.31,.86,.09],.031);
  for(let j=0;j<2;j++){
   const x=j?1.14:-.784;
   craft.drum('#f18d33',x,.255,0,.199,.287,1.32,13);craft.hoop('#ffe789',x,.342,0,.268,.088);
   for(let i=0;i<4;i++)flower(craft,x+.127*sin(i*1.65),.411,.135*cos(i*1.65),.098,i%2?'#ff5d7b':'#ffe8a4');
  }
  craft.mesh(root);
  if(passenger){
   passenger.root.rotation.y=PI+.21;passenger.root.rotation.x=-.334;
   passenger.root.scale.setScalar(1.612);
  }
  const paddle=make();paddle.rod('#bb632d',[-.05,.67,0],[.46,-.4,1.2],.055);
  paddle.nug('#f3b545',.49,-.45,1.28,.195,.276,.423,.65);
  const blade=paddle.mesh(root,.41,.2,.126);
  const ripples=make();ripples.hoop('#c8fffb',0,0,0,.58,.021,32);
  const wave=ripples.mesh(scene),other=wave.clone();scene.add(other);
  const update=(t,dt,victory,prize,joy,gesture,wide,small,inlet,motion)=>{
   t0.value=t;open.value=victory?1:prize;
   arch.position.y=2.31+.097*cos(.43*t)+.19*open.value;
   root.position.set(small?-5.73:wide?-7.361+.127*sin(t):1.249*sin(.318*t),-.832+.087*sin(t*2.42),small?(inlet>0?-1.931:1.932):wide?2.363:7.651+.151*cos(.7*t));
   root.scale.setScalar(small?.591:wide?.876:1.034);
   root.rotation.y=(small?1.188:0)+.142*cos(.49*t);root.rotation.z=.025*sin(t*2.28);
   blade.rotation.x=.4*sin(2*t);blade.rotation.z=.58*sin(2*t+.41);
   // Keep the explorer at a readable scale independently of the skiff.
   // On a kick they leave the deck, pivot in mid-air and spring back from the tile.
   if(passenger){
    const a=passenger.root,l=motion,q=l.jump?clamp(l.jump.age/.72,0,1):0;
    const f=l.jump&&l.jump.age>.72?clamp((l.jump.age-.72)/.64,0,1):0;
    const out=q*q*(3-2*q),back=f*f*(3-2*f);
    const air=l.quiet?0:sin(q*PI)+sin(f*PI),blend=l.quiet?0:out-back;
    const kick=l.jump,turn=out+back,home=small?1.39:wide?2.16:1.94;
    const size=home+(1.54-home)*blend+.25*air;
    const x=root.position.x,z=root.position.z,y=root.position.y+.07;
    a.position.set(x+((kick?.x||0)-x)*blend+.48*air*(f>0?1:-1),
     y+(.28-y)*blend+1.22*air,z+((kick?.z||0)-z)*blend+.27*air);
    a.scale.setScalar(size);
    a.rotation.set(.52-.14*blend-.18*air-.13*l.cast,
     PI+.186*sin(t*1.53)+(l.quiet?0:turn*TAU)+l.aim*.82*l.cast,.30*air*(f>0?1:-1)-l.aim*l.cast*.25,'YXZ');
    if(l.ride&&!l.quiet){
     const {x:sx,z:sz,l:lift,u,angle}=l.ride;
     const v=clamp(min(u,1-u)*7,0,1);
     a.position.lerp(new T.Vector3(sx,.67+.26*lift,sz),v);
     a.rotation.set(.48-.13*lift,PI+.46*sin(angle)*v,.21*lift*cos(t*5),'YXZ');
     a.scale.setScalar(home+v*(1.71-home))
    }
    passenger.update(dt,t,{hop:{air:.43*air},speed:l.ride?.23:air*.84,action:l.ride?'cheer':air>.12?'cheer':blend>.91?'take':joy>0||victory?'cheer':l.cast>0||gesture>0?'take':'idle',
     greeting:t<2.32&&!kick&&!l.cast&&!l.ride,phase:l.ride?.21+.67*l.ride.u:air>.12?.4:blend>.91?.4:l.cast?1-l.cast:joy>0?1-joy/1.4:victory?prize:gesture>0?1-gesture/1.11:.5,wind:.64+.36*air});
    l.lead.copy(a.position);l.lead.y+=.79*size;
   }
   for(const [j,w] of [wave,other].entries()){
    const f=(t*.66+j*.5)%1;
    w.position.set(root.position.x+.84,-1.053,root.position.z+1.22);
    w.scale.set(.47+1.26*f,1,.17+.72*f);w.visible=f<.83;
   }
  };
  update.dispose=()=>passenger?.dispose();return update;
 }
 function flutter(T,scene,camp){
  // A single draw call for the wind-borne particles.
  const n=camp?190:147,r=rng(camp?603:248),g=new T.BufferGeometry();
  const x=[],z=[],y=[],a=new T.BufferAttribute(new Float32Array(n*3),3);
  for(let i=0;i<n;i++){x.push(r()*24);z.push(r()*22-11);y.push(.16+r()*3.7)}
  g.setAttribute('position',a);
  const m=new T.PointsMaterial({color:camp?0xffd572:0xfff9aa,size:.075,transparent:true,opacity:.79,depthWrite:false,blending:T.AdditiveBlending});
  const obj=new T.Points(g,m);obj.frustumCulled=false;scene.add(obj);
  return (t,energy)=>{
   m.size=.079+.045*energy;
   for(let i=0;i<n;i++){
    const px=((x[i]+t*(camp?1.7+.78*sin(i):.45))%24)-12,pz=z[i]+.53*sin(.77*t+i);
    const outside=Math.abs(px)>5.63||Math.abs(pz)>5.77;
    a.setXYZ(i,px,outside?y[i]+.52*sin(t*2.8+x[i])-1.02:-2,pz);
   }
   a.needsUpdate=true;
  };
 }

 // The banner is a flexible 3D strip, attached at both ends to the watch posts.
 function pennants(T,make,scene){
  const b=make();
  const line=(u,dy=0)=>[(u-.5)*5,2.89-sin(PI*u)*.81+dy,-5.98+.11*sin(PI*u)];
  for(let i=0;i<13;i++){
   const a=i/13,c=(i+1)/13;
   b.rod('#5c2a19',line(a),line(c),.024);
   b.tri(['#d52d19','#0e8587','#ffe360'][i%3],line(a+.006),line(c-.006),line((a+c)/2,-.469));
   b.tri('#fff0ac',line(a+.007,.014),line(c-.007,.014),line((a+c)/2,-.128));
  }
  for(const side of [-1,1]){
   const x=side*2.475,y=3.27,z=-6.79;
   b.rod('#60331a',[x,y,z],[x,4.634,z],.045);
   b.nug('#ffba42',x,4.694,z,.116,.172,.116);
   for(let j=0;j<8;j++){
    const p=(u,h)=>[x+u*1.19,4.56+h-.22*u+.124*sin(u*5.2),z+.13*sin(u*5.2)];
    b.quad(j===2?'#fcbb3f':side>0?'#a52517':'#026a7b',p(j/8,0),p((j+1)/8,0),p((j+1)/8,-.556),p(j/8,-.556));
   }
  }
  const mesh=b.mesh(scene),pos=mesh.geometry.attributes.position,rest=pos.array.slice();
  return t=>{
   for(let j=0;j<pos.count;j++){
    const x=rest[j*3],y=rest[j*3+1],z=rest[j*3+2],f=z>-6.41?.166:.21;
    pos.setZ(j,z+sin(t*3.9+x*4.1+.88*y)*f);pos.setY(j,y+.056*sin(t*4+x*5));
   }
   pos.needsUpdate=true;
  };
 }
 function koiSchool(make,scene,group){
  const school=[];
  for(let j=0;j<3;j++){
   const body=make(),fin=make(),c=['#fc6232','#ffc542','#faf6cf'][j];
   body.nug(c,0,.016,0,.337,.071,.14);
   body.nug('#ff4324',.219,.01,0,.106,.087,.126);
   body.nug('#fff5c5',.031,.052,0,.091,.041,.135);
   for(const k of [-1,1]){
    fin.tri('#ff6431',[0,0,0],[-.25,0,k*.142],[-.182,0,0]);
    body.tri(c,[.1,0,k*.09],[-.057,0,.229*k],[-.009,0,k*.092]);
    body.nug('#102643',.245,.063,.079*k,.026,.024,.026);
   }
   const fish=group(scene);body.mesh(fish);const tail=fin.mesh(fish,-.24,.02,0);
   school.push({fish,tail});
  }
  return t=>{
   for(let j=0;j<school.length;j++){
    const {fish,tail}=school[j],u=.62*t+j*1.13;
    const x=sin(u)*3.26,z=5.926+.474*cos(1.89*u)+.046*j;
    fish.position.set(x,-1.045,z);fish.rotation.y=-Math.atan2(-.896*sin(1.89*u),3.26*cos(u));
    tail.rotation.y=.71*sin(t*9.15+j);
   }
  };
 }

 function tiles(make,parent,s,group){
  const n=s.n,size=8.8/n,b=make();
  const center=i=>[(i%n-(n-1)/2)*size,(floor(i/n)-(n-1)/2)*size];
  const gate=center(s.route[0])[1],goal=center(s.route.at(-1))[1];
  // Layered plinth, ivory trim and turquoise stone inlay.
  b.slab('#673226',0,-.84,0,9.12,1,9.12);
  b.slab('#c48038',0,-.49,0,9.23,.16,9.23);
  b.slab('#0e625f',0,-.36,0,9.08,.14,9.08);
  b.slab('#0a424d',0,-.23,0,8.98,.18,8.98);
  for(let i=0;i<20;i++)for(const side of [-1,1]){
   b.slab('#f9d660',i*.432-4.12,-.355,4.55*side,.125,.125,.07,0,0,.785);
   b.slab('#ffdc74',4.55*side,-.355,i*.432-4.12,.07,.125,.125,.785);
  }
  for(const side of [-1,1]){
   const z=side<0?gate:goal;
   b.drum('#874127',side*5,-.68,z,.765,1.24,.84,16);
   b.drum('#eaba54',side*5,-.06,z,.711,.13,.98,16);
   b.drum('#194957',side*5,.041,z,.65,.17,.96,16);
   b.hoop('#f9c757',side*5,.13,z,.613,.064);
   b.slab('#542922',side*4.66,.012,z,.55,.125,.33*size);
  }
  b.drum('#1bbcd7',-5,.133,gate,.555,.05,1,20);
  b.slab('#2ceee6',-4.68,.14,gate,.56,.038,.269*size);
  b.drum('#9d763a',5,.13,goal,.535,.05,1,20);
  b.mesh(parent);
  const tree=make();palm(tree,0,0,0,1.29,0);leaves(tree,0,0,0,.36,1);flower(tree,-.28,.2,.1,.155,'#ff7c42');
  tree.slab('#26dcdb',-.34,-.04,0,.56,.025,.26*size);
  const grown=tree.mesh(parent,5,.181,goal);
  const water=make();water.hoop('#a9fff0',0,0,0,.445,.084);water.hoop('#72fbff',0,.046,0,.255,.12);
  water.nug('#0773cd',0,.27,0,.213,.24,.213);water.drum('#018cde',0,.54,0,.212,.41,.02,12);
  water.nug('#d7fffc',-.069,.35,.168,.065,.085,.046);
  const emblem=water.mesh(parent,-5,.162,gate);
  // One geometry per elbow and straight variant. Stone, brass, glaze, and a luminous stream share an origin.
  // Gilt, bevelled rotors sit in separate stone sockets. Keep the channel
  // centre and aperture identical to the original logical board.
  const stone=make(),waterLily=make();
  const edge=(v,r,y)=>[r*cos(v),y,r*sin(v)];
  for(let j=0;j<48;j++){
   const a=j*TAU/48,b=(j+1)*TAU/48,lit=.96+.092*cos(a+1.29);
   const ring=(c,r,y,u,h)=>stone.quad(c,edge(a,r,y),edge(b,r,y),edge(b,u,h),edge(a,u,h),lit);
   ring('#031c39',.499,-.135,.496,-.061);
   ring('#874221',.496,-.061,.487,-.004);
   ring('#d28031',.487,-.004,.479,.028);
   ring('#fff097',.479,.028,.458,.044);
   ring('#097780',.458,.044,.398,.037);
   ring('#ffd279',.398,.037,.379,.044);
   stone.tri('#ffe5a4',edge(a,.379,.044),edge(b,.379,.044),[0,.019,0],lit);
   if(j%2===1&&Math.abs(sin(2*a))>.76)
    stone.slab('#f6db81',...edge(a,.427,.046),.027,.012,.009,0,-a);
   if(j%12===6)continue;
  }
  for(let j=0;j<4;j++){
   const a=(2*j+1)*PI/4,orb=(r,y)=>edge(a,r,y);
   stone.drum('#643619',...orb(.433,.047),.057,.035,.85,9);
   stone.drum('#ffd777',...orb(.433,.064),.049,.015,1,9);
   stone.nug('#1aa9af',...orb(.433,.083),.039,.029,.039);
   stone.nug('#b7fff5',...orb(.433,.102),.014,.009,.014);
   for(let k=-1;k<=1;k++){
    const c=k===0?'#095567':'#157389';
    const arc=a+.23*k;
    waterLily.tri(c,edge(arc-.101,.581,-.072),edge(arc+.101,.581,-.072),edge(arc,.503,-.055));
   }
   waterLily.slab('#bb7b42',...orb(.598,-.072),.109,.027,.109,0,-a);
   waterLily.slab('#ffe499',...orb(.598,-.054),.063,.02,.063,0,-a);
  }
  const channels=[];
  const sample=(type,t,r=0,y=.058)=>type===0?[r,y,t-.5]:[.5-(.5-r)*cos(t*PI/2),y,-.5+(.5-r)*sin(t*PI/2)];
  for(let type=0;type<2;type++){
   const edge=make(),surf=make();
   for(let j=0;j<12;j++){
    const strip=(target,c,r1,r2,y1,y2=y1)=>{
     target.quad(c,sample(type,j/12,r1,y1),sample(type,(j+1)/12,r1,y1),sample(type,(j+1)/12,r2,y2),sample(type,j/12,r2,y2));
    };
    strip(edge,'#11273b',-.2,.2,.05);strip(edge,j%3?'#163d49':'#214852',-.115,.115,.053);
    for(const k of [-1,1]){
     strip(edge,'#bd6328',.157*k,.188*k,.097,.055);
     strip(edge,'#ffe9a4',.142*k,.157*k,.097,.097);
     strip(edge,'#35727a',.12*k,.142*k,.055,.097);
     strip(surf,'#2979e4',0,.148*k,.091);
     strip(surf,'#4afcfc',.026*k,.118*k,.098);
    }
    strip(surf,'#bafffe',-.1,-.084,.104);
   }
   channels.push({edge,surf});
  }
  const models=[],items=[],droplet=make(),bud=make(),probe=make();
  droplet.nug('#ffffff',0,0,0,.038,.017,.042);
  leaves(bud,0,0,0,.109,3);flower(bud,0,.105,0,.077,'#fff066');
  probe.hoop('#fff6a8',0,0,0,.37,.054,36);probe.hoop('#ffab18',0,0,0,.398,.035,36);
  const circle=probe.mesh(parent);circle.visible=false;
  function instance(name,factory,root){
   const a=models[name];if(!a)return models[name]=factory.mesh(root);
   const m=a.clone(false);root.add(m);return m;
  }
  function orientation(v){return [5,10].includes(v)?[0,v===5?0:1]:[1,[3,6,12,9].indexOf(v)]}
  for(let i=0;i<s.tiles.length;i++){
   const [x,z]=center(i),node=group(parent,x,0,z),[type,k]=orientation(s.tiles[i]);
   node.scale.setScalar(size);
   instance('socket',waterLily,group(parent,x,0,z)).scale.setScalar(size);
   instance('stone',stone,node);instance('c'+type,channels[type].edge,node);
   const wet=instance('w'+type,channels[type].surf,node),spark=instance('dot',droplet,node);
   const flower=s.sprouts.includes(i)?instance('bud',bud,node):null;
   flower?.position.set(.338,.06,-.338);
   node.rotation.y=-k*PI/2;
   items.push({node,type,wet,spark,flower,rotation:node.rotation.y,val:s.tiles[i],lag:0,fill:false});
  }
  return {size,center,items,circle,grown,emblem,goal,sample};
 }
 function fetchWater(s){
  const reach=[],n=s.n,start=s.route[0],dx=[0,1,0,-1],dz=[-1,0,1,0],q=[];
  if(s.tiles[start]&8){q.push(start);reach[start]={from:3,step:0}}
  for(let k=0;k<q.length;k++){
   const i=q[k];
   for(let d=0;d<4;d++){
    const x=i%n+dx[d],z=floor(i/n)+dz[d],j=z*n+x;
    if(x<0||x>=n||z<0||z>=n||reach[j]||!(s.tiles[i]&(1<<d))||!(s.tiles[j]&(1<<((d+2)%4))))continue;
    reach[j]={from:(d+2)%4,step:k+1};q.push(j);
   }
  }
  return reach;
 }
 // Baked maze topology drives the worn sandstone lanes and the shadows below
 // rock outcrops. A strip of shallow water surrounds this island at the spring.
 function sandyPaths(T,parent,s,size,time){
  const n=s.n,raster=new Uint8Array(n*n*4);
  for(let i=0;i<s.grid.length;i++){
   raster[4*i]=s.grid[i]?255:0;
   raster[4*i+1]=s.grid[i]===2?255:0;
   raster[4*i+2]=s.tents.includes(i)?255:0;
   raster[4*i+3]=255;
  }
  const map=new T.DataTexture(raster,n,n,T.RGBAFormat);
  map.needsUpdate=true;map.generateMipmaps=false;
  const mat=new T.ShaderMaterial({
   uniforms:{lanes:{value:map},n:{value:n},clock:time},
   vertexShader:`varying vec2 p;void main(){p=position.xy*vec2(1.,-1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 p;uniform sampler2D lanes;uniform float n,clock;
    float hash(vec2 p){
     vec3 q=fract(vec3(p.xyx)*vec3(.1031,.273,.487));
     q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
     vec2 u=floor(p),v=fract(p);v=v*v*(3.-2.*v);
     return mix(mix(hash(u),hash(u+vec2(1,0)),v.x),mix(hash(u+vec2(0,1)),hash(u+1.),v.x),v.y);
    }
    void main(){
     vec2 u=p/10.35*n+.5*n,i=floor(u),f=fract(u)-.5;
     vec2 side=step(vec2(0.),f)*2.-1.;
     vec2 target=i+side;
     vec2 can=step(vec2(0.),target)*(1.-step(vec2(n),target));
     vec2 c=(i+.5)/n;
     vec3 tile=texture2D(lanes,c).rgb;
     float right=texture2D(lanes,c+vec2(side.x/n,0.)).r*can.x;
     float down=texture2D(lanes,c+vec2(0.,side.y/n)).r*can.y;
     float land=noise(p*2.3),detail=noise(p*5.9);
     float edge=length(max(abs(p)-4.7,0.))+.109*(land-.5)+.049*(detail-.5);
     float d=length(f*vec2(1.-right,1.-down));
     if(right*down>.5){
      float diag=texture2D(lanes,c+side/n).r;
      d=mix(min(abs(f.x),abs(f.y)),.45-1.21*length(.5-abs(f)),diag);
     }
     d+=.089*(land-.5)+.057*(detail-.5);
     float lane=tile.r*(1.-smoothstep(.22,.36,d));
     float margin=tile.r*(1.-smoothstep(.3,.37,d));
     float dust=hash(floor(p*127.));
     float step=.026*sin(p.x*9.21+p.y*21.4+land*5.62)+.018*sin(p.y*32.1+p.x*11.33);
     vec3 sand=mix(vec3(.80,.423,.197),vec3(.93,.669,.31),land);
     sand+=vec3(.08,.114,.078)*margin;
     sand=mix(sand,mix(vec3(.987,.771,.418),vec3(1.,.884,.609),land),lane);
     sand+=vec3(.11,.079,.044)*smoothstep(.22,.25,d)*(1.-smoothstep(.253,.27,d))*tile.r;
     sand*=.968+.119*(dust-.5)+step*(1.-.65*lane);
     float shade=noise(.71*p+vec2(.21*sin(clock*.8),-.09*clock));
     sand*=mix(vec3(.75,.646,.639),vec3(1.07,1.06,1.04),smoothstep(.12,.64,shade));
     sand*=.56+.44*max(tile.r,smoothstep(.2,.58,length(f)));
     sand*=1.-tile.b*(1.-smoothstep(.21,.69,length(f+vec2(-.13,.0))))*.53;
     sand*=.84+.16*(1.-smoothstep(.31,.65,edge));
     if(edge>.645){
      float r=sin(edge*48.+land*5.-clock*2.3)+.81*cos(p.x*12.3+p.y*6.9+clock);
      vec3 water=mix(vec3(.04,.362,.49),vec3(.05,.805,.78),smoothstep(.639,.989,edge));
      water+=.139*vec3(.79,1.,1.)*r+.311*smoothstep(1.21,1.57,r);
      water+=vec3(.45,.45,.28)*(1.-smoothstep(.656,.735,edge));
      sand=mix(water,vec3(.624,.353,.226)*(.92+.29*land),smoothstep(.98,1.09,edge));
     }
     if(edge>1.16)discard;
     gl_FragColor=vec4(sand,1.);
    }`
  });
  const o=new T.Mesh(new T.PlaneGeometry(12,12),mat);o.rotation.x=-PI/2;o.position.y=-.012;parent.add(o);
  return ()=>{mat.dispose();map.dispose()}
 }
 function sanctuary(T,scene,make,group,halo,camp){
  const g=group(scene),wood=make(),lenses=[],fires=[],b=make();
  if(camp){
   // Twin braziers mark the skyline, and a spray of droplets lands in the basin.
   for(const k of [-1,1]){
    const x=2.47*k,y=3.48,z=-6.273;
    wood.drum('#7d401f',x,y,z,.287,.541,1.32,9);
    wood.drum('#ffe477',x,y+.14,z,.396,.067,1,9);
    wood.drum('#fa7c27',x,y+.282,z,.331,.198,.59,8);
    const flame=make();
    for(let j=-2;j<3;j++){
     const dx=.128*j,dy=.36-.075*Math.abs(j);
     flame.nug('#ff6614',dx,.11,0,.179,dy,.162,.19,0,j*.24);
     flame.nug('#ffdf61',dx,.223,.028,.126,dy*.963,.139,.19,0,j*.27);
     flame.nug('#fffee1',dx,.03,.156,.087,dy*.542,.096,.032,0,j*.12);
    }
    const tip=flame.mesh(g,x,y+.55,z+.11);
    const h=halo(g,1.49,0xff9f26,.95);h.position.set(x,y+.52,z+.274);h.rotation.x=-.814;
    fires.push({tip,h,k});
    for(let j=0;j<34;j++){
     const a=j/34,px=5.795*k,pz=10.66*a-5.43,r=.124+.109*sin(j*.82);
     wood.nug(j%2?'#96462e':'#d37d31',px,.072,pz,.286,r,.24,0,j);
     if(j%5===0)leaves(wood,px,.126,pz,.374,j)
    }
    for(let j=-16;j<=16;j++){
     const px=j*.322,pz=5.778*k;
     wood.nug(j%2?'#813923':'#c0662a',px,-.104,pz,.293,.174+.083*sin(j*1.221),.162,0,j);
     if(j%5===0)leaves(wood,px,.038,pz,.249,j)
    }
   }
   wood.mesh(g);
   const shine=halo(g,1.28,0x14edff,.57);shine.rotation.x=-.71;shine.position.set(0,.535,.233);
   for(let j=0;j<12;j++){
    const k=j%3;
    b.nug(k===0?'#fffbde':k===1?'#3ccfff':'#8afaff',.6*sin(j*7.491),sin(j*2.124)*.1,.55*cos(j*3.12),.032,.093,.032)
   }
   const drops=b.mesh(g);
   for(let j=0;j<4;j++){
    const o=j?drops.clone():drops;g.add(o);lenses.push(o)
   }
   return (t,win)=>{
    for(const {tip,h,k} of fires){
     tip.scale.set(1+.21*sin(5*t),1+.34*cos(t*7.459+k)+.176*sin(t*11.882)+.393*win,1);
     tip.rotation.z=.18*sin(8.99*t+k);
     h.material.opacity=.71+.17*cos(7.19*t+k)+.161*sin(t*12.382);
    }
    shine.material.opacity=.27+.17*sin(t*4.9)+.38*win;
    for(let j=0;j<lenses.length;j++){
     const a=lenses[j],u=(t*1.21+j*.25)%1,f=.37+u*.56;
     a.position.set(-.1,.207+(.87+win*.5)*sin(u*PI),.36*u);a.scale.set(f,.81,f);
     a.rotation.y=t*.47+j*1.31
    }
   }
  }
  // Fresnel glints at each curtain of the falls.
  for(const side of [-1,0,1]){
   const h=halo(g,1.91,0x59f8ff,.64);
   h.position.set(side*4.49,.41,-5.241);h.rotation.x=-.789;lenses.push(h)
  }
  return (t,win)=>lenses.forEach((h,j)=>h.material.opacity=.31+.071*sin(t*3.7+j)+.39*win)
 }
 function campBoard(make,parent,s,group,T,time){
  const n=s.n,size=10.35/n,rnd=rng(243+s.round*31),b=make();
  const center=i=>[(i%n-(n-1)/2)*size,(floor(i/n)-(n-1)/2)*size];
  const pos=(x,y)=>[(x-210)*10.35/404,(y-210)*10.35/404];
  b.slab('#723936',0,-.77,0,10.7,1.22,10.7);b.slab('#ba6137',0,-.49,0,10.79,.28,10.79);
  b.slab('#d99743',0,-.22,0,10.86,.31,10.86);b.slab('#e5bb7b',0,-.086,0,10.46,.123,10.46);
  const release=sandyPaths(T,parent,s,size,time);
  const icons=[],fruit=[];
  for(let i=0;i<n*n;i++){
   const [x,z]=center(i),sz=size;
   if(!s.grid[i]){
    b.nug('#8d4325',x,-.02,z,sz*.64,.14,sz*.613);
    b.nug('#8b7d39',x+.063*sz,-.015,z+.081*sz,sz*.65,.026,sz*.676);
    b.nug('#477343',x+.095*sz,.003,z+.066*sz,sz*.611,.036,sz*.631);
    for(let j=0;j<5;j++){
     const a=j*1.62,h=(.13+rnd()*.3)*sz,r=(.23+rnd()*.16)*sz;
     b.nug(j%2?'#665462':'#826462',x+cos(a)*.222*sz,h*.21,z+sin(a)*.22*sz,r,h,r,0,a);
     b.nug('#d59466',x+cos(a)*.222*sz,h*.85,z+sin(a)*.22*sz,r*.89,h*.58,r*.79,.15,a);
    }
    leaves(b,x-.24*sz,.12,z+.29*sz,.22*sz,i);
    if(i%3===1)palm(b,x,.23,z,.91*sz,i);
    leaves(b,x-.16*sz,.246,z-.13*sz,.327*sz,i);
    if(i%2)leaves(b,x+.344*sz,.07,z+.33*sz,.244*sz,i+2);
    if(i%5===0)flower(b,x-.225*sz,.235,z+.36*sz,.079*sz,'#ffe161');
    for(let j=0;j<13;j++){
     const angle=j*2.4,u=x+.36*sz*cos(angle),v=z+.36*sz*sin(angle),h=(.039+.13*rnd())*sz;
     b.tri(j%2?'#77923f':'#3a8a62',[u-.053*sz,.038,v],[u+.053*sz,.05,v],[u+.078*sz*cos(angle),h,v+.082*sz*sin(angle)]);
    }
    continue;
   }

   for(let j=0;j<12;j++){
    const u=x+(rnd()-.5)*sz,v=z+(rnd()-.5)*sz;
    b.nug(j%3===0?'#bf8946':'#f5c77f',u,-.016,v,.098*rnd(),.019,.064*rnd());
   }
   if(s.grid[i]===2){
    b.nug('#ce7a37',x,-.015,z,.49*sz,.063,.44*sz);
    for(let row=-1;row<=1;row++)for(let j=0;j<6;j++){
     const p=a=>[x+(a-3)*.104*sz,.06,z+(.18*row+.05*sin(a))*sz];
     b.rod('#ffe080',p(j),p(j+1),.026*sz);
    }
   }
   if(s.grid[i]===3){
    const f=make();
    for(let j=-1;j<2;j++)f.nug('#fd8e27',.126*j,.15,0,.105,.178,.115,0,0,j*.41);
    leaves(f,0,.31,0,.15,1);f.hoop('#ffe663',0,.035,0,.32,.06);
    fruit.push({i,item:f.mesh(parent,x,.05,z)});
   }
  }
  // Spring rock, collecting basin and wet garden.
  b.drum('#9e5c33',0,0,0,size*.57,.16,1,18);
  b.drum('#13c3d5',0,.076,0,size*.495,.062,1,20);
  b.hoop('#dffce2',0,.108,0,size*.416,.043);
  for(let j=-1;j<2;j++){
   b.nug('#7c4b38',j*.306*size,.19,-size*.33,.32*size,.36*size,.294*size);
   b.nug('#ac7454',j*.306*size,.55,-size*.33,.26*size,.32*size,.26*size);
   leaves(b,j*.39*size,.21,-.26*size,.257,j);
  }
  b.rod('#16c5f2',[0,.65,-.42],[0,.16,.11],.133);b.rod('#f1fff7',[0,.64,-.29],[0,.16,.19],.049);
  b.mesh(parent);
  for(const i of s.tents){
   const [x,z]=center(i),root=group(parent,x,0,z);
   root.scale.setScalar(size);
   const t=make();
   t.nug('#b6773d',.112,.001,.078,.655,.045,.56);
   t.nug('#a66230',0,0,0,.565,.049,.49);
   t.nug('#724323',0,.044,0,.437,.032,.39);
   // Sewn wedge tent with open flap, brass finials, striped fabric and guy ropes.
   t.slab('#432638',0,.21,.158,.64,.311,.19);
   for(const k of [-1,1]){
    t.rod('#6e3d29',[k*.38,0,.34],[k*.38,.37,.34],.024);
    t.rod('#f7da81',[0,.68,.31],[k*.44,0,.45],.009);
    t.rod('#f7da81',[0,.68,-.31],[k*.44,0,-.45],.009);
    t.slab('#da6b31',k*.34,.16,0,.099,.32,.635);
    t.quad('#f4ce87',[0,.585,.335],[k*.354,.305,.335],[k*.35,.037,.332],[k*.19,.037,.332]);
    t.tri('#a44425',[0,.58,.35],[k*.35,.303,.35],[k*.19,.259,.35]);
    t.drum('#ffb947',k*.28,.163,.383,.05,.158,.73,8);
    for(let j=0;j<7;j++){
     const roof=(v,w)=>[v*k,.65-v*.86+(w*w)*.41,w];
     t.quad(j===1||j===5?'#ffe690':'#b83322',roof(0,j*.116-.406),roof(.461,j*.116-.406),roof(.461,(j+1)*.116-.406),roof(0,(j+1)*.116-.406));
    }
    t.rod('#ffe5a4',[0,.712,.415],[k*.457,.309,.415],.021);
   }
   t.rod('#ffca65',[0,.638,-.414],[0,.638,.419],.024);
   for(let j=-1;j<=1;j++)t.slab(j?'#027978':'#ffe6a1',j*.081,.066,.366,.079,.022,.22);
   t.mesh(root);
   const a=make(),d=make();
   // Water-drop silhouette faces the player even in bird's-eye view.
   a.nug('#fffeda',0,.01,-.085,.232,.207,.071);
   a.drum('#fffeda',0,.163,-.115,.192,.367,.01,13);
   a.nug('#044887',0,0,0,.196,.183,.111);
   a.drum('#044887',0,.156,0,.19,.318,.01,13);
   a.nug('#1fd4fa',0,0,.049,.157,.155,.091);a.drum('#26c7fc',0,.137,.047,.146,.26,.012,13);
   a.nug('#ffffff',-.058,.036,.132,.044,.065,.024);
   if(s.star===i){
    const pt=j=>[-.272+sin(j*PI/5)*(j%2?.066:.156),.12+cos(j*PI/5)*(j%2?.066:.156),.1];
    for(let j=0;j<10;j++)a.tri('#ffcd16',[-.272,.12,.11],pt(j),pt(j+1));
   }
   // Split ring out as its own horizontal guide.
   const hoop=make();hoop.hoop('#fff19c',0,.062,0,.523,.035);
   const ring=hoop.mesh(root);
   d.nug('#007558',0,0,0,.184,.183,.075);
   d.rod('#efff94',[-.114,.01,.081],[-.03,-.083,.081],.025);
   d.rod('#efff94',[-.034,-.085,.081],[.12,.089,.081],.026);
   const marker=a.mesh(root,0,.83,.296),ok=d.mesh(root,0,.82,.29);
   marker.rotation.x=ok.rotation.x=-.84;
   icons.push({i,marker,ok,ring,root});
  }
  return {size,center,pos,icons,fruit,release};
 }

 // One hand on a sluice, one bird on the wind. These are fictional side challenges.
 // The clock and the award both belong to the save so pausing cannot refill them.
 function makeWaterwheel(T,scene,make,group,halo){
  const hub=group(scene,0,2.75,-5.59);
  hub.rotation.x=-.79;
  const b=make(),inner=make(),base=make(),buckets=make();
  const pt=(a,r,z)=>[r*sin(a),r*cos(a),z];
  const rim=(shape,c,r,width,depth,z)=>{
   for(let i=0;i<64;i++){
    const a=i*TAU/64,d=(i+1)*TAU/64,up=z+depth/2,down=z-depth/2;
    shape.quad(c,pt(a,r,up),pt(a,r-width,up),pt(d,r-width,up),pt(d,r,up),.94+.14*cos(3*a));
    for(const k of [r,r-width])shape.quad(c,pt(a,k,down),pt(a,k,up),pt(d,k,up),pt(d,k,down),k===r?.8:.52)
   }
  };
  for(let j=0;j<2;j++){
   const z=j?.19:-.14;
   rim(b,'#6b311f',1.87,.185,.084,z);
   rim(b,'#f7a638',1.846,.097,.056,z+.054);
   rim(b,'#ffef8b',1.854,.026,.021,z+.091);
  }
  rim(b,'#165869',.755,.12,.105,.24);rim(b,'#ffc950',.703,.046,.047,.314);
  for(let i=0;i<16;i++){
   const a=i*TAU/16,rot=-a;
   const block=(c,r,w,h,z,d)=>b.slab(c,...pt(a,r,z),w,h,d,0,0,rot);
   if(i%2===0){
    block('#6f2f19',.971,.174,1.65,.12,.21);
    block('#cd742c',1.176,.134,1.27,.224,.034);
    block('#ffe476',1.196,.037,.96,.249,.038);
   }
   block('#73391d',1.924,.191,.409,.027,.57);
   block('#039eae',1.995,.194,.22,.278,.07);
   block('#ffd26b',2.08,.249,.071,.016,.658);
   b.nug('#fff4a2',...pt(a,1.764,.31),.065,.065,.043);
   b.nug(i%2?'#00c6c3':'#ed4120',...pt(a,.695,.359),.066,.066,.054);
   for(let j=0;j<2;j++){
    const side=j?1:-1;
    inner.tri(j?'#f8b835':'#fff5a2',pt(a,.184,.385),pt(a+side*.096,.328,.386),pt(a,.57,.372));
   }
   for(let j=0;j<4;j++){
    const k=a+j*TAU/64;
    buckets.nug(j%2?'#a8fffb':'#3acdf6',...pt(k,1.955+.043*sin(i+j),.226),.074,.047,.064);
   }
  }
  for(const [z,r,c] of [[.254,.455,'#ff9928'],[.341,.346,'#133a50'],[.398,.267,'#aa4d0c']]){
   b.drum(c,0,0,z,r,.125,.93,18,PI/2)
  }
  b.nug('#08eada',0,0,.516,.215,.215,.16);
  b.nug('#eaffff',-.066,.085,.655,.067,.057,.046);
  const wheel=b.mesh(hub),crown=inner.mesh(hub),splash=buckets.mesh(hub);
  for(const k of [-1,1]){
   const x=k*1.776;
   base.rod('#662719',[x,-.7,-5.55],[k*.046,2.743,-5.648],.155,1,8);
   base.rod('#feba46',[x,-.7,-5.442],[k*.046,2.743,-5.518],.064,1,8);
   base.nug('#ffbe42',x,.143,-5.255,.231,.186,.146);
  }
  base.mesh(scene);
  const halo1=halo(hub,2.77,0xffb443,.66),halo2=halo(hub,.98,0x19f4ff,.41);
  halo1.position.z=-.29;halo2.position.z=.61;
  const line=make();
  for(let k=0;k<24;k++){
   const a=k*PI/12;
   line.tri(k%2?'#ffce45':'#fff291',pt(a-.027,2.17,-.11),pt(a+.027,2.17,-.11),pt(a,k%2?2.34:2.58,-.11));
  }
  const sun=line.mesh(hub);
  let spin=0;
  return (t,dt,prize,lit,small)=>{
   hub.position.y=small?1.69:2.75;hub.scale.setScalar(small?.601:1);
   spin+=dt*(.337+prize*4.16+(lit?.38:0));
   wheel.rotation.z=splash.rotation.z=-spin;crown.rotation.z=spin*.28;
   sun.rotation.z=t*.18;sun.scale.setScalar(1+prize*.12);
   halo1.material.opacity=.43+.34*prize+.054*cos(t*2.7);
   halo2.material.opacity=.34+prize*.4;
   halo2.scale.setScalar(.96+.31*prize);
  }
 }
 // Modelled in flight coordinates, head along +Z. The wrists and outer primaries
 // follow the wing root with a short delay on every upstroke.
 function makeFalcon(T,scene,make,group,halo){
  const root=group(scene),body=make(),holder=group(root),branches=[];
  const gold='#f3ae32',bright='#ffe799',ink='#271b33';
  body.nug('#65302b',0,.02,0,.265,.251,.648,.08);
  body.nug('#e29242',0,.036,.25,.241,.273,.446,.113);
  body.nug('#fff4da',0,.185,.535,.229,.241,.247);
  body.nug('#f9da95',0,.111,.636,.177,.147,.174);
  body.nug(gold,0,.167,.829,.121,.075,.14,.42);
  body.nug('#693028',0,.084,.911,.062,.082,.052,-.32);
  body.hoop(gold,0,.109,.372,.23,.101,14);
  for(let j=-4;j<=4;j++){
   const k=j*.078;
   body.nug(j%2?'#c58139':'#f3d58b',k*.49,.036,-.731,.079,.046,.446,-.142,-k,0);
   body.nug('#47273b',k*.923,.003,-1.038,.067,.036,.080,0,-k,0)
  }
  for(const k of [-1,1]){
   body.nug(ink,k*.139,.216,.706,.051,.064,.053);
   body.nug('#fffbd8',k*.144,.236,.749,.015,.014,.012);
   body.nug('#9f643b',k*.133,.292,.681,.078,.032,.092,0,k*.15,-k*.23);
   body.rod(gold,[k*.141,-.113,.057],[k*.137,-.32,.191],.036,.76);
   body.nug(bright,k*.14,-.314,.208,.063,.042,.076);
   const inner=make(),outer=make(),wing=group(root,.167*k,.082,.089),wrist=group(wing,.89*k,.094,.063);
   inner.nug('#714032',k*.404,.074,-.026,.601,.104,.217,0,.102*k,.084*k);
   for(let j=0;j<9;j++){
    const u=j/8;
    inner.nug(j%2?'#e39943':'#b56633',k*u*.804,.063+.095*u,-.169+.081*u,.106,.047,.378,0,-k*(.23+.31*u),.045);
    inner.nug('#fbde90',k*u*.824,.082+.092*u,-.018+.123*u,.083,.066,.212,0,-k*.34,.076);
    const shift=.162+.59*u;
    outer.nug(j%2?'#382137':'#573031',k*shift,.038*u,u*.6-.522,.084,.042,.528-u*.179,0,-k*(.576+u*1.13),0);
    outer.nug(j%2?'#dd8e3f':'#efbc6f',k*(shift-.139),.031+.033*u,u*.49-.328,.094,.046,.306-u*.071,0,-k*(.69+u),0);
   }
   outer.nug('#ffe494',.293*k,.102,.065,.403,.046,.112,0,-.13*k,.031*k);
   inner.mesh(wing);outer.mesh(wrist);
   branches.push({k,wing,wrist})
  }
  body.mesh(root);
  const b=make();b.nug('#b53920',0,-.553,.185,.244,.273,.226);
  b.hoop('#ffcb59',0,-.534,.185,.227,.09);
  b.drum('#11fcff',0,-.328,.185,.126,.115,1.28,9);
  b.hoop('#fff3a9',0,-.299,.185,.147,.167);
  for(const k of [-1,1])b.rod('#ffc54b',[.18*k,-.443,.185],[.135*k,-.269,.187],.028);
  b.mesh(holder);
  const flare=halo(holder,.83,0x2cdfff,.84);flare.position.set(0,-.45,.37);
  const location=group(scene),circle=make();
  for(const k of [-1,1]){
   circle.rod('#75300e',[k*.16,.86,.025],[0,.648,.015],.054);
   circle.rod('#fff09a',[k*.16,.91,.02],[0,.69,.02],.035)
  }
  circle.hoop('#fff988',0,.052,0,.587,.044);circle.hoop('#fa8c12',0,.032,0,.643,.034);
  const aim=circle.mesh(location);aim.visible=false;
  const shade=halo(scene,1,0x32162a,.38,true);shade.rotation.x=-PI/2;
  return (t,f,at,x,z,quiet,small)=>{
   holder.visible=!!f;shade.visible=!!f;aim.visible=!!f;root.visible=true;
   let bank,climb;
   if(f){
    const a=f.elapsed/f.duration,u=a*a*(3-2*a),lift=sin(u*PI);
    root.position.set(x+(at[0]-x)*u,1.89+1.73*lift+.28*(1-u),z+(at[1]-z)*u);
    root.rotation.y=Math.atan2(at[0]-x,at[1]-z);
    root.scale.setScalar(.75+.23*lift);
    bank=.19*sin(u*TAU);climb=-.31*cos(PI*u);
    location.position.set(at[0],0,at[1]);
    const {x:px,z:pz}=root.position;shade.position.set(px+.104,.074,pz);
    shade.scale.set(1.25+.58*lift,.67+.26*lift,1);shade.material.opacity=.46-.24*lift;
    holder.rotation.x=.21*cos(16*t);
   }else{
    const a=t*.67-.63;
    root.position.set(2.06*sin(a),4.02+.48*sin(1.77*t)+.2*cos(a),-6.51+.41*cos(a));
    root.scale.setScalar(1.207+.18*cos(a));
    root.rotation.y=.59*cos(a);
    bank=-.23*sin(a);climb=-.15-.079*sin(2.14*t)
   }
   if(!f&&small){root.scale.multiplyScalar(.736);root.position.y-=1.194;root.position.z+=.54;root.position.x*=.696}
   root.rotation.z=bank;root.rotation.x=climb;
   for(const {k,wing,wrist} of branches){
    const phase=t*(f?11.673:5.7);
    wing.rotation.z=k*(.17+.412*cos(phase));
    wrist.rotation.z=k*(-.306+.44*cos(phase-.914));
    wrist.rotation.y=k*(.124+.126*cos(phase-.84))
   }
  }
 }
 // A swimmer follows the directed channel. Successive articulated parts turn
 // out of phase so the fan tail lags the head at each bend.
 // Each tent has a small family and clay drinking bowls. The greeting arm
 // moves independently of the feet. A brass lantern follows its wrist.
 function waitingVillagers(make,group,board,s){
  const body=make(),arm=make(),troupe=[];
  body.drum('#813728',0,.11,0,.109,.19,.56,11);
  body.drum('#ffc441',0,.175,0,.088,.063,1.17,11);
  body.nug('#f2a268',0,.302,0,.095,.116,.093);
  body.nug('#422231',0,.349,-.027,.114,.119,.114);
  body.nug('#ffe4ac',0,.394,.012,.134,.079,.121);
  body.slab('#ff9134',0,.369,.106,.157,.026,.034);
  for(const k of [-1,1]){
   body.nug('#3c1721',k*.041,.314,.081,.013,.017,.017);
   body.nug('#69331f',k*.053,.038,.023,.036,.031,.049);
  }
  body.rod('#c87245',[.067,.23,0],[.166,.141,.022],.034,.83);
  arm.rod('#a34a27',[0,0,0],[-.105,.051,0],.037,.839);
  arm.rod('#ed9a60',[-.105,.051,0],[-.101,.144,.036],.027,.846);
  arm.nug('#ffbd7a',-.102,.144,.041,.033,.034,.033);
  arm.drum('#b66b29',-.11,.202,.045,.039,.056,1.58,9);
  arm.drum('#a2feff',-.11,.238,.045,.051,.021,1,9);
  for(const {i,root} of board.icons){
   const k=i%s.n===s.n-1?-1:1,x=group(root,k*.405,.043,.415);
   const coat=troupe.length?troupe[0].coat.clone():body.mesh(x),hand=troupe.length?troupe[0].hand.clone():arm.mesh(x,-.056,.225,0);
   x.add(coat,hand);x.scale.set(k*1.17,1.17,1.17);x.rotation.x=-.246;
   troupe.push({i,root:x,hand,coat})
  }
  return t=>{
   for(const {i,root,hand} of troupe){
    const need=s.waiting.includes(i),phase=t*(need?3.643:1.61)+i;
    root.rotation.z=.079*sin(phase);
    hand.rotation.z=need?.081+.68*sin(phase):-.58+.204*sin(phase);
   }
  }
 }
 // A circle of winged water drops rotates just above the central spring.
 // A short helix follows each refill without masking the playable cells.
 function springCrest(T,scene,make,group,halo){
  const base=make(),drops=make(),ripple=make();
  for(let i=0;i<24;i++){
   const a=i*TAU/24,x=cos(a),z=sin(a);
   base.slab(i%2?'#563526':'#bb7932',x*.975,.023,z*.975,.124,.078,.186,0,-a);
   base.slab(i%2?'#15c2bd':'#ffdb72',x*.961,.078,z*.961,.071,.044,.155,0,-a);
   if(i%2)continue;
   base.tri('#b07135',[x*.89,.073,z*.89],[cos(a+.218)*.96,.071,sin(a+.218)*.96],[x*1.176,.014,z*1.176]);
   drops.nug(i%4?'#f1ffff':'#23eaff',x*.764,.021,z*.764,.031,.085,.032)
  }
  base.hoop('#ffd578',0,.117,0,.90,.025,36);
  base.hoop('#0bacb3',0,.093,0,.864,.034,36);
  ripple.hoop('#defffb',0,.041,0,1.014,.026,32);
  const groupRoot=group(scene);base.mesh(groupRoot);
  const splash=drops.mesh(groupRoot),ring=ripple.mesh(groupRoot),glow=halo(groupRoot,1.11,0x56ddff,.61);
  glow.position.y=.186;glow.rotation.x=-.915;
  let fullness=-1,current=0;
  return (t,dt,size,jars,quiet)=>{
   if(fullness!==jars){if(fullness>=0&&jars>fullness)current=1;fullness=jars}
   groupRoot.scale.setScalar(.673*size);
   const burst=quiet?0:current;
   current=max(0,current-dt*1.055);
   splash.position.y=.157+.048*sin(4.5*t)+.71*sin(PI*burst);splash.rotation.y=t*1.431;
   ring.visible=burst>.02;ring.scale.setScalar(1.12+.35*burst);ring.position.y=.145+burst*.16;
   glow.material.opacity=.153+.391*burst+.071*sin(t*3.78)
  }
 }
 function riverKoi(T,scene,make,group,halo){
  const root=group(scene),hip=group(root,0,0,-.275),tail=group(hip,0,0,-.435),swim=[];
  const body=make(),waist=make(),fan=make(),fin=make(),shine=make();
  const cream='#fff4bd',red='#f34615',gold='#ffac18',warm='#ffd455',ink='#13304d';
  const taper=(mesh,z,r,d,c)=>mesh.nug(c,0,0,z,r,r*.854,d);
  taper(body,.022,.338,.572,gold);
  taper(body,.325,.281,.314,cream);
  body.nug(red,0,.203,.316,.218,.093,.249,.237);
  body.nug('#ff470b',0,.251,-.087,.283,.086,.217);
  body.nug('#cb4914',0,-.048,.601,.126,.038,.063,.36);
  for(const k of [-1,1]){
   body.nug(ink,k*.177,.095,.511,.078,.092,.063);
   body.nug('#fff9fb',k*.187,.123,.552,.029,.034,.033);
   body.nug('#ffa141',k*.179,-.052,.451,.115,.088,.122);
   body.rod(cream,[k*.119,-.073,.571],[k*.309,-.082,.658],.015,.61);
   body.rod(warm,[k*.304,-.082,.658],[k*.45,-.114,.593],.011,.43);
   for(let j=0;j<4;j++){
    const v=j*.129;
    body.nug(j%2?red:cream,k*.29,.059+.061*sin(v*7.),.195-v,.037,.094,.068,0,k*.04,-k*.31);
   }
  }
  for(let k=0;k<6;k++){
   const a=k/5;
   fin.nug(k===5?red:k%2?gold:warm,.29-.067*a,.025,-.071-.19*a,.303-.092*a,.039,.084,0,.29+.682*a);
   fin.nug(cream,.54-.291*a,.031,-.134-.293*a,.055,.037,.057);
  }
  for(let j=0;j<5;j++)body.tri(j%2?red:warm,[0,.205,.116-j*.09],[0,.203,.021-j*.09],[0,.472-.029*j,-.12-j*.116]);
  body.mesh(root);
  for(const k of [-1,1]){
   const paddle=fin.mesh(root,k*.232,.054,.109);
   paddle.scale.x=k;swim.push(paddle)
  }
  taper(waist,-.089,.243,.297,red);taper(waist,-.287,.176,.235,cream);
  taper(waist,-.411,.129,.181,gold);waist.mesh(hip);
  for(let j=-5;j<=5;j++){
   const k=j/5;
   fan.nug(j%3?gold:red,k*.19,.016,-.209-.103*k*k,.073,.061,.271+.124*k*k,.031,-.748*k);
   fan.nug(cream,k*.409,.019,-.47-.145*Math.abs(k),.068,.051,.113,0,-.748*k)
  }
  fan.mesh(tail);
  const glow=halo(root,1.12,0xffb344,.56);glow.rotation.x=-.925;glow.position.z=-.155;
  const wake=group(scene);
  for(let i=0;i<16;i++){
   const x=((i*17)%13-6)*.067,z=(i%5)*.427;
   shine.nug(i%2?'#fffac4':'#bbffff',x,.078*sin(i),-z-.214,.038,.039,.142-.016*(i%5))
  }
  shine.mesh(wake);
  let age=0,from=null,to=null,through=[],hold=0,finish=null,visible=false;
  function sail(points,linger,end){
   if(!points.length)return;
   through=points.slice();from=through.shift();to=through.shift();age=0;hold=linger;finish=end;visible=true
  }
  function dive(t,dt,hide){
   root.visible=visible&&!hide;wake.visible=!!to&&root.visible;
   if(!visible)return;
   if(dt)age+=dt;
   if(to){
    const duration=clamp(.156*hypot(to[0]-from[0],to[1]-from[1]),.32,.732);
    const f=clamp(age/duration,0,1);
    const angle=Math.atan2(to[0]-from[0],to[1]-from[1]);
    root.position.set(from[0]+(to[0]-from[0])*f,.657+.642*sin(PI*f),from[1]+(to[1]-from[1])*f);
    root.rotation.y=angle;root.rotation.x=-.427*cos(PI*f);
    root.scale.setScalar(.791+.244*sin(PI*f));
    if(f>=1){from=to;to=through.shift();age=0}
   }else{
    const u=clamp(age/hold,0,1),a=PI*u+.19;
    root.position.set(from[0]+.34*sin(2*a),.601+.271*sin(a),from[1]+.259*cos(2*a));
    root.rotation.y=a*2;root.rotation.x=.12+.13*sin(a*2);root.scale.setScalar(.821*(1-u*u));
    if(u===1){visible=false;if(finish)finish()}
   }
   root.rotation.z=.138*sin(t*7.1);
   hip.rotation.y=.286*sin(11.55*t);tail.rotation.y=.524*sin(11.55*t-1.12);
   swim[0].rotation.z=.48*sin(10.57*t);swim[1].rotation.z=-swim[0].rotation.z;
   wake.position.copy(root.position);wake.rotation.copy(root.rotation)
  }
  root.visible=wake.visible=false;
  return {sail,dive,clear(){root.visible=wake.visible=visible=false;through=[];finish=null}}
 }
 // Each village starts as a dry encampment. On delivery the canopy unfurls
 // and the watered garden rises around the tent. No new blocked cells.
 function campGardens(T,parent,make,group,board,s){
  const green=make(),sail=make(),mist=make();
  for(const sign of [-1,1]){
   const x=sign*.35;
   leaves(green,x,.032,.286,.137,sign);
   flower(green,x*.89,.117,.387,.086,sign===1?'#fff983':'#ff5c77');
   green.rod('#693a22',[x,.036,-.264],[x,.778,-.264],.037,.83);
   green.nug('#ffe273',x,.824,-.264,.055,.103,.055);
   for(let j=0;j<6;j++){
    const shape=(t,d)=>[sign*.486*t,.746-.116*t-.294*t*t+d*d*.267,d];
    const z=-.409+j*.137,c=j%2?'#017879':'#10b5ab';
    sail.quad(c,shape(0,z),shape(1,z),shape(1,z+.14),shape(0,z+.14))
   }
   sail.rod('#ffe073',[0,.791,.421],[sign*.491,.398,.421],.031);
   for(let j=0;j<3;j++)sail.slab('#fff7ac',sign*.288,.61,-.23+.225*j,.118,.074,.087,0,0,sign*-.8)
  }
  for(let j=0;j<18;j++){
   const a=j*2.4;
   mist.nug(j%3?'#67feff':'#fff893',.513*sin(a),.22*sin(j*1.1),.46*cos(a),.033,.053,.036)
  }
  mist.hoop('#e0fff6',0,0,0,.49,.032);
  let actors=[];
  for(const p of board.icons){
   const garden=group(p.root),beds=actors.length?actors[0].beds.clone():green.mesh(garden);
   const cloth=actors.length?actors[0].cloth.clone():sail.mesh(garden);
   const ring=actors.length?actors[0].ring.clone():mist.mesh(p.root);
   garden.add(beds,cloth);p.root.add(ring);
   garden.visible=ring.visible=false;
   actors.push({i:p.i,garden,beds,cloth,ring,lift:s.waiting.includes(p.i)?0:1})
  }
  return (t,dt,quiet)=>{
   for(const patch of actors){
    if(s.waiting.includes(patch.i))continue;
    const u=patch.lift=quiet?1:min(1,patch.lift+dt*1.17);
    patch.garden.visible=true;patch.garden.scale.y=1-pow(1-u,4)+.087*sin(PI*u);
    patch.ring.visible=u<1;patch.ring.rotation.y=t*1.94;
    patch.ring.position.y=.853*sin(PI*u)+.123;patch.ring.scale.setScalar(.23+.943*sin(PI*u));
   }
  }
 }
 // Animated water pulse between waypoints. The arc is separate from walkable
 // directions so a dashed preview never overrides the dry-land path planner.
 function relayArc(T,scene,make,group){
  const head=make(),gem=make(),body=make();
  for(let i=0;i<5;i++){
   const a=TAU*i/5;
   head.tri('#ffab27',[0,0,.058],[.477*sin(a),.477*cos(a),.058],[.221*sin(a+.62),.221*cos(a+.62),.109]);
   head.tri('#fff393',[0,0,.06],[.477*sin(a),.477*cos(a),.058],[.221*sin(a-.62),.221*cos(a-.62),.11])
  }
  head.nug('#ff7521',0,0,0,.24,.24,.085);
  body.nug('#754210',0,0,0,.104,.104,.104);
  body.nug('#ffde52',0,.025,.074,.077,.077,.077);
  gem.nug('#fffaba',0,.019,.076,.139,.137,.129);
  const rings=group(scene),node=head.mesh(rings),pulse=gem.mesh(rings);
  const first=body.mesh(rings),dots=[first];
  for(let j=1;j<14;j++){const o=first.clone();rings.add(o);dots.push(o)}
  rings.visible=false;node.rotation.x=-.76;
  return (t,board,first,last)=>{
   rings.visible=last!=null;if(!rings.visible)return;
   const [x,z]=board.center(first),[u,v]=board.center(last),span=clamp(.187*hypot(u-x,v-z),.35,1.22);
   const at=(o,k)=>{
    o.position.set(x+(u-x)*k,board.size*.93+span*sin(PI*k),z+(v-z)*k+.27*board.size)
   };
   for(let i=0;i<14;i++)at(dots[i],.1+.057*i);
   at(pulse,(t*.791)%1);
   node.position.set(u+.284*board.size,1.188*board.size,v+.416*board.size);
   node.rotation.z=.23*cos(4.1*t);
  }
 }

 // Distinct shelves of sediment, vaulted tent cabins and wheat-dyed cloth
 // give the spring and canyon different silhouettes at the horizon.
 function terrace(T,scene,make,group,halo,camp,wind){
  const mesh=make(),rnd=rng(281),set=group(scene),strings=[];
  const jewels=make();
  for(const side of [-1,1]){
   for(let j=0;j<7;j++){
    const x=side*(j*.99+3.387),z=-7.548-.416*cos(j*1.72);
    const y=camp?1.96+1.468*cos(j*1.944):.336+.485*sin(j);
    if(j===0||!camp&&j%3===0)palm(mesh,x,y-.46,z,1.84+rnd()*1.17,j);
    if(camp){
     for(let k=0;k<5;k++){
      const h=.47*k+y-1.68;
      mesh.nug(['#66443d','#995745','#d68444','#e8a34f','#f9c773'][k],x+.16*sin(j+k),h,z,.947-.08*k,.62,.613,j*.09,k*.32)
     }
    }else{
     for(let k=0;k<4;k++){const yy=y-.21+.48*k;
      mesh.nug(['#064a63','#08645f','#30835a','#8db84d'][k],x+.13*k,yy,z,1.41-.125*k,.56,.614,.217*k,j*.33)
     }
    }
   }
   for(let j=0;j<25;j++){
    const x=side*(5.364+rnd()*1.45),z=-5.49+rnd()*10.78;
    const y=camp?.09:-.946;
    if(!camp){
     mesh.nug('#17796b',x,y,z,.35,.062,.29,0,j*.391);
     if(j%3===0)flower(mesh,x,y+.075,z,.186,['#ff76ac','#ffa62c','#fffce8'][j%7%3]);
    }else{
     const x2=x+side*.714;
     mesh.nug('#9c5439',x2,y-.23,z,.371,.263,.351);
     if(j%5===0)leaves(mesh,x2,y,z,.516,j)
    }
   }
   if(camp){
    const x=side*2.46,y=2.911,z=-5.814;
    const flag=make(),w=.59;
    for(let i=0;i<18;i++){
     const p=(j,k)=>[w*k,-j*.102,.062+.107*cos(j*.65)];
     for(let k=0;k<7;k++){
      const a=k*2/7-1,b=(k+1)*2/7-1;
      flag.quad(!k||k===6?'#f9d76a':i===1||i===16?'#eba541':'#ae2021',p(i,a),p(i,b),p(i+1,b),p(i+1,a));
     }
    }
    flag.tri('#9b201c',[-w,-1.83,.08],[w,-1.83,.08],[0,-2.208,.104]);
    flag.slab('#ffc962',0,-.96,.206,.536,.536,.059,0,0,.785);
    flag.slab('#008386',0,-.96,.251,.343,.343,.077,0,0,.785);
    mesh.rod('#ffd496',[x-w-.17,y,z],[x+w+.17,y,z],.069);
    strings.push(flag.mesh(set,x,y,z))
   }else{
    // Clusters of high palms frame the rainbow in the water garden.
    for(let j=0;j<6;j++){
     const x=side*(2.43+j*.39),z=-5.717-.19*j;
     const h=.978+.263*cos(j*1.43);
     leaves(mesh,x,2.25-j*.167,z,h,j);
     flower(mesh,x,2.74-j*.193,z+.28,.26,j%2?'#f77c41':'#fc638e')
    }
    palm(mesh,3.213*side,1.74,-6.36,2.283,side*.591);
   }
   for(let j=0;j<13;j++){
    const x=(2.81+j*.259)*side,y=.91+.58*sin(j*3.14);
    jewels.nug(j%2?'#ffeab7':'#ffd139',x,y,-5.94,.051,.093,.064);
   }
  }
  mesh.mesh(set);
  const stars=jewels.mesh(set);
  const overlay=new T.ShaderMaterial({depthWrite:false,depthTest:false,transparent:true,blending:T.AdditiveBlending,
   uniforms:{clock:wind,warm:{value:camp?1:0},power:{value:0}},
   vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`uniform float warm,power,clock;varying vec2 v;
    void main(){
     vec2 p=v-vec2(.44+.19*warm,1.19);
     float a=atan(p.y,p.x);
     float beams=pow(.47+.45*cos(31.*a-.27*clock+.7*cos(16.*a+clock*.2)),4.);
     beams+=pow(.51+.49*cos(52.*a+2.2*cos(9.1*a-.56*clock)),7.);
     float weight=beams*smoothstep(.49,1.1,v.y)*.12;
     vec2 c=(v+vec2(.041*cos(clock*.342),-.061*clock))*vec2(10.,14.);
     float phase=fract(sin(dot(floor(c),vec2(45.1,78.26)))*3318.14);
     vec2 u=(fract(c)-.5)*2.;
     float star=pow(max(0.,1.-12.*min(abs(u.x),abs(u.y))-2.51*max(abs(u.x),abs(u.y))),3.);
     float dust=smoothstep(.85,.97,phase)*(.9+.12*cos(4.*clock+phase))*star;
     vec3 c1=mix(vec3(.68,.878,1.),vec3(1.,.583,.22),warm);
     gl_FragColor=vec4(c1,weight*(.76+.61*power)+dust*(.43+.545*power));
    }`
  });
  const lens=new T.Mesh(new T.PlaneGeometry(2,2),overlay);lens.frustumCulled=false;lens.renderOrder=28;scene.add(lens);
  return (t,lift)=>{
   overlay.uniforms.power.value=lift;
   strings.forEach((cloth,i)=>{
    cloth.rotation.x=-.155+.157*cos(2.26*t+i);
    cloth.rotation.z=.073*cos(3.19*t+.82*i)
   });
   stars.rotation.z=.083*sin(t*1.194);stars.position.y=1.46+.263*cos(t*1.247)
  }
 }
 function play({host,api,s,id,title,setup}){
  const T=window.THREE,camp=id===8;
  if(!T||(camp&&!window.BO3D?.models?.trioKid))return null;
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})}
  catch(_){return null}
  const root=document.createElement('div');root.className='sp3d';root.dataset.game=id;
  root.innerHTML='<style>'+css+'</style><div class="sp3-bar"><div><b></b><span></span></div><div><strong></strong><em class="sp3-meter"><i></i></em></div></div><div class="sp3-float" role="status" hidden></div><div class="sp3-ctl"><button type="button" class="sp3-dash"></button><button type="button" class="sp3-action"></button></div>';
  const $=q=>root.querySelector(q),toast=$('.sp3-float'),action=$('.sp3-action'),dash=$('.sp3-dash'),goal=$('.sp3-bar span'),detail=$('strong'),meter=$('i'),name=$('.sp3-bar b');
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('role','application');canvas.setAttribute('aria-label',title);
  root.prepend(canvas);host.append(root);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,120),ray=new T.Raycaster();
  scene.background=new T.Color('#239baf');
  const sunny=new T.HemisphereLight('#e8f8ff','#f1be97',.77),sun=new T.DirectionalLight('#fff0d9',.88);
  sun.position.set(-6,9,1);const rim=new T.DirectionalLight('#eafaff',.27);rim.position.set(2,2,-6);
  scene.add(sunny,sun,rim);
  const stageFill=new T.DirectionalLight(0xfff3df,.49);stageFill.position.set(1.42,2.144,6.6);scene.add(stageFill);
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  // Fine grain is evaluated in world coordinates; it follows moving water gates instead of the camera.
  const noon=window.BOSummer?.sky(scene,camera,id),wind={value:0};
  if(noon)noon.fraction=camp?.241:.238;
  mat.onBeforeCompile=shader=>{
   shader.uniforms.breeze=wind;
   shader.vertexShader='varying vec3 spRock,spLocal;uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     spRock=(modelMatrix*vec4(position,1.)).xyz;
     spLocal=position;
     float leaf=smoothstep(.04,.213,color.g-color.r)*smoothstep(.04,.174,color.g-color.b);
     float push=.043*sin(2.3*breeze+spRock.z*3.2)+.026*cos(5.1*breeze+spRock.x*7.);
     transformed.x+=push*leaf*smoothstep(.08,.42,spRock.y);
    `);
   shader.fragmentShader='varying vec3 spRock,spLocal;uniform float breeze;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 grain=fract(spLocal*vec3(16.1271,17.6817,23.5833));
     grain+=dot(grain,grain.yzx+18.576);
     float freckles=fract((grain.x+grain.y)*grain.z);
     float ridge=sin(11.71*spRock.z+3.8*spRock.x+1.54*sin(spRock.x*3.115+spRock.z*4.341));
     diffuseColor.rgb*=.902+.084*(freckles-.5)+.018*ridge;
     float angle=1.52*spRock.x+.77*spRock.z-.25*breeze;
     float mottled=.47+.27*cos(angle+.8*sin(1.92*spRock.z-.52*breeze))+.13*sin(2.5*angle+spRock.z+.63*breeze);
     float exposed=smoothstep(1.7,6.,length(spRock.xz));
     diffuseColor.rgb*=mix(vec3(.76,.82,.939),vec3(1.08,1.059,1.),mix(.67,smoothstep(.09,.62,mottled),exposed));
     float distant=smoothstep(5.22,8.32,-spRock.z);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.81,1.),distant*.17);
     float glaze=smoothstep(.24,.6,max(vColor.g-vColor.r,vColor.b-vColor.r));
     diffuseColor.rgb+=glaze*.114*pow(.5+.5*sin(14.3*spRock.z+6.*spRock.x-breeze*2.2),4.);
   `);
  };
  const {group:make,release}=atelier(T,mat);
  if(camp)outpost(make,scene,T);
  const desc=camp?[]:valley(make,scene,false),current=camp?{value:0}:waterSurface(T,scene,noon);
  const group=(p,x=0,y=0,z=0)=>{const a=new T.Group();p.add(a);a.position.set(x,y,z);return a};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sky=skyDome(T,scene,camp,noon),dust=flutter(T,scene,camp);
  const scenic=camp?caravan(make,T,scene,group):waterGarden(T,scene,make,group,desc,s.kid);
  const ctl=new AbortController(),on=(target,event,fn)=>target.addEventListener(event,fn,{signal:ctl.signal});
  const accent=camp?pennants(T,make,scene):koiSchool(make,scene,group);
  let dead=false,time=0,ttl=0,course=api.stage(),freeze=0,pulse=0,focus=0,dashLife=0,cool=0;
  let cursor=-1,ramp=0,board,deck,water=[],snapshot,reach,ring,hero,trail,actor,bag,previous,heading=0,progress=0,shiftX=0,shiftZ=0;
  let h,w,angle,worldH,quality=1.6,frames=0,slow=0;
  const keys=new Set(),parts=[],point=new T.Vector3(),vector=new T.Vector2();
  // Only counters and cooldowns need saving. The physical arc cannot be cashed twice on reload.
  const trick=s.trick||(s.trick={uses:0,clears:0,perfect:0,cool:0});
  const motor={lead:new T.Vector3(),quiet:reduced,jump:null,cast:0,aim:0,run:0,lean:0,follow:0,bank:0};
  const jumpKey=document.createElement('button');
  jumpKey.type='button';jumpKey.className='sp3-leap';
  jumpKey.innerHTML='<b></b><i aria-hidden="true"></i>';
  jumpKey.setAttribute('aria-label',camp?'공중제비, 반짝일 때 또 눌러 가속':'점프 킥, 반짝일 때 또 눌러 물길 맞추기');
  jumpKey.title='J';jumpKey.setAttribute('aria-keyshortcuts','J');action.before(jumpKey);
  const trickLabel=jumpKey.firstChild;
  const faceNow=()=>motor.jump&&!motor.jump.landed;

  const white=new T.MeshBasicMaterial({color:0xf5ffdb}),gem=new T.MeshBasicMaterial({color:0xffdc4b});
  const prism=new T.OctahedronGeometry(1);
  function dot(parent,m=white){const o=new T.Mesh(prism,m);parent.add(o);return o}
  const droplets=Array.from({length:camp?0:64},()=>dot(scene));
  const poison=()=>dead||host.inert||document.hidden;
  function tell(el,text){if(el.textContent!==text)el.textContent=text}
  function hud(label,desc,verb,ratio){
   tell(name,label);tell(detail,desc);tell(action,verb);
   meter.style.transform='scaleX('+clamp(ratio,0,1)+')';
  }
  function minute(amount=0){
   if(!s.minute||s.minute.stage!==course)s.minute={stage:course,quota:camp?4+floor(course/2):course<5?2:1,value:0};
   const m=s.minute;m.value+=amount;
   if(amount&&m.value===m.quota)api.add(15);
   tell(goal,(m.value>=m.quota?'★ 달성 ':'1분 목표 ')+m.value+'/'+m.quota+(camp?'동이':'판'));
  }
  function notice(str,life=1.35){
   if(!camp&&s.done&&s.flowChain>1)str='도움 없이 '+s.flowChain+'판 연속!  +'+s.flowChain*3+'점';
   if(camp&&s.chain>1&&s.since===0&&!s.done)str=s.chain+'연속 배달!  +'+min(s.chain*2,12)+'점';
   toast.hidden=false;ttl=life;toast.textContent=str;
  }
  function burst(x,y,count=12){
   if(!board||reduced)return;
   const X=(x-210)*(camp?10.35/404:8.8/342),Z=(y-210)*(camp?10.35/404:8.8/342);
   for(let i=0;i<count&&parts.length<80;i++){
    const p=dot(scene,i%3?gem:white),a=TAU*i/count,rad=.7+Math.random()*2.2;
    p.position.set(X,.47,Z);p.scale.setScalar(.13);
    parts.push({p,t:0,x:cos(a)*rad,z:sin(a)*rad,v:2.7+Math.random()*3.55});
   }
  }
  function reward(amount,p,win=false){
   if(camp&&!win&&amount>=13){
    const quick=amount===23||(amount===18&&s.current!==s.star);
    s.chain=quick?min((s.chain||0)+1,100):1;
    if(s.chain>1)amount+=min(12,2*s.chain);
    cool=max(0,cool-1.8);joy=1.31;
   }
   if(!camp&&win){
    s.flowChain=s.assists?0:min(8,(s.flowChain||0)+1);
    if(s.flowChain>1)amount+=s.flowChain*3;
   }
   pulse=win?1:.45;
   api.add(amount);api.fx(win?'win':'good');burst(p.x,p.y,win?30:10);
  }
  const move=(p,d,speed,dt)=>{
   const len=hypot(d.x-p.x,d.y-p.y);if(len<.001)return true;
   const nextYaw=Math.atan2(d.x-p.x,d.y-p.y);
   const corner=(1-cos(nextYaw-heading))*.5;
   // Ease into a sprint while keeping collisions on the underlying grid. A jump skips
   // the corner penalty and clears the first gust encountered while airborne.
   if(!faceNow())motor.run*=1-.38*corner;
   motor.run+=(1-motor.run)*(1-exp(-dt*11));
   heading=nextYaw;
   const gale=camp&&s.gale;
   const pace=faceNow()?1.74:dashLife>0?1.72:gale&&gale.slow>0?.29:gale&&gale.at>=0&&gale.warn>0?.64:1;
   const f=min(1,speed*dt*pace*(faceNow()?1:.62+.47*motor.run)/len);
   p.x+=(d.x-p.x)*f;p.y+=(d.y-p.y)*f;return f===1;
  };
  const game=setup({s,api,keys,quiet:reduced,move,minute,notice,burst,reward,hud,time:()=>time,stage:()=>course,refresh(){},finish:dt=>{freeze=dt}});
  api.hint(game.help);minute();game.start();
  const label=()=>api.hint(camp?(s.jars?'파란 물방울을 눌러! 가는 길에 질주도 해 봐.':'다른 장막을 고르면 물을 담고 달려가!'):
   s.sprouts.length?'새싹을 모두 적시고 오른쪽 나무까지 이어요.':'왼쪽 샘에서 오른쪽 나무까지! 칸을 눌러 돌려요.');
  const guide=document.createElement('div');guide.className='sp3-quest';guide.setAttribute('role','status');
  $('.sp3-bar').append(guide);
  const guideText=document.createElement('b'),meter2=document.createElement('i');
  guide.append(guideText,meter2);
  function quest(str,f=0,hot=false){
   tell(guideText,str);guide.hidden=!str;
   meter2.style.transform='scaleX('+clamp(f,0,1)+')';
   guide.classList.toggle('warn',hot);
  }
  function hitSpark(index,count=20){
   const x=(index%s.n+.5)*(camp?404:342)/s.n+(camp?8:39),z=(floor(index/s.n)+.5)*(camp?404:342)/s.n+(camp?8:39);
   burst(x,z,count);
  }
  function bloomChallenge(){
   const plant=make(),base=make(),corona=make(),sprays=make();
   for(let i=0;i<11;i++){
    const a=i*TAU/11,x=.182*cos(a),z=.182*sin(a);
    plant.nug(i%2?'#ff9a05':'#ffcb14',x,.138,z,.155,.077,.085,0,-a,.538);
    plant.nug('#fffac5',x*.74,.198,z*.74,.114,.051,.072,0,-a,.741);
   }
   plant.nug('#fa4823',0,.241,0,.106,.087,.106);
   base.nug('#11736a',0,.049,0,.35,.024,.355);
   base.hoop('#fffba4',0,.039,0,.386,.045,32);
   for(let j=0;j<12;j++){
    const a=j*TAU/12;
    corona.nug('#ffffc1',.39*cos(a),.074,.39*sin(a),.024,.031,.024);
   }
   const root=group(scene),head=plant.mesh(root),rays=corona.mesh(root);base.mesh(root);
   root.visible=false;
   const garden=group(scene);
   for(let j=0;j<6;j++){
    const angle=.78*j;
    flower(sprays,.24*cos(angle),.053,.27*sin(angle),.134,j%2?'#ffc528':'#ff8d30');
   }
   const bed=sprays.mesh(garden),beds=[bed,bed.clone(),bed.clone()];
   beds.forEach((v,j)=>{garden.add(v);v.position.set(1.41*(j-1),-.758,5.29)});
   function init(){
    if(!s.petals||s.petals.round!==s.round){
     s.petals={round:s.round,at:-1,ttl:0,streak:0,cut:0,earned:0};
     const p=s.petals;
     while(p.cut<s.route.length&&s.tiles[s.route[p.cut]]===s.want[s.route[p.cut]])p.cut++;
    }
    root.visible=false;
   }
   function claim(i){
    const p=s.petals;
    if(!p||p.at!==i||p.ttl<=0||!fetchWater(s)[i])return false;
    p.at=-1;p.ttl=0;p.earned++;p.streak=min(4,p.streak+1);
    const bonus=10+p.streak*5;
    api.add(bonus);api.fx('win');hitSpark(i);pulse=1;root.visible=false;
    notice('금빛 연꽃 '+p.streak+'연속!  +'+bonus+'점');return true;
   }
   function after(manual){
    const p=s.petals;
    if(p.at>=0&&!fetchWater(s)[p.at]){p.at=-1;p.ttl=0;p.streak=0}
    let prefix=0;
    while(prefix<s.route.length&&s.tiles[s.route[prefix]]===s.want[s.route[prefix]])prefix++;
    if(prefix<=p.cut)return;
    p.cut=prefix;
    if(!manual||s.done||p.at>=0)return;
    p.at=s.route[prefix-1];p.ttl=p.duration=6-min(2,(course-1)*.25);
   }
   function step(t,dt){
    const p=s.petals;
    if(!p)return;
    if(p.ttl>0&&!s.done&&(p.ttl-=dt)<=0){p.at=-1;p.streak=0;p.ttl=0}
    const live=p.at>=0&&!s.done;
    root.visible=live;
    if(live){
     const [x,z]=board.center(p.at);
     root.position.set(x,.141+board.items[p.at].node.position.y,z);
     root.scale.setScalar(board.size*(.94+.027*sin(6*t)));
     head.rotation.y=t*1.136;
     rays.rotation.y=-.722*t;rays.position.y=.123+.061*cos(4.3*t);
    }
    for(let i=0;i<beds.length;i++)beds[i].visible=i<p.earned;
    const str=s.done?'물길 완성! '+(p.earned?'연꽃 '+p.earned+'송이':''):live?
     '금빛 연꽃을 톡!  '+Math.ceil(p.ttl)+'초':
     p.earned?'연꽃 '+p.earned+'송이  ·  물길을 더 잇자!':p.cut?'오른쪽 나무까지 이어 봐!':'왼쪽 물방울부터 이어 봐!';
    quest(str,live?p.ttl/p.duration:0,live);
    if(!s.done)api.hint(live?'활짝 핀 금빛 연꽃을 눌러 보너스를 받아!':
     s.sprouts.length?'새싹을 모두 적시고 오른쪽 나무에 물을 줘!':'수로를 돌려서 물을 오른쪽 나무까지 보내자!');
   }
   return {init,claim,after,step};
  }
  function windChallenge(){
   // The forecast chooses a single pass on the player's actual route, never on a tent or refill point.
   const root=group(scene),warning=make(),funnel=make(),flecks=make(),sign=make();
   for(let i=0;i<20;i++){
    const a=i*TAU/20,x=.455*cos(a),z=.455*sin(a);
    warning.slab(i%2?'#fdec76':'#d33c19',x,.045,z,.135,.029,.074,0,-a+PI/2);
   }
   warning.hoop('#aa3216',0,.013,0,.39,.104,28);
   for(let j=0;j<4;j++){
    const n=34;
    const p=(i,k)=>{
     const u=i/n,y=.051+1.12*u+k*.093,r=.097+.379*pow(u,1.42),a=u*9.41+j*PI/2;
     return [r*cos(a)+.21*u*u,y,r*sin(a)];
    };
    for(let i=0;i<n;i++)funnel.quad(['#eb7c22','#ffb34b','#ffeb89','#b64718'][j],p(i,0),p(i,1),p(i+1,1),p(i+1,0));
   }
   for(let i=0;i<24;i++){
    const u=i/24,a=u*17.26+.29*sin(i),r=.18+.48*u;
    flecks.nug(i%3?'#ffea99':'#ac4522',r*cos(a),1.13*u,r*sin(a),.042,.029,.065,0,a);
   }
   sign.nug('#802111',0,0,0,.212,.239,.069);
   sign.slab('#fff4a1',0,.069,.07,.065,.175,.016);sign.nug('#fff4a1',0,-.109,.07,.04,.042,.021);
   const alarm=sign.mesh(root,0,1.34,.143);alarm.rotation.x=-.83;
   const spin=funnel.mesh(root),dust=flecks.mesh(root),base=warning.mesh(root);
   root.visible=false;
   const line=make();
   for(const k of [-1,1]){
    line.slab('#066673',k*.063,0,0,.189,.018,.096,0,k*.65);
    line.slab('#bffff8',k*.063,.018,0,.169,.021,.046,0,k*.65);
   }
   const arrow=line.mesh(scene),track=[arrow];
   for(let i=1;i<42;i++){const a=arrow.clone();scene.add(a);track.push(a)}
   function init(){
    if(!s.gale||s.gale.round!==s.round)s.gale={round:s.round,at:-1,trip:-1,cleared:0,slow:0};
    cool=s.gale.cool||0;dashLife=s.gale.dash||0;
    root.visible=false;
   }
   function route(){
    const g=s.gale,path=game.routePath();
    if(aimed||inAir()||s.done||g.trip===s.total||!path.length||!s.waiting.includes(path.at(-1)))return;
    let pass;
    for(let k=path.length-1;k>=0;k--){
     const i=path[k];if(!s.tents.includes(i)&&i!==s.spring&&i!==s.current){pass=i;break}
    }
    if(pass===undefined||(!dashLife&&cool>0))return;
    // Avoid a surprise directly underfoot on a one-step leg.
    if(path.indexOf(pass)<1&&path.length<3)return;
    g.trip=s.total;g.at=pass;g.warn=1.45;
   }
   function step(t,dt){
    if(!inAir()&&!aimed)route();
    const g=s.gale,path=game.routePath();
    let prev=board.pos(s.p.x,s.p.y);
    for(let j=0;j<track.length;j++){
     const a=track[j];a.visible=j<path.length&&!s.done;
     if(!a.visible)continue;
     const dest=board.center(path[j]);
     const dx=dest[0]-prev[0],dz=dest[1]-prev[1],u=.5+.147*sin(t*7-j*1.53);
     a.position.set(prev[0]+u*dx,.112,prev[1]+u*dz);a.scale.setScalar(board.size*(1.36+.126*sin(t*6-j*.39)));
     a.rotation.y=Math.atan2(dx,dz);a.visible=hypot(dx,dz)>.32;prev=dest;
    }
    if(g.trip!==s.total||s.done)g.at=-1;
    if(g.at>=0&&!aimed&&!inAir()){
     const [x,z]=board.center(g.at),p=board.pos(s.p.x,s.p.y);
     const dist=hypot(p[0]-x,p[1]-z)/board.size;
     if(dist<.465){
      if(dashLife>0||faceNow()||trick.guard>0){
       if(faceNow()||trick.guard>0)trick.dodges=(trick.dodges||0)+1;
       g.cleared++;if(!faceNow()&&!trick.guard)leap=.728;g.success=1.55;api.add(20);api.fx('win');hitSpark(g.at);notice('회오리 돌파!  +20점',1.07);pulse=1;
       cool=max(0,cool-1.74);
      }else{
       g.slow=.84;api.fx('bad');notice('모래바람에 느려졌어!',1);
       cool=max(0,cool-2.5);
      }
      g.at=-1;
     }
     root.scale.setScalar(board.size*.862);
     root.position.set(x,.08,z);
     spin.rotation.y=-6.7*t;dust.rotation.y=5.64*t;base.rotation.y=t;
     alarm.position.y=1.28+.092*sin(t*4.45);
    }
    g.warn=max(0,(g.warn||0)-dt);g.slow=max(0,g.slow-dt);
    g.cool=cool;g.dash=dashLife;g.success=max(0,(g.success||0)-dt);
    root.visible=g.at>=0;
    const near=g.at>=0&&path.includes(g.at),sprinting=dashLife>0;
    dash.classList.toggle('sp3-hot',near&&!cool);
    quest(s.done?'모든 장막에 물을 배달했어!':
     g.success?'회오리 돌파!  +20점':sprinting?'바람 질주!':near&&!cool?'회오리! 점프 또는 질주!':
     g.slow?'모래바람을 헤치고 있어!':g.cleared?'회오리 '+g.cleared+'번 돌파!':
     s.jars?'물방울 장막을 골라 봐!':'다음 장막을 누르면 자동으로 물 보충!',
     sprinting?dashLife/3.5:0,near&&!cool);
    if(!s.done)api.hint(near&&!cool?'공중제비로 회오리를 넘어!':
     s.jars?'푸른 화살표를 따라 배달해! 물방울이 있는 장막을 눌러.':'물방울 장막을 누르면 가운데 샘에서 다시 물을 담아 가!');
   }
   return {init,route,step};
  }
  const bonus=camp?windChallenge():bloomChallenge();

  // Additive sprite pairs give the wheel, the spring and the falcon a readable rim at phone size.
  const glowGeo=new T.PlaneGeometry(2,2);
  function halo(parent,r,c,alpha,flat=false){
   const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:flat?T.NormalBlending:T.AdditiveBlending,
    uniforms:{tone:{value:new T.Color(c)},a:{value:alpha}},
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 tone;uniform float a;varying vec2 p;void main(){float k=max(0.,1.-dot(p,p));gl_FragColor=vec4(tone,a*k*k);}'
   });
   const o=new T.Mesh(glowGeo,m);parent.add(o);o.scale.setScalar(r);o.renderOrder=2;
   o.onBeforeRender=()=>{m.uniforms.a.value=m.opacity};m.opacity=alpha;
   return o;
  }
  const skill=document.createElement('button');skill.className='sp3-power';skill.type='button';
  const prompt=document.createElement('div');prompt.className='sp3-prompt';prompt.hidden=true;prompt.setAttribute('role','status');
  root.insertBefore(prompt,toast);
  skill.innerHTML=(camp?'<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#ffdc6d" d="M1 3l6 3 7 8 2-4 3 1-1 3 8-9 5-2-4 11-8 6 2 7-5-2-5 2 2-7-8-6Z"/><path fill="ivory" d="M1 3l7 3 5 6-7-3 4 6-5-3zm30 0-7 3-5 6 7-3-4 6 5-3z"/></svg>':'')+'<b></b>'+(camp?'':'<i><span></span></i>');
  skill.setAttribute('aria-label',camp?'매 부르기, 한 판에 물 한 동이 배달':'물레방아, 흰 선이 노란 칸에 오면 누르기');
  action.before(skill);
  const caption=skill.querySelector('b'),hand=skill.querySelector('span');
  const landmark=camp?makeFalcon(T,scene,make,group,halo):makeWaterwheel(T,scene,make,group,halo);
  const beacon=sanctuary(T,scene,make,group,halo,camp);
  const terraceLight=terrace(T,scene,make,group,halo,camp,wind);
  // Growth is keyed by the longest solved prefix. Breaking and reconnecting
  // the same bend does not re-award it. A saved run keeps its original deadline.
  const fish=camp?null:riverKoi(T,scene,make,group,halo),arc=camp?relayArc(T,scene,make,group):null;
  const crest=camp?springCrest(T,scene,make,group,halo):null;
  let villagers=null,compact=false,sideView=false;
  let gardens=null,leap=0,applause=0,firstLoad=true,gesture=0;
  const portrait=window.BO?.app2d?.pic?.((['choeon','hyu','onwoo'][s.kid]||'choeon')+'-avatar','sp3-portrait','');
  if(portrait)name.parentElement.prepend(portrait);
  const voice=document.createElement('div');voice.className='sp3-voice';voice.innerHTML='<p><b></b><i></i></p>';
  root.insertBefore(voice,$('.sp3-ctl'));
  const bar=voice.firstChild,words=bar.firstChild,amount=bar.lastChild;
  function resetStreak(){
   if(camp){
    gardens=campGardens(T,deck,make,group,board,s);villagers=waitingVillagers(make,group,board,s);
   }else{
    if(s.currentKoi?.round!==s.round)s.currentKoi={round:s.round,chain:0,deadline:0,bank:0};
    fish.clear();
   }
   if(!firstLoad){leap=0;applause=0;trick.cool=0;trick.guard=0}
   firstLoad=false
  }
  function swim(from,to){
   if(reduced)return;
   const a=s.route.slice(max(0,from),min(s.route.length,to+1)).map(board.center);
   if(from<0)a.unshift([-5,board.center(s.route[0])[1]]);
   if(a.length>1)fish.sail(a,.496)
  }
  function koiGift(){
   const k=s.currentKoi;
   winFlow=max(winFlow,1.45);k.deadline=api.time()+11;
   k.chain=min(4,k.chain+1);
   gesture=1.11;
   const cut=s.petals.cut;
   swim(cut-1,cut);
   feedback('비단잉어가 다음 물길을 찾아!',1.26)
  }
  function koiGrowth(cut){
   if(camp||s.petals.cut<=cut)return;
   const k=s.currentKoi,next=s.petals.cut;
   swim(cut-1,next-1);gesture=.823;
   if(!k.chain||k.deadline<=api.time())return;
   const score=6*k.chain;
   api.add(score);k.bank+=score;winFlow=max(winFlow,1.89);joy=1.14;
   k.deadline=api.time()+11;
   feedback('물길 연결!  +'+score+'점',1.13);
   hitSpark(s.route[next-1],8)
  }
  function dashFish(){
   const k=s.currentKoi;
   if(!k.chain||k.deadline<=api.time()||s.done)return;
   const cut=s.petals.cut;
   if(s.route.every(i=>s.tiles[i]===s.want[i]))return;
   // A shortcut costs the streak and counts as an ordinary assist.
   k.chain=0;k.deadline=0;
   game.action();bonus.after(false);
   swim(cut-1,s.petals.cut-1);
   hitSpark(s.route[cut],14);winFlow=2.51;joy=1.14;
   feedback('잉어가 한 칸을 이어 줬어!',1.37)
  }
  function animateStreak(t,dt){
   if(camp){
    const r=s.relay,g=s.gale;
    const active=r&&s.waiting.includes(r.dest)&&!aimed&&!inAir();
    gardens(t,dt,reduced);villagers(t);crest(t,dt,board.size,s.jars,reduced);
    arc(t,board,r?.dest,active?r.link:null);
    if(active&&r.link!=null&&!g.success&&g.at<0)quest('배달 두 곳 연결!  +'+(8+4*min(4,r.chain+1))+'점',.5);
    if(active&&!g.success&&g.at<0)api.hint(r.link!=null?'두 번째 장막을 다시 누르면 예약을 취소해.':s.waiting.length>1?'가는 동안 다음 장막을 골라 연달아 배달해!':'마지막 장막으로 가자!');
    if(!active&&!s.done&&!aimed&&!inAir()&&s.waiting.length>1&&s.jars&&g.at<0&&!g.success){
     api.hint('두 장막을 차례로 누르면 이어서 배달해!')
    }
    if(r.stamp>=0&&api.time()-r.stamp<1.63&&!aimed&&!inAir()){
     if(applause!==r.stamp){
      applause=r.stamp;joy=1.31;
      feedback('연달아 배달!  +'+r.bonus+'점',1.4)
     }
    }
   }else{
    const k=s.currentKoi,live=k.deadline>api.time()&&k.chain>0&&!s.done;
    if(k.deadline<=api.time())k.chain=0;
    fish.dive(t,reduced?0:dt,reduced);
    skill.classList.toggle('koi',!!(live&&s.sluice.used));
    if(live&&s.sluice.used){
     skill.disabled=false;tell(caption,'잉어 도움');
     skill.setAttribute('aria-label','연속 기록을 쓰고 비단잉어에게 한 칸 도움받기')
    }else if(!s.sluice.used)skill.setAttribute('aria-label','물레방아, 흰 선이 노란 칸에 오면 누르기');
    if(live&&s.petals.at<0){
     quest('다음 물길  +'+(6*k.chain)+'점  ·  '+Math.ceil(k.deadline-api.time())+'초',(k.deadline-api.time())/11,true);
     api.hint(s.sluice.used?'직접 이으면 보너스! 도움을 받으면 연속 기록은 끝나.':'잉어가 가리킨 칸을 돌려 물길을 이어 봐!')
    }
   }
   if(!s.done&&!aimed&&!inAir()){
    const j=motor.jump;
    if(camp&&trick.guard>0)api.hint('금빛 보호막으로 회오리를 바로 통과해!');
    else if(camp&&steering)api.hint('달릴 방향으로 끌어! 손을 떼면 다음 칸에서 멈춰.');
    else if(camp&&trick.uses&&!(s.relay?.dest!=null)&&s.gale.at<0)api.hint('아이를 끌면 직접 달려! 장막을 누르면 길을 찾아가.');
    if(j&&!j.landed){
     quest(j.perfect?'멋진 타이밍!':j.age<.21?'한 번 더 누를 준비!':'지금 한 번 더 눌러!',1-j.age/.72,true);
     api.hint(camp?'착지 전에 한 번 더 누르면 더 빨라져!':'착지 전에 한 번 더 누르면 물길이 딱 맞아!');
    }else if(!trick.uses&&time<10&&!(camp&&steering)&&!(camp?s.gale.at>=0:s.petals.at>=0)){
     api.hint(camp?'장막을 누르고 공중제비! 빛날 때 한 번 더!':'점프 킥으로 물길 돌리기! 빛날 때 한 번 더!');
    }
   }
   if(!s.done&&(swipe?.drag||(!ride&&!steering&&!motor.jump&&!inAir()&&!aimed&&
     (camp?tether()&&time<14:!s.turns&&course<=3)))){
    const instructions=swipe?.drag?(swipe.legal?(camp?'지금 놓으면 밧줄 출발!':'손을 떼면 물이 흘러요!'):
     camp?'가운데 샘까지 당겨 봐!':'옆 칸으로! 꺾이는 모양을 봐!'):
     camp?'장막을 샘으로 당겨 밧줄 타기!':'왼쪽에서 시작해 빛을 따라 그려!';
    api.hint(instructions);
    if(swipe?.drag)quest(instructions,swipe.legal?1:.43,swipe.legal);
   }
   if(motor.ride)api.hint(camp?'밧줄을 타고 바위를 넘어!':'파도를 타고 나무까지!');
   gesture=max(0,gesture-dt);
   const message=faceNow()?null:!prompt.hidden?prompt:!toast.hidden?toast:null;
   const line=message?message.textContent:guideText.textContent;
   bar.hidden=!line;tell(words,line);
   bar.classList.toggle('sp3-award',!!message);
   bar.classList.toggle('sp3-alert',guide.classList.contains('warn'));
   amount.style.transform=message?'scaleX(0)':meter2.style.transform;
  }

  let aimed=false,promptTTL=0,joy=0,winFlow=0;
  function feedback(text,n=1.65){
   tell(prompt,text);prompt.hidden=false;promptTTL=n
  }
  function resetPower(){
   aimed=false;promptTTL=joy=winFlow=0;prompt.hidden=true;
   if(camp){
    if(s.falcon?.round!==s.round)s.falcon={round:s.round,used:false};
    const f=s.falcon.air;
    if(f&&(s.falcon.used||!s.waiting.includes(f.target)||!s.jars||!Number.isFinite(f.elapsed)||!Number.isFinite(f.duration)||f.duration<=0))delete s.falcon.air;
   }else if(s.sluice?.round!==s.round)s.sluice={round:s.round,used:false};
  }
  const inAir=()=>camp&&!!s.falcon?.air;
  const level=()=>reduced?.5:.5+.488*sin(2.087*api.time()-.96);
  function usePower(){
   if(poison()||freeze||s.done||inAir()||(camp&&faceNow())||swipe||ride)return;
   if(camp){
    if(s.falcon.used||!s.jars)return;
    aimed=!aimed;
    if(aimed)feedback('매가 물을 보낼 장막을 골라!',20);
    else prompt.hidden=true;
    api.fx('good');
   }else{
    if(s.sluice.used){dashFish();return}
    if(Math.abs(level()-.5)>.16){
     feedback('흰 선이 노란 칸에 오면 눌러!',1.8);
     return
    }
    s.sluice.used=true;
    const k=s.route.find(i=>s.want[i]!==s.tiles[i]);
    if(k!==undefined){cursor=k;focus=5;ramp=.77}
    winFlow=2.8;joy=1.4;pulse=1;api.add(20);api.fx('win');
    feedback('물레방아 성공!  +20점',1.9);
    burst(210,27,24)
   }
  }
  function fly(target){
   if(!aimed||inAir()||!s.jars||s.falcon.used||s.done)return;
   if(!s.waiting.includes(target)){
    feedback('파란 물방울이 있는 장막을 눌러!',3);return
   }
   aimed=false;keys.clear();
   s.falcon.air={target,elapsed:0,duration:reduced?.15:1.81};
   s.gale.at=-1;s.gale.slow=0;
   api.fx('good');feedback('매가 물동이를 나르고 있어!',1.72);
  }
  function tickPower(t,dt){
   if(promptTTL>0&&(promptTTL-=dt)<=0)prompt.hidden=true;
   joy=max(0,joy-dt);beacon(t,joy/1.4+winFlow/2.8);
   if(camp){
    const a=s.falcon,f=a.air,[x,z]=board.pos(s.p.x,s.p.y);
    if(f){
     f.elapsed=min(f.duration,f.elapsed+dt);
     const at=board.center(f.target);
     landmark(t,f,at,x,z,reduced);
     if(f.elapsed>=f.duration){
      delete a.air;
      if(game.airDrop(f.target)){
       a.used=true;joy=1.4;pulse=1;
       const extra=10;
       api.add(extra);hitSpark(f.target);feedback('매 배달 성공!  추가 +10점',1.6);api.fx('win');
      }
     }
    }else landmark(t,null,null,x,z,reduced,compact);
    if(aimed&&!s.jars){aimed=false;prompt.hidden=true}
    if(!aimed&&action.textContent==='첫 장막 지정')tell(action,s.jars===s.capacity?'가까운 장막':'물 채우러');
    skill.disabled=!!(s.done||a.used||f||!s.jars);
    if(faceNow())skill.disabled=true;
    dash.disabled=dash.disabled||!!f;
    action.disabled=!!f;
    skill.classList.toggle('ready',aimed);
    skill.setAttribute('aria-pressed',String(aimed));
    tell(caption,a.used?'배달 완료':f?'비행 중':!s.jars?'물 필요':aimed?'취소':'매 부르기');
    if(aimed){
     tell(action,'첫 장막 지정');
     quest('물방울 장막 한 곳을 눌러!',1,true);
     api.hint('이번 판에 한 번, 매가 바위를 넘어 물을 배달해!')
    }else if(f){
     quest('날아서 배달 중',f.elapsed/f.duration);
     api.hint('매를 따라가 봐! 장막까지 물을 나르고 있어.')
    }
   }else{
    winFlow=max(0,winFlow-dt);
    const hot=Math.abs(level()-.5)<=.16;
    skill.disabled=s.sluice.used||s.done;
    skill.classList.toggle('ready',hot&&!skill.disabled);
    hand.style.left=(100*level()).toFixed(2)+'%';
    tell(caption,s.sluice.used?'성공 +20':hot?'지금 눌러!':'물레방아');
    if(!s.sluice.used&&!s.done&&s.petals.at<0&&s.turns===0)api.hint('왼쪽 샘 옆 수로를 돌려요. 흰 선이 노란 칸에 오면 물레방아!');
    landmark(t,reduced?0:dt,winFlow/2.8,s.sluice.used,compact);
   }
  }
  on(skill,'click',usePower);
  function clean(node,whole=false){
   const free=new Set();
   node.traverse(obj=>{
    if(obj.geometry&&(whole||obj.geometry!==prism))free.add(obj.geometry);
    if(whole&&obj.material)for(const m of [].concat(obj.material)){free.add(m);if(m.map)free.add(m.map)}
   });
   for(const item of free)item.dispose();node.parent?.remove(node);
  }
  function rebuild(){
   if(deck){board.release?.();clean(deck)}
   deck=group(scene);
   board=camp?campBoard(make,deck,s,group,T,wind):tiles(make,deck,s,group);
   cursor=-1;reach=null;snapshot='';progress=0;ramp=focus=0;
   motor.jump=null;motor.cast=motor.run=motor.lean=0;
   if(camp){
    const r=make();r.hoop('#053d45',0,.012,0,.47,.095);r.hoop('#aefff3',0,.032,0,.45,.046);
    r.nug('#784322',0,0,0,.35,.027,.28);
    ring=r.mesh(deck);previous={...s.p};heading=0;dashLife=0;cool=0;
    for(const p of trail||[])p.visible=false;
   }
   bonus.init();resetPower();resetStreak();label();
  }
  rebuild();
  if(camp){
   actor=window.BOYardHero?.(T,scene,s.kid);
   if(actor){hero=actor.root;hero.rotation.y=PI}
   else{
    actor=window.BO3D.models.trioKid(['choeon','hyu','onwoo'][s.kid]||'choeon',{lite:true});
    hero=actor.group;scene.add(hero);
    const bottle=make();bottle.nug('#a55530',0,.05,0,.16,.182,.16);bottle.drum('#ffc658',0,.23,0,.093,.09,.77,10);
    bottle.hoop('#5eeefe',0,.25,0,.081,.21);bottle.hoop('#eab84f',0,.05,0,.157,.092);
    bag=bottle.mesh(hero,.235*actor.size.height,.448*actor.size.height,.18*actor.size.height);bag.scale.setScalar(.71*actor.size.height);
   }
   const flare=new T.MeshBasicMaterial({color:'#fffba4'});
   trail=Array.from({length:12},()=>dot(scene,flare));
   trail.forEach(p=>p.visible=false);
  }
  // Contact shadows and a tapered double ribbon are placed in world space along the
  // actual trajectory. Re-use their buffers on every stroke and every subsequent round.
  const orbitRing=make(),streaks=[];
  for(const d of [-1,1]){
   orbitRing.hoop(d<0?'#ffe29a':'#d2ffff',0,.018,0,d<0?.832:.96,.036,38);
   const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(15*6),3),ix=[];
   for(let n=0;n<28;n+=2)ix.push(n,n+1,n+2,n+1,n+3,n+2);
   geo.setAttribute('position',pos);geo.setIndex(ix);
   const ribbon=new T.Mesh(geo,new T.MeshBasicMaterial({color:d<0?0x20e7ef:0xffdc56,
    side:T.DoubleSide,transparent:true,opacity:.81,depthWrite:false}));
   ribbon.frustumCulled=false;ribbon.visible=false;scene.add(ribbon);
   streaks.push({ribbon,pos,d,trail:[]});
  }
  const shock=orbitRing.mesh(scene);
  shock.visible=false;
  const shockHome=new T.Vector3(),streakPoint=new T.Vector3(),targetPos=new T.Vector3();
  let shockLife=0;
  function impactAt(x,z){
   shockHome.set(x,.145,z);shockLife=reduced?0:.46;
  }
  function sweep(t,dt){
   const jump=motor.jump;
   const jet=!reduced&&(jump||motor.cast>0||(camp&&motor.run>.4&&dashLife>0));
   if(jet){
    streakPoint.copy(motor.lead);
    if(!jump&&motor.cast>0){
     const f=1-motor.cast;
     streakPoint.lerp(targetPos,f);
     streakPoint.y+=sin(PI*f)*1.6;
    }
   }
   for(const {ribbon,pos,d,trail} of streaks){
    if(jet&&dt>0){
     const follow=trail.length===15?trail.pop():new T.Vector3();
     follow.copy(streakPoint);
     follow.x+=d*(.38+.14*sin(t*11));
     follow.y+=d*.36*cos(t*11);
     trail.unshift(follow);
    }else if(!jet)trail.pop();
    ribbon.visible=trail.length>1;
    if(!ribbon.visible)continue;
    for(let j=0;j<15;j++){
     const p=trail[min(j,trail.length-1)],r=(1-j/14)*min(.14,.026*trail.length);
     pos.setXYZ(2*j,p.x-r,p.y+r*d,p.z);
     pos.setXYZ(2*j+1,p.x+r,p.y-r*d,p.z+.43*r);
    }
    pos.needsUpdate=true;
   }
   shockLife=max(0,shockLife-dt);shock.visible=shockLife>0;
   if(shock.visible){
    const q=1-shockLife/.46;
    shock.position.copy(shockHome);shock.position.y+=q*.26;
    shock.scale.setScalar(.35+1.42*q);
   }
  }
  function castAt(i){
   const [x,z]=board.center(i);
   motor.cast=reduced?0:1;motor.aim=clamp((x-motor.lead.x)*.38,-1,1);
   targetPos.set(x,.28,z);
  }
  function tryJump(){
   if(poison()||freeze||s.done||inAir()||aimed||swipe||ride)return;
   const j=motor.jump;
   if(j){
    if(j.age>=.21&&!j.landed&&!j.perfect){
     j.perfect=true;trick.perfect++;api.fx('good');
    }
    return;
   }
   if(trick.cool>0)return;
   const i=camp?s.current:s.route.find(k=>s.want[k]!==s.tiles[k]);
   if(i===undefined)return;
   if(camp){
    if(!game.routePath().length&&!keys.size){game.action();bonus.route()}
    if(!game.routePath().length&&!keys.size)return;
    s.gale.slow=0;leap=0;
    burst(s.p.x,s.p.y,9);
   }else{
    cursor=i;focus=.81;ramp=.81;motor.cast=0;
   }
   const [x,z]=board.center(i);
   motor.jump={i,x,z,age:0,perfect:false,landed:false};
   trick.uses++;trick.cool=camp?2.64:3.65;
   api.fx('good');
  }
  function stepJump(dt){
   motor.cast=max(0,motor.cast-dt*2.36);
   trick.cool=max(0,(trick.cool||0)-dt);
   if(camp)trick.guard=max(0,(trick.guard||0)-dt);
   const j=motor.jump;
   if(j){
    j.age+=dt;
    if(j.age>=.72&&!j.landed){
     j.landed=true;
     if(camp){
      const [x,z]=board.pos(s.p.x,s.p.y);
      impactAt(x,z);burst(s.p.x,s.p.y,j.perfect?18:8);trick.clears++;
      if(j.perfect){
       trick.guard=2;s.boost=max(s.boost,2);s.gale.slow=0;trick.cool=min(trick.cool,.78);
       feedback('완벽 착지! 2초간 회오리 방어',.93);api.fx('win');
      }
     }else{
      const cut=s.petals.cut;
      if(game.kick(j.i,j.perfect)){
       bonus.after(true);koiGrowth(cut);hitSpark(j.i,j.perfect?22:8);
       if(s.petals.cut>cut){
        trick.clears++;
        if(j.perfect){api.add(8);feedback('정확한 킥! +8점',.82);joy=1.16;trick.cool=1.32}
       }
      }
      impactAt(j.x,j.z);
     }
    }
    if(j.age>=(camp?.94:1.36))motor.jump=null;
   }
   const airborne=!!(j&&!j.landed),sweet=airborne&&j.age>=.21&&!j.perfect;
   jumpKey.disabled=!!(aimed||inAir()||s.done||(!airborne&&trick.cool>0));
   jumpKey.classList.toggle('ready',sweet);
   tell(trickLabel,airborne?(j.perfect?'성공!':sweet?'또 눌러!':'점프!'):trick.cool>0?'준비 '+Math.ceil(trick.cool)+'초':camp?'공중제비':'점프 킥');
   jumpKey.style.setProperty('--cast',String(airborne?(1-j.age/.72):1-trick.cool/(camp?2.64:3.65)));
  }
  on(jumpKey,'click',tryJump);

  const ground=new T.Plane(new T.Vector3(0,1,0),camp?-.03:-.08);
  function size(){
   w=root.clientWidth;h=root.clientHeight;
   if(!w||!h)return;
   renderer.setPixelRatio(min(quality,devicePixelRatio||1,sqrt(1190000/(w*h))));
   renderer.setSize(w,h,false);
   const wide=w/h>1.05;
   const safeWidth=wide?w*.535:w*.977;
   const safeHeight=wide?h*.945:max(80,h-(h>500?164:132));
   angle=clamp(.81+.15*(safeHeight/safeWidth-.72),.74,camp?.969:1.03);
   const span=camp?11.25:11.65,depth=camp?11.7:9.38;
   worldH=h*max(span/safeWidth,(depth*sin(angle)+.82)/safeHeight);
   shiftZ=wide?0:clamp((h>500?6:3)*worldH/h,0,.26);
   if(!wide)shiftZ-=clamp((worldH-16)*.127,0,1.02);
   sideView=wide&&w/h>1.985;compact=!wide&&(w/h>.66||h<550);
   if(wide){
    worldH=max(worldH,camp?16.43:15.25);
    shiftZ=(camp?-2.158:-2.038)/sin(angle);
    if(!sideView&&!camp){
     worldH=max(worldH,18.71);shiftZ=-.38
    }
   }else if(compact){
    const top=h<=480?52:68,low=h<=480?95:122,extent=camp?7.539:6.682;
    worldH=max(worldH,h*(extent+(camp?4.88:4.31))/max(90,h-top-low),h/w*(camp?12.61:13.936));
    shiftZ=clamp(((.5-top/h)*worldH-extent)/sin(angle),-3.65,-.353);
   }
   camera.left=-(camera.right=worldH*w/h*.5);camera.bottom=-(camera.top=worldH*.5);
   camera.updateProjectionMatrix();
  }
  const ro=new ResizeObserver(size);ro.observe(root);size();
  function look(){
   const glide=motor.ride&&!reduced?motor.ride.l:0;
   const orbit=reduced?0:(s.done?.135*sin(PI*min(1,freeze/1.35)):.025*sin(time*.36))+motor.bank;
   const incline=angle+(reduced?0:.009*sin(time*.76))-.41*Math.abs(orbit)-motor.follow*.039-glide*.319;
   const y=(camp?.36:.12)+glide*(camp?1.68:1.11);
   const zoom=1+(s.done&&!reduced?.06*sin(PI*min(1,freeze/1.35)):0)+motor.follow*(camp?.072:.083)+glide*(camp?.77:.59);
   let track=shiftX+motor.follow*clamp(motor.lead.x*.112,-.49,.49),depth=shiftZ+motor.follow*clamp(motor.lead.z*.086,-.49,.49);
   if(glide){track+=(motor.ride.x-track)*glide*.86;depth+=(motor.ride.z-depth)*glide*.83}
   if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
   camera.position.set(track+30*cos(incline)*sin(orbit),30*sin(incline)+y,30*cos(incline)*cos(orbit)+depth);
   camera.lookAt(track,y,depth);
   camera.updateMatrixWorld();
  }
  function dropOn(i){
   if(inAir())return;
   if(aimed){fly(i);return}
   if(!camp&&faceNow()&&motor.jump.i===i){tryJump();return}
   if(!camp)castAt(i);
   const p={x:(i%s.n+.5)*(camp?404:342)/s.n+(camp?8:39),y:(floor(i/s.n)+.5)*(camp?404:342)/s.n+(camp?8:39)};
   const cutoff=camp?0:s.petals.cut;
   if(!camp&&bonus.claim(i)){koiGift();return}
   cursor=i;ramp=.61;focus=0;game.tap(p);
   if(!camp){bonus.after(true);koiGrowth(cutoff)}else bonus.route();
  }
  // Optional one-finger steering shares the WASD pathfinder. Stop issuing turns on release,
  // cancellation, pause or blur. A tap on a tent still takes precedence over a nearby hero.
  const wheel=camp?document.createElement('i'):null;
  let steering=null;
  function stopSteering(e){
   if(!steering||(e?.pointerId!==undefined&&e.pointerId!==steering.id))return;
   if(steering.d>=0)keys.delete(steering.d);
   steering=null;wheel.hidden=true;
  }
  if(camp){
   wheel.className='sp3-stick';wheel.setAttribute('aria-hidden','true');wheel.hidden=true;
   root.append(wheel);
   on(canvas,'pointermove',e=>{
    if(!steering||steering.id!==e.pointerId)return;
    if(poison()||freeze||inAir()||aimed)return stopSteering(e);
    const dx=e.clientX-steering.x,dy=e.clientY-steering.y;
    const d=hypot(dx,dy)<11?-1:Math.abs(dx)>Math.abs(dy)?dx>0?1:3:dy<0?0:2;
    if(d===steering.d)return;
    if(steering.d>=0)keys.delete(steering.d);
    steering.d=d;
    wheel.style.setProperty('--reach',d<0?'0px':'22px');
    if(d<0)return;
    wheel.style.transform='rotate('+d*90+'deg)';
    keys.add(d);game.key(d,false);
   });
   on(canvas,'pointerup',e=>{
    if(steering?.id!==e.pointerId)return;
    if(steering.d<0&&hypot(e.clientX-steering.x,e.clientY-steering.y)<11&&time-steering.t<.38)tryJump();
    stopSteering(e);
   });
   for(const trigger of ['pointercancel','lostpointercapture'])on(canvas,trigger,stopSteering);
   on(window,'blur',stopSteering);
  }
  function grabExplorer(e,r){
   if(!camp||aimed||inAir()||steering||faceNow())return false;
   hero.localToWorld(point.set(0,actor.root?.80:actor.size.height*.5,0));point.project(camera);
   if(hypot((point.x-vector.x)*w,(point.y-vector.y)*h)*.5>clamp(.92*h/worldH,18,34))return false;
   steering={x:e.clientX,y:e.clientY,id:e.pointerId,t:time,d:-1};
   canvas.setPointerCapture(e.pointerId);
   wheel.style.left=e.clientX-r.left+'px';wheel.style.top=e.clientY-r.top+'px';
   wheel.style.setProperty('--reach','0px');wheel.hidden=false;
   return true;
  }
  // 6 traces a physical watercourse. 8 pulls a tent line and rides it once.
  // The projected line lies in the scene and stays anchored across resizes.
  const guidePath=group(scene),inkPath=group(scene),cord=group(scene);
  const stream=new T.MeshBasicMaterial({color:0x53ffff,side:T.DoubleSide,transparent:true,opacity:.86,depthWrite:false});
  const bands=new T.BufferGeometry(),strand=new T.BufferAttribute(new Float32Array(96*6),3),faces=[];
  for(let k=0;k<190;k+=2)faces.push(k,k+1,k+2,k+1,k+3,k+2);
  bands.setAttribute('position',strand);bands.setIndex(faces);
  const glowTrack=new T.Mesh(bands,stream);glowTrack.frustumCulled=false;glowTrack.renderOrder=3;
  inkPath.add(glowTrack);
  const jewel=make(),inner=make(),curl=make();
  for(let i=0;i<6;i++){
   const a=i*PI/3;
   jewel.nug(i%2?'#f69a29':'#ffe079',.26*sin(a),0,.26*cos(a),.15,.08,.19,0,a);
  }
  jewel.hoop('#ffe574',0,.04,0,.384,.029);
  jewel.nug('#fffbcb',0,.07,0,.16,.24,.16);
  inner.hoop('#0e4351',0,0,0,.49,.094);
  inner.hoop('#61ffff',0,.035,0,.48,.048);
  const compass=inner.mesh(guidePath),tip=jewel.mesh(inkPath);
  const links=Array.from({length:9},(_,i)=>dot(inkPath,i%3?white:gem));
  curl.hoop('#effffc',0,0,0,.54,.062);
  curl.hoop('#25dddd',0,.055,0,.43,.08);
  curl.nug('#0292b0',0,0,0,.61,.09,.63);
  for(let i=-2;i<=2;i++)curl.nug('#f6ffdd',i*.16,.13,-.22,.09,.13+.085*cos(i),.24);
  const surfer=curl.mesh(cord);
  const pulley=make();pulley.rod('#a64b17',[-.55,0,0],[.55,0,0],.084);
  for(const d of [-1,1]){
   pulley.rod('#fff08d',[d*.51,0,0],[0,.33,0],.035);
   pulley.rod('#d09835',[d*.34,0,0],[d*.34,-.51,0],.03);
   pulley.nug('#09a7bb',d*.47,.012,0,.118,.125,.119);
  }
  const trolley=pulley.mesh(cord);
  let swipe=null,ride=null;
  const tether=()=>camp&&s.jars>0&&!s.done&&!s.falcon?.air&&!aimed&&s.cableRound!==s.round&&!faceNow()&&!keys.size&&!game.routePath().length;
  function prepareStroke(e,i){
   if(swipe||ride||motor.jump||aimed||inAir()||!e.isPrimary||s.done)return false;
   if(camp?(!tether()||!s.waiting.includes(i)):i!==s.route[0])return false;
   swipe={id:e.pointerId,round:s.round,route:[i],x:e.clientX,y:e.clientY,drag:false,legal:false,at:board.center(i)};
   canvas.setPointerCapture(e.pointerId);
   return true;
  }
  function traceDrag(e){
   const a=swipe;if(!a||a.id!==e.pointerId)return;
   if(poison()||s.done||freeze||inAir()||aimed||a.round!==s.round||motor.jump){swipe=null;return}
   if(!a.drag&&hypot(e.clientX-a.x,e.clientY-a.y)<10)return;
   a.drag=true;
   const r=canvas.getBoundingClientRect();
   vector.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
   ray.setFromCamera(vector,camera);ray.ray.intersectPlane(ground,point);
   const v=board.size;
   if(camp){
    const x=clamp(point.x,-5.3,5.3),z=clamp(point.z,-5.3,5.3);
    a.at=[x,z];a.legal=hypot(x,z)<v*1.15;return;
   }
   const route=a.route,dx=point.x-a.at[0],dz=point.z-a.at[1];
   const steps=clamp(Math.ceil(hypot(dx,dz)/v*3),1,30);
   for(let j=1;j<=steps;j++){
    const x=floor((a.at[0]+j/steps*dx)/v+s.n/2),z=floor((a.at[1]+j/steps*dz)/v+s.n/2);
    if(x<0||x>=s.n||z<0||z>=s.n)continue;
    const dest=x+z*s.n,prev=route.at(-1);if(prev===dest)continue;
    if(route.at(-2)===dest){route.pop();continue}
    if(route.includes(dest)||Math.abs(prev%s.n-x)+Math.abs(floor(prev/s.n)-z)!==1)continue;
    route.push(dest);
   }
   a.at=[point.x,point.z];a.legal=game.drawChannel(route,true);
  }
  function releaseStroke(e){
   traceDrag(e);
   const a=swipe;if(!a||a.id!==e.pointerId)return;
   swipe=null;
   const dest=a.route[0];
   if(!a.drag){dropOn(dest);return}
   if(!a.legal){
    feedback(camp?'장막에서 가운데 샘까지 당겨 봐!':'직선과 꺾인 길의 모양을 따라가 봐!',1.4);return
   }
   if(camp){
    if(!tether())return;
    const start=board.pos(s.p.x,s.p.y);
    ride={age:0,duration:reduced?.1:1.36,dest,path:[start,board.center(dest)]};
    keys.clear();s.gale.at=-1;s.gale.slow=0;feedback('밧줄 타고 물 배달!',1.26);api.fx('good');
   }else{
    const cut=s.petals.cut;
    if(!game.drawChannel(a.route,false)){feedback('다음 굽이까지 더 이어 봐!',.87);return}
    bonus.after(true);koiGrowth(cut);
    const earned=s.done?18:0;
    if(earned){s.waves=(s.waves||0)+1;api.add(earned)}
    const path=a.route.map(i=>board.center(i));
    path.unshift([-4.81,path[0][1]]);
    if(earned)path.push([4.8,path.at(-1)[1]]);
    ride={age:0,duration:reduced?.1:clamp(.23*path.length,1.28,2.48),path};
    if(s.done)freeze=max(freeze,ride.duration+.34);
    winFlow=ride.duration;pulse=1;api.fx('win');
    feedback(earned?'한붓 물길! 파도 타기 +18점':'여기까지 연결! 이어서 그려 봐!',1.24);
   }
  }
  function cancelStroke(e){if(!e||e.pointerId===undefined||e.pointerId===swipe?.id)swipe=null}
  on(canvas,'pointermove',traceDrag);on(canvas,'pointerup',releaseStroke);
  on(canvas,'lostpointercapture',cancelStroke);on(canvas,'pointercancel',cancelStroke);on(window,'blur',cancelStroke);
  function pointAlong(path,u){
   const g=clamp(u,0,1)*(path.length-1),i=min(path.length-2,floor(g)),f=g-i;
   const a=path[i],b=path[i+1],dx=b[0]-a[0],dz=b[1]-a[1];
   return [a[0]+dx*f,a[1]+dz*f,Math.atan2(dx,dz)];
  }
  function channelTick(t,dt){
   const active=swipe?.drag;
   const guideOn=!ride&&!active&&!s.done&&!motor.jump&&!aimed&&!inAir()&&
      (camp?tether():!s.turns&&course<4);
   guidePath.visible=guideOn;inkPath.visible=!!(guideOn||ride||active);
   surfer.visible=trolley.visible=false;motor.ride=null;
   if(!inkPath.visible)return;
   let path;
   if(ride)path=ride.path;
   else if(camp){
    path=[board.center(active?swipe.route[0]:s.waiting[0]),active?swipe.at:[0,0]];
   }else{
    path=(active?swipe.route:s.route.slice(0,course>1?2:s.route.length)).map(i=>board.center(i));
    if(path.length===1)path.push(swipe?.at||path[0]);
   }
   const span=path.length-1,valid=!active||swipe.legal;
   const count=min(96,max(25,span*4+1)),rope=camp&&!!ride;
   const curve=u=>rope?3.13+1.57*sin(PI*u):camp?.84+.37*sin(PI*u):.38;
   const lineWidth=rope?.058:guideOn?.063:.091;
   stream.color.setHex(valid?camp?0xffc140:0x3bfff6:0xff694e);
   stream.opacity=guideOn?.82:.94;
   for(let i=0;i<count;i++){
    const u=i/(count-1),[x,z,a]=pointAlong(path,u);
    const d=lineWidth*cos(a),b=lineWidth*sin(a),y=curve(u);
    strand.setXYZ(2*i,x+d,y+.58*lineWidth,z-b);
    strand.setXYZ(2*i+1,x-d,y-.58*lineWidth,z+b);
   }
   strand.needsUpdate=true;bands.setDrawRange(0,(count-1)*6);
   const [gx,gz]=path[camp?span:0];
   compass.position.set(gx,camp?.93:.372,gz);compass.scale.setScalar((camp?1.75:1.62)+.074*sin(t*5));
   const u=ride?clamp(ride.age/ride.duration,0,1):guideOn?(reduced?.71:(t*.58)%1):1;
   const [x,z,angle]=pointAlong(path,u);
   tip.position.set(x,curve(u)+.09,z);tip.rotation.y=t*2;tip.scale.setScalar(guideOn?.73:1);
   tip.visible=!ride;
   for(const [i,obj] of links.entries()){
    const f=guideOn?u-i*.023:active?i/8:u-i*.046;
    obj.visible=f>0;if(!obj.visible)continue;
    const [a,b]=pointAlong(path,f);
    obj.position.set(a,curve(f)+.12,b);obj.scale.setScalar((guideOn?.117:.192)*(1-i*.064));obj.rotation.y=t*3+i;
   }
   if(!ride)return;
   const q=sin(PI*u),l=reduced?0:q;
   if(rope){
    trolley.visible=true;trolley.position.set(x,curve(u)-.33,z);
    trolley.rotation.y=.52*sin(angle);
   }else{
    surfer.visible=true;surfer.position.set(x,.55+.28*l,z);surfer.rotation.set(.14*l,angle,l*.21*sin(7*t),'YXZ');
    surfer.scale.setScalar(1.35);
   }
   motor.ride={x,z,l,u,angle};
   if(!reduced&&floor(ride.age*14)!==floor((ride.age+dt)*14)){
    const p=camp?404/10.35:342/8.8;
    burst(210+x*p,210+z*p,2)
   }
   ride.age+=dt;
   if(ride.age>=ride.duration){
    const dest=ride.dest;ride=null;
    if(camp&&game.zipTo(dest)){
     api.add(14);hitSpark(dest,26);pulse=1;joy=1.19;api.fx('win');
     feedback('밧줄 배달 성공! +14점',1.42);impactAt(x,z);
    }
   }
  }
  function pick(e){
   if(poison()||freeze||e.button!==0||swipe||ride)return;
   e.preventDefault();canvas.focus({preventScroll:true});
   const r=canvas.getBoundingClientRect();
   vector.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
   if(!aimed&&!inAir()&&(!trick.cool||faceNow())&&(!camp||faceNow())){
    point.copy(motor.lead).project(camera);
    if(hypot((point.x-vector.x)*w,(point.y-vector.y)*h)*.5<min(32,max(16,.78*h/worldH))){tryJump();return}
   }
   if(camp){
    // The visible droplet is deliberately above the tent. Its screen-space hit area follows its bob.
    let best=Infinity,choice=-1;
    for(const icon of board.icons)if(s.waiting.includes(icon.i)){
     const [x,z]=board.center(icon.i);
     for(const dy of [0,.56,1]){
      point.set(x,dy*board.size,z+.18*board.size).project(camera);
      const d=hypot((point.x-vector.x)*w,(point.y-vector.y)*h)*.5;
      if(d<best&&d<max(19,min(54,board.size*h/worldH*.55))){best=d;choice=icon.i}
     }
    }
    if(choice>=0){if(!prepareStroke(e,choice))dropOn(choice);return}
    if(grabExplorer(e,r))return;
   }
   ray.setFromCamera(vector,camera);ray.ray.intersectPlane(ground,point);
   const x=floor(point.x/board.size+s.n/2),z=floor(point.z/board.size+s.n/2);
   if(x<0||z<0||x>=s.n||z>=s.n)return;
   if(!prepareStroke(e,x+z*s.n))dropOn(x+z*s.n);
  }
  function special(){
   if(poison()||freeze||cool>0||inAir()||swipe||ride)return;
   if(camp){
    dashLife=s.gale.dash=3.5;cool=s.gale.cool=8.5;actor.act?.('reach');leap=.561;burst(s.p.x,s.p.y,12);notice('바람 질주! 3.5초',1.1);api.fx('good');
   }else{
    const i=s.route.find(k=>s.want[k]!==s.tiles[k]);
    if(i===undefined)return;
    cursor=i;focus=3.5;ramp=.65;cool=5;
    let v=s.tiles[i],k=0;
    while(v!==s.want[i]&&k<4){v=((v<<1)&15)|(v>>3);k++}
    notice('빛나는 칸을 '+k+'번 눌러 봐!',1.8);api.fx('good');
   }
  }
  const assist=()=>{
   if(poison()||freeze||inAir()||swipe||ride)return;
   if(aimed&&s.waiting.length){fly(s.waiting[0]);return}
   if(!camp){cursor=s.route.find(k=>s.want[k]!==s.tiles[k])??-1;ramp=.77;focus=0;s.currentKoi.chain=0;s.currentKoi.deadline=0}
   if(!camp&&cursor>=0)castAt(cursor);
   game.action();
   if(!camp)bonus.after(false);else bonus.route();
  };
  on(canvas,'pointerdown',pick);on(action,'click',assist);on(dash,'click',special);
  const directions={ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3,KeyW:0,KeyD:1,KeyS:2,KeyA:3};
  on(window,'keydown',e=>{
   if(poison()||freeze||e.altKey||e.ctrlKey||e.metaKey||swipe||ride)return;
   if(inAir())return;
   if(e.code==='KeyJ'&&!e.repeat){e.preventDefault();tryJump();return}
   if(e.code==='KeyF'&&!e.repeat){e.preventDefault();if(camp||!s.sluice.used)usePower();return}
   if(e.code==='KeyK'&&!camp&&!e.repeat&&s.sluice.used){e.preventDefault();dashFish();return}
   if(aimed&&e.code in directions)return;
   if(e.code in directions){
    e.preventDefault();canvas.focus({preventScroll:true});
    const d=directions[e.code];
    if(camp){keys.add(d);game.key(d,e.repeat)}
    else{
     if(cursor<0)cursor=s.route[0];
     else{
      const x=cursor%s.n+[0,1,0,-1][d],z=floor(cursor/s.n)+[-1,0,1,0][d];
      if(x>=0&&z>=0&&x<s.n&&z<s.n)cursor=x+z*s.n;
     }
     focus=10;
    }
   }else if(!e.repeat&&(e.code==='Enter'||e.code==='Space')){
    if(e.target?.closest?.('button,a,input'))return;
    e.preventDefault();camp?assist():dropOn(cursor<0?s.route[0]:cursor);
   }else if(e.code==='KeyH'&&!e.repeat)assist();
   else if(e.code==='ShiftLeft'&&!e.repeat)special();
  });
  on(window,'keyup',e=>keys.delete(directions[e.code]));on(window,'blur',()=>keys.clear());
  const lock=new MutationObserver(()=>{if(host.inert){keys.clear();stopSteering();cancelStroke()}});lock.observe(host,{attributes:true,attributeFilter:['inert']});
  function animateTiles(t,dt){
   const tag=s.tiles.join('.');
   if(tag!==snapshot){
    const old=water;water=fetchWater(s);snapshot=tag;
    const prefix=old.filter(Boolean).length;
    for(let i=0;i<board.items.length;i++){
     const a=board.items[i],v=s.tiles[i];
     if(a.val!==v){
      let spin=0;
      while(a.val!==v&&spin<4){a.val=(a.val<<1&15)|(a.val>>3);spin++}
      a.val=v;a.rotation-=spin*PI/2;cursor=i;ramp=.53;
     }
     if(!a.fill&&water[i])a.lag=reduced?0:.075*clamp(water[i].step-prefix,0,9);
     if(!water[i])a.fill=false;
    }
   }
   for(let i=0;i<board.items.length;i++){
    const a=board.items[i];
    if(a.lag>0)a.lag-=dt;
    a.fill=!!water[i]&&a.lag<=0;
    const shift=a.rotation-a.node.rotation.y;
    a.node.rotation.y+=shift*(reduced?1:1-exp(-dt*19));
    a.node.position.y=reduced?0:min(.355,Math.abs(shift)*.33);
    a.wet.visible=a.spark.visible=a.fill;
    if(a.flower)a.flower.scale.setScalar(a.fill?1.36:.74);
    if(a.fill){
     const k=(Math.round(-a.rotation*2/PI)%4+4)%4,rev=water[i].from!==k;
     const t0=(t*1.4+.17*i)%1;
     const pp=board.sample(a.type,rev?1-t0:t0,.01,.103);
     a.spark.position.set(...pp);
    }
   }
   const mark=focus>0||ramp>0?cursor:!water[s.route[0]]?s.route[0]:-1;
   board.circle.visible=mark>=0&&!s.done;
   if(mark>=0){
    const [x,z]=board.center(mark);board.circle.position.set(x,.19,z);
    board.circle.scale.setScalar(board.size*(.95+.075*sin(5*t)));
   }
   const grew=board.grown.scale.x;
   board.grown.scale.setScalar(grew+((s.done?1.72:.83)-grew)*(1-exp(-dt*6)));
   board.emblem.position.y=.148+.068*sin(3*t);
  }
  const shield=camp?group(scene):null;
  if(shield){
   // Golden arcs flag the exact interval in which a gust cannot slow the player.
   const sweep=make();
   for(let i=0;i<3;i++){
    const line=(j,k)=>{
     const a=i*TAU/3+j*.098;
     return [.78*sin(a),.2+j*.026+k,.78*cos(a)];
    };
    for(let j=0;j<14;j++){
     const r=.087*sin(PI*(j+.5)/14);
     sweep.quad(j%3?'#fff9a6':'#fcab42',line(j,0),line(j+1,0),line(j+1,r),line(j,r));
    }
    sweep.nug('#ffed84',...line(13,.029),.057,.082,.057);
   }
   sweep.mesh(shield);
  }
  function animateHero(t,dt){
   const [x,z]=board.pos(s.p.x,s.p.y),active=hypot(s.p.x-previous.x,s.p.y-previous.y)>.0001;
   previous.x=s.p.x;previous.y=s.p.y;
   for(const a of board.icons){
    const need=s.waiting.includes(a.i);a.marker.visible=a.ring.visible=need;a.ok.visible=!need;
    a.marker.scale.setScalar(1.227);a.marker.position.y=.903+.074*sin(4*t+a.i);
    a.ring.scale.setScalar(1+.045*sin(4*t+a.i));
   }
   for(const a of board.fruit){a.item.visible=s.grid[a.i]===3;a.item.position.y=.08+.066*sin(t*4+a.i)}
   const scale=board.size,j=motor.jump;
   const finish=j&&j.landed?clamp((j.age-.72)/.22,0,1):0;
   const f=j&&!reduced?clamp(j.age/.72,0,1):0,arc=sin(PI*f);
   // The tuck tightens about the pelvis. Countertranslate after rotation so the
   // feet leave and hit the very same route that was used for collision tests.
   const turn=clamp((f-.067)/.861,0,1),roll=turn*turn*(3-2*turn)*TAU;
   const atTent=s.tents.includes(s.current)&&!active,fast=dashLife>0||s.boost>0||faceNow();
   if(!active)motor.run*=exp(-dt*11);
   const run=active?motor.run:0;
   leap=max(0,leap-dt);
   const jump=reduced||j?0:sin(PI*leap/.728),landing=reduced?0:sin(finish*PI);
   const size=actor.root?min(2.18,scale*1.49):2.1*scale/actor.size.height;
   hero.scale.set(size,size*(1-.071*landing),size);
   const y=.064+max(0,.57-.9*hypot(x,z))+.613*jump+arc*1.18;
   hero.position.set(x,actor.root?y-arc*1.18:y,z+(atTent?.367*scale:.09));
   ring.position.set(x,.072,z);ring.scale.setScalar(scale*(1-.31*arc));
   const yaw=(actor.root?PI:0)+(active||arc>.04?heading:.176*sin(2*t));
   const angleDiff=Math.atan2(sin(yaw-hero.rotation.y),cos(yaw-hero.rotation.y));
   const yawNow=hero.rotation.y+angleDiff*(1-exp(-dt*(fast?21:16)));
   motor.lean+=(clamp(-angleDiff*run,-1,1)-motor.lean)*(1-exp(-dt*14));
   const pitch=actor.root?(active?.22-.145*run+.16*jump:.49):0;
   const lean=reduced?0:.17*jump+.046*sin(t*9)*run+.29*motor.lean+.16*arc;
   hero.rotation.set(pitch+(actor.root?0:roll),yawNow,lean,'YXZ');
   if(!actor.root&&arc>.00001){
    const radius=1.02*scale;
    point.set(0,radius,0).applyQuaternion(hero.quaternion);
    hero.position.y+=radius;hero.position.sub(point);
   }
   const cable=motor.ride;
   if(cable&&!reduced){
    const {x:sx,z:sz,l,u,angle}=cable;
    const scale=1.69+.11*l;
    hero.scale.setScalar(scale);
    hero.position.set(sx,.12+1.27*l,sz);
    hero.rotation.set(.43-.24*l,(actor.root?PI:0)+.52*sin(angle),.22*l*sin(u*TAU),'YXZ');
    ring.position.set(sx,.075,sz);
    motor.lead.set(sx,1.1+1.27*l,sz);
   }else motor.lead.set(x,y+size*.72,z);
   shield.visible=trick.guard>0&&!s.done;
   if(shield.visible){
    shield.position.set(x,y+.03,z);shield.scale.setScalar(.84*scale);
    shield.rotation.y=reduced?0:t*4.9;
    shield.rotation.x=reduced?0:.22*sin(4*t);
   }
   if(actor.root){
    actor.update(reduced?0:dt,t,{hop:{air:arc*.82,spin:turn,land:reduced?0:.24*finish},speed:run*(fast?1:.82)*(1-.72*arc),
     action:cable?'cheer':arc>.01?'run':joy>0&&!active?'cheer':active?'run':'idle',
     phase:cable?.35+.22*cable.l:1-joy/1.4,greeting:!active&&t<2.22&&!cable,
     wind:fast?1:.46,carry:s.jars&&!inAir()?2:-1});
   }else{
    actor.update(reduced?0:dt,run*(fast?3.45:2.15));bag.visible=s.jars>0;
   }
   if(!reduced&&active&&fast){
    const a=trail[floor(time*27)%trail.length];a.position.set(x+.17*cos(33*t),.2,z+.19*sin(23*t));a.scale.setScalar(.19);a.visible=true;
   }
   for(const a of trail)if(a.visible){a.scale.multiplyScalar(exp(-dt*3.38));a.position.y+=dt*.75;if(a.scale.x<.03)a.visible=false}
  }
  function tick(dt){
   if(poison())return;
   if(camp&&(s.done||aimed||inAir()))stopSteering();
   time+=dt;
   stepJump(dt);
   if(course!==api.stage()){course=api.stage();minute();game.advance?.();label()}
   if(ttl>0&&(ttl-=dt)<=0)toast.hidden=true;
   if(freeze>0){freeze-=dt;if(freeze<=0){freeze=0;game.next();rebuild()}}
   else if(!inAir()&&!aimed&&!ride)game.step(dt);
   pulse=max(0,pulse-dt);cool=max(0,cool-dt);dashLife=max(0,dashLife-dt);ramp=max(0,ramp-dt);focus=max(0,focus-dt);
   dash.disabled=cool>0;
   tell(dash,dashLife>0?'질주 '+Math.ceil(dashLife)+'초':cool>0?'충전 '+Math.ceil(cool)+'초':camp?'바람 질주':'다음 칸 비추기');
   const t=reduced?0:time;
   channelTick(t,dt);
   if(camp)animateHero(t,dt);else animateTiles(t,dt);
   bonus.step(t,dt);tickPower(t,dt);animateStreak(t,dt);terraceLight(t,max(pulse,winFlow/2.8));
   for(let i=0;i<droplets.length;i++){
    const a=droplets[i],f=desc[i%3],m=(i*.3174+t*(1.1+.17*sin(i*31)))%1;
    a.position.set(f.x+.437*f.w*sin(i*1.25),f.top-.39-(f.top+.42)*m,f.z+.34*m+.043);
    a.scale.set(.02+.03*(i%4),.14+.15*sin(i),.041);
   }
   for(let i=parts.length-1;i>=0;i--){
    const a=parts[i];a.t+=dt;a.p.position.x+=a.x*dt;a.p.position.z+=a.z*dt;a.p.position.y+=dt*a.v;a.v-=dt*10;
    a.p.rotation.z+=dt*5;a.p.scale.setScalar(max(0,.16*(1-a.t)));
    if(a.t>=1){scene.remove(a.p);parts.splice(i,1)}
   }
   if(!w||!h)return;
   // A slow change of light as a new minute starts. Keep bright edges on paths, including twilight.
   const tint=.5-.5*cos(api.time()*TAU/174);
   sunny.intensity=.58-.042*tint;
   sun.color.setRGB(1,(camp?.907:.969)-.14*tint,(camp?.796:.917)-.14*tint);
   rim.intensity=.143+.074*tint;sun.intensity=.518;wind.value=current.value=t;
   scenic(t,reduced?0:dt,s.done,max(pulse,winFlow/2.8),joy,gesture,w/h>1.985,compact&&!sideView,camp?0:board.center(s.route[0])[1],motor);accent(t);sky(t,tint);dust(t,pulse+.65*Number(dashLife>0));
   sweep(t,dt);
   if(!reduced){
    const strength=motor.ride?.88:faceNow()?1:camp?.29*motor.run:.22*motor.cast;
    motor.follow+=(strength-motor.follow)*(1-exp(-dt*6.8));
    motor.bank+=((camp?motor.lean*.066:motor.aim*motor.cast*.037)-motor.bank)*(1-exp(-dt*6));
   }
   look();renderer.render(scene,camera);
   frames++;if(dt>.045)slow++;
   if(frames===32&&slow>18&&quality>1){quality=1;size()}
  }
  function destroy(){
   if(dead)return;dead=true;ctl.abort();ro.disconnect();lock.disconnect();keys.clear();
   board?.release?.();scenic.dispose?.();if(actor?.root)actor.dispose();noon?.dispose();clean(scene,true);mat.dispose();gem.dispose();white.dispose();release();renderer.dispose();renderer.forceContextLoss();root.remove();
  }
  tick(0);return {tick,destroy};
 }
 window.BOExpSprings=play;
})();

