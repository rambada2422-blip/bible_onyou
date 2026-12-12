/* R1 · 홍해의 가족. 브라우저 및 ffmpeg를 사용하는 오프라인 제작 도구.
 * node tools/art/sea-family.js /tmp/sea-drafts 0 36 59 60 90 119 120 158 191 192 264 287
 * node tools/art/sea-family.js --audit /tmp/sea-audit
 * node tools/art/sea-family.js --frames /tmp/sea-frames [first last]
 * node tools/art/sea-family.js --encode /tmp/sea-frames /tmp/family.mp4
 * 본편이나 기존 영상은 읽거나 변경하지 않는다. 배경 행렬은 프로젝트의 요단 모형을 쓴다.
 * 각 프레임은 연속된 단일 시각에서 산출한다. 손과 발, 시선, 건너편은 각각 60·60·72·96장이다.
 */
const {chromium}=require('playwright');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(__dirname,'../../web3d');

function stage({width,height,ss,dry}){
  const T=THREE;
  BO3D.models={config:{srgbOutput:true}};
  const {PI,sin,cos,max,min,pow,abs,floor,sqrt}=Math,tau=2*PI;
  const V=(...args)=>new T.Vector3(...args),C=x=>new T.Color(x).convertSRGBToLinear();
  const mix=(a,b,t)=>a+(b-a)*t,clamp=t=>min(1,max(0,t)),frac=t=>t-floor(t);
  const ease=u=>{u=clamp(u);return u*u*(3-2*u);};
  const ramp=(a,b,t)=>ease((t-a)/(b-a));
  let seed=17;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[floor(rnd()*a.length)];
  const canvas=document.createElement('canvas');
  const re=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true,alpha:false});
  re.setSize(width,height,false);
  re.shadowMap.enabled=true;re.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,16/9,.04,220);
  const sunshine=new T.DirectionalLight(C('#ffe4c2'),1.21);
  sunshine.castShadow=true;
  sunshine.shadow.mapSize.set(width<950?1024:2048,width<950?1024:2048);
  sunshine.shadow.normalBias=.002;sunshine.shadow.bias=-.000065;
  const fill=new T.DirectionalLight(C('#a8e7ff'),.45);
  fill.position.set(2,.3,2);
  const rim=new T.DirectionalLight(C('#ffd7a4'),.84);
  rim.position.set(-1,.4,.9);
  scene.add(sunshine,sunshine.target,fill,rim,new T.HemisphereLight(C('#d4e0ff'),C('#d3a1ab'),.53));
  scene.fog=new T.FogExp2(C('#ffe0b9'),.028);
  const paint=(size,fn)=>{
    const c=document.createElement('canvas');c.width=c.height=size;
    fn(c.getContext('2d',{willReadFrequently:true}),size);
    const t=new T.CanvasTexture(c);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    return t;
  };
  const weave=paint(256,(c,n)=>{
    c.fillStyle='#fff';c.fillRect(0,0,n,n);
    for(let i=0;i<n;i+=2)for(let j=0;j<n;j+=2){
      c.fillStyle='rgba(40,20,10,'+(.075+rnd()*.14)+')';
      if((i+j)%4)c.fillRect(i,j,1,2);else c.fillRect(i,j,2,1);
    }
  });
  const stock=new Map();
  const mat=(s,fabric=false)=>{
    if(typeof s!=='string')return s;
    const key=s+fabric;
    if(!stock.has(key))stock.set(key,new T.MeshStandardMaterial({
      color:C(s),roughness:fabric?.94:.71,map:fabric?weave:null,side:fabric?T.DoubleSide:T.FrontSide
    }));
    return stock.get(key);
  };
  const fabric=s=>mat(s,true);
  const group=(p,x=0,y=0,z=0)=>{
    const o=new T.Group();o.position.set(x,y,z);p.add(o);return o;
  };
  const mesh=(p,g,m,x=0,y=0,z=0,casts=true)=>{
    const o=new T.Mesh(g,mat(m));o.castShadow=casts;o.receiveShadow=true;
    o.position.set(x,y,z);p.add(o);return o;
  };
  const sphere=new T.SphereGeometry(1,24,18);
  const bean=(p,m,x,y,z,a,b,c)=>{
    const o=mesh(p,sphere,m,x,y,z);o.scale.set(a,b,c);return o;
  };
  const wire=(p,m,r,pts,closed=false,n=24)=>{
    const path=new T.CatmullRomCurve3(pts.map(q=>V(...q)),closed);
    return mesh(p,new T.TubeGeometry(path,n,r,9,closed),m);
  };
  // 임의의 물결, 옷자락, 물결치는 띠를 함께 그리는 격자. 봉합선의 양쪽 법선도 이음.
  function grid(columns,rows,fn,wrap=false){
    const g=new T.BufferGeometry(),points=[],uv=[],indices=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      const n=j*(columns+1)+i;
      uv.push(i/columns,j/rows);
      points.push(...fn(i/columns,j/rows,j));
      if(i<columns&&j<rows)indices.push(n,n+1,n+columns+1,n+1,n+columns+2,n+columns+1);
    }
    g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    function normals(){
      g.computeVertexNormals();
      if(wrap)for(let j=0;j<=rows;j++){
        const n=g.attributes.normal,a=j*(columns+1),b=a+columns;
        const v=V().fromBufferAttribute(n,a).add(V().fromBufferAttribute(n,b)).normalize();
        n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
      }
    }
    normals();
    const base=Float32Array.from(points);
    g.move=f=>{
      const pos=g.attributes.position;
      for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
        const n=j*(columns+1)+i;
        pos.setXYZ(n,...f(base[3*n],base[3*n+1],base[3*n+2],i/columns,j/rows));
      }
      pos.needsUpdate=true;normals();
    };
    return g;
  }
  function turn(p,m,rings,wavy=0,power=1){
    const g=grid(64,rings.length-1,(u,v,j)=>{
      const [y,a,b,z=0,x=0]=rings[j],t=u*tau;
      const r=1+wavy*(sin(t*8+y)+.5*cos(t*13)+.44*sin(t*3-y*2.4));
      const signed=x=>Math.sign(x)*pow(abs(x),power);
      return [x+a*r*signed(sin(t)),y,z+b*r*signed(cos(t))];
    },true);
    return mesh(p,g,m);
  }
  const Y=V(0,1,0);
  const hinge=(a,b,upper,lower,bend)=>{
    const d=b.clone().sub(a),l=d.length();d.normalize();
    const h=(l*l+upper*upper-lower*lower)/(2*l);
    return a.clone().addScaledVector(d,h).addScaledVector(bend.addScaledVector(d,-bend.dot(d)).normalize(),sqrt(max(0,upper*upper-h*h)));
  };
  const tube=(p,m,a,b)=>{
    const o=mesh(p,new T.CylinderGeometry(b,a,1,24),m);
    return (from,to)=>{
      const v=to.clone().sub(from);
      o.position.copy(from).lerp(to,.5);o.scale.y=v.length();
      o.quaternion.setFromUnitVectors(Y,v.normalize());
    };
  };
  // 천의 매듭에서 끝단으로 바람이 진행한다. 모든 매듭의 바람은 같은 방향이다.
  const moving=[];
  function tail(p,x,y,z,w,len,c,s,phase){
    const m=fabric(c);
    const g=grid(12,26,(u,v)=>[w*(u-.5)*(1-.12*v),-len*v,0]);
    const o=mesh(p,g,m,x,y,z);
    moving.push(t=>g.move((a,b,d,u,v)=>{
      const q=sin(6*t-9*v+phase)+.38*sin(10*t-7*v+u);
      return [a+len*v*(s*.16-.27*v)+.029*v*q,b*(.97-.25*v)+v*.014*q,
        .013*sin(7*u+3*v)+len*v*(.22+.44*v)+.044*q*v];
    }));
    return o;
  }
  const speed=.94,childX=.41,adultX=-.115,adultZ=.25;
  const skin='#b76f4b',honey='#d38c5e',hair='#341e1c';
  const pale='#f8dfb4',linen='#edd2a7',denim='#477f9d',navy='#264569',rust='#a74428',gold='#e7ad4c';

  // 두 얼굴은 실존 인물을 참조하지 않은 점토 인형. 눈을 먼저 돌리고 머리가 따라간다.
  function portrait(parent,young){
    const head=group(parent),tone=young?honey:skin;
    head.scale.setScalar(young?.89:1);
    turn(head,tone,[[-.156,.004,.007,-.036],[-.152,.042,.056,-.04],[-.135,.078,.084,-.029],
      [-.106,.111,.114,-.014],[-.072,.131,.138,-.003],[-.032,.14,.142],[.012,.138,.14],
      [.052,.135,.141],[.092,.124,.134],[.132,.098,.106],[.154,.05,.06],[.16,.003,.003]]);
    const eyes=[],brows=[];
    for(const s of [-1,1]){
      const ear=bean(head,tone,s*.133,-.036,.004,.033,.047,.023);ear.rotation.z=-s*.21;
      bean(head,'#a64e36',s*.144,-.036,-.014,.016,.031,.009);
      const eye=group(head,s*.055,-.021,-.13);
      eye.rotation.y=-s*.39;
      const sclera=bean(eye,'#ffe4be',0,0,0,.028,.026,.010);
      sclera.castShadow=false;
      const iris=group(eye,0,0,-.006);
      bean(iris,'#4d2923',0,0,0,.021,.026,.009);
      bean(iris,'#1d1420',0,.002,-.003,.016,.022,.009);
      bean(iris,new T.MeshBasicMaterial({color:C('#fff6da')}),-.006,.011,-.011,.0055,.0055,.003);
      wire(eye,hair,.0038,[[-.029,.006,-.004],[-.018,.022,-.004],[.004,.025,-.005],[.02,.019,-.005],[.028,.004,-.003]]);
      eyes.push({iris,eye});
      const brow=group(head,s*.056,.029,-.13);
      brow.rotation.y=-s*.4;
      wire(brow,hair,young?.006:.008,[[-.031*s,-.003,0],[-.011*s,.003,0],[s*.015,.004,0],[s*.033,-.006,.003]]);
      brows.push({brow,s});
      if(young)for(let j=0;j<3;j++){
        const x=.063+j*.011;
        bean(head,'#b66341',s*x,-.061+.005*sin(2.5*j),-.139*sqrt(1-x*x/.018),.0027,.0021,.003);
      }
    }
    bean(head,tone,0,-.046,-.14,.017,young?.024:.036,.017);
    bean(head,tone,0,-.062,-.148,.022,.014,.019);
    const lip=group(head,0,-.098,-.133);
    const smile=wire(lip,'#78382e',.0038,[[-.033,.006,.005],[-.018,0,.001],[0,-.003,-.001],[.018,0,.001],[.033,.006,.005]]);
    const mouth=bean(lip,'#69352e',0,0,0,.019,.007,.003);
    bean(head,hair,0,.047,.036,.158,.162,.145);
    if(young){
      for(let i=0;i<65;i++){
        const a=2.4*i,b=Math.acos(1-(i+.4)/65*1.54),x=sin(a)*sin(b),z=cos(a)*sin(b);
        const y=cos(b),r=.038+rnd()*.017;
        const lift=sqrt(max(0,-z))*.10;
        const curl=group(head,x*.15,.042+.171*y+lift,z*.152+.012);
        const color=pick(['#342021','#492923','#482720','#2d1b1a']);
        bean(curl,color,0,0,0,r,r*.94,r*.96);
        curl.rotation.y=a;curl.rotation.z=5*rnd();
        wire(curl,color,.007,[[r*.68,-r*.49,r*.61],[r*.73,.14*r,.71*r],[0,r*.68,r*.73],
          [-r*.67,.16*r,.78*r],[-r*.4,-r*.41,.88*r],[.045*r,-.19*r,.97*r],[.12*r,.02*r,.76*r]],false,22);
      }
    }else{
      // 내린 수염과 이마에서 뒷목으로 이어지는 머릿수건.
      for(let i=0;i<15;i++){
        const a=(i-7)*.205,c=cos(a);
        const part=bean(head,hair,sin(a)*.113,-.058-.069*c,-.107*c-.004,.035,.096-.047*c,.033);
        part.rotation.z=sin(a)*.29;
      }
      for(const s of [-1,1]){
        const part=bean(head,hair,.031*s,-.086,-.129,.036,.016,.014);part.rotation.z=-.30*s;
      }
      const wrap=group(head,0,.033,0);
      turn(wrap,fabric(pale),[[-.03,.127,.134,.024],[.034,.16,.166,.006],[.088,.16,.166],
        [.129,.141,.15],[.158,.114,.12],[.186,.065,.069],[.192,.002,.002]],.012);
      for(let j=0;j<3;j++){
        const r=.155+.003*j;
        const band=turn(wrap,fabric([linen,pale,'#f6d8a5'][j]),[[0,r*.9,r,.012],[.009,r,r*1.08],[.024,r*1.04,r*1.09],[.048,r,r*1.04],[.053,r*.9,r]]);
        band.position.y=.002+.028*j;band.rotation.z=(j%2?.12:-.095);
      }
      bean(wrap,fabric(pale),-.067,.018,.165,.06,.048,.06);
      tail(wrap,-.029,.023,.188,.127,.43,pale,1,3);
      tail(wrap,-.07,.023,.186,.073,.49,linen,-1,.7);
    }
    moving.push(t=>{
      const alarm=young?ramp(4.92,5.87,t)-ramp(6.53,7.35,t):ramp(4.94,5.57,t)-ramp(6.61,7.66,t);
      const gaze=ramp(5.05,5.55,t)-ramp(6.32,7.08,t);
      const nod=ramp(6.07,6.32,t)-ramp(6.32,6.64,t);
      const calm=ramp(6.21,7.04,t);
      head.rotation.order='YXZ';
      head.rotation.y=(young?1.065:-.78)*alarm+.062*sin(2.25*t)+(young?-.07:-.18);
      head.rotation.x=(young?.56:-.42)*alarm+(young?.045:-.13)*nod-.073+.028*cos(t*3);
      head.rotation.z=(young?-.08:.07)*alarm+.014*sin(4*t);
      const blink=abs(frac((t+(young?.62:.03))/2.31)-.5)*2.31;
      for(const {iris,eye} of eyes){
        iris.position.x=(young?-.006:.006)*gaze;
        iris.position.y=(young?.004:-.003)*gaze;
        eye.scale.y=.085+(young?.97:.83)*ramp(.004,.108,blink);
      }
      for(const {brow,s} of brows)brow.rotation.z=s*((young?-.24:.14)*(1-calm)+.03*sin(1.7*t));
      smile.scale.y=young?mix(-.42,1.3,calm):.8+alarm;
      mouth.scale.y=.001+.006*(1-calm);
    });
    return head;
  }
  // 아이가 두 팔에 안은 천 꾸러미. 서로 다른 감침, 씨실 띠, 양옆 묶음끈.
  function bundle(p){
    const b=group(p);
    const roll=(x,y,z,w,h,d,color)=>{
      const rg=group(b,x,y,z);
      turn(rg,fabric(color),[[-h,w*.75,d*.78],[-h*.94,w*.92,d*.92],
        [-h*.65,w*.985,d*.98],[0,w,d],[h*.63,w*.99,d*.98],[h*.91,w*.93,d*.91],
        [h,w*.79,d*.82],[h*1.03,.001,.001]],.008,.51);
      for(const side of [-1,1]){
        const ring=[];
        for(let i=0;i<32;i++){
          const a=i*tau/32;
          ring.push([side*w*(.989-.041*abs(sin(a))),h*.46*cos(a),d*.68*sin(a)]);
        }
        wire(rg,fabric(color),.0045,ring,true,40);
      }
      return rg;
    };
    roll(.005,-.051,0,.196,.041,.106,pale).rotation.z=.032;
    roll(-.006,.011,.002,.206,.036,.115,navy).rotation.y=-.034;
    roll(.003,.072,.008,.187,.039,.109,rust).rotation.z=-.028;
    for(const [y,r,d,c] of [[-.044,.005,.107,'#ca864c'],[.001,.003,.118,gold],[.019,.005,.118,'#99bec1'],
      [.06,.003,.102,'#f5b661'],[.072,.006,.103,pale],[.087,.002,.102,gold]]){
      const w=y>.04?.187:y>-.022?.206:.196;
      const z=y>.04?-.028:y>-.022?0:.032;
      const curve=Array.from({length:29},(_,i)=>{
        const x=mix(-.98,.98,i/28)*w;
        return [x,y+x*z,-d*pow(1-pow(abs(x/w),3.9),.256)];
      });
      wire(b,fabric(c),r,curve,false,32);
      for(const a of [curve[0],curve.at(-1)])bean(b,fabric(c),...a,r,r,r);
    }
    for(const s of [-1,1]){
      const x=.088*s;
      for(let j=0;j<2;j++){
        const a=x+j*.011;
        wire(b,fabric('#bd8c52'),.0065,[[a,-.077,-.1],[a,.016,-.122],[a,.095,-.106],[a,.115,-.062],
          [a,.115,.065],[a,.087,.114],[a,-.06,.111],[a,-.093,.082],[a,-.094,-.061]],true,54);
      }
      for(let i=0;i<8;i++){
        const z=.021*i-.08;
        wire(b,fabric(pale),.003,[[.155*s,-.071,z],[.197*s,-.067,z],[.214*s,-.084-rnd()*.015,z+.006]],false,8);
      }
    }
    return b;
  }

  const audit={minSole:1,maxLockedSlip:0,legExcess:0,armExcess:0,checkedVertices:0,outside:0};
  // 옷의 아래·위 3cm를 제외한 다리 표면을 같은 높이의 옷 단면과 대조한다.
  function inspectGarment(body,skirt,hem,waist){
    const garment=skirt.geometry.attributes.position.array;
    const local=body.matrix.clone().invert();
    for(const o of body.parent.children){
      if(!o.userData.leg)continue;
      const vp=o.geometry.attributes.position;
      for(let j=0;j<vp.count;j++){
        const q=V().fromBufferAttribute(vp,j).applyMatrix4(local);
        if(q.y<hem+.03||q.y>waist-.03)continue;
        const section=[];
        for(let a=0;a<64;a++){
          const start=a*3;
          let low=0,high=20;
          while(high-low>1){
            const f=floor((high+low)/2);
            if(garment[start+1+f*195]<q.y)low=f;else high=f;
          }
          const b=start+195*low,c=b+195;
          const w=clamp((q.y-garment[b+1])/(garment[c+1]-garment[b+1]));
          section.push([mix(garment[b],garment[c],w),mix(garment[b+2],garment[c+2],w)]);
        }
        let crossings=0;
        for(let n=0;n<64;n++){
          const [x,z]=section[n],[u,r]=section[(n+1)%64];
          if((x<q.x)!==(u<q.x)&&mix(z,r,(q.x-x)/(u-x))>q.z)crossings++;
        }
        audit.checkedVertices++;
        if(crossings%2!==1)audit.outside++;
      }
    }
  }
  // 팔꿈치와 무릎 위아래의 곡면을 한 벌로 잇는다. 가운데 단면의 방향은 두 뼈의 이등분선이다.
  function limb(p,tone,k,leg){
    const radii=leg?
      [[-.066,.023],[0,.039],[.14,.037],[.27,.040],[.46,.047],[.62,.0545],[.73,.055],
        [.86,.051],[.951,.056],[1,.058],[1.05,.06],[1.2,.066],[1.47,.074],[1.8,.077],[2,.077]]:
      [[-.031,.027],[0,.032],[.21,.036],[.43,.044],[.67,.052],[.83,.054],[.95,.054],
        [1,.057],[1.05,.057],[1.15,.059],[1.51,.066],[2,.071]];
    const g=grid(24,radii.length-1,(u,v,j)=>[sin(u*tau)*radii[j][1]*k,j,cos(u*tau)*radii[j][1]*k],true);
    const surface=mesh(p,g,tone);
    surface.frustumCulled=false;surface.userData.leg=leg;
    return (A,B,D)=>{
      const first=B.clone().sub(A).normalize(),next=D.clone().sub(B).normalize();
      const rings=radii.map(([u])=>{
        let point=u<1?A.clone().lerp(B,u):B.clone().lerp(D,u-1);
        if(u>.84&&u<1.16){
          const f=(u-.84)/.32;
          point=B.clone().addScaledVector(A.clone().sub(B),.16*(1-f)*(1-f))
            .addScaledVector(D.clone().sub(B),.16*f*f);
        }
        const axis=first.clone().lerp(next,ramp(.68,1.32,u)).normalize();
        const z=V(1,0,0).cross(axis).normalize();
        return {point,z,x:axis.clone().cross(z)};
      });
      g.move((x,j,z)=>{
        const r=rings[j];
        return r.point.clone().addScaledVector(r.x,x).addScaledVector(r.z,z).toArray();
      });
    };
  }
  const shade=paint(128,(c,n)=>{
    const a=c.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);
    a.addColorStop(0,'rgba(255,255,255,1)');a.addColorStop(.57,'rgba(255,255,255,.43)');
    a.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=a;c.fillRect(0,0,n,n);
  });
  function shadow(p,x,z,w,d,opacity){
    const a=mesh(p,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
      map:shade,transparent:true,color:C('#462433'),depthWrite:false,opacity
    }),x,.002,z,false);
    a.rotation.x=-PI/2;return a;
  }
  function leg(base,s,young,phase){
    const k=young?.74:1,tone=young?honey:skin;
    const pivot=group(base),foot=group(pivot);
    foot.scale.setScalar(k);
    turn(foot,'#673929',[[0,.055,.137,-.05],[.008,.061,.14,-.05],[.023,.059,.138,-.05],
      [.026,.056,.137,-.05],[.026,.001,.001,-.05]],0,.76);
    turn(foot,'#bd8051',[[.008,.0615,.1405,-.05],[.014,.0615,.1405,-.05]],0,.76);
    bean(foot,tone,0,.058,.016,.047,.047,.068);
    bean(foot,tone,0,.062,-.05,.05,.051,.089).rotation.x=-.24;
    bean(foot,tone,0,.046,-.112,.057,.028,.055);
    for(let j=0;j<5;j++){
      const a=(-.04+.021*j)*s;
      bean(foot,tone,a,.04,-.157+.004*j,.014-.0009*j,.015-.00085*j,.024-.001*j);
    }
    for(const sign of [-1,1]){
      wire(foot,'#8c4d31',.011,[[.052*sign,.017,-.131],[.058*sign,.05,-.127],[.041*sign,.078,-.111],
        [0,.105,-.08],[-.047*sign,.087,-.042],[-.052*sign,.024,-.017]]);
      wire(foot,'#743f2e',.01,[[.05*sign,.018,.051],[.047*sign,.083,.037],
        [.043*sign,.114,-.009],[.023*sign,.126,-.044],[0,.122,-.056],
        [-.035*sign,.102,-.066],[-.053*sign,.065,-.084],[-.056*sign,.025,-.088]]);
    }
    bean(foot,'#d19864',0,.111,-.08,.015,.009,.014);
    const legSurface=limb(base,tone,k,true);
    const stride=young?.823:1.17,st=.576,side=s*(young?.074:.102);
    const contact=shadow(base,side,0,.25*k,.51*k,.7);
    const imprints=[];
    for(let step=-2;step<19;step++){
      const t=(step-phase)*stride/speed;
      const z=(young?0:adultZ)-t*speed-stride*st*.5;
      const x=(young?childX:adultX)+side;
      const o=shadow(scene,x,z-.05*k,.16*k,.315*k,.35);
      const toe=shadow(scene,x,z-.146*k,.139*k,.102*k,.45);
      imprints.push({t,o,toe});
    }
    const dust=[];
    for(let i=0;i<15;i++){
      const r=k*(.004+.012*rnd());
      const dot=mesh(base,new T.IcosahedronGeometry(r,0),pick(['#cf8f55','#a65e33','#edbc79']),0,0,0,false);
      dust.push({dot,x:(rnd()-.5)*.105,v:rnd()*.4+.08,z:rnd()*.2,p:rnd()*.17});
    }
    let previous;
    return (t,hipY,sway)=>{
      const u=frac(t*speed/stride+phase),lift=clamp((u-st)/(1-st)),air=sin(PI*lift);
      const a=.205*(1-ramp(0,.115,u))-.41*(ramp(.44,.60,u)-ramp(.6,.86,u))+.205*ramp(.815,.974,u);
      const z=stride*(u-.5*st-ease(lift));
      const end=(a>0?.087:-.187)*k,alt=k*air*air*(.089+.032*cos(lift*PI));
      pivot.rotation.x=a;
      pivot.position.set(side+.024*s*air*air,alt+end*sin(a)+.001,z+end*(1-cos(a)));
      const activeZ=base.position.z+pivot.position.z+end*cos(a);
      if(previous&&t>previous.t&&t-previous.t<.042&&u>previous.u&&u<=st&&end===previous.end)
        audit.maxLockedSlip=max(audit.maxLockedSlip,abs(activeZ-previous.activeZ));
      previous={u,end,activeZ,t};
      audit.minSole=min(audit.minSole,pivot.position.y-end*sin(a));
      const A=V(0,.092*k,.007*k).applyQuaternion(pivot.quaternion).add(pivot.position);
      const H=V(side+sway,hipY,0);
      const la=young?.296:.428,lb=young?.292:.408;
      audit.legExcess=max(audit.legExcess,A.distanceTo(H)-la-lb);
      const K=hinge(H,A,la,lb,V(s*.116,0,-1));
      legSurface(A,K,H);
      contact.position.z=z-.052*k;contact.material.opacity=.56*(1-air*.85);
      for(const {t:hit,o,toe} of imprints){
        o.visible=t>hit;toe.visible=t>hit+.09;
      }
      for(const {dot,x,v,z:dz,p} of dust){
        const age=(u-.572-p)*stride/speed;
        dot.visible=age>=0&&age<.39;
        if(dot.visible){
          dot.position.set(side+x-age*.15,.004+v*age*(1-age/.39)*2.1,.288*stride-.177*k+(speed+dz)*age);
          dot.scale.setScalar(1-age/.39);
        }
      }
      return {A,K,H};
    };
  }

  function fingers(parent,m,lines,r){
    for(const pts of lines){
      wire(parent,m,r,pts,false,12);
      bean(parent,m,...pts[pts.length-1],r,r,r);
    }
  }
  function arm(base,young,s){
    const k=young?.72:1,tone=young?honey:skin,cloth=young?denim:linen;
    const sleeve=group(base);
    sleeve.scale.setScalar(k);
    turn(sleeve,fabric(cloth),[[-.067,.018,.018],[-.042,.078,.079],[.013,.094,.102],
      [.087,.098,.106],[.134,.096,.105],[.19,.108,.109],[.214,.113,.117],[.219,.094,.10]],.028);
    for(const [y,c,h] of [[.186,pale,.008],[.201,young?gold:denim,.012]]){
      turn(sleeve,fabric(c),[[y,.11,.116],[y+h,.114,.118]],.028);
    }
    const armSurface=limb(base,tone,k,false);
    return (S,W)=>{
      const la=young?.217:.312,lb=young?.209:.294;
      audit.armExcess=max(audit.armExcess,S.distanceTo(W)-la-lb);
      const E=hinge(S,W,la,lb,V(!young&&s>0?1.24:.56*s,-.89,young?.045:.58));
      sleeve.position.copy(S);sleeve.quaternion.setFromUnitVectors(Y,E.clone().sub(S).normalize());
      armSurface(W,E,S);
    };
  }
  function littleHands(b,s){
    // 손목 위치는 꾸러미에 고정한 손의 뿌리에서 구한다. 팔은 손을 향해 굽힌다.
    const hand=group(b,.207*s,-.051,-.045);
    hand.scale.x=s;
    bean(hand,honey,0,0,0,.021,.034,.048).rotation.x=.28;
    const rows=[];
    for(let j=0;j<4;j++){
      const y=.022-.014*j;
      rows.push([[.004,y,-.003],[.001,y+.005,-.031],[-.021,y+.006,-.059],
        [[-.054,-.061,-.056,-.043][j],y+.003-.001*j,-.069]]);
    }
    fingers(hand,honey,rows,.0078);
    fingers(hand,honey,[[[-.001,.009,.008],[.004,.037,-.013],[-.002,.055,-.033],[-.015,.067,-.048]]],.0104);
    return hand;
  }
  function comfort(parent){
    const hand=group(parent,-.151,.945,.044);
    bean(hand,skin,0,0,-.036,.046,.026,.058).rotation.x=-.13;
    const rows=[];
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.019;
      rows.push([[x,.006,-.058],[x,.002,-.084],[x,-.012,-.106],[x,-.04+i*.003,-.122]]);
    }
    fingers(hand,skin,rows,.0106);
    fingers(hand,skin,[[[.02,0,-.019],[.041,.014,-.028],[.062,.01,-.047],[.072,.003,-.061]]],.013);
    return hand;
  }
  function pack(body){
    const sack=group(body,-.09,1.104,.308);
    sack.rotation.z=.18;
    turn(sack,fabric('#c38138'),[[-.277,.02,.01],[-.265,.122,.125],[-.214,.224,.175],
      [-.145,.25,.202],[-.055,.258,.208],[.012,.245,.21],[.123,.185,.177],
      [.222,.096,.112,-.05],[.284,.059,.071,-.091],[.321,.106,.069,-.107],[.331,.003,.003,-.104]],.046);
    for(let i=0;i<4;i++){
      const row=[];
      for(let j=0;j<20;j++){
        const t=tau*j/20;
        row.push([.083*cos(t),.253+.008*i,.09*sin(t)-.071]);
      }
      wire(sack,fabric('#92542b'),.006,row,true);
    }
    const strap=group(body,-.141,1.36,0);
    for(let n=0;n<10;n++){
      const x=(n-4.5)*.011;
      wire(strap,fabric(n===0||n===9?'#955b2c':n===2||n===7?'#f3d699':'#d79c4b'),.009,
        [[x,.014,.24],[x,.094,.159],[x,.132,.053],[x,.139,-.043],[x,.104,-.133],[x,.018,-.173],
        [x,-.114,-.172],[x-.063,-.20,-.133],[x-.096,-.24,.025],[x-.13,-.23,.22]],false,42);
    }
    for(const s of [-1,1]){
      const rope=[[.048*s,.279,.004],[.064*s,.196,.085],[.09*s,.073,.182],[.123*s,-.084,.19],
        [.13*s,-.21,.14],[.079*s,-.256,.069],[.02*s,-.273,-.016]];
      wire(sack,fabric('#774527'),.014,rope);
      wire(sack,fabric('#d69957'),.007,rope.map(([x,y,z])=>[x+.005,y,z+.01]));
    }
    const hand=group(strap,0,-.035,-.206);
    bean(hand,skin,-.035,-.004,.002,.05,.055,.028).rotation.x=-.4;
    fingers(hand,skin,Array.from({length:4},(_,j)=>{
      const y=.028-.02*j;
      return [[-.054,y,.009],[-.027,y,-.015],[.009,y,-.015],[.04,y,.003]];
    }),.0108);
    fingers(hand,skin,[[[-.052,.002,.005],[-.061,.042,.002],[-.04,.056,.012]]],.013);
    moving.push(t=>{sack.rotation.z=.17+.032*sin(5*t);sack.rotation.x=.06+.033*sin(10*t+.3);});
    return hand;
  }
  function person(young){
    const base=group(scene),body=group(base),k=young?.70:1;
    const shoulder=young?.88:1.397,wx=young?.15:.205,waist=young?.65:.982;
    const robe=young?denim:linen,trim=young?pale:navy;
    shadow(base,0,0,k*1.08,k*1.02,.31);
    const portraitNode=portrait(body,young);
    portraitNode.position.set(0,young?1.069:1.639,young?-.036:-.057);
    bean(body,young?honey:skin,0,shoulder+.068,-.01,.09*k,.13*k,.091*k);
    turn(body,fabric(robe),[[waist-.046,.21*k,.148*k],[waist+.042,.184*k,.129*k],
      [shoulder-.224*k,.207*k,.146*k],[shoulder-.11*k,.226*k,.153*k],[shoulder-.024*k,.234*k,.151*k],
      [shoulder+.038*k,.221*k,.123*k],[shoulder+.066*k,.132*k,.098*k],[shoulder+.068*k,.06*k,.06*k]],.026);
    turn(body,fabric(trim),[[shoulder+.036*k,.172*k,.134*k],[shoulder+.064*k,.127*k,.112*k],
      [shoulder+.071*k,.079*k,.081*k]],.017);
    for(const s of [-1,1]){
      wire(body,fabric(trim),.01*k,[[s*.105*k,shoulder+.048*k,-.119*k],[s*.033*k,shoulder-.101*k,-.156*k],
        [s*.032*k,shoulder-.173*k,-.16*k],[s*.035*k,waist,-.144*k]]);
    }
    const hem=young?.359:.42;
    function flare(y,w=0){
      const r=(waist-y)/(waist-hem);
      const hip=.022*ramp(.04,.23,r)*(1-ramp(.36,.78,r));
      return [y,k*(.195+.085*r+hip+w),k*(.142+.159*r+hip+w),k*.04*r];
    }
    const rows=Array.from({length:21},(_,i)=>flare(mix(hem,waist,i/20)));
    // 단의 무늬도 옷 한 벌의 표면에 그린다. 무릎이 앞으로 나와도 띠가 옷 밖으로 분리되지 않는다.
    const pattern=fabric(robe).clone();
    pattern.customProgramCacheKey=()=>young?'blue-hem':'linen-hem';
    pattern.onBeforeCompile=sh=>{
      sh.uniforms.edge={value:C(trim)};
      sh.uniforms.border={value:C(young?navy:denim)};
      sh.uniforms.gold={value:C(young?gold:pale)};
      sh.uniforms.lengthScale={value:(waist-hem)/k};
      sh.fragmentShader='uniform vec3 edge,border,gold;uniform float lengthScale;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float l=vUv.y*lengthScale;
        vec3 col=diffuseColor.rgb;
        float d=max(.0003,.5*fwidth(l));
        col=mix(col,edge,1.-smoothstep(.005,.005+d,abs(l-.014)));
        col=mix(col,border,1.-smoothstep(.017,.017+d,abs(l-.052)));
        col=mix(col,gold,1.-smoothstep(.003,.003+d,abs(l-.052)));
        col=mix(col,edge,1.-smoothstep(.003,.003+d,abs(l-.086)));
        diffuseColor.rgb=col;`);
    };
    const skirt=turn(body,pattern,rows,.037);
    turn(body,fabric(young?'#ad5935':'#8b5730'),[[waist-.042*k,.211*k,.16*k],
      [waist,.207*k,.158*k],[waist+.044*k,.198*k,.145*k]],.02);
    for(let i=0;i<3;i++){
      const y=waist-.024*k+i*.023*k;
      turn(body,fabric(i===1?'#d69350':'#794227'),[[y,.213*k,.161*k],[y+.008*k,.212*k,.16*k]],.02);
    }
    tail(body,-.18*k,waist,.092*k,.105*k,(young?.327:.439)*k,young?rust:navy,-1,0);
    if(!young)tail(body,-.167,waist,.119,.091,.338,denim,-1,1);
    const bundleNode=young?bundle(body):null;
    const holding=young?comfort(body):pack(body);
    const limbs=[-1,1].map((s,i)=>({
      step:leg(base,s,young,i*.5+(young?.137:.412)),bend:arm(base,young,s),s,
      grip:young?littleHands(bundleNode,s):null
    }));
    const handPos=(o,q)=>q.applyMatrix4(o.matrixWorld).sub(base.position);
    function walk(t,child){
      base.position.set(young?childX:adultX,0,(young?0:adultZ)-speed*t);
      const wave=tau*(speed*t/(young?.823:1.17)+(young?.137:.412));
      const bounce=-(young?.014:.018)*cos(2*wave+.28),sway=(young?.014:.022)*sin(wave);
      const hipY=(young?.579:.853)+bounce;
      body.position.set(sway,bounce,0);
      body.rotation.z=.012*sin(wave);
      body.rotation.y=.057*cos(wave);
      if(young){
        const tuck=ramp(.44,1.49,t)-ramp(1.72,2.38,t);
        bundleNode.position.set(.008*sin(wave),.761+.008*cos(wave*2-.9)+.06*tuck,-.221+.012*tuck);
        bundleNode.rotation.z=.048*sin(wave+.48)-.077*tuck;
        bundleNode.rotation.x=.112+.054*sin(wave*2+.37)-.14*tuck;
        holding.rotation.x=.022+.14*(ramp(.1,.67,t)-ramp(1.61,1.99,t));
      }
      body.updateWorldMatrix(true,true);
      const knees=[];
      for(const {s,bend,step,grip} of limbs){
        const {A,K,H}=step(t,hipY,sway);
        const local=body.matrix.clone().invert();
        for(const v of [A,K,H])v.applyMatrix4(local);
        knees.push(y=>y<K.y?mix(A.z,K.z,clamp((y-A.y)/(K.y-A.y))):mix(K.z,H.z,clamp((y-K.y)/(H.y-K.y))));
        const S=handPos(body,V(wx*s,shoulder,0));
        const W=young?handPos(grip,V(0,-.008,.028)):s<0?handPos(holding,V(-.045,-.025,0)):handPos(child.holding,V());
        bend(S,W);
      }
      skirt.geometry.move((x,y,z)=>{
        const v=clamp((waist-y)/(waist-hem));
        const knee=mix(knees[0](y),knees[1](y),clamp(.5+2.9*x/k));
        const billow=.017*sin(t*5+12*x+7*y)+.008*sin(t*8+15*z);
        return [x+v*v*(billow-.011),y+v*(.017*abs(sin(wave))+.012*sin(4*t+x*12)),
          z+knee*min(1,v*2.9)+v*v*(.011+billow)];
      });
      if(dry)inspectGarment(body,skirt,hem,waist);
    }
    return {base,body,walk,holding,bundleNode,portraitNode};
  }
  const child=person(true),adult=person(false);

  const noise=paint(256,(c,n)=>{
    const d=c.createImageData(n,n);
    for(let i=0;i<d.data.length;i+=4){
      d.data[i]=255*rnd();d.data[i+1]=255*rnd();d.data[i+2]=255*rnd();d.data[i+3]=255;
    }
    c.putImageData(d,0,0);
  });
  const clock={value:0};
  const math=`
    uniform float t;
    uniform sampler2D grain;
    varying vec3 P;
    varying vec2 U;
    float n(vec2 p){
      vec2 a=fract(p);
      vec2 b=floor(p)+a*a*(3.-2.*a);
      return texture2D(grain,(b+.5)/256.).r;
    }
    const mat2 R=mat2(.8,.6,-.6,.8);
    float f(vec2 p){
      float a=.52*n(p);
      p=R*p*2.06; a+=.26*n(p);
      p=R*p*2.02; a+=.13*n(p);
      p=R*p*2.12; return a+.09*n(p);
    }
    vec3 haze(vec3 c,float density){
      float k=length(cameraPosition-P)*density;
      return mix(c,vec3(1.,.713,.524),1.-exp(-k*k));
    }
  `;
  function shader(code,move='',args={}){
    return new T.ShaderMaterial({
      uniforms:{grain:{value:noise},t:clock,...args},
      side:T.DoubleSide,vertexShader:`
        uniform float t;
        varying vec3 P;
        varying vec2 U;
        void main(){
          P=(modelMatrix*vec4(position,1.)).xyz;
          U=uv;
          `+move+`
          gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
        }`,fragmentShader:math+`
          void main(){
            `+code+`
          }`
    });
  }
  const sky=mesh(scene,new T.SphereGeometry(162,64,32),shader(`
    vec3 d=normalize(P-cameraPosition);
    vec2 q=d.xz/(max(d.y,.0)+.065);
    q.x+=.041*t;
    float c=f(q*vec2(.81,1.12)+f(q*.35));
    vec3 base=mix(vec3(1.,.66,.38),vec3(.48,.34,.6),smoothstep(-.02,.31,d.y));
    base=mix(base,vec3(.089,.192,.434),smoothstep(.18,.64,d.y));
    vec3 blush=mix(vec3(1.,.87,.47),vec3(.98,.4,.39),smoothstep(.39,.67,c));
    base=mix(base,blush,.66*smoothstep(.42,.62,c)*smoothstep(.0,.09,d.y));
    vec3 sun=normalize(vec3(.044,.113,-1.));
    float a=length(d-sun);
    base+=vec3(1.,.57,.204)*(.8*exp(-a*9.)+1.24*exp(-a*41.));
    base+=vec3(1.)*(1.-smoothstep(.028,.029,a));
    gl_FragColor=vec4(base,1.);
  `),0,0,0,false);
  sky.material.depthWrite=false;sky.renderOrder=100;
  for(let i=0;i<3;i++){
    const ridge=grid(190,1,(u,v)=>{
      const x=(u-.5)*108;
      const a=1.7+sin(x*.3+i*8)+.55*sin(x*.58)+.35*cos(x*1.02+i*2)+rnd()*.34;
      return [x,-.4+v*(a*(1.7-.33*i)+abs(x-4)*.16/(i+1)),-52+i*8];
    });
    const hills=shader(`
      vec2 q=P.xy*vec2(1.,1.92);
      float bristle=f(q*.5+f(q)*.27);
      float glow=pow(1.-U.y,2.);
      vec3 col=vec3(.49,.207,.15)*(.72+bristle*.62);
      col=mix(col,vec3(.86,.42,.33),smoothstep(34.,56.,abs(P.z))*.84);
      col=mix(col,vec3(.95,.568,.364),.24+.6*glow);
      col+=vec3(.156,.075,.029)*smoothstep(.67,.74,bristle);
      gl_FragColor=vec4(col,1.);
    `);
    mesh(scene,ridge,hills,0,0,0,false);
  }
  const sand=paint(1024,(c,n)=>{
    c.fillStyle='#d6a06f';c.fillRect(0,0,n,n);
    for(let i=0;i<62000;i++){
      const x=rnd()*n,y=rnd()*n,a=rnd()-.5;
      c.fillStyle=pick(['#83503c','#a15f37','#f9d68a','#fff0be']);
      c.globalAlpha=.17+rnd()*.36;c.beginPath();
      c.ellipse(x,y,rnd()*1.85+.35,rnd()*1.2+.25,a*3,0,tau);c.fill();
    }
    for(let i=0;i<900;i++){
      const x=rnd()*n,y=rnd()*n,r=13+rnd()*60;
      c.lineWidth=1+rnd()*7;c.globalAlpha=.11;
      c.strokeStyle=pick(['#7e4b3f','#f7e3af','#fec877']);
      c.beginPath();c.moveTo(x-r*.5,y+4);
      c.quadraticCurveTo(x,y,x+r*.5,y+10);c.stroke();
    }
  });
  sand.encoding=T.sRGBEncoding;sand.repeat.set(7,16);
  const ground=new T.MeshStandardMaterial({map:sand,bumpMap:sand,bumpScale:.003,roughness:.93});
  // 흙바닥에는 마른 모래 결을 남기고 양옆 물에 비친 빛만 움직인다.
  ground.onBeforeCompile=sh=>{
    sh.uniforms.t=clock;
    sh.vertexShader='varying vec3 bed;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bed=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader='varying vec3 bed;uniform float t;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float g=sin(bed.x*3.+sin(bed.z*2.1))*sin(bed.y*1.5+bed.z*.81);
      float bank=min(abs(bed.x+1.85),abs(6.62-bed.x));
      float a=exp(-bank*1.62);
      float b=sin(bed.z*6.+bed.x*12.+sin(3.*bed.x-t)+t)+sin(bed.x*14.+1.5*t+sin(bed.z*8.));
      diffuseColor.rgb=mix(diffuseColor.rgb*(.94+.08*g),vec3(.085,.36,.39),a*.88);
      diffuseColor.rgb+=vec3(.52,.95,1.)*a*pow(max(0.,b*.5),4.);
    `);
  };
  const land=mesh(scene,new T.PlaneGeometry(25,59),ground,1,0,-12,false);
  land.rotation.x=-PI/2;
  const stone=new T.IcosahedronGeometry(1,0),matrix=new T.Object3D();
  const rocks=new T.InstancedMesh(stone,new T.MeshStandardMaterial({roughness:1}),1850);
  rocks.receiveShadow=rocks.castShadow=true;scene.add(rocks);
  for(let i=0;i<rocks.count;i++){
    const x=rnd()*8.6-1.92,z=-31+36*rnd(),k=x<-.94||x>5.72?.11:.03;
    const r=.005+pow(rnd(),3)*k;
    matrix.position.set(x,0,z);
    matrix.scale.set(r*1.4,r*.52,r);matrix.rotation.set(.4*rnd(),tau*rnd(),.25*rnd());
    matrix.updateMatrix();rocks.setMatrixAt(i,matrix.matrix);
    rocks.setColorAt(i,C(pick(['#a15f47','#b77956','#ecbd87','#d18d53'])));
  }
  for(const side of [-1,1]){
    const x=side<0?-1.85:6.62;
    const wall=grid(440,96,(u,v)=>[x,6.7*v-.21,11-47*u]);
    const move=`
      float a=sign(P.x);
      float z=P.z;
      float y=P.y;
      float phase=sin(z*.54-.81*t)+.37*cos(z*1.47+1.2*t)+.21*sin(z*2.15-1.2*t);
      P.y+=U.y*(.58*phase+.18*cos(z*3.16+t));
      P.y*=.1+.9*smoothstep(-36.,-20.,z);
      P.x+=a*(1.49*U.y+.138*sin(z*2.31-y*.92-t)+.081*cos(3.*y+2.1*z-1.48*t)+
        .043*sin(z*5.78-3.23*y+.82*t)+.066*cos(z*2.07+y*4.2-2.1*t)+.21*phase*U.y);
      P.x-=a*(.336*exp(-max(0.,y)*2.3)+1.2*pow(U.y,7.)+.12*sin(z*1.36+t+y*.77));
    `;
    mesh(scene,wall,shader(`
      float side=sign(P.x);
      vec2 p=vec2(P.z*side,P.y);
      vec2 drift=vec2(-.26*side*t,.84*t);
      float big=f(p*.71+drift*.64);
      vec2 swirl=vec2(big,f(p*.82-drift*.5));
      vec2 q=p+swirl*.63+vec2(sin(1.57*p.y+big),cos(p.x))*.134;
      float frond=f(q*vec2(3.5,1.32)+drift);
      float thread=f(q*vec2(12.5,3.9)+drift*1.82);
      vec3 N=normalize(cross(dFdx(P),dFdy(P)));
      vec3 V=normalize(cameraPosition-P);
      float fres=pow(1.-abs(dot(V,N)),2.);
      float shine=pow(max(0.,dot(normalize(vec3(0.,.55,-1.)),reflect(-V,N))),9.);
      float rim=smoothstep(.58,.98,U.y);
      float aqua=smoothstep(.16,.92,.34*frond+.57*big+.19*thread+.23*rim-.13*U.y);
      vec3 deep=vec3(.002,.029,.097);
      vec3 col=mix(deep,vec3(.007,.51,.53),aqua*aqua);
      col+=vec3(.004,.114,.125)*(rim+.44*abs(N.y)+.35*fres);
      float veins=1.-smoothstep(.001,.032,abs(.67*frond+.33*thread-.665));
      float froth=1.-smoothstep(.015,.58,P.y+.72*(.5-frond)+.25*(.5-thread));
      froth+=smoothstep(.79,.99,U.y+.27*(frond-.45));
      froth+=.89*smoothstep(.55,.74,frond)*smoothstep(.41,.64,thread);
      col+=vec3(.12,.36,.39)*veins*(.41+fres);
      float foam=f(q*vec2(24.,13.)+drift*6.);
      float white=smoothstep(.59,.87,max(foam,.71*thread+froth*.41));
      col+=vec3(.49,.62,.76)*white*(.09+.81*frond+froth);
      col=mix(col,vec3(.67,.889,.96),clamp(froth*(.66+.75*thread),0.,1.));
      col+=vec3(.79,.79,.72)*(shine*.49+.46*smoothstep(.67,.84,thread)*froth);
      gl_FragColor=vec4(haze(col,.023),1.);
    `,move),0,0,0,false);
    const jets=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:C('#d7f6ff')}),1720);
    scene.add(jets);
    const flecks=Array.from({length:jets.count},()=>({
      z:-32+rnd()*37,l:rnd(),u:rnd(),a:rnd(),k:rnd()*.018+.003,high:rnd()<.48
    }));
    moving.push(t=>{
      flecks.forEach(({z,l,u,a,k,high},i)=>{
        const f=frac(l+t*(.72+.42*a)),arc=4*f*(1-f);
        const edge=z+f*.62;
        const phase=sin(edge*.54-.81*t)+.37*cos(edge*1.47+1.2*t)+.21*sin(edge*2.15-1.2*t);
        const y=high?(6.41+.58*phase+arc*u*.83)*(.1+.9*ramp(-36,-20,z)):.015+arc*arc*u*.82;
        const r=k*min(1,arc*2)*(high?1.5:1);
        matrix.position.set(x-side*((high?-.44:.23)+f*(u*.58+.12)),y,edge);
        matrix.scale.set(r,r*(.89+a),r);matrix.rotation.set(.62*a,u,side*-.45);
        matrix.updateMatrix();jets.setMatrixAt(i,matrix.matrix);
      });
      jets.instanceMatrix.needsUpdate=true;
    });
  }

  // 원경에서는 프로젝트의 사람 모형만 사용한다. 각 사람의 원래 짐과 그 짐을 받친 팔은 유지한다.
  const marchers=group(scene);
  const distantCloth=new Map();
  function traveller(id,x,z){
    const {group:o,update}=BO3D.models2.israelite(id,true),h=o.userData.height;
    const scale=h/1.7,cloth=o.userData.portrait;
    const [torso,l,r]=o.children,[body,a,b]=torso.children;
    update(.1,1.18);
    const arms=[a,b].map(obj=>({obj,free:abs(obj.rotation.x)>1e-5}));
    marchers.add(o);
    o.rotation.y=PI;
    o.traverse(m=>{if(m.isMesh){m.receiveShadow=true;m.castShadow=true;}});
    const pattern=id%4;
    if(!distantCloth.has(pattern)){
      const coat=body.material.clone();
      coat.customProgramCacheKey=()=>String(pattern);
      coat.onBeforeCompile=sh=>{
        sh.uniforms.trim={value:C([navy,'#9c4d36','#dcac69','#375d6a'][pattern])};
        sh.vertexShader='attribute vec3 dye;varying vec3 band;\n'+sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nband=dye;');
        sh.fragmentShader='uniform vec3 trim;varying vec3 band;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float y=band.y;
          float a=atan(band.x,band.z);
          float f=sin(a*14.+1.4*y);
          diffuseColor.rgb*=.87+.086*f+.034*sin(31.*a-3.*y);
          float stripe=1.-smoothstep(.009,.016,abs(y-.06));
          float waist=1.-smoothstep(.014,.021,abs(y-.495));
          float seam=(1.-smoothstep(.026,.069,abs(abs(a)-.49)))*(1.-smoothstep(.6,.72,y));
          diffuseColor.rgb=mix(diffuseColor.rgb,trim,.82*max(stripe,max(waist,.58*seam)));
          diffuseColor.rgb+=vec3(.118,.065,.023)*(1.-smoothstep(.003,.009,abs(y-.09)));`);
      };
      distantCloth.set(pattern,coat);
    }
    body.material=distantCloth.get(pattern);
    const position=body.geometry.attributes.position;
    const dye=position.clone();
    for(let i=0;i<position.count;i++){
      const y=position.getY(i),x=position.getX(i),z=position.getZ(i);
      dye.setXYZ(i,x,(y-cloth.hem)/h,-z);
      if(y>cloth.shoulder-.058*scale&&y<cloth.shoulder+.20*scale&&z<-.104*scale){
        position.setXYZ(i,x*.82,y+.015*sin(x*17),z+.014*scale*cos(61*x));
      }
    }
    body.geometry.setAttribute('dye',dye);
    const resting=position.array.slice();
    if(z>-14&&cloth.carry==='sack'){
      for(const s of [-1,1]){
        const pts=[[-.14,-.13,.16],[-.174,.069,.012],[-.16,.077,-.23],[-.12+s*.076,.016,-.328],
          [-.11+s*.083,-.13,-.388],[-.1+s*.052,-.27,-.348],[-.105,-.262,-.145]];
        wire(torso,fabric('#85522f'),.013*scale,pts.map(([x,y,z])=>[x*scale,y*scale+cloth.shoulder,z*scale]));
      }
    }
    if(z>-13&&o.userData.kind==='man'){
      const neck=group(torso,.086*scale,cloth.shoulder+.062*scale,-.24*scale);
      neck.rotation.y=PI;
      tail(neck,0,0,0,.116*scale,.358*scale,cloth.cloth,-1,id);
    }
    if(z>-10&&['woman','girl'].includes(o.userData.kind)){
      const scarf=group(torso,0,cloth.shoulder+.053*scale,-.22*scale);
      scarf.rotation.y=PI;
      tail(scarf,-.026*scale,0,0,.214*scale,.466*scale,cloth.cloth,1,id+.65);
    }
    const legs=[l,r].map((shoe,i)=>({
      shoe,s:i===0?1:-1,shin:tube(o,cloth.shade,.036*scale,.061*scale)
    }));
    shadow(o,0,0,1.13*scale,.87*scale,.49);
    for(const leg of legs)leg.contact=shadow(o,leg.s*.083*scale,0,.28*scale,.5*scale,.81);
    const phase=rnd(),stride=.626*h;
    moving.push(t=>{
      const d=t*speed,cyc=d/stride+phase;
      o.position.set(x,0,z-d);
      for(const {shoe,s,shin,contact} of legs){
        const u=frac(cyc+(s<0?.5:0)),air=clamp((u-.547)/.453);
        const f=.097*scale*sin(PI*air);
        shoe.position.set(s*.083*scale,.004+f,stride*(.2735-u+ease(air)));
        contact.position.z=shoe.position.z;contact.material.opacity=.83-5.4*f;
        shin(shoe.position.clone().add(V(0,.053*scale,0)),
          V(s*.092*scale,.59*scale+.02*sin(t*5),shoe.position.z*.46+.085));
      }
      torso.position.y=.023*scale*abs(sin(tau*cyc));torso.rotation.y=.075*sin(tau*cyc);
      if(z>-12){
        for(let i=0;i<position.count;i++){
          const y=resting[3*i+1];
          if(y>cloth.waist)continue;
          const x=resting[3*i],s=resting[3*i+2];
          const f=clamp((cloth.waist-y)/(cloth.waist-cloth.hem));
          position.setXYZ(i,x+.018*f*sin(t*4+13*s+phase),y+.019*f*sin(5*t+5*x+id),
            s+f*(.148*cos(cyc*tau)*(clamp(4*x+.5)-.5)-.066+.032*sin(5*t+10*x)));
        }
        position.needsUpdate=true;
      }
      arms.forEach(({obj,free},i)=>{if(free)obj.rotation.x=(i?.364:-.364)*cos(tau*cyc);});
    });
  }
  // 가까운 쪽 두 무리는 큰 짐, 작은 짐, 빈손인 사람이 서로 겹치지 않게 배치한다.
  [[12,.25,-4.08],[13,1.041,-3.82],[5,1.795,-1.08],[8,2.583,-1.33],[10,4.2,-2.74],
    [25,3.52,-3.58],[6,4.88,-4.14],[3,2.926,1.39],[22,4.013,2.33],[14,5.32,.56]].forEach(a=>traveller(...a));
  for(let i=6;i<23;i++){
    for(let j=0;j<6;j++){
      const x=-.69+j*1.019+.58*rnd(),z=3.46-i*1.57+1.12*rnd();
      if(rnd()<.27)continue;
      traveller(12+floor(rnd()*1700),x,z);
    }
  }
  // 피사체 깊이와 렌즈의 초점면을 함께 계산한다. 전경이 배경으로 번지지 않도록 심도 차이로 가중.
  const film=new T.WebGLRenderTarget(width*ss,height*ss,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  film.depthTexture=new T.DepthTexture(width*ss,height*ss);
  const post=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const optics={
    picture:{value:film.texture},depth:{value:film.depthTexture},
    pixels:{value:new T.Vector2(1/1280,1/720)},focus:{value:1},aperture:{value:1}
  };
  mesh(post,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:optics,
    vertexShader:'varying vec2 U; void main(){ U=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:`
      uniform sampler2D picture,depth;
      uniform vec2 pixels;
      uniform float focus,aperture;
      varying vec2 U;
      float dist(vec2 p){ return .04*220./(220.-texture2D(depth,p).r*(220.-.04)); }
      void main(){
        float z=dist(U);
        float coc=min(1.,abs(1.-focus/z));
        float r=.46+aperture*coc;
        vec3 col=texture2D(picture,U).rgb;
        float count=1.;
        for(int i=0;i<18;++i){
          float a=float(i)*2.399963;
          vec2 p=U+vec2(cos(a),sin(a))*pixels*r*sqrt((float(i)+.5)/18.);
          float k=dist(p);
          float blend=1.-smoothstep(.017,.135,(z-k)/z);
          col+=texture2D(picture,p).rgb*blend;
          count+=blend;
        }
        col/=count;
        vec2 q=U-.5;
        col*=1.10-.39*dot(q,q);
        col=pow(col,vec3(.478));
        col=mix(col,vec3(.086,.056,.145),.052);
        col=1.045*(col-.42)+.42;
        gl_FragColor=vec4(col,1.);
      }
    `
  }),0,0,0,false);
  const tracking=[];
  function pose(i){
    const t=i/24,d=speed*t;
    clock.value=t;
    child.walk(t);adult.walk(t,child);
    for(const apply of moving)apply(t);
    let radius,focus;
    if(i<60){
      const u=i/59;
      camera.position.set(1.086+.242*u,.913+.07*u,-d-1.188+.12*u);
      focus=V(.338,.832+.031*sin(PI*u),-d-.184);
      camera.fov=27.5+u*4.9;radius=2.65;optics.aperture.value=9;
    }else if(i<120){
      const u=(i-60)/59;
      camera.position.set(1.62+.265*u,.202+.089*u,-d-.423+.64*u);
      focus=V(.244,.174+.039*u,-d+.014);
      camera.fov=23.5+1.6*u;radius=3.4;optics.aperture.value=7.5;
    }else if(i<192){
      const u=(i-120)/71;
      camera.position.set(.76+.21*u,1.18+.23*u,-d-2.36+.43*u);
      focus=V(.176+.082*u,1.221+.066*u,-d+.009);
      camera.fov=31.5+u*1.9;radius=3.41;optics.aperture.value=6.4;
    }else{
      const u=(i-192)/95,v=.39*u+.61*ease(u);
      camera.position.set(.95+1.33*v,1.33+3.02*v,-d+3.35+4.48*v);
      focus=V(.24+1.54*v,.93+.35*v,-d-1.03-7.02*v);
      camera.fov=42.3+6.9*u;radius=14;optics.aperture.value=.62;
    }
    optics.focus.value=camera.position.distanceTo(focus);
    camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    sky.position.copy(camera.position);
    sunshine.target.position.set(i>=192?2.14:.16,.65,-d-(i>=192?3.71:.01));
    sunshine.position.copy(sunshine.target.position).add(V(11,14,-21));
    Object.assign(sunshine.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:1,far:78});
    sunshine.shadow.camera.updateProjectionMatrix();
    const project=o=>{
      const q=o.getWorldPosition(V()).project(camera);return [Math.round(640*(1+q.x)),Math.round(360*(1-q.y))];
    };
    tracking.push({frame:i,hand:project(child.holding),pack:project(child.bundleNode),
      child:project(child.portraitNode),adult:project(adult.portraitNode)});
  }
  window.drawFrame=(i,dry=false)=>{
    pose(i);
    if(dry)return null;
    re.setRenderTarget(film);re.render(scene,camera);
    re.setRenderTarget(null);re.render(post,lens);
    if(re.getContext().isContextLost())throw Error('제작용 3D 연결 끊김');
    return canvas.toDataURL('image/png').split(',')[1];
  };
  window.metrics=()=>({audit,tracking});
}
async function main(){
  const [mode,...args]=process.argv.slice(2);
  if(!mode)throw Error('출력 폴더 또는 --frames 폴더 또는 --encode 폴더 출력.mp4');
  if(mode==='--encode'){
    if(!args[0]||!args[1])throw Error('입력 폴더와 출력 파일 이름을 확인해 주세요.');
    for(let i=0;i<288;i++){
      const img=await fs.readFile(path.join(args[0],String(i).padStart(3,'0')+'.png'));
      if(img.readUInt32BE(16)!==1280||img.readUInt32BE(20)!==720)throw Error('영상 규격 오류 '+i);
    }
    const r=spawnSync('ffmpeg',['-v','error','-n','-framerate','24','-i',path.join(args[0],'%03d.png'),
      '-frames:v','288','-an','-c:v','libx264','-threads','2','-pix_fmt','yuv420p',
      '-crf','18','-preset','slow','-movflags','+faststart',args[1]],{stdio:'inherit'});
    if(r.status!==0)throw Error('인코딩 중단 '+r.status);
    return;
  }
  const full=mode==='--frames',dry=mode==='--audit';
  const dir=full||dry?args.shift():mode;
  if(!dir)throw Error('출력 폴더를 지정해 주세요.');
  const width=full?1280:Number(process.env.DRAFT_WIDTH||640),height=width*9/16;
  const ss=full?1.5:Number(process.env.SS||1);
  const [first=0,last=287]=args.map(Number);
  const frames=full||dry?Array.from({length:last-first+1},(_,i)=>i+first):
    (args.length?args.map(Number):[0,36,59,60,90,119,120,158,191,192,264,287]);
  if(!frames.length||!frames.every(i=>Number.isInteger(i)&&i>=0&&i<288))throw Error('프레임은 0~287입니다.');
  await fs.mkdir(dir,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();
    let shaderError=false;
    page.on('console',m=>{if(m.type()==='error'){console.error(m.text());shaderError=true;}});
    for(const src of ['vendor/three.min.js','js/models_jordan.js','js/models_jordan-people.js'])
      await page.addScriptTag({path:path.join(root,src)});
    const start=Date.now();
    await page.evaluate(stage,{width,height,ss,dry});
    for(const i of frames){
      const img=await page.evaluate(([frame,dry])=>window.drawFrame(frame,dry),[i,dry]);
      if(shaderError)throw Error('제작용 그림 처리 오류');
      if(!dry)await fs.writeFile(path.join(dir,String(i).padStart(3,'0')+'.png'),Buffer.from(img,'base64'));
      if(!full&&!dry||i%12===0||i===frames.at(-1))console.log('frame',i,Date.now()-start,'ms');
    }
    const metrics=await page.evaluate(()=>window.metrics());
    console.log('측정',metrics.audit);
    await fs.writeFile(path.join(dir,'metrics-'+frames[0]+'-'+frames.at(-1)+'.json'),JSON.stringify(metrics,null,2));
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
