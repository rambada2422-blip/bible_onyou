/* N6 · 요단강 두 사진. 이 도구는 게임에 포함하지 않는다.
 * 미리 보기  node tools/art/jordan-observation.js /tmp/jordan-stills 0 42 83 84 141 191
 * 원본 제작  node tools/art/jordan-observation.js --render web3d/assets/jordan-observation.mp4
 * 모델·지형·보행 방향은 현재 게임 파일에서 직접 읽는다. 캡처마다 절대 시각을 다시 계산한다. */
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const {once}=require('node:events');
const {spawn}=require('node:child_process');
const root=path.resolve(__dirname,'../../web3d');

function makeStage({w,h}){
  const T=THREE, M=BO3D.models2, P=BO3D.jordan.P, H=BO3D.jordan.height;
  BO3D.models={config:{srgbOutput:true}};
  const random=BO3D._jordanKit.rng(1727);
  const {PI,sin,cos,min,max,pow,round,abs,floor}=Math;
  const mix=(a,b,s)=>a+(b-a)*s,clamp=n=>min(1,max(0,n));
  const smooth=f=>{f=clamp(f);return f*f*(3-2*f);};
  const V=(...a)=>new T.Vector3(...a),C=s=>new T.Color(s).convertSRGBToLinear();
  const canvas=document.createElement('canvas');
  const re=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  re.setSize(w,h,false);re.outputEncoding=T.sRGBEncoding;
  re.shadowMap.enabled=true;re.shadowMap.type=T.PCFSoftShadowMap;
  const camera=new T.PerspectiveCamera(32,w/h,.06,500);
  const scene=new T.Scene();
  scene.background=new T.Color('#dfc9a0');scene.fog=new T.FogExp2(new T.Color('#ecd9bc'),.009);
  const sun=new T.DirectionalLight(C('#ffdfb2'),1.43);
  sun.castShadow=true;sun.shadow.mapSize.set(w<960?1024:2048,w<960?1024:2048);
  sun.shadow.normalBias=.008;sun.shadow.bias=-.00012;
  scene.add(sun,sun.target,new T.HemisphereLight(C('#d3e6ff'),C('#deaa75'),.72));
  const fill=new T.DirectionalLight(C('#ffedce'),.15);
  fill.position.set(2,.76,1);scene.add(fill);
  const bank=new T.Group(),walk=new T.Group();
  scene.add(bank,walk);
  const add=(parent,geometry,material,x=0,y=0,z=0)=>{
    const a=new T.Mesh(geometry,material);a.position.set(x,y,z);a.receiveShadow=true;parent.add(a);return a;
  };
  const sky=add(bank,new T.SphereGeometry(400,54,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 direction;
      void main(){
        vec3 d=normalize(direction);
        vec3 col=mix(vec3(1.,.84,.62),vec3(.40,.72,.82),smoothstep(-.025,.28,d.y));
        float light=pow(max(0.,dot(d,normalize(vec3(1.,.31,-.46)))),19.);
        gl_FragColor=vec4(col+light*vec3(.38,.22,.05),1.);
      }`
  }));
  // 어두운 골과 햇빛을 받는 모래톱. 마른 바닥은 하나의 연속된 메쉬다.
  const grain=document.createElement('canvas');grain.width=grain.height=768;
  const gc=grain.getContext('2d');gc.fillStyle='#eee5d7';gc.fillRect(0,0,768,768);
  for(let i=0;i<25000;i++){
    const x=random()*768,z=random()*768,n=random();
    gc.fillStyle=i%2?'rgba(105,70,50,.20)':'rgba(255,250,220,.62)';
    gc.fillRect(x,z,n*n*3+1,.8+random());
  }
  for(let i=0;i<550;i++){
    const x=768*random(),z=768*random(),size=random()*1.75+.15;
    gc.beginPath();gc.ellipse(x,z,size*2,size,random()*.6,0,2*PI);
    gc.fillStyle=i%5?'rgba(90,55,34,.19)':'rgba(252,235,181,.93)';gc.fill();
  }
  const map=new T.CanvasTexture(grain);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  const ground=(x,z)=>H(x,z)+.012*sin(z*5+x*.9)*sin(z*2.2-x*.35);
  function terrain(parent,x0,x1,z0,z1,nx,nz){
    const g=new T.PlaneGeometry(x1-x0,z1-z0,nx,nz);g.rotateX(-PI/2);
    const pos=g.attributes.position,uv=g.attributes.uv,colors=[];
    const bankGrass=C('#9eaa5d'),silt=C('#987457'),pale=C('#ebcb8a'),soil=C('#ce9c67');
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)+(x0+x1)/2,z=pos.getZ(i)+(z0+z1)/2;
      let y=ground(x,z);
      const bend=z+sin(x*.35)*1.2+sin(x*.14+2)*1.3;
      const vein=.5+.22*sin(bend*2+x*.11)+.2*sin(z*6+sin(x*.6)*2)+.04*cos(x*2-z);
      const strip=.42+.2*sin(x*.44+z*.9)+.27*cos(z*1.4+sin(x*.22)*2);
      const col=soil.clone().lerp(pale,clamp(vein*.52+strip*.6)).lerp(silt,.84*smooth(.5+.5*cos(.65*bend)));
      const grass=smooth(max((z-6.4)/3,(-z-18)/6));
      col.lerp(bankGrass,grass*(.42+strip*.54));
      if(z>12||z< -25||x>95)y+=max(0,x-95)*.033+max(0,-z-38)*.04;
      col.multiplyScalar(.67+random()*.36);
      colors.push(col.r,col.g,col.b);pos.setXYZ(i,x,y,z);uv.setXY(i,x/8,z/8);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const m=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,map,roughness:.92});
    add(parent,g,m);
  }
  terrain(bank,-9,214,-103,31,243,180);
  terrain(walk,-72,-29,-38,5,188,149);
  // 먼 산의 실루엣과 낮은 빛 안개. 건너는 곳에 물벽을 만들지 않는다.
  for(let j=0;j<3;j++){
    const geom=new T.PlaneGeometry(246,14,98,4);
    const pos=geom.attributes.position;
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),y=(pos.getY(i)+7)/14;
      const edge=14+9*j+5*sin(u*.04+j*.8)+3*sin(u*.19+j)+2*random();
      pos.setXYZ(i,164+23*j+u*.28+y*17+random()*5,y*edge-8,u-50);
    }
    geom.computeVertexNormals();
    add(bank,geom,new T.MeshLambertMaterial({color:C(['#af836b','#907b70','#9d6f65'][j]),side:T.DoubleSide,flatShading:true}));
  }
  // 갈대와 강둑 식생은 본편 모델이며 줄기마다 바람이 닿는 시간을 조금씩 달리한다.
  const plants=[];
  function reeds(x,z,s){
    const item=M.reeds(floor(random()*2000));item.position.set(x,H(x,z)-.1,z);item.scale.setScalar(s);
    const p=item.children[0].geometry.attributes.position;
    plants.push({p,base:p.array.slice(),x,z});bank.add(item);
  }
  for(let i=0;i<76;i++){
    const x=random()*105,z=i%3?-21-random()*4:9.2+random();
    if(z<0||x>16)reeds(x,z,.35+random()*.8);
  }
  for(let i=0;i<27;i++){
    const palm=M.palm(i),x=random()*90+3,z=-25-random()*30;
    palm.position.set(x,H(x,z),z);palm.scale.setScalar(.62+.59*random());bank.add(palm);
  }
  reeds(11.4,10.73,.78);reeds(10.52,9.47,.89);reeds(13.96,9.17,.82);
  function wind(t){
    for(const {p,base:b,x,z} of plants) {
      for(let i=0;i<b.length;i+=3){
        const y=b[i+1],a=t*3+x*.38+b[i]*2-z*.12-y*.8;
        p.array[i]=b[i]+y*y*(.035+.024*sin(a)+.013*sin(1.73*a+.3));
        p.array[i+1]=y-.018*y*y*(1+sin(a));
        p.array[i+2]=b[i+2]+y*y*.017*cos(a*1.23);
      }
      p.needsUpdate=true;
    }
  }
  // 바닥의 돌과 젖은 표면이 반짝이는 작은 자리들. 움직이는 수면은 그리지 않는다.
  function stones(parent,n,x0,x1,z0,z1){
    const geo=new T.DodecahedronGeometry(1,0);
    const mat=new T.MeshStandardMaterial({roughness:.84,flatShading:true});
    const o=new T.InstancedMesh(geo,mat,n);o.frustumCulled=false;o.castShadow=o.receiveShadow=true;parent.add(o);
    const tmp=new T.Object3D();
    for(let i=0;i<n;i++){
      const x=mix(x0,x1,random()),z=mix(z0,z1,random());
      const side=abs(x+44.6+(z+7)*.2)>2.6;
      const size=(parent===bank?.55:side?.32:.041)*(.025+pow(random(),5));
      tmp.position.set(x,ground(x,z)-.09*size,z);
      tmp.scale.set(size*(1+.83*random()),size*.7,size);
      tmp.rotation.set(random()*.34,random()*6,random()*.3);tmp.updateMatrix();o.setMatrixAt(i,tmp.matrix);
      o.setColorAt(i,C(['#9d826a','#a69881','#635349','#f1d7a5','#b88f67','#614e48'][i%6]));
    }
  }
  stones(bank,760,13,104,-21,6);
  stones(walk,860,-53,-38,-16,2);
  const points=[],stars=[];
  for(let i=0;i<100;i++){
    const x=mix(16,78,random()),z=mix(-13,2,random());
    const a=add(bank,new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:C('#fff6bf')}),x,ground(x,z)+.035,z);
    stars.push([a,random()*12]);
  }
  function softDot(){
    const c=document.createElement('canvas');c.width=c.height=64;
    const b=c.getContext('2d'),d=b.createRadialGradient(32,32,0,32,32,32);
    d.addColorStop(0,'rgba(255,255,255,1)');d.addColorStop(.5,'rgba(255,255,255,.45)');d.addColorStop(1,'rgba(255,255,255,0)');
    b.fillStyle=d;b.fillRect(0,0,64,64);return new T.CanvasTexture(c);
  }
  const glow=softDot();
  for(let i=0;i<76;i++){
    const dust=new T.Sprite(new T.SpriteMaterial({map:glow,color:C('#fff2bb'),transparent:true,depthWrite:false}));
    const first=i%2===0,base=first?V(10+random()*13,random()*5,10-random()*7):V(-45+random()*7,-2.4+random()*3.4,-12+random()*10);
    dust.scale.setScalar((first?.05:.026)*(.54+random()));(first?bank:walk).add(dust);
    points.push({dust,base,i});
  }
  const shadowMaterial=new T.MeshBasicMaterial({map:glow,transparent:true,color:C('#482310'),opacity:.54,depthWrite:false});
  // 행렬은 현재 모델의 보행 경로에서 (-46.5,2)→(-43,-15) 구간을 따른다.
  const p=P.path[3],q=P.path[4],dir=V(q[0]-p[0],0,q[1]-p[1]).normalize(),side=V(dir.z,0,-dir.x);
  const moving=[];
  function actor(seed,advance,lane,phase){
    const model=M.israelite(seed,true),group=model.group,Ht=group.userData.height;
    const cut=group.userData.portrait;
    const [torso,L,R]=group.children,[body,armL,armR]=torso.children;
    const scale=Ht/1.7;
    const attr=body.geometry.attributes.position,base=attr.array.slice();
    const lower=min(...Array.from(base).filter((_,i)=>i%3===1));
    const ph=phase*2*PI,step=.625*Ht;
    // 각 발과 무릎을 잇는 종아리. 샌들만 앞으로 떠 나가지 않게 발목에서 붙인다.
    const calfMaterial=new T.MeshStandardMaterial({color:C(cut.shade)});
    const legs=[L,R].map(()=>{
      const g=new T.LatheGeometry([[0,.038],[.16,.044],[.45,.058],[.68,.066],[1,.057]]
        .map(([y,r])=>new T.Vector2(r*scale,y)),9);
      const leg=add(group,g,calfMaterial);leg.castShadow=true;return leg;
    });
    const up=V(0,1,0);
    const texture=body.material.clone();
    body.geometry.setAttribute('pattern',new T.BufferAttribute(base.slice(),3));
    texture.onBeforeCompile=shirt=>{
      shirt.vertexShader='attribute vec3 pattern; varying vec3 stitch;\n'+shirt.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stitch=pattern;');
      shirt.fragmentShader='varying vec3 stitch;\n'+shirt.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float hem=(stitch.y-${cut.hem.toFixed(5)})/${Ht.toFixed(4)};
        if(hem<.40){
          float fold=atan(stitch.z,stitch.x)*15.+stitch.y*1.7;
          float line=abs(hem-.039);
          float braid=1.-smoothstep(.010,.015,line);
          float border=1.-smoothstep(.001,.004,abs(line-.021));
          diffuseColor.rgb*=.89+.09*sin(fold)+.045*sin(fold*2.1);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.53,.18),braid*.56);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.05,.025),border*.72);
        }`);
    };
    texture.customProgramCacheKey=()=>Ht+'#'+cut.hem;
    body.material=texture;
    if(cut.carry==='sack'){
      // 어깨를 지나 짐의 양옆을 감싸는 두 가닥의 짧은 매듭.
      const rope=new T.MeshStandardMaterial({color:C('#80623e')});
      for(let seam of [-1,1]){
        const path=new T.CatmullRomCurve3([
          V(-.14, -.16, .14),V(-.17,.025,.02),V(-.17,.062,-.17),
          V(-.14+.042*seam,.085,-.273),V(-.1+.08*seam,-.02,-.37),V(-.1+.08*seam,-.19,-.4),
          V(-.09+.068*seam,-.32,-.335),V(-.1,-.27,-.15)
        ].map(a=>a.multiplyScalar(scale).add(V(0,cut.shoulder,0))));
        add(torso,new T.TubeGeometry(path,26,.011*scale,6),rope);
      }
    }

    // 원래 인물의 짐·아이를 받친 팔은 포즈를 유지한다. 자유로운 팔만 다리 반대쪽으로 흔든다.
    model.update(.1,1.2);
    const amount=[armL,armR].map(a=>Math.abs(a.rotation.x)<1e-5?0:1);
    group.rotation.y=Math.atan2(dir.x,dir.z);
    group.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});
    walk.add(group);
    const contact=add(walk,new T.PlaneGeometry(.98*scale,.82*scale),shadowMaterial);
    contact.rotation.x=-PI/2;
    function at(s){return V(p[0],0,p[1]).addScaledVector(dir,s).addScaledVector(side,lane);}
    // 땅을 딛는 동안에는 발바닥을 땅에 고정하고 반대 발을 앞으로 보내는 동안만 들어 올린다.
    const shadows=[L,R].map(()=>{
      const s=add(walk,new T.PlaneGeometry(.24*scale,.42*scale),shadowMaterial.clone());
      s.rotation.order='YXZ';s.rotation.set(-PI/2,group.rotation.y,0);
      return s;
    });
    function foot(m,sign,time,where){
      const cycle=time+phase+(sign<0?.5:0),u=cycle-floor(cycle);
      const flight=clamp((u-.55)/.45),a=sin(PI*flight);
      const along=step*(.275-u+smooth(flight));
      const x=sign*.083*scale;
      const anchor=where.clone().addScaledVector(side,x).addScaledVector(dir,along);
      m.position.set(x,.003+ground(anchor.x,anchor.z)-ground(where.x,where.z)+a*.115*scale,along);
      const shadow=shadows[sign<0?1:0];
      shadow.position.copy(anchor);shadow.position.y=ground(anchor.x,anchor.z)+.012;
      shadow.material.opacity=.8-.61*a;
      const leg=legs[sign<0?1:0],ankle=m.position.clone().add(V(0,.042*scale,0));
      const knee=V(x-.01*sign,.33*Ht,along*.54+.067*a);
      leg.position.copy(ankle);leg.scale.y=ankle.distanceTo(knee);
      leg.quaternion.setFromUnitVectors(up,knee.sub(ankle).normalize());
      m.rotation.x=a*.37*cos(PI*flight);m.rotation.y=sign*(.116+.04*a);
      return along;
    }
    const prints=[];
    for(let k=-5;k<=10;k++) {
      const left=k%2===0,hit=(k*.5-phase)*step/1.2;
      const v=at(advance+1.2*hit+step*.275).addScaledVector(side,(left?1:-1)*.083*scale);
      const o=add(walk,new T.CircleGeometry(1,12),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:C('#755239')}),v.x,ground(v.x,v.z)+.014,v.z);
      o.rotation.order='YXZ';o.rotation.set(-PI/2,group.rotation.y,0);o.scale.set(.047*scale,.112*scale,1);
      prints.push({o,hit});
    }
    moving.push(t=>{
      const where=at(advance+1.2*t);
      group.position.set(where.x,ground(where.x,where.z),where.z);
      contact.position.copy(group.position);contact.position.y+=.023;
      const cycle=t*1.2/step,s=sin(cycle*PI*2+ph),c=cos(cycle*PI*2+ph);
      const a=foot(L,1,cycle,where),b=foot(R,-1,cycle,where);
      torso.position.y=.012*scale-.023*scale*c*c;
      torso.rotation.set(.027+.012*c,.078*c,.026*s);
      armL.rotation.x=amount[0]*(.344*c-.038);
      armR.rotation.x=amount[1]*(-.344*c-.03);
      for(let i=0;i<base.length;i+=3){
        const x=base[i],y=base[i+1],z=base[i+2],bottom=smooth((Ht*.52-y)/(Ht*.52-lower));
        if(bottom<.0001)continue;
        const swing=mix(b,a,clamp(.5+3.7*x));
        const flit=sin(4.5*t+ph+7*x+4*y)+.42*sin(7.8*t+z*9+ph);
        attr.array[i]=x+.028*bottom*flit;
        attr.array[i+1]=y+bottom*(.012+.026*abs(c)+.013*sin(4*t+ph+8*x));
        attr.array[i+2]=z+bottom*(swing*.56+.034*flit-.028);
      }
      attr.needsUpdate=true;
      for(const {o,hit} of prints){
        o.visible=t>=hit;o.material.opacity=.37*clamp(1-(t-hit)*.19);
      }
    });
  }
  [[3,14.9,1.66,.4],[66,13.6,-.75,.75],[122,12.3,-.02,.05],[227,11.77,1.44,.69],
   [31,10.7,-1.48,.12],[45,10.05,.56,.43],[80,8.72,-.55,.48],[24,11.35,1.74,.26],
   [129,6.68,-1.52,.11],[192,6.47,-.2,.77],[101,6.02,.99,.2],[150,4.04,-1.42,.53],
   [94,3.33,-.09,.83],[115,3.06,1.12,.4],[136,1.37,-1.17,.21],[52,.3,.22,.87]]
    .forEach(row=>actor(...row));
  window.drawFrame=frame=>{
    const first=frame<84,t=(frame-(first?0:84))/24;
    const w=smooth(t/(first?3.5:4.5));
    bank.visible=first;walk.visible=!first;
    let radius;
    if(first){
      wind(t);
      const u=t/3.5;
      for(const [a,s] of stars){const light=.21*pow(.5+.5*sin(4.3*t+s),16);a.scale.set(light,light*.14,light*.27);}
      scene.fog.density=.011;
      camera.position.set(9.06+w*2.4,2.43+3.38*w,11.82-.98*u);
      camera.lookAt(25+30*w,-.41-.5*w,1-7.7*w);camera.fov=34-12*w;
      sky.position.copy(camera.position);
      radius=33;sun.target.position.set(27,0,1);
    }else{
      scene.fog.density=.004;
      for(const move of moving)move(t);
      const u=t/4.5;
      camera.position.set(-19.3-2*u,2.46+.86*w,12.4+u*.47);
      camera.lookAt(-45.09+u*.68,-1.54+.18*u,-4.24-u*3.3);camera.fov=5.42+w*2.22;
      radius=10.2;sun.target.position.set(-45,-2,-7);
    }
    for(const {dust,base,i} of points){
      dust.position.copy(base);dust.position.x+=t*.48;dust.position.z+=.32*sin(i+t*1.8);
      dust.position.y+=.34*sin(i*.72+t*1.49);dust.material.opacity=.13+.5*pow(.5+.5*sin(i+t*3.5),3);
    }
    sun.position.copy(sun.target.position).add(V(24,18,-27));
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:1,far:105});
    sun.shadow.camera.updateProjectionMatrix();camera.updateProjectionMatrix();
    re.render(scene,camera);
    if(re.getContext().isContextLost())throw Error('3D 제작용 그림 장치 연결이 끊겼습니다.');
    return canvas.toDataURL('image/png').split(',')[1];
  };
}
async function main(){
  const [mode,...args]=process.argv.slice(2),full=mode==='--render';
  if(!mode||full&&!args[0])throw Error('출력할 폴더 또는 --render 파일.mp4');
  const w=full?1280:Number(process.env.DRAFT_WIDTH||640),h=w*9/16;
  const frames=full?Array.from({length:192},(_,i)=>i):(args.length?args.map(Number):[0,42,83,84,137,191]);
  if(!frames.every(i=>Number.isInteger(i)&&i>=0&&i<192))throw Error('프레임은 0~191입니다.');
  if(!full)await fs.mkdir(mode,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  let ff;
  try{
    const page=await browser.newPage();
    page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
    for(const src of ['vendor/three.min.js','js/models_jordan.js','js/models_jordan-people.js','js/models_jordan-world.js','js/jordan.js'])
      await page.addScriptTag({path:path.join(root,src)});
    await page.evaluate(makeStage,{w,h});
    const started=Date.now();
    if(full){
      ff=spawn('ffmpeg',['-v','error','-n','-f','image2pipe','-framerate','24','-vcodec','png','-i','pipe:0','-frames:v','192',
        '-an','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-crf','17','-preset','slow','-movflags','+faststart',args[0]],{stdio:['pipe','ignore','inherit']});
      ff.stdin.on('error',e=>console.error(e.message));
    }
    for(const i of frames){
      const image=Buffer.from(await page.evaluate(frame=>window.drawFrame(frame),i),'base64');
      if(full){
        if(ff.exitCode!==null)throw Error('영상 저장 중단 '+ff.exitCode);
        if(!ff.stdin.write(image))await once(ff.stdin,'drain');
      }else await fs.writeFile(path.join(mode,'frame-'+i+'.png'),image);
      if(!full||i%12===0||i===191)console.log('frame',i,Date.now()-started,'ms');
    }
    if(ff){
      const done=once(ff,'close');ff.stdin.end();
      const [status]=await done;if(status!==0)throw Error('영상 인코딩 오류 '+status);
    }
  }finally{
    if(ff&&ff.exitCode==null)ff.stdin.end();
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
