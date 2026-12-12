/* 나일강 미니어처. 정적인 강과 갈대밭은 보관하고 배의 움직임만 다시 그린다. */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  let scenery;

  function noise(x, y, salt) {
    const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function oval(ctx, x, y, rx, ry, fill, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(ctx, points, color, width) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function shape(ctx, points, color) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function water(ctx, rows) {
    const w = rows[0].length, h = rows.length;
    const wash = ctx.createLinearGradient(0, h, w, 0);
    wash.addColorStop(0, '#075c63');
    wash.addColorStop(0.48, '#15767a');
    wash.addColorStop(1, '#4d9f93');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    // Broken current marks keep the spaces countable without a heavy checkerboard.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(176,241,205,.045)';
          ctx.fillRect(x, y, 1, 1);
        }
        if (rows[y][x] === '#') continue;
        const k = noise(x, y, 2);
        const px = x + 0.16 + k * 0.45;
        const py = y + 0.28 + noise(x, y, 3) * 0.42;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.bezierCurveTo(px + 0.07, py + 0.023, px + 0.14, py - 0.055, px + 0.23, py - 0.05);
        ctx.strokeStyle = 'rgba(179,245,217,.32)';
        ctx.lineWidth = 0.016;
        ctx.stroke();
        if (k > 0.56) line(ctx, [px + 0.08, py + 0.055, px + 0.17, py + 0.039], 'rgba(182,245,223,.24)', 0.012);
        if (x && y) oval(ctx, x, y, 0.024, 0.019, 'rgba(185,238,210,.32)');
      }
    }
  }

  function shore(ctx, rows, x, y) {
    const sand = (col, row) => rows[row] && rows[row][col] === '#';
    const l = sand(x - 1, y) ? 0 : 0.045;
    const r = sand(x + 1, y) ? 1 : 0.955;
    const t = sand(x, y - 1) ? 0 : 0.048;
    const b = sand(x, y + 1) ? 1 : 0.92;
    const tl = l && t ? 0.22 : 0, tr = r < 1 && t ? 0.24 : 0;
    const bl = l && b < 1 ? 0.21 : 0, br = r < 1 && b < 1 ? 0.21 : 0;
    ctx.beginPath();
    ctx.moveTo(l + tl, t);
    ctx.lineTo(r - tr, t);
    ctx.quadraticCurveTo(r, t, r, t + tr);
    ctx.lineTo(r, b - br);
    ctx.quadraticCurveTo(r, b, r - br, b);
    ctx.lineTo(l + bl, b);
    ctx.quadraticCurveTo(l, b, l, b - bl);
    ctx.lineTo(l, t + tl);
    ctx.quadraticCurveTo(l, t, l + tl, t);
    ctx.closePath();
  }

  function reeds(ctx, x, y, scale, variation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    oval(ctx, 0.055, 0.014, 0.21, 0.060, 'rgba(65,75,38,.25)', -0.18);
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.29;
      const length = 0.25 + noise(i, variation, 2) * 0.22;
      const dx = Math.sin(a) * length, dy = -Math.cos(a) * length;
      const base = (i - 3) * 0.017;
      shape(ctx, [base - 0.025, 0.015, base + dx * 0.25 - 0.019, dy * 0.52,
        base + dx, dy, base + dx * 0.50 + 0.024, dy * 0.46, base + 0.018, 0.02],
      ['#365641', '#54764a', '#678648', '#3c6948', '#799052', '#527b4d', '#406047'][i]);
      if (i === 1 || i === 4) {
        line(ctx, [base, -0.008, base + dx, dy], '#a5a367', 0.013);
        oval(ctx, base + dx * 0.94, dy * 0.95, 0.029, 0.066, '#805d39', a);
        oval(ctx, base + dx * 0.94 - 0.008, dy * 0.97, 0.008, 0.037, '#bb9252', a);
      }
    }
    ctx.restore();
  }

  function shoals(ctx, rows) {
    const sand = [];
    rows.forEach((row, y) => Array.from(row).forEach((c, x) => {
      if (c === '#') sand.push([x, y]);
    }));
    // A shared shoreline pass keeps adjoining sand tiles one island.
    for (const [dy, color, stroke] of [[0.08, '#86c6ac', 0.09], [0.055, '#347969', 0.036], [0.025, '#b49259', 0]]) {
      for (const [x, y] of sand) {
        ctx.save();
        ctx.translate(x, y + dy);
        shore(ctx, rows, x, y);
        ctx.fillStyle = color;
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = color;
          ctx.lineWidth = stroke;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    for (const [x, y] of sand) {
      ctx.save();
      ctx.translate(x, y);
      shore(ctx, rows, x, y);
      const sandWash = ctx.createLinearGradient(0, 0, 0.24, 1);
      sandWash.addColorStop(0, '#e3cb8a');
      sandWash.addColorStop(1, '#ccad6e');
      ctx.fillStyle = sandWash;
      ctx.fill();
      ctx.restore();
    }
    for (const [x, y] of sand) {
      const v = noise(x, y, 6);
      ctx.save();
      ctx.translate(x, y);
      for (let j = 0; j < 7; j++) {
        const sx = 0.18 + noise(x, y, j + 10) * 0.64;
        const sy = 0.18 + noise(y, x, j + 21) * 0.61;
        oval(ctx, sx, sy, j % 2 ? 0.019 : 0.030, 0.012, j % 2 ? '#b49c64' : '#ead599', -0.22);
      }
      reeds(ctx, 0.30 + v * 0.19, 0.62, 0.94 + v * 0.13, v);
      if (v > 0.38) reeds(ctx, 0.71, 0.68, 0.63, v + 7);
      else {
        oval(ctx, 0.74, 0.69, 0.105, 0.053, '#b49663');
        oval(ctx, 0.726, 0.66, 0.103, 0.068, '#c4b081', -0.22);
        oval(ctx, 0.699, 0.632, 0.064, 0.019, '#e5d4a3', -0.22);
      }
      ctx.restore();
    }
  }

  function dock(ctx, point) {
    ctx.save();
    ctx.translate(point.x + 0.50, point.y + 0.50);
    const glow = ctx.createRadialGradient(0.15, -0.17, 0.015, 0.15, -0.17, 0.55);
    glow.addColorStop(0, 'rgba(255,210,91,.64)');
    glow.addColorStop(1, 'rgba(246,201,78,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-0.5, -0.5, 1, 1);
    oval(ctx, 0.01, 0.24, 0.39, 0.075, '#216567');
    // A broad jetty of individual boards and tied pilings.
    shape(ctx, [-0.33, 0.15, 0.30, 0.11, 0.36, 0.23, -0.30, 0.28], '#584329');
    for (let i = 0; i < 5; i++) {
      const px = -0.32 + i * 0.127;
      shape(ctx, [px, -0.062, px + 0.117, -0.075, px + 0.166, 0.169, px + 0.049, 0.182], i % 2 ? '#d0a362' : '#e4b978');
      line(ctx, [px + 0.035, -0.04, px + 0.074, 0.13], '#ab824f', 0.014);
    }
    for (const x of [-0.32, 0.31]) {
      line(ctx, [x, 0.24, x, -0.06], '#69492e', 0.072);
      oval(ctx, x, -0.057, 0.044, 0.025, '#f5cf84');
      line(ctx, [x - 0.028, 0.008, x + 0.031, 0.002], '#ecba72', 0.024);
    }
    line(ctx, [0.19, 0.05, 0.19, -0.42], '#483f2e', 0.054);
    line(ctx, [0.18, 0.045, 0.18, -0.42], '#f1c16d', 0.018);
    shape(ctx, [0.18, -0.405, -0.05, -0.406, -0.21, -0.33, -0.09, -0.28, -0.14, -0.218, 0.18, -0.25], '#f9b941');
    shape(ctx, [0.18, -0.36, -0.11, -0.314, -0.055, -0.29, 0.18, -0.313], '#fff1ad');
    oval(ctx, 0.19, -0.43, 0.039, 0.035, '#ffe9a4');
    ctx.restore();
  }

  function drawReedMarker(ctx, point, found) {
    ctx.save();
    ctx.translate(point.x + .5, point.y + .76);
    oval(ctx, 0, 0, .35, .10, '#155b58');
    ctx.beginPath();
    ctx.ellipse(0, -.01, .36, .11, 0, 0, TAU);
    ctx.lineWidth = .025;
    ctx.strokeStyle = found ? '#abe2cf' : '#ffe7a2';
    ctx.stroke();
    reeds(ctx, 0, -.035, 1.22, 3);
    // 길게 휘는 두 이삭은 작은 지도에서도 모래톱의 풀과 구별된다.
    for (const side of [-1, 1]) {
      const tip = side < 0 ? -.15 : .10;
      const top = side < 0 ? -.52 : -.64;
      line(ctx, [side * .055, -.04, tip, top], '#eed18a', .027);
      for (let i = 0; i < 4; i++) {
        const y = top + i * .035, x = tip - side * .014 * i;
        line(ctx, [x, y + .055, x + side * .10, y], found ? '#bed1a3' : '#ffdc8d', .029);
        line(ctx, [x, y + .035, x - side * .049, y - .025], '#e5bd71', .021);
      }
    }
    ctx.restore();
  }

  // 두 지도를 오갈 때와 같은 모양을 쓴다. 작은 칸에서도 갈대와 배를 색 이외에 실루엣으로 구분한다.
  function postage(ctx,marks){
    for(const p of marks){
      const reed=p.bit===1, pair=marks.length===2&&marks[0].x===marks[1].x&&marks[0].y===marks[1].y;
      ctx.save();ctx.translate(p.x+.5+(pair?(reed?-.21:.21):0),p.y+.29);
      const scale=pair ? .64 : .78;ctx.scale(scale,scale);
      ctx.rotate(reed?-.12:.12);
      ctx.fillStyle='#ffe5a9';ctx.fillRect(-.31,-.28,.62,.56);
      ctx.fillStyle=reed?'#2e5142':'#183c5d';ctx.fillRect(-.27,-.24,.54,.48);
      if(reed){
        for(const i of [-1,0,1]){
          line(ctx,[0,.15,i*.13,-.09+Math.abs(i)*.06],'#dfe688',.028);
          oval(ctx,i*.15,-.135+Math.abs(i)*.06,.035,.071,'#ffce6b',i*.55);
        }
      }else{
        shape(ctx,[-.015,-.2,-.015,.045,-.185,.045],'#fff7c2');
        shape(ctx,[.025,-.15,.025,.045,.16,.045],'#f4b560');
        shape(ctx,[-.2,.08,.19,.08,.11,.17,-.12,.17],'#ffcd7a');
      }
      ctx.restore();
    }
  }

  // 샛길의 첫 그림은 배를 대는 자리다. 노를 저을수록 잎과 수심, 반영, 불빛이 달라진다.
  function branchGuide(ctx,branch){
    const {kind,cells,step}=branch;
    const count=cells.length,done=step===count;
    const here=cells[Math.min(step,count-1)];
    function shine(color,size){
      const glow=ctx.createRadialGradient(0,0,0,0,0,size);
      glow.addColorStop(0,color);glow.addColorStop(1,'#ffb54800');
      ctx.fillStyle=glow;ctx.fillRect(-size,-size,size*2,size*2);
    }
    for(const [i,p] of cells.entries()){
      ctx.save();ctx.translate(p.x+.5,p.y+.5);
      if(kind===1){
        oval(ctx,0,0,.44,.37,['#99e0c58a','#57bab9ae','#185870b0'][i]);
        for(let k=0;k<3-i;k++)oval(ctx,-.15+k*.13,.18-k*.04,.055,.04,'#fff1bc');
      }else if(kind===2){
        line(ctx,[-.27,.13,.05,.10,.30,.14],'#94f1dc',.026);
        line(ctx,[-.13,.20,.17,.18],'#c1fcf2',.022);
      }else if(kind===3&&i<count-1){
        if(i<=step)shine('#ffbc65ee',.68);
        oval(ctx,0,0,.075,.09,i<=step?'#fff3a2':'#d3eabc');
      }
      if(i<count-1){
        const q=cells[i+1], current=step===i+1||(!step&&!i);
        ctx.rotate(Math.atan2(q.y-p.y,q.x-p.x));
        const ink=i<step-1?'#f5df8e':current?'#dcfffc':'#8be0db';
        line(ctx,[.25,0,.78,0],'#113f53',.11);
        line(ctx,[.25,0,.78,0],ink,.046);
        line(ctx,[.52,-.115,.65,0,.52,.115],'#14394b',.118);
        line(ctx,[.52,-.115,.65,0,.52,.115],ink,.055);
      }
      ctx.restore();
    }
    ctx.save();ctx.translate(here.x+.5,here.y+.5);
    const gold='#ffe3a3';
    oval(ctx,0,.052,.373,.378,'#0d3d4dd4');
    oval(ctx,0,0,.355,.355,done?gold:'#8de8e8');
    oval(ctx,0,0,.31,.31,'#123f50');
    if(kind===0){
      ctx.rotate(step<2?-.78:-2.35);
      ctx.fillStyle='#c9df65';ctx.beginPath();ctx.moveTo(-.245,.04);
      ctx.quadraticCurveTo(-.11,-.23,.26,-.055);
      ctx.quadraticCurveTo(.08,.19,-.245,.04);ctx.fill();
      line(ctx,[-.25,.047,.15,-.025],'#678844',.03);
      line(ctx,[-.19,.14,-.03,.18,.11,.13],'#b0f4ed',.025);
    }else if(kind===1){
      const depth=.19-.13*Math.min(2,step);
      ctx.save();ctx.rotate(.22);
      line(ctx,[0,-.24,0,depth],'#ffe1a2',.074);
      for(let k=-.15;k<depth;k+=.1)line(ctx,[-.032,k,.032,k],'#a16642',.032);
      ctx.restore();
      line(ctx,[-.22,depth,-.12,depth-.035,0,depth,.14,depth-.035,.22,depth],'#78e5d0',.05);
    }else if(kind===2){
      oval(ctx,0,-.095,.085,.085,gold);
      line(ctx,[-.17,.042,.16,.042],'#baf2e0',.026);
      line(ctx,[-.065,.10,.065,.10],gold,.037);
      for(const sign of [-1,1]){
        line(ctx,[.208*sign,-.06,.208*sign,-.155,.115*sign,-.155],'#d9ffed',.037);
        line(ctx,[.208*sign,.085,.208*sign,.166,.115*sign,.166],'#d9ffed',.037);
      }
    }else{
      shine('#ffca52ff',.43);
      shape(ctx,[-.19,-.12,.19,-.12,.1,.14,-.115,.14],'#af542f');
      line(ctx,[-.20,-.12,.19,-.12],gold,.047);
      oval(ctx,0,-.062,.069,.136,'#ffffbd',.17);
      line(ctx,[-.08,.20,.072,.20],gold,.031);
    }
    if(done)line(ctx,[.115,.255,.22,.35,.405,.13],'#fff3b7',.075);
    ctx.restore();
  }

  // 배가 실제로 저은 칸으로 그림을 정한다. 막대를 되감으면 같은 방식으로 잎, 눈금, 사진, 불빛도 되감긴다.
  function study(canvas,kind,step){
    const c=canvas.getContext('2d');
    c.setTransform(canvas.width/256,0,0,canvas.height/64,0,0);
    c.lineCap=c.lineJoin='round';
    const night=kind===3, horizon=kind<2?0:33;
    const wash=c.createLinearGradient(0,0,0,64);
    wash.addColorStop(0,night?'#2b355b':'#72beba');
    wash.addColorStop(.5,night?'#936477':'#ffdda0');
    wash.addColorStop(.52,night?'#31446b':'#5faaa3');
    wash.addColorStop(1,night?'#112d4b':'#0c5963');
    c.fillStyle=kind===0?'#207b77':wash;c.fillRect(0,0,256,64);
    if(kind===0){
      // 모래턱과 잎의 이동을 위에서 본다.
      for(const [y,color] of [[70,'#bfe4bc'],[73,'#bd874d'],[76,'#ebc585']])oval(c,68,y,95,47,color);
      for(const [x,y,k] of [[8,53,82],[42,55,46],[119,55,34]])reeds(c,x,y,k,x);
      if(step){
        const [x,y,a]=[[205,42,-1.3],[185,19,-2.7],[102,14,-3]][step-1];
        c.save();c.translate(x,y);c.rotate(a);
        for(const sign of [-1,1]){
          c.beginPath();c.moveTo(-43,sign*11);c.quadraticCurveTo(-31,sign*8,-22,sign*2);
          c.strokeStyle='#8edac2';c.lineWidth=1.7;c.stroke();
        }
        oval(c,-1,2,19,8,'#163f40');
        c.fillStyle='#c8d958';c.beginPath();c.moveTo(-19,0);
        c.quadraticCurveTo(-1,-17,19,0);c.quadraticCurveTo(-2,16,-19,0);c.fill();
        line(c,[-24,0,14,0],'#486b45',1.3);
        for(const k of [-11,-4,3])for(const s of [-1,1])line(c,[k,0,k+5,s*4],'#739244',1);
        c.restore();
      }
    }else if(kind===1){
      // 물 위로 보이는 눈금은 같은 길이의 막대를 바닥에 댄 만큼 달라진다.
      c.fillStyle='#ffe1ae';c.fillRect(0,0,256,31);
      shape(c,[0,42,45,42,120,49,195,59,256,59,256,64,0,64],'#ddb678');
      for(let i=0;i<36;i++){
        const x=noise(1,i,33)*256;
        oval(c,x,44+Math.min(x*.08,16)+noise(i,12,8)*6,3,1,'#aa815b');
      }
      reeds(c,11,39,80,23);
      if(step){
        const x=step*76-19,y=[39,49,59][step-1];
        c.fillStyle='#805032';c.fillRect(x-5,y-42,10,42);
        for(let j=0;j<4;j++)line(c,[x-3,y-40+10*j,x+3,y-40+10*j],'#fff2bb',4);
        c.fillStyle='#48c4cc7e';c.fillRect(x-5,31,10,y-31);
        line(c,[x-16,31,x-7,30,x,32,x+10,31,x+14,32],'#fffce0',1.5);
      }
    }else{
      oval(c,168,18,10,10,night?'#ffdfad':'#fff7b5');
      if(night)oval(c,164,14,9,9,'#544366');
      shape(c,[0,33,0,25,26,23,61,28,90,19,120,24,144,31,193,24,220,26,256,20,256,33],night?'#413052':'#c88c5b');
      for(const x of [3,22,87,119,138,207,234,254]){
        c.save();c.translate(x,33);c.scale(1,-.85);c.globalAlpha=.48;
        reeds(c,0,0,40+x%30,x);c.restore();
        reeds(c,x,33,40+x%30,x);
      }
      if(kind===2){
        for(let i=0;i<3;i++){
          if(i>=step){c.fillStyle='#123540cb';c.fillRect(86*i,0,86,64);}
          if(i)line(c,[86*i,0,86*i,64],step===3?'#fff0':'#fff4ba',1.4);
        }
      }else{
        for(const [j,x] of [62,194].entries()){
          line(c,[x,16,x,36],'#352739',4);
          shape(c,[x-8,13,x+8,13,x+4,20,x-4,20],'#bf7f55');
          if(step>=(j===1?1:2)){
            const glow=c.createRadialGradient(x,11,1,x,11,29);
            glow.addColorStop(0,'#fff9b8');glow.addColorStop(.28,'#ffa02a94');glow.addColorStop(1,'#fe9a2900');
            c.fillStyle=glow;c.fillRect(x-29,-18,58,58);
            oval(c,x,9,3,6,'#fff5ab',.14);
            for(let k=0;k<step*2;k++)oval(c,x+Math.sin(k)*3,36+3.5*k,8-.7*k,.95,'#ffca70');
          }
        }
        if(step===4)line(c,[62,38,71,39,118,56,160,53,194,38],'#ffe8b57d',1.4);
      }
    }
    for(let i=0;i<48;i++){
      const x=noise(i,12,24)*258,y=horizon+noise(i,8,22)*(64-horizon);
      if(kind===0&&x<157&&y>23||kind===1&&(y<31||y>42+x*.06))continue;
      line(c,[x,y,x+2+noise(i,1,9)*10,y-.7],night?'#bfd6fa47':'#cff6ec66',.9);
    }
  }

  function earlierRoute(ctx,points) {
    ctx.save();
    ctx.strokeStyle='#f1c388';ctx.lineWidth=.046;ctx.setLineDash([.08,.13]);
    ctx.beginPath();
    for(const p of points)ctx.lineTo(p.x+.39,p.y+.42);
    ctx.stroke();ctx.restore();
  }

  // 갈림길에서 일행이 남긴 흔적. 배가 움직이는 동안에만 노와 물결이 움직인다.
  function observations(ctx, board) {
    const {marker:m, boat:p, pulse, trail, preview, gates} = board;
    if(board.previous?.length>1)earlierRoute(ctx,board.previous);
    if (trail?.length > 1) {
      ctx.save();
      ctx.strokeStyle = board.previous?'#b1fff3':'#dcc389'; ctx.lineWidth = board.previous ? .08 : .055; ctx.setLineDash([.015,.14]);
      ctx.beginPath(); ctx.moveTo(trail[0].x+.5, trail[0].y+.5);
      for(const v of trail.slice(1)) ctx.lineTo(v.x+.5,v.y+.5);
      ctx.stroke();ctx.restore();
    }
    if(board.branch)branchGuide(ctx,board.branch);
    if(board.postmarks)postage(ctx,board.postmarks);
    if(m){
      ctx.save();
      ctx.translate(m.x+.5,m.y+.5);
      // 네 지역에서는 방향이 휜 갈대, 얕은 모래톱, 사진기, 뱃사공과 등불을 찾는다.
      if(m.type===1){
        for(let i=0;i<5;i++) {
          const h=.17+noise(i,1,2)*.23;
          ctx.beginPath();ctx.moveTo(-.11+i*.07,.1);
          ctx.quadraticCurveTo(-.12+i*.07,-.17,-.24+i*.07,-h);
          ctx.lineWidth=.025;ctx.strokeStyle='#f9dc87';ctx.stroke();
          oval(ctx,-.24+i*.07,-h,.035,.074,'#b36933',-.67);
        }
      }else if(m.type===2){
        for(let i=0;i<4;i++){
          const y=i*.07-.1;
          line(ctx,[-.34,y,.01,y-.04,.33,y+.01],'#a8eee0',.035);
          oval(ctx,.23-i*.14,.21-i*.06,.042,.028,'#fae6a8');
        }
      }else if(m.type===3){
        ctx.fillStyle='#142d39';ctx.fillRect(-.28,-.17,.56,.34);
        ctx.lineWidth=.04;ctx.strokeStyle='#f6d899';ctx.strokeRect(-.28,-.17,.56,.34);
        ctx.fillStyle='#f6d899';ctx.fillRect(-.17,-.25,.2,.08);
        oval(ctx,0,0,.135,.135,'#f6d899');oval(ctx,0,0,.10,.10,'#27687d');
        oval(ctx,-.03,-.04,.035,.035,'#baecf5');
      }else if(m.type===4){
        const glow=ctx.createRadialGradient(.17,-.09,0,.17,-.09,.8);
        glow.addColorStop(0,'#ffe080');glow.addColorStop(1,'#f4a43b00');
        ctx.fillStyle=glow;ctx.fillRect(-.63,-.89,1.6,1.6);
        oval(ctx,-.08,.21,.19,.065,'#142e31aa');
        shape(ctx,[-.22,.2,-.16,-.06,.01,-.06,.085,.2],'#edc785');
        line(ctx,[-.15,0,-.28,m.scanned?-.23:.1],'#b27648',.065);
        oval(ctx,-.08,-.16,.10,.13,'#9b593d');
        oval(ctx,-.075,-.235,.125,.07,'#f6e8c5');
        line(ctx,[0,0,.16,-.06],'#b27648',.055);
        shape(ctx,[.08,-.15,.26,-.15,.23,.03,.11,.03],'#73441f');
        oval(ctx,.17,-.08,.051,.08,'#fff7be');
      }
      ctx.beginPath();ctx.arc(0,0,.415,.3,Math.PI*2-.3);
      ctx.lineWidth=.04;ctx.strokeStyle=m.scanned?'#bbffd8':'#ffdc8d';ctx.stroke();
      if(m.scanned)line(ctx,[.23,.28,.32,.38,.49,.15],'#fff6cc',.075);
      ctx.restore();
    }
    if (preview && gates) {
      gates.forEach(g=>{
        const open=g.type==='A'?!p.gateOpen:p.gateOpen;
        const x=g.x+.5,y=g.y+.5;
        ctx.save();ctx.translate(x,y);
        oval(ctx,0,0,.38,.38,'#122631df');
        const ink=open?'#beffcc':'#ffcb8d';
        if(open)line(ctx,[-.19,0,-.05,.14,.19,-.14],ink,.085);
        else line(ctx,[-.18,0,.18,0],ink,.085);
        ctx.restore();
      });
    }
    if(pulse){
      const {x,y,t}=pulse;
      ctx.save();
      ctx.translate(x+.5,y+.5);ctx.globalAlpha=Math.max(.2,1-t);
      ctx.strokeStyle=pulse.blocked?'#ffcb88':'#c9f6f2';ctx.lineWidth=.045;
      for(let i=0;i<2;i++){
        const r=.12+.28*t+i*.12;
        ctx.beginPath();ctx.ellipse(0,0,r,.67*r,0,i*Math.PI+t*2,(i+.8)*Math.PI+t*2);ctx.stroke();
      }
      ctx.restore();
    }
  }

  function skiff(ctx, point, direction, stroke=0) {
    const angle = {right:0, down:Math.PI / 2, left:Math.PI, up:-Math.PI / 2}[direction] || 0;
    ctx.save();
    ctx.translate(point.x + 0.5, point.y + 0.54);
    oval(ctx, 0.040, 0.065, 0.40, 0.145, 'rgba(0,52,58,.48)', angle);
    ctx.save();
    ctx.rotate(angle);
    for (let i = 0; i < 2; i++) {
      line(ctx, [-0.28, 0.07 + i * 0.05, -0.43, 0.11 + i * 0.06], '#a2d5c1', 0.017);
      line(ctx, [-0.31, -0.08 - i * 0.04, -0.46, -0.10 - i * 0.06], '#82bbad', 0.015);
    }
    ctx.beginPath();
    ctx.moveTo(-0.425, -0.018);
    ctx.bezierCurveTo(-0.28, -0.23, 0.22, -0.23, 0.455, -0.035);
    ctx.bezierCurveTo(0.26, 0.223, -0.24, 0.213, -0.425, -0.018);
    ctx.fillStyle = '#5d432f';
    ctx.fill();
    ctx.strokeStyle = '#f1d39a';
    ctx.lineWidth = 0.033;
    ctx.stroke();
    oval(ctx, 0.005, -0.007, 0.305, 0.123, '#cb965b');
    for (const x of [-0.20, 0.03, 0.23]) line(ctx, [x, -0.109, x, 0.089], '#765037', 0.039);
    ctx.save();ctx.rotate(Math.sin(stroke*Math.PI)*.75);
    line(ctx, [0.10, -0.12, -0.17, 0.22], '#684b36', 0.037);
    oval(ctx, -0.18, 0.24, 0.039, 0.077, '#efc481', 0.64);
    ctx.restore();
    ctx.restore();
    // The mast stays upright in the miniature view as the hull turns below it.
    line(ctx, [0.01, 0.06, 0.023, -0.438], '#4b4332', 0.045);
    const sail = ctx.createLinearGradient(-0.25, -0.21, 0.2, -0.06);
    sail.addColorStop(0, '#ac4939');
    sail.addColorStop(0.56, '#e76e47');
    sail.addColorStop(1, '#ffe0a0');
    ctx.beginPath();
    ctx.moveTo(0.023, -0.414);
    ctx.bezierCurveTo(-0.026, -0.35, -0.198, -0.125, -0.322, -0.044);
    ctx.quadraticCurveTo(-0.091, 0.008, 0.215, -0.073);
    ctx.quadraticCurveTo(0.089, -0.294, 0.023, -0.414);
    ctx.fillStyle = sail;
    ctx.fill();
    ctx.strokeStyle = '#744633';
    ctx.lineWidth = 0.018;
    ctx.stroke();
    line(ctx, [0.018, -0.377, -0.062, -0.054], '#ffcf94', 0.017);
    line(ctx, [-0.32, -0.043, 0.207, -0.071], '#f2ce92', 0.024);
    ctx.restore();
  }

  function controlBuoy(ctx) {
    // The wheel and its spokes keep the control recognizable without a colour cue.
    oval(ctx, 0.04, 0.23, 0.32, 0.09, '#12535c');
    oval(ctx, 0, 0.17, 0.30, 0.116, '#174e64');
    oval(ctx, 0, 0.115, 0.30, 0.11, '#71c9df');
    oval(ctx, 0, 0.105, 0.22, 0.067, '#2d91b1');
    shape(ctx, [-0.12, 0.13, -0.06, -0.23, 0.06, -0.23, 0.14, 0.13], '#245465');
    line(ctx, [-0.08, 0.12, -0.035, -0.19], '#9ee4dc', 0.023);
    ctx.translate(0, -0.135);
    for (let spoke = 0; spoke < 6; spoke++) {
      const a = spoke * TAU / 6;
      const x = Math.cos(a), y = Math.sin(a);
      line(ctx, [0, 0, x * 0.26, y * 0.225], '#643e30', 0.055);
      line(ctx, [0, -0.009, x * 0.26, y * 0.225 - 0.009], '#e8a16b', 0.030);
      oval(ctx, x * 0.27, y * 0.235, 0.034, 0.029, '#ffd8a2');
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.206, 0.177, 0, 0, TAU);
    ctx.lineWidth = 0.058;
    ctx.strokeStyle = '#784533';
    ctx.stroke();
    ctx.lineWidth = 0.033;
    ctx.strokeStyle = '#ffc28b';
    ctx.stroke();
    oval(ctx, 0, 0, 0.054, 0.047, '#f9dbac');
  }

  function sluice(ctx, closed, second) {
    ctx.rotate(-0.10);
    const wood = second ? '#88583d' : '#826341';
    const facing = second ? '#ca8a59' : '#ceac70';
    const marker = second ? '#58baf2' : '#f8c84f';
    const markerShadow = second ? '#215575' : '#886325';
    if (closed) {
      shape(ctx, [-0.38, -0.21, 0.38, -0.21, 0.38, 0.185, -0.38, 0.185], '#573e30');
      for (let i = 0; i < 6; i++) {
        const x = -0.36 + i * 0.12;
        shape(ctx, [x, -0.20, x + 0.106, -0.21, x + 0.105, 0.16, x, 0.15], facing);
      }
      line(ctx, [-0.34, 0.13, 0.34, -0.155], wood, 0.066);
      line(ctx, [-0.34, -0.17, 0.34, 0.115], wood, 0.066);
      line(ctx, [-0.33, -0.185, 0.33, 0.098], '#e2bb7c', 0.017);
      line(ctx, [-0.29, -0.20, 0.29, -0.20], marker, 0.047);
      line(ctx, [-0.31, 0.235, -0.17, 0.244, 0.05, 0.219], '#aad4b9', 0.023);
    } else {
      // Short parallel ripples emphasize a fully navigable gap between the posts.
      for (const x of [-0.083, 0.09]) {
        ctx.beginPath();
        ctx.moveTo(x, -0.30);
        ctx.bezierCurveTo(x + 0.086, -0.11, x - 0.075, 0.08, x + 0.025, 0.30);
        ctx.strokeStyle = '#8bcbbd';
        ctx.lineWidth = 0.021;
        ctx.stroke();
      }
    }
    for (const x of [-0.36, 0.36]) {
      oval(ctx, x + 0.015, 0.175, 0.109, 0.04, '#246365');
      shape(ctx, [x - 0.063, -0.24, x + 0.065, -0.24, x + 0.065, 0.15, x - 0.056, 0.17], wood);
      line(ctx, [x - 0.048, -0.17, x - 0.048, 0.12], facing, 0.020);
      line(ctx, [x - 0.064, -0.052, x + 0.068, -0.059], '#f1c48a', 0.031);
      oval(ctx, x, -0.235, 0.071, 0.039, '#e9c58d');
      oval(ctx, x, -0.235, 0.034, 0.018, '#9a774e');
      // Gold diamond and blue roundel stay on the posts when the boards are raised.
      if (second) {
        oval(ctx, x, -0.25, 0.088, 0.085, markerShadow);
        oval(ctx, x, -0.266, 0.072, 0.068, marker);
        oval(ctx, x - 0.014, -0.282, 0.027, 0.019, '#c1eeff');
      } else {
        shape(ctx, [x, -0.37, x + 0.103, -0.257, x, -0.144, x - 0.103, -0.257], markerShadow);
        shape(ctx, [x, -0.365, x + 0.084, -0.267, x, -0.171, x - 0.084, -0.267], marker);
        line(ctx, [x - 0.046, -0.264, x - 0.002, -0.321], '#fff1aa', 0.018);
      }
    }
  }

  function rapidSprite(scale, state) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = scale;
    const g = tile.getContext('2d');
    g.scale(scale, scale);
    g.lineCap = g.lineJoin = 'round';
    if (state === 'open') {
      // An open lane has a clear centre and interrupted rails along its sides.
      for (const x of [0.13, 0.86]) {
        for (const y of [0.17, 0.55]) {
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x - 0.085, y + 0.13, x - 0.025, y + 0.28);
          g.strokeStyle = '#9fd6d2';
          g.lineWidth = 0.039;
          g.stroke();
        }
      }
    } else if (state === 'warning') {
      // Foam creeps in from the edges before the next surge, leaving the route readable.
      for (const x of [0.28, 0.72]) {
        for (const [dx, y, r] of [[0, 0.28, 0.046], [-0.044, 0.46, 0.032], [0.025, 0.65, 0.055], [0.006, 0.77, 0.027]]) {
          oval(g, x + dx, y, r, r * 0.77, '#fff1c2');
        }
      }
    } else {
      // Three breaking waves fill the entire channel, with a dark face beneath each white lip.
      for (const y of [0.36, 0.59, 0.82]) {
        g.beginPath();
        g.moveTo(0.055, y);
        g.bezierCurveTo(0.20, y + 0.015, 0.24, y - 0.20, 0.38, y - 0.24);
        g.quadraticCurveTo(0.48, y - 0.27, 0.53, y - 0.175);
        g.quadraticCurveTo(0.44, y - 0.20, 0.435, y - 0.125);
        g.bezierCurveTo(0.49, y - 0.035, 0.60, y - 0.04, 0.69, y - 0.14);
        g.quadraticCurveTo(0.76, y - 0.22, 0.86, y - 0.195);
        g.bezierCurveTo(0.77, y - 0.10, 0.82, y - 0.078, 0.95, y - 0.086);
        g.lineTo(0.91, y + 0.052);
        g.quadraticCurveTo(0.45, y + 0.115, 0.055, y + 0.05);
        g.closePath();
        g.fillStyle = y === 0.59 ? '#367a8b' : '#28576c';
        g.fill();
        g.strokeStyle = '#e9fcf4';
        g.lineWidth = 0.036;
        g.stroke();
      }
      oval(g, 0.30, 0.10, 0.034, 0.029, '#f9f7cd');
      oval(g, 0.58, 0.16, 0.027, 0.033, '#e0faf5');
    }
    return tile;
  }

  function prepareRapids(rows, scale) {
    const cells = [];
    rows.forEach((row, y) => Array.from(row).forEach((tile, x) => {
      if (tile === '~' || tile === '=') cells.push({x, y, high:tile === '~' ? 0 : 1});
    }));
    return {cells, open:rapidSprite(scale, 'open'), crest:rapidSprite(scale, 'crest'), warning:rapidSprite(scale, 'warning')};
  }

  function drawRapids(ctx, rapids, tide) {
    const warning = Math.max(0, Math.min(1, (tide.progress - 0.60) / 0.40));
    for (const {x, y, high} of rapids.cells) {
      if (high === tide.phase) {
        ctx.drawImage(rapids.crest, x, y, 1, 1);
      } else {
        ctx.drawImage(rapids.open, x, y, 1, 1);
        if (warning > 0) {
          ctx.save();
          ctx.globalAlpha *= warning;
          ctx.drawImage(rapids.warning, x, y, 1, 1);
          ctx.restore();
        }
      }
    }
  }

  function anchorMark(ctx, boat) {
    ctx.save();
    ctx.translate(boat.x + 0.5, boat.y + 0.50);
    ctx.beginPath();
    ctx.ellipse(0, 0.045, 0.46, 0.34, 0, 0, TAU);
    ctx.lineWidth = 0.031;
    ctx.strokeStyle = '#efd692';
    ctx.stroke();
    ctx.translate(0.30, 0.26);
    oval(ctx, 0, 0, 0.148, 0.148, '#f7dda0');
    oval(ctx, 0, 0, 0.121, 0.121, '#22556b');
    line(ctx, [0, -0.057, 0, 0.058], '#fbf0c9', 0.026);
    oval(ctx, 0, -0.062, 0.023, 0.023, '#fbf0c9');
    line(ctx, [-0.059,-0.005, -0.043,0.037, 0,0.065, 0.043,0.037, 0.059,-0.005], '#fbf0c9', 0.024);
    ctx.restore();
  }

  function backdrop(ctx, rows, landing, gateOpen, twilight) {
    water(ctx, rows);
    if (twilight) {
      const width = rows[0].length, height = rows.length;
      const dusk = ctx.createLinearGradient(0, 0, width, height);
      dusk.addColorStop(0, 'rgba(86,71,122,.48)');
      dusk.addColorStop(0.48, 'rgba(39,57,102,.48)');
      dusk.addColorStop(1, 'rgba(12,42,74,.55)');
      ctx.fillStyle = dusk;
      ctx.fillRect(0, 0, width, height);
    }
    shoals(ctx, rows);
    rows.forEach((row, y) => Array.from(row).forEach((tile, x) => {
      if (tile !== 'T' && tile !== 'A' && tile !== 'B') return;
      ctx.save();
      ctx.translate(x + 0.5, y + 0.52);
      if (tile === 'T') controlBuoy(ctx);
      else sluice(ctx, tile === 'A' ? !gateOpen : gateOpen, tile === 'B');
      ctx.restore();
    }));
    dock(ctx, landing);
  }

  window.BO = window.BO || {};
  window.BO.drawNileStudy = study;
  window.BO.drawNileBoard = function (ctx, board) {
    const {rows, boat, reed, dock:landing, found, direction, gateOpen = false, tide} = board;
    const width = rows[0].length, height = rows.length;
    const scale = Math.max(1, Math.round(Math.hypot(ctx.getTransform().a, ctx.getTransform().b)));
    const key = [rows.join('/'), landing.x, landing.y, scale, gateOpen, Boolean(tide)].join(':');
    if (!scenery || key !== scenery.key) {
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const layer = canvas.getContext('2d');
      layer.scale(scale, scale);
      layer.lineCap = layer.lineJoin = 'round';
      backdrop(layer, rows, landing, gateOpen, Boolean(tide));
      scenery = {key, canvas, rapids:tide ? prepareRapids(rows, scale) : null};
    }
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.drawImage(scenery.canvas, 0, 0, width, height);
    if (tide) drawRapids(ctx, scenery.rapids, tide);
    drawReedMarker(ctx, reed, found);
    observations(ctx,board);
    if(board.pace&&(board.pace.x!==boat.x||board.pace.y!==boat.y)){
      ctx.save();ctx.globalAlpha=.56;skiff(ctx,board.pace,board.pace.direction);ctx.restore();
    }
    skiff(ctx, boat, direction, board.stroke);
    if (tide && tide.shield) anchorMark(ctx, boat);
    ctx.restore();
  };
})();
