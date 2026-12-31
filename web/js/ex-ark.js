/* Woven reed carrier. Separate weft, uprights, spiral binding and cloth in one batch. */
(function(){
 'use strict';
 window.BOExpArk=function({T,basket,scene,reduce}){
  const {sin,cos,PI,abs,max,min,exp,pow}=Math,TAU=2*PI;
  const coords=[],inks=[],indices=[],tint=new T.Color();
  const sat=x=>min(1,max(0,x)),ease=x=>sat(x)**2*(3-2*sat(x));
  function grid(nx,ny,f,color){
   const start=coords.length/3;
   for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny,[x,y,z,h=1]=f(u,v);
    tint.set(typeof color==='function'?color(u,v):color);
    coords.push(x,y,z);inks.push(tint.r*h,tint.g*h,tint.b*h);
    if(i<nx&&j<ny){
     const k=start+j*(nx+1)+i;
     indices.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);
    }
   }
  }
  const gold=0xffc352,straw=0xf6b750,white=0xfff3ce,teal=0x15757a;
  function oval(cx,cy,cz,xr,yr,zr,c,tilt=0){
   grid(18,11,(u,v)=>{
    const a=u*TAU,b=(v-.5)*PI,r=cos(b),x=xr*cos(a)*r,y=yr*sin(b),z=zr*sin(a)*r;
    return [cx+x,cy+y*cos(tilt)-z*sin(tilt),cz+z*cos(tilt)+y*sin(tilt),.82+.23*v];
   },c);
  }
  function rim(t,r,h){
   return [1.12*cos(t)*r,h+.09*cos(2*t)*r,1.49*sin(t)*r];
  }
  function hoop(h,r,size,c,rope=0){
   grid(rope?176:68,7,(u,v)=>{
    const a=u*TAU,p=v*TAU,d=rope?.008*sin(44*a+p):0;
    return [...rim(a,r+cos(p)*(size+d)*.78,h+sin(p)*(size+d)),1+rope*.16*cos(44*a+p)];
   },c);
  }
  // A darker tar lining between bands makes the reed weave legible at chase distance.
  grid(50,3,(u,v)=>rim(u*TAU,.71+.272*pow(v,.68),-.16+v*1.1),0x5e2a12);
  for(let k=0;k<10;k++){
   const h=-.07+k*.108;
   grid(120,5,(u,v)=>{
    const p=TAU*u,q=PI*v,y=h+.111*v;
    const r=.754+.257*pow(max(0,(y+.08)/1.16),.66)+.018*sin(q)+.018*cos(18*p+k*PI);
    return [...rim(p,r,y),(.72+.31*sin(q))*(.64+.4*k/9)*(.93+.08*cos(18*p+k*PI))];
   },[0xd37929,0xe79d46,0xf7bf68,0xefab46][k%4]);
  }
  for(let k=0;k<36;k++){
   grid(4,22,(u,v)=>{
    const a=TAU*k/36+(u-.5)*.058;
    const r=.765+.259*pow(v,.66)-.026*cos(v*10.5*PI+k*PI);
    return [...rim(a,r,-.084+v*1.145),(.83+.23*sin(u*PI))*(.64+.36*v)];
   },k%3?0xebaa56:straw);
  }
  hoop(.16,.863,.038,0x9c441a);hoop(.7,.97,.047,teal);
  hoop(.784,1,.049,0xc94c22);hoop(.866,1.006,.045,gold);
  hoop(.934,1.016,.054,0x8b441b);hoop(1.037,1.022,.112,0xf1ac50,1);
  // Sun-lit plaited arch and two leather bindings.
  for(let k=0;k<3;k++)grid(92,6,(u,v)=>{
   const a=PI*u,f=TAU*(k/3+u*7),p=TAU*v;
   const h=.051*cos(f)+.064*cos(p);
   return [(1.13+h)*cos(a),1.1+(1.38+h)*sin(a),-.041+.055*sin(f)+.062*sin(p)];
  },[0xac5724,0xffd680,0xda8a32][k]);
  for(const a of [-1,1]){
   oval(a*1.146,1.073,0,.154,.22,.226,teal);
   oval(a*1.25,1.094,0,.085,.127,.137,gold);
  }
  // Folded linen around a sleeping, swaddled child.
  oval(0,1.04,0,1.086,.285,1.38,0x136977);
  oval(.02,1.212,-.24,.794,.291,.99,0x43c8cc);
  oval(.01,1.32,.655,.548,.432,.52,0xfff3db);
  oval(.01,1.407,.797,.399,.35,.365,0xf4ae7b,.21);
  oval(0,1.465,1.132,.055,.049,.061,0xeb9e6a);
  oval(.003,1.39,1.16,.072,.021,.012,0x8d3d30);
  for(let i=-3;i<=3;i++)oval(i*.085,1.708-.008*i*i,.887+.025*cos(i),.099,.052,.078,0x80402c,.23);
  for(const a of [-1,1]){
   oval(.267*a,1.421,1.057,.067,.044,.037,0xff9668);
   grid(10,2,(u,v)=>[a*(.071+u*.156),1.562-.033*sin(PI*u)+.023*v,1.145-.074*u],0x4b2626);
  }
  grid(32,24,(u,v)=>{
   const a=(u-.5)*2.54,r=1+.057*sin(v*22+u*7);
   return [.865*sin(a)*r,1.16+(.48+.082*sin(PI*v))*cos(a)*r-.17*v,.58+.29*(u-.5)-1.71*v];
  },(u,v)=>v<.06?white:v<.112?gold:v>.87?teal:0x24b8b9);
  // A draped red blanket with two gilt borders, visible from the bank and the chase camera.
  grid(32,18,(u,v)=>{
   const a=2.17+.86*u,r=1.123-.165*v+.022*cos(u*27+v*2);
   return [...rim(a,r,1.158-.86*v-.071*sin(PI*u)),.88+.17*cos(u*27+v*2)];
  },(u,v)=>v>.76&&v<.9||u<.08||u>.92?0xffd06a:0xcb3833);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(inks,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:14,specular:0x483120,emissive:0x2a1004});
  const craft=new T.Mesh(geo,mat);craft.name='Woven reed cradle';craft.castShadow=true;basket.add(craft);
  // An open ring of fireflies and long, fine glints travel with the goal, never in front of the road.
  const start=new T.BufferGeometry(),motifs=[];
  for(let i=0;i<43;i++)motifs.push(i,0,0);
  start.setAttribute('position',new T.Float32BufferAttribute(motifs,3));
  const glow=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{clock:{value:0},spark:{value:0}},
   vertexShader:`
    uniform float clock,spark;
    varying float heat,alpha;
    void main(){
     float n=position.x;
     float p=fract(n*.738+clock*.42);
     float a=clock*.86+2.3999*n;
     float seed=sin(n*177.3);
     float r=1.04+.53*abs(seed)+p*.39+spark*p*1.12;
     vec3 point=vec3(cos(a)*r,.08+p*(2.+spark)*(.77+.58*seed),sin(a)*r*1.25);
     alpha=4.*p*(1.-p)*(.68+.34*sin(a*5.));
     heat=seed*.5+.5;
     if(n<.5){point=vec3(0.,2.59,0.);heat=1.;alpha=.95+.05*cos(clock*6.);}
     vec4 pos=modelViewMatrix*vec4(point,1.);
     gl_Position=projectionMatrix*pos;
     gl_PointSize=clamp((n<.5?910.:214.+108.*seed)*(1.+spark*.53)/max(1.,-pos.z),2.,86.);
    }`,
   fragmentShader:`
    varying float heat,alpha;
    void main(){
     vec2 p=abs(gl_PointCoord-.5);
     float shine=exp(-length(p)*8.)+.85*exp(-min(p.x,p.y)*69.-max(p.x,p.y)*6.);
     shine+=.87*exp(-dot(p,p)*218.);
     gl_FragColor=vec4(mix(vec3(1.,.43,.08),vec3(1.,.92,.54),heat),alpha*shine);
    }`
  });
  const bugs=new T.Points(start,glow);bugs.frustumCulled=false;basket.add(bugs);
  let ahead;
  function update(t,dt,s,ratio,bend,here){
   const phase=reduce?0:t;
   const catchTime=1.45-(s.catchFlash||0);
   const flash=reduce?0:1-ease(catchTime/1.3);
   const distance=(ratio<.94?17.45:9.5)+min(1,s.gap/62)*(ratio<.94?11.05:14)
    +max(0,.51-ratio)*43;
   if(ahead===undefined)ahead=distance;
   ahead+=(distance-ahead)*(1-exp(-dt*(s.catchFlash>0?1.45:3.2)));
   const intro=reduce?0:1-ease((t-.65)/2.88);
   // During the establishing orbit the basket draws alongside, then pulls ahead.
   const z=(ahead-flash*1.4)*(1-intro)-intro*5.18;
   const sway=.25*sin(phase*1.455)+.13*cos(phase*2.03);
   basket.position.set(8.39+sway+bend(s.d+z)-here,-.342+.049*sin(phase*3.4),-z);
   basket.rotation.set(-.02+.038*sin(phase*2.52),-.194+.147*sin(phase*.89),.071*sin(phase*2.21));
   basket.scale.setScalar(1.283+.152*ease(z/24)+.102*flash-.277*intro);
   glow.uniforms.clock.value=phase;glow.uniforms.spark.value=flash;
  }
  return {update,destroy(){mat.dispose();glow.dispose()}};
 };
})();

