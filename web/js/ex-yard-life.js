/* Village life at the edge of the brick yard. Local +Z is the forward direction.
   Each figure is a single indexed skin. No texture downloads or physics dependencies. */
(function(){
 'use strict';
 window.BOYardLife=function(T,scene){
  const {PI,sin,cos,min,max,abs,atan2,hypot}=Math,tau=2*PI;
  const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sat=x=>max(0,min(1,x)),smooth=x=>sat(x)*sat(x)*(3-2*sat(x));
  const group=new T.Group();group.name='고센 · 마을 사람과 암탉 가족';scene.add(group);
  const skins=[],motion=[],bodyMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,skinning:true});
  const mat=new T.ShaderMaterial({
   vertexShader:'varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 p;void main(){float a=1.-smoothstep(.0,1.,dot(p,p));gl_FragColor=vec4(.157,.081,.091,a*.39);}',
   transparent:true,depthWrite:false
  }),flat=new T.PlaneGeometry(1,1).rotateX(-PI/2);
  const gold=0xffc04b,linen=0xffedd0,cream=0xfffaf2,blue=0x17415b,teal=0x038c8d,clay=0xb5582f;
  const ink=0x271624,sand=0xc88a4d,bronze=0x9a511e,sienna=0xde7338;
  const id=new T.Color();
  function rig(){
   const coords=[],colors=[],indices=[],weights=[],joints=[],bones=[];
   function joint(parent,x=0,y=0,z=0){
    const bone=new T.Bone();bone.position.set(x,y,z);
    if(parent)parent.add(bone);
    bone.origin=bone.position.clone();if(parent)bone.origin.add(parent.origin);
    bone.handle=bones.length;bones.push(bone);return bone;
   }
   const base=joint(null);
   // A profile row is [height, width radius, depth radius, z-offset, x-offset].
   function profile(b,c,rows,n=10,flutes=0){
    const start=coords.length/3;
    id.setHex(c);
    for(const [j,row] of rows.entries()){
     const [y,w,d=w,z=0,x=0]=row;
     for(let i=0;i<n;i++){
      const a=i*tau/n,f=flutes&&i%2?1-flutes:1;
      coords.push(b.origin.x+x+f*w*sin(a),b.origin.y+y,b.origin.z+z+f*d*cos(a));
      const ao=(j===0?.77:1)*(flutes&&i%2?.86:1);
      colors.push(ao*id.r,ao*id.g,ao*id.b);
      joints.push(b.handle,0,0,0);weights.push(1,0,0,0);
      if(j){
       const k=start+(j-1)*n+i,l=start+(j-1)*n+(i+1)%n;
       indices.push(k,l,k+n,l,l+n,k+n);
      }
     }
    }
   }
   function oval(b,c,x,y,z,w,h,d,n=8){
    profile(b,c,[[-1,.03],[-.6,.8],[0,1],[.6,.8],[1,.03]].map(([t,s])=>[y+h*t,w*s,d*s,z,x]),n)
   }
   function block(b,c,x,y,z,w,h,d){
    // Squared-off octagonal edge with a sun-dried bevel.
    const start=coords.length/3;id.setHex(c);
    for(const [j,[k,s]] of [[-.5,.89],[-.4,1],[.4,1],[.5,.89]].entries()){
     for(const [i,[dx,dz]] of [[.8,1],[1,.79],[1,-.79],[.8,-1],[-.8,-1],[-1,-.79],[-1,.79],[-.8,1]].entries()){
      coords.push(b.origin.x+x+w*.5*dx*s,b.origin.y+y+h*k,b.origin.z+z+d*.5*dz*s);
      let l=j===3?1.17:j===0?.67:.94;colors.push(id.r*l,id.g*l,id.b*l);
      weights.push(1,0,0,0);joints.push(b.handle,0,0,0);
      if(j){
       const a=start+(j-1)*8+i,o=start+(j-1)*8+(i+1)%8;
       indices.push(a,o,a+8,o,o+8,a+8)
      }
     }
    }
    for(let i=1;i<7;i++)indices.push(start,start+i+1,start+i,start+24,start+24+i,start+25+i);
   }
   function finish(label,x,y,z,yaw,scale,sx,sz){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    geo.setIndex(indices);geo.computeVertexNormals();
    const mesh=new T.SkinnedMesh(geo,bodyMat);mesh.add(base);
    mesh.name=label;mesh.bind(new T.Skeleton(bones));geo.computeBoundingSphere();geo.boundingSphere.radius+=.34;mesh.frustumCulled=true;
    group.add(mesh);skins.push(mesh);mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.scale.setScalar(scale);
    const shade=new T.Mesh(flat,mat);shade.scale.set(sx,.1,sz);shade.position.set(.03,.016,.026);mesh.add(shade);
    return mesh
   }
   function dress(hem,legs){
    // Weight front and back pleats to the leading and trailing thigh respectively.
    for(let i=0;i<joints.length;i+=4){
     if(joints[i]!==hem.handle)continue;
     const p=i*.75,x=coords[p],w=smooth((hem.origin.y-coords[p+1]-.027)/.237)*.75;
     joints[i+1]=legs[x<0?0:1].hip.handle;
     weights[i]=1-w;weights[i+1]=w;
    }
   }
   return {joint,base,profile,oval,block,finish,dress}
  }

  // Linen folds, sashes and shoulder collars distinguish the four workers at a distance.
  function villager(role,x,z,yaw,height,complexion,dye,trim){
   const porter=role===0,labor=role===1||role===2,water=role===3;
   const {joint,base,profile:P,oval:O,block:B,finish,dress}=rig();
   const hips=joint(base,0,.773,0),spine=joint(hips,0,.092,0),neck=joint(spine,0,.451,.015);
   const legs=[],arms=[],hem=joint(hips,0,.07,0);
   P(spine,dye,[[-.053,.145,.111],[.049,.129,.097],[.204,.168,.092],[.31,.193,.126,.008],[.36,.201,.108],[.404,.06,.072]],16,.044);
   P(spine,complexion,[[.352,.084,.07],[.461,.066,.072,.015]]);
   P(spine,trim,[[.35,.211,.128],[.38,.169,.111],[.408,.075,.081,.011]],16);
   P(spine,gold,[[.352,.214,.131],[.362,.202,.131]],16);
   P(spine,blue,[[-.062,.147,.108],[.018,.152,.122],[.047,.135,.109]],16);
   P(spine,gold,[[.012,.155,.124],[.021,.151,.122]],16);
   O(spine,trim,.076,-.02,.098,.043,.042,.034);
   const edge=porter?-.332:-.267,hemWidth=porter?.212:.204,hemDepth=porter?.208:.147;
   P(hem,labor?linen:dye,[[edge,hemWidth,hemDepth,.013],[-.17,.201,.159],[-.089,.19,.135],[.012,.155,.129]],20,.08);
   P(hem,trim,[[edge-.009,hemWidth+.008,hemDepth+.008,.013],[edge+.026,hemWidth+.008,hemDepth+.007,.013]],20,.076);
   P(hem,gold,[[edge+.032,hemWidth+.006,hemDepth+.003,.013],[edge+.046,hemWidth+.005,hemDepth+.003,.013]],20,.076);
   P(hem,trim,[[edge+.012,.043,.017,hemDepth+.012,.021],[-.019,.038,.014,.128,.061]]);
   // Narrow jaw and sculpted nose, painted brows, ears, tunic headcloth and ornaments.
   P(neck,complexion,[[.008,.03,.031,.057],[.03,.07,.073,.037],[.106,.113,.111,.03],[.167,.11,.108,.014],[.219,.083,.088],[.24,.017,.02]],14);
   P(neck,complexion,[[.068,.02,.019,.138],[.079,.023,.031,.14],[.13,.009,.007,.131]],7);
   O(neck,0x763329,0,.052,.132,.032,.007,.006);
   P(neck,ink,[[.139,.112,.117,.014],[.166,.114,.125],[.212,.089,.085],[.24,.021,.035]]);
   for(const d of [-1,1]){
    O(neck,ink,d*.048,.111,.131,.018,.013,.006);
    O(neck,ink,d*.045,.134,.126,.029,.004,.008);
    O(neck,cream,d*.048-.003,.114,.137,.004,.0045,.0028,5);
    O(neck,complexion,d*.11,.074,0,.019,.032,.023);
    O(neck,gold,d*.116,.049,.011,.014,.019,.013);
    if(porter)P(neck,ink,[[-.059,.039,.04,-.02,d*.115],[.09,.032,.065,-.024,d*.105],[.179,.041,.084,0,d*.085]]);
   }
   const cap=porter?trim:labor?linen:blue;
   P(neck,cap,[[.149,.127,.143],[.18,.14,.145],[.238,.126,.126,-.02],[.263,.098,.095,-.025],[.273,.005,.007]],14,.031);
   P(neck,porter?gold:trim,[[.165,.136,.149],[.19,.142,.152]],14);
   O(neck,cap,-.13,.163,-.039,.039,.041,.052);
   P(neck,cap,[[-.038,.045,.032,-.128,-.147],[.089,.031,.025,-.096,-.122],[.174,.039,.027,-.073,-.107]]);
   if(porter){
    // Woven head basket with turned rim and date clusters.
    P(neck,bronze,[[.265,.121,.121],[.283,.127,.13],[.447,.246,.244],[.46,.244,.244]],20);
    for(let j=0;j<6;j++){
     const h=.281+.032*j,w=.129+.023*j;
     P(neck,j===3?trim:sand,[[h,w,w],[h+.017,w+.019,w+.019],[h+.026,w+.019,w+.019]],18)
    }
    for(let j=0;j<12;j++){
     const r=j<8?.157:.053;
     O(neck,[0xdb7f2f,0xa83c25,0xffbd40][j%3],sin(j*2.364)*r,j<8?.449:.496,cos(j*2.364)*r,.065,.059,.061,7)
    }
   }
   if(water){
    P(spine,clay,[[.018,.086,.089,.243],[.092,.134,.143,.243],[.229,.148,.152,.243],[.309,.069,.074,.243],[.357,.062,.062,.243],[.369,.082,.082,.243]],14);
    P(spine,linen,[[.189,.151,.155,.243],[.23,.15,.154,.243]],14);
    P(spine,teal,[[.199,.152,.156,.243],[.215,.152,.156,.243]],14);
    O(spine,0x472519,0,.369,.243,.073,.005,.073);
   }
   for(const d of [-1,1]){
    const hip=joint(hips,.091*d,0,0),knee=joint(hip,0,-.343,.014),foot=joint(knee,0,-.351,-.01);
    P(hip,complexion,[[-.389,.037,.046,.018],[-.318,.051,.058,.011],[-.18,.061,.067],[-.045,.052,.071]]);
    P(knee,complexion,[[-.367,.033,.04],[-.244,.04,.054,-.009],[-.116,.057,.063,-.023],[0,.052,.056],[.022,.045,.04]]);
    O(foot,0x77472b,0,-.056,.042,.062,.025,.126);
    O(foot,complexion,0,-.036,.033,.053,.042,.112);
    O(foot,bronze,0,-.017,.076,.055,.023,.028);
    P(foot,bronze,[[-.011,.047,.058],[.016,.045,.057]]);
    legs.push({d,hip,knee,foot});
    const shoulder=joint(spine,d*.189,.339,.003),elbow=joint(shoulder,0,-.258,0);
    P(shoulder,complexion,[[-.286,.021,.022],[-.263,.043,.042],[-.143,.053,.054],[-.049,.04,.051]]);
    P(shoulder,dye,[[-.106,.068,.073],[.009,.066,.07],[.042,.046,.052],[.056,.013,.014]],12);
    P(shoulder,trim,[[-.117,.069,.072],[-.093,.071,.074]],12);
    P(elbow,complexion,[[-.232,.029,.031],[-.091,.044,.049],[-.03,.046,.049],[.022,.04,.045]]);
    O(elbow,complexion,0,-.264,.014,.035,.061,.038);
    P(elbow,trim,[[-.223,.036,.038],[-.198,.037,.04]]);
    P(elbow,gold,[[-.205,.038,.04],[-.192,.038,.041]]);
    arms.push({d,shoulder,elbow})
   }
   if(porter)dress(hem,legs);
   if(labor){
    // Waist-high bench, four wooden sides and touches of clay on the edges.
    B(base,0x6d3c20,0,.68,.454,.82,.089,.416);
    for(let d of [-1,1]){
     B(base,0x7c4826,d*.344,.34,.454,.076,.68,.36);
     B(base,0xb46d2f,d*.183,.762,.454,.027,.101,.23);
     B(base,0xd18b3b,0,.762,.454+d*.118,.394,.101,.027);
    }
    B(base,sienna,0,.768,.454,.349,.081,.199);
    for(let j=0;j<6;j++){
     B(base,[clay,sienna,0xc76e40][j%3],.576,.052+(j>>1)*.104,.34+(j%2)*.164,.371,.104,.156);
    }
   }
   const mesh=finish(['대추야자 광주리','흙벽돌 찍기','반죽 정리','물동이'][role],x,water?.084:0,z,yaw,height,.72,.53);
   // Solve a shoulder and elbow analytically so the pot, basket and wet clay stay in contact.
   const target=new T.Vector3();
   function reach(arm,x,y,z,lift){
    const {shoulder,elbow}=arm;
    target.set(x,y,z).sub(hips.position).sub(spine.position);
    target.applyAxisAngle(right,-spine.rotation.x).sub(shoulder.position);
    const len=min(.521,max(.077,target.length()));
    const a=.258,b=.264,angle=Math.acos((a*a+len*len-b*b)/(2*a*len)),fold=Math.acos((len*len-a*a-b*b)/(2*a*b));
    const theta=atan2(hypot(target.x,target.z),-target.y);
    shoulder.rotation.set(-theta+(lift?-angle:angle),atan2(target.x,target.z),0,'YXZ');
    elbow.rotation.x=lift?fold:-fold;
   }
   motion.push((dt,time,state)=>{
    const t=time+role*2.97,breath=sin(t*2.11),wind=sin(t*2.39);
    let pace=0,stride=0;
    if(porter){
     // Two short rests at the ends, with the feet planted while turning around.
     const trip=6.11,p=(time+4.31)%(trip*2),dir=p<trip?1:-1;
     const f=(p%trip)/trip,u=sat((f-.05)/.90),flatDist=(u<.13?u*u/.26:u>.87?.87-(1-u)*(1-u)/.26:u-.065)/.87;
     const dist=flatDist*trip;
     mesh.position.x=x+(dir===1?dist:trip-dist);
     mesh.rotation.y=(smooth(f/.095)+smooth((1-f)/.095)-1)*1.519*dir;
     mesh.position.z=z+.043*sin(flatDist*PI);
     pace=min(1,min(u,1-u)/.13);stride=(dist+trip*(dir<0?1:0))*tau/1.111;
    }
    const move=pace*sin(stride),lift=pace*(.5+.5*cos(2*stride));
    const stroke=smooth(.5-.5*cos(t*3.31+.54*sin(t*1.655)));
    hips.position.y=.773-.033*lift-.013*pace+(labor?-.032*stroke:.004*breath);
    spine.rotation.x=labor?.155+.392*stroke:water?.045+.05*wind:.032*pace;
    spine.rotation.z=porter?.027*move:0;
    neck.rotation.set(labor?.159-.192*stroke:water?.165-.135*wind:-spine.rotation.x,.145*sin(t*1.551),-spine.rotation.z);
    hem.rotation.x=.031*move-.027*lift;
    for(const {d,hip,knee,foot} of legs){
     const flex=pace*max(0,cos(stride)*d);
     hip.rotation.x=-d*(.061+.301*move)-.274*flex-(labor?.167*stroke:0);
     knee.rotation.x=.041+.633*flex+(labor?.354*stroke:0);
     foot.rotation.x=-knee.rotation.x-hip.rotation.x+.226*flex;
     hip.rotation.z=d*(.071+(labor?.032:0));
    }
    for(const arm of arms){
     const {d,shoulder,elbow}=arm;
     if(porter&&d===1)reach(arm,.18,hips.position.y+.89,.075,true);
     else if(porter){
      shoulder.rotation.set(.357*move+.111,-.123,-.108);
      elbow.rotation.x=-.266-.09*breath;
     }else if(labor)reach(arm,.105*d,.928-.121*stroke,.416+.04*stroke);
     else reach(arm,.119*d,.987+.049*wind+.046*d,.298);
    }
   });
  }
  const right=new T.Vector3(1,0,0);
  villager(0,-4.95,-5.94,0,1,0x9c542f,teal,0xf29936);
  villager(1,2.29,-6.46,-.63,.995,0xaa6140,linen,blue);
  villager(2,-6.943,-1.031,1.132,1.032,0x773c26,0xb3442d,teal);
  villager(3,5.62,-4.698,-1.187,.95,0xb56438,0xf09a2f,teal);

  // A hen and chicks following the shaded margin. Their path bends away from the player's feet.
  function chicken(index){
   const {joint,base,profile:P,oval:O,finish}=rig();
   const hen=index===0,c=hen?0xe38532:0xffcf46,wingCol=hen?0xb2411b:0xf4a324;
   const spine=joint(base,0,.22,0),neck=joint(spine,0,.026,.099),legs=[];
   P(spine,c,[[-.105,.01,.02],[-.082,.084,.098],[-.03,.107,.16],[.031,.099,.177,-.011],[.076,.083,.134,-.027],[.111,.014,.024]],10);
   P(neck,hen?0xffbb47:c,[[-.022,.074,.079],[.07,.057,.064,.045],[.124,.061,.064,.067],[.168,.039,.05,.069],[.176,.012,.021,.063]],9);
   P(neck,0xff8b19,[[.089,.011,.016,.119],[.101,.03,.043,.149],[.114,.026,.024,.121]],6);
   for(const d of [-1,1]){
    O(neck,ink,.047*d,.123,.106,.012,.014,.012,6);
    O(spine,wingCol,.078*d,.013,-.022,.041,.071,.119,7);
    P(spine,hen?blue:0xee9e2e,[[-.012,.029,.022,-.101,.024*d],[.051,.038,.055,-.168,.03*d],[.119,.022,.045,-.2,.043*d],[.154,.006,.018,-.211,.05*d]],6);
    const thigh=joint(base,.041*d,.186,0);
    P(thigh,0xfb932a,[[-.18,.01,.01],[-.09,.012,.014,-.012],[-.05,.022,.027]],6);
    O(thigh,0xf89936,0,-.173,.017,.018,.008,.044,6);
    legs.push({d,thigh});
   }
   if(hen){
    for(let j=0;j<3;j++)O(neck,0xcb2513,0,.172,.104-j*.037,.014,.037-j*.006,.023,6);
    O(neck,0xd62c15,.008,.068,.126,.018,.032,.019,6);
   }
   const scale=hen?1:.454+index*.042;
   const mesh=finish(hen?'암탉':'병아리',0,0,0,0,scale,.488,.427);
   let ax=0,az=0,lastX,lastZ,step=index,angle=1.368;
   motion.push((dt,time,state)=>{
    const t=time*.94-index*.47+.24,phase=sin(t*.64);
    const tx=1.998+.71*phase, tz=.741+.288*cos(.91*t)+index*.145;
    const dx=tx-(state.x??20),dz=tz-(state.z??20),d=hypot(dx,dz);
    const escape=smooth((1.53-d)/1.37)*.82;
    ax+=(escape*dx/(d+.001)-ax)*(1-Math.exp(-dt*9));az+=(escape*dz/(d+.001)-az)*(1-Math.exp(-dt*9));
    let x=min(3.04,max(1.06,tx+ax)),z=max(-.32,min(1.41,tz+az));
    if(x>2.26)z=min(z,1.06);
    const vx=x-(lastX??x),vz=z-(lastZ??z);lastX=x;lastZ=z;
    const distance=hypot(vx,vz),speed=min(1,distance/max(.0001,dt*.64));
    if(distance>.001){
     const next=atan2(vx,vz);
     angle+=atan2(sin(next-angle),cos(next-angle))*(1-Math.exp(-dt*11))
    }
    step+=distance*18/scale;
    const dip=(1-speed)*smooth((sin(t*10.27)+.5)/1.5);
    mesh.position.set(x,.018*abs(sin(step))*speed*scale,z);mesh.rotation.y=angle;
    spine.rotation.x=.065+.677*dip;
    neck.rotation.x=.116*sin(step)*speed+.897*dip;
    neck.rotation.y=.197*sin(t*3.7);
    for(const {d,thigh} of legs)thigh.rotation.x=.481*d*sin(step)*speed;
   });
  }
  for(let j=0;j<3;j++)chicken(j);
  return {
   update(dt,t,state={}){
    const time=quiet?t*.32:t;
    for(const step of motion)step(dt,time,state)
   },
   dispose(){
    scene.remove(group);
    for(const o of skins){o.skeleton.dispose?.();o.geometry.dispose()}
    flat.dispose();mat.dispose();bodyMat.dispose();
   }
  };
 };
})();
