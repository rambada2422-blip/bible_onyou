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
 .sp3d .sp3-bar .sp3-quest{pointer-events:none;position:absolute;left:50%;top:calc(100cqh - clamp(48px,8cqh,66px) - 64px);transform:translateX(-50%);max-width:91%;display:block;word-break:keep-all;line-height:1.2;overflow:hidden;white-space:nowrap;color:#fffbe1;font-size:clamp(13px,3.65cqw,17px);padding:8px 15px 10px;background:linear-gradient(160deg,#184450ee,#022934df);border:1.5px solid #dcffffa8;border-radius:25px}
 .sp3d .sp3-bar .sp3-quest.warn{background:linear-gradient(155deg,#bb4c0a,#822a18f5);color:white;border-color:#fff2a8}
 .sp3d .sp3-bar .sp3-quest i{position:absolute;bottom:0;left:0;right:0;height:5px;transform-origin:left;background:linear-gradient(90deg,#ffab22,#fffbbf)}
 .sp3d button.sp3-dash.sp3-hot{border-color:#fff9ad;background:linear-gradient(165deg,#fa681b,#992205);box-shadow:0 0 0 3px white,0 0 19px 6px #ff9f1c}
 .sp3d[data-game="8"] .sp3-bar>div:not(.sp3-quest){background:linear-gradient(135deg,#421e30f2,#601e10e8)}
 .sp3d[data-game="8"] .sp3-meter{background:#9e532b}
 .sp3d .sp3-bar .sp3-quest[hidden]{display:none}
 @container (min-aspect-ratio: 21/20){
  .sp3d .sp3-bar .sp3-quest{position:relative;top:auto;left:auto;transform:none;max-width:100%;white-space:normal;padding:8px 5px 10px;font-size:clamp(11px,2.4cqw,15px);border-radius:14px}
 }
 @container (max-aspect-ratio: 21/20) and (min-aspect-ratio: 76/100){
  .sp3d .sp3-bar .sp3-quest{display:none}
 }
 @container (max-height: 585px) and (max-aspect-ratio: 21/20){
  .sp3d .sp3-bar .sp3-quest{display:none}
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
  b.slab('#007b86',0,-1.45,12,100,.3,39.7);
  for(let i=0;i<90;i++){
   const x=(rnd()-.5)*40,z=rnd()*21-7;
   if(Math.abs(x)>5.75||Math.abs(z)>5.7)b.nug('#adb952',x,-1.02,z,.062+rnd()*.11,.023,.13+rnd()*.09,0,rnd()*PI);
  }
  // Canyon walls, wind-carved ledges and hanging meadows.
  const rock=camp?['#863c2c','#b35f31','#d98645','#ebaa58']:['#404c71','#65768c','#859787','#d1a35e'];
  for(let i=0;i<33;i++){
   const x=(i-16)*1.36,z=-6.45-rnd()*.41,r=1.34+rnd()*.61,h=1.55+rnd()*.91;
   for(let j=0;j<5;j++)b.drum(rock[min(j,3)],x+.15*sin(i+j),-1.5+(j+.5)*h/5,z,r*(1-.084*j),h*.22,.9,7,0,i*.77);
   b.nug('#547b31',x,h-1.52,z,r*.73,.36,r*.61);
   if(i%3===0&&Math.abs(x)>3.0)palm(b,x,h-1.43,z,1.6+rnd(),i);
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
   const x=(f-1)*4.48,z=-5.91,top=f===1?2.64:1.52,w=f===1?2.14:1.02;
   for(const side of [-1,1]){
    const xx=x+side*(w*.5+.59);
    b.nug('#a56838',xx,top-.64,z-.65,.89,.78,.61);
    b.nug('#579f46',xx,top-.35,z-.71,1.064,.4,.56);
    for(let j=0;j<6;j++)leaves(b,xx+.47*sin(j),top-.13,z-.59+.27*cos(j),.443,side);
   }
   for(let k=0;k<4;k++)b.slab(rock[k],x,-.68+(top+1)*k/4,-6.74,w+.34,(top+1)*.27,1.56);
   for(const side of [-1,1]){
    for(let k=0;k<4;k++){
     const dx=x+side*(.52*w+.38);
     b.nug(rock[k],dx,-.99+(top+.5)*k/4,z-.028,.67,.67,.56,0,k*.7);
     b.nug('#b76841',dx-side*.15,-.88+(top+.5)*k/4,z+.16,.41,.37,.41,0,k*.95);
     leaves(b,dx,.019+(top+.5)*k/4,z+.22,.28,k);
     if(k===3)palm(b,dx-side*.14,.12+(top+.5)*k/4,z+.05,1.23,side);
    }
    b.nug('#447c3d',x+side*(.53*w+.51),top-.64,z-.06,.79,.43,.66);
    for(let k=0;k<9;k++)leaves(b,x+side*(.54*w+.98*rnd()),top-.33,z-.52*rnd(),.29+rnd()*.25,k);
   }
   for(let j=0;j<14;j++){
    const cx=x+(j-6.5)*w/14;
    const p=[cx,top+.29,-7.055],q=[cx,top+.29,z-.42],r=[cx,top-.49,z+.09],u=[cx,-1,z+.36];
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

 function waterSurface(T,scene,noon){
  const wave={value:0};
  const mat=new T.ShaderMaterial({
   uniforms:{wave,cloud:{value:noon?.texture||null},crop:noon?.uniforms?.skyRect||{value:new T.Vector4(0,0,1,1)},summer:{value:noon?1:0}},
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
    uniform sampler2D cloud;
    uniform vec4 crop;
    uniform float summer;
    void main(){
     vec2 p=flowPos;
     float t=wave*.8;
     p+=.12*vec2(sin(p.y*3.96+t)+sin(p.x*1.28-.4*t),sin(p.x*3.85+.6*t)+cos(p.y*2.7+t));
     float r=sin(p.y*6.7+p.x*1.03+t*2.)+cos(p.y*11.3-p.x*4.14+t)+.61*cos(p.x*7.3+p.y*5.51-2.4*t);
     float depth=smoothstep(4.34,7.7,max(abs(p.x),abs(p.y)));
     vec3 water=mix(vec3(.013,.269,.517),vec3(.047,.732,.725),depth);
     water+=vec3(.011,.036,.052)*r;
     water+=vec3(.19,.206,.171)*smoothstep(1.75,2.27,r);
     water+=vec3(.68,.59,.45)*smoothstep(2.29,2.55,r);
     vec2 wr=vec2(clamp(.5+.058*p.x+.016*r,.011,.989),.774+.14*clamp((p.y-3.2)/7.,.0,1.)+.032*r);
     vec3 reflection=texture2D(cloud,clamp(crop.xy+crop.zw*wr,.002,.998)).rgb;
     float gleam=.4*smoothstep(4.4,7.2,p.y)+.16*smoothstep(4.6,5.7,abs(p.x));
     float sparkle=sin(36.*p.y+4.*p.x+t)+sin(28.*p.y-6.*p.x+2.*t);
     water=mix(water,reflection,summer*clamp(.17+gleam+.07*r,0.,.71));
     water+=vec3(.97,.93,.78)*smoothstep(1.72,2.,sparkle)*(.31+.65*exp(-.61*abs(p.x-1.7)));
     water+=vec3(.048,.071,.092)*pow(.5+.5*cos(19.*p.y-3.*p.x+sin(6.*p.x-2.*t)+r),9.);
     water*=.71+.29*smoothstep(4.5,5.85,max(abs(p.x),abs(p.y)));
     gl_FragColor=vec4(water,1.);
    }`
  });
  const pool=new T.Mesh(new T.PlaneGeometry(70,39.78),mat);
  pool.rotation.x=-PI*.5;pool.position.set(0,-1.103,12);scene.add(pool);return wave;
 }
 // The glass garden and the caravan pass never share a cliff or water surface.
 function outpost(make,scene,T){
  const rnd=rng(521588),b=make(),wall=['#5f545c','#956756','#b07b60','#dca05e','#f8c97f'];
  const post=(x,y,z,h,r=.058)=>b.rod('#692d1b',[x,y,z],[x,y+h,z],r,.84);
  b.slab('#cc905b',0,-1.47,12,100,.7,40);
  for(let i=0;i<28;i++){
   const x=(i-14)*2.15,z=4+rnd()*3;
   b.nug('#ce643d',x,-1.31,z,2.65,.42,1.6,0,rnd());
   for(let j=0;j<4;j++)b.nug(j%2?'#e6884e':'#fbbd68',x,-1.28,9+j*1.1+rnd(),1.75,.36,1.43,0,rnd());
  }
  for(let i=0;i<82;i++){
   const x=-17+rnd()*34,y=-1.08,z=5.8+rnd()*5.45;
   b.nug(i%3?'#bb562b':'#f7c668',x,y,z,.045+rnd()*.122,.034,.045+rnd()*.112,0,rnd());
   if(i%7===0)leaves(b,x,-1.11,z,.29,rnd());
  }
  function stack(x,z,r,h){
   const a=rnd()*PI;
   for(let j=0;j<5;j++)b.drum(wall[j],x+.32*sin(j*.75+a),-1.18+(j+.5)*h/5,z,r*(1-.081*j),h*.208,j%2?.974:.822,7,0,a);
   b.nug('#f8a84f',x,h-1.28,z,r*.708,.2,r*.715);
  }
  for(let i=-12;i<=12;i++){
   const x=1.78*i,h=(Math.abs(x)>5.1?2.4:.69)+1.7*rnd();
   if(Math.abs(x)<2.6)continue;
   stack(x,-6.24-rnd()*.3,1.35,h);
  }
  for(let i=-7;i<=7;i++){
   const x=i*.637;
   const z=-7.34+.19*cos(i);
   if(i!==0)b.drum('#597056',x,-.996,z,.827,.59+Math.abs(x)*.47,.057,5,0,.71*i);
   b.nug('#919940',x,-.953,z,.86,.06+.102*Math.abs(x),.49);
  }
  function awning(x,y,z,r,c){
   const cloth=(j,k)=>[x+(j/6-.5)*r*2,y+r*(1.37+.57*cos(j/3*PI)*cos(j/3*PI)+.075*sin(k*PI/2)),z+k*r*.66];
   for(let j=0;j<6;j++){
    const p=cloth(j,1),q=cloth(j+1,1);
    b.quad(j%2?'#ffda95':c,cloth(j,-1),cloth(j+1,-1),q,p);
    b.tri(j%2?'#ffe891':c,p,q,[(p[0]+q[0])*.5,(p[1]+q[1])*.5-r*.38,p[2]+.09]);
   }
   for(const k of [-1,1])for(const j of [0,6]){
    const [X,Y,Z]=cloth(j,k);
    post(X,y,Z,Y-y+.076,.057);
    b.nug('#ffc150',X,Y+.094,Z,.118,.17,.118);
   }
   b.slab('#6b3728',x,y+.38*r,z,r*1.72,.72*r,r);
   b.slab('#f09349',x,y+.74*r,z,r*1.84,.057,r*1.095);
   for(let j=0;j<5;j++){
    b.drum(j%2?'#ab4228':'#2c8380',x+(j-2)*.32*r,y+.89*r,z,.145*r,.3*r,.83,8);
    b.nug(j%2?'#ffb11f':'#d73f15',x+(j-2)*.32*r,y+1.028*r,z,.136*r,.116*r,.137*r);
   }
  }
  for(const side of [-1,1]){
   for(let j=0;j<9;j++){
    const x=side*(8+rnd()),z=-7+j*1.86;
    stack(x,z,1.85,2.6+1.56*rnd());
    if(j%3===0)palm(b,x,2.46,z,2.85,side);
    for(let i=0;i<5;i++)leaves(b,x-side*1.94,.122,z+i*.21,.3+rnd()*.2,i);
   }
   for(let j=0;j<15;j++){
    const x=side*(7.24+rnd()*11),z=-8.42+rnd()*17;
    stack(x,z,1.7,2.1+1.4*rnd());
   }
   // Two staggered guard towers flank an open sunlit pass.
   const x=side*2.47,z=-6.743;
   for(let j=0;j<3;j++){
    b.slab(['#994326','#c45c2e','#ef9947'][j],x,.1+j*1.23,z,1.79-.16*j,1.27,1.82-.19*j);
    b.slab('#f9ba67',x,.72+j*1.23,z,1.83-.14*j,.13,1.87-.2*j);
   }
   b.slab('#235667',x,2.32,z+.75,.464,.79,.039);
   for(let k=-1;k<=1;k++)b.slab('#f9b754',x+.56*k,3.43,z+.57,.34,.42,.28);
   b.slab('#0e7b7c',x,.98,z+.89,1.68,.32,.035);
   for(let j=-2;j<=2;j++)b.slab('#ffc356',x+j*.314,.98,z+.921,.156,.156,.032,0,0,PI*.25);
   awning(side*4.63,-1.12,-6.93,1.31,side===1?'#b52121':'#00878a');
   palm(b,side*3.448,-.84,-6.45,3.76,side);
   for(let j=0;j<3;j++)awning(side*11.8,.86,-4+j*5.32,1.96,j%2?'#b12618':'#036b70');
   awning(side*4.998,-1.11,9.16,1.47,side===1?'#b13227':'#037680');
  }
  for(const k of [-1,1])for(let j=0;j<4;j++){
   const x=k*(1.26+j*.96),z=-6.45;
   b.rod('#df934a',[x,-1.02,z],[x,.09,z],.14);
   b.nug('#e58d37',x,-.832,z,.39,.47,.39);
  }
  for(let i=0;i<24;i++){
   const z=-7.75+i*.1;
   b.slab('#de7752',0,-1.086,z,.28+3.85*i/24,.118,.25);
   b.slab('#f9b057',0,-1.015,z,.135+2.48*i/24,.02,.19);
  }
  // Irrigated gardens frame the dusty path. No new squares or collision rules.
  for(let i=0;i<148;i++){
   const x=(i%2?1:-1)*(.85+5.4*rnd()),z=-6.45+.98*rnd(),r=.09+.37*rnd();
   b.nug(i%2?'#127163':'#79942a',x,-1.014,z,r,r*.73,r*.85,0,6*rnd());
   for(let j=0;j<4;j++){
    const a=TAU*rnd(),u=.06+rnd()*.17;
    b.tri(['#117c54','#73962a','#d3e244','#25a455'][j],[x-u,-1,z],[x+u,-1,z],[x+.35*sin(a),-.68+r*.91,z+.3*cos(a)]);
   }
   if(i%4===0)flower(b,x,-.55,z,.102,i%8?'#ff4924':'#fff9dd');
  }
  b.mesh(scene);
 }
 function skyDome(T,scene,camp,noon){
  const clock={value:0},night={value:0};
  const glow=new T.ShaderMaterial({uniforms:{clock,night,camp:{value:camp?1:0}},
   vertexShader:`varying vec2 pos;
    void main(){pos=position.xy*vec2(7.,7.)-vec2(0.,2.2);gl_Position=vec4(position.xy,1.,1.);}`,
   fragmentShader:`varying vec2 pos;uniform float clock,night,camp;
    float noise(vec2 p){vec2 q=fract(p);q=q*q*(3.-2.*q);vec2 i=floor(p);
     vec4 h=fract(sin((i.x+i.y*57.)+vec4(0.,1.,57.,58.))*4375.5453);
     return mix(mix(h.x,h.y,q.x),mix(h.z,h.w,q.x),q.y);}
    void main(){
     vec2 p=pos+vec2(0.,3.);vec2 sun=vec2(.07+.21*sin(.15*clock),3.7+.28*night);
     float day=clamp((p.y-1.)*.166,0.,1.);
     vec3 sky=mix(mix(vec3(.97,.69,.37),vec3(1.,.33,.11),camp),mix(vec3(.098,.55,.77),vec3(.46,.24,.57),camp),day);
     sky=mix(sky,mix(vec3(.47,.28,.55),vec3(.025,.038,.185),day),night);
     vec2 m=vec2(p.x*.117-clock*.022,p.y*.47);
     float f=noise(m)*.46+.34*noise(2.3*m)+.15*noise(4.5*m)+.05*noise(m*8.);
     sky=mix(sky,mix(vec3(1.,.78,.48),vec3(.98,.52,.42),day),smoothstep(.44,.76,f)*(.91-.7*night));
     float d=length((p-sun)*vec2(1.59,1.));
     vec3 burn=mix(vec3(1.,.48,.17),vec3(.78,.84,1.),night);
     sky+=burn*(.73*exp(-d*.52)+.93*(1.-smoothstep(1.,1.1,d)));
     sky+=night*step(.983,noise(floor(p*2.6)))*(1.-smoothstep(.035,.16,length(fract(p*2.6)-.5)));
     gl_FragColor=vec4(sky,1.);
    }`});
  const wall=new T.Mesh(new T.PlaneGeometry(2,2),glow);
  wall.frustumCulled=false;wall.renderOrder=-414;glow.depthWrite=false;glow.depthTest=false;scene.add(wall);
  return(t,twilight)=>{
    const ready=Boolean(noon?.texture?.image?.width);
    wall.visible=!ready;
    if(ready)noon.update(t);
    else{clock.value=t;night.value=twilight}
   };
 }
 // Travelling dromedaries. Each animal carries a single hump, a woven saddle, provisions and a bell.
 function caravan(make,T,scene,group){
  const root=group(scene),b=make(),fur='#c97023',light='#ffaa50',umber='#7f3525';
  b.nug(fur,.01,.92,0,.665,.319,.267);
  b.nug(light,-.036,1.121,0,.346,.297,.216);
  b.rod(fur,[.39,.79,0],[.659,1.118,0],.167,.89);
  b.rod(fur,[.659,1.109,0],[.755,1.563,0],.135,.71);
  b.nug(light,.816,1.602,0,.221,.132,.127,0,0,-.065);
  b.nug('#ffd283',.978,1.552,0,.13,.081,.117);
  b.nug(umber,.98,1.521,0,.13,.033,.116);
  for(const k of [-1,1]){
   b.nug('#27171c',.856,1.621,k*.11,.027,.034,.024);
   b.nug(fur,.68,1.735,k*.093,.052,.095,.03,0,0,.43);
   b.slab('#027978',-.117,1.07,k*.235,.664,.347,.07);
   b.slab('#de321a',-.117,.897,k*.248,.685,.087,.079);
   for(let i=-2;i<=2;i++)b.slab('#ffe182',-.117+i*.13,1.045,k*.281,.083,.083,.028,0,0,PI/4);
   b.nug('#98502c',-.33,1.304,.132*k,.176,.157,.13);
   b.rod('#f8ce58',[.994,1.611,k*.066],[.76,1.48,k*.118],.021);
  }
  b.nug('#ffc128',.687,1.131,.168,.067,.083,.064);
  b.rod(umber,[-.542,.94,0],[-.675,.463,0],.028);
  const leg=make();leg.rod(fur,[0,0,0],[0,-.706,0],.091,.56);leg.nug(umber,.028,-.701,0,.085,.049,.07);
  const body=b.mesh(root),shank=leg.mesh(root);const line=[];
  for(let i=0;i<4;i++){
   const animal=i?body.clone():body;root.add(animal);
   const legs=Array.from({length:4},(_,j)=>{
    const a=j||i?shank.clone():shank;
    root.add(a);a.position.set((j%2?1:-1)*.37-2.23*i,.758,j<2?-.13:.13);return a;
   });
   line.push({animal,legs});
  }
  return t=>{
   const x=((t*.791+12.64)%31)-10;
   root.position.set(x,-1.052,7.68);
   for(let i=0;i<4;i++){
    const {animal,legs}=line[i],phase=t*3.46+i*2.12;
    animal.position.set(-2.23*i,.032*sin(phase*2),.12*sin(i));
    legs.forEach((a,j)=>{a.rotation.z=.356*sin(phase+(j%2?PI:0)+(j<2?0:2.85));a.position.z=(j<2?-.13:.13)+animal.position.z});
   }
  };
 }
 // Flowing whitewater with a sheet of mist, a double rainbow and a small reed skiff.
 function waterGarden(T,scene,make,group,falls,kid){
  const t0={value:0},open={value:0};
  const veil=new T.ShaderMaterial({
   uniforms:{t0,open},transparent:true,side:T.DoubleSide,depthWrite:false,
   vertexShader:`varying vec2 u;uniform float t0;
    void main(){u=uv;
     vec3 p=position;p.z+=.06*sin(8.*u.x+u.y*13.+t0*4.)+.13*(1.-u.y);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
   fragmentShader:`varying vec2 u;uniform float t0,open;
    void main(){
     float m=u.y+.069*sin(u.x*26.4)+t0*.91;
     float a=sin(3.2*m+u.x*23.)+.65*cos(m*4.+u.x*73.)+.48*sin(9.*m+u.x*159.)+.37*cos(3.*m+u.x*314.);
     float mist=.68*smoothstep(.78,1.,u.y)+1.-smoothstep(.0,.23,u.y)+.86*smoothstep(.68,2.,a);
     vec3 c=mix(vec3(.03,.42,.64),vec3(.26,.89,.93),u.y+.25*a);
     c=mix(c,vec3(.93,1.,.98),clamp(mist,0.,1.));
     gl_FragColor=vec4(c,.87+.083*open);
    }`
  });
  const arc=new T.ShaderMaterial({
   uniforms:{open},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
   vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 u;uniform float open;void main(){
    float k=(length(vec2(u.x-.5,u.y*.469))-.365)*13.;
    vec3 col=.54+.46*cos(4.6*k+vec3(.12,1.95,3.7));
    gl_FragColor=vec4(col,smoothstep(.0,.22,k)*(1.-smoothstep(.77,1.,k))*(.32+.39*open));
   }`
  });
  
  const arch=new T.Mesh(new T.PlaneGeometry(10.4,4.1),arc);
  arch.position.set(0,2.18,-5.53);arch.rotation.x=-.63;scene.add(arch);
  const temple=make();
  for(const {x,z,top,w} of falls){
   const mesh=new T.Mesh(new T.PlaneGeometry(w,top+.93,21,14),veil);
   mesh.position.set(x,top*.5-.31,z+.316);scene.add(mesh);
   for(const k of [-1,1]){
    const dx=x+k*(w*.5+.285),dz=z+.073;
    temple.drum('#b15d2b',dx,top*.5,dz,.183,top+.8,.85,9);
    for(let i=0;i<6;i++){
     temple.drum(i%2?'#ffd260':'#117473',dx,top*(i+.3)/6,dz,.215,.18,.98,12);
    }
    temple.nug('#ffda77',dx,top+.36,dz,.246,.342,.247);
   }
   for(let i=-1;i<=1;i++)temple.slab(i?'#ffcd69':'#0b545b',x,top+.596+i*.117,z-.03,w+.93,.104,.509);
   temple.nug('#ffca31',x,top+.613,z+.246,.37,.382,.19);
   temple.nug('#127692',x,top+.608,z+.403,.232,.219,.125);
  }
  temple.mesh(scene);
  const root=group(scene),craft=make(),passenger=window.BO3D?.models?.trioKid?.(['choeon','hyu','onwoo'][kid]||'choeon',{lite:true});
  // Reed hull, weathered plank seats, rattan gunwales and coral pennant.
  const edge=(v,k)=>[v*2.15,-.03+.61*pow(v,4),k*(.51-.48*pow(v,4))];
  for(let i=-12;i<12;i++){
   const v=i/12,u=v+1/12;
   for(const k of [-1,1]){
    const a=edge(v,k),b=edge(u,k),c=[b[0]*.88,b[1]-.28,b[2]*.46],d=[a[0]*.88,a[1]-.28,a[2]*.46];
    craft.quad(i%2?'#ad5122':'#d38331',a,b,c,d);
    craft.rod('#ffd169',a,b,.043);
    if(i%3===0)craft.rod('#6b331c',a,d,.024);
   }
   const w=edge(v,1);
   craft.slab('#995520',w[0],w[1]-.093,0,.191,.068,w[2]*1.8);
  }
  for(const x of [-.85,.95])craft.slab('#d58231',x,.033,0,.29,.109,.96);
  craft.rod('#94502c',[-1.39,.011,0],[-1.39,1.51,0],.046);
  craft.tri('#d82c32',[-1.39,1.47,0],[-1.39,.91,0],[-2.31,.85,.09]);
  craft.rod('#ffdf74',[-1.39,1.48,0],[-2.31,.86,.09],.031);
  for(let j=0;j<2;j++){
   const x=j?1.14:-.784;
   craft.drum('#f18d33',x,.255,0,.199,.287,1.32,13);craft.hoop('#ffe789',x,.342,0,.268,.088);
   for(let i=0;i<4;i++)flower(craft,x+.127*sin(i*1.65),.411,.135*cos(i*1.65),.098,i%2?'#ff5d7b':'#ffe8a4');
  }
  craft.mesh(root);
  if(passenger){
   root.add(passenger.group);passenger.group.rotation.y=.42;passenger.group.rotation.x=-.146;
   passenger.group.scale.setScalar(2.32/passenger.size.height);
  }
  const paddle=make();paddle.rod('#bb632d',[-.05,.67,0],[.46,-.4,1.2],.055);
  paddle.nug('#f3b545',.49,-.45,1.28,.195,.276,.423,.65);
  const blade=paddle.mesh(root,.41,.2,.126);
  const ripples=make();ripples.hoop('#c8fffb',0,0,0,.58,.021,32);
  const wave=ripples.mesh(scene),other=wave.clone();scene.add(other);
  return (t,dt,victory,prize)=>{
   t0.value=t;open.value=victory?1:prize;
   arch.position.y=2.31+.097*cos(.43*t)+.19*open.value;
   root.position.set(1.28*sin(.318*t),-.798+.075*sin(t*2.42),7.531+.207*cos(.7*t));
   root.rotation.y=.11*cos(.49*t);root.rotation.z=.025*sin(t*2.28);
   blade.rotation.x=.4*sin(2*t);blade.rotation.z=.58*sin(2*t+.41);
   if(passenger){
    if(victory&&passenger.group.userData.v!==true)passenger.act('wave');
    passenger.group.userData.v=victory;passenger.update(dt,0);
   }
   for(const [j,w] of [wave,other].entries()){
    const f=(t*.66+j*.5)%1;
    w.position.set(root.position.x+.84,-1.053,root.position.z+1.22);
    w.scale.set(.47+1.26*f,1,.17+.72*f);w.visible=f<.83;
   }
  };
 }
 function flutter(T,scene,camp){
  // A single draw call for the wind-borne particles.
  const n=camp?190:147,r=rng(camp?603:248),g=new T.BufferGeometry();
  const x=[],z=[],y=[],a=new T.BufferAttribute(new Float32Array(n*3),3);
  for(let i=0;i<n;i++){x.push(r()*24);z.push(r()*22-11);y.push(.16+r()*3.7)}
  g.setAttribute('position',a);
  const m=new T.PointsMaterial({color:camp?0xffd572:0xfff9aa,size:.075,transparent:true,opacity:.79,depthWrite:false,blending:T.AdditiveBlending});
  const obj=new T.Points(g,m);obj.frustumCulled=false;scene.add(obj);
  return (t,energy)=>{
   m.size=.079+.045*energy;
   for(let i=0;i<n;i++){
    const px=((x[i]+t*(camp?1.7+.78*sin(i):.45))%24)-12,pz=z[i]+.53*sin(.77*t+i);
    const outside=Math.abs(px)>5.63||Math.abs(pz)>5.77;
    a.setXYZ(i,px,outside?y[i]+.52*sin(t*2.8+x[i])-1.02:-2,pz);
   }
   a.needsUpdate=true;
  };
 }

 // The banner is a flexible 3D strip, attached at both ends to the watch posts.
 function pennants(T,make,scene){
  const b=make();
  const line=(u,dy=0)=>[(u-.5)*5,2.89-sin(PI*u)*.81+dy,-5.98+.11*sin(PI*u)];
  for(let i=0;i<13;i++){
   const a=i/13,c=(i+1)/13;
   b.rod('#5c2a19',line(a),line(c),.024);
   b.tri(['#d52d19','#0e8587','#ffe360'][i%3],line(a+.006),line(c-.006),line((a+c)/2,-.469));
   b.tri('#fff0ac',line(a+.007,.014),line(c-.007,.014),line((a+c)/2,-.128));
  }
  for(const side of [-1,1]){
   const x=side*2.475,y=3.27,z=-6.79;
   b.rod('#60331a',[x,y,z],[x,4.634,z],.045);
   b.nug('#ffba42',x,4.694,z,.116,.172,.116);
   for(let j=0;j<8;j++){
    const p=(u,h)=>[x+u*1.19,4.56+h-.22*u+.124*sin(u*5.2),z+.13*sin(u*5.2)];
    b.quad(j===2?'#fcbb3f':side>0?'#a52517':'#026a7b',p(j/8,0),p((j+1)/8,0),p((j+1)/8,-.556),p(j/8,-.556));
   }
  }
  const mesh=b.mesh(scene),pos=mesh.geometry.attributes.position,rest=pos.array.slice();
  return t=>{
   for(let j=0;j<pos.count;j++){
    const x=rest[j*3],y=rest[j*3+1],z=rest[j*3+2],f=z>-6.41?.166:.21;
    pos.setZ(j,z+sin(t*3.9+x*4.1+.88*y)*f);pos.setY(j,y+.056*sin(t*4+x*5));
   }
   pos.needsUpdate=true;
  };
 }
 function koiSchool(make,scene,group){
  const school=[];
  for(let j=0;j<3;j++){
   const body=make(),fin=make(),c=['#fc6232','#ffc542','#faf6cf'][j];
   body.nug(c,0,.016,0,.337,.071,.14);
   body.nug('#ff4324',.219,.01,0,.106,.087,.126);
   body.nug('#fff5c5',.031,.052,0,.091,.041,.135);
   for(const k of [-1,1]){
    fin.tri('#ff6431',[0,0,0],[-.25,0,k*.142],[-.182,0,0]);
    body.tri(c,[.1,0,k*.09],[-.057,0,.229*k],[-.009,0,k*.092]);
    body.nug('#102643',.245,.063,.079*k,.026,.024,.026);
   }
   const fish=group(scene);body.mesh(fish);const tail=fin.mesh(fish,-.24,.02,0);
   school.push({fish,tail});
  }
  return t=>{
   for(let j=0;j<school.length;j++){
    const {fish,tail}=school[j],u=.62*t+j*1.13;
    const x=sin(u)*3.26,z=5.926+.474*cos(1.89*u)+.046*j;
    fish.position.set(x,-1.045,z);fish.rotation.y=-Math.atan2(-.896*sin(1.89*u),3.26*cos(u));
    tail.rotation.y=.71*sin(t*9.15+j);
   }
  };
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
   stone.tri('#ffe6a5',point(i,.932,.042),point(i+1,.932,.042),[0,.042,0]);
   if(i%2)continue;
   const x=(i===0||i===6?-1:1)*.345,z=i<=2?-.345:.345;
   stone.slab('#8f5615',x,.046,z,.145,.011,.145,0,.785);
   stone.slab('#097076',x,.047,z,.098,.014,.098,0,.785);
   stone.slab('#9bf0ea',x,.061,z,.06,.009,.06,0,.785);
  }
  const channels=[];
  const sample=(type,t,r=0,y=.058)=>type===0?[r,y,t-.5]:[.5-(.5-r)*cos(t*PI/2),y,-.5+(.5-r)*sin(t*PI/2)];
  for(let type=0;type<2;type++){
   const edge=make(),surf=make();
   for(let j=0;j<12;j++){
    const strip=(target,c,r1,r2,y1,y2=y1)=>{
     target.quad(c,sample(type,j/12,r1,y1),sample(type,(j+1)/12,r1,y1),sample(type,(j+1)/12,r2,y2),sample(type,j/12,r2,y2));
    };
    strip(edge,'#48252f',-.2,.2,.05);strip(edge,'#7a4b30',-.115,.115,.053);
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
  b.slab('#d99743',0,-.22,0,10.86,.31,10.86);b.slab('#e5bb7b',0,-.086,0,10.92,.123,10.92);
  const icons=[],fruit=[];
  for(let i=0;i<n*n;i++){
   const [x,z]=center(i),sz=size;
   if(!s.grid[i]){
    b.nug('#ba7142',x,-.02,z,sz*.68,.25,sz*.62);
    b.nug('#918646',x+.105*sz,-.015,z+.135*sz,sz*.74,.026,sz*.75);
    b.nug('#757339',x+.118*sz,.003,z+.111*sz,sz*.641,.036,sz*.694);
    for(let j=0;j<5;j++){
     const a=j*1.62,h=(.13+rnd()*.3)*sz,r=(.23+rnd()*.16)*sz;
     b.nug(j%2?'#665462':'#826462',x+cos(a)*.222*sz,h*.21,z+sin(a)*.22*sz,r,h,r,0,a);
     b.nug('#d59466',x+cos(a)*.222*sz,h*.85,z+sin(a)*.22*sz,r*.89,h*.58,r*.79,.15,a);
    }
    leaves(b,x-.24*sz,.12,z+.29*sz,.22*sz,i);
    if(i%3===1)palm(b,x,.23,z,.89*sz,i);
    if(i%2)leaves(b,x+.344*sz,.07,z+.33*sz,.244*sz,i+2);
    if(i%5===0)flower(b,x-.225*sz,.235,z+.36*sz,.079*sz,'#ffe161');
    for(let j=0;j<13;j++){
     const angle=j*2.4,u=x+.36*sz*cos(angle),v=z+.36*sz*sin(angle),h=(.039+.13*rnd())*sz;
     b.tri(j%2?'#77923f':'#3a8a62',[u-.053*sz,.038,v],[u+.053*sz,.05,v],[u+.078*sz*cos(angle),h,v+.082*sz*sin(angle)]);
    }
    continue;
   }
   b.slab((i+floor(i/n))%2?'#edc488':'#f3cd94',x,-.024,z,.999*sz,.042,.994*sz);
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
   for(let j=-1;j<=1;j++)t.slab(j?'#027978':'#ffe6a1',j*.081,.066,.366,.079,.022,.22);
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
  const sunny=new T.HemisphereLight('#e8f8ff','#f1be97',.77),sun=new T.DirectionalLight('#fff0d9',.88);
  sun.position.set(-6,9,1);const rim=new T.DirectionalLight('#eafaff',.27);rim.position.set(2,2,-6);
  scene.add(sunny,sun,rim);
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  // Fine grain is evaluated in world coordinates; it follows moving water gates instead of the camera.
  const noon=window.BOSummer?.sky(scene,camera,id),wind={value:0};
  if(noon)noon.fraction=camp?.241:.238;
  mat.onBeforeCompile=shader=>{
   shader.uniforms.breeze=wind;
   shader.vertexShader='varying vec3 spRock,spLocal;uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     spRock=(modelMatrix*vec4(position,1.)).xyz;
     spLocal=position;
     float leaf=smoothstep(.04,.213,color.g-color.r)*smoothstep(.04,.174,color.g-color.b);
     float push=.043*sin(2.3*breeze+spRock.z*3.2)+.026*cos(5.1*breeze+spRock.x*7.);
     transformed.x+=push*leaf*smoothstep(.08,.42,spRock.y);
    `);
   shader.fragmentShader='varying vec3 spRock,spLocal;uniform float breeze;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 grain=fract(spLocal*vec3(16.1271,17.6817,23.5833));
     grain+=dot(grain,grain.yzx+18.576);
     float freckles=fract((grain.x+grain.y)*grain.z);
     float ridge=sin(11.71*spRock.z+3.8*spRock.x+1.54*sin(spRock.x*3.115+spRock.z*4.341));
     diffuseColor.rgb*=.982+.084*(freckles-.5)+.018*ridge;
     float angle=1.52*spRock.x+.77*spRock.z-.25*breeze;
     float mottled=.47+.27*cos(angle+.8*sin(1.92*spRock.z-.52*breeze))+.13*sin(2.5*angle+spRock.z+.63*breeze);
     float exposed=smoothstep(1.7,6.,length(spRock.xz));
     diffuseColor.rgb*=mix(vec3(.76,.82,.939),vec3(1.08,1.059,1.),mix(.67,smoothstep(.09,.62,mottled),exposed));
     float distant=smoothstep(5.22,8.32,-spRock.z);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.81,1.),distant*.17);
     float glaze=smoothstep(.24,.6,max(vColor.g-vColor.r,vColor.b-vColor.r));
     diffuseColor.rgb+=glaze*.114*pow(.5+.5*sin(14.3*spRock.z+6.*spRock.x-breeze*2.2),4.);
   `);
  };
  const {group:make,release}=atelier(T,mat);
  if(camp)outpost(make,scene,T);
  const desc=camp?[]:valley(make,scene,false),current=camp?{value:0}:waterSurface(T,scene,noon);
  const group=(p,x=0,y=0,z=0)=>{const a=new T.Group();p.add(a);a.position.set(x,y,z);return a};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sky=skyDome(T,scene,camp,noon),dust=flutter(T,scene,camp);
  const scenic=camp?caravan(make,T,scene,group):waterGarden(T,scene,make,group,desc,s.kid);
  const ctl=new AbortController(),on=(target,event,fn)=>target.addEventListener(event,fn,{signal:ctl.signal});
  const accent=camp?pennants(T,make,scene):koiSchool(make,scene,group);
  let dead=false,time=0,ttl=0,course=api.stage(),freeze=0,pulse=0,focus=0,dashLife=0,cool=0;
  let cursor=-1,ramp=0,board,deck,water=[],snapshot,reach,ring,hero,trail,actor,bag,previous,heading=0,progress=0,shiftX=0,shiftZ=0;
  let h,w,angle,worldH,quality=1.6,frames=0,slow=0;
  const keys=new Set(),parts=[],point=new T.Vector3(),vector=new T.Vector2();
  const white=new T.MeshBasicMaterial({color:0xf5ffdb}),gem=new T.MeshBasicMaterial({color:0xffdc4b});
  const prism=new T.OctahedronGeometry(1);
  function dot(parent,m=white){const o=new T.Mesh(prism,m);parent.add(o);return o}
  const droplets=Array.from({length:camp?0:64},()=>dot(scene));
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
   // Stretch the first approach just enough for a child to recognise the on-screen warning.
   const gale=camp&&s.gale;
   const pace=dashLife>0 ? 1.72 : gale&&gale.slow>0 ? .29 : gale&&gale.at>=0&&gale.warn>0 ? .64 : 1;
   const f=min(1,speed*dt*pace/len);
   p.x+=(d.x-p.x)*f;p.y+=(d.y-p.y)*f;return f===1;
  };
  const game=setup({s,api,keys,quiet:reduced,move,minute,notice,burst,reward,hud,time:()=>time,stage:()=>course,refresh(){},finish:dt=>{freeze=dt}});
  api.hint(game.help);minute();game.start();
  const label=()=>api.hint(camp?(s.jars?'파란 물방울을 눌러! 가는 길에 질주도 해 봐.':'다른 장막을 고르면 물을 담고 달려가!'):
   s.sprouts.length?'새싹을 모두 적시고 오른쪽 나무까지 이어요.':'왼쪽 샘에서 오른쪽 나무까지! 칸을 눌러 돌려요.');
  const guide=document.createElement('div');guide.className='sp3-quest';guide.setAttribute('role','status');
  $('.sp3-bar').append(guide);
  const guideText=document.createElement('b'),meter2=document.createElement('i');
  guide.append(guideText,meter2);
  function quest(str,f=0,hot=false){
   tell(guideText,str);guide.hidden=!str;
   meter2.style.transform='scaleX('+clamp(f,0,1)+')';
   guide.classList.toggle('warn',hot);
  }
  function hitSpark(index,count=20){
   const x=(index%s.n+.5)*(camp?404:342)/s.n+(camp?8:39),z=(floor(index/s.n)+.5)*(camp?404:342)/s.n+(camp?8:39);
   burst(x,z,count);
  }
  function bloomChallenge(){
   const plant=make(),base=make(),corona=make(),sprays=make();
   for(let i=0;i<11;i++){
    const a=i*TAU/11,x=.182*cos(a),z=.182*sin(a);
    plant.nug(i%2?'#ff9a05':'#ffcb14',x,.138,z,.155,.077,.085,0,-a,.538);
    plant.nug('#fffac5',x*.74,.198,z*.74,.114,.051,.072,0,-a,.741);
   }
   plant.nug('#fa4823',0,.241,0,.106,.087,.106);
   base.nug('#11736a',0,.049,0,.35,.024,.355);
   base.hoop('#fffba4',0,.039,0,.386,.045,32);
   for(let j=0;j<12;j++){
    const a=j*TAU/12;
    corona.nug('#ffffc1',.39*cos(a),.074,.39*sin(a),.024,.031,.024);
   }
   const root=group(scene),head=plant.mesh(root),rays=corona.mesh(root);base.mesh(root);
   root.visible=false;
   const garden=group(scene);
   for(let j=0;j<6;j++){
    const angle=.78*j;
    flower(sprays,.24*cos(angle),.053,.27*sin(angle),.134,j%2?'#ffc528':'#ff8d30');
   }
   const bed=sprays.mesh(garden),beds=[bed,bed.clone(),bed.clone()];
   beds.forEach((v,j)=>{garden.add(v);v.position.set(1.41*(j-1),-.758,5.29)});
   function init(){
    if(!s.petals||s.petals.round!==s.round){
     s.petals={round:s.round,at:-1,ttl:0,streak:0,cut:0,earned:0};
     const p=s.petals;
     while(p.cut<s.route.length&&s.tiles[s.route[p.cut]]===s.want[s.route[p.cut]])p.cut++;
    }
    root.visible=false;
   }
   function claim(i){
    const p=s.petals;
    if(!p||p.at!==i||p.ttl<=0||!fetchWater(s)[i])return false;
    p.at=-1;p.ttl=0;p.earned++;p.streak=min(4,p.streak+1);
    const bonus=10+p.streak*5;
    api.add(bonus);api.fx('win');hitSpark(i);pulse=1;root.visible=false;
    notice('금빛 연꽃 '+p.streak+'연속!  +'+bonus+'점');return true;
   }
   function after(manual){
    const p=s.petals;
    if(p.at>=0&&!fetchWater(s)[p.at]){p.at=-1;p.ttl=0;p.streak=0}
    let prefix=0;
    while(prefix<s.route.length&&s.tiles[s.route[prefix]]===s.want[s.route[prefix]])prefix++;
    if(prefix<=p.cut)return;
    p.cut=prefix;
    if(!manual||s.done||p.at>=0)return;
    p.at=s.route[prefix-1];p.ttl=p.duration=6-min(2,(course-1)*.25);
   }
   function step(t,dt){
    const p=s.petals;
    if(!p)return;
    if(p.ttl>0&&!s.done&&(p.ttl-=dt)<=0){p.at=-1;p.streak=0;p.ttl=0}
    const live=p.at>=0&&!s.done;
    root.visible=live;
    if(live){
     const [x,z]=board.center(p.at);
     root.position.set(x,.141+board.items[p.at].node.position.y,z);
     root.scale.setScalar(board.size*(.94+.027*sin(6*t)));
     head.rotation.y=t*1.136;
     rays.rotation.y=-.722*t;rays.position.y=.123+.061*cos(4.3*t);
    }
    for(let i=0;i<beds.length;i++)beds[i].visible=i<p.earned;
    const str=s.done?'물길 완성! '+(p.earned?'연꽃 '+p.earned+'송이':''):live?
     '금빛 연꽃을 톡!  '+Math.ceil(p.ttl)+'초':
     p.earned?'연꽃 '+p.earned+'송이  ·  물길을 더 잇자!':p.cut?'오른쪽 나무까지 이어 봐!':'왼쪽 물방울부터 이어 봐!';
    quest(str,live?p.ttl/p.duration:0,live);
    if(!s.done)api.hint(live?'활짝 핀 금빛 연꽃을 눌러 보너스를 받아!':
     s.sprouts.length?'새싹을 모두 적시고 오른쪽 나무에 물을 줘!':'수로를 돌려서 물을 오른쪽 나무까지 보내자!');
   }
   return {init,claim,after,step};
  }
  function windChallenge(){
   // The forecast chooses a single pass on the player's actual route, never on a tent or refill point.
   const root=group(scene),warning=make(),funnel=make(),flecks=make(),sign=make();
   for(let i=0;i<20;i++){
    const a=i*TAU/20,x=.455*cos(a),z=.455*sin(a);
    warning.slab(i%2?'#fdec76':'#d33c19',x,.045,z,.135,.029,.074,0,-a+PI/2);
   }
   warning.hoop('#aa3216',0,.013,0,.39,.104,28);
   for(let j=0;j<4;j++){
    const n=34;
    const p=(i,k)=>{
     const u=i/n,y=.051+1.12*u+k*.093,r=.097+.379*pow(u,1.42),a=u*9.41+j*PI/2;
     return [r*cos(a)+.21*u*u,y,r*sin(a)];
    };
    for(let i=0;i<n;i++)funnel.quad(['#eb7c22','#ffb34b','#ffeb89','#b64718'][j],p(i,0),p(i,1),p(i+1,1),p(i+1,0));
   }
   for(let i=0;i<24;i++){
    const u=i/24,a=u*17.26+.29*sin(i),r=.18+.48*u;
    flecks.nug(i%3?'#ffea99':'#ac4522',r*cos(a),1.13*u,r*sin(a),.042,.029,.065,0,a);
   }
   sign.nug('#802111',0,0,0,.212,.239,.069);
   sign.slab('#fff4a1',0,.069,.07,.065,.175,.016);sign.nug('#fff4a1',0,-.109,.07,.04,.042,.021);
   const alarm=sign.mesh(root,0,1.34,.143);alarm.rotation.x=-.83;
   const spin=funnel.mesh(root),dust=flecks.mesh(root),base=warning.mesh(root);
   root.visible=false;
   const line=make();
   for(const k of [-1,1]){
    line.slab('#066673',k*.063,0,0,.189,.018,.096,0,k*.65);
    line.slab('#bffff8',k*.063,.018,0,.169,.021,.046,0,k*.65);
   }
   const arrow=line.mesh(scene),track=[arrow];
   for(let i=1;i<42;i++){const a=arrow.clone();scene.add(a);track.push(a)}
   function init(){
    if(!s.gale||s.gale.round!==s.round)s.gale={round:s.round,at:-1,trip:-1,cleared:0,slow:0};
    cool=s.gale.cool||0;dashLife=s.gale.dash||0;
    root.visible=false;
   }
   function route(){
    const g=s.gale,path=game.routePath();
    if(s.done||g.trip===s.total||!path.length||!s.waiting.includes(path.at(-1)))return;
    let pass;
    for(let k=path.length-1;k>=0;k--){
     const i=path[k];if(!s.tents.includes(i)&&i!==s.spring&&i!==s.current){pass=i;break}
    }
    if(pass===undefined||(!dashLife&&cool>0))return;
    // Avoid a surprise directly underfoot on a one-step leg.
    if(path.indexOf(pass)<1&&path.length<3)return;
    g.trip=s.total;g.at=pass;g.warn=1.45;
   }
   function step(t,dt){
    route();
    const g=s.gale,path=game.routePath();
    let prev=board.pos(s.p.x,s.p.y);
    for(let j=0;j<track.length;j++){
     const a=track[j];a.visible=j<path.length&&!s.done;
     if(!a.visible)continue;
     const dest=board.center(path[j]);
     const dx=dest[0]-prev[0],dz=dest[1]-prev[1],u=.5+.147*sin(t*7-j*1.53);
     a.position.set(prev[0]+u*dx,.112,prev[1]+u*dz);a.scale.setScalar(board.size*(1.36+.126*sin(t*6-j*.39)));
     a.rotation.y=Math.atan2(dx,dz);a.visible=hypot(dx,dz)>.32;prev=dest;
    }
    if(g.trip!==s.total||s.done)g.at=-1;
    if(g.at>=0){
     const [x,z]=board.center(g.at),p=board.pos(s.p.x,s.p.y);
     const dist=hypot(p[0]-x,p[1]-z)/board.size;
     if(dist<.465){
      if(dashLife>0){
       g.cleared++;g.success=1.55;api.add(20);api.fx('win');hitSpark(g.at);notice('회오리 돌파!  +20점',1.07);pulse=1;
       cool=max(0,cool-1.74);
      }else{
       g.slow=.84;api.fx('bad');notice('모래바람에 느려졌어!',1);
       cool=max(0,cool-2.5);
      }
      g.at=-1;
     }
     root.scale.setScalar(board.size*.862);
     root.position.set(x,.08,z);
     spin.rotation.y=-6.7*t;dust.rotation.y=5.64*t;base.rotation.y=t;
     alarm.position.y=1.28+.092*sin(t*4.45);
    }
    g.warn=max(0,(g.warn||0)-dt);g.slow=max(0,g.slow-dt);
    g.cool=cool;g.dash=dashLife;g.success=max(0,(g.success||0)-dt);
    root.visible=g.at>=0;
    const near=g.at>=0&&path.includes(g.at),sprinting=dashLife>0;
    dash.classList.toggle('sp3-hot',near&&!cool);
    quest(s.done?'모든 장막에 물을 배달했어!':
     g.success?'회오리 돌파!  +20점':sprinting?'바람 질주!':near&&!cool?'회오리! 지금 질주해!':
     g.slow?'모래바람을 헤치고 있어!':g.cleared?'회오리 '+g.cleared+'번 돌파!':
     s.jars?'물방울 장막을 골라 봐!':'다음 장막을 누르면 자동으로 물 보충!',
     sprinting?dashLife/3.5:0,near&&!cool);
    if(!s.done)api.hint(near&&!cool?'지금 바람 질주로 회오리를 뚫자!':
     s.jars?'푸른 화살표를 따라 배달해! 물방울이 있는 장막을 눌러.':'물방울 장막을 누르면 가운데 샘에서 다시 물을 담아 가!');
   }
   return {init,route,step};
  }
  const bonus=camp?windChallenge():bloomChallenge();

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
   bonus.init();label();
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
   if(!wide)shiftZ-=clamp((worldH-16)*.127,0,1.02);
   camera.left=-(camera.right=worldH*w/h*.5);camera.bottom=-(camera.top=worldH*.5);
   camera.updateProjectionMatrix();
  }
  const ro=new ResizeObserver(size);ro.observe(root);size();
  function look(){
   const orbit=reduced?0:(s.done?.135*sin(PI*min(1,freeze/1.35)):.025*sin(time*.36));
   const incline=angle+(reduced?0:.009*sin(time*.76))-.41*Math.abs(orbit);
   const y=camp?.36:.12;
   const zoom=1+(s.done&&!reduced ? .06*sin(PI*min(1,freeze/1.35)) : 0);
   if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
   camera.position.set(shiftX+30*cos(incline)*sin(orbit),30*sin(incline)+y,30*cos(incline)*cos(orbit)+shiftZ);
   camera.lookAt(shiftX,y,shiftZ);
   camera.updateMatrixWorld();
  }
  function dropOn(i){
   const p={x:(i%s.n+.5)*(camp?404:342)/s.n+(camp?8:39),y:(floor(i/s.n)+.5)*(camp?404:342)/s.n+(camp?8:39)};
   if(!camp&&bonus.claim(i))return;
   cursor=i;ramp=.61;focus=0;game.tap(p);
   if(!camp)bonus.after(true);else bonus.route();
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
    dashLife=s.gale.dash=3.5;cool=s.gale.cool=8.5;actor.act('reach');burst(s.p.x,s.p.y,12);notice('바람 질주! 3.5초',1.1);api.fx('good');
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
   if(!camp)bonus.after(false);else bonus.route();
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
    a.marker.scale.setScalar(1.227);a.marker.position.y=.903+.074*sin(4*t+a.i);
    a.ring.scale.setScalar(1+.045*sin(4*t+a.i));
   }
   for(const a of board.fruit){a.item.visible=s.grid[a.i]===3;a.item.position.y=.08+.066*sin(t*4+a.i)}
   const scale=board.size;
   hero.scale.setScalar(2.04*scale/actor.size.height);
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
   bonus.step(t,dt);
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
   sunny.intensity=.605-.042*tint;
   sun.color.setRGB(1,(camp?.907:.969)-.14*tint,(camp?.796:.917)-.14*tint);
   rim.intensity=.143+.074*tint;sun.intensity=.518;wind.value=current.value=t;
   scenic(t,reduced?0:dt,s.done,pulse);accent(t);sky(t,tint);dust(t,pulse+.65*Number(dashLife>0));
   look();renderer.render(scene,camera);
   frames++;if(dt>.045)slow++;
   if(frames===32&&slow>18&&quality>1){quality=1;size()}
  }
  function destroy(){
   if(dead)return;dead=true;ctl.abort();ro.disconnect();lock.disconnect();keys.clear();
   noon?.dispose();clean(scene,true);mat.dispose();gem.dispose();white.dispose();release();renderer.dispose();renderer.forceContextLoss();root.remove();
  }
  tick(0);return {tick,destroy};
 }
 window.BOExpSprings=play;
})();

