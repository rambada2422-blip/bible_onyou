/* Articulated sheep. A single skinned draw and a soft grounding disc per animal. */
(function(){
 'use strict';
 window.BOExpFlock=function({T,scene,reduce}){
  const pi=Math.PI,tau=pi*2,S=Math.sin,C=Math.cos,sat=v=>Math.max(0,Math.min(1,v));
  const herd=new Map(),root=new T.Group(),sides=[-1,1];
  scene.add(root);
  let randomSeed=713;
  function rand(){randomSeed=randomSeed*16807%2147483647;return randomSeed/2147483647}
  const flecks=new Uint8Array(128*128*4);
  for(let i=0;i<flecks.length;i+=4){
   flecks[i]=rand()*255;flecks[i+1]=rand()*255;flecks[i+2]=rand()*255;flecks[i+3]=255;
  }
  const nap=new T.DataTexture(flecks,128,128,T.RGBAFormat);
  nap.wrapS=nap.wrapT=T.RepeatWrapping;nap.magFilter=T.LinearFilter;
  nap.minFilter=T.LinearMipmapLinearFilter;nap.generateMipmaps=true;nap.needsUpdate=true;
  const wool=new T.MeshPhongMaterial({vertexColors:true,specular:0xb99574,shininess:35,skinning:true});
  wool.onBeforeCompile=s=>{
   s.uniforms.fleece={value:nap};
   s.vertexShader='attribute float finish;varying vec4 vTuft;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n vTuft=vec4(position,finish);');
   s.fragmentShader='uniform sampler2D fleece;varying vec4 vTuft;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
     if(vTuft.w<.5){
      vec2 st=vec2(vTuft.x+vTuft.z*.85,vTuft.y-vTuft.z*.36);
      vec2 fib=texture2D(fleece,st*vec2(.93,.66)).rg-.5;
      float tuft=texture2D(fleece,st*.215).b-.5;
      diffuseColor.rgb*=.994+.158*fib.x+.108*fib.y+.17*tuft;
     }
   `)
   .replace('#include <specularmap_fragment>','#include <specularmap_fragment>\n specularStrength=vTuft.w<1.5?.015:.65;')
   .replace('#include <envmap_fragment>',`#include <envmap_fragment>
     float rim=1.-abs(dot(normal,normalize(vViewPosition)));
     if(vTuft.w<.5){
      outgoingLight=outgoingLight*.94+vec3(.98,.84,.65)*(.055+.21*rim*rim);
      float peak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
      if(peak>.82)outgoingLight*=(.82+.193*(1.-exp(-4.6*(peak-.82))))/peak;
     }
     if(vTuft.w>2.5) outgoingLight+=vec3(.32,.19,.025)*(.46+rim);
   `);
  };
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'rgba(48,22,24,.77)');fade.addColorStop(.45,'rgba(63,32,19,.52)');fade.addColorStop(1,'rgba(66,28,12,0)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
  const shadowMap=new T.CanvasTexture(canvas);
  const shadeMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});
  const plane=new T.PlaneGeometry(1.51,1.99);
  function make(id,bell){
   randomSeed=27+((id*331+59)%1001);
   const variant=Math.abs(id)%8,kid=!bell&&(variant===2||variant===5||variant===7);
   const chocolate=variant===4&&!bell,dapple=variant===3||variant===6;
   const scale=bell?1.06:kid?.742+rand()*.101:.938+rand()*.055;
   const white=bell?0xffedb3:[0xfff9eb,0xfff5df,0xfffbf5,0xfff3da,0xfff8ea,0xfffbf7,0xffeddb,0xf8f5f2][variant];
   const face=chocolate?0x51383a:dapple?0xcf976a:0xffd7ab,muzzle=chocolate?0xb58270:0xffe7c9;
   const tips=chocolate?0x39242c:dapple?0x895132:0xe1a374,rose=0xe58877,brown=0x562d25;
   const pitch=0x171320,hoof=0x483033,gold=0xffbd29,cream=0xfff0ac;
   const fabric=bell?0xca2934:[0x087e86,0xc35327,0x29a2ad,0x4b51aa,0x23805d,0xbb466e,0x336ca4,0x794891][variant];
   const bones=[],binds=[];
   const pos=[],colors=[],finish=[],tris=[],skinIndex=[],skinWeight=[];
   const v=new T.Vector3(),rot=new T.Euler(),color=new T.Color();
   function joint(parent,x,y,z){
    const b=new T.Bone();b.index=bones.length;bones.push(b);binds.push([x,y,z]);b.position.set(x,y,z);
    if(parent){b.position.sub(v.fromArray(binds[parent.index]));parent.add(b)}
    return b;
   }
   const base=joint(null,0,0,0),body=joint(base,0,.777,0);
   const neck=joint(body,0,.921,.395),head=joint(neck,0,1.119,.608);
   const tail=joint(body,0,.862,-.593),ears=[],eyes=[],legs=[];
   const jaw=joint(head,0,.998,.834),pendant=joint(neck,0,.875,.702);
   function vertex(b,x,y,z,c,f,shade){
    color.set(c);
    pos.push(x,y,z);colors.push(color.r*shade,color.g*shade,color.b*shade);
    finish.push(f);skinIndex.push(b.index,0,0,0);skinWeight.push(1,0,0,0);
   }
   function orb(b,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,f=1,n=8,m=5){
    const start=pos.length/3;
    rot.set(rx,ry,rz);
    for(let j=0;j<=m;j++){
     const a=pi*(j/m-.5),sa=S(a),ca=C(a);
     for(let i=0;i<n;i++){
      const angle=i*tau/n;
      const curl=f===0?1+.032*S(3*angle+8*x+j*.9)+.018*S(y*22+5*angle-j):1;
      v.set(w*ca*C(angle)*curl,h*sa*curl,d*ca*S(angle)*curl).applyEuler(rot);
      vertex(b,x+v.x,y+v.y,z+v.z,c,f,f===0?.883+.134*sa:.907+.104*sa);
      if(j>0){
       const k=start+j*n+i,q=start+j*n+(i+1)%n;
       if(j>1)tris.push(k-n,k,q-n);
       if(j<m)tris.push(q-n,k,q);
      }
     }
    }
   }
   function puff(b,x,y,z,r,w=1,h=1,d=1){
    orb(b,white,x,y,z,r*w,r*h,r*d,0,0,0,0,8,5);
   }
   // Dense overlapping scallops in staggered rows. Local coordinates keep the wool on the animal.
   orb(body,white,0,.775,-.043,.44,.424,.598,0,0,0,0,15,10);
   for(let row=0;row<6;row++){
    const a=(row-2.5)*.447,n=8+Math.round(C(a)*7);
    for(let i=0;i<n;i++){
     const t=tau*(i+row*.48+.09*rand())/n;
     const x=.346*C(t)*C(a),y=.777+.336*S(a),z=-.047+.524*S(t)*C(a);
     puff(body,x,y,z,.139+.052*rand(),1,.91+rand()*.18,1.063);
    }
   }
   for(let i=0;i<18;i++){
    const angle=i*2.4;
    puff(body,C(angle)*.21,1.096+.069*rand(),S(angle)*.338-.067,.099+.044*rand(),1.09,.919,1.075);
   }
   puff(tail,0,.818,-.719,.146,.934,1.26,1.03);
   puff(tail,.023,.744,-.742,.09);
   puff(neck,0,.884,.438,.279,1,1.097,.892);
   orb(neck,fabric,0,.905,.487,.321,.134,.293,.15,0,0,1,15,8);
   for(const d of [-1,1])orb(neck,gold,0,.906+.058*d,.489,.315,.073,.294,.15,0,0,3,15,8);
   for(let i=-3;i<=3;i++){
    const a=i*.404;
    orb(neck,cream,.326*S(a),.896-.028*C(a),.488+.289*C(a),.019,.021,.025,0,0,0,3,6,4);
   }
   if(bell){
    orb(pendant,gold,0,.798,.812,.09,.126,.087,.2,0,0,3,12,8);
    orb(pendant,gold,0,.723,.821,.132,.041,.113,0,0,0,3,14,5);
    orb(pendant,cream,0,.743,.821,.119,.024,.11,0,0,0,3,14,5);
    orb(pendant,brown,0,.684,.827,.044,.044,.041,0,0,0,2);
    orb(pendant,0x008688,0,.799,.899,.033,.041,.018,0,0,0,2);
   }else orb(pendant,gold,0,.827,.779,.049,.058,.031,0,0,0,3);
   const wide=kid?1.082:1;
   orb(head,face,0,1.104,.647,.322*wide,.309,.291,-.04,0,0,1,18,12);
   puff(head,0,1.224,.554,.302,1.097,.95,.868);
   for(let i=-4;i<=4;i++){
    const a=i*.448;
    puff(head,.24*S(a)*wide,1.328+.027*C(a),.58+.196*C(a),.094+rand()*.048,1.07,.89,1.01);
   }
   for(let i=0;i<7;i++){
    const a=i*2.4;
    puff(head,.123*S(a),1.419+.017*rand(),.587+.109*C(a),.101+.051*rand());
   }
   for(const side of sides){
    const s=side*wide;
    const ear=joint(head,s*.255,1.239,.574);
    ears.push({b:ear,side});
    orb(ear,face,s*.423,1.182,.569,.236,.104,.076,0,.132*side,-.343*side,1,13,8);
    orb(ear,rose,s*.438,1.169,.618,.167,.057,.039,0,.154*side,-.355*side,1,10,6);
    for(let i=0;i<3;i++)puff(head,s*(.253+.01*i),1.264-.082*i,.544,.101);
    const eye=joint(head,s*.152,1.135,.896);
    eyes.push(eye);
    if(dapple&&side===1)orb(head,tips,s*.178,1.123,.852,.135,.156,.062,0,.582*side,0,1,13,8);
    orb(eye,0xfff5df,s*.155,1.139,.881,.089,.107,.079,0,.41*side,0,1,12,9);
    orb(eye,brown,s*.154,1.142,.909,.078,.096,.066,0,.41*side,0,1,14,9);
    orb(eye,pitch,s*.151,1.154,.927,.068,.078,.056,0,.343*side,0,2,13,9);
    orb(eye,0xffffff,s*.144-.022,1.183,.982,.02,.022,.013,0,0,0,1,8,5);
    orb(eye,0xffffff,s*.148+.017,1.13,.982,.009,.01,.007,0,0,0,1,6,4);
    orb(head,chocolate?0xfed4aa:brown,s*.167,1.259,.838,.063,.014,.022,0,.45*side,-.189*side,1);
    orb(head,rose,s*.225,1.018,.83,.049,.024,.021,0,.58*side,-.13*side,1,9,5);
   }
   orb(jaw,muzzle,0,.908,.876,.103,.056,.104,0,0,0,1,12,7);
   orb(jaw,0x772d2d,0,.933,.927,.093,.055,.055,0,0,0,1,12,7);
   orb(jaw,0xfb7666,0,.92,.961,.053,.035,.027,0,0,0,1);
   for(const side of sides){
    orb(head,muzzle,side*.056,.991,.929,.116,.081,.108,0,.28*side,.04*side,1,13,7);
    orb(head,0x4a2b2c,side*.021,1.039,1.021,.034,.024,.028,0,0,side*.396,2,9,5);
    orb(head,brown,side*.027,.932,1.005,.035,.007,.009,0,.38*side,.236*side,1,6,4);
   }
   for(const side of sides)for(const fore of [true,false]){
    const x=side*.229,z=fore?.339:-.391;
    const hip=joint(base,x,.622,z),shin=joint(hip,x,.312,z);
    legs.push({hip,shin,x,z,side,fore});
    puff(hip,x,.523,z,.136,.886,1.58,.968);
    orb(hip,face,x,.387,z,.07,.161,.079,0,0,0,1,9,6);
    orb(shin,tips,x,.22,z,.064,.149,.073);
    orb(shin,hoof,x,.076,z+.019,.083,.079,.105,-.11,0,0,1,10,6);
    for(const d of sides)orb(shin,0x37242a,x+d*.038,.047,z+.078,.039,.041,.059,0,-.07*d,0,1,7,4);
   }
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   geometry.setAttribute('finish',new T.Float32BufferAttribute(finish,1));
   geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));
   geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));
   geometry.setIndex(tris);geometry.computeVertexNormals();
   const sheep=new T.SkinnedMesh(geometry,wool);sheep.add(base);sheep.bind(new T.Skeleton(bones));
   sheep.frustumCulled=false;sheep.castShadow=false;sheep.receiveShadow=true;
   const shade=new T.Mesh(plane,shadeMat);
   shade.rotation.x=-pi/2;
   const actor=new T.Group();actor.add(sheep,shade);actor.scale.setScalar(scale);root.add(actor);
   return {actor,sheep,body,head,neck,eyes,ears,tail,jaw,pendant,legs,shade,bell,tempo:.874+.217*rand(),phase:id*.812};
  }
  const visible=new Set();
  function update(animals,t,dt){
   const quiet=reduce===true||reduce?.matches;
   visible.clear();
   for(const a of animals){
    const id=a.id,bell=!!a.bell;
    visible.add(id);
    let h=herd.get(id);
    if(!h||h.bell!==bell){
     if(h)remove(h);
     h=make(id,bell);herd.set(id,h);
    }
    const pace=sat(a.speed/6.4),walk=sat(a.speed/.91),still=1-walk;
    const leap=sat(a.joy||0),time=t*h.tempo+id*2.31;
    h.phase=(h.phase+dt*walk*(7.7+pace*8.5)*h.tempo)%tau;
    const w=h.phase,side=S(w),pulse=C(w*2),motion=quiet?.13:1;
    const feed=(quiet?0:sat(t-1.43)*still*sat((S(.988*time)+.17)*2.7))*(1-leap)*(a.follow&&!a.home?.17:1);
    const nod=motion*(.047*side*walk+.021*S(time*2.58)*still);
    const bound=motion*walk*(.055+pace*.102)*Math.max(0,-pulse);
    // A whistle lifts the forelegs first. The limbs trail the body on takeoff
    // and fold into the landing instead of sliding level above the turf.
    const htime=quiet?1:sat((t-(a.answerAt??-4))/.716);
    const vault=4*htime*(1-htime),pitch=vault*(htime-.52);
    const land=quiet?0:sat((t-(a.answerAt??-4)-.68)/.224);
    const squash=.081*S(pi*land),turn=a.heading-h.actor.rotation.y;
    const bank=Math.atan2(S(turn),C(turn))*.146*pace*motion;
    const arc=quiet?1:sat((t-(a.archAt??-8))/.743);
    const skip=4*arc*(1-arc);
    const up=(quiet?.065:.369)*leap*(1-vault)+bound+.595*vault+.737*skip;
    h.actor.visible=true;
    h.actor.position.set(a.x,0,a.z);
     if(!h.turned||quiet){h.actor.rotation.y=a.heading;h.turned=true}
     else{
      const delta=a.heading-h.actor.rotation.y;
      h.actor.rotation.y+=Math.atan2(S(delta),C(delta))*(1-Math.exp(-dt*14));
     }
    h.shade.position.y=.029;
    h.shade.scale.set(1-.26*up,1-.33*up,1);
    h.sheep.position.y=up;h.sheep.rotation.set(skip*(arc-.5)*1.16,0,.094*skip*S(time*7.8));
    h.body.position.y=.777-squash+motion*(.017*S(time*3.72)*still-.031*pulse*walk);
    h.body.rotation.set(.106*feed+.052*side*motion*walk-.09*leap+pitch*1.11,0,.041*side*motion*walk+bank+.071*S(2*pi*htime));
    h.neck.position.y=.144-.137*feed;
    h.neck.rotation.set(1.342*feed+nod-.151*leap-.025*pace-.22*vault,.153*S(pi*htime*2),0);
    h.head.rotation.set(-.104+.14*feed+.67*nod-.087*walk-.097*leap,
     motion*(.262*S(1.33*time)*still+.043*side*walk),motion*(.094*S(1.18*time)*still-.04*side));
    const blink=quiet?1:Math.max(.072,sat(Math.abs((time+50)%4.87-2.411)*15));
    for(const eye of h.eyes)eye.scale.y=blink;
    const bleat=sat((S(time*1.71)-.852)*6.8);
    h.jaw.rotation.x=motion*(.17*bleat+.117*feed*(1+S(time*14))+.237*leap+.23*vault);
    h.tail.rotation.set(-.147-.49*pace-.12*motion*S(time*5),motion*(.37*S(time*8)+walk*.408*side),0);
    h.pendant.rotation.set(motion*.39*pulse*walk-feed*1.12+1.18*pitch-.76*skip,0,motion*.231*side*walk);
    for(const {side:s,b} of h.ears){
     const flick=sat((S(time*3.45+s*.86)-.76)*4);
     b.rotation.set(-.094*feed,s*(.089+pace*.41+.072*motion*side),s*motion*(.29*flick+.119*pulse*walk+.246*leap+.049*S(time*4)+.62*vault-.32*S(2*pi*htime)));
    }
    for(const {hip,shin,fore,side:s} of h.legs){
     const phase=w+(fore?0:pi)+(s<0?pi:0),flight=Math.max(0,S(phase))*walk;
     const stride=walk*(.268+.374*pace)*C(phase),fold=.76*flight+.44*leap+(fore?.92:.69)*vault+3*squash;
     hip.rotation.x=stride*(1-vault)-(fore?1:-1)*fold*.54+pitch*(fore?1.34:-1.06);
     shin.rotation.x=(fore?1:-1)*fold;
     hip.position.y=.622-.083*Math.abs(stride)+.045*flight;
    }
   }
   for(const [key,h] of herd)if(!visible.has(key))h.actor.visible=false;
  }
  function remove(h){
   root.remove(h.actor);h.sheep.geometry.dispose();h.sheep.skeleton.dispose();
  }
  function destroy(){
   for(const h of herd.values())remove(h);
   herd.clear();root.parent?.remove(root);wool.dispose();nap.dispose();
   plane.dispose();shadeMat.dispose();shadowMap.dispose();
  }
  return {update,destroy};
 };
})();
