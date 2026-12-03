/* Exodus 8 · canal and open-air bakery. Offline metre-scale assets for Three.js r128. */
(function () {
  'use strict';
  const T=window.THREE;
  const {Builder,TR,rng,K}=window.BO3D._modelKit;
  const TAU=Math.PI*2, V=(x,y,z)=>new T.Vector3(x,y,z);
  const stone='#d6b48a',chalk='#efd6ad',lapis='#275a70',teal='#308d8d',linen='#f1dab1',clay='#bd7353';
  const worldMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const detailMat=new T.MeshLambertMaterial({vertexColors:true});
  const period=2.8;
  const landings=[{x:-6.5,z:-1.8},{x:5.4,z:-1.5},{x:6.8,z:1.7}];
  // Endpoint Y matches the water step, the inside of the dough bowl, or the local paving.
  const trajectories=[
    {a:[-6.92,-.09,-2.75],b:[-6.06,.055,-1.30],s:1.17,h:.96,offset:.12},
    {a:[4.63,.035,-1.13],b:[5.60,.785,-2.14],s:1.12,h:1.04,offset:.54},
    {a:[6.29,.045,1.13],b:[7.19,.085,2.05],s:1.04,h:.88,offset:.81},
    {a:[-9.51,-.12,-3.12],b:[-8.55,.04,-2.06],s:.68,h:.62,offset:.35},
    {a:[-4.45,-.10,-3.23],b:[-3.82,.09,-2.48],s:.70,h:.65,offset:.75},
    {a:[-1.72,.035,-1.74],b:[-.75,.035,-1.39],s:.63,h:.54,offset:.02},
    {a:[2.28,.035,-2.22],b:[2.96,.035,-1.54],s:.63,h:.56,offset:.29},
    {a:[.18,.035,1.03],b:[.77,.035,1.78],s:.57,h:.48,offset:.92}
  ];
  function cycle(t,index) {
    const n=t/period+trajectories[index].offset, count=Math.floor(n), phase=n-count;
    return {phase,air:phase>=.30&&phase<.64,count};
  }
  function block(b,x,y,z,w,h,d,color,ry=0) {
    b.add(new T.BoxGeometry(w,h,d),color,TR(x,y,z,0,ry,0));
  }
  function oval(b,x,y,z,w,h,d,color) {
    b.add(new T.SphereGeometry(1,14,9),color,TR(x,y,z,0,0,0,w,h,d));
  }
  function round(b,x,y,z,top,base,h,color,n=14) {
    b.add(new T.CylinderGeometry(top,base,h,n),color,TR(x,y,z));
  }
  function rod(b,a,v,r,color,r2=r) {
    const diff=v.clone().sub(a), len=diff.length();
    if(!len)return;
    const rotation=new T.Quaternion().setFromUnitVectors(V(0,1,0),diff.normalize());
    b.add(new T.CylinderGeometry(r2,r,len,6),color,
      new T.Matrix4().compose(a.clone().lerp(v,.5),rotation,V(1,1,1)));
  }
  function face(b,points,color) {
    const p=[];
    for(let i=1;i<points.length-1;i++)p.push(...points[0].toArray(),...points[i].toArray(),...points[i+1].toArray());
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();b.add(g,color);
  }
  function vessel(b,x,y,z,profile,color,scale=1) {
    const points=profile.map(([h,r])=>new T.Vector2(r*scale,h*scale));
    b.add(new T.LatheGeometry(points,22),color,TR(x,y,z));
  }
  function amphora(b,x,z,s,y=0) {
    vessel(b,x,y,z,[[0,.12],[.05,.20],[.32,.31],[.50,.29],[.62,.19],[.67,.13],[.78,.12],[.81,.17],[.86,.17],[.87,.12],[.77,.11]],clay,s);
    round(b,x,y+.777*s,z,.11*s,.11*s,.009*s,'#67483c');
    round(b,x,y+.44*s,z,.308*s,.316*s,.036*s,'#e6bd82',18);
    for(const k of [-1,1])b.add(new T.TorusGeometry(.118*s,.03*s,6,14),'#ae694d',TR(x+.208*k*s,y+.64*s,z,0,.18*k,k*.37,.89,1,1));
  }
  function crate(b,x,z,w,d,h) {
    block(b,x,h*.49,z,w,h*.98,d,'#976642');
    for(let i=0;i<4;i++)block(b,x,h*(i+.5)/4,z+d*.506,w*.98,.18*h,.05,i%2?'#b07b54':'#bd8d60');
    for(const sign of [-1,1])block(b,x+sign*w*.416,h/2,z+d*.538,.085,h,.052,'#886348');
  }
  function wovenBasket(b,x,y,z,s,contents) {
    vessel(b,x,y,z,[[0,.23],[.04,.28],[.38,.366],[.43,.36],[.45,.39],[.47,.385],[.452,.331],[.28,.31]],'#b78c55',s);
    for(let i=0;i<5;i++)round(b,x,y+s*(.10+i*.058),z,s*(.296+i*.014),s*(.295+i*.014),s*.019,'#dab579',20);
    round(b,x,y+.29*s,z,.30*s,.30*s,.008,'#715d45');
    if(contents==='wick')for(let i=0;i<8;i++){
      const a=i*2.38,r=.19*s,base=V(x+Math.cos(a)*r,y+.32*s,z+Math.sin(a)*r);
      rod(b,base,base.clone().add(V(.14*s,.39*s,(i%3-.8)*.06*s)),.041*s,'#e8d19a',.025*s);
    }
  }
  function gridBread(b,x,y,z,s,ry=0) {
    b.add(new T.SphereGeometry(1,12,7),'#d9a05f',TR(x,y,z,0,ry,0,.27*s,.105*s,.16*s));
    for(let j=-1;j<=1;j++)block(b,x+j*.103*s,y+.087*s,z,.020*s,.012*s,.13*s,'#b77a47',-.28+ry);
  }
  function rolledDough(b,x,y,z,s) {
    oval(b,x,y,z,.287*s,.082*s,.215*s,'#eacf98');
    oval(b,x+.148*s,y-.006*s,z-.126*s,.16*s,.07*s,.11*s,'#e4c696');
  }
  function datePalmLeaf(b,x,z,w,h,angle) {
    const base=V(x,.015,z), dir=V(Math.cos(angle),0,Math.sin(angle)),side=V(-dir.z,0,dir.x);
    for(let j=0;j<7;j++){
      const t=j/7,end=(j+1)/7;
      const at=u=>base.clone().addScaledVector(dir,w*u).add(V(0,h*(1.75*u-.90*u*u),0));
      for(const s of [-1,1])face(b,[at(t),at(end).addScaledVector(side,s*w*(.11*Math.sin((.1+t)*2.6)+.028)),at(Math.min(1,end+.13))],s<0?'#477d66':'#639774');
      rod(b,at(t),at(end),.012,'#7b9468');
    }
  }
  function papyrus(b,x,z,s,rand) {
    for(let i=0;i<12;i++){
      const a=rand()*TAU,r=rand()*.32*s,h=(.47+rand()*.81)*s;
      const base=V(x+r*Math.cos(a),-.12,z+r*Math.sin(a));
      const top=base.clone().add(V(Math.cos(a)*.23*s,h,Math.sin(a)*.23*s));
      rod(b,base,top,.022*s,'#799656',.013*s);
      for(let k=0;k<6;k++){
        const aa=k*TAU/6+.23*i;
        const tip=top.clone().add(V(Math.sin(aa)*.17*s,.075*s,Math.cos(aa)*.17*s));
        face(b,[top,tip,tip.clone().add(V(-Math.cos(aa)*.041*s,-.062*s,Math.sin(aa)*.041*s))],k%2?'#9aa75b':'#8b9c56');
      }
    }
  }

  function frog(index) {
    const root=new T.Group(),torso=new T.Group(),body=new Builder(),legs=[];
    const major=index<3, green=['#719646','#799745','#6a8b4d','#6b8f68','#628466'][index%5];
    const moss=['#435f3c','#4f6534','#3c6947'][index%3], goldEye='#d3a84b';
    root.name='개구리 '+(index+1);root.add(torso);
    // Broad head, pale underjaw, two raised eye sockets and paired dorsolateral ridges.
    oval(body,0,.165,-.072,.182,.128,.264,green);
    oval(body,0,.192,.102,.201,.121,.167,green);
    oval(body,0,.148,.126,.185,.062,.157,'#c0b679');
    oval(body,0,.208,.143,.194,.073,.153,green);
    for(const s of [-1,1]){
      oval(body,s*.13,.271,.128,.078,.081,.077,green);
      oval(body,s*.145,.29,.166,.050,.049,.047,goldEye);
      oval(body,s*.149,.302,.197,.033,.012,.023,'#273a32');
      oval(body,s*.151,.317,.20,.010,.009,.008,'#f7e3af');
      oval(body,s*.093,.248,.267,.014,.009,.013,'#435f37');
      rod(body,V(s*.10,.267,-.23),V(s*.15,.274,.052),.013,'#b8bb69',.012);
      for(let j=0;j<4;j++) oval(body,s*(.038+(j%2)*.035),.275-j*.004,-.16+j*.058,.023,.009,.032,moss);
      const foot=V(s*.205,.038,.168);
      rod(body,V(s*.135,.172,.116),V(s*.20,.088,.092),.041,green,.032);
      rod(body,V(s*.20,.088,.092),foot,.028,'#8e9e5c',.022);
      for(let j=-1;j<=1;j++)rod(body,foot,foot.clone().add(V(.025*s+j*.021,0,.051+(1-Math.abs(j))*.034)),.010,'#adb676',.004);
    }
    torso.add(body.mesh(detailMat));
    for(const sign of [-1,1]){
      const leg=new T.Group(),thigh=new Builder(),ankle=new T.Group(),shin=new Builder();
      leg.position.set(sign*.12,.145,-.125);
      rod(thigh,V(0,0,0),V(sign*.134,-.063,.06),.090,green,.071);
      oval(thigh,sign*.086,-.027,.03,.073,.065,.094,green);
      leg.add(thigh.mesh(detailMat));ankle.position.set(sign*.13,-.07,.06);
      rod(shin,V(0,0,0),V(sign*.034,-.046,-.19),.044,green,.025);
      rod(shin,V(sign*.034,-.046,-.19),V(sign*.125,-.055,-.25),.029,'#a6aa66',.019);
      for(let j=-1;j<=1;j++){
        const start=V(sign*.106,-.054,-.247);
        rod(shin,start,start.clone().add(V(sign*(.035+.034*(j+1)),0,-.058+.024*j)),.009,'#b6b573',.003);
      }
      ankle.add(shin.mesh(detailMat));leg.add(ankle);torso.add(leg);legs.push({leg,ankle,sign});
    }
    root.userData.pose=(compression,stretch,tilt,t)=>{
      const breath=.012*Math.sin(t*4+index);
      torso.scale.set(1+.12*compression,1-.28*compression+.13*stretch+breath,1+.14*stretch);
      torso.rotation.x=tilt;
      for(const item of legs){
        item.leg.rotation.y=item.sign*(.20*compression+1.3*stretch);
        item.ankle.rotation.y=-item.sign*(.09*compression+.69*stretch);
        item.leg.rotation.x=-.24*stretch;
      }
    };
    // Distant frogs use one skinned silhouette each; only the close-up subjects need
    // independently articulated feet. They still share the same crouch/flight timing.
    if(!major) {
      const compact=new Builder(),v=V(0,0,0),normalMatrix=new T.Matrix3();
      torso.updateMatrixWorld(true);
      torso.traverse(part=>{
        if(!part.isMesh)return;
        const geometry=part.geometry,attrs=geometry.attributes;
        normalMatrix.getNormalMatrix(part.matrixWorld);
        for(let i=0;i<attrs.position.count;i++){
          v.fromBufferAttribute(attrs.position,i).applyMatrix4(part.matrixWorld);compact.pos.push(v.x,v.y,v.z);
          v.fromBufferAttribute(attrs.normal,i).applyMatrix3(normalMatrix).normalize();compact.nor.push(v.x,v.y,v.z);
          compact.col.push(attrs.color.getX(i),attrs.color.getY(i),attrs.color.getZ(i));
        }
        geometry.dispose();
      });
      legs.length=0;torso.clear();torso.add(compact.mesh(detailMat));
    }
    const s=trajectories[index].s*(major?.79:.74);root.scale.setScalar(s);
    root.userData.site=index;
    return root;
  }
  function bakedYard(rand) {
    if(typeof document==='undefined')return null;
    const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=768;
    const g=canvas.getContext('2d'),width=32,depth=16,west=-16,north=-5;
    g.setTransform(canvas.width/width,0,0,canvas.height/depth,-west*canvas.width/width,-north*canvas.height/depth);
    const grad=g.createLinearGradient(-11,0,12,3);
    grad.addColorStop(0,'#afa995');grad.addColorStop(.39,'#d2b991');grad.addColorStop(.77,'#cba780');grad.addColorStop(1,'#bf9570');
    g.fillStyle=grad;g.fillRect(west,north,width,depth);
    function polygon(points,tint) {
      g.beginPath();g.moveTo(...points[0]);points.slice(1).forEach(p=>g.lineTo(...p));g.closePath();g.fillStyle=tint;g.fill();
    }
    function spot(x,z,w,d,tint,ang=0){
      g.beginPath();g.ellipse(x,z,w,d,ang,0,TAU);g.fillStyle=tint;g.fill();
    }
    // Hand-set limestone flags, with broad laid edges near the canal and packed earth at the oven.
    let z=-3.55;
    for(let row=0;row<12;row++){
      const dh=.48+rand()*.16;let x=-13+(row%2)*.47;
      while(x<9.5){
        const w=.66+rand()*.57,edge=rand()*.065;
        const continuation=x<(-.7+(3.2-z)*.7) || Math.abs(z-(-1.10+Math.sin(x*.47)*.47))<.79;
        if(continuation&&rand()>.07){
          const value=Math.floor(157+rand()*41);
          polygon([[x+.025,z+.035],[x+w-.038,z+.025],[x+w-.025,z+dh-.038],[x+.055,z+dh-edge]],
            'rgba('+value+','+(value-9)+','+(value-28)+',.65)');
          polygon([[x+.057,z+.054],[x+w-.14,z+.052],[x+w-.17,z+.082],[x+.10,z+.095]],'rgba(242,226,191,.38)');
          if(rand()>.67)polygon([[x+.19*w,z+.18*dh],[x+.32*w,z+.31*dh],[x+.28*w,z+.54*dh],[x+.30*w,z+.30*dh]],'rgba(107,98,78,.38)');
        }
        x+=w;
      }
      z+=dh;
    }
    for(let i=0;i<7600;i++)spot(west+rand()*width,north+rand()*depth,.008+rand()*.048,.005+rand()*.015,i%2?'rgba(254,233,190,.34)':'rgba(110,83,64,.13)',rand()-.5);
    // Scattered flour belongs to the cook's work area; it also catches the impact of a frog.
    for(let j=0;j<380;j++){
      const a=rand()*TAU,r=Math.sqrt(rand());
      spot(5.52+Math.cos(a)*r*1.52,-1.46+Math.sin(a)*r*.84,.011+rand()*.046,.007+rand()*.019,'rgba(250,234,193,'+(.17+.25*rand())+')');
    }
    // Late morning light through reed panels and the bakery cotton awning.
    polygon([[1.16,-3.18],[6.98,-3.18],[7.84,-1.93],[2.10,-1.93]],'rgba(77,64,62,.21)');
    for(let j=0;j<14;j++){
      const x=2.0+j*.38;
      polygon([[x,-2.52],[x+.14,-2.50],[x+1.03,-1.70],[x+.88,-1.70]],'rgba(80,64,60,.11)');
    }
    polygon([[-10.8,-1.76],[-9.41,-1.76],[-8.63,-1.05],[-10.01,-1.07]],'rgba(79,76,65,.17)');
    spot(7.98,1.46,1.5,.93,'rgba(72,58,55,.19)',.20);
    const tex=new T.CanvasTexture(canvas);
    if(window.BO3D.models.config.srgbOutput)tex.encoding=T.sRGBEncoding;
    const pts=[],uv=[];
    function rect(x1,z1,x2,z2){
      for(const [x,z] of [[x1,z1],[x1,z2],[x2,z2],[x1,z1],[x2,z2],[x2,z1]]){
        pts.push(x,.004,z);uv.push((x-west)/width,1-(z-north)/depth);
      }
    }
    rect(west,-2.46,west+width,north+depth);rect(-2.45,north,west+width,-2.46);
    rect(west,north,-14.85,-2.46);
    const ground=new T.BufferGeometry();
    ground.setAttribute('position',new T.Float32BufferAttribute(pts,3));ground.setAttribute('uv',new T.Float32BufferAttribute(uv,2));ground.computeVertexNormals();
    return new T.Mesh(ground,new T.MeshLambertMaterial({map:tex}));
  }

  function canalWater() {
    const mat=new T.ShaderMaterial({
      uniforms:{clock:{value:0},linear:{value:window.BO3D.models.config.srgbOutput?1:0}},
      vertexShader:'varying vec2 xy; void main(){vec4 p=modelMatrix*vec4(position,1.);xy=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:`varying vec2 xy;uniform float clock;uniform float linear;
        void main(){
          vec2 p=xy;
          float band=sin(p.y*11.5+sin(p.x*1.6+clock*.98)*.82+sin(p.x*.63-clock*.41)*1.21-clock*.80);
          float light=smoothstep(.4,.95,sin(p.x*1.8+p.y*.38+clock*.26))*smoothstep(.62,.98,band);
          float tile=sin(p.x*3.9+p.y*.46)*sin(p.y*5.+p.x*.22)*.018;
          vec3 c=mix(vec3(.13,.40,.42),vec3(.23,.62,.59),.5+.5*sin(p.x*.4+p.y*.9))+tile;
          c=mix(c,vec3(.66,.85,.75),light*.38);
          gl_FragColor=vec4(linear>.5?pow(c,vec3(2.12)):c,1.);
          #include <encodings_fragment>
        }`
    });
    const mesh=new T.Mesh(new T.PlaneGeometry(12.4,5.5),mat);
    mesh.position.set(-8.65,-.139,-5.21);mesh.rotation.x=-Math.PI/2;return mesh;
  }
  function awning(b,x,z,w,d,h) {
    for(const xx of [-1,1])for(const zz of [-1,1]){
      const height=h+(zz<0?.64:0);
      rod(b,V(x+w*.5*xx,0,z+d*.5*zz),V(x+w*.5*xx,height,z+d*.5*zz),.059,'#805e43',.045);
    }
    const point=(u,v)=>V(x+w*(u-.5),h+.64*(1-v)-.24*Math.sin(v*Math.PI)-.07*Math.sin(u*2*Math.PI),z+d*(v-.5));
    for(let j=0;j<15;j++)for(let k=0;k<5;k++){
      const color=['#a65646','#ca7760','#b96c54','#f1cc94','#e4ba88'][j%5];
      face(b,[point(j/15,k/5),point((j+1)/15,k/5),point((j+1)/15,(k+1)/5),point(j/15,(k+1)/5)],color);
      if(k===4)face(b,[point(j/15,1),point((j+1)/15,1),point((j+.5)/15,1).add(V(0,-.17,0))],color);
    }
  }
  function tiledWall(b,x,z,w,h,n) {
    block(b,x,h/2-.09,z,w,h,.58,stone);
    block(b,x,h-.07,z,w+.096,.16,.68,chalk);
    for(let j=0;j<n;j++){
      const px=x-w*.5+(j+.5)*w/n,s=w/n*.963;
      block(b,px,.30,z+.298,s,.23,.038,j%3?'#448484':'#558f88');
      block(b,px,.488,z+.301,s,.094,.039,'#dcad73');
      block(b,px,h-.245,z+.302,s,.09,.047,j%2?lapis:teal);
      if(j%3===0&&h>1.2){
        const py=h-.44;
        face(b,[V(px-.086,py,z+.318),V(px,py+.07,z+.318),V(px+.086,py,z+.318),V(px,py-.067,z+.318)],'#b68b61');
      }
    }
  }
  function door(b,x,z,w,h) {
    block(b,x,h*.46,z,w,h*.92,.16,'#594b41');
    for(const k of [-1,1])block(b,x+k*(w*.52),h*.48,z+.07,.17,h,.23,'#d3ac7e');
    block(b,x,h,z+.06,w+.42,.23,.29,chalk);
    for(let i=0;i<6;i++)block(b,x-w*.455+i*w*.18,h*.43,z+.091,w*.16,h*.82,.055,i%2?'#936841':'#9d754f');
    block(b,x,h*.52,z+.133,w*.97,.083,.092,'#705138');
  }
  function cook(b,x,z,style,scale,angle) {
    const basis=TR(x,0,z,0,angle,0,scale,scale,scale);
    function sphere(px,y,pz,w,h,d,c){
      b.add(new T.SphereGeometry(1,10,8),c,basis.clone().multiply(TR(px,y,pz,0,0,0,w,h,d)));
    }
    function tube(px,y,pz,top,base,h,col,rx=0,rz=0){
      b.add(new T.CylinderGeometry(top,base,h,10),col,basis.clone().multiply(TR(px,y,pz,rx,0,rz)));
    }
    const skin=style?'#a66e50':'#b47c5b';
    for(const k of [-1,1]){
      tube(k*.09,.29,0,.065,.051,.50,skin);sphere(k*.09,.058,.045,.07,.052,.117,'#775840');
    }
    tube(0,.67,0,.15,.249,.51,style?'#be785c':linen);
    tube(0,1.001,0,.215,.144,.39,style?'#e2c797':'#467c80');
    tube(0,.832,0,.168,.180,.056,style?'#775d45':'#a18158');
    sphere(0,1.37,.007,.151,.196,.138,skin);
    sphere(0,1.495,-.019,.157,.112,.151,style?'#5f4c40':'#d8c49d');
    for(const k of [-1,1]){
      tube(k*.217,1.045,.032,.069,.053,.27,skin,-.30,k*.13);
      tube(k*.243,.861,.127,.053,.041,.191,skin,-.64);
      sphere(k*.248,.789,.184,.046,.047,.061,skin);
      sphere(k*.059,1.39,.129,.018,.010,.009,'#463831');
    }
    if(!style) tube(0,1.484,-.018,.161,.163,.055,'#b2784c');
  }
  function oven(b,x,z) {
    // True opening cut out of the dome. Its glowing back is recessed behind the arch.
    const h=1.55,r=.93,base=.17;
    round(b,x,.091,z,r*1.12,r*1.18,.18,'#a66d50',24);
    const at=(a,v)=>V(x+Math.sin(a)*r*Math.cos(v*Math.PI*.5),base+h*Math.sin(v*Math.PI*.5),z+Math.cos(a)*r*Math.cos(v*Math.PI*.5));
    for(let j=0;j<30;j++)for(let k=0;k<12;k++){
      const a0=(j/30-.5)*TAU,a1=((j+1)/30-.5)*TAU, a=(a0+a1)*.5,v=(k+.5)/12;
      if(Math.abs(a)<.71 && Math.pow(a/.70,2)+Math.pow(v/.36,2)<1)continue;
      face(b,[at(a0,k/12),at(a1,k/12),at(a1,(k+1)/12),at(a0,(k+1)/12)],['#ba7859','#be7b59','#bf7c5c'][(j+k*3)%3]);
    }
    oval(b,x,base+.26,z+.38,.53,.45,.083,'#5b4238');
    block(b,x,base+.025,z+.72,1.17,.12,.56,'#ac795a');
    for(let j=0;j<13;j++){
      const a=j*Math.PI/12;
      b.add(new T.BoxGeometry(.155,.22,.20),j%2?'#cd9971':'#bb8664',
        TR(x+Math.cos(a)*.58,base+.08+Math.sin(a)*.70,z+.77,0,0,a-Math.PI/2));
    }
    for(let j=0;j<4;j++)rod(b,V(x-.33+j*.14,base+.07,z+.59),V(x-.11+j*.17,base+.10,z+.83),.043,'#6b4a3a');
    round(b,x+.28,1.56,z-.12,.195,.211,.30,'#a97050');round(b,x+.28,1.713,z-.12,.149,.149,.015,'#624a3c');
  }
  function contactEffects(count) {
    const geometry=new T.PlaneGeometry(1,1);geometry.rotateX(-Math.PI/2);
    const transforms=new T.Object3D(),rgb=new T.Color();
    const opacity=new T.InstancedBufferAttribute(new Float32Array(count),1);
    const ringGeometry=geometry.clone();ringGeometry.setAttribute('alpha',opacity);
    const v='varying vec2 point; void main(){point=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}';
    const shadows=new T.InstancedMesh(geometry,new T.ShaderMaterial({
      transparent:true,depthWrite:false,vertexShader:v,
      fragmentShader:'varying vec2 point;void main(){float a=1.-smoothstep(.08,.49,length(point));gl_FragColor=vec4(.16,.22,.18,a*.39);}'
    }),count);
    const rings=new T.InstancedMesh(ringGeometry,new T.ShaderMaterial({
      transparent:true,depthWrite:false,vertexShader:'attribute float alpha; varying float strength;varying vec3 tint; '+v.replace('point=uv-.5;','strength=alpha;tint=instanceColor;point=uv-.5;'),
      fragmentShader:'varying vec2 point;varying float strength;varying vec3 tint;void main(){float r=length(point);float a=smoothstep(.32,.38,r)*(1.-smoothstep(.41,.46,r));gl_FragColor=vec4(tint,a*strength);}'
    }),count);
    rings.renderOrder=3;shadows.renderOrder=2;
    for(let i=0;i<count;i++)rings.setColorAt(i,rgb.set(i===0||i===3||i===4?0xa2dbcd:0xeccca2));
    rings.frustumCulled=shadows.frustumCulled=false;
    function set(mesh,i,x,y,z,size){
      transforms.position.set(x,y,z);transforms.scale.set(size,1,size*.84);transforms.updateMatrix();mesh.setMatrixAt(i,transforms.matrix);
    }
    return {rings,shadows,update(i,actor,groundY,clearance,impact,point,size){
      set(shadows,i,actor.position.x,groundY+.028,actor.position.z,size*(.72-.27*clearance));
      set(rings,i,point[0],point[1]+.043,point[2],size*(.55+1.57*impact));
      opacity.setX(i,impact>0&&impact<1?(1-impact)*.84:0);
    },finish(){opacity.needsUpdate=true;rings.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true;}};
  }

  function create(scene) {
    const b=new Builder(),rand=rng(8324);
    scene.background=new T.Color('#dfc9a3');
    const sky=new T.HemisphereLight(0xf0f1e6,0xc39779,.66),sun=new T.DirectionalLight(0xffedd2,.71);
    sun.position.set(-7,12,-5);scene.add(sky,sun);
    const earth=bakedYard(rng(8024));if(earth)scene.add(earth);
    block(b,0,-.61,5.45,50,1.20,15.80,'#d4b78e');
    block(b,9,-.61,-6.9,22.9,1.20,10.8,'#c9ab82');
    block(b,-19,-.60,-6.9,8.3,1.18,10.8,'#b7a185');
    const water=canalWater();scene.add(water);
    tiledWall(b,-8.7,-7.0,12.4,1.42,22);
    tiledWall(b,4.9,-4.34,15.1,2.44,30);
    tiledWall(b,13.65,-2.44,3.2,1.71,8);
    // Slender steps by the water make the first landing readable even without a marker.
    for(let j=0;j<19;j++){
      const x=-14.38+.65*j;
      if(x>-7.9&&x< -5.4)continue;
      block(b,x,-.06,-2.44,.627,.24,.32,j%3?'#76a4a0':'#9cb1a1');
      block(b,x,.066,-2.43,.631,.065,.35,j%4?teal:'#56888a');
    }
    for(let j=0;j<4;j++){
      block(b,-6.60,.064-.067*j,-2.30-j*.23,2.36,.125,.34,j%2?'#aaaf99':'#c5c0a7');
      block(b,-6.6,.122-.067*j,-2.37-j*.23,2.31,.012,.051,'#ddd0a8');
    }
    // Raised footbridge is behind the canal lip; its arches are open over the water.
    for(const x of [-4.45,-3.07]){
      block(b,x,.10,-4.52,.13,.63,3.42,'#b89870');
      for(let j=0;j<3;j++)block(b,x,.47,-5.64+j*1.01,.19,.35,.19,'#d0ad80');
    }
    for(let j=0;j<13;j++)block(b,-3.76,.18,-5.92+j*.225,1.36,.13,.210,j%2?'#bb8e65':'#c5996a');
    for(const [x,z,s] of [[-9.03,-2.70,.66],[-10.7,-4.42,1.06],[-5.34,-5.63,.87],[-3.02,-3.15,.53],[-11.9,-2.58,1.13]])papyrus(b,x,z,s,rand);
    for(const x of [-10.17,-9.71,-8.95,-5.20,-4.78]){
      const z=-3.73-rand()*.96;
      round(b,x,-.123,z,.15+rand()*.10,.17,.011,'#739274',13);
    }
    for(const x of [-11.1,-8.8,-6.20]){
      block(b,x,1.00,-8.2,1.76,2.12,1.9,'#c5af8f');block(b,x,2.10,-8.2,1.86,.14,2,'#d8bf9a');
      if(x!==-8.8)door(b,x,-7.16,.62,1.1);
    }

    // Rooftops behind the inhabited wall: parapets, a drying frame and coiled reed mats.
    for(const [x,z,w,h] of [[-1.75,-6.06,2.44,2.82],[1.18,-6.24,3.18,2.97],[6.16,-6.41,3.51,2.72],[9.48,-6.14,2.82,3.32]]){
      block(b,x,h*.5,z,w,h,2.14,'#c7a17b');
      block(b,x,h,z,w+.14,.13,2.27,'#e8c395');
      for(const sign of [-1,1])block(b,x+sign*w*.46,h+.158,z,.105,.24,2.10,'#d6ab80');
      block(b,x,h+.15,z-1.01,w,.22,.11,'#cfab80');
      for(const dx of [-.49,.25]){
        block(b,x+dx,h-.54,z+1.08,.32,.38,.04,'#7c705b');
        block(b,x+dx,h-.55,z+1.12,.038,.40,.039,'#be9c73');
      }
    }
    // Shadowed recesses and stacked lintels belong to a dwelling, not a palace gate.
    door(b,-.46,-3.96,1.18,1.66);door(b,9.25,-3.96,1.17,1.88);
    for(const x of [1.03,2.01,7.97]){
      block(b,x,1.46,-4.00,.60,.54,.09,'#6f6655');
      for(let k=0;k<4;k++)block(b,x-.214+k*.143,1.46,-3.938,.047,.56,.045,'#c7a276');
      block(b,x,1.18,-3.93,.69,.071,.12,chalk);
    }
    awning(b,4.94,-3.22,4.62,1.74,1.85);
    // The kneading table stands against the wall. Its bowl extends onto the front slab.
    block(b,5.61,.448,-2.36,1.78,.14,1.22,'#aa7a54');
    for(const xx of [4.87,6.34])for(const zz of [-2.85,-1.89])block(b,xx,.22,zz,.12,.44,.12,'#8e694a');
    const bowlX=5.60,bowlZ=-2.14;
    vessel(b,bowlX,.52,bowlZ,[[0,.22],[.06,.30],[.18,.41],[.30,.48],[.345,.495],[.365,.47],[.321,.428]],'#a86a51');
    vessel(b,bowlX,.52,bowlZ,[[.321,.428],[.235,.37],[.146,.281],[.092,.17],[.084,.001]],'#98684f');
    vessel(b,bowlX,.52,bowlZ,[[.28,.473],[.31,.487]],'#d9af72');
    vessel(b,bowlX,.52,bowlZ,[[.324,.488],[.333,.492]],'#745549');
    const dough=new Builder();
    oval(dough,bowlX,.71,bowlZ,.340,.074,.323,'#d9bc8b');
    const contents=dough.mesh(worldMat);contents.name='그릇 안의 반죽';scene.add(contents);
    rolledDough(b,4.99,.538,-2.30,.56);
    amphora(b,6.39,-2.50,.55,.52);wovenBasket(b,4.69,0,-2.68,.83,'empty');
    for(let i=0;i<3;i++)gridBread(b,6.29,.56,-2.69+i*.232,.53,.55);
    // Flour sack, millstones and checker-woven floor mat occupy the side of the passage.
    for(const [x,z,s] of [[2.53,-2.84,.66],[2.85,-2.99,.80],[-.56,-2.60,.74],[-1.06,-2.48,.56]])amphora(b,x,z,s);
    for(let i=0;i<2;i++){
      const x=2.58+i*.57,z=-2.29;
      round(b,x,.10,z,.29,.36,.195,'#ad9e82',19);round(b,x,.222,z,.232,.273,.087,'#cdba96',19);
      rod(b,V(x-.048,.23,z),V(x+.053,.48,z+.10),.035,'#896849');
    }
    oven(b,8.22,1.16);
    for(const [x,z] of [[9.6,1.16],[9.76,1.44],[9.43,1.39]])rod(b,V(x-.25,.065,z),V(x+.22,.07,z+.16),.064,'#866143');
    const glow=new T.Mesh(new T.SphereGeometry(1,14,7),new T.MeshBasicMaterial({color:0xe28b47}));
    glow.material.color.copy(K('#e36c36'));
    glow.scale.set(.38,.13,.083);glow.position.set(8.22,.361,1.84);scene.add(glow);
    const embers=new Builder();
    for(let j=0;j<9;j++){
      const px=8.22+(j%3-1)*.11+(j%2)*.027, pz=1.90+(j%3)*.036;
      oval(embers,px,.265+(j%3)*.018,pz,.080,.038,.059,j%2?'#ed8b45':'#a94732');
    }
    for(let j=0;j<3;j++){
      const cx=8.04+j*.16;
      face(embers,[V(cx-.05,.28,1.921),V(cx+.019,.48+(j%2)*.06,1.87),V(cx+.061,.28,1.94)],'#ffc369');
    }
    scene.add(embers.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
    crate(b,7.52,.11,1.06,.62,.33);
    for(let j=0;j<3;j++)gridBread(b,7.14+j*.33,.406,.08,.65);
    amphora(b,9.62,-.15,.87);amphora(b,10.0,-.12,1.01);
    cook(b,1.27,1.57,0,1.02,-.57);
    cook(b,3.67,-2.73,1,.92,1.24);
    wovenBasket(b,-2.62,0,3.39,.88,'wick');
    for(const [x,z,s] of [[-2.99,3.57,.51],[-3.38,3.40,.66]])wovenBasket(b,x,0,z,s,'empty');
    for(let j=0;j<7;j++)rod(b,V(-3.12+j*.08,.035,3.12),V(-2.92+j*.08,.042,2.92),.025,'#dcc68f');
    // Perforated reed lattice is low and off the listening point so that the camera sees the party.
    for(const x of [2.33,3.76])round(b,x,.43,4.28,.055,.063,.86,'#936e49');
    for(let j=0;j<8;j++)rod(b,V(2.38+j*.18,.12,4.28),V(2.42+j*.18,.72,4.28),.032,'#b18f60');
    for(let k=0;k<3;k++)rod(b,V(2.3,.20+.21*k,4.28),V(3.77,.20+.21*k,4.28),.039,'#8c704f');
    wovenBasket(b,3.99,0,3.91,.61,'empty');
    for(const [x,z] of [[-11.36,.12],[10.71,3.79],[-10.26,4.29]])for(let k=0;k<6;k++)datePalmLeaf(b,x,z,.75+rand()*.49,.69+rand()*.79,k*TAU/6+rand()*.34);
    for(const [x,z,s] of [[-12.16,2.66,1.0],[-11.70,2.72,.73],[10.36,-2.83,.90],[11.02,-2.91,1.06]])amphora(b,x,z,s);
    const mesh=b.mesh(worldMat);mesh.name='수로와 반죽 마당';scene.add(mesh);

    // A distant, still heap in the yard. Soft muted silhouettes remain at environment
    // scale; it has no hit target, label, or independently animated creatures.
    const pileGeometry=new Builder();
    const pileCenter={x:4.16,z:-3.22};
    for(let j=0;j<22;j++){
      const layer=j<13?0:j<20?1:2;
      const count=[13,7,2][layer], slot=j-[0,13,20][layer];
      const angle=TAU*(slot/count+layer*.31);
      const radius=[.39,.22,.071][layer];
      const x=pileCenter.x+Math.cos(angle)*radius,z=pileCenter.z+Math.sin(angle)*radius*.77;
      const y=.052+layer*.084,turn=angle+.66,dx=Math.sin(turn),dz=Math.cos(turn);
      const c=['#7c7958','#898768','#70765b','#858467'][j%4];
      pileGeometry.add(new T.SphereGeometry(1,9,5),c,TR(x,y,z,0,turn,0,.093,.068,.143));
      oval(pileGeometry,x+.088*dx,y+.015,z+.088*dz,.068,.047,.062,c);
    }
    const pile=pileGeometry.mesh(worldMat);pile.name='먼 마당에 모인 무더기';pile.visible=false;scene.add(pile);
    const frogs=trajectories.map((_,i)=>frog(i));scene.add(...frogs);
    const fx=contactEffects(frogs.length);scene.add(fx.shadows,fx.rings);
    let aftermath=false;
    function setAftermath(value) {
      aftermath=Boolean(value);pile.visible=aftermath;contents.visible=!aftermath;
      fx.shadows.visible=fx.rings.visible=!aftermath;
      for(const actor of frogs)actor.visible=!aftermath;
    }
    function update(t) {
      water.material.uniforms.clock.value=t;
      glow.scale.y=.118+.017*Math.sin(t*5)+.008*Math.sin(t*10.4);
      if(aftermath)return;
      for(let i=0;i<frogs.length;i++){
        const item=trajectories[i],actor=frogs[i],state=cycle(t,i),p=state.phase;
        const start=state.count%2===0?item.a:item.b,end=state.count%2===0?item.b:item.a;
        const u=Math.max(0,Math.min(1,(p-.30)/.34)), height=4*u*(1-u);
        const x=start[0]+(end[0]-start[0])*u, groundY=start[1]+(end[1]-start[1])*u;
        const z=start[2]+(end[2]-start[2])*u;
        actor.position.set(x,groundY+height*item.h,z);
        const facing=Math.atan2(end[0]-start[0],end[2]-start[2]);
        const turn=Math.max(0,Math.min(1,p/.15));actor.rotation.y=facing+(1-turn)*Math.PI;
        const prep=p>=.12&&p<.30?Math.sin((p-.12)/.18*Math.PI*.5):0;
        const squash=p>=.64&&p<.76?Math.sin((p-.64)/.12*Math.PI):0;
        actor.userData.pose(prep+.75*squash,state.air?Math.sin(u*Math.PI):0,
          state.air?-.32*Math.sin(u*TAU):0,t);
        const impact=Math.max(0,Math.min(1,(p-.64)/.28));
        // The two material-specific landings are rendered by FrogStage.
        const materialLanding=(i===0 && end===item.a)||(i===1 && end===item.b);
        fx.update(i,actor,groundY,height,materialLanding?0:impact,end,actor.scale.x);
      }
      fx.finish();
    }
    update(0);
    return {update,frogs,landings,cycle,setAftermath};
  }
  window.FrogCourtyardArt={create,cycle,landings};
})();
