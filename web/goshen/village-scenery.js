/* 고센 마을 (출 1:8–14) · 최종판 P4 (12-16).
   수첩 속 수레 모형(road-maps.js kiln)과 같은 10×8칸 위에 흙집·골목·벽돌 마당을 세운다.
   한 칸은 1.8, 북쪽은 −Z, 동쪽은 +X다 (GPT C 움직임 '권장 등록'). 열 c, 행 r 칸의 중심은 X=1.8(c−5), Z=1.8(r−4).
   #칸은 집, P칸은 지나갈 수 없는 초목, :칸은 지나갈 수 있는 차양이다. 수레(3,4)와 흙 작업대(4,4)는 수첩 모형에만 있고,
   마을에서는 빈 땅이다 (GPT A). 청록 천이 걸린 집 (6,4), 그 서쪽 모퉁이 (5,4), 벽돌 자리 (7,3)는 두 장면에서 같다.
   이 장면은 『탐험대 이야기』의 창작 배치다. 이름 없는 마을 사람만 나오고, 세 친구는 보기만 한다. */
(function () {
  'use strict';

  const CELL = 1.8;
  const X = c => CELL * (c - 5), Z = r => CELL * (r - 4);
  const rows = [
    '###......P',
    '##....##..',
    '..P.#.....',
    '.......D..',
    '..@*L.#...',
    '.#....##..',
    '....P....P',
    'P...::....'
  ];
  const cellAt = (c, r) => (rows[r] || '')[c];
  const tau = Math.PI * 2;
  const RADIUS = .27;
  const bounds = {minX: X(0) - .9 + .3, maxX: X(9) + .9 - .3, minZ: Z(0) - .9 + .3, maxZ: Z(7) + .9 - .3};
  // 마을 서쪽 끝, 4행의 열린 골목에서 들어온다. 처음에는 동쪽(골목 안쪽)을 본다.
  // 남동쪽 카메라와 사이에 가족의 집 (1,5)이 끼지 않는 자리다 (첫 화면에서 집이 옅어지지 않는다).
  const start = {x: X(1) + .25, z: Z(4) - .2, turn: Math.PI / 2};
  // 근접 판정: 들어갈 때 1.15, 나올 때 1.40 (GPT C). 벽돌 마당은 목표라 조금 넓게 잡는다.
  const places = [
    {id: 'family', x: X(2) - .2, z: Z(4) + .55, range: 1.15, exit: 1.4},
    {id: 'corner', x: X(5), z: Z(4), range: 1.15, exit: 1.4},
    {id: 'cloth', x: X(7) - .1, z: Z(4), range: 1.15, exit: 1.4},
    {id: 'yard', x: X(7), z: Z(3), range: 1.35, exit: 1.65}
  ];
  const goalSpots = {
    family: {x: X(2) - .2, z: Z(4) + .55, r: .7},
    corner: {x: X(5), z: Z(4), r: .7},
    cloth: {x: X(7) - .1, z: Z(4), r: .7},
    yard: {x: X(7), z: Z(3), r: .9}
  };
  // 서 있는 가족 · 아궁이 · 빨랫줄 기둥은 원으로 막는다. 움직이는 일꾼은 대신 길을 비켜 준다.
  const family = [
    {seed: 11, x: X(2) - .35, z: Z(5) + .35, turn: -1.25},
    {seed: 12, x: X(2) + .25, z: Z(5) + .7, turn: -1.05},
    {seed: 5, x: X(2) + .45, z: Z(5) - .05, turn: -1.5, wave: true}
  ];
  const posts = [[X(8) - .35, Z(6) + .85], [X(9) + .4, Z(6) + .85]];
  const oven = {x: X(1) - .4, z: Z(6) - .4, r: .42};
  const blockers = [
    ...family.map(f => ({x: f.x, z: f.z, r: .3})),
    {x: oven.x, z: oven.z, r: oven.r},
    ...posts.map(([x, z]) => ({x, z, r: .08}))
  ];
  function blockedCell(c, r) {
    const ch = cellAt(c, r);
    return ch === '#' || ch === 'P';
  }
  function allows(x, z) {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return false;
    // 막힌 칸을 몸 반지름만큼 넓혀 본다. 골목의 실제 통로 폭은 1.8−2×0.27=1.26 (최소 0.95보다 넓다).
    const c0 = Math.floor((x - RADIUS) / CELL + 5.5), c1 = Math.floor((x + RADIUS) / CELL + 5.5);
    const r0 = Math.floor((z - RADIUS) / CELL + 4.5), r1 = Math.floor((z + RADIUS) / CELL + 4.5);
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
      if (!blockedCell(c, r)) continue;
      // 이웃 칸과 겹친 모서리만 정확히 잰다 (모퉁이를 둥글게 돌 수 있다).
      const cx = Math.max(X(c) - .9, Math.min(x, X(c) + .9)), cz = Math.max(Z(r) - .9, Math.min(z, Z(r) + .9));
      if (Math.hypot(x - cx, z - cz) < RADIUS) return false;
    }
    for (const b of blockers) if (Math.hypot(x - b.x, z - b.z) < b.r + RADIUS) return false;
    return true;
  }
  // Find a walkable heading to the yard, including from a child's saved position.
  // Cell centres form a small fixed map. Test each shortcut with the same clearance as walking.
  const routes = new Map();
  function clearWalk(x, z, target) {
    const dx = target.x - x, dz = target.z - z;
    // A rounded touch heading needs clearance on both sides of the clothesline posts.
    const lengthSquared = dx * dx + dz * dz;
    for (const prop of blockers) {
      const t = Math.min(1, ((prop.x - x) * dx + (prop.z - z) * dz) / (lengthSquared || 1));
      if (t > 0 && Math.hypot(x + t * dx - prop.x, z + t * dz - prop.z) < prop.r + RADIUS + .10) return false;
    }
    const steps = Math.ceil(Math.hypot(dx, dz) / (RADIUS / 2));
    for (let i = 1; i <= steps; i++)
      if (!allows(x + dx * i / steps, z + dz * i / steps)) return false;
    return true;
  }
  function pathToSpot(x,z,cGoal,rGoal) {
    const idGoal=rGoal*rows[0].length+cGoal;
    if(!routes.has(idGoal))routes.set(idGoal,new Map());
    const yardPaths=routes.get(idGoal);
    const cols = rows[0].length;
    if (!yardPaths.size) {
      const queue = [{c:cGoal,r:rGoal,x:X(cGoal),z:Z(rGoal),next:null}];
      yardPaths.set(idGoal,queue[0]);
      for (let i = 0; i < queue.length; i++) {
        const next = queue[i];
        for (const [dc, dr] of [[0,-1],[-1,0],[1,0],[0,1]]) {
          const c = next.c + dc, r = next.r + dr, id = r * cols + c;
          if (!cellAt(c,r) || blockedCell(c,r) || yardPaths.has(id)) continue;
          const node = {c, r, x: X(c), z: Z(r), next};
          if (!allows(node.x,node.z) || !clearWalk(node.x,node.z,next)) continue;
          yardPaths.set(id,node); queue.push(node);
        }
      }
    }
    const c = Math.round(x / CELL + 5), r = Math.round(z / CELL + 4);
    const node = yardPaths.get(r * cols + c);
    let visible = null;
    for (let step = node; step; step = step.next)
      if (clearWalk(x,z,step)) visible = step;
    if (!visible) {
      // Some open cells have a family member or an oven at their centre.
      // Join the nearest visible alley instead of losing the mark beside that prop.
      let best = Infinity;
      for (const step of yardPaths.values()) {
        const d = Math.hypot(step.x - x, step.z - z);
        if (d < best && clearWalk(x,z,step)) { best = d; visible = step; }
      }
    }
    return visible;
  }
  function yardGuide({c=7,r=3}={}) {
    let target = null, startX = 0, startZ = 0;
    return (x, z) => {
      if (target && Math.hypot(x-target.x,z-target.z) >= .23) {
        // Keep the promised turn while walking its segment. Changing cell at a doorway
        // can otherwise alternate the mark between the old alley and the new one.
        const dx = target.x-startX, dz = target.z-startZ;
        const t = Math.max(0,Math.min(1,((x-startX)*dx+(z-startZ)*dz)/(dx*dx+dz*dz || 1)));
        if (Math.hypot(x-startX-t*dx,z-startZ-t*dz) <= .45) return target;
      }
      startX=x; startZ=z;
      target=pathToSpot(x,z,c,r);
      return target;
    };
  }
  function region(x, z) {
    if (x > X(6) + .9 && z < Z(3) + .9) return 'yard';
    if (x < X(2) + .9) return 'entry';
    return 'lane';
  }
  // 짐을 진 일꾼의 길: 남쪽 골목(3,7)에서 북쪽으로, 4행을 따라 동쪽 집 앞 (5,4)까지, 집에 막혀 북쪽 (5,3)으로 돌아
  // 집 너머 3행을 따라 벽돌 자리 (7,3)로 간다. 수첩 모형의 수레가 지나는 길과 같다. 돌아갈 때는 같은 길의 반대쪽으로 걷는다.
  const route = [[3, 7.7], [3, 4], [5, 4], [5, 3], [7, 3]].map(([c, r]) => [X(c), Z(r)]);
  const landmarks = [
    {id: 'cloth', x: X(6) + .95, y: 1.35, z: Z(4), rx: .42, rz: .5},
    {id: 'family', x: X(2) + .1, y: .7, z: Z(5) + .3, rx: .7, rz: .6},
    {id: 'yard', x: X(7) + .55, y: .3, z: Z(3) - .55, rx: .65, rz: .55}
  ];
  const shadows = [];
  const occluders = [];
  let leader = {x: start.x, z: start.z};

  // 땅 그림: 모래길이 가장 넓고 (#E8C995), 집 자리는 조금 어둡게, 벽돌 마당은 붉은 흙빛.
  function terrain(land) {
    const c = document.createElement('canvas'); c.width = 1350; c.height = 1200;
    const g = c.getContext('2d', {willReadFrequently: true}), rnd = window.BO3D._modelKit.rng(51);
    const s=25, px=x=>(x+27)*s, py=z=>(z+24)*s;
    // Fields outside the playable footprint. The channels meander instead of ending at the map edge.
    function stain(x, z, w, d, color) {
      g.save(); g.translate(px(x),py(z)); g.scale(w*s,d*s);
      const ink = g.createRadialGradient(0,0,0,0,0,1);
      ink.addColorStop(0,color); ink.addColorStop(1,'transparent');
      g.fillStyle=ink; g.fillRect(-1,-1,2,2); g.restore();
    }
    const base = g.createLinearGradient(0,0,c.width,c.height);
    base.addColorStop(0,'#b38d62'); base.addColorStop(.5,'#ebc98d'); base.addColorStop(1,'#a78758');
    g.fillStyle=base; g.fillRect(0,0,c.width,c.height);
    const edge = -12.55;
    const water = (z, ax) => edge + .62*Math.sin(z*.4) + .14*Math.sin(z*1.3) + ax;
    const bank = (dx,tone) => {
      g.beginPath(); g.moveTo(0,0);
      for(let y=-24;y<=24;y+=.25)g.lineTo(px(water(y,dx)),py(y));
      g.lineTo(0,c.height); g.closePath(); g.fillStyle=tone; g.fill();
    };
    bank(1,'#939250'); bank(.55,'#7e804c'); bank(.27,'#d6b680'); bank(.13,'#efdaab');
    bank(0,'#76b6a3'); bank(-.4,'#45968d'); bank(-1,'#317e7b');
    // Across the irrigation channel: banks and crop beds visible on tall screens.
    bank(-4.7,'#73a689');bank(-5.2,'#dab473');bank(-5.7,'#91a860');
    for(let i=0;i<420;i++) {
      const z=rnd()*48-24;
      g.fillStyle=i%3?'rgba(183,246,215,.28)':'rgba(229,220,152,.5)';
      g.fillRect(px(water(z,-rnd()*5-.4)),py(z),2+rnd()*11,.6+rnd());
    }
    for(let k=0;k<3;k++) {
      const left=-11.8+k*7.1; g.fillStyle='#837340';g.fillRect(px(left),py(7.4),s*6.5,s*8);
      for(let i=0;i<17;i++) {
        g.fillStyle=['#abb65c','#87a060','#9b9d48','#a8b665'][(i+k)%4];
        g.fillRect(px(left+.12),py(7.52+i*.48),s*6.24,s*.37);
      }
    }
    // Reflected highlights close to the hull.
    for(let i=0;i<16;i++){
      const a=i/8-1;
      g.strokeStyle=i%2?'#a9ddb39e':'#207874a6';g.lineWidth=1.6;
      for(let sign of [-1,1]){
        const u=-14.42+sign*(.89-.57*a*a)+.23*a,v=-6.62+1.59*a;
        g.beginPath();g.moveTo(px(u),py(v));g.lineTo(px(u+.04),py(v+.14));g.stroke();
      }
    }
    // Distant terraces fill the extra view above and below the village on tall screens.
    const horizon=window.BO3D._modelKit.rng(229);
    for(const [x,z,w,d] of [[-11,-23,8,8],[-2,-24,6,9],[6,-24,11,8],[11,5.5,9,6],[5,13,10,6]]){
      g.fillStyle='#967340';g.fillRect(px(x),py(z),w*s,d*s);
      for(let i=0;i<Math.floor(d/.32);i++){
        const tone=['#829b54','#91a653','#91a653','#93ad65'][i%4];
        g.fillStyle=tone;g.fillRect(px(x+.1),py(z+.08+i*.32),(w-.2)*s,.25*s);
      }
    }
    for(const [z,tone] of [[-15,'#bc955b'],[-14.6,'#507d65'],[-14.2,'#559d86'],[-13.9,'#83ba96']]){
      g.beginPath();g.moveTo(px(-13.6),py(z));
      g.bezierCurveTo(px(-6),py(z+.95),px(-3),py(z-.65),px(15),py(z));
      g.strokeStyle=tone;g.lineWidth=.75*s;g.stroke();
    }
    for(let i=0;i<210;i++){
      const x=-12+horizon()*25,z=horizon()-.5;
      g.fillStyle=i%2?'#c0d58a77':'#a9eaba99';
      g.fillRect(px(x),py(-14.28+z*.38),horizon()*10+2,horizon()+.73);
    }
    for(let i=0;i<3;i++){
      const x=10+i*.33;
      g.strokeStyle=i===1?'#3f9386':'#6ca280';g.lineWidth=.4*s;g.beginPath();
      g.moveTo(px(x),py(4));g.lineTo(px(x),py(12));g.lineTo(px(4.8),py(12));g.stroke();
    }
    for(let i=0;i<47;i++){
      const x=9+horizon()*.77,z=3+horizon()*9.3;
      stain(x,z,.54,.29,'rgba(122,85,45,.32)');
      g.fillStyle=horizon()>.52?'#777d45':'#919442';g.beginPath();g.ellipse(px(x),py(z),.16*s,.1*s,1.8,0,tau);g.fill();
    }
    // Pale foot-worn sand, silt and reddish brick dust, with cooler soil near the river.
    for(let i=0;i<360;i++) {
      const x=-10+rnd()*20, z=-8.8+rnd()*15;
      stain(x,z,.6+1.8*rnd(),.2+1.1*rnd(),i%3?'rgba(179,89,66,.17)':'rgba(255,250,201,.28)');
    }
    stain(3.75,-1.96,3.4,2.5,'rgba(165,65,46,.54)');
    stain(10,-3,4.6,6,'rgba(166,88,50,.65)');
    g.lineJoin='round'; g.lineCap='round';
    g.beginPath();
    route.forEach(([x, z], i) => i ? g.lineTo(px(x),py(z)) : g.moveTo(px(x),py(z)));
    for(const [w,t] of [[1.54,'#b5725226'],[1.25,'#a862462f'],[1.08,'#f4cf99be'],[.64,'#f5d6a17e']]){
      g.lineWidth=w*s; g.strokeStyle=t; g.stroke();
    }
    for (let i=0;i<4600;i++) {
      const x=px(-11+rnd()*23),y=py(-9+rnd()*16),d=i%17===0?2.1:.9;
      g.fillStyle=i%3?'#ffefb43b':'#8e553533';
      g.beginPath();g.ellipse(x,y,d*(.4+rnd()*1.6),d*.54,rnd()*.6,0,tau);g.fill();
    }
    for (const o of occluders) {
      const {minX:l,minZ:u,maxX:r,maxZ:v}=o;
      // Contact darkening hugs the foundation, without a separate plane or extra draw call.
      for(const [d,alpha] of [[.28,.06],[.14,.11],[0,.24]]) {
        g.fillStyle='rgba(87,49,41,'+alpha+')';
        if(g.roundRect){
          g.beginPath();g.roundRect(px(l-d),py(u-d),(r-l+d*2)*s,(v-u+d*2)*s,s*(d+.08));g.fill();
        }else g.fillRect(px(l-d),py(u-d),(r-l+d*2)*s,(v-u+d*2)*s);
      }
    }
    for (const [x,z] of [[-6.05,1.25],[2.98,.62],[3,-.7],[-.68,-3.05],[4,2.98],[-7.6,3.2],[4.5,-2.3],[-1.65,5.2]]) {
      stain(x,z,.73,.72,'rgba(82,42,29,.52)');
    }
    // Small alternating impressions continue round the house where the worker turns.
    for (let k = 1; k < route.length; k++) {
      const [x, z] = route[k - 1], dx = route[k][0] - x, dz = route[k][1] - z;
      const length = Math.hypot(dx, dz), angle = Math.atan2(dz, dx);
      for (let n = 0, t = .22; t < length - .1; n++, t += .39) {
        const side = n % 2 ? .12 : -.12;
        const u = px(x + (dx*t - dz*side)/length), v = py(z + (dz*t + dx*side)/length);
        g.fillStyle = 'rgba(128,90,57,.42)'; g.beginPath();
        g.ellipse(u, v, .105*s, .044*s, angle, 0, tau); g.fill();
      }
    }
    // 한 번만 그리는 모래길. 보행 중심은 비우고 가장자리에만 조개 껍질빛 박석과
    // 깨진 점토 조각을 둔다. 기존 발자국과 임무 표시는 그 위로 지나간다.
    const grain=window.BO3D._modelKit.rng(138);
    function sandyEdge(x,z,u,v,width){
      const d=Math.hypot(u-x,v-z),a=Math.atan2(v-z,u-x);
      g.save();g.translate(px(x),py(z));g.rotate(a);g.scale(s,s);
      for(const sign of [-1,1]){
        for(let k=.12;k<d;k+=.23+grain()*.22){
          if(grain()<.28)continue;
          const ry=(width+grain()*.091)*sign,w=.09+.11*grain(),h=.05+.038*grain();
          g.save();g.translate(k,ry);g.rotate((grain()-.5)*.26);
          g.beginPath();g.moveTo(-w,-h*.4);g.lineTo(-w*.45,-h);g.lineTo(w*.96,-h*.69);
          g.lineTo(w,h*.2);g.lineTo(w*.56,h);g.lineTo(-w*.91,h*.9);g.closePath();
          g.lineWidth=.04;g.strokeStyle='#94533765';g.stroke();
          g.fillStyle=grain()>.47?'#eab270ab':'#ffdeb2c7';g.fill();
          g.fillStyle='#ffefbcab';g.fillRect(-w*.56,-h*.72,w,.036);
          g.restore();
        }
      }
      g.restore();
    }
    sandyEdge(-9.9,-.16,-3.7,-.12,.57);
    for(let i=1;i<route.length;i++)sandyEdge(...route[i-1],...route[i],.58);
    sandyEdge(4.05,-1.59,6.79,-1.59,.62);
    // 직조 천막 안쪽부터 밭까지 이어지는 밝은 흙길과 정원 옆 작은 물길.
    g.save();
    for(const [width,ink] of [[.47,'#aa805f'],[.38,'#86b2a1'],[.23,'#377d74']]){
      g.lineWidth=width*s;g.strokeStyle=ink;
      g.beginPath();g.moveTo(px(10.33),py(4.18));g.lineTo(px(10.33),py(11.96));
      g.lineTo(px(4.3),py(11.96));g.quadraticCurveTo(px(3.4),py(11.96),px(3.4),py(10.94));
      g.lineTo(px(3.4),py(7.4));g.quadraticCurveTo(px(3.4),py(7.1),px(2.7),py(7.1));
      g.lineTo(px(-12.65),py(7.1));g.stroke();
    }
    for(let i=0;i<68;i++){
      const t=grain()*15;
      g.fillStyle=i%3?'#cae3bd95':'#a3c6a1c7';
      g.fillRect(px(-12.25+t),py(7.04+grain()*.13),1+grain()*5,.8);
    }
    for(let i=0;i<42;i++){
      const t=grain()*7.65;
      g.fillStyle='#c5dbac95';g.fillRect(px(10.2+grain()*.21),py(4.2+t),1,2+grain()*5);
    }
    for(let i=0;i<16;i++){
      g.fillStyle=i%2?'#976132':'#c78c56';
      g.fillRect(px(-4.27+i*.083),py(6.83),.08*s,.58*s);
    }
    // 먼 강둑에는 물에 비친 갈대와 일부 활짝 핀 수련을 그린다.
    for(let j=0;j<20;j++){
      const z=-12+j*1.18,x=water(z,j%3?-.94:-3.93);
      g.fillStyle='#29736288';
      g.beginPath();g.ellipse(px(x),py(z),s*.43,s*.39,0,0,tau);g.fill();
      for(let k=0;k<6;k++){
        const a=k*2.4+j,u=x+Math.cos(a)*.32,v=z+.34*Math.sin(a);
        g.fillStyle=k%2?'#648d47':'#99b959';
        g.beginPath();g.ellipse(px(u),py(v),s*.19,s*.174,a,.28,tau-.28);g.lineTo(px(u),py(v));g.fill();
      }
      for(let k=0;k<7;k++){
        const a=k*tau/7;
        g.fillStyle=k%2?'#edbdba':'#fff5e6';
        g.beginPath();g.ellipse(px(x+.117*Math.cos(a)),py(z+.117*Math.sin(a)),3.2,1.5,a,0,tau);g.fill();
      }
      g.fillStyle='#ffd272';g.beginPath();g.arc(px(x),py(z),1.95,0,tau);g.fill();
      g.strokeStyle='#b0e4c587';g.lineWidth=.9;
      g.beginPath();g.ellipse(px(x),py(z),s*.62,s*.58,0,-1,1.52);g.stroke();
    }
    g.restore();
    // One soft silhouette of the static scene for hardware and software renderers.
    // Rasterize the projected triangles into a single alpha plane; overlapping roofs darken only once.
    if(land){
      const mask=document.createElement('canvas');mask.width=c.width;mask.height=c.height;
      const m=mask.getContext('2d'), [sx,sy,sz]=light.sun[2];
      const raster=m.createImageData(mask.width,mask.height);
      const pixels=new Uint32Array(raster.data.buffer), width=mask.width, height=mask.height;
      // This is a mask only. A solid source-in colour is applied after coverage.
      const scan=(u,v,p,q,a,b)=>{
        if(b<=a) return;
        const start=Math.max(0,Math.ceil(a-.5)),end=Math.min(height,Math.ceil(b-.5));
        const dy=start+.5-a;
        u+=dy*p;v+=dy*q;
        for(let y=start;y<end;y++,u+=p,v+=q){
          const left=Math.max(0,Math.floor(Math.min(u,v))),right=Math.min(width,Math.ceil(Math.max(u,v)));
          if(left<right) pixels.fill(0xffffffff,y*width+left,y*width+right);
        }
      };
      land.traverse(node=>{
        if(!node.isMesh || !node.castShadow)return;
        // All village builders supply world-space, non-indexed triangles.
        const v=node.geometry.attributes.position.array;
        for(let i=0;i<v.length;i+=9){
          if(Math.max(v[i+1],v[i+4],v[i+7])<.05)continue;
          let x0=px(v[i]-v[i+1]*sx/sy), y0=py(v[i+2]-v[i+1]*sz/sy);
          let x1=px(v[i+3]-v[i+4]*sx/sy), y1=py(v[i+5]-v[i+4]*sz/sy);
          let x2=px(v[i+6]-v[i+7]*sx/sy), y2=py(v[i+8]-v[i+7]*sz/sy);
          if(Math.abs((x1-x0)*(y2-y0)-(y1-y0)*(x2-x0))<.32)continue;
          if(y0>y1){[x0,x1]=[x1,x0];[y0,y1]=[y1,y0];}
          if(y1>y2){[x1,x2]=[x2,x1];[y1,y2]=[y2,y1];}
          if(y0>y1){[x0,x1]=[x1,x0];[y0,y1]=[y1,y0];}
          const p=(x2-x0)/(y2-y0);
          if(y1>y0)scan(x0,x0,p,(x1-x0)/(y1-y0),y0,y1);
          if(y2>y1)scan(x0+(y1-y0)*p,x1,p,(x2-x1)/(y2-y1),y1,y2);
        }
      });
      m.putImageData(raster,0,0);
      m.globalCompositeOperation='source-in';m.fillStyle='#463448';m.fillRect(0,0,width,height);
      g.save();g.globalAlpha=.33;g.filter='blur(1.1px)';g.drawImage(mask,0,0);g.restore();
    }
    const tex = new window.THREE.CanvasTexture(c); tex.encoding = window.THREE.sRGBEncoding; return tex;
  }

  // 집마다 바탕색은 달리하되 흙손 자국과 모래알은 작은 공용 타일 한 장을 쓴다.
  function plasterTile(T, kit) {
    const stamp = document.createElement('canvas'); stamp.width=stamp.height=128;
    const g=stamp.getContext('2d',{willReadFrequently:true}), rnd=kit.rng(19);
    g.fillStyle='#f4f5fa'; g.fillRect(0,0,128,128);
    for(let i=0;i<950;i++){
      g.fillStyle=i%2?'#40202a13':'#fffeeede';
      g.fillRect(rnd()*128,rnd()*128,i<100?2+14*rnd():1+rnd()*2,i<100?2+rnd()*4:1);
    }
    const tile=new T.CanvasTexture(stamp);tile.wrapS=tile.wrapT=T.RepeatWrapping;
    return tile;
  }
  // 한 집의 모든 부속물을 묶어도 가리는 순간에는 집 전체를 함께 옅게 한다.
  function earthenFinish(builder,T,tile,height) {
    const uv=new Float32Array(builder.pos.length/3*2);
    for(let i=0,j=0;i<builder.pos.length;i+=3,j+=2){
      const x=builder.pos[i],y=builder.pos[i+1],z=builder.pos[i+2];
      const nx=Math.abs(builder.nor[i]),ny=Math.abs(builder.nor[i+1]);
      uv[j]=.6*(nx>.7?z:x); uv[j+1]=.6*(ny>.7?z:y);
      // 짙은 하단부, 창턱과 처마 아래의 움푹 팬 그늘
      const wash=.77+.23*Math.min(1,y/.86), eave=ny<.2&&y>height-.23&&y<=height?.82:1;
      builder.col[i]*=wash*eave;
      builder.col[i+1]*=wash*eave;
      builder.col[i+2]*=(.89+wash*.11)*eave;
    }
    const mesh=builder.mesh(new T.MeshLambertMaterial({vertexColors:true,map:tile}));
    mesh.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
    return mesh;
  }
  function sunshade(h,b,east,x,z,y,width,tones) {
    const {point,tri,box}=h;
    // 문밖으로 기울어지는 천막과 손으로 짠 배색 끝단.
    const at=(u,dy,d)=>east?point(x+d,y+dy,z+u):point(x+u,y+dy,z+d);
    const face=(color,a,b1,c,d)=>{
      if(east){tri(b,color,a,b1,c);tri(b,color,a,c,d);}
      else {tri(b,color,c,b1,a);tri(b,color,d,c,a);}
    };
    const fall=u=>-.15-.044*Math.cos(Math.PI*u/width);
    for(let j=0;j<9;j++){
      const l=width*(j/9-.5),r=width*((j+1)/9-.5);
      const hi=j%4===0?tones[2]:tones[j%2],lo=tones[j%2];
      const a=at(l,fall(l),.68),c=at(r,fall(r),.68);
      face(hi,at(l,0,.035),at(r,0,.035),c,a);
      const p=at(l,fall(l)-.12,.69),q=at(r,fall(r)-.12,.69);
      face(lo,a,c,q,p);
      face(tones[2],p,q,at(r,fall(r)-.15,.69),at(l,fall(l)-.15,.69));
      const tail=at((r+l)/2,fall((r+l)/2)-.255,.695);
      tri(b,lo,...(east?[p,q,tail]:[q,p,tail]));
    }
    for(const t of [-1,1]){
      const u=t*width*.47,p=at(u,-.14,.36);
      box(b,'#71472f',p.x,p.y,p.z,east?.74:.041,.045,east?.041:.74,east?0:.21,0,east?-.21:0);
    }
  }

  // A single tapered trunk, two crowns of folded fronds and two bunches of dates.
  // The ringed trunk is open between segments, avoiding seven internal cylinder caps.
  function datePalm(h,b,x,z,height,seed,turn=0) {
    const {kit,point,tri}=h,rnd=kit.rng(seed);
    const bend=.18+rnd()*.28,dx=bend*Math.cos(turn),dz=bend*Math.sin(turn);
    const tx=x+dx,tz=z+dz;
    function ring(i){
      const t=i/8,r=.168-.086*t;
      return Array.from({length:7},(_,k)=>{
        const a=k*tau/7;
        return point(x+dx*t*t+r*Math.cos(a),height*t,z+dz*t*t+r*Math.sin(a));
      });
    }
    let start=ring(0);
    for(let i=1;i<=8;i++){
      const end=ring(i);
      for(let j=0;j<7;j++){
        const q=(j+1)%7, tone=i%2?'#9f633f':'#b87c4e';
        tri(b,tone,start[j],end[j],end[q]);tri(b,tone,start[j],end[q],start[q]);
      }
      start=end;
    }
    const inks=['#174d40','#237152','#508944','#68a340','#a4b940'];
    for(let k=0;k<13;k++){
      const high=k>=8, a=(high?(k-8)/5+.07:k/8)*tau+turn+.15*rnd();
      const lx=Math.cos(a),lz=Math.sin(a),span=height*(high ? .25+.055*rnd() : .36+.08*rnd());
      const rise=high ? .66 : .44,tip=high ? .14 : -.415;
      const spine=(t,side)=>point(
        tx+span*lx*t-side*lz,height+rise*Math.sin(Math.PI*t)+tip*t*t,tz+span*lz*t+side*lx);
      const shade=(high?2:0)+(k%2);
      for(let j=0;j<5;j++){
        const t=j/5, u=(j+1)/5, a=spine(t,0), e=spine(u,0);
        for(const sign of [-1,1]){
          const edge=s=>.166*span*Math.sin(Math.PI*s)**.68;
          const v=spine(t+.13,sign*edge(t)),w=spine(u+.08,sign*edge(u));
          v.y-=.14; w.y-=.16;
          const col=inks[shade+(sign>0?1:0)];
          tri(b,col,a,e,w);tri(b,col,a,w,v);
        }
      }
    }
    for(let k=0;k<2;k++){
      const v=point(tx+.14-k*.21,height-.49,tz+.14);
      for(let i=0;i<6;i++){
        const a=i*tau/6,bx=tx+.14-k*.21;
        tri(b,i%2?'#c36e2f':'#9e481c',v,point(bx+.12*Math.cos(a),height-.2,v.z+.10*Math.sin(a)),
          point(bx+.12*Math.cos(a+tau/6),height-.2,v.z+.10*Math.sin(a+tau/6)));
      }
    }
  }

  // 한 평면에 얹는 직물과 채색. 작은 문양마다 상자 6면을 만들지 않고
  // 해당 집 / 차양의 기존 삼각형 묶음에 앞면만 더한다. 집이 흐려지면 무늬도 함께 흐려진다.
  function pigment(h,b,at) {
    const paint=(ink,depth,points)=>{
      const p=points.map(([u,v])=>at(u,v,depth));
      const normal=p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
      if(normal.x+normal.y+normal.z<0)p.reverse();
      for(let j=2;j<p.length;j++)h.tri(b,ink,p[0],p[j-1],p[j]);
    };
    const band=(ink,layer,a,b,w,d)=>paint(ink,layer,[[a,b],[a+w,b],[a+w,b+d],[a,b+d]]);
    const gem=(ink,layer,a,b,w,d)=>paint(ink,layer,[[a-w,b],[a,b-d],[a+w,b],[a,b+d]]);
    return {paint,band,gem};
  }

  // 화단 위의 넓은 잎과 꽃송이. 아래는 어둡게, 맨 위 꽃잎은 밝게 칠한다.
  // 작은 꽃마다 구나 줄기 메시를 둘 필요 없이 몇 개의 면만 흙둔덕에 더한다.
  function herbs(h,b,x,y,z,seed,n){
    const rng=h.kit.rng(seed), palette=['#ec7750','#f1a736','#fff1ba','#ec9473'];
    for(let i=0;i<n;i++){
      const a=i*2.4+seed,r=.39+rng()*.25,dx=x+r*Math.cos(a),dz=z+r*Math.sin(a);
      const at=(u,v,k)=>h.point(dx+u,y+v+k,dz-.37*u+.32*v);
      const {paint,gem}=pigment(h,b,at);
      const height=.24+rng()*.18;
      for(const sign of [-1,1]){
        paint(sign<0?'#276e52':'#549544',.003,[[0,0],[sign*.185,.23],[sign*.048,.18]]);
      }
      gem('#508336',.008,0,height*.49,.036,height*.59);
      gem(palette[i%4],.018,0,height,.115,.105);
      gem(i%3?'#fff5ae':'#ffd66a',.026,0,height,.051,.05);
    }
  }

  function roofTextile(h,b,seed,x,z,y,w,d){
    const cloth=seed%2?'#b04c34':'#227d79',cream='#ffe39d',sun='#f5b648';
    const {paint,gem,band}=pigment(h,b,(u,v,k)=>h.point(x+u*w,y+k,z-v*d));
    band(cloth,0,-.5,-.5,1,1);
    for(const side of [-1,1]){
      band(cream,.01,side*.4-.019,-.5,.038,1);
      band(sun,.01,side*.33-.012,-.5,.024,1);
      band(sun,.01,-.38,side*.425-.014,.76,.028);
      for(let j=-3;j<=3;j++) {
        const v=j*.116;
        paint(cream,.007,[[side*.48,v-.039],[side*.48,v+.039],[side*.56,v]]);
      }
    }
    if(seed===9||seed===6){
      for(let j=-1;j<=1;j++){
        gem(cream,.015,0,.249*j,.121,.11);gem(cloth,.022,0,.249*j,.066,.057);
      }
    } else {
      const ink=seed%2?'#394763':'#85422e';
      gem(cream,.012,0,0,.294,.353);
      gem(ink,.018,0,0,.204,.246);
      gem(sun,.025,0,0,.092,.131);
      for(const sign of [-1,1])for(const side of [-1,1])gem(cream,.012,sign*.22,side*.276,.052,.069);
    }
  }

  // 북쪽 흙집의 연꽃, 가족 집의 해와 갈대. 한 벽에서 창이나 문과 떨어진 폭만 쓴다.
  function fresco(h,b,seed,x0,x1,z0,z1,height){
    const indigo='#235066',blue='#168b8b',ivory='#ffe3a7',ochre='#d49139',red='#af4631';
    const sx=(x0+x1)/2,sz=(z0+z1)/2;
    const panels={
      3:[true,sz,1.12,1.28,blue], 4:[false,x1-.63,1.1,1.4,indigo],
      5:[false,x1-.86,.86,1.04,red], 6:[false,sx,.9,1.02,blue],
      7:[false,sx,.93,1.05,indigo], 8:[false,x0+.89,1.05,1.36,blue],
      9:[false,sx,.88,.99,red]
    };
    const [east,u,s,y,accent]=panels[seed];
    const canvas=pigment(h,b,(a,v,k)=>east?h.point(x1+k,y+v*s,u-a*s):h.point(u+a*s,y+v*s,z1+k));
    const {band,paint,gem}=canvas;
    // 하단 띠와 반원형 연잎. 창 아래의 좁은 면에는 낮게 그린다.
    const tall=[3,4,8].includes(seed), top=tall?.58:.23;
    band(ivory,.024,-.57,-.37,1.14,.068);
    band(accent,.027,-.57,-.33,1.14,.071);
    for(const sign of [-1,1]){
      const side=sign<0?-.565:.51;
      band(ochre,.024,side,-.26,.055,.22+top);
      paint(accent,.025,[[0,-.255],[.46*sign,.07],[.33*sign,-.22]]);
      paint(blue,.028,[[0,-.25],[.32*sign,top*.74],[.26*sign,-.055]]);
      paint(ivory,.032,[[0,-.24],[.24*sign,top*.52],[.09*sign,.035]]);
    }
    gem(accent,.036,0,-.015,.118,.244);
    gem(ochre,.04,0,-.015,.054,.148);
    if(tall) {
      const disc=Array.from({length:12},(_,i)=>[Math.sin(i*tau/12)*.151,.42+Math.cos(i*tau/12)*.151]);
      paint(red,.025,disc);
      band(accent,.026,-.57,.63,1.14,.063);
      for(const side of [-1,1])gem(ivory,.032,.34*side,.406,.056,.093);
    }
    // 상단에만 얇은 돌림띠를 두어 문 위 직물과 만나도록 한다.
    for(const side of [false,true]){
      const left=side?-z1:x0,span=side?z1-z0:x1-x0;
      const edge=pigment(h,b,(a,v,k)=>side?h.point(x1+k,v,-a):h.point(a,v,z1+k));
      edge.band(accent,.021,left,height-.25,span,.073);
      edge.band(ochre,.022,left,height-.277,span,.027);
    }
  }

  // 나무 장대에 묶은 꼬리 갈래 깃발. 지붕 안에서 끝나므로 골목을 가리지 않는다.
  function roofFlag(h,b,seed,x,z,y){
    const cloth=seed===4?'#1c8090':'#b23d2a',shade=seed===4?'#205773':'#8b332b';
    h.box(b,'#895631',x,y+.54,z,.054,.94,.054);
    h.box(b,'#f4bd61',x,y+1.04,z,.104,.106,.104);
    const {paint,band,gem}=pigment(h,b,(u,v,k)=>h.point(x+.03+u,y+v-.095*Math.sin(4*u),z-.29*u+k));
    band(cloth,0,0,.45,.5,.48);
    paint(shade,0,[[.5,.45],[.86,.44],[.5,.68]]);
    paint(cloth,0,[[.5,.68],[.91,.97],[.5,.93]]);
    band('#f7c761',.01,.04,.45,.058,.48);
    gem('#ffefb3',.015,.32,.68,.14,.164);
    gem(shade,.021,.32,.68,.068,.071);
  }

  // 천막은 청록, 꼭두서니, 밀짚색 실을 교차시킨 한 폭이다. 두 끝은 술 장식으로 마무리한다.
  function marketCloth(h,b,x,z,width,depth,y){
    const ink='#20465a',sea='#14847f',gold='#e39c37',red='#ad3826',ivory='#ffdfa0';
    const rx=width/2,rz=depth/2;
    const {paint,gem,band}=pigment(h,b,(u,v,k)=>h.point(x+u,y+k,z-v));
    band(ink,0,-rx,-rz,width,depth);
    band(sea,.006,-rx+.16,-rz+.09,width-.32,depth-.18);
    band(red,.013,-.68,-rz+.09,1.36,depth-.18);
    for(const sign of [-1,1]){
      const center=1.07*sign;
      for(const [u,d,color] of [[.71,.037,gold],[.793,.031,ivory],[1.41,.094,red],[1.52,.04,ivory]]){
        band(color,.022,u*sign-d/2,-rz,d,depth);
      }
      for(const v of [-.45,0,.45]){
        gem(ivory,.028,center,v,.164,.17);
        gem(sea,.033,center,v,.08,.09);
      }
      band(gold,.041,-rx,.706*sign-.024,width,.048);
      for(let i=-6;i<=6;i++){
        const u=i*.24;
        paint(i%2?gold:ivory,.035,[[u-.11,.69*sign],[u+.11,.69*sign],[u,.545*sign]]);
      }
    }
    gem(gold,.025,0,0,.622,.592);
    gem(ivory,.032,0,0,.506,.482);
    gem(ink,.04,0,0,.403,.396);
    gem(sea,.047,0,0,.287,.28);
    gem(ivory,.054,0,0,.139,.148);
    for(const end of [false,true]){
      const face=pigment(h,b,(u,v,k)=>end?h.point(x+rx+k,y+v,z-u):h.point(x+u,y+v,z+rz+k));
      const span=end?depth:width,n=end?7:13;
      face.band(ink,0,-span/2,-.125,span,.126);
      face.band(gold,.005,-span/2,-.106,span,.041);
      for(let i=0;i<n;i++){
        const l=i*span/n-span/2,r=l+span/n;
        face.paint(i%2?red:ivory,.01,[[l,-.113],[r,-.113],[(l+r)/2,-.253]]);
      }
    }
  }

  // 흙집 한 채. 화면에 보이는 남(+Z)·동(+X) 면에만 문과 창을 단다. door: 'e' 또는 's', at: 그 면 위의 자리.
  function house(h, x0, z0, x1, z1, height, door, seed, extra) {
    const {T, kit, box, pot} = h;
    const b = new kit.Builder(), rnd = kit.rng(seed);
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const tones=['#dc9b68','#e6ad79','#f2c68c','#ce805b'];
    const base=tones[(seed+1)%tones.length];
    box(b,'#a56448',cx,.19,cz,w+.07,.38,d+.07);
    box(b,base,cx,height/2+.135,cz,w,height-.27,d);
    const trim=seed===7?'#51938a':seed%2?'#bc6241':'#a45e45';
    box(b,trim,cx,.39,cz,w+.025,.12,d+.025);
    box(b,'#f4d193',cx,.48,cz,w+.025,.046,d+.025);
    box(b,'#905b43',cx,height-.055,cz,w+.04,.08,d+.04);
    // 벽토가 닳아 드러난 작은 벽돌. 앞·옆면만 그리며 문은 침범하지 않는다.
    for (const east of [false,true]){
      const start=east?z0:x0,len=east?d:w;
      for(let k=0;k<Math.ceil(len*2);k++){
        const u=start+.17+rnd()*(len-.34),v=.62+.145*Math.floor(rnd()*4);
        if(door && (door.face==='e')===east && Math.abs(door.at-u)<.54) continue;
        box(b,k%3?'#bd7753':'#e8ad73',east?x1+.008:u,v,east?u:z1+.008,east?.016:.21,.081,east?.21:.016);
      }
    }
    // 지붕: 윗면은 밝게, 낮은 난간과 나무 들보 끝
    box(b, '#d9b48a', cx, height + .02, cz, w + .1, .12, d + .1);
    box(b, '#ecd5a8', cx, height + .1, cz, w - .1, .04, d - .1);
    for (const [ax, az, lw, ld] of [[cx, z1 + .02, w + .1, .12], [cx, z0 - .02, w + .1, .12], [x1 + .02, cz, .12, d + .1], [x0 - .02, cz, .12, d + .1]])
      box(b, '#cfa57a', ax, height + .2, az, lw, .22, ld);
    // 각재 끝은 원기둥 대신 사각 단면을 써서 채색을 더해도 총 삼각형 수를 줄인다.
    for(let i=0;i<Math.floor(w/.5);i++)box(b,'#71432f',x0+.3+i*.5,height-.14,z1+.03,.082,.09,.26);
    for(let i=0;i<Math.floor(d/.5);i++)box(b,'#71432f',x1+.03,height-.14,z0+.3+i*.5,.26,.09,.082);
    fresco(h,b,seed,x0,x1,z0,z1,height);
    if(seed===4||seed===5||seed===8)roofFlag(h,b,seed,x0+.27,z1-.37,height+.14);
    // 문: 성인 키의 약 1.2배 (GPT A). 한 단계 어두운 문틀과 안쪽 그늘.
    const dh = 1.98, dw = .78;
    if (door) {
      if (door.face === 'e') {
        box(b, '#6f4d38', x1 + .012, dh / 2 + .2, door.at, .03, dh, dw + .16);
        box(b, '#3f3431', x1 + .03, dh / 2 + .16, door.at, .02, dh - .12, dw);
        box(b, '#8d6a4b', x1 + .07, dh + .26, door.at, .14, .14, dw + .4);
        box(b, '#cfb48a', x1 + .25, .04, door.at, .42, .08, dw + .2);
      } else {
        box(b, '#6f4d38', door.at, dh / 2 + .2, z1 + .012, dw + .16, dh, .03);
        box(b, '#3f3431', door.at, dh / 2 + .16, z1 + .03, dw, dh - .12, .02);
        box(b, '#8d6a4b', door.at, dh + .26, z1 + .07, dw + .4, .14, .14);
        box(b, '#cfb48a', door.at, .04, z1 + .25, dw + .2, .08, .42);
      }
    }
    // 작은 창과 창턱
    for (const wdw of extra?.windows || []) {
      if (wdw.face === 'e') {
        box(b, '#4c4038', x1 + .015, wdw.y, wdw.at, .02, .36, .42);
        box(b, '#e0c69c', x1 + .06, wdw.y - .22, wdw.at, .1, .06, .52);
      } else {
        box(b, '#4c4038', wdw.at, wdw.y, z1 + .015, .42, .36, .02);
        box(b, '#e0c69c', wdw.at, wdw.y - .22, z1 + .06, .52, .06, .1);
      }
    }
    // Shallow timber lintels and reed screens belong to the wall mesh, so they fade with it.
    for (const win of extra?.windows || []) {
      const east = win.face === 'e';
      for (let i = -1; i <= 1; i++) {
        box(b, '#92704f', east ? x1+.035 : win.at+i*.10, win.y+.015,
          east ? win.at+i*.10 : z1+.035, east ? .025 : .021, .29, east ? .021 : .025);
      }
    }
    for(const win of extra?.windows||[]){
      const e=win.face==='e';
      box(b,trim,e?x1+.044:win.at,win.y+.22,e?win.at:z1+.044,e?.14:.6,.07,e?.6:.14);
      for(const side of [-1,1]){
        const l=win.at+side*.255;
        box(b,'#c99161',e?x1+.045:l,win.y,e?l:z1+.045,e?.08:.066,.37,e?.066:.08);
      }
    }
    if(door&&seed!==7){
      const east=door.face==='e',x=east?x1:door.at,z=east?door.at:z1;
      const inks=seed===9?['#b23c34','#db5c40','#ffe5a4']:
                 seed===6?['#285b72','#337884','#fddd8d']:['#b9753d','#e1a75b','#fbe4ae'];
      sunshade(h,b,east,x,z,Math.min(dh+.26,height-.13),dw+.48,inks);
      for(let j=-2;j<=2;j++){
        const f=door.at+j*.148;
        box(b,j%2?'#765037':'#624433',east?x1+.05:f,1.13,east?f:z1+.05,east?.014:.14,1.78,east?.14:.014);
      }
      for(const level of [.48,1.48])
        box(b,'#956d47',east?x1+.07:door.at,level,east?door.at:z1+.07,east?.044:.745,.065,east?.745:.044);
    }
    // 지붕에 펼친 거적과 작은 항아리. 통로를 침범하거나 이동 판정을 바꾸지 않는다.
    if(extra?.roof || seed===9 || seed===6){
      const mx=cx-w*.08, y=height+.15, mw=Math.min(w*.62,1.48),md=d*.62;
      roofTextile(h,b,seed,mx,cz,y+.01,mw,md);
      // 물항아리를 지면이 아닌 지붕 높이에 놓는다.
      const offset=b.pos.length;
      pot(b,x0+.39,z0+.39,.485,'#b05e42');
      for(let i=offset+1;i<b.pos.length;i+=3)b.pos[i]+=height+.135;
      for(let i=0;i<2;i++){
        const sideX=x1-.34,sideZ=z0+.42+i*.25;
        h.add(b,h.unitRod,i%2?'#ffca71':'#9a5c36',sideX,y+.045,sideZ,.117,.11,.117);
        h.add(b,h.unitRod,'#915839',sideX,y+.11,sideZ,.093,.019,.093);
      }
    }
    const mesh = earthenFinish(b,T,h.plaster,height);
    mesh.receiveShadow = true;
    occluders.push({id: extra?.id || ('house-' + seed), mesh, minX: x0 - .1, maxX: x1 + .1, minZ: z0 - .1, maxZ: z1 + .1, h: height + .3});

    return mesh;
  }

  // 중경의 두 종려 (GPT 최종 품질 P2-3, 12-17): 같은 높이의 잎이 되풀이되지 않게 입구 북쪽 (2,2)는 높게 하고 잎을 돌린다.
  // 짐 진 일꾼이 북쪽으로 걷다 동쪽으로 꺾는 3열 곁 (4,6)은 낮게 하고 줄기를 화단 남동쪽(카메라 쪽)으로 옮겨 기울여,
  // 높은 시점에서 잎이 일꾼과 꺾이는 모퉁이를 덜 덮게 한다. 칸과 화단은 그대로라 지나갈 수 있는 곳은 같다.
  const palmLook = {'2,2': {h: 4.15, turn: -.6, dx: 0, dz: 0}, '4,6': {h: 2.45, turn: Math.PI / 4, dx: .38, dz: .38}};
  function planter(h, b, c, r, seed) {
    // 지나갈 수 없는 초목 칸: 낮은 흙 둔덕 + 종려 한 그루 + 덤불 (칸 전체를 채워 막힌 칸으로 읽히게)
    const {box, orb, tri, point, kit} = h, x = X(c), z = Z(r), rnd = kit.rng(seed);
    for (const [ax, az, lw, ld] of [[x, z + .82, 1.7, .16], [x, z - .82, 1.7, .16], [x + .82, z, .16, 1.7], [x - .82, z, .16, 1.7]])
      box(b, '#b08960', ax, .14, az, lw, .28, ld);
    box(b, '#8d7a52', x, .06, z, 1.5, .1, 1.5);
    herbs(h,b,x,.18,z,seed+13,9);
    const px = x + (rnd() - .5) * .3, pz = z + (rnd() - .5) * .3, ph = 3.1 + rnd() * .7, look = palmLook[c + ',' + r];
    if (look) datePalm(h,b, px + look.dx, pz + look.dz, look.h, seed, look.turn);
    else datePalm(h,b, px, pz, ph, seed);
    for (let i = 0; i < 9; i++) {
      const bx = x + (rnd() - .5) * 1.3, bz = z + (rnd() - .5) * 1.3, s = .16 + rnd() * .16;
      if (i % 3 === 0) orb(b, ['#6f8459', '#7f9461', '#5e7550'][i % 3], bx, s * .8, bz, s * 1.3, s * .9, s * 1.2);
      else for (let j = 0; j < 4; j++) {
        const a = j * Math.PI / 2 + i;
        tri(b, j % 2 ? '#768366' : '#8a9a6b', point(bx, .05, bz), point(bx + .06, .05, bz + .04), point(bx + s * 1.6 * Math.cos(a), s * 2.6, bz + s * 1.6 * Math.sin(a)));
      }
    }
  }

  function bundleMesh(h, color) {
    // 둥근 짐 하나 (GPT A '짐의 둥근 실루엣'). 끈 두 줄로 등에 맨다.
    const {T, kit, orb, rod, point} = h, b = new kit.Builder();
    orb(b, color, 0, 0, 0, .24, .27, .2);
    orb(b, '#d8c49a', 0, .2, 0, .14, .07, .12);
    rod(b, '#7a5a3a', point(-.12, .18, .17), point(-.1, -.12, .19), .022);
    rod(b, '#7a5a3a', point(.12, .18, .17), point(.1, -.12, .19), .022);
    const m = b.mesh(new T.MeshLambertMaterial({vertexColors: true}), null, true);
    return m;
  }

  function build(h) {
    const {T, kit, box, orb, rod, point, pot, tri} = h;
    occluders.length = 0; shadows.length = 0;
    const b = new kit.Builder(), rnd = kit.rng(77);
    // 바깥 경계: 먼 쪽(북·서)에 낮은 흙담. 4행 서쪽은 입구로 비운다. 가까운 쪽(남·동)은 화면을 가리지 않게 비운다.
    // 먼 북쪽 담과 담 너머에는 낮은 대비의 흙빛을 쓴다.
    const wallNorth = Z(0) - 1.15, wallWest = X(0) - 1.15;
    box(b, '#c69b6e', (wallWest + X(9) + 1.2) / 2, .45, wallNorth, X(9) + 1.2 - wallWest, .9, .32);
    box(b, '#dbb789', (wallWest + X(9) + 1.2) / 2, .93, wallNorth, X(9) + 1.25 - wallWest, .08, .38);
    for (const [za, zb] of [[wallNorth, Z(4) - .95], [Z(4) + .95, Z(7) + 1.1]]) {
      box(b, '#c09468', wallWest, .45, (za + zb) / 2, .32, .9, zb - za);
      box(b, '#dcb98c', wallWest, .93, (za + zb) / 2, .38, .08, zb - za);
    }
    // 입구 기둥 두 개
    for (const zz of [Z(4) - 1.05, Z(4) + 1.05]) { box(b, '#b98a5f', wallWest, .7, zz, .5, 1.4, .5); box(b, '#e5c79c', wallWest, 1.45, zz, .58, .1, .58); }
    // 담 너머 먼 집과 종려: 수평선과 깊이 (원경)
    for (let i = 0; i < 8; i++) {
      const fx = -9.8 + i * 2.94, fz = -10.6 - rnd() * 1.4, fw = 1.6 + rnd() * 1.4, fh = 1.4 + rnd() * 1.1;
      box(b, i % 2 ? '#cfa477' : '#c79b6e', fx, fh / 2, fz, fw, fh, 1.4);
      box(b, '#e0bd8e', fx, fh + .05, fz, fw + .08, .1, 1.48);
      box(b, '#86553c',fx-.31,.62,fz+.71,.56,1.24,.04);
      box(b,'#99644b',fx+.49,1.1,fz+.71,.33,.38,.04);
      box(b,i%2?'#b2794e':'#659389',fx-.31,1.33,fz+.85,.81,.055,.47,.12);
      box(b,'#d1a472',fx,fh+.18,fz+.68,fw,.19,.12);
    }
    for (const [px, pz, ph, ps] of [[-11.6, -9.6, 3.6, 3], [-8.2, -11.8, 3.2, 5], [-2.2, -10.2, 3.9, 7], [3.6, -11.6, 3.3, 9], [-11.6, -3.5, 3.4, 11], [-11.2, 3.6, 3, 13]]) datePalm(h,b, px, pz, ph, ps);
    // Mud-brick tile facing on the long west wall.
    for (const [a,c] of [[-8,-1.5],[1.4,6.45]]) {
      box(b,'#996645',wallWest+.17,.19,(a+c)/2,.019,.3,c-a);
      for(let i=0;i<Math.floor(c-a);i++)
        box(b,'#b38660',wallWest+.18,.55,a+i+.44,.025,.11,.38);
    }
    // A low path edge beside the irrigation bed, outside the traversable rectangle.
    for(let j=0;j<8;j++){
      const x=8.93,z=3.92+j*.78;
      box(b,'#916444',x,.22,z,.087,.44,.085,.055*j);
      box(b,'#a77c56',x,.27,z+.32,.069,.063,.83);
    }
    // Outside the western wall, a reed skiff at rest. Its shallow hull rises at both ends.
    {
      const rib=(t,u,dy)=>{
        const lift=Math.pow(Math.abs(t),2.4);
        return point(-14.42+u*(.47-.44*t*t)+.21*t,.18+.32*lift+dy,-6.62+t*1.46);
      };
      for(let i=0;i<10;i++){
        const a=i/5-1,c=a+.2;
        const side=(sgn,t,v)=>rib(t,sgn,v);
        for(const sign of [-1,1]){
          const l=side(sign,a,0),r=side(sign,c,0),p=rib(a,.41*sign,-.22),q=rib(c,.41*sign,-.22);
          tri(b,'#904f32',l,r,p);tri(b,'#a86a45',r,p,q);
          tri(b,'#f0c078',l,r,side(sign,a,.045));tri(b,'#f0c078',r,side(sign,a,.045),side(sign,c,.045));
        }
        tri(b,i%2?'#b67d48':'#a67542',rib(a,-1,0),rib(a,1,0),rib(c,-1,0));
        tri(b,i%2?'#b67d48':'#a67542',rib(c,1,0),rib(a,1,0),rib(c,-1,0));
      }
      for(const i of [-1,0,1]) {
        box(b,'#e1b35f',-14.42+i*.035,.32,-6.62+i*.18,.73,.18,.174,0,.13);
        box(b,'#a85133',-14.42+i*.035,.32,-6.62+i*.18,.05,.2,.2,0,.13);
      }
      for(const side of [-1,1])box(b,'#f2cf84',-14.42+side*.11,.305,-6.62+side*.78,.74,.085,.16,0,.13);
      rod(b,'#a47748',rib(-.92,1,.02),point(-12.62,.08,-7.85),.019);
    }
    // The irrigation channel outside the wall marks the west bank. Keep all props off the walk grid.
    const reeds=kit.rng(47);
    for(let group=0;group<19;group++){
      const z=-12.3+group*1.27;
      const x=-12.55+.62*Math.sin(z*.4)+.14*Math.sin(z*1.3)+.4;
      const height=.42+reeds()*.47;
      for(let i=0;i<9;i++){
        const u=x+reeds()*.31,v=z+(reeds()-.5)*.64,a=reeds()*tau;
        const end=point(u+.33*Math.cos(a),height*(.5+reeds()*.5),v+.33*Math.sin(a));
        tri(b,i%3?'#527a46':'#9fa642',point(u,0,v),point(u+.11,0,v-.08),end);
        if(i%3===0)tri(b,'#b49241',end,point(end.x+.05,end.y+.14,end.z),point(end.x+.054,end.y-.05,end.z-.08));
      }
      if (group%4===0)for(let j=0;j<4;j++)
        box(b,j%2?'#b99762':'#cdad74',x+.28,.064,z+j*.23,1.43,.113,.20,0,.013*j);
    }
    // Straw sheaves and a row of barley beds beyond the southern boundary.
    for (let i=0;i<13;i++){
      const x=-10.65+i*1.14;
      for(let j=0;j<9;j++) {
        const z=7.6+j*.48;
        for(let k=0;k<5;k++){
          const u=x+k*.193, y=.18+.17*reeds();
          tri(b,k%3?'#658845':'#97ae58',point(u,0,z),point(u+.125,0,z-.05),point(u-.05,y,z-.1));
          tri(b,k%2?'#9ca944':'#708a38',point(u+.03,0,z),point(u+.145,0,z-.07),point(u+.165,y*.92,z+.015));
        }
      }
    }
    // Bundles on the outside bank. Pegs and rafters never project into the street.
    for(const z of [-7.9,-6.5,-2.1,2.2,5.6]){
      for(let i=0;i<4;i++){
        const x=-10.25-.28*(i%2),v=z+.24*Math.floor(i/2),y=.55+i*.08;
        box(b,i%2?'#e7b768':'#d28e49',x,y*.5,v,.2,y,.22,.08,i*.16,-.09);
        box(b,'#92613d',x,y*.53,v,.23,.05,.25,.08,i*.16,-.09);
      }
    }
    // 지나갈 수 없는 초목 칸 (P)
    rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'P') planter(h, b, c, r, 30 + c * 7 + r); }));
    // 차양 (4,7)·(5,7): 아래를 지나갈 수 있다. 네 기둥 위에 엮은 갈대 거적을 얹는다. 그늘에 생활 도구.
    {
      const cx = (X(4) + X(5)) / 2, cz = Z(7) + .05, w = 3.3, d = 1.5, y = 2.05;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(b, '#7d5a40', point(cx + sx * (w / 2 - .1), 0, cz + sz * (d / 2 - .1)), point(cx + sx * (w / 2 - .1), y, cz + sz * (d / 2 - .1)), .05);
      marketCloth(h,b,cx,cz,w,d+.14,y+.095);
      for (const zz of [cz - d / 2 - .02, cz + d / 2 + .02]) {
        box(b, '#8f7347', cx, y, zz, w + .08, .07, .07);
        box(b, '#8f7347', cx, y+.05, cz+(zz-cz)*.69, w, .024, .033);
      }
    }
    box(b, '#b9a06e', (X(4) + X(5)) / 2, .03, Z(7) + .05, 2.8, .04, 1.2);
    for (const [x, z, s, col] of [[X(4) - .7, Z(7) - .2, .72, '#ad6549'], [X(4) - .25, Z(7) + .25, .55, '#ca8e5f'], [X(5) + .55, Z(7) + .3, .8, '#985f46']]) pot(b, x, z, s, col);
    // 맷돌 한 벌
    box(b, '#9c8f7e', X(5) - .2, .1, Z(7) - .15, .7, .2, .4); orb(b, '#b3a693', X(5) - .2, .27, Z(7) - .15, .14, .08, .1);
    // 짐을 지어 가는 곳: 남쪽 골목 끝의 둥근 짐 무더기
    for (let i = 0; i < 6; i++) orb(b, ['#c9b58a', '#b9a27a', '#a98c62'][i % 3], X(3) - .55 + (i % 3) * .3, .2 + Math.floor(i / 3) * .25, Z(7) + .62 + (i % 2) * .12, .22, .2, .19);
    // 벽돌 자리 (7,3): 낮게 쌓은 벽돌과 내려놓은 짐 (말리거나 굽는 방식은 정하지 않는다 · GPT A)
    const brick = (x, y, z, ry) => { box(b, '#ae6045', x, y, z, .42, .13, .2, 0, ry); box(b, '#7f4632', x, y - .075, z, .4, .02, .18, 0, ry); };
    const matX = X(7)+.9, matZ = Z(3)-.50;
    box(b, '#bd9e66', matX,.021,matZ,1.95,.035,.76);
    for (const side of [-1,1]) box(b, '#698b7e',matX+side*.84,.045,matZ,.10,.012,.76);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 4 - k; i++) for (let j = 0; j < 2; j++) brick(X(7) + .25 + i * .44 + k * .22, .08 + k * .15, Z(3) - .62 + j * .24, 0);
    for (let i = 0; i < 4; i++) orb(b, ['#c9b58a', '#b9a27a'][i % 2], X(7) + .5 + i * .3, .18, Z(3) - 1.0 - (i % 2) * .08, .2, .18, .17);
    // 마을 동쪽 밖: 줄지어 놓인 벽돌 (가까운 쪽이라 낮게만)
    for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) {
      if ((i + j) % 7 === 3) continue;
      brick(X(9) + 1.35 + i * .58, .07, Z(1) - .4 + j * .52, (rnd() - .5) * .08);
    }
    // 아궁이 (흙 화덕) · 물 항아리 · 바구니
    {
      const {x,z}=oven;
      h.add(b,h.unitRod,'#93553e',x,.1,z,.455,.2,.455);
      orb(b,'#be6842',x,.22,z,.445,.43,.445);
      h.add(b,h.unitRod,'#e6a568',x,.59,z,.21,.13,.21);
      h.add(b,h.unitRod,'#502d26',x,.662,z,.15,.012,.15);
      h.add(b,h.unitRod,'#864734',x+.24,.225,z+.24,.204,.2,.204,Math.PI/2,.0,-.7854);
      h.add(b,h.unitRod,'#3e2729',x+.31,.215,z+.31,.155,.035,.155,Math.PI/2,0,-.7854);
      for(let i=0;i<3;i++)box(b,'#8a4a2a',x+.355+(i-1)*.045,.12,z+.355-(i-1)*.045,.05,.045,.33,0,.74);
    }
    for (const [x, z, s, col] of [[X(1) + 1.15, Z(5) - .55, .62, '#a96c4d'], [X(6) + 1.18, Z(4) + .62, .58, '#b0714f'], [X(6) + 1.2, Z(4) - .7, .5, '#9a5f44'], [X(4) + 1.12, Z(2) + .55, .56, '#ad7350'], [X(7) + .4, Z(5) + 1.18, .6, '#a5694a']]) pot(b, x, z, s, col);
    for (const [x, z] of [[X(2) - .55, Z(1) + .6], [X(5) + .6, Z(1) + .55]]) { box(b, '#8f7350', x, .2, z, .32, .4, .32); box(b, '#b89a6c', x, .41, z, .34, .04, .34); }
    // 빨랫줄 기둥과 줄 (천은 바람에 움직이므로 animate에서 단다)
    for (const [x, z] of posts) rod(b, '#7c5a3e', point(x, 0, z), point(x, 1.85, z), .045);
    rod(b, '#d9c49c', point(posts[0][0], 1.8, posts[0][1]), point(posts[1][0], 1.8, posts[1][1]), .012);
    // 문간의 발판·물그릇: 마을이 사는 곳으로 읽히게 하는 작은 흔적
    box(b, '#c9ad83', X(2) + .35, .03, Z(5) + .2, .9, .05, .6);
    const land = b.mesh(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}));
    // 집은 한 채씩 따로 그린다. 인물을 가린 집 한 채만 옅게 할 수 있다 (world.js field.occluders).
    h.plaster=plasterTile(T,kit);
    const houses = [
      house(h, X(0) - .85, Z(0) - .85, X(2) + .85, Z(0) + .85, 2.6, {face: 's', at: X(2)}, 3, {windows: [{face: 's', at: X(0) + .1, y: 1.7}], roof: true, id: 'house-nw'}),
      house(h, X(0) - .85, Z(1) - .85, X(1) + .85, Z(1) + .85, 2.3, {face: 'e', at: Z(1)}, 4, {windows: [{face: 's', at: X(0) + .4, y: 1.5}], id: 'house-nw2'}),
      house(h, X(6) - .85, Z(1) - .85, X(7) + .85, Z(1) + .85, 2.45, {face: 's', at: X(6)}, 5, {windows: [{face: 's', at: X(7) + .1, y: 1.6}, {face: 'e', at: Z(1), y: 1.6}], roof: true, id: 'house-n'}),
      house(h, X(4) - .85, Z(2) - .85, X(4) + .85, Z(2) + .85, 2.25, {face: 'e', at: Z(2)}, 6, {windows: [{face: 's', at: X(4), y: 1.5}], id: 'house-mid'}),
      house(h, X(6) - .85, Z(4) - .85, X(6) + .85, Z(4) + .85, 2.5, {face: 'e', at: Z(4)}, 7, {windows: [{face: 's', at: X(6), y: 1.55}], id: 'house-cloth'}),
      house(h, X(6) - .85, Z(5) - .85, X(7) + .85, Z(5) + .85, 2.2, {face: 's', at: X(7)}, 8, {windows: [{face: 'e', at: Z(5), y: 1.45}], roof: true, id: 'house-se'}),
      house(h, X(1) - .85, Z(5) - .85, X(1) + .85, Z(5) + .85, 2.35, {face: 'e', at: Z(5)}, 9, {windows: [{face: 's', at: X(1), y: 1.5}], id: 'house-family'})
    ];
    for (const m of houses) land.add(m);
    return land;
  }


  // 선택 놀이의 기록은 원정, 수레 퍼즐, 마을 이야기의 저장과 분리한다.
  // 각 장소는 통과 가능한 칸의 중심이며 걸어서 닿을 때만 불이 켜진다.
  const flowers = [[3,4,'입구 옆 골목'],[3,6,'줄무늬 천막 옆'],[8,3,'벽돌 더미 옆']]
    .map(([c,r,name],i) => ({c,row:r,name,x:X(c),z:Z(r),bit:1<<i,r:.7}));
  const garden = {flowers, found:0, still:false, lit:0};
  function butterflyGarden(scene,h) {
    const {T,kit,point,rod,orb,box} = h;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const texture = draw => {
      const tile = document.createElement('canvas'); tile.width=tile.height=128;
      const ctx = tile.getContext('2d'); draw(ctx);
      const tex = new T.CanvasTexture(tile); tex.encoding=T.sRGBEncoding; return tex;
    };
    // One hand-painted wing, hinged along its inner edge. The luminous edge separates
    // the insect from both the sand and the deep shadows under the awnings.
    const wing = texture(g => {
      const shape = new Path2D('M3 63Q23 20 96 8Q124 6 116 31Q111 57 81 67Q108 79 83 110Q57 134 16 85L4 92Z');
      const gradient = g.createLinearGradient(3,65,106,66);
      gradient.addColorStop(0,'#fffcb4');gradient.addColorStop(.54,'#ffcf27');gradient.addColorStop(1,'#ff701a');
      g.lineJoin='round';g.lineWidth=13;g.strokeStyle='#fffcc8';g.stroke(shape);
      g.lineWidth=7;g.strokeStyle='#653126';g.fillStyle=gradient;g.fill(shape);g.stroke(shape);
      g.lineWidth=3;g.strokeStyle='#bc4d1a';g.stroke(new Path2D('M7 69Q42 65 80 66M6 68Q45 49 66 19M9 72L61 115'));
      g.fillStyle='#542339';g.fill(new Path2D('M73 17Q70 55 98 54Q118 36 115 14Q107 3 73 17M58 114Q69 108 68 94Q74 84 91 83Q94 109 58 114'));
      for(const [x,y,r] of [[91,24,8],[100,39,5],[80,94,5],[35,86,5]]){
        g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle='#fffbd2';g.fill();
      }
      g.lineWidth=4;g.strokeStyle='#5a3222';g.stroke(new Path2D('M1 92V52Q6 43 18 41'));
    });
    const halo = texture(g => {
      const ramp=g.createRadialGradient(64,64,0,64,64,64);
      for(const [f,col] of [[0,'#ffffe8'],[.17,'#fff9ae'],[.34,'#ffd83fcc'],[.6,'#ff951858'],[1,'#ff8c1800']])ramp.addColorStop(f,col);
      g.fillStyle=ramp;g.fillRect(0,0,128,128);
      g.fillStyle='#ffffc3';g.fill(new Path2D('M64 3Q68 60 117 64Q68 68 64 125Q60 68 11 64Q60 60 64 3'));
    });
    const sheet = new T.PlaneGeometry(.54,.62).translate(.263,0,0);
    const enamel = new T.MeshBasicMaterial({map:wing,transparent:true,depthWrite:false,side:T.DoubleSide});
    const shine = new T.SpriteMaterial({map:halo,transparent:true,depthWrite:false,opacity:.72});
    const local = flowers.map((spot,i)=>{
      const pivot = new T.Group(), body = new T.Group();
      pivot.position.set(spot.x,1.38,spot.z);
      pivot.rotation.order='YXZ';pivot.rotation.y=Math.PI/4;pivot.rotation.x=-.6155;
      pivot.add(body);scene.add(pivot);
      const wings=[-1,1].map(sign=>{
        const m=new T.Mesh(sheet,enamel);m.scale.x=sign;m.renderOrder=7;body.add(m);return m;
      });
      const aureole=new T.Sprite(shine);aureole.scale.setScalar(1.8);aureole.renderOrder=6;pivot.add(aureole);
      // Flower clusters grow at the walker's feet, leaving the centre of the path clear.
      const b=new kit.Builder();
      for(let j=0;j<10;j++){
        const a=j*tau/10, x=Math.cos(a)*.51,z=Math.sin(a)*.51;
        orb(b,j%2?'#437961':'#2b6359',x,.035,z,.13,.044,.13);
        if(j%2)continue;
        for(let k=0;k<5;k++)orb(b,['#ffbf2f','#ff8958','#ffe79a'][i],x+Math.sin(k*tau/5)*.083,.1,z+Math.cos(k*tau/5)*.083,.065,.044,.065);
        orb(b,'#fffb9a',x,.133,z,.066,.045,.066);
      }
      const bloom=b.mesh(new T.MeshBasicMaterial({vertexColors:true}));
      bloom.position.set(spot.x,0,spot.z);scene.add(bloom);
      return {spot,pivot,body,wings,bloom,born:-10};
    });
    // Tiny oil lanterns hung from the outer gate, striped canopy and the east eaves.
    // The whole decoration uses a single mesh, plus a single points draw for the light.
    const garland=new kit.Builder(), lamps=[];
    function string(ax,az,bx,bz,y,n) {
      let prev;
      for(let j=0;j<=n;j++){
        const u=j/n,x=ax+(bx-ax)*u,z=az+(bz-az)*u,h=y-.36*4*u*(1-u);
        const p=point(x,h,z);
        if(prev)rod(garland,'#7e4a26',prev,p,.015);
        prev=p;
        if(!j||j===n)continue;
        box(garland,'#ae4c23',x,h-.044,z,.14,.085,.14);
        orb(garland,j%2?'#ff9f26':'#ffdc5f',x,h-.17,z,.118,.145,.118);
        box(garland,'#af4229',x,h-.31,z,.09,.07,.09);
        lamps.push([x,h-.17,z]);
      }
    }
    string(-10.02,-1.05,-10.02,1.05,1.55,5);
    string(-2.52,6.18,.74,6.18,2.08,8);
    string(-8.02,2.69,-6.39,2.69,2.42,4);
    string(-2.68,-2.71,-.92,-2.71,2.33,5);
    string(.9,-4.49,4.48,-4.49,2.57,7);
    string(.94,.92,2.69,.92,2.58,5);
    string(2.69,-.82,4.48,-4.49,2.55,7);
    const lanterns=garland.mesh(new T.MeshBasicMaterial({vertexColors:true}));scene.add(lanterns);
    const rnd=kit.rng(211);
    const dust = Array.from({length:110},()=>[rnd()*17-9,.32+rnd()*2.1,rnd()*13-7.15]);
    function lights(base) {
      const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(new Float32Array(base.flat()),3);
      attr.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',attr);
      const m=new T.Points(geo,new T.PointsMaterial({map:halo,transparent:true,depthWrite:false,sizeAttenuation:false}));
      m.frustumCulled=false;m.renderOrder=5;scene.add(m);return {m,attr};
    }
    const glow=lights(lamps),fire=lights(dust),sparks=lights(Array.from({length:36},()=>[0,0,0]));
    let screen=42;
    return {
      setSize(width,span){screen=width/span;},
      update(t){
        const quiet=preference.matches||garden.still, now=quiet?0:t, complete=garden.found===7;
        const px=screen;
        lanterns.visible=glow.m.visible=fire.m.visible=complete;
        if(complete){
          glow.m.material.size=px*.79;fire.m.material.size=px*.32;
          for(let j=0;j<dust.length;j++){
            const [x,y,z]=dust[j];fire.attr.setXYZ(j,x+.3*Math.cos(now+j),y+.16*Math.sin(1.8*now+j*2),z+.26*Math.sin(now+j));
          }
          fire.attr.needsUpdate=true;
        }
        let sparkle=false;
        local.forEach(({spot,pivot,body,wings,bloom},i)=>{
          const found=!!(garden.found&spot.bit);
          if(garden.lit&spot.bit)local[i].born=quiet?-10:t;
          const age=t-local[i].born, popping=found&&age<1.05&&!quiet;
          bloom.visible=found;pivot.visible=!found||popping;
          if(!pivot.visible)return;
          const a=now*2+i*2;
          pivot.position.set(spot.x+.11*Math.sin(a),1.43+.1*Math.cos(a)+ (popping?age*1.55:0),spot.z+.09*Math.cos(a));
          pivot.scale.setScalar(popping?Math.min(1+age,Math.max(.001,(1.05-age)*3)):1);
          body.rotation.z=.18*Math.sin(a)-.16;
          wings.forEach((m,j)=>{m.rotation.y=(j?1:-1)*(quiet?.12:.49+.48*Math.cos(now*9+i));});
          for(let j=0;j<12;j++){
            const ang=j*2.4+i+now*.5, radius=popping?.24+age*1.14:.4+.18*Math.sin(a+j);
            sparks.attr.setXYZ(i*12+j,spot.x+radius*Math.cos(ang),popping?1.32+age*(.6+j*.13)-age*age:.34+(j%4)*.48+.19*Math.sin(a+j*2),spot.z+radius*Math.sin(ang));
          }
          sparkle=true;
        });
        garden.lit=0;
        sparks.m.visible=sparkle;
        if(sparkle){
          local.forEach(({pivot},i)=>{if(!pivot.visible)for(let j=0;j<12;j++)sparks.attr.setXYZ(i*12+j,0,-30,0);});
          sparks.attr.needsUpdate=true;sparks.m.material.size=px*.27;
        }
      }
    };
  }

  function animate(scene, h) {
    const meadow=butterflyGarden(scene,h);
    const {T, kit, box, point} = h;
    const BO3D = window.BO3D, people = BO3D.models2 && BO3D.models2.israelite;
    // 마을 사람 모형이 없으면(파일을 못 읽은 경우) 사람 없이 집·천·빨래만 움직인다.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const {shade,tile}=h.footShade;
    const footShadow = (w, d) => { const m = new T.Mesh(tile, shade); m.rotation.x = -Math.PI / 2; m.scale.set(w, d, 1); scene.add(m); return m; };
    function person(seed) {
      const m = people(seed);
      m.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
      scene.add(m.group); m.shadow = footShadow(.8, .5);
      return m;
    }
    // 청록 천 (GPT A·C): 집 (6,4)의 동쪽 문 옆에 한 장. 아랫단만 ±2° / 3.2초로 흔들린다. 멈춘 그림에서도 같은 집을 알아본다.
    const clothB = new kit.Builder();
    for(let i=0;i<10;i++){
      const z=(i-4.5)*.076, back=.04+.017*Math.cos(i*1.25);
      box(clothB, i%4<2?'#187d77':'#256969',back,-.62,z,.032,1.23,.078);
      for (const y of [-.08,-1.16]) box(clothB,'#ecbb57',back+.019,y,z,.01,.041,.078);
      box(clothB,'#86d1b6',back+.02,-1.06,z,.009,.014,.078);
      box(clothB,'#d3994e',back,-1.245,z,.018,.094,.024);
    }
    for(const side of [-1,1]){
      box(clothB,'#f1df95',.063,-.61,.315*side,.018,1.055,.019);
      for (const direction of [-1,1])
        box(clothB,'#ebd481',.071,-.61+side*.124,direction*.106,.013,.328,.028,-.704*side*direction);
    }
    const cloth = clothB.mesh(new T.MeshLambertMaterial({vertexColors: true}), null, true);
    cloth.position.set(X(6) + .90, 2.12, Z(4)); scene.add(cloth);

    // Lazy stream of sunlit motes, one small dynamic buffer; serve a still version for reduced motion.
    const wind=(()=>{
      if(reduced)return ()=>{};
      const rnd=kit.rng(92), count=64, anchors=[];
      const pos=new T.BufferAttribute(new Float32Array(count*3),3);
      pos.setUsage(T.DynamicDrawUsage);
      const geo=new T.BufferGeometry(); geo.setAttribute('position',pos);
      const soft=document.createElement('canvas');soft.width=soft.height=16;
      const g=soft.getContext('2d'),shine=g.createRadialGradient(8,8,0,8,8,8);
      shine.addColorStop(0,'#fffde3');shine.addColorStop(.42,'rgba(255,230,149,.63)');shine.addColorStop(1,'rgba(255,226,99,0)');
      g.fillStyle=shine;g.fillRect(0,0,16,16);
      const flecks=new T.Points(geo,new T.PointsMaterial({map:new T.CanvasTexture(soft),size:3.7,
        sizeAttenuation:false,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending}));
      flecks.frustumCulled=false;scene.add(flecks);
      for(let i=0;i<count;i++) anchors.push({x:-10+rnd()*18,z:-7+rnd()*13,y:rnd()*2.55,phase:rnd()*tau});
      return t=>{
        for(let i=0;i<count;i++) {
          const p=anchors[i],a=t*.38+p.phase;
          pos.setXYZ(i,p.x+.66*Math.cos(a)+.2*Math.sin(2*a),p.y+.27*Math.sin(2*a),p.z+.28*Math.cos(a*1.7));
        }
        pos.needsUpdate=true;flecks.material.opacity=.59+.21*Math.sin(t*1.18);
      };
    })();
    const peg = new kit.Builder(); h.rod(peg, '#6b4b33', point(0, 0, -.5), point(0, 0, .5), .035);
    const pegMesh = peg.mesh(new T.MeshLambertMaterial({vertexColors: true}), null, true);
    pegMesh.position.set(X(6) + .93, 2.14, Z(4)); scene.add(pegMesh);
    // 빨랫줄의 천 세 장
    const washing = [['#f2dcad', .7], ['#c35542', .58], ['#4a8885', .66]].map(([col, len], i) => {
      const wb = new kit.Builder(); box(wb, col, 0, -len / 2, 0, .5, len, .025);
      for(const f of [.05,.10])box(wb,i===0?'#cb613e':'#ffe1a0',0,-len+f,.017,.5,.022,.01);
      const m = wb.mesh(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}), null, true);
      const t = (i + 1) / 4;
      m.position.set(posts[0][0] + (posts[1][0] - posts[0][0]) * t, 1.79, posts[0][1]); scene.add(m);
      return m;
    });
    // 입구의 가족: 엄마와 아이 둘. 손짓만 한다 (GPT A '가족과 어린이, 손짓만').
    const folk = !people ? [] : family.map(f => {
      const m = person(f.seed); m.group.position.set(f.x, 0, f.z); m.group.rotation.y = f.turn;
      m.shadow.position.set(f.x, .016, f.z); m.update(.016, 0); return {m, f};
    });
    // 짐을 진 일꾼 셋: 같은 길을 시차를 두고 오간다. 갈 때만 둥근 짐을 지고, 벽돌 자리에서 내려놓고 돌아간다.
    // 갈 때와 올 때는 같은 길의 서로 다른 쪽(각자 진행 방향의 오른쪽)을 걷는다. 꺾인 곳은 두 쪽 모두 미리 비켜 이어 둔다.
    function offsetPath(side) {
      const pts = route.map(([x, z]) => ({x, z})), out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], p = pts[i];
        const n1 = i > 0 ? norm(p.x - a.x, p.z - a.z) : null, n2 = i < pts.length - 1 ? norm(c.x - p.x, c.z - p.z) : null;
        const r1 = n1 && {x: -n1.z, z: n1.x}, r2 = n2 && {x: -n2.z, z: n2.x};
        let ox, oz;
        if (r1 && r2) { const k = 1 / (1 + r1.x * r2.x + r1.z * r2.z); ox = (r1.x + r2.x) * k; oz = (r1.z + r2.z) * k; }
        else { const r = r1 || r2; ox = r.x; oz = r.z; }
        out.push({x: p.x + ox * side, z: p.z + oz * side});
      }
      const lengths = [0];
      for (let i = 1; i < out.length; i++) lengths.push(lengths[i - 1] + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z));
      return {pts: out, lengths, total: lengths[lengths.length - 1]};
    }
    function norm(x, z) { const l = Math.hypot(x, z) || 1; return {x: x / l, z: z / l}; }
    const goPath = offsetPath(.42), backPath = offsetPath(-.42);
    function walk(line, s) {
      s = Math.max(0, Math.min(line.total, s));
      let i = 1; while (i < line.lengths.length - 1 && line.lengths[i] < s) i++;
      const a = line.pts[i - 1], c = line.pts[i], seg = line.lengths[i] - line.lengths[i - 1], t = (s - line.lengths[i - 1]) / seg;
      return {x: a.x + (c.x - a.x) * t, z: a.z + (c.z - a.z) * t, dx: (c.x - a.x) / seg, dz: (c.z - a.z) / seg};
    }
    const total = goPath.total, totalBack = backPath.total;
    // s는 늘 '가는 방향' 기준 거리다. 돌아갈 때는 반대쪽 길을 끝에서부터 걷는다.
    const along = (s, side) => side > 0 ? walk(goPath, s) : walk(backPath, s * totalBack / total);
    const laden = 1.12, empty = 1.36, rest = [1.1, .8];
    const cycle = total / laden + rest[0] + total / empty + rest[1];
    const crew = !people ? [] : [30, 50, 69].map((seed, i) => {
      const m = person(seed), load = bundleMesh(h, ['#c9b58a', '#b9a27a', '#bda57d'][i]);
      load.position.set(0, 1.08, -.26); m.group.add(load);
      return {m, load, clock: i * cycle / 3 + 2.2, s: 0, last: null};
    });
    // 남서쪽 골목을 오가는 이웃 한 사람 (머리에 짐)
    const lane = [[X(1) + .2, Z(6) + .2], [X(2), Z(6) + .7], [X(3) + .3, Z(7) - .1], [X(4) - .2, Z(7) + .1]].map(([x, z]) => ({x, z}));
    const neighbour = people ? {m: person(1), s: 0, dir: 1, wait: 0} : null;
    const laneLen = lane.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - lane[i].x, p.z - lane[i].z), 0);
    function lanePoint(s) {
      let left = Math.max(0, Math.min(laneLen, s));
      for (let i = 1; i < lane.length; i++) {
        const a = lane[i - 1], c = lane[i], d = Math.hypot(c.x - a.x, c.z - a.z);
        if (left <= d) return {x: a.x + (c.x - a.x) * left / d, z: a.z + (c.z - a.z) * left / d, dx: (c.x - a.x) / d, dz: (c.z - a.z) / d};
        left -= d;
      }
      const a = lane[lane.length - 2], c = lane[lane.length - 1], d = Math.hypot(c.x - a.x, c.z - a.z);
      return {x: c.x, z: c.z, dx: (c.x - a.x) / d, dz: (c.z - a.z) / d};
    }
    // 멀리 선 감독: 손을 비우고 뒤에서 지켜본다. 무기·위협 동작 없음 (GPT A). 움직이지 않는다.
    const watcher = new kit.Builder();
    const robe = new T.CylinderGeometry(.17, .27, 1.05, 8);
    h.add(watcher, robe, '#efe6d2', 0, .62, 0, 1, 1, .85); robe.dispose();
    box(watcher, '#c8b27f', 0, .98, 0, .42, .06, .3);
    h.orb(watcher, '#a8714e', 0, 1.3, 0, .15, .19, .145);
    h.orb(watcher, '#2f3d44', 0, 1.42, -.02, .17, .1, .16);
    box(watcher, '#2f3d44', 0, 1.2, -.1, .3, .3, .06);
    for (const side of [-1, 1]) h.rod(watcher, '#a8714e', point(side * .2, 1.12, 0), point(side * .24, .7, .04), .05);
    const overseer = watcher.mesh(new T.MeshLambertMaterial({vertexColors: true}), null, true);
    overseer.position.set(X(9) + 1.55, 0, Z(1) - .3); overseer.rotation.y = -2.35; scene.add(overseer);
    const overseerShadow = footShadow(.8, .5); overseerShadow.position.set(overseer.position.x, .016, overseer.position.z);
    let prev = 0;
    function turnTo(group, dx, dz, dt) {
      const head = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(head - group.rotation.y), Math.cos(head - group.rotation.y));
      group.rotation.y += diff * (1 - Math.exp(-dt * 8));
    }
    // 앞에 탐험대가 서 있으면 멈춰서 비켜 준다 (부딪치거나 뚫고 지나가지 않는다).
    const blockedBy = (x, z, dx, dz) => {
      const ax = x + dx * .55, az = z + dz * .55;
      return Math.hypot(leader.x - ax, leader.z - az) < .78;
    };
    function updateCrew(w, dt) {
      const g = w.m.group;
      let pos;
      // 일꾼의 시계: 0~갈 때 → 쉼 → 올 때 → 쉼
      const legLaden = total / laden, legEmpty = total / empty;
      const phaseOf = clock => {
        const c = ((clock % cycle) + cycle) % cycle;
        if (c < legLaden) return {leg: 'go', s: c * laden};
        if (c < legLaden + rest[0]) return {leg: 'drop', s: total, t: c - legLaden};
        if (c < legLaden + rest[0] + legEmpty) return {leg: 'back', s: total - (c - legLaden - rest[0]) * empty};
        return {leg: 'pick', s: 0, t: c - legLaden - rest[0] - legEmpty};
      };
      let ph = phaseOf(w.clock + dt);
      const goSide = .42;
      const here = ph.leg === 'go' ? along(ph.s, goSide) : ph.leg === 'back' ? along(ph.s, -goSide) : along(ph.s, ph.leg === 'drop' ? goSide : -goSide);
      const moving = ph.leg === 'go' || ph.leg === 'back';
      const dirX = ph.leg === 'back' ? -here.dx : here.dx, dirZ = ph.leg === 'back' ? -here.dz : here.dz;
      if (moving && blockedBy(g.position.x, g.position.z, dirX, dirZ)) {
        // 기다린다. 시계를 멈춘다.
        w.m.update(dt, 0);
        return;
      }
      w.clock += dt;
      ph = phaseOf(w.clock);
      pos = ph.leg === 'go' ? along(ph.s, goSide) : ph.leg === 'back' ? along(ph.s, -goSide) : along(ph.s, ph.leg === 'drop' ? goSide : -goSide);
      const mx = pos.x - g.position.x, mz = pos.z - g.position.z, moved = Math.hypot(mx, mz);
      g.position.set(pos.x, 0, pos.z);
      if (moving && moved > 1e-4) turnTo(g, mx, mz, dt);
      else if (ph.leg === 'drop') turnTo(g, 1, -.6, dt);
      w.load.visible = ph.leg === 'go' || (ph.leg === 'drop' && ph.t < .45) || (ph.leg === 'pick' && ph.t > .45);
      w.m.update(dt, moving && dt > 0 ? Math.min(2, moved / dt) : 0);
      w.m.shadow.position.set(pos.x, .016, pos.z);
    }
    function updateNeighbour(dt) {
      const n = neighbour;
      if (!n) return;
      const g = n.m.group;
      if (n.wait > 0) { n.wait -= dt; n.m.update(dt, 0); return; }
      const p = lanePoint(n.s), dirX = p.dx * n.dir, dirZ = p.dz * n.dir;
      if (blockedBy(g.position.x, g.position.z, dirX, dirZ)) { n.m.update(dt, 0); return; }
      n.s += n.dir * .9 * dt;
      if (n.s >= laneLen || n.s <= 0) { n.s = Math.max(0, Math.min(laneLen, n.s)); n.dir *= -1; n.wait = 1.6; }
      const q = lanePoint(n.s), moved = Math.hypot(q.x - g.position.x, q.z - g.position.z);
      g.position.set(q.x, 0, q.z); turnTo(g, dirX, dirZ, dt);
      n.m.update(dt, dt > 0 ? Math.min(1.5, moved / dt) : 0);
      n.m.shadow.position.set(q.x, .016, q.z);
    }
    // 처음 그림에서 일꾼들이 이미 길 위에 있게 한 번 놓는다.
    for (const w of crew) { const save = w.clock; w.clock = save - .001; updateCrew(w, .001); }
    if (neighbour) { neighbour.s = laneLen * .35; updateNeighbour(0); }
    return {
      setSize(width,span) { meadow.setSize(width,span); },
      update(t) {
        meadow.update(t);
        const dt = Math.max(0, Math.min(.1, t - prev)); prev = t;
        // 동작 줄이기: 사람은 제자리에서 숨만 쉬고 천은 멈춘다. 짐은 정지 그림으로도 읽힌다.
        const live = reduced ? 0 : dt;
        cloth.rotation.z = reduced ? 0 : (2 * Math.PI / 180) * (.5 + .5 * Math.sin(t * tau / 3.2));
        wind(t);
        washing.forEach((m, i) => { m.rotation.x = reduced ? 0 : (3.5 * Math.PI / 180) * Math.sin(t * tau / (2.6 + i * .4) + i); });
        for (const {m, f} of folk) {
          m.update(dt, 0);
          if (f.wave && !reduced) {
            // 아이가 몸을 돌려 탐험대 쪽으로 손짓하듯 흔든다. 일어난 사건을 바꾸지 않는 인사만.
            m.group.rotation.y = f.turn + .22 * Math.sin(t * 2.4);
            m.group.rotation.z = .022 * Math.sin(t * 2.4);
          }
        }
        for (const w of crew) updateCrew(w, live);
        updateNeighbour(live);
      }
    };
  }

  // Children follow the same gold on the earth, the compass rim and the tiny navigation marks.
  // One material atlas is shared by all goals, so the emblem does not need extra draw calls.
  function compass(T) {
    const stamp=document.createElement('canvas');stamp.width=stamp.height=256;
    const g=stamp.getContext('2d');
    g.translate(128,128);
    const band=(r,w,ink)=>{
      g.beginPath();g.arc(0,0,r,0,tau);g.strokeStyle=ink;g.lineWidth=w;g.stroke();
    };
    g.shadowColor='#65312480';g.shadowBlur=8;g.shadowOffsetY=4;
    band(93,25,'#17514b');
    g.shadowColor='transparent';band(93,17,'#d98b2d');band(94,12,'#ffd454');
    band(98,4,'#ffef96');band(86,3,'#fff6c5');
    for(let i=0;i<8;i++){
      const main=i%2===0;
      if(main){
        g.beginPath();g.moveTo(0,-124);g.lineTo(14,-94);g.lineTo(0,-76);g.lineTo(-14,-94);g.closePath();
        g.fillStyle='#fff0ad';g.fill();g.lineWidth=4;g.strokeStyle='#13443f';g.stroke();
        g.beginPath();g.moveTo(0,-117);g.lineTo(0,-83);g.lineTo(9,-94);g.closePath();
        g.fillStyle='#f1a72c';g.fill();
      }else{
        g.beginPath();g.arc(0,-93,5,0,tau);g.fillStyle='#fff9c3';g.fill();
      }
      g.rotate(tau/8);
    }
    const map=new T.CanvasTexture(stamp);map.encoding=T.sRGBEncoding;
    const sheen=document.createElement('canvas');sheen.width=4;sheen.height=64;
    const y=sheen.getContext('2d'),color=y.createLinearGradient(0,0,0,64);
    color.addColorStop(0,'rgba(255,255,255,0)');
    color.addColorStop(.78,'rgba(255,255,255,.54)');
    color.addColorStop(1,'white');y.fillStyle=color;y.fillRect(0,0,4,64);
    return {map, beam:new T.CanvasTexture(sheen)};
  }

  // 마을 이야기(village-mission.js)가 매 프레임 탐험대 위치를 알려 준다. 일꾼이 비켜 갈 때 쓴다.
  function follow(x, z) { leader.x = x; leader.z = z; }

  const camera = {
    offset: [8.2, 8.2, 8.2], span: [8.55, 7.2], follow: 5.5, lead: .75,
    limits: {minX: X(0) - .2, maxX: X(9) + .4, minZ: Z(0) + .2, maxZ: Z(7)}
  };
  const motion = {speed: 2.7, accel: .2, decel: .14};
  // 낮게 비치는 서쪽 햇빛과 그늘의 연보라색 반사광. 지면에만 정적 그림자를 미리 그린다.
  const light = {
    background: '#e8bc89', fog: ['#FFDBA9', .012],
    sky: [0xfff6f0, 0xceb3af, .72], sun: [0xffc68c, .98, [-8.5, 11.5, 3.75]],
    bakedFloor: true
  };
  window.VillageScenery = {
    build, terrain, animate, compass, garden, places, goalSpots, start, allows, yardGuide, region, shadows, landmarks, occluders,
    bounds, camera, motion, light, terrainSize: [54,48], guard: false, follow, cell: {X, Z, rows, size: CELL}, route
  };
})();
