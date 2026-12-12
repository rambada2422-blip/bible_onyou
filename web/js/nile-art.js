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

  // 갈림길에서 일행이 남긴 흔적. 배가 움직이는 동안에만 노와 물결이 움직인다.
  function observations(ctx, board) {
    const {marker:m, boat:p, pulse, trail, preview, gates} = board;
    if (trail?.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#dcc389'; ctx.lineWidth = .055; ctx.setLineDash([.015,.14]);
      ctx.beginPath(); ctx.moveTo(trail[0].x+.5, trail[0].y+.5);
      for(const v of trail.slice(1)) ctx.lineTo(v.x+.5,v.y+.5);
      ctx.stroke();ctx.restore();
    }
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
    skiff(ctx, boat, direction, board.stroke);
    if (tide && tide.shield) anchorMark(ctx, boat);
    ctx.restore();
  };
})();
