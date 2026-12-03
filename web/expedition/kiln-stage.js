// Card 10 — the ridge belongs to the travellers; the kiln and the falling ash are observed.
(() => {
  'use strict';
  const TAU = 2*Math.PI;
  const clamp = (v,low,high) => Math.max(low,Math.min(high,v));
  const mix = (a,b,p) => a+(b-a)*p;
  const dpr = () => Math.min(window.devicePixelRatio || 1,1.5);
  const colors = [
    ['#b88848','#94673b','#f1ce82'],
    ['#7c8d62','#566b50','#d2c493'],
    ['#956845','#785135','#e3bb77']
  ];
  const heights = [1.55,1.35,1.72];
  const trail = [[-5.7,5.1],[-4.8,4],[-3.1,3.35],[-1,2.2],[1.20,1.71],[2.53,.76],[3.36,-.83],[3.9,-1.9]];

  // A field pouch hangs beside each child's existing backpack. Its weight swings
  // from a shoulder attachment until the child fastens the travel strap.
  function fieldPouch(T,i) {
    const kit=window.BO3D._modelKit, bag=new T.Group(), harness=new T.Group();
    const body=new kit.Builder(), strap=new kit.Builder(), [leather,flap,trim]=colors[i];
    const rounded = (x,y,z) => kit.sbox(x,y,z,.53,8,5);
    const at = kit.TR;
    body.add(rounded(.135,.141,.091),leather,at(0,-.17,0));
    body.add(rounded(.141,.065,.098),flap,at(0,-.108,.005));
    body.add(new T.BoxGeometry(.022,.088,.012),trim,at(0,-.153,-.092));
    body.add(new T.CylinderGeometry(.019,.019,.014,8),'#a98851',at(0,-.190,-.097,Math.PI/2,0,0));
    body.add(new T.BoxGeometry(.032,.131,.022),flap,at(-.004,-.046,.025,-.14,0,.11));
    // The two crossed bands wrap around the face and sides of the pouch.
    for(const angle of [-.64,.64]) {
      strap.add(new T.BoxGeometry(.032,.30,.013),'#e4c384',at(0,-.165,-.097,0,0,angle));
    }
    strap.add(new T.BoxGeometry(.058,.046,.018),'#745e41',at(0,-.161,-.105));
    const material=new T.MeshLambertMaterial({vertexColors:true});
    bag.add(body.mesh(material));harness.add(strap.mesh(material));bag.add(harness);
    bag.position.set(-.117,heights[i]*.63,-.13);
    return {bag,harness,material};
  }

  function webView(canvas) {
    const T=window.THREE;
    if (!T || !window.NileHarborArt?.character || !window.KilnLookoutArt?.create) return null;
    const config={antialias:true,alpha:false,powerPreference:'low-power'};
    const context=canvas.getContext('webgl2',config) || canvas.getContext('webgl',config);
    if(!context)return null;
    let renderer,art;
    try{
      renderer=new T.WebGLRenderer({...config,canvas,context});
      renderer.setPixelRatio(dpr());
      renderer.outputEncoding=T.sRGBEncoding;
      window.BO3D.models.config.srgbOutput=true;
      const scene=new T.Scene();
      art=window.KilnLookoutArt.create(T,scene);
      const camera=new T.OrthographicCamera(-5,5,5,-5,.1,160);
      const party=['hero','curious','scribe'].map(name=>window.NileHarborArt.character(name));
      // The three body rigs own their merged meshes; their original foot shadows and
      // the kit's standard materials are shared with the other episodes.
      const rigs=party.map(a=>a.children.find(child=>child.isGroup));
      const equipment=party.map((a,i)=>{
        const gear=fieldPouch(T,i);a.add(gear.bag);scene.add(a);return gear;
      });
      const shadeCanvas=document.createElement('canvas');
      shadeCanvas.width=shadeCanvas.height=40;
      const ctx=shadeCanvas.getContext('2d'),shade=ctx.createRadialGradient(20,20,1,20,20,20);
      shade.addColorStop(0,'rgba(66,52,43,.38)');shade.addColorStop(.52,'rgba(78,60,48,.20)');shade.addColorStop(1,'rgba(78,60,48,0)');
      ctx.fillStyle=shade;ctx.fillRect(0,0,40,40);
      const shadowTexture=new T.CanvasTexture(shadeCanvas);
      const shadowMaterial=new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false});
      const sole=new T.PlaneGeometry(1.18,.53);
      const shadows=party.map(()=>{
        const s=new T.Mesh(sole,shadowMaterial);s.rotation.set(-Math.PI/2,0,.46);s.renderOrder=1;scene.add(s);return s;
      });
      function resize(w,h){renderer.setSize(w,h,false);}
      function paint(frame,actors,c) {
        art.update?.(frame.t,frame.mode || 'walk');
        party.forEach((a,i)=>{
          const p=actors[i],gear=equipment[i],s=shadows[i];
          const show=c.shot==='walk'||c.shot==='high';
          a.visible=s.visible=show;
          a.position.set(p.x,0,p.z);a.rotation.y=p.heading;
          a.userData.update(frame.t,p.walking,Boolean(frame.crouch));
          const height=frame.crouch ? .66 : 1;
          s.position.set(p.x+.27*height,.047,p.z-.16*height);s.scale.x=height;
          gear.bag.position.y=heights[i]*.63*height;
          gear.bag.rotation.z=p.swing*.75;
          gear.bag.rotation.x=p.swing*.44-.04;
          gear.harness.visible=Boolean(frame.strapped);
        });
        camera.position.fromArray(c.eye);camera.lookAt(...c.target);
        camera.left=-c.half*c.aspect;camera.right=c.half*c.aspect;
        camera.top=2*c.center*c.half;camera.bottom=camera.top-2*c.half;
        camera.updateProjectionMatrix();renderer.render(scene,camera);
      }
      function close(){
        art.dispose?.();
        // Kid materials and the original contact-shadow geometry are shared by other scenes.
        for(const gear of equipment){
          gear.bag.traverse(m=>{if(m.isMesh)m.geometry.dispose();});
          gear.material.dispose();
        }
        rigs.forEach(rig=>rig?.traverse(m=>{if(m.isMesh)m.geometry.dispose();}));
        sole.dispose();shadowTexture.dispose();shadowMaterial.dispose();renderer.dispose();
        queueMicrotask(()=>{if(!canvas.isConnected)renderer.forceContextLoss();});
      }
      return {mode:'3d',canvas,resize,paint,close};
    }catch(_){
      art?.dispose?.();renderer?.dispose();return null;
    }
  }

  // The painted mode projects the very same coordinates, including the shoulder
  // pouches, strap station, charcoal-colored ash and partly open brick firing chamber.
  function paperView(initial) {
    let canvas=initial,g=canvas.getContext('2d');
    if(!g){
      canvas=initial.cloneNode(false);initial.replaceWith(canvas);g=canvas.getContext('2d');
    }
    let w=1,h=1,k=1,ox=0,oy=0,oz=0,rx=1,rz=0,ux=0,uy=1,uz=0,cy=0;
    function resize(width,height) {
      w=width;h=height;const d=dpr();
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);g.setTransform(d,0,0,d,0,0);
    }
    function project(x,y,z){
      return [w/2+((x-ox)*rx+(z-oz)*rz)*k,cy-((x-ox)*ux+(y-oy)*uy+(z-oz)*uz)*k];
    }
    function line(points,color,width=0){
      g.beginPath();points.forEach((v,i)=>g[i?'lineTo':'moveTo'](...project(...v)));
      if(width){g.strokeStyle=color;g.lineWidth=Math.max(.65,width*k);g.lineCap='round';g.lineJoin='round';g.stroke();}
      else{g.closePath();g.fillStyle=color;g.fill();}
    }
    function oval(x,y,z,a,b,color){
      const [sx,sy]=project(x,y,z);g.beginPath();g.ellipse(sx,sy,a*k,b*k,0,0,TAU);g.fillStyle=color;g.fill();
    }
    function slab(x,y,z,a,b,height,front,side,top){
      line([[x,y,z+b],[x+a,y,z+b],[x+a,y+height,z+b],[x,y+height,z+b]],front);
      line([[x+a,y,z],[x+a,y,z+b],[x+a,y+height,z+b],[x+a,y+height,z]],side);
      line([[x,y+height,z],[x+a,y+height,z],[x+a,y+height,z+b],[x,y+height,z+b]],top);
    }
    function way(points,width,color){
      const plus=[],minus=[];
      points.forEach(([x,z],i)=>{
        const last=points[Math.max(i-1,0)],next=points[Math.min(i+1,points.length-1)];
        const dx=next[0]-last[0],dz=next[1]-last[1],d=Math.hypot(dx,dz)||1;
        plus.push([x-dz*width/d,.025,z+dx*width/d]);
        minus.push([x+dz*width/d,.025,z-dx*width/d]);
      });
      line([...plus,...minus.reverse()],color);
    }
    function rock(x,y,z,r,tint){
      line([[x-r,y,z],[x-r*.66,y+r*.53,z+.09],[x+.13*r,y+r*.71,z-.02],[x+r,y+r*.20,z],[x+r*.61,y,z+.30*r]],tint);
      line([[x-r,y,z],[x+r*.61,y,z+.30*r],[x+.10*r,y+r*.56,z+.12],[x-r*.62,y+r*.50,z+.09]],'#a48e72');
    }
    const kilnColors=['#995f49','#a7684c','#8a5946','#ac7254','#a3664a','#ac7457'];
    function furnace(){
      const x=4.70,z=-7.30,y=-.70;
      // Sum of curved brick courses; each brick is a separate solid face on the domed oven.
      const n=22,rows=12;
      for(let j=0;j<rows;j++){
        const v=j/rows,v2=(j+1)/rows,r=1.55-.87*v*v,r2=1.55-.87*v2*v2;
        for(let i=0;i<n;i++){
          const a=(i+.50*(j%2))*TAU/n,b=a+TAU/n-.014;
          if(Math.cos(a+TAU/(2*n))<-.32)continue;
          const pt=(theta,R,Y)=>[x+R*Math.sin(theta),Y,z+R*Math.cos(theta)];
          const near=Math.cos(a+TAU/(2*n));
          line([pt(a,r,y+2.90*v),pt(b,r,y+2.90*v),pt(b,r2,y+2.90*v2-.018),pt(a,r2,y+2.90*v2-.018)],
            near<.18?'#805646':kilnColors[(i*7+j*5)%kilnColors.length]);
        }
      }
      oval(x,2.19,z,.69,.19,'#bc916e');oval(x,2.21,z,.49,.126,'#554a3a');
      const arch=[],front=-5.80,rr=.45;
      arch.push([x-rr,y,front],[x-rr,y+.58,front]);
      for(let j=0;j<=16;j++){const a=Math.PI-j*Math.PI/16;arch.push([x+rr*Math.cos(a),y+.58+rr*Math.sin(a),front+.018]);}
      arch.push([x+rr,y,front]);
      line(arch,'#493c32');
      for(let j=0;j<11;j++) {
        const a=j*Math.PI/11+.016,b=(j+1)*Math.PI/11-.016;
        const q=(angle,r)=>[x+Math.cos(angle)*r,y+.58+Math.sin(angle)*r,front+.045];
        line([q(a,.45),q(b,.45),q(b,.62),q(a,.62)],j%2?'#b38562':'#b99772');
      }
      for(const sign of [-1,1])for(let j=0;j<3;j++)slab(x+(sign<0?-.62:.45),y+j*.18,front-.01,.17,.05,.16,'#a7805f','#956f54','#b59069');
      line([[x-.36,y+.035,front],[x-.12,y+.06,front],[x+.13,y+.026,front],[x+.33,y+.053,front]],'#97694b',.049);
      const ashX=6.80,ashZ=-5.72;
      const pile=[[ashX-.81,y+.025,ashZ-.20],[ashX-.53,y+.13,ashZ-.19],[ashX-.24,y+.27,ashZ-.13],[ashX+.09,y+.33,ashZ-.10],[ashX+.28,y+.25,ashZ-.06],[ashX+.50,y+.21,ashZ-.10],[ashX+.80,y+.04,ashZ+.06],[ashX+.52,y+.02,ashZ+.30],[ashX-.38,y+.02,ashZ+.27]];
      line(pile,'#7b776c');
      line([pile[0],pile[1],pile[2],pile[3],pile[4],[ashX+.24,y+.10,ashZ+.10],[ashX-.54,y+.05,ashZ+.07]],'#9f9b8d');
      for(let j=0;j<35;j++){
        const a=j*2.39996,r=.17+.53*Math.sqrt(j/34),xx=Math.cos(a)*r;
        oval(ashX+xx,y+.032+(.23*(1-r/.73)),ashZ+.33*r*Math.sin(a),.016+(j%3)*.015,.01+(j%3)*.005,j%3?'#848274':'#b1ad9e');
      }
    }
    function kitSites() {
      const tx=-2.13,tz=.71;
      for(const dx of [-.55,.54]) {
        line([[tx+dx,0,tz],[tx+dx,1.38,tz]],'#7b5c3d',.065);
        line([[tx+dx,1.38,tz],[tx+dx+.34,0,tz+.27]],'#ae9470',.025);
      }
      line([[tx-.78,1.34,tz+.20],[tx-.68,1.58,tz-.82],[tx+.70,1.49,tz-.78],[tx+.77,1.36,tz+.25]],'#b59770');
      line([[tx-.78,1.34,tz+.20],[tx+.77,1.36,tz+.25],[tx+.73,1.21,tz+.24],[tx-.75,1.22,tz+.20]],'#8f7353');
      slab(tx-.68,0,tz-.72,.46,.40,.50,'#896449','#72543d','#b2916a');
      const bx=-4.80,bz=-.52;
      for(const x of [bx-.42,bx+.40])for(const z of [bz-.22,bz+.20])line([[x,0,z],[x,.65,z]],'#876c4d',.073);
      slab(bx-.56,.60,bz-.29,1.12,.56,.10,'#967753','#806647','#b69970');
      for(const dx of [-.25,.09]){
        const [x,y]=project(bx+dx,.72,bz+.06);g.beginPath();
        g.ellipse(x,y,k*.13,k*.052,-.17,0,TAU);g.strokeStyle='#6d4e34';g.lineWidth=Math.max(1,k*.035);g.stroke();
      }
      for(const [x,z] of [[3.9,-1.9],[-3.3,-3.0]]){
        slab(x-.42,.008,z-.21,.84,.40,.069,'#a5926d','#978464','#c1ae88');
        line([[x-.46,.02,z-.3],[x-.46,.60,z-.3]],'#947957',.043);
      }
    }
    function traveller(p,i,frame) {
      const at=project(p.x,0,p.z),height=heights[i]*(frame.crouch ? .69 : 1);
      const bob=p.walking ? -.021*Math.abs(Math.sin(frame.t*7+i)) : 0;
      g.save();g.translate(...at);g.scale(k*height,k*height);
      const garments=[['#368f83','#af8357'],['#ce795f','#748f9e'],['#626e9a','#cbb992']];
      const dir=Math.sin(p.heading),back=Math.cos(p.heading)<-.1;
      const through=p.walking ? .055*Math.sin(frame.t*7.4+i) : 0;
      function oval(x,y,a,b,tint,tilt=0){g.fillStyle=tint;g.beginPath();g.ellipse(x,y,a,b,tilt,0,TAU);g.fill();}
      function stitch(x,y,xx,yy,tint,size){g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.strokeStyle=tint;g.lineWidth=size;g.lineCap='round';g.stroke();}
      oval(.09,-.008,.245,.055,'#67573e50',-.15);
      g.translate(0,bob);
      for(const sign of [-1,1]){
        stitch(sign*.058,-.41,sign*.066+sign*through,-.054,garments[i][1],.060);
        oval(sign*.067+sign*through,-.039,.058,.031,i===1?'#cb9854':'#866b50');
      }
      g.fillStyle=garments[i][0];g.beginPath();g.moveTo(-.121,-.73);g.lineTo(.12,-.73);g.lineTo(.136,-.375);g.lineTo(-.132,-.375);g.closePath();g.fill();
      stitch(.096,-.68,.147+through*.35,-.445,'#ac805c',.047);
      oval(dir*.014,-.833,.103,.119,'#b58a67');oval(dir*.006,-.92,.112,.064,'#554238');
      if(back)oval(0,-.843,.093,.095,'#554238');
      else oval(.037+dir*.026,-.842,.011,.011,'#413a31');
      const [leather,flap,trim]=colors[i];
      g.save();g.translate(-.105,-.61);g.rotate(p.swing*.7);
      stitch(0,-.042,-.023,.10,'#66543a',.021);
      g.fillStyle=leather;g.fillRect(-.114,.064,.17,.177);
      g.fillStyle=flap;g.fillRect(-.123,.062,.18,.061);
      if(frame.strapped){
        stitch(-.109,.074,.047,.222,trim,.025);
        stitch(.041,.077,-.10,.221,trim,.025);
      }else stitch(-.031,.104,-.031,.15,trim,.022);
      g.restore();g.restore();
    }
    function paint(frame,actors,c) {
      [ox,oy,oz]=c.target;
      const dx=c.eye[0]-ox,dy=c.eye[1]-oy,dz=c.eye[2]-oz,flat=Math.hypot(dx,dz),dist=Math.hypot(flat,dy);
      rx=dz/flat;rz=-dx/flat;ux=-dx*dy/(flat*dist);uy=flat/dist;uz=-dz*dy/(flat*dist);
      k=h/(2*c.half);cy=h*c.center;
      const sky=g.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#9cafa8');sky.addColorStop(1,'#d8bf98');g.fillStyle=sky;g.fillRect(0,0,w,h);
      line([[-38,-.70,-26],[38,-.70,-26],[38,-.70,12],[-38,-.70,12]],'#beac84');
      for(let j=0;j<8;j++){
        const x=-16+j*5.45,z=-14-(j%3)*2.7;
        slab(x,-.70,z,1.8+.33*(j%3),1.2,1.65,'#b59c7a','#a38a6c','#cab18d');
        line([[x-.25,-.63,z+.49],[x+.60,-.57,z+.64]],'#c0a884',.081);
      }
      line([[-14,-.69,-10],[-7,-.69,-12],[.2,-.69,-10],[10,-.69,-10.8],[16,-.69,-8.5],[16,-.69,-7.9],[10,-.69,-10.12],[0,-.69,-9.25],[-7,-.69,-11.4],[-14,-.69,-9.37]],'#ccb68f');
      // A shaded brickmakers' shed stands beyond the oven, as it does in the 3D view.
      slab(.95,-.70,-12.55,8.75,1.70,2.29,'#b49b7c','#967d66','#c8b18b');
      for(let i=0;i<6;i++){
        const x=1.55+i*1.39;
        line([[x,.52,-10.84],[x+.39,.52,-10.84],[x+.39,.91,-10.84],[x,.91,-10.84]],'#827362');
        line([[x,.52,-10.82],[x+.39,.52,-10.82]],'#c0a889',.040);
      }
      for(const x of [1.33,5.17,9.20]){
        line([[x,-.70,-10.11],[x,1.54,-10.11]],'#8b745b',.074);
      }
      line([[1.09,1.50,-10.06],[9.46,1.50,-10.06]],'#927b61',.103);
      for(let i=0;i<46;i++){
        const x=1.12+i*.18;
        line([[x,1.53,-10.04],[x+.075,1.71,-10.92]],i%3?'#b39a75':'#a18a6d',.052);
      }
      for(let i=0;i<111;i++){
        const xx=1.00+((i*2.367)%9.6),zz=-10.1+((i*1.549)%5.08);
        oval(xx,-.685,zz,.018+(i%4)*.03,.012+(i%3)*.006,i%5?'#baa17e':'#d0b48e');
      }
      oval(4.87,-.677,-7.13,1.69,.58,'#856b5540');
      for(const x of [1.1,2.85,8.33,9.52]){
        for(let j=0;j<4;j++)for(let i=0;i<3-(j===3?1:0);i++)
          slab(x+i*.38+(j%2)*.13,-.68+j*.165,-8.97,.36,.53,.144, j%2?'#ae8162':'#ad775a','#906a53','#bf9271');
      }
      furnace();
      const border=[[-19,-4.35],[-6,-4.03],[-3.2,-4.41],[-.4,-4.02],[2.45,-3.87],[5.07,-3.82],[8.65,-4.44],[17,-4.35]];
      for(let i=1;i<border.length;i++){
        const [a,b]=border[i-1],[x,z]=border[i];
        line([[a,0,b],[x,0,z],[x,-.70,z-.24],[a,-.70,b-.23]],i%2?'#a89270':'#ad9976');
      }
      line([...border.map(([x,z])=>[x,0,z]),[17,0,16],[-19,0,16]],'#cdb591');
      const ground=[...trail];way(ground,.56,'#dfc59d');
      way([[-4.8,4],[-5.0,2.23],[-4.6,.10]],.26,'#d9bd96');
      way([[-1,2.2],[-1.8,.20],[-2.88,-1.58],[-3.3,-3]],.23,'#dbc19a');
      for(let j=0;j<108;j++){
        const x=Math.sin(j*7.86)*10+.72*Math.sin(j),z=-3.61+((j*2.176)%9.5);
        oval(x,.026,z,.030+(j%4)*.031,.012+(j%3)*.006,j%4?'#bba27e':'#dac29e');
      }
      for(const [x,z,r] of [[1.65,.46,.71],[2.12,2.04,.73],[1.14,.54,.37],[2.48,2.23,.44],[-3.85,-2.76,.51],[-5.77,.50,.44],[4.57,.41,.37]])
        rock(x,0,z,r,'#c6b18d');
      kitSites();
      if(c.shot==='walk'||c.shot==='high'){
        actors.map((p,i)=>({p,i})).sort((a,b)=>a.p.z-b.p.z).forEach(({p,i})=>traveller(p,i,frame));
      }
      if(frame.mode==='after'){
        for(let j=0;j<75;j++){
          const tt=(j*.137+frame.t*(.076+(j%4)*.014))%1;
          const x=3+((j*1.273)%5.7)+tt*.31+.067*Math.sin(frame.t+j),z=-8.50+(j*2.424)%2.45;
          oval(x,2.9-tt*3.51,z,.013+(j%3)*.006,.008+(j%3)*.003,'#77736a99');
        }
      }
    }
    return {mode:'map',canvas,resize,paint,close(){}};
  }

  function create(canvas) {
    let view;
    try {view=webView(canvas);} catch(_) {view=null;}
    view ||= paperView(canvas);
    const party=[{},{}],motion=[0,0,0];
    let w=1,h=1,lastT=null,lastX=0,lastZ=0,anchorX=0,anchorZ=0,lastShot=null,closed=false;
    function resize(){
      if(closed)return;
      w=Math.max(1,view.canvas.clientWidth);h=Math.max(1,view.canvas.clientHeight);view.resize(w,h);
    }
    function draw(frame){
      if(closed)return;
      if(w<2||h<2)resize();
      const {x,z,t}=frame;
      const fresh=lastT===null||t<lastT||Math.hypot(x-lastX,z-lastZ)>4;
      const dt=fresh?0:clamp(t-lastT,0,.14);
      if(fresh){
        party.forEach((p,i)=>Object.assign(p,{x:x-.52*(i+1),z:z+.43,heading:frame.heading||0,walking:false}));
      }
      const hero={x,z,heading:frame.heading||0,walking:Boolean(frame.walking)};
      let leader=hero;
      for(const actor of party){
        const dx=leader.x-actor.x,dz=leader.z-actor.z,dist=Math.hypot(dx,dz);
        actor.walking=dist>.87;
        if(actor.walking){
          const distance=Math.min(dist-.86,dt*4.6);
          actor.x+=dx*distance/dist;actor.z+=dz*distance/dist;actor.heading=Math.atan2(dx,dz);
        }
        leader=actor;
      }
      const actors=[hero,...party];
      actors.forEach((p,i)=>{
        motion[i]=mix(motion[i],p.walking?1:0,(fresh?1:Math.min(1,dt*12)));
        p.swing=frame.strapped?0:motion[i]*(.55*Math.sin(t*9.2+.67*i));
      });
      const shot=frame.high?'high':frame.mode==='watch'||frame.mode==='after'?'workshop':'walk';
      let target,eye,half,center;
      const aspect=w/h;
      if(shot==='workshop'){
        target=[5.44,.90,-6.72];eye=[9.83,13.42,15.82];
        half=Math.max(2.58,2.78/aspect);center=.50;
      }else if(shot==='high'){
        target=[1.25,.14,-2.65];eye=[-1.75,14.04,13.46];
        half=Math.max(4.83,5.9/aspect);center=.48;
      }else{
        const blend=fresh||lastShot!=='walk'?1:1-Math.exp(-dt*7);
        anchorX=mix(anchorX,x+.16,blend);anchorZ=mix(anchorZ,z-1.04,blend);
        target=[anchorX,.40,anchorZ];eye=[anchorX,8.9,anchorZ+11];
        half=Math.max(3.38,2.62/aspect);center=.46;
      }
      view.paint(frame,actors,{shot,target,eye,half,center,aspect});
      lastT=t;lastX=x;lastZ=z;lastShot=shot;
    }
    function close(){if(!closed){closed=true;view.close();}}
    resize();return {mode:view.mode,draw,resize,close};
  }
  window.KilnStage={create};
})();
