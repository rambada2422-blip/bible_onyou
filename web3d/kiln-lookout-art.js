/* Workshop outside the Egyptian lookout. Fictional equipment belongs to the visitors.
 * The mission selects when to observe each scene. No performer is an input target. */
(() => {
  'use strict';
  function create(T,scene){
    const kit=window.BO3D._modelKit,{Builder,TR,K,rng}=kit;
    const random=rng(9108),pi=Math.PI,turn=2*pi,field=-.70;
    const world=new T.Group();world.name='화덕 바깥의 경계 언덕';scene.add(world);
    const staticSet=new Builder();
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const v=(x,y,z)=>new T.Vector3(x,y,z);
    const pick=a=>a[Math.floor(random()*a.length)];
    const mesh=(b,m=mat)=>b.mesh(m);
    function put(parent,obj,x,y,z,yaw=0){
      obj.position.set(x,y,z);obj.rotation.y=yaw;parent.add(obj);return obj;
    }
    function brick(b,x,y,z,w,h,d,col,yaw=0){
      b.add(new T.BoxGeometry(w,h,d),col,TR(x,y,z,0,yaw,0));
    }
    function ell(b,x,y,z,rx,ry,rz,col,rot=0,pitch=0){
      b.add(new T.SphereGeometry(1,12,8),col,TR(x,y,z,pitch,rot,0,rx,ry,rz));
    }
    function rod(b,a,c,r,col,rEnd=r,n=8){
      const d=c.clone().sub(a);if(d.lengthSq()<1e-8)return;
      b.add(new T.CylinderGeometry(rEnd,r,d.length(),n),col,new T.Matrix4().compose(a.clone().lerp(c,.5),
        new T.Quaternion().setFromUnitVectors(v(0,1,0),d.normalize()),v(1,1,1)));
    }
    function tube(b,points,r,col){
      const path=new T.CatmullRomCurve3(points.map(p=>v(...p)));
      b.add(new T.TubeGeometry(path,Math.max(10,points.length*3),r,5,false),col);
    }
    function face(b,p,col){
      const a=[];for(let i=1;i<p.length-1;i++)a.push(...p[0],...p[i],...p[i+1]);
      const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals();b.add(g,col);
    }
    function rock(b,x,y,z,sx,sy,sz,col,rot=0){
      b.add(new T.DodecahedronGeometry(1),col,TR(x,y,z,.12,rot,.08,sx,sy,sz));
    }
    function disk(b,x,y,z,rt,rb,h,col,n=16){
      b.add(new T.CylinderGeometry(rt,rb,h,n),col,TR(x,y,z));
    }
    const terrace=z=>z>=-3.92?0:z<=-5.12?field:field*Math.pow((-z-3.92)/1.20,.83);
    // A continuous UV terrain extends beyond all mobile sight lines. Purple mineral
    // streaks and worn terracotta lanes distinguish this workshop from the fields.
    function earth(){
      const c=document.createElement('canvas');c.width=2048;c.height=1536;
      const ctx=c.getContext('2d'),x0=-24,z0=-22,w=48,h=39;
      ctx.setTransform(c.width/w,0,0,c.height/h,-x0*c.width/w,-z0*c.height/h);
      const grad=ctx.createLinearGradient(-8,5,10,-13);
      grad.addColorStop(0,'#b19b88');grad.addColorStop(.40,'#c3a181');grad.addColorStop(.76,'#c4a080');grad.addColorStop(1,'#a88d78');
      ctx.fillStyle=grad;ctx.fillRect(x0,z0,w,h);
      function dot(x,z,rx,rz,col,angle=0){
        ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(x,z,rx,rz,angle,0,turn);ctx.fill();
      }
      function line(points,col,width){
        ctx.strokeStyle=col;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
        ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.stroke();
      }
      for(let j=0;j<2300;j++){
        const x=x0+w*random(),z=z0+h*random();
        dot(x,z,.12+random()*.67,.04+random()*.21,random()>.44?'rgba(118,103,104,.13)':'rgba(180,140,104,.20)',-.22+random()*.36);
      }
      const trails=[
        [[[-20,7.4],[-7.3,5.4],[-4.8,4],[-2.9,2.79],[-1,2.2],[1.2,1.71],[2.53,.76],[3.36,-.83],[3.94,-2.01]],1.30],
        [[[.26,2.16],[-1.72,1.07],[-3.31,.20],[-4.83,.05]],.98],
        [[[-4.16,.19],[-4.65,-.65],[-4.22,-1.64],[-3.26,-3.15]],.82]
      ];
      for(const [pts,width] of trails){
        const curve=new T.CatmullRomCurve3(pts.map(([x,z])=>v(x,0,z))),len=curve.getLength();
        const points=curve.getSpacedPoints(Math.ceil(len*4)).map(x=>[x.x,x.z]);
        line(points,'rgba(125,105,88,.36)',width+.20);line(points,'#c3a78a',width+.09);
        line(points,'#d0b192',width-.11);
        for(let i=0;i<len*40;i++){
          const t=random(),p=curve.getPointAt(t),direction=curve.getTangentAt(t),s=random()>.5?1:-1,off=width*(.38+random()*.21)*s;
          dot(p.x-direction.z*off,p.z+direction.x*off,.035+random()*.13,.020+random()*.035,
            random()>.5?'rgba(149,120,99,.34)':'rgba(204,175,151,.71)',Math.atan2(direction.z,direction.x));
        }
      }
      for(let j=0;j<5100;j++){
        const x=x0+w*random(),z=z0+h*random(),l=.015+random()*.100;
        dot(x,z,l,.006+l*(.17+random()*.21),random()>.5?'rgba(245,219,184,.36)':'rgba(105,83,79,.30)',random()*pi);
      }
      for(let j=0;j<110;j++){
        const x=-8.5+17*random(),z=-11.8+6.4*random(),dir=random()*pi;
        const a=[[x,z]],len=.18+random()*.68;
        for(let k=1;k<=3;k++)a.push([x+len*k/3*Math.cos(dir),z+len*k/3*Math.sin(dir)+(random()-.5)*.13]);
        line(a,'rgba(113,81,70,.32)',.012+random()*.015);
      }
      function shadow(x,z,rx,rz,strength=.25,angle=0){
        ctx.save();ctx.translate(x,z);ctx.rotate(angle);ctx.scale(rx,rz);
        const shade=ctx.createRadialGradient(0,0,0,0,0,1);
        shade.addColorStop(0,'rgba(56,51,61,'+strength+')');shade.addColorStop(.55,'rgba(60,53,61,'+(strength*.73)+')');
        shade.addColorStop(1,'rgba(60,53,61,0)');ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
      }
      shadow(5.12,-7.94,2.58,2.19,.64,-.13);shadow(7.0,-5.8,1.19,.61,.42,.03);
      for(const [x,z,rx,rz] of [[7.50,-8.47,.94,.52],[8.55,-7.91,.65,.44],[2.15,-7.76,.77,.50],
        [2.16,-6.85,.45,.33],[.37,-8.15,.41,.33],[.82,-8.45,.36,.27],[1.09,-8.08,.31,.22],
        [8.73,-10.15,.40,.31],[9.12,-10.18,.30,.22]]){
        shadow(x+.15,z-.11,rx*1.20,rz*1.14,.54,-.21);
      }
      for(const x of [1.7,9.2])for(const z of [-10.35,-11.53])
        line([[x,z],[x+1.18,z-1.08]],'rgba(73,64,66,.33)',.111);
      for(let j=0;j<44;j++){
        const x=1.6+j*.165;
        line([[x+1.25,-11.63],[x+1.46,-12.98]],'rgba(78,70,73,.20)',.043);
      }
      shadow(-4.82,-.45,1.17,.64,.55);shadow(-.17,1.27,.40,.26,.47);
      // The canvas casts a blue-grey shadow on the equipment at the rear of camp.
      ctx.fillStyle='rgba(61,69,82,.31)';ctx.beginPath();ctx.moveTo(-3.60,.10);ctx.lineTo(-.66,-.21);ctx.lineTo(-.94,1.49);ctx.lineTo(-3.59,1.58);ctx.closePath();ctx.fill();
      for(const [x,z] of [[-3.57,.67],[-.81,.67],[-3.57,2.12],[-.81,2.12]])line([[x,z],[x+.73,z-.64]],'rgba(76,69,73,.32)',.083);
      for(const [x,z,rx,rz] of [[-6.3,4.87,1.63,.7],[-2.61,4.62,1.51,.61],[1.08,3.62,1.20,.55],
        [2.08,-1.10,.84,.56],[5.02,-.60,1,.47],[-3.38,-3.31,1.12,.56]])shadow(x+.23,z-.12,rx,rz,.34);
      const p=[],uv=[],indices=[],nx=22,zs=[-22,-15,-11,-7,-5.12,-4.89,-4.56,-4.26,-3.92,-2,3,9,17];
      for(const z of zs)for(let j=0;j<=nx;j++){
        const x=x0+w*j/nx;p.push(x,terrace(z),z);uv.push(j/nx,1-(z-z0)/h);
      }
      for(let i=0;i<zs.length-1;i++)for(let j=0;j<nx;j++){
        const a=i*(nx+1)+j,b=a+nx+1;indices.push(a,b,a+1,a+1,b,b+1);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
      const tex=new T.CanvasTexture(c);tex.anisotropy=2;if(kit.config.srgbOutput)tex.encoding=T.sRGBEncoding;
      world.add(new T.Mesh(g,new T.MeshLambertMaterial({map:tex})));
    }

    const clay=['#af5c43','#be6d4e','#ae5d48','#c07858','#bd6a49','#b16b50','#a55c4b'];
    const fired=['#915548','#874d40','#955542','#8f5a48','#a35d49'];
    const kilnX=4.70,kilnZ=-7.30;
    const diameter=h=>1.52+.24*Math.cos(h*.76)-.040*h-(h>1.56?.26*(h-1.56):0);
    function kiln(b){
      const courses=15,h=.21,y0=field+.035;
      function point(a,y,r){return [kilnX+Math.sin(a)*r,y0+y,kilnZ+Math.cos(a)*r*.86];}
      for(let k=0;k<courses;k++){
        const y=k*h,ri=diameter(y),rt=diameter(y+h),n=k>11?20:26,st=turn/n,offset=k%2?.5:0;
        const arc=y<.67?.78:y<1.47?Math.sqrt(Math.max(0,.78*.78-(y-.67)*(y-.67))):0;
        const cut=arc?Math.asin(Math.min(1,arc/ri)):0;
        for(let j=0;j<n;j++){
          const lo=(j+offset)*st-pi,hi=lo+st;
          // Clip each brick to the arched opening. Never place a solid face behind it.
          const sides=cut?[[lo,Math.min(hi,-cut)],[Math.max(lo,cut),hi]]:[[lo,hi]];
          for(const [left,right] of sides){
            if(right-left<.033)continue;
            const a=left+.007,d=right-.007,out=ri+(random()-.5)*.029,top=rt+(random()-.5)*.022,yo=y+.006,yt=y+h-.012;
            const frontL=point(a,yo,out),frontR=point(d,yo,out),topL=point(a,yt,top),topR=point(d,yt,top);
            const dark=k>11||(cut&&Math.abs((left+right)/2)<cut+.14&&k<6);
            face(b,[frontL,frontR,topR,topL],pick(dark?fired:clay));
            const innerL=point(a,yt,top-.18),innerR=point(d,yt,top-.18);
            face(b,[topL,topR,innerR,innerL],pick(dark?['#a16651','#985d4b']:['#c77c58','#c97c5e','#bd6f54']));
            face(b,[frontL,topL,innerL,point(a,yo,out-.18)],'#865142');
            face(b,[frontR,topR,innerR,point(d,yo,out-.18)],'#915341');
            face(b,[point(a,yo,out-.18),point(d,yo,out-.18),innerR,innerL],k>10?'#633f37':'#513b38');
            face(b,[point(left,y,ri-.155),point(right,y,ri-.155),point(right,y+h,rt-.155),point(left,y+h,rt-.155)],
              k>10?'#653f36':'#945d4c');
          }
        }
      }
      const tip=courses*h,tRadius=diameter(tip),rimInner=tRadius-.245;
      for(let j=0;j<20;j++){
        const a=j*turn/20+.009,c=(j+1)*turn/20-.009;
        face(b,[point(a,tip,tRadius+.025),point(c,tip,tRadius+.025),point(c,tip+.097,tRadius+.055),point(a,tip+.097,tRadius+.055)],pick(fired));
        face(b,[point(a,tip+.097,tRadius+.055),point(c,tip+.097,tRadius+.055),point(c,tip+.107,rimInner),point(a,tip+.107,rimInner)],'#ad785b');
        face(b,[point(a,tip+.107,rimInner),point(c,tip+.107,rimInner),point(c,tip-.194,rimInner-.022),point(a,tip-.194,rimInner-.022)],'#63473c');
      }
      ell(b,kilnX,y0+tip-.206,kilnZ,rimInner,.012,rimInner*.86,'#342e31');
      // A continuous soot lining keeps daylight from showing through the joints
      // below the rim or in a low, mobile view through the mouth.
      for(let j=0;j<26;j++){
        const a=j*turn/26,c=(j+1)*turn/26;
        face(b,[point(a,tip+.066,rimInner-.008),point(c,tip+.066,rimInner-.008),
          point(c,tip-.33,rimInner+.035),point(a,tip-.33,rimInner+.035)],'#4e3933');
      }

      const front=kilnZ+1.40,base=y0+.025,crown=.69;
      // Fanned firebrick voussoirs and deep, soot-dark reveals make the mouth a true arch.
      const archPt=(theta,r,z)=>[kilnX+Math.cos(theta)*r,base+crown+Math.sin(theta)*r,z];
      for(let j=0;j<15;j++){
        const a=pi*j/15+.009,c=pi*(j+1)/15-.009,ri=.715,ro=.994;
        const inset=(x)=>front+.28-.16*Math.pow(Math.abs(x-kilnX),1.80);
        const p=[archPt(a,ri,front),archPt(c,ri,front),archPt(c,ro,front),archPt(a,ro,front)];
        p.forEach(q=>q[2]=inset(q[0]));
        face(b,p,pick(j%5===0?['#b97958','#a85f4a']:clay));
        const back=p.map(q=>[q[0],q[1],q[2]-.30]),outer=p.map(q=>[q[0],q[1],q[2]-.13]);
        face(b,[p[0],p[1],back[1],back[0]],'#6f473d');
        face(b,[p[2],p[3],outer[3],outer[2]],'#c78461');
      }
      for(const s of [-1,1])for(let j=0;j<4;j++){
        brick(b,kilnX+s*.85,base+.088+j*.17,front+.067,.26,.162,.45,pick(clay));
        brick(b,kilnX+s*.699,base+.083+j*.17,front-.125,.05,.162,.39,'#70483e');
      }
      // The back of the chamber stays dark. Only a little residual warmth is visible at floor level.
      brick(b,kilnX,base+.55,front-.49,1.48,1.16,.13,'#372f30');
      for(let j=0;j<5;j++)for(let k=0;k<4;k++){
        const x=kilnX-.63+k*.34+(j%2)*.056;
        brick(b,x,base+.136+j*.205,front-.412,.322,.194,.020,
          ['#443537','#403335','#3d3234','#413539'][(k+j*3)%4]);
      }
      ell(b,kilnX,base+.055,front-.216,.65,.048,.243,'#65483e');
      for(let j=0;j<13;j++){
        const x=kilnX-.51+random()*1.02,z=front-.38+.24*random();
        rock(b,x,base+.072,z,.043+random()*.079,.022+random()*.031,.058,pick(['#755343','#8f5d42','#6b4a40']),random()*pi);
      }
    }
    function ashes(b){
      const xpos=6.80,zpos=-5.72,n=38,jitter=Array.from({length:n},()=>random());
      const palette=['#9d9281','#a89d89','#aaa08c','#968a7d','#b2a591','#a39a8b'];
      function pile(x,z,rx,rz,h,seed){
        const rings=[],levels=6;
        for(let l=0;l<=levels;l++){
          const r=l/levels,ring=[];
          for(let i=0;i<n;i++){
            const a=i*turn/n,noise=(jitter[i]-.5)*.15+.075*Math.sin(3*a+seed)+.045*Math.sin(7*a+seed);
            const y=field+.011+h*(1-Math.pow(r,1.28))*(.98-.10*r+.12*Math.cos(2*a)*r)+(l===0?0:r*(1-r)*random()*.11);
            ring.push([x+r*Math.cos(a)*rx*(1+noise)+.09*(1-r),y,z+r*Math.sin(a)*rz*(1+noise)-.033*(1-r)]);
          }
          rings.push(ring);
        }
        const position=[],indices=[];
        rings.forEach(r=>r.forEach(p=>position.push(...p)));
        for(let j=0;j<levels;j++)for(let i=0;i<n;i++){
          const k=(i+1)%n;
          indices.push(j*n+i,(j+1)*n+k,(j+1)*n+i);
          if(j)indices.push(j*n+i,j*n+k,(j+1)*n+k);
        }
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));
        g.setIndex(indices);g.computeVertexNormals();
        b.add(g,(px,py,pz)=>K('#978e83').clone().lerp(K('#bbb09e'),
          Math.max(0,Math.min(1,.17+.49*(py-field)/h+.14*Math.sin((px-pz)*3.8)))));
      }
      pile(xpos,zpos,.80,.50,.34,.65);pile(xpos+.49,zpos+.05,.40,.28,.20,1.93);
      for(let i=0;i<72;i++){
        const a=random()*turn,r=.70+random()*.54;
        const x=xpos+Math.cos(a)*r*.93,z=zpos+Math.sin(a)*r*.55;
        rock(b,x,field+.015,z,.015+random()*.044,.014+random()*.016,.020+random()*.035,pick(palette),random()*pi);
      }
    }

    function shelf(b,x,z,w,d,h,rot=0){
      const footprint=[[-.55,-.12],[-.29,-.46],[.22,-.53],[.53,-.21],[.47,.25],[.12,.48],[-.32,.36]]
        .map(([a,c])=>[a*(.83+.31*random()),c*(.84+.31*random())]);
      const tiers=[[0,1.11],[.23,1.01],[.29,1],[.61,.94],[.69,.91],[1,.82]].map(([f,k])=>
        footprint.map(([a,c],i)=>{
          const px=k*w*a,pz=k*d*c;
          return [x+px*Math.cos(rot)+pz*Math.sin(rot),terrace(z)+.01+h*f*(.89+.08*Math.sin(i*1.8+rot)),z-px*Math.sin(rot)+pz*Math.cos(rot)];
        }));
      for(let i=0;i<tiers.length-1;i++)for(let j=0;j<footprint.length;j++){
        const n=(j+1)%footprint.length;face(b,[tiers[i][j],tiers[i][n],tiers[i+1][n],tiers[i+1][j]],
          ['#786c69','#aa8d79','#a58a7a','#7f6f6d','#b7a38d'][i]);
      }
      face(b,tiers[5],'#b2a795');
      const tip=tiers[5][4];
      rod(b,v(...tip),v(x+.16*w,terrace(z)+h*.91+.020,z+.10*d),.014,'#8e7f73',.007);
      for(let k=0;k<4;k++)rock(b,x+w*(.27+random()*.28),terrace(z)+.027,z+d*(.23+random()*.25),.079+random()*.09,.05+random()*.03,.068+random()*.06,'#ac9886',random()*pi);
    }
    function reeds(b,x,y,z,scale){
      for(let i=0;i<7;i++){
        const a=turn*i/7+.34*random(),h=scale*(.40+.6*random()),w=h*.066,s=h*(.26+random()*.24);
        face(b,[[x-Math.sin(a)*w,y,z+Math.cos(a)*w],[x+Math.sin(a)*w,y,z-Math.cos(a)*w],
          [x+Math.cos(a)*s,y+h,z+Math.sin(a)*s]],pick(['#898465','#b4a379','#7d8367']));
      }
    }
    function ridge(b){
      for(const data of [
        [-7.46,3.18,2.32,1.14,.62,.16],[-6.66,3.50,1.12,.67,.31,.12],[-6.42,5.05,2.71,1.43,.52,-.22],
        [-4.74,5.24,1.38,.81,.29,-.21],[-2.70,4.83,2.22,1.26,.51,.24],[-1.24,4.46,1.28,.83,.30,.22],
        [.93,3.89,1.71,.94,.35,-.21],[1.66,.46,1.05,.64,.42,-.65],[2.11,2.04,1.32,.75,.43,-.51],
        [5.0,-.56,1.74,.82,.49,-.89],[4.98,-1.49,1.17,.58,.34,-.92],[-3.31,-3.56,2.06,1.12,.28,.17],
        [-4.52,-3.30,1.08,.73,.39,-.29],[-6.10,-1.96,1.40,.85,.41,-.65]
      ])shelf(b,...data);
      for(let i=0;i<52;i++){
        const x=-12+.46*i,z=-3.83+.14*Math.sin(x*1.3);
        if(Math.abs(x+3.3)<1.5||Math.abs(x-3.9)<1.24)continue;
        if(i%2===0)rock(b,x,.015,z,.14+random()*.14,.058+random()*.051,.12+random()*.11,pick(['#ac9e8f','#9a8a81']),random()*pi);
      }
      for(const [x,z] of [[-6.61,3.91],[-6.28,3.64],[-5.61,5.00],[-2.22,4.23],[-.90,4.67],[.67,3.39],[2.5,2.34],
        [1.41,.13],[3.79,-3.21],[4.90,-.29],[-3.95,-2.91],[-5.94,-1.40],[-6.26,-1.33]]){
        reeds(b,x,0,z,.37);reeds(b,x+.20,.012,z+.11,.25);
      }
      // Low slips of stone on either side of the tight bend show exactly where the pass narrows.
      for(const [x,z] of [[.82,.73],[1.09,.48],[1.36,.35],[2.56,1.62],[2.75,1.44],[2.95,1.13]]){
        rock(b,x,.016,z,.16,.065,.145,'#a99882',random()*pi);
      }
      for(let j=0;j<4;j++)brick(b,-3.30,.030+j*.014,-2.37-j*.20,1.05-j*.043,.059,.23,j%2?'#b6a28d':'#9a8d83',.17);
    }
    function camp(b){
      const wood='#6a554c',teal='#397672',gold='#c79f65';
      const posts=[[-3.56,.59,2.10],[-.81,.59,2.19],[-3.63,1.73,1.90],[-.89,1.71,1.97]];
      for(const [x,z,h] of posts){
        rod(b,v(x-.03,0,z),v(x,h+.085,z),.071,wood,.045);
        for(let i=0;i<3;i++)rod(b,v(x,h-.08-i*.034,z),v(x,h-.06-i*.034,z),.065,'#c4a179');
      }
      rod(b,v(-3.65,2.13,.58),v(-.72,2.21,.58),.069,'#8f6b52',.050);
      function canvasAt(u,t){
        return [-3.67+2.96*u-.068*t,2.15+.10*u-.25*t-.21*Math.sin(pi*t)-.11*Math.sin(pi*u)+.034*Math.sin(u*4.1*pi+t*2),
          .54+1.26*t+.041*Math.sin(pi*u)];
      }
      for(let i=0;i<24;i++)for(let j=0;j<5;j++){
        const c=(i===2||i===3||i===20)?'#d3b17a':i===4||i===19?'#a2ada0':i%6===0?'#38706e':i%3===0?'#478281':'#417c79';
        face(b,[canvasAt(i/24,j/5),canvasAt((i+1)/24,j/5),canvasAt((i+1)/24,(j+1)/5),canvasAt(i/24,(j+1)/5)],c);
        if(j===4){
          const a=canvasAt(i/24,1),q=canvasAt((i+1)/24,1),drop=.12+.021*Math.sin(i*1.32);
          face(b,[a,q,[q[0],q[1]-drop,q[2]+.012],[a[0],a[1]-drop,a[2]+.007]],i===3||i===20?'#bc9a65':teal);
          if(i%2===0)rod(b,v(a[0]+.028,a[1]-.06,a[2]),v(a[0]+.039,a[1]-.206,a[2]+.031),.010,'#b1aca0',.005);
        }
      }
      // The visitor's pale floor mat, two cases and repair bag sit inside the turquoise shade.
      brick(b,-2.21,.022,1.19,1.79,.031,.73,'#97886c',-.041);
      for(let i=0;i<17;i++)brick(b,-3.04+i*.103,.041,1.181,.031,.014,.75,i%4===0?'#69847c':'#c3aa80',-.041);
      for(const [x,z,s] of [[-2.96,.72,.75],[-1.31,.70,.61]]){
        brick(b,x,.263*s,z,.64*s,.48*s,.48*s,'#9e7958');
        for(const d of [-1,1]){
          brick(b,x+d*.215*s,.264*s,z,.069*s,.50*s,.51*s,'#507674');
          ell(b,x+d*.215*s,.34*s,z+.255*s,.018,.019,.009,gold);
        }
        brick(b,x,.517*s,z,.68*s,.044*s,.52*s,'#a68967');
      }
      ell(b,-2.37,.143,.68,.25,.14,.171,'#8b6957',-.32);
      tube(b,[[-2.55,.152,.69],[-2.5,.34,.67],[-2.27,.32,.63],[-2.22,.187,.66]],.019,'#79674f');
      // The straps are the team's equipment. Folded shoulder webbing, a brass keeper and
      // an open pack remain visibly distinct from historical workshop tools.
      const x=-4.79,z=-.60;
      brick(b,x,.665,z,1.51,.11,.75,'#8e6f5a');
      for(const a of [-1,1])for(const c of [-1,1])brick(b,x+a*.60,.304,z+c*.275,.095,.60,.09,'#765f50');
      brick(b,x,.237,z,1.22,.055,.46,'#987b65');
      brick(b,x,.73,z,1.27,.016,.58,'#3c626e');
      for(let i=0;i<5;i++)brick(b,x-.56+i*.28,.743,z,.023,.012,.58,i%2?'#ab9f7f':'#8f9889');
      brick(b,x-.22,.753,z,.67,.021,.083,'#c49a68',-.37);
      for(const a of [-1,1])brick(b,x-.01+a*.055,.782,z-.06,.010,.023,.096,gold,-.37);
      for(let i=0;i<4;i++)b.add(new T.TorusGeometry(.105+i*.016,.017,5,18),i%2?'#a07c53':'#ba9361',
        TR(x+.36,.763+i*.017,z+.04,pi/2,0,.22,1,.8,1));
      tube(b,[[x+.32,.76,z+.12],[x+.29,.746,z+.26],[x+.22,.678,z+.388],[x+.20,.48,z+.401]],.029,'#c19a69');
      ell(b,x-.44,.330,z,.25,.083,.169,'#777f72',-.13);
      for(const [dx,dz] of [[-.46,.65],[.56,.41]])rock(b,x+dx,.063,z+dz,.16,.075,.13,'#a2927e',dx);
    }
    function jug(b,x,z,s){
      const pts=[[0,.14],[.065,.19],[.23,.28],[.44,.254],[.56,.148],[.65,.111],[.70,.135],[.732,.132],[.73,.094],[.65,.092]];
      b.add(new T.LatheGeometry(pts.map(([h,r])=>new T.Vector2(r*s,h*s)),14),pick(clay),TR(x,field+.016,z));
      disk(b,x,field+.668*s,z,.098*s,.100*s,.016,'#715142');
      disk(b,x,field+.37*s,z,.272*s,.274*s,.022,'#ce9a70');
    }
    function workshop(b){
      // Stored bricks, pottery and an open-sided drying rack establish a working yard.
      // They leave a clear gap between the observed kiln and the upper air.
      for(const [x,z,w,d,rows] of [[7.42,-8.79,4,3,4],[8.43,-8.07,3,2,3],[2.04,-8.08,3,2,3],[2.07,-7.00,2,2,2]]){
        for(let j=0;j<rows;j++)for(let i=0;i<w;i++)for(let k=0;k<d;k++){
          if((i===w-1&&k===d-1&&j===rows-1)||(rows===4&&i===0&&j>1&&k===1))continue;
          const cx=x+(i-(w-1)/2)*.342+(j%2?-.052:0),cz=z+k*.205;
          brick(b,cx,field+.102+j*.175,cz,.324,.156,.188,pick(clay),.022*Math.sin(i+j+k));
        }
      }
      for(const [x,z,s] of [[.37,-8.15,1.18],[.82,-8.45,.94],[1.09,-8.08,.75],[8.73,-10.15,1.10],[9.12,-10.18,.76]])jug(b,x,z,s);
      const x0=1.7,x1=9.2,z=-10.35;
      for(const x of [x0,x1]){
        rod(b,v(x,field,z),v(x,field+2.15,z-.01),.086,'#826a5b',.058);
        rod(b,v(x,field,z-1.18),v(x,field+2.44,z-1.2),.082,'#8f7361',.064);
      }
      rod(b,v(x0-.14,field+2.09,z),v(x1+.17,field+2.09,z),.078,'#9d7d65');
      rod(b,v(x0-.14,field+2.41,z-1.22),v(x1+.13,field+2.41,z-1.22),.076,'#9d7d65');
      for(let j=0;j<46;j++){
        const x=x0-.10+j*.165;
        rod(b,v(x,field+2.095,z+.079),v(x+.015,field+2.42,z-1.31),.029,pick(['#b89973','#a38568','#b89e80']),.024,5);
      }
      for(let j=0;j<11;j++){
        const x=-12+j*2.60,h=.8+random()*1.44,z=-13.2-random()*2.7;
        brick(b,x,field+h/2,z,2.46,h,2.0,pick(['#aa9687','#ac9382','#b29984']));
        brick(b,x,field+h+.030,z,2.57,.121,2.10,'#c3a68b');
        for(let i=0;i<2;i++)brick(b,x-.63+i*1.11,field+h*.62,z+1.011,.25,.41,.024,'#716568');
      }
      for(const [x,z,h,w] of [[-11,-19,2.63,9.81],[0,-20.5,3.47,11.24],[14,-18.96,2.76,10.92]]){
        b.add(new T.IcosahedronGeometry(1,0),pick(['#8e8c96','#a29a9a']),TR(x,field+.1,z,.19,x*.32,.11,w,h,2.8));
      }
    }

    function airborne(){
      // The observed particles already occupy the open sky over the workshop. Their
      // paths are independent of the kiln mouth, the camp and the player's actions.
      const layer=new T.Group(),states=[],n=218,coords=new Float32Array(n*3),colors=new Float32Array(n*3);
      const grains=['#d1c4b1','#6c6266','#736a70','#ccbfac','#807775'];
      for(let i=0;i<n;i++){
        states.push({x:-.44+random()*9.12,z:-11.4+random()*5.5,phase:random(),drop:.047+.036*random(),sway:.26+random()*.56});
        const tint=K(pick(grains));colors.set([tint.r,tint.g,tint.b],i*3);
      }
      const points=new T.BufferGeometry();points.setAttribute('position',new T.BufferAttribute(coords,3));points.setAttribute('color',new T.BufferAttribute(colors,3));
      const stamp=document.createElement('canvas');stamp.width=stamp.height=32;
      const brush=stamp.getContext('2d'),g=brush.createRadialGradient(16,16,0,16,16,15);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.51,'rgba(255,255,255,.93)');
      g.addColorStop(.84,'rgba(255,255,255,.32)');g.addColorStop(1,'rgba(255,255,255,0)');brush.fillStyle=g;brush.fillRect(0,0,32,32);
      const sprites=new T.Points(points,new T.PointsMaterial({vertexColors:true,map:new T.CanvasTexture(stamp),size:4.1,transparent:true,opacity:.86,depthWrite:false}));
      sprites.frustumCulled=false;layer.add(sprites);
      // Broken veils between the specks convey depth on small screens.
      const hazeMap=document.createElement('canvas');hazeMap.width=96;hazeMap.height=48;
      const haze=hazeMap.getContext('2d');
      for(let i=0;i<19;i++){
        const x=13+random()*66,y=16+random()*16,r=6+random()*12;
        const fog=haze.createRadialGradient(x,y,1,x,y,r);
        fog.addColorStop(0,'rgba(108,100,106,.25)');fog.addColorStop(.60,'rgba(144,134,132,.13)');fog.addColorStop(1,'rgba(151,146,140,0)');
        haze.fillStyle=fog;haze.fillRect(x-r,y-r,2*r,2*r);
      }
      const hazeMaterial=new T.SpriteMaterial({map:new T.CanvasTexture(hazeMap),opacity:.65,transparent:true,depthWrite:false});
      const patches=[];
      for(let i=0;i<8;i++){
        const sprite=new T.Sprite(hazeMaterial);sprite.scale.set(2.48+random()*.86,.76+random()*.38,1);
        // Leave the air immediately above the flue clear of opaque veils. A broad
        // sheet moving over both sides cannot be mistaken for a kiln smoke plume.
        const x=i%2===0?-.20+random()*2.85:6.54+random()*2.61;
        const y=1.65+random()*1.9,z=-8.8+random()*3.44;
        sprite.position.set(x,y,z);layer.add(sprite);patches.push({sprite,x,y,phase:random()*turn});
      }
      world.add(layer);layer.visible=false;
      return (t,visible)=>{
        layer.visible=visible;if(!visible)return;
        for(let i=0;i<n;i++){
          const p=states[i],f=(p.phase+t*p.drop)%1;
          coords[i*3]=p.x+1.23*f+Math.sin(t*.63+p.phase*turn)*p.sway;
          coords[i*3+1]=4.02-3.15*f;coords[i*3+2]=p.z+1.13+.29*Math.cos(t*.54+p.phase*turn);
        }
        points.attributes.position.needsUpdate=true;
        patches.forEach(p=>p.sprite.position.set(p.x+.36*Math.sin(p.phase+t*.51),p.y+.18*Math.cos(p.phase+t*.32),p.sprite.position.z));
      };
    }
    // These witnesses and the wrapped forearm belong to the later notebook scene.
    // Keeping the entire group out of the first observation also keeps its shadows
    // and props from hinting at the answer before either age group has earned it.
    function inspectionYard(){
      const layer=new T.Group();
      layer.name='작업자가 가리킨 뜰';
      world.add(layer);
      const clothing=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
      const from=b=>b.mesh(clothing);
      function link(b,start,end,r,paint,tip=r){
        rod(b,v(...start),v(...end),r,paint,tip,10);
      }
      function loft(b,rings,paint,shade){
        const n=20,p=[],triangles=[];
        for(const [z,width,low,high] of rings){
          for(let i=0;i<n;i++){
            const a=i*turn/n;
            p.push(width*Math.sin(a),(low+high)/2+Math.cos(a)*(high-low)/2,z);
          }
        }
        for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
          const k=j*n+i,next=j*n+(i+1)%n;
          triangles.push(k,k+n,next,next,k+n,next+n);
        }
        const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3));
        g.setIndex(triangles);g.computeVertexNormals();
        const offset=b.pos.length;
        b.add(g,paint);
        if(shade)for(let i=offset;i<b.pos.length;i+=3){
          const c=shade(b.pos[i],b.pos[i+1],b.pos[i+2]);
          b.col[i]=c.r;b.col[i+1]=c.g;b.col[i+2]=c.b;
        }
      }
      const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
      const ink=shadowCanvas.getContext('2d'),fade=ink.createRadialGradient(32,32,2,32,32,32);
      fade.addColorStop(0,'rgba(55,48,51,.56)');fade.addColorStop(.56,'rgba(55,48,51,.30)');fade.addColorStop(1,'rgba(55,48,51,0)');
      ink.fillStyle=fade;ink.fillRect(0,0,64,64);
      const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false});
      function shadow(x,y,z,w,d,rot){
        const s=new T.Mesh(new T.PlaneGeometry(w,d),shadowMat);
        s.rotation.set(-pi/2,0,rot);s.position.set(x,y+.017,z);s.renderOrder=1;layer.add(s);
      }
      function worker(seated){
        const actor=new T.Group(),body=new Builder(),head=new T.Group(),hb=new Builder();
        const skin=seated?'#96674f':'#a87657',shade=seated?'#875c48':'#936448';
        const linen=seated?'#bdba9f':'#d3b990',mantle=seated?'#557b7d':'#b78056',belt=seated?'#6f796b':'#765745';
        const hip=seated?.46:.80,shoulder=hip+.54;
        // A seated field worker supports the wrapped forearm at waist height.
        // The person at the camp, in a different garment, silently directs the gaze.
        for(const side of [-1,1]){
          const x=side*.106,knee=seated?[x*1.42,.37,.25]:[x,.410,.022];
          link(body,[x,hip-.047,-.01],knee,.090,skin,.065);
          link(body,knee,[seated?x*1.55:x,.08,seated?.29:.023],.062,shade,.040);
          ell(body,seated?x*1.55:x,.052,seated?.337:.070,.071,.043,.109,'#725a47');
        }
        disk(body,0,hip-.066,0,.152,seated?.199:.222,.381,linen,18);
        disk(body,0,hip+.235,0,.208,.151,.334,mantle,18);
        disk(body,0,hip+.408,0,.214,.199,.184,mantle,18);
        disk(body,0,hip+.087,0,.165,.166,.061,belt,18);
        ell(body,0,hip+.473,-.013,.201,.069,.151,mantle);
        if(seated){
          // A kilt drapes over the seated knees, with the lower legs visible under its hem.
          face(body,[[-.160,hip+.054,.074],[.152,hip+.054,.074],[.205,.423,.267],[-.203,.431,.273]],linen);
          face(body,[[-.203,.431,.273],[.205,.423,.267],[.200,.319,.279],[-.204,.327,.285]],'#b0ac94');
          for(let i=0;i<6;i++){
            const x=-.144+i*.056;
            link(body,[x,hip+.049,.083],[x*1.18,.422,.267],.006,'#d1c9aa',.003);
          }
        }
        // A diagonal fold crosses the shoulder and tucks under the travel belt.
        face(body,[[-.195,hip+.476,.073],[-.102,hip+.483,.179],[.16,hip+.117,.106],[.112,hip+.095,.147]],seated?'#749493':'#d1a475');
        for(let i=0;i<4;i++)link(body,[-.116+i*.069,hip+.065,.149],[-.144+i*.080,hip-.205,.164],.007,seated?'#a7a68d':'#bc9f7d',.003);
        link(body,[0,hip+.442,0],[0,hip+.575,0],.077,skin);
        actor.add(from(body));head.position.y=hip+.559;actor.add(head);
        ell(hb,0,.129,0,.140,.184,.131,skin);
        ell(hb,0,.245,-.030,.143,.082,.132,seated?'#594738':'#b1a381');
        if(!seated){
          disk(hb,0,.245,-.008,.145,.153,.051,'#dfcda5',16);
          ell(hb,.083,.104,-.097,.069,.135,.073,'#bda883',-.22);
        }else{
          // A cropped, dark linen headcloth avoids creating an identifying headdress.
          disk(hb,0,.252,0,.144,.150,.034,'#806951',16);
          ell(hb,-.115,.137,-.074,.039,.075,.063,'#594738');
        }
        ell(hb,0,.126,.125,.030,.039,.043,skin);
        for(const s of [-1,1]){
          ell(hb,s*.054,.160,.117,.017,.008,.009,'#493c31');
          ell(hb,s*.137,.115,-.010,.022,.040,.021,skin);
        }
        head.add(from(hb));
        const arms=[];
        for(const side of [-1,1]){
          const upper=new Builder(),lower=new Builder(),pivot=new T.Group(),elbow=new T.Group();
          const wrapped=seated?side===1:side===-1;
          pivot.position.set(side*.193,shoulder-.033,0);actor.add(pivot);
          elbow.position.set(side*.024,-.239,.012);pivot.add(elbow);
          ell(upper,side*.005,-.026,0,.072,.075,.069,mantle);
          link(upper,[0,0,0],[side*.024,-.239,.012],.072,skin,.054);
          link(upper,[0,0,0],[side*.008,-.093,.005],.077,mantle,.070);
          if(wrapped){
            // Overlapping linen strips have sloping hems, a tied end and natural
            // shadows. No marks on exposed skin or symbols are needed to read them.
            link(lower,[0,0,.007],[side*.019,-.208,.028],.061,'#ede0c2',.048);
            for(let i=0;i<5;i++){
              const y=-.018-i*.037,x=side*.019*i/5;
              lower.add(new T.CylinderGeometry(.061-i*.0028,.060-i*.0028,.034,14),
                ['#e7dcc0','#f5e7cb','#ddcfb5','#eee2c8','#e9dcc1'][i],TR(x,y,.010+i*.003,.085,0,side*(i%2?.13:-.14)));
            }
            face(lower,[[side*.060,-.107,.016],[side*.074,-.086,.051],[side*.086,-.142,.064],[side*.064,-.124,.032]],'#d0c1a6');
          }else{
            link(lower,[0,0,0],[side*.013,-.200,.024],.055,skin,.036);
          }
          ell(lower,side*.018,-.227,.034,.041,.057,.049,skin);
          if(!seated&&wrapped){
            link(lower,[side*.016,-.240,.048],[side*.010,-.305,.069],.019,skin,.012);
          }else{
            ell(lower,-side*.012,-.206,.056,.021,.031,.028,skin,0,-.46);
          }
          pivot.add(from(upper));elbow.add(from(lower));arms.push({pivot,elbow});
        }
        actor.userData.pose=(t,gesture)=>{
          const breath=Math.sin(t*1.34)*.018;
          const left=arms[0],right=arms[1];
          if(seated){
            // The pale sleeve rests over the dark garment, well below the face.
            right.pivot.rotation.set(-.14,0,.26);right.elbow.rotation.set(-1.06+breath,0,-.93);
            left.pivot.rotation.set(-.41,0,-.12);left.elbow.rotation.set(-1.13,0,.78);
            head.rotation.set(.14+.045*Math.sin(t*.68),.26+.10*Math.sin(t*.55),-.025);
          }else{
            const amount=Math.max(0,Math.min(1,(gesture-.32)/.92));
            const lift=amount*amount*(3-2*amount);
            left.pivot.rotation.set(-.48-.76*lift,-.20,-.43+.105*lift);
            left.elbow.rotation.set(-.71+.29*lift+breath,-.03,-.12);
            right.pivot.rotation.set(-.11+breath,0,.12);right.elbow.rotation.x=-.31;
            head.rotation.set(.016*Math.sin(t*.81),-.31*lift,0);
          }
        };
        if(seated)actor.userData.sleeve=()=>arms[1].elbow.localToWorld(v(.012,-.105,.020)).toArray();
        return actor;
      }
      function cow(){
        const root=new T.Group(),body=new Builder(),head=new T.Group(),hb=new Builder(),tail=new T.Group(),tb=new Builder();
        const hide='#8c8576',warm='#9d9382',shadowHide='#706b62',nose='#736e67';
        // A short-horned, grey work animal matches the silhouette in the approved courtyard still.
        const ochre=K('#a29987'),umber=K('#6f6a61'),hair=new T.Color();
        loft(body,[[-.75,.02,.64,1.03],[-.65,.24,.60,1.13],[-.46,.29,.55,1.18],[-.10,.32,.50,1.14],
          [.22,.298,.54,1.16],[.43,.24,.62,1.23],[.59,.15,.79,1.19],[.62,.07,.88,1.12]],hide,
          (x,y,z)=>hair.copy(umber).lerp(ochre,Math.min(.99,Math.max(.04,(y-.44)*1.21+.18*Math.sin(z*4.04+x*3.76)))));
        ell(body,0,.9,.43,.185,.230,.224,warm,0,-.25);
        face(body,[[-.010,1.0,.53],[-.010,.53,.55],[-.010,.61,.38],[-.010,.82,.32]],shadowHide);
        for(const s of [-1,1])for(const f of [-1,1]){
          const x=s*.22,z=f*.432;
          const k=[x+s*.021,.35,z+(f<0?.055:-.013)],ankle=[x+s*.012,.085,z+.025];
          ell(body,s*.174,.742,z,f<0?.121:.106,f<0?.200:.158,.141,hide,0,f<0?.17:-.17);
          link(body,[x,.732,z],k,.085,hide,.057);
          ell(body,k[0],k[1]+.020,k[2],.059,.065,.055,shadowHide);
          link(body,k,ankle,.054,shadowHide,.037);
          for(const toe of [-1,1])ell(body,ankle[0]+toe*.019,.046,ankle[2]+.018,.035,.038,.070,'#58554f');
          if(s===-1&&f===1){
            // The nearer foreleg has a simple protective wrapping, visible alongside the arm.
            link(body,[x+s*.021,.34,z+.003],[x+s*.016,.195,z+.016],.060,'#e1d2b9',.056);
            for(let j=0;j<3;j++)body.add(new T.CylinderGeometry(.060-j*.0015,.059-j*.0015,.027,12),
              j===1?'#cabda6':'#eddfc5',TR(x+s*.020,.316-j*.048,z+.009,.035,0,j%2?.14:-.13));
          }
        }
        root.add(from(body));head.position.set(0,1.04,.40);root.add(head);
        link(hb,[0,-.043,0],[0,.138,.31],.151,hide,.123);
        ell(hb,0,.101,.355,.148,.185,.173,hide,0,-.28);
        ell(hb,0,-.009,.492,.111,.117,.145,warm,0,-.32);
        ell(hb,0,-.045,.583,.113,.067,.088,nose,0,-.18);
        ell(hb,0,.138,.478,.042,.093,.011,'#b6ac96',0,-.38);
        for(const s of [-1,1]){
          ell(hb,s*.051,-.035,.656,.018,.013,.012,'#4e4a45');
          ell(hb,s*.125,.138,.418,.021,.022,.019,'#383731');
          ell(hb,s*.137,.144,.424,.007,.008,.007,'#c7bea7');
          ell(hb,s*.197,.145,.270,.105,.046,.056,shadowHide,-s*.31);
          ell(hb,s*.206,.151,.296,.073,.023,.025,'#9c8a77',-s*.31);
          const p=[[s*.101,.22,.311],[s*.191,.275,.267],[s*.256,.349,.227],[s*.270,.418,.230]];
          for(let j=0;j<3;j++)link(hb,p[j],p[j+1],[.052,.036,.020][j],['#938975','#c1b396','#b3a387'][j],[.036,.019,.005][j]);
        }
        head.add(from(hb));tail.position.set(0,1.07,-.67);
        tube(tb,[[0,0,0],[.01,-.17,-.045],[.016,-.34,-.068],[.028,-.48,-.048]],.021,shadowHide);
        ell(tb,.029,-.521,-.047,.039,.074,.040,'#6c665b');tail.add(from(tb));root.add(tail);
        root.userData.pose=t=>{
          head.rotation.set(.15+.145*Math.sin(t*.63),-.01+.085*Math.sin(t*.48+.29),.018*Math.sin(t*.93));
          tail.rotation.z=.19*Math.sin(t*1.16);
        };
        root.userData.brow=()=>head.localToWorld(v(0,.13,.42)).toArray();
        return root;
      }
      const furniture=new Builder();
      brick(furniture,-.48,field+.214,-6.36,.57,.407,.48,'#a68b70',.12);
      brick(furniture,-.48,field+.421,-6.36,.63,.070,.52,'#b9a382',.12);
      brick(furniture,-.47,field+.461,-6.34,.53,.018,.47,'#777d70',.12);
      layer.add(from(furniture));
      const guide=put(layer,worker(false),.18,0,1.22,-2.96);
      const seated=put(layer,worker(true),-.48,field+.012,-6.20,.44);
      const beast=put(layer,cow(),.92,field+.016,-6.40,-.93);
      shadow(.18,0,1.22,.54,.38,-.06);shadow(-.50,field,-6.2,.78,.95,.18);
      shadow(.92,field,-6.39,.91,1.71,-.93);
      let previousMode='',gestureStart=0;
      function paint(t,mode){
        if(mode==='worker'&&previousMode!=='worker')gestureStart=t;
        guide.userData.pose(t,mode==='worker'?Math.max(0,t-gestureStart):2);
        seated.userData.pose(t,0);beast.userData.pose(t);previousMode=mode;
      }
      function photoSubjects(){
        return {bandage:seated.userData.sleeve(),animal:beast.userData.brow(),
          shoulder:beast.localToWorld(v(-.15,.98,.20)).toArray()};
      }
      return {layer,paint,photoSubjects};
    }
    function surfaceMesh(){
      const result=mesh(staticSet),pos=result.geometry.attributes.position.array,normal=result.geometry.attributes.normal.array;
      const uv=new Float32Array(pos.length/3*2);
      // Metre-scale grain continues over neighbouring bricks and stone faces. A
      // separate tiny map avoids an external texture request on first launch.
      for(let i=0;i<pos.length;i+=9){
        const nx=Math.abs(normal[i]),ny=Math.abs(normal[i+1]),nz=Math.abs(normal[i+2]);
        const axis=ny>nx&&ny>nz?1:nx>nz?0:2;
        for(let j=0;j<3;j++){
          const at=i+j*3,k=(at/3)*2;
          uv[k]=(axis===0?pos[at+2]:pos[at])*.77;
          uv[k+1]=(axis===1?pos[at+2]:pos[at+1])*.77;
        }
      }
      result.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
      const c=document.createElement('canvas');c.width=c.height=256;
      const g=c.getContext('2d'),rand=rng(1069);
      g.fillStyle='#f3f1ee';g.fillRect(0,0,256,256);
      for(let i=0;i<110;i++){
        const x=rand()*256,y=rand()*256,r=5+rand()*16;
        const gradient=g.createRadialGradient(x,y,1,x,y,r);
        gradient.addColorStop(0,'rgba(134,133,134,.18)');gradient.addColorStop(1,'rgba(160,161,162,0)');
        g.fillStyle=gradient;g.fillRect(x-r,y-r,2*r,2*r);
      }
      for(let i=0;i<2900;i++){
        const x=rand()*256,y=rand()*256,r=.14+rand()*1.21;
        g.fillStyle=rand()>.48?'rgba(119,119,122,.22)':'rgba(255,255,255,.40)';
        g.beginPath();g.ellipse(x,y,r,.31+r*.53,rand()*pi,0,turn);g.fill();
      }
      const grain=new T.CanvasTexture(c);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=2;
      if(kit.config.srgbOutput)grain.encoding=T.sRGBEncoding;
      mat.map=grain;return result;
    }
    const skyTint=new T.Color('#c8c7c4'),fogTint=new T.Color('#b7aca4');
    if(kit.config.srgbOutput){skyTint.convertSRGBToLinear();fogTint.convertSRGBToLinear();}
    scene.background=skyTint;scene.fog=new T.FogExp2(fogTint,.026);
    const sky=new T.HemisphereLight(0xdcecf0,0xaf9788,.56),sun=new T.DirectionalLight(0xffe6cc,.80);
    sun.position.set(-7,11,7);world.add(sky,sun);
    earth();ridge(staticSet);workshop(staticSet);kiln(staticSet);ashes(staticSet);camp(staticSet);
    // Beyond the detailed ground a thin matching apron fills the bottom corners
    // even on the steepest portrait camera; the horizon remains a separate layer.
    brick(staticSet,0,field-.18,-2,98,.32,94,'#ac9685');
    world.add(surfaceMesh());
    const skyDust=airborne();
    let yard=null;
    function update(t,mode='walk'){
      const inYard=mode==='worker'||mode==='yardWalk'||mode==='yard';
      skyDust(t,mode==='after');
      if(inYard&&!yard)yard=inspectionYard();
      if(yard){yard.layer.visible=inYard;if(inYard)yard.paint(t,mode);}
    }
    function dispose(){
      const geometries=new Set(),materials=new Set(),textures=new Set();
      world.traverse(node=>{
        if(node.geometry)geometries.add(node.geometry);
        if(node.material)materials.add(node.material);
      });
      materials.forEach(m=>{if(m.map)textures.add(m.map);m.dispose();});
      textures.forEach(tex=>tex.dispose());geometries.forEach(g=>g.dispose());
      scene.remove(world);
    }
    return {update,dispose,photoSubjects:()=>yard?.layer.visible?yard.photoSubjects():null};
  }
  window.KilnLookoutArt={create};
})();
