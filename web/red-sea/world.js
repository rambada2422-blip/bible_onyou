/* 홍해 한 구간의 바다·땅·하늘. three.js r128, 전역 THREE.
 * 앞으로 가는 거리는 d로 적는다 (화면 안쪽, three의 -z). x는 화면 오른쪽이 +.
 * 바다 전체가 한 mesh다. uOpen이 0이면 잔잔한 수면, 1이면 가운데 길과 양쪽 물벽이 된다 (출 14:21-22).
 * uOpen은 놀이의 성공이 아니라 시간으로 움직인다. 불기둥은 빛과 구름뿐이며 사람 모양을 만들지 않는다 (공통규칙서 3.3).
 */
(function () {
  'use strict';
  const T = window.THREE, kit = window.BO3D._modelKit;
  const { K, mix, TR, Builder, ball, mat } = kit;
  const DEEP = 4.6, SHORE = 56, SEA = -0.12;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const S = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const depth = d => DEEP * (S(1, 15, d) - S(40, 54, d));
  const center = d => 1.1 * Math.sin(d * 0.13) * S(3, 14, d) * (1 - S(42, 52, d));
  const half = d => 3.9 + 0.35 * Math.sin(d * 0.31 + 1) + 5 * (1 - S(-1, 8, d)) + 5 * S(46, 55, d);
  function ground(x, d) {
    const side = S(9, 22, Math.abs(x));
    return -depth(d) + 0.05 * Math.sin(x * 1.3 + d * 0.7) + 0.035 * Math.sin(d * 1.9 - x * 0.6) +
      side * 2.3 * (1 - S(-2, 5, d)) + side * 2.6 * S(54, 64, d);
  }
  // 물길 어디까지 열렸는가 (뭍에서 먼 쪽으로 퍼진다). 셰이더의 opened()와 같은 식.
  const opened = (open, d) => S(0, 1, (open * 81 - d) / 20);

  const GLSL = `
    precision highp float;
    float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
    float bedDepth(float d){return ${DEEP.toFixed(1)}*(ss(1.,15.,d)-ss(40.,54.,d));}
    float centerAt(float d){return 1.1*sin(d*.13)*ss(3.,14.,d)*(1.-ss(42.,52.,d));}
    float halfAt(float d){return 3.9+.35*sin(d*.31+1.)+5.*(1.-ss(-1.,8.,d))+5.*ss(46.,55.,d);}
  `;

  /* ------------------------------------------------------------------ 바다 */
  function makeSea(shared) {
    // 단면 한 줄: [구역, 물벽 높이 0..1, 바깥 거리]. 구역 0은 가운데 바닥으로 가라앉는 물.
    const rows = [[0, 0, 0]];
    for (let i = 0; i <= 10; i++) rows.push([1, i / 10, 0]);
    for (const out of [0.5, 1.2, 2.4, 4.5, 8, 14, 25, 45, 90]) rows.push([2, 1, out]);
    const n = rows.length, count = 116, from = 0.9, to = SHORE + 1;
    const data = [], index = [];
    for (const side of [-1, 1]) {
      const base = data.length / 5;
      for (let j = 0; j <= count; j++) for (const r of rows) data.push(side, r[0], r[1], r[2], from + (to - from) * j / count);
      for (let j = 0; j < count; j++) for (let i = 0; i < n - 1; i++) {
        const a = base + j * n + i, b = a + 1, c = a + n, e = c + 1;
        index.push(a, b, c, b, e, c);
      }
    }
    const geo = new T.BufferGeometry(), total = data.length / 5;
    const place = new Float32Array(total * 3), info = new Float32Array(total * 2);
    for (let i = 0; i < total; i++) {
      place.set([data[i * 5], data[i * 5 + 4], data[i * 5 + 3]], i * 3);
      info.set([data[i * 5 + 1], data[i * 5 + 2]], i * 2);
    }
    geo.setAttribute('position', new T.BufferAttribute(place, 3));
    geo.setAttribute('info', new T.BufferAttribute(info, 2));
    geo.setIndex(index);
    const uniforms = { ...shared, uOpen: { value: 0 }, uTouch: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 99)) } };
    const material = new T.ShaderMaterial({
      uniforms, side: T.DoubleSide,
      vertexShader: GLSL + `
        attribute vec2 info; uniform float uTime,uOpen; uniform vec4 uTouch[4];
        varying vec3 vW; varying vec2 vInfo; varying float vD,vOp,vSide;
        void main(){
          float side=position.x,d=position.y,out_=position.z,zone=info.x,s=info.y;
          float op=ss(0.,1.,(uOpen*81.-d)/20.);
          float wave=(.06*sin(d*.9+uTime*1.1)+.05*sin(out_*.7-uTime*.8+d*.35))*ss(1.5,7.,d);
          vec3 flatP=vec3(side*(out_+s*.02),${SEA.toFixed(2)}+wave,d);
          float bed=-bedDepth(d),h=halfAt(d);
          float crest=1.9*ss(1.,11.,d)*(1.-ss(45.,54.,d))+.22*sin(d*.8+uTime*.7)*ss(3.,9.,d)*(1.-ss(47.,54.,d));
          vec3 o;
          if(zone<.5)o=vec3(centerAt(d),bed-.5,d);
          else if(zone<1.5){
            float lean=-.55*pow(1.-s,3.)+.4*pow(s,4.)+.09*sin(d*1.3+s*5.-uTime*1.2)*s*(1.-s)*4.;
            o=vec3(centerAt(d)+side*(h+lean),mix(bed-.5,crest,pow(s,.92)),d);
            for(int i=0;i<4;i++){vec4 t=uTouch[i];
              if(t.z*side>0.&&t.w<3.){float r=length(vec2(d-t.x,o.y-t.y));
                o.x+=side*.16*sin(r*6.-t.w*12.)*exp(-r*.9)*exp(-t.w*1.5);}}
          }else o=vec3(centerAt(d)+side*(h+.4+out_),crest*exp(-out_/6.)+${SEA.toFixed(2)}*(1.-exp(-out_/6.))+wave,d);
          vec3 p=mix(flatP,o,op);
          vInfo=info;vD=d;vOp=op;vSide=side;
          vec4 w=modelMatrix*vec4(p.x,p.y,-p.z,1.);vW=w.xyz;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: GLSL + `
        uniform float uTime,uDawn,uFar; uniform vec3 uFog; uniform vec4 uTouch[4];
        varying vec3 vW; varying vec2 vInfo; varying float vD,vOp,vSide;
        void main(){
          vec3 view=normalize(cameraPosition-vW);float far=length(cameraPosition-vW);
          float face=step(.5,vInfo.x)*(1.-smoothstep(1.02,1.35,vInfo.x))*vOp;
          // 윗면: 잔물결, 앞쪽 하늘빛과 뒤쪽 불빛의 반사
          vec2 q=vec2(vW.x,vD);
          float n=fbm(q*.55+vec2(uTime*.12,uTime*.3)),fine=noise(q*2.6+vec2(0.,uTime*.9));
          vec3 topC=mix(mix(vec3(.055,.17,.34),vec3(.09,.33,.5),n),mix(vec3(.11,.42,.55),vec3(.28,.68,.72),n),uDawn);
          float graze=pow(1.-abs(view.y),3.);
          topC=mix(topC,uFog,graze*.55);
          float glint=smoothstep(.66,.8,fine*.6+n*.5);
          topC+=glint*mix(vec3(.34,.42,.55),vec3(.95,.72,.42),uDawn)*(.25+.5*graze);
          float shallow=1.-ss(2.2,6.5,vD);
          topC=mix(topC,mix(vec3(.2,.52,.6),vec3(.45,.78,.74),uDawn),shallow*.6*(1.-vOp*.4));
          float lap=vD-3.1-.45*sin(uTime*.9+vW.x*.4)-.3*noise(vec2(vW.x*.8,uTime*.3));
          topC=mix(topC,vec3(.93,.98,.96),smoothstep(.5,.0,abs(lap))*.75*(1.-ss(.3,.8,vOp)));
          // 물벽: 아래는 깊고 위로 갈수록 빛이 비친다. 결은 위아래로 천천히 흐른다.
          float s=vInfo.y,y=vW.y;
          float st=fbm(vec2(vD*1.15+.3*sin(y*.8+uTime*.4),y*.22-uTime*.16));
          float web=1.-abs(noise(vec2(vD*.9+uTime*.12,y*.75-uTime*.22))*2.-1.);
          web*=1.-abs(noise(vec2(vD*1.2-uTime*.1,y*.9+uTime*.15)+9.)*2.-1.);
          vec3 low=mix(vec3(.02,.16,.31),vec3(.03,.30,.42),uDawn),mid=mix(vec3(.05,.40,.58),vec3(.10,.60,.66),uDawn),
            hi=mix(vec3(.36,.80,.90),vec3(.72,.96,.86),uDawn);
          vec3 wall=mix(low,mid,ss(0.,.6,s));wall=mix(wall,hi,ss(.5,1.,s)*.8);
          wall+=(st-.5)*vec3(.08,.2,.22);
          wall+=pow(web,3.)*mix(vec3(.25,.6,.65),vec3(.55,.75,.5),uDawn)*(.35+.65*s);
          float foam=ss(.86-.16*noise(vec2(vD*1.7,uTime*.5)),1.,s)+ss(.09,.0,s)*(.35+.4*noise(vec2(vD*2.,uTime*.4)));
          wall=mix(wall,vec3(.94,.99,.97),clamp(foam,0.,1.)*.85);
          // 손을 댄 자리에서 퍼지는 물무늬
          for(int i=0;i<4;i++){vec4 t=uTouch[i];
            if(t.z*vSide>0.&&t.w<3.){float r=length(vec2(vD-t.x,y-t.y));
              float ring=exp(-pow((r-t.w*2.2)*3.2,2.))+.6*exp(-pow((r-t.w*1.3)*4.,2.));
              wall+=ring*vec3(.75,.95,.85)*exp(-t.w*1.1);}}
          vec3 col=mix(topC,wall,face);
          col=mix(col,vec3(.95,.99,.98),(1.-face)*step(1.5,vInfo.x)*vOp*exp(-abs(vInfo.x-2.)*4.)*smoothstep(.55,.8,fine)*.5);
          // 물이 빠지며 드러나는 가장자리의 거품
          float going=vOp*(1.-vOp)*4.;
          col=mix(col,vec3(.93,.98,.97),going*smoothstep(.35,.75,fbm(vec2(vW.x*1.4,vD*1.2-uTime*2.)))*.85);
          col=mix(col,uFog,1.-exp(-pow(far/uFar,2.)));
          gl_FragColor=vec4(col,1.);
        }`
    });
    const mesh = new T.Mesh(geo, material);
    mesh.frustumCulled = false;
    let next = 0;
    return {
      mesh, uniforms,
      touch(d, y, side) { uniforms.uTouch.value[next].set(d, y, side, 0); next = (next + 1) % 4; },
      update(dt) { for (const t of uniforms.uTouch.value) t.w += dt; }
    };
  }

  /* ------------------------------------------------------------------ 하늘과 불기둥 */
  function makeSky(shared) {
    const uniforms = { ...shared, uSpin: { value: 0 } };
    const material = new T.ShaderMaterial({
      uniforms, side: T.BackSide, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: GLSL + `
        uniform float uTime,uDawn,uSpin; uniform vec3 uFog; varying vec3 vP;
        void main(){
          vec3 p=normalize(vP);float up=p.y,front=clamp(-p.z*.5+.5,0.,1.);
          vec3 night=mix(vec3(.22,.36,.66),vec3(.035,.075,.23),ss(.02,.62,up));
          vec3 morning=mix(mix(vec3(.98,.80,.58),vec3(1.,.72,.42),front),vec3(.30,.55,.80),ss(.03,.6,up));
          vec3 col=mix(night,morning,uDawn);
          // 별: 밤이 지나가는 동안 하늘과 함께 돈다
          float c=cos(uSpin),s=sin(uSpin);vec3 r=vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);
          vec2 g=vec2(atan(r.x,-r.z)*22.,r.y*26.);vec2 cell=floor(g),f=fract(g)-.5;
          float h=hash(cell+3.);
          float star=smoothstep(.17*h,.0,length(f-(vec2(hash(cell),hash(cell+9.))-.5)*.6))*step(.62,h);
          col+=star*(.7+.3*sin(uTime*2.+h*40.))*(1.-uDawn)*ss(.05,.25,up);
          float sun=max(dot(p,normalize(vec3(.12,mix(-.02,.10,ss(.55,1.,uDawn)),-1.))),0.);
          col+=uDawn*(pow(sun,24.)*vec3(.55,.36,.12)+smoothstep(.9975,.9988,sun)*vec3(1.,.9,.6)*ss(.45,.8,uDawn));
          col+=(1.-uDawn)*pow(sun,7.)*vec3(.10,.16,.24);
          // 건너편과 뒤쪽 산줄기
          float az=atan(p.x,-p.z),ridge=.022+.05*fbm(vec2(az*3.2+4.,2.))+.02*noise(vec2(az*15.,7.));
          col=mix(col,mix(uFog*.72,uFog*.82+vec3(.05,.0,.06),uDawn),step(up,ridge));
          col=mix(uFog,col,ss(-.02,.05,up));
          gl_FragColor=vec4(col,1.);
        }`
    });
    const mesh = new T.Mesh(new T.SphereGeometry(180, 40, 20), material);
    mesh.renderOrder = -10; mesh.frustumCulled = false;
    return { mesh, uniforms };
  }

  function makePillar(shared) {
    const material = new T.ShaderMaterial({
      uniforms: shared, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: GLSL + `
        uniform float uTime,uDawn; varying vec2 vU;
        void main(){
          float y=vU.y*9.,x=(vU.x-.5)*2.;
          x+=.16*(fbm(vec2(y*.9-uTime*.55,2.))-.5)+.05*sin(y*2.-uTime);
          float body=fbm(vec2(x*3.2+4.,y*1.1-uTime*.75)),width=.30+.10*body+.07*vU.y;
          float core=exp(-pow(x/(width*.55),2.)),veil=exp(-pow(x/(width*1.35),2.));
          vec3 fire=mix(vec3(1.,.36,.08),vec3(1.,.86,.5),core*(.45+.7*body));
          vec3 col=fire*core*(.55+.75*body)+vec3(.50,.30,.30)*veil*(.25+.55*body);
          float ends=ss(0.,.05,vU.y)*(1.-ss(.72,1.,vU.y));
          gl_FragColor=vec4(col*ends*(1.-.45*uDawn),1.);
        }`
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(17, 40), material);
    mesh.position.set(0, 19, 34);
    mesh.renderOrder = 3;
    return mesh;
  }

  /* ------------------------------------------------------------------ 땅과 바위 */
  function sandTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 256, 256);
    const rnd = kit.rng(14);
    for (let i = 0; i < 2600; i++) { const v = rnd(); g.fillStyle = v > 0.5 ? `rgba(255,255,255,${0.35 * rnd()})` : `rgba(96,72,48,${0.22 * rnd()})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 1.6, 1 + rnd()); }
    // 바람이 남긴 모래 물결. 가장자리가 이어지도록 두 번 그린다.
    for (let i = 0; i < 9; i++) for (const shift of [0, 256]) {
      g.strokeStyle = 'rgba(110,82,56,.17)'; g.lineWidth = 3 + rnd() * 3; g.beginPath();
      for (let x = 0; x <= 256; x += 16) g.lineTo(x, i * 28.44 + 8 * Math.sin(x / 256 * Math.PI * 4 + i) - shift);
      g.stroke();
    }
    const map = new T.CanvasTexture(c); map.wrapS = map.wrapT = T.RepeatWrapping; map.encoding = T.sRGBEncoding; map.anisotropy = 4;
    return map;
  }
  function makeLand() {
    const xs = [], ds = [];
    for (const x of [-90, -55, -34, -23, -17, -13]) xs.push(x);
    for (let x = -11; x <= 11.01; x += 0.9167) xs.push(x);
    for (const x of [13, 17, 23, 34, 55, 90]) xs.push(x);
    for (const d of [-70, -48, -34, -25, -19]) ds.push(d);
    for (let d = -15; d <= 66; d += 0.9) ds.push(d);
    for (const d of [72, 82, 100, 140]) ds.push(d);
    const pos = [], uv = [], col = [], index = [], rnd = kit.rng(5);
    for (const d of ds) for (const x of xs) {
      pos.push(x, ground(x, d), -d); uv.push(x / 3.2, d / 3.2);
      const under = clamp(depth(d) / DEEP, 0, 1), n = rnd();
      const c = mix(mix('#E9C993', '#D8AF77', n), mix('#B98F68', '#9A7760', n), under);
      // 물벽 밑은 푸른빛이 번진다
      const foot = under * S(0.45, 1, Math.abs(x - center(d)) / half(d));
      c.lerp(K('#4E8790'), foot * 0.55);
      col.push(c.r, c.g, c.b);
    }
    const w = xs.length;
    for (let j = 0; j < ds.length - 1; j++) for (let i = 0; i < w - 1; i++) {
      const a = j * w + i; index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.setIndex(index); geo.computeVertexNormals();
    return new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, map: sandTexture() }));
  }
  // 넘어 뛰는 낮은 돌 세 줄과 길가의 바위, 산호, 조가비. mesh 하나.
  const hops = [17, 28, 38];
  function makeStones() {
    const b = new Builder(), rnd = kit.rng(31);
    const stone = (x, d, r, h, tone, sink = 0.3) => {
      const g = new T.IcosahedronGeometry(1, 1), lump = kit.lumpy(rnd, 0.16);
      kit.displace(g, lump);
      b.add(g, (px, py, pz, nx, ny) => ny > 0.45 ? tone[0] : ny > -0.1 ? tone[1] : tone[2],
        TR(x, ground(x, d) + h * (1 - sink) - h * 0.45, -d, rnd() * 0.4, rnd() * 6, rnd() * 0.4, r, h, r * (0.8 + rnd() * 0.4)));
    };
    const dry = ['#D9B98C', '#B28C66', '#80624E'], wet = ['#8E8C84', '#66696C', '#474F5A'];
    // 바닷가 바위: 길을 막지 않는 가장자리
    for (const [x, d, r, h] of [[-7.4, -0.8, 1.7, 0.9], [7.6, -3, 1.5, 1.4], [-7, -7, 1.1, 1], [7.4, -11, 1.8, 1.7], [-8, -14, 2, 1.8], [8.4, 1, 1.2, 1], [-9.5, -3, 1.6, 1.5]]) stone(x, d, r, h, dry);
    for (const d of hops) {
      const c = center(d), w = half(d) - 0.7;
      for (let x = -w; x <= w; x += 0.62) stone(c + x + (rnd() - 0.5) * 0.2, d + (rnd() - 0.5) * 0.35, 0.34 + rnd() * 0.12, 0.24 + rnd() * 0.12, wet, 0.4);
    }
    const coral = ['#E8876F', '#F0B07A', '#C96A86', '#E9D2B0'];
    for (let i = 0; i < 46; i++) {
      const d = 9 + rnd() * 38, side = i % 2 ? 1 : -1, x = center(d) + side * (half(d) - 0.35 - rnd() * 0.35), y = ground(x, d), tint = coral[i % 4];
      if (i % 3) for (let k = 0; k < 4; k++) b.add(new T.CylinderGeometry(0.02, 0.05, 0.34 + rnd() * 0.3, 5), tint, TR(x + (rnd() - 0.5) * 0.22, y + 0.15, -d + (rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.9, 0, (rnd() - 0.5) * 0.9));
      else stone(x, d, 0.24 + rnd() * 0.3, 0.2 + rnd() * 0.2, wet);
    }
    for (let i = 0; i < 40; i++) {
      const d = 6 + rnd() * 42, x = center(d) + (rnd() - 0.5) * 2 * (half(d) - 1);
      b.add(ball(6, 4), i % 2 ? '#FBE9D0' : '#F3C7B4', TR(x, ground(x, d) + 0.03, -d, 0.3, rnd() * 6, 0, 0.08, 0.035, 0.1));
    }
    return b.mesh(mat('flat'));
  }

  /* ------------------------------------------------------------------ 바람과 물보라: 위치는 셰이더가 시간으로 정한다 */
  function makeWind(shared) {
    const N = 70, pos = new Float32Array(N * 6), rnd = kit.rng(77);
    for (let i = 0; i < N; i++) { const x = (rnd() - 0.5) * 26, y = 0.4 + rnd() * 6.5, o = rnd() * 60; pos.set([x, y, o, x, y, o + 60], i * 6); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const uniforms = { ...shared, uWind: { value: 0.3 }, uBase: { value: 0 } };
    const mesh = new T.LineSegments(geo, new T.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: `uniform float uTime,uWind,uBase;varying float vA;
        void main(){float tail=step(60.,position.z),o=position.z-tail*60.;
          // 동풍: 앞(동쪽)에서 아이 쪽으로 분다
          float d=uBase+34.-mod(o+uTime*(15.+mod(o,7.)),44.);
          vec3 p=vec3(position.x+.5*sin(d*.3+o),position.y+.25*sin(d*.5+o),-(d+tail*(1.4+uWind*3.)));
          vA=(1.-tail)*uWind*(.25+.5*fract(o*3.7));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'precision mediump float;varying float vA;void main(){gl_FragColor=vec4(.94,.97,1.,vA);}'
    }));
    mesh.frustumCulled = false; mesh.renderOrder = 5;
    return { mesh, uniforms };
  }
  function makeSpray(shared, sea) {
    const N = 260, seed = new Float32Array(N * 3), rnd = kit.rng(9);
    for (let i = 0; i < seed.length; i++) seed[i] = rnd();
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(seed, 3));
    const uniforms = { ...shared, uOpen: sea.uniforms.uOpen, uBurst: { value: 0 }, uPx: { value: 1 } };
    const mesh = new T.Points(geo, new T.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: GLSL + `uniform float uTime,uOpen,uBurst,uPx;varying float vA;
        void main(){float d=3.+position.x*50.,side=position.y>.5?1.:-1.,life=fract(position.z*7.+uTime*(.22+.3*position.y));
          float op=ss(0.,1.,(uOpen*81.-d)/20.),going=op*(1.-op)*4.;
          float crest=1.9*ss(1.,11.,d)*(1.-ss(45.,54.,d));
          vec3 p=vec3(centerAt(d)*op+side*(halfAt(d)*op-.25-life*(.6+going*1.6)),mix(0.,crest,op)+life*(1.-life)*(1.2+going*9.+uBurst*4.)-life*1.6*op,-d+(position.z-.5));
          vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
          gl_PointSize=uPx*(22.+90.*position.z*position.z+going*110.)/max(1.,-m.z);
          vA=op*(1.-life)*(.22+.6*going);}`,
      fragmentShader: 'precision mediump float;varying float vA;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.93,.98,1.,vA*smoothstep(.5,.1,r));}'
    }));
    mesh.frustumCulled = false; mesh.renderOrder = 6;
    return { mesh, uniforms };
  }
  // 기쁨의 빛 가루, 물방울, 모래 먼지가 함께 쓰는 입자 묶음
  function makeSparks() {
    const N = 150, p = [], pos = new Float32Array(N * 3), tint = new Float32Array(N * 4), size = new Float32Array(N);
    for (let i = 0; i < N; i++) p.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, max: 1, g: 0, s: 1, c: new T.Color(), a: 1 });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('tint', new T.BufferAttribute(tint, 4)); geo.setAttribute('size', new T.BufferAttribute(size, 1));
    const uniforms = { uPx: { value: 1 } };
    const mesh = new T.Points(geo, new T.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 tint;attribute float size;uniform float uPx;varying vec4 vC;void main(){vC=tint;vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=uPx*size/max(.6,-m.z);}',
      fragmentShader: 'precision mediump float;varying vec4 vC;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(.5,.28,r));}'
    }));
    mesh.frustumCulled = false; mesh.renderOrder = 8;
    let next = 0;
    return {
      mesh, uniforms,
      burst(x, y, d, n, o) {
        for (let i = 0; i < n; i++) {
          const q = p[next]; next = (next + 1) % N; const a = Math.random() * 6.283, v = (o.speed || 2) * (0.4 + Math.random() * 0.8);
          q.x = x; q.y = y; q.z = -d; q.vx = Math.cos(a) * v; q.vz = Math.sin(a) * v; q.vy = (o.up || 2) * (0.5 + Math.random());
          q.g = o.g === undefined ? 5 : o.g; q.max = q.life = (o.life || 0.9) * (0.6 + Math.random() * 0.7); q.s = (o.size || 90) * (0.6 + Math.random() * 0.8);
          q.a = o.alpha || 1; q.c.set(o.colors[i % o.colors.length]);
        }
      },
      update(dt) {
        for (let i = 0; i < N; i++) {
          const q = p[i]; q.life = Math.max(0, q.life - dt);
          if (q.life) { q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
          pos.set([q.x, q.y, q.z], i * 3); const k = q.life / q.max; tint.set([q.c.r, q.c.g, q.c.b, q.life ? q.a * Math.min(1, k * 2) : 0], i * 4); size[i] = q.life ? q.s : 0;
        }
        geo.attributes.position.needsUpdate = geo.attributes.tint.needsUpdate = geo.attributes.size.needsUpdate = true;
      }
    };
  }

  /* ------------------------------------------------------------------ 물벽 속 물고기 떼: 손을 대면 흩어진다 */
  function makeFish() {
    const b = new Builder();
    b.add(ball(8, 5), '#E9F7F2', TR(0, 0, 0, 0, 0, 0, 0.05, 0.1, 0.22));
    b.add(new T.ConeGeometry(0.1, 0.16, 4), '#BFE6E4', TR(0, 0, 0.26, -Math.PI / 2, 0, 0, 0.35, 1, 1));
    const geo = b.mesh(mat('smooth')).geometry, N = 26;
    const mesh = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ vertexColors: true, color: '#7FD0D8', transparent: true, opacity: 0.6, depthWrite: false }), N);
    mesh.frustumCulled = false; mesh.renderOrder = 2;
    const list = Array.from({ length: N }, (_, i) => ({ side: i < 13 ? -1 : 1, off: Math.random() * 3, y: Math.random() * 1.5, d: i < 13 ? 21 : 32, scare: 0, ph: Math.random() * 6 }));
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), v = new T.Vector3();
    return {
      mesh,
      scare(d, side) { for (const f of list) if (f.side === side && Math.abs(f.d - d) < 9) f.scare = 1; },
      update(dt, t, open, runner) {
        list.forEach((f, i) => {
          // 달리는 아이와 나란히 헤엄친다
          const lead = clamp(runner + 2.5 + f.off * 1.2 + (f.side < 0 ? 0 : 3), 15, 40);
          f.d += (lead - f.d) * Math.min(1, dt * 0.9) + f.scare * dt * 7;
          f.scare = Math.max(0, f.scare - dt * 0.7);
          const y = -2.5 + f.y + 0.25 * Math.sin(t * 1.4 + f.ph) + f.scare * Math.sin(f.ph * 9) * 0.9;
          const x = center(f.d) + f.side * (half(f.d) - 0.16);
          const on = opened(open, f.d) > 0.98 && f.d > 13 && f.d < 43 ? 1 : 0;
          e.set(0, 0.18 * Math.sin(t * 9 + f.ph), 0); q.setFromEuler(e); s.setScalar(on * (0.8 + 0.5 * f.y / 1.5));
          m.compose(v.set(x, y, -f.d), q, s); mesh.setMatrixAt(i, m);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    };
  }

  /* ------------------------------------------------------------------ 건너는 백성: 모양이 다른 여섯 사람을 여러 명으로 */
  function bake(person) {
    person.group.updateMatrixWorld(true);
    const p = [], n = [], c = [], v = new T.Vector3(), nm = new T.Matrix3();
    person.group.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < g.attributes.position.count; i++) {
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld); p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z);
        c.push(g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i));
      }
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    return geo;
  }
  function makeCrowd(scene) {
    const seeds = [0, 1, 3, 4, 6, 12], each = 8, people = [], rnd = kit.rng(3);
    const meshes = seeds.map(seed => {
      const mesh = new T.InstancedMesh(bake(window.BO3D.models2.israelite(seed)), mat('cloth'), each);
      mesh.frustumCulled = false; scene.add(mesh); return mesh;
    });
    for (let i = 0; i < seeds.length * each; i++) {
      const side = i % 2 ? 1 : -1;
      people.push({
        side, ph: rnd() * 6, pace: 1.15 + rnd() * 0.5, lane: 0.75 + rnd() * 0.75, end: 60 + rnd() * 9, wide: 4.6 + rnd() * 5,
        home: { x: side * (4.9 + rnd() * 4.6), d: -16 + rnd() * 13 }, trip: -9 + (i / 48) * 66, d: 0, x: 0, turn: 0
      });
    }
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), s = new T.Vector3(1, 1, 1), v = new T.Vector3();
    let walked = 0;
    return {
      people, clear: 0, reset() { walked = 0; },
      // journey 0: 바닷가에서 기다린다. 1: 바다 가운데를 건너는 중이다.
      update(dt, t, journey, eye) {
        if (journey >= 1) walked += dt;
        const k = S(0, 1, journey);
        people.forEach((f, i) => {
          const far = Math.min(f.end, f.trip + walked * f.pace), go = far < f.end;
          const lane = far > 53 ? kit.lerp(center(far) + f.side * (half(far) - f.lane), f.side * f.wide, S(53, 61, far)) : center(far) + f.side * (half(far) - f.lane - (far < 5 ? 3.5 * (1 - S(-4, 5, far)) : 0));
          f.d = kit.lerp(f.home.d, far, k); f.x = kit.lerp(f.home.x, lane, k);
          const moving = (k > 0 && k < 1) || (journey >= 1 && go), step = moving ? Math.abs(Math.sin(t * 5.2 + f.ph)) : 0;
          v.set(f.x, ground(f.x, f.d) + step * 0.05, -f.d);
          e.set(moving ? 0.07 : 0, Math.PI + (journey >= 1 && !go ? Math.PI : 0) + 0.12 * Math.sin(t * 0.4 + f.ph), moving ? 0.045 * Math.sin(t * 5.2 + f.ph) : 0.012 * Math.sin(t + f.ph)); q.setFromEuler(e);
          s.setScalar(this.clear && Math.hypot(f.x - eye.x, f.d + eye.z) < this.clear ? 0 : 1);
          m.compose(v, q, s); meshes[i % seeds.length].setMatrixAt((i / seeds.length) | 0, m);
        });
        for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
      }
    };
  }

  /* ------------------------------------------------------------------ 발밑 그림자: 움직이는 모두가 한 mesh를 나눠 쓴다 */
  function makeShadows(count) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(18,20,44,.62)'); r.addColorStop(0.6, 'rgba(18,20,44,.30)'); r.addColorStop(1, 'rgba(18,20,44,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const geo = new T.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const mesh = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), count);
    mesh.frustumCulled = false; mesh.renderOrder = 1;
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3();
    let used = 0;
    return {
      mesh, begin() { used = 0; },
      put(x, d, size, lift = 0) {
        if (used >= count) return;
        const slope = Math.atan((ground(x, d + 0.3) - ground(x, d - 0.3)) / 0.6), k = size * (1 - Math.min(0.5, lift));
        e.set(slope, 0, 0); q.setFromEuler(e); m.compose(v.set(x, ground(x, d) + 0.03, -d), q, s.set(k, 1, k * 0.8)); mesh.setMatrixAt(used++, m);
      },
      end() { mesh.count = used; mesh.instanceMatrix.needsUpdate = true; }
    };
  }

  /* ------------------------------------------------------------------ 바다를 향해 손을 내민 모세 (출 14:16, 21) */
  function makeMoses() {
    const moses = window.BO3D.models.moses(), group = moses.group, staff = group.children[group.children.length - 1];
    const upper = group.children.find(o => o.isGroup && o.children.length > 3);
    const arm = upper.children.find(o => o.isGroup && Math.abs(o.position.x + 0.2) < 0.01 && o.children.length === 2);
    const down = new T.Vector3(0, -1, 0), out = new T.Vector3(-0.12, 0.3, 0.95).normalize();
    return {
      group,
      update(dt, t) {
        moses.update(dt, false);
        const sway = 0.03 * Math.sin(t * 0.9);
        arm.quaternion.setFromUnitVectors(down, out); arm.children[1].quaternion.identity();
        staff.position.set(-0.29, 0.72 + sway, 0.3); staff.rotation.set(0.42 + sway, 0, 0.04);
      }
    };
  }

  function create(canvas, { reduced = false } = {}) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: window.OnyouFieldResolution.antialias(), alpha: false, powerPreference: 'high-performance' });
    renderer.outputEncoding = T.sRGBEncoding; kit.config.srgbOutput = true;
    const resolution = window.OnyouFieldResolution.bind(renderer, canvas, 1.5);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(60, 1, 0.1, 400);
    const shared = { uTime: { value: 0 }, uDawn: { value: 0 }, uFar: { value: 74 }, uFog: { value: new T.Vector3() } };
    scene.fog = new T.FogExp2(0x31508f, 0.0115);
    const sky = makeSky(shared), pillar = makePillar(shared), sea = makeSea(shared), spray = makeSpray(shared, sea), wind = makeWind(shared);
    const sparks = makeSparks(), fish = makeFish(), shadows = makeShadows(90), crowd = makeCrowd(scene), moses = makeMoses();
    scene.add(sky.mesh, pillar, makeLand(), makeStones(), sea.mesh, fish.mesh, shadows.mesh, spray.mesh, wind.mesh, sparks.mesh, moses.group);
    moses.group.position.set(-6.6, 0.42, 0.1); moses.group.rotation.y = Math.PI - 0.35; moses.group.scale.setScalar(1.12);
    // 빛: 하늘, 뒤의 불기둥, 앞의 새벽
    const hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1), fire = new T.DirectionalLight(0xffc583, 1), dawn = new T.DirectionalLight(0xffe0ae, 0);
    fire.position.set(3, 9, 20); dawn.position.set(3, 8, -20); scene.add(hemi, fire, dawn);
    const tone = { night: new T.Color('#31508f'), day: new T.Color('#f0c79c'), skyN: new T.Color('#9db8ff'), skyD: new T.Color('#fff1da'), earthN: new T.Color('#4b4a72'), earthD: new T.Color('#b08f74') }, fog = new T.Color();
    let time = 0;
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    const api = {
      T, scene, camera, renderer, ground, center, half, depth, hops, SHORE, opened, sea, sky, wind, spray, sparks, fish, crowd, shadows, moses, pillar, resize, reduced, faceLight: 0,
      get open() { return sea.uniforms.uOpen.value; }, set open(v) { sea.uniforms.uOpen.value = clamp(v, 0, 1); },
      get dawn() { return shared.uDawn.value; }, set dawn(v) { shared.uDawn.value = clamp(v, 0, 1); },
      setFov(narrow) { const f = clamp(2 * Math.atan(Math.tan(narrow * Math.PI / 360) / camera.aspect) * 180 / Math.PI, narrow + 8, 74); if (Math.abs(camera.fov - f) > 0.05) { camera.fov = f; camera.updateProjectionMatrix(); } },
      update(dt, runner) {
        time += dt; shared.uTime.value = time;
        const d = shared.uDawn.value;
        fog.copy(tone.night).lerp(tone.day, d); scene.fog.color.copy(fog); shared.uFog.value.set(fog.r, fog.g, fog.b);
        shared.uFar.value = 46 + 42 * S(0.12, 0.6, d); scene.fog.density = 0.0205 - 0.0105 * S(0.12, 0.6, d);
        hemi.color.copy(tone.skyN).lerp(tone.skyD, d); hemi.groundColor.copy(tone.earthN).lerp(tone.earthD, d); hemi.intensity = 0.95 + 0.05 * d;
        fire.intensity = (1.05 + 0.06 * Math.sin(time * 5) * Math.sin(time * 3.1)) * (1 - 0.65 * d); dawn.intensity = 0.25 + 0.95 * d + api.faceLight;
        sea.update(dt); sparks.update(dt); fish.update(dt, time, api.open, runner); moses.update(dt, time);
        wind.uniforms.uBase.value = camera.position.z * -1;
        sky.mesh.position.copy(camera.position); pillar.rotation.y = Math.atan2(camera.position.x - pillar.position.x, camera.position.z - pillar.position.z);
        const px = renderer.domElement.height / 900; spray.uniforms.uPx.value = sparks.uniforms.uPx.value = px * 1.1;
      },
      render() { resolution.frame(); renderer.render(scene, camera); },
      // 방금 그린 화면에서 정사각형 사진을 오려 온다. 같은 순간에 그리고 바로 읽는다. 기기 밖으로 보내지 않는다.
      photo(size, cx = 0.5, cy = 0.5, part = 1) {
        renderer.render(scene, camera);
        const src = renderer.domElement, side = Math.min(src.width, src.height) * part, c = document.createElement('canvas'); c.width = c.height = size;
        c.getContext('2d').drawImage(src, clamp(src.width * cx - side / 2, 0, src.width - side), clamp(src.height * cy - side / 2, 0, src.height - side), side, side, 0, 0, size, size);
        return c.toDataURL('image/jpeg', 0.86);
      },
      dispose() { renderer.dispose(); }
    };
    resize();
    return api;
  }
  window.RedSeaWorld = { create, ground, center, half, depth, hops, S, clamp };
})();
