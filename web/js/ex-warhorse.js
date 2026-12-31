/* 병거 추격전. 차축이 원점이며 진행 방향은 -Z. 모델 한 대를 하나의 스킨으로 묶는다. */
(function(){
 'use strict';
 window.BOExpWarhorse=function({T,add,shadow,root,reduce,variant=0}){
  const {PI,sin,cos,hypot,atan2,acos,min,max}=Math,TAU=2*PI,full=variant===0;
  const base=add(root),bones=[],pos=[],rgb=[],faces=[],skin=[],weight=[];
  base.name='Chariot '+variant;
  const v=new T.Vector3(),axis=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3();
  const colour=new T.Color(),clamp=(x,a,b)=>max(a,min(b,x));
  const brass=0xe69329,gold=0xffc632,sun=0xffef9a,bronze=0x924214,iron=0x351f2a,wood=0x72311b,
    blue=0x06455a,jade=0x14aba6,linen=0xffedcb,leather=0x542817,ink=0x1c1222,
    silk=[0xc41619,0x09657a,0x522248][variant%3],band=full?blue:0xb53018;
  function joint(parent,x=0,y=0,z=0){
   const b=new T.Bone(); b.position.set(x,y,z); b.userData.slot=bones.length;
   b.userData.o=new T.Vector3(x,y,z);if(parent){parent.add(b);b.userData.o.add(parent.userData.o)}
   bones.push(b);return b;
  }
  const hub=joint(null),cart=joint(hub),driver=joint(cart,0,1.44,.04);
  const runners=[],wheels=[],arms=[],fans=[];
  function vertex(b,c,x,y,z,k=1,other=b,w=0){
   const o=b.userData.o;pos.push(o.x+x,o.y+y,o.z+z);
   colour.setHex(c); rgb.push(clamp(colour.r*k,0,1),clamp(colour.g*k,0,1),clamp(colour.b*k,0,1));
   skin.push(b.userData.slot,other.userData.slot,0,0);weight.push(1-w,w,0,0);
  }
  function strip(start,count){
   for(let j=0;j<count;j++){
    const a=start+j,b=start+(j+1)%count;
    faces.push(a,b,a+count,b,b+count,a+count);
   }
  }
  // Sections are defined in a joint's rest pose. A horseshoe, a muzzle and a 
  // hammered gold collar all use the same indexed contour builder.
  function form(b,c,dir,sections,sides=full?10:7){
   const N=full?sides:sides>=12?min(sides,12):min(sides,7);
   for(let i=0;i<sections.length;i++){
    const [a,x,y,r,h,t=1,colour=c]=sections[i],start=pos.length/3;
    for(let j=0;j<N;j++){
     const u=cos(j*TAU/N),w=sin(j*TAU/N);
     if(dir===0)vertex(b,colour,a,x+r*u,y+h*w,t*(.92+.085*u));
     else if(dir===1)vertex(b,colour,x+r*u,a,y-h*w,t);
     else vertex(b,colour,x+r*u,y+h*w,a,t*(.905+.16*w));
    }
    if(i)strip(start-N,N);
   }
  }
  function orb(b,c,x,y,z,w,h,l,n=full?7:5){
   const list=[],m=full?n>=9?6:4:3;
   for(let j=0;j<=m;j++){
    const f=PI*j/m,r=max(.008,sin(f));
    list.push([y-cos(f)*h,x,z,r*w,r*l,.94-.12*cos(f)]);
   }
   form(b,c,1,list,n);
  }
  function link(b,c,x,y,z,X,Y,Z,r,R=r,n=full?6:4,other=b){
   const f=pos.length/3;
   axis.set(X-x,Y-y,Z-z).normalize();
   if(Math.abs(axis.y)<.87)right.set(0,1,0);else right.set(1,0,0);
   right.cross(axis).normalize();up.crossVectors(axis,right);
   for(let e=0;e<2;e++)for(let j=0;j<n;j++){
    const a=j*TAU/n;
    v.copy(right).multiplyScalar(cos(a)).addScaledVector(up,sin(a)).multiplyScalar(e?R:r);
    vertex(b,c,(e?X:x)+v.x,(e?Y:y)+v.y,(e?Z:z)+v.z,.94+.06*cos(a),other,e);
   }
   strip(f,n);
   for(let j=1;j<n-1;j++)faces.push(f,f+j+1,f+j,f+n,f+n+j,f+n+j+1);
  }
  function panel(b,c,a,d,e,g,t=1){
   const i=pos.length/3;
   for(const p of [a,d,e,g])vertex(b,c,p[0],p[1],p[2],t);
   faces.push(i,i+1,i+2,i,i+2,i+3);
  }
  function gem(b,c,x,y,z,w,h,dir){
   const i=pos.length/3;
   for(const [u,v] of [[0,1],[1,0],[0,-1],[-1,0]])vertex(b,c,x+u*w,y+v*h,z,.93+v*.17);
   vertex(b,c,x,y,z+.061*dir,1.34);
   for(let j=0;j<4;j++)faces.push(i+j,i+(j+1)%4,i+4);
  }
  // A pinned selvedge and four flexible ribs form a tapered swallowtail.
  function banner(b,x,y,z,side,dy,width,len,c){
   const ribs=[],f=pos.length/3,cols=9,rows=full?10:5;
   for(let i=0;i<=rows;i++){
    const u=i/rows;
    if(i%2===0||i===rows)ribs.push(joint(b,x+u*width*side,y+dy*u,z+len*u));
    const rib=ribs[ribs.length-1];
    for(let j=0;j<cols;j++){
     const q=j/(cols-1)-.5,notch=i===rows?(.5-Math.abs(q))*.41:0;
     const pick=j===0||j===8||i===rows-1?gold:j===1||j===7?band:i===1?sun:c;
     vertex(b,pick,x+u*width*side+sin(u*7+q)*.042,y+q*width*(1-.36*u)+dy*u,z+len*u-notch,.82+.18*cos(u*7+q),rib,1);
     if(i&&j){
      const a=f+i*cols+j;faces.push(a-cols-1,a-cols,a,a,a-1,a-cols-1);
     }
    }
   }
   fans.push({ribs,side,x,y,z,len,width,dy});
  }
  // Spoked wheels with a raised tire, double bronze felloe and long hub caps.
  for(const a of [-1,1]){
   const b=joint(hub,a*1.12,.822,0);
   wheels.push(b);
   form(b,iron,0,[[-.118,0,0,.702,.702],[-.104,0,0,.824,.824],[.108,0,0,.824,.824],[.118,0,0,.702,.702],[-.118,0,0,.702,.702]],full?26:12);
   for(const k of [1,-1]){
    const x=k*.12;
    form(b,gold,0,[[x,0,0,.696,.696],[1.05*x,0,0,.73,.73,1.1],[1.03*x,0,0,.78,.78,.94],[x,0,0,.799,.799,.59]],full?26:12);
   }
   for(let i=0;i<8;i++){
    const y=cos(i*PI/4),z=sin(i*PI/4);
    link(b,i%2?brass:gold,0,0,0,0,.72*y,.72*z,.064,.043);
    if(full)orb(b,sun,a*.13,.749*y,.749*z,.021,.035,.035,5);
   }
   link(b,0x9e3118,-.179,0,0,.179,0,0,.186,.186,10);
   link(b,gold,a*.162,0,0,a*.274,0,0,.156,.086,10);
   orb(b,jade,a*.271,0,0,.053,.087,.087);
  }
  link(cart,wood,-1.25,.822,0,1.25,.822,0,.112);
  form(cart,wood,1,[[.68,0,0,.05,.05,.45],[.69,0,0,.913,.746,.63],[.83,0,0,.962,.801,1,gold],[.86,0,0,.024,.024,1]],12);
  // Curved leather skirt, red and gold sunburst on the back and breast of the cart.
  const rim=(t,h)=>[.974*sin(t),.8+h,.817*cos(t)];
  for(let i=0;i<24;i++){
   const a=i*TAU/24,d=(i+1)*TAU/24;
   const high=f=>.76+.19*(1-cos(f));
   const A=high(a),D=high(d);
   panel(cart,i%2?silk:0x992a13,rim(a,0),rim(d,0),rim(d,D),rim(a,A),1-.08*(i%2));
   link(cart,gold,...rim(a,A),...rim(d,D),.045,.045,5);
   if(full){
    panel(cart,i%2?gold:band,...[rim(a,.045),rim(d,.045),rim(d,.171),rim(a,.171)].map(([x,y,z])=>[x*1.012,y,z*1.013]));
    link(cart,brass,...rim(a,0),...rim(a,A),.019,.023,4);
   }
  }
  for(const a of [-1,1]){
   for(const d of [-1,1]){
    const y=d===1?1.2:1.41;
    for(let k=0;k<6;k++){
     const x=a*(.142+.093*k),z=d*(.866-.205*x*x);
     link(cart,k%2?gold:jade,x,y-.035*k,z,x+.184*a,y+.18-.01*k,z-d*.081,.052,.015,5);
    }
    gem(cart,0xb52013,0,y,d*.951,.124,.155,d);
   }
   link(cart,gold,a*.855,1.22,.198,a*.96,3.34,.298,.045,.026);
   link(cart,sun,a*.96,3.336,.298,a*.966,3.552,.307,.081,.002);
   link(cart,band,a*.96,3.109,.27,a*.96,3.208,.289,.081);
   banner(cart,a*.96,3.042,.322,a,.15,.39,.78,silk);
   // Yoke and collars. The haft is anchored between the two horses.
   link(cart,wood,a*.532,1.014,-.331,a*.076,1.545,-2.728,.059,.05);
   link(cart,gold,0,1.545,-2.728,a*1.18,1.546,-2.727,.057);
   orb(cart,brass,a*1.179,1.546,-2.727,.092,.092,.098);
   link(cart,leather,a*.26,.871,-.087,a*.148,1.581,.073,.097,.153);
  }
  for(const d of [-1,1]){
   const y=d===1?1.2:1.41;
   link(cart,gold,0,y,.831*d,0,y,.899*d,.251,.225,12);
   link(cart,blue,0,y,.9*d,0,y,.931*d,.188,.166,12);
   gem(cart,sun,0,y,.94*d,.12,.153,d);
  }
  // Driver leans into the reins. Front and rear both carry an identifiable silhouette.
  const ochre=0xad5a32;
  form(driver,linen,1,[
   [-.12,0,.05,.28,.204],[.069,0,.011,.257,.231,1,gold],[.167,0,.001,.25,.228,1,blue],
   [.283,0,-.005,.27,.225],[.6,0,-.025,.366,.252],[.745,0,-.041,.405,.231],[.8,0,-.04,.136,.141]
  ],12);
  for(let k=0;k<6;k++)link(driver,[gold,blue,jade,silk,gold,band][k],0,.564+.046*k,-.02,0,.612+.046*k,-.021,.364-.032*k,.334-.032*k,12);
  link(driver,ochre,0,.721,-.041,0,.971,-.055,.142);
  const head=joint(driver,0,1.013,-.09);
  form(head,ochre,1,[[-.2,0,-.047,.104,.096],[-.117,0,-.035,.173,.159],[.06,0,-.01,.208,.21],[.19,0,.01,.182,.192],[.26,0,0,.09,.09]],12);
  link(head,ochre,0,.074,-.196,0,-.029,-.231,.018,.053);
  for(const a of [-1,1]){
   orb(head,ink,a*.082,.02,-.199,.038,.021,.013);
   link(head,ink,a*.048,.061,-.204,a*.151,.091,-.139,.018,.011);
   for(let k=0;k<3;k++)link(head,k===1?gold:blue,a*.18,.117,.105-.076*k,a*(.24+.026*k),-.243,.16-.078*k,.068,.055);
   for(let k=0;k<4;k++)link(head,k%2?blue:gold,a*(.025+.045*k),.117,.175,a*(.025+.05*k),-.221,.214,.034,.031);
   const top=joint(driver,.375*a,.673,-.056),hand=joint(top,.075*a,-.247,-.182);
   link(top,ochre,0,0,0,.075*a,-.247,-.182,.105,.082);
   orb(top,band,0,0,-.019,.132,.14,.155);
   link(top,gold,.021*a,-.063,-.061,.03*a,-.096,-.085,.124,.119);
   link(hand,ochre,0,0,0,-a*.083,.056,-.326,.092,.069);
   link(hand,gold,-a*.054,.039,-.216,-a*.07,.046,-.284,.082,.081);
   orb(hand,leather,-a*.089,.05,-.356,.083,.106,.099);
   arms.push(hand);
  }
  form(head,blue,1,[[.091,0,.013,.249,.249,1,gold],[.152,0,.017,.25,.248,1,gold],[.19,0,.019,.253,.255],[.351,0,.044,.189,.173],[.406,0,.055,.059,.063,1,gold]],14);
  gem(head,sun,0,.209,-.225,.057,.114,-1);
  for(let j=0;j<7;j++){
   const q=j/6;
   link(head,j%2?0xd51a18:silk,0,.389,.041,0,.684-.295*q*q,-.102+.667*q,.037,.058,5);
  }
  const hoofY=.099;
  for(const a of [-1,1]){
   const X=.614*a,Z=-2.23,body=joint(hub,X,1.46,Z),neck=joint(body,0,.156,-.53);
   const h=joint(neck,0,.958,-.572),tail=joint(body,0,.191,.845),locks=[],legs=[];
   const coat=variant===1?(a<0?0xb76029:0x79391b):a<0?0x532528:0x9b421c;
   const shade=variant===1?0x3c2122:a<0?0x231623:0x53201b;
   const sheen=a<0?0x793f35:0xb75924;
   // Chest, ribcage and croup, with a deeper brisket below the withers.
   form(body,coat,2,[
    [-.972,0,.052,.061,.119],[-.891,0,.032,.226,.279],[-.735,0,.003,.358,.442],
    [-.516,0,.008,.376,.517],[-.343,0,-.023,.354,.492],[-.138,0,-.047,.367,.453],
    [.125,0,-.011,.364,.43],[.308,0,.006,.336,.386],[.512,0,.062,.362,.41],
    [.695,0,.052,.389,.411],[.86,0,.045,.313,.326],[.955,0,.045,.192,.221],[.97,0,.062,.018,.041]
   ],14);
   for(const d of [-1,1]){
    orb(body,coat,d*.235,-.016,-.528,.176,.425,.317,9);
    orb(body,coat,d*.218,-.071,.577,.188,.428,.317,9);
   }
   // Collar with three bands of applied bronze and lapis.
   form(neck,coat,1,[
    [-.232,0,-.119,.312,.255,.76],[.009,0,-.101,.357,.421,.91],[.276,0,-.154,.321,.38],
    [.492,0,-.216,.273,.342],[.748,0,-.329,.215,.289],[.891,0,-.405,.196,.253],
    [1.06,0,-.498,.199,.223],[1.162,0,-.537,.162,.153]
   ],13);
   form(neck,silk,1,[
    [-.021,0,-.112,.362,.448,1,gold],[.046,0,-.118,.363,.455,1,gold],[.05,0,-.12,.36,.454,1,band],
    [.197,0,-.148,.349,.414,1,band],[.207,0,-.152,.351,.422,1,gold],[.249,0,-.156,.341,.417,1,gold]
   ],14);
   for(let j=-3;j<=3;j++){
    const q=j*.392;
    orb(neck,j%2?gold:jade,.353*sin(q),.127,-.13-.434*cos(q),.044,.058,.051,5);
   }
   link(neck,brass,0,-.017,-.529,0,-.017,-.608,.135,.128,10);
   gem(neck,sun,0,-.037,-.609,.081,.114,-1);
   for(let j=-2;j<=2;j++){
    const q=j*.455;
    link(neck,j%2===0?silk:brass,.332*sin(q),-.018,-.131-.421*cos(q),.364*sin(q),-.251-.066*cos(q),-.131-.427*cos(q),.015,.05,5);
   }
   // A high mane tapers backward, above each horse's rippling crest.
   for(let j=0;j<(full?12:6);j++){
    const f=j/(full?11:5),y=.294+.821*f,z=.196-.467*f;
    link(neck,j%3===0?iron:ink,0,y,z-.22,0,y+.079+.078*f,z+.229-.11*f,.137,.009,6);
    if(full)link(neck,shade,a*.042,y,z-.04,a*.112,y-.138+.13*f,z+.227,.057,.013,4);
   }
   form(h,coat,2,[
    [-.764,0,-.409,.083,.071],[-.676,0,-.382,.151,.159],[-.52,0,-.274,.133,.134],
    [-.354,0,-.135,.148,.169],[-.203,0,-.046,.183,.219],[-.082,0,-.044,.226,.25],
    [.063,0,-.051,.219,.251],[.195,0,-.024,.141,.175],[.234,0,.004,.042,.069]
   ],12);
   // Recessed nose, white blaze, browband, two cheek straps and polished bit.
   orb(h,shade,0,-.391,-.692,.161,.139,.124,9);
   link(h,ink,-.096,-.444,-.777,.096,-.444,-.777,.016,.016);
   for(const d of [-1,1]){
    form(h,coat,1,[[.108,.105*d,.051,.087,.117],[.256,.147*d,.097,.065,.088],[.417,.183*d,.129,.013,.012]],7);
    link(h,shade,.116*d,.203,-.026,.175*d,.385,.104,.041,.011,5);
    orb(h,ink,d*.104,-.357,-.778,.043,.041,.023);
    orb(h,sheen,d*.166,.044,-.224,.048,.062,.073);
    orb(h,ink,d*.181,.034,-.244,.05,.045,.055);
    orb(h,linen,d*.193,.057,-.285,.016,.017,.015,5);
    link(h,leather,d*.23,.116,.003,d*.152,-.299,-.601,.032,.027);
    link(h,gold,d*.232,.097,.026,d*.161,-.294,-.583,.013,.012,4);
    link(h,gold,d*.234,.143,-.006,d*.143,.126,-.237,.031,.024);
    orb(h,gold,d*.235,.109,-.041,.032,.065,.061);
    orb(h,sun,d*.166,-.364,-.593,.039,.069,.075);
   }
   for(const [y,z,c,r] of [[-.259,-.586,band,.038],[-.234,-.548,gold,.017],[-.295,-.612,gold,.013]]){
    link(h,c,-.16,y-.073,z+.045,0,y+.041,z-.036,r);
    link(h,c,.16,y-.073,z+.045,0,y+.041,z-.036,r);
   }
   const blaze=a<0?0xffe3c1:0xe7ae7c;
   panel(h,blaze,[-.109,.133,-.239],[.109,.133,-.239],[.032,-.143,-.546],[-.021,-.143,-.546]);
   link(h,gold,-.165,.139,-.212,.165,.139,-.212,.027);
   gem(h,jade,0,.144,-.245,.074,.119,-1);
   orb(h,gold,0,.235,-.087,.109,.112,.109,7);
   for(let j=-2;j<=2;j++){
    link(h,j===0?silk:j%2?band:gold,0,.281,-.082,j*.061,.725-.051*Math.abs(j),.098,.095,.017);
   }
   // Layered caparison edges, sewn diamonds and front girth.
   form(body,silk,2,[[-.406,0,.125,.389,.372],[-.157,0,.132,.412,.368],[.298,0,.135,.407,.347],[.425,0,.141,.394,.287]],12);
   for(const d of [-1,1]){
    const side=(y,z)=>[(.393-.112*y)*d,y,z];
    panel(body,silk,side(.273,-.403),side(.271,.391),side(-.251,.442),side(-.263,-.428));
    for(const y of [-.229,.087])link(body,gold,...side(y,-.419),...side(y,.434),.029);
    for(let k=-1;k<2;k++){
     const z=k*.23,x=.417*d;
     panel(body,k?jade:gold,[x,-.051,z-.109],[x,.043,z],[x,-.051,z+.109],[x,-.151,z]);
     link(body,brass,d*.419,-.219,z,d*.419,-.302,z,.018,.031,4);
    }
    link(body,leather,...side(.121,-.396),...side(-.298,-.396),.047);
   }
   // Each rein interpolates between the actual bit and the wrist, never the wheel.
   const wrist=arms[(a+1)/2],end=wrist.userData.o.clone().sub(h.userData.o);
   for(const d of [-1,1]){
    link(h,d===a?gold:leather,.151*d,-.358,-.601,end.x-.09*a+d*.03,end.y+.049,end.z-.347,.017,.017,4,wrist);
   }
   for(let j=-2;j<=2;j++){
    const b=joint(tail,j*.024,.01,0);locks.push(b);
    link(b,j===0?shade:ink,0,-.06,0,j*.046,-.222,.65,.095,.056,5);
    link(b,j===0?shade:ink,j*.046,-.222,.65,j*.069,-.489+j*.042,.97-Math.abs(j)*.058,.06,.011,5);
   }
   for(const d of [-1,1])for(const rear of [false,true]){
    const top=joint(body,d*.224,-.096,rear?.572:-.562);
    const knee=joint(top,0,-.709,0),hoof=joint(knee,0,-.728,0);
    const pastern=a!==d||rear?shade:linen;
    form(top,coat,1,[
     [-.769,0,0,.053,.05],[-.681,0,0,.089,.098],[-.51,0,rear?-.088:.039,.088,.103],
     [-.318,0,rear?-.096:.076,.129,.168],[-.108,0,0,.163,.206],[.132,0,0,.172,.221]
    ],full?8:6);
    form(knee,shade,1,[[-.754,0,0,.055,.07],[-.681,0,.019,.074,.082,1,pastern],[-.546,0,.022,.05,.052,1,pastern],[-.331,0,.011,.054,.059],[-.171,0,0,.069,.079],[.008,0,0,.091,.102],[.082,0,0,.032,.045]],full?7:5);
    link(knee,gold,0,-.405,.002,0,-.464,.009,.067,.071);
    if(full){
     link(knee,shade,d*.055,-.042,.015,d*.043,-.397,.049,.018,.013,4);
     link(knee,band,0,-.469,.009,0,-.514,.018,.061,.063);
    }
    form(hoof,ink,1,[[-.1,0,-.043,.104,.127],[-.035,0,-.037,.105,.125],[.071,0,.006,.061,.083]],full?8:5);
    legs.push({top,knee,hoof,phase:(rear?2.76:0)+(d===a?0:.985),rear});
   }
   runners.push({body,neck,h,tail,locks,legs,a});
   shadow(base,X,-2.22,1.04,2.12);
  }
  shadow(base,0,0,2.393,1.75);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4));
  geometry.setIndex(faces);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  // Include the longest foreleg reach and the raised standard in frustum tests.
  geometry.boundingSphere.radius+=1.03;
  const material=new T.MeshPhongMaterial({
   vertexColors:true,skinning:true,side:T.DoubleSide,shininess:32,specular:0x4d3821
  });
  const skinMesh=new T.SkinnedMesh(geometry,material);
  skinMesh.name='Matched pair and driver';skinMesh.add(hub);
  const skeleton=new T.Skeleton(bones);
  skinMesh.bind(skeleton);skinMesh.castShadow=full;skinMesh.receiveShadow=full;
  base.add(skinMesh);
  let gait=.638+variant*1.937,prev=NaN,lastDist=0;
  function update(t,speed,distance,urgency=0){
   const dt=Number.isFinite(prev)?clamp(t-prev,0,.12):0;
   prev=t;
   const pressure=clamp(urgency,0,1),pace=clamp(speed,3,26);
   if(!reduce){
    gait=(gait+dt*clamp(7.3+.382*pace+pressure*1.2,7.6,16.95))%TAU;
    lastDist=distance;
   }
   const w=gait;
   for(const wheel of wheels)wheel.rotation.x=-lastDist/.822;
   cart.position.y=.025*sin(2*w)+.013*cos(3*w);
   cart.rotation.z=.018*sin(w);driver.rotation.x=-.218-.135*pressure+.056*sin(w+.91);
   head.rotation.x=.163+.132*pressure-.039*cos(w);
   head.rotation.y=reduce?0:.109*sin(t*2.1+variant);
   arms[0].rotation.x=.206*sin(w)+.077*pressure;
   arms[1].rotation.x=.171*sin(w+.34)+.1*pressure;
   for(const q of fans)for(let j=1;j<q.ribs.length;j++){
    const f=j/(q.ribs.length-1),a=reduce?f*PI:w*2-5*f+q.side*.36;
    const b=q.ribs[j];
    b.position.x=q.x+q.side*q.width*f+.112*f*sin(a);
    b.position.y=q.y+q.dy*f+.096*f*cos(a);
    b.rotation.x=.243*f*sin(a+.66);b.rotation.z=.417*f*cos(a);
   }
   for(const r of runners){
    const a=w+(r.a>0?.914:0),wave=sin(a),wave2=cos(a*2);
    r.body.position.y=1.456+.042*wave+.044*wave2;
    r.body.rotation.x=.067*sin(a-.51);
    r.neck.rotation.x=.131*cos(a+.25)-.091*pressure;
    r.h.rotation.x=-.056*cos(a+.63)-.034;
    r.h.rotation.y=.064*sin(a)*r.a;
    r.tail.rotation.x=.149*sin(a)-.17;
    r.tail.rotation.y=.159*cos(a);
    for(let k=0;k<r.locks.length;k++)r.locks[k].rotation.x=.14*sin(a+.73*k);
    // Hooves travel backward during stance, then tuck up and swing forward.
    // The front knee flexes forward, while the hock flexes the opposite way.
    for(const leg of r.legs){
     const q=a+leg.phase,reach=(.635+.096*pressure)*sin(q);
     const lift=max(0,-cos(q));
     const y=leg.top.position.y, z=leg.top.position.z, tilt=r.body.rotation.x;
     const hip=r.body.position.y+y*cos(tilt)-z*sin(tilt);
     const drop=hip-hoofY-lift*(leg.rear?.32:.414)-.074*max(0,wave2);
     const len=clamp(hypot(drop,reach),.428,1.4367);
     const rise=atan2(-reach,drop);
     const theta=acos(clamp((.709*.709+len*len-.728*.728)/(2*.709*len),-1,1));
     const hinge=PI-acos(clamp((.709*.709+.728*.728-len*len)/(2*.709*.728),-1,1));
     const angle=rise+(leg.rear?-theta:theta);
     leg.top.rotation.x=angle-tilt;
     leg.knee.rotation.x=(leg.rear?1:-1)*hinge;
     leg.hoof.rotation.x=-angle-leg.knee.rotation.x-lift*.65;
    }
   }
  }
  update(0,0,0);
  return {base,update,destroy(){
   skeleton.dispose();geometry.dispose();material.dispose();
   if(base.parent)base.parent.remove(base);
  }};
 };
})();
