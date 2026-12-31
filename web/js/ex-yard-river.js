/* Nile voyage · basalt quays, carved sandstone and reflected temple avenue. */
(function(){
 'use strict';
 window.BOYardRiver=function(T,scene,camera,sky){
  const root=new T.Group();root.name='Nile · river passage';scene.add(root);
  const {sin,cos,PI,sqrt,min,max,abs,floor}=Math,tau=2*PI;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const objects=[],own=x=>(objects.push(x),x),clock={value:0},amber={value:0};
  const mat=(vs,fs,uniforms={},extra={})=>own(new T.ShaderMaterial({
    side:T.DoubleSide,fog:true,uniforms:Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog),{time:clock,amber},uniforms),
    vertexShader:'#include <fog_pars_vertex>\nuniform float time,amber;\n'+vs,
    fragmentShader:'#include <fog_pars_fragment>\nuniform float time,amber;\n'+fs,...extra}));
  const put=(g,m,p=root)=>{const a=new T.Mesh(own(g),m);p.add(a);return a};
  let seed=719263;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),pick=a=>a[floor(rand()*a.length)];
  const clamp=x=>max(0,min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));

  const bays=[[-1,-13],[1,-38],[-1,-89],[1,-131]];
  const bank=(z,d)=>{
   const bay=bays.reduce((r,[side,a])=>side===d?max(r,1-smooth((abs(z-a)-2)/5)):r,0);
   return 7.33+.56*sin(z*.226+1.71*d)+.236*sin(z*.87+2.18*d)+3.37*bay
  };
  const noise=`
    float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1159,.138,.132));a+=dot(a,a.yzx+19.2);return fract((a.x+a.y)*a.z);}
    float field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  `;
  const moorings={value:Array.from({length:4},()=>new T.Vector4())};
  const waterGeo=new T.PlaneGeometry(1,1,1,848),pos=waterGeo.attributes.position;
  for(let i=0;i<pos.count;i++){
   const z=11.-(i>>1)*.25;
   pos.setXYZ(i,i%2?bank(z,1):-bank(z,-1),0,z);
  }
  put(waterGeo,mat(`
    varying vec3 place; varying float bank;
    void main(){
     place=position;bank=uv.x;
     vec4 mvPosition=modelViewMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*mvPosition;
     #include <fog_vertex>
    }`,noise+`
    varying vec3 place; varying float bank;
    uniform sampler2D skyMap;uniform float setSky;uniform vec4 boats[4];
    void main(){
     vec2 p=place.xz;
     vec3 eye=normalize(cameraPosition-place);
     float a=field(p*vec2(1.13,5.4)+vec2(.26*time,.85*time));
     float b=field(p*vec2(2.82,12.3)-time*.55);
     float c=field(p*vec2(2.8,27.6)+vec2(a*3.,b+time*.94));
     float f=min(bank,1.-bank),nearby=1.-smoothstep(.02,.18,f);
     vec3 dir=reflect(-eye,normalize(vec3((b-.5)*.21,1.,.31*(a-.5)+.053*(c-.5))));
     vec2 uv=clamp(vec2(.41+.48*dir.x,.18+dir.y*.95),.005,.996);
     vec3 cloud=mix(vec3(.15,.54,.82),texture2D(skyMap,uv).rgb,setSky);
     vec3 water=mix(vec3(.018,.25,.54),vec3(.05,.872,.794),.21+.66*nearby+.167*b);
     float fresnel=pow(1.-clamp(eye.y,0.,1.),3.);
     water=mix(water,cloud,.22+.17*a+.23*fresnel);
     // Sunlit shallows and an oscillating foam line against the papyrus.
     float caustic=abs(a-.51+.24*sin(8.*p.x+5.3*p.y+.71*time));
     water+=vec3(.061,.168,.126)*nearby*(1.-smoothstep(.009,.051,caustic));
     float line=abs(f-.037-.011*a-.008*sin(2.74*p.y+time));
     water+=vec3(.17,.23,.19)*(1.-smoothstep(.0001,.0065,line))*(.41+.51*c);
     float ripple=abs(f-.065-.012*b-.003*sin(time+p.y*3.7));
     water+=vec3(.08,.132,.094)*(1.-smoothstep(.001,.004,ripple));
     water+=vec3(.164,.291,.17)*smoothstep(.69,.92,a);
     water+=vec3(.53,.73,.87)*smoothstep(.873,.988,c+.07*a);
     // Reflect each lateen sail against its own moving vertical plane.
     // The same yaw and anchor drive the boat and reflection; ripples break it up.
     for(int i=0;i<4;i++){
       vec4 anchor=boats[i];
       vec2 axis=vec2(cos(anchor.z),-sin(anchor.z));
       vec2 normal=vec2(-axis.y,axis.x);
       vec2 delta=p-anchor.xy;
       float along=dot(delta,axis)/anchor.w;
       float crosswind=dot(delta,normal)/anchor.w;
       float hullShadow=length(vec2(along*.43,crosswind*1.26));
       water*=.51+.49*smoothstep(.26,1.08,hullShadow);
       water+=vec3(.31,.39,.44)*(1.-smoothstep(.012,.161,abs(hullShadow-.87)))*b;
       float view=dot(dir.xz,normal);
       if(abs(view)<.04)continue;
       float travel=-crosswind/view;
       if(travel<0.||travel>27.)continue;
       float y=travel*dir.y+.19*(a-.5);
       float x=dot(delta/anchor.w+dir.xz*travel,axis)+.32*(c-.5);
       float f=clamp((y-.832)/4.37,0.,1.);
       float l=-1.775+f*2.197;
       float cover=smoothstep(.68,.92,y)*smoothstep(l-.12,l+.09,x)*(1.-smoothstep(l+3.424*(1.-f)-.06,l+3.424*(1.-f)+.046,x));
       water=mix(water,f<.067?vec3(.73,.271,.157):vec3(.97,.89,.72),cover*.72);
       if(y<.376&&abs(x)<2.214)water=mix(water,vec3(.32,.138,.09),.73);
     }
     water+=vec3(.63,.86,.97)*smoothstep(.925,.989,c+.074*b)*(.35+.53*a);
     float rim=1.-smoothstep(.002,.014+.018*a,f);
     water=mix(water,vec3(.89,.993,.912),rim*(.32+.66*c));
     float shaft=pow(max(0.,dot(normalize(dir.xz),vec2(.775,-.632))),11.);
     float flash=smoothstep(.49,.91,c*.68+.34*b+.17*a);
     vec3 evening=mix(water*vec3(.87,.57,.87)+vec3(.15,.025,.043),vec3(1.,.55,.233),.23+.55*shaft);
     water=mix(water,evening,amber)+mix(vec3(.31,.355,.3),vec3(1.,.918,.518),amber)*shaft*flash;
     float palm=field(vec2(p.x*1.35+(b-.5)*.47,p.y*.39+.176*a));
     water*=1.-.22*nearby*smoothstep(.36,.68,palm);
     // Slant of sunlight on the navigation channel.
     float glint=pow(max(0.,dot(normalize(dir.xz),vec2(-.27,-.963))),19.);
     float glitter=smoothstep(.36,.86,b*.41+c*.55+a*.21);
     water+=mix(vec3(.418,.533,.642),vec3(1.,.55,.172),amber)*glint*glitter*(.54+.63*amber);
     float band=min(min(abs(p.y+48.),abs(p.y+100.)),abs(p.y+174.))+(b-.5)*.266;
     water*=1.-.33*(1.-smoothstep(1.,1.41,band))*(1.-smoothstep(6.67,7.11,abs(p.x)));
     float alpha=clamp(.702-.312*fresnel+.16*glitter+.079*nearby+.094*c,.3,.94);
     gl_FragColor=vec4(water,alpha);
     #include <fog_fragment>
    }`,{boats:moorings,skyMap:{value:sky?.texture||null},setSky:{value:sky?1:0}},{transparent:true,depthWrite:true})).renderOrder=-80;
  const pigments=mat(`
    attribute vec3 dye; attribute vec2 detail;
    varying vec3 tone; varying vec3 vP; varying float kind;
    void main(){
     vP=position;kind=detail.x;
     vec3 p=position;float w=detail.y;
     float breeze=sin(2.26*time+p.z*1.42+p.x*.69)+.37*sin(4.07*time-p.x);
     if(kind>1.5&&kind<2.5){p.x+=.193*breeze*w;p.z+=.147*breeze*w;p.y+=.09*w*cos(3.*time+p.x*1.94);}
     if(kind>2.5&&kind<3.5){p.z+=.216*w*sin(4.11*time+p.x*3.35-2.*p.y);p.y+=.068*breeze*w;p.x+=.078*w*breeze;}
     if(kind>4.5&&kind<5.5)p.y+=w*(.16+.36*sin(5.3*time+position.z));
     tone=dye;
     #ifdef MIRROR
       p.y=-p.y-.028;
     #endif
     vec4 mvPosition=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mvPosition;
     #include <fog_vertex>
    }`,noise+`
    varying vec3 tone; varying vec3 vP; varying float kind;
    void main(){
      vec3 c=tone;
      #ifdef MIRROR
       {if(vP.y<0.) discard;
       float rip=sin(gl_FragCoord.y*1.3+time*3.14+gl_FragCoord.x*.01);
       float flicker=sin(gl_FragCoord.y*.321+cos(gl_FragCoord.x*.027+time*.86));
       c*=.765+.102*rip+.115*flicker;
       gl_FragColor=vec4(c*vec3(.78,.89,1.),1.);
       #include <fog_fragment>
       return;}
      #endif
      vec2 k=vec2(vP.x+.85*vP.z,vP.y);
      if(kind>.5&&kind<1.5){
       float plaster=field(k*1.72);k+=.011*(field(k*21.)-.5);
       vec2 brick=k*vec2(1.72,4.7);
       brick.x+=mod(floor(brick.y),2.)*.5;
       float seam=smoothstep(.425,.497,max(abs(fract(brick.x)-.5),abs(fract(brick.y)-.5)));
       float bleed=smoothstep(.49,.77,plaster+.3*(1.-smoothstep(.0,1.51,vP.y)));
       float trowel=field(k*vec2(6.,13.));
       float grit=field(k*34.);
       vec2 gap=fract(brick);
       float edge=smoothstep(.74,.94,gap.y)*bleed;
       c*=.849+.177*plaster+.081*grit+.106*(trowel-.44)-.28*seam*bleed+.086*edge;
       c*=.955+.081*hash(floor(brick))*bleed;
       c*=1.-.125*smoothstep(.68,.88,field(k*vec2(2.,.67)))*smoothstep(.45,.88,trowel);
       c=mix(c,vec3(.659,.313,.186)*(.82+.22*grit),.58*(1.-smoothstep(.32,.34,vP.y)));
       c*=.727+.273*smoothstep(.0,.59,vP.y);
       c*=1.-.09*smoothstep(.77,.91,fract(k.y*1.411));
      }else if(kind>5.5&&kind<6.5){
       float grit=field(k*vec2(.63,1.31));
       float ridge=vP.y*.95+field(k*.3)*.71+sin(k.x*.51)*.21;
       float ridgeT=fract(ridge);
       c*=.87+.17*grit+.11*field(k*vec2(.48,15.));
       c+=vec3(.056,.051,.026)*smoothstep(.85,.97,ridgeT);
       c*=.79+.21*smoothstep(.00,.15,ridgeT)+.074*sin(4.7*ridge);
       c*=.71+.34*smoothstep(.15,5.,vP.y);
      }else if(kind>6.5){
       vec2 q=vP.xz;
       float grit=field(q*4.);
       c*=.854+.177*grit+.11*sin(q.x*6.7+2.*field(q*1.3));
       c*=.93+.084*field(q*vec2(9.,3.));
       c=mix(c*vec3(.51,.41,.39),c,smoothstep(.02,.291,vP.y));
       c*=1.-.29*smoothstep(.53,.69,field(q*.764+time*.016));
      }else if(kind>1.5&&kind<2.5){
       float high=smoothstep(.0,.54,vP.y);
       c*=vec3(.51,.59,.74)+high*vec3(.48,.45,.32);
       c*=.926+.09*field(k*18.)+.062*sin(66.*k.x+k.y*33.);
       c+=vec3(.069,.037,.005)*smoothstep(3.,5.7,vP.y);
      }else if(kind>2.5&&kind<3.5){
       c*=.956+.036*sin(127.*k.x)*sin(k.y*107.);
       c*=.938+.063*cos(vP.x*7.43+vP.y*.68)+.029*cos(vP.y*15.12);
       if(vP.z>-.4&&vP.z<.924&&vP.y>.89){
        float breeze=sin(vP.x*2.996+vP.y+.274*time);
        c*=1.04+.086*breeze;
       }
      }else if(kind>3.5&&kind<4.5){
       c*=.789+.242*field(k*vec2(31.,4.5));
       float ring=fract(k.y*5.4+sin(k.x*21.)*.091+sin(k.x*38.)*.063);
       c*=.73+.28*smoothstep(.01,.34,ring);
       c+=vec3(.127,.078,.042)*smoothstep(.83,.96,ring);
       c*=.79+.241*smoothstep(.0,.91,vP.y);
      }
      // Warm reflected light on stucco, rosy haze on distant structures.
      if(kind<5.5){
       float graze=.5+.5*sin(vP.y*.695+vP.z*.379);
       float floorBounce=(1.-smoothstep(0.,2.6,vP.y));
       c*=vec3(1.051,1.,.979);
       c+=vec3(.046,.024,.004)*floorBounce;
       c=mix(c,c*vec3(1.086,.851,.628)+vec3(.033,.019,.047+floorBounce*.023),amber);
       c+=vec3(.05,.023,.006)*graze*amber;
      }else{
       c*=.907+.171*field(k*vec2(1.42,4.82));
       c=mix(c,c*vec3(1.063,.517,.562),amber);
      }
      gl_FragColor=vec4(c,1.);
      #include <fog_fragment>
      vec3 veil=mix(vec3(.997,.851,.655),vec3(.987,.569,.428),amber);
      float haze=smoothstep(16.,84.,length(cameraPosition-vP));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,veil,haze*(.21+amber*.33));
    }`);
  const mirror=own(new T.ShaderMaterial({
   vertexShader:pigments.vertexShader,fragmentShader:pigments.fragmentShader,
   uniforms:pigments.uniforms,defines:{MIRROR:1},side:T.DoubleSide,fog:true
  }));
  const stretches=[];
  let xyz=[],rgb=[],modes=[];
  const color=new T.Color();
  function tri(hex,a,b,c,key=0,gain=1){
   const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],i=c[0]-a[0],j=c[1]-a[1],k=c[2]-a[2];
   const x=v*k-w*j,y=w*i-u*k,z=u*j-v*i;
   const lum=abs((-.44*x+.78*y+.39*z)/(sqrt(x*x+y*y+z*z)||1));
   const l=(key===2?.69+.42*lum:.7+.40*lum)*gain;
   color.setHex(hex);
   for(const p of [a,b,c]){xyz.push(p[0],p[1],p[2]);rgb.push(color.r*l,color.g*l,color.b*l);modes.push(key,p[3]||0)}
  }
  const quad=(c,a,b,d,e,m=0,k=1)=>{tri(c,a,b,d,m,k);tri(c,a,d,e,m,k)};
  function pack(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   g.setAttribute('dye',new T.Float32BufferAttribute(rgb,3));
   g.setAttribute('detail',new T.Float32BufferAttribute(modes,2));
   xyz=[];rgb=[];modes=[];g.computeBoundingSphere();return put(g,pigments)
  }
  function stretch(z){
   const model=pack(),reverse=new T.Mesh(model.geometry,mirror);
   reverse.frustumCulled=false;root.add(reverse);stretches.push({z,model,reverse})
  }
  function box(c,x,y,z,w,h,d,m=0,taper=1){
   const ring=(v,f)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,k])=>[x+i*w*.5*f,v,z+k*d*.5*f]);
   const a=ring(y,1),b=ring(y+h,taper);
   for(let k=0;k<4;k++)quad(c,a[k],a[(k+1)%4],b[(k+1)%4],b[k],m,[.77,.69,1,1.11][k]);
   quad(c,...b,m,1.1)
  }
  const axes=(x,y,z,r,d,count,h=0)=>Array.from({length:count},(_,i)=>[x+r*cos(i*tau/count),y,z+d*sin(i*tau/count),h]);
  function tube(c,x,y,z,r,h,s=r,n=8,m=0){
   const a=axes(x,y,z,r,r,n),b=axes(x,y+h,z,s,s,n);
   for(let i=0;i<n;i++)quad(c,a[i],a[(i+1)%n],b[(i+1)%n],b[i],m);
   if(s>.018)for(let i=1;i<n-1;i++)tri(c,b[0],b[i],b[i+1],m);
  }
  function line(c,a,b,w){
   const r=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
   const d=Math.hypot(...r)||1;let u=[r[1],-r[0],0];
   if(abs(u[0])+abs(u[1])<.01)u=[0,1,0];
   const l=Math.hypot(...u);u=u.map(t=>t/l);
   const v=[r[1]*u[2]-r[2]*u[1],r[2]*u[0]-r[0]*u[2],r[0]*u[1]-r[1]*u[0]].map(t=>t/d);
   const p=(x,t)=>x.map((q,i)=>q+w*(u[i]*cos(t)+v[i]*sin(t)));
   for(let i=0;i<5;i++){
    const t=i*tau/5,s=t+tau/5;quad(c,p(a,t),p(b,t),p(b,s),p(a,s));
   }
  }
  const saffron=0xffaf28,turquoise=0x187e89,indigo=0x24416a,terracotta=0xba3d27,linen=0xffedbc,wood=0x8b4d29,bark=0x6a331f,leaf=0x539026;
  const gold=0xf5b549;
  function pyramid(x,z,w,h){
   const apex=[x,h,z],col=0xd58a4a;
   const ring=(k,f,s=0)=>{
    const u=(k===0||k===3?-1:1)*w*(1-f)/2,v=(k<2?-1:1)*w*(1-f)/2;
    return [x+.849*u-.529*v,h*f+s,z+.529*u+.849*v];
   };
   for(let k=0;k<4;k++){
    const l=(k+1)%4;
    for(let i=0;i<20;i++){
     const a=i/21,b=(i+1)/21;
     quad(i>=19?gold:k===1?0x733d36:col,ring(k,a),ring(l,a),ring(l,b),ring(k,b),1,.951+.084*rand());
     quad(0xc88754,ring(k,a),ring(l,a),ring(l,a,.046),ring(k,a,.046),0,.62);
    }
    tri(0xffe3a1,ring(k,20/21),ring(l,20/21),apex);
   }
  }
  function palm(x,z,h,lean,low=false){
   const span=h*.277+.326,dir=rand()*tau;
   const point=(f,i)=>[x+lean*f*f+cos(i*tau/8)*(.142-.052*f),h*f,z+.542*sin(f*PI)+sin(i*tau/8)*(.142-.052*f)];
   const cuts=low?3:6;
   for(let j=0;j<cuts;j++){
    const a=j/cuts,b=(j+1)/cuts;
    for(let i=0;i<8;i++)quad(i%2?0xb67b4d:0x966139,point(a,i),point(a,i+1),point(b,i+1),point(b,i),4);
   }

   const cx=x+lean;
   for(let j=0;j<(low?9:12);j++){
    const angle=j*2.39986+dir,dx=cos(angle),dz=sin(angle),tilt=.11+j*.047;
    const length=span*(.784+.31*rand())*(1.18-.312*tilt);
    const stem=(v,side=0,off=0,w=0)=>[cx+dx*length*v+side*dz,h+span*(v*tilt*1.54-.988*v*v)+off,z+dz*length*v-side*dx,w];
    const cnt=low?4:9;
    const shadeA=pick([0x18472a,0x286633,0x3b742d,0x517c25]),shadeB=pick([0xa7b934,0x76b633,0x519537]);
    for(let k=0;k<cnt;k++){
     const f=k/cnt,v=(k+1)/cnt;
     const l=span*.215*(.173+.85*sin(v*PI*.93))*(1.21-f*.5);
     const a=stem(f,0,0,f),b=stem(v,0,0,v),col=k<cnt*.47?shadeA:shadeB;
     for(const d of [-1,1]){
      const tip=stem(v+.061,d*l,-l*(.55+rand()*.49),v+.3);
      if(low)tri(col,a,tip,b,2);
      else{
       const edge=stem(f+.111,d*l*.738,-l*.31,f+.22);
       quad(k%5?col:0x83ac2d,a,b,tip,edge,2,.92+rand()*.26);
      }
     }
    }
   }
   if(!low)for(let i=0;i<3;i++){
    const u=i*2.39;
    tube(i%3?0xc7791c:0x944317,cx+.246*cos(u),h-.475-rand()*.159,z+.24*sin(u),.064,.49,.128,5);
   }
  }
  function tuft(x,z,h,flower=false,low=false){
   const count=low?7:9;
   const palette=[0x607f2f,0x356832,0x7d992e,0x4e8a28,0x387532,0xaac13e];
   for(let i=0;i<count;i++){
    const a=i*2.4+h,dx=cos(a),dz=sin(a),r=h*(.34+.62*rand()),w=.015+h*.043;
    const y=h*(.42+rand()*.52);
    const lo=[x+dz*w,.01,z-dx*w],ro=[x-dz*w,.015,z+dx*w];
    const top=[x+dx*r,y,z+dz*r,.67*h],clr=pick(palette);
    if(low||i%4===2)tri(clr,lo,ro,top,2);
    else if(i%4!==0){
     const a=[x+dx*r*.34+dz*w,.63*y,z+dz*r*.34-dx*w,.31*h];
     const b=[a[0]-2*dz*w,a[1],a[2]+2*dx*w,.31*h];
     quad(clr,lo,ro,b,a,2,.925);
     tri(clr,a,b,[top[0],y*.919,top[2],h*.911],2,1.21);
    }else{
     const m=[x+dx*r*.45+dz*w,y*.89,z+dz*r*.45-dx*w,.29*h],n=[m[0]-2*dz*w,m[1],m[2]+2*dx*w,.29*h];
     quad(clr,lo,ro,n,m,2,.925);
     tri(0x9dc646,m,n,[top[0]+.14*dx,top[1]*.81,top[2]+.14*dz,h*.79],2);
    }
   }
   if(flower){
    const color=pick([0xffdb2e,0xff6964,0xfff1c9,0xffcae8,0xde83ff]);
    for(let t=0;t<2;t++){
     const u=x+.153*cos(t*2.16),v=z+.121*sin(t*2.16),y=h*(.79+.44*rand());
     const center=[u,y,v,.46*h];
     tri(leaf,[x-.024,0,z],[x+.024,0,z],center,2);
     const radius=.056+min(h,.48)*.093;
     for(let j=0;j<6;j++){
      const dx=sin(j*tau/6),dz=cos(j*tau/6),w=radius*.36;
      const a=[u+.38*radius*dx+dz*w,y+.027,v+.38*radius*dz-dx*w,.46*h];
      const b=[a[0]-2*w*dz,a[1],a[2]+2*w*dx,.46*h];
      const c=[u+dx*radius+dz*w*.54,y+.028+.014*dz,v+dz*radius-dx*w*.54,.48*h];
      const d=[c[0]-1.08*w*dz,c[1],c[2]+1.08*w*dx,.48*h];
      tri(gold,center,a,b,2,1.25);
      quad(color,a,b,d,c,2,1.21);
     }
    }
   }
  }
  function papyrus(x,z,h){
   for(let j=0;j<3;j++){
    const a=j*2.41+z*.27,u=x+.117*cos(a),v=z+.174*sin(a),r=h*(.82+.24*cos(a*2.4));
    const tip=[u,r,v,.244*r];
    quad(0x61903d,[x-.02,.027,z],[x+.019,.027,z],[u+.016,r,v,.244*r],[u-.016,r,v,.244*r],2);
    for(let k=0;k<8;k++){
     const ang=k*tau/8+.26*j,dx=cos(ang),dz=sin(ang);
     const d=.106+.053*sin(k*3.36),y=r+.041+.049*cos(k*1.716);
     const a=[u+d*dx-.019*dz,y,v+d*dz+.019*dx,.32*r];
     const b=[a[0]+.038*dz,y,a[2]-.038*dx,.32*r];
     tri(k%2?0x89b931:0x628830,tip,a,b,2);
     tri(k%3?0xd7c946:0xe1852c,a,b,[u+d*1.34*dx,y-.016,v+d*1.34*dz,.34*r],2);
    }
   }
  }
  const feluccas=[];
  function sailboat(x,z,size,yaw,c){
    const keel=(i,f)=>{const u=i/7;return [u*2.23,.136+.49*u*u+.183*abs(f),f*(1-u*u)*.649]};
    for(let i=-7;i<7;i++){
     for(const d of [-1,1]){
      const a=keel(i,d),b=keel(i+1,d);
      quad(i%2?wood:0x915025,a,b,[b[0],-.064,b[2]*.78],[a[0],-.064,a[2]*.78],4);
      quad(c,a,b,[b[0],b[1]-.076,b[2]],[a[0],a[1]-.076,a[2]],0);
      line(gold,a,b,.028);
     }
     quad(0xc78c61,keel(i,-1),keel(i,1),keel(i+1,1),keel(i+1,-1));
    }
    box(0xa04526,.421,.33,.153,1.022,.342,.56);box(linen,.41,.676,.14,1.19,.1,.674);
    tube(bark,-.32,.216,0,.056,4.92,.038);
    for(let i=0;i<13;i++){
     line(i%2?wood:bark,[-1.61+i*.26,.159,-.41],[-1.61+i*.26,.159,.41],.029);
    }
    for(let j=0;j<4;j++){
     const x=-.982+j*.53;
     line(bark,[x,.17,.463],[x-.62,.039,1.383],.03);
     line(wood,[x-.46,.091,1.15],[x-.7,.023,1.506],.074);
    }
    line(bark,[-1.94,.63,.01],[.468,5.38,.01],.054);line(bark,[.46,5.35,0],[1.962,.588,0],.015);
    for(let i=0;i<17;i++)for(let j=0;j<7;j++){
     function loc(u,v){
      const t=u/17,b=v/7;
      return [-1.775+t*2.197+b*(1-t)*3.424,.818+4.37*t+.08*b+.26*sin(b*PI)*(1-t),.086+.749*(1-t)*sin(b*PI),.477*sin(b*PI)*(1-t)]
     }
     const dye=i===0||i===14?c:i===2||i===12?gold:j%2?0xfff6d2:0xffdfa1;
     if(i===16)tri(dye,loc(i,j),loc(i+1,j),loc(i,j+1),3);
     else quad(dye,loc(i,j),loc(i+1,j),loc(i+1,j+1),loc(i,j+1),3);
    }
    tri(c,[-.32,5.194,0],[-.32,4.72,0],[-1.824,4.815,-.063,1.1],3);
    const model=pack();model.position.set(x,0,z);model.scale.setScalar(size);model.rotation.y=yaw;
    feluccas.push({model,z,yaw,x,size})
  }

  // The crown bands change from river blue to cinnabar as the route climbs the valley.
  const ochre=0xd78c44, cream=0xffdc97, red=0xad321e, dark=0x4f2517, blue=0x154575, jade=0x168b96, white=0xfff3ca;
  function lily(x,z){
   for(let s=0;s<3;s++){
    const p=x+.172*cos(s*2.4),q=z+.22*sin(s*2.4),r=.092+.11*rand();
    const pad=axes(p,.024+s*.004,q,r,r*.85,9),clr=pick([0x399c57,0x76b441,0x63a526]);
    for(let i=0;i<8;i++)tri(clr,[p,.019,q],pad[i],pad[i+1]);
   }
   for(let k=0;k<10;k++){
    const u=cos(k*tau/10),v=sin(k*tau/10);
    tri(k%2?0xffeadf:0xfa6b8e,[x+.067*v,.039,z-.067*u],[x-.067*v,.039,z+.067*u],[x+.182*u,.116+.107*(k%2),z+.182*v,.036],2);
   }
  }
  function sandbank(d,a,b){
   const node=(i,j)=>{
    const z=a+(b-a)*i/40;
    return [d*(bank(z,d)+[-.08,.45,1.17,2.9,9,33,69][j]),[-.044,.174,.408,.537,.82,3.51,7][j]*(1.+.266*sin(.489*z+j)),z];
   };
   for(let i=0;i<40;i++){
    for(let j=0;j<6;j++){
     const c=[0xc48c55,0xf0bc73,0xfbc16c,0xe9a865,0xe29a54,0xe29a54][j];
     quad(c,node(i,j),node(i+1,j),node(i+1,j+1),node(i,j+1),7)
    }
    const z=a+(b-a)*((i+rand())/40),x=d*bank(z,d);
    if(i%3!==1)tuft(x+d*.17,z,.33+rand()*.72,i%13===0,i%8!==0);
    if(i%8===1)papyrus(x-.01*d,z,.61+rand()*.94);
    if(i%6===4)lily(d*max(6.265,abs(x)-.46),z);
    if(i%7===2){
     const r=.23+.39*rand();
     tube(pick([0x99654d,0xc7805a,0xd89352]),x+.43*d,-.108,z,r,r*.86,.67*r,6,6);
     tube(0xa86945,x-.06*d,-.037,z+.3,r*.53,r*.33,.31*r,5,6);
    }
   }
  }
  function mesa(x,z,r,h){
   const n=7+floor(rand()*3),rock=pick([0xd7804a,0xe89356,0xca793c,0xffbd79]),tilt=rand()*.6;
   const vertices=Array.from({length:n},(_,j)=>[r*cos(j*tau/n+tilt)*(.83+.27*rand()),r*sin(j*tau/n+tilt)*(.82+.27*rand()),.92+.106*rand()]);
   const contour=(v,y,w)=>[x+w*v[0]+tilt*y,y*v[2],z+w*v[1]];
   let a=vertices.map(p=>contour(p,-.35,1.28));
   for(const [y,w,c] of [[.28,1,rock],[.32,.95,0xc17649],[.59,.856,rock],[.73,.718,rock],[.923,.689,0xe19762],[1,.565,rock]]){
    const b=vertices.map(p=>contour(p,y*h,w));for(let j=0;j<n;j++){const next=(j+1)%n;quad(c,a[j],a[next],b[next],b[j],6,.852+.22*rand())}a=b
   }
   for(let i=1;i<n-1;i++)tri(cream,a[0],a[i],a[i+1],6)
  }
  function standard(x,z,h,c){
   tube(bark,x,0,z,.067,h,.047,6,4);tube(gold,x,h-.52,z,.113,.127,.11,6);
   tube(gold,x,h,z,.139,.319,0,6);
   const P=(u,v)=>[x+(x<0?1:-1)*u*1.27,h-.114-v*2.42-.213*sin(u*2.6),z+.153*sin(u*4.36+v*.67),u];
   for(let i=0;i<5;i++)for(let j=0;j<7;j++){
    const f=i/5,b=(i+1)/5,v=j/7,w=(j+1)/7;
    const dy=i===0||i===4?gold:j===5?white:j===1?gold:j===3&&i===2?cream:c;
    quad(dy,P(f,v),P(b,v),P(b,w),P(f,w),3)
   }
   for(let j=0;j<3;j++)tri(j===1?gold:c,P(j/3,1),P((j+1)/3,1),P((j+.5)/3,1.23),3);
  }
  function pier(d,z){
   const x=d*(bank(z,d)+1.01);
   for(let j=0;j<12;j++)box(j%3?wood:0xe2954d,x,.29,z-1.57+j*.28,3.02,.14,.267,4);
   for(let i of [-1,1])for(let j of [-1,1]){
    tube(wood,x+i*1.376,-.17,z+j*1.406,.105,1.161,.113,7,4);
    tube(cream,x+i*1.376,.662,z+j*1.406,.124,.162,.137,7)
   }
   for(let j=0;j<4;j++){
    const xx=x+d*.66+.5*j*d;
    tube(terracotta,xx,.431,z-.81,.247,.391,.236);
    tube(gold,xx,.53,z-.81,.264,.067,.264)
   }
  }
  function houses(d,z0,n){
   for(let i=0;i<n;i++){
    const z=z0-4.41*i,h=2.94+rand()*2.62,x=d*(bank(z,d)+4.56+rand()*1.43),c=pick([jade,red,blue]);
    const wall=(t,g,y,a,b,w,s=.13,k=0)=>box(t,x-d*g,y,z+a,s,b,w,k);
    wall(pick([cream,0xeaa066,0xffbf76]),0,.12,0,h,4.34,4.41,1);
    wall(0xffdf9c,0,h+.084,0,.29,4.53,4.69);
    wall(c,2.228,h-.231,0,.249,4.33);wall(gold,2.261,h+.045,0,.076,4.38);
    for(const v of [-1.34,.09,1.41]){
     wall(0x502517,2.217,h-1.13,v,.676,.726);wall(0xffcb7d,2.253,h-1.19,v,.101,.966,.248);
     wall(c,2.241,h-1.13,v-.41,.676,.14);wall(c,2.241,h-1.13,v+.41,.676,.14);
    }
    wall(0x522312,2.253,.275,0,1.91,1.16);wall(wood,2.31,2.14,0,.132,1.47,.159);
    for(let j=0;j<9;j++){
     const a=z-.211*8+j*.422,b=a+.421,p=x-d*2.22,q=x-d*4.06,t=j%2?white:c;
     quad(t,[p,2.52,a],[p,2.52,b],[q,2.145,b],[q,2.145,a],3);
     tri(t,[q,2.145,a],[q,2.145,b],[q,1.849,(a+b)*.5,.22],3);
    }
    for(const v of [-1.63,1.66])tube(bark,x-d*4.012,.23,z+v,.05,1.987,.053,5,4)
   }
  }
  function column(x,z,h){
   const r=h*.104;
   const ring=(c,b,l,w,k=w,m=0)=>tube(c,x,h*b,z,r*w,h*l,r*k,10,m);
   ring(ochre,.0,.19,1.32,1.16,1);ring(cream,.18,.023,1.24);
   ring(jade,.20,.059,1.086,.923);ring(cream,.25,.546,.9,.82,1);
   ring(gold,.255,.018,.953);ring(blue,.739,.028,.882);
   ring(red,.763,.035,.857);ring(gold,.794,.023,.874);
   ring(jade,.811,.113,.86,1.34);ring(gold,.919,.024,1.42);
   ring(blue,.941,.021,1.43);ring(cream,.962,.038,1.46);
   box(ochre,x,h,z,2.55*r,.171,2.55*r,1);
  }
  function needle(x,z,h){
   const w=h*.103;
   box(ochre,x,-.07,z,w*1.66,h*.187,w*1.66,1);
   box(blue,x,h*.116,z,w*1.76,h*.041,w*1.76);
   box(gold,x,h*.16,z,w*1.821,.153,w*1.821);
   box(cream,x,h*.17,z,w,h*.83,w,1,.628);
   box(gold,x,h,z,w*.644,w*.718,w*.644,0,.012);
   for(let j=0;j<8;j++){
    const y=h*(.269+j*.081),r=w*(.524-.17*(y/h));
    const p=(a,b)=>[x+a*w,y+b*w,z+r-b*w*.019];
    const c=j%2?blue:red;
    quad(c,p(-.121,0),p(0,-.223),p(.121,0),p(0,.223));
    tri(c,p(-.201,.161),p(-.151,.257),p(.214,.154))
   }
  }
  function lintel(x,z,h,w){
   box(cream,x,h,z,w,.88,2.66,1);
   box(blue,x,h+.494,z,w+.106,.813,2.84);
   box(gold,x,h+1.26,z,w+.276,.152,2.93);
   box(jade,x,h+1.41,z,w+.149,.29,2.82);
   box(cream,x,h+1.69,z,w+.164,.38,2.95,1,1.063);
   const face=(a,b)=>[x+a,h+b,z+1.433];
   for(let j=0;j<35;j++){
    const f=w*(j/35-.5),e=f+w/35;
    tri(j%2?gold:red,face(f,.554),face(e,.554),face((f+e)/2,.944));
    tri(j%2?red:gold,face(f,1.191),face(e,1.191),face((f+e)/2,.924))
   }
   const a=[x,h+.92,z+1.574];
   for(let i=0;i<36;i++){
    const arc=(n,r)=>[x+r*cos(n*PI/18),h+.92+r*sin(n*PI/18),z+1.581];
    tri(i%2?gold:0xffcd49,a,arc(i,1.24),arc(i+1,1.24));
    quad(red,arc(i,.87),arc(i+1,.87),arc(i+1,.939),arc(i,.939));
   }
   for(const d of [-1,1])for(let i=0;i<13;i++){
    const v=i*.247,p=(q,r)=>[x+d*(1.014+v+q),h+1.177+r,z+1.503];
    quad(i%3?gold:jade,p(0,.304),p(.274,.3),p(.809,-.406-.31*sin(i*.217)),p(.445,-.385-.32*sin(i*.217)))
   }
  }
  function bunting(z,h,w){
   const n=21;
   const p=(i,y=0)=>[(i/n-.5)*w,h-1.52*sin(PI*i/n)+y,z+.184*sin(i*.58)];
   for(let i=0;i<n;i++){
    const a=p(i),b=p(i+1),tip=p(i+.55,-.71-.214*cos(2.46*i));
    tip.push(.911);
    tri([red,gold,blue,white,jade,gold][i%6],a,b,tip,3);
    line(bark,a,b,.026);
   }
  }
  function landing(){
   // The boat stops 9 metres before the receiving dock.
   box(ochre,0,-.31,-192,33,1.18,21,1);
   for(let i=0;i<4;i++)box(cream,0,.069+i*.208,-181.56-i*.396,5.02,.212,2,1);
   box(red,0,.879,-185,3.46,.054,7.39);
   for(const d of [-1,1]){
    box(gold,d*1.61,.927,-185,.086,.021,7.39);
    for(let j=0;j<3;j++)column(d*(3.71+2.56*j),-188.7,6.79);
    palm(d*5.42,-183.6,6.64,-d*1.28,true);
    needle(d*7.821,-183.411,8.936);
    standard(d*3.64,-181.81,4.86,d===1?jade:red);
    for(let j=0;j<9;j++){
      const x=d*(4+.72*(j%3));
      box(terracotta,x,.872+.286*floor(j/3),-182.27,.67,.266,.617,1);
    }
    tube(gold,d*2.44,.85,-182.75,.29,1.12,.174,8);
    tube(blue,d*2.44,1.72,-182.75,.29,.45,.476,9);
    tube(gold,d*2.44,2.147,-182.75,.5,.11,.497,9);
   }
   lintel(0,-188.69,6.8,19.76);
   bunting(-188.23,6.82,17.68);
   bunting(-181.82,4.78,7.28);
  }
  function watergate(z,h){
   for(const d of [-1,1]){
    const x=7.82*d;
    column(x,z,h);
    const px=12.89*d;
    box(ochre,px,-.14,z,8.42,h+4.69,5.94,1,.814);
    for(let i=0;i<4;i++)box([blue,gold,jade,cream][i],px,h+3.56+.286*i,z,7.941+i*.175,.286,5.71+i*.247,1);
    needle(d*10.53,z+4.55,h+1.23);
    standard(d*7.27,z+3.73,h*.77,d>0?red:jade);
    for(let j=0;j<2;j++){
     const g=d*(11.444+2.843*j);
     box(j?jade:red,g,h*.625,z+2.781,1.883,h*.72,.161);
     for(const u of [1,2,3])box(cream,g,h*.625+u*.587,z+2.878,1.897,.113,.082);
    }
   }
   lintel(0,z,h,16.757);
  }
  // The river itself is straight. Four different reaches unfold instead of a repeated track.
  for(let k=0;k<11;k++){
   const a=10-20*k,b=a-20,m=a-10;
   for(const d of [-1,1]){
    sandbank(d,a,b);
    for(let j=0;j<2;j++){
     const z=a-3-9.84*j-2.2*rand(),x=d*(bank(z,d)+.874+rand()*1.23);
     if(abs(z+174)>5&&abs(z+48)>3.87&&abs(z+100)>4.3)palm(x,z,4.44+rand()*2.18,-d*(.166+.895*rand()),j===1&&k%2===0)
    }
    for(let i=0;i<3;i++)mesa(d*(28.63+rand()*7.41),a-i*7,6.42+rand()*5,5.33+rand()*8.27);
    if(k===0||k===1||k===6||k===9)houses(d,a+1.7,4);
    if(k===1||k===3||k===6||k===8)standard(d*8.166,m-2.07,4.588,d===1?red:jade);
    if(k===3||k===4)for(let i=0;i<4;i++)mesa(d*(14.54+rand()*1.56),a-i*5,3.69+2.131*rand(),5.86+rand()*7.77);
    if(k===2||k===5||k===7||k===8){
     box(ochre,d*10.14,-.16,m,5.14,1.124,19.95,1);
     for(let j=0;j<4;j++)column(d*9.733,a-2.55-4.77*j,6.728);
     box(cream,d*9.733,6.787,m,2.37,.619,20.11,1);
     box(jade,d*9.733,7.37,m,2.39,.283,20.01);
     box(gold,d*9.733,7.614,m,2.391,.09,20.017)
    }
   }
   if(k===1){pier(1,-22.15);pyramid(26.732,-54.17,23.66,16.93)}
   if(k===2){bunting(-30.39,6.94,19.47);watergate(-48,7.693);pyramid(-29.41,-57,28.39,20.9)}
   if(k===4)needle(-8.25,-88,11.39);
   if(k===5)watergate(-100,8.586);
   if(k===6){pier(-1,-119);bunting(-109.45,6.97,19.47);bunting(-112.7,7.62,20.1)}
   if(k===7){pyramid(-23.81,-153,18.23,12.96);pyramid(32,-167,25.51,19.7)}
   if(k===8){watergate(-174,8.26);bunting(-172.38,8.02,15.46)}
   if(k===9)landing();
   if(k===10){pyramid(-8.26,-222.5,39.4,23.46);pyramid(19.61,-216.58,24.66,16.754)}
   stretch(m)
  }
  for(let j=0;j<4;j++){
   const [d,z]=bays[j];
   sailboat(d*8.041,z,.832+j*.046,-1.168+(j%2)*.23,[red,jade,blue,red][j])
  }
  // A flock of swifts banking over the far shore. Wing tips beat out of sync.
  for(let i=0;i<6;i++){
   const x=i*1.476-4.5,y=8.31+.62*sin(i*4.47)+rand()*.49,z=-17.8+2.98*sin(i*2.39);
   const c=0x242947;
   const beak=[x,y,z+.25],tail=[x,y-.052,z-.219];
   for(const s of [-1,1]){
    const knuckle=[x+s*.247,y+.094,z+.044,.263];
    tri(c,beak,knuckle,tail,5);
    tri(c,knuckle,[x+s*.584,y+.116,z-.145,1],tail,5);
    tri(c,tail,[x+s*.113,y-.057,z-.32],beak,5);
   }
  }
  const swifts=pack();
  // Keep the far end of the waterway below the skyline even at the edge of visibility.
  for(let x=-27;x<=27;x+=9)mesa(x,-116-6*rand(),7.5,2.91+3.69*rand());
  const hills=pack();

  return {update(dt,t,state={}){
   const phase=state.distance||0,sunset=state.sunset||0;
   // A turn towards the bow reveals the path behind the player, including in the launch preview.
   const backwards=camera.matrixWorld.elements[10]<.22;
   for(const a of stretches){
    const s=a.z+phase;
    a.model.visible=backwards?s<122&&s>-42:s<18&&s>-128;
    a.reverse.visible=backwards?s<63&&s>-38:s<18&&s>-64;
   }
   hills.position.z=-phase+(backwards?236:0);hills.visible=backwards?phase>110:phase<86;
   amber.value=clamp(sunset);
   const u=reduce||state.quiet?0:t;clock.value=u;
   swifts.position.set(6.3*sin(.234*u+.68),.86*sin(.315*u+.24),1.74*cos(.23*u)-phase);
   for(let i=0;i<feluccas.length;i++){
    const {model,z,yaw,x,size}=feluccas[i],a=i*1.38+u;
    model.position.set(x+.244*sin(a*.287),.037+.039*sin(a*1.93),z+.54*sin(a*.35));
    model.rotation.set(.013*sin(a*1.53),yaw+.068*sin(a*.373),.037*sin(a*1.41),'YXZ');
    moorings.value[i].set(model.position.x,model.position.z,model.rotation.y,size);
   }
  },dispose(){
    scene.remove(root);
    for(const a of objects)a.dispose()
   }};
 };
})();


