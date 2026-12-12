// Both renderers observe the same two enclosures. The field notebook records only
// the area inside the physical viewfinder, at the instant the shutter is pressed.
(() => {
  'use strict';
  const tau = Math.PI * 2;
  const limit = (n,low,high) => Math.max(low,Math.min(n,high));
  const mix = (a,b,k) => a+(b-a)*k;
  const defaults = {
    egypt:{eye:[-4,3.15,-3.10],look:[-6.9,-1.65,-9.5],halfWidth:3.7},
    israel:{eye:[3.65,3,-3.1],look:[6.6,-1.69,-9.46],halfWidth:4},
    high:{eye:[0,7,2],look:[0,-1.65,-9.25],halfWidth:12.8},
    witness:{eye:[2.8,2.1,-3.5],look:[5.28,-1.68,-9.6],halfWidth:3.55},
    pulley:{eye:[-2.8,2.65,6.3],look:[-4.97,1.04,1.10],halfWidth:2.55}
  };
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1,1.5);
  function lens(canvas) {
    const rect = canvas.getBoundingClientRect();
    const glass = canvas.parentElement?.querySelector('.pasture-frame')?.getBoundingClientRect();
    if (glass?.width && glass.height) {
      return {x:glass.left-rect.left, y:glass.top-rect.top, w:glass.width, h:glass.height};
    }
    const w=Math.min(rect.width*.89,rect.height*1.03,690),h=w*7/12;
    return {x:(rect.width-w)/2,y:rect.height*.48-h/2,w,h};
  }

  function three(canvas) {
    const T=window.THREE;
    const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:OnyouFieldResolution.antialias(),powerPreference:'low-power'});
    try {
      renderer.outputEncoding=T.sRGBEncoding;
      const resolution=OnyouFieldResolution.bind(renderer,canvas);
      window.BO3D.models.config.srgbOutput=true;
      const scene=new T.Scene(), art=window.PastureArt.create(scene);
      const camera=new T.OrthographicCamera(-5,5,5,-5,.1,180);
      const actors=['hero','curious','scribe'].map(k=>window.NileHarborArt.character(k));
      scene.add(...actors);
      // The rigs already have a small contact patch. Keep the afternoon cast shadow
      // aligned with the sun as a child turns, crouches, or walks off for water.
      const shadowCanvas=document.createElement('canvas');
      shadowCanvas.width=shadowCanvas.height=48;
      const shade=shadowCanvas.getContext('2d');
      const blend=shade.createRadialGradient(24,24,1,24,24,24);
      blend.addColorStop(0,'rgba(64,61,45,.43)');
      blend.addColorStop(.49,'rgba(64,61,45,.26)');
      blend.addColorStop(1,'rgba(64,61,45,0)');
      shade.fillStyle=blend;shade.fillRect(0,0,48,48);
      const matte=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false});
      const footprint=new T.PlaneGeometry(1.26,.54);
      const shadows=actors.map(()=>{
        const m=new T.Mesh(footprint,matte);
        m.rotation.set(-Math.PI/2,0,.51);m.renderOrder=1;
        scene.add(m);return m;
      });
      const guide=new T.Mesh(new T.RingGeometry(.40,.47,40),new T.MeshBasicMaterial({
        color:0xf4d182,side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.84
      }));
      guide.rotation.x=-Math.PI/2;scene.add(guide);
      function resize(w,h) {renderer.setSize(w,h,false);}
      function draw(s,poses,frame) {
        art.update(s.t,s);
        poses.forEach((p,i)=>{
          const a=actors[i],shade=shadows[i];a.visible=shade.visible=!frame.focus;
          a.position.set(p.x,0,p.z);a.rotation.y=p.heading || 0;
          a.userData.update(s.t,Boolean(p.moving),Boolean(s.crouch));
          const height=s.crouch ? .65 : 1;
          shade.position.set(p.x+.32*height,.041,p.z-.18*height);
          shade.scale.set(height,1,1);
        });
        const {half,aspect,eye,look,xCenter,yCenter}=frame;
        camera.position.fromArray(eye);camera.lookAt(...look);
        camera.left=-2*xCenter*half*aspect;camera.right=camera.left+2*half*aspect;
        camera.top=2*yCenter*half;camera.bottom=camera.top-2*half;
        camera.updateProjectionMatrix();
        guide.visible=!frame.focus && Boolean(s.guide);
        if(guide.visible){
          guide.position.set(s.guide.x,.105,s.guide.z);
          guide.scale.setScalar(1+.05*Math.sin(s.t*3));
        }
        resolution.frame();renderer.render(scene,camera);
      }
      return {mode:'3d',screen:(...pos)=>BO.quayControls.project(canvas,camera,...pos),canvas,views:art.views,resize,draw,beforePhoto:()=>{resolution.photo();renderer.render(scene,camera);}};
    } catch(err) {
      renderer.dispose();
      throw err;
    }
  }

  // The orthographic paper scene uses the same camera angles and landmark coordinates as the
  // 3D walk. It remains playable on devices that cannot create a WebGL context.
  function paper(initialCanvas) {
    let canvas=initialCanvas, g=canvas.getContext('2d');
    if(!g) {
      canvas=initialCanvas.cloneNode(false);initialCanvas.replaceWith(canvas);g=canvas.getContext('2d');
    }
    let W=1,H=1,scale=40,ox=0,oy=0,oz=0,rightX=1,rightZ=0,upX=0,upY=.8,upZ=-.6,cx=0,cy=0;
    function resize(w,h) {
      W=w;H=h;const d=pixelRatio();
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);g.setTransform(d,0,0,d,0,0);
    }
    function screen(x,y,z) {
      return [cx+((x-ox)*rightX+(z-oz)*rightZ)*scale,cy-((x-ox)*upX+(y-oy)*upY+(z-oz)*upZ)*scale];
    }
    function camera(f) {
      [ox,oy,oz]=f.look;
      const dx=f.eye[0]-ox,dy=f.eye[1]-oy,dz=f.eye[2]-oz;
      const flat=Math.hypot(dx,dz),dist=Math.hypot(flat,dy);
      rightX=dz/flat;rightZ=-dx/flat;upX=-dx*dy/(flat*dist);upY=flat/dist;upZ=-dz*dy/(flat*dist);
      scale=H/(2*f.half);cx=W*f.xCenter;cy=H*f.yCenter;
    }
    function shape(points,color,weight=0) {
      g.beginPath();
      points.forEach((v,i)=>g[i?'lineTo':'moveTo'](...screen(...v)));
      if(weight){g.strokeStyle=color;g.lineWidth=Math.max(.65,weight*scale);g.lineCap='round';g.lineJoin='round';g.stroke();}
      else{g.closePath();g.fillStyle=color;g.fill();}
    }
    function field(x,z,w,d,y,color) {
      shape([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],color);
    }
    function stone(x,y,z,w,d,h,side,top) {
      shape([[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]],side);
      shape([[x+w,y,z],[x+w,y,z+d],[x+w,y+h,z+d],[x+w,y+h,z]],side);
      field(x,z,w,d,y+h,top);
    }
    function ink(points,color,weight){shape(points,color,weight);}
    function paintSpot(x,y,z,r,s,color) {
      const [px,py]=screen(x,y,z);
      g.beginPath();g.ellipse(px,py,r*scale,s*scale,0,0,tau);g.fillStyle=color;g.fill();
    }
    const grass=Array.from({length:235},(_,i)=>({
      x:Math.sin(i*13.99)*15+Math.cos(i*2.41)*2,z:-17+(i*1.384%13.2),len:.04+(i%6)*.018
    }));
    function palms(x,z,sz) {
      const y=-2.55;
      ink([[x,y,z],[x+.10*sz,y+sz*.56,z+.03],[x+.04*sz,y+sz,z]],'#695c3f',.09*sz);
      const [px,py]=screen(x+.04*sz,y+sz,z);
      g.save();g.translate(px,py);g.scale(sz*scale,sz*scale);
      for(let j=0;j<9;j++){
        const a=j*tau/9,dx=Math.cos(a)*.50,dy=Math.sin(a)*.19;
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(dx*.60,dy-.21,dx,dy+.08);
        g.quadraticCurveTo(dx*.47,dy-.085,0,0);g.fillStyle=j%2?'#65784f':'#82915b';g.fill();
      }
      g.restore();
    }
    function fence(x,z,w,d,back) {
      const y=-2.53,color=back?'#92724e':'#806041';
      const post=(a,b)=>{ink([[a,y,b],[a-.018,y+.83,b]],color,.072);};
      const rail=(a,b,c,e)=>{for(const h of [.25,.56])ink([[a,y+h,b],[c,y+h-.018,e]],color,.052);};
      if(back){
        rail(x,z,x+w,z);rail(x,z,x,z+d);
        for(let i=0;i<=5;i++)post(x+w*i/5,z);
        for(let i=1;i<=3;i++)post(x,z+d*i/3);
      }else{
        rail(x+w,z,x+w,z+d);
        for(let i=0;i<4;i++)post(x+w,z+d*i/3);
        rail(x+.92,z+d,x+w,z+d);
        for(let i=0;i<=4;i++)post(x+.92+(w-.92)*i/4,z+d);
      }
    }
    // Paint the moving animals as separate figures with articulated heads, legs and tails.
    function livestock(x,z,kind,t,size,facing) {
      const [px,py]=screen(x,-2.53,z);
      if(px+scale*1.2<0||px-scale*1.2>W||py+scale<0||py-scale*1.5>H)return;
      g.save();g.translate(px,py);g.scale(scale*size*facing,scale*size);
      const cow=kind==='cow';
      const wool=cow?'#ad7651':'#e7dabc';
      function oval(a,b,rx,ry,c,ang=0){g.fillStyle=c;g.beginPath();g.ellipse(a,b,rx,ry,ang,0,tau);g.fill();}
      function limb(arr,c,weight){g.beginPath();arr.forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](a,b));g.strokeStyle=c;g.lineWidth=weight;g.lineCap='round';g.stroke();}
      const gait=.023*Math.sin(t*2+x),nod=.04*Math.sin(t*1.3+z);
      oval(0,-.015,.52,.08,'#6860444d');
      for(const [a,b,c] of [[-.31,.016,'#806b51'],[.26,.02,'#806b51'],[-.36,0,'#ad9675'],[.33,0,'#ae9575']]){
        limb([[a,-.44],[a+gait,-.19],[a+b,0]],c,.055);
        limb([[a+b-.018,-.015],[a+b+.034,-.015]],'#584f40',.047);
      }
      if(cow) {
        oval(-.02,-.56,.50,.235,wool);oval(-.25,-.58,.18,.17,'#e1c4a0');
        oval(.17,-.67,.14,.10,'#7c5840');
        limb([[-.46,-.65],[-.54,-.42],[-.55+gait,-.25]],'#65513f',.024);
        limb([[-.56+gait,-.27],[-.53+gait,-.21]],'#544537',.045);
      } else {
        oval(-.02,-.47,.40,.21,wool);
        for(let j=0;j<7;j++)oval(-.33+j*.098,-.564-.043*Math.sin(j*.5),.102,.092,j%2?'#dbcbb0':'#e7dabe');
      }
      g.translate(cow ? .36 : .28,cow ? -.56 : -.46);g.rotate(.21+nod*3);
      oval(.051,-.092,.111,.18,wool,-.32);oval(.15,-.18,.141,.116,cow?'#ab7955':'#ccb993',-.05);
      oval(.253,-.117,.087,.06,cow?'#a47d69':'#98846b');
      oval(.12,-.19,.09,.035,'#9a805e',-.47);oval(.202,-.20,.014,.014,'#393b32');
      if(cow){
        limb([[.12,-.254],[.09,-.348],[.104,-.393]],'#8f7c5e',.024);
        limb([[.19,-.263],[.235,-.33],[.24,-.38]],'#9f8b68',.018);
      }
      g.restore();
    }
    function person(x,y,z,style,t,moving,arm=0,height=1) {
      const [px,py]=screen(x,y,z);
      const colors=['#aa6047','#4e827b','#9b764c','#b99b68','#af9f78'];
      g.save();g.translate(px,py);g.scale(scale*height,scale*height);
      function oval(x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,tau);g.fill();}
      function line(a,b,c,d,color,w){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.strokeStyle=color;g.lineWidth=w;g.lineCap='round';g.stroke();}
      const step=moving ? .05*Math.sin(t*6+style) : 0;
      oval(0,0,.19,.048,'#5b584050');
      line(-.07,-.23,-.07-step,-.022,'#79624c',.057);line(.07,-.23,.075+step,-.014,'#79624c',.059);
      g.beginPath();g.moveTo(-.136,-.69);g.lineTo(.125,-.69);g.lineTo(.166,-.18);g.lineTo(-.164,-.18);
      g.fillStyle=colors[style];g.fill();
      line(-.12,-.60,-.18,-.34-step,'#b48a61',.055);line(.13,-.59,.18,-.39-arm*.18,'#ae8159',.054);
      if(arm)line(.18,-.39-arm*.18,.20+arm*.16,-.39-arm*.23,'#ae8159',.047);
      oval(0,-.78,.112,.133,'#b48a62');oval(-.015,-.875,.12,.058,style>2?'#ddd2b0':'#544334');
      g.restore();
    }
    function pulley(s) {
      const x=-4.97,z=1.10;
      for(const offset of [-.57,.55]){
        ink([[x+offset,0,z],[x+offset,1.87,z]],'#805e3b',.12);
        ink([[x+offset,0,z+.38],[x+offset,1.55,z]],'#9a794b',.073);
      }
      ink([[x-.68,1.82,z],[x+.68,1.82,z]],'#956b42',.15);
      const [px,py]=screen(x,1.65,z);
      g.strokeStyle='#795b3f';g.lineWidth=Math.max(1,.064*scale);g.beginPath();g.arc(px,py,scale*.21,0,tau);g.stroke();
      const angle=(Number.isFinite(s.pulley)?s.pulley:.14)*tau;
      for(let i=0;i<3;i++){
        const a=i*Math.PI/3+angle;g.beginPath();g.moveTo(px-Math.cos(a)*scale*.19,py-Math.sin(a)*scale*.19);
        g.lineTo(px+Math.cos(a)*scale*.19,py+Math.sin(a)*scale*.19);g.stroke();
      }
      const h=s.packed ? .67 : .045;
      ink([[x+.18,1.64,z],[x+.18,h+.40,z]],'#6e5f42',.026);
      stone(x-.12,h,z-.18,.56,.40,.38,'#94714a','#b69a69');
    }
    function draw(s,poses,f) {
      camera(f);
      const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#a6c6bb');sky.addColorStop(1,'#eddaaa');
      g.fillStyle=sky;g.fillRect(0,0,W,H);
      const floor=-2.55;
      field(-36,-32,72,43,floor,'#c9b483');
      for(let j=0;j<5;j++){
        field(-20+j*5.47,-22+j%2,4.96,4.2,floor+.01,j%2?'#a4a072':'#c2ac79');
        for(let i=0;i<6;i++)ink([[-20+j*5.47,-2.525,-22+i*.62+j%2],[-15.15+j*5.47,-2.525,-22+i*.62+j%2]],'#afa275',.026);
      }
      shape([[-26,floor,-14],[-4,floor,-15],[1,floor,-13],[16,floor,-14],[26,floor,-13],[26,floor,-12],[4,floor,-12.6],[-4,floor,-14.5],[-26,floor,-13.2]],'#bba67b');
      for(const x of [-19,-11.9,-1.4,9.6,13.2])palms(x,-16.8,1.9+Math.abs(x%2));
      for(const x of [-16,13.2,15])stone(x,floor,-17.7,1.3,1.16,1.18,'#b2946b','#d9c097');
      shape([[2.1,floor,-13.6],[10.3,floor,-12.8],[10.8,floor,-7.2],[2.75,floor,-7.4]],'#b3af77');
      for(const a of grass) {
        const green=a.x>2&&a.z<-7&&a.z>-13;
        ink([[a.x,floor+.01,a.z],[a.x+.051,floor+a.len,a.z+.018]],green?'#949965':'#b2a077',.024);
      }
      fence(-10.25,-11.7,6.35,4.50,true);fence(3.85,-11.8,5.7,4.40,true);
      stone(-7.16,floor,-9.83,1.66,.61,.39,'#ad8e64','#d8be8e');
      field(-7.05,-9.75,1.43,.44,floor+.40,'#826d48');
      ink([[-8.40,-1.89,-9.70],[-8.40,-2.50,-9.70]],'#83684a',.077);
      const [hx,hy]=screen(-8.40,-2.02,-9.70);
      g.beginPath();g.ellipse(hx+.07*scale,hy+.14*scale,.081*scale,.22*scale,-.20,0,tau);
      g.strokeStyle='#a38252';g.lineWidth=Math.max(.8,.024*scale);g.stroke();
      const herd=[[8.19,-11.06,'cow',1.35,-1],[6.59,-10.08,'cow',1.54,-1],
        [5.36,-8.76,'sheep',1.09,-1],[7.96,-8.75,'sheep',.76,1],[7.32,-8.51,'sheep',.99,1]];
      for(const [x,z,k,size,dir] of herd)livestock(x+Math.sin(s.t*.38+x)*.086,z,k,s.t,size,dir);
      fence(-10.25,-11.7,6.35,4.50,false);fence(3.85,-11.8,5.7,4.4,false);
      const e=s.witness;
      if(Number.isFinite(e)){
        const p=limit(e/2.75,0,1),k=p*p*(3-2*p);
        person(mix(3.35,3.9,k),floor,mix(-8.6,-9.6,k),4,s.t,p<1,limit((e-2.5)/.8,0,.90),1.34);
      }
      // Rolling lip of the travel route. The flock and the empty field lie below it.
      const edge=[[-26,-3.4],[-12,-3.1],[-9.8,-3.62],[-6.2,-3.44],[-2.8,-3.81],[.4,-4.17],[3.4,-3.52],[7.2,-3.67],[11,-3.12],[25,-3.52]];
      for(let i=0;i<edge.length-1;i++){
        const [x,z]=edge[i],[xx,zz]=edge[i+1];
        shape([[x,0,z],[xx,0,zz],[xx,floor,zz-.72],[x,floor,z-.72]],i%2?'#af986e':'#b49d73');
      }
      shape([...edge.map(([x,z])=>[x,0,z]),[25,0,18],[-26,0,18]],'#d6b987');
      shape([[-16,.008,3.22],[-7,.008,2.9],[-4.3,.008,1.4],[1,.008,-1.46],[7,.008,-1.80],[13,.008,.85],[13,.008,1.47],[6.8,.008,-1.04],[.9,.008,-.70],[-4.1,.008,2.29],[-6.9,.008,3.6],[-16,.008,3.87]],'#e3c89a');
      for(const x of [-6.6,0,6.1]){
        const z=x===0?-2.20:-1.55;
        for(const dx of [-.48,-.18,.14,.42])stone(x+dx,0,z-.28,.28,.40,.06,'#b99871','#d1bd92');
      }
      pulley(s);
      stone(1.11,0,3.34,.96,.50,.61,'#a17a52','#bc9c6a');
      paintSpot(1.5,.74,3.54,.118,.10,'#86684b');
      ink([[1.50,.77,3.54],[1.56,.88,3.54],[1.65,.89,3.54]],'#b69962',.032);
      if(f.focus)person(7.45,0,.15,3,s.t,false,.8,1.29);
      else{
        const map=BO.riverMap;
        map.route(g,screen(s.x,0,s.z),s.guide&&screen(s.guide.x,0,s.guide.z),s.t,s.gear);
        map.crew(g,poses.map(p=>[...screen(p.x,0,p.z),p.moving]),scale*1.02,s.t,s.crouch,false,s.gear,[[screen(7.45,0,.15),'shepherd',6,scale*1.21]]);
        if(s.guide){
          const [x,y]=screen(s.guide.x,.08,s.guide.z);
          g.beginPath();g.ellipse(x,y,scale*.45,scale*.22,0,0,tau);g.strokeStyle='#fff0bc';g.lineWidth=2;g.stroke();
        }
      }
    }
    return {mode:'map',screen:(x,z,y)=>screen(x,y,z),canvas,views:defaults,resize,draw};
  }

  function create(canvas) {
    let view;
    try {view=three(canvas);} catch (_) {view=paper(canvas);}
    let w=1,h=1,rx=0,rz=0,seeded=false,lastFocus=null,lastBox=null;
    const party=[{},{}];
    function resize() {
      w=Math.max(1,view.canvas.clientWidth);h=Math.max(1,view.canvas.clientHeight);
      view.resize(w,h);lastBox=null;
    }
    function reset(x,z) {
      party.forEach((p,i)=>Object.assign(p,{x:x-.50*(1+i),z:z+.63,heading:0,moving:false}));
      rx=x;rz=z-.52;seeded=true;lastFocus=null;lastBox=null;
    }
    function render(s,dt=0) {
      if(w<=1||h<=1)resize();
      if(!seeded)reset(s.x,s.z);
      const delta=limit(dt,0,.14);
      let prev=s;
      for(const p of party){
        const dx=prev.x-p.x,dz=prev.z-p.z,d=Math.hypot(dx,dz);
        p.moving=d>.94;
        if(p.moving) {
          const step=Math.min(d-.93,delta*4.8);
          p.x+=dx/d*step;p.z+=dz/d*step;p.heading=Math.atan2(dx,dz);
        }
        prev=p;
      }
      let last=party[1];
      if(Number.isFinite(s.waterTrip)&&s.waterTrip>0&&s.waterTrip<1){
        const travel=Math.sin(Math.PI*s.waterTrip);
        last={...last,x:last.x-.68*travel,z:last.z+1.78*travel,moving:true,heading:s.waterTrip<.5?-.45:2.70};
      }
      const name=Number.isFinite(s.witness)?'witness':typeof s.focus==='string'?s.focus:null;
      const fixed=(view.views && view.views[name]) || defaults[name];
      const aspect=w/h;
      let eye,look,half,xCenter=.5,yCenter=.5;
      if(fixed){
        const finder=name==='egypt' || name==='israel';
        if(!lastBox || lastFocus!==name)lastBox=lens(view.canvas);
        const region=lastBox;
        let visibleWidth=finder?region.w:Math.min(w*.90,h*(name==='high'?2.55:1.70));
        if(name==='pulley')visibleWidth=w>h?Math.min(w*.48,h*1.75):Math.min(w*.94,h*.75);
        half=(fixed.halfWidth || defaults[name]?.halfWidth || 3.7)*h/Math.max(1,visibleWidth);
        eye=fixed.eye;look=fixed.look;yCenter=finder?(region.y+region.h*.5)/h:.49;
        if(name==='pulley'){xCenter=w>h ? .25 : .5;yCenter=w>h ? .5 : .29;}
      }else{
        const k=lastFocus?1:1-Math.exp(-delta*6.6);
        rx=mix(rx,s.x,k);rz=mix(rz,s.z-.52,k);
        look=[rx,.35,rz];eye=[rx,8.6,rz+10.4];half=Math.max(3.75,3.02/aspect);
      }
      view.draw(s,[s,party[0],last],{eye,look,half,xCenter,yCenter,aspect,focus:fixed});
      lastFocus=name;
    }
    function capture(){
      view.beforePhoto?.();
      const canvas=view.canvas,rect=canvas.getBoundingClientRect(),box=lens(canvas);
      const photo=document.createElement('canvas');
      photo.width=360;photo.height=210;
      const sx=canvas.width/(rect.width || w),sy=canvas.height/(rect.height || h);
      photo.getContext('2d').drawImage(canvas,box.x*sx,box.y*sy,box.w*sx,box.h*sy,0,0,photo.width,photo.height);
      return photo.toDataURL('image/jpeg',.85);
    }
    resize();
    return {mode:view.mode,companions:party,screen:view.screen,render,reset,resize,capture};
  }
  window.PastureStage={create};
})();
