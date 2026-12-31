/* 강과 목장, 바닷길의 동물 동작과 놀이. 모델은 로컬 좌표의 관절별로 묶어서 그린다. */
(function(){
 'use strict';
 const {sin,cos,PI,max,min,abs,sqrt,hypot,atan2,exp}=Math,TAU=PI*2;
 const sat=x=>min(1,max(0,x)),smooth=x=>sat(x)**2*(3-2*sat(x));
 function workshop(T,scene){
  const pieces=[],keep=o=>(pieces.push(o),o);
  function group(parent,x=0,y=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
  const world=group(scene);
  const mat=keep(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:19,specular:0x423f3d}));
  const neon=keep(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const shapes=[new T.SphereGeometry(1,12,8),new T.CylinderGeometry(1,1,1,12),new T.ConeGeometry(1,1,9),new T.TorusGeometry(1,.046,7,44),new T.BoxGeometry()];
  const templates=shapes.map(o=>{keep(o);return o.index?keep(o.toNonIndexed()):o});
  const matrix=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler(),scale=new T.Vector3(),tone=new T.Color();
  function part(parent,draw,bright=false){
   const xyz=[],colors=[],normals=[],nm=new T.Matrix3();
   function p(kind,c,x,y,z,a,b,d,rx=0,ry=0,rz=0){
    const src=templates[kind].attributes;
    tone.set(c);matrix.compose(v.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),scale.set(a,b,d));nm.getNormalMatrix(matrix);
    for(let i=0;i<src.position.count;i++){
     v.fromBufferAttribute(src.position,i).applyMatrix4(matrix);xyz.push(v.x,v.y,v.z);
     v.fromBufferAttribute(src.normal,i).applyNormalMatrix(nm);normals.push(v.x,v.y,v.z);
     colors.push(tone.r,tone.g,tone.b);
    }
   }
   draw(p);
   const g=keep(new T.BufferGeometry());
   for(const [name,data] of [['position',xyz],['normal',normals],['color',colors]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
   const m=new T.Mesh(g,bright?neon:mat);m.castShadow=m.receiveShadow=!bright;parent.add(m);return m;
  }
  function sparks(count,color,size){
   const g=keep(new T.BufferGeometry()),pos=new T.BufferAttribute(new Float32Array(count*3),3);
   g.setAttribute('position',pos);
   const m=keep(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{tint:{value:new T.Color(color)},amp:{value:1}},
    vertexShader:'void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp('+size.toFixed(1)+'/max(.5,-v.z),2.,36.);}',
    fragmentShader:'uniform vec3 tint; uniform float amp; void main(){vec2 a=abs(gl_PointCoord-.5);float v=exp(-14.*length(a))+.66*exp(-min(a.x,a.y)*43.-max(a.x,a.y)*5.);gl_FragColor=vec4(tint,amp*v);}'}));
   const sys=new T.Points(g,m);sys.frustumCulled=false;world.add(sys);
   return (a,fn)=>{sys.visible=a>.001;if(!sys.visible)return;m.uniforms.amp.value=a;for(let i=0;i<count;i++)fn(pos,i,i/count);pos.needsUpdate=true};
  }
  function destroy(){world.removeFromParent?.();for(const p of pieces)p.dispose()}
  return {world,part,group,keep,mat,sparks,destroy};
 }
 // A pearl trail is a three-family escort challenge. The school of rays jumps between the two walls.
 window.BOExpTides=function({T,scene,s,api,bend,reduce,boost,markText,spray,root,friend}){
  const {world,group,part,mat,keep,sparks,destroy}=workshop(T,scene);
  const q=s.tide||(s.tide={streak:0,waves:0,lit:0,pulse:0,timed:0,groups:0});
  const wave=group(world),gold=0xffbd40,aqua=0x34fff1;
  // A ventrally white, dappled humpback with flukes, flippers, ridged throat and an articulated tail.
  const back=0x164978,belly=0xbbe7f3;
  const g=keep(new T.BufferGeometry()),xyz=[],colors=[],idx=[],tone=new T.Color();
  const shape=[[-2.08,.03,.04,.13],[-1.98,.29,.39,.1],[-1.73,.51,.61,.06],[-1.29,.67,.72,.01],[-.77,.68,.72,0],[-.16,.59,.61,0],[.29,.49,.48,.02],[.75,.34,.352,.06],[1.17,.214,.212,.11],[1.52,.135,.165,.16],[1.82,.103,.197,.17]];
  const rings=24;
  for(let i=0;i<shape.length;i++)for(let k=0;k<rings;k++){
   const [x,r,d,y]=shape[i],a=k*TAU/rings;
   xyz.push(x,y+r*cos(a),d*sin(a));
   tone.set(cos(a)<-.24?belly:cos(a)<-.08?0x55a6c8:cos(a)<.69?back:0x0d2d58);
   colors.push(tone.r,tone.g,tone.b);
   const p=i*rings+k,b=i*rings+(k+1)%rings;if(i)idx.push(p-rings,b-rings,b,p-rings,b,p);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
  const body=new T.Mesh(g,mat);body.castShadow=true;wave.add(body);
  const tail=group(wave,1.78,.17,0),fins=[];
  part(wave,p=>{
   p(2,back,.61,.416,0,.144,.43,.109,0,0,-.41);
   for(const side of [-1,1]){
    p(0,0x08162b,-1.19,.035,.714*side,.096,.093,.043);
    p(0,0xeefeff,-1.221,.067,.75*side,.027,.026,.014);
    p(0,0x163053,-1.65,-.053,.538*side,.399,.017,.059,0,-side*.61,-.174);
    for(let j=0;j<14;j++)p(0,0x5fa4bd,-.72+1.24*(j/14),.21+.106*sin(j*52),side*(.683-j*.019-.039*sin(j*52)),.035,.038,.022);
    for(let j=0;j<4;j++)p(0,0x709db5,-1,-.642+j*.033,side*(.052+j*.128),.525,.02,.027,0,0,-.02);
    fins.push({side,o:group(wave,-.603,-.17,.5*side)});
   }
  });
  part(tail,p=>{for(const a of [-1,1]){
   p(0,back,.114,0,a*.46,.25,.091,.63,0,a*.256);
   p(0,0x458ab3,.201,-.059,a*.47,.167,.044,.55,0,a*.26);
  }});
  for(const {side,o} of fins)part(o,p=>{
   p(0,back,.42,0,side*.56,.217,.083,.91,0,side*.657);
   p(0,belly,.42,-.059,side*.56,.194,.056,.89,0,side*.657);
  });
  const sprayArc=sparks(225,0xc8ffff,158);
  const halo=sparks(102,0xffed85,206);
  const jets=group(world);
  const bubble=keep(new T.SphereGeometry(1,6,4)),white=keep(new T.MeshBasicMaterial({color:0xeaffff,transparent:true,opacity:.73}));
  const crest=keep(new T.InstancedMesh(bubble,white,152)),glyph=new T.Object3D();crest.frustumCulled=false;jets.add(crest);
  const hoop=group(world);
  part(hoop,p=>{
   p(3,0x75ffff,0,0,0,1.69,1.69,1.05);p(3,0xfde585,0,0,0,1.5,1.5,1.07);
   for(let j=0;j<18;j++){const a=TAU*j/18;p(4,j%3===0?0xffaf22:0xafffff,1.59*cos(a),1.59*sin(a),0,.127,.127,.15,0,0,a+.785)}
  },true);
  const meter=document.createElement('div');meter.className='tide-line';
  meter.style.cssText='position:absolute;pointer-events:none;left:50%;bottom:17%;transform:translateX(-50%);display:flex;gap:9px;padding:5px 13px;background:#002544cd;border:1px solid #91ffffab;border-radius:16px';
  const gems=[0,1,2].map(i=>{const a=document.createElement('i');a.style.cssText='width:12px;height:12px;box-sizing:border-box;border:1px solid #fbf8a7;border-radius:50%';meter.append(a);return a});
  root.append(meter);
  let imminent=false;
  function collect(kind){
   if(kind==='friend')q.streak=min(q.streak+1,3);
   if(kind!=='gate')return;
   if(q.streak>=3){q.groups++;api.add(25);q.lit=1.18;spray(24,true)}
   q.streak=0;
   if(q.pulse>0&&s.power>0){
    q.timed++;q.waves++;q.lit=2.7;api.add(60);s.cool=0;
    markText('고래의 응원!  +60');spray(44,true);
   }else if(q.lit>1)markText('진주 세 알!  +25');
   q.pulse=0;
  }
  function whistle(){
   if(!imminent)return;
   q.pulse=1.46;api.fx('win');markText('물결을 타고 문으로!');
  }
  function update(t,dt,here,speed,ratio){
   q.lit=max(0,q.lit-dt);q.pulse=max(0,q.pulse-dt);
   const row=s.rows.find(a=>!a.passed&&a.items[0][1]==='gate'),dist=(row?.d??s.d+75)-s.d;
   const ready=s.family>0&&s.cool<=0&&dist<=speed*1.31&&dist>.54;
   imminent=ready;
   boost.classList.toggle('tide-now',ready);
   if(ready)boost.textContent='지금 모여라';
   boost.style.boxShadow=ready?'0 0 0 3px #fff,0 0 26px 10px #60fff8':'';
   boost.style.fontSize=ready?'clamp(14px,2vw,19px)':'';
   meter.style.bottom=ratio>1?'21%':'15%';
   for(let i=0;i<3;i++)gems[i].style.background=i<q.streak||q.lit?'radial-gradient(circle at 30% 25%,#fff,#fff67e,#ea6b20)':'#184660';
   const u=reduce?0:t,stage=api.stage();
   hoop.visible=dist>1&&dist<31;
   if(hoop.visible){
    hoop.position.set(row.items[0][0]*2.86+bend(row.d)-here,1.63,-dist+.42);
    hoop.rotation.z=u*(ready?2.4:.44);
    hoop.scale.setScalar((ready?1.13:.95)+.045*sin(u*6));
   }
   // The opening breach and each subsequent gate give a readable three second arc overhead.
   const age=s.gates===0?(t>5.24?4:t-1.1):3.24-dist/max(9,speed);
   const phase=sat(age/3.3),a=PI*phase,dir=(s.gates%2?1:-1)*(t<5.24?1:-1);
   const full=age>0&&age<3.3,forward=18.5-13.4*phase;
   wave.visible=full;
   const off=bend(s.d+forward)-here;
   const size=ratio<.8?1.46:1.75;
   const east=dir*7.5*cos(a);
   const high=(ratio<.8?4.22:3.55)+(ratio<.8?2.62:1.85)*sin(a);
   if(full){
    wave.position.set(off+east,high,-forward);
    wave.rotation.set(.28*sin(u*3.1),dir===1?.17:PI-.17,-dir*.61*cos(a),'YXZ');
    wave.scale.setScalar(size);
    tail.rotation.z=reduce?0:sin(u*4.25)*.43;
    for(const {side,o} of fins)o.rotation.x=side*(.44+.37*sin(u*4.25+1.2));
    const attr=g.attributes.position;
    for(let i=rings*6;i<attr.count;i++){const x=xyz[i*3];attr.setY(i,xyz[i*3+1]+.14*sin(4.25*u-x*1.72)*sat((x-.4)/1.5))}
    attr.needsUpdate=true;
   }
   sprayArc(full?1:0,(p,i,f)=>{
    const h=sat(phase-f*.31),v=i*2.399;
    p.setXYZ(i,off+dir*7.48*cos(h*PI)+sin(v)*f,high-.59+sin(v*3.25)*1.21*f-f*2.8,-forward+cos(v)*1.6*f-1.23*f);
   });
   for(let i=0;i<152;i++){
    const side=i%2?1:-1,z=(i*2.14+s.d*-1)%37,dist=(z+37)%37-5;
    const f=(u*1.23+i*.631)%1;
    glyph.position.set(bend(s.d+dist)-here+side*(5.9-f*.91),.1+(.25+.92*abs(sin(i)))*4*f*(1-f),-dist);
    glyph.scale.set(.053,.13,.061).multiplyScalar(1.1+.96*sin(i*1.32));glyph.rotation.z=-side*(.4-f);glyph.updateMatrix();crest.setMatrixAt(i,glyph.matrix);
   }
   crest.instanceMatrix.needsUpdate=true;
   halo(q.lit>0?sat(q.lit)*1.55:q.pulse>0?.93:0,(p,i,f)=>{
    const a=TAU*f*3+u*4.26;p.setXYZ(i,s.x+1.75*sin(a),.23+3*((u*.78+f)%1),1.75*cos(a));
   });
   if(!reduce){
    const lift=sat(q.lit)*.21;
    friend.parts.chest.rotation.x+=.115+lift;
    const swing=min(1,max(-1,(friend.parts.legs[0].z-friend.parts.legs[1].z)*3));
    friend.parts.arms.forEach((arm,i)=>{arm.sh.rotation.set(.34+(i?-1:1)*swing*.83,0,arm.side*(.23+lift));arm.el.rotation.x=-1.24});
   }
  }
  return {collect,whistle,update,destroy};
 };
 // 콩이는 가장 먼 양을 찾는다. 양에게 닿은 뒤 우리까지의 동행이 끝나야 보너스를 받는다.
 window.BOHorebPup=function({T,scene,reduce,game,s,api,root,preview}){
  const {world,group,part,sparks,destroy}=workshop(T,scene);
  const fur=0xd06923,honey=0xf29530,milk=0xfff2cf,ink=0x311713,tan=0x924021,navy=0x092e56;
  const dog=group(world),body=group(dog,0,.59,0),tail=group(body,0,.054,-.53),head=group(body,0,.36,.52),legs=[];
  dog.scale.setScalar(1.05);
  part(body,p=>{
   p(0,honey,0,.01,-.04,.358,.345,.647);p(0,milk,0,-.09,.33,.378,.377,.388);
   p(0,fur,0,.132,-.035,.333,.273,.584);
   p(1,navy,0,.22,.415,.377,.197,.36,.35);
   p(1,0x10a7be,0,.249,.422,.389,.119,.384,.35);
   p(0,0xfee67b,0,.043,.792,.107,.121,.054);
   p(0,0xffb31c,0,.052,.82,.084,.086,.066);
   for(const a of [-1,1]){
    p(2,milk,a*.27,-.27,.495,.12,.28,.133,0,0,PI+a*.36);
    p(0,0x12a4ad,a*.314,.17,.35,.082,.093,.09);
   }
  });
  part(tail,p=>{p(0,honey,0,.195,-.227,.161,.173,.365,.731);p(0,milk,0,.44,-.426,.146,.22,.132,.372)});
  part(head,p=>{
   p(0,honey,0,.046,.037,.467,.46,.456);
   p(0,milk,0,-.097,.155,.438,.327,.4);
   p(0,milk,0,.185,.366,.108,.282,.139,-.31);
   p(0,ink,0,-.213,.451,.174,.107,.086);
   p(0,0xfb706c,0,-.262,.508,.092,.128,.033,.15);
   p(0,ink,0,-.033,.615,.135,.088,.089);p(0,0xfff4e6,-.036,-.007,.693,.023,.013,.009);
   for(const a of [-1,1]){
    p(0,milk,.111*a,-.106,.446,.17,.134,.161);
    p(0,fur,.24*a,.121,.285,.165,.18,.117);
    p(0,ink,.238*a,.091,.395,.076,.092,.053);p(0,0x15141f,.235*a,.102,.438,.048,.062,.027);
    p(0,0xfffffd,.212*a,.129,.453,.021,.023,.02);
    p(0,0xffd199,.211*a,.239,.375,.072,.039,.038,0,0,-.355*a);
    p(0,0xf6b185,.351*a,-.042,.332,.066,.036,.031);
    p(2,tan,.34*a,.477,.032,.205,.618,.204,.11,0,-a*.41);
    p(2,0xffaa7f,.35*a,.49,.133,.139,.466,.138,.074,0,-a*.41);
    p(2,milk,.398*a,-.179,.084,.126,.312,.16,.2,0,PI+a*.73);
   }
  });
  for(const side of [-1,1])for(const fore of [-1,1]){
   const pivot=group(body,side*.226,-.084,fore*.375);
   const paw=group(pivot,0,-.203,-.013);
   part(pivot,p=>{p(0,fore>0?milk:fur,0,-.088,0,.143,.239,.153)});
   part(paw,p=>{p(0,milk,0,-.108,0,.105,.159,.097);p(0,milk,0,-.203,.049,.128,.089,.153)});
   legs.push({pivot,paw,side,fore});
  }
  const collar=group(world),spark=sparks(96,0xffec79,122);
  part(collar,p=>{
   p(3,0xffdc54,0,0,0,.96,.96,.99,PI/2);
   for(let i=0;i<5;i++){const a=i*TAU/5;p(4,0xfff382,.7*cos(a),.055,.7*sin(a),.17,.13,.17,0,a+.78,0)}
  },true);
  const meadow=group(world);
  const bflies=[],paints=[0x279ad1,0xf79826,0xf25a7c,0xaf6ce4];
  for(let i=0;i<8;i++){
   const b=group(meadow),wings=[];
   for(const side of [-1,1]){
    const w=group(b);
    part(w,p=>{
     p(0,0x352146,side*.144,0,.056,.177,.024,.14,.02,-side*.52);
     p(0,paints[i%4],side*.143,0,.059,.15,.031,.114,.02,-side*.52);
     p(0,paints[(i+1)%4],side*.105,0,-.118,.087,.02,.106,0,side*.32);
     p(0,0xffefae,side*.203,.01,.075,.041,.032,.041);
    });
    wings.push(w)
   }
   bflies.push({b,wings})
  }
  const sparksTrail=sparks(66,0x9affff,105);
  let phase=0,prev={x:game.hero.x,z:game.hero.z};
  const key=document.createElement('button');
  key.type='button';key.className='hb-pup';key.textContent='콩이 출동';
  key.setAttribute('aria-label','콩이 출동');
  if(!preview)root.append(key);
  key.onclick=()=>{if(!root.parentElement.inert)game.send()};
  const help=e=>{if(!e.repeat&&e.key.toLowerCase()==='k'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!root.parentElement?.inert)game.send()};
  if(!preview)document.addEventListener('keydown',help);
  function update(t,dt,night){
   const u=reduce?0:t,d=s.dog,tar=game.target(),isAway=!!tar;
   const speed=hypot(prev.x-d.x,prev.z-d.z)/max(dt,.02);
   prev.x=d.x;prev.z=d.z;phase+=min(18,speed*2.21)*dt;
   const amp=reduce?0:sat(speed*.42),jump=abs(sin(phase))*.164*amp;
   dog.position.set(d.x,.012+jump,d.z);dog.rotation.y=d.yaw;
   body.rotation.x=-.07+.103*sin(phase*2)*amp;
   head.rotation.z=.138*sin(u*2.63)+.078*amp*sin(phase);head.rotation.x=-.21+.096*cos(phase*2)*amp;
   tail.rotation.y=.58*sin(u*10);tail.rotation.x=.19*sin(u*5.9);
   for(const {pivot,paw,fore,side} of legs){
    const stride=fore*cos(phase+side*.41);
    pivot.rotation.x=amp*stride*.87;paw.rotation.x=amp*.58*max(0,fore*sin(phase));
   }
   collar.visible=isAway;
   if(isAway){collar.position.set(tar.x,.105,tar.z);collar.rotation.y=u*1.4}
   spark(d.flash*1.6,(p,i,f)=>{
    const a=i*2.4+u*4,k=1-d.flash;
    p.setXYZ(i,d.x+1.68*k*cos(a),.67+(2.6+sin(31*i))*k-k*k*1.83,d.z+1.68*k*sin(a));
   });
   sparksTrail(isAway?.89:0,(p,i,f)=>{
    const a=(f+u*.64)%1;p.setXYZ(i,d.x+(tar.x-d.x)*a+.125*sin(i),.35+.26*sin(a*PI)+.126*cos(3*i+u*9),d.z+(tar.z-d.z)*a);
   });
   for(let i=0;i<bflies.length;i++){
    const {b,wings}=bflies[i],a=u*(.59+i*.064)+i*2.4;
    const f=s.quest.flower;
    const x=f&&i<2?f.x:i%2===1?4:-4,z=f&&i<2?f.z:i*2.4-8;
    b.position.set(x+sin(a)*2.64,1.03+.535*sin(a*2.4)+.25*night,z+cos(a)*1.84);
    b.rotation.set(.236*sin(a*3),a+1.55,0);
    wings[0].rotation.z=sin(u*18+i)*.987;wings[1].rotation.z=-wings[0].rotation.z;
   }
   const unavailable=game.wait>0||!!tar||d.rest>0||!game.next();
   key.disabled=unavailable;key.classList.toggle('lit',!unavailable);
   const label=tar?'찾는 중':d.rest>0?'콩이 '+Math.ceil(d.rest):game.next()?'콩이 출동':'잘했어!';
   if(key.textContent!==label)key.textContent=label;
  }
  return {update,destroy(){document.removeEventListener('keydown',help);destroy()}};
 };

 // 나일 강변. 매가 금빛 별 길을 보여 준다. 깃털 셋으로 질주를 직접 강화한다.
 window.BONileWings=function({T,scene,frame,root,api,s,reduce,bend,markText,spray}){
  const {world,group,part,sparks,destroy}=workshop(T,scene);
  const state=s.flight||(s.flight={feathers:0,air:0,flights:0,gain:0});
  const bronze=0xa64b13,teal=0x069394,night=0x193154,gold=0xffba27,pale=0xfff5ac;
  const falcon=group(world),rider=group(frame,0,1.71,.42),blades=[],covers=[];
  const head=group(falcon,0,.073,-.445);
  part(falcon,p=>{
   p(0,0xa9471c,0,0,.084,.236,.191,.628,.022);
   p(0,0xffdd93,0,-.06,.051,.225,.187,.56);
   p(0,0x613129,0,.079,.115,.198,.137,.433);
   for(let i=-3;i<=3;i++){
    p(0,0x773121,i*.047,.048,.614,.064,.03,.344,-.09,i*.127);
    p(0,0xffc757,i*.078,.076,.87,.051,.027,.091,-.09,i*.127);
   }
  });
  part(head,p=>{
   p(0,0xffe097,0,0,0,.205,.178,.236);
   p(0,0x401d27,0,.06,-.008,.211,.164,.226);
   p(2,gold,0,-.007,-.233,.079,.26,.09,-1.4);
   p(0,night,0,-.037,-.328,.041,.063,.043);
   for(const side of [-1,1]){
    p(0,0x3a1a26,.14*side,-.02,-.108,.063,.078,.117,-.83);
    p(0,gold,side*.163,.059,-.151,.039,.042,.043);
    p(0,0x050d18,side*.177,.062,-.172,.031,.03,.028);
   }
  });
  // Curved primaries and layered coverts hinge at wrist and shoulder.
  function wing(parent,side,isLight){
   const arm=group(parent,side*.137,0,0),wrist=group(arm,side*.74,.04,-.124);
   part(arm,p=>{
    p(0,isLight?night:bronze,side*.36,0,.007,.504,.094,.294,0,side*.18);
    for(let j=0;j<9;j++){
     const x=side*(.082+j*.077),h=.008*sin(j*.57);
     p(0,isLight?teal:0x58292a,x,h,.202-j*.022,.105,.044,.392,-.142,side*-.276);
     p(0,isLight?gold:j%2?0xeeb149:0xab581e,x,.04+h,.173-j*.026,.096,.024,.234,-.14,side*-.276);
     p(0,isLight?pale:0xf99939,x,.078+h,-.12-j*.021,.066,.047,.114);
    }
   });
   part(wrist,p=>{
    for(let i=0;i<9;i++){
     const x=.23+i*.064,z=.43-i*.069,k=.41+i*.038,a=(.92-i*.072)*side;
     p(0,isLight?gold:0x321d26,side*x,0,z,k,.034,.08,.07,-a,.04);
     p(0,isLight?0xffe88b:0xb1551d,side*(x-.09),.028,z-.045,k*.76,.033,.067,.07,-a,.04);
     p(0,isLight?teal:0xe09d46,side*(x-.14),.046,z-.089,k*.52,.027,.055,.07,-a,.04);
     if(i%2===0)p(0,isLight?pale:0xf8bb59,side*(x+.34),.009,z+.17-i*.014,.079,.027,.038,.09,-a);
    }
   });
   return {arm,wrist,side};
  }
  for(const side of [-1,1]){
   blades.push(wing(falcon,side,false));
   const a=wing(rider,side,true);a.arm.position.x=side*.51;covers.push(a);
  }
  const arch=group(world);
  part(arch,p=>{
   p(3,0xe58c29,0,2.18,0,1.566,2.28,1);
   p(3,pale,0,2.18,0,1.493,2.192,1);
   for(const side of [-1,1]){
    for(let j=0;j<7;j++){
     const z=side*(1.59+j*.077),h=2.75+j*.27;
     p(0,j%2===0?teal:night,z,h,0,1.078-j*.038,.194,.113,0,0,side*(.42+j*.057));
     p(0,j%2?gold:pale,z,h+.047,.064,1.054-j*.038,.083,.08,0,0,side*(.42+j*.057));
    }
    p(0,night,1.46*side,1.58,0,.134,.973,.139,0,0,-.17*side);
    p(0,gold,1.46*side,1.58,.057,.099,.961,.154,0,0,-.17*side);
   }
   p(0,gold,0,4.445,0,.496,.496,.17);p(0,night,0,4.445,.129,.39,.39,.112);
   p(4,pale,0,4.445,.235,.376,.376,.059,0,0,PI/4);
  },true);
  const spark=sparks(108,0xffce54,204),wind=sparks(92,0x87fffd,241);
  const key=root.querySelector('.rw-sprint');
  const eligible=row=>row&&row.id%2===0&&row.items.some(it=>it[1]==='star');
  let swoop=0,go=0;
  function take(row,success){
   if(!eligible(row)||!success||state.air>0)return;
   if(state.feathers>=3)return;
   state.feathers++;state.gain=.75;
   if(state.feathers===3){s.charge=0;api.fx('win');markText('깃털 셋! 질주를 눌러 날아 봐!')}
   else markText('황금 깃털  '+state.feathers+'/3');
  }
  function launch(){
   if(state.feathers!==3||state.air>0)return false;
   state.air=4.15;state.feathers=0;state.flights++;
   s.power=4.15;s.slow=0;s.charge=6.9;s.stumble='';s.cool=0;s.jump=0;
   s.gap=max(0,s.gap-5);api.add(42);api.fx('win');spray(39,true);markText('황금 날갯짓! +42');
   return true;
  }
  function lift(dt){
   state.air=max(0,state.air-dt);
   state.gain=max(0,state.gain-dt);
   go=smooth((4.15-state.air)/.48)*smooth(state.air/.61);
   return go*(reduce?1.08:1.59+.16*sin(state.air*5));
  }
  function render(t,dt,here,ratio){
   const row=s.rows.find(a=>!a.passed&&eligible(a));
   const star=row?.items.find(it=>it[1]==='star');
   const lane=star?.[0]*2.86||0,dist=row?.d-s.d;
   const flight=state.air>0;
   const u=reduce?0:t;
   // Alternate feather pickups are already framed by the playable solar ring.
   arch.visible=!!star&&(!s.courier||row.id%4!==0)&&dist>1&&dist<55&&!flight&&state.feathers<3;
   if(arch.visible){
    arch.position.set(bend(row.d)-here+lane,0,-dist);
    arch.rotation.y=-atan2(bend(row.d+.5)-bend(row.d-.5),1);
    arch.scale.setScalar(.98+.019*sin(u*4));
   }
   const near=star?smooth((36-dist)/21)*smooth(dist/9):0;
   const side=(row?.id||0)%4===2?1:-1;
   const z=5.3+4.7*near+3.18*sin(.6*u);
   swoop+=((near*lane+(1-near)*(2.96*side+sin(1.57*u)))-swoop)*(1-exp(-dt*3.4));
   const dive=state.gain>0?state.gain*.76:0;
   falcon.position.set(bend(s.d+z)-here+swoop,4.81+cos(.93*u)*.59+go*.57+1.21*near-dive,-z);
   falcon.visible=t>1.25||reduce;
   falcon.rotation.set(.17*sin(u*1.45),.219*sin(u*.9),.226*sin(u*1.61));
   falcon.scale.setScalar((.24+.76*smooth((t-1.25)/.61))*(ratio<.86?1.17:1.04));
   head.rotation.y=.52*sin(1.5*u);
   rider.visible=flight;rider.scale.setScalar(go*1.36);
   for(const {arm,wrist,side} of blades){
    const a=u*8.5,snap=.31+.69*sat(cos(.86*u)+.23);
    arm.rotation.z=side*(.22+snap*.6*sin(a));wrist.rotation.z=side*(.14+snap*.41*sin(a-.933));
   }
   for(const {arm,wrist,side} of covers){
    arm.rotation.z=side*(.31+.45*sin(9*u));wrist.rotation.z=side*(.14+.28*sin(9*u-.94));
   }
   spark(arch.visible?.94:0,(p,i,f)=>{
    const k=TAU*f+u*1.4;
    p.setXYZ(i,arch.position.x+1.56*cos(k),2.2+2.27*sin(k),-dist+(i*.573+u)%1*1.42);
   });
   wind(go,(p,i,f)=>{
    const k=(u*1.19+f)%1;
    p.setXYZ(i,s.x+(i%2?1:-1)*(2.23+k*.72+.19*cos(i*21)),2.23+go+sin(i*3.1)+k,k*12);
   });
   if(state.feathers===3&&!flight){
    key.textContent='날아라';key.classList.add('wing-ready');
   }else if(flight){
    key.textContent='비행 '+Math.ceil(state.air);key.classList.remove('wing-ready');
   }else key.classList.remove('wing-ready');
  }
  return {take,launch,lift,render,destroy};
 };

})();

