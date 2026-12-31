/* River-course objects. Boat motion, collisions and scoring belong to the game.
   One instanced draw per visible kind, one for foam, one for all sparks. */
(function(){
 'use strict';
 window.BOYardCargo=function(T,scene){
  const {sin,cos,PI,abs,min,max,floor,sqrt,pow}=Math,tau=2*PI,V=(...a)=>new T.Vector3(...a);
  let seed=18353;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const root=new T.Group();scene.add(root);root.name='Nile · golden water lilies';
  const clock={value:0},dusk={value:0},disposeList=[],own=x=>(disposeList.push(x),x);
  const material=own(new T.ShaderMaterial({
   side:T.DoubleSide,fog:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock,dusk},
   vertexShader:`
    #include <fog_pars_vertex>
    attribute vec3 tint;attribute float surface;
    uniform float clock,dusk;
    varying vec3 col;varying float tag;varying vec3 local;
    void main(){
     vec3 p=position;
     float tag0=surface;
     float phase=clock*4.7+instanceMatrix[3].z;
     if(tag0>4.5){
      float u=clamp((abs(p.x)-1.76)*1.34,0.,1.);
      p.z+=u*(.183*sin(phase-u*7.+p.y*3.)+.035*cos(phase*2.3-u*14.));
      p.y+=.049*u*sin(u*6.-phase);
     }
     vec4 world=modelMatrix*instanceMatrix*vec4(p,1.);
     vec4 mvPosition=viewMatrix*world;
     vec3 n=normalize(mat3(modelMatrix*instanceMatrix)*normal);
     vec3 l=normalize(vec3(-.46,.83,.29)),eye=normalize(cameraPosition-world.xyz);
     float light=.62+.33*max(0.,dot(n,l))+.11*n.y;
     float edge=pow(max(0.,1.-abs(dot(n,eye))),2.3);
     vec3 gold=vec3(1.,.862,.53);
     col=tint*vec3(1.+.08*dusk,1.-.132*dusk,1.-.19*dusk)*light;
     col+=vec3(.079,.133,.196)*edge;
     if(tag0>.5&&tag0<1.5){
      float shine=pow(max(0.,dot(n,normalize(eye+l))),16.);
      col=tint*(.8+.32*light)+gold*(.18*edge+.79*shine+.04*sin(p.y*21.+phase));
     }
     if(tag0>2.5&&tag0<3.5)col=tint*(1.+.14*sin(phase+p.z*5.));
     if(tag0>4.5)col*=1.+.165*sin(phase-abs(p.x)*10.+p.y*2.);
     local=p;tag=surface;
     gl_Position=projectionMatrix*mvPosition;
     #include <fog_vertex>
    }`,
   fragmentShader:`
    #include <fog_pars_fragment>
    varying vec3 col;varying float tag;varying vec3 local;
    float hash(vec2 s){return fract(sin(dot(s,vec2(12.99,78.233)))*4375.5);}
    void main(){
     vec3 rgb=col;
     if(tag>1.5&&tag<2.5){
      float h=local.y+local.z*.428;
      float bark=sin(h*150.+sin(local.x*9.+h*18.)*.7);
      rgb*=.99+.062*bark+.105*(hash(floor(vec2(local.x*14.,h*149.)))-.45);
     }
     if(tag>3.5&&tag<4.5){
      vec2 q=local.xy+local.z*vec2(.875,.65);
      float chip=hash(floor(q*74.));
      rgb*=.977+.119*chip+.046*sin(59.*local.y+local.x*9.);
      rgb=mix(rgb*vec3(.43,.535,.7),rgb,smoothstep(.046,.145,local.y+.018*chip));
     }
     gl_FragColor=vec4(rgb,1.);
     #include <fog_fragment>
    }`
  }));
  const amber=0xf8920c,gold=0xffc138,lemon=0xfff597,azure=0x139eae,navy=0x123552,coral=0xd62c21;
  const box=new T.BoxGeometry(),crystal=new T.OctahedronGeometry(1),stone=new T.DodecahedronGeometry(1),
   cylinder=new T.CylinderGeometry(1,1,1,10),twig=new T.CylinderGeometry(.6,1,1,6),ring=new T.TorusGeometry(1,.058,5,27);
  const pos=V(),scale=V(),normal=V(),axis=new T.Quaternion(),mat4=new T.Matrix4(),nm=new T.Matrix3(),e=new T.Euler(),up=V(0,1,0),dir=V();
  function batch(){
   const verts=[],norm=[],color=[],code=[],id=[];
   function put(g,c,k,x,y,z,a,b,d,rx=0,ry=0,rz=0){
    if(rx!==null)axis.setFromEuler(e.set(rx,ry,rz));
    mat4.compose(pos.set(x,y,z),axis,scale.set(a,b,d));nm.getNormalMatrix(mat4);
    const at=g.attributes,q=g.index,start=verts.length/3;
    for(let i=0;i<at.position.count;i++){
     pos.fromBufferAttribute(at.position,i).applyMatrix4(mat4);verts.push(pos.x,pos.y,pos.z);
     normal.fromBufferAttribute(at.normal,i).applyMatrix3(nm).normalize();norm.push(normal.x,normal.y,normal.z);
     color.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255);code.push(k);
    }
    for(let j=0;j<(q?q.count:at.position.count);j++)id.push(start+(q?q.getX(j):j));
   }
   function rod(c,k,from,to,r,g=cylinder){
    const a=V(...from),b=V(...to);dir.subVectors(b,a);const l=dir.length();
    axis.setFromUnitVectors(up,dir.normalize());a.lerp(b,.5);
    put(g,c,k,a.x,a.y,a.z,r,l,r,null);
   }
   function tri(c,k,a,b,d){
    const i=verts.length/3;id.push(i,i+1,i+2);
    normal.crossVectors(dir.subVectors(b,a),pos.subVectors(d,a)).normalize();
    for(const v of [a,b,d]){verts.push(v.x,v.y,v.z);norm.push(normal.x,normal.y,normal.z);color.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255);code.push(k)}
   }
   function geom(){
    const g=own(new T.BufferGeometry());
    for(const [name,arr,n] of [['position',verts,3],['normal',norm,3],['tint',color,3],['surface',code,1]])g.setAttribute(name,new T.Float32BufferAttribute(arr,n));
    g.setIndex(id);g.computeBoundingSphere();return g
   }
   return {put,rod,tri,geom};
  }
  function lotus(){
   const {put,tri,geom}=batch();
   // Triangular folds give the petals different highlights as the flower turns.
   for(let j=0;j<3;j++){
    const n=j===1?10:7;
    for(let i=0;i<n;i++){
     const a=i*tau/n+j*.42;
     const p=(r,y,l=0)=>V(r*cos(a)-l*sin(a),y+.22,r*sin(a)+l*cos(a));
     const root=p(.061,.046),left=p([.344,.314,.186][j],[.023,.121,.246][j],.122),
      right=p([.344,.314,.186][j],[.023,.121,.246][j],-.122),
      tip=p([.56,.492,.285][j],[.118,.306,.494][j]),mid=p([.322,.3,.179][j],[.097,.173,.314][j]);
     tri(j?amber:0x096764,1,root,left,mid);tri(j?0xffb72a:0x11a080,1,root,mid,right);
     tri(j?gold:0x13b096,1,mid,left,tip);tri(j?lemon:0x93da50,1,mid,tip,right);
    }
   }
   put(crystal,gold,1,0,.635,0,.218,.341,.218,0,.47);
   put(crystal,lemon,3,0,.653,0,.173,.279,.173,0,1.257);
   put(ring,lemon,1,0,.632,0,.213,.213,.213,PI*.5);
   return geom()
  }
  function wood(){
   const {put,rod,geom}=batch();
   const sample=(x,y=0,z=0)=>[x,.174+x*.071+y,x*.14+z];
   const x0=-.927,x1=.878;
   rod(0x93461b,2,sample(x0),sample(x1),.302);
   for(let i=0;i<16;i++){
    const a=tau*i/16,sy=sin(a)*.269,sz=cos(a)*.269;
    rod([0x68301f,0x95431b,0xb86229,0x804126][i%4],2,sample(x0-rand()*.053,sy,sz),sample(x1+.023+rand()*.117,sy,sz),.061);
   }
   for(const u of [-1,1]){
    const x=u===1?x1:x0;
    for(const [i,c] of [0xe9a25d,0xa95829,0xf6bf7b,0xbc6c34,0xe8aa69,0x8d472a].entries()){
     rod(c,0,sample(x),sample(x+u*(.024+i*.0014)),.262-i*.042)
    }
   }
   const knot=sample(-.24,.378,.115);
   rod(0x8e4721,2,sample(-.01),knot,.121,twig);
   rod(0x6d3a1a,2,knot,[-.36,.691,.14],.076,twig);
   rod(0xeab975,0,[-.36,.691,.14],[-.382,.708,.141],.042);
   rod(0xa86329,2,knot,[-.523,.614,.206],.05,twig);
   rod(0x8b3d23,2,sample(.48,.12,.022),sample(.76,.408,.18),.09,twig);
   rod(0xf0b063,0,sample(.76,.408,.18),sample(.78,.426,.18),.051);
   for(let i=0;i<4;i++)put(crystal,i%2?0x5d872c:0x8eaa3c,0,-.532+i*.028,.641+i*.012,.209,.043,.113,.028,.43*i,0,i*.89);
   return geom();
  }
  function rock(){
   const {put,rod,geom}=batch();
   for(const [i,q] of [[-.09,.203,0,.75,.802,.633],[.574,.12,.228,.46,.416,.381],[-.646,.087,.226,.405,.376,.443],[.084,.093,.54,.392,.224,.27],[-.714,.053,-.333,.37,.2,.24]].entries()){
    put(stone,[0x8c5b48,0xb87d5f,0x996050,0x784a45,0xcd9361][i],4,...q,.097+i*.37,.41*i,.13*(i-1))
   }
   for(let i=0;i<12;i++){
    const a=i*2.4,x=.734+.212*cos(a),z=-.321+.187*sin(a),h=.47+rand()*.59;
    rod(i%2?0x84a936:0x457432,0,[x,-.01,z],[x+.16*cos(a),h*.68,z+.23*sin(a)],.024,twig);
    if(i%3===0)rod(0xc99a3d,0,[x+.16*cos(a),h*.68,z+.23*sin(a)],[x+.21*cos(a),h,z+.27*sin(a)],.04,twig)
   }
   return geom();
  }
  function boost(){
   const {put,tri,geom}=batch();
   put(box,navy,0,0,.032,0,1.957,.066,2.651);
   for(const s of [-1,1]){
    for(let j=0;j<6;j++)put(box,j%2?0x159dff:0x55ffff,3,s*.957,.09,1.094-j*.442,.085,.05,.391);
    for(let i=0;i<3;i++){
     const z=-1.211+i*.763;
     for(let j=0;j<2;j++){
      const y=.076+.011*j,x=(.79-.118*j)*s,b=z+.091*j;
      const a=V(0,y,b),r=V(x,y,b+.44),m=V(x,y,b+.723-.12*j),l=V(0,y,b+.286-.12*j);
      const c=j?0xedffff:0x00b4ff;
      tri(c,3,a,r,m);tri(c,3,a,m,l)
     }
    }
   }
   return geom()
  }
  function gate(){
   const {put,rod,tri,geom}=batch();
   for(const u of [-1,1]){
    const x=u*1.725;
    put(cylinder,navy,0,x,2.05,0,.142,4.29,.142);
    for(const y of [.15,.29,.8,3.52,3.64,3.73,4.07,4.21])put(cylinder,gold,1,x,y,0,y<.4?.226:.181,.074,y<.4?.226:.181);
    put(cylinder,azure,0,x,.557,0,.18,.408,.18);
    put(crystal,gold,1,x,4.45,0,.176,.316,.176);
    for(let i=0;i<4;i++)put(crystal,lemon,1,x,1.22+i*.578,.148,.058,.146,.036);
    // Cloth folds use local position, so each bank has a different phase.
    const f=(i,j)=>V(x+u*(.051+.881*i/12),3.879-2.037*j-.245*abs(i/6-1)*j+.045*sin(i*.48),.076);
    for(let i=0;i<12;i++){
     for(const [a,b,c] of [[0,.047,gold],[.047,.925,i===0||i===11?gold:coral],[.925,.963,lemon],[.963,1,0x9d1d17]]){
      const l=f(i,a),r=f(i+1,a),d=f(i,b),k=f(i+1,b);tri(c,5,l,r,d);tri(c,5,r,k,d)
     }
    }
    for(let i=0;i<2;i++){
     const a=3.235-.71*i,x0=x+u*.483;
     tri(gold,5,V(x0-.257,a,.089),V(x0+.257,a,.089),V(x0,a-.294,.089));
     tri(lemon,5,V(x0-.257,a,.089),V(x0+.257,a,.089),V(x0,a+.286,.089));
    }
    rod(amber,1,[x,4.04,0],[x+u*1.008,4.04,0],.046)
   }
   put(box,navy,0,0,3.963,0,3.62,.304,.364);
   for(const y of [3.822,4.117])put(box,gold,1,0,y,0,3.866,.073,.438);
   for(let i=0;i<18;i++)put(box,i%2?azure:gold,1,-1.587+i*.1867,3.972,.185,.102,.102,.057,0,0,PI/4);
   put(cylinder,gold,1,0,4.182,.239,.364,.14,.364,PI*.5);
   put(cylinder,0xe14421,1,0,4.182,.326,.286,.073,.286,PI*.5);
   put(crystal,lemon,1,0,4.182,.369,.109,.212,.057);
   for(let i=0;i<10;i++){
    const a=i*PI/9;put(crystal,gold,1,.442*cos(a),4.182+.442*sin(a),.235,.038,.104,.023,0,0,a-PI/2)
   }
   return geom()
  }
  const geometries={lotus:lotus(),log:wood(),rock:rock(),boost:boost(),arch:gate()};
  for(const g of [box,crystal,stone,cylinder,twig,ring])g.dispose();
  const foamPlane=own(new T.PlaneGeometry(2,2).rotateX(-PI/2));
  const foam=own(new T.ShaderMaterial({
   uniforms:{clock},transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:`varying vec2 p;varying float phase;
    void main(){p=position.xz;phase=instanceMatrix[3].z;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 p;varying float phase;uniform float clock;
    void main(){
     float q=clock*3.+phase,a=atan(p.y,p.x);
     float r=length(p)+.019*sin(8.*a-q)+.017*sin(12.*a+q);
     float ripple=pow(.5+.5*sin(r*50.-q*2.),4.);
     float shell=1.-smoothstep(.47,.98,r);
     float w=smoothstep(.36,.53,r)*shell*ripple*(.66+.32*sin(a*4.-q));
     gl_FragColor=vec4(mix(vec3(.017,.154,.227),vec3(.899,.997,1.),smoothstep(.22,.56,r)),shell*.49+w*.54);
    }`
  }));
  const shine=own(new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
   vertexShader:`attribute vec4 energy;varying vec4 col;varying vec2 p;
    void main(){
     p=position.xy;col=energy;
     vec4 view=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
     view.xy+=p*instanceMatrix[0].x;
     gl_Position=projectionMatrix*view;
    }`,
   fragmentShader:`varying vec4 col;varying vec2 p;
    void main(){
     float d=dot(p,p),k=exp(-5.*d);
     vec2 a=abs(p);float star=pow(max(0.,1.-min(a.x,a.y)*10.-max(a.x,a.y)*.81),2.);
     gl_FragColor=vec4(col.rgb,abs(col.a)*(col.a<0.?k:k*.46+star));}`
  }));
  let carriers=[],kinds={},ripples,flares,items=[],capacity=0,dead=false;
  function release(){
   for(const m of carriers){
    root.remove(m);m.dispose?.();
    if(m===flares)m.geometry.dispose()
   }
   carriers=[];kinds={};capacity=0
  }
  function pool(g,m,n){
   const obj=new T.InstancedMesh(g,m,n);
   obj.instanceMatrix.setUsage(T.DynamicDrawUsage);obj.count=0;obj.frustumCulled=false;
   carriers.push(obj);root.add(obj);return obj
  }
  function set(list){
   if(dead)return;
   items=Array.isArray(list)?list:[];
   for(const m of carriers)m.count=0;
   if(capacity>=items.length)return;
   release();
   capacity=max(16,items.length);
   for(const [k,g] of Object.entries(geometries))kinds[k]=pool(g,material,capacity);
   ripples=pool(foamPlane,foam,2*capacity);ripples.renderOrder=1;
   const sparks=new T.PlaneGeometry(2,2),n=capacity*18;
   sparks.setAttribute('energy',new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage));
   flares=pool(sparks,shine,n);flares.renderOrder=4;
  }
  function send(obj,x,y,z,size,sx=0,sy=0,sz=0,h=size,d=size){
   axis.setFromEuler(e.set(sx,sy,sz));mat4.compose(pos.set(x,y,z),axis,scale.set(size,h,d));obj.setMatrixAt(obj.count++,mat4)
  }
  const beam=(x,y,z,r,c,a)=>{
   flares.geometry.attributes.energy.setXYZW(flares.count,(c>>16)/255,((c>>8)&255)/255,(c&255)/255,a);
   send(flares,x,y,z,r)
  };
  function splash(x,y,z,t,h,c){
   const u=1-h;
   beam(x,y+.13,z,.82*h+.275,c,-.52*h);
   for(let i=0;i<15;i++){
    const a=i*2.4+t*.5,r=(.15+u)*(1+.27*cos(i*7.2));
    beam(x+cos(a)*r,y+u*(2.7+sin(i*6.7)-2.32*u),z+sin(a)*r,.069+.118*h,i%4?c:0xffffff,h)
   }
  }
  function update(dt,t,state={}){
   if(dead||!capacity)return;
   const distance=state.distance||0,still=!!state.quiet;
   for(const obj of carriers)obj.count=0;
   const s=clock.value=still?0:t;dusk.value=state.sunset||0;
   for(const item of items){
    const {kind,x,z}=item,hit=min(1,max(0,item.hit||0)),o=kinds[kind];
    if(!o||-z-distance>62||-z-distance< -9||(!item.active&&!hit&&item.active!==undefined))continue;
    const a=z*.82+s*2.14,u=sin(a),v=cos(a),coin=kind==='lotus',pad=kind==='boost',gate=kind==='arch',obstacle=kind==='log'||kind==='rock';
    if(hit){
     if(!still)splash(x,coin?.55:.18,z,s,hit,coin||gate?0xffcf56:pad?0x1edfff:0xbdefff);
     if(!gate||!item.active)continue;
    }
    if(coin){
     const y=.092+.096*u;
     send(o,x,y,z,1,.064*v,.6*s+.071*z,.047*u);
     beam(x,y+.697,z+.063,1.029,0xff9d0b,-.37);
     beam(x,y+.84,z+.058,.389,0xffed8e,-.39);
     for(let i=0;i<6;i++){
      const b=i*2.4+s*1.66+z,q=.5+.5*sin(a+i*4.2);
      beam(x+cos(b)*.512,y+.31+.816*q,z+.506*sin(b),.062+.166*q,0xffdc64,.92*q)
     }
     send(ripples,x,.026,z,.882)
    }else if(gate){
     // Open both standards as the bow crosses. Keep the camera clear for an immediate turn.
     const f=min(1,max(0,(distance+z+.68)/2.4)),spread=1+1.86*f*f*(3-2*f);
     if(still&&distance+z>.31)continue;
     send(o,x,0,z,spread,0,0,0,1,1);
     for(const side of [-1,1]){
      send(ripples,x+side*1.725*spread,.037,z,.67);
      beam(x+side*1.725*spread,4.45,z,.52,0xffae2b,-.36)
     }
     beam(x,4.188,z+.4,.408,0xffdf63,.73)
    }else if(pad){
     send(o,x,.024+.017*u,z,1);
     for(let i=0;i<3;i++){
      const y=.218+sin(i+a)*.128;
      beam(x,.1,z+.81-i*.772,.817,0x04adff,-y*1.7);
      beam(x-.97,.127,z+.81-i*.772,.389,0x04cfff,-y*1.6);
      beam(x+.97,.127,z+.81-i*.772,.389,0x04cfff,-y*1.6)
     }
    }else if(obstacle){
     if(kind==='log')send(o,x,.037+.049*u,z,1,.056*u,.082*v,.061*v);
     else send(o,x,0,z,1,0,.132*sin(z*.29),0);
     send(ripples,x,.037,z,1.56,0,-.079,0,1,kind==='rock'?1.38:.865)
    }
   }
   for(const obj of carriers){
    obj.visible=obj.count>0;
    if(obj.visible)obj.instanceMatrix.needsUpdate=true;
   }
   if(flares.count)flares.geometry.attributes.energy.needsUpdate=true
  }
  function dispose(){
   if(dead)return;
   dead=true;release();items=[];scene.remove(root);
   for(const r of disposeList)r.dispose()
  }
  return {set,update,dispose}
 };
})();
