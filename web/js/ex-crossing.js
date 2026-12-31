/* 길 위의 병거와 바닷속 생물. 게임 4·5의 장식, 연속 성공, 호위 규칙. */
(function(){
 'use strict';
 window.BOExpPassage=function({T,scene,camera,root,run,s,api,add,mesh,shadow,frame,hero,heroId,reduce,bend,prototypes,walls,scroll,lightTime,markText,spray,edge,boost,sun,bounce,ambient}){
  const {PI,sin,cos,max,min,abs,hypot,exp}=Math,clamp=(v,a,b)=>max(a,min(b,v)),tau=2*PI;
  const box=0,stone=1,tube=2,cone=3,orb=4,hoop=5;
  const gold=0xffbf42, pale=0xffe793, blue=0x166076,red=0xbd3021, umber=0x562719,black=0x28161e;
  const root3=add(scene),owned=[],teams=[],seaLife=[];
  const own=a=>(owned.push(a),a);
  const clock={value:0},joy={value:0};
  const band=document.createElement('div');
  band.style.cssText='position:absolute;top:11.5%;left:50%;transform:translateX(-50%);background:#052740d6;border:1px solid #fff2a455;border-radius:20px;font:700 clamp(13px,1.9vmin,17px) / 1.2 system-ui;padding:5px 13px;pointer-events:none;white-space:nowrap;color:#ffe892;box-shadow:0 3px 14px #18243e42';
  root.append(band);
  const fx=document.createElement('div');
  fx.style.cssText='position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 50%,transparent 44%,#ffe06450 87%,#ff9f3390)';
  root.append(fx);
  const cape=own(new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,shininess:9,specular:0x43201a}));
  const ribbons=[];
  function ribbon(parent,origin,length,width,color,tilt){
   const g=new T.BufferGeometry(),pts=[],cols=[],idx=[];
   for(let i=0;i<=16;i++)for(let j=0;j<5;j++){
    pts.push(0,0,0);
    const c=new T.Color(i===14||j===0||j===4?gold:color);cols.push(c.r,c.g,c.b);
    if(i<16&&j<4){const k=i*5+j;idx.push(k,k+1,k+5,k+5,k+1,k+6)}
   }
   g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
   const m=new T.Mesh(g,cape);m.position.set(...origin);parent.add(m);m.frustumCulled=false;
   ribbons.push((t,speed,lean)=>{
    const a=g.attributes.position;
    for(let i=0;i<=16;i++){
     const u=i/16,w=t*9-6*u+tilt*1.5;
     for(let j=0;j<5;j++){
      const v=j/4-.5,frac=1-Math.pow(u,4)*.38;
      a.setXYZ(i*5+j,u*(tilt+sin(w*.65)*.24-clamp(lean*.027,-.54,.54))+width*frac*v,.23*sin(u*PI)-u*.25+.11*sin(w*1.27+v)*u+v*width*cos(w*.43)*.56+u*clamp(speed*.018-.18,-.11,.24),u*length+.05*sin(w*.82)*v);
     }
    }
    a.needsUpdate=true;g.computeVertexNormals();
   });
  }
  ribbon(frame,[-.34,1.84,.21],1.58,.28,heroId===0?0xd72722:heroId===1?0xf49e21:0x148ca9,-.53);
  ribbon(frame,[-.32,1.82,.23],1.18,.19,heroId===0?0xf4a523:0xd94025,-.29);
  function wheel(g,x,y,z,r){
   const pivot=add(g,x,y,z);pivot.scale.setScalar(r);
   mesh(pivot,p=>{
    for(const [d,c] of [[2.08,0x502323],[1.91,0xb04c23],[1.74,0xffce55]])p(hoop,c,0,0,0,d,d,2.8);
    for(let i=0;i<6;i++){
     p(box,i%2?0xde7e29:0xfabe56,0,0,0,1.77,.087,.11,0,0,i*PI/6);
     for(const a of [1,-1])p(orb,pale,a*cos(i*PI/6)*.88,a*sin(i*PI/6)*.88,.14,.098,.098,.098);
    }
    p(tube,red,0,0,0,.49,.39,.49,PI/2);p(tube,gold,0,0,0,.36,.49,.36,PI/2);
    p(orb,blue,0,0,.25,.23,.23,.1);
   });
   return pivot;
  }
  // A horse is articulated at the hip, knee, shoulder, neck and tail, and shares a single chariot axle.
  function team(side){
   const base=add(root3),cart=add(base),body=add(base,0,1.28,-2.24),neck=add(body,0,.11,-.69),tail=add(body,0,.04,.86);
   const skin=side===1?0xb75423:0x63372d,cloth=side===1?blue:red;
   mesh(body,p=>{
    p(orb,skin,0,.01,0,.88,.96,2.32);
    for(const z of [-.68,.68])p(orb,skin,0,-.02,z,.98,1.04,1.1);
    p(orb,cloth,0,.16,.07,1.08,.85,1.46);
    for(const a of [-1,1]){
     p(box,cloth,a*.447,-.05,0,.095,.66,1.24);
     for(const z of [-.51,.51])p(box,gold,a*.516,0,z,.07,.75,.09);
     p(box,gold,a*.51,-.25,0,.07,.071,1.1);
     p(box,pale,a*.519,.046,0,.057,.31,.31,.785);p(orb,red,a*.55,.046,0,.08,.16,.16);
    }
   });
   mesh(neck,p=>{
    p(orb,skin,0,.52,-.32,.66,1.48,.81,-.51);
    p(orb,skin,0,1.09,-.74,.68,.74,.87);
    p(orb,skin,0,.91,-1.04,.56,.6,.88,-.46);
    p(orb,0x3d2522,0,.75,-1.35,.51,.38,.42);
    for(let i=0;i<8;i++)p(orb,black,0,1.36-i*.135,-.46+i*.089,.22,.31,.43,-.51);
    for(const a of [-1,1]){
     p(cone,skin,a*.21,1.51,-.67,.19,.43,.24,-.2,0,-a*.28);
     p(orb,black,a*.306,1.12,-.858,.083,.119,.12);
     p(orb,0xffffed,a*.347,1.15,-.879,.034,.034,.034);
     p(orb,gold,a*.35,1.14,-.6,.097,.26,.24);
    }
    p(orb,cloth,0,1.18,-.718,.739,.228,.907);
    p(orb,gold,0,.83,-1.21,.6,.127,.32,-.51);
    p(orb,cloth,0,.31,-.12,.86,.283,1.08,-.55);
    p(orb,gold,0,.39,-.16,.89,.114,1.09,-.55);
   });
   mesh(tail,p=>{for(let j=0;j<5;j++)p(orb,black,(j-2)*.065,-.22,.41,.145,.23,1.27-j*.04,.38)});
   const legs=[];
   for(let i=0;i<4;i++){
    const side=i%2?1:-1;
    const upper=add(body,.272*side,-.05,i>1?.695:-.695),lower=add(upper,0,-.6,0);
    mesh(upper,p=>p(orb,skin,0,-.245,0,.369,.83,.397));
    mesh(lower,p=>{
     p(tube,skin,0,-.24,0,.173,.56,.172);p(orb,skin,0,0,0,.204,.239,.211);
     p(tube,pale,0,-.393,0,.212,.136,.212);p(orb,black,0,-.54,-.047,.231,.188,.34);
    });
    legs.push({upper,lower});
   }
   const wheels=[];
   mesh(cart,p=>{
    p(box,0x672b17,0,.779,0,1.59,.23,1.541);
    for(let i=-5;i<=5;i++)p(box,i%2?0x9f3613:0xb8461d,i*.138,1.15,.664,.136,.722,.141);
    for(const a of [-1,1]){
     p(box,cloth,a*.717,1.17,0,.145,.77,1.434);
     p(box,gold,a*.717,1.543,0,.158,.083,1.458);
     p(tube,0x7f4223,a*.588,1.137,-1.71,.079,3.2,.083,1.59);
     p(box,pale,a*.51,1.72,-2.22,.03,.03,3.31,.085);
     p(box,gold,0,1.15+a*.328,.745,1.56,.102,.095);
     for(let j=0;j<5;j++)p(box,j%2?blue:gold,a*(.17+j*.11),1.19-(j*.06),.759,.07,.29,.069,0,0,a*.74);
    }
    p(orb,pale,0,1.184,.794,.369,.369,.094);
    p(orb,0xf88612,0,1.184,.839,.267,.267,.081);
    p(tube,cloth,0,1.77,-.095,.63,1.07,.52);
    for(let i=0;i<5;i++)p(tube,i%2?gold:cloth,0,1.96+i*.072,-.095,.68+i*.039,.076,.6+i*.024);
    p(orb,0x955233,0,2.48,-.13,.553,.647,.565);
    p(orb,blue,0,2.677,-.09,.721,.51,.702);
    for(let k=-3;k<4;k++)p(box,k%2?gold:cloth,k*.096,2.386,.152,.099,.58,.119,.23,0,k*.041);
    p(tube,gold,0,2.65,-.09,.749,.081,.75);
    for(let i=0;i<7;i++)p(orb,red,0,3.16-i*.043,-.16+i*.093,.138,.488,.156,.69+i*.073);
    for(const a of [-1,1]){
     p(orb,0xbb7139,a*.389,2,-.251,.176,.213,.65,-.57);
     p(orb,gold,a*.391,1.857,-.494,.206,.19,.145);
    }
   });
   ribbon(cart,[.22,2.219,.174],1.14,.24,red,.46);
   for(const a of [-1,1]){
    const w=wheel(cart,a*.865,.74,0,.72);w.rotation.y=a*PI/2;wheels.push(w);
   }
   shadow(base,0,-.82,1.89,5.46);
   teams.push({base,side,update(t,spd){
    const u=t*12.9+side*2.1;
    cart.position.y=abs(sin(u*1.18))*.063;
    body.position.y=1.28+.092*sin(u);body.rotation.x=.072*cos(u);
    tail.rotation.x=.14+.3*sin(u*.91);tail.rotation.y=.18*cos(u*.55);
    neck.rotation.x=.107*cos(u+.492);
    for(let j=0;j<4;j++){const a=u+j%2*.89+(j>=2?PI:0);legs[j].upper.rotation.x=.68*sin(a);legs[j].lower.rotation.x=(j<2?1:-1)*max(0,.88*cos(a))}
    for(const w of wheels)w.rotation.z=spd*(-w.rotation.y*.9);
   }});
  }
  if(run){
   team(1);team(-1);
   const g=prototypes.wheel=new T.Group();
   wheel(g,0,1.02,0,1.06);shadow(g,0,0,2.2,.79);
   const fence=prototypes.fence=new T.Group();
   mesh(fence,p=>{
    for(const a of [-1,1]){
     p(tube,umber,4.16*a,.65,0,.249,1.56,.241);
     p(orb,gold,4.16*a,1.45,0,.42,.41,.4);
    }
    for(let j=0;j<3;j++)p(tube,j===2?gold:0x823a26,0,.23+j*.258,0,.274,8.72,.271,0,0,PI/2);
    for(let k=-9;k<=9;k++){
     p(box,k%2?red:0xffd15c,k*.436,.471,.079,.248,.753,.237,0,0,-.39);
    }
    for(let j=-1;j<2;j++)for(const a of [-1,1])p(box,0xc9fff1,j*2.86+a*.24,1.236,.21,.716,.167,.22,0,0,-a*.681);
   });
   shadow(fence,0,0,8.64,.99);
  }
  if(!run){
   // Project the moving crest in world coordinates. Foam, caustics and suspended particles 
   // use the same downstream coordinate as the fish so the wall doesn't slide with the camera.
   const foam=own(new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{time:clock,trail:scroll,joy},
    vertexShader:`
     varying vec3 vP; varying float vL;
     void main(){
      vL=uv.y/13.;
      vP=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader:`
     uniform float time,trail,joy;
     varying vec3 vP;varying float vL;
     float rand(vec2 p){vec3 a=fract(p.xyx*vec3(.184,.173,.191));a+=dot(a,a.zyx+35.65);return fract((a.x+a.y)*a.z);}
     float field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);}
     void main(){
      float t=time;
      vec2 p=vec2(trail-vP.z,vP.y);
      float h=vL;
      float a=field(p*vec2(.57,.22)+vec2(.23*t,-.83*t));
      vec2 q=p+vec2(.27*sin(p.y*2.3+t),-.58*t)+.81*a;
      float b=field(q*vec2(1.7,1.22));
      float c=field(q*4.1+b*1.4);
      float g=field(q*9.2+c);
      float volume=.52+.49*sin(2.3*p.x+2.2*a+p.y*.39)+.55*b;
      float white=smoothstep(.786,1.,h+.137*b+.103*c-.064)+smoothstep(.72,1.,1.-h+.145*a-.217*b);
      float vein=abs(.493+b*.052-field(vec2(q.x*1.65+sin(p.y+t),q.y*.87+b*.37)));
      float lines=(1.-smoothstep(.0,.09,vein))*smoothstep(.22,.91,c);
      vec3 col=mix(vec3(.008,.054,.174),vec3(.015,.357,.475),clamp(.05+.52*volume+.27*h,0.,1.));
      col=mix(col,vec3(.035,.756,.792),clamp(1.8*pow(h,3.)+.25*lines+.22*c+.35*joy,0.,1.));
      float rays=pow(field(vec2(p.x*.94+p.y*.263+t*.36,p.y*.087)),3.);
      col+=vec3(.13,.43,.49)*rays*(.28+h);
      col+=vec3(.18,.52,.52)*(.24*lines+.14*volume+.21*b+.043*g);
      col=mix(col,vec3(.68,.968,.966),clamp(white*(c*.44+g*.38+.45),0.,1.));
      col+=vec3(.65,.84,.98)*smoothstep(.79,.92,g+.09*b)*(.31+white);
      col=mix(col,vec3(.41,.772,.88),smoothstep(24.,94.,-vP.z));
      gl_FragColor=vec4(col,1.);
     }`
   }));
   for(const wall of walls){
    const uv=[];
    for(let i=0;i<wall.geom.attributes.position.count;i++)uv.push(0,i%17);
    wall.geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const m=scene.children.find(a=>a.geometry===wall.geom);
    if(m)m.material=foam;
   }
   const group=prototypes.friend=new T.Group();
   mesh(group,p=>{
    for(const a of [-1,1]){
     const x=a*.37,k=a<0?.82:1.05,c=a===1?0xbc4226:0x126b88;
     p(tube,c,x,.795*k,0,.7,1.256*k,.607);p(orb,c,x,1.294*k,0,.807,.543*k,.63);
     p(tube,gold,x,.782*k,0,.73,.079*k,.627);
     p(tube,pale,x,.22*k,0,.749,.096*k,.652);
     p(orb,0x863b1c,x,1.69*k,-.074,.765,.767*k,.69);
     p(orb,0xeb9b5d,x,1.65*k,.07,.676,.639*k,.645);
     p(orb,0xffe2b8,x,1.87*k,-.011,.786,.462*k,.74);
     p(tube,a===1?blue:red,x,1.839*k,0,.785,.088*k,.785);
     for(const d of [-1,1]){
      p(orb,black,x+d*.127,1.667*k,.369,.066,.091,.043);
      p(orb,0xfff6c6,x+d*.138,1.68*k,.388,.022,.024,.021);
      p(orb,umber,x+d*.185,.095,.01,.234,.184,.346);
     }
     p(orb,0x933818,x,1.524*k,.359,.132,.043,.035);
     p(orb,c,x+a*.411,1.35*k,.02,.221,.473,.272,0,0,-a*.59);
     p(orb,0xf2b16c,x+a*.529,1.585*k,.029,.16,.253,.185,0,0,-a*.359);
    }
    p(hoop,pale,0,2.62,0,.933,.933,.873);p(box,gold,0,2.62,0,.417,.417,.083,0,0,.785);
   });shadow(group,0,0,1.79,1.07);
   const arch=prototypes.gate;
   mesh(arch,p=>{
    for(const a of [-1,1]){
     for(let i=0;i<5;i++)p(tube,i%2?pale:0x0c8a85,1.29*a,.16+i*.69,0,.391,.143,.39);
     p(orb,0x94fff4,1.29*a,3.328,0,.498,.481,.481);
     p(box,pale,1.108*a,2.97,0,.169,.751,.33,0,0,a*-.78);
    }
    p(hoop,0x48ffea,0,3.65,.05,1.3,1.3,1.3);
    p(hoop,gold,0,3.65,.05,1.057,1.057,1.16);
    for(let j=0;j<5;j++)p(cone,0xffffbd,.25*sin(j*tau/5),3.65+.25*cos(j*tau/5),.19,.35,.473,.189,0,0,-j*tau/5);
   },true);
   for(let k=0;k<8;k++){
    const fish=add(root3),whale=k%4===0;
    mesh(fish,p=>{
     const count=whale?1:7;
     for(let i=0;i<count;i++){
      const x=0,y=sin(i*3.76)*.89,z=i*.971;
      const c=whale?0x133e62:i%3===2?0xf9c34e:0x285f86;
      p(orb,c,x,y,z,.312,.42,1.22);
      p(orb,whale?0x5caabd:0xc5ffdb,x,y-.081,z+.023,.289,.284,1.097);
      p(cone,c,x,y+.24,z+.09,.126,.219,.328,.29);
      for(const d of [-1,1]){
       p(orb,c,x,y+.119*d,z+.647,.094,.16,.461,d*-.54);
       p(orb,c,x+d*.139,y-.079,z-.037,.352,.079,.23,0,-d*.65,d*-.39);
       p(orb,0xbff6fc,x+d*.104,y+.04,z-.435,.059,.064,.064);
      }
     }
    });
    fish.traverse(m=>{m.castShadow=false});const side=k%2?1:-1;
    fish.scale.set(whale?1.2:.657,whale?2.81:.59,whale?3.2:.61);
    seaLife.push({fish,side,whale,k});
   }
   const dots=new T.BufferGeometry(),points=new Float32Array(3*540);
   const bubbleMat=own(new T.PointsMaterial({color:0xd4ffff,transparent:true,opacity:.8,depthWrite:false,size:.082,blending:T.AdditiveBlending}));
   dots.setAttribute('position',new T.BufferAttribute(points,3));
   const school=new T.Points(dots,bubbleMat);school.frustumCulled=false;root3.add(school);
   seaLife.push({bubbles(t,here){
    for(let i=0;i<540;i++){
     const x=(i%2?1:-1),z=((i*.719+s.d*.089-t*.021)%1)*48-6,y=(i*2.345+t*.94)%7.8;
     points[i*3]=bend(s.d+z)-here+x*(4.94+.398*sin(i+3*y)+.295*cos(z));
     points[i*3+1]=y;points[i*3+2]=-z;
    }
    dots.attributes.position.needsUpdate=true;
   }});
   bounce.color.setHex(0x97edff);ambient.intensity=.689;sun.intensity=.736;
  }
  // Success makes a physical arc sweep down the track, independent of the HUD.
  const orbit=add(root3),shimmer=own(new T.MeshBasicMaterial({color:run?0xffda43:0x77ffed,transparent:true,opacity:.89,depthWrite:false,blending:T.AdditiveBlending}));
  for(let i=0;i<2;i++){
   const ring=new T.Mesh(new T.TorusGeometry(1,.039,6,52),shimmer);orbit.add(ring);ring.rotation.x=PI/2;ring.position.y=.13+i*.21;
  }
  let flashed=0,wait=0;
  s.perfect=s.perfect||0;s.chains=s.chains||0;s.gates=s.gates||0;s.safe=s.safe||0;
  function burst(){flashed=.69;spray(33,true);api.fx('win')}
  function reward(type,row,jump){
   if(run){
    if(type==='jump'&&jump>1.81){s.perfect++;api.add(9);markText('정확한 점프!  +9');flashed=.47}
    if(s.combo>0&&s.combo%3===0){
     s.power=2.85;s.chains++;s.gap=min(80,s.gap+8);api.add(24);burst();markText('3연속!  바람 질주  +24');
    }
   }else{
    if(type==='gate'){
     s.gates++;flashed=.46;
     if(s.power>0){s.perfect++;s.safe=1;api.add(45);burst();markText('빛의 문!  보호막  +45')}
    }
    if(type==='friend'&&s.family===3&&s.cool<=0)markText('문 앞에서 모여라!');
   }
  }
  function shield(){
   if(run?s.power<=0:!s.safe)return false;
   if(!run)s.safe=0;
   s.combo++;s.gap+=run?5:0;api.add(8);spray(18,true);
   markText(run?'바람으로 돌파!  +8':'보호막으로 통과!  +8');
   return true;
  }
  function item(g,type,t,ahead){
   if(type==='wheel'){
    g.children[0].rotation.z=-t*4.65;g.rotation.y=.38*sin(t*1.8);
    g.position.y=.057*abs(sin(t*12));
   }
   if(type==='gate')g.scale.y=1+.039*sin(t*4.1);
   if(type==='friend')g.position.y=.073*abs(sin(t*5+ahead*.3));
   if(type==='star')g.scale.setScalar(1.18+.082*cos(t*4));
  }
  function animate(t,dt,aspect,lean,jump,speed,here){
   const u=reduce?0:t;clock.value=u;flashed=max(0,flashed-dt);
   const rush=run&&s.power>0,charged=run?rush:s.safe||s.power>0;
   joy.value=charged?.7:flashed;
   for(const r of ribbons)r(u,speed,lean);
   for(const z of teams){
    const side=z.side,a=clamp((55-s.gap)/58,0,1);
    z.base.scale.setScalar(.89);
    const avoid=clamp((s.x*side-1.3)/1.56,0,1);
    z.base.position.set(side*(3.38+.92*avoid+sin(u*1.54+side)*.135),0,1.43+(1-a)*2+side*.43+sin(u*1.27)*.45);
    z.base.rotation.y=.047*sin(u*2.28);
    z.update(u,s.d);
   }
   for(const f of seaLife){
    if(f.bubbles){f.bubbles(u,here);continue}
    const {fish,k,whale,side}=f;
    const z=((k*13.89+43-s.d-2.25*u)%56+56)%56-8;
    const a=k*1.81+u;
    const x=side*(5.48+.33*sin(a*.59));
    const y=whale?5.46+sin(a*.715):2.54+1.51*sin(a*.75);
    fish.position.set(x+bend(s.d+z)-here,y,-z);
    fish.rotation.set(.17*sin(a*1.43),PI-.143*sin(a*2.88),.16*sin(a*.99));
   }
   orbit.position.set(s.x,0,0);orbit.visible=!!charged||flashed>0;
   orbit.scale.setScalar(1.29+.115*sin(u*8)+flashed*2);
   shimmer.opacity=.55+flashed*.41;
   // Keep the brief instruction and reward separate on short displays.
   band.style.top=aspect>1.68?'1.9%':'11.5%';
   band.style.visibility=aspect>1.15&&aspect<=1.68?'hidden':'visible';
   wait-=dt;
   if(wait<=0){
    wait=.11;
    const imminent=s.rows.find(r=>!r.passed);
    const gate=imminent?.items[0][1]==='gate',range=imminent?.d-s.d;
    const msg=run?(rush?'바람 질주  '+s.power.toFixed(1)+'초':imminent?.items[0][1]==='fence'&&range<14?'지금 점프!':'질주까지  '+(3-s.combo%3)+'번'):(gate&&range<21&&s.family&&s.cool===0?'지금 모여라!':s.safe?'보호막  1회':s.family>=1?'빛의 문까지  '+max(0,Math.round((s.rows.find(r=>!r.passed&&r.items[0][1]==='gate')?.d??s.next)-s.d))+'m':'가족을 찾아 줘!');
    if(band.textContent!==msg)band.textContent=msg;
    band.style.backgroundColor=msg.startsWith('지금')?'#98350bf2':charged?'#005450ed':'#052740cf';
   }
   // A low shoulder follow with a short front three-quarter shot before the first pickup.
   const portrait=clamp((1.23-aspect)*1.67,0,1);
   const intro=reduce?0:clamp((1.86-t)/1.5,0,1);
   const turn=intro*intro*(3-2*intro);
   const dist=5.35+portrait*6.79;
   const feel=reduce?0:clamp(lean,-17,17);
   const aim=clamp(bend(s.d+16)-here,-4.6,4.6);
   const height=2.85+portrait*1.35+.16*jump;
   const pitch=.203-portrait*.074;
   const cx=s.x*(.28+.13*portrait)-.038*feel;
   camera.fov=(run?58:61)+(reduce?0:rush?4.5:0);
   if(turn>0){
    const arc=turn*2.63,wide=dist*(1-turn)+(3.6+portrait*2.51)*turn;
    camera.position.set(cx+sin(arc)*wide,height-(height-1.6)*turn,cos(arc)*wide);
    camera.rotation.set(-pitch*(1-turn)-.033*turn,arc-(1-turn)*aim*.017,0,'YXZ');
   }else{
    camera.position.set(cx,height+(reduce?0:sin(14.52*t)*.029),dist);
    camera.rotation.set(-pitch,-aim*.017,feel*.00191,'YXZ');
   }
   camera.updateProjectionMatrix();
   if(!reduce)fx.style.opacity=String(min(.82,flashed*.76+(rush?.53:0)));
  }
  return {item,shield,reward,animate,destroy(){for(const a of owned)a.dispose();band.remove();fx.remove()}};
 };
})();
