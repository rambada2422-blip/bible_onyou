// 고센 일터 3D. 원정 상태는 road.js만 쓴다. 이 장면에는 관찰 순서와 걸은 위치만 남긴다.
window.goshenVillage = function (done, leave) {
  const T = window.THREE, el = document.createElement('section');
  el.id = 'gv';
  el.setAttribute('aria-label','고센 마을 탐험');
  el.innerHTML = '<canvas></canvas><div class="top"><span class="label">고센  ·  출 1:8–14</span><button class="exit">바로 일터로</button></div><div class="goal" role="status"></div><div class="bottom"><div class="pad"><button aria-label="앞">↑</button><button aria-label="왼쪽">←</button><button aria-label="뒤">↓</button><button aria-label="오른쪽">→</button></div><button class="act"></button></div><div class="story" hidden><p></p><button class="act">계속</button></div>';
  const $ = s => el.querySelector(s), canvas = $('canvas');
  const renderer = new T.WebGLRenderer({canvas,antialias:true});
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(44,1,.2,85);
  scene.background = new T.Color(0xffdcac);
  scene.fog = new T.FogExp2(0xffdda9,.037);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  const sun = new T.DirectionalLight(0xffecd2,1.08);
  sun.position.set(-8,13,5);
  scene.add(new T.HemisphereLight(0xfff7e4,0xeab798,.92),sun);
  const box = new T.BoxGeometry(), pot = new T.CylinderGeometry(.39,.5,1,9);
  const ball = new T.DodecahedronGeometry(.5), disk = new T.CylinderGeometry(.5,.5,1,18);
  const mats = new Map(), solid = [];
  function group(x,y,z,parent=scene) {
    const g = new T.Group(); parent.add(g); g.position.set(x,y,z); return g;
  }
  function shape(p,c,x,y,z,w,h,d,geo=box) {
    if (!mats.has(c)) mats.set(c,new T.MeshLambertMaterial({color:c}));
    const o = new T.Mesh(geo,mats.get(c));
    o.position.set(x,y,z); o.scale.set(w,h,d); p.add(o); return o;
  }
  function shade(x,z,w,d) {shape(scene,0xc29163,x,.019,z,w,.012,d,disk)}
  function block(x,z,w,d){solid.push([x,z,w/2+.27,d/2+.27])}
  const wood=0x835036, dark=0x4d3329, cream=0xffe4ac, teal=0x247977, brick=0xbd633d;
  let seed=31;
  function rng(){seed=(seed*16807)%2147483647;return seed/2147483647}
  shape(scene,0xe6b779,0,-.12,0,100,.24,100);
  shape(scene,0xf3cc8d,0,.005,1,5,.01,25);
  shape(scene,0xf3cc8d,0,.006,-1,20,.01,4);
  for(let i=0;i<60;i++){
    const x=rng()*22-11,z=rng()*21-10;
    shape(scene,i%3?0xd7a36a:0xf9d897,x,.022,z,rng()*.29+.05,.025,.11,ball);
  }
  for(let i=0;i<10;i++)shape(scene,0xd8986a,i*6-27,0,-22-rng()*5,14,4+rng()*10,13,ball);
  function house(x,z,w,h,color) {
    const p=group(x,0,z);block(x,z,w,3.6);
    shade(x+.5,z+.3,w+2,4.4);
    shape(p,color,0,h/2,0,w,h,3.6);
    shape(p,0xa95d3c,0,.22,0,w+.06,.44,3.65);
    shape(p,cream,0,h,0,w+.24,.23,3.8);
    shape(p,color,0,h+.21,0,w,.3,3.55);
    for(let i=-1;i<=1;i++)shape(p,wood,i*w*.34,h-.22,1.86,.17,.16,.41);
    shape(p,dark,-.55,.88,1.82,1.1,1.76,.07);
    shape(p,teal,-.55,1.86,1.89,1.45,.18,.16);
    shape(p,dark,.92,1.48,1.823,.61,.66,.07);
    shape(p,cream,.92,1.1,1.89,.8,.11,.19);

  }
  for(let i=-2;i<=2;i++)house(i*4.4,-10,4,2.5+rng()*2,i%2?0xe9a766:0xd48c56);
  for(const side of [-1,1])for(let i=0;i<4;i++)house(side*10,i*4.4-6,3.6,2.6+rng(),i%2?0xe9a865:0xd78c54);
  function palm(x,z,h){
    block(x,z,.45,.45);shade(x,z,1.8,1);
    shape(scene,wood,x,h/2,z,.51,h,.5,pot);
    for(let i=0;i<9;i++){
      const leaf=group(x,h,z);leaf.rotation.y=i*2.4;
      const l=shape(leaf,[0x648642,0x387956,0x829543][i%3],.84,i%2*.34,0,2.75,.26,.8,ball);
      l.rotation.z=i%2?.34:-.23;
    }
  }
  for(const [x,z] of [[-7,1],[6,4],[-3,-7],[7,-7],[-6,7],[3,9],[-12,-9],[11,-11]])palm(x,z,3.3+rng()*2);
  function stack(x,z,n) {
    for(let i=0;i<n;i++)shape(scene,i%2?brick:0xd6854d,x+i%3*.65,.16+Math.floor(i/3)*.3,z,.61,.27,.52);
  }
  for(const z of [-6.6,-5.6,-4.6])stack(3.2,z,6);
  block(3.85,-5.6,2.1,2.6);
  for(let i=0;i<3;i++)stack(-6+i*.1,3+i*.57,9);
  block(-5.3,3.6,2.2,1.9);
  // 갈림길 옆의 작업대와 줄무늬 차양
  for(const x of [-6.6,-3.6])for(const z of [-2.6,-.6])shape(scene,wood,x,1.24,z,.12,2.48,.12);
  for(let i=0;i<8;i++)shape(scene,i%2?0xce583d:cream,-6.72+i*.46,2.54,-1.6,.465,.1,2.55).rotation.x=.12;
  shape(scene,wood,-5.1,.48,-1.65,3,.96,1.45);
  shape(scene,0x95573e,-5.1,1,-1.6,2.4,.32,1,ball);
  block(-5.1,-1.6,3.2,2.1);
  for(let i=0;i<3;i++)shape(scene,0xb76343,-6+i*.48,.31,-.1,.5,.62,.52,pot);
  function cart(x,z){
    const g=group(x,0,z);shade(x,z,2.2,1.45);block(x,z,1.65,1.3);
    shape(g,wood,0,.56,0,1.6,.2,1.2);
    for(const s of [-1,1]){
      shape(g,0xb8773d,0,.84,s*.56,1.65,.42,.12);
      shape(g,dark,0,.44,s*.74,.88,.16,.88,disk).rotation.x=Math.PI/2;
      shape(g,0xe2a555,0,.44,s*.84,.28,.19,.28,disk).rotation.x=Math.PI/2;
      shape(g,wood,-1.23,.57,s*.39,1.4,.1,.1).rotation.z=-.1;
    }
    if(done)for(let i=-1;i<=1;i++)shape(g,brick,i*.49,.9,0,.45,.45,.6);
  }
  cart(2.3,1.6);
  // 같은 모양과 재질의 정적인 소품은 함께 그린다.
  if(renderer.capabilities?.isWebGL2){
    scene.updateMatrixWorld(true);
    const batches=new Map();
    scene.traverse(o=>{
      if(!o.isMesh)return;
      const k=o.material.id+'-'+o.geometry.id;
      if(!batches.has(k))batches.set(k,[]);
      batches.get(k).push(o);
    });
    for(const list of batches.values()){
      if(list.length<3)continue;
      const batch=new T.InstancedMesh(list[0].geometry,list[0].material,list.length);
      list.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld);o.parent.remove(o)});
      batch.frustumCulled=false;
      scene.add(batch);
    }
  }
  function person(x,z,color,wrap){
    const root=group(x,0,z),body=group(0,0,0,root),legs=[],arms=[];
    shape(body,color,0,.86,0,.72,.83,.57,pot);
    shape(body,wrap,0,.88,0,.72,.1,.56,pot);
    shape(body,0x995638,0,1.49,0,.62,.66,.61,ball);
    shape(body,wrap,0,1.72,-.025,.75,.41,.73,ball);
    shape(body,wrap,0,1.45,-.22,.61,.55,.27);
    for(const s of [-1,1]){
      const leg=group(s*.15,.53,0,body),arm=group(s*.34,1.19,0,body);
      shape(leg,dark,0,-.22,.02,.18,.47,.19);
      shape(leg,wood,0,-.43,.09,.21,.15,.35);
      shape(arm,0x995638,0,-.26,0,.16,.55,.18);
      shape(arm,color,0,-.09,0,.21,.28,.24);
      shape(body,dark,s*.12,1.5,.286,.055,.067,.045);
      legs.push(leg);arms.push(arm);
    }
    return {root,body,legs,arms};
  }
  const hero=person(0,6,0x136a79,0xffc043);
  const workers=[person(-4.4,.1,cream,brick),person(5.4,-4.5,brick,cream),person(-2,-6,teal,cream)];
  workers[0].root.rotation.y=Math.PI; workers[1].root.rotation.y=-1.4;
  const shadow=shape(scene,0xac764c,0,.04,0,1.02,.015,.68,disk);
  const ring=new T.Mesh(new T.TorusGeometry(.82,.076,6,32),new T.MeshBasicMaterial({color:0xfff197}));
  ring.rotation.x=Math.PI/2;scene.add(ring);
  const arrow=shape(scene,0xffdb35,0,0,0,.51,.61,.51,new T.ConeGeometry(.6,1,5));
  arrow.rotation.z=Math.PI;
  const steps=done?[[3,-3.35,'말림터에서 벽돌을 살펴봐요','벽돌 살피기','손으로 다진 벽돌이 줄지어 있어요. 한 수레를 옮겨도 일은 계속됐어요.'],
    [0,-5,'마을 끝에서 이야기를 들어요','이야기 듣기','출애굽기 1장 8–14절\n이스라엘 사람들은 억지로 흙을 이기고 벽돌을 만드는 힘든 일을 해야 했어요.\n\n마을 모습과 수레 길은 게임을 위해 꾸몄어요.']]:
    [[0,2.6,'발밑의 길을 눌러 수레로 가요','수레 살피기','수레는 뒤에서 밀어야 움직여요. 먼저 흙을 다지는 곳을 찾아볼까요?'],
     [-3,0,'줄무늬 천 아래 흙을 찾아요','흙 살피기','흙을 틀 모서리까지 채워요. 금빛 띠에서 손을 떼거나 세 번 나눠 누를 수 있어요.'],
     [0,-3.6,'갈림길에서 말림터를 찾아요','길 살피기','벽돌이 보이는 쪽으로 계속 밀면 담에 막혀요. 모퉁이에서 수레 옆으로 돌아가 보세요.'],
     [3,-3.3,'벽돌이 놓인 말림터로 가요','일터로 가기','이제 수레 옆에서 시작해요. 수레를 한 번 밀어 흙 작업대에 대 보세요.']];
  const follow = new T.Vector3();
  const pos=hero.root.position, keys=new Set(), pad=new Map(), controls=new AbortController();
  const on=(o,k,f)=>o.addEventListener(k,f,{signal:controls.signal});
  const goal=$('.goal'), story=$('.story'), act=$('.bottom .act'), exit=$('.exit');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const key='onyou.goshen.walk.v1.'+(done?'return':'start');
  let index=0,target=null,speed=0,stride=0,last=0,raf,closed=false,near=false,angle=0;
  function clear(){keys.clear();pad.clear();target=null;speed=0}
  function valid(x,z){
    return Math.abs(x)<7.45 && z<8.3 && z> -7.5 && !solid.some(([a,b,w,h])=>Math.abs(x-a)<w && Math.abs(z-b)<h);
  }
  try{
    const v=JSON.parse(localStorage.getItem(key));
    if(v && Number.isInteger(v.i) && steps[v.i] && Number.isFinite(v.x) && Number.isFinite(v.z) && valid(v.x,v.z)){
      pos.set(v.x,0,v.z);index=v.i;
    }
  }catch{}
  function record(){try{localStorage.setItem(key,JSON.stringify({i:index,x:pos.x,z:pos.z}))}catch{}}
  function destroy(){
    if(closed)return;
    closed=true;controls.abort();cancelAnimationFrame(raf);
    scene.traverse(o=>{if(o.geometry)o.geometry.dispose()});
    ring.material.dispose();mats.forEach(m=>m.dispose());renderer.dispose();el.remove();
  }
  function finish(){destroy();leave()}
  function mark(){
    const [x,z,title]=steps[index];
    ring.position.set(x,.085,z);arrow.position.set(x,1.12,z);
    goal.textContent=title;
    near=false;act.textContent='목표로 걷기';
  }
  // 잘못 짚어도 현장을 다시 살피고 같은 자리에서 고를 수 있다.
  const questions=[
    ['수레를 앞으로 밀려면 어디에 설까요?', ['수레 앞','수레 뒤'],1,'손잡이가 등 뒤에 있다면 수레를 밀 수 있을까요?'],
    ['흙이 틀 모서리까지 닿지 않았어요. 어떻게 할까요?', ['빈 곳까지 더 눌러요','바로 꺼내요'],0,'모서리가 비면 벽돌 모양이 온전하지 않아요.'],
    ['앞이 담으로 막혔어요. 수레를 돌리려면?', ['계속 밀어요','옆으로 돌아가요'],1,'다른 쪽에서 밀어야 방향이 달라져요.'],
    ['어떤 순서로 일할까요?', ['작업대 → 흙 다지기 → 말림터','말림터 → 작업대 → 흙 다지기'],0,'모양을 만든 뒤에 말릴 수 있어요.']
  ];
  const next=$('.story button'), choices=document.createElement('div');
  $('.story').insertBefore(choices,next);
  function ask(words){
    const [title,options,answer,hint]=questions[index];
    const message=$('.story p');
    next.hidden=true;
    message.textContent=title;
    options.forEach((option,i)=>{
      const b=document.createElement('button');
      b.textContent=option;
      b.onclick=()=>{
        if(i!==answer){message.textContent=title+'\n'+hint;return}
        choices.replaceChildren();
        message.textContent=words;
        next.hidden=false;
        next.focus({preventScroll:true});
      };
      choices.append(b);
    });
    choices.children[0].focus({preventScroll:true});
  }
  function interact(){
    if(!story.hidden)return;
    const [x,z,,,words]=steps[index];
    if(!near){
      // 임의로 걸어간 뒤에도 장애물 사이로 목표까지 갈 수 있도록 반 칸씩 길을 찾는다.
      const queue=[{x:pos.x,z:pos.z}],visited=new Set();
      for(let i=0;i<queue.length;i++){
        const q=queue[i];
        if(Math.hypot(q.x-x,q.z-z)<.45){
          let chain={x,z};
          for(let t=q;t.prev;t=t.prev)chain={x:t.x,z:t.z,next:chain};
          target=chain;return;
        }
        for(const [u,v] of [[0,-.5],[0,.5],[-.5,0],[.5,0]]){
          const a=q.x+u,b=q.z+v,k=Math.round(a*2)+','+Math.round(b*2);
          if(valid(a,b)&&!visited.has(k)){visited.add(k);queue.push({x:a,z:b,prev:q})}
        }
      }
      goal.textContent='빈 땅으로 한 걸음 나와요.';return;
    }
    clear();story.hidden=false;$('.bottom').hidden=true;
    $('.story p').textContent=words;
    next.textContent=index===steps.length-1?exit.textContent:'계속';
    if(!done)ask(words);else next.focus({preventScroll:true});
  }
  exit.textContent=done?'장비 선택':'바로 일터로';
  exit.onclick=finish;act.onclick=interact;
  next.onclick=()=>{
    if(index===steps.length-1){
      try{localStorage.removeItem(key)}catch{}
      finish();return;
    }
    index++;story.hidden=true;$('.bottom').hidden=false;mark();record();
  };
  const dirs=['arrowup','arrowleft','arrowdown','arrowright'];
  el.querySelectorAll('.pad button').forEach((b,i)=>{
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);pad.set(e.pointerId,dirs[i]);target=null};
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>pad.delete(e.pointerId);
  });
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0);
  canvas.onpointerdown=e=>{
    if(!story.hidden)return;
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
    const hit=ray.ray.intersectPlane(plane,new T.Vector3());
    if(hit)target={x:Math.max(-7.3,Math.min(7.3,hit.x)),z:Math.max(-7.3,Math.min(8.2,hit.z))};
  };
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const k=e.key.toLowerCase();
    if(dirs.includes(k)||['w','a','s','d',' ','z','escape'].includes(k)){
      e.stopImmediatePropagation();e.preventDefault();
      if(k==='escape'){finish();return}
      if(k===' '){if(!e.repeat){if(story.hidden)interact();else if(!next.hidden)next.click();else if(e.target?.tagName==='BUTTON')e.target.click()}return}
      if(story.hidden){keys.add(k);target=null}
    }
  });
  on(window,'keyup',e=>keys.delete(e.key.toLowerCase()));
  on(window,'blur',clear);
  on(document,'visibilitychange',()=>{clear();record()});
  on(window,'pagehide',record);
  on(canvas,'webglcontextlost',e=>{e.preventDefault();finish()});
  function resize(){
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  on(window,'resize',resize);
  function frame(ms){
    const dt=Math.min(.055,(ms-last)/1000);last=ms;
    const pressed=(k,c)=>Number(keys.has(k)||keys.has(c)||[...pad.values()].includes(k));
    let x=pressed('arrowright','d')-pressed('arrowleft','a'),z=pressed('arrowdown','s')-pressed('arrowup','w');
    if(target){x=target.x-pos.x;z=target.z-pos.z}
    const len=Math.hypot(x,z);
    if(len>.09) angle=Math.atan2(x,z);
    else if(target){target=target.next||null;if(!target)speed=0}
    speed=Math.max(0,Math.min(3.8,speed+(len>.09?20:-32)*dt));
    const distance=Math.min(target && len<=.09?0:target?len:1,speed*dt), px=pos.x,pz=pos.z;
    const tx=px+Math.sin(angle)*distance,tz=pz+Math.cos(angle)*distance;
    if(valid(tx,pz))pos.x=tx;
    if(valid(pos.x,tz))pos.z=tz;
    const moved=Math.hypot(pos.x-px,pos.z-pz);
    if(moved>.0001){
      const a=Math.atan2(pos.x-px,pos.z-pz)-hero.root.rotation.y;
      hero.root.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-16*dt));
      stride+=moved*4.9;
    }else if(target && len>.09 && dt>0){target=null;goal.textContent='길이 막혔어요. 빈 땅으로 돌아가요.'}
    const swing=Math.sin(stride)*Math.min(1,moved/(dt||1)/3);
    hero.legs.forEach((leg,i)=>{leg.rotation.x=(i?1:-1)*swing*.57;hero.arms[i].rotation.x=-leg.rotation.x*.8});
    hero.body.position.y=reduced?0:Math.abs(swing)*.055;
    shadow.position.set(pos.x,.04,pos.z);
    if(!reduced){
      arrow.position.y=1.12+.14*Math.sin(ms*.004);
      workers.forEach((w,i)=>{w.arms.forEach(a=>a.rotation.x=-.9+.55*Math.sin(ms*.0025+i));w.body.rotation.x=.1*Math.cos(ms*.0025+i)});
    }
    const here=Math.hypot(pos.x-steps[index][0],pos.z-steps[index][1])<1.25;
    if(here!==near){near=here;act.textContent=near?steps[index][3]:'목표로 걷기';goal.textContent=near?'가까이 왔어요. 금빛 단추를 눌러요.':steps[index][2]}
    if(moved && !near && goal.textContent!==steps[index][2])goal.textContent=steps[index][2];
    const far=camera.aspect<.8?1.26:1;
    const k=ms===0?1:1-Math.exp(-7*dt);
    camera.position.lerp(follow.set(pos.x,6.4*far,pos.z+7.7*far),k);
    camera.lookAt(camera.position.x,0,camera.position.z-9.45*far);
    renderer.render(scene,camera);
    raf=requestAnimationFrame(frame);
  }
  try{document.body.append(el);resize();mark();frame(0);exit.focus({preventScroll:true})}
  catch(err){destroy();throw err}
  return destroy;
};
