/* Goshen • a riverside storehouse assembled in place from the saved brick score.
   This is a creative building activity, not an archeological reconstruction. */
(function(){
 'use strict';
 window.BOYardBuild=function(T,scene){
  const {abs,min,max,PI,cos,sin,floor}=Math,turn=2*PI;
  const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const group=new T.Group();
  group.name='고센 · 함께 짓는 마을 창고';group.position.set(.15,0,-8.34);scene.add(group);
  let seed=13051;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const gold=0xffba45,ochre=0xeaa457,scarlet=0xc04a29,blue=0x126e8f,jade=0x23b7af,navy=0x173751;
  const wood=0x85411e,cedar=0xa65625,umber=0x522913,cream=0xffedbd;
  const clay=[0xdb8542,0xd68144,0xe18b4c,0xdd8846,0xd9803d,0xe49254,0xe58b43];
  const layers=Array.from({length:181},()=>[]);
  // Triangles are sorted by construction step. Invisible courses submit no geometry.
  let step=0,kind=0;
  function tri(c,a,b,d,k=1){
   const chunk=layers[step];
   const r=((c>>16)&255)*k/255,g=((c>>8)&255)*k/255,l=(c&255)*k/255;
   for(const v of [a,b,d])chunk.push(v[0],v[1],v[2],r,g,l,step,kind);
  }
  function quad(c,a,b,d,e,k=1){tri(c,a,b,d,k);tri(c,a,d,e,k)}
  function block(c,x,y,z,w,h,d,lip=0){
   const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;
   const base=[[x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0]];
   const rim=base.map(p=>[p[0],y+h-lip,p[2]]);
   const top=base.map(p=>[p[0]+(p[0]>x?-lip:lip),y+h,p[2]+(p[2]>z?-lip:lip)]);
   for(let i=0;i<4;i++){
    const j=(i+1)%4,k=[1,.7,.76,1.06][i];
    quad(c,base[i],base[j],rim[j],rim[i],k);
    if(lip)quad(c,rim[i],rim[j],top[j],top[i],k*1.15);
   }
   quad(c,...top,1.22);quad(c,...base,.52)
  }
  function lathe(x,y,z,profile,N=12){
   const at=(i,p)=>[x+p[1]*sin(turn*i/N),y+p[0],z+p[1]*cos(turn*i/N)];
   for(let q=1;q<profile.length;q++){
    const l=profile[q-1],u=profile[q];
    for(let i=0;i<N;i++)quad(u[2],at(i,l),at(i+1,l),at(i+1,u),at(i,u),.81+.23*cos(turn*(i+.5)/N+.7)+(u[1]>l[1]?-.04:.13));
   }
  }
  function medallion(x,y,z,r,c,sides=12){
   const p=i=>[x+r*cos(turn*i/sides),y+r*sin(turn*i/sides),z];
   for(let i=0;i<sides;i++)tri(c,[x,y,z+.014],p(i),p(i+1),1+.16*sin(turn*i/sides));
  }
  const base=.175,level=.19;
  block(0x9d613e,0,.003,0,3.46,.108,2.7,.02);
  block(0xe4ac71,0,.107,0,3.38,.068,2.63,.016);
  for(let i=0;i<7;i++)block(0xedb672,(i-3)*.469,.064,1.25,.461,.112,.243,.012);
  block(0xc67c43,0,.008,1.55,1.34,.08,.41,.018);
  block(0xe8ad6c,0,.082,1.432,1.22,.062,.321,.012);
  // Temporary reed staging makes the empty site legible right from the first batch.
  // Its guide poles lower out of view when the permanent roof goes on.
  kind=-1;
  for(const j of [-1,1]){
   const x=j*1.659;
   lathe(x,0,1.417,[[0,.082],[.24,.079,wood],[.352,.072,gold],[1.889,.062,cedar],[1.969,.069,gold],[2.11,.057,wood],[2.146,.002,cream]],8);
   for(const y of [.649,1.14,1.413,1.699])block(0xdeb368,x,y,1.417,.147,.034,.154,.007);
   for(const x0 of [.749,1.037,1.325]){
    const a=x0*j;
    block(0xbb8a4d,a,.03,-.357,.176,.184,1.546,.014);
    block(0x99582e,a,.214,-.351,.166,.17,1.522,.011)
   }
   block(wood,j*1.059,.394,-.315,.806,.08,1.38,.01);
   block(gold,j*1.059,.399,.381,.78,.038,.02)
  }
  for(let i=0;i<19;i++){
   const a=i/19,b=(i+1)/19,f=u=>[3.31*(u-.5),1.91-.21*sin(u*PI),1.414];
   const p=f(a),q=f(b),r=f(a+.5/19);
   quad(wood,p,q,[q[0],q[1]+.016,q[2]],[p[0],p[1]+.016,p[2]]);
   if(i%2===1)tri([scarlet,blue,cream,gold][(i-1)/2%4],p,q,[r[0],r[1]-.177,r[2]+.017])
  }
  kind=0;
  // Each course is bonded to the next, with a service opening in the west side.
  for(let row=0;row<12;row++){
   const y=base+row*level;
   function wall(a,b,fixed,n,off,horizontal,front){
    step=1+row*9+off;
    const unit=(b-a)/n;
    const cuts=[a];
    for(let i=1;i<n+(row%2);i++)cuts.push(a+unit*(i-(row%2)*.5));
    cuts.push(b);
    for(let i=0;i<cuts.length-1;i++){
     const left=cuts[i],right=cuts[i+1],center=(right+left)/2;
     const shift=(rand()-.5)*.018,m=clay[floor(rand()*clay.length)];
     step=row*9+1+off+min(front?1:0,i%2);
     block(m,horizontal?center:fixed+shift,y,horizontal?fixed+shift:center,
      horizontal?right-left-.006:.28,.189,horizontal?.28:right-left-.006,.012);
    }
   }
   wall(-1.6,1.6,-1.065,7,0,true,false);
   wall(-.929,.929,-1.46,4,1,false,false);
   wall(-.929,.929,1.46,4,2,false,false);
   if(row<10){
    wall(-1.6,-.535,1.065,3,3,true,true);
    wall(.535,1.6,1.065,3,5,true,true);
    for(const j of [-1,1]){
     step=9*row+(j<0?8:9);
     block(0xc4804b,.524*j,y,1.036,.123,level,.412,.008);
     block(row%4===2?gold:cedar,.507*j,y,1.253,.116,level,.034);
    }
   }else{
    wall(-1.6,1.6,1.065,8,6,true,true);
    step=row*9+9;
    block(row===10?umber:gold,0,y,1.22,1.36,.177,.13,.014)
   }
  }
  for(const sign of [-1,1]){
   // Slit windows with timber lattice and inset shadows.
   step=81;
   const x=sign*1.088;
   block(0x573327,x,1.252,1.221,.578,.47,.036);
   block(0x231f29,x,1.289,1.244,.484,.385,.021);
   for(let i=-2;i<=2;i++)block(cedar,x+i*.09,1.286,1.266,.031,.39,.041);
   block(0xf4c180,x,1.193,1.244,.656,.086,.208,.014);
   block(cedar,x,1.702,1.242,.649,.067,.153,.011);
  }
  step=90;
  for(let i=-4;i<=4;i++){
   block(i%2?0x87421f:0x95502a,i*.102,base,.857,.099,1.91,.084,.005);
  }
  for(const y of [.43,1.74])block(umber,0,y,.91,.939,.108,.072,.009);
  for(const j of [-1,1]){
   medallion(.078*j,1.05,.947,.053,gold);
   for(const y of [.478,1.79])medallion(.39*j,y,.955,.023,gold,6)
  }
  for(let i=-4;i<=4;i++){
   step=109+i+4;block(wood,.354*i,2.45,0,.117,.133,2.89,.015);
   block(gold,.354*i,2.468,1.454,.072,.074,.018,.004);
  }
  step=118;block(0x984725,0,2.574,0,3.46,.075,2.87,.013);
  step=119;block(0xe9a663,0,2.645,0,3.54,.12,2.965,.023);
  step=120;
  block(0xedba75,0,2.755,0,3.45,.12,2.84,.015);
  block(blue,0,2.662,1.485,3.46,.164,.034,.006);
  block(gold,0,2.812,1.493,3.51,.032,.042,.005);
  for(let i=-9;i<=9;i++){
   const x=i*.175;
   quad(i%2?gold:cream,[x-.054,2.741,1.504],[x,2.797,1.504],[x+.054,2.741,1.504],[x,2.685,1.504]);
  }
  for(const sign of [-1,1]){
   step=sign<0?123:126;
   block(0xe3a45f,sign*1.61,2.868,0,.138,.148,2.81,.014);
   block(0xcb7939,sign*1.46,2.868,1.295,.43,.195,.201,.018);
   lathe(sign*.894,0,2.026,[[0,.084],[.099,.105,wood],[.214,.089,blue],[.269,.062,gold],[1.926,.054,cedar],[1.963,.075,gold],[2.036,.082,jade],[2.124,.053,wood],[2.206,.003,gold]],9);
  }
  step=128;
  block(cedar,0,1.922,2.041,2.15,.088,.081,.01);
  block(wood,0,2.247,1.321,2.15,.097,.117,.012);
  for(let i=0;i<13;i++){
   step=129+i;
   const x=(i-6.5)*.16;
   kind=1;
   const color=i%2?cream:jade;
   const edge=(a,b)=>[x+a*.16,2.335-.327*b-.06*sin(PI*b)-.015*sin(a*PI),1.322+.799*b];
   for(let j=0;j<5;j++)quad(color,edge(0,j/5),edge(1,j/5),edge(1,(j+1)/5),edge(0,(j+1)/5),1.07);
   const t=edge(0,1),u=edge(1,1);
   quad(color,t,u,[x+.16,1.927,2.119],[x,1.927,2.119],.91);
   tri(color,[x,1.927,2.119],[x+.16,1.927,2.119],[x+.08,1.849,2.132]);
   quad(gold,[x,1.946,2.132],[x+.16,1.946,2.132],[x+.16,1.922,2.132],[x,1.922,2.132]);
   kind=0;
  }
  step=144;medallion(0,2.613,1.553,.258,navy,20);medallion(0,2.613,1.578,.182,gold,20);
  medallion(0,2.613,1.594,.136,scarlet,16);medallion(0,2.613,1.615,.096,gold,20);
  for(let j=0;j<12;j++){
   const p=(i,r)=>[r*cos(turn*i/12),2.613+r*sin(turn*i/12),1.594];
   tri(gold,p(j-.35,.19),p(j+.35,.19),p(j,.244))
  }
  for(const side of [-1,1]){
   step=side<0?150:156;
   const x=side*1.369;
   block(navy,x,1.901,1.326,.337,.596,.028);
   for(let i=0;i<5;i++)block([gold,jade,scarlet,jade,gold][i],x,1.929+i*.116,1.353,.271,.067,.039);
   tri(navy,[x-.168,1.901,1.348],[x+.168,1.901,1.348],[x,1.787,1.348]);
   medallion(x,2.179,1.381,.071,gold);
  }
  function urn(x,y,z,r,c){
   const a=[[0,.46],[.38,.72,0xae542b],[1.32,1,c],[1.61,.977,c],[1.72,.932,cream],[1.77,.897,blue],[1.88,.815,gold],[2.23,.438,c],[2.49,.398,c],[2.5,.524,cream],[2.64,.522,0xffbb75],[2.64,.35,0xd8884a],[2.26,.35,umber],[2.26,0,0x341f16]];
   lathe(x,y,z,a.map(p=>[p[0]*r,p[1]*r,p[2]]),12)
  }
  for(const s of [-1,1]){
   step=s<0?162:168;urn(s*1.288,.007,1.698,.236,0xd97336);
   step+=3;urn(s*1.47,.005,1.963,.149,0xe88e42);
   step=174;urn(s*1.217,2.874,.62,.123,0xd67231);
  }
  // Woven reed boxes with palm lids on the drying roof.
  for(let j=0;j<3;j++){
   step=176+j*2;
   const x=-.526+j*.531,z=j===1?.27:.683;
   lathe(x,2.871,z,[[0,.18],[.274,.232,0xc98238],[.302,.233,gold],[.346,.199,wood],[.383,.05,0xe39c3a],[.39,0,0xffca70]],9)
  }
  // Final pair of dyed linen pennants. The attached edge stays fixed in the wind.
  step=180;
  for(const j of [-1,1]){
   const x=.884*j;
   lathe(x,2.866,.94,[[0,.041],[.737,.024,wood],[.773,.052,gold],[.88,.002,gold]],9);
   for(let k=0;k<10;k++){
    for(let r=0;r<4;r++){
     const p=(a,b)=>[x+j*.082*a,3.564-.076*b-.024*a/10,.952+.05*sin(a*.97)];
     const hue=r===0||r===3?gold:(k>2&&k<5?cream:j<0?scarlet:blue);
     kind=2;
     if((r===1||r===2)&&k>=8)continue;
     if(k===9&&(r===0||r===3))tri(hue,p(k,r),p(k,r+1),p(k+1,r===0?r:r+1));
     else quad(hue,p(k,r),p(k+1,r),p(k+1,r+1),p(k,r+1));
    }
   }
   kind=0;
  }
  const geometry=new T.BufferGeometry(),end=[];
  let floats=0;
  for(const layer of layers){floats+=layer.length;end.push(floats/8)}
  const raw=new Float32Array(floats);let cursor=0;
  for(const layer of layers){raw.set(layer,cursor);cursor+=layer.length}
  const packed=new T.InterleavedBuffer(raw,8);
  geometry.setAttribute('position',new T.InterleavedBufferAttribute(packed,3,0));
  geometry.setAttribute('paint',new T.InterleavedBufferAttribute(packed,3,3));
  geometry.setAttribute('course',new T.InterleavedBufferAttribute(packed,2,6));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,1.5,.3),4.15);
  const clock={value:0},progress={value:1},amount={value:0},sunset={value:0},pulse={value:0};
  const uniforms=Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog),{clock,progress,amount,sunset,pulse});
  const surface=new T.ShaderMaterial({
   uniforms,side:T.DoubleSide,fog:true,
   vertexShader:`
    #include <fog_pars_vertex>
    uniform float clock, progress;
    attribute vec3 paint;
    attribute vec2 course;
    varying vec3 tint;
    varying vec3 yard;
    varying float glow;
    void main(){
     vec3 p=position;
     float growth=smoothstep(0.,.85,progress-course.x);
     if(course.y<-.5)p.y-=3.*smoothstep(117.,120.,progress);
     float flutter=max(0.,course.y)*smoothstep(1.4,2.17,p.z);
     if(course.y>1.5){
      float flap=smoothstep(.88,1.64,abs(p.x));
      p.y+=.082*flap*sin(clock*4.7-abs(p.x)*5.4);
      p.z+=.175*flap*cos(clock*5.4-abs(p.x)*4.9);
     }
     p.y+=flutter*.017*sin(3.9*p.x+clock*4.4);
     p.z+=flutter*.019*cos(3.9*p.x+clock*4.4);
     p.y+=.53*(1.-growth);
     tint=paint; yard=position; glow=1.-growth;
     vec4 mvPosition=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mvPosition;
     #include <fog_vertex>
    }`,
   fragmentShader:`
    #include <fog_pars_fragment>
    uniform float amount, sunset, pulse;
    varying vec3 tint;
    varying vec3 yard;
    varying float glow;
    float grain(vec2 f){
     vec3 p=fract(f.xxy*vec3(.1078,.1723,.1432));
     p+=dot(p,p.yzx+19.71);
     return fract((p.x+p.y)*p.z);
    }
    float field(vec2 q){
     vec2 i=floor(q),a=fract(q);
     a=a*a*(3.-2.*a);
     return mix(mix(grain(i),grain(i+vec2(1.,0.)),a.x),mix(grain(i+vec2(0.,1.)),grain(i+1.),a.x),a.y);
    }
    void main(){
     vec3 q=yard;
     vec2 uv=vec2(q.x+q.z,q.y-.26*q.z);
     float stain=field(uv*5.3);
     float dust=field(uv*43.);
     float shade=.937+.1*stain+.079*dust;
     float porch=(1.-smoothstep(.89,1.14,abs(q.x-.341)))*(1.-smoothstep(1.47,1.64,q.z));
     porch*=smoothstep(1.,1.29,q.y)*(1.-smoothstep(2.04,2.19,q.y))*smoothstep(128.,139.,amount);
     shade*=1.-.32*porch;
     shade*=.65+.35*smoothstep(.01,.43,q.y);
     float groove=abs(fract((q.y-.175)/.19)-.5);
     if(q.y<2.4&&q.y>.177&&q.z<1.218&&(q.z<.83||abs(q.x)>.47))
      shade*=1.-.18*smoothstep(.393,.495,groove);
     if(q.y>2.1&&q.y<2.46&&q.z<1.235)shade*=1.-.25*smoothstep(109.,120.,amount);
     vec3 c=tint*shade*mix(vec3(1.,1.,1.),vec3(1.075,.844,.83),sunset);
     c+=vec3(.32,.198,.022)*glow;
     float stripe=1.-smoothstep(.04,.21,abs(q.x-.56*q.y+3.36-6.51*pulse));
     c+=vec3(.26,.23,.12)*stripe*step(.001,pulse);
     gl_FragColor=vec4(c,1.);
     #include <fog_fragment>
    }`
  });
  const house=new T.Mesh(geometry,surface);group.add(house);
  const ground=new T.PlaneGeometry(6,6);
  ground.rotateX(-PI/2);ground.translate(.22,-.001,-.34);
  const shade=new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,
   vertexShader:`
    varying vec2 q;
    void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`
    varying vec2 q;
    uniform float amount;
    float box2(vec2 p,vec2 b){vec2 d=abs(p)-b;return max(d.x,d.y);}
    void main(){
     float shadow=.73*(1.-smoothstep(-.04,.342,box2(q,vec2(1.7,1.321))));
     float h=clamp(amount/110.,0.,1.);
     float castShadow=1.-smoothstep(-.1,.18,box2(q-vec2(.89,-.71)*h,vec2(1.64,1.244)));
     shadow=max(shadow,.48*castShadow);
     float roof=1.-smoothstep(-.17,.16,box2(q-vec2(.49,1.26),vec2(1.1,.59)));
     shadow=max(shadow,.41*roof*smoothstep(128.,141.,amount));
     float jars=1.-smoothstep(.07,.41,length(vec2(abs(q.x)-1.31,q.y-1.73)));
     shadow=max(shadow,.62*jars*smoothstep(160.,168.,amount));
     gl_FragColor=vec4(.141,.084,.131,shadow);
    }`
  });
  const pool=new T.Mesh(ground,shade);pool.renderOrder=-2;group.add(pool);
  // One transient batch of clay flecks, emitted from the last new course.
  const dustGeometry=new T.BufferGeometry();
  const rays=[];
  for(let i=0;i<29;i++){
   const a=i*2.399,r=.28+rand()*.79;
   rays.push(r*cos(a),.46+rand()*.75,r*sin(a))
  }
  dustGeometry.setAttribute('position',new T.Float32BufferAttribute(rays,3));
  const dustAge={value:2};
  const powder=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{age:dustAge},
   vertexShader:`
    uniform float age;
    varying float fade;
    void main(){
     float p=clamp(age+.13*position.x,0.,1.);
     vec3 q=position*p;
     q.y-=.84*p*p;
     vec4 center=modelViewMatrix*vec4(q,1.);
     gl_Position=projectionMatrix*center;
     fade=1.-p;
     gl_PointSize=clamp((34.*fade+6.)/max(.5,-center.z),1.,10.);
    }`,
   fragmentShader:`
    varying float fade;
    void main(){
     float d=length(gl_PointCoord-.5);
     gl_FragColor=vec4(1.,.797,.322,smoothstep(.0,.26,.5-d)*fade);
    }`
  });
  const dust=new T.Points(dustGeometry,powder);
  dust.visible=false;group.add(dust);
  let born=-1;
  function celebrate(n,t){
   while(n>0&&end[n]===end[n-1])n--;
   const i=8*max(0,end[n]-4);
   dust.position.set(raw[i],raw[i+1]+.12,raw[i+2]+.043);
   born=t;
  }
  geometry.setDrawRange(0,end[0]);
  let last=-1,shown=0,spark=-1;
  const marks=[12,36,72,120,180];
  return {
   update(dt,t,state){
    const n=min(180,max(0,floor(state.total||0)));
    clock.value=quiet?0:t;
    sunset.value=max(0,min(1,state.sunset||0));
    if(n!==last){
     if(quiet||last<0||n<last)shown=n+1;
     else{
      if(marks.some(m=>last<m&&m<=n))spark=t;
      celebrate(n,t)
     }
     last=n;amount.value=n;
    }
    if(shown<n+1)shown=min(n+1,shown+min(.1,dt)*max(2.32,(n+1-shown)*6.3));
    geometry.setDrawRange(0,end[min(n,floor(shown))]);
    progress.value=shown;
    dustAge.value=(t-born)*1.26;dust.visible=born>=0&&dustAge.value<1;
    pulse.value=spark>=0&&t<spark+1.27?(t-spark)/1.27:0;
   },
   dispose(){
    scene.remove(group);geometry.dispose();surface.dispose();ground.dispose();shade.dispose();
    dustGeometry.dispose();powder.dispose()
   }
  }
 };
})();

