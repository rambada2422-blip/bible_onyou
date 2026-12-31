/* 빛과 물은 1번 도전에서만 사용한다. Three r128, 모든 자원은 게임 내부 파일. */
(function(){
 'use strict';
 window.BOExpLight=function({summer,T,scene,camera,renderer,root,sky,sun,bounce,ambient,flat,s,reduce,segments,basket,scroll,offset,lightTime,bend}){
  const {min,max,sin,cos,abs,PI}=Math,clamp=x=>max(0,min(1,x));
  const u=v=>({value:v}),loader=new T.TextureLoader(),owned=[];
  const uniform={uTime:lightTime,uDist:scroll,uX:offset,uSky:u(null),uStone:u(null),uHasSky:u(0),uHasStone:u(0),
   uHorizon:u(.4),uRatio:u(1),uPan:u(0),uLight:u(new T.Vector3(0,1,0)),uMist:u(scene.fog.color),
   uBlue:u(summer?.texture||null),uRect:summer?.uniforms?.skyRect||u(new T.Vector4(0,0,1,1)),uDayMap:u(0),
   uWind:u(0),uFast:u(0),uFlare:u(0),uShimmer:u(1),uMirrored:u(0),uVP:u(new T.Matrix4()),uRef:u(null),uWake:u(new T.Vector2())};
  const own=v=>(owned.push(v),v);
  const tex=(el,key,flag)=>{
   const url=getComputedStyle(el).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
   el.style.display='none';
   if(!url)return;
   const map=own(loader.load(url,()=>{uniform[flag].value=1}));
   map.flipY=false;
   const useMips=key==='uStone'&&renderer.capabilities.isWebGL2;
   map.minFilter=useMips?T.LinearMipmapLinearFilter:T.LinearFilter;map.generateMipmaps=useMips;
   if(useMips)map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
   uniform[key].value=map;
  };
  tex(sky,'uSky','uHasSky');
  const tile=document.createElement('div');tile.className='rw-surface';root.append(tile);
  tex(tile,'uStone','uHasStone');tile.remove();
  // One projected sky and matching weather in the river. Scene UV uses y=0 at the top.
  const shared=`
   uniform float uTime,uDist,uX,uHorizon,uRatio,uPan,uWind,uFast,uFlare,uShimmer,uHasSky;
   uniform vec3 uLight,uMist;
   uniform sampler2D uSky;
   float sat(float a){return clamp(a,0.,1.);}
   float hash21(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float field(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
   }
   // Aspect-correct, including camera tilt and the long opening pan.
   vec2 skyUV(vec2 pos,float idx){
    float span=uRatio/(3.*uHorizon);
    vec2 scale=vec2(min(.985,span),min(.983,.985/span));
    float anchor=idx<.5?.5:idx<1.5?.388:.676;
    float center=clamp(anchor+uPan,.506*scale.x,1.-.506*scale.x);
    float h=idx<.5?.55:idx<1.5?.521:.26;
    float upper=clamp(h-scale.y*.5,.011,.99-scale.y);
    float sy=upper+pos.y*scale.y;
    // Deep blue headroom keeps the crescent clear of the score and the timer.
    if(idx>1.5&&span<1.4)sy=(sy-.145)*1.15;
    return vec2(clamp(center+(pos.x-.5)*scale.x,.006,.994),min(sy,.985));
   }
   vec3 skySample(vec2 pos,float idx){
    vec2 uv=skyUV(pos,idx);
    vec3 c=texture2D(uSky,vec2(uv.x,(max(.011,uv.y)+idx)/3.)).rgb;
    if(idx>1.5)c=mix(vec3(.035,.062,.19),c,smoothstep(.008,.075,uv.y));
    return c;
   }
   vec3 atlasSky(vec2 pos){
    vec3 col=vec3(0.);
    if(uLight.x>.001)col+=skySample(pos,0.)*uLight.x;
    if(uLight.y>.001)col+=skySample(pos,1.)*uLight.y;
    if(uLight.z>.001)col+=skySample(pos,2.)*uLight.z;
    return mix(mix(vec3(.14,.25,.5),uMist,sat(pos.y)),col,uHasSky);
   }
   float glint(vec2 q){
    vec2 p=abs(q);
    return .9*exp(-dot(q,q)*188.)+.72*exp(-50.*min(p.x,p.y)-6.*max(p.x,p.y));
   }
  `;
  const quad=`varying vec2 screen;void main(){screen=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,1.,1.);}`;
  const skyFrag=shared+`
   varying vec2 screen;
   float comet(vec2 uv,float start,float height,float lengthScale){
    float phase=fract(uTime*.127+start),p=sat(phase*3.32);
    vec2 q=uv-vec2(.8-p*.66,height+p*.286);
    q.y+=q.x*.434;
    return (exp(-abs(q.y)*340.)*exp(-abs(q.x)*14./lengthScale)*smoothstep(-.008,.003,q.x)+1.7*exp(-dot(q,q)*18300.))*smoothstep(.0,.04,phase)*(1.-smoothstep(.20,.30,phase))*uShimmer;
   }
   void main(){
    vec2 p=vec2(screen.x,screen.y/uHorizon);
    if(p.y>1.03){gl_FragColor=vec4(uMist,1.);return;}
    vec3 col=atlasSky(p);
    vec2 coord=vec2(screen.x*uRatio,screen.y);
    vec2 cell=coord*31.+vec2(uPan*3.,0.);
    vec2 tile=floor(cell);
    float seed=hash21(tile),wave=sin(3.9*uTime+seed*128.);
    float stars=glint(fract(cell)-.25-.50*vec2(hash21(tile+5.),hash21(tile+2.)))*smoothstep(.74,.96,seed)*(.82+.69*wave);
    float meteor=comet(coord/max(.76,uRatio),.09,.035,.98)+comet(coord/max(.76,uRatio),.59,.083,.68);
    col+=vec3(.69,.94,1.)*(stars+meteor)*(1.-smoothstep(.51,.9,p.y))*uLight.z;
    vec2 point=(skyUV(p,1.)-vec2(.36,.516))*vec2(3.,1.);
    float r=length(point);
    float shafts=(.54+.3*sin(19.*atan(point.y,point.x)+.3*uTime)+.16*cos(41.*atan(point.y,point.x)-.21*uTime))*exp(-r*2.7)*smoothstep(.055,.16,r);
    col+=uLight.y*vec3(1.,.68,.33)*(.14*shafts+.24*exp(-r*6.));
    vec2 q=coord*vec2(5.,11.)+vec2(.036*uTime+uPan*4.,.04*cos(.21*uTime));
    float haze=field(q)+.48*field(q*2.6-.072*uTime);
    col=mix(col,uMist,.2*smoothstep(.83,1.31,haze)*smoothstep(.27,.72,p.y));
    col=mix(col,vec3(.86,.49,.23),uWind*.62*smoothstep(.12,.74,haze));
    gl_FragColor=vec4(mix(col,uMist,smoothstep(.825,1.,p.y)),1.);
   }
  `;
  const plane=new T.PlaneGeometry(2,2);
  const backdrop=new T.Mesh(plane,own(new T.ShaderMaterial({uniforms:uniform,vertexShader:quad,fragmentShader:skyFrag,depthWrite:false,depthTest:false})));
  backdrop.renderOrder=-500;backdrop.frustumCulled=false;scene.add(backdrop);
  // Local UVs follow the mesh, including bends, for the woven papyrus and the walls.
  flat.customProgramCacheKey=()=> 'nile-raked-stone-1';
  flat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniform);
   shader.vertexShader='varying vec3 vTrackPt,vObj,vFace;attribute float region;varying float vRegion;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTrackPt=(modelMatrix*vec4(position,1.)).xyz;vObj=position;vFace=normal;vRegion=region;');
   shader.fragmentShader=shared+`
    varying vec3 vTrackPt,vObj,vFace;varying float vRegion;
    uniform sampler2D uStone;uniform float uHasStone;
    vec3 slab(vec2 p,vec2 tile){
      vec2 uv=.5*tile+.007+.486*abs(fract(p*.5)*2.-1.);
      return texture2D(uStone,uv).rgb;
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    if(cameraPosition.y<-.1&&vTrackPt.y<.115)discard;
    vec2 st=vTrackPt.xz+vec2(uX,-uDist);
    float nearField=1.-smoothstep(6.,50.,-vTrackPt.z);
    vec2 uv=vec2(abs(vFace.x)>.6?vObj.z:vObj.x,-vObj.y);
    if(abs(vFace.y)>.79)uv=vObj.xz;
    vec3 col=diffuseColor.rgb;
    if(vRegion>.5&&vRegion<1.5){
     vec2 sand=st*.216;
     float path=smoothstep(1.55,5.4,abs(vObj.x));
     float grit=field(st*vec2(.64,.8));
     sand.y+=.059*sin(st.x*.86+.15*st.y)+.08*grit;
     sand.x+=.082*sin(st.y*.79);
     vec3 tex=mix(slab(sand,vec2(0.)),slab(mat2(.87,-.49,.49,.87)*sand*1.43,vec2(0.)),.43);
     float fleck=field(st*27.);
     vec3 hue=mix(vec3(.97,.734,.449),tex*vec3(1.07,1.115,1.23),nearField*(.5+.46*path));
     col=mix(col,hue,uHasStone)*(.925+.115*grit+.04*(fleck-.48)*nearField);
     col+=vec3(.046,.09,.16)*uLight.z;
     float dune=cos(10.*st.y+1.72*st.x+5.*grit);
     col*=1.-.056*path*max(0.,dune);
     col*=1.-.17*smoothstep(3.72,6.,abs(vObj.x));
     col+=vec3(1.,.85,.43)*smoothstep(.944,.996,fleck)*nearField*.29;
    }else if(vRegion>1.5){
     if(vRegion<2.5){
      vec3 tex=slab(uv*.306,vec2(1.,0.));
      col=mix(col,col*tex*vec3(1.27,1.53,1.89),.84*uHasStone);
      col*=.77+.23*smoothstep(.0,1.47,vObj.y);
     }else if(vRegion<3.5){
      float r=field(uv*.55);
      vec3 tex=slab(uv*.184+vec2(.06*r,.08*r),vec2(0.,1.));
      col=mix(col,col*tex*vec3(1.37,1.92,2.3),uHasStone*.91);
     }else if(vRegion<4.5){
      vec3 reed=slab(uv*1.6,vec2(1.));
      col=mix(col,reed*vec3(.97,.86,.78),uHasStone*.83);
     }else{
      float vein=.5+.5*cos(vObj.y*47.+vObj.x*33.+vObj.z*27.);
      col*=.83+.24*vein;
     }
    }else col*=.94+.1*field(uv*5.);
    diffuseColor.rgb=col;
   `);
  };
  // Reflect the banks in a second, much smaller pass. The camel, trail and HUD never enter it.
  const mirror=new T.PerspectiveCamera(),view=new T.Vector3(),vup=new T.Vector3();
  const rt=own(new T.WebGLRenderTarget(432,242,{depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter}));
  const reflection=6;
  for(const obj of [...segments,basket,scene.getObjectByName('Nile banks'),sun,ambient,bounce]){
   obj?.traverse(m=>{if(m.isLight||m.isMesh)m.layers.enable(reflection)});
  }
  mirror.layers.set(reflection);uniform.uRef.value=rt.texture;
  const waterVert=`
   uniform float uTime,uDist,uX;uniform mat4 uVP;
   varying vec4 riverClip;varying vec3 riverPos;varying float shoal;
   float riverBend(float d){return (sin(d*.028)*4.+sin(d*.0125)*8.+sin(d*.077)*.51)*BEND_FACTOR;}
   void main(){
    float z=position.y*83.-43.;
    float a=position.x*6.14+11.44;
    float d=uDist-z;
    shoal=uv.x;
    float w=sin(a*2.25+d*.86+uTime*2.1)*.009+sin(d*3.51-uTime*3.2)*.009;
    float x=riverBend(d)-uX+a;
    riverPos=vec3(x,.04+w,z);
    riverClip=uVP*vec4(riverPos,1.);
    gl_Position=projectionMatrix*viewMatrix*vec4(riverPos,1.);
   }`.replace('BEND_FACTOR',reduce?'0.55':'1.0');
  const waterFrag=shared+`
   uniform sampler2D uRef;uniform float uMirrored;uniform vec2 uWake;
   uniform sampler2D uBlue;uniform vec4 uRect;uniform float uDayMap;
   varying vec4 riverClip;varying vec3 riverPos;varying float shoal;
   void main(){
    vec3 eye=normalize(cameraPosition-riverPos);
    vec2 q=riverPos.xz+vec2(uX,-uDist);
    vec2 r=q*vec2(1.,3.);
    float wave=field(r+uTime*vec2(.34,.84));
    float crest=field(r*2.95-uTime*vec2(.3,1.23));
    float ripple=field(vec2(r.x*.874,r.y*6.7)+wave*3.4+uTime*2.28);
    vec2 slant=vec2(wave+.44*crest-.72,.51-crest+.43*(.5-ripple));
    vec3 norm=normalize(vec3(slant.x*.23,1.,slant.y*.32));
    vec3 reflected=reflect(-eye,norm);
    float far=1.-smoothstep(9.,63.,-riverPos.z);
    vec2 uv=riverClip.xy/riverClip.w*.5+.5;
    vec2 warped=uv+slant*vec2(.021,.055)*(1.+uWind*.65);
    vec4 silhouettes=texture2D(uRef,clamp(warped,.002,.998));
    float valid=step(.001,min(min(warped.x,warped.y),min(1.-warped.x,1.-warped.y)))*uMirrored;
    float glance=pow(sat(1.-dot(eye,norm)),2.);
    vec3 air=atlasSky(vec2(1.-warped.x,clamp(1.-reflected.y*1.17,.13,.92)));
    if(uDayMap>.0)air=mix(air,texture2D(uBlue,clamp(uRect.xy+vec2(warped.x,clamp(1.-warped.y,.56,.996))*uRect.zw,.003,.997)).rgb,uDayMap);
    vec3 reflection=mix(air,silhouettes.rgb,.82*silhouettes.a*valid);
    vec3 tint=mix(vec3(.015,.26,.39),vec3(.09,.754,.749),.45+.43*wave);
    tint*=vec3(1.,1.,1.)-uLight.z*vec3(.66,.64,.46);
    vec3 water=mix(tint,reflection,.28+.388*glance);
    float splay=sat(dot(reflected,normalize(vec3(-.28,.29,-1.))));
    float moon=sat(dot(reflected,normalize(vec3(.16,.42,-1.))));
    vec3 gold=vec3(1.,.71,.29)*uLight.y+vec3(.44,.86,1.)*uLight.z+vec3(.99,1.,.92)*uLight.x;
    float disk=mix(splay,moon,uLight.z);
    float line=pow(disk,28.);
    water+=gold*(line*.57+pow(disk,242.)*1.23)*(.42+1.31*crest);
    water+=gold*smoothstep(.79,.974,ripple)*(.24+.69*wave)*far;
    float glimmer=exp(-.48*abs((q.x-uX)-9.-2.5*sin(q.y*.21)-1.5*slant.y));
    water+=glimmer*gold*(.23+.71*pow(ripple,4.))*(.71+.29*glance);
    float edge=1.-smoothstep(.002,.064+.06*crest,min(shoal,1.-shoal));
    water+=vec3(.63,.78,.69)*edge*(.3+.65*wave)*(.96-uLight.z*.54);
    vec2 dist=riverPos.xz-uWake;
    // Contact shadow, a foam collar and two breaking trails at the waterline.
    float radius=length(vec2(dist.x-.08*dist.y,dist.y*.796));
    float bow=radius+.12*ripple+.11*wave;
    float wake=abs(abs(dist.x+.046*dist.y)-(1.06+dist.y*.263+.11*sin(4.*dist.y-uTime*5.)));
    float wrap=1.-smoothstep(.027,.37,abs(bow-1.57));
    float rim=1.-smoothstep(.03,.32+.26*crest,wake);
    float trail=rim*smoothstep(-1.12,1.,dist.y)*(1.-smoothstep(1.,9.,dist.y));
    float rip=.5+.5*cos(16.*bow-6.*uTime);
    water*=.44+.56*smoothstep(.84,2.12,bow);
    water+=vec3(.82,.98,1.)*(max(wrap,trail)*(.48+.67*wave)+.34*rip*(1.-smoothstep(1.75,3.95,bow)));
    gl_FragColor=vec4(mix(water,uMist,smoothstep(29.,99.,-riverPos.z)),1.);
   }
  `;
  const river=new T.Mesh(new T.PlaneGeometry(2,2,20,140),own(new T.ShaderMaterial({uniforms:uniform,vertexShader:waterVert,fragmentShader:waterFrag,side:T.DoubleSide})));
  river.frustumCulled=false;scene.add(river);
  // Bright points are positioned in the world. Their parallax and occlusion are real.
  const seeds=[],count=266;
  for(let j=0;j<count;j++)seeds.push((j*19.81)%1,(j*28.1837)%1,(j*.618033)%1);
  const pts=new T.BufferGeometry();pts.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  const dust=new T.Points(pts,own(new T.ShaderMaterial({
   uniforms:uniform,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`
    uniform float uTime,uDist,uWind,uX,uFast,uShimmer;
    varying float pulse,side;
    void main(){
     vec3 a=position;
     float wind=uWind*uShimmer;
     float z=mod(a.z*49.+uDist,49.)-37.;
     float x=(a.x-.5)*18.;
     float d=uDist-z;
     x+=sin(d*.028)*4.+sin(d*.0125)*8.+sin(d*.077)*.51-uX;
     float y=.14+5.6*a.y*a.y+.22*cos(a.z*37.+uTime*1.9);
     if(a.y<.42){x=5.7+a.x*10.+x*.09;y=.11;}
     x+=wind*3.*sin(uTime*4.+a.y*4.);
     vec4 mv=viewMatrix*vec4(x,y,z,1.);
     gl_Position=projectionMatrix*mv;
     side=step(.42,a.y);
     pulse=.5+.5*sin(a.z*268.+uTime*(3.6+7.5*a.x));
     pulse*=pulse*(1.-smoothstep(22.,43.,-mv.z))*smoothstep(1.2,4.,-mv.z);
     gl_PointSize=clamp((104.+61.*pulse)/max(1.,-mv.z),1.,28.);
    }`,
   fragmentShader:`
    varying float pulse,side;uniform vec3 uLight;uniform float uWind,uFast,uShimmer;
    void main(){
     vec2 v=abs(gl_PointCoord-.5);
     float g=exp(-dot(v,v)*52.)+.27*exp(-length(v)*5.);
     g+=.66*exp(-max(v.x,v.y)*5.-61.*min(v.x,v.y));
     vec3 c=mix(vec3(1.,.84,.4),vec3(.42,.88,1.),uLight.z);
     float alpha=mix(.89,.17+.57*uLight.z+.28*uWind,side);
     gl_FragColor=vec4(c,g*pulse*alpha*uShimmer);
    }`
  })));
  dust.frustumCulled=false;dust.visible=!reduce;scene.add(dust);
  const filter=new T.Mesh(plane,own(new T.ShaderMaterial({
   uniforms:uniform,depthTest:false,depthWrite:false,transparent:true,vertexShader:quad,
   fragmentShader:shared+`
   varying vec2 screen;
   void main(){
    vec2 q=screen-.5;
    float vignette=smoothstep(.31,.71,length(q*vec2(1.09,1.)));
    float mist=0.;
    if(uWind>.01){
     vec2 w=vec2(q.x*4.+uTime*1.75,q.y*12.+1.5*sin(q.x*3.+uTime*1.2));
     mist=(field(w)+.55*field(w*2.3)+.3*field(w*5.9))*uWind;
    }
    vec2 p=vec2(screen.x,screen.y/uHorizon);
    vec2 sun=(skyUV(p,1.)-vec2(.36,.516))*vec2(3.,1.);
    float halo=.28*exp(-3.37*length(sun))*uLight.y*(1.-smoothstep(.74,1.48,p.y));
    float beams=.018*pow(max(.0,sin(39.*(sun.x+sun.y*.238)+.49*uTime)),4.)*uLight.y*(1.-smoothstep(.34,1.5,p.y));
    float relief=smoothstep(.25,.61,length(q));
    float flare=halo+beams+.24*relief*(uFlare+.44*uFast);
    float bronze=mist*(.48*vignette+.052)+flare;
    vec3 col=mix(vec3(.12,.04,.14),vec3(1.,.68,.29),sat(bronze*8.));
    gl_FragColor=vec4(col,sat(bronze+.16*vignette));
   }`
  })));
  filter.renderOrder=99;filter.frustumCulled=false;scene.add(filter);
  const fillLight=new T.DirectionalLight(0xffefc7,.28);
  fillLight.position.set(3.5,3,6);scene.add(fillLight);
  const preset={
   haze:[0xc3e4f7,0xffb185,0x606b9f],key:[0xfff6dc,0xffb269,0x97c9ff],
   sky:[0xc6e7ff,0xdbb3ee,0x879be6],ground:[0xe4ae7a,0xf8916c,0x927998],
   fill:[0xffedcd,0xffedcc,0xabcdef]
  };
  for(const key of Object.keys(preset))preset[key]=preset[key].map(c=>new T.Color(c));
  const clock=uniform.uLight.value;
  const mix=(o,[a,b,c])=>o.setRGB(a.r*clock.x+b.r*clock.y+c.r*clock.z,a.g*clock.x+b.g*clock.y+c.g*clock.z,a.b*clock.x+b.b*clock.y+c.b*clock.z);
  const cycle=[[0,0],[78,0],[92,1],[109,1],[119,2],[136,2],[150,0]];
  let countFrames=0,first=true;
  const out={night:0,dusk:1};
  function weather(t,dt){
   const k=t%150;
   let i=1;while(k>cycle[i][0])i++;
   const [a,from]=cycle[i-1],[b,to]=cycle[i],p=clamp((k-a)/(b-a)),fade=p*p*(3.-2.*p);
   clock.set(0,0,0);clock.setComponent(from,1-fade);clock.setComponent(to,clock.getComponent(to)+fade);
   if(s.atmosphere==='night')clock.set(0,0,1);
   if(s.atmosphere==='dusk')clock.set(0,1,0);
   const night=clock.z,dusk=clock.y;
   if(summer){summer.opacity=clock.x;backdrop.visible=clock.x<.999 || !summer.texture?.image}
   uniform.uDayMap.value=summer?.texture?.image?clock.x:0;
   out.night=night;out.dusk=dusk;
   const storm=clamp(s.storm||0);
   uniform.uWind.value=storm*(reduce?.28:1);
   uniform.uShimmer.value=reduce?0:1;
   uniform.uFast.value+=(+(s.power>0||s.fever>0)-uniform.uFast.value)*(1-Math.exp(-dt*4.6));
   uniform.uFlare.value=reduce?0:max(0,s.catchFlash||0)*.63;
   mix(scene.fog.color,preset.haze);
   scene.fog.near=29-15*storm;scene.fog.far=109-35*storm;
   mix(ambient.color,preset.sky);mix(ambient.groundColor,preset.ground);
   mix(sun.color,preset.key);mix(fillLight.color,preset.fill);
   sun.position.set(-9+night*15,15-7.2*dusk,-18);
   sun.intensity=.93-.13*dusk-.31*night;ambient.intensity=.57+.03*night;
   fillLight.intensity=.165+.043*night;bounce.intensity=.165+.022*dusk-.025*night;
   return out;
  }
  function reflect(quality){
   const elevation=Math.tan(-camera.rotation.x)/Math.tan(camera.fov*PI/360);
   uniform.uHorizon.value=max(.245,.52-.5*elevation);
   uniform.uRatio.value=camera.aspect;
   uniform.uPan.value=reduce?0:clamp(.5+camera.rotation.y*.035+.022*sin(lightTime.value*.24))-.5;
   uniform.uWake.value.set(basket.position.x,basket.position.z);
   // Distant specular reflections stay active even with the mobile fallback.
   if(quality===1&&!first){uniform.uMirrored.value=0;return}
   if(!first&&++countFrames%2===1)return;
   first=false;
   const w=camera.aspect>.98?448:232,h=Math.round(min(440,w/camera.aspect));
   if(rt.width!==w||rt.height!==h)rt.setSize(w,h);
   camera.updateMatrixWorld();
   mirror.position.copy(camera.position);mirror.position.y=.08-camera.position.y;
   camera.getWorldDirection(view);view.y=-view.y;
   vup.set(0,1,0).applyQuaternion(camera.quaternion);vup.y=-vup.y;mirror.up.copy(vup);
   mirror.lookAt(view.add(mirror.position));mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.updateMatrixWorld();
   uniform.uVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
   const dest=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate;
   // Let the primary render create shadow maps before the first reflection.
   if(!sun.shadow.map){first=true;return}
   renderer.shadowMap.autoUpdate=false;
   try{renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,mirror)}
   finally{renderer.setRenderTarget(dest);renderer.shadowMap.autoUpdate=shadows}
   uniform.uMirrored.value=1;
  }
  return {phase:out,weather,reflect,destroy(){for(const o of owned)o.dispose()}};
 };
})();

