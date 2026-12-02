/* 출 9:1–7. 빈 우리와 살아 있는 가축은 마을길 어느 쪽에서 보아도 이미 그 상태다.
   근거 사진: palace-watch/halter.jpg, cattle.jpg. 도구와 길의 표식은 탐험대의 놀이 소품. */
(function () {
  'use strict';
  const tau = Math.PI * 2;
  const start = {x:-2.9, z:1.1};
  const patrolOrigin = {x:.2, z:3.25};
  const places = [
    {id:'west', x:-4.7, z:-.1, range:1.9},
    {id:'east', x:4.8, z:-.1, range:1.9},
    {id:'bench', x:0, z:1, range:1.19},
    {id:'water', x:1.9, z:-1.5, range:1.13},
    {id:'strap', x:-6.6, z:1.9, range:.93},
    {id:'lookout', x:5.95, z:2.45, range:1.02}
  ];
  const photoTargets = {
    west:{x:-4.99, y:.91, z:-1.93, rx:1.52, rz:.89},
    east:{x:4.85, y:.86, z:-2.28, rx:1.69, rz:.83}
  };
  const shadows = [
    [-5.0,-1.95,1.13,.62],[-4.22,-5.09,2.3,1.0],[-3.35,-2.71,1.7,.88],
    [4.43,-2.53,2.03,.96],[5.76,-1.67,1.26,.65],[6.99,-4.15,1.71,.82],
    [5.6,-3.79,.7,.48],[-.12,-.17,1.68,.83],[1.98,-2.91,1.6,.98]
  ];

  function allows(x,z) {
    // The player can circle the workshop and both viewpoints while the pens remain behind their fences.
    if (x < -2.25 && z < -1.22 || x > 3.14 && z < -1.13) return false;
    if (x > -.89 && x < .67 && z > -.71 && z < .32) return false;
    if (x > 1.20 && x < 2.71 && z < -2.27) return false;
    return true;
  }

  function terrain() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 768;
    const ctx = canvas.getContext('2d'), rng = window.BO3D._modelKit.rng(907);
    const px = x => (x + 20) * 25.6, pz = z => (z + 15) * 25.6;
    const pastureEdge = z => 2.14 + .39 * Math.cos(z * .63) - .075 * z;
    const ground = ctx.createLinearGradient(0,0,256,768);
    ground.addColorStop(0,'#a59471'); ground.addColorStop(.52,'#bc9468'); ground.addColorStop(1,'#c8ac7d');
    ctx.fillStyle = ground; ctx.fillRect(0,0,1024,768);
    ctx.beginPath(); ctx.moveTo(px(pastureEdge(-15)),0);
    for (let z = -15; z <= 15; z += .2) ctx.lineTo(px(pastureEdge(z)),pz(z));
    ctx.lineTo(1024,768); ctx.lineTo(1024,0); ctx.closePath();
    const grass = ctx.createLinearGradient(0,0,0,768);
    grass.addColorStop(0,'#7e905e'); grass.addColorStop(.49,'#96a668'); grass.addColorStop(1,'#b3ab78');
    ctx.fillStyle = grass; ctx.fill();

    function line(points,color,width) {
      ctx.strokeStyle=color; ctx.lineWidth=width*25.6; ctx.lineJoin='round'; ctx.lineCap='round';
      ctx.beginPath();
      points.forEach(([x,z],i)=>i ? ctx.lineTo(px(x),pz(z)) : ctx.moveTo(px(x),pz(z)));
      ctx.stroke();
    }
    const paths = [
      {w:1.48, p:[[-13,.84],[-6.5,.93],[-4.7,-.07],[-2.9,.99],[-1.6,1.28],[.6,.96],[1.7,.4],[3.3,.38],[4.84,-.13],[6.62,.13],[12,-.73]]},
      {w:.82, p:[[-7.6,2.65],[-6.6,1.9],[-5.36,1.46],[-4.7,-.07]]},
      {w:.95, p:[[.66,.97],[1.28,-.08],[1.91,-1.5],[2.59,-1.00],[3.3,.38]]},
      {w:.76, p:[[3.3,.38],[4.20,1.52],[5.95,2.45],[6.34,1.81],[6.62,.13]]},
      {w:1.32, p:[[-10,4.45],[-4.6,3.3],[-1.6,3.25],[2.50,3.25],[5.95,2.45],[10,1.87]]}
    ];
    ctx.shadowColor='rgba(131,108,71,.29)'; ctx.shadowBlur=5;
    for (const {w,p} of paths) { line(p,'#bba27a',w+.20); line(p,'#cbb28d',w); }
    ctx.shadowBlur=0;
    for (const offset of [-.35,.35]) line([[-10,4.45],[-4.6,3.28],[-1.6,3.25],[2.5,3.25],[5.95,2.45],[10,1.87]]
      .map(([x,z])=>[x,z+offset]),'rgba(132,104,74,.34)',.064);

    // Brush-sized flecks at the edges break up the uniform contour of well-trodden ground.
    for (const {w,p} of paths) for (let j=1; j<p.length; j++) {
      const [ax,az]=p[j-1],[bx,bz]=p[j],dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
      for (let k=0; k<length*28; k++) {
        const t=rng(),off=(k%2?1:-1)*w*(.41+rng()*.24);
        const cx=ax+t*dx-off*dz/length,cz=az+t*dz+off*dx/length;
        ctx.fillStyle=k%3?'rgba(209,182,142,.53)':'rgba(151,131,88,.22)';
        ctx.beginPath(); ctx.ellipse(px(cx),pz(cz),1.2+rng()*4,.7+rng()*1.9,rng()*.38,0,tau);ctx.fill();
      }
    }
    for (let i=0; i<5700; i++) {
      const x=rng()*40-20, z=rng()*30-15;
      ctx.fillStyle = i%3 ? 'rgba(240,218,166,.21)' : 'rgba(77,68,48,.19)';
      ctx.fillRect(px(x),pz(z),.46+rng()*2.8,.47+rng()*1.46);
    }
    // Dry straw and old hoof impressions lead to the empty stall; fresh grass clusters fill the eastern fold.
    for (let i=0; i<310; i++) {
      const x=-8.6+rng()*6.3, z=-5.44+rng()*4.15;
      line([[x,z],[x+.03+rng()*.20,z+.02-rng()*.10]],i%3?'#c9ab76':'#aa8b60',.022);
    }
    for (let i=0; i<30; i++) {
      const x=-6.7+i*.074+.17*Math.sin(i*.33), z=-5.37+i*.12+(i%2)*.1;
      for (const side of [-1,1]) {
        ctx.beginPath(); ctx.ellipse(px(x+side*.026),pz(z),.56,1.57,side*.22-.34,0,tau);
        ctx.fillStyle='rgba(96,77,53,.49)'; ctx.fill();
      }
    }
    for (let i=0; i<760; i++) {
      const x=3+rng()*16,z=-12+rng()*10.6;
      line([[x-.07,z+.04],[x,z],[x+.05,z-.062]],i%3?'rgba(76,100,51,.37)':'rgba(205,199,134,.62)',.026);
    }
    const tex = new window.THREE.CanvasTexture(canvas); tex.encoding = window.THREE.sRGBEncoding; return tex;
  }

  function woodFence(h,b,corners,height) {
    const {point,rod}=h;
    const posts=[];
    for (let i=1;i<corners.length;i++) {
      const [x,z]=corners[i-1], [nx,nz]=corners[i];
      const count=Math.ceil(Math.hypot(nx-x,nz-z)/1.35);
      for (let j=0;j<count;j++) posts.push([x+(nx-x)*j/count,z+(nz-z)*j/count]);
    }
    posts.push(corners[corners.length-1]);
    posts.forEach(([x,z],i)=>{
      const top=height*(.96+.047*Math.sin(i*2.43)), lean=.042*Math.sin(i+.49);
      rod(b,'#785539',point(x,0,z),point(x+lean,top,z-.026),.074);
      if (i===0) return;
      const [lx,lz]=posts[i-1];
      for (const level of [.40,.76]) {
        rod(b,level>.5?'#b19062':'#a07a50',point(lx,height*level,lz+.023),point(x,top*level,z+.023),.049);
        rod(b,'#d4b27d',point(x-.054,top*level-.038,z+.070),point(x+.058,top*level+.048,z+.065),.022);
      }
    });
  }

  function emptyHalter(h,b,x,y,z,scale) {
    const {rod,point}=h;
    const outline=[[-.06,.04],[-.145,-.22],[-.218,-.53],[-.18,-.77],[-.08,-.87],[.085,-.84],
      [.19,-.67],[.183,-.46],[.09,-.22],[.056,.04]];
    function leather(path,radius,color) {
      for (let i=1;i<path.length;i++) {
        const at=([a,v])=>point(x+a*scale,y+v*scale,z+.041*Math.cos(v*4)*scale);
        rod(b,color,at(path[i-1]),at(path[i]),radius*scale);
      }
    }
    leather(outline,.038,'#62402d');
    leather([[-.165,-.44],[-.02,-.51],[.168,-.49]],.029,'#875e37');
    leather([[-.07,-.05],[-.26,-.26],[-.303,-.55],[-.36,-.64]],.025,'#947049');
    leather([[.097,-.20],[.150,-.216],[.161,-.306],[.117,-.317],[.097,-.20]],.016,'#d7ad68');
  }

  function westernFold(h,b) {
    const {box,rod,point,pot}=h;
    woodFence(h,b,[[-8.36,-1.68],[-8.16,-5.30],[-5.14,-5.44],[-2.48,-5.21],[-2.42,-2.83]],1.04);
    woodFence(h,b,[[-8.36,-1.68],[-6.46,-1.59]],.82);
    woodFence(h,b,[[-4.96,-1.92],[-3.50,-1.97],[-2.56,-2.12]],.95);
    rod(b,'#63472f',point(-5.04,.03,-1.99),point(-4.96,1.68,-1.99),.112);
    rod(b,'#b08a59',point(-5.01,1.45,-2.00),point(-5.0,1.48,-1.65),.064);
    emptyHalter(h,b,-5.00,1.54,-1.61,1.20);

    // Open-sky shelter with intervals between the reeds. No animals in or behind the empty pen.
    for (const x of [-7.67,-5.08]) for (const z of [-5.15,-3.67]) {
      rod(b,'#72513a',point(x,.006,z),point(x+.044,2.02,z-.022),.081);
    }
    for (const z of [-5.15,-4.40,-3.67])
      rod(b,'#765439',point(-7.86,2.02,z),point(-4.87,2.02,z),.089);
    for (let i=0;i<31;i++) {
      const x=-7.91+i*.104,y=2.10+.027*Math.sin(i*.9);
      rod(b,i%4===2?'#ae8e59':'#cbae76',point(x,y+.08,-5.35),point(x+.04,y,-3.50+.055*Math.sin(i)),.054);
    }
    const tx=-3.41,tz=-2.84;
    box(b,'#715b47',tx,.20,tz,1.54,.26,.55);
    for (const edge of [-1,1]) {
      box(b,'#be9e78',tx,.385,tz+edge*.297,1.70,.46,.11,edge*.084);
      box(b,'#ad8b69',tx+edge*.783,.37,tz,.14,.43,.61);
    }
    pot(b,-7.34,-3.91,.81,'#ad7651');
    pot(b,-7.40,-4.58,.62,'#c08d62');
  }

  function wheel(h,b,x,y,z,r) {
    const {rod,point,orb}=h;
    for (let i=0;i<16;i++) {
      const a=i*tau/16,c=(i+1)*tau/16;
      const at=ang=>point(x+r*Math.cos(ang),y+r*Math.sin(ang),z);
      rod(b,i%4?'#bb8a4b':'#9c7244',at(a),at(c),r*.117);
      if (i%2===0) rod(b,'#aa8050',point(x,y,z),at(a),r*.064);
    }
    orb(b,'#725742',x,y,z,r*.21,r*.21,r*.17);
    rod(b,'#d1a469',point(x+r*.62,y+r*.38,z),point(x+r*.62,y+r*.38,z+.14),.046);
  }

  // A folding survey mat and the team's tripod identify a photo stop from either approach.
  function photoStation(h,b,stop,side) {
    const {x,z}=stop, {box,rod,point,add,unitRod}=h;
    const shell='#244c51', stripe='#f4c856', face='#407b7c';
    box(b,shell,x,.036,z,1.80,.065,1.20);
    box(b,face,x,.073,z,1.65,.027,1.05);
    for (const dx of [-.78,.78]) for (const dz of [-.47,.47]) {
      const sx=Math.sign(dx),sz=Math.sign(dz);
      box(b,stripe,x+dx-sx*.124,.098,z+dz,.32,.016,.071);
      box(b,stripe,x+dx,.098,z+dz-sz*.107,.071,.016,.27);
    }
    for (const dx of [-.22,.22]) {
      box(b,'#dce5ca',x+dx,.098,z+.027,.123,.018,.233,0,-Math.sign(dx)*.15);
      box(b,'#dce5ca',x+dx,.098,z+.206,.111,.018,.068);
    }
    // The viewfinder faces the player. The cylindrical lens on the far side points into the pen.
    const cx=x+side*1.15,cz=z+.33;
    for (let i=0; i<3; i++) {
      const ang=tau*i/3+.40;
      const foot=point(cx+.31*Math.cos(ang),.034,cz+.31*Math.sin(ang));
      rod(b,shell,foot,point(cx,.69,cz),.039);
      rod(b,stripe,foot,point(foot.x*.85+cx*.15,.14,foot.z*.85+cz*.15),.039);
    }
    box(b,shell,cx,.75,cz,.125,.24,.12);
    box(b,shell,cx,.981,cz,.64,.38,.24);
    box(b,stripe,cx,1.18,cz,.66,.067,.257);
    box(b,shell,cx+.14,1.247,cz,.183,.092,.17);
    box(b,'#90d0cb',cx-.025,.993,cz+.129,.354,.207,.019);
    box(b,'#315f63',cx-.024,.993,cz+.144,.134,.091,.015);
    box(b,stripe,cx+.218,1.011,cz+.135,.056,.063,.019);
    add(b,unitRod,shell,cx,.99,cz-.156,.126,.20,.126,Math.PI/2);
  }

  function yardTools(h,b) {
    const {point,box,rod,orb,pot}=h;
    // The two braces hold the timing wheel upright in the team's workbench.
    for (const x of [-.77,.44]) for (const z of [-.43,.17]) {
      box(b,'#815e3e',x,.29,z,.108,.58,.105);
    }
    box(b,'#9b744a',-.15,.59,-.13,1.51,.14,.81);
    for (let i=0;i<5;i++) box(b,i%2?'#c09965':'#d4b07e',-.15,.675,-.47+i*.16,1.50,.042,.15);
    box(b,'#76583b',.02,1.03,-.30,.114,.74,.11);
    rod(b,'#986a40',point(-.30,.72,-.29),point(.023,1.28,-.29),.057);
    wheel(h,b,.022,1.23,-.17,.394);
    rod(b,'#cfb783',point(-.34,1.28,-.16),point(-.40,.76,-.14),.024);
    orb(b,'#8c745b',-.40,.72,-.14,.110,.10,.093);

    // Distinct stone water point sits north of the wheel, outside the east pasture.
    const x=1.99,z=-2.88;
    for (let row=0;row<2;row++) for (let i=0;i<11;i++) {
      const a=(i+row*.5)*tau/11;
      box(b,i%3===0?'#928676':'#b3a892',x+.58*Math.sin(a),.17+row*.28,z+.58*Math.cos(a),
        .378,.264,.217,0,a);
      if (row===1) box(b,'#dfd0af',x+.59*Math.sin(a),.622,z+.59*Math.cos(a),.378,.082,.252,0,a);
    }
    orb(b,'#507f80',x,.408,z,.489,.030,.489);
    orb(b,'#a9c6b3',x-.116,.438,z+.154,.138,.007,.035);
    for (const dx of [-.63,.63]) rod(b,'#7e5e40',point(x+dx,.04,z-.12),point(x+dx,1.70,z-.12),.065);
    rod(b,'#9e7951',point(x-.73,1.68,z-.12),point(x+.74,1.68,z-.12),.082);
    wheel(h,b,x+.19,1.63,z-.04,.149);
    rod(b,'#caab75',point(x+.32,1.65,z-.045),point(x+.32,1.15,z+.038),.026);
    const bucket=new h.T.LatheGeometry([[.102,0],[.155,.228],[.165,.25],[.136,.25],[.125,.036]]
      .map(([r,y])=>new h.T.Vector2(r,y)),12);
    h.add(b,bucket,'#a5754b',x+.32,.75,z+.038,1,1,1);bucket.dispose();
    for (const side of [-1,1]) rod(b,'#694e39',point(x+.32+side*.15,.98,z+.038),point(x+.32,1.15,z+.038),.022);
    pot(b,x+.99,z+.1,.64,'#a97152');

    // A rolled strap is tucked under a reed mat at the edge of the luggage road.
    const sx=-6.75,sz=2.12;
    for (let i=0;i<9;i++) rod(b,'#c6a677',point(sx-.49,.054,sz-.29+i*.071),point(sx+.51,.059,sz-.26+i*.071),.042);
    for (let i=0;i<18;i++) {
      const a=i*tau/18,c=(i+1)*tau/18;
      const at=ang=>point(sx+.24*Math.cos(ang),.121,sz+.16*Math.sin(ang));
      rod(b,'#835130',at(a),at(c),.039);
    }
    rod(b,'#96643c',point(sx+.23,.123,sz-.04),point(sx+.41,.105,sz+.18),.038);
    box(b,'#d3a65c',sx+.41,.12,sz+.176,.10,.035,.066);
    // Low flagstones form the shortcut lookout with an unobstructed view over the calf.
    for (let j=0;j<3;j++) box(b,j%2?'#b89e73':'#c9b187',6.32,.06+j*.05,2.54-j*.22,1.24-j*.08,.12+j*.055,.33);
    for (let i=0;i<3;i++) orb(b,['#a68b67','#b59a72','#c6ae89'][i],6.99,.08+i*.12,2.14,.24-i*.045,.11-i*.015,.19-i*.03);
    for (const [px,pz,size] of [[-1.15,3.98,.90],[-.54,4.19,.70],[2.71,3.99,.76]]) {
      orb(b,'#a4774d',px,size*.28,pz,size*.42,size*.28,size*.25);
      for (const sign of [-1,1]) box(b,'#d5b47b',px+sign*size*.17,.26*size,pz,.066,size*.45,size*.46);
    }
  }

  function build(h) {
    const {T,kit,point,box,orb,rod,tri,palm,adobe,person}=h;
    const b=new kit.Builder(), rng=kit.rng(905);
    westernFold(h,b);
    yardTools(h,b);
    photoStation(h,b,places.find(p=>p.id==='west'),-1);
    photoStation(h,b,places.find(p=>p.id==='east'),1);
    // The eastern fold is open toward the lens. Low hedges steer the eye to the live herd.
    woodFence(h,b,[[3.08,-2.91],[3.12,-5.50],[6.25,-5.70],[9.22,-5.45],[9.22,-2.05]],.76);
    woodFence(h,b,[[3.08,-2.91],[3.43,-1.63]],.70);
    woodFence(h,b,[[6.57,-1.62],[8.45,-1.48]],.64);
    for (const gx of [3.43,6.57]) {
      box(b,'#805f42',gx,.50,-1.62,.18,1.0,.19);
      box(b,'#cdb18a',gx,.90,-1.62,.208,.095,.218);
    }
    person(b,5.60,-3.79,.44,false);
    rod(b,'#a57450',point(5.44,.94,-3.77),point(5.37,.77,-3.65),.051);
    orb(b,'#6a5141',5.60,1.135,-3.68,.133,.099,.079);
    for (const dx of [-.060,.060]) orb(b,'#5a4237',5.60+dx,1.239,-3.65,.018,.013,.012);
    rod(b,'#805c3b',point(6.19,.014,-3.65),point(6.26,1.67,-3.68),.035);
    for (const [x,z,ht,seed] of [[-8.31,-5.62,4,36],[-2.5,-7.20,3.23,58],[3.04,-6.96,3.37,11],[8.5,-5.95,3.96,47],[11.40,.61,3.70,80]])
      palm(b,x,z,ht,seed);
    adobe(b,-4.00,-7.12,2.78,2.13,1.69,9);
    adobe(b,-1.06,-7.69,2.47,1.78,1.97,20);
    adobe(b,-10.15,-4.35,2.81,2.20,1.81,15);
    for (let i=0;i<260;i++) {
      const x=3.05+rng()*7.3,z=-6.53+rng()*5.14;
      const palette=['#657f43','#92a559','#9da866','#687f4e','#afad6d'];
      const tone=palette[Math.floor(rng()*palette.length)], size=.11+rng()*.18;
      for (let j=0;j<3;j++) {
        const a=rng()*tau, dx=Math.cos(a),dz=Math.sin(a);
        tri(b,tone,point(x-.042*dz,.014,z+.042*dx),point(x+.042*dz,.014,z-.042*dx),
          point(x+dx*size*.9,size*(.67+j*.12),z+dz*size*.9));
      }
    }
    // Distant reeds and bluffs frame the road without occupying either observation point.
    for (let i=0;i<40;i++) {
      const x=2.62+rng()*11,z=-7.25-rng()*1.28, height=.48+rng()*.51;
      rod(b,'#aca567',point(x,0,z),point(x+.072,height,z+.065),.015);
      orb(b,'#8e754d',x+.075,height,z+.064,.025,.11,.027);
    }
    for (let i=0;i<22;i++) {
      const x=-30+i*2.75,z=-13.7-rng()*1.7,ht=1.12+rng()*1.89;
      const left=point(x-2.77,-.03,z+.88), right=point(x+2.82,-.03,z+.56);
      const shoulder=point(x+.74,ht*.86,z-.21),peak=point(x-.49,ht,z-.61);
      tri(b,'#bfaa91',left,peak,shoulder); tri(b,'#cdb99c',left,shoulder,right); tri(b,'#aa9989',peak,point(x+2.4,ht*.39,z-1.0),shoulder);
    }
    // Sparse edge clutter leaves the playable road clear on short phone displays.
    for (let i=0;i<90;i++) {
      const x=-11+rng()*22,z=4.05+rng()*5.36, s=.06+rng()*.11;
      if (i%3===0) orb(b,'#b1a081',x,.035,z,s,.067,s*.85);
      else tri(b,'#ab9b6d',point(x-.061,.015,z),point(x+.061,.018,z+.034),point(x+.087,s*1.75,z-.044));
    }
    box(b,'#bea47e',0,-.17,19.4,83,.26,10);
    return b.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  }

  // Separate continuous profiles for the barrel and the face give the adult and calf a readable silhouette.
  // Each profile section is [distance along the spine, centre height, height radius, width radius].
  function hide(h,b,sections,color) {
    const rings=12, vertices=[], indices=[];
    sections.forEach(([x,y,yr,zr],i)=>{
      for (let j=0;j<rings;j++) {
        const a=j*tau/rings;
        vertices.push(x,y+yr*Math.cos(a),zr*Math.sin(a));
        if (i+1===sections.length) continue;
        const here=i*rings+j,next=i*rings+(j+1)%rings;
        indices.push(here,next,here+rings,next,next+rings,here+rings);
      }
    });
    const geom=new h.T.BufferGeometry();
    geom.setAttribute('position',new h.T.Float32BufferAttribute(vertices,3)); geom.setIndex(indices); geom.computeVertexNormals();
    h.add(b,geom,color,0,0,0,1,1,1); geom.dispose();
  }

  function cattle(scene,h,material,site) {
    const {T,kit,point,rod,orb}=h;
    const {x,z,scale,heading,hideColor,legColor,muzzle,calf}=site;
    const torso=new kit.Builder(), face=new kit.Builder(), tail=new kit.Builder();
    const hoof='#483d36';
    // The belly is pale and the shoulders dark. Irregular flanks remain continuous through every grazing pose.
    const coat=(px,py,pz)=>{
      if (py<.76+.10*Math.sin(px*4.7+.4)) return site.belly;
      if (calf && Math.abs(pz)>.20 && Math.hypot((px+.42)*2.5,(py-1.20)*2.8)<.73) return site.belly;
      return px>.28+.095*Math.sin(py*10) ? site.neck : hideColor;
    };
    hide(h,torso,[[-.88,1.10,.05,.04],[-.76,1.05,.39,.295],[-.53,1.04,.46,.354],
      [-.26,1.033,.452,.39],[.13,1.04,.415,.37],[.43,1.09,.443,.32],[.64,1.15,.40,.27],
      [.82,1.19,.27,.22],[.91,1.25,.075,.064]],coat);
    for (const side of [-1,1]) {
      const dz=side*.23;
      for (const hind of [false,true]) {
        const dx=hind?-.60:.46, stagger=side*(hind?.035:-.024);
        const hip=point(dx,1.00,dz),knee=point(dx+(hind?.156:-.01)+stagger,.56,dz+.011*side);
        const hock=point(dx+(hind?-.065:.01)+stagger,.30,dz+.018*side);
        const fetlock=point(dx+(hind?-.072:.026)+stagger,.128,dz+.019*side);
        orb(torso,hideColor,dx,.896,dz*.81,hind?.219:.154,hind?.33:.273,.15);
        rod(torso,hideColor,hip,knee,hind?.123:.090); orb(torso,hideColor,knee.x,knee.y,knee.z,.096,.102,.084);
        rod(torso,legColor,knee,hock,.072); rod(torso,legColor,hock,fetlock,.053);
        orb(torso,hoof,fetlock.x+.036,.080,fetlock.z,.092,.061,.069);
      }
      const root=point(.03,.19,side*.135);
      const earEnd=point(-.054,.125,side*.397);
      rod(face,hideColor,root,earEnd,.064);
      orb(face,legColor,-.035,.157,side*.247,.109,.058,.127);
      orb(face,hoof,.104,.213,side*.146,.046,.043,.029);
      orb(face,'#e2cdb0',.121,.226,side*.168,.015,.012,.009);
      if (!calf) {
        const mid=point(-.072,.390,side*.24),tip=point(-.122,.51,side*.424);
        rod(face,'#c8af80',point(-.008,.301,side*.096),mid,.058);
        rod(face,'#cfbc96',mid,tip,.038);
        rod(face,'#716347',tip,point(-.107,.61,side*.47),.019);
      }
    }
    hide(h,face,[[-.19,.12,.07,.05],[-.091,.137,.222,.163],[.04,.119,.217,.183],
      [.174,.071,.176,.144],[.309,.013,.124,.122],[.390,-.027,.094,.111],[.421,-.018,.04,.088]],hideColor);
    orb(face,muzzle,.371,-.027,0,.107,.085,.154);
    // A short blaze between the eyes and a broad muzzle articulate the forehead, ear and nose in profile.
    orb(face,site.belly,.156,.210,0,.121,.064,.070);
    h.tri(face,site.neck,point(.032,-.040,-.11),point(.258,-.065,-.063),point(.100,-.227,-.017));
    h.tri(face,site.neck,point(.032,-.040,.11),point(.100,-.227,.017),point(.258,-.065,.063));
    for (const side of [-1,1]) orb(face,hoof,.447,-.016,side*.072,.019,.018,.021);
    rod(tail,legColor,point(0,0,0),point(-.062,-.37,.015),.035);
    rod(tail,legColor,point(-.062,-.37,.015),point(-.074,-.688,.055),.025);
    orb(tail,hoof,-.076,-.695,.055,.055,.136,.052);

    const frame=new T.Group(),body=torso.mesh(material),head=face.mesh(material),brush=tail.mesh(material);
    body.castShadow=false; head.castShadow=false; brush.castShadow=false;
    head.scale.setScalar(calf?1.17:1.13); head.position.set(.77,1.282,0); brush.position.set(-.807,1.29,0);
    frame.userData.photoSubject=true;
    frame.add(body,head,brush);frame.scale.setScalar(scale);frame.rotation.y=heading;frame.position.set(x,0,z);
    scene.add(frame);
    return {head,brush,phase:site.phase,calf};
  }

  function animate(scene,h) {
    const material=new h.T.MeshLambertMaterial({vertexColors:true,side:h.T.DoubleSide});
    const herd=[
      {x:4.43,z:-2.53,scale:1.08,heading:-.33,hideColor:'#975839',legColor:'#79513c',neck:'#7f4a32',belly:'#c59c77',muzzle:'#c19375',phase:1.15},
      {x:5.76,z:-1.67,scale:.61,heading:3.82,hideColor:'#c69360',legColor:'#b98959',neck:'#b17e4f',belly:'#e7cb9e',muzzle:'#d4ae88',phase:2.66,calf:true},
      {x:6.99,z:-4.15,scale:.94,heading:.37,hideColor:'#71564b',legColor:'#634b3e',neck:'#5b4a40',belly:'#ad967b',muzzle:'#af8e77',phase:4.05}
    ].map(site=>cattle(scene,h,material,site));
    return {setSize(){},update(t){
      for (const {head,brush,phase,calf} of herd) {
        const grazing=.5+.5*Math.sin(t*(calf?.86:.56)+phase);
        head.rotation.z=calf?.07-.29*grazing:-.025-.77*grazing;
        head.rotation.y=(calf?.17:.09)*Math.sin(.63*t+phase);
        head.position.y=1.277-(calf?.055:.14)*grazing;
        brush.rotation.x=.17+.27*Math.sin(1.3*t+phase)+.14*Math.sin(2.3*t+phase);
      }
    }};
  }
  window.CattleScenery={start,places,patrolOrigin,shadows,target:photoTargets.west,photoTargets,allows,terrain,build,animate};
})();
