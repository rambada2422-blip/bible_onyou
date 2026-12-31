/* The cargo skiff is in metres. The caller owns world position and heading.
   The floating child frame faces +Z, the hull and the course face -Z. */
(function(){
'use strict';
window.BOYardBoat=function(T,scene,kid){
 const {sin,cos,sqrt,pow,abs,max,min,PI,acos}=Math,tau=PI*2,clamp=x=>max(0,min(1,x)),V=(...a)=>new T.Vector3(...a);
 const group=(p)=>{const o=new T.Group();p.add(o);return o};
 const root=group(scene),craft=group(root),body=group(craft),materials=new Set();
 root.name='Nile • cedar skiff';
 const names=['choeon','hyu','onwoo'],id=names.includes(kid)?kid:names[kid]||names[0],child=window.BO3D.models.trioKid(id,{lite:false});
 const {rig,arms,legs,chest,props,head}=child.parts,H=child.size.height,s=1.60/H,face=child.group.getObjectByName('trio-face');
 body.rotation.y=PI;body.position.set(.074,0,.23);body.add(child.group);child.group.scale.setScalar(s);
 Object.values(props).forEach(o=>o.visible=false);child.express('attentive');
 const dark=0x502313,wood=0xb45325,light=0xf99743,cream=0xfff1c7,blue=0x083a63,
  green=0x038d89,mint=0x1de2bd,red=0xd32a24,sun=0xfad446,gold=0xe99224,ink=0x172e44;
 const finish=m=>{materials.add(m);return m};
 const surface=finish(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x3e2d1a,shininess:32}));
 surface.onBeforeCompile=sh=>{
   sh.vertexShader='varying vec3 cedar;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n cedar=position;');
   sh.fragmentShader='varying vec3 cedar;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float a=cedar.x*183.+cedar.y*271.+sin(cedar.z*7.4+cedar.y*14.)*1.9+4.*cedar.z;
    float splinter=.063*sin(a)+.047*cos(a*2.5+cedar.z*3.1)+.038*sin(a*5.1+cedar.y*31.);
    diffuseColor.rgb*=1.+splinter;
   `);
 };
 const batch=()=>{
  const p=[],n=[],c=[],col=new T.Color(),e=V(),f=V();
  function tri(a,b,d,k){
   col.setHex(k);let N=e.subVectors(b,a).cross(f.subVectors(d,a)).normalize();
   for(const v of [a,b,d]){p.push(v.x,v.y,v.z);n.push(N.x,N.y,N.z);c.push(col.r,col.g,col.b)}
  }
  function quad(a,b,d,h,k){tri(a,b,d,k);tri(a,d,h,k)}
  function add(g,x,y,z,k,q){
   if(q)g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(q));g.translate(x,y,z);
   col.setHex(k);const P=g.attributes.position,N=g.attributes.normal,I=g.index?.array,m=I?I.length:P.count;
   for(let j=0;j<m;j++){let i=I?I[j]:j;p.push(P.getX(i),P.getY(i),P.getZ(i));n.push(N.getX(i),N.getY(i),N.getZ(i));c.push(col.r,col.g,col.b)}
   g.dispose()
  }
  const box=(x,y,z,w,h,d,k,q)=>add(new T.BoxGeometry(w,h,d),x,y,z,k,q);
  function line(a,b,r,k,R=r,m=7){
   const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),V().subVectors(b,a).normalize());
   add(new T.CylinderGeometry(R,r,a.distanceTo(b),m),.5*(a.x+b.x),.5*(a.y+b.y),.5*(a.z+b.z),k,q)
  }
  const orb=(x,y,z,a,b,d,k)=>add(new T.SphereGeometry(1,10,7).scale(a,b,d),x,y,z,k);
  function bake(parent){
   const g=new T.BufferGeometry();for(const [name,data] of [['position',p],['normal',n],['color',c]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
   const model=new T.Mesh(g,surface);parent.add(model);return model
  }
  return {tri,quad,add,box,line,orb,bake}
 };
 const hull=batch(),{quad,box,line,orb}=hull;
 const width=z=>.823*(1-.952*pow(abs(z/1.96),2.71)),rise=z=>.473+pow(abs(z/1.96),3.07)*(z>0?.249:.452);
 const at=(z,r,y)=>V(width(z)*r,rise(z)+y,z);
 const strakes=[[-.736,.02,dark],[-.561,.675,dark],[-.392,.884,wood],[-.314,.941,red],[-.283,.965,gold],[-.243,.979,blue],[-.109,1,green],[-.078,1,gold],[-.052,1,dark],[.012,1,sun],[.012,.883,wood],[-.043,.876,blue],[-.201,.831,wood],[-.42,.714,dark]];
 for(const side of [-1,1]){
  for(let j=0;j<44;j++){
   const z=(j/22-1)*1.96,z1=(j/22-1+1/22)*1.96;
   for(let i=1;i<strakes.length;i++){const [y,r]=strakes[i-1],[v,u,k]=strakes[i];quad(at(z,r*side,y),at(z1,r*side,y),at(z1,u*side,v),at(z,u*side,v),k)}
   if(j%2===0){
    const a=at(z1,side*.946,.017);orb(a.x,a.y,a.z,.021,.012,.021,j%4?red:blue);
    const p=(t,y)=>at(z+(z1-z)*t,side*1.01,y);
    quad(p(.07,-.175),p(.86,-.226),p(1.69,-.175),p(.86,-.124),j%4?cream:mint)
   }
  }
  for(let i=0;i<21;i++){
   const z=(i-10)*.163;
   line(at(z,side*.852,-.012),at(z,side*.766,-.322),.027,i%3?light:gold)
  }
 }
 for(let i=0;i<31;i++){
  const z=(i-15)*.11,w=width(z)*1.64;
  box(0,.151,z,w,.092,.107,[0xad542b,0xe18e4a,0xd57e39,0xb7602a][i%4]);
  for(const k of [-.44,.44])orb(k*w,.198,z,.009,.003,.009,dark)
 }
 // Lotus stem and gilded prow.
 for(const side of [-1,1]){
  const h=side<0?.93:.71;
  line(V(0,h-.4,side*1.72),V(0,h+.068,side*1.93),.073,blue,.054);
  orb(0,h+.007,1.913*side,.089,.087,.079,gold);
  if(side>0){orb(0,h+.004,1.96,.072,.069,.068,blue);orb(0,h+.01,1.993,.052,.051,.048,mint)}
  if(side<0){
   for(let j=-2;j<=2;j++)line(V(0,h,-1.907),V(j*.064,h+.201-.031*abs(j),-1.92+.022*abs(j)),.058,j%2?green:mint,.003);
   orb(0,h+.12,-1.908,.069,.078,.057,sun)
  }
 }
 // Saddle plank, red woven seat and lashed cargo behind the rower.
 box(0,.43,.2,1.436,.12,.365,dark);box(0,.494,.2,1.417,.047,.37,light);
 box(0,.531,.2,1.278,.033,.369,red);
 for(const side of [-1,1]){
  for(const x of [.49,.55,.584])box(x*side,.552,.2,.021,.011,.363,cream);
  box(side*.394,.328,.2,.046,.258,.288,wood)
 }
 orb(.074,.549,.191,.222,.005,.148,0x8c1d24);orb(.074,.551,.191,.152,.005,.119,0x591a15);
 box(0,.206,.959,1.014,.02,.854,ink);box(0,.222,.959,.964,.022,.824,green);
 for(let i=0;i<3;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++){
  const x=(i-1)*.288,y=.237+k*.181,z=.781+.358*j;
  box(x,y+.078,z,.272,.157,.344,[0x963d22,0xb84f28,0xa64024][(i+k+j)%3]);
  box(x,y+.163,z,.252,.018,.325,[0xc35d2b,0xa64a27][(k+j+i)%2]);
  for(let a=0;a<10;a++)box(x+.108*sin(a*19.3),y+.173,z+.139*cos(i*7.21+a*16.3),.009,.002,.026,a%2?0x7f3415:0xe39354)
 }
 for(const k of [-1,1]){
  for(const d of [-.013,.013]){
   const x=k*.282+d;
   line(V(x,.595,.598),V(x,.595,1.318),.012,cream);
   line(V(x,.595,1.318),V(x,.207,1.347),.012,gold);
   line(V(x,.595,.598),V(x,.211,.572),.012,gold)
  }
  line(V(-.456,.584,.96+.082*k),V(.456,.584,.96+.082*k),.011,cream)
 }
 // Stern painted like a spread pair of falcon wings with a turquoise sunburst.
 for(const k of [-1,1])for(let i=0;i<8;i++){
  const a=.045+i*.061,b=a+.056,y=.597+i*.014,z=1.639-.026*i;
  const v=(x,h,t=0)=>V(x*k,h,z+t);
  quad(v(a,y-.252),v(b,y-.215),v(b,y),v(a,y-.005),[blue,green,blue,red][i%4]);
  quad(v(a,y-.103,.007),v(b,y-.104,.007),v(b,y-.048,.007),v(a,y-.056,.007),i%3?mint:sun);
  line(v(a,y-.248),v(a,y),.011,gold);line(v(a,y),v(b,y+.012,-.026),.019,sun)
 }
 for(const [r,z,c] of [[.181,1.702,gold],[.158,1.738,blue],[.124,1.757,sun],[.091,1.784,red],[.065,1.812,mint]]){
  line(V(0,.644,z-.049),V(0,.644,z),r,c,r*.966,22)
 }
 hull.bake(craft);
 const pole=batch(),oar=group(body);
 pole.line(V(0,-1.98,0),V(0,.093,0),.024,0xc96526,.027,10);
 pole.line(V(-.095,.074,0),V(.095,.074,0),.027,gold);
 for(const y of [0,-.49,-1.32,-1.42])pole.line(V(0,y-.066,0),V(0,y,0),.032,y===-.49?dark:sun);
 for(let k of [-1,1]){
  for(let i=0;i<5;i++){
   const w=[.027,.09,.119,.12,.064,0],y=-1.35-i*.14;
   pole.quad(V(0,y,.022),V(w[i]*k,y,0),V(w[i+1]*k,y-.14,0),V(0,y-.14,.022),[gold,green,blue,mint,gold][i]);
   pole.quad(V(0,y,-.022),V(w[i]*k,y,0),V(w[i+1]*k,y-.14,0),V(0,y-.14,-.022),green)
  }
 }
 pole.bake(oar);
 const a=V(),b=V(),m=V(),tip=V(),d=V(),poleDir=V(),u=V(),v=V(),w=V(),basis=new T.Matrix4(),inv=new T.Quaternion();
 function grip(arm,g){
  const {sh,el,wr,side}=arm,A=abs(el.position.y),B=abs(wr.position.y)+.038*H;
  tip.copy(g).multiplyScalar(1/s).sub(m).applyQuaternion(inv);d.subVectors(tip,sh.position);
  const length=min((A+B)*.998,max(abs(A-B)+.003,d.length()));d.normalize();
  poleDir.set(side*.82,-.73,-.41);poleDir.addScaledVector(d,-poleDir.dot(d)).normalize();
  const f=(length*length+A*A-B*B)/(2*length);
  v.copy(d).multiplyScalar(f).addScaledVector(poleDir,sqrt(max(0,A*A-f*f))).negate().normalize();
  w.copy(d).addScaledVector(v,-d.dot(v)).normalize();u.crossVectors(v,w);
  sh.quaternion.setFromRotationMatrix(basis.makeBasis(u,v,w));
  el.rotation.set(-acos(max(-1,min(1,(length*length-A*A-B*B)/(2*A*B)))),0,0);
  wr.rotation.set(0,0,0);
  g.copy(sh.position).addScaledVector(d,length).applyQuaternion(chest.quaternion).add(m).multiplyScalar(s)
 }
 // Only the wake is translucent. Its repeated curls travel away from the bow.
 const clock={value:0},velocity={value:0},fire={value:0},rudder={value:0},evening={value:0};
 const foamMat=finish(new T.ShaderMaterial({
  uniforms:{clock,velocity,fire,rudder,evening},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec2 xy;void main(){xy=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 xy;uniform float clock,velocity,fire,rudder,evening;
  void main(){
   float u=xy.y+1.57;
   float x=abs(xy.x-rudder*.029*max(0.,u-2.)*max(0.,u-2.)),v=u-clock;
   float width=min(1.,.17+.67*max(0.,u))+.2*max(0.,u-1.24);
   float waves=sin(17.*v+x*11.)*.49+cos(v*7.+x*18.)*.33+sin(28.*v-x*37.)*.18;
   float k=(width-x+waves*.095)/(.081+.071*max(0.,u));
   float lip=exp(-abs(k)*1.5)+.5*exp(-abs(k+1.35)*2.8);
   float curl=1.-smoothstep(.04,.17,abs(sin(24.*x+7.*v+2.71*waves)));
   float feather=smoothstep(-.2,.7,k)*(1.-smoothstep(3.,6.,k));
   float trail=smoothstep(2.61,4.2,u)*exp(-x*.96);
   float fac=(.95*lip+(.17+.34*waves+.63*curl)*(feather+trail))*smoothstep(.0,.85,u)*(1.-smoothstep(3.3,8.19,u));
   float pool=.44*(1.-smoothstep(.4,.91,x))*(1.-smoothstep(1.14,2.,abs(xy.y)));
   vec3 tint=mix(vec3(.66,.974,1.),vec3(1.,.803,.646),evening);
   tint=mix(tint,vec3(.19,1.,.936),fire*.55);
   gl_FragColor=vec4(mix(vec3(.025,.17,.265),tint,smoothstep(.0,.37,fac)),clamp(pool+fac*(.16+velocity*.91),.0,1.));}`
 }));
 const foam=new T.Mesh(new T.PlaneGeometry(6.8,8.33).rotateX(-PI*.5),foamMat);
 foam.position.y=.055;root.add(foam);foam.renderOrder=3;
 // Keep the shader coordinates in skiff space.
 foam.geometry.translate(0,0,2.43);
 const droplets=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),finish(new T.MeshBasicMaterial({color:0xe3ffff})),88);
 root.add(droplets);droplets.frustumCulled=false;droplets.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const q=new T.Object3D();
 const sashG=new T.BufferGeometry(),n=16,pos=new T.BufferAttribute(new Float32Array(n*3*3),3),cols=[],ind=[];
 for(let i=0;i<n;i++)for(let j=0;j<3;j++){
  const color=new T.Color(i===13?sun:j===0?0x9d1815:0xff2c18);cols.push(color.r,color.g,color.b);
  let r=i*3+j;if(j&&i)ind.push(r-4,r-3,r-1,r-3,r,r-1)
 }
 sashG.setAttribute('position',pos);sashG.setAttribute('color',new T.Float32BufferAttribute(cols,3));sashG.setIndex(ind);
 const sash=new T.Mesh(sashG,finish(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x330400})));
 sash.frustumCulled=false;sash.position.set(.05*H,head.position.y-.02*H,-.057*H);chest.add(sash);
 const tipWave=new T.Vector3();
 let bob=0,stroke=0,bank=0,disposed=false;
 function update(dt,t,state={}){
  if(disposed)return;
  dt=Math.min(.112,max(0,dt||0));
  const speed=clamp(state.speed||0),steer=max(-1,min(1,state.steer||0)),quiet=!!state.quiet,boost=clamp(state.boost||0),hit=clamp(state.hit||0);
  const move=quiet?0:speed,salute=clamp(state.salute||0),idle=1-salute;
  if(!quiet){bob+=dt;stroke+=dt*(2.23+speed*2.71+boost*1.36);clock.value+=dt*(.73+speed*3.12+boost*1.05)}
  bank+=(steer-bank)*(1-Math.exp(-dt*8.5));
  velocity.value=speed;rudder.value=bank;fire.value=boost;evening.value=state.sunset||0;
  const push=sin(stroke),catching=cos(stroke),lift=max(0,-catching);
  craft.position.y=.021+.025*sin(bob*4.15)+.017*move*cos(bob*7.4);
  craft.rotation.z=quiet?0:.021*sin(bob*2.83)-.117*bank-.027*push+.071*hit*sin(bob*22.);
  craft.rotation.x=quiet?0:.019*sin(bob*3.32)+.04*speed+.027*boost-.085*hit;
  child.update(quiet?0:dt,0);if(face?.material)materials.add(face.material);
  rig.rotation.set(0,0,0);rig.position.set(0,.64/s-legs[0].hip.position.y,0);
  for(const leg of legs){
   leg.hip.rotation.set(-1.425,0,leg.hip.position.x>0?.13:-.13);
   leg.knee.rotation.set(1.68,0,0);leg.foot.rotation.set(-.25,0,0)
  }
  chest.rotation.set((.105-.154*push+.069*hit)*idle,-.167+.221*push*idle-.081*bank,(.104+.043*catching)*idle);
  head.rotation.set(.014+.036*sin(bob*1.12),-.12+.31*bank+.052*sin(bob*1.41)-.21*salute,-.085);
  m.copy(chest.position).add(rig.position);inv.copy(chest.quaternion).invert();
  a.set(-.075-.024*lift,1.311+.063*lift,.251-.081*push);
  b.set(-.442-.136*lift,.876+.187*lift,.238-.29*push);
  if(salute>0){
   // Rest the shaft along the starboard gunwale and free the other hand to wave.
   a.set(a.x*idle-.315*salute,a.y*idle+1.02*salute,a.z*idle+.53*salute);
   b.set(b.x*idle-.451*salute,b.y*idle+.88*salute,b.z*idle+.13*salute);
   const wave=quiet?0:sin(bob*7.75);
   const greeting=tipWave;greeting.set(a.x*idle+(.39+.115*wave)*salute,a.y*idle+1.49*salute,a.z*idle+.17*salute);
   for(const arm of arms)if(arm.side>0)grip(arm,greeting);
   for(const arm of arms)if(arm.side<0)grip(arm,b);
  }else for(const arm of arms)grip(arm,arm.side<0?b:a);
  oar.position.copy(a);u.subVectors(a,b).normalize();v.set(0,0,1).addScaledVector(u,-u.z).normalize();w.crossVectors(u,v);
  oar.quaternion.setFromRotationMatrix(basis.makeBasis(w,u,v));
  for(let i=0;i<n;i++){
   const f=i/(n-1),ph=bob*7.1-6.51*f,twist=.53+.29*cos(ph*.62);
   for(let j=0;j<3;j++)pos.setXYZ(i*3+j,H*(f*(.246+bank*.17+.07*sin(ph))+.023*(j-1)*sin(twist)),H*(-f*(.219-.18*move-.055*cos(ph))+.026*(j-1)*cos(twist)),H*(-f*(.125+.261*move)+.033*(j===1?1:0)*pow(f,5)))
  }
  pos.needsUpdate=true;sashG.computeVertexNormals();
  droplets.visible=!quiet&&speed>.03;
  if(droplets.visible){
   for(let j=0;j<88;j++){
    const k=(j%2)*2-1,p=(clock.value*(.284+.127*sin(j*5.47))+j*.61803)%1;
    const spread=.19+.47*(.5+.5*sin(13.87*j)),amp=(.053+.246*spread+.077*boost)*move;
    const tip=j>72;
    const x=tip?.99+spread*p:k*(.65+.34*spread+spread*p);
    const y=.042+4*p*(1-p)*amp*(tip?1.5:1);
    q.position.set(x,y,tip?.157+push*.48+p:sin(j*13.6)*.99-.19+p*(1.81+spread));
    const radius=(.015+.027*spread)*sin(PI*p)*move*(tip?clamp(catching*4):1);
    q.scale.set(radius,.94*radius,2.11*radius);q.rotation.set(1.06*(2*p-1),k*.24,0);q.updateMatrix();droplets.setMatrixAt(j,q.matrix)
   }
   droplets.instanceMatrix.needsUpdate=true
  }
 }
 function dispose(){
  if(disposed)return;disposed=true;scene.remove(root);
  const shapes=new Set();root.traverse(o=>{if(o.geometry)shapes.add(o.geometry)});
  for(const geometry of shapes)geometry.dispose();
  for(const m of materials)m.dispose();droplets.dispose?.()
 }
 update(0,0,{});
 return {root,update,dispose}
};
})();
