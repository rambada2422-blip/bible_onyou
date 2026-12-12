// View of the courtyard shared by walking, the observation lens, and the field journal.
(() => {
  'use strict';
  const landings = [
    { a:[-6.92,-.09,-2.75], b:[-6.06,.055,-1.30], height:.96, offset:.12 },
    { a:[4.63,.035,-1.13], b:[5.60,.785,-2.14], height:1.04, offset:.54 },
    { a:[6.29,.045,1.13], b:[7.19,.085,2.05], height:.88, offset:.81 }
  ];
  const mix = (a,b,p) => a+(b-a)*p;
  // 손가락이 닿는 동안 개구리가 뛰어도, 방금 있던 발판과 다음 착지점에서 같은 도약을 찾는다.
  const hopEnds=landings.flatMap(({a,b},i)=>[a,b].map(([x,y,z])=>({x,y:y+.14,z,i,rx:.58,ry:.72})));

  // Both bowl photographs use the same lens position, scale and physical subject,
  // independent of frog position, device rotation, or restoration of the return visit.
  const bowl={x:5.60,y:.785,z:-2.14};
  function lensWidth(canvas,width,height) {
    return canvas.parentElement?.querySelector('.lens-frame')?.getBoundingClientRect().width
      || Math.min(width*.65,height*.52,290);
  }

  // Same physical path as the 3D frogs, including the pause before each jump.
  function mapHop(t,index) {
    const route = landings[index];
    const turn = t/2.8+route.offset;
    const phase = turn-Math.floor(turn);
    const forward = Math.floor(turn)%2 === 0;
    const from = forward ? route.a : route.b;
    const to = forward ? route.b : route.a;
    const u = Math.max(0, Math.min(1,(phase-.30)/.34));
    return {
      phase, air:phase>=.30 && phase<.64,
      x:mix(from[0],to[0],u), z:mix(from[2],to[2],u),
      y:mix(from[1],to[1],u)+4*u*(1-u)*route.height,
      facing:forward?1:-1
    };
  }

  // Only one end of each hop lands in that material: the canal, or the bowl interior.
  const materials=[
    {surface:'water',point:landings[0].a,radius:.62,turn:1},
    {surface:'dough',point:landings[1].b,radius:.35,turn:0}
  ];
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function landingProgress(state,index) {
    if(state.quiet || (index===1 && state.bowlSeen!==true))return -1;
    const turn=state.t/2.8+landings[index].offset;
    const count=Math.floor(turn);
    if(count%2!==materials[index].turn)return -1;
    const progress=(turn-count-.64)/.28;
    return progress>=0 && progress<1 ? progress : -1;
  }
  function drawLanding(ctx,state,index,progress,x,y,radius){
    window.FrogLanding.draw(ctx,{surface:materials[index].surface,progress,x,y,radius,
      reducedMotion:motion.matches,bowlSeen:state.bowlSeen===true,aftermath:state.quiet===true});
  }

  function threeView(canvas) {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({canvas,antialias:OnyouFieldResolution.antialias(),alpha:false,powerPreference:'low-power'});
    try {
      const resolution=OnyouFieldResolution.bind(renderer,canvas);
      renderer.outputEncoding=T.sRGBEncoding;
      window.BO3D.models.config.srgbOutput=true;
      const scene=new T.Scene();
      const court=window.FrogCourtyardArt.create(scene);
      // Painting the supplied effect into world-space textures keeps it behind the frogs
      // and inside the exact same camera/crop used for field-journal photographs.
      const prints=materials.map(({point,radius})=>{
        const tile=document.createElement('canvas');tile.width=tile.height=96;
        const texture=new T.CanvasTexture(tile);
        texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
        const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
        const plane=new T.Mesh(new T.PlaneGeometry(radius*2.4,radius*2.4),mat);
        plane.rotation.x=-Math.PI/2;plane.position.set(point[0],point[1]+.015,point[2]);
        plane.visible=false;scene.add(plane);
        return {ctx:tile.getContext('2d'),plane,texture,last:null};
      });
      const camera=new T.OrthographicCamera(-6,6,5,-5,.1,140);
      const actors=['hero','curious','scribe'].map(kind=>window.NileHarborArt.character(kind));
      scene.add(...actors);
      const guide=new T.Mesh(new T.RingGeometry(.45,.51,40),
        new T.MeshBasicMaterial({color:0xffdc82,side:T.DoubleSide,transparent:true,opacity:.92,depthWrite:false}));
      guide.rotation.x=-Math.PI/2;
      scene.add(guide);
      const subject=new T.Vector3(), cameraAt=new T.Vector3();
      let halfHeight=4.5,positioned=false,width=1,height=1,bowlSize=2;

      function resize() {
        width=Math.max(1,canvas.clientWidth);
        height=Math.max(1,canvas.clientHeight);
        renderer.setSize(width,height,false);
        bowlSize=1.34*height/lensWidth(canvas,width,height);
      }
      function draw(state,followers,dt) {
        if(width<=1 || height<=1)resize();
        court.update(state.t);
        prints.forEach((print,i)=>{
          const p=landingProgress(state,i);
          print.plane.visible=p>=0;
          if(p<0)return;
          const frame=motion.matches?'still':p;
          if(print.last===frame)return;
          print.ctx.clearRect(0,0,96,96);
          drawLanding(print.ctx,state,i,p,48,48,40);
          print.texture.needsUpdate=true;print.last=frame;
        });
        const focal = Number.isInteger(state.focusIndex) && court.frogs[state.focusIndex];
        const trio=[state,...followers];
        actors.forEach((actor,index)=>{
          const pose=trio[index];
          actor.visible=!focal;
          actor.position.set(pose.x,0,pose.z);
          actor.rotation.y=pose.heading || 0;
          actor.userData.update(state.t,Boolean(pose.moving),Boolean(state.crouch));
        });
        const aspect=width/height;
        const onBowl=state.focusIndex===1;
        const targetSize=onBowl?bowlSize : focal?Math.max(1.44,1.10/aspect):Math.max(4.2,3.1/aspect);
        if(onBowl){
          subject.set(bowl.x-.15,bowl.y+.09,bowl.z-.10);
        } else if (focal) {
          focal.getWorldPosition(subject);
          // Keep the landing in view through the leap. The lens follows a portion of
          // the movement, so the frog still rises and falls against the background.
          const landing=court.landings[state.focusIndex];
          subject.x=mix(landing.x,subject.x,.83);
          subject.z=mix(landing.z,subject.z,.83);
          const base=state.focusIndex===1 ? .95 : .68;
          subject.y=mix(base,subject.y+.18,.80);
        } else {
          subject.set(state.x,.25,state.z-.35);
        }
        const alpha=positioned && !focal ? 1-Math.exp(-Math.min(dt,.12)*6) : 1;
        cameraAt.lerp(subject,alpha);
        halfHeight=mix(halfHeight,targetSize,alpha);
        positioned=true;
        camera.left=-aspect*halfHeight;camera.right=aspect*halfHeight;
        camera.top=halfHeight;camera.bottom=-halfHeight;
        // The lens lowers to show a frog's silhouette above its landing place.
        if(onBowl){
          camera.position.set(cameraAt.x+7.1,cameraAt.y+9.1,cameraAt.z+11.2);
        } else if(focal) {
          // Look across the line between the two landing spots. The same
          // framing shows a profile on both the outbound and return jump.
          const path=landings[state.focusIndex];
          const dx=path.b[0]-path.a[0], dz=path.b[2]-path.a[2];
          const distance=Math.hypot(dx,dz);
          camera.position.set(cameraAt.x-12*dz/distance,cameraAt.y+8.5,cameraAt.z+12*dx/distance);
        } else camera.position.set(cameraAt.x,cameraAt.y+14,cameraAt.z+12);
        camera.lookAt(cameraAt);
        camera.updateProjectionMatrix();
        guide.visible=Boolean(state.guide && !focal);
        if (guide.visible) {
          guide.position.set(state.guide.x,.12,state.guide.z);
          guide.scale.setScalar(1+.08*Math.sin(state.t*3));
        }
        resolution.frame();renderer.render(scene,camera);
      }
      return { mode:'3d', screen:(...pos)=>BO.quayControls.project(canvas,camera,...pos),
        jumping:()=>court.frogs.map(f=>f.position), canvas, draw, resize, cycle:court.cycle, setAftermath:court.setAftermath,
        reset(){positioned=false;},
        beforeCapture(){resolution.photo();renderer.render(scene,camera);} };
    } catch(error) {
      renderer.dispose();
      throw error;
    }
  }

  function mapView(canvas) {
    let ctx=canvas.getContext('2d');
    if (!ctx) {
      const fresh=canvas.cloneNode(false);
      canvas.replaceWith(fresh);canvas=fresh;
      ctx=canvas.getContext('2d');
    }
    let width=1,height=1,centerX=0,centerY=0,scale=1,positioned=false,bowlScale=1,quiet=false;
    function resize() {
      width=Math.max(1,canvas.clientWidth);height=Math.max(1,canvas.clientHeight);
      const pixelRatio=Math.min(window.devicePixelRatio || 1,1.5);
      canvas.width=Math.round(width*pixelRatio);canvas.height=Math.round(height*pixelRatio);
      bowlScale=lensWidth(canvas,width,height)/2.86;
      ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    }
    function point(x,z,y=0) {
      return [width/2+(x-centerX)*scale,height*.49+(z-centerY)*scale*.70-y*scale*.77];
    }
    function oval(x,z,y,rx,ry,color) {
      const [px,py]=point(x,z,y);
      ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(px,py,rx*scale,ry*scale,0,0,Math.PI*2);ctx.fill();
    }
    function ground(x1,z1,x2,z2,color) {
      const [x,y]=point(x1,z1);
      ctx.fillStyle=color;ctx.fillRect(x,y,(x2-x1)*scale,(z2-z1)*scale*.70);
    }
    function frog(p,index) {
      const [x,y]=point(p.x,p.z,p.y);
      if(index!==1 || Math.hypot(p.x-bowl.x,p.z-bowl.z)>.43)
        oval(p.x,p.z,.01,.28,.073,'#45644566');
      ctx.save();ctx.translate(x,y);ctx.scale(scale*.68*p.facing,scale*.68);
      function part(cx,cy,rx,ry,c,tilt=0) {
        ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,tilt,0,Math.PI*2);ctx.fill();
      }
      const stretch=p.air?1.28:1;
      part(-.23*stretch,-.12,.23,.082,'#476652',-.3);
      part(-.12,-.16,.18,.13,'#91a455');
      part(.02,-.25,.30,.18,'#638d52',-.12);
      part(.22,-.34,.22,.13,'#83a759');
      part(.19,-.45,.085,.077,'#d9c779');part(.20,-.46,.036,.046,'#253b32');
      part(.21,-.09,.12,.04,'#789450');
      part(-.11,-.30,.05,.035,'#344e3a');part(.02,-.33,.045,.026,'#344e3a');
      ctx.restore();
    }
    function draw(state,followers,dt) {
      if(width<=1 || height<=1)resize();
      const hops=quiet?[]:landings.map((_,i)=>mapHop(state.t,i));
      const onBowl=state.focusIndex===1;
      const focus=onBowl?bowl:Number.isInteger(state.focusIndex) && hops[state.focusIndex];
      const desiredScale=onBowl?bowlScale:focus?Math.min(width/3.0,height/2.8):Math.min(width/7,height/6.25);
      const alpha=positioned && !onBowl?1-Math.exp(-Math.min(dt,.12)*(focus?10:6)):1;
      centerX=mix(centerX,onBowl?bowl.x-.56:focus?focus.x:state.x,alpha);
      centerY=mix(centerY,onBowl?bowl.z-.87:focus?focus.z-focus.y:state.z-.15,alpha);
      scale=mix(scale,desiredScale,alpha);positioned=true;
      ctx.fillStyle='#e7c68a';ctx.fillRect(0,0,width,height);
      ground(-20,-8,-2.2,-1.48,'#79b9a3');
      ground(-20,-1.48,-2.2,-1.30,'#a98a55');
      for(let j=0;j<3;j++) for(let i=0;i<14;i++) {
        const x=-16+i*1.10+((state.t*.12+j*.7)%1.1),z=-1.9-j*.72;
        if(x>=-2.45)continue;ground(x,z,x+.30,z+.024,'#b0d9bc');
      }
      for(let i=-20;i<20;i++) {
        const z=(i%2===0?-.22:.12);
        ground(i,z,i+.78,z+.1,'#d8b17a');
        ground(i,z+3.8,i+.8,z+3.9,'#dcba80');
      }
      // Elevated baker's board and the dough bowl; a dark arch leads into the oven.
      ground(-2.3,-4.58,12,-3.96,'#bfa17e');
      ground(-2.3,-4.27,12,-4.17,'#56867e');
      if(quiet){
        const muted=['#777a5c','#87856a','#697259'];
        for(let j=0;j<13;j++){
          const a=j*2.40,r=.41*(1-j/15);
          const x=4.16+Math.sin(a)*r,z=-3.22+Math.cos(a)*r*.57,y=.055+.016*j;
          oval(x,z,y,.122,.064,muted[j%3]);
          oval(x+Math.cos(a)*.075,z+Math.sin(a)*.065,y+.014,.069,.044,muted[j%3]);
        }
      }
      function polygon(points,color) {
        ctx.beginPath();
        points.forEach((v,i)=>ctx[i?'lineTo':'moveTo'](...point(...v)));
        ctx.closePath();ctx.fillStyle=color;ctx.fill();
      }
      for(const x of [4.85,6.35])for(const z of [-2.86,-1.84])
        polygon([[x-.06,z,0],[x+.06,z,0],[x+.06,z,.49],[x-.06,z,.49]],'#8d6345');
      polygon([[4.72,-1.75,.38],[6.5,-1.75,.38],[6.5,-1.75,.52],[4.72,-1.75,.52]],'#976947');
      polygon([[4.72,-3,.52],[6.5,-3,.52],[6.5,-1.75,.52],[4.72,-1.75,.52]],'#bf9167');
      oval(4.97,-2.30,.54,.16,.063,'#e5c38e');
      oval(6.36,-2.54,.66,.125,.132,'#a86e52');oval(6.36,-2.54,.79,.077,.038,'#79593f');
      oval(bowl.x,bowl.z,.63,.47,.225,'#a7644c');
      oval(bowl.x,bowl.z,.75,.487,.19,'#d4a576');
      oval(bowl.x,bowl.z,.80,.50,.19,'#ad7352');
      oval(bowl.x,bowl.z,.86,.49,.195,'#cd976a');
      oval(bowl.x,bowl.z,.86,.426,.154,quiet?'#82583f':'#d9bc8b');
      if(quiet)oval(bowl.x,bowl.z,.836,.285,.095,'#986b4e');
      oval(6.9,1.0,.20,.68,.55,'#bc8052');oval(6.90,1.3,.16,.37,.30,'#704632');
      oval(6.89,1.3,.07,.27,.12,'#efae5e');
      for (const [x,z,y,c] of [[1.4,1.5,.65,'#9b6545'],[-2.6,3.4,.15,'#ddac56'],[3.1,3.8,.33,'#819169']]) {
        oval(x,z,.01,.28,.11,'#8a714a65');oval(x,z,y,.18,.21,c);
      }
      if(state.guide && !focus) {
        const [px,py]=point(state.guide.x,state.guide.z);
        ctx.beginPath();ctx.strokeStyle='#fff4b4';ctx.lineWidth=3;
        ctx.ellipse(px,py,scale*.50,scale*.24,0,0,Math.PI*2);ctx.stroke();
      }
      const figures=(focus ? [] : [state,...followers]).map((pose,i)=>({pose,i}));
      for(const {pose,i} of figures.sort((a,b)=>a.pose.z-b.pose.z)) {
        const h=state.crouch ? .56 : .92;
        oval(pose.x,pose.z,0,.21,.08,'#7d654f60');
        oval(pose.x,pose.z,h*.45,.17,h*.40,['#c76045','#3d7971','#9c734b'][i]);
        oval(pose.x,pose.z,h,.13,.14,'#966848');
      }
      materials.forEach(({point:spot,radius},i)=>{
        const p=landingProgress(state,i);
        if(p<0)return;
        const [x,y]=point(spot[0],spot[2],i===1?.86:spot[1]);
        drawLanding(ctx,state,i,p,x,y,radius*scale);
      });
      hops.forEach(frog);
    }
    return {mode:'map',screen:point,jumping:t=>landings.map((_,i)=>mapHop(t,i)),canvas,draw,resize,cycle:mapHop,setAftermath(value){quiet=value;},reset(){positioned=false;}};
  }

  function create(canvas) {
    let view;
    try {view=threeView(canvas);} catch (_) {view=mapView(canvas);}
    const followers=[{},{}];
    let initialized=false,quiet=false,lastState=null;
    function setAftermath(value) {
      if(quiet===Boolean(value))return;
      quiet=Boolean(value);view.setAftermath(quiet);
      if(lastState)view.draw({...lastState,quiet},followers,0);
    }
    view.resize();
    function reset(x,z) {
      followers.forEach((p,i)=>Object.assign(p,{x:x-(i+1)*.55,z:z+.65,heading:0,moving:false}));
      view.reset();initialized=true;
    }
    function render(state,dt) {
      if(typeof state.quiet==='boolean')setAftermath(state.quiet);
      lastState=state;
      if(!initialized)reset(state.x,state.z);
      let leader=state;
      for(const actor of followers) {
        const dx=leader.x-actor.x,dz=leader.z-actor.z,d=Math.hypot(dx,dz);
        actor.moving=d>1;
        if(actor.moving) {
          const step=Math.min(d-.99,Math.min(dt,.12)*4.5);
          actor.x+=dx/d*step;actor.z+=dz/d*step;actor.heading=Math.atan2(dx,dz);
        }
        leader=actor;
      }
      view.draw(state,followers,dt);
    }
    function capture() {
      view.beforeCapture?.();
      const photo=document.createElement('canvas');
      photo.width=260;photo.height=150;
      const src=view.canvas;
      const screen=src.getBoundingClientRect();
      const frame=src.parentElement?.querySelector('.lens-frame')?.getBoundingClientRect();
      let width=src.width,height=src.height,cx=width/2,cy=height/2;
      if(frame?.width && screen.width && screen.height) {
        const sx=src.width/screen.width,sy=src.height/screen.height;
        width=frame.width*sx;height=frame.height*sy;
        cx=(frame.left-screen.left+frame.width/2)*sx;
        cy=(frame.top-screen.top+frame.height/2)*sy;
      }
      const ratio=Math.min(width/photo.width,height/photo.height);
      const cropW=photo.width*ratio,cropH=photo.height*ratio;
      photo.getContext('2d').drawImage(src,cx-cropW/2,cy-cropH/2,cropW,cropH,0,0,260,150);
      return photo.toDataURL('image/jpeg',.80);
    }
    return {mode:view.mode,companions:followers,bowl,hopEnds,screen:view.screen,jumping:view.jumping,cycle:view.cycle,render,capture,reset,resize:view.resize,setAftermath};
  }
  window.FrogStage={create};
})();
