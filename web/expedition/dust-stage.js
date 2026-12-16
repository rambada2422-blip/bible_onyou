// The witnesses explore the pen and the courtyard. The performers follow their own timeline.
(() => {
  'use strict';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mix = (a, b, p) => a + (b - a) * p;
  const TAU = 2 * Math.PI;
  const witnessTime = state => Number.isFinite(state.witness) ? state.witness : null;
  const ratio = () => Math.min(window.devicePixelRatio || 1, 1.5);

  function webGL(canvas) {
    const T = window.THREE;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha:false, antialias:OnyouFieldResolution.antialias(), powerPreference:'low-power' });
      const resolution=OnyouFieldResolution.bind(renderer,canvas);
      renderer.outputEncoding = T.sRGBEncoding;
      window.BO3D.models.config.srgbOutput = true;
      const scene = new T.Scene();
      const art = window.DustCourtyardArt.create(scene);
      const camera = new T.OrthographicCamera(-4, 4, 4, -4, .1, 130);
      const actors = ['hero','curious','scribe'].map(kind => window.NileHarborArt.character(kind));
      scene.add(...actors);
      const ring = new T.Mesh(new T.RingGeometry(.43, .49, 40), new T.MeshBasicMaterial({
        color:0xffdd8d, side:T.DoubleSide, transparent:true, opacity:.8, depthWrite:false
      }));
      ring.rotation.x = -Math.PI / 2;
      scene.add(ring);
      const focus = new T.Vector3();
      const wanted = new T.Vector3();
      let width = 1, height = 1, placed = false, previousWitness = false;
      function resize() {
        width = Math.max(1, canvas.clientWidth);
        height = Math.max(1, canvas.clientHeight);
        renderer.setSize(width, height, false);
      }
      function draw(state, party, dt) {
        if (width < 2 || height < 2) resize();
        const elapsed = witnessTime(state);
        const watching = elapsed !== null;
        art.update(state.t, elapsed);
        const poses = [state,...party];
        actors.forEach((actor, i) => {
          const p = poses[i];
          actor.visible = !watching;
          actor.position.set(p.x, 0, p.z);
          actor.rotation.y = p.heading || 0;
          actor.userData.update(state.t, Boolean(p.moving), Boolean(state.crouch));
        });
        const aspect = width / height;
        const h = watching ? Math.max(1.85, 2.32 / aspect) : Math.max(3.80, 3.20 / aspect);
        if (watching) wanted.copy(art.witnessTarget);
        else wanted.set(state.x, .46, state.z - .40);
        const blend = placed && watching === previousWitness ? 1 - Math.exp(-6 * clamp(dt, 0, .15)) : 1;
        focus.lerp(wanted, blend);
        if (watching) camera.position.set(focus.x-.8, focus.y+4.3, focus.z+12);
        else camera.position.set(focus.x, focus.y+14, focus.z+12.2);
        camera.lookAt(focus);
        camera.left = -aspect * h; camera.right = aspect * h;
        camera.top = h; camera.bottom = -h;
        camera.updateProjectionMatrix();
        ring.visible = !watching && Boolean(state.guide);
        if (ring.visible) {
          ring.position.set(state.guide.x, .09, state.guide.z);
          ring.scale.setScalar(1 + .06*Math.sin(state.t*3));
        }
        resolution.frame();renderer.render(scene, camera);
        previousWitness = watching;
        placed = true;
      }
      return {mode:'3d', screen:(...pos)=>BO.quayControls.project(canvas,camera,...pos), draw, resize, reset(){placed=false;}};
    } catch (error) {
      renderer?.dispose();
      throw error;
    }
  }

  // A painted isometric map still has the same landmarks and independent silent gestures.
  function paperMap(canvas) {
    let g = canvas.getContext('2d');
    if (!g) {
      const fresh = canvas.cloneNode(false);
      canvas.replaceWith(fresh);
      canvas = fresh;
      g = canvas.getContext('2d');
    }
    let width=1, height=1, scale=45, cx=0, cz=0, focusY=0, squash=.63, positioned=false;
    let lastWitness=false;
    function resize() {
      width=Math.max(1,canvas.clientWidth);height=Math.max(1,canvas.clientHeight);
      const d=ratio();
      canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);
      g.setTransform(d,0,0,d,0,0);
    }
    function p(x,z,y=0) {
      return [width/2+(x-cx)*scale, height*.5+(z-cz)*scale*squash-(y-focusY)*scale*.88];
    }
    function path(points,color,close=true,weight=.032) {
      g.beginPath();
      points.forEach(([x,z,y=0],i)=>g[i?'lineTo':'moveTo'](...p(x,z,y)));
      if(close){g.closePath();g.fillStyle=color;g.fill();}
      else {g.strokeStyle=color;g.lineWidth=Math.max(1,weight*scale);g.lineCap='round';g.lineJoin='round';g.stroke();}
    }
    function oval(x,z,y,rx,ry,c,angle=0) {
      g.beginPath();g.ellipse(...p(x,z,y),rx*scale,ry*scale,angle,0,TAU);g.fillStyle=c;g.fill();
    }
    function block(x,z,w,d,h,front,top) {
      path([[x,z+d,0],[x+w,z+d,0],[x+w,z+d,h],[x,z+d,h]],front);
      path([[x,z,h],[x+w,z,h],[x+w,z+d,h],[x,z+d,h]],top);
    }
    function person(x,z,y,i,t,arm=0,height=1) {
      const robe=['#b25b40','#478479','#9b744a','#c8ad79','#d4be92','#aa7845','#477e7d','#735633'][i];
      const mid=(a,b,c) => [x+a*height,z+b*height,y+c*height];
      const sway=Math.sin(t*1.3+i)*.013;
      oval(x,z,y,.23*height,.07*height,'#634c354f');
      path([mid(-.09,.035,0),mid(-.08,0,.29)],'#614936',false,.065*height);
      path([mid(.10,.02,.02),mid(.08,0,.28)],'#614936',false,.065*height);
      path([mid(-.16,0,.69),mid(.15,0,.70),mid(.20,.03,.19),mid(-.21,.03,.20)],robe);
      path([mid(-.14,0,.61),mid(-.23,0,.43),mid(-.18,0,.36)],'#a57651',false,.056*height);
      path([mid(.14,0,.63),mid(.24,0,.44+arm*.21),mid(.22+arm*.18,.01,.37+arm*.43)],'#a57651',false,.055*height);
      oval(x+sway,z,y+.82*height,.132*height,.146*height,'#ad8057');
      oval(x+sway,z-.005,y+.91*height,.139*height,.063*height,i===6?'#d4bc6f':i>2?'#e2d1a2':'#47392e');
    }
    function goat(x,z,t) {
      const nod=Math.sin(t*2)*.045;
      oval(x,z,0,.41,.11,'#6d563e4d');
      for(const j of [-.22,.21])path([[x+j,z,.45],[x+j+.03,z+.04,.05]],'#6f6150',false,.065);
      oval(x,z,.46,.37,.19,'#ded0a8');
      oval(x+.29,z,.66+nod,.16,.135,'#e8dbb5');
      path([[x+.24,z,.73+nod],[x+.19,z,.89+nod],[x+.11,z,.92+nod]],'#746b55',false,.035);
      path([[x+.34,z,.73+nod],[x+.33,z,.89+nod],[x+.29,z,.94+nod]],'#82745a',false,.029);
      oval(x+.36,z,.69+nod,.022,.02,'#504b37');
    }
    function draw(s,party,dt) {
      if(width<2 || height<2)resize();
      const e=witnessTime(s), watching=e!==null;
      const a=positioned && watching===lastWitness ? 1-Math.exp(-6*clamp(dt,0,.14)) : 1;
      cx=mix(cx,watching?5.7:s.x,a);cz=mix(cz,watching?-3.52:s.z-.38,a);
      focusY=watching?1.4:.28;squash=watching?.44:.65;
      scale=watching?Math.min(width/4.9,height/3.4):Math.min(width/6.9,height/7.0);
      g.fillStyle='#d7b781';g.fillRect(0,0,width,height);
      path([[-20,-8],[20,-8],[20,-4.72],[-20,-4.72]],'#cba97c');
      for(let i=-11;i<12;i++){
        const z=Math.sin(i*8.7)*2;
        oval(i*.87,z,.008,.30,.038,'#c4a274');
        oval(i*.87+.12,z+2.2,.01,.12,.025,'#e4c798');
      }
      path([[-11,1.2],[-4,1.7],[.4,-1.05],[5,-1.5],[6,-1.1],[.65,-.38],[-3.9,2.22],[-10,1.87]],'#e4c695');
      block(3.8,-5.1,5.5,1.6,.99,'#ac926c','#ded0a6');
      for(let i=0;i<4;i++)block(4.05,-3.55+i*.35,3.35,.36, .84-i*.18,'#a88e69','#e0cba5');
      for(const x of [3.72,8.31]) {
        block(x,-5,.38,.46,3.13,'#bf996e','#e5cda2');
        block(x-.07,-5.06,.52,.54,.25,'#aa865d','#d8b589');
      }
      const back=-2.38;
      path([[-10.3,back],[-6.4,back],[-6.4,.40],[-10.3,.40]],'#b69e71');
      for(const y of [.29,.58])path([[-10.3,back,y],[-6.4,back,y],[-6.4,.4,y]],'#79684c',false,.06);
      for(let j=0;j<6;j++)path([[-10.28+j*.78,back,0],[-10.3+j*.78,back,.8]],'#806749',false,.079);
      goat(-7.9,-1.17,s.t);goat(-9,-.52,s.t+.9);

      for(const x of [-3.49,-2.53])path([[x,2.15,0],[x,2.15,.63]],'#795c40',false,.08);
      block(-3.6,1.5,1.2,.68,.64,'#a07750','#bb966b');
      oval(-3.16,1.78,.7,.14,.077,'#9a5c43');
      path([[-3.16,1.78,.7],[-3.01,1.78,.79]],'#dcb77d',false,.037);
      oval(.1,-.84,.011,.64,.23,'#ba9265');
      path([[-.26,-.79,.02],[.12,-.82,.02],[.29,-.68,.02]],'#93764f',false,.024);

      if(watching){
        person(-7.2,-.05,0,3,s.t,Math.sin(s.t*2)*.45+.45,1.48);
        person(2.8,1.31,0,3,s.t,.82,1.37);
      }
      const trying=watching && e<2.4;
      person(7.03,-4.12,.99,6,s.t,0,1.74);
      person(4.73,-3.15,.77,5,s.t,trying?.46+.43*Math.cos(e*5):watching?.85:0,1.43);
      person(5.40,-3.3,.77,4,s.t,trying?.55+.35*Math.sin(e*5):watching?.38:0,1.43);
      if (!watching) {
        const map=BO.riverMap;
        map.route(g,p(s.x,s.z),s.guide&&p(s.guide.x,s.guide.z),s.t,s.gear);
        map.crew(g,[s,...party].map(v=>[...p(v.x,v.z),v.moving]),scale*1.08,s.t,s.crouch,false,s.gear,[[p(-7.2,-.05),'pen',6,scale*1.25],[p(2.8,1.31),'worker',5,scale*1.2]]);
        if (s.guide) {
          g.beginPath();g.ellipse(...p(s.guide.x,s.guide.z,.04),scale*.49,scale*.23,0,0,TAU);
          g.strokeStyle='#fff2b4';g.lineWidth=2;g.stroke();
        }
      }
      positioned=true;lastWitness=watching;
    }
    return {mode:'map',screen:p,draw,resize,reset(){positioned=false;}};
  }

  function createStage(canvas) {
    let view;
    try {view=webGL(canvas);} catch (_) {view=paperMap(canvas);}
    const party=[{},{}];
    let placed=false;
    function reset(x,z) {
      party.forEach((p,i)=>Object.assign(p,{x:x-(i+1)*.52,z:z+.63,heading:0,moving:false}));
      placed=true;view.reset();
    }
    function render(state,dt) {
      if(!placed)reset(state.x,state.z);
      let leader=state;
      for(const actor of party){
        const dx=leader.x-actor.x,dz=leader.z-actor.z,dist=Math.hypot(dx,dz);
        actor.moving=dist>1;
        if(actor.moving){
          const step=Math.min(dist-.99,clamp(dt,0,.14)*4.8);
          actor.x+=dx*step/dist;actor.z+=dz*step/dist;actor.heading=Math.atan2(dx,dz);
        }
        leader=actor;
      }
      view.draw(state,party,dt);
    }
    view.resize();
    return {mode:view.mode,companions:party,screen:view.screen,reset,render,resize:view.resize};
  }
  window.DustStage={create:createStage};

  // The ground and the insect have one physical position. Moving the glass magnifies
  // that same patch and its inhabitant. The journal samples the last painted optics.
  let surface;
  function groundTexture() {
    if (surface) return surface;
    const side=848;
    surface=document.createElement('canvas');
    surface.width=surface.height=side;
    const g=surface.getContext('2d');
    let seed=18411;
    function random() { seed=(1664525*seed+1013904223)>>>0;return seed/4294967296; }
    function noise(size) {
      const cells=Float32Array.from({length:(size+1)*(size+1)},()=>random());
      const span=size/side, row=size+1;
      return (x,y)=>{
        const u=x*span,v=y*span,i=Math.floor(u),j=Math.floor(v),k=j*row+i;
        const fx=u-i,fy=v-j;
        const a=fx*fx*(3-2*fx),b=fy*fy*(3-2*fy);
        return mix(mix(cells[k],cells[k+1],a),mix(cells[k+row],cells[k+row+1],a),b)-.5;
      };
    }
    const broad=noise(9),rough=noise(41),grit=noise(181);
    const pixels=g.createImageData(side,side);
    for(let y=0;y<side;y++)for(let x=0;x<side;x++) {
      const shade=37*broad(x,y)+21*rough(x,y)+13*grit(x,y)+8*(random()-.5);
      const i=4*(y*side+x);
      pixels.data[i]=191+shade*1.12;pixels.data[i+1]=153+shade;pixels.data[i+2]=101+shade*.84;pixels.data[i+3]=255;
    }
    g.putImageData(pixels,0,0);
    // Baked-in clay fractures, straw impressions, and stone grains stay completely still.
    g.lineCap='round';
    for(let i=0;i<90;i++){
      let x=random()*side,y=random()*side,angle=random()*TAU;
      g.beginPath();g.moveTo(x,y);
      for(let j=0;j<5;j++){
        angle+=(random()-.5)*1.8;
        const d=3+random()*7;x+=Math.cos(angle)*d;y+=Math.sin(angle)*d;
        g.lineTo(x,y);
        if(j===2) {g.lineTo(x+Math.cos(angle+.8)*5,y+Math.sin(angle+.8)*5);g.moveTo(x,y);}
      }
      g.strokeStyle='rgba(106,76,48,' + (.09+random()*.13) + ')';g.lineWidth=.6+random()*.9;g.stroke();
    }
    for(let i=0;i<4400;i++) {
      const x=random()*side,y=random()*side,r=.35+Math.pow(random(),4)*3.75;
      const lean=(random()-.5)*2.7;
      g.save();g.translate(x,y);g.rotate(lean);g.scale(r,r*(.6+random()*.46));
      g.fillStyle='rgba(91,64,42,.28)';
      g.beginPath();g.ellipse(.30,.48,1.10,.83,0,0,TAU);g.fill();
      const c=random();
      g.fillStyle=c<.2?'#a98560':c<.43?'#c5aa80':c<.68?'#d0ae83':'#b19471';
      g.beginPath();g.moveTo(-1,-.2);g.lineTo(-.55,-.76);g.lineTo(.21,-.82);g.lineTo(.91,-.22);
      g.lineTo(.85,.43);g.lineTo(.11,.81);g.lineTo(-.71,.50);g.closePath();g.fill();
      g.strokeStyle='rgba(237,211,168,.46)';g.lineWidth=.22;
      g.beginPath();g.moveTo(-.85,-.18);g.lineTo(-.46,-.58);g.lineTo(.12,-.67);g.stroke();g.restore();
    }
    for(let i=0;i<36;i++){
      const x=random()*side,y=random()*side,len=7+random()*16, angle=random()*TAU;
      g.save();g.translate(x,y);g.rotate(angle);
      g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(len*.53,-2,len,1);
      g.strokeStyle='#8e735677';g.lineWidth=2.7;g.stroke();
      g.translate(-.4,-.8);g.strokeStyle='#d7bd84';g.lineWidth=1.35;g.stroke();g.restore();
    }
    return surface;
  }

  function louse(g,x,y,size,angle,t) {
    g.save();g.translate(x,y);g.rotate(angle);g.scale(size,size);
    function oval(cx,cy,rx,ry,color) {
      g.fillStyle=color;g.beginPath();g.ellipse(cx,cy,rx,ry,0,0,TAU);g.fill();
    }
    function leg(points,width,color) {
      g.beginPath();points.forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](a,b));
      g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.stroke();
    }
    oval(-.02,.115,.66,.26,'rgba(64,42,26,.25)');
    for (const s of [-1,1]) {
      for(let i=0;i<3;i++){
        const x=-.16+i*.19;
        const swing=.073*Math.sin(t*9+s*1.3+i*2.15);
        const paw=x-.19+i*.09+swing;
        leg([[x,s*.11],[x-.055+swing,s*(.27+swing*.3)],[paw,s*(.37+swing*.6)],[paw+.07,s*.39]],.042,'#44392c');
        leg([[x,s*.13],[x-.046+swing,s*.256]],.027,'#ab854d');
      }
    }
    const body=g.createLinearGradient(0,-.25,0,.25);
    body.addColorStop(0,'#513d2c');body.addColorStop(.21,'#a17b4b');
    body.addColorStop(.51,'#b99a5e');body.addColorStop(.80,'#976a41');body.addColorStop(1,'#533b29');
    oval(-.19,0,.415,.233,'#51412e');
    oval(-.19,-.012,.387,.207,body);
    for(let i=0;i<5;i++){
      const a=-.46+i*.105,wide=.16+.035*Math.sin(i*.75);
      g.beginPath();g.moveTo(a,-wide);g.quadraticCurveTo(a-.072,0,a,wide);
      g.strokeStyle='rgba(79,55,34,.71)';g.lineWidth=.023;g.stroke();
    }
    oval(.185,0,.178,.162,'#715337');
    oval(.177,-.027,.132,.105,'#ac8a54');
    oval(.405,.002,.16,.120,'#6b5139');
    oval(.409,-.026,.125,.086,'#b89a68');
    oval(.424,-.091,.024,.023,'#362f26');oval(.424,.092,.024,.023,'#362f26');
    leg([[.47,-.055],[.56,-.11],[.62,-.17]],.019,'#644b30');
    leg([[.47,.054],[.56,.115],[.63,.145]],.019,'#644b30');
    g.restore();
  }

  function createLoupe(canvas) {
    const g=canvas.getContext('2d');
    const glass=document.createElement('canvas'), optic=glass.getContext('2d');
    const field=groundTexture();
    let w=1,h=1,r=64,d=1,cx=0,cy=0,bugX=0,bugY=0,glassX=0,glassY=0;
    let visible=false,tolerance=15,zoom=3.8;
    function resize() {
      w=Math.max(1,canvas.clientWidth || Number(canvas.dataset.renderWidth) || 1);
      h=Math.max(1,canvas.clientHeight || Number(canvas.dataset.renderHeight) || 1);
      d=ratio();
      canvas.width=Math.round(w*d); canvas.height=Math.round(h*d);
      r=Math.max(3,Math.min(w*.30,h*.235,146));
      glass.width=glass.height=Math.ceil(2*r*d);
      g.setTransform(d,0,0,d,0,0);
      optic.setTransform(d,0,0,d,0,0);
    }
    const HOME={u:.577,v:.459};
    function render({t,u,v,age,power,marked=false}) {
      if(w<2 || h<2)resize();
      cx=clamp(u*w,r+6,w-r-6);cy=clamp(v*h,r+8,h-r-8);
      zoom=power||(age===0?3.9:3.65);
      const short=Math.min(w,h), span=clamp(short*.048,14,29);
      // An irregular oval keeps the subject in the patch. Legs, shadow, and
      // heading move together; the surrounding texture never drifts with it.
      const q=t*.57;
      bugX=w*HOME.u+span*(.74*Math.sin(q)+.24*Math.sin(q*1.9+.32));
      bugY=h*HOME.v+span*(.64*Math.sin(q*1.29+.98)+.21*Math.cos(q*.85));
      const dx=.74*Math.cos(q)+.456*Math.cos(q*1.9+.32);
      const dy=.826*Math.cos(q*1.29+.98)-.179*Math.sin(q*.85);
      const angle=Math.atan2(dy,dx);
      const body=clamp(short*.021,7.8,11);
      const extent=Math.max(w,h)*1.05;
      const left=(w-extent)*.5,top=(h-extent)*.5;
      g.drawImage(field,left,top,extent,extent);
      louse(g,bugX,bugY,body,angle,t);
      const shade=g.createRadialGradient(w*.52,h*.43,short*.12,w*.5,h*.52,Math.max(w,h)*.70);
      shade.addColorStop(0,'rgba(86,56,27,0)');shade.addColorStop(1,'rgba(62,44,30,.49)');
      g.fillStyle=shade;g.fillRect(0,0,w,h);

      glassX=r+(bugX-cx)*zoom;glassY=r+(bugY-cy)*zoom;
      visible=Math.hypot(glassX-r,glassY-r)<r-body*zoom*.45;
      tolerance=Math.max(age===0?22:14,body*zoom*(age===2?.52:.62));
      optic.setTransform(d,0,0,d,0,0);
      optic.drawImage(field,r+(left-cx)*zoom,r+(top-cy)*zoom,extent*zoom,extent*zoom);
      louse(optic,glassX,glassY,body*zoom,angle,t);
      // The dark outer cell and brass inner ring stay on the instrument, outside the record.
      g.save();g.translate(cx,cy);
      g.save();g.rotate(.87);
      g.fillStyle='#473a2c';g.fillRect(r-2,-5,r*.87,14);
      g.fillStyle='#a0794a';g.fillRect(r+2,-4,r*.83,6);
      g.fillStyle='#d9ad65';g.fillRect(r-2,-6,r*.20,10);
      for(let i=0;i<5;i++){g.fillStyle='#63462e';g.fillRect(r*1.36+i*4,-4,1.5,10);}
      g.restore();
      g.shadowColor='rgba(44,32,23,.46)';g.shadowBlur=12;g.shadowOffsetY=7;
      g.beginPath();g.arc(0,0,r+4,0,TAU);g.fillStyle='#463a2c';g.fill();
      g.shadowColor='transparent';g.shadowBlur=0;g.shadowOffsetY=0;
      g.save();g.beginPath();g.arc(0,0,r,0,TAU);g.clip();
      g.drawImage(glass,0,0,glass.width,glass.height,-r,-r,2*r,2*r);
      const rim=g.createRadialGradient(-r*.18,-r*.2,r*.48,0,0,r);
      rim.addColorStop(0,'rgba(246,230,180,0)');rim.addColorStop(.92,'rgba(220,205,155,.08)');rim.addColorStop(1,'rgba(70,77,53,.25)');
      g.fillStyle=rim;g.fillRect(-r,-r,2*r,2*r);g.restore();
      const brass=g.createLinearGradient(-r,-r,r,r);
      brass.addColorStop(0,'#f3d891');brass.addColorStop(.37,'#b98e54');brass.addColorStop(.66,'#756345');brass.addColorStop(1,'#c39c61');
      g.beginPath();g.arc(0,0,r+1.2,0,TAU);g.strokeStyle=brass;g.lineWidth=3.5;g.stroke();
      g.beginPath();g.arc(0,0,r-2,0,TAU);g.strokeStyle='#554c33';g.lineWidth=1;g.stroke();
      for(let i=0;i<3;i++) {
        const a=-2.08+i*TAU/3;
        g.beginPath();g.arc(Math.cos(a)*(r+2.6),Math.sin(a)*(r+2.6),2,0,TAU);
        g.fillStyle='#ddbd77';g.fill();
      }
      // 조준점은 사진 밖에 그려 실제 확대경 표본을 가리지 않는다.
      g.beginPath();g.arc(0,0,tolerance,0,TAU);
      g.strokeStyle=marked?'#173a32':'#513617aa';g.lineWidth=3;g.stroke();
      g.strokeStyle=marked?'#bef7b3':'#fff0c5';g.lineWidth=1.5;g.setLineDash([5,5]);g.stroke();
      g.restore();
    }
    function center(){
      const rect=canvas.getBoundingClientRect();return [cx+rect.left,cy+rect.top];
    }
    // 이가 맴도는 자리 (화면 비율). 세 번 헛짚은 아이에게 확대경을 이쪽으로 옮겨 줄 때 쓴다.
    function home(){return {...HOME};}
    function point() {
      const rect=canvas.getBoundingClientRect();
      return {x:rect.left+(visible?cx-r+glassX:bugX),y:rect.top+(visible?cy-r+glassY:bugY), visible};
    }
    function hit(x,y) {
      if(!visible)return false;
      const rect=canvas.getBoundingClientRect(),p=point();
      return Math.hypot(x-rect.left-cx,y-rect.top-cy)<r && Math.hypot(x-p.x,y-p.y)<=tolerance;
    }
    function sample() {
      const frame=document.createElement('canvas');frame.width=260;frame.height=150;
      const cropW=r*1.51,cropH=cropW*150/260;
      const x=clamp(glassX-cropW*.47,0,2*r-cropW),y=clamp(glassY-cropH*.48,0,2*r-cropH);
      frame.getContext('2d').drawImage(glass,x*d,y*d,cropW*d,cropH*d,0,0,260,150);
      return frame.toDataURL('image/jpeg',.86);
    }
    resize();
    return {resize,render,hit,point,center,home,sample};
  }

  let referencePhoto;
  function representative() {
    if(!referencePhoto){
      const canvas=document.createElement('canvas');
      canvas.dataset.renderWidth='390';canvas.dataset.renderHeight='680';
      const lens=createLoupe(canvas);
      lens.render({t:2.3,u:.615,v:.472,age:1});
      referencePhoto=lens.sample();
    }
    return referencePhoto;
  }
  window.DustLoupe={create:createLoupe,representative};
})();
