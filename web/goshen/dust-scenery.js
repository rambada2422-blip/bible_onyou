/* 출 8:16–19. 목자의 우리에서 왕궁 문까지 걸으며 이미 닥친 재앙을 관찰한다. */
(function () {
  'use strict';
  const tau=2*Math.PI;
  const start={x:-1.75,z:1.50};
  const patrolOrigin={x:6.7,z:3.75};
  const target={x:-4.1,y:.10,z:-.42,rx:1.02,rz:.66};
  const places=[
    {id:'soil',x:-3.7,z:.55,range:1.37},{id:'worker',x:-.3,z:-1.45,range:1.31},
    {id:'bench',x:1.8,z:1.1,range:1.32},{id:'court',x:5.65,z:-.65,range:1.42},
    {id:'alcove',x:-6.55,z:-.47,range:.96},{id:'shade',x:3.95,z:2.72,range:1}
  ];
  const shadows=[[-2.95,-1.60,1.44,.65],[-.70,-2.14,.74,.51],[-5.55,-2.53,1.6,.74],
    [2.23,.06,1.92,.87],[5.65,-1.9,1.6,.84],[-6.55,-4.06,3.95,2.45]];
  function allows(x,z){
    if(x<-.87 && z<-1.94 || x<-.12 && x> -1.32 && z< -1.86)return false;
    if(x>3.45 && z< -2.14 || x>1.40 && x<2.99 && z>-.34 && z<.51)return false;
    return true;
  }

  function terrain(){
    const T=window.THREE,rng=window.BO3D._modelKit.rng(819);
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=900;
    const g=canvas.getContext('2d'),px=x=>(x+20)*30,pz=z=>(z+15)*30;
    function polygon(points,color){
      g.fillStyle=color;g.beginPath();points.forEach(([x,z],i)=>i?g.lineTo(px(x),pz(z)):g.moveTo(px(x),pz(z)));
      g.closePath();g.fill();
    }
    function line(points,color,width){
      g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.beginPath();
      points.forEach(([x,z],i)=>i?g.lineTo(px(x),pz(z)):g.moveTo(px(x),pz(z)));g.stroke();
    }
    function oval(x,z,rx,rz,angle,color){
      g.fillStyle=color;g.beginPath();g.ellipse(px(x),pz(z),rx*30,rz*30,angle,0,tau);g.fill();
    }
    const ground=g.createLinearGradient(0,0,420,890);
    ground.addColorStop(0,'#a99a71');ground.addColorStop(.38,'#be976f');
    ground.addColorStop(.60,'#c9a47c');ground.addColorStop(1,'#ad906e');
    g.fillStyle=ground;g.fillRect(0,0,1200,900);

    polygon([[-12,-6],[-1.44,-5.53],[-1.22,-1.61],[-3.10,-.90],[-6.16,-.78],[-10,-1.25]],'#ae8b62');
    const lanes=[
      [[-12,3.7],[-7.3,2.2],[-5.2,.87],[-3.76,.64],[-2.1,1.04],[-.60,1.38],[2.2,1.07],[4.1,.31],[5.8,-.59],[8.8,-1.61]],
      [[-2.1,1.0],[-1.23,-.29],[-.31,-1.33],[.79,-1.36],[2.27,-1.05],[3.96,-.91],[5.72,-.68]],
      [[2.2,1.06],[3.19,2.80],[4.48,3.18],[5.72,2.48],[6.37,1.08],[5.8,-.59]],
      [[-9.35,6.40],[-6.32,3.0],[-5.78,2.2],[-4.15,1.01]]
    ];
    lanes.forEach((path,i)=>{
      const radius=i===0?.92:.43;
      line(path,'#bea17b',radius*57);line(path,'#c8ab82',radius*49);
      for(let k=1;k<path.length;k++){
        const [x1,z1]=path[k-1],[x2,z2]=path[k],dx=x2-x1,dz=z2-z1,length=Math.hypot(dx,dz);
        for(let j=0;j<length*45;j++){
          const t=rng(),offset=(rng()-.5)*radius*2.27;
          const x=x1+t*dx-offset*dz/length,z=z1+t*dz+offset*dx/length;
          oval(x,z,.014+rng()*.13,.011+rng()*.052,rng()*.7,
            rng()<.6?'rgba(218,191,151,.36)':'rgba(158,128,96,.20)');
        }
      }
    });
    for(let i=0;i<105;i++){
      const x=-20+rng()*40,z=-15+rng()*30,r=14+rng()*54;
      const wash=g.createRadialGradient(px(x),pz(z),0,px(x),pz(z),r);
      wash.addColorStop(0,i%2?'rgba(104,84,66,.18)':'rgba(255,218,165,.36)');
      wash.addColorStop(1,'rgba(210,177,137,0)');g.fillStyle=wash;
      g.fillRect(px(x)-r,pz(z)-r,2*r,2*r);
    }
    // Baked clay breaks into irregular plates. Little round hoof prints disappear into the loose dust.
    const {x,z,rx,rz}=target;
    const outline=Array.from({length:28},(_,i)=>{
      const a=i*tau/28,r=1+rng()*.18;
      return [x+Math.cos(a)*rx*1.42*r,z+Math.sin(a)*rz*1.68*r];
    });
    polygon(outline,'#bd9569');g.save();g.clip();
    for(let j=-3;j<=3;j++)for(let i=-5;i<=5;i++){
      const cx=x+i*.35+(j%2)*.17,cz=z+j*.31;
      const cell=Array.from({length:6},(_,k)=>{
        const a=Math.PI*(k/3+.17);
        return [cx+Math.cos(a)*(.188+rng()*.023),cz+Math.sin(a)*(.181+rng()*.031)];
      });
      polygon(cell,['#d5b183','#d8b488','#e3c097','#cfa97d','#dbba8f'][Math.floor(rng()*5)]);
    }
    g.restore();
    for(let i=0;i<41;i++){
      const x0=-7.23+i*.109,z0=-2.70+i*.083+Math.sin(i*.19)*.12+(i%2)*.145;
      for(const toe of [-1,1])oval(x0+toe*.039,z0,.023,.071,toe*.26+.39,'rgba(107,77,53,.49)');
    }
    for(let i=0;i<5300;i++){
      g.fillStyle=i%4?'rgba(250,224,182,.22)':'rgba(113,81,56,.21)';
      g.fillRect(rng()*1200,rng()*900,.49+rng()*2.46,.45+rng()*1.24);
    }
    for(let i=0;i<245;i++){
      const x=-10+rng()*8.8,z=-5.5+rng()*4.75;
      line([[x,z],[x+.024+rng()*.12,z+.022-rng()*.10]],i%3?'#ceae73':'#c4a069',.7+rng());
    }
    const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;return tex;
  }

  function fence(h,b,coords,height){
    const {rod,point}=h;
    const top=[];
    coords.forEach(([x,z],i)=>{
      const y=height+.08*Math.sin(i*2.18);
      top.push(y);
      rod(b,'#806346',point(x,.016,z),point(x+.032,y,z-.016),.072);
      for(const pos of [.36,.70]){
        h.box(b,'#c2a16e',x+.019,y*pos,z,.155,.044,.159);
      }
    });
    for(let i=1;i<coords.length;i++){
      const [a,c]=coords[i-1], [d,e]=coords[i];
      for(const level of [.34,.70])rod(b,level>.5?'#aa855d':'#9d774f',
        point(a,top[i-1]*level,c+.017),point(d,top[i]*level,e+.017),.054);
    }
  }

  function tent(h,b,x,z){
    // A broad woven tent slopes away from the entrance so the flock is visible under the eaves.
    const {point,rod,tri,box}=h,width=4.50;
    for(const dx of [-width*.49,width*.49]){
      for(const dz of [-1.04,1.05])rod(b,'#755238',point(x+dx,0,z+dz),point(x+dx,1.24,z+dz),.069);
      rod(b,'#81593b',point(x+dx,0,z),point(x+dx,2.26,z),.088);
      rod(b,'#c6a977',point(x+dx,1.19,z+.99),point(x+dx*1.13,.13,z+1.60),.022);
    }
    const thread=['#423e3d','#685548','#ab7854','#e2bd86','#664e43','#7c6350','#3f4140','#655247'];
    for(let i=0;i<18;i++){
      const u=i/18,v=(i+1)/18,color=thread[i%thread.length];
      for(let j=0;j<8;j++){
        const at=(uu,n)=>{
          const zz=(n-4)/4, fold=.08*Math.sin(uu*Math.PI*8);
          return point(x+(uu-.5)*width,2.27-1.06*Math.abs(zz)-.105*Math.sin(Math.PI*Math.abs(zz))+
            .17*(Math.pow(2*uu-1,2)-1)+fold*.3,z+zz*1.15);
        };
        const a=at(u,j),d=at(v,j),e=at(v,j+1),f=at(u,j+1);
        tri(b,color,a,d,e);tri(b,color,a,e,f);
      }
      box(b,color,x+((u+v)/2-.5)*width,1.09,z+1.14,width/18,.20,.042);
    }
    box(b,'#665a50',x,.59,z-1.07,width*.98,1.18,.062);
    box(b,'#8d6851',x,.27,z-1.02,width*.98,.11,.03);
    h.pot(b,x-width*.36,z+.41,.80,'#ac7550');h.pot(b,x-width*.23,z+.44,.57,'#ad7b58');
  }

  function palace(h,b){
    const {point,box,tri,rod}=h,gateX=5.78,front=-4.42;
    // Two tapering sandstone pylons surround the dark cedar doorway. The coloured cornice reads from afar.
    for(const side of [-1,1]){
      const x=gateX+side*2.24,w=2.7,top=3.78;
      const row=(y,halfWidth,depth)=>[
        point(x-halfWidth,y,front-depth),point(x+halfWidth,y,front-depth),
        point(x+halfWidth,y,front+depth),point(x-halfWidth,y,front+depth)
      ];
      const base=row(0,w*.53,.76),crest=row(top,w*.43,.49);
      for(let j=0;j<4;j++){
        const k=(j+1)%4,col=['#c09973','#ae8262','#d0a97e','#ba8c69'][j];
        tri(b,col,base[j],base[k],crest[k]);tri(b,col,base[j],crest[k],crest[j]);
      }
      box(b,'#aa6a49',x,top+.065,front,w*.94,.13,1.12);
      box(b,'#507877',x,top+.18,front,w*.97,.11,1.20);
      box(b,'#ddb88c',x,top+.285,front,w*1.01,.13,1.31);
      for(let k=0;k<9;k++){
        const xx=x-w*.44+k*w*.11;
        box(b,k%2?'#c78458':'#d9ab71',xx,top+.187,front+.605,.045,.100,.023);
      }
      for(let j=1;j<=4;j++){
        const y=j*.61,z=front+.765-.070*y,half=w*(.52-y*.022);
        box(b,'#b38b67',x,y,z,2*half,.027,.022);
        for(const t of [-.46,.28])box(b,'#be9972',x+t*half+(j%2)*.13,y-.26,z+.026,.026,.42,.018);
      }
      rod(b,'#ad895f',point(x,0,front+.98),point(x,3.85,front+1.03),.051);
      tri(b,'#557b7a',point(x+.005,3.81,front+.99),point(x+.69,3.63,front+.92),point(x+.015,3.29,front+1.02));
    }
    box(b,'#976a4c',gateX,1.64,front-.33,1.88,3.29,.60);
    box(b,'#55413a',gateX,1.52,front+.021,1.68,3.05,.11);
    for(let i=0;i<8;i++){
      const x=gateX+(i-3.5)*.204;
      box(b,i%2?'#785746':'#704c3c',x,1.42,front+.10,.190,2.84,.065);
    }
    for(const dx of [-.40,.40]){
      for(const y of [.44,2.52])box(b,'#a38656',gateX+dx,y,front+.153,.73,.093,.027);
      h.orb(b,'#caab72',gateX+dx*.33,1.34,front+.183,.038,.064,.035);
    }
    box(b,'#b28557',gateX,3.05,front+.08,2.01,.21,.36);
    box(b,'#e2c396',gateX,3.20,front+.07,2.20,.09,.45);
    for(let j=0;j<3;j++)box(b,j%2?'#c8ad8a':'#ddbc91',gateX,.039+j*.059,front+.96-.26*j,2.04-j*.06,.08+j*.10,.52);
  }

  function lamp(h,b,x,y,z,size){
    const {orb,point,rod}=h;
    orb(b,'#9d563c',x,y+.08*size,z,.35*size,.085*size,.22*size);
    orb(b,'#ca8650',x,y+.145*size,z,.33*size,.067*size,.195*size);
    orb(b,'#714f37',x,y+.193*size,z,.208*size,.026*size,.124*size);
    orb(b,'#a96542',x+.265*size,y+.142*size,z,.23*size,.065*size,.103*size);
    rod(b,'#e7cb8f',point(x+.21*size,y+.19*size,z),point(x+.45*size,y+.216*size,z+.008),.032*size);
  }

  function build(h){
    const {T,kit,box,orb,tri,point,palm,adobe,pot}=h;
    const b=new kit.Builder(),rnd=kit.rng(839);
    tent(h,b,-5.20,-4.13);palace(h,b);
    fence(h,b,[[-8.20,.90],[-8.16,-.71],[-8.04,-2.15],[-7.91,-3.57],[-7.85,-5.14]],.91);
    fence(h,b,[[-7.85,-5.14],[-6.38,-5.36],[-4.93,-5.41],[-3.49,-5.35],[-2.15,-5.19]],.85);
    fence(h,b,[[-2.15,-5.19],[-1.67,-4.00],[-1.48,-2.90]],.91);
    fence(h,b,[[-4.67,-1.59],[-3.10,-1.50]],.78);
    fence(h,b,[[-8.11,.40],[-6.98,.25]],.73);
    for(const [x,z,height,s] of [[-8.45,-2.62,3.84,11],[-7.31,-6.47,4.20,64],[-.78,-6.68,3.82,89],[1.62,-10.12,4.42,41],[9.31,-5.70,4.46,28],[-11.5,3.5,3.35,73]])
      palm(b,x,z,height,s);
    for(const [x,z,w,d,ht,s] of [[-.77,-7.95,3.45,2.1,1.94,40],[-9.1,-9.07,2.90,2.42,2.14,9],[.48,-11.69,4.16,2.51,2.66,19],[9.39,-8.61,3.42,2.34,2.44,25],[-9.55,5.71,2.98,2.62,1.64,30],[10.70,3.07,3.78,2.77,1.78,71]])
      adobe(b,x,z,w,d,ht,s);
    for(const [x,z,s] of [[-6.83,-2.55,.68],[-6.38,-2.73,.46],[-.05,-3.38,.55],[2.92,-.20,.65],[3.26,-.23,.43],[7.78,-2.62,.81]])pot(b,x,z,s,'#ab7855');
    // The explorers' desk carries a dark cloth, a wide clay saucer and a loose coil of wick.
    const bx=2.20,bz=-.06;
    for(const dx of [-.64,.64])for(const dz of [-.32,.32])box(b,'#805b40',bx+dx,.29,bz+dz,.12,.57,.12);
    box(b,'#986a44',bx,.60,bz,1.78,.14,.90);
    for(let i=0;i<6;i++)box(b,i%2?'#345e66':'#50797b',bx+.33,.685,bz-.36+i*.137,.68,.031,.14);
    box(b,'#3f686b',bx+.33,.50,bz+.447,.70,.37,.043);
    lamp(h,b,bx-.40,.690,bz-.04,1.00);
    const coil=new T.TorusGeometry(.150,.027,5,18);
    for(let i=0;i<2;i++)h.add(b,coil,'#dec795',bx+.38,.75+i*.044,bz+.01,1,.85,1,Math.PI/2);coil.dispose();
    h.rod(b,'#ddb880',point(bx+.51,.735,bz+.02),point(bx+.65,.734,bz+.16),.024);
    // A folding writing board marks the record stop. Its paper is unlettered.
    const cx=5.70,cz=-1.96;
    for(const dx of [-.37,.37])for(const d of [-1,1])
      h.rod(b,'#76553e',point(cx+dx,.03,cz+d*.28),point(cx+dx,.83,cz-d*.18),.043);
    box(b,'#9e744d',cx,.84,cz,.98,.075,.54,-.15);
    box(b,'#dbc495',cx-.07,.891,cz,.67,.035,.45,-.15);
    h.rod(b,'#ede0b3',point(cx-.39,.909,cz+.208),point(cx+.25,.909,cz+.208),.045);
    // Recess inside the split fence and a little woven awning on the outer side of the loop.
    const ax=-6.61,az=-.60;
    for(let i=0;i<3;i++)orb(b,['#bd9977','#c6a581','#d3b38c'][i],ax+.05*i,.011+i*.013,az,.86-i*.12,.047,.51-i*.075);
    for(let i=0;i<8;i++){
      const x=ax-.35+i*.09,z=az-.30+i*.058+(i%2)*.11;
      for(const toe of [-1,1])orb(b,'#957453',x+toe*.027,.076,z,.022,.013,.057);
    }
    const sx=4.35,sz=2.72;
    for(const dx of [-.15,.98])for(const dz of [-.41,.39]){
      h.rod(b,'#785d43',point(sx+dx,0,sz+dz),point(sx+dx,dx>0?1.44:1.10,sz+dz),.033);
    }
    for(let j=0;j<8;j++){
      const za=sz-.43+j*.11,zb=za+.11;
      const a=point(sx-.19,1.12,za),c=point(sx+.37,1.15,za),d=point(sx+1.03,1.47,za);
      const e=point(a.x,a.y,zb),f=point(c.x,c.y,zb),k=point(d.x,d.y,zb);
      const tint=['#be8165','#d1a17b','#564e49','#d4ae86'][j%4];
      tri(b,tint,a,c,e);tri(b,tint,e,c,f);tri(b,tint,c,d,f);tri(b,tint,f,d,k);
    }
    const basket=new T.LatheGeometry([[.14,0],[.23,.09],[.26,.32],[.24,.34],[.20,.26]].map(([r,y])=>new T.Vector2(r,y)),14);
    h.add(b,basket,'#ad865b',sx+.37,0,sz+.06,1,1,.85);basket.dispose();
    for(let j=0;j<6;j++){
      const x=sx+.20+j*.051,y=.26+.014*(j%2);
      h.rod(b,'#ead5a4',point(x,y,sz-.10),point(x+.028,y+.11,sz+.21),.028);
    }
    // Pebbles around the lens patch and small piles of sifted earth remain visible from the lane.
    for(let i=0;i<20;i++){
      const a=i*tau/20,r=1.03+rnd()*.19,x=target.x+Math.cos(a)*r,z=target.z+Math.sin(a)*r*.68;
      const s=.040+rnd()*.093;orb(b,i%3?'#b18c68':'#99765a',x,.032,z,s*1.33,s*.61,s);
    }
    // Near and far terrain layers keep the tall portrait composition framed outside the play corridor.
    // Eroded ledges on the horizon break into warm faces toward the sun and cool gullies.
    for(let layer=0;layer<2;layer++){
      const ridge=[];
      for(let i=0;i<=32;i++){
        const x=-28+i*1.75,z=-12.8-layer*3.5+.47*Math.sin(x*.45+.7*layer);
        const shoulder=.47+layer*.33+1.21*Math.pow(Math.max(0,Math.cos(x*(.35-layer*.075)+layer*2.6)),.62);
        ridge.push([point(x,-.07,z+.24*rnd()),point(x,shoulder*.59,z-.48-rnd()*.55),
          point(x,shoulder+.10*rnd(),z-1.16-rnd()*.36),point(x,shoulder+.19,z-1.91)]);
      }
      for(let i=1;i<ridge.length;i++){
        const a=ridge[i-1],c=ridge[i];
        for(let band=0;band<3;band++){
          const color=(layer?[['#b5a197','#b9a699'],['#c0ab9b','#c6b09d'],['#ccbaa8','#c7b3a2']]:
            [['#b7997c','#bb9e81'],['#ba987b','#c3a286'],['#d3b99a','#cdb396']])[band][i%2];
          tri(b,color,a[band],c[band],a[band+1]);tri(b,color,a[band+1],c[band],c[band+1]);
        }
      }
    }
    for(let row=0;row<5;row++){
      const x=-6.8+row*.69,z=-8.65;
      box(b,row%2?'#8c956b':'#92956d',x,.017,z,.56,.038,2.46);
      for(let j=0;j<19;j++){
        const xx=x+(rnd()-.5)*.42,zz=z+(rnd()-.5)*2.33,ht=.20+rnd()*.18;
        tri(b,'#aa9f63',point(xx-.021,.022,zz),point(xx+.034,.023,zz+.037),point(xx+.071,ht,zz+.055));
      }
    }
    for(const [x,z,y] of [[-4.80,4.95,.74],[.30,6.50,.62]]){
      const straw=['#b49a69','#d1ae71','#a68b62','#c5a573'];
      for(let i=0;i<16;i++){
        const dy=Math.floor(i/5)*.055,off=(i%5)*.074;
        h.rod(b,straw[i%4],point(x-y,.057+dy,z+off),point(x+y,.074+dy,z+.06+off),.045);
      }
      for(const dx of [-.33,.29])box(b,'#9a7f58',x+dx,.155,z+.17,.054,.16,.43);
    }
    for(let i=0;i<130;i++){
      const x=-12+rnd()*24,z=3.89+rnd()*9.9;
      if(Math.abs(x+2.9)<1.65)continue;
      if(i%5===1){orb(b,'#b19472',x,.033,z,.11,.058,.094);continue;}
      for(let j=0;j<4;j++){
        const angle=rnd()*tau,hh=.096+rnd()*.21;
        tri(b,j%2?'#9b9866':'#ac9c6b',point(x-.032,.016,z),point(x+.046,.012,z+.017),point(x+Math.cos(angle)*hh,hh,z+Math.sin(angle)*hh));
      }
    }
    for(const [x,z] of [[-6.3,4.90],[2.7,5.80],[7.20,4.48]]){
      pot(b,x,z,.91,'#b27953');pot(b,x+.52,z+.31,.57,'#bb8a61');
      fence(h,b,[[x-.74,z+.36],[x-.87,z+1.56],[x-.8,z+2.62]],.77);
    }
    box(b,'#bd9a77',0,-.17,19.4,83,.26,10);
    return b.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  }

  function goat(scene,h,material,x,z,scale,heading,coat,mark){
    const {T,kit,point,orb,rod,tri}=h,body=new kit.Builder(),head=new kit.Builder();
    const hoof='#514439',horn='#9e886b';
    orb(body,coat,0,.64,0,.56,.305,.245);
    orb(body,coat,-.36,.61,0,.29,.29,.234);
    orb(body,mark,-.30,.731,.13,.216,.195,.119);
    orb(body,coat,.37,.81,0,.23,.32,.206);
    for(const side of [-1,1]){
      for(const dx of [-.38,.34]){
        const knee=point(dx+(dx<0?.055:-.012),.27,side*.153),ankle=point(dx+(dx<0?-.047:.012),.098,side*.16);
        rod(body,coat,point(dx,.54,side*.141),knee,.077);
        rod(body,mark,knee,ankle,.049);
        orb(body,hoof,ankle.x+.017,.067,ankle.z,.075,.045,.050);
      }
      const ear=point(.095,.99,side*.154);
      orb(head,mark,.11,.98,side*.119,.151,.060,.058);
      tri(head,mark,point(ear.x-.10,ear.y+.061,ear.z),point(ear.x+.064,ear.y+.035,ear.z),
        point(ear.x-.173,ear.y-.051,side*.265));
      orb(head,'#443c30',.164,1.034,side*.132,.033,.027,.014);
      orb(head,'#d8c296',.176,1.042,side*.142,.011,.008,.006);
      const root=point(.015,1.09,side*.085),mid=point(-.074,1.29,side*.14),end=point(-.206,1.36,side*.182);
      rod(head,horn,root,mid,.049);rod(head,'#b29a74',mid,end,.035);
      rod(head,'#75654d',end,point(-.30,1.327,side*.184),.019);
    }
    // Nose, beard and upright tail give the goat its own silhouette even at phone scale.
    orb(head,coat,.071,1.004,0,.21,.159,.138);
    orb(head,mark,.249,.949,0,.139,.104,.097);
    orb(head,hoof,.359,.968,0,.039,.045,.083);
    tri(head,mark,point(.184,.89,-.044),point(.238,.89,.044),point(.178,.724,.027));
    rod(body,coat,point(-.48,.73,0),point(-.68,.92,.024),.054);
    orb(body,mark,-.672,.923,.025,.097,.060,.071);
    const animal=new T.Group(),bodyMesh=body.mesh(material),face=head.mesh(material);
    bodyMesh.castShadow=false;face.castShadow=false;face.position.set(.40,0,0);
    animal.add(bodyMesh,face);animal.position.set(x,0,z);animal.scale.setScalar(scale);animal.rotation.y=heading;
    scene.add(animal);
    return {animal,face};
  }

  function shepherd(scene,h,material){
    const {T,kit,point,orb,rod,box,add}=h;
    const figure=new kit.Builder(),arm=new kit.Builder(),skin='#a96f4b',linen='#d8c5a4',vest='#525f57';
    for(const side of [-1,1]){
      rod(figure,skin,point(side*.13,.54,0),point(side*.14,.09,.024),.063);
      orb(figure,'#75563e',side*.14,.069,.057,.083,.054,.15);
      box(figure,'#c5a17a',side*.14,.106,.096,.14,.023,.042);
    }
    const tunic=new T.CylinderGeometry(.19,.32,.72,10);
    add(figure,tunic,linen,0,.76,0,1,1,.74);tunic.dispose();
    orb(figure,vest,0,1.054,.006,.249,.287,.183);
    box(figure,'#b79263',0,.88,.016,.43,.071,.326);
    for(const side of [-1,1])rod(figure,linen,point(side*.13,1.27,.065),point(side*.16,.93,.141),.045);
    orb(figure,skin,0,1.42,.023,.164,.197,.163);
    orb(figure,'#51443b',0,1.351,.113,.151,.125,.103);
    orb(figure,skin,0,1.425,.135,.137,.108,.086);
    orb(figure,skin,0,1.429,.197,.050,.053,.044);
    for(const side of [-1,1])orb(figure,'#493b32',side*.064,1.467,.204,.023,.016,.013);
    orb(figure,'#a87951',0,1.556,.023,.183,.104,.168);
    box(figure,'#dfbf90',0,1.54,.021,.352,.051,.261);
    box(figure,'#c39768',-.128,1.433,-.049,.096,.26,.114,0,0,-.15);
    rod(figure,skin,point(.195,1.17,.02),point(.273,.96,.13),.065);
    rod(figure,skin,point(.273,.96,.13),point(.16,.866,.19),.052);
    const elbow=point(-.040,-.235,.18),hand=point(.285,-.014,.207);
    rod(arm,skin,point(0,0,0),elbow,.069);rod(arm,skin,elbow,hand,.052);
    orb(arm,skin,hand.x,hand.y,hand.z,.071,.056,.049);
    const frame=new T.Group(),body=figure.mesh(material),scratching=arm.mesh(material);
    body.castShadow=false;scratching.castShadow=false;
    scratching.position.set(-.188,1.202,.013);frame.position.set(-.69,0,-2.19);frame.rotation.y=.20;
    frame.add(body,scratching);scene.add(frame);return scratching;
  }

  function animate(scene,h){
    const {T}=h,material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const pale=goat(scene,h,material,-3.37,-1.85,1.12,-.13,'#e2caa3','#836654');
    const brown=goat(scene,h,material,-5.52,-2.55,.92,2.84,'#977257','#d4b18a');
    const arm=shepherd(scene,h,material);
    // Dots stay at ground level. Children can see the loose earth moving before opening the lens.
    const specks=new h.kit.Builder(),rng=h.kit.rng(8190);
    for(let i=0;i<30;i++){
      const a=rng()*tau,r=.26+Math.sqrt(rng())*.73;
      const x=target.x+r*Math.cos(a),z=target.z+r*.60*Math.sin(a);
      h.orb(specks,i%3?'#735b47':'#997352',x,.028,z,.016+rng()*.009,.012,.021+rng()*.011);
    }
    const groundDots=specks.mesh(material);groundDots.castShadow=false;scene.add(groundDots);
    return {setSize(){},update(t){
      // Back and shoulder meet the post in two strokes; the second goat drops its head at the manger.
      const rub=Math.sin(2.7*t),burst=Math.max(0,Math.sin(.93*t));
      pale.animal.position.z=-1.85+(.056+.061*rub)*burst;
      pale.animal.rotation.x=-.048*rub*burst;pale.face.rotation.z=-.063*burst;
      brown.face.rotation.z=-.048-.33*(.5+.5*Math.cos(1.19*t));
      arm.rotation.x=.100*burst*Math.sin(5.4*t);arm.rotation.z=.13+.19*burst*Math.cos(5.4*t);
      groundDots.position.set(.012*Math.sin(1.37*t),0,.008*Math.sin(1.09*t));
    }};
  }

  window.DustScenery={start,places,patrolOrigin,shadows,target,allows,terrain,build,animate};
})();
