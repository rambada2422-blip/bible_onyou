/* 출애굽기 6 · 8번 모험. ex-oasis의 같은 길찾기/급수/채점기를 입체 무대에서 사용한다.
   풍경, 기술, 연속 보상은 창작 놀이이며 원정/성경 본문과 분리한다. */
(()=>{
 'use strict';
 const {sin,cos,min,max,sqrt,hypot,floor,PI,pow,exp}=Math, TAU=2*PI;
 const clamp=(x,a,b)=>min(b,max(a,x)),rng=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 const css=`
 .sp3d{position:absolute;inset:0;overflow:hidden;isolation:isolate;container-type:size;touch-action:none;user-select:none;-webkit-user-select:none;color:#fffce1;font-weight:850;background:#268f99;letter-spacing:-.3px;font-family:inherit}
 .sp3d *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
 .sp3d canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block;cursor:pointer}
 .sp3d .sp3-bar,.sp3d .sp3-ctl{position:absolute;display:flex;align-items:center;justify-content:space-between;gap:6px;left:0;right:0;padding:9px;pointer-events:none}
 .sp3d .sp3-bar{top:0;align-items:flex-start;background:linear-gradient(#18152657,transparent)}
 .sp3d .sp3-ctl{bottom:0;justify-content:center;gap:12px;padding:12px 8px 15px;background:linear-gradient(transparent,#14152d4d)}
 .sp3d .sp3-bar>div,.sp3d .sp3-float{padding:8px 12px;border-radius:17px;font-size:clamp(13px,3.65cqw,17px);line-height:1.4;background:#072d38eb;box-shadow:0 2px 4px #31162952;border:1px solid #ffedb48a}
 .sp3d .sp3-bar>div span{display:block;color:#ffdf87;font-size:.9em}
 .sp3d .sp3-meter{height:5px;border-radius:10px;background:#0d6566;display:block;margin-top:6px;overflow:hidden}
 .sp3d .sp3-meter i{display:block;height:100%;background:linear-gradient(90deg,#45ddd3,#fefd85);transform-origin:left;transition:transform .2s}
 .sp3d button{cursor:pointer;pointer-events:auto;position:relative;min-width:110px;width:39%;max-width:210px;min-height:clamp(48px,8cqh,66px);padding:7px 6px;border-radius:20px;box-shadow:0 4px 0 #3a2925bd,0 6px 12px #1b141c66;color:#fffde6;background:linear-gradient(#13777b,#063948);border:2px solid #bbf6de;font:inherit;font-size:clamp(14px,4.2cqw,18px);line-height:1.2;overflow:hidden}
 .sp3d button:active{transform:translateY(3px)}
 .sp3d button.sp3-action{background:linear-gradient(#fff4aa,#ffbb44);color:#4b240d;border-color:#fff6c4;box-shadow:0 4px 0 #a3551e,0 6px 12px #1b141c66}
 .sp3d button:disabled{background:#183f46d9;color:#d5e4de;border-color:#779898}
 .sp3d .sp3-float{position:absolute;top:calc(50% - min(42cqw,32cqh) - 50px);left:50%;width:max-content;max-width:96%;text-align:center;pointer-events:none;transform:translate(-50%,0);word-break:keep-all;border:1px solid #ffe693;background:#492419ed}
 .sp3d .sp3-float[hidden]{display:none}
 @container (min-aspect-ratio: 21/20){
  .sp3d .sp3-bar,.sp3d .sp3-ctl{inset:0 auto 0 0;flex-direction:column;justify-content:center;width:23%;padding:6px;gap:9px;text-align:center}
  .sp3d .sp3-ctl{inset:0 0 0 auto}
  .sp3d button{width:100%;min-width:0;font-size:clamp(12px,2.5cqw,17px);border-radius:15px}
  .sp3d .sp3-bar>div{font-size:clamp(11px,2.4cqw,15px);padding:7px;width:100%;word-break:keep-all}
  .sp3d .sp3-float{top:2%;font-size:14px;max-width:52%}
 }
 @container (max-height: 500px) and (max-aspect-ratio: 21/20){
  .sp3d .sp3-ctl{padding:5px 8px 9px}.sp3d .sp3-bar{padding:6px}.sp3d .sp3-bar>div{padding:5px 10px;font-size:12px}
 }
 `;
 // Batch all small carved parts of a static object in a single draw call.
 function atelier(T,material){
  const cache=new Map(),colors=new Map(),m=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler(),p=new T.Vector3(),s=new T.Vector3(),up=new T.Vector3(0,1,0);
  function group(){
   const pos=[],col=[];
   function colour(c){
    if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c);
   }
   function tri(c,a,b,d,f=1){
    const k=colour(c);pos.push(...a,...b,...d);
    for(let i=0;i<3;i++)col.push(k.r*f,k.g*f,k.b*f);
   }
   function quad(c,a,b,d,z,f=1){tri(c,a,b,z,f);tri(c,b,d,z,f*.985)}
   function piece(c,g,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(rx!==null)q.setFromEuler(e.set(rx,ry,rz));
    m.compose(p.set(x,y,z),q,s.set(w,h,d));
    const k=colour(c),a=g.attributes.position,b=g.index;
    for(let i=0,sz=b?b.count:a.count;i<sz;i++){
     v.fromBufferAttribute(a,b?b.getX(i):i).applyMatrix4(m);
     pos.push(v.x,v.y,v.z);col.push(k.r,k.g,k.b);
    }
   }
   function geo(key,make){if(!cache.has(key))cache.set(key,make());return cache.get(key)}
   const slab=(c,...a)=>piece(c,geo('b',()=>new T.BoxGeometry(1,1,1)),...a);
   const nug=(c,...a)=>piece(c,geo('n',()=>new T.DodecahedronGeometry(1)),...a);
   function drum(c,x,y,z,r,h,t=1,n=10,rx=0,ry=0,rz=0){
    piece(c,geo(t+'_'+n,()=>new T.CylinderGeometry(t,1,1,n)),x,y,z,r,h,r,rx,ry,rz);
   }
   function rod(c,a,b,r,t=1,n=6){
    v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=v.length();
    q.setFromUnitVectors(up,v.normalize());drum(c,(b[0]+a[0])/2,(b[1]+a[1])/2,(b[2]+a[2])/2,r,len,t,n,null);
   }
   function hoop(c,x,y,z,r,w,n=20){
    piece(c,geo('r'+n+'-'+w,()=>new T.TorusGeometry(1,w,4,n)),x,y,z,r,r,r,PI/2);
   }
   function mesh(parent,x=0,y=0,z=0,mat=material){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
    const a=new T.Mesh(g,mat);parent.add(a);a.position.set(x,y,z);return a;
   }
   return {slab,nug,drum,rod,hoop,tri,quad,mesh};
  }
  return {group,release(){for(const g of cache.values())g.dispose()}};
 }
 function palm(b,x,y,z,h,a=0){
  const dx=h*.085*cos(a),dz=h*.08*sin(a);
  for(let i=0;i<8;i++){
   const j=i/8,k=(i+1)/8;
   b.rod(i%2?'#85492b':'#a05c32',[x+dx*j,y+h*j,z+dz*j],[x+dx*k,y+h*k,z+dz*k],h*(.047-.017*j),.75,7);
  }
  const top=y+h;x+=dx;z+=dz;
  for(let i=0;i<11;i++){
   const angle=i*2.4+a,ux=cos(angle),uz=sin(angle),r=h*(.45-i*.022),lift=.36+i*.07;
   const pt=(u,v=0,w=0)=>[x+ux*u*r-uz*v*r,top+(lift*u-.81*u*u+w)*r,z+uz*u*r+ux*v*r];
   const c=['#36895b','#6fa62a','#23836a','#9bc63d'][i%4];
   for(let j=0;j<7;j++)for(const sign of [-1,1]){
    const t=j/7;const sw=sign*(.048+.108*sin(t*PI));
    b.quad(c,pt(t),pt(t+.13),pt(t+.2,sw,-.05),pt(t+.1,sw,-.062),sign>0?1.1:.85);
   }
  }
  for(let i=0;i<3;i++)b.nug('#ce6021',x+h*.046*cos(i*2),top-h*.062,z+h*.046*sin(i*2),h*.037,h*.058,h*.035);
 }
 function flower(b,x,y,z,r,c){
  for(let i=0;i<6;i++){const a=i*TAU/6;b.nug(c,x+cos(a)*r*.68,y,z+sin(a)*r*.68,r*.61,r*.43,r*.4,0,-a,.28)}
  b.nug('#ffbd30',x,y+.23*r,z,r*.48,r*.4,r*.48);
 }
 function leaves(b,x,y,z,h,k){
  for(let i=0;i<7;i++){
   const a=i*2.4+k,u=cos(a),v=sin(a),l=h*(.55+.084*i);
   const bottom=[x,y,z],point=[x+u*l,y+(1.36-i*.14)*l,z+v*l],mid=[x+u*l*.42,y+l*.65,z+v*l*.42];
   for(const s of [-1,1])b.quad(s>0?'#38895c':'#7ebd37',bottom,mid,point,[mid[0]-v*h*s*.19,mid[1]-h*.1,mid[2]+u*h*s*.19]);
  }
 }
 // Two contrasting biomes. Pools sit below the playable slab so no foliage covers a tile.
 function valley(make,scene,camp){
  const b=make(),rnd=rng(camp?80:47);
  b.slab('#007b86',0,-1.45,0,100,.3,100);
  for(let i=0;i<90;i++){
   const x=(rnd()-.5)*40,z=(rnd()-.5)*28;
   if(Math.abs(x)>5.75||Math.abs(z)>5.7)b.nug('#adb952',x,-1.02,z,.062+rnd()*.11,.023,.13+rnd()*.09,0,rnd()*PI);
  }
  // Canyon walls, wind-carved ledges and hanging meadows.
  const rock=camp?['#863c2c','#b35f31','#d98645','#ebaa58']:['#81503b','#ad6649','#d38e60','#eab06b'];
  for(let i=0;i<33;i++){
   const x=(i-16)*1.36,z=-8.5-rnd()*1.65,r=1.7+rnd(),h=2.65+rnd()*2.85;
   for(let j=0;j<5;j++)b.drum(rock[min(j,3)],x+.15*sin(i+j),-1.5+(j+.5)*h/5,z,r*(1-.084*j),h*.22,.9,7,0,i*.77);
   b.nug('#547b31',x,h-1.52,z,r*.73,.36,r*.61);
   if(i%3===0)palm(b,x,h-1.43,z,1.6+rnd(),i);
   for(let j=0;j<5;j++)leaves(b,x+rnd()*1.9-1,h-1.3,z+.7,.22+rnd()*.28,j);
  }
  for(const side of [-1,1]){
   for(let i=0;i<11;i++){
    const x=side*(7.8+rnd()*1.2),z=-7+i*1.4,h=1.45+rnd()*.9;
    b.nug(rock[1],x,-1,z,2.3,h,2.2,0,rnd());b.nug(rock[3],x,h-1.86,z,2.25,.92,2.12,0,rnd());
    b.nug(camp?'#a8a040':'#629e47',x,h-1.73,z,1.96,.91,1.83,0,rnd());
    if(i%2===0)palm(b,x,h-.95,z,2.5+rnd()*2,i*1.4);
    for(let k=0;k<7;k++){const a=x-side*(.5+rnd()),d=z+rnd();leaves(b,a,h-1.28,d,.4+rnd()*.42,i+k);if(k%2)flower(b,a,h-.98,d,.19,k===1?'#ff5e47':'#ffc959')}
   }
  }
  for(let i=0;i<46;i++){
   const x=rnd()*24-12,z=5.75+rnd()*5;
   b.nug('#5ead60',x,-1.02,z,.14+rnd()*.4,.035,.13+rnd()*.35,0,rnd()*PI);
   if(i%3===0)flower(b,x,-.94,z,.18,i%2?'#fa81aa':'#fff5dc');
  }
  const flows=[];
  for(let f=0;f<3;f++){
   const x=(f-1)*4.48,z=-5.91,top=f===1?4.7:2.9,w=f===1?2.14:1.02;
   for(const side of [-1,1]){
    const xx=x+side*(w*.5+.59);
    b.nug('#a56838',xx,top-.38,z-2,.89,1,1.45);
    b.nug('#749039',xx,top+.31,z-1.99,1.064,.486,1.46);
    for(let j=0;j<6;j++)leaves(b,xx+.47*sin(j),top+.58,z-1.91+.75*cos(j),.443,side);
   }
   for(let k=0;k<4;k++)b.slab(rock[k],x,-.68+(top+1)*k/4,-7.93,w+.34,(top+1)*.27,3.16);
   for(const side of [-1,1]){
    for(let k=0;k<4;k++){
     const dx=x+side*(.52*w+.38);
     b.nug(rock[k],dx,-.99+(top+.5)*k/4,z-.028,.67,.95,.56,0,k*.7);
     b.nug('#b76841',dx-side*.15,-.88+(top+.5)*k/4,z+.16,.41,.37,.41,0,k*.95);
     leaves(b,dx,.019+(top+.5)*k/4,z+.22,.28,k);
     if(k===3)palm(b,dx-side*.14,.12+(top+.5)*k/4,z+.05,1.97,side);
    }
    b.nug('#447c3d',x+side*(.53*w+.51),top-.64,z-.06,.79,.43,.66);
    for(let k=0;k<9;k++)leaves(b,x+side*(.54*w+.98*rnd()),top-.33,z-.52*rnd(),.29+rnd()*.25,k);
   }
   for(let j=0;j<14;j++){
    const cx=x+(j-6.5)*w/14;
    const p=[cx,top+.29,-11.45],q=[cx,top+.29,z-.42],r=[cx,top-.49,z+.09],u=[cx,-1,z+.36];
    const line=(a,d,c)=>b.quad(c,a,[a[0]+w/14,a[1],a[2]],[d[0]+w/14,d[1],d[2]],d);
    line(p,q,['#3bcede','#24b4ce','#66d8e9'][j%3]);line(q,r,j%2?'#b6fff5':'#86fcf8');line(r,u,['#49e0ed','#11b5d2','#7be3ff','#069fc3','#72dbf8'][j%5]);
    b.nug('#ecffef',cx,-.71,z+.37,.27,.12+rnd()*.26,.32);
    b.nug('#90eafa',cx+.041,-.79,z+.655,.24,.17,.25);
   }
   flows.push({x,z,top,w});
  }
  // A living fringe in the foreground frames the board, with a clear centre for the controls.
  for(const side of [-1,1]){
   const x=side*5.85,z=7.96;
   b.nug('#986043',x,-1.06,z,2.61,.83,1.91);
   b.nug('#d79857',x,-.92,z,2.54,.83,1.86);
   b.nug('#6c983d',x,-.87,z,2.47,.85,1.79);
   if(camp){
    b.rod('#593025',[x,-.4,z],[x,2.34,z],.071);
    b.nug('#f9b644',x,2.36,z,.17,.21,.17);
   }else palm(b,x,-.02,z,3.1,side);
   for(let j=0;j<21;j++){
    const a=x-side*(1.4+rnd()*.96),d=z-1+rnd()*1.9;
    leaves(b,a,-.47,d,.36+rnd()*.46,j);
    if(j%2)flower(b,a,-.092,d,.186,j%3?'#fff2a6':'#ff824d');
   }
  }
  if(camp){
   // Rugged cloth banners across the cliff pass and a wooden crossing at the waterfront.
   for(const side of [-1,1]){
    const x=side*3.83;
    b.rod('#7d3f21',[x,.2,-5.45],[x,3.94,-5.45],.065);
    b.nug('#ffce58',x,3.96,-5.45,.134,.185,.134);
   }
   const line=t=>[(t-.5)*7.66,3.75-sin(t*PI)*1.39,-5.39];
   for(let i=0;i<15;i++){
    const a=line(i/15),c=line((i+1)/15),d=line((i+.5)/15),tip=[d[0]+.105,d[1]-.59,d[2]+.15];
    b.rod('#663922',a,c,.022);
    b.tri(['#f9b139','#c32519','#008f95'][i%3],a,c,tip);
    b.tri('#ffe295',a,c,[d[0]+.021,d[1]-.131,d[2]+.072]);
   }
   for(let j=0;j<16;j++){
    const x=(j-7.5)*.494;
    b.slab(j%2?'#af6334':'#bf7e3c',x,-.423,7.15,.471,.193,1.52,0,.018*sin(j),.016*cos(j));
    if(j%3===0)for(const z of [6.57,7.72]){
     b.rod('#762e17',[x,-1.31,z],[x,.081,z],.094);
     b.drum('#ffbd52',x,.018,z,.106,.118);
    }
   }
  }else{
   for(let j=0;j<17;j++){
    const a=TAU*j/17,x=1.23*cos(a),z=7.68+.51*sin(a);
    b.nug('#488f57',x,-.996,z,.38,.045,.317,0,a);
    if(j%4===0)flower(b,x,-.921,z,.21,'#ffa5bf');
   }
  }
  b.mesh(scene);return flows;
 }

 function waterSurface(T,scene){
  const wave={value:0};
  const mat=new T.ShaderMaterial({
   uniforms:{wave},
   vertexShader:`
    varying vec2 flowPos;
    void main(){
     vec4 w=modelMatrix*vec4(position,1.);
     flowPos=w.xz;
     gl_Position=projectionMatrix*viewMatrix*w;
    }`,
   fragmentShader:`
    varying vec2 flowPos;
    uniform float wave;
    void main(){
     vec2 p=flowPos;
     float t=wave*.8;
     p+=.12*vec2(sin(p.y*3.96+t)+sin(p.x*1.28-.4*t),sin(p.x*3.85+.6*t)+cos(p.y*2.7+t));
     float r=sin(p.y*6.7+p.x*1.03+t*2.)+cos(p.y*11.3-p.x*4.14+t)+.61*cos(p.x*7.3+p.y*5.51-2.4*t);
     float depth=smoothstep(4.34,7.7,max(abs(p.x),abs(p.y)));
     vec3 water=mix(vec3(.012,.296,.414),vec3(.047,.732,.725),depth);
     water+=vec3(.011,.036,.052)*r;
     water+=vec3(.19,.206,.171)*smoothstep(1.75,2.27,r);
     water+=vec3(.68,.59,.45)*smoothstep(2.29,2.55,r);
     gl_FragColor=vec4(water,1.);
    }`
  });
  const pool=new T.Mesh(new T.PlaneGeometry(70,70),mat);
  pool.rotation.x=-PI*.5;pool.position.y=-1.103;scene.add(pool);return wave;
 }
 function tiles(make,parent,s,group){
  const n=s.n,size=8.8/n,b=make();
  const center=i=>[(i%n-(n-1)/2)*size,(floor(i/n)-(n-1)/2)*size];
  const gate=center(s.route[0])[1],goal=center(s.route.at(-1))[1];
  // Layered plinth, ivory trim and turquoise stone inlay.
  b.slab('#673226',0,-.84,0,9.12,1,9.12);
  b.slab('#c48038',0,-.49,0,9.23,.16,9.23);
  b.slab('#0e625f',0,-.36,0,9.08,.14,9.08);
  b.slab('#4b281f',0,-.23,0,8.98,.18,8.98);
  for(let i=0;i<20;i++)for(const side of [-1,1]){
   b.slab('#f9d660',i*.432-4.12,-.355,4.55*side,.125,.125,.07,0,0,.785);
   b.slab('#ffdc74',4.55*side,-.355,i*.432-4.12,.07,.125,.125,.785);
  }
  for(const side of [-1,1]){
   const z=side<0?gate:goal;
   b.drum('#874127',side*5,-.68,z,.765,1.24,.84,16);
   b.drum('#eaba54',side*5,-.06,z,.711,.13,.98,16);
   b.drum('#194957',side*5,.041,z,.65,.17,.96,16);
   b.hoop('#f9c757',side*5,.13,z,.613,.064);
   b.slab('#542922',side*4.66,.012,z,.55,.125,.33*size);
  }
  b.drum('#1bbcd7',-5,.133,gate,.555,.05,1,20);
  b.slab('#2ceee6',-4.68,.14,gate,.56,.038,.269*size);
  b.drum('#9d763a',5,.13,goal,.535,.05,1,20);
  b.mesh(parent);
  const tree=make();palm(tree,0,0,0,1.29,0);leaves(tree,0,0,0,.36,1);flower(tree,-.28,.2,.1,.155,'#ff7c42');
  tree.slab('#26dcdb',-.34,-.04,0,.56,.025,.26*size);
  const grown=tree.mesh(parent,5,.181,goal);
  const water=make();water.hoop('#a9fff0',0,0,0,.445,.084);water.hoop('#72fbff',0,.046,0,.255,.12);
  water.nug('#0773cd',0,.27,0,.213,.24,.213);water.drum('#018cde',0,.54,0,.212,.41,.02,12);
  water.nug('#d7fffc',-.069,.35,.168,.065,.085,.046);
  const emblem=water.mesh(parent,-5,.162,gate);
  // One geometry per elbow and straight variant. Stone, brass, glaze, and a luminous stream share an origin.
  const stone=make(),edges=[[-.38,-.483],[.38,-.483],[.483,-.38],[.483,.38],[.38,.483],[-.38,.483],[-.483,.38],[-.483,-.38]];
  for(let i=0;i<8;i++){
   const point=(j,k,y)=>[edges[j%8][0]*k,y,edges[j%8][1]*k];
   stone.quad('#a05d37',point(i,1,-.14),point(i+1,1,-.14),point(i+1,1,0),point(i,1,0));
   stone.quad(i%2?'#e69f4e':'#f6c077',point(i,1,0),point(i+1,1,0),point(i+1,.932,.042),point(i,.932,.042));
   stone.tri('#fada92',point(i,.932,.042),point(i+1,.932,.042),[0,.042,0]);
   if(i%2)continue;
   const x=(i===0||i===6?-1:1)*.345,z=i<=2?-.345:.345;
   stone.slab('#bb7237',x,.047,z,.098,.014,.098,0,.785);
   stone.slab('#ffef99',x,.061,z,.06,.009,.06,0,.785);
  }
  const channels=[];
  const sample=(type,t,r=0,y=.058)=>type===0?[r,y,t-.5]:[.5-(.5-r)*cos(t*PI/2),y,-.5+(.5-r)*sin(t*PI/2)];
  for(let type=0;type<2;type++){
   const edge=make(),surf=make();
   for(let j=0;j<12;j++){
    const strip=(target,c,r1,r2,y1,y2=y1)=>{
     target.quad(c,sample(type,j/12,r1,y1),sample(type,(j+1)/12,r1,y1),sample(type,(j+1)/12,r2,y2),sample(type,j/12,r2,y2));
    };
    strip(edge,'#583532',-.2,.2,.05);strip(edge,'#8d5c3c',-.115,.115,.053);
    for(const k of [-1,1]){
     strip(edge,'#c78d43',.157*k,.188*k,.097,.055);
     strip(edge,'#ffe9a4',.142*k,.157*k,.097,.097);
     strip(edge,'#673729',.12*k,.142*k,.055,.097);
     strip(surf,'#0698c5',0,.148*k,.084);
     strip(surf,'#24e8e3',.026*k,.118*k,.087);
    }
    strip(surf,'#a7fff5',-.1,-.084,.089);
   }
   channels.push({edge,surf});
  }
  const models=[],items=[],droplet=make(),bud=make(),probe=make();
  droplet.nug('#ffffff',0,0,0,.038,.017,.042);
  leaves(bud,0,0,0,.109,3);flower(bud,0,.105,0,.077,'#fff066');
  probe.hoop('#fff6a8',0,0,0,.37,.054,36);probe.hoop('#ffab18',0,0,0,.398,.035,36);
  const circle=probe.mesh(parent);circle.visible=false;
  function instance(name,factory,root){
   const a=models[name];if(!a)return models[name]=factory.mesh(root);
   const m=a.clone(false);root.add(m);return m;
  }
  function orientation(v){return [5,10].includes(v)?[0,v===5?0:1]:[1,[3,6,12,9].indexOf(v)]}
  for(let i=0;i<s.tiles.length;i++){
   const [x,z]=center(i),node=group(parent,x,0,z),[type,k]=orientation(s.tiles[i]);
   node.scale.setScalar(size);
   instance('stone',stone,node);instance('c'+type,channels[type].edge,node);
   const wet=instance('w'+type,channels[type].surf,node),spark=instance('dot',droplet,node);
   const flower=s.sprouts.includes(i)?instance('bud',bud,node):null;
   flower?.position.set(.338,.06,-.338);
   node.rotation.y=-k*PI/2;
   items.push({node,type,wet,spark,flower,rotation:node.rotation.y,val:s.tiles[i],lag:0,fill:false});
  }
  return {size,center,items,circle,grown,emblem,goal,sample};
 }
 function fetchWater(s){
  const reach=[],n=s.n,start=s.route[0],dx=[0,1,0,-1],dz=[-1,0,1,0],q=[];
  if(s.tiles[start]&8){q.push(start);reach[start]={from:3,step:0}}
  for(let k=0;k<q.length;k++){
   const i=q[k];
   for(let d=0;d<4;d++){
    const x=i%n+dx[d],z=floor(i/n)+dz[d],j=z*n+x;
    if(x<0||x>=n||z<0||z>=n||reach[j]||!(s.tiles[i]&(1<<d))||!(s.tiles[j]&(1<<((d+2)%4))))continue;
    reach[j]={from:(d+2)%4,step:k+1};q.push(j);
   }
  }
  return reach;
 }
 function campBoard(make,parent,s,group){
  const n=s.n,size=10.35/n,rnd=rng(243+s.round*31),b=make();
  const center=i=>[(i%n-(n-1)/2)*size,(floor(i/n)-(n-1)/2)*size];
  const pos=(x,y)=>[(x-210)*10.35/404,(y-210)*10.35/404];
  b.slab('#723936',0,-.77,0,10.7,1.22,10.7);b.slab('#ba6137',0,-.49,0,10.79,.28,10.79);
  b.slab('#d99743',0,-.22,0,10.86,.31,10.86);b.slab('#e0aa6c',0,-.086,0,10.92,.123,10.92);
  const icons=[],fruit=[];
  for(let i=0;i<n*n;i++){
   const [x,z]=center(i),sz=size;
   if(!s.grid[i]){
    b.nug('#ba7142',x,-.02,z,sz*.68,.25,sz*.62);
    b.nug('#c99655',x+.105*sz,-.015,z+.135*sz,sz*.74,.026,sz*.75);
    b.nug('#9e6739',x+.118*sz,.003,z+.111*sz,sz*.641,.036,sz*.694);
    for(let j=0;j<5;j++){
     const a=j*1.62,h=(.13+rnd()*.3)*sz,r=(.23+rnd()*.16)*sz;
     b.nug(j%2?'#9d5338':'#bf693d',x+cos(a)*.222*sz,h*.21,z+sin(a)*.22*sz,r,h,r,0,a);
     b.nug('#e48949',x+cos(a)*.222*sz,h*.85,z+sin(a)*.22*sz,r*.89,h*.58,r*.79,.15,a);
    }
    leaves(b,x-.24*sz,.12,z+.29*sz,.22*sz,i);
    if(i%3===1)palm(b,x,.23,z,.89*sz,i);
    if(i%2)leaves(b,x+.344*sz,.07,z+.33*sz,.244*sz,i+2);
    if(i%5===0)flower(b,x-.225*sz,.235,z+.36*sz,.079*sz,'#ffe161');
    continue;
   }
   for(let j=0;j<12;j++){
    const u=x+(rnd()-.5)*sz,v=z+(rnd()-.5)*sz;
    b.nug(j%3===0?'#bf8946':'#f5c77f',u,-.016,v,.098*rnd(),.019,.064*rnd());
   }
   if(s.grid[i]===2){
    b.nug('#ce7a37',x,-.015,z,.49*sz,.063,.44*sz);
    for(let row=-1;row<=1;row++)for(let j=0;j<6;j++){
     const p=a=>[x+(a-3)*.104*sz,.06,z+(.18*row+.05*sin(a))*sz];
     b.rod('#ffe080',p(j),p(j+1),.026*sz);
    }
   }
   if(s.grid[i]===3){
    const f=make();
    for(let j=-1;j<2;j++)f.nug('#fd8e27',.126*j,.15,0,.105,.178,.115,0,0,j*.41);
    leaves(f,0,.31,0,.15,1);f.hoop('#ffe663',0,.035,0,.32,.06);
    fruit.push({i,item:f.mesh(parent,x,.05,z)});
   }
  }
  // Spring rock, collecting basin and wet garden.
  b.drum('#9e5c33',0,0,0,size*.57,.16,1,18);
  b.drum('#13c3d5',0,.076,0,size*.495,.062,1,20);
  b.hoop('#dffce2',0,.108,0,size*.416,.043);
  for(let j=-1;j<2;j++){
   b.nug('#7c4b38',j*.306*size,.19,-size*.33,.32*size,.36*size,.294*size);
   b.nug('#ac7454',j*.306*size,.55,-size*.33,.26*size,.32*size,.26*size);
   leaves(b,j*.39*size,.21,-.26*size,.257,j);
  }
  b.rod('#16c5f2',[0,.65,-.42],[0,.16,.11],.133);b.rod('#f1fff7',[0,.64,-.29],[0,.16,.19],.049);
  b.mesh(parent);
  for(const i of s.tents){
   const [x,z]=center(i),root=group(parent,x,0,z);
   root.scale.setScalar(size);
   const t=make();
   t.nug('#b6773d',.112,.001,.078,.655,.045,.56);
   t.nug('#a66230',0,0,0,.565,.049,.49);
   t.nug('#724323',0,.044,0,.437,.032,.39);
   // Sewn wedge tent with open flap, brass finials, striped fabric and guy ropes.
   t.slab('#432638',0,.21,.158,.64,.311,.19);
   for(const k of [-1,1]){
    t.rod('#6e3d29',[k*.38,0,.34],[k*.38,.37,.34],.024);
    t.rod('#f7da81',[0,.68,.31],[k*.44,0,.45],.009);
    t.rod('#f7da81',[0,.68,-.31],[k*.44,0,-.45],.009);
    t.slab('#da6b31',k*.34,.16,0,.099,.32,.635);
    t.quad('#f4ce87',[0,.585,.335],[k*.354,.305,.335],[k*.35,.037,.332],[k*.19,.037,.332]);
    t.tri('#a44425',[0,.58,.35],[k*.35,.303,.35],[k*.19,.259,.35]);
    t.drum('#ffb947',k*.28,.163,.383,.05,.158,.73,8);
    for(let j=0;j<7;j++){
     const roof=(v,w)=>[v*k,.65-v*.86+(w*w)*.41,w];
     t.quad(j===1||j===5?'#ffe690':'#b83322',roof(0,j*.116-.406),roof(.461,j*.116-.406),roof(.461,(j+1)*.116-.406),roof(0,(j+1)*.116-.406));
    }
    t.rod('#ffe5a4',[0,.712,.415],[k*.457,.309,.415],.021);
   }
   t.rod('#ffca65',[0,.638,-.414],[0,.638,.419],.024);
   t.mesh(root);
   const a=make(),d=make();
   // Water-drop silhouette faces the player even in bird's-eye view.
   a.nug('#fffeda',0,.01,-.085,.232,.207,.071);
   a.drum('#fffeda',0,.163,-.115,.192,.367,.01,13);
   a.nug('#044887',0,0,0,.196,.183,.111);
   a.drum('#044887',0,.156,0,.19,.318,.01,13);
   a.nug('#1fd4fa',0,0,.049,.157,.155,.091);a.drum('#26c7fc',0,.137,.047,.146,.26,.012,13);
   a.nug('#ffffff',-.058,.036,.132,.044,.065,.024);
   if(s.star===i){
    const pt=j=>[-.272+sin(j*PI/5)*(j%2?.066:.156),.12+cos(j*PI/5)*(j%2?.066:.156),.1];
    for(let j=0;j<10;j++)a.tri('#ffcd16',[-.272,.12,.11],pt(j),pt(j+1));
   }
   // Split ring out as its own horizontal guide.
   const hoop=make();hoop.hoop('#fff19c',0,.062,0,.523,.035);
   const ring=hoop.mesh(root);
   d.nug('#007558',0,0,0,.184,.183,.075);
   d.rod('#efff94',[-.114,.01,.081],[-.03,-.083,.081],.025);
   d.rod('#efff94',[-.034,-.085,.081],[.12,.089,.081],.026);
   const marker=a.mesh(root,0,.83,.296),ok=d.mesh(root,0,.82,.29);
   marker.rotation.x=ok.rotation.x=-.84;
   icons.push({i,marker,ok,ring,root});
  }
  return {size,center,pos,icons,fruit};
 }

 function play({host,api,s,id,title,setup}){
  const T=window.THREE,camp=id===8;
  if(!T||(camp&&!window.BO3D?.models?.trioKid))return null;
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})}
  catch(_){return null}
  const root=document.createElement('div');root.className='sp3d';root.dataset.game=id;
  root.innerHTML='<style>'+css+'</style><div class="sp3-bar"><div><b></b><span></span></div><div><strong></strong><em class="sp3-meter"><i></i></em></div></div><div class="sp3-float" role="status" hidden></div><div class="sp3-ctl"><button type="button" class="sp3-dash"></button><button type="button" class="sp3-action"></button></div>';
  const $=q=>root.querySelector(q),toast=$('.sp3-float'),action=$('.sp3-action'),dash=$('.sp3-dash'),goal=$('.sp3-bar span'),detail=$('strong'),meter=$('i'),name=$('.sp3-bar b');
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('role','application');canvas.setAttribute('aria-label',title);
  root.prepend(canvas);host.append(root);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,120),ray=new T.Raycaster();
  scene.background=new T.Color('#239baf');
  const sunny=new T.HemisphereLight('#fffde8','#ffd2ae',.77),sun=new T.DirectionalLight('#fff0d9',.88);
  sun.position.set(-6,9,1);const rim=new T.DirectionalLight('#cfecff',.27);rim.position.set(2,2,-6);
  scene.add(sunny,sun,rim);
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  // Fine grain is evaluated in world coordinates; it follows moving water gates instead of the camera.
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 spRock;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n spRock=position;');
   shader.fragmentShader='varying vec3 spRock;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 grain=fract(spRock*vec3(16.1271,17.6817,23.5833));
     grain+=dot(grain,grain.yzx+18.576);
     float freckles=fract((grain.x+grain.y)*grain.z);
     float ridge=sin(11.71*spRock.z+3.8*spRock.x+1.54*sin(spRock.x*3.115+spRock.z*4.341));
     diffuseColor.rgb*=.982+.084*(freckles-.5)+.018*ridge;
   `);
  };
  const {group:make,release}=atelier(T,mat);
  const desc=valley(make,scene,camp),current=waterSurface(T,scene);
  const group=(p,x=0,y=0,z=0)=>{const a=new T.Group();p.add(a);a.position.set(x,y,z);return a};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctl=new AbortController(),on=(target,event,fn)=>target.addEventListener(event,fn,{signal:ctl.signal});
  let dead=false,time=0,ttl=0,course=api.stage(),freeze=0,pulse=0,focus=0,dashLife=0,cool=0;
  let cursor=-1,ramp=0,board,deck,water=[],snapshot,reach,ring,hero,trail,actor,bag,previous,heading=0,progress=0,shiftX=0,shiftZ=0;
  let h,w,angle,worldH,quality=1.6,frames=0,slow=0;
  const keys=new Set(),parts=[],point=new T.Vector3(),vector=new T.Vector2();
  const white=new T.MeshBasicMaterial({color:0xf5ffdb}),gem=new T.MeshBasicMaterial({color:0xffdc4b});
  const prism=new T.OctahedronGeometry(1);
  function dot(parent,m=white){const o=new T.Mesh(prism,m);parent.add(o);return o}
  const droplets=Array.from({length:45},()=>dot(scene));
  const poison=()=>dead||host.inert||document.hidden;
  function tell(el,text){if(el.textContent!==text)el.textContent=text}
  function hud(label,desc,verb,ratio){
   tell(name,label);tell(detail,desc);tell(action,verb);
   meter.style.transform='scaleX('+clamp(ratio,0,1)+')';
  }
  function minute(amount=0){
   if(!s.minute||s.minute.stage!==course)s.minute={stage:course,quota:camp?4+floor(course/2):course<5?2:1,value:0};
   const m=s.minute;m.value+=amount;
   if(amount&&m.value===m.quota)api.add(15);
   tell(goal,(m.value>=m.quota?'★ 달성 ':'1분 목표 ')+m.value+'/'+m.quota+(camp?'동이':'판'));
  }
  function notice(str,life=1.35){
   if(!camp&&s.done&&s.flowChain>1)str='도움 없이 '+s.flowChain+'판 연속!  +'+s.flowChain*3+'점';
   if(camp&&s.chain>1&&s.since===0&&!s.done)str=s.chain+'연속 배달!  +'+min(s.chain*2,12)+'점';
   toast.hidden=false;ttl=life;toast.textContent=str;
  }
  function burst(x,y,count=12){
   if(!board||reduced)return;
   const X=(x-210)*(camp?10.35/404:8.8/342),Z=(y-210)*(camp?10.35/404:8.8/342);
   for(let i=0;i<count&&parts.length<80;i++){
    const p=dot(scene,i%3?gem:white),a=TAU*i/count,rad=.7+Math.random()*2.2;
    p.position.set(X,.47,Z);p.scale.setScalar(.13);
    parts.push({p,t:0,x:cos(a)*rad,z:sin(a)*rad,v:2.7+Math.random()*3.55});
   }
  }
  function reward(amount,p,win=false){
   if(camp&&!win&&amount>=13){
    const quick=amount===23||(amount===18&&s.current!==s.star);
    s.chain=quick?min((s.chain||0)+1,100):1;
    if(s.chain>1)amount+=min(12,2*s.chain);
    cool=max(0,cool-1.8);actor?.act('wave');
   }
   if(!camp&&win){
    s.flowChain=s.assists?0:min(8,(s.flowChain||0)+1);
    if(s.flowChain>1)amount+=s.flowChain*3;
   }
   pulse=win?1:.45;
   api.add(amount);api.fx(win?'win':'good');burst(p.x,p.y,win?30:10);
  }
  const move=(p,d,speed,dt)=>{
   const len=hypot(d.x-p.x,d.y-p.y);if(len<.001)return true;
   heading=Math.atan2(d.x-p.x,d.y-p.y);
   const f=min(1,speed*dt*(dashLife>0?1.72:1)/len);
   p.x+=(d.x-p.x)*f;p.y+=(d.y-p.y)*f;return f===1;
  };
  const game=setup({s,api,keys,quiet:reduced,move,minute,notice,burst,reward,hud,time:()=>time,stage:()=>course,refresh(){},finish:dt=>{freeze=dt}});
  api.hint(game.help);minute();game.start();
  const label=()=>api.hint(camp?(s.jars?'파란 물방울을 눌러! 가는 길에 질주도 해 봐.':'다른 장막을 고르면 물을 담고 달려가!'):
   s.sprouts.length?'새싹을 모두 적시고 오른쪽 나무까지 이어요.':'왼쪽 샘에서 오른쪽 나무까지! 칸을 눌러 돌려요.');
  function clean(node,whole=false){
   const free=new Set();
   node.traverse(obj=>{
    if(obj.geometry&&(whole||obj.geometry!==prism))free.add(obj.geometry);
    if(whole&&obj.material)for(const m of [].concat(obj.material)){free.add(m);if(m.map)free.add(m.map)}
   });
   for(const item of free)item.dispose();node.parent?.remove(node);
  }
  function rebuild(){
   if(deck)clean(deck);
   deck=group(scene);
   board=camp?campBoard(make,deck,s,group):tiles(make,deck,s,group);
   cursor=-1;reach=null;snapshot='';progress=0;ramp=focus=0;
   if(camp){
    const r=make();r.hoop('#053d45',0,.012,0,.47,.095);r.hoop('#aefff3',0,.032,0,.45,.046);
    r.nug('#784322',0,0,0,.35,.027,.28);
    ring=r.mesh(deck);previous={...s.p};heading=0;dashLife=0;cool=0;
    for(const p of trail||[])p.visible=false;
   }
   label();
  }
  rebuild();
  if(camp){
   actor=window.BO3D.models.trioKid(['choeon','hyu','onwoo'][s.kid]||'choeon',{lite:true});
   hero=actor.group;scene.add(hero);
   const bottle=make();bottle.nug('#a55530',0,.05,0,.16,.182,.16);bottle.drum('#ffc658',0,.23,0,.093,.09,.77,10);
   bottle.hoop('#5eeefe',0,.25,0,.081,.21);bottle.hoop('#eab84f',0,.05,0,.157,.092);
   bag=bottle.mesh(hero,.235*actor.size.height,.448*actor.size.height,.18*actor.size.height);bag.scale.setScalar(.71*actor.size.height);
   const flare=new T.MeshBasicMaterial({color:'#fffba4'});
   trail=Array.from({length:12},()=>dot(scene,flare));
   trail.forEach(p=>p.visible=false);
  }
  const ground=new T.Plane(new T.Vector3(0,1,0),camp?-.03:-.08);
  function size(){
   w=root.clientWidth;h=root.clientHeight;
   if(!w||!h)return;
   renderer.setPixelRatio(min(quality,devicePixelRatio||1,sqrt(1190000/(w*h))));
   renderer.setSize(w,h,false);
   const wide=w/h>1.05;
   const safeWidth=wide?w*.541:w*.977;
   const safeHeight=wide?h*.945:max(80,h-(h>500?164:132));
   angle=clamp(.81+.15*(safeHeight/safeWidth-.72),.74,camp?.969:1.03);
   const span=camp?11.25:11.65,depth=camp?11.7:9.38;
   worldH=h*max(span/safeWidth,(depth*sin(angle)+.82)/safeHeight);
   shiftZ=wide?0:clamp((h>500?6:3)*worldH/h,0,.26);
   camera.left=-(camera.right=worldH*w/h*.5);camera.bottom=-(camera.top=worldH*.5);
   camera.updateProjectionMatrix();
  }
  const ro=new ResizeObserver(size);ro.observe(root);size();
  function look(){
   const incline=angle+(reduced?0:.009*sin(time*.76));
   const y=camp?.36:.12;
   camera.position.set(shiftX,30*sin(incline)+y,30*cos(incline)+shiftZ);
   camera.lookAt(shiftX,y,shiftZ);
   camera.updateMatrixWorld();
  }
  function dropOn(i){
   const p={x:(i%s.n+.5)*(camp?404:342)/s.n+(camp?8:39),y:(floor(i/s.n)+.5)*(camp?404:342)/s.n+(camp?8:39)};
   cursor=i;ramp=.61;focus=0;game.tap(p);
  }
  function pick(e){
   if(poison()||freeze||e.button!==0)return;
   e.preventDefault();canvas.focus({preventScroll:true});
   const r=canvas.getBoundingClientRect();
   vector.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
   if(camp){
    // The visible droplet is deliberately above the tent. Its screen-space hit area follows its bob.
    let best=Infinity,choice=-1;
    for(const icon of board.icons)if(s.waiting.includes(icon.i)){
     const [x,z]=board.center(icon.i);
     for(const dy of [0,.56,1]){
      point.set(x,dy*board.size,z+.18*board.size).project(camera);
      const d=hypot((point.x-vector.x)*w,(point.y-vector.y)*h)*.5;
      if(d<best&&d<max(19,min(54,board.size*h/worldH*.55))){best=d;choice=icon.i}
     }
    }
    if(choice>=0){dropOn(choice);return}
   }
   ray.setFromCamera(vector,camera);ray.ray.intersectPlane(ground,point);
   const x=floor(point.x/board.size+s.n/2),z=floor(point.z/board.size+s.n/2);
   if(x<0||z<0||x>=s.n||z>=s.n)return;
   dropOn(x+z*s.n);
  }
  function special(){
   if(poison()||freeze||cool>0)return;
   if(camp){
    dashLife=3.5;cool=8.5;actor.act('reach');burst(s.p.x,s.p.y,12);notice('바람 질주! 3.5초',1.1);api.fx('good');
   }else{
    const i=s.route.find(k=>s.want[k]!==s.tiles[k]);
    if(i===undefined)return;
    cursor=i;focus=3.5;ramp=.65;cool=5;
    let v=s.tiles[i],k=0;
    while(v!==s.want[i]&&k<4){v=((v<<1)&15)|(v>>3);k++}
    notice('빛나는 칸을 '+k+'번 눌러 봐!',1.8);api.fx('good');
   }
  }
  const assist=()=>{
   if(poison()||freeze)return;
   if(!camp){cursor=s.route.find(k=>s.want[k]!==s.tiles[k])??-1;ramp=.77;focus=0}
   game.action();
  };
  on(canvas,'pointerdown',pick);on(action,'click',assist);on(dash,'click',special);
  const directions={ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3,KeyW:0,KeyD:1,KeyS:2,KeyA:3};
  on(window,'keydown',e=>{
   if(poison()||freeze||e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.code in directions){
    e.preventDefault();canvas.focus({preventScroll:true});
    const d=directions[e.code];
    if(camp){keys.add(d);game.key(d,e.repeat)}
    else{
     if(cursor<0)cursor=s.route[0];
     else{
      const x=cursor%s.n+[0,1,0,-1][d],z=floor(cursor/s.n)+[-1,0,1,0][d];
      if(x>=0&&z>=0&&x<s.n&&z<s.n)cursor=x+z*s.n;
     }
     focus=10;
    }
   }else if(!e.repeat&&(e.code==='Enter'||e.code==='Space')){
    if(e.target?.closest?.('button,a,input'))return;
    e.preventDefault();camp?assist():dropOn(cursor<0?s.route[0]:cursor);
   }else if(e.code==='KeyH'&&!e.repeat)assist();
   else if(e.code==='ShiftLeft'&&!e.repeat)special();
  });
  on(window,'keyup',e=>keys.delete(directions[e.code]));on(window,'blur',()=>keys.clear());
  const lock=new MutationObserver(()=>{if(host.inert)keys.clear()});lock.observe(host,{attributes:true,attributeFilter:['inert']});
  function animateTiles(t,dt){
   const tag=s.tiles.join('.');
   if(tag!==snapshot){
    const old=water;water=fetchWater(s);snapshot=tag;
    const prefix=old.filter(Boolean).length;
    for(let i=0;i<board.items.length;i++){
     const a=board.items[i],v=s.tiles[i];
     if(a.val!==v){
      let spin=0;
      while(a.val!==v&&spin<4){a.val=(a.val<<1&15)|(a.val>>3);spin++}
      a.val=v;a.rotation-=spin*PI/2;cursor=i;ramp=.53;
     }
     if(!a.fill&&water[i])a.lag=reduced?0:.075*clamp(water[i].step-prefix,0,9);
     if(!water[i])a.fill=false;
    }
   }
   for(let i=0;i<board.items.length;i++){
    const a=board.items[i];
    if(a.lag>0)a.lag-=dt;
    a.fill=!!water[i]&&a.lag<=0;
    const shift=a.rotation-a.node.rotation.y;
    a.node.rotation.y+=shift*(reduced?1:1-exp(-dt*19));
    a.node.position.y=reduced?0:min(.355,Math.abs(shift)*.33);
    a.wet.visible=a.spark.visible=a.fill;
    if(a.flower)a.flower.scale.setScalar(a.fill?1.36:.74);
    if(a.fill){
     const k=(Math.round(-a.rotation*2/PI)%4+4)%4,rev=water[i].from!==k;
     const t0=(t*1.4+.17*i)%1;
     const pp=board.sample(a.type,rev?1-t0:t0,.01,.103);
     a.spark.position.set(...pp);
    }
   }
   const mark=focus>0||ramp>0?cursor:!water[s.route[0]]?s.route[0]:-1;
   board.circle.visible=mark>=0&&!s.done;
   if(mark>=0){
    const [x,z]=board.center(mark);board.circle.position.set(x,.19,z);
    board.circle.scale.setScalar(board.size*(.95+.075*sin(5*t)));
   }
   const grew=board.grown.scale.x;
   board.grown.scale.setScalar(grew+((s.done?1.72:.83)-grew)*(1-exp(-dt*6)));
   board.emblem.position.y=.148+.068*sin(3*t);
  }
  function animateHero(t,dt){
   const [x,z]=board.pos(s.p.x,s.p.y),active=hypot(s.p.x-previous.x,s.p.y-previous.y)>.0001;
   previous.x=s.p.x;previous.y=s.p.y;
   for(const a of board.icons){
    const need=s.waiting.includes(a.i);a.marker.visible=a.ring.visible=need;a.ok.visible=!need;
    a.marker.position.y=.813+.074*sin(4*t+a.i);
    a.ring.scale.setScalar(1+.045*sin(4*t+a.i));
   }
   for(const a of board.fruit){a.item.visible=s.grid[a.i]===3;a.item.position.y=.08+.066*sin(t*4+a.i)}
   const scale=board.size;
   hero.scale.setScalar(1.495*scale/actor.size.height);
   const atTent=s.tents.includes(s.current)&&!active;
   hero.position.set(x,.064+max(0,.57-.9*hypot(x,z)),z+(atTent?.367*scale:.09));
   ring.position.set(x,.072,z);ring.scale.setScalar(scale);
   hero.rotation.y+=Math.atan2(sin(heading-hero.rotation.y),cos(heading-hero.rotation.y))*(1-exp(-dt*15));
   actor.update(dt,active?(dashLife>0||s.boost>0?3.45:2.15):0);
   bag.visible=s.jars>0;
   if(!reduced&&active&&(dashLife>0||s.boost>0)){
    const a=trail[floor(time*27)%trail.length];a.position.set(x+.17*cos(33*t),.2,z+.19*sin(23*t));a.scale.setScalar(.19);a.visible=true;
   }
   for(const a of trail)if(a.visible){a.scale.multiplyScalar(exp(-dt*3.38));a.position.y+=dt*.75;if(a.scale.x<.03)a.visible=false}
  }
  function tick(dt){
   if(poison())return;
   time+=dt;
   if(course!==api.stage()){course=api.stage();minute();game.advance?.();label()}
   if(ttl>0&&(ttl-=dt)<=0)toast.hidden=true;
   if(freeze>0){freeze-=dt;if(freeze<=0){freeze=0;game.next();rebuild()}}
   else game.step(dt);
   pulse=max(0,pulse-dt);cool=max(0,cool-dt);dashLife=max(0,dashLife-dt);ramp=max(0,ramp-dt);focus=max(0,focus-dt);
   dash.disabled=cool>0;
   tell(dash,dashLife>0?'질주 '+Math.ceil(dashLife)+'초':cool>0?'충전 '+Math.ceil(cool)+'초':camp?'바람 질주':'다음 칸 비추기');
   const t=reduced?0:time;
   if(camp)animateHero(t,dt);else animateTiles(t,dt);
   for(let i=0;i<droplets.length;i++){
    const a=droplets[i],f=desc[i%3],m=(i*.3174+t*(1.1+.17*sin(i*31)))%1;
    a.position.set(f.x+.437*f.w*sin(i*1.25),f.top-.39-(f.top+.42)*m,f.z+.34*m+.043);
    a.scale.set(.02+.03*(i%4),.14+.15*sin(i),.041);
   }
   for(let i=parts.length-1;i>=0;i--){
    const a=parts[i];a.t+=dt;a.p.position.x+=a.x*dt;a.p.position.z+=a.z*dt;a.p.position.y+=dt*a.v;a.v-=dt*10;
    a.p.rotation.z+=dt*5;a.p.scale.setScalar(max(0,.16*(1-a.t)));
    if(a.t>=1){scene.remove(a.p);parts.splice(i,1)}
   }
   if(!w||!h)return;
   // A slow change of light as a new minute starts. Keep bright edges on paths, including twilight.
   const tint=.5-.5*cos(api.time()*TAU/174);
   sunny.intensity=.58-.079*tint;
   sun.color.setRGB(1,.88-.27*tint,.715-.25*tint);
   rim.intensity=.088+.12*tint;sun.intensity=.511;current.value=t;
   look();renderer.render(scene,camera);
   frames++;if(dt>.045)slow++;
   if(frames===32&&slow>18&&quality>1){quality=1;size()}
  }
  function destroy(){
   if(dead)return;dead=true;ctl.abort();ro.disconnect();lock.disconnect();keys.clear();
   clean(scene,true);mat.dispose();gem.dispose();white.dispose();release();renderer.dispose();renderer.forceContextLoss();root.remove();
  }
  tick(0);return {tick,destroy};
 }
 window.BOExpSprings=play;
})();

