/* 12월 13일 붉은 나일 제작 세션의 세 탐험가. 원래의 면, 색과 관절로 다시 구성한다.
 * 고센의 조명과 실제 걸은 거리를 사용한다. 출처와 채택 기록은 BO-GPT-FINAL-05-R1 인계서에 있다. */
(() => {
'use strict';
const T=THREE, {PI,sin,cos,sqrt,exp,pow,abs,floor,ceil,max,min,hypot,atan2,acos}=Math, TAU=PI*2;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),C=n=>new T.Color(n), lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),smooth=(a,b,x)=>{let k=clamp((x-a)/(b-a));return k*k*(3-2*k)},damp=(a,b,s,t)=>lerp(a,b,1-exp(-s*t));
function seeded(n){return function(){n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const crewMaterial = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
class Batch {
 constructor(){this.p=[];this.n=[];this.c=[];this.meta=[];this.idx=[];this.k=1;this.light=1}
 point(p,n,c,wind=0,k=this.k){
  const i=this.p.length/3;this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.c.push(c.r*this.light,c.g*this.light,c.b*this.light);this.meta.push(k,wind);return i
 }
 face(a,b,c,d,color,k=this.k,wind=0,normal=null){
  const n=normal||V().subVectors(b,a).cross(V().subVectors(c,a)).normalize();
  const col=C(color),i=this.point(a,n,col,0,k);this.point(b,n,col,0,k);this.point(c,n,col,wind,k);
  this.idx.push(i,i+1,i+2);if(d){this.point(d,n,col,wind,k);this.idx.push(i,i+2,i+3)}
 }
 box(x,y,z,w,h,d,color,rot=0,scale=1,k=this.k){
  const cs=cos(rot),sn=sin(rot);
  const p=[];for(let i=0;i<8;i++){const f=i&4?scale:1,u=(i&1?1:-1)*w*.5,v=(i&2?1:-1)*d*.5;p.push(V(x+(u*cs-v*sn)*f,y+(i&4?1:-1)*h*.5,z+(v*cs+u*sn)*f))}
  for(const j of [[0,1,5,4],[3,2,6,7],[2,0,4,6],[1,3,7,5],[4,5,7,6],[2,3,1,0]])this.face(p[j[0]],p[j[3]],p[j[2]],p[j[1]],color,k)
 }
 rod(a,b,w,col,r1=w,n=6,k=this.k){
  let d=V().subVectors(b,a).normalize(),x=V().crossVectors(d,abs(d.y)>.96?V(1,0,0):V(0,1,0)).normalize(),z=V().crossVectors(d,x);
  const c=C(col);for(let i=0;i<=n;i++){
   const an=i*TAU/n,q=x.clone().multiplyScalar(cos(an)).addScaledVector(z,sin(an)),j=this.point(a.clone().addScaledVector(q,w),q,c,0,k);
   this.point(b.clone().addScaledVector(q,r1),q,c,0,k);if(i)this.idx.push(j-2,j,j-1,j-1,j,j+1)
  }
 }
 mesh(par, material){
  const g=new T.BufferGeometry();
  for(const [key,a,size] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.meta,2]])g.setAttribute(key,new T.Float32BufferAttribute(a,size));
  g.setIndex(this.idx);g.computeBoundingSphere();const m=new T.Mesh(g,material);par.add(m);
  return m
 }
}
const v3=a=>a?.isVector3?a:V(...a),p3=(a,b,t)=>v3(a).clone().lerp(v3(b),t),spow=(x,p)=>Math.sign(x)*pow(abs(x),p);
const rgbMix=(a,b,t)=>C(a).lerp(C(b),clamp(t));
const palettes=[
 {height:1.35,hip:.663,shoulder:.343,arm:.184,fore:.175,hx:.111,hy:.129,hz:.116,skin:0xf5bb90,hair:0x482724,shine:0x86432b,coat:0xcb4528,trim:0x8c2c21,mid:0xe79c26,pack:0x646638,packDark:0x393b25,pants:0x344565,hem:0x687488,boot:0xd68d21,sole:0x523626},
 {height:1.55,hip:.759,shoulder:.424,arm:.207,fore:.191,hx:.114,hy:.134,hz:.122,skin:0xf1b88a,hair:0x241c22,shine:0x543626,coat:0x15615c,trim:0x0d4147,mid:0xfbe5bf,pack:0xd69930,packDark:0x835427,pants:0xa56b3c,hem:0x7d4b2d,boot:0xe6d5b7,sole:0x835f3c},
 {height:1.72,hip:.869,shoulder:.48,arm:.243,fore:.22,hx:.115,hy:.142,hz:.126,skin:0xebb483,hair:0x171422,shine:0x3c303a,coat:0x324878,trim:0x202c51,mid:0xffebc9,pack:0x915333,packDark:0x563226,pants:0xc5a276,hem:0xe3bb87,boot:0x28365c,sole:0xe8d2aa}
];
class Stitch extends Batch{
 constructor(hi=true){super();this.hi=hi;this.k=1}
 add(parent){if(!this.idx.length)return;const m=this.mesh(parent,crewMaterial);return m}
 // Surface of cross-sections. Vertex normals follow the two tangents of the surface, including the seam.
 patch(rows,cols,f,color,k=1,wrap=false){
  const row=cols+(wrap?0:1),v=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<row;j++)v.push(f(i/rows,j/cols,i,j));
  const index=(i,j)=>clamp(i,0,rows)*row+(wrap?(j+row)%row:clamp(j,0,cols)),p=(i,j)=>v[index(i,j)];
  let start=this.p.length/3;
  for(let i=0;i<=rows;i++)for(let j=0;j<row;j++){
   const n=V().subVectors(p(i,j+1),p(i,j-1)).cross(V().subVectors(p(i+1,j),p(i-1,j))).normalize();
   const point=p(i,j),c=typeof color==='function'?color(i/rows,j/cols,point,i,j):color;
   this.point(point,n.lengthSq()>.2?n:V(0,i===0?-1:1,0),C(c),0,k);
   if(i<rows&&j<cols){const a=index(i,j)+start,b=index(i,j+1)+start;
    this.idx.push(a,b,b+row,a,b+row,a+row)
   }
  }
 }
 // y, x radius, z radius, x, z, lightness. Rounded-square cross sections for canvas bags and footwear.
 form(rings,col,k=1,n=12,shape=1,fold=null){
  this.patch(rings.length-1,n,(u,v,i,j)=>{
   const [y,rx,rz,x=0,z=0]=rings[i],a=TAU*v;
   const p=V(x+rx*spow(sin(a),shape),y,z+rz*spow(cos(a),shape));
   return fold?fold(p,u,v,i,j):p
  },(u,v,p,i,j)=>{
    const c=typeof col==='function'?col(u,v,p,i,j):col;
    return C(c).multiplyScalar(rings[i][5]??1)
  },k,true)
 }
 ball(x,y,z,rx,ry,rz,c,k=1,n=10,m=6){
  this.patch(m,n,(u,v)=>{const t=PI*(u-.5),a=TAU*v,l=max(.001,cos(t));return V(x+rx*sin(a)*l,y+ry*sin(t),z+rz*cos(a)*l)},c,k,true)
 }
 strand(line,rad,c,k=1,n=5,aspect=1,normal=[0,0,1]){
  let pts=line.map(v3),prev=v3(normal),axis=[];
  for(let i=0;i<pts.length;i++){
   let along=V().subVectors(pts[min(i+1,pts.length-1)],pts[max(0,i-1)]).normalize();
   let u=V().crossVectors(along,prev);
   if(u.lengthSq()<1e-5)u.crossVectors(along,abs(along.y)<.88?V(0,1,0):V(1,0,0));
   u.normalize();let z=V().crossVectors(u,along).normalize();prev=z;axis.push([u,z])
  }
  this.patch(pts.length-1,n,(_,v,i)=>{
    let a=TAU*v,r=Array.isArray(rad)?rad[i]:rad;
    return pts[i].clone().addScaledVector(axis[i][0],r*sin(a)).addScaledVector(axis[i][1],r*aspect*cos(a))
  },c,k,true)
 }
 arc(cx,cy,cz,rx,ry,r,c,k=4,n=16,a=0,b=TAU){
  let pts=[];for(let i=0;i<=n;i++){const q=lerp(a,b,i/n);pts.push([cx+rx*sin(q),cy+ry*cos(q),cz])}
  this.strand(pts,r,c,k,4)
 }
}
function bone(name,parent,x=0,y=0,z=0){let o=new T.Group();o.name=name;o.position.set(x,y,z);parent.add(o);return o}
function heroHead(j,d,root,high){
 const x=d.hx,y=d.hy,z=d.hz,skin=d.skin,old=j===2,girl=j===0,locked=j===1;
 const b=new Stitch(high),ink=d.hair;
 const face=(u,v)=>{
   const t=(u-.5)*PI,a=TAU*v,w=cos(t)*(.645+.355*smooth(-.014,.424,u));
   const px=x*w*sin(a),py=y*sin(t),f=max(0,cos(a));
   const nostril=exp(-((px/.018)**2)-((py+.023)/.018)**2);
   const bridge=.012*exp(-((px/.014)**2)-((py+.004)/.049)**2);
   const cheek=.009*exp(-(((abs(px)-.047)/.043)**2)-((py+.024)/.032)**2);
   const mouth=.007*exp(-((px/.046)**2)-((py+.063)/.019)**2);
   const socket=.005*exp(-(((abs(px)-.041)/.02)**2)-((py-.001)/.012)**2);
   return V(px,py,z*spow(cos(a),.896)*spow(cos(t),.84)+saturateFace(f)*(.021*nostril+bridge+cheek+mouth-socket)+.008*max(0,-sin(t)))
 };
 function saturateFace(f){return smooth(.2,.6,f)}
 b.patch(high?32:17,high?40:22,face,(u,v,p)=>{
   let blush=exp(-(((abs(p.x)-.058)/.025)**2)-((p.y+.025)/.02)**2);
   return rgbMix(skin,0xf47757,.605*blush).multiplyScalar((.8+.2*smooth(.16,.37,u))*(.72+.28*(1-smooth(.52,.71,u))))
 },0,true);
 const eyes=bone('gaze',root,0,.0,0),eye=new Stitch(high);
 for(let s of [-1,1]){
  b.ball(s*x*.939,-.016,-.001,.019,.029,.017,0xd58864,0,8,5);
  b.ball(s*x*.99,-.016,.01,.009,.018,.009,0xaa5348,0,6,4);
  const xc=s*(old?.044:.043),yc=old?.001:0,zc=z*(girl?.967:.973);
  const ew=old?.021:girl?.0225:.021,eh=old?.011:girl?.015:.0144;
  let eyeZ=(u,v)=>zc-.008*s*u+.0084*(1-u*u-v*v);
  let almond=(u,v)=>V(xc+u*ew,yc+eh*v+.0031*s*u,eyeZ(u,v));
  eye.patch(5,9,(u,v)=>{let a=(v*2-1),q=sqrt(max(0,1-a*a));return almond(a,(2*u-1)*q*(u>.46?1:.76))},0xffedd9,5);
  const ir=eh*.97;
  eye.patch(5,10,(u,v)=>{
    const r=.001+u*ir,t=v*TAU,xx=r*sin(t)/ew,yy=clamp(r*cos(t)/eh,-.71,.916);
    return almond(xx,yy).add(V(0,0,.002))
  },(u,v)=>u<.51||u>.93?0x191216:cos(v*TAU)<.14?0x955220:0x412414,5,true);
  eye.ball(xc-.0034,yc+.0044,zc+.0128,.0033,.0033,.00165,0xfffcdf,5,6,3);
  const top=[],bot=[],brow=[];
  for(let i=0;i<7;i++){
   let q=i/6,h=sin(q*PI),u=(2*q-1)*s;
   top.push(almond(u,h).add(V(.0002*s,.0018,.0026)));
   bot.push(almond(u,-h*.704).add(V(0,-.0006,.0013)));
   brow.push(V(xc+s*(q-.5)*ew*2.09,yc+eh+(.014+(.004+.002*girl)*h)+.0022*q,zc+.002-.0095*s*u))
  }
  eye.strand(top,[.0004,.0019,.0024,.0026,.003,.003,.00076],ink,6,4);
  if(high)eye.strand(bot,[.0003,.0007,.0008,.001,.0012,.0013,.0005],0x894331,0,4);
  b.strand(brow,[.0014,.0036,.0048,.0043,.003,.0019,.0005].map(r=>r*(girl?.66:old?1:.76)),ink,2,5,.51);
  if(girl&&high)for(let i=0;i<3;i++){
   const pt=top[5].clone().add(V(i*s*.002,-.0028*i,0));
   eye.strand([pt,pt.clone().add(V(s*.007,.003-.002*i,.001))],[.0019,.00024],ink,6,3)
  }
  if(locked){
   b.arc(xc,.0,.137,.0375,.032,.0037,0x15383b,3,high?22:13);
   b.strand([[xc+s*.036,.008,.137],[s*.099,.013,.095],[s*.115,.012,.016],[s*.114,-.002,-.019]],.0037,0x15383b,3);
   b.ball(s*.083,.007,.137,.0035,.0032,.0036,0xc58c35,4,6,3)
  }
  if(high)b.ball(s*.008,-.028,z+.0225,.0022,.0011,.001,0xbb7756,0,6,4)
 }
 if(locked)b.strand([[-.008,.005,.135],[0,.009,.141],[.008,.005,.135]],.003,0x194447,3,5);
 // Lips stay on the surface of the individual face, from cheek to cheek.
 const mw=girl?.028:old?.029:.023;
 const smile=(u,v)=>{
  const m=v*2-1,f=1-m*m,px=m*mw;
  const py=-.051-(old?.0031:.0035)*f-(1-u)*f*(old?.003:girl?.015:.012)+.0035*v;
  const h=Math.asin(py/y)/PI+.5;
  const r=x*cos((h-.5)*PI)*(.645+.355*smooth(-.014,.424,h));
  const t=Math.asin(px/r)/TAU;
  return V(px,py,face(h,t).z+.002)
 };
 b.patch(6,12,smile,(u,v,p,i)=>i<=1?0xb54935:i>=4&&!old?0xfff6de:0x642325,0);
 for(let top of [true,false]){
  let lip=[],thick=[];
  for(let i=0;i<=10;i++){lip.push(smile(top?.987:.01,i/10));thick.push(.0006+sin(PI*i/10)*(top?.00096:.00196))}
  b.strand(lip,thick,top?0x994531:0xd66b53,0,5)
 }
 b.add(root);eye.add(eyes);
 sculptHair(j,d,root,high);
 return eyes
}
function sculptHair(j,d,root,hi){
 const b=new Stitch(hi),rand=seeded(1267+j*876),girl=j===0,young=j===1,part=girl?.006:young?-.018:.037;
 const c=d.hair,h=d.shine,dx=d.hx,dy=d.hy;
 // Close cap, then layered curved locks. Each tuft has its own thickness, tint, and tapered tip.
 b.patch(hi?9:6,hi?20:14,(u,v)=>{
  let t=TAU*v,front=cos(t),a=lerp(girl?-1.32+1.771*smooth(.04,.68,front):-.966+1.417*smooth(-.25,.8,front),PI*.4997,u);
  return V((dx+.013)*sin(t)*cos(a),.012+(dy+.005)*sin(a),-.012+(d.hz+.019)*cos(t)*cos(a))
 },(u,v)=>rgbMix(c,h,.42*u+.098*sin(v*TAU*7)),2,true);
 function lock(arr,w,shine,norm=[0,0,1],fine=false){
  let pts=arr.map(v3),curve=new T.CatmullRomCurve3(pts,false,'centripetal');
  const samples=hi?9:4,n=hi?7:5,list=curve.getPoints(samples),widths=list.map((_,i)=>w*(.22*(1-i/samples)+.81*pow(max(0,sin((i/samples)**.79*PI)),.59)+.007));
  b.strand(list,widths,(u,t)=>rgbMix(c,h,(.08+shine*(.18+.32*sin(PI*u)+.15*cos(3.3*TAU*t)))*(.63+.38*sin(u*PI))),2,n,.50,norm);
  if(hi&&fine){
   const glints=list.map((p,i)=>p.clone().addScaledVector(v3(norm),widths[i]*.494));
   b.strand(glints,widths.map(x=>x*.062),rgbMix(c,h,.81*shine),2,3,.74,norm)
  }
 }
 for(let s of [-1,1]){
  if(girl){
   for(let k=0;k<8;k++){
    const a=.94+(k/7)*2.1,side=s*sin(a),f=cos(a),l=.226+rand()*.06;
    const strand=(r,y,drift=0)=>V(side*r+drift,y,f*r-.007);
    lock([strand(.044,.129),strand(.107,.097),strand(.138,.023),strand(.148,-.07),strand(.157,-l*.505,-.012),strand(.124+rand()*.02,-l*.625,-.024)],.039+rand()*.007,.68+rand()*.48,[side,.033,f],true)
   }
   lock([[part,.136,.005],[s*.072,.13,.069],[s*.117,.060,.076],[s*.137,-.019,.05],[s*.14,-.092,.058],[s*.085,-.139,.069]],.034,1.17,[s*.68,.01,.74],true);
   lock([[part,.141,.019],[s*.061,.145,.076],[s*.122,.088,.058],[s*.151,.017,.021],[s*.167,-.067,.016],[s*.128,-.116,.045]],.017,.92,[s*.68,.01,.74],true)
  }else{
   for(let k=0;k<(hi?10:6);k++){
    const a=.976+k/(hi?9:5)*2.1,side=s*sin(a),f=cos(a),h=young?.106:.077;
    const at=(r,y,offset=0)=>V(side*r+offset,y,f*r-.009);
    lock([at(.051,.142),at(.109,.115),at(.132,.045),at(.137,-.006),at(.097+rand()*.036+(young?.018:0),-(1-f)*h*.49,-.016*s)],.032+rand()*.016,.54+rand()*.55,[side,.035,f],k%2===0)
   }
  }
  const count=hi?13:6;
  for(let i=0;i<count;i++){
   let r=i/(count-1),sweep=s<0&&j===2;
   let edge=s*(.098+r*.032+(rand()-.5)*.012),p=part+.012*s;
   let path=[
    V(part,.125,.078-r*.141),
    V(p+.017*s,.148+rand()*.021,.075-r*.107),
    V(p*(1-r*.51)+s*(.031+.035*r),.131+.018*rand(),.104-r*.079),
    V(edge*.744,.078+.043*r,.106-r*.064),
    V(edge,.058+.024*r,.079-r*.093),
    V(edge+s*(.005+rand()*.014),.002+.062*r,.062-r*.122)];
   let underside=.012*rand();
   if(i===0||i===2&&young){
    path=[V(part,.127,.04),V(part-s*.007,.143,.089),V(part+s*.015,.107,.123),
     V(part+s*.035,.081,.134),V(part+s*.049,.057,.126),V(part+s*.055,young?.034:.043+underside,.122)]
   }else if(i===1||i===3&&!girl){
    path[2].y=.093;path[2].z=.125;path[3].y=.057;path[3].z=.117;
    path[4].y=.039;path[4].z=.078;path[5].y=.014;path[5].z=.057
   }else if(i>2){
    path[5].y+=(rand()-.38)*(girl?.035:.082);
    if(young)path[5].x+=s*.007;path[5].y=min(.071,path[5].y)
   }
   if(sweep){path[2].x-=.019;path[3].y-=.016}
   lock(path,.021+rand()*.014,.79+rand()*.55,[.34*s,.3,.81],i%2===0)
  }
 }
 if(hi)for(let i=0;i<4;i++){
  const x=i*.002;
  lock([[part,.127,.024],[part-.021+x,.151,.032],[part+.012-x,.171+i*.003,.052],[part+.061,.159+x,.05],[part+.059,.143,.082]],.0028,.83)
 }
 if(girl){
  for(let k=0;k<2;k++){
   const x=.075+.007*k,y=.078-.017*k,z=.121;
   b.strand([[x-.014,y-.009,z+.014],[x+.016,y+.013,z-.016]],.0061,0xf6b034,4,6);
   b.ball(x-.011,y-.007,z+.012,.0044,.0044,.0044,0xffda77,4,6,4)
  }
 }
 b.add(root)
}
function badge(b,x,y,z,r){
 b.ball(x,y,z,r,r,.005,0x674225,3,10,4);
 b.arc(x,y,z+.002,r,r,.0023,0xf8bd55,4,14);
 for(let s=0;s<4;s++){
  let a=s*PI*.25,p=s%2?.56:.83;
  b.strand([[x-sin(a)*r*p,y-cos(a)*r*p,z+.007],[x,y,z+.008],[x+sin(a)*r*p,y+cos(a)*r*p,z+.007]],[.0007,.0037,.0007],0xf6c562,4,4)
 }
}
function heroBody(j,d,root,hi){
 const b=new Stitch(hi),girl=j===0,young=j===1,h=d.shoulder,w=[.136,.154,.179][j],dep=[.102,.113,.119][j],q=d.coat;
 const col=(u,v,p,i)=>abs(p.x)<w*(.108+.20*u)&&p.z>0?d.mid:i===0?d.trim:q;
 b.form([[-.071,.81*w,.77*dep,0,0,.71],[-.044,w*.97,dep,0,0,.92],[-.014,w*.975,dep,0,0,1],[.01,w,dep*.986],[.067,w*.933,dep*.92],[h*.56,w*.91,.89*dep,0,0,.9],[h*.81,w*.991,dep*.982],[h*.931,w*1.036,dep*.913],[h+.019,w*.78,dep*.713],[h+.026,w*.352,dep*.526],[h+.03,.02,.02]],col,1,hi?28:16,.80,(p,u,v,i,m)=>{
   if(i<8){p.z+=.0043*sin((v*5.3+u*.79)*TAU)+.0023*sin(32*u+v*13);p.y+=.008*cos(v*TAU*2+u*7.4)+.007*sin(13*v)}
   return p
 });
 b.form([[h-.009,.052,.051,0,0,.55],[h+.019,.057,.054,0,0,.76],[h+.069,.046,.051],[h+.158,.057,.06]],d.skin,0,10);
 // Thick collar, raised hood, zippers, pockets, pack straps and brass fittings.
 for(let s of [-1,1]){
  const zip=[V(.014*s,-.041,dep+.002),V(.017*s,.065,dep*.953),V(.021*s,h*.58,dep*.913),V(.035*s,h*.79,dep*.99),V(.061*s,h-.002,dep*.87)];
  b.strand(zip,.0077,d.trim,1,4);
  b.strand(zip.map(v=>v.clone().add(V(0,0,.006))),.0025,0xd49a4d,4,4);
  b.face(V(.04*s,h-.021,.113),V(w*.46*s,h+.054,.032),V(s*w*.89,h-.008,.074),V(w*.47*s,h-.082,.115),rgbMix(q,0xffffff,.072),1);
  let bagX=s*w*.657,hh=h*.524;
  const strap=[V(s*w*.858,.032,-.006),V(s*w*.988,h*.295,.058),V(s*w*.926,h*.407,.074),V(bagX,hh,.097),V(s*w*.568,h*.73,dep*.98),V(s*w*.601,h*.953,dep*.84),V(s*w*.596,h+.034,.042),V(s*w*.557,h+.041,-.048),V(s*w*.69,h*.81,-dep-.05)];
  b.strand(strap,[.013,.016,.018,.019,.022,.026,.028,.027,.026],j===2?0x6b3f2a:d.pack,3,hi?8:5,.37);
  b.strand(strap.map(v=>v.clone().add(V(.014*s,0,.005))),.0022,d.packDark,3,3);
  let z=dep*1.042,y=h*.789,x=s*w*.587;
  for(let sign of [-1,1]){
   b.box(x+sign*.018,y,z,.004,.033,.005,0xe3ab52,0,1,4);
   b.box(x,y+sign*.016,z,.039,.004,.006,0xe3ab52,0,1,4)
  }
  if(s===(j===0?-1:1))badge(b,x+s*.007,y-.066,z+.007,.023);
  const x1=w*.555*s;
  b.box(x1,.039,dep*.88,.087,.122,.024,d.trim,0,.94);
  b.box(x1,.04,dep*.90,.084,.116,.026,q,0,.95);
  b.box(x1,.089,dep*1.038,.086,.032,.011,rgbMix(d.coat,0xffffff,.08));
  b.ball(x1,.083,dep*1.112,.006,.006,.003,0xe6ae5a,4,6,3);
  if(hi&&young)b.strand([[s*.052,h+.02,.096],[s*.047,h-.066,.126],[s*.05,h-.116,.119]],.004,0xe7c994,1);
 }
 // A high turned collar frames the neck.
 for(let s of [-1,1]){
  const edge=young?.086:girl?.05:.055;
  const c=[V(s*.039,h-.023,.109),V(s*.058,h+edge*.68,.082),V(s*.092,h+edge,.011),V(s*.089,h+edge+.004,-.033),V(s*.04,h+edge,-.103),V(0,h+edge,-.109)];
  b.strand(c,[.008,.026,.033,.037,.029,.028],rgbMix(q,d.trim,.4),1,7,.66);
  b.strand(c.map((v,i)=>v.clone().add(V(i===0?0:-s*.006,i===0?0:.016,.009))),.0024,girl?0xf1aa44:d.coat,1,4)
 }
 if(young)b.ball(0,h+.011,-.076,.17,.109,.115,d.trim,1,14,6);
 b.form([[-.046,w*.62,.053,0,-dep-.064,.68],[-.022,w*.963,.087,0,-dep-.064,.9],[.031,w,.091,0,-dep-.067],[h*.722,w,.102,0,-dep-.063],[h*.944,w*.9,.091,0,-dep-.06],[h+ .01,w*.716,.071,0,-dep-.058],[h+.026,.011,.011,0,-dep-.06]],d.pack,3,hi?16:10,.47);
 const back=-dep-.169;
 b.form([[.003,.684*w,.025,0,back,.67],[.016,.813*w,.033,0,back],[.158,.845*w,.04,0,back],[.172,.71*w,.026,0,back]],d.pack,3,10,.38);
 b.box(0,.155,back-.04,w*1.64,.055,.021,rgbMix(d.pack,0xffffff,.066),0,.93,3);
 b.box(0,h*.77,back+.001,w*1.91,h*.345,.028,d.packDark,0,1,3);
 b.box(0,h*.788,back-.006,w*1.97,h*.342,.031,d.pack,0,1,3);
 for(let s of [-1,1]){
  const x=s*w*.59;
  b.form([[.021,.019,.038,x*1.65,-dep-.06,.5],[.033,.033,.061,x*1.65,-dep-.06,.79],[.157,.035,.065,x*1.65,-dep-.06],[.168,.032,.061,x*1.65,-dep-.06,.71],[.188,.034,.064,x*1.65,-dep-.06],[.199,.002,.01,x*1.65,-dep-.06]],d.pack,3,8,.52);
  b.strand([[x,.081,back-.047],[x,.173,back-.059],[x,h*.59,back-.028],[x,h*.94,back-.015],[x,h+.012,back+.041]],.012,d.packDark,3,5,.28);
  b.box(x,.126,back-.065,.033,.035,.008,0xe3aa59,0,1,4);b.box(x,.127,back-.071,.021,.019,.006,0x503425,0,1,3);
  b.ball(x,.099,back-.062,.005,.005,.004,0xe7b55c,4,5,3)
 }
 b.strand([[-.045,h,-.154],[-.042,h+.04,-.153],[0,h+.048,-.146],[.039,h+.04,-.153],[.043,h,-.154]],.008,d.packDark,3,5);
 b.add(root);return w
}
function heroArm(j,d,body,s,w,hi){
 const girl=j===0,h=d.shoulder,a=d.arm,f=d.fore,t=girl?.044:.054;
 const upper=bone('shoulder',body,s*(w+.004),h-.033,0),lower=bone('elbow',upper,0,-a,.001),palm=bone('palm',lower,0,-f,0);
 let b=new Stitch(hi),l=girl?a*.696:a;
 const cloth=girl?d.mid:d.coat;
 if(girl)b.form([[-a-.013,.033,.033],[-a*.74,.038,.038],[-a*.41,.041,.041]],d.skin,0,9);
 b.form([[-l-.023,t*.6,t*.65],[-l-.009,t,t*1.06,0,0,.84],[-l+.011,t*1.03,t*1.09],[-l+.019,t*.91,t],[-l*.58,t*.98,t*1.03,0,0,.92],[-l*.18,t*1.091,t*1.16],[.016,t*1.06,t*1.099],[.044,t*.75,t*.80],[.061,.002,.002]],(u,v,p,i)=>i===2?rgbMix(cloth,0xffffff,.17):cloth,1,hi?12:9,.89);
 if(!girl&&hi){
  b.box(s*t,-.101,0,.018,.103,.077,d.trim);b.box(s*(t+.008),-.066,.002,.018,.026,.085,d.coat);
  b.ball(s*(t+.019),-.073,.009,.004,.005,.005,0xd3964e,4,6,4)
 }
 b.add(upper);b=new Stitch(hi);
 b.form([[-f-.009,.022,.026],[-f+.074,.031,.035],[-f*.31,.039,.04],[-.011,.036,.036],[.019,.029,.027]],d.skin,0,hi?11:8);
 if(!girl){
  let e=j===1?f*.734:f*.61;
  b.form([[-e-.005,.041,.045,0,0,.79],[-e+.029,.051,.053],[-e+.037,.045,.048],[-e+.067,.058,.055],[-.027,.05,.056],[.022,.051,.053]],(u,v,p,i)=>i<=1?d.trim:d.coat,1,hi?11:8)
 }
 if(s===1){
  let wY=-f+.036;b.form([[wY-.018,.033,.034],[wY+.018,.033,.034]],0x553021,3,9);
  b.ball(.032,wY,.008,.009,.031,.031,0xe2a141,4,9,5);
  b.ball(.039,wY,.009,.008,.024,.024,0x114c56,3,10,4);
  b.ball(.044,wY,.009,.007,.018,.018,0x21969e,8,8,4)
 }
 b.add(lower);b=new Stitch(hi);
 b.ball(0,-.033,0,.024,.047,.034,d.skin,0,10,6);
 b.ball(-s*.018,-.029,.022,.014,.024,.014,0xe5a078,0,7,4);
 if(hi)for(let i=0;i<4;i++){
  let z=(i-1.5)*.014;
  b.strand([[.001,-.049,z],[-s*.004,-.068,z],[-s*.014,-.077+.002*i,z],[-s*.026,-.073+.002*i,z]],[.009,.008,.008,.006],d.skin,0,5)
 }
 b.add(palm);return {upper,lower,palm}
}
function heroLeg(j,d,root,s,hi){
 const girl=j===0,l=(d.hip-.087)*.511,t=[.069,.076,.081][j],upper=bone('hip',root,s*t*.899,0,0),lower=bone('knee',upper,0,-l,0),foot=bone('boot',lower,0,-(d.hip-l-.087),0);
 let b=new Stitch(hi),len=d.hip-l-.087,e=girl?l*.753:l;
 const fold=(p,u,v,i)=>{p.z+=.005*sin(21*u+27*v);if(i<5)p.y+=.011*cos(12*v+u*14);return p};
 if(girl)b.form([[-l-.026,.044,.047],[-l+.045,.052,.053],[-l*.54,.056,.058]],d.skin,0,9);
 b.form([[-e-.032,t*.749,t*.846,0,0,.78],[-e-.019,t*.916,t*.988],[-e+.022,t*.912,t*.969],[-e+.029,t*.868,t*.929],[-e+.062,t*.914,t*.946,0,0,.88],[-e*.391,t*1.04,t*1.11],[-.009,t*1.05,t*1.195],[.055,t,t*1.02],[.071,.038,.043]],(u,v,p,i)=>girl&&i<3?d.hem:d.pants,1,hi?12:8,.78,fold);
 if(j<2){
  b.box(s*t,-e*.481,0,.021,.104,.112,d.pants,0,.95);
  b.box(s*(t+.011),-e*.48+.043,.004,.018,.032,.115,rgbMix(d.pants,0xffffff,.078),0,.89)
 }
 b.add(upper);b=new Stitch(hi);
 if(girl){
  b.form([[-len,.033,.04],[-len*.68,.039,.043],[-.087,.048,.055],[-.022,.043,.046],[.018,.042,.045]],d.skin,0,9);
  b.form([[-len+.04,.042,.045],[-len+.054,.044,.046],[-len+.067,.041,.047,0,0,.81],[-len+.075,.047,.05],[-len+.112,.046,.049]],0xffe4bd,1,10)
 }else{
  b.form([[-len,.048,.049],[-len+.03,.049,.05],[-len+.052,t*.83,t*.81],[-len+.1,t*.86,t*.869],[-len+.112,t*.74,t*.778,0,0,.88],[-len+.156,t*.92,t*.926],[-.099,t*.851,t*.9],[-.03,t*.8,t*.85],[.025,t*.78,t*.84]],(u,v,p,i)=>i<4?d.hem:d.pants,1,hi?12:8,.827,fold);
 }
 b.add(lower);b=new Stitch(hi);
 const r=girl?.053:.058,z=girl?.089:.104,f=j===1?.043:.081;
 b.form([[-.086,r*.93,z,.001,z*.43,.64],[-.081,r,z,.001,z*.43],[-.061,r*1.01,z*1.013,.001,z*.43],[-.055,r*.927,z*.96,.001,z*.43],[-.04,r,z*.958,.001,z*.413],[-.018,r*.95,z*.933,0,z*.396],[.012,r*.91,z*.67,0,.011],[f,r*.875,r*.91,0,0],[f+.011,r*.769,r*.82]],(u,v,p,i)=>i<=2?d.sole:i===3?0x6b4737:i===7?rgbMix(d.boot,0x31201d,.4):d.boot,3,hi?13:9,.592);
 if(hi){
  for(let i=0;i<3;i++)b.strand([[-.026,-.005+i*.014,.104-i*.021],[0,.001+i*.014,.108-i*.022],[.026,-.005+i*.014,.104-i*.021]],.004,girl?0x60412d:0xffedd0,1,4);
  b.strand([[r*s,-.041,.01],[r*s,-.008,.04],[r*s,-.029,.072]],.006,girl?0x8b542b:0xe2c898,1,4)
 }
 b.add(foot);return {upper,lower,foot}
}
function fieldKit(j,palm){
 const b=new Stitch(true),m=bone('instrument',palm,0,-.042,.003);
 if(j===0){
  for(let [z,w,r,c] of [[-.114,.048,.021,0xdd9d41],[-.069,.087,.027,0x58342a],[.012,.077,.03,0xc4883f],[.089,.079,.034,0x644029],[.162,.017,.04,0xebb352]]){
   b.rod(V(0,0,z),V(0,0,z+w),r,c,r,12,c===0x644029?3:4);
   b.arc(0,0,z,r,r,.004,0xd99942,4,13)
  }
  b.ball(0,0,.177,.035,.035,.006,0x1d687b,5,12,6)
 }else{
  const c=j===1?0xe99e23:0x6c3924,s=j===1?.91:1;
  b.box(0,0,0,.151,.207,.039,0xffe4b5,0,1,1);
  for(let z of [-.023,.023])b.box(.003,.001,z,.163,.214,.008,c,0,1,3);
  b.box(-.078,.001,0,.011,.218,.056,rgbMix(c,0x211527,.36),0,1,3);
  b.box(.043,-.113,.012,.012,.063,.002,0xb62725);
  m.scale.setScalar(s);m.position.set(.028,-.108,-.015);
  if(j===1){
   for(let j=0;j<6;j++)b.strand([[-.087,j*.03-.083,-.028],[-.087,j*.03-.083,.028]],.004,0x59351b,3,4);
   b.box(.002,.028,.03,.092,.033,.004,0xf7daa0)
  }else for(let z of [-.029,.029])for(let e of [-1,1]){
   b.box(0,e*.09,z,.124,.0015,.002,0xb77636);b.box(.062*e,0,z,.0015,.182,.002,0xb77636)
  }
 }
 b.add(m);m.visible=false;return m
}
function character(j,hi=true){
 const d=palettes[j],base=new T.Group(),hips=bone('pelvis',base,0,d.hip,0),chest=bone('chest',hips),h=d.shoulder;
 const neck=bone('head',chest,0,d.height-d.hip-d.hy-.021,.008);
 const eyes=heroHead(j,d,neck,hi),w=heroBody(j,d,chest,hi),limbs=[];
 for(let sign of [-1,1])limbs.push({sign,a:heroArm(j,d,chest,sign,w,hi),l:heroLeg(j,d,hips,sign,hi)});
 const item=fieldKit(j,limbs[0].a.palm);

 const legLength = d.hip - .087;
 let elapsed=j*.8, phase=0, blend=0;
 function update(dt,speed) {
   elapsed+=dt;
   blend=damp(blend,clamp(speed*2),12,dt);
   const stride=legLength*(1.55+.45*smooth(1.2,3.3,speed));
   phase=(phase+dt*speed/stride)%1;
   const reach=stride*.25*blend;
   const height=sqrt(legLength*legLength-reach*reach)-.018*legLength*blend;
   hips.position.y=height+.087;
   chest.rotation.y=sin(phase*TAU)*.12*blend;
   neck.rotation.y=.08*sin(elapsed*.89)*(1-blend)-chest.rotation.y*.45;
   neck.rotation.z=.023*sin(elapsed*1.34)*(1-blend);
   const blink=abs((elapsed%4.04)-1.1);
   eyes.scale.y=.08+.92*smooth(.015,.10,blink);
   for(const {sign,a,l} of limbs) {
     const step=(phase+(sign>0?.5:0))%1, swing=max(0,2*step-1);
     const forward=step<.5?.25-step:-.25-.5*swing+swing*swing*(3-2*swing);
     const z=forward*stride*blend, down=height-sin(PI*swing)**2*legLength*.20*blend;
     const upper=-l.lower.position.y,lower=-l.foot.position.y;
     const distance=clamp(hypot(down,z),abs(upper-lower)+.00001,upper+lower);
     const hipBend=acos(clamp((upper*upper+distance*distance-lower*lower)/(2*upper*distance),-1,1));
     l.upper.rotation.x=-atan2(z,down)-hipBend;
     l.lower.rotation.x=PI-acos(clamp((upper*upper+lower*lower-distance*distance)/(2*upper*lower),-1,1));
     l.foot.rotation.x=-l.upper.rotation.x-l.lower.rotation.x;
     a.upper.rotation.z=sign*(.1+.026*sin(elapsed*1.9)*(1-blend));
     a.upper.rotation.x=.04+cos(step*TAU)*.45*blend;
     a.lower.rotation.x=-.22-.30*blend;
   }
 }
 const ids=['choeon','hyu','onwoo'];
 base.name=ids[j];base.userData.design='nile-1213';
 update(0,0);
 return {group:base,update,parts:{head:neck,eyes,limbs,item}};
}
window.BO3D.models.goshenKid=(id,high=false)=>character(['choeon','hyu','onwoo'].indexOf(id),high);
})();
