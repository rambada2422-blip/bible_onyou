/* The hill and the two field enclosures of Exodus 9. True findings in both pens
 * remain visible regardless of the visitors' equipment or choices. Three.js r128. */
(() => {
  'use strict';
  const T=window.THREE, { Builder, TR, K, rng }=window.BO3D._modelKit;
  const pi=Math.PI, turn=2*pi, fieldY=-2.55;
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const colorMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const wood='#806751',bark='#705d4c',straw='#c7a66d',fiber='#b58c55',teal='#427777',brass='#c4975b';
  const views={
    egypt:{eye:[-4.0,3.15,-3.1],look:[-6.9,-1.65,-9.5],halfWidth:3.7},
    israel:{eye:[3.65,3,-3.1],look:[6.60,-1.69,-9.46],halfWidth:4},
    witness:{eye:[2.8,2.1,-3.5],look:[5.28,-1.68,-9.6],halfWidth:3.55},
    high:{eye:[0,7,2],look:[0,-1.65,-9.25],halfWidth:12.8}
  };
  function put(parent,mesh,x,y,z,yaw=0,size=1){
    mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.scale.setScalar(size);parent.add(mesh);return mesh;
  }
  function box(b,x,y,z,w,h,d,c,yaw=0) {
    b.add(new T.BoxGeometry(w,h,d),c,TR(x,y,z,0,yaw,0));
  }
  function oval(b,x,y,z,rx,ry,rz,c,pitch=0,yaw=0,roll=0) {
    b.add(new T.SphereGeometry(1,12,8),c,TR(x,y,z,pitch,yaw,roll,rx,ry,rz));
  }
  function beam(b,a,end,r,c,r2=r,n=7){
    const d=end.clone().sub(a);if(d.lengthSq()<.000001)return;
    b.add(new T.CylinderGeometry(r2,r,d.length(),n),c,new T.Matrix4().compose(a.clone().lerp(end,.5),
      new T.Quaternion().setFromUnitVectors(v(0,1,0),d.normalize()),v(1,1,1)));
  }
  function cord(b,xyz,r,c){
    const points=xyz.map(p=>v(...p)),curve=new T.CatmullRomCurve3(points);
    b.add(new T.TubeGeometry(curve,Math.max(10,points.length*3),r,5,false),c);
  }
  function face(b,points,c){
    const pos=[];
    for(let i=1;i+1<points.length;i++)pos.push(...points[0],...points[i],...points[i+1]);
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.computeVertexNormals();b.add(g,c);
  }
  function rock(b,x,y,z,s,wide,h,paint,rot=0) {
    b.add(new T.DodecahedronGeometry(1,0),paint,TR(x,y,z,.12,rot,.05,s*wide,s*h,s*.78));
  }
  function shore(x){return -3.87+.30*Math.sin(.53*x)+.22*Math.cos(x*.93);}
  function landTexture(ridge) {
    const canvas=document.createElement('canvas');canvas.width=ridge?2048:1536;canvas.height=1024;
    const ctx=canvas.getContext('2d'),rand=rng(ridge?907:969),x0=ridge?-23:-24,z0=ridge?-5:-26,w=ridge?46:48,h=ridge?22:28;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,-x0*canvas.width/w,-z0*canvas.height/h);
    const gradient=ctx.createLinearGradient(x0,z0,x0+w,z0+h);
    const colors=ridge?['#a49573','#c9b285','#9a9b76']:['#abaa7c','#c7b183','#a1a67a'];
    colors.forEach((c,i)=>gradient.addColorStop(i*.5,c));
    ctx.fillStyle=gradient;ctx.fillRect(x0,z0,w,h);
    const ellipse=(x,z,rx,rz,c,angle=0)=>{
      ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,z,rx,rz,angle,0,turn);ctx.fill();
    };
    const line=(pts,c,width)=>{
      ctx.beginPath();ctx.moveTo(...pts[0]);pts.slice(1).forEach(pt=>ctx.lineTo(...pt));
      ctx.strokeStyle=c;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
    };
    if(ridge){
      for(let i=0;i<1250;i++){
        const x=x0+rand()*w,z=z0+rand()*h;
        ellipse(x,z,.14+rand()*.76,.06+rand()*.29,rand()>.52?'rgba(130,139,94,.16)':'rgba(148,122,85,.14)',rand()*.36);
      }
      const trail=[[-23,5.7],[-12,4.5],[-8.2,3.65],[-6.1,2.99],[-4.43,2.03],[-3.16,1.30],[.1,1.16],[3.7,.83],[5.48,-.33],[6.0,-1.8]];
      for(const [pts,width] of [[trail,1.56],[[[-4.56,2.19],[-5.19,1.39],[-5.88,.28],[-6.4,-1.93]],1.16],
        [[[-.93,1.26],[-.28,.41],[.03,-2.58]],.93],[[[.53,1.20],[.99,2.05],[1.4,3.62]],.84]]){
        const curve=new T.CatmullRomCurve3(pts.map(([x,z])=>v(x,0,z))),length=curve.getLength();
        const bends=curve.getSpacedPoints(Math.ceil(length*4.5)).map(q=>[q.x,q.z]);
        line(bends,'rgba(123,111,82,.22)',width+.24);
        line(bends,'rgba(205,180,138,.84)',width+.10);line(bends,'rgba(221,192,148,.79)',width-.19);
        for(let k=0;k<length*33;k++){
          const t=rand(),pt=curve.getPointAt(t),d=curve.getTangentAt(t),s=rand()>.5?1:-1;
          const off=width*(.39+.24*rand())*s,px=pt.x-d.z*off,pz=pt.z+d.x*off;
          ellipse(px,pz,.035+rand()*.14,.018+rand()*.053,rand()>.54?'rgba(136,122,85,.30)':'rgba(215,188,145,.60)',Math.atan2(d.z,d.x));
          if(k%3===0){
            const drift=(rand()-.5)*width*.66;
            line([[pt.x-d.z*drift,pt.z+d.x*drift],[pt.x+d.x*.16-d.z*drift,pt.z+d.z*.16+d.x*drift]],
              'rgba(154,130,99,.31)',.023);
          }
        }
      }
      for(let i=0;i<570;i++){
        const x=x0+w*rand(),z=shore(x)+rand()*.98;
        line([[x,z],[x+.08+rand()*.18,z-.07-rand()*.06]],'rgba(112,100,75,.23)',.016+rand()*.022);
      }
      // Contact and long raking shadows stay attached to the objects at all camera distances.
      for(const [x,z,rx,rz] of [[-4.84,1.12,.67,.29],[1.90,3.03,.86,.47],[7.65,-.35,.30,.16]]){
        ellipse(x+.15,z+.11,rx*1.28,rz*1.25,'rgba(77,72,61,.16)',.08);
        ellipse(x+.05,z+.05,rx,rz,'rgba(77,69,56,.22)');
      }
      for(const dx of [-.66,.66])line([[-4.97+dx,1.32],[-4.97+dx+1.14,.59]],'rgba(83,74,53,.38)',.15);
      line([[-4.97-.65+1.14,.59],[-4.97+.68+1.14,.59]],'rgba(83,74,53,.31)',.14);
      for(const [x,z,rx,rz] of [[-11.03,1.65,1.5,.57],[-9.75,1.4,.9,.4],[-10.15,6.05,1.49,.61],
        [-9.1,6.32,.95,.56],[-6.94,5.7,1.03,.44],[-5.45,5.5,.90,.37],[3.59,4.94,1.11,.48]]){
        ellipse(x+.29,z-.12,rx,rz,'rgba(80,78,59,.26)',-.12);
        ellipse(x+.13,z-.07,rx*.95,rz*.87,'rgba(75,71,56,.19)',-.12);
      }
    }else{
      for(let i=0;i<700;i++){
        const x=x0+w*rand(),z=z0+h*rand();
        ellipse(x,z,.35+rand()*1.1,.09+rand()*.36,rand()>.43?'rgba(119,140,88,.14)':'rgba(211,190,138,.22)',rand()*.4);
      }
      // The two enclosures share the same soils and vegetation.
      for(const x of [-7.1,6.7]){
        for(let i=0;i<1150;i++){
          const a=turn*rand(),r=Math.sqrt(rand()),px=x+3.25*r*Math.cos(a),pz=-9.6+2.48*r*Math.sin(a);
          ellipse(px,pz,.026+rand()*.18,.015+rand()*.071,rand()>.40?'rgba(201,174,126,.23)':'rgba(148,126,88,.20)',rand()*3);
        }
      }
      for(const center of [-7.05,6.68]){
        const left=center-3.65,right=center+3.68,front=-7.09,back=-12.40;
        for(const [x0,z0,x1,z1,n] of [[left,back,right,back,7],[left,back,left,front,5],
          [right,back,right,front,5],[left,front,left+1.36,front,1],[left+3.15,front,right,front,4]]){
          for(const h of [.36,.73])line([[x0+h*.58,z0-h*.37],[x1+h*.58,z1-h*.37]],'rgba(71,72,58,.21)',.058);
          for(let j=0;j<=n;j++){
            const x=x0+(x1-x0)*j/n,z=z0+(z1-z0)*j/n;
            line([[x,z],[x+.47,z-.30]],'rgba(72,72,58,.32)',.123);
          }
        }
      }
      for(let i=0;i<38;i++){
        const z=-15+i*.28,x=.35+.3*(z+11)+.46*Math.cos(z*.52);
        line([[x-.028,z],[x+.02,z+.083]],'rgba(100,92,71,.29)',.035);
      }
      for(const [x,z,rx,rz] of [[-8.1,-9.71,.88,.36],[-5.42,-8.55,.19,.18],[6.67,-10.03,.58,.90],
        [8.08,-11.15,.53,.75],[5.45,-8.7,.28,.49],[7.61,-8.39,.29,.48]]){
        if(x<0)ellipse(x+.16,z-.12,rx*1.21,rz,'rgba(89,80,59,.22)',.22);
      }
    }
    for(let i=0;i<5200;i++){
      const x=x0+rand()*w,z=z0+rand()*h,sz=.014+rand()*(ridge?.078:.094);
      ellipse(x,z,sz,sz*(.17+rand()*.21),rand()>.56?'rgba(248,226,180,.30)':'rgba(102,96,70,.21)',rand()*pi);
    }
    const tex=new T.CanvasTexture(canvas);if(window.BO3D.models.config.srgbOutput)tex.encoding=T.sRGBEncoding;
    tex.anisotropy=2;
    const mat=new T.MeshLambertMaterial({map:tex,side:T.DoubleSide});
    let geo;
    if(ridge){
      const positions=[],uv=[],idx=[],nx=76;
      for(let row=0;row<2;row++)for(let i=0;i<=nx;i++){
        const x=x0+w*i/nx,z=row?z0+h:shore(x);
        positions.push(x,.018,z);uv.push((x-x0)/w,1-(z-z0)/h);
      }
      for(let i=0;i<nx;i++){const k=nx+1;idx.push(i,i+k,i+1,i+1,i+k,i+1+k);}
      geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
      geo.computeVertexNormals();return new T.Mesh(geo,mat);
    }
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),mat);plane.rotation.x=-pi/2;plane.position.set(0,fieldY+.01,z0+h/2);
    return plane;
  }

  function cliff(b,rand){
    for(let i=0;i<92;i++){
      const x=-23+i*.5,x1=x+.5,left=shore(x),right=shore(x1);
      const lip1=.14+.14*Math.sin(x*1.8),lip2=.14+.14*Math.sin(x1*1.8);
      const layers=[[0,0],[-.33,-.13],[-.49,-.20],[-1.15,-.02],[-1.55,-.36],[fieldY,-.80]];
      for(let j=0;j<layers.length-1;j++){
        const [y,z]=layers[j],[h,d]=layers[j+1];
        const shades=['#bb9a70','#8f785e','#c1a283','#90765b','#b59977'];
        face(b,[[x,y,left+z],[x1,y,right+z],[x1,h,right+d-lip2],[x,h,left+d-lip1]],shades[j]);
      }
      if(i%2===0)rock(b,x,fieldY+.07,left-1.1-rand()*.5,.12+rand()*.16,1.2,.65,'#a39377',rand()*pi);
    }
  }
  function fence(b,x0,x1,z0,z1,n,rand,rails=true){
    const post=(x,z,h)=>{
      const tip=v(x+(rand()-.5)*.13,fieldY+h,z+(rand()-.5)*.11);
      beam(b,v(x,fieldY+.02,z),tip,.095,bark,.063);
      for(let k=0;k<2;k++)beam(b,v(x-.008,fieldY+.61+k*.057,z),v(x-.008,fieldY+.64+k*.057,z),.098,fiber);
      return tip;
    };
    const pts=[];
    for(let j=0;j<=n;j++){const s=j/n;pts.push(post(x0+(x1-x0)*s,z0+(z1-z0)*s,.85+rand()*.2));}
    for(let i=0;i<pts.length-1;i++){
      for(let j=0;j<(rails?2:1);j++){
        const y=fieldY+.36+.36*j;
        const start=pts[i],end=pts[i+1];
        beam(b,v(start.x,y,start.z),v(end.x,y+.04*Math.sin(i*3),end.z),j?.042:.037,j?'#8f795a':'#967e61',.035);
      }
    }
  }
  function pen(b,cx,rand){
    const left=cx-3.65,right=cx+3.68,back=-12.40,front=-7.09;
    fence(b,left,right,back,back,7,rand);
    fence(b,left,left,back,front,5,rand);fence(b,right,right,back,front,5,rand);
    fence(b,left,left+1.36,front,front,1,rand,false);fence(b,left+3.15,right,front,front,4,rand,false);
  }
  function trough(b,x,z,yaw=0) {
    const local=new Builder();
    for(const s of [-1,1])box(local,s*.59,.23,0,.18,.43,.54,'#806f56');
    box(local,0,.385,0,1.68,.10,.43,'#84694d');
    for(const s of [-1,1]){
      box(local,0,.526,s*.24,1.83,.255,.087,'#b09168');
      box(local,0,.657,s*.25,1.87,.065,.106,'#d1b383');
      box(local,s*.848,.525,0,.10,.251,.48,'#a28662');
    }
    for(let i=0;i<13;i++){const off=i*.116-.7;
      beam(local,v(off,.432,-.10),v(off+.11,.431,.024+(i%2)*.065),.010,'#c7af7f');}
    b.add(local.mesh(colorMaterial).geometry, (x,y,z)=>y>.63?'#cbb185':y<.37?'#88755b':'#a88d68',TR(x,fieldY,z,0,yaw,0));
  }
  // A continuous bridle hangs on a lone post at eye level, with the empty head and nose loops apart.
  function halter(b){
    const x=-5.48,z=-8.68,y=fieldY;
    beam(b,v(x,y+.02,z),v(x-.04,y+1.72,z),.14,'#705b46',.082);
    beam(b,v(x-.29,y+1.53,z+.018),v(x+.30,y+1.54,z+.05),.07,'#927553',.054);
    const hang=(pts,r,c)=>cord(b,pts.map(([dx,dy,dz])=>[x+dx,y+dy,z+dz]),r,c);
    hang([[-.20,1.48,.06],[-.37,1.16,.10],[-.35,.85,.12],[-.17,.71,.18],[.022,.86,.14],[.07,1.11,.065],[.05,1.49,.035]],.034,'#75523c');
    hang([[-.19,1.48,.098],[-.34,1.16,.13],[-.31,.871,.15],[-.16,.75,.175],[.01,.9,.16],[.048,1.12,.10],[.045,1.49,.05]],.010,'#cea679');
    hang([[-.30,1.00,.12],[-.32,.66,.22],[-.22,.48,.28],[-.07,.49,.26],[.042,.65,.17],[-.006,.96,.13]],.029,'#8b6242');
    hang([[-.32,.68,.215],[-.19,.625,.281],[-.032,.661,.244],[.043,.71,.17]],.027,'#b48b5c');
    hang([[-.08,.49,.258],[-.025,.32,.27],[-.025,.20,.36],[.09,.12,.40]],.019,'#a17e54');
    for(const [px,py,pz] of [[-.308,.82,.17],[-.014,.87,.16],[-.09,.50,.27]])
      b.add(new T.TorusGeometry(.046,.012,5,12),brass,TR(x+px,y+py,z+pz));
  }

  function grass(b,x,y,z,h,rand,palette){
    const a=rand()*turn;
    for(let j=0;j<5;j++){
      const angle=a+j*2.399,dx=Math.cos(angle),dz=Math.sin(angle),l=h*(.43+.58*rand()),spread=l*(.26+.29*rand()),w=.038+.07*l;
      face(b,[[x-dz*w,y,z+dx*w],[x+dz*w,y,z-dx*w],[x+dx*spread,y+l,z+dz*spread]],palette[j%palette.length]);
    }
  }
  function palm(b,x,z,h,rand){
    const base=fieldY-0.02,lean=.16+(rand()-.5)*.74;
    const at=t=>v(x+lean*t*t,base+t*h,z-.17*t);
    for(let j=0;j<9;j++){
      beam(b,at(j/9),at((j+1)/9),h*(.034-j*.0012),j%2?'#8c7155':'#a58a66',h*(.031-j*.0011));
    }
    const top=at(1);
    for(let j=0;j<12;j++){
      const a=j*turn/12+rand()*.19,dx=Math.cos(a),dz=Math.sin(a),l=h*(.39+rand()*.16);
      const p=t=>v(top.x+dx*l*t,top.y+l*(.49*t-.72*t*t),top.z+dz*l*t);
      beam(b,p(0),p(.68),.026,'#6c7856',.014);
      for(let k=0;k<7;k++){
        const t=k/8,start=p(t),end=p(t+.15),width=l*(.08+.12*Math.sin(t*pi));
        for(const s of [-1,1])face(b,[start.toArray(),end.clone().add(v(s*dz*width,-.09*l,-s*dx*width)).toArray(),end.toArray()],
          s>0?'#698866':'#48705e');
      }
    }
  }
  function acacia(b,x,z,scale){
    const base=fieldY;
    const p=(a,h,c)=>v(x+a*scale,base+h*scale,z+c*scale);
    for(const [a,y,c,ax,ay,az,r] of [[0,0,0,-.1,1.20,.03,.15],[-.1,1.18,.03,-.78,2.04,.10,.103],
      [-.10,1.11,0,.69,2.04,-.10,.112],[-.51,1.75,.07,-1.43,2.22,.20,.074],[.42,1.79,-.009,1.49,2.35,-.10,.075],
      [-.08,1.2,.04,.12,2.38,.27,.069]])beam(b,p(a,y,c),p(ax,ay,az),r*scale,'#725f4e',r*.62*scale);
    for(const [a,h,c,w] of [[-1.24,2.23,.20,.90],[-.48,2.48,.14,1.01],[.36,2.52,.13,1.08],[1.39,2.42,-.15,.89]]){
      const pt=p(a,h,c);
      for(let i=0;i<3;i++)b.add(new T.IcosahedronGeometry(1,1),['#548064','#759063','#889765'][i],
        TR(pt.x+(i-1)*.16,pt.y+i*.10*scale,pt.z,0,a+i*.44,0,scale*w*(1-i*.10),scale*(.34-i*.046),scale*w*.76));
    }
  }
  function landscape(b,random){
    // Bands follow the actual irrigation channel into a layered, distant Nile floodplain.
    const bank=t=>-14.2+.52*Math.sin(t*.27)+.29*Math.sin(t*.77);
    for(let i=0;i<78;i++){
      const x=-32+i*.83,n=x+.83, a=bank(x),c=bank(n);
      for(const [off,width,col] of [[0,.38,'#a9aa77'],[-.03,-.22,'#cad4ae'],[-.22,-1.51,'#789e99'],[-1.73,-.38,'#9db5a0']]){
        face(b,[[x,fieldY+.031,a+off],[n,fieldY+.031,c+off],[n,fieldY+.031,c+off+width],[x,fieldY+.031,a+off+width]],col);
      }
      if(i%2===0)beam(b,v(x,fieldY+.046,a-1.1),v(x+.47,fieldY+.047,a-1.08),.008,'#c4cbb1');
    }
    for(let i=0;i<320;i++){
      const x=random()*41-20.5,z=-19.2+random()*12.9;
      if((z<-7&&z>-12.12&&(Math.abs(x+7.1)<3.4||Math.abs(x-6.7)<3.4))||
        (z<bank(x)&&z>bank(x)-2.2))continue;
      grass(b,x,fieldY+.019,z,.12+random()*.27,random,['#919358','#b4a66f','#84905f']);
    }
    for(const [x,z,s] of [[-13.1,-10.0,1.12],[-3.9,-16.6,.91],[1.6,-18.6,.84],[12.2,-12.7,1.03]])acacia(b,x,z,s);
    for(const [x,z,h] of [[-13.0,-18.5,4.9],[-11.9,-18.9,4.0],[-.8,-17.3,4.3],[.3,-17.8,3.7],[12.9,-17.6,4.7],[13.7,-18.6,5.3]])
      palm(b,x,z,h,random);
    const hills=[[-25,1,-23,13,1.8,'#aaad93'],[-10,.6,-23,10,1.45,'#a5a78b'],[1,.4,-23.7,9,1.26,'#a6ac91'],
      [15,.5,-21.9,12,1.35,'#a0a98c'],[-18,1,-29,19,2.69,'#b3aba1'],[2,.8,-31,23,2.3,'#b0a39a'],[23,1,-26,11,1.4,'#b9ab98']];
    for(const [x,y,z,w,h,col] of hills)b.add(new T.IcosahedronGeometry(1,0),col,
      TR(x,fieldY+y-.15,z,.03,x*.3,.014,w,h,3.8));
    for(let i=0;i<5;i++){
      const x=-15+i*2.03,z=-20.1+(i%3)*.45,h=.95+(i%2)*.42;
      box(b,x,fieldY+h*.5,z,1.67,h,1.28,'#c4b098');
      box(b,x,fieldY+h,z,1.85,.12,1.43,'#d3bd9e');
      box(b,x-.25,fieldY+h*.5,z+.653,.22,.48,.016,'#918773');
    }
  }

  function rim(b,rand){
    for(let i=0;i<47;i++){
      const x=-12.5+i*.55,z=shore(x)+.20+rand()*.28;
      if(Math.abs(x+6.6)<1.25||Math.abs(x-6.1)<1.22||Math.abs(x)<.97)continue;
      if(i%3)rock(b,x,.055,z,.12+rand()*.25,1.23,.53,'#a5997b',rand()*3);
      if(i%2===0)grass(b,x,.024,z+.15,.22+rand()*.27,rand,['#8a8c62','#a7a069','#b3a876']);
    }
    for(const [px,pz,w] of [[-6.6,-2.65,2.2],[6.1,-2.65,2.0],[0,-3.01,1.8]]){
      for(let i=0;i<4;i++){
        const x=px+(i-1.5)*w*.22;
        rock(b,x,.030,pz+.082*Math.sin(i*1.7),.44,w*.40,.16,i%2?'#baa98d':'#cabb9b',i*.69);
      }
    }
    // Outcrops give the optional central overlook a distinct silhouette from both field stations.
    for(const [x,z,s,col] of [[-1.2,-3.13,.59,'#aa9b80'],[1.04,-3.11,.52,'#ad9e82'],
      [-9.85,1.57,.70,'#a7997c'],[-10.17,1.87,.51,'#b8a88a'],[9.40,2.62,.49,'#aba084'],[10.13,2.48,.65,'#9e957d']])
      rock(b,x,s*.16,z,s,1.4,.56,col,x);
    for(let i=0;i<135;i++){
      const x=-13+rand()*26,z=.3+rand()*6.2;
      if((z<4.6&&Math.abs(x)<9.5)||Math.hypot(x+7.9,z-3.6)<1.5)continue;
      grass(b,x,.022,z,.18+rand()*.36,rand,['#a3a16c','#b7a776','#858a5f']);
    }
  }
  function pathBanks(b,random){
    // Low exposed limestone shelves sit outside the walkable fork. Ribbons of darker
    // clay between their pale tops make their height readable without blocking the children.
    function shelf(x,z,width,depth,height,yaw){
      const loop=[[-.56,-.20],[-.23,-.51],[.30,-.46],[.55,-.15],[.46,.29],[.06,.53],[-.43,.34]]
        .map(([a,c])=>[a*(.84+random()*.30),c*(.84+random()*.29)]);
      const rings=[[0,1.05],[.22,1],[.30,.989],[.64,.94],[.72,.91],[1,.85]].map(([h,k])=>
        loop.map(([a,c],i)=>{
          const xx=a*k*width,zz=c*k*depth;
          return [x+xx*Math.cos(yaw)+zz*Math.sin(yaw),.022+height*h*(.90+.11*Math.cos(i*1.8)),z-xx*Math.sin(yaw)+zz*Math.cos(yaw)];
        }));
      for(let j=0;j<rings.length-1;j++)for(let i=0;i<loop.length;i++){
        const n=(i+1)%loop.length;
        face(b,[rings[j][i],rings[j][n],rings[j+1][n],rings[j+1][i]],['#85755d','#ad8f68','#b79e76','#907a5b','#c0ab84'][j]);
      }
      face(b,rings[5],'#c4b48b');
      const rim=rings[5][4],center=v(x+.1*width,height+.021,z+.03);
      const knot=v(rim[0]*.55+center.x*.45,(rim[1]+center.y)*.5+.01,rim[2]*.67+center.z*.33);
      beam(b,v(...rim),knot,.014,'#8b7d63',.010);
      beam(b,knot,center,.010,'#94876d',.005);
      for(let j=0;j<4;j++)rock(b,x+width*(.28+.10*j),.03,z+depth*(.24+random()*.19),
        .08+.17*random(),1.13,.50,'#ac9a79',random()*pi);
    }
    for(const [x,z,w,d,h,ry] of [
      [-11.03,1.65,2.88,1.11,.54,-.25],[-9.75,1.40,1.69,.77,.30,-.21],[-10.64,2.09,1.75,.82,.23,-.1],
      [-12.3,5.97,2.80,1.94,.63,.24],[-10.15,6.05,2.85,1.12,.42,.19],[-9.10,6.32,1.80,1.04,.28,.12],
      [-6.94,5.70,1.97,.84,.26,-.38],[-5.45,5.50,1.71,.72,.18,-.22],[-3.95,5.45,.90,.57,.13,.13],
      [3.59,4.94,2.10,.86,.30,-.40],[4.98,4.84,1.20,.66,.20,-.20]
    ])shelf(x,z,w,d,h,ry);
    for(const [x,z] of [[-11.17,2.33],[-10.3,2.20],[-9.30,1.64],[-9.10,5.92],[-6.7,5.09],[-6.2,5.47],[-5.81,5.83],
      [-3.72,5.21],[3.42,4.45],[4.58,5.27],[-7.75,.38],[-7.26,.1]]){
      for(let j=0;j<4;j++)grass(b,x+(random()-.5)*.30,.022,z+(random()-.5)*.22,.23+random()*.34,random,['#747d52','#ada271','#829469']);
    }
    // Broken, irregular stones follow the outside edge of each turn at ankle height.
    for(const [x,z,s] of [[-6.18,1.36,.175],[-6.47,.95,.20],[-6.71,.64,.175],[-6.85,.34,.21],[-7.03,-.10,.19],
      [-3.61,2.29,.18],[-3.14,2.20,.14],[-2.72,2.03,.16],[-2.22,1.98,.15],[-1.71,1.96,.19]]){
      rock(b,x,.013,z,s,1.35,.46,'#a09572',random()*pi);
    }
  }

  function supplies(b,scene){
    const x=-4.97,z=1.10;
    // The hoist belongs to the visitors. Rope, carved wheels and the travelling crate form one machine.
    for(const s of [-1,1]){
      beam(b,v(x+s*.66,.05,z+.32),v(x+s*.50,2.19,z-.03),.103,'#8c6c4a',.077);
      beam(b,v(x+s*.64,.04,z-.51),v(x+s*.50,2.20,z-.025),.095,'#9e7d54',.072);
      for(let k=0;k<4;k++)beam(b,v(x+s*.51,1.91+k*.046,z-.047),v(x+s*.51,1.942+k*.046,z-.047),.103,'#bf9b66');
    }
    beam(b,v(x-.72,2.19,z-.028),v(x+.77,2.19,z-.028),.116,'#826645',.10);
    for(const s of [-1,1]){
      box(b,x+s*.52,.059,z+.015,.15,.092,1.16,'#79684e');
      face(b,[[x+s*.52-.065,.103,z+.55],[x+s*.52+.063,.103,z+.55],[x+s*.52+.048,.086,z+.72],[x+s*.52-.047,.086,z+.72]],'#a68f64');
    }
    // A spare coil, a folded strip of the expedition canvas and repaired skids keep
    // the hoist identifiable from the entry path with no arrow painted on the ground.
    for(let i=0;i<3;i++)b.add(new T.TorusGeometry(.176+i*.022,.021,6,18),fiber,TR(x-.73,.049+i*.019,z+.65,pi/2,0,.11,1,.79,1));
    box(b,x-.89,.16,z-.14,.42,.26,.50,'#a18761',.16);
    box(b,x-.915,.294,z-.14,.31,.038,.52,'#638381',.16);
    box(b,x-.89,.316,z-.14,.055,.023,.56,brass,.16);
    const wheelB=new Builder();
    wheelB.add(new T.TorusGeometry(.245,.046,7,22),'#896847');
    wheelB.add(new T.TorusGeometry(.209,.024,6,22),'#b59b68');
    for(let j=0;j<6;j++){
      const a=j*turn/6;beam(wheelB,v(0,0,0),v(.21*Math.cos(a),.21*Math.sin(a),0),.022,'#a78754');
    }
    beam(wheelB,v(0,0,-.10),v(0,0,.095),.057,brass);
    const wheel=put(scene,wheelB.mesh(colorMaterial),x,2.03,z+.06);
    cord(b,[[x-.23,2.02,z+.075],[x-.32,1.54,z+.084],[x-.54,.77,z+.22],[x-.62,.57,z+.29]],.021,fiber);
    const ropeB=new Builder();beam(ropeB,v(0,-1,0),v(0,0,0),.020,'#b6955d');
    const rope=put(scene,ropeB.mesh(colorMaterial),x+.235,2.02,z+.07);
    const crateB=new Builder();box(crateB,0,.24,0,.62,.45,.48,'#a78358');
    for(let i=0;i<4;i++)box(crateB,0,.461,i*.11-.164,.64,.018,.094,i%2?'#b49a71':'#b08a63');
    for(const sx of [-.228,.228]){
      box(crateB,sx,.247,0,.062,.49,.50,'#447674');
      for(const sz of [-.253,.253])oval(crateB,sx,.348,sz,.021,.020,.011,brass);
    }
    for(const s of [-1,1])beam(crateB,v(s*.26,.45,0),v(0,.72,0),.018,'#bda577');
    const crate=put(scene,crateB.mesh(colorMaterial),x+.235,.035,z+.07);
    const bx=1.93,bz=2.94;
    box(b,bx,.67,bz,1.71,.13,.95,'#8e7153');
    for(const dx of [-.69,.69])for(const dz of [-.36,.36])box(b,bx+dx,.34,bz+dz,.096,.67,.097,'#836b4c');
    box(b,bx,.740,bz+.02,1.23,.018,.66,'#62877c');
    for(let i=0;i<5;i++)box(b,bx-.58+i*.29,.751,bz+.025,.024,.015,.66,'#b8b48b');
    // The children's already-stitched flask is laid out with its own case and binding cord.
    oval(b,bx-.19,.819,bz+.02,.238,.078,.151,'#9c603c',0,-.40);
    oval(b,bx-.20,.868,bz+.005,.176,.027,.113,'#ae7950',0,-.40);
    beam(b,v(bx-.13,.823,bz-.098),v(bx-.061,.837,bz-.209),.052,'#936a49',.036);
    cord(b,[[bx-.07,.843,bz-.20],[bx+.06,.79,bz-.19],[bx+.19,.766,bz-.29],[bx+.36,.77,bz-.088],[bx+.23,.772,bz+.13]],.014,'#d4b785');
    box(b,bx+.48,.814,bz+.06,.27,.13,.31,'#6c7160',-.15);
    box(b,bx+.48,.88,bz+.07,.066,.018,.31,brass,-.15);
    return {wheel,rope,crate};
  }

  // Width, upper outline and lower outline are independent at each cross-section.
  // This preserves the distinctive withers, brisket and haunch in a grazing silhouette.
  function animalBody(b,sections,shade){
    const p=[],idx=[],n=36, samples=[];
    for(let k=0;k<sections.length-1;k++){
      const count=Math.max(2,Math.ceil((sections[k+1][0]-sections[k][0])/.050));
      for(let j=0;j<count;j++)samples.push(sections[k].map((a,i)=>a+(sections[k+1][i]-a)*j/count));
    }
    samples.push(sections[sections.length-1]);
    for(const [z,width,low,high] of samples){
      const y=(low+high)*.5,ry=(high-low)*.5;
      for(let j=0;j<n;j++){
        const a=turn*j/n;
        p.push(width*Math.sin(a),y+ry*Math.cos(a),z);
      }
    }
    for(let i=0;i<samples.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b0=i*n+(j+1)%n;idx.push(a,b0,a+n,b0,b0+n,a+n);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
    const from=b.pos.length;
    b.add(g,'#ffffff');
    for(let j=from;j<b.pos.length;j+=3){
      const c=shade(b.pos[j],b.pos[j+1],b.pos[j+2]);
      b.col[j]=c.r;b.col[j+1]=c.g;b.col[j+2]=c.b;
    }
  }
  let shadowMaterial;
  function contactShadow(width,length){
    if(!shadowMaterial){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
      const c=canvas.getContext('2d'),gradient=c.createRadialGradient(32,32,0,32,32,31);
      gradient.addColorStop(0,'rgba(41,41,35,.49)');gradient.addColorStop(.48,'rgba(41,41,35,.30)');
      gradient.addColorStop(.78,'rgba(41,41,35,.13)');gradient.addColorStop(1,'rgba(41,41,35,0)');
      c.fillStyle=gradient;c.fillRect(0,0,64,64);
      shadowMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false});
    }
    const patch=new T.Mesh(new T.PlaneGeometry(width,length),shadowMaterial);
    patch.rotation.x=-pi/2;patch.position.set(.092,.019,.02);return patch;
  }
  function hoofed(kind,coat,mark) {
    const cow=kind==='ox',animal=new T.Group(),b=new Builder(),head=new T.Group(),h=new Builder(),tail=new T.Group(),tb=new Builder();
    const joints=[],half=cow?.267:.135;
    const base=K(coat),spot=K(mark),paint=new T.Color();
    const bodyColor=(x,y,z)=>{
      if(!cow)return base;
      const offset=(z+.29)*5.2+1.53*Math.sin(y*8.2+.45*Math.sin(z*7))+x*4.22;
      const edge=Math.sin(offset)+.46*Math.cos(y*9.3+z*3.72);
      const k=Math.min(1,Math.max(0,(edge-.64)/.32));
      return paint.copy(base).lerp(spot,k*k*(3-2*k)).multiplyScalar(.91+.09*Math.min(1,Math.max(0,(y-.64)/.90)));
    };
    animalBody(b,cow?[[-.83,.035,.94,1.29],[-.74,.245,.79,1.48],[-.50,.346,.66,1.56],[-.12,.365,.66,1.51],
      [.25,.343,.65,1.53],[.53,.271,.72,1.61],[.66,.175,.95,1.52],[.70,.066,1.12,1.39]]:
      [[-.47,.035,.44,.67],[-.38,.214,.34,.77],[-.14,.244,.329,.825],[.17,.229,.35,.815],[.35,.144,.415,.77],[.40,.048,.54,.69]],bodyColor);
    if(cow){
      oval(b,0,1.12,.56,.207,.235,.281,coat,-.32);
      face(b,[[0,1.14,.65],[0,.67,.65],[0,.78,.47],[0,.97,.46]],coat);
    }else{
      for(let i=0;i<22;i++){
        const a=i*2.399,z=-.31+(i%6)*.114,k=Math.sqrt(Math.max(.18,1-Math.pow(z/.47,2)));
        oval(b,k*.189*Math.sin(a),.591+k*.159*Math.cos(a),z,.087,.091,.096,i%3===0?'#d7c5a3':coat);
      }
    }
    animal.add(b.mesh(colorMaterial));
    for(const side of [-1,1])for(const front of [-1,1]){
      const limb=new T.Group(),lb=new Builder(),z=front*(cow?.51:.24),top=cow?.964:.56;
      const elbow=cow?-.43:-.241,knee=cow?-.69:-.36,ankle=-top+(cow?.112:.075);
      const upper=cow?.102:.06,shin=cow?.06:.033,shift=front<0?.12:-.032;
      beam(lb,v(0,0,0),v(side*.014,elbow,shift),upper,coat,upper*.69,7);
      beam(lb,v(side*.014,elbow,shift),v(side*.026,knee,-.025),upper*.69,coat,shin*.74);
      beam(lb,v(side*.026,knee,-.025),v(side*.029,ankle,.022),shin*.76,cow?coat:'#80735d',shin*.66);
      for(const s of [-1,1])oval(lb,side*.026+s*(cow?.028:.016),-top+(cow?.061:.035),.051,cow?.030:.020,cow?.045:.027,cow?.079:.046,'#615b50',-.09);
      limb.add(lb.mesh(colorMaterial));limb.position.set(side*half,top,z);animal.add(limb);joints.push(limb);
    }
    head.position.set(0,cow?1.35:.686,cow?.52:.29);animal.add(head);
    if(cow){
      beam(h,v(0,-.07,-.035),v(0,.119,.36),.193,coat,.148,12);
      oval(h,0,.057,.432,.172,.216,.203,coat,-.31);
      oval(h,0,-.051,.566,.125,.121,.164,coat,-.38);
      oval(h,0,-.102,.659,.129,.079,.086,'#ad8c78',-.19);
      for(const s of [-1,1]){
        oval(h,s*.058,-.086,.728,.024,.018,.014,'#695c56');
        oval(h,s*.147,.094,.492,.025,.029,.027,'#3d3731');
        oval(h,s*.225,.118,.318,.128,.052,.065,mark,-.05,-s*.32,-s*.25);
        const points=[[s*.117,.190,.354],[s*.237,.232,.329],[s*.350,.318,.293],[s*.431,.426,.271],[s*.443,.488,.274]];
        for(let i=0;i<4;i++)beam(h,v(...points[i]),v(...points[i+1]),[.066,.049,.029,.014][i],
          ['#a28e68','#c6af7d','#d6c28e','#81745a'][i],[.050,.030,.014,.005][i],8);
      }
      // Ears, eyes and the slightly asymmetric blaze keep the animal readable in a small journal photo.
      oval(h,-.045,.12,.561,.051,.107,.020,mark,-.37);
    }else{
      beam(h,v(0,-.04,0),v(0,.169,.145),.099,mark,.093,9);
      oval(h,0,.155,.206,.106,.120,.155,mark,-.37);
      oval(h,0,.106,.321,.069,.072,.084,'#93836d',-.19);
      for(const s of [-1,1]){
        oval(h,s*.113,.183,.135,.087,.029,.039,mark,0,s*.24,s*.19);
        oval(h,s*.090,.192,.241,.012,.014,.016,'#424137');
      }
    }
    head.add(h.mesh(colorMaterial));
    tail.position.set(0,cow?1.35:.68,cow?-.76:-.395);
    if(cow){
      cord(tb,[[0,0,0],[.02,-.18,-.062],[.02,-.39,-.10],[.04,-.63,-.061]],.022,mark);
      oval(tb,.04,-.638,-.060,.044,.095,.044,mark);
    }else oval(tb,0,-.050,-.042,.054,.106,.058,mark,-.17);
    tail.add(tb.mesh(colorMaterial));animal.add(tail);
    animal.add(contactShadow(cow?1.24:.70,cow?2.03:1.18));
    animal.userData.pose=(t,id,walking=0)=>{
      const graze=.5+.5*Math.sin(t*.73+id*1.7);
      head.rotation.x=(cow?.08:.12)+(cow?.80:.87)*graze;
      head.position.y=(cow?1.35:.686)-(cow?.14:.085)*graze;
      head.rotation.y=.13*Math.sin(t*.58+id);head.rotation.z=.039*Math.sin(t*1.06+id);
      tail.rotation.x=-.06+.08*Math.sin(t*1.91+id);tail.rotation.z=(cow?.31:.105)*Math.sin(t*2.05+id);
      for(let i=0;i<4;i++)joints[i].rotation.x=.033*Math.sin(t*1.25+id+i*1.7)+walking*.19*Math.sin(t*3.8+((i===0||i===3)?0:pi));
    };
    return animal;
  }
  function fieldworker(role){
    const actor=new T.Group(),torso=new Builder(),head=new T.Group(),h=new Builder(),legs=[];
    const shepherd=role==='shepherd',skin=shepherd?'#9d7051':'#ad7855',linen=shepherd?'#c2ad82':'#dcc9a3';
    const cone=(b,x,y,z,rt,rb,l,c)=>b.add(new T.CylinderGeometry(rt,rb,l,12),c,TR(x,y,z));
    cone(torso,0,.687,0,.16,.233,.441,linen);
    cone(torso,0,1.020,0,.207,.148,.35,shepherd?'#a08167':'#ceba97');
    cone(torso,0,.842,0,.167,.170,.069,shepherd?'#795f46':'#987c58');
    beam(torso,v(0,1.13,0),v(0,1.259,0),.076,skin);
    const left=v(-.185,1.13,0),right=v(.185,1.13,0);
    for(const [a,el,hand] of [[left,v(-.24,.895,.055),v(-.215,.73,.12)],
      [right,shepherd?v(.32,1.06,.175):v(.23,.91,.031),shepherd?v(.43,1.09,.340):v(.20,.79,.157)]]){
      beam(torso,a,el,.066,skin,.048);beam(torso,el,hand,.050,skin,.030);oval(torso,hand.x,hand.y,hand.z,.043,.045,.046,skin);
    }
    actor.add(torso.mesh(colorMaterial));
    head.position.y=1.221;actor.add(head);oval(h,0,.138,0,.136,.18,.129,skin);
    oval(h,0,.253,-.025,.145,.077,.142,shepherd?'#b9a484':'#514638');
    if(shepherd){
      cone(h,0,.257,0,.147,.153,.037,'#8e795d');oval(h,-.104,.113,-.084,.051,.144,.080,'#a59072',-.10);
    }
    oval(h,0,.144,.118,.028,.036,.044,skin);
    for(const s of [-1,1])oval(h,s*.055,.167,.114,.016,.009,.010,'#433a33');
    head.add(h.mesh(colorMaterial));
    for(const s of [-1,1]){
      const leg=new T.Group(),lb=new Builder();
      beam(lb,v(0,0,0),v(0,-.26,.026),.071,skin,.052);beam(lb,v(0,-.26,.026),v(0,-.51,0),.05,skin,.037);
      oval(lb,0,-.538,.047,.057,.033,.104,'#77654e');leg.add(lb.mesh(colorMaterial));leg.position.set(s*.09,.585,0);
      actor.add(leg);legs.push(leg);
    }
    actor.userData.pose=(t,walking)=>{
      for(let j=0;j<2;j++)legs[j].rotation.x=walking?.24*Math.sin(t*5+(j?pi:0)):0;
      head.rotation.y=shepherd?.10*Math.sin(t*.59):.08*Math.sin(t*.91);head.rotation.x=walking?.04:.08+.03*Math.cos(t*1.63);
    };
    return actor;
  }
  function create(scene){
    const b=new Builder(),rand=rng(906);
    scene.background=new T.Color('#c5d2cb');scene.fog=new T.FogExp2('#d7d3bd',.021);
    if(window.BO3D.models.config.srgbOutput){scene.background.convertSRGBToLinear();scene.fog.color.convertSRGBToLinear();}
    scene.add(new T.HemisphereLight(0xe2eef5,0xab9a8b,.48));
    const sun=new T.DirectionalLight(0xffefda,.72);sun.position.set(-12,11,5);scene.add(sun);
    box(b,0,fieldY-.22,-7,99,.42,78,'#a8a686');
    scene.add(landTexture(false),landTexture(true));
    cliff(b,rand);landscape(b,rand);rim(b,rand);pathBanks(b,rand);
    pen(b,-7.05,rand);pen(b,6.68,rand);trough(b,-8.12,-9.79,-.35);halter(b);
    // Leave the first pen visibly open to the sky, with undisturbed tether and unused manger.
    for(let i=0;i<30;i++){
      const x=-7.86+rand()*.9,z=-9.39+rand()*.42;
      beam(b,v(x,fieldY+.025,z),v(x+.05+rand()*.12,fieldY+.029,z+(rand()-.5)*.18),.010,'#c6aa70',.006);
    }
    for(const center of [-7.05,6.68])for(let i=0;i<42;i++){
      const x=center-3.45+rand()*6.88,z=-12.12+rand()*4.71;
      grass(b,x,fieldY+.013,z,.045+rand()*.10,rand,['#93915f','#a79d67','#8c9162']);
    }
    const rig=supplies(b,scene);
    const set=b.mesh(colorMaterial);set.name='언덕과 두 들우리';scene.add(set);
    const livestock=[];
    for(const [kind,paint,patch,x,z,yaw,s] of [
      ['ox','#ad6347','#ead5ab',6.59,-10.08,-1.25,.98],
      ['ox','#e6d9bf','#876044',8.19,-11.06,-2.06,.87],
      ['sheep','#f0e8d8','#9b8a72',5.36,-8.76,-.78,1.04],
      ['sheep','#e2d3b5','#927d64',7.32,-8.51,1.96,.94],
      ['sheep','#f0e4cc','#a38d72',7.96,-8.75,.84,.71]
    ])livestock.push(put(scene,hoofed(kind,paint,patch),x,fieldY+.012,z,yaw,s));
    const shepherd=put(scene,fieldworker('shepherd'),7.62,0,-.39,2.95,1.01);
    const visitor=put(scene,fieldworker('visitor'),3.35,fieldY+.011,-8.6,2.2,.99);
    // The field and the subsequent inspection are two observations at different times.
    // Opening the later view changes what the visitors can see, never which livestock live.
    const limit=n=>Math.min(1,Math.max(0,n));
    function update(t,state={}){
      const witness=Number.isFinite(state.witness)?state.witness:null;
      visitor.visible=witness!==null;
      const elapsed=witness===null?t:Math.max(0,witness);
      const travel=limit(elapsed/2.55),ease=travel*travel*(3-2*travel);
      visitor.position.set(3.35+.61*ease,fieldY+.011,-8.56-1.02*ease);
      visitor.rotation.y=2.58-.90*limit((elapsed-1.77)/1.48);
      visitor.userData.pose(elapsed,travel<1);
      shepherd.userData.pose(t,false);
      livestock.forEach((a,i)=>{
        // The brown ewe roams a short arc while the other four graze in place.
        const steps=i===3?.61:0;
        if(i===3){
          const arc=t*.32;
          a.position.x=7.32+.34*Math.sin(arc);a.position.z=-8.51+.18*Math.cos(arc);
          a.rotation.y=Math.atan2(.34*Math.cos(arc),-.18*Math.sin(arc));
        }
        a.userData.pose(t,i,steps);
      });
      const packed=Boolean(state.packed),phase=Number.isFinite(state.pulley)?limit(state.pulley):0;
      const raised=packed?.84:.035;rig.crate.position.y=raised;
      rig.rope.scale.y=2.02-raised-.72;
      rig.wheel.rotation.z=packed?-2.94:phase*.7;
    }
    update(0,{});return {views,update};
  }
  window.PastureArt={create};
})();
