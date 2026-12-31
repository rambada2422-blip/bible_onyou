/* Brick yard · an articulated explorer and palm-fibre work tools.
   Coordinates under body are in metres, forward +Z. Public root faces -Z. */
(function(){
 'use strict';
 window.BOYardHero=function(T,scene,kid){
  const {cos,sin,PI,max,min,abs,acos,hypot,sqrt,pow,exp}=Math,TAU=2*PI;
  const sat=v=>min(1,max(0,v));
  const smooth=x=>sat(x)*sat(x)*(3-2*sat(x));
  const wave=q=>sin(PI*sat(q)),lerp=(a,b,v)=>a+(b-a)*v;
  const v=(...a)=>new T.Vector3(...a);
  const quiet=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const names=['choeon','hyu','onwoo'];
  const id=names.includes(kid)?kid:names[kid]||names[0];
  const root=new T.Group(),body=new T.Group();
  root.name='Brick yard • '+id;body.rotation.y=PI;root.add(body);scene.add(root);
  const child=window.BO3D.models.trioKid(id,{lite:false});
  const actor=child.group,{head,chest,rig,arms,legs,props}=child.parts;
  const H=child.size.height,scale=1.60/H;
  actor.scale.setScalar(scale);body.add(actor);
  for(const p of Object.values(props))p.visible=false;
  const materials=new Set(),face=actor.getObjectByName('trio-face');
  const air={value:0},gust={value:0};
  // Originals are shared with the other adventures. Only decorate private copies.
  const localMats=new Map();
  actor.traverse(m=>{
   if(!m.isMesh)return;
   m.castShadow=!m.material.transparent;
   if(!['trio-cloth','trio-hair','trio-body'].includes(m.material.name))return;
   const source=m.material;
   if(!localMats.has(source)){
    const mat=source.clone(),hair=source.name==='trio-hair';
    mat.customProgramCacheKey=()=> 'brick-yard-edge-'+source.name;
    mat.onBeforeCompile=(s,gl)=>{
     source.onBeforeCompile.call(source,s,gl);
     s.uniforms.flowTime=air;s.uniforms.flowStrength=gust;
     if(hair)s.vertexShader='uniform float flowTime,flowStrength;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       float edgeFlow=smoothstep(-.024,.163,-position.y)*smoothstep(-.013,.114,-position.z+abs(position.x)*.42);
       float wave=flowTime*5.14+position.x*18.1-position.y*6.5;
       float swing=edgeFlow*(.38+.62*flowStrength);
       transformed+=swing*vec3(.018+.017*sin(wave),.027+.015*sin(wave*1.83),-.057+.014*cos(wave));
     `);
     s.fragmentShader=s.fragmentShader.replace('#include <tonemapping_fragment>',`
       vec3 faceN=normalize(normal);
       float edgeSun=pow(1.-clamp(dot(faceN,normalize(vViewPosition)),0.,1.),2.4);
       float westLight=max(0.,dot(faceN,vec3(-.67,.63,-.33)));
       gl_FragColor.rgb+=vec3(1.,.681,.33)*edgeSun*westLight*.53;
       gl_FragColor.rgb+=vec3(.046,.052,.077)*(1.-smoothstep(.1,.43,gl_FragColor.g));
       #include <tonemapping_fragment>
     `);
    };
    localMats.set(source,mat);materials.add(mat);
   }
   m.material=localMats.get(source);
  });
  // The two ribbon edges have different lengths, damping and wind response.
  const scarf=[];
  for(let row=0;row<2;row++){
   const geo=new T.BufferGeometry(),count=23,stripes=5;
   const pos=new T.BufferAttribute(new Float32Array(3*count*stripes),3).setUsage(T.DynamicDrawUsage);
   const indices=[],colors=[];
   for(let i=0;i<count;i++)for(let j=0;j<stripes;j++){
    const c=new T.Color(j===0||j===4||i===19?0xffbd53:i===18?0xffe2a1:[0xec2716,0xe34b19,0xbf2022][names.indexOf(id)]);
    const k=i*stripes+j;colors.push(c.r,c.g,c.b);
    if(j&&i)indices.push(k-6,k-5,k-1,k-5,k,k-1);
   }
   geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);
   const cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x350300});
   materials.add(cloth);
   const ribbon=new T.Mesh(geo,cloth);ribbon.frustumCulled=false;
   ribbon.position.set(-.063*H,head.position.y-.028*H,-.041*H);
   chest.add(ribbon);
   scarf.push((t,k)=>{
    for(let i=0;i<count;i++){
     const u=i/(count-1),l=u*(row?.72:.98),ph=4.7*t-u*5.91+row*.78;
     const twist=.56+.48*sin(ph*.92),s=k*.79+.21;
     for(let j=0;j<stripes;j++){
      const w=[-.031,-.026,.0,.026,.031][j]*(row?.68:.92)*(.72+.27*sin(u*2.1));
      const x=-l*(.189-.067*k+.078*s*sin(ph)+row*.06);
      const y=l*((row?-.23:-.19)+.18*k+.058*s*sin(ph+.8));
      const z=-l*(.198+.194*k+.032*s*cos(ph))+.027*u**6*(j===2?1:0);
      pos.setXYZ(i*stripes+j,H*(x+w*sin(twist)),H*(y+w*cos(twist)),H*(z+.012*cos(j*.83)*sin(ph)));
     }
    }
    pos.needsUpdate=true;geo.computeVertexNormals();
   });
  }
  // Each object below is one batch regardless of how many stems, knots or bands it has.
  let verts=[],norms=[],cols=[];
  function add(g,hex,at,rot){
   if(rot)g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(rot));
   if(at)g.translate(...at);
   const c=new T.Color(hex),p=g.attributes.position,n=g.attributes.normal;
   for(let j=0;j<(g.index?g.index.count:p.count);j++){
    const i=g.index?g.index.getX(j):j;
    verts.push(p.getX(i),p.getY(i),p.getZ(i));
    norms.push(n.getX(i),n.getY(i),n.getZ(i));cols.push(c.r,c.g,c.b);
   }
   g.dispose();
  }
  const propMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide});
  materials.add(propMat);
  function collect(name){
   const g=new T.BufferGeometry();
   for(const [a,d] of [['position',verts],['normal',norms],['color',cols]])g.setAttribute(a,new T.Float32BufferAttribute(d,3));
   const m=new T.Mesh(g,propMat);m.castShadow=true;m.receiveShadow=true;m.name=name;
   verts=[];norms=[];cols=[];body.add(m);return m;
  }
  function stem(a,b,r,R,c,n=6){
   const start=v(...a),end=v(...b),d=end.clone().sub(start);
   add(new T.CylinderGeometry(R,r,d.length(),n),c,start.lerp(end,.5).toArray(),new T.Quaternion().setFromUnitVectors(v(0,1,0),d.normalize()));
  }
  function torus(y,r,thick,c){
   add(new T.TorusGeometry(r,thick,6,32).rotateX(PI*.5),c,[0,y,0]);
  }
  function hoop(rise,R,y,c){
   const ps=[];for(let i=0;i<=16;i++)ps.push(v(0, y+rise*sin(PI*i/16),R*cos(PI*i/16)));
   add(new T.TubeGeometry(new T.CatmullRomCurve3(ps),22,.013,6,false),c);
  }
  let seed=51721;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const gold=[0xf5b844,0xc38b3e,0xe7a544,0xffd765,0xdb8d29,0xffdc8a];
  for(let i=0;i<58;i++){
   const ang=i*2.4,r=.09*sqrt(random()),x=cos(ang)*r,z=sin(ang)*r;
   const mid=[x,-.04,z],top=[x*2,.29+random()*.21,z*1.91];
   const c=gold[i%6];stem([x*1.46,-.31-random()*.069,z*1.5],mid,.008,.007,c,5);
   stem(mid,top,.007,.004,c,5);
   if(i%3===0)stem([top[0],top[1]-.082,top[2]],top,.015,.004,0xffda7c,6);
  }
  for(const y of [-.12,-.094,.094,.12])torus(y,.114,.012,abs(y)>.1?0x7f3721:0xb25924);
  const straw=collect('Field stubble');
  // Handle centred at local origin, with clay mass suspended below it.
  stem([0,-.39,0],[0,-.203,0],.137,.203,0xc67b36,30);
  for(let i=0;i<14;i++)torus(-.386+.014*i,.14+.005*i,.008,i%2?0xb55c2a:0xe09a47);
  for(let i=0;i<18;i++){
   const x=cos(i*TAU/18),z=sin(i*TAU/18);
   stem([.143*x,-.39,.143*z],[.214*x,-.19,.214*z],.006,.006,0x95502d);
  }
  torus(-.19,.209,.014,0xd99245);hoop(.19,.201,-.19,0x94502d);
  for(let i=0;i<16;i++){
   const r=.115*sqrt(random());
   add(new T.IcosahedronGeometry(.066+random()*.021,1).scale(1,.77,1),i%2?0x874023:0xab5427,[r*cos(i*2.4),-.20+random()*.031,r*sin(i*2.4)]);
  }
  const soil=collect('Clay basket');
  const profile=[[0,-.435],[.094,-.435],[.13,-.397],[.168,-.284],[.155,-.226],[.095,-.185],[.089,-.143],[.106,-.132],[.103,-.117],[.085,-.115],[.079,-.154]];
  add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),36),0x108988);
  for(const [y,r] of [[-.423,.109],[-.32,.158],[-.261,.164],[-.247,.16],[-.139,.103]])torus(y,r,.007,0xffc66a);
  stem([0,-.161,0],[0,-.151,0],.084,.084,0x65deff,30);hoop(.133,.109,-.133,0xbf7035);
  const jar=collect('Glazed water vessel');
  stem([0,-.285,0],[0,.46,0],.021,.018,0x874321,10);
  stem([0,-.291,0],[0,-.153,0],.058,.038,0xb5662e,10);
  for(const h of [.108,.131,.14,.438])torus(h,.021,.005,0xe3ab57);
  const paddle=collect('Mixing paddle');
  add(new T.BoxGeometry(.81,.082,.407),0x99502e,[0,-.164,0]);
  add(new T.BoxGeometry(.78,.042,.397),0xc38347,[0,-.119,0]);
  for(const i of [-1,1]){
   add(new T.BoxGeometry(.052,.128,.073),0x873d1f,[i*.156,-.066,0]);
   add(new T.BoxGeometry(.028,.103,.412),0xd89e48,[i*.362,-.154,0]);
   stem([i*.18,0,0],[i*.084,0,0],.033,.033,0xf0b85e,12);
  }
  stem([-.178,0,0],[.178,0,0],.029,.029,0xbf7539,12);
  const stamp=collect('Timber mould press');
  const goods=[straw,soil,jar];
  function contact(radiusX,radiusZ,strength){
   const mat=new T.ShaderMaterial({
    depthWrite:false,transparent:true,uniforms:{alpha:{value:strength}},
    vertexShader:'varying vec2 point;void main(){point=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 point;uniform float alpha;void main(){float r=dot(point,point);gl_FragColor=vec4(.078,.036,.024,max(0.,1.-smoothstep(0.,1.,r))*alpha);}'
   });
   const o=new T.Mesh(new T.PlaneGeometry(radiusX*2,radiusZ*2),mat);
   o.rotation.x=-PI*.5;body.add(o);materials.add(mat);return o;
  }
  const baseShade=contact(.47,.36,.31);baseShade.position.y=.009;
  const bootShade=legs.map(()=>contact(.125,.197,.49));
  const footQ=new T.Quaternion(),footPos=v(),chestOrigin=v(),chestInv=new T.Quaternion();
  const mat4=new T.Matrix4();
  const d=v(),pole=v(),yAxis=v(),zAxis=v(),xAxis=v(),elbow=v(),tip=v();
  // Project a grip point onto the shoulder reach sphere and rotate the elbow in
  // the plane through that point and an outward pole. No hand stretching.
  function pose(arm,grip,raised,running){
   const {sh,el,wr,side}=arm;
   const A=abs(el.position.y),B=abs(wr.position.y)+.038*H;
   tip.copy(grip).multiplyScalar(1/scale).sub(chestOrigin).applyQuaternion(chestInv);
   d.subVectors(tip,sh.position);
   const len=min((A+B)*.998,max(abs(A-B)+.003,d.length()));
   d.normalize();
   pole.set(side*(.63-.45*running),-.77+.67*raised,-.78);
   pole.addScaledVector(d,-pole.dot(d));if(pole.lengthSq()<1e-6)pole.set(1,0,0);
   pole.normalize();
   const a=(len*len+A*A-B*B)/(2*len);
   elbow.copy(sh.position).addScaledVector(d,a).addScaledVector(pole,sqrt(max(.0,A*A-a*a)));
   yAxis.subVectors(sh.position,elbow).normalize();
   zAxis.copy(sh.position).addScaledVector(d,len).sub(elbow);
   zAxis.addScaledVector(yAxis,-zAxis.dot(yAxis)).normalize();
   xAxis.crossVectors(yAxis,zAxis).normalize();
   sh.quaternion.setFromRotationMatrix(mat4.makeBasis(xAxis,yAxis,zAxis));
   el.rotation.set(-acos(max(-1,min(1,(len*len-A*A-B*B)/(2*A*B)))),0,0);
   wr.scale.set(1,1,1);wr.rotation.set(0,0,0);
   grip.copy(sh.position).addScaledVector(d,len).applyQuaternion(chest.quaternion).add(chestOrigin).multiplyScalar(scale);
  }
  // Crouch with feet counter-rotated under the shins. Preserve the existing
  // walking cycle's toe lift and lateral foot spread during the transition.
  function crouch(amount,shift){
   if(amount<.00001)return;
   for(const leg of legs){
    const {hip,knee,foot}=leg;
    footQ.copy(hip.quaternion).multiply(knee.quaternion).multiply(foot.quaternion);
    footPos.copy(foot.position).applyQuaternion(knee.quaternion).add(knee.position).applyQuaternion(hip.quaternion);
    footPos.y+=amount/scale;
    footPos.z+=shift/scale;
    const A=-knee.position.y,B=-foot.position.y;
    const vertical=hypot(footPos.x,footPos.y);
    const dist=max(.06,min(hypot(footPos.z,vertical),(A+B)*.999));
    const flex=acos(max(-1,min(1,(dist*dist+A*A-B*B)/(2*dist*A))));
    hip.rotation.set(-Math.atan2(footPos.z,vertical)-flex,0,Math.atan2(footPos.x,-footPos.y),'ZXY');
    knee.rotation.x=acos(max(-1,min(1,(dist*dist-A*A-B*B)/(2*A*B))));
    foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert().multiply(footQ);
   }
   rig.position.y-=amount/scale;rig.position.z=-shift/scale;
  }
  const hands=[v(),v()],aim=v(),axis=v();
  let last='',lastYaw=0,turn=0,disposed=false;
  function update(dt,t,state={}){
   if(disposed)return;
   dt=max(0,min(.1,dt||0));t=t||0;
   const action=state.action||'idle',p=sat(state.phase||0),k=sat(state.speed||0);
   const index=Number.isInteger(state.carry)?state.carry:-1;
   const work=action==='mix'||action==='press',take=action==='take',cheer=action==='cheer';
   const carry=index>=0&&index<3&&!work&&!cheer;
   const floor=Number.isFinite(state.toolY)?state.toolY:(action==='mix'?.41:.386);
   const yaw=root.rotation.y,angle=Math.atan2(sin(yaw-lastYaw),cos(yaw-lastYaw));lastYaw=yaw;
   const move=quiet?0:k;
   turn+=((dt?max(-1,min(1,angle/dt*.18)):0)-turn)*(1-exp(-dt*9));
   gust.value=quiet?0:sat(.37+move*.52+.46*(state.wind||0));air.value=quiet?0:t;
   const lift=take?smooth(p/.43)*(1-smooth((p-.48)/.52)):0;
   const impact=action==='press'?smooth((p-.26)/.28)*(1-smooth((p-.6)/.34)):0;
   const swinging=action==='mix'?1:0;
   const reach=work?1:0;
   const happy=cheer?wave(p):0;
   const dial=p*TAU;
   const hello=!quiet&&state.greeting?smooth(t/.44)*(1-smooth((t-1.67)/.58)):0;
   rig.position.z=0;
   if(action!==last){
    child.express(cheer||state.greeting?'smile':work||take?'attentive':'base');
    last=action;
   }
   child.update(dt,k*3.26);
   if(face?.material)materials.add(face.material);
   chest.rotation.x+=.739*lift+.672*reach+.20*impact+sin(dial)*.078*swinging-.23*happy;
   chest.rotation.z+=.15*lift+.083*swinging*cos(dial)+turn*move*.088;
   chest.rotation.y=lerp(chest.rotation.y,.08*sin(dial),reach);
   head.rotation.x+=.36*lift+.41*reach-.09*happy+.046*move;
   head.rotation.y+=turn*.21*move;
   head.rotation.z*=1-.72*max(lift,reach);
   head.rotation.z+=hello*(.087+sin(t*4.7)*.052);
   head.rotation.x-=hello*.07;
   chest.rotation.z-=hello*.046;
   const knee=.310*lift+.117*reach+.091*impact+.036*swinging*wave(p)+.075*happy*max(0,cos(dial));
   const flight=state.hop||{},jump=flight.air||0,settle=sin(PI*(flight.land||0)/.24),arc=smooth(flight.spin||0);
   const fold=quiet?0:sin(PI*arc);
   crouch(knee+.19*settle+.21*jump,knee*.41+settle*.078);
   if(jump>0){
    for(const limb of legs){limb.hip.rotation.x-=jump*(limb===legs[0]?.83:.29)+fold*.36;limb.knee.rotation.x+=jump*.51}
    head.rotation.x+=fold*.32;chest.rotation.x+=.12*jump+.23*fold
   }
   if(cheer&&!quiet)rig.position.y+=.18*wave(p)**3/scale;
   chestOrigin.copy(chest.position).add(rig.position);
   chestInv.copy(chest.quaternion).invert();
   for(const cloth of scarf)cloth(air.value,gust.value);
   for(let j=0;j<2;j++){
    const arm=arms[j],side=arm.side,point=hands[j],running=sat(k*1.34);
    const stride=legs[j].depth*scale;
    const up=running*.151+abs(stride)*.19;
    const pickup=take&&arm.side<0;
    point.set((.233-.034*running)*side,.75+up+.009*sin(air.value*2+j),.052-stride*.88+.137*running);
    if(arm.side<0&&carry)point.set(-.437,.789+.095*k+stride*.22,.077-stride*.49);
    if(pickup)point.lerp(aim.set(-.29,index===2?.449:.405,.49),lift);
    if(take&&!pickup)point.lerp(aim.set(.41,.69,-.12),lift);
    if(action==='mix'){
     const x=.178*cos(dial),z=.751+.079*sin(dial),r=side===1?.152:0;
     point.set(x*.57+side*.047,floor+.221+r+.031*sin(dial-.5),z-.139-r*.61);
    }else if(action==='press'){
     point.set(.14*side,floor+.289-.084*impact+.061*sin(dial)*wave(2*p),.664);
    }else if(cheer){
     point.lerp(aim.set(side*(.437+.076*sin(dial)),1.64+.046*cos(dial),.153),smooth(happy*1.37));
    }
    if(hello>0){
     if(side<0)point.lerp(aim.set(-.357+.121*sin(t*10.6),1.517+.046*cos(t*10.6),.15),hello);
     else point.lerp(aim.set(.163,.874,.195),hello*.9);
    }
    if(jump>0&&!work&&!take)point.lerp(aim.set(side*(.61-.28*fold),1.19+side*.25-.48*fold,.14+.13*side),jump);
    pose(arm,point,max(happy,hello),running*(arm.side<0&&carry?.16:1));
   }
   const left=arms[0].side>0?hands[0]:hands[1],right=arms[0].side<0?hands[0]:hands[1];
   for(let j=0;j<goods.length;j++){
    const obj=goods[j];
    obj.visible=carry&&index===j&&(!take||p>.39);
    if(!obj.visible)continue;
    obj.position.copy(right);
    const swing=legs[0].depth*.39;
    obj.rotation.set(j===0?-.52+swing:swing,move*turn*.17,j===0?.42:.054+turn*move*.13);
    if(take)obj.scale.setScalar(.21+.79*smooth((p-.39)/.16));else obj.scale.setScalar(1);
   }
   paddle.visible=action==='mix';
   if(paddle.visible){
    axis.subVectors(left,right).normalize();
    paddle.position.copy(right);paddle.quaternion.setFromUnitVectors(aim.set(0,1,0),axis);
   }
   stamp.visible=action==='press';
   if(stamp.visible){
    stamp.position.lerpVectors(left,right,.5);
    stamp.quaternion.setFromUnitVectors(aim.set(1,0,0),axis.subVectors(left,right).normalize());
   }
   for(let j=0;j<legs.length;j++){
    const {hip,knee,foot}=legs[j],shadow=bootShade[j];
    footPos.copy(foot.position).applyQuaternion(knee.quaternion).add(knee.position).applyQuaternion(hip.quaternion);
    footPos.add(hip.position).add(rig.position).multiplyScalar(scale);
    shadow.position.set(footPos.x,.012,footPos.z+.033);
    shadow.material.uniforms.alpha.value=.5*sat((.27-footPos.y)/.17);
   }
   const angleX=quiet?0:2*PI*arc,center=.77;
   body.rotation.set(angleX,PI,.15*jump*turn,'YXZ');
   body.position.set(0,center*(1-cos(angleX))+jump*(quiet?.25:1.13),center*sin(angleX));
   for(const shadow of bootShade)shadow.visible=jump<.01;
   baseShade.visible=jump<.01;
   baseShade.material.uniforms.alpha.value=.3-.1*happy;
  }
  function dispose(){
   if(disposed)return;
   disposed=true;root.removeFromParent?.();if(root.parent)root.parent.remove(root);
   const shapes=new Set();
   root.traverse(o=>{if(o.geometry)shapes.add(o.geometry)});
   for(const g of shapes)g.dispose();
   for(const m of materials)m.dispose();
  }
  update(0,0,{});
  return {root,update,dispose};
 };
})();
