/* A working Nile waterfront. All distances are in metres. */
(function(){
 'use strict';
 window.BOYardLand=function(T,scene,camera,sky){
  const root=new T.Group();root.name='Nile · clay landing';scene.add(root);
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
  const shore=z=>5.24+.55*sin(z*.54)-4.32*smooth((-z-2.6)/7.8)-.85*sin(z*.28)*smooth((-z-6)/8);
  const farShore=z=>17.4+sin(z*.46)+.47*sin(z*1.7);
  const noise=`
    float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1159,.138,.132));a+=dot(a,a.yzx+19.2);return fract((a.x+a.y)*a.z);}
    float field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  `;
  // A locally baked occlusion mask for an entire river neighbourhood.
  const sheet=document.createElement('canvas');sheet.width=sheet.height=1536;
  const ctx=sheet.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,1536,1536);
  ctx.setTransform(48,0,0,48,768,1056);
  function shade(x,z,w,l,strength=.61){
   if(x>17||x<-17||z<-25)return;
   ctx.save();ctx.translate(x,z);ctx.scale(w,l);
   const g=ctx.createRadialGradient(0,0,.05,0,0,1);g.addColorStop(0,'rgba(0,0,0,'+strength+')');g.addColorStop(.41,'rgba(0,0,0,'+strength*.81+')');g.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  function cast(pts,alpha=.64){
   const v=a=>[a[0]+a[1]*.685,a[2]-a[1]*.57];
   ctx.beginPath();ctx.moveTo(...v(pts[0]));for(let i=1;i<pts.length;i++)ctx.lineTo(...v(pts[i]));
   ctx.closePath();ctx.fillStyle='rgba(0,0,0,'+alpha+')';ctx.fill()
  }
  const mask=own(new T.CanvasTexture(sheet));mask.flipY=false;mask.anisotropy=2;
  const plain=new T.PlaneGeometry(150,140,1,1);plain.rotateX(-PI/2);plain.translate(0,-.009,-43);
  put(plain,mat(`
    varying vec2 q;
    void main(){
      q=position.xz;
      vec4 mvPosition=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,noise+`
    varying vec2 q; uniform sampler2D osc;
    float road(vec2 a,vec2 b,float w){
      vec2 d=b-a,p=q-a;
      return 1.-smoothstep(.28,w,length(p-d*clamp(dot(p,d)/dot(d,d),0.,1.)));
    }
    void main(){
     float m=field(q*.67),stroke=field(q*vec2(2.,4.)),dust=field(q*32.);
     vec2 g=q+vec2(.19*m,.31*stroke);
     float walk=road(vec2(-3.5,-2.),vec2(3.5,-2.),1.6);
     walk=max(walk,road(vec2(-3.55,-2.),vec2(-3.34,2.2),1.47));
     walk=max(walk,road(vec2(3.5,-2.),vec2(3.12,2.03),1.36));
     walk=max(walk,road(vec2(-3.3,2.),vec2(3.21,1.9),1.57));
     walk=max(walk,road(vec2(-.21,-7.46),vec2(.49,7.),2.26));
     float ridge=sin(15.*g.y+3.5*sin(g.x*2.)+2.6*m+stroke);
     float worn=clamp(.04+.73*walk+.29*m+.17*stroke,0.,1.);
     vec3 sand=mix(vec3(.76,.422,.228),vec3(1.,.816,.521),worn);
     sand*=.789+.211*m+.125*stroke+.059*ridge*(1.-.73*walk)+.099*(dust-.53);
     // Broken patches of damp earth. Small rivulets follow the clay path.
     float grit=field(q*vec2(7.,9.)+.033*ridge);
     float scar=smoothstep(.04,.25,grit)*.16*(1.-.54*walk);
     float tracks=1.-smoothstep(.24,.54,abs(sin(g.y*4.89+g.x*.47+.45*stroke)));
     sand*=.91+scar-.096*tracks*(1.-walk)*grit;
     sand+=vec3(.115,.053,.024)*smoothstep(.66,.93,grit);
     float mud=length((q-vec2(3.47,-2.18))*vec2(.69,1.17))-.53*m-.17*stroke;
     float wet=1.-smoothstep(.31,.81,mud);
     sand*=1.-wet*vec3(.23,.29,.34);
     sand+=vec3(.105,.129,.152)*wet*smoothstep(.59,.93,grit+.17*dust);
     float wheel=abs(q.y-1.88+.055*sin(q.x*2.)+.017*stroke);
     float wheelFade=smoothstep(1.85,4.77,-q.x)*(1.-smoothstep(9.,11.,-q.x));
     sand*=1.-.28*wheelFade*(1.-smoothstep(.019,.067,abs(wheel-.551)));
     sand+=vec3(.069,.053,.03)*wheelFade*(1.-smoothstep(.017,.041,abs(wheel-.607)));
     float axle=abs(g.x+3.44-.058*g.y);
     float rut=1.-smoothstep(.029,.077,abs(axle-.578));
     sand*=1.-.177*rut*smoothstep(1.75,2.47,q.y);
     vec2 curb=vec2(g.x*.63,g.y*1.1);
     curb.x+=mod(floor(curb.y),2.)*.5;
     curb+=.015*stroke;
     float seams=smoothstep(.471,.49,max(abs(fract(curb.x)-.5),abs(fract(curb.y)-.5)));
     sand*=1.-.195*seams*smoothstep(5.3,8.,-q.y);
     float leaves=field(q*.88+vec2(.064*time,.12*sin(.76*time)));
     vec2 uv=(q+vec2(16.,22.)+.066*vec2(leaves-.5,0.))/32.;
     float occ=1.-texture2D(osc,uv).r;
     occ*=smoothstep(.0,.05,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
     sand=mix(sand,sand*vec3(.41,.51,.677)+vec3(.018,.024,.041),occ);
     sand+=vec3(.191,.118,.064)*smoothstep(.875,.981,dust);
     float flit=field(q*.22+vec2(.06*time,.099*sin(.76*time)));
     sand*=.973+.045*flit;
     vec3 dusk=sand*vec3(1.077,.848,.633)+vec3(.041,.024,.038);
     sand=mix(sand,mix(dusk,dusk*vec3(.54,.76,1.18)+vec3(.02,.01,.091),occ),amber);
     sand=mix(sand,sand*vec3(.7,.79,.914),.51*(1.-smoothstep(-7.7,-4.89,q.x)));
     gl_FragColor=vec4(sand,1.);
     #include <fog_fragment>
    }`,{osc:{value:mask}}));
  const moorings={value:Array.from({length:4},()=>new T.Vector4())};
  const waterGeo=new T.PlaneGeometry(1,1,1,568),pos=waterGeo.attributes.position;
  for(let i=0;i<pos.count;i++){
   const z=80.-(i>>1)*.25;
   pos.setXYZ(i,i%2?farShore(z):shore(z),.005,z);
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
     float band=abs(p.y+4.7)+(b-.5)*.266;
     water*=1.-.33*(1.-smoothstep(1.,1.41,band))*(1.-smoothstep(6.67,7.11,p.x));
     gl_FragColor=vec4(water,1.);
     #include <fog_fragment>
    }`,{boats:moorings,skyMap:{value:sky?.texture||null},setSky:{value:sky?1:0}}));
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
     vec4 mvPosition=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mvPosition;
     #include <fog_vertex>
    }`,noise+`
    varying vec3 tone; varying vec3 vP; varying float kind;
    void main(){
      vec3 c=tone;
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
       // Painted shade immediately below the cloth in the front courtyard.
       float front=smoothstep(-7.05,-6.73,vP.z)*(1.-smoothstep(-6.66,-6.44,vP.z));
       float under=front*(1.-smoothstep(2.34,2.52,vP.y)) * smoothstep(.26,.83,vP.y);
       c*=1.-under*vec3(.27,.35,.29);
       c*=1.-.16*front*smoothstep(2.59,2.75,vP.y)*(1.-smoothstep(2.77,2.95,vP.y));
       float lowWall=smoothstep(-7.86,-7.06,vP.x)*(1.-smoothstep(-7.06,-6.58,vP.x));
       c*=1.-lowWall*.22*smoothstep(.9,1.86,vP.y)*(1.-smoothstep(1.9,2.68,vP.y));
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
      float haze=smoothstep(10.,43.,length(cameraPosition-vP));if(kind>5.5)haze=2.05*haze;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,veil,haze*(.21+amber*.33));
    }`);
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
   xyz=[];rgb=[];modes=[];return put(g,pigments)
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
  function amphora(x,y,z,h,col){
   const profile=[[0,.145],[.14,.247],[.43,.299],[.68,.227],[.79,.103],[.93,.109],[.94,.157],[1,.158]];
   for(let i=1;i<profile.length;i++){
    const [v,r]=profile[i-1],[top,s]=profile[i];
    tube(i===3?0xe28846:col,x,y+h*v,z,h*r,(top-v)*h,h*s,9);
   }
   tube(0x54251b,x,y+h,z,.109*h,.005);tube(linen,x,y+h*.55,z,.278*h,.04*h,.27*h,9);
   for(const d of [-1,1]){
    line(col,[x+.19*d*h,y+.58*h,z],[x+.30*d*h,y+.806*h,z],.028*h);
    line(col,[x+.30*d*h,y+.806*h,z],[x+.1*d*h,y+.84*h,z],.029*h);
   }
   if(y<.17)shade(x,z,h*.58,h*.43,.72);
  }
  function building(x,z,w,h,d,fancy=false){
   const c=pick([0xf3b16c,0xe79955,0xffcb83,0xf49958,0xf6bf81,0xf5ae72]);
   const accent=pick([turquoise,indigo,terracotta,0xbe5d31]);
   const y=h-.196,back=z-d*.5;
   box(c,x,-.076,back,w,h,d,1,.973);
   box(0xbf6330,x,y-.17,back,w+.062,.136,d+.04,1);
   box(0xffdb99,x,y-.04,back,w+.25,.224,d+.27,1,1.013);
   box(c,x,y+.07,z-.047,w*.995,.306,.17,1);
   for(const a of [-1,1])box(c,x+a*(.491*w-.061),y+.07,back,.162,.311,d-.1,1);
   for(let i=0;i<w-.83;i+=1.35){
    const x0=x-w*.5+i+.67;
    box(0x743728,x0,h-.953,z,.53,.55,.043);box(0x351f2c,x0,h-.932,z+.028,.45,.48,.042);
    box(0xffd186,x0,h-.972,z+.055,.681,.065,.173);
   }
   if(!fancy)return;
   cast([[x-w/2,0,z],[x-w/2,h,z],[x+w/2,h,z],[x+w/2,h,z-d],[x+w/2,0,z-d],[x+w/2,0,z]]);
   shade(x,z,w*.72,.95,.75);
   const l=x-w*.21;
   box(bark,l,.015,z,1.14,1.96,.094);
   box(0x351d22,l,.012,z+.028,.89,1.82,.089);
   box(accent,l,1.929,z+.081,1.43,.171,.245);
   box(0xfcbe55,l,2.011,z+.194,1.64,.046,.129);
   for(const a of [-1,1]){
    box(wood,l+a*.55,.043,z+.068,.108,1.88,.144,4);
    box(0x64341c,l+a*.55,0,z+.07,.162,.295,.2);
    box(0xc46638,x+a*(w*.5-.24),.06,z,.265,y+.253,.202,1);
    box(0xffd08b,x+a*(w*.5-.24),y+.217,z,.35,.217,.281,1);
   }
   for(let j=0;j<w-.39;j+=.36){
    box(wood,x-w*.5+j+.245,y-.248,z-.09,.123,.119,.81,4);
   }
   if(h>3.73){
    const bx=x+.166*w,bw=w*.61;
    box(wood,bx,h-1.51,z+.29,bw,.174,.96,4);
    box(0x51291a,bx,h-1.497,z+.776,bw+.11,.077,.124);
    for(let j=0;j<bw;j+=.208)box(bark,bx+j-bw*.49,h-1.43,z+.75,.057,.561,.07);
    box(wood,bx,h-.88,z+.766,bw+.05,.096,.105);
    for(let j=0;j<5;j++){
     const xx=bx+(j-2)*.147;
     box(j%2?0xffc56e:accent,xx,h-1.78,z+.825,.148,.91,.052);
    }
    for(let j=0;j<4;j++)box(j%2?linen:terracotta,bx,h-1.748+j*.076,z+.858,.768,.033,.046);
    for(const a of [-1,1])line(bark,[bx+a*bw*.4,h-1.87,z],[bx+a*bw*.4,h-1.49,z+.738],.059);
   }
   const aw=min(2.45,h-.33),size=.435*w;
   for(const a of [-1,1]){
    const u=x+a*size;
    tube(bark,u,0,z+1.49,.056,aw-.169,.049);tube(gold,u,aw-.31,z+1.49,.078,.13,.06);
    line(wood,[u,aw-.88,z+1.49],[u,aw-.46,z+.791],.036);
    cast([[u-.06,0,z+1.5],[u+.06,0,z+1.5],[u+.06,aw,z+1.5],[u-.06,aw,z+1.5]]);
   }
   box(bark,x,aw-.416,z+1.49,w*.963,.083,.114);
   const count=11;
   if(x>-6.12){
    // Lotus-and-reed frieze, alternating carved planks and netted shutters.
    box(accent,x,2.496,z+.019,w*.932,.153,.106);
    for(const h0 of [2.467,2.646])box(saffron,x,h0,z+.02,w*.932,.034,.149);
    for(let j=0;j<24;j++){
     const f=x-.461*w+j*(w*.922/24),s=w*.922/24;
     tri(j%2?gold:linen,[f,2.511,z+.078],[f+s,2.511,z+.078],[f+s*.5,2.623,z+.081]);
    }
    for(let j=0;j<9;j++)box([0x65311e,0x743a22,0x4f291b][j%3],l+(j-4)*.095,.047,z+.088,.088,1.722,.03);
    for(const y of [.221,1.52])box(0x553229,l,y,z+.108,.923,.072,.053);
    for(const d of [-1,1])tube(saffron,l+.086*d,.84,z+.147,.032,.127,.032,6);
    for(let j=0;j<w-.83;j+=1.35){
     const u=x-w*.5+j+.67;
     for(let q=-1;q<=1;q++)box(bark,u+.123*q,h-.921,z+.068,.028,.48,.035);
     box(0xc77748,u,h-.426,z+.062,.688,.071,.156);
    }
    for(let a=0;a<2;a++){
     const q=x+.36*w-a*.184;
     for(let j=0;j<13;j++){
      const y=h-.15-j*.127,d=(j%2?1:-1);
      const center=[q+.048*sin(j),y,z+.329,.03];
      const head=[center[0]+d*.141,y+.034,center[2]+.06,.081];
      const foot=[head[0]+d*.022,y-.121,center[2]+.081,.085];
      quad(j%2?0x287246:0x5d8e2a,center,head,foot,[q,y-.119,z+.361,.019],2);
      if(j%3===2)tri(0xff6484,head,foot,[center[0]-.08*d,y-.106,center[2]+.14,.07],2);
     }
    }
   }
   function canopy(i,j){
    const f=i/count,v=j/5;return [x+size*2*(f-.5),aw-v*.37-.17*sin(v*PI)-.063*sin(PI*f),z+.11+1.44*v,.057*sin(v*PI)]
   }
   for(let i=0;i<count;i++){
    const color=i%2?linen:accent;
    for(let j=0;j<5;j++)quad(color,canopy(i,j),canopy(i+1,j),canopy(i+1,j+1),canopy(i,j+1),3);
    const a=canopy(i,5),b=canopy(i+1,5),e=[(a[0]+b[0])/2,a[1]-.228,a[2]+.063,.482];
    tri(color,a,b,e,3);
    if(x>-6.2){
     const bead=u=>[u[0],u[1],u[2]+.009,u[3]];
     const q=(u,v)=>[u[0]+(v[0]-u[0])*.59,u[1]+(v[1]-u[1])*.59,u[2]+(v[2]-u[2])*.59+.011,v[3]*.59];
     tri(i%2?terracotta:gold,q(a,e),q(b,e),bead(e),3);
     tri(linen,[e[0]-.02,e[1],e[2],.473],[e[0]+.02,e[1],e[2],.473],[e[0],e[1]-.079,e[2],.548],3);
    }
   }
   cast([canopy(0,0),canopy(11,0),canopy(11,5),canopy(0,5)],.7);
   const bench=x+.176*w;
   box(wood,bench,.55,z+.73,w*.39,.11,.83);
   for(const a of [-1,1])box(bark,bench+a*w*.159,0,z+.73,.125,.55,.748);
   for(let j=0;j<3;j++)amphora(bench+.378*(j-1),.654,z+.781,.47+rand()*.32,pick([terracotta,turquoise,wood]));
   amphora(x+.39*w,0,z+1.2,.866,terracotta);
   amphora(x+.39*w-.524,0,z+1.32,.534,0xcc7145);
   shade(bench,z+.76,w*.33,1.14,.692);
   if(rand()<.77){
    const ox=x-w*.31;
    tube(bark,ox,h,z-d*.42,.168,1.22,.134,6);
    tube(turquoise,ox,h+.914,z-d*.42,.205,.123,.189,6);
    tube(wood,ox,h+1.076,z-d*.42,.19,.113,.19,6);
   }
  }
  const gold=0xf5b549;
  function pyramid(x,z,w,h){
   const apex=[x,h,z],col=0xd58a4a;
   const ring=(k,f,s=0)=>{
    const u=(k===0||k===3?-1:1)*w*(1-f)/2,v=(k<2?-1:1)*w*(1-f)/2;
    return [x+.849*u-.529*v,h*f+s,z+.529*u+.849*v];
   };
   for(let k=0;k<4;k++){
    const l=(k+1)%4;
    for(let i=0;i<39;i++){
     const a=i/40,b=(i+1)/40;
     quad(i>=37?gold:k===1?0x733d36:col,ring(k,a),ring(l,a),ring(l,b),ring(k,b),1,.951+.084*rand());
     quad(0xc88754,ring(k,a),ring(l,a),ring(l,a,.046),ring(k,a,.046),0,.62);
    }
    tri(0xffe3a1,ring(k,.975),ring(l,.975),apex);
   }
  }
  pyramid(-2.76,-39,22.9,14.95);pyramid(-20.54,-36.2,20.4,11.3);pyramid(27.5,-35,21.4,11.8);
  for(let i=0;i<8;i++){
   building(-2.92-3.4*i,-19.2-rand()*3.1,3.8,2.1+rand()*3.6,4.1);
   building(19+3.58*(i%3),-22+floor(i/3)*7.12,3.56,3.6+rand()*3.1,3.9);
  }
  for(let i=0;i<8;i++)building(-21+rand()*2,-24+i*4.2,5.2,3.3+rand()*4.2,4.22);
  building(-7.46,-12.62,4.68,6.56,4.72,true);
  building(-3.61,-12.81,3.45,3.66,4.46,true);
  building(-4.57,-8.57,5.38,4.23,3.76,true);
  building(-9.61,-7.21,4.47,5.72,4.12,true);
  // East walls face the yard. Recess the windows in a painted timber frame,
  // suspend a woven geometric rug over the rail and grow vines along the trim.
  function courtyard(x,z,h,i){
   const blue=i===1?0x285067:0x0b777d,red=i===1?0xbd3a22:0xa1341d;
   const wall=(c,y,q,height,width,depth=.057,d=.006,m=0)=>box(c,x+d,y,z+q,depth,height,width,m);
   const face=(q,y,d=.08)=>[x+d,y,z+q];
   wall(0x713927,h-.515,0,.449,4.92,.12);
   wall(blue,h-.481,0,.254,4.929,.119,.026);
   for(const y of [h-.271,h-.484,.29,.42])wall(0xffc171,y,0,.039,4.96,.147,.047);
   wall(blue,.316,0,.115,4.923,.129,.021);
   for(let j=0;j<17;j++){
    const q=-2.311+.288*j;
    wall(wood,h-.56,q,.122,.135,.395,.083,4);
    if(j<16)tri(j%2?gold:linen,face(q+.005,h-.25,.094),face(q+.279,h-.25,.094),face(q+.15,h-.456,.094));
   }
   for(const k of [-1,1]){
    wall(0xa3472a,.005,k*2.236,h-.491,.306,.188,.029,1);
    for(const y of [.11,h-.76])wall(blue,y,k*2.236,.218,.394,.19,.078);
    for(const y of [.314,h-.834])wall(gold,y,k*2.236,.069,.429,.233,.093);
   }
   for(let s=0;s<3;s++){
    const q=1.294*(s-1),v=1.28;
    wall(0x8a4e2c,v-.108,q,1.076,.965,.066);
    wall(0x2a1b28,v,q,.931,.742,.095,.026);
    for(let j=0;j<4;j++)wall(0x713a21,v,q+.196*(j-1.5),.918,.039,.144,.045);
    for(const k of [-1,1])wall(blue,v-.02,q+k*.434,.948,.101,.164,.069);
    wall(0xd6904b,v+.874,q,.118,1.132,.232,.079);
    wall(0x69321e,v+.912,q,.077,1.152,.272,.121,4);
    wall(0x69321e,v-.145,q,.084,1.038,.255,.097);
    wall(0xffd18e,v-.066,q,.099,1.082,.322,.094);
    for(const k of [-1,1])wall(wood,v-.291,q+k*.329,.229,.093,.233,.091);
    if(s!==1){
     wall(wood,v+.57,q,.062,.765,.112,.089);
     const curtains=(u,y)=>face(q+u,y,.166);
     for(const k of [-1,1])tri(k===1?red:blue,curtains(k*.37,v+.018),curtains(k*.371,v+.848),curtains(k*.063,v+.848));
    }
   }
   const base=h-1.368;
   wall(0x6a321c,base-.06,0,.164,3.38,.809,.312,4);
   wall(0xad522f,base+.017,0,.066,3.496,.108,.717);
   for(let j=0;j<17;j++)wall(0x592414,base+.067,.202*(j-8),.47,.057,.102,.693,4);
   wall(wood,base+.476,0,.081,3.457,.093,.692,4);
   for(const q of [-1.38,-.47,.47,1.38])line(bark,face(q,base-.491,.025),face(q,base-.046,.66),.048);
   for(const q of [-1.421,1.491])amphora(x+.356,base+.094,z+q,.452,red);
   const stitch=(j,l)=>face(-.48+j*.106,base+.562-l*.096,.791+.024*cos(j*1.63)+.046*sin(l*.492));
   for(let l=0;l<13;l++)for(let j=0;j<9;j++){
    const m=abs(j-4)+abs(l-6),n=j<1||j>7?blue:l===1||l===11?linen:m===3||m===1?gold:m===2?0x113b59:m===0?linen:red;
    quad(n,stitch(j,l),stitch(j+1,l),stitch(j+1,l+1),stitch(j,l+1),3);
   }
   for(let j=0;j<12;j++){
    const q=(j-5.5)*.076;
    line(0xf6d891,face(q,base-.66,.814),face(q+.019,base-.825-.028*cos(j*3.),.822),.011)
   }
   shade(x+.03,z,1.45,3.34,.838);
   for(let edge=0;edge<2;edge++){
    const d=edge?1:-1;
    for(let s=0;s<7;s++){
     const n=6+floor(19*(.51+.48*sin(s*.849+i*.76+edge*.472))),q0=d*(2.31-.174*s);
     let prev=face(q0,h-.141,.17);
     for(let j=0;j<n;j++){
      const y=h-.087-j*.096-.039*cos(j*1.674),q=q0+.073*sin(j*.698),p=face(q,y,.19+.048*sin(j*.54+s*.881));
      const v=j%2?1:-1,u=q+v*(.11+.046*sin(j*14.1+s*.73)),t=face(u,y-.085,p[0]-x+.049);
      const c=[0x558b2b,0x25603f,0x84a538,0x437b30,0x326947][(j+s)%5];
      tri(c,prev,face(q+.022,y-.11,.247),t,2,.95);tri(c,face(u,y-.169,.265),face(q,y-.09,.26),t,2,1.143);
      if((s+j*5+edge)%11===2){
       for(let l=0;l<5;l++){
        const a=l*tau/5;
        tri(l%2?0xec4068:0xff99ae,face(u,y-.08,.317),face(u+.044*cos(a),y-.08+.044*sin(a),.346),face(u+.068*cos(a+1.3),y-.08+.068*sin(a+1.3),.364),2);
       }
      }
      prev=p;
     }
    }
   }
  }
  for(let i=0;i<3;i++){
   const x=-9.84-.34*rand(),h=3.38+rand()*1.96;
   building(x,-.21+i*9.62,5.13,h,4.9,true);
   if(i<2)courtyard(x+2.543,-2.66+i*9.62,h,i);
  }
  // Embankment wall and processional avenue.
  for(let i=0;i<5;i++){
   const x=-1.95+i*.538,z=-8.61;
   box(0xc67a43,x,.01,z,.526,.372,.394,1);
   box(0xffc980,x,.38,z,.544,.085,.418,1);
  }
  shade(-1,-8.62,1.81,.48);
  pack();
  function palm(x,z,h,lean,low=false){
   const span=h*.277+.326,dir=rand()*tau;
   const point=(f,i)=>[x+lean*f*f+cos(i*tau/8)*(.142-.052*f),h*f,z+.542*sin(f*PI)+sin(i*tau/8)*(.142-.052*f)];
   const cuts=low?3:12;
   for(let j=0;j<cuts;j++){
    const a=j/cuts,b=(j+1)/cuts;
    for(let i=0;i<8;i++)quad(i%2?0xb67b4d:0x966139,point(a,i),point(a,i+1),point(b,i+1),point(b,i),4);
    if(!low)cast([point(a,0),point(a,4),point(b,4),point(b,0)],.61);
   }
   shade(x,z,.79,.53);
   const cx=x+lean;
   for(let j=0;j<(low?9:16);j++){
    const angle=j*2.39986+dir,dx=cos(angle),dz=sin(angle),tilt=.11+j*.047;
    const length=span*(.784+.31*rand())*(1.18-.312*tilt);
    const stem=(v,side=0,off=0,w=0)=>[cx+dx*length*v+side*dz,h+span*(v*tilt*1.54-.988*v*v)+off,z+dz*length*v-side*dx,w];
    const cnt=low?4:15;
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
       if(k%2===1&&j<11)cast([a,b,tip,edge],.58);
      }
     }
    }
   }
   if(!low)for(let i=0;i<9;i++){
    const u=i*2.39;
    tube(i%3?0xc7791c:0x944317,cx+.246*cos(u),h-.475-rand()*.159,z+.24*sin(u),.064,.49,.128,5);
   }
  }
  for(const p of [[-6.04,-6.23,6.4,.7],[-1.99,-8.14,5.95,.96],[3.32,-6.35,5.54,-.87],[-6.43,-1.63,5.96,.545],[-6.2,5.94,4.87,-.37],[5.99,2.76,5.29,.616],[.246,-12.64,6.46,-.97],[-2.09,-16.33,7.94,.83],[-10.53,-6.18,6.67,-.5]])palm(...p);
  for(let i=0;i<21;i++){
    const z=8-i*1.75;palm(farShore(z)+.233+rand(),z,3.48+rand()*4.16,rand()*2.44-1.83,true)
  }
  pack();
  // Nile grass, papyrus and flowers in small, wind-animated stands.
  function tuft(x,z,h,flower=false,low=false){
   if(!low)cast([[x-.063,0,z],[x-.116,h*.855,z+.04],[x+.127,h*.85,z],[x+.072,0,z-.024]],.31);
   if(!low)shade(x,z,h*.85,h*.69,.54);
   const count=low?7:12;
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
    for(let t=0;t<4;t++){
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
  for(let j=0;j<96;j++){
   const z=7.5-j*.247;
   if(z<-7.5||abs(z+2)>1.13)tuft(shore(z)-.031-rand()*.279,z,.19+rand()*.592,j%7===2);
   tuft(farShore(z)+rand()*.357,z,1+rand(),false,true);
  }
  for(let j=0;j<37;j++)tuft(-6.23+rand()*.342,4.87-j*.331+(j>=6&&j<=12?3.2:0),.21+rand()*.658,j%7===3);
  for(let j=0;j<26;j++)tuft((j>=17&&j<=22?1.42+.082*(j-17):-5.84+j*.306),-6.94+rand()*.395,.26+.364*rand(),j%4===1);
  for(const [x,z] of [[1.78,-4.43],[-4.539,-4.66],[-5.25,1.14],[4.661,2.75],[4.47,4.39],[-2.65,4.25],[-.94,5.01],[.88,4.93],[-1.71,-3.73],[1.64,.08]]){
   for(let j=0;j<4;j++)tuft(x+rand()*.436,z+rand()*.41,.115+.106*rand(),j===1)
  }
  for(let i=0;i<260;i++){
   const x=rand()*11.49-5.9,z=-6.43+rand()*11.51,r=.018+.041*rand();
   if(x>shore(z)-.17)continue;
   const c=pick([0xe49f5e,0xe0a367,0xf2c276,0xffcf8c,0xbe8041,0xeabe92]);
   const pts=axes(x,.003,z,r,r*1.46,5);
   for(let k=0;k<5;k++)tri(c,pts[k],pts[(k+1)%5],[x,r*.52,z]);
  }
  // Fine coils of river foam and lily pads at the water's edge.
  for(let j=0;j<43;j++){
   const z=7-j*.41,x=shore(z)+.22+rand()*.57;
   if(abs(z+2)<.92)continue;
   for(let s=0;s<3;s++){
    const p=x+.184*cos(s*2.4),q=z+.22*sin(s*2.4),r=.078+.143*rand();
    const pad=axes(p,.024+s*.004,q,r,r*.85,9),clr=pick([0x399c57,0x76b441,0x63a526]);
    for(let i=0;i<8;i++)tri(clr,[p,.019,q],pad[i],pad[i+1]);
   }
   if(j%3===0)for(let k=0;k<10;k++){
    const u=cos(k*tau/10),v=sin(k*tau/10);
    tri(k%2?0xffeadf:0xfa6b8e,[x+.056*v,.039,z-.056*u],[x-.056*v,.039,z+.056*u],[x+.146*u,.095+.12*(k%2),z+.146*v,.036],2);
   }
  }
  pack();
  // Patches of flowering papyrus break up the waterline. The stems sway
  // with the same vertex weight as each cluster of seed heads.
  function papyrus(x,z,h){
   shade(x,z,.418,.368,.55);
   cast([[x-.08,0,z],[x-.15,h,z+.04],[x+.076,h,z],[x+.071,0,z-.046]],.41);
   for(let j=0;j<4;j++){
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
  for(const z of [-8.7,-6.7,-5.89,-3.46,-3.17,-.88,.34,1.8,3.17,4.88,5.57,6.34,8.3]){
   const x=shore(z)-.044;
   papyrus(x,z,.56+.187*cos(6.28*z));
   tuft(x-.224,z-.116,.361,true);
  }
  for(let i=0;i<12;i++){
   const q=i*2.391,r=.135+.147*sin(3.241*i);
   const [x,z]=[[-5.24,1.16],[4.47,4.32],[-4.56,-4.67],[1.7,-4.63]][i%4];
   tuft(x+cos(q)*r,z+sin(q)*r,.211+.078*sin(q),true);
  }
  // Mooring posts downstream from the clay yard.
  for(let j=0;j<12;j++){
   const z=-5.72+.182*j;
   box(j%3?0xa76336:0xc38553,5.831,.023,z,1.98+rand()*.19,.067,.176,4)
  }
  for(const x of [5.89,6.71])for(const z of [-5.67,-3.81]){
   tube(bark,x,.005,z,.083,.756,.092);
   for(let j=0;j<4;j++)tube(0xebc286,x,.525+j*.026,z,.095,.023,.095)
  }
  // Tall processional pennants, kept outside the playable path.
  function banner(x,z,h,c){
   tube(bark,x,0,z,.057,h,.046);
   tube(saffron,x,h,z,.111,.316,.01);
   for(const f of [.07,.387,.75,.91])tube(saffron,x,h*f,z,.075,.083,.075);
   box(wood,x+.388,h-.162,z,.998,.043,.073);
   for(let i=0;i<12;i++)for(let j=0;j<6;j++){
    const a=(k,l)=>[x+.073+.127*l,h-.17-k*.136-(k/12)**6*.338*(1-abs(l-3)/3),z+.051,.032+.67*k/12];
     const motif=i===4||i===7?j===2||j===3:i===5||i===6?j===1||j===4:false;
     const ink=i===1||i===9||j===0||j===5?gold:motif?linen:c;
    quad(ink,a(i,j),a(i+1,j),a(i+1,j+1),a(i,j+1),3);
   }
  }
  banner(-6.05,-3.61,3.469,terracotta);banner(2.15,-7.68,3.22,turquoise);banner(5.906,.32,3.75,terracotta);
  // A loose string of painted celebration flags over the distant quay.
  for(let j=0;j<28;j++){
   const a=f=>[-6.06+f*.387,5.187-.853*sin(f*.113)-.039*f,-8.12+.081*f,.063];
   line(bark,a(j).slice(0,3),a(j+1).slice(0,3),.014);
   const p=a(j+.5);tri([terracotta,linen,turquoise,saffron][j%4],a(j+.07),a(j+.93),[p[0],p[1]-.389,p[2],.72],3);
  }
  pack();
  // Layered escarpments and bank vegetation frame views beyond the river.
  for(let k=0;k<3;k++){
   const row=(j,f)=>{
    const a=j*tau/221,dist=32+10*k+5.7*sin(a*5.+k*11.72)+3.31*sin(a*11.26+1.27*k);
    const q=dist*(.88+.11*f)+.62*cos(j*1.29+f*.82);
    const peak=2.38+2.13*k+1.38*sin(a*5.+k*4.873)+.57*sin(a*9.+k*1.7)+.411*cos(a*33.)+.243*sin(j*1.42)+.262*sin(j*6.962);
    return [q*cos(a)+2.,-.08+f*peak,q*sin(a)-5.];
   };
   for(let j=0;j<221;j++){
    const ax=j*tau/221;
    if(sin(ax)<-.61)continue;
    const n=[0xda9866,0xc38762,0xad7c73][k],g=.88+.08*sin(ax*4.71)+.17*sin(ax*8.431);
    quad(n,row(j,0),row(j+1,0),row(j+1,.84),row(j,.84),6,g);
    quad(0xd59969,row(j,.84),row(j+1,.84),row(j+1,1),row(j,1),6,g);
   }
  }
  for(let j=0;j<14;j++){
   const z=8.8+j*1.73;
   palm(farShore(z)+.426+.37*sin(j*3.38),z,4.26+1.72*cos(j*.85),1.36*sin(j*1.3),true);
   for(let v=0;v<3;v++)tuft(farShore(z+.52*v),z+.52*v,1.08+.43*sin(j*4.6),false,true);
  }
  for(let j=0;j<7;j++){
   const z=9.2+j*1.41;
   palm(shore(z)-1.1-.628*sin(j*3.471),z,5.99+2.13*sin(j*1.16),-.85+.77*sin(j),true);
   for(let i=0;i<5;i++)tuft(shore(z+i*.3)-.247,z+i*.3,.49+.32*cos(j*.817+i),false,true);
  }
  for(let i=0;i<8;i++){
   const f=i*2.2+.44;
   building(23+sin(f)*1.33,8+3.76*i,4.14,3.86+1.51*cos(f),4.11);
  }
  pack();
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
  sailboat(4.54,-12.34,1.16,-.56,terracotta);sailboat(8.87,-4.26,.882,-.89,turquoise);
  sailboat(9.42,-24.54,1.64,.16,indigo);sailboat(13.41,-11.75,.841,.45,terracotta);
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
  const local=sky?.fraction;
  if(sky)sky.fraction=.405;
  mask.needsUpdate=true;
  return {shore,update(dt,t,sunset=0){
   amber.value=clamp(sunset);
   const u=reduce?0:t;clock.value=u;
   swifts.position.set(6.3*sin(.234*u+.68),.86*sin(.315*u+.24),1.74*cos(.23*u));
   for(let i=0;i<feluccas.length;i++){
    const {model,z,yaw,x,size}=feluccas[i],a=i*1.38+u;
    model.position.set(x+.244*sin(a*.287),.037+.039*sin(a*1.93),z+.54*sin(a*.35));
    model.rotation.set(.013*sin(a*1.53),yaw+.068*sin(a*.373),.037*sin(a*1.41),'YXZ');
    moorings.value[i].set(model.position.x,model.position.z,model.rotation.y,size);
   }
  },dispose(){
    scene.remove(root);if(sky&&local)sky.fraction=local;
    for(const a of objects)a.dispose()
   }};
 };
})();
