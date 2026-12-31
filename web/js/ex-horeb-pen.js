/* 미디안 목초지의 우리. 갈대 울타리, 짠 천, 양치기 종, 등불. */
(function(){
 'use strict';
 window.BOExpPen=function({T,scene,reduce}){
  const {sin,cos,PI}=Math,tau=2*PI;
  const root=new T.Group();root.name='Horeb shepherd shelter';scene.add(root);
  let seed=4386;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const frame={value:0},nightfall={value:0},win={value:0},level={value:0};
  const timber=0x794022,heart=0xae6437,rope=0xdb9b57,canvas=0xf9dda0,
   red=0xae3820,jade=0x0f786f,blue=0x123448,gold=0xfaba38,amber=0xffdc75;
  const uniforms={shepTime:frame,shepNight:nightfall,shepWin:win,shepFill:level};
  const meshMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  meshMat.customProgramCacheKey=()=>'horeb-pen-v1';
  meshMat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader='attribute vec2 fiber;varying vec3 vWood;varying vec2 vKind;uniform float shepTime;\n'+
    shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vWood=position;vKind=fiber;
     float k=fiber.x,w=fiber.y;
     if(k>.5&&k<1.5){
      float yaw=position.x*2.37+position.y*1.1;
      float wave=sin(yaw-shepTime*4.8)*.67+sin(shepTime*7.3-yaw*2.2)*.33;
      transformed.z+=w*wave*.25;transformed.y+=w*(.116*wave+.049*sin(shepTime*3.6+position.x));
      vKind.y=wave;
     }
     if(k>3.5&&k<4.5){
      float swing=.18*sin(shepTime*3.14+sign(position.x)*.6);
      transformed.x+=swing*w;transformed.y+=w*swing*swing*.52;
     }`);
   shader.fragmentShader='varying vec3 vWood;varying vec2 vKind;uniform float shepTime,shepNight,shepWin;\n'+
    shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float k=vKind.x;
     vec2 q=vec2(vWood.x+vWood.z*.83,vWood.y);
     float sand=fract(52.982*fract(dot(floor(q*106.),vec2(.06711056,.00583715))));
     if(k<.5){
      float groove=sin(vWood.x*132.+vWood.z*119.+sin(7.*vWood.y)*1.26);
      diffuseColor.rgb*=.8+.091*groove+.18*sand;
      diffuseColor.rgb*=.61+.39*smoothstep(.01,.48,vWood.y);
     }else if(k<1.5){
      diffuseColor.rgb*=.94+.116*vKind.y+.083*sand;
      totalEmissiveRadiance+=.11*diffuseColor.rgb;
     }else if(k>1.5&&k<2.5){
      totalEmissiveRadiance+=vec3(1.,.51,.13)*(.56+shepNight*.68+.08*sin(vWood.x*4.+shepTime*9.1));
     }else if(k>4.5){
      totalEmissiveRadiance+=diffuseColor.rgb*(.32+.11*shepNight);
     }else if(k>3.5){
      float glint=pow(max(0.,sin(vWood.x*17.+vWood.z*12.+shepTime*.8)),6.);
      totalEmissiveRadiance+=vec3(1.,.7,.21)*(.1+.42*glint+.21*shepWin);
     }`);
  };
  const xyz=[],rgb=[],kinds=[];
  let pivot=0;
  function tri(a,b,c,h,k=0,gain=1){
   const r=(h>>16&255)*gain/255,g=(h>>8&255)*gain/255,l=(h&255)*gain/255;
   for(const p of [a,b,c]){
    xyz.push(p[0],p[1],p[2]);rgb.push(r,g,l);
    kinds.push(k,k===4?pivot-p[1]:p[3]||0);
   }
  }
  function quad(a,b,c,d,h,k=0,gain=1){tri(a,b,c,h,k,gain);tri(a,c,d,h,k,gain)}
  function rod(a,b,r,h,k=0,end=r,n=7){
   const vec=new T.Vector3().fromArray(a),dir=new T.Vector3().fromArray(b).sub(vec).normalize();
   const side=new T.Vector3().crossVectors(dir,Math.abs(dir.y)>.8?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
   const normal=new T.Vector3().crossVectors(dir,side);
   let u,v;
   for(let i=0;i<=n;i++){
    const t=tau*i/n;
    const p=side.clone().multiplyScalar(cos(t)).addScaledVector(normal,sin(t));
    const off=(base,R)=>[base[0]+R*p.x,base[1]+R*p.y,base[2]+R*p.z];
    const s=off(a,r),e=off(b,end);
    if(i){
     quad(u,v,e,s,h,k,.92+.08*cos(t*3));
     if(r>0)tri(a,u,s,h,k);if(end>0)tri(b,e,v,h,k);
    }
    u=s;v=e;
   }
  }
  const post=(x,y,z,dy,r,h,k=0,R=r,n=8)=>rod([x,y,z],[x,y+dy,z],r,h,k,R,n);
  // Woven canopy dyed in alternating ochre, madder and indigo stripes.
  const Z=-4.37;
  function roof(u,v){
   const a=Math.abs(2*u-1);
   return [(u-.5)*5.86,3.61-1.31*a-.21*sin(PI*a)-.18*sin(PI*v)-.048*sin(PI*u*18),Z+(v-.5)*1.96,.12*v];
  }
  for(let i=0;i<24;i++){
   const l=i/24,r=(i+1)/24,h=[blue,blue,canvas,red,red,canvas,heart,heart,blue,red,canvas,jade][i%12];
   for(let j=0;j<4;j++)quad(roof(l,j*.25),roof(r,j*.25),roof(r,(j+1)*.25),roof(l,(j+1)*.25),h,1);
   const a=roof(l,1),b=roof(r,1);
   const c=[(a[0]+b[0])*.5,(a[1]+b[1])*.5-.24,a[2],.22];
   tri(a,b,c,i%2?red:gold,1);
  }
  quad([-2.76,.02,Z-.88],[2.76,.02,Z-.88],[2.76,2.34,Z-.88],[-2.76,2.34,Z-.88],0x392337,3);
  tri([-2.76,2.34,Z-.88],[2.76,2.34,Z-.88],[0,3.6,Z-.88],red,3);
  const halos=[];
  function lantern(x,y,z){
   halos.push(x,y,z-8);
   post(x,y+.12,z,.14,.018,timber,3);
   post(x,y-.21,z,.075,.121,0x68311a,3,.15);
   post(x,y-.135,z,.286,.115,0xffbc33,2,.127);
   post(x,y+.15,z,.116,.179,0x8f4823,3,.062);
   for(let j=0;j<4;j++)post(x+.123*cos(j*PI*.5),y-.17,z+.123*sin(j*PI*.5),.34,.013,0x793321,3,.013,4);
  }
  for(const side of [-1,1]){
   for(const z of [Z-.89,Z+.86])post(side*2.68,0,z,2.5,.088,timber,0,.063);
   quad([2.68*side,0,Z-.9],[2.7*side,0,Z+.85],[2.69*side,2.31,Z+.85],[2.66*side,2.3,Z-.89],0x833522,1);
   for(let j=0;j<9;j++){
    const x=side*(2.79-.205*j);
    const fold=(u,v)=>[x-.205*side*u+v*.41*side,2.42+.081*j+.08*u-v*(2.39+.081*j+.08*u),Z+.9+.07*cos(PI*(u+j)),v*.24];
    quad(fold(0,0),fold(1,0),fold(1,1),fold(0,1),[red,heart,red,canvas,jade,blue,jade,red,canvas][j],1);
   }
   rod([side*2.65,2.31,Z+.84],[side*3.63,.04,Z+1.4],.025,rope,3);
   lantern(side*.75,2.29,Z+.73);
   rod([side*.75,2.5,Z+.73],[side*.75,3.11,Z+.73],.018,timber);
  }
  function flowers(x,z,count){
   for(let i=0;i<count;i++){
    const a=x+.62*(rand()-.5),b=z+.55*(rand()-.5),y=.23+.41*rand();
    const angle=i*2.3999,dx=cos(angle)*.17,dz=sin(angle)*.17;
    const top=[a+dx,y,b+dz];
    tri([a-.065,0,b-.03],[a+.065,0,b+.03],top,i%2?0x507c31:0x96b63d,3);
    tri([a+.02,.055,b-.042],[a-.02,.055,b+.042],[a-dx,y*.68,b-dz],i%2?0x749735:0x466a2e,3);
    if(i%3===0)continue;
    const pigment=[0xffaf28,0xfff5c8,0xc92e39,0xf47433,0x9f6bbe][i%5];
    for(let j=0;j<5;j++){
     const q=tau*j/5;
     const petal=(a,r,h)=>[top[0]+r*cos(a),y+h-.64*r*sin(a),top[2]+r*sin(a)*.87];
     quad(top,petal(q-.6,.072,.023),petal(q,.12,.04),petal(q+.6,.072,.023),pigment,5);
     tri(petal(q,.035,.028),[top[0],y+.038,top[2]],petal(q+1.257,.035,.028),0xffc844,5);
    }
   }
  }
  const stake=[];
  for(let i=0;i<=10;i++){
   const theta=PI*(i/10-.5)*1.04,x=3.58*sin(theta),z=-3.58*cos(theta);
   const end=i===0||i===10,h=end?3.44:1.14+rand()*.16;
   const u=x+rand()*.09-.045,v=z+rand()*.09-.045;
   stake.push([x,z]);
   rod([x,-.035,z],[u,h,v],end?.134:.102,i%2?timber:heart,0,end?.09:.082,8);
   post(u,h-.01,v,.11,.091,rope,3,.012);
   for(const k of [.49,.98])for(let j=-1;j<=1;j++)post(x,k+j*.044,z,.032,end?.148:.11,rope,3,end?.147:.11);
   if(i){
    const [a,b]=stake[i-1];
    for(let j=0;j<2;j++){
     const y=.48+j*.51;
     rod([a,y,b],[x,y+.023,z],.069,j?heart:timber,0,.062);
    }
    const sx=(a+x)*.5,sz=(b+z)*.5;
    rod([a,1.18,b],[sx,1,sz],.019,rope,3,.019,4);rod([sx,1,sz],[x,1.18,z],.019,rope,3,.019,4);
    tri([sx+(a-x)*.131,1.036,sz+(b-z)*.131],[sx+(x-a)*.131,1.036,sz+(z-b)*.131],[sx,.749,sz,.47],i%2?red:jade,1);
   }
   if(end||i%2)flowers(x,z,end?28:13);
   if(i===2||i===8)lantern(x,h+.164,z);
  }
  for(const side of [-1,1]){
   const x=side*3.58,z=stake[0][1];
   const hook=x-side*.461;
   rod([x+side*.18,2.78,z],[hook-side*.14,2.78,z],.052,timber);
   rod([x,2.42,z],[x-side*.32,2.78,z],.043,heart);
   rod([x,3.29,z],[x+side*1.29,3.29,z],.037,rope,3);
   function silk(u,v){
    return [x+side*(.08+1.144*u),3.286-(1.42+.33*(.5+.5*cos(u*2*PI)))*v,z+.065*sin(u*3*PI)+v*.125,v];
   }
   for(let j=0;j<10;j++)for(let i=0;i<14;i++){
    const edge=i===0||i===13||j===9||j===0;
    const diamond=Math.abs(i-6.5)+Math.abs(j-4)*1.45;
    const dye=edge?gold:diamond<1.6?canvas:diamond<3.4?gold:side===1?red:jade;
    const a=i/14,b=(i+1)/14,l=j*.1,h=(j+1)*.1;
    quad(silk(a,l),silk(b,l),silk(b,h),silk(a,h),dye,1);
   }
   for(let i=0;i<3;i++){
    const u=i*.5,a=silk(u,1);
    tri(a,[a[0]-.049,a[1]-.17,z+.112,1],[a[0]+.049,a[1]-.17,z+.112,1],gold,1);
   }
   lantern(x,1.382,z+.113);
   pivot=2.78;
   post(hook,2.46,z,.317,.025,rope,4,.024,5);
   post(hook,2.29,z,.184,.179,amber,4,.065,14);
   post(hook,2.071,z,.22,.221,gold,4,.176,14);
   post(hook,1.98,z,.108,.299,gold,4,.214,14);
   post(hook,1.962,z,.055,.302,amber,4,.302,14);
   post(hook,1.889,z,.093,.057,0x91522a,4,.073,8);
   flowers(x+side*.309,z+.26,14);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geom.setAttribute('fiber',new T.Float32BufferAttribute(kinds,2));geom.computeVertexNormals();
  const yard=new T.Mesh(geom,meshMat);yard.receiveShadow=true;yard.castShadow=true;root.add(yard);
  const ringGeo=new T.RingGeometry(2.98,3.59,112);
  const ringMat=new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:'varying vec2 local;void main(){local=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 local;uniform float shepTime,shepFill,shepWin;
    void main(){
     float radius=length(local)-3.3;
     float p=atan(local.x,local.y)/6.2831853+.5;
     float a=abs(radius);
     float wave=pow(.5+.5*cos(p*18.8496-shepTime*2.8),5.);
     float center=1.-smoothstep(.04,.073,a);
     float rim=(1.-smoothstep(.008,.025,abs(radius+.128)))*step(.23,fract(p*36.));
     float dots=1.-smoothstep(.012,.042,abs(radius-.137)+abs(fract(12.*p)-.5)*.35);
     float filled=1.-step(shepFill,p);
     float glow=(1.-smoothstep(.04,.275,a))*(.28+wave*.4+shepWin*.41);
     vec3 col=mix(vec3(1.,.59,.09),vec3(1.,.98,.68),min(1.,wave*.6+filled*.71+shepWin*.52+dots));
     gl_FragColor=vec4(col,min(1.,glow+center*.83+rim*.9+dots*.96));
    }`});
  const ring=new T.Mesh(ringGeo,ringMat);ring.rotation.x=-PI*.5;ring.position.y=.052;ring.renderOrder=1;root.add(ring);
  const spray=new T.BufferGeometry(),seeds=halos;
  for(let i=0;i<140;i++)seeds.push(tau*rand(),rand(),rand());
  spray.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  const sparkMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`uniform float shepTime,shepNight,shepWin,shepFill;
    varying float light;varying float flare;
    void main(){
     if(position.z<0.){
      vec4 bulb=modelViewMatrix*vec4(position+vec3(0.,0.,8.),1.);
      gl_Position=projectionMatrix*bulb;gl_Position.z-=.009;
      gl_PointSize=clamp(1320./max(1.,-bulb.z),12.,106.);
      light=.095+shepNight*(.56+.044*sin(shepTime*6.+position.x));flare=0.;
      return;
     }
     float phase=position.x;
     float p=fract(position.y+shepTime*(.19+.09*position.z));
     flare=step(position.z,.32);
     float h=sin(p*3.1415926);
     float r=3.33+.22*sin(phase*5.+shepTime)+shepWin*h*1.35;
     float y=.1+p*(.69+position.z*1.38)+shepWin*h*3.45;
     float angle=phase+.075*sin(shepTime+phase)+.31*shepWin*p;
     vec3 spot=vec3(sin(angle)*r,y,cos(angle)*r);
     vec4 mv=modelViewMatrix*vec4(spot,1.);
     gl_Position=projectionMatrix*mv;
     light=h*(.28+.62*shepNight+.21*shepFill+shepWin)*(.72+.28*sin(4.*shepTime+phase));
     gl_PointSize=clamp((110.+240.*flare+shepWin*86.)/max(1.,-mv.z),3.,34.);
    }`,
   fragmentShader:`varying float light;varying float flare;
    void main(){
     vec2 v=abs(gl_PointCoord-.5)*2.;
     float g=max(0.,1.-length(v));
     float ray=max(0.,1.-min(v.x,v.y)*14.)*g;
     gl_FragColor=vec4(1.,.719,.219,light*(pow(g,4.)*1.52+flare*ray*.8));
    }`});
  const sparks=new T.Points(spray,sparkMat);sparks.frustumCulled=false;sparks.renderOrder=2;root.add(sparks);
  function update(home,t,dt,progress=0,night=0,celebrate=0){
   root.position.set(home.x,0,home.z);frame.value=reduce?0:t;
   nightfall.value=night;win.value=celebrate;level.value=progress;
  }
  return {update,destroy(){
   scene.remove(root);
   for(const obj of [geom,meshMat,ringGeo,ringMat,spray,sparkMat])obj.dispose();
  }};
 };
})();

