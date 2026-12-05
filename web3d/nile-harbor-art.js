/* First plague · a Nile landing, built in metres on the existing BO3D model kit. */
(function () {
  'use strict';
  const T = window.THREE;
  const { Builder, TR, rng, K, loft, grid } = window.BO3D._modelKit;
  const TAU = Math.PI * 2;
  const skin = '#aa6d47', linen = '#f3e3bf', lapis = '#27596a', gold = '#dca451';
  const sand = '#dca673', stone = '#d4a475', pale = '#f2c890', teal = '#327f7a';
  const vector = (x,y,z) => new T.Vector3(x,y,z);
  const stoneColors = ['#ecc18e','#d4a574','#e0b386','#dfac78','#efc99a'];
  const worldMat = new T.MeshLambertMaterial({vertexColors:true, side:T.DoubleSide});

  function block(b,x,y,z,w,h,d,color,ry=0) {
    b.add(new T.BoxGeometry(w,h,d),color,TR(x,y,z,0,ry,0));
  }
  function sphere(b,x,y,z,rx,ry,rz,color) {
    b.add(new T.SphereGeometry(1,12,8),color,TR(x,y,z,0,0,0,rx,ry,rz));
  }
  function cylinder(b,x,y,z,rt,rb,h,color,seg=12) {
    b.add(new T.CylinderGeometry(rt,rb,h,seg),color,TR(x,y,z));
  }
  function rod(b,a,e,r,color,end=r) {
    const dir=e.clone().sub(a), mid=a.clone().lerp(e,.5);
    if (!dir.lengthSq()) return;
    const q=new T.Quaternion().setFromUnitVectors(vector(0,1,0),dir.clone().normalize());
    b.add(new T.CylinderGeometry(end,r,dir.length(),6),color,
      new T.Matrix4().compose(mid,q,vector(1,1,1)));
  }
  function polygon(b,pts,tint) {
    const p=[];
    for(let i=1;i<pts.length-1;i++) p.push(...pts[0].toArray(),...pts[i].toArray(),...pts[i+1].toArray());
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.computeVertexNormals(); b.add(g,tint);
  }
  function ellipse(b,x,z,w,d,tint,y=.014) {
    b.add(new T.CircleGeometry(1,22),tint,TR(x,y,z,-Math.PI/2,0,0,w,d,1));
  }

  function jar(b,x,z,size,painted=true,base=.014) {
    const profile=[[0,.19],[.1,.26],[.32,.35],[.52,.36],[.66,.29],[.73,.17],[.85,.14],[.87,.205],[.94,.20],[.95,.14],[.78,.115]];
    const shape=new T.LatheGeometry(profile.map(([h,r])=>new T.Vector2(r*size,h*size)),16);
    b.add(shape,'#be714d',TR(x,base,z));
    cylinder(b,x,base+.79*size,z,.119*size,.11*size,.012*size,'#57382f');
    if(painted) {
      cylinder(b,x,base+.59*size,z,.337*size,.349*size,.036*size,'#e4bc85',16);
      cylinder(b,x,base+.54*size,z,.355*size,.358*size,.022*size,'#754838',16);
    }
    for(const sign of [-1,1]) {
      b.add(new T.TorusGeometry(.14*size,.035*size,5,13), '#ae6749',
        TR(x+sign*.26*size,base+.69*size,z,0,.35*sign,sign*.38,.75,1,1));
    }
  }
  function basket(b,x,z,s,flax=false) {
    cylinder(b,x,.26*s,z,.46*s,.30*s,.5*s,'#bd8c50');
    cylinder(b,x,.513*s,z,.445*s,.445*s,.02*s,'#775b3e');
    for(let j=0;j<5;j++){
      const r=(.324+.031*j)*s;
      cylinder(b,x,(.09+.09*j)*s,z,r,r,.025*s,'#e0b379');
    }
    if(flax) for(let j=0;j<7;j++) {
      const a=j*2.4, dx=Math.cos(a)*.24*s, dz=Math.sin(a)*.19*s;
      rod(b,vector(x+dx*.6,.48*s,z+dz*.6),vector(x+dx*1.4,(.73+.06*(j%3))*s,z+dz*1.4),.035*s,'#e3c07c',.021*s);
    }
  }
  function palm(b,x,z,h,lean,rand) {
    const p=t=>vector(x+lean*t*t,h*t,z+Math.sin(t*2.2)*.16);
    for(let j=0;j<9;j++) {
      const r=h*(.048-.018*j/9);
      rod(b,p(j/9),p((j+1)/9),r,j%2?'#866747':'#98774e',r*.88);
      rod(b,p((j+.1)/9),p((j+.23)/9),r*1.13,'#ba9767',r);
    }
    const crown=p(1);
    for(let j=0;j<11;j++) {
      const a=j*TAU/11+rand()*.21, len=h*(.41+rand()*.17);
      const dir=vector(Math.cos(a),0,Math.sin(a)), side=vector(-dir.z,0,dir.x);
      const curve=t=>crown.clone().addScaledVector(dir,t*len).add(vector(0,h*(.30*t-.45*t*t),0));
      const green=['#47845c','#509464','#357562','#659460'][j%4];
      for(let k=1;k<=7;k++) {
        const t=k/8, at=curve(t), next=curve(t+.10), w=len*(.13*Math.sin(Math.PI*t)+.024);
        for(const s of [-1,1]){
          const tip=next.clone().addScaledVector(dir,len*.075).addScaledVector(side,s*w);
          tip.y-=len*.075;
          polygon(b,[at,tip,next],s===1?green:'#47815f');
        }
        rod(b,curve(t-.12),at,.022*h/3,'#758c58',.013);
      }
    }
  }
  function reeds(b,x,z,s,rand) {
    for(let j=0;j<11;j++) {
      const a=rand()*TAU,dx=Math.cos(a),dz=Math.sin(a),r=rand()*.3*s,h=(.5+rand()*.62)*s;
      const base=vector(x+r*dx,.012,z+r*dz), mid=base.clone().add(vector(dx*.12*s,h*.59,dz*.12*s));
      const tip=base.clone().add(vector(dx*.41*s,h*.79,dz*.41*s));
      polygon(b,[base,mid.clone().add(vector(-dz*.035*s,0,dx*.035*s)),tip,mid.clone().add(vector(dz*.035*s,0,-dx*.035*s))],
        ['#528969','#798f51','#437a68','#849d5c'][j%4]);
      if(j%3===0) {
        const top=base.clone().add(vector(dx*.19*s,h,dz*.19*s));
        rod(b,base,top,.021*s,'#7b915e',.014*s);
        for(let k=0;k<6;k++){
          const ang=k*TAU/6;
          rod(b,top,top.clone().add(vector(Math.cos(ang)*s*.15,s*.085,Math.sin(ang)*s*.15)),.025*s,'#9f9950',.009*s);
        }
      }
    }
  }
  function boat() {
    const b=new Builder();
    const hull=(t,height,width)=>{
      const u=t*2-1;
      return vector(u*2.55,-.02+Math.pow(Math.abs(u),3.8)*.75+height,Math.sin(Math.PI*t)*width);
    };
    for(let i=0;i<18;i++){
      const start=i/18,end=(i+1)/18;
      for(const side of [-1,1]){
        const row=(t,k)=>hull(t,[-.30,-.10,.20,.245][k],[.07,.53,.62,.63][k]*side);
        for(let k=0;k<3;k++)polygon(b,[row(start,k),row(end,k),row(end,k+1),row(start,k+1)],['#905438','#bc7a46','#f0b565'][k]);
      }
      polygon(b,[hull(start,.17,-.60),hull(end,.17,-.60),hull(end,.17,.6),hull(start,.17,.6)],i%3?'#997043':'#b3824e');
    }
    for(let j=0;j<5;j++)block(b,-1.24+.59*j,.26,0,.14,.1,.98,'#d79e5e');
    rod(b,vector(-.25,.18,0),vector(-.25,2.75,0),.067,'#72573c',.044);
    const l=vector(-1.69,3.25,.03),r=vector(1.47,1.98,.03),bottom=vector(.81,.54,.02);
    rod(b,l,r,.045,'#795936');
    const sail=(u,v)=>l.clone().lerp(r,u).lerp(bottom,v).add(vector(0,0,.37*Math.sin(Math.PI*u)*Math.sin(Math.PI*(.12+.80*v))));
    for(let u=0;u<6;u++)for(let v=0;v<4;v++){
      polygon(b,[sail(u/6,v/4),sail((u+1)/6,v/4),sail((u+1)/6,(v+1)/4),sail(u/6,(v+1)/4)],u===1?'#c68662':['#f2dfb1','#ead09c','#fae5be'][u%3]);
    }
    rod(b,l,vector(-2.1,.42,0),.015,'#9f794f');
    rod(b,vector(-.25,2.75,0),vector(1.98,.48,0),.018,'#93714b');
    return b.mesh(worldMat);
  }
  function pylon(b,x,z,w,h) {
    const taper=loft([[0,w*.62,.74],[h*.86,w*.49,.58],[h*.91,w*.50,.60],[h*.96,w*.55,.69],[h,w*.54,.69]],4,[Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4]);
    b.add(taper,stone,TR(x,0,z,0,0,0,Math.SQRT2,1,Math.SQRT2));
    block(b,x,h*.84,z+.60,w*.99,.09,.038,teal);
    block(b,x,h*.81,z+.61,w*1.00,.042,.042,'#bb7450');
    block(b,x,h*.77,z+.63,w*.99,.033,.039,'#f5d195');
    for(let j=-1;j<=1;j++){
      block(b,x+j*w*.24,h*.41,z+.67,.034,h*.44,.035,'#b88761');
      block(b,x+j*w*.24,h*.58,z+.64,.13,.034,.038,'#dbb784');
    }
    block(b,x,h*.98,z,w*1.12,.115,1.43,pale);
  }

  // Cloth strips follow the same sag curve in alternating yarn colors.
  function awning(b,x,z,w,d,h) {
    for(const dx of [-w/2,w/2])for(const dz of [-d/2,d/2]){
      rod(b,vector(x+dx,0,z+dz),vector(x+dx,h+(dz<0?.22:0),z+dz),.056,'#825c42');
    }
    const corner=(u,v)=>vector(x+w*(u-.5),h+.22*(1-v)-.24*Math.sin(v*Math.PI)-.055*Math.sin(u*Math.PI),z+d*(v-.5));
    for(let j=0;j<9;j++)for(let k=0;k<5;k++){
      const c=j%3===1?'#ddc393':'#418782';
      polygon(b,[corner(j/9,k/5),corner((j+1)/9,k/5),corner((j+1)/9,(k+1)/5),corner(j/9,(k+1)/5)],c);
      if(k===4)polygon(b,[corner(j/9,1),corner((j+1)/9,1),corner((j+.5)/9,1).add(vector(0,-.16,0))],c);
    }
  }
  function person(b,x,z,style,s=1,angle=0) {
    const local=new Builder(), dark='#433e36';
    for(const dx of [-.085,.085]){
      cylinder(local,dx,.27,0,.066,.055,.49,skin,8);
      sphere(local,dx,.06,.045,.067,.052,.116,'#805637');
    }
    cylinder(local,0,.62,0,.14,.235,.42,linen,12);
    cylinder(local,0,.92,0,.22,.15,.39,style==='pharaoh'?lapis:skin,12);
    cylinder(local,0,.79,0,.16,.173,.054,gold,12);
    sphere(local,0,1.33,.005,.15,.192,.145,skin);
    rod(local,vector(-.18,1.08,0),vector(-.26,.78,.07),.064,skin,.046);
    rod(local,vector(.18,1.08,0),vector(.27,.81,.09),.064,skin,.046);
    if(style==='pharaoh') {
      cylinder(local,0,1.51,-.008,.154,.163,.12,lapis,12);
      cylinder(local,0,1.47,-.005,.17,.17,.035,gold,12);
      for(const dx of [-.13,.13])block(local,dx,1.31,-.065,.086,.27,.15,lapis,dx);
    }else{
      sphere(local,0,1.47,-.02,.155,.085,.14,style==='elder'?linen:dark);
      if(style==='elder'){
        cylinder(local,0,.91,0,.21,.21,.46,'#c8ae83');
        rod(local,vector(.26,0,.11),vector(.29,1.61,.10),.026,'#74543a');
      }
    }
    const m=local.mesh(worldMat);
    if(!b) {
      m.position.set(x,0,z);m.rotation.y=angle;m.scale.setScalar(s);
      return m;
    }
    // Stationary figures share the draw call of the quay.
    const g=m.geometry, matrix=TR(x,0,z,0,angle,0,s,s,s);
    const positions=g.attributes.position, colors=g.attributes.color, normals=g.attributes.normal;
    const nm=new T.Matrix3().getNormalMatrix(matrix), p=new T.Vector3(), n=new T.Vector3();
    for(let i=0;i<positions.count;i++){
      p.fromBufferAttribute(positions,i).applyMatrix4(matrix);
      n.fromBufferAttribute(normals,i).applyMatrix3(nm).normalize();
      b.pos.push(p.x,p.y,p.z);b.nor.push(n.x,n.y,n.z);b.col.push(colors.getX(i),colors.getY(i),colors.getZ(i));
    }
    g.dispose();
  }
  function kneelingWorker(x,z,angle,size,phase) {
    const model=new T.Group(), body=new T.Group(), legs=new Builder(), top=new Builder();
    model.position.set(x,.015,z);model.rotation.y=angle;model.scale.setScalar(size);model.add(body);
    for(const side of [-1,1]){
      const knee=vector(side*.152,.105,.16);
      rod(legs,vector(side*.098,.39,-.055),knee,.108,linen,.087);
      rod(legs,knee,vector(side*.163,.067,-.17),.076,skin,.049);
      sphere(legs,side*.162,.061,-.19,.065,.044,.097,'#8c6348');
    }
    model.add(legs.mesh(worldMat));body.position.set(0,.39,-.055);
    cylinder(top,0,.07,0,.147,.21,.17,linen,12);
    cylinder(top,0,.207,0,.208,.141,.29,phase?'#bd8c65':skin,12);
    sphere(top,0,.51,.035,.142,.17,.14,skin);
    sphere(top,0,.635,.003,.153,.099,.15,phase?'#ddbf91':'#493d35');
    body.add(top.mesh(worldMat));const arms=[];
    for(const side of [-1,1]){
      const socket=new T.Group(), arm=new Builder();body.add(socket);socket.position.set(side*.17,.338,.02);
      rod(arm,vector(0,.005,0),vector(side*.035,-.231,.018),.061,skin,.049);
      rod(arm,vector(side*.035,-.231,.018),vector(side*.036,-.414,.14),.049,skin,.033);
      sphere(arm,side*.036,-.429,.163,.047,.038,.073,skin);
      socket.add(arm.mesh(worldMat));arms.push(socket);
    }
    model.userData.work=t=>{
      const beat=.5+.5*Math.sin(t*1.83+phase);
      body.rotation.x=.58+.35*beat;
      arms.forEach((joint,i)=>{joint.rotation.x=-body.rotation.x-.58+.43*beat+(i?.16:0);});
    };
    return model;
  }
  function animatedWater() {
    const material=new T.ShaderMaterial({
      uniforms:{clock:{value:0},mapLinear:{value:window.BO3D.models.config.srgbOutput?1:0}},
      vertexShader:`varying vec2 waterXZ;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          waterXZ=p.xz;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`varying vec2 waterXZ; uniform float clock; uniform float mapLinear;
        void main(){
          vec2 p=waterXZ;
          float line=p.y*8.+sin(p.x*1.23+clock*.78)*.71+sin(p.x*.47-clock*.39)*1.28+clock*.9;
          float band=sin(line), sm=sin(p.x*.57+p.y*1.26-clock*.23)*.5+.5;
          vec3 c=mix(vec3(.42,.164,.194),vec3(.67,.276,.238),sm*.75+sin(line*.48)*.08);
          float patches=smoothstep(.22,.86,sin(p.x*2.13+sin(p.y*2.)+clock*.32));
          float crest=smoothstep(.78,.98,band)*patches*(.22+.16*sm);
          c=mix(c,vec3(.97,.63,.42),crest);
          c=mix(c,vec3(.80,.45,.33),.19*smoothstep(-9.,-3.,p.y));
          gl_FragColor=vec4(mapLinear>0.5?pow(c,vec3(2.12)):c,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`
    });
    const mesh=new T.Mesh(new T.PlaneGeometry(125,65),material);
    mesh.rotation.x=-Math.PI/2;mesh.position.set(0,-.28,-29.1);
    return mesh;
  }

  // Paint the compacted earth and its long morning shadows at map scale. The UVs use
  // north at the top so footprints and shaded clearings stay aligned to their props.
  function groundSurface(rand) {
    if (typeof document==='undefined') return null;
    const canvas=document.createElement('canvas'); canvas.width=1536;canvas.height=768;
    const g=canvas.getContext('2d');
    const west=-19, north=-3.53, width=38, depth=18, sx=canvas.width/width, sy=canvas.height/depth;
    g.setTransform(sx,0,0,sy,-west*sx,-north*sy);
    const grad=g.createLinearGradient(0,north,0,north+depth);
    grad.addColorStop(0,'#caa77b');grad.addColorStop(.31,'#dfbd8d');grad.addColorStop(1,'#cfa773');
    g.fillStyle=grad;g.fillRect(west,north,width,depth);
    function dot(x,z,w,d,angle,color) {
      g.beginPath();g.ellipse(x,z,w,d,angle,0,TAU);g.fillStyle=color;g.fill();
    }
    function stroke(path,width,color) {
      g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.strokeStyle=color;g.stroke(path);
    }
    const trail=new Path2D();trail.moveTo(-15,-2.05);trail.bezierCurveTo(-10,-1.74,-8,1.95,-4.8,1.21);
    trail.bezierCurveTo(-.3,.10,1.46,1.97,3.9,1.37);trail.bezierCurveTo(6.15,.80,6.22,-1.60,9.13,-2.53);
    const branch=new Path2D();branch.moveTo(1.16,1.43);branch.bezierCurveTo(2.44,.87,3.90,-.49,3.66,-3.45);
    for(const path of [trail,branch]){
      stroke(path,2.30,'rgba(169,133,94,.17)');stroke(path,2.05,'rgba(204,174,132,.46)');
      stroke(path,1.69,'rgba(235,208,165,.70)');stroke(path,.91,'rgba(236,211,173,.42)');
    }
    for(let j=0;j<9000;j++){
      const x=west+rand()*width,z=north+rand()*depth,len=.008+rand()*.088;
      dot(x,z,len,.006+rand()*.017,rand()*.7-.35,j%3===0?'rgba(119,84,56,.16)':'rgba(250,224,184,.4)');
    }
    for(let j=0;j<27;j++){
      const t=j/26, x=-4.35+t*12.29,z=.93+.48*Math.sin(t*7)-3.18*Math.pow(t,2.8);
      const zz=z+(j%2===0?.085:-.085);
      dot(x,zz,.089,.038,-.17-t*.60,'rgba(124,91,66,.32)');
      dot(x-.073,zz+.019,.032,.032,0,'rgba(136,95,66,.30)');
    }
    // The slant follows the same light direction as the 3D faces.
    const shade='rgba(80,66,61,.25)';
    function face(points,color) {
      g.fillStyle=color;g.beginPath();g.moveTo(points[0][0],points[0][1]);
      points.slice(1).forEach(v=>g.lineTo(v[0],v[1]));g.closePath();g.fill();
    }
    face([[.84,-3.49],[2.72,-3.49],[4.1,-2.00],[2.12,-2.00]],shade);
    face([[4.64,-3.49],[6.58,-3.49],[7.90,-1.99],[6.01,-2.01]],shade);
    face([[2.33,-3.48],[4.86,-3.48],[5.97,-2.54],[3.51,-2.54]],'rgba(80,66,61,.17)');
    face([[-13.3,-1.83],[-10.99,-1.83],[-9.77,.94],[-12.11,.94]],'rgba(81,76,64,.24)');
    for(const [x,z,h,l] of [[-14.1,-2.55,4.8,.62],[-6.65,-3.14,3.09,-.44],[11.43,-3.51,4.21,.56],[14.21,.26,4.7,-.41],[-14.8,5.71,4.32,.75]]){
      const cx=x+h*.57+l,cz=z+h*.67;
      const trunk=new Path2D();trunk.moveTo(x,z);trunk.quadraticCurveTo(x+h*.24,z+h*.31,cx,cz);stroke(trunk,.15,shade);
      for(let k=0;k<10;k++){
        const a=k*TAU/10,len=h*(.31+rand()*.14),dx=Math.cos(a)*len,dz=Math.sin(a)*len*.62;
        const spine=new Path2D();spine.moveTo(cx,cz);spine.lineTo(cx+dx,cz+dz);stroke(spine,.022,shade);
        for(let j=1;j<6;j++)for(const sign of [-1,1]){
          const t=j/7,wx=-dz*.11*sign,wz=dx*.078*sign;
          face([[cx+dx*t,cz+dz*t],[cx+dx*(t+.22)+wx,cz+dz*(t+.22)+wz],[cx+dx*(t+.11),cz+dz*(t+.11)]],shade);
        }
      }
    }
    const tex=new T.CanvasTexture(canvas);
    tex.anisotropy=2;
    if(window.BO3D.models.config.srgbOutput)tex.encoding=T.sRGBEncoding;
    const surface=new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshLambertMaterial({map:tex}));
    surface.rotation.x=-Math.PI/2;surface.position.set(west+width/2,.005,north+depth/2);
    return surface;
  }

  function create(scene) {
    const b=new Builder(), rand=rng(7441), shadowP=[], shadowA=[];
    function shadow(x,z,w,d,angle=0,y=.026) {
      const co=Math.cos(angle),si=Math.sin(angle);
      const pt=(a,r)=>[x+r*(Math.cos(a)*w*co-Math.sin(a)*d*si),y,z+r*(Math.cos(a)*w*si+Math.sin(a)*d*co)];
      for(let j=0;j<18;j++){
        const a=j*TAU/18,end=(j+1)*TAU/18;
        for(const [at,r,alpha] of [[a,0,.26],[a,.72,.22],[end,.72,.22],[a,.72,.22],[a,1,0],[end,1,0],[a,.72,.22],[end,1,0],[end,.72,.22]]){
          shadowP.push(...pt(at,r));shadowA.push(alpha);
        }
      }
    }
    scene.background=new T.Color('#d7c5a6');
    const sky=new T.HemisphereLight(0xf6f2e6,0xc2a185,.65);
    const sun=new T.DirectionalLight(0xffecd3,.65);sun.position.set(-8,13,-4);
    scene.add(sky,sun);
    const water=animatedWater();scene.add(water);
    const earth=groundSurface(rng(7002));if(earth)scene.add(earth);

    // Broad, slightly mottled alluvial ground. Land ends at the waterline.
    block(b,0,-.80,12,104,1.52,31,sand);
    const land=grid(64,20,false,(u,v,p)=>p.set((u-.5)*56,.002,-3.5+v*19));
    b.add(land,(x,y,z)=> {
      const grain=.5+.5*Math.sin(x*.91+z*.54)*Math.cos(z*.85-x*.22);
      return K('#d6a476').clone().lerp(K('#edc191'),.27+grain*.45+.11*Math.sin(x*3+z*2));
    });
    for(let i=0;i<76;i++) {
      const x=rand()*32-16,z=rand()*12-3.1;
      if(rand()<.47) {
        const l=.07+rand()*.18; polygon(b,[vector(x,.008,z),vector(x+l,.008,z+.018),vector(x+l*.18,.008,z+.052)],'#c6976e');
      }else ellipse(b,x,z,.05+rand()*.08,.025+rand()*.02,'#eeca9d',.009);
    }
    // Braided landing road, worn stones around the dock and cargo lane.
    for (let row=0;row<5;row++) for(let column=0;column<10;column++) {
      if(rand()>.84)continue;
      const x=-12.3+column*.97+row*.31, z=-3.16+row*.63;
      block(b,x,.001,z,.88+rand()*.11,.036,.48+rand()*.09,stoneColors[Math.floor(rand()*5)],rand()*.055);
    }
    for(let i=0;i<17;i++){
      const x=-15+i*1.27;if(x>5.5)continue;
      block(b,x,-.26,-3.56,1.23,.53,.34,stoneColors[i%5],(rand()-.5)*.035);
      block(b,x,-.55,-3.55,1.25,.29,.30,'#ae835e');
    }

    // Beyond the masonry quay the bank breaks into scalloped shelves of wet clay.
    const raggedEdge=x=>-4.08-.31*Math.sin(x*1.27)-.17*Math.cos(x*2.61);
    for(let j=0;j<24;j++){
      const x=6.3+j*.50, nx=x+.50, z=raggedEdge(x), nz=raggedEdge(nx);
      const quad=(inner,outer,c)=>polygon(b,[vector(x,inner[0],inner[1]),vector(nx,inner[0],inner[2]),
        vector(nx,outer[0],outer[2]),vector(x,outer[0],outer[1])],c);
      quad([.012,-3.48,-3.48],[-.12,z,nz],'#d3ab7e');
      quad([-.12,z,nz],[-.266,z-.19,nz-.19],'#b98e6a');
      if(j%4===1)reeds(b,x+.16,z+.31,.56,rand);
    }
    for(let k=0;k<4;k++){
      block(b,-4.38,-.011-k*.109,-3.68-k*.23,2.44,.13,.32,['#d4aa80','#c39a71','#b58b6a','#a77e64'][k]);
    }
    // Distant inhabited shore: subdued silhouettes leave the quest objects in front readable.
    block(b,0,-.66,-17.8,105,1.26,5.5,'#cbad86');
    for(let i=0;i<22;i++){
      const x=i*2.6-28, z=-17.2-rand()*3.7, w=1.3+rand()*2.5,h=1+rand()*1.45;
      block(b,x,h/2-.05,z,w,h,1.7+rand(),'#cfae86');
      block(b,x,h-.04,z,w+.10,.14,2.1,'#dfbc90');
      if(i%2===0)block(b,x+.18,h*.45,z+.91,.2,.47,.06,'#a08b74');
    }
    for(const [x,z,h] of [[-19,-15.2,4],[-9,-15.4,4.3],[-5.5,-15.7,3.2],[5,-15.8,3.8],[16,-15.7,4.2],[22,-16.2,3.5]])palm(b,x,z,h,.38,rand);
    // Cliffs across the river avoid an abrupt cut when a narrow screen follows the party.
    for(let i=0;i<10;i++){
      const x=i*7-31;
      sphere(b,x,-.05,-21-rand()*3,5+rand()*3,1.7+rand()*1.3,3.9,'#c7ab8a');
    }

    // Pier pushed into the current. Each cross plank has visible fastenings.
    for(let j=0;j<10;j++){
      const z=-2.95-.28*j, w=2.58+rand()*.11;
      block(b,-8,.018,z,w,.15,.253,['#b48052','#ba8759','#cb9865'][j%3],(rand()-.5)*.012);
      for(const x of [-9.06,-6.96])cylinder(b,x,.10,z,.027,.025,.015,'#635445',7);
    }
    for(const z of [-3.35,-5.3])for(const x of [-9.36,-6.63]){
      cylinder(b,x,-.09,z,.105,.13,.92,'#805d45',9);
      for(let i=0;i<3;i++)cylinder(b,x,.188+i*.047,z,.117,.117,.026,'#ceab78');
    }
    for(let j=0;j<4;j++){
      const a=vector(-9.35,.28,-3.36-j*.49),e=vector(-9.35,.28,-3.36-(j+1)*.49);
      a.y-=.14*Math.sin(j/4*Math.PI);e.y-=.14*Math.sin((j+1)/4*Math.PI);
      rod(b,a,e,.031,'#ceb080');
    }
    basket(b,-9.9,-2.7,.88);jar(b,-9.3,-2.5,.82);
    const vessel=boat();vessel.position.set(-7.2,-.16,-6.85);vessel.rotation.y=-.13;scene.add(vessel);
    const skiff=boat();skiff.scale.setScalar(.63);skiff.position.set(9.1,-.20,-10.5);skiff.rotation.y=2.99;scene.add(skiff);

    awning(b,-12.15,-.86,2.34,2.05,2.10);
    shadow(-11.8,-.02,1.74,.98,-.11);
    for(const [x,z,s] of [[-12.5,-.88,.87],[-12,-.27,.65],[-11.7,-1.20,1.03]]){basket(b,x,z,s);shadow(x+.1,z+.05,s*.58,s*.42);}
    // Boatman and his dry jars; a narrow visual gap allows the player to stand alongside.
    person(b,-4.53,1.50,'boatman',1.02,-.44);shadow(-4.42,1.62,.39,.27);
    jar(b,-4.21,2.21,1.08);shadow(-4.1,2.28,.51,.39);
    jar(b,-4.89,2.04,.69);shadow(-4.82,2.09,.36,.25);
    // High clay vessels read as cover beside a light strip of walkable ground.
    for(const [x,z,s] of [[-1.6,.52,1.44],[-.97,.33,1.69],[-.38,.56,1.30],[-1.38,.91,.90]]){
      shadow(x+.13,z+.14,s*.46,s*.35);jar(b,x,z,s);
    }
    basket(b,-1.17,2.65,.95,true);shadow(-1.02,2.76,.52,.36);
    for(let j=0;j<3;j++) rod(b,vector(-1.45+j*.13,.10,2.6),vector(-.86+j*.13,.10,2.35),.044,'#d9b276');

    // Terrace and gateway overlook the same street as the jars.
    block(b,3.72,-.33,-4.26,6.55,.74,3.15,'#c39872');
    for(let k=0;k<9;k++)block(b,.79+k*.73,.04,-3.05,.71,.22,.54,stoneColors[k%5]);
    pylon(b,1.80,-4.06,1.68,2.72);pylon(b,5.61,-4.06,1.68,2.72);
    block(b,3.70,2.33,-4.09,2.68,.37,.92,'#dbad7d');
    block(b,3.70,2.55,-4.09,2.71,.12,1.01,pale);
    block(b,3.70,2.34,-3.61,2.46,.085,.05,lapis);
    // Repeating lotus-bud frieze and recessed panel mouldings anchor the sighting to Egypt.
    for(let i=0;i<11;i++){
      const x=2.48+i*.237;
      polygon(b,[vector(x,2.28,-3.596),vector(x+.088,2.35,-3.596),vector(x+.176,2.28,-3.596)],i%2===0?'#cc9b5b':'#9a7256');
    }
    for(const x of [1.8,5.61]){
      for(let j=0;j<5;j++){
        const cx=x-.64+j*.318;
        block(b,cx,2.51,-3.405,.15,.11,.017,j%2===0?'#388581':'#b87d4b');
      }
      const faceZ=-3.345;
      for(const dx of [-.57,.56]){
        block(b,x+dx,1.16,faceZ,.068,1.34,.04,'#c1956c');
        block(b,x+dx,1.19,faceZ+.025,.026,1.22,.04,'#e1b786');
      }
    }
    // Open doorway with a view to the water and woven banners on either side.
    for(const x of [2.79,4.62]){
      rod(b,vector(x,.1,-3.74),vector(x,2.87,-3.74),.039,'#765840');
      const dir=x<3?1:-1;
      polygon(b,[vector(x,2.72,-3.72),vector(x+dir*.44,2.62,-3.70),vector(x+dir*.40,1.76,-3.57),vector(x+dir*.20,1.88,-3.61),vector(x,1.75,-3.72)],'#307d80');
    }
    shadow(2.10,-3.22,1.05,.47);shadow(5.83,-3.22,1.05,.47);
    // The doorway is on the quay behind the pylons, at the end of the king's path.
    block(b,3.72,-.27,-5.54,4.34,.62,2.72,'#c39872');
    block(b,3.70,1.04,-6.19,3.96,2.08,.89,'#caa179');
    block(b,3.70,2.09,-6.18,4.04,.17,1.05,'#e0b27d');
    block(b,3.74,.88,-5.727,.87,1.76,.043,'#5d554b');
    block(b,3.74,1.81,-5.68,1.12,.13,.11,'#e6c599');
    for(const x of [3.24,4.24])block(b,x,.86,-5.68,.12,1.75,.11,'#e2bc8c');
    for(const x of [2.55,4.87]){
      cylinder(b,x,.95,-5.33,.119,.154,1.95,'#e1b581',12);
      cylinder(b,x,1.82,-5.33,.205,.152,.21,'#caa474',12);
      cylinder(b,x,1.90,-5.33,.202,.204,.054,teal,12);
    }
    const king=person(null,3.70,-2.94,'pharaoh',1.05,-.32);
    const memory=new T.Mesh(king.geometry,new T.MeshLambertMaterial({
      vertexColors:true,transparent:true,opacity:.88,depthWrite:true,color:0xc3ece6
    }));
    memory.scale.copy(king.scale);memory.visible=false;scene.add(king,memory);
    person(b,2.42,-2.94,'elder',.95,.55); person(b,4.91,-3.19,'courtier',.89,-.52);
    // Damp, dug shoreline: soil clods, a hole with a visibly recessed dark centre and cut marks.
    for(const [x,z,r] of [[7.72,-2.49,.65],[8.76,-2.88,.49],[7.25,-3.13,.33]]){
      ellipse(b,x,z,r,r*.69,'#9f6a4e',.025);
      ellipse(b,x-.032,z-.033,r*.75,r*.48,'#634c40',.031);
      for(let j=0;j<11;j++){
        const a=j*TAU/11, size=(.09+.07*rand())*r;
        sphere(b,x+Math.cos(a)*r*.96,.036,z+Math.sin(a)*r*.70,size*1.5,size*.65,size,['#b18960','#bb8e62','#ca9d70'][j%3]);
      }
    }
    const digger=kneelingWorker(8.53,-1.96,-2.32,1.12,0);
    const helper=kneelingWorker(7.04,-2.48,1.42,1.03,2.1);
    scene.add(digger,helper);
    basket(b,9.06,-2.32,.73);shadow(9.08,-2.29,.4,.25);
    for(const [x,z] of [[9.79,.84],[10.40,1.24],[10.86,1.04],[9.28,-3.34],[11.4,-3.14],[-11.0,-3.36],[-5.62,-3.43]])reeds(b,x,z,1,rand);
    for(const [x,z,h,l] of [[-14.1,-2.55,4.8,.62],[-6.65,-3.14,3.09,-.44],[11.43,-3.51,4.21,.56],[14.21,.26,4.7,-.41],[-14.8,5.71,4.32,.75]]) {
      palm(b,x,z,h,l,rand);shadow(x+.38,z+.15,.85,.37,-.25);
    }
    // Deliberately low foreground: keep the players visible when they head for the bank.
    for(let j=0;j<5;j++){
      const x=[-12.7,-7.1,-5.6,6.85,12.4][j], z=[6.60,5.81,6.71,6.42,5.90][j];
      if(j%3===0){basket(b,x,z,.86);basket(b,x+.62,z+.25,.57);}
      else if(j%3===1){reeds(b,x,z,.69,rand);}
      else{jar(b,x,z,.65,false);jar(b,x+.49,z+.20,.52,false);}
    }
    // At the corners the low roof, rope drying frame and stacks of baskets frame the walk.
    for(const [x,z,w] of [[-12.42,6.43,2.12],[12.83,6.56,2.31]]){
      block(b,x,.45,z,w,.89,1.26,'#ba9168');block(b,x,.91,z,w+.11,.14,1.38,'#d8af80');
      for(const dx of [-.34,0,.34])block(b,x+dx,.57,z-.64,.10,.30,.025,'#825f46');
      jar(b,x-.23,z,.51,false,.98);jar(b,x+.42,z,.61,false,.98);
    }
    const world=b.mesh(worldMat);world.name='Nile · landing and witnesses';scene.add(world);
    const shadowG=new T.BufferGeometry();
    shadowG.setAttribute('position',new T.Float32BufferAttribute(shadowP,3));
    shadowG.setAttribute('shade',new T.Float32BufferAttribute(shadowA,1));
    const contacts=new T.Mesh(shadowG,new T.ShaderMaterial({
      transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:'attribute float shade; varying float alpha; void main(){alpha=shade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying float alpha;void main(){gl_FragColor=vec4(.26,.17,.16,alpha);}'
    }));
    contacts.renderOrder=1;scene.add(contacts);
    let firstTick=null, elapsed=0, memoryStart=null;
    function departing(figure,seconds) {
      const walk=Math.max(0,Math.min(1,(seconds-1)/3.15));
      const turn=Math.max(0,Math.min(1,seconds/.92));
      figure.rotation.y=-.32-2.82*turn;
      figure.position.set(3.70+.04*Math.sin(Math.PI*walk),.049*Math.abs(Math.sin(walk*Math.PI*7)),-2.94-2.77*walk);
      figure.visible=walk<1;
    }
    return {
      // A reconstruction of the observed walk. The historical figure keeps its own clock.
      replayPalace(){
        if(elapsed<8.15)return;
        memoryStart=elapsed;
        departing(memory,0);
      },
      update(t){
        if(firstTick===null)firstTick=t;
        elapsed=t-firstTick;
        water.material.uniforms.clock.value=t;
        vessel.position.y=-.15+Math.sin(t*1.04)*.029;vessel.rotation.z=Math.sin(t*.68)*.012;
        skiff.position.y=-.20+Math.sin(t*.82+1)*.022;skiff.rotation.z=Math.sin(t*.69+1.4)*.015;
        departing(king,elapsed-4);
        if(memoryStart!==null)departing(memory,elapsed-memoryStart);
        // Both workers remain at the bank and continue searching for water at their own pace.
        digger.userData.work(t);helper.userData.work(t);
      }
    };
  }
  function guard() {
    const model=new T.Group(), rig=new T.Group(), b=new Builder();
    model.add(rig);
    // Linen kilt, broad collar and striped headcloth form an unmistakable silhouette.
    cylinder(b,0,.73,0,.19,.32,.42,linen,14);
    cylinder(b,0,.94,0,.206,.222,.09,'#9c6a42',12);
    b.add(loft([[.94,.19,.14],[1.12,.239,.145],[1.31,.267,.14],[1.38,.151,.12]],12),skin);
    cylinder(b,0,1.345,0,.139,.241,.082,lapis,16);
    cylinder(b,0,1.303,0,.236,.247,.025,gold,16);
    sphere(b,0,1.59,.013,.16,.212,.156,skin);
    sphere(b,0,1.72,-.018,.179,.115,.168,lapis);
    cylinder(b,0,1.691,-.016,.178,.182,.035,gold,16);
    for(const sign of [-1,1]){
      sphere(b,sign*.15,1.56,-.062,.059,.165,.113,lapis);
      for(let j=0;j<3;j++)block(b,sign*.161,1.49+.075*j,.004,.082,.027,.083,'#c8a369');
      sphere(b,sign*.061,1.605,.146,.022,.012,.009,'#3c3833');
    }
    polygon(b,[vector(-.08,.91,.205),vector(.08,.91,.205),vector(.15,.55,.271),vector(-.14,.55,.271)],lapis);
    rig.add(b.mesh(worldMat));
    const arms=[],legs=[];
    for(const s of [-1,1]){
      const a=new T.Group(), limb=new Builder();a.position.set(s*.23,1.29,0);
      rod(limb,vector(0,0,0),vector(s*.047,-.225,.006),.077,skin,.058);
      rod(limb,vector(s*.047,-.225,.006),vector(s*.035,-.430,.075),.058,skin,.043);
      sphere(limb,s*.037,-.436,.078,.054,.069,.06,skin);
      cylinder(limb,s*.041,-.326,.045,.056,.055,.055,gold,8);
      a.add(limb.mesh(worldMat));rig.add(a);arms.push(a);
      const leg=new T.Group(), lb=new Builder();leg.position.set(s*.108,.56,0);
      rod(lb,vector(0,0,0),vector(0,-.49,.007),.077,skin,.048);
      sphere(lb,0,-.50,.046,.081,.047,.125,'#93613f');
      leg.add(lb.mesh(worldMat));rig.add(leg);legs.push(leg);
    }
    model.userData.update=(t,moving)=>{
      const step=moving?Math.sin(t*6):0;
      rig.position.y=Math.abs(step)*.027;
      for(let k=0;k<2;k++){
        const side=k?1:-1;legs[k].rotation.x=side*step*.47;arms[k].rotation.x=-side*step*.39;
      }
    };
    return model;
  }

  const soleGeo=new T.PlaneGeometry(1.04,.83);
  const soleMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 footprint; void main(){footprint=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 footprint; void main(){float a=1.-smoothstep(.06,.50,length(footprint-.5));gl_FragColor=vec4(.28,.19,.14,a*.43);}'
  });
  function footShadow() {
    const m=new T.Mesh(soleGeo,soleMat);m.rotation.x=-Math.PI/2;m.position.set(.03,.039,.024);m.renderOrder=1;return m;
  }
  function character(kind) {
    if(kind==='guard'){
      const model=guard();model.add(footShadow());return model;
    }
    const name={hero:'hyu',curious:'choeon',scribe:'onwoo'}[kind] || 'hyu';
    const actor=window.BO3D.models.kid(name), group=new T.Group();
    group.add(actor.group,footShadow());
    let prev;
    group.userData.update=(t,moving,crouched)=>{
      const dt=prev===undefined?0:Math.min(.08,Math.max(0,t-prev));prev=t;
      actor.update(dt,moving?(crouched?1.3:2.65):0);
      // The outer group belongs to locomotion; pose only the child rig.
      actor.group.scale.y+=( (crouched?.68:1)-actor.group.scale.y)*Math.min(1,dt*18);
      actor.group.rotation.x+=((crouched?.17:0)-actor.group.rotation.x)*Math.min(1,dt*18);
    };
    return group;
  }
  window.NileHarborArt={create,character};
})();
