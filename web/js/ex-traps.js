/* Nile course. Models face +Z. Moving parts share geometry across pooled clones. */
(() => {
 'use strict';
 window.BOExpTraps=function({T,shadow,reduce}){
  const prototypes={},own=[],{sin,cos,PI}=Math,tau=PI*2;
  const stone=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const gold=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  const form={
   wood:new T.BoxGeometry(),pebble:new T.DodecahedronGeometry(.5),
   orb:new T.SphereGeometry(.5,8,6),round:new T.SphereGeometry(.5,11,7),disc:new T.CylinderGeometry(.5,.5,1,14),
   tip:new T.ConeGeometry(.5,1,6)
  };
  const seed=i=>.5+.5*sin(i*37.28+2.6);
  const group=(parent,x=0,y=0,z=0)=>{
   const g=new T.Group();if(parent)parent.add(g);g.position.set(x,y,z);return g;
  };
  const col=new T.Color(),v=new T.Vector3(),mat=new T.Matrix4(),rot=new T.Quaternion(),
   euler=new T.Euler(),origin=new T.Vector3(),scale=new T.Vector3();
  let xyz=[],rgb=[];
  // Bake the coloured facets of each independently moving part into a single mesh.
  function point(x,y,z){xyz.push(x,y,z);rgb.push(col.r,col.g,col.b)}
  function tri(c,a,b,d){col.set(c);point(...a);point(...b);point(...d)}
  function quad(c,a,b,d,e){tri(c,a,b,d);tri(c,d,e,a)}
  function part(key,c,x,y,z,w,h,l,rx=0,ry=0,rz=0){
   const g=typeof key==='string'?form[key]:key;
   const p=g.getAttribute('position'),ix=g.index;
   mat.compose(origin.set(x,y,z),rot.setFromEuler(euler.set(rx,ry,rz)),scale.set(w,h,l));
   col.set(c);
   for(let i=0,n=ix?ix.count:p.count;i<n;i++){
    v.fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(mat);
    point(v.x,v.y,v.z);
   }
  }
  function tube(c,r,pts,n=10,sides=7){
   const curve=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));
   const g=new T.TubeGeometry(curve,n,r,sides,false);
   part(g,c,0,0,0,1,1,1);g.dispose();
  }
  function finish(parent,bright=false,cast=false){
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   geom.computeVertexNormals();geom.computeBoundingSphere();own.push(geom);
   const m=new T.Mesh(geom,bright?gold:stone);
   m.castShadow=cast;m.receiveShadow=!bright;
   parent.add(m);xyz=[];rgb=[];return m;
  }
  const coral=0xec3b1c,cream=0xfff0ab,amber=0xffb72d,ink=0x422333;
  const ranged=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  function rim(rx,rz,courses,n=24){
   const path=(i,[r,y])=>{
    const j=i%n,a=tau*j/n,k=r*(.954+.041*seed(j));
    return [rx*k*cos(a),y,rz*k*sin(a)];
   };
   for(let j=1;j<courses.length;j++)for(let i=0;i<n;i++){
    const a=courses[j-1],b=courses[j];
    quad(b[2][i%b[2].length],path(i,a),path(i+1,a),path(i+1,b),path(i,b));
   }
  }
  function brokenRope(){
   for(const a of [-1,1]){
    const x=.98*a,z=-.64;
    part('wood',0x743527,x,.48,z,.119,.89,.117);
    for(let i=0;i<4;i++)part('wood',i%2?cream:coral,x,.52+i*.14,z,.139,.138,.139);
    part('pebble',amber,x,1.06,z,.223,.22,.21);
    tube(0xf3b757,.028,[[x,.56,z],[a*.69,.47,-.5],[a*.46,.3,-.33],[a*.41,.19,-.24]],6,5);
    part('pebble',0x8f3d26,a*.42,.205,-.24,.14,.13,.11);
   }
  }
  {
   const g=prototypes.pit=group(),flags=group(g,0,.75,-.64);
   for(const a of [-1,1]){
    const x=.98*a,z=-.64;
    const l=x-a*.59;
    tri(coral,[x,.94,z],[x,.56,z],[l,.73,z+.13]);
    tri(cream,[x-a*.13,.83,z+.041],[x-a*.13,.65,z+.041],[x-a*.39,.737,z+.095]);
   }
   finish(flags,true).position.set(0,-.75,.64);
   rim(1.215,1.42,[[0,.06],[.45,.07,[0x28192c,0x291a2b]],[.73,.083,[0x432330,0x48232b,0x37202d]],
    [.845,.23,[0x783520,0x964126,0x65312a]],[.936,.205,[0xffaf4a,0xffce6d,0xcb6b2f]],[1,.048,[0xaa522d,0xb26635,0x93402b]]]);
   brokenRope();
   for(let j=0;j<3;j++){
    const side=j%2?1:-1,z=(j-1)*.55;
    part('wood',0x71371d,side*.77,.248,z,.78,.115,.368,.015,-.096*side,.04);
    part('wood',0xd58439,side*.77,.313,z,.78,.035,.36,0,-.096*side,.04);
    for(let k=0;k<3;k++){
     const zz=z-.13+.119*k;
     tri(k===1?0xffd582:0xe5a14e,[side*.53,.341,zz],[side*.53,.341,zz+.119],[side*(.177+seed(k+j)*.16),.261,zz+.02]);
    }
    part('disc',ink,side*.96,.347,z,.072,.026,.072);
    part('disc',0x75321f,side*1.046,.155,z,.18,.218,.177);
    part('wood',0x864120,side*.92,.34,z+.078,.351,.021,.016,0,-.096*side,.025);
    part('wood',0xffb55c,side*.778,.341,z-.119,.349,.021,.015,0,-.096*side,.052);
   }
   for(let i=0;i<7;i++){
    const a=.8+i*.237;
    part('pebble',i%2?coral:cream,cos(a)*1.07,.22,sin(a)*1.245,.318,.15,.216,0,-a,.065);
   }
   finish(g,false,true);
  }
  {
   const g=prototypes.sand=group(),spin=group(g);
   rim(1.22,1.31,[[0,.054],[.36,.071,[0x652317,0x7c3216]],[.84,.113,[0xcd5711,0xdb6415]],
    [.92,.19,[0xffb51f,0xffd54c]],[1,.046,[0xa04a18,0xea7923]]]);
   // A tilted frame being drawn into the quicksand, instead of a second set of pit flags.
   for(const side of [-1,1]){
    const x=.851*side;
    part('wood',0x8e3918,x,.561,-.48,.135,.945,.129,0,0,-side*.224);
    for(let j=0;j<4;j++)
     part('wood',j%2?cream:coral,x+side*(j-1)*.032,.51+j*.14,-.48,.16,.143,.16,0,0,-side*.224);
    const a=.969*side;
    part('wood',0x8a3812,a,1.042,-.425,.353,.353,.079,0,0,PI/4);
    part('wood',amber,a,1.042,-.365,.292,.292,.042,0,0,PI/4);
    part('wood',0x812f10,a,1.088,-.33,.054,.139,.034);
    part('wood',0x812f10,a,.956,-.33,.056,.051,.032);
   }
   for(let i=0;i<14;i++){
    const a=i*tau/14;
    part('pebble',i%3?0xf78c17:0xffdf54,cos(a)*1.04,.174,sin(a)*1.13,.17,.16+.12*seed(i),.195);
   }
   finish(g);
   for(let j=0;j<3;j++){
    const pt=(i,dr,dy)=>{
     const f=i/36,a=j*tau/3+f*5.56,r=.093+f*.827+dr*sin(PI*f);
     return [r*cos(a),.116+f*.121+dy*sin(PI*f),r*sin(a)];
    };
    for(let i=0;i<36;i++)for(const [a,b,c] of [[-.118,0,0xffad09],[0,.05,0xffef77],[.05,.16,0xf4890f]])
     quad(c,pt(i,a,a===0?.13:.02),pt(i+1,a,a===0?.13:.02),pt(i+1,b,b===0?.13:.02),pt(i,b,b===0?.13:.02));
   }
   for(let j=0;j<15;j++){
    const a=j*2.36,r=.34+.53*seed(j);
    part('pebble',j%2?cream:amber,r*cos(a),.29+.37*seed(j+5),r*sin(a),.095,.088,.1);
   }
   finish(spin,true);
  }
  {
   const g=prototypes.cobra=group(),neck=group(g,0,.34,-.1),tongue=group(neck,0,1.148,.682);
   const midnight=0x15374a,blue=0x08616c,jade=0x12958a,lemon=0xffdb5c;
   shadow(g,0,0,2.22,2.17);
   // Broad, overlapping coils and a short upward-curled tail.
   for(let j=0;j<2;j++){
    const path=f=>[(.794-j*.235)*cos(f),.27+.23*j+.03*sin(f*2),(.872-j*.21)*sin(f)];
    const radius=.198-j*.019;
    tube(j?blue:midnight,radius,ranged(29,i=>path(i*tau/28)),36,9);
    for(let k=0;k<8;k++){
     const angle=(k+.5*j)*PI/4;
     tube(k%2?jade:amber,radius+.009,[path(angle-.073),path(angle),path(angle+.073)],2,9);
    }
   }
   tube(blue,.127,[[.26,.21,-.68],[.68,.22,-.79],[1.02,.29,-.62],[1.058,.46,-.45]],7,7);
   part('tip',lemon,1.05,.56,-.41,.235,.27,.24,.34);
   finish(g,false,true);
   // Hood, with paired gold eye marks and a warm articulated belly.
   part('round',midnight,0,.816,.025,1.57,1.445,.79);
   for(const a of [-1,1]){
    part('round',blue,a*.452,.885,.075,.725,1.08,.581,.07,.08*a,-a*.39);
    part('orb',amber,a*.553,.994,.284,.42,.716,.21,.063,.31*a,-a*.48);
    part('orb',midnight,a*.558,1.012,.341,.305,.573,.195,.063,.31*a,-a*.48);
    part('orb',jade,a*.548,1.017,.412,.168,.293,.073,.063,.31*a,-a*.48);
    part('orb',lemon,a*.526,.69,.343,.119,.116,.071);
   }
   tube(blue,.275,[[0,-.07,.197],[0,.29,.144],[0,.86,.19],[0,1.32,.305]],9,9);
   for(let j=0;j<7;j++){
    const w=.43+.161*sin(j*.51);
    part('orb',j%2?0xe79532:0xffbc41,0,.105+j*.158,.311+.019*j,w,.248,.255);
    part('orb',0xffdc70,0,.157+j*.158,.368+.019*j,w*.89,.147,.166);
   }
   // Big friendly eyes, soft snout, two nostrils. The fork is a separate moving part.
   part('round',blue,0,1.434,.365,1.12,.78,.983);
   part('round',jade,0,1.61,.407,1.016,.488,.78);
   part('orb',lemon,0,1.17,.61,.777,.327,.749);
   part('orb',midnight,0,1.257,.688,.858,.231,.686);
   part('round',0x29ba94,0,1.34,.642,.931,.352,.773);
   for(const a of [-1,1]){
    part('orb',midnight,a*.132,1.374,1.007,.069,.082,.049,0,0,-a*.33);
    part('round',midnight,a*.313,1.557,.711,.406,.441,.243);
    part('round',0xffd342,a*.313,1.564,.752,.36,.37,.214);
    part('round',0x142337,a*.294,1.558,.819,.212,.258,.148);
    part('round',0xffffff,a*.284-.038,1.617,.87,.093,.099,.073);
   }
   part('wood',amber,0,1.753,.666,.17,.17,.054,-.42,0,.785);
   finish(neck,false,true);
   tube(0xfb4a42,.039,[[0,.045,.255],[0,0,.435],[0,.031,.568]],4,6);
   for(const a of [-1,1])tube(0xff6651,.026,[[0,.031,.55],[a*.057,.044,.621],[a*.11,.04,.7]],3,5);
   finish(tongue,true);
  }
  // The same folded leaf shape is used on a palm crown and in the dust devil.
  function leaf(a,b,d,w,c0,c1){
   const dx=d[0]-a[0],dz=d[2]-a[2],f=w/(Math.hypot(dx,dz)||1);
   const l=[b[0]-dz*f,b[1]-.071,b[2]+dx*f],r=[b[0]+dz*f,b[1]-.071,b[2]-dx*f];
   tri(c0,a,l,b);tri(c0,l,d,b);tri(c1,a,b,r);tri(c1,b,d,r);
  }
  {
   const g=prototypes.logs=group(),crown=group(g,0,.60,-.51);
   for(let j=0;j<8;j++){
    const a=j*.765,dx=cos(a),dz=sin(a);
    const start=[-.717,.57,-.512],end=[-.563+.621*dx,.176+.22*seed(j),-.48+.922*dz];
    const mid=[-.67+.397*dx,.865+.477*seed(j+1),-.565+.476*dz];
    leaf(start,mid,end,.162,j%2?0x288045:0x217247,j%2?0x97bd21:0x63a62c);
   }
   // Strands along the outer leaves and the splintered end.
   for(let j=0;j<4;j++){
    const x=-.706+j*.105,z=-.54+j*.187;
    const root=[x,.881,z],tip=[x+.26,.396+seed(j)*.143,z+.55],ridge=[x+.103,1.224+seed(j)*.31,z+.211];
    leaf(root,ridge,tip,.093,0x347043,0x80af26);
    for(let k=0;k<3;k++){
     const f=.17*k,y=ridge[1]*(1-f)+f*tip[1],u=ridge[0]*(1-f)+f*tip[0],v=ridge[2]*(1-f)+f*tip[2];
     tri(k%2?0x2a7044:0xa3c137,[u,y,v],[u-.163,y-.175,v+.223],[u+.047,y-.174,v+.094]);
    }
   }
   finish(crown,false,true).position.set(0,-.57,.51);
   shadow(g,0,.08,2.39,2.12);
   // A tapering fallen trunk. Cut end faces the player, with three visible growth rings.
   const theta=.62;
   const trunk=(key,c,f,r,h)=>part(key,c,.827*f,.531-.036*f,.59*f,r,h,r,0,-theta,-1.615);
   for(let j=0;j<10;j++){
    const f=-.9+j*.199;
    trunk('disc',j%3===0?0x873916:0xaf5420,f,.761+.111*f,.223);
    trunk('disc',j%2?0xe68c36:0xd57d35,f+.071,.85+.132*f,.072);
   }
   for(const [j,c] of [0x60290f,0xffc564,0xc76a25,0xffdf83,0xde8333,0xffbc55].entries())
    trunk('disc',c,.973+j*.012,.879-j*.136,.042);
   for(const f of [-.418,.27]){
    trunk('disc',coral,f,1,.257);
    trunk('disc',cream,f,1.039,.078);
   }
   for(let j=0;j<4;j++){
    part('pebble',j%2?0xb45721:0xee8b27,-.619+j*.097,.816+.097*(j%2),-.212+j*.058,.284,.316,.224);
    part('wood',j%2?0xedad4c:0xba6623,-.73+j*.281,.121,.48+.57*seed(j),.095,.083,.44,0,j*.736,.05);
   }
   tube(0x672c14,.017,[[.672,.624,.876],[.744,.594,.785],[.786,.56,.754],[.817,.563,.68]],5,4);
   part('wood',0x6d2c1d,.081,1.119,.072,.141,.451,.152,0,.16,.212);
   part('wood',0x9a461c,.164,1.197,.081,.113,.316,.142,0,.16,-.588);
   part('wood',0xf2b553,.257,1.342,.081,.11,.069,.142,0,.16,-.588);
   part('wood',0xf39e4e,.03,1.345,.079,.139,.054,.155,0,.14,.198);
   finish(g,false,true).position.y=.03;
  }
  {
   const g=prototypes.wind=group(),outer=group(g),inner=group(g);
   shadow(g,0,0,1.64,1.95);
   // Open spiralling ribbons keep the silhouette legible without alpha sorting.
   for(let j=0;j<4;j++){
    const side=j%2,outerBand=j<2;
    const path=(n,sideOffset,yOffset)=>{
     const f=n/40,a=side*PI+f*(outerBand?8.48:12.34),s=sin(PI*f);
     const r=.123+(.75*f+.084*s)*(outerBand?1:.656)+sideOffset*s;
     return [cos(a)*r+sin(f*6)*.12, .059+2.945*f+yOffset*s, sin(a)*r];
    };
    for(let i=0;i<40;i++){
     quad(outerBand?0xff9519:0xdc4513,path(i,0,-.224),path(i+1,0,-.224),path(i+1,.106,.096),path(i,.106,.096));
     quad(outerBand?0xffec94:0xffae2c,path(i,.106,.096),path(i+1,.106,.096),path(i+1,.067,.149),path(i,.067,.149));
    }
    if(side){
     for(let k=0;k<20;k++){
      const a=k*2.174,f=k*.05,r=.38+.591*f+.107*seed(k+6),w=.061+.102*seed(k);
      part('pebble',k%3?0xffd752:0xb85222,r*cos(a),.179+f*2.69,r*sin(a),w,.72*w,w*.91,0,k*.26,.35);
     }
     if(outerBand){
      leaf([.817,1.78,-.18],[.908,1.94,.051],[.993,1.97,.54],.103,0x92ae26,0x5c9228);
      leaf([-.496,1.031,.526],[-.756,1.15,.163],[-.726,1.25,-.051],.089,0xacc329,0x548928);
     }
     finish(outerBand?outer:inner,outerBand);
    }
   }
   for(let i=0;i<9;i++){
    const a=i*2.37;
    part('pebble',i%2?0xf7ae39:0xffde78,.35*cos(a),.158,.34*sin(a),.39,.141+seed(i)*.114,.48);
   }
   outer.scale.x=outer.scale.z=inner.scale.x=inner.scale.z=.915;
   finish(g);
  }
  for(const primitive of Object.values(form))primitive.dispose();
  // Only transforms change per frame. Never change the root transform owned by the lane manager.
  function animate(g,type,t,ahead,phase){
   if(reduce)return;
   const close=Math.max(0,Math.min(1,(22-ahead)/16));
   const a=g.children[0],b=g.children[1];
   if(type==='pit'){
    a.rotation.x=.255*sin(t*5.44)+.092*sin(t*9.6);
   }else if(type==='logs'){
    a.rotation.x=.086*sin(t*3.17)+.021*sin(6.73*t);
   }else if(type==='cobra'){
    const tongue=a.children[0],sway=sin(t*3.15),flick=Math.max(0,sin(t*8.2));
    a.rotation.z=.081*sway;a.rotation.y=.133*sin(t*2.29);
    a.rotation.x=.119*close-.062*sin(t*3.7);
    a.scale.y=.903+.147*close+.037*cos(t*4.36);
    tongue.visible=flick>.12;
    tongue.scale.z=.47+.53*flick;
    tongue.rotation.x=-.113*sin(21*t);
   }else if(type==='sand'){
    a.rotation.y=-t*2.52;
    a.scale.y=1+.095*sin(5*t);
   }else if(type==='wind'){
    a.rotation.y=-t*4.06;
    b.rotation.y=-t*5.55+PI*.45;
    a.scale.y=.994+.051*sin(t*3.1);
    b.scale.y=.91+.067*cos(t*3.1);
   }
  }
  function destroy(){
   for(const geo of own)geo.dispose();
   own.length=0;stone.dispose();gold.dispose();
  }
  return {prototypes,animate,destroy};
 };
})();
