// 원근을 공유하는 타일, 소품, 인물. 화면의 같은 변환을 터치 좌표에도 쓴다.
function makeRoadArt(canvas, redraw, companionId) {
  let steps = null;
  if (companionId) {
    const sprite = new Image();
    sprite.onload = () => {steps = sprite; redraw();};
    sprite.src = window.RoadFriendSteps?.[companionId] || 'assets/char/nile-1213/' + companionId + '-walk.webp';
  }
  const ctx = canvas.getContext('2d');
  const climates = {
    amber: ['#41333e', '#ab6847', '#e2ad73', '#b68e62', '#c7a875', '#986549', '#704e42'],
    blue: ['#223a47', '#517578', '#b9be9c', '#b5a47d', '#c6b688', '#806f57', '#625747'],
    heat: ['#645f65', '#b48762', '#f4c67e', '#d9b47b', '#ebc990', '#ae895c', '#88684d'],
    dusk: ['#282c40', '#67576a', '#cf926e', '#b7a386', '#c9b193', '#897259', '#635b55']
  };
  const vistas = {
    kiln: 'yard',
    reeds: 'nile',
    frogs: 'frogBank',
    sea: 'walls',
    desert: 'desert',
    ridge: 'sinai',
    years: 'tents'
  };
  let landscape = null,
    backgroundFor = '';
  let layout,
    motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const noise = (x, y, n = 0) => {
    const f = Math.sin(x * 127.1 + y * 311.7 + n * 73.17) * 43758.5453;
    return f - Math.floor(f);
  };
  function poly(points, fill, stroke) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
  }
  function line(points, color, thickness = 1) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  function oval(x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function box(x, y, w, d, h, colors) {
    const base = [
      [x, y],
      [x + w, y + w * 0.5],
      [x + w - d, y + (w + d) * 0.5],
      [x - d, y + d * 0.5]
    ];
    const top = base.map(([a, b]) => [a, b - h]);
    poly([top[1], top[2], base[2], base[1]], colors[2]);
    poly([top[2], top[3], base[3], base[2]], colors[1]);
    poly(top, colors[0]);
  }
  const sunBrick = ['#cc895d', '#ad6a47', '#824a38'],
    timber = ['#a8794a', '#805635', '#5f412e'];
  function shadow(x, y, rx = 14) {
    oval(x - 3, y + 2, rx, rx * 0.35, 'rgba(64,45,37,.25)');
  }
  const grit = [];
  function ground(x, y, tile, palette, time, map) {
    const water = tile === '~',
      shore = tile === '=',
      sandy = ['heat', 'dusk'].includes(map.light);
    ctx.save();
    const seed = noise(x, y);
    const surface = water
      ? seed > 0.5
        ? '#477f81'
        : '#427879'
      : shore
        ? '#d2b58f'
        : palette[seed > 0.7 ? 4 : 3];
    poly(
      [
        [0, -12],
        [24, 0],
        [0, 12],
        [-24, 0]
      ],
      surface
    );
    if (x === map.rows[0].length - 1)
      poly(
        [
          [24, 0],
          [0, 12],
          [0, 22],
          [24, 10]
        ],
        water ? '#37676c' : palette[6]
      );
    if (y === map.rows.length - 1)
      poly(
        [
          [-24, 0],
          [0, 12],
          [0, 22],
          [-24, 10]
        ],
        water ? '#568789' : palette[5]
      );
    if (map.id==='kiln' && !water) {
      if (tile!=='#' && tile!=='P') line([[-23,0],[0,11.5],[23,0]],'#fff4cf38',.6);
      // 같은 칸의 모래알을 색별로 묶어 한 번만 그린다.
      const index = x + y*16;
      if (!grit[index]) {
        const piles=[[],[]];
        for (let i=0;i<9;i++) {
          const a=noise(x,y,i+1)*.86+.07, b=noise(x,y,i+12)*.86+.07;
          const px=(a-b)*24, py=(a+b-1)*12, r=noise(x,y,i+30)*1.2+.35;
          const dust=piles[i%3?1:0];
          dust.push(px-r,py-.5,2*r);
        }
        grit[index]=piles;
      }
      for (let i=0;i<2;i++) {
        ctx.fillStyle=i ? '#f0d4a55c' : '#9b825e66';
        const pile=grit[index][i];
        for (let n=0;n<pile.length;n+=3) ctx.fillRect(pile[n],pile[n+1],pile[n+2],1);
      }
      ctx.restore();
      return;
    }
    for (let i = 0; i < (water ? 3 : 9); i++) {
      const a = noise(x, y, i + 1) * 0.86 + 0.07,
        b = noise(x, y, i + 12) * 0.86 + 0.07;
      const px = (a - b) * 24,
        py = (a + b - 1) * 12;
      if (water)
        line(
          [
            [px, py],
            [px + 4 + 2 * Math.sin(time * 1.8 + seed * 15 + i), py - 0.5]
          ],
          i === 0 ? '#9eb7a7' : '#629696',
          0.8
        );
      else if (seed > 0.7 && i < 2 && sandy)
        line(
          [
            [px - 3, py + 1],
            [px, py],
            [px + 4, py + 0.2]
          ],
          '#c5a57d',
          0.65
        );
      else oval(px, py, noise(x, y, i + 30) * 1.2 + 0.35, 0.55, i % 3 === 0 ? '#9b825e66' : '#f0d4a55c');
    }
    ctx.restore();
  }
  function rock(seed, sunSide) {
    shadow(sunSide ? -sunSide * 4 : 0, 0);
    const h = 10 + seed * 9;
    poly(
      [
        [-17, 2],
        [-12, -h + 3],
        [0, -h - 3],
        [11, -h],
        [17, -2],
        [4, 5]
      ],
      '#938575'
    );
    poly(
      [
        [-17, 2],
        [-12, -h + 3],
        [-2, -h + 2],
        [3, 4]
      ],
      sunSide === 1 ? '#8b8072' : '#c6b092'
    );
    poly(
      [
        [-2, -h + 2],
        [0, -h - 3],
        [11, -h],
        [5, -h + 5]
      ],
      '#c4b295'
    );
    poly(
      [
        [5, -h + 5],
        [11, -h],
        [17, -2],
        [4, 5]
      ],
      sunSide === 1 ? '#bba485' : '#65625a'
    );
    if (sunSide === -1) {
      line(
        [
          [-16, 1],
          [-12, -h + 3],
          [-1, -h - 2]
        ],
        '#ffe6a8',
        1.7
      );
    } else if (sunSide === 1) {
      line(
        [
          [1, -h - 2],
          [11, -h],
          [16, -2]
        ],
        '#ffe6a8',
        1.7
      );
    }
    line(
      [
        [-10, -h + 5],
        [-6, -h + 3],
        [-3, -h + 6]
      ],
      '#887c6c',
      0.7
    );
  }
  function palm(seed, time) {
    const h = 32 + seed * 12,
      bend = 4 + seed * 5;
    shadow(-4, 2, 19);
    poly(
      [
        [-3, 1],
        [0, -h * 0.48],
        [bend - 2, -h],
        [bend + 2, -h],
        [4, -h * 0.45],
        [3, 2]
      ],
      '#815c3e'
    );
    for (let j = 1; j < 8; j++)
      line(
        [
          [(j * bend) / 9 - 1, (-h * j) / 9],
          [(j * bend) / 9 + 2, (-h * j) / 9 - 1]
        ],
        '#b39763',
        1.1
      );
    const sway = Math.sin(time * 1.2 + seed * 10) * 1.2;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 + 0.2,
        dx = Math.cos(a) * 22,
        dy = Math.sin(a) * 10;
      const color = ['#4a6244', '#73825a', '#3c6151', '#96a16b'][i % 4];
      const points = [];
      for (let k = 0; k <= 10; k++) {
        const f = k / 10;
        points.push([bend + dx * f + sway * f, -h + dy * f + f * f * 13 - Math.sin(f * Math.PI) * 9]);
      }
      line(points, color, 1.4);
      for (let k = 1; k <= 8; k++) {
        const [px, py] = points[k];
        const len = 5 * (1 - k / 12);
        poly(
          [
            [px, py],
            [px + dx * 0.09 - 2, py + len + 2],
            [px + dx * 0.13, py + 1]
          ],
          color
        );
      }
    }
  }
  function building(seed, cloth = false) {
    shadow(-4, 2, 22);
    const h = 16 + Math.floor(seed * 9);
    box(0, -10, 20, 21, h, ['#d9b387', '#b78b67', '#997253']);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        if ((i + j) % 3 === 0) continue;
        const x = -17 + i * 4,
          y = -h + 4 + j * 5 + (x + 19) * 0.5;
        line(
          [
            [x, y],
            [x + 3, y + 1.5]
          ],
          '#987351',
          0.7
        );
      }
    box(0, -10 - h, 21, 22, 2, ['#e0bd8c', '#c99e77', '#a6805b']);
    poly(
      [
        [5, 6],
        [5, -3],
        [10, -5.5],
        [10, 3.5]
      ],
      '#634b3c'
    );
    // 최종판 P5: 고센 마을 3D와 같은 집 (6,4)의 문에 청록 천을 건다. 두 장면에서 이 집을 알아보는 표시다.
    if (cloth) {
      line([[4.2, -3.5], [10.8, -6.8]], '#6f4d38', 1.3);
      poly([[4.7, -3.3], [10.3, -6.1], [10.3, 1.1], [7.5, 1.9], [4.7, 3.9]], '#245b58');
      line([[6.4, -4.1], [6.4, 3.0]], '#3c8a80', 0.8);
      line([[8.6, -5.2], [8.6, 1.6]], '#1b4643', 0.8);
    }
    line(
      [
        [-14, -h + 5],
        [-4, -h + 10]
      ],
      '#ebca96',
      1.2
    );
    for (let z = 0; z < 3; z++)
      box(z * 5.5, -10 + z * 2.75 - h - 2, 3.5, 2, 2.5, ['#dfbb85', '#bb9269', '#956b52']);
    if (seed > 0.4) {
      line(
        [
          [-15, -h + 3],
          [-16, 1]
        ],
        '#805839',
        1.1
      );
      line(
        [
          [-10, -h + 5],
          [-11, 4]
        ],
        '#805839',
        1.1
      );
      for (let j = 0; j < 5; j++)
        line(
          [
            [-15 - j * 0.15, -h + 5 + j * 3],
            [-10 - j * 0.15, -h + 7 + j * 3]
          ],
          '#debb86',
          0.8
        );
    } else {
      poly(
        [
          [3, -h + 4],
          [13, -h - 1],
          [16, -h + 3],
          [6, -h + 9]
        ],
        '#658a82'
      );
      line(
        [
          [5, -h + 8],
          [16, -h + 3]
        ],
        '#b1ac7e',
        1.1
      );
    }
  }
  // 고센의 등잔과 직물. 문이 있는 면은 비워 두어 마을의 청록 천을 찾을 수 있게 한다.
  function roofLamp(seed, time, night) {
    const h = 16 + Math.floor(seed * 9);
    const x = -6, y = -h - 3, flutter = Math.sin(seed * 19 + time * 3);
    const weave = seed > .6 ? '#8d4939' : '#246562';
    poly([[-3,-h-8],[6,-h-3.5],[-3,-h+1],[-12,-h-3.5]], weave);
    for (const i of [0,2,7,9]) line([[-3+i,-h-8+i/2],[-12+i,-h-3.5+i/2]],'#efd392',.65);
    if (seed < .29) {
      oval(-4, y-1, 3.4, 4.3, '#aa6545');
      oval(-4, y-4.8, 2.6, 1.5, '#f1ba85');
      oval(-4, y-4.8, 1.8, 1, '#644131');
      line([[-6,y-1],[-4,y],[-2,y-1]],'#f3d29c',.9);
      return;
    }
    const halo = ctx.createRadialGradient(x,y-4,0,x,y-4,(night?19:12)+flutter);
    halo.addColorStop(0,'#fff7ad'); halo.addColorStop(.22,'#ffc75ba1'); halo.addColorStop(1,'#ff9d2700');
    ctx.fillStyle=halo;
    ctx.fillRect(x-22,y-27,44,44);
    oval(x,y,4,1.8,'#743d27');
    oval(x,y-1,4.4,1.5,'#c57536');
    oval(x,y-2,3,1,'#ffe182');
    poly([[x-1.8,y-3],[x+flutter,y-9],[x+2,y-4],[x,y-2]],'#fff8c8');
  }
  function nightSky(w,h,time,light) {
    const glaze = ctx.createLinearGradient(0,0,0,h);
    glaze.addColorStop(0,light==='blue' ? '#14354ae8' : light==='amber' ? '#562957c9' : '#201b4de8');
    glaze.addColorStop(.54,light==='amber' ? '#f57b4733' : '#34667854');
    glaze.addColorStop(1,'#101e34ce');
    ctx.fillStyle=glaze;
    ctx.fillRect(0,0,w,h);
    for (let i=0;i<40;i++) {
      const x=noise(i,37)*w, y=noise(i,39)*h*.38;
      const r=.7+.4*Math.sin(i+time*1.8);
      oval(x,y,r,r,'#fff1b6');
      if(i%5===0) {
        line([[x-2*r,y],[x+2*r,y]],'#fff7db',.8);
        line([[x,y-3*r],[x,y+3*r]],'#ffebb9',.8);
      }
    }
  }
  function deliveryLights(x,y,k,elapsed,count) {
    const t = Math.min(1, Math.max(0, elapsed/980));
    for (let i=0;i<count;i++) {
      const angle=(i-(count-1)*.5)*.58;
      const u = Math.min(1,Math.max(0,(t-i*.1)/.7));
      const rise = (1-(1-u)**3)*Math.min(74,k*1.85);
      const a=x+Math.sin(angle)*rise*.74,b=y-k*.5-Math.cos(angle)*rise;
      ctx.save();
      ctx.translate(a,b);
      ctx.scale(u,u);
      const haze=ctx.createRadialGradient(0,0,0,0,0,21);
      haze.addColorStop(0,'#fff3a5');haze.addColorStop(.4,'#ffb33a97');haze.addColorStop(1,'#ffb33a00');
      ctx.fillStyle=haze;ctx.fillRect(-21,-21,42,42);
      poly([[-6,-5],[0,-10],[6,-5],[5,7],[-5,7]],'#713b24','#ffe08f');
      poly([[-4,-4],[4,-4],[3,5],[-3,5]],'#ffb337');
      oval(0,1,2.3,3.5,'#fff8bc');
      line([[-6,8],[6,8]],'#fff3bb',1.8);
      ctx.restore();
    }
    if (t===1) return;
    for (let i=0;i<25;i++) {
      const angle = noise(i,31)*Math.PI*2;
      const radius = t*(32+noise(i,34)*50);
      const a=x+Math.cos(angle)*radius,b=y+Math.sin(angle)*radius*.76-45*t;
      oval(a,b,2.8*(1-t),2*(1-t),i%2 ? '#ffe482' : '#92fff1');
    }
  }
  function tent() {
    shadow(0, 0, 20);
    for (const x of [-15, 14])
      line(
        [
          [x, -12],
          [x, 4]
        ],
        '#805d3c',
        1.5
      );
    poly(
      [
        [-20, -10],
        [-3, -26],
        [14, -19],
        [20, -3]
      ],
      '#9d634b'
    );
    poly(
      [
        [-20, -10],
        [-3, -26],
        [7, -7],
        [-4, -1]
      ],
      '#c59466'
    );
    for (let x = -13; x <= 1; x += 5)
      line(
        [
          [x, -13 + (x + 13) * -0.4],
          [x + 4, -6 + (x + 13) * 0.24]
        ],
        '#e4bb84',
        1.2
      );
    line(
      [
        [-19, -10],
        [-24, 3]
      ],
      '#765f48',
      0.8
    );
    line(
      [
        [20, -3],
        [24, 6]
      ],
      '#765f48',
      0.8
    );
  }
  function reeds(seed, time) {
    for (let i = 0; i < 12; i++) {
      let x = (noise(i, seed, 2) - 0.5) * 25,
        y = (noise(i, seed, 3) - 0.5) * 7;
      const h = 10 + noise(i, seed, 4) * 14,
        s = Math.sin(time + i) * 1.2;
      line(
        [
          [x, y],
          [x - 2, y - h * 0.55],
          [x + s + 2, y - h]
        ],
        i % 2 ? '#69794e' : '#8b9762',
        1.3
      );
      if (i % 3 === 0)
        line(
          [
            [x + s + 2, y - h],
            [x + s + 2, y - h - 3]
          ],
          '#745b3c',
          2
        );
    }
  }
  function person(x, y, color, dir, time, moving, lead) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir < 0 ? -1 : 1, 1);
    const walk = moving ? Math.sin(time * 14) * 2.3 : 0;
    shadow(0, 0, 7);
    ctx.translate(0, moving ? -Math.abs(walk) * 0.35 : 0);
    line(
      [
        [-2, -5],
        [-3, walk],
        [0, walk + 0.4]
      ],
      '#352d2c',
      2
    );
    line(
      [
        [2, -5],
        [3, -walk],
        [5, -walk]
      ],
      '#44352e',
      2
    );
    poly(
      [
        [-3, -13],
        [1, -15],
        [4, -12],
        [5, -4],
        [-4, -4]
      ],
      color
    );
    poly(
      [
        [-3, -13],
        [-1, -13],
        [-2, -5],
        [-4, -4]
      ],
      'rgba(245,218,174,.44)'
    );
    line(
      [
        [2, -12],
        [4, -8],
        [5, -7 + walk * 0.3]
      ],
      '#b88b66',
      1.8
    );
    oval(0.5, -16, 3.1, 3.5, '#c89771');
    poly(
      [
        [-3, -16],
        [-3, -19],
        [1, -20],
        [4, -18],
        [4, -16],
        [1, -17]
      ],
      lead ? '#315e68' : '#514139'
    );
    if (lead) {
      line(
        [
          [-3, -13],
          [1, -12],
          [4, -13]
        ],
        '#e3aa5a',
        2
      );
      poly(
        [
          [-2, -12],
          [-5, -8],
          [-4, -14]
        ],
        '#d9a35a'
      );
    }
    ctx.restore();
  }
  // 수레 (GPT 최종 품질 검증 P2-2, 12-17): 갈색 바닥 위에서 빈 수레와 실은 수레가 한 장으로 구별되게
  // 바퀴에 어두운 테를 두르고, 실은 벽돌은 윗면을 한 단계 밝게 하고 네 장 사이를 띄운다.
  // glow(1→0): 실은 직후 0.18초 한 번만 두르는 금빛 고리 (동작 줄이기에서는 0).
  const loadBrick = ['#ecb07c', '#b8724b', '#87492f'];
  // 굴러온 거리와 바퀴 둘레의 비로 살과 못을 돌린다. 본체만 살짝 기울고 바퀴는 땅에 붙어 있다.
  function wheel(x, y, angle) {
    oval(x + 1.2,y-.4,4.3,5.2,'#72472e');
    oval(x,y,4.3,5.2,'#241c14');
    oval(x,y,3.2,4,'#534030');
    for (let spoke=0;spoke<3;spoke++) {
      const a=angle+spoke*Math.PI/3, dx=2.85*Math.cos(a), dy=3.7*Math.sin(a);
      line([[x-dx,y-dy],[x+dx,y+dy]],spoke===0?'#ffdc92':'#ca9967',.85);
    }
    oval(x+3.55*Math.cos(angle),y+4.52*Math.sin(angle),.69,.72,'#ffd784');
    oval(x,y,1.55,1.72,'#38251c');
    oval(x-.19,y-.18,1.04,1.2,'#efb969');
  }
  function cart(loaded, glow = 0, angle = 0, sway = 0, unload = 0) {
    shadow(0, 1, 16);
    if (glow > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, glow) * 0.85;
      ctx.strokeStyle = '#ffe7a3';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -2, 19, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    wheel(8,2,angle);
    ctx.save();
    ctx.translate(0, -.9*Math.abs(sway));
    ctx.rotate(.055*sway);
    box(0, -8, 13, 13, 5, timber);
    line([[-12,-3],[0,3],[12,-3]],'#4e3426',.85);
    line([[-12,-5.9],[0,.15],[12,-5.9]],'#edbe7e',1.15);
    for (const x of [-11,-3,3,11]) {
      const y=-Math.abs(x)*.5;
      line([[x,y+.25],[x,y+4.4]],'#533926',1.4);
      oval(x,y+1,.53,.6,'#f5c877');
    }
    line([[10,-1],[18,2.7]],'#533220',2.45);
    line([[10,-1.8],[18,1.9]],'#d3995d',.92);
    // 빈 수레과 짐 사이의 밝기 차이. 판재 결은 손가락으로 짚는 작은 화면에서도 보이도록 넓게 놓는다.
    box(0,-8,9.3,9.3,1.2,['#53392b','#69412a','#74472d']);
    for (const k of [-4,0,4]) line([[-4.5+k,-6.8-k*.5],[4.5+k,-2.3-k*.5]],'#906042',.72);
    if (loaded) {
      // 작업대에서 네 장이 내려앉고, 본편 말림터에 도착하면 빈 수레 옆 받침으로 옮겨진다.
      for (let j=0; j<4; j++) {
        const ix=j%2, iy=j>>1;
        const t=Math.min(1,Math.max(0,unload*1.6-j*.2)), lift=4*t*(1-t);
        const x=(ix-iy)*4.8+16*t;
        const y=-10+(ix+iy)*2.4-8*lift-.8*t-5*Math.pow(glow,2)*(1+j*.18);
        box(x,y,4.75,4.05,3.55,loadBrick);
        line([[x-3.8,y-1.5],[x,y-3.45],[x+4.5,y-1.25]],'#ffdb9c',.55);
      }
    }
    ctx.restore();
    wheel(-8,3,angle);
  }
  // 먼지와 굵은 모래는 밀었던 칸에 남긴다. 진행 시간이 끝나면 추가로 그리는 것이 없다.
  function wheelDust(dx,dy,elapsed,loaded) {
    const side=dx-dy, slope=(dx+dy)*.5;
    for (let i=0;i<8;i++) {
      const t=(elapsed-i*15)/310;
      if (t<=0 || t>=1) continue;
      const drift=(i%2 ? -1:1)*(3.5+5*t);
      const u=2.8*i-5*t;
      const x=side*u-slope*drift, y=slope*u+side*drift+2;
      ctx.globalAlpha=(1-t)**2*(loaded ? .56 : .38);
      const r=(2.25+t*5)*(i%3===1 ? .8 : 1);
      oval(x,y-5*t,r,r*.57,'#fcd99d');
      if (t<.58) oval(x,y-35*t*(.58-t),.74,.53,'#5a341c');
    }
    ctx.globalAlpha=1;
  }
  function deliverySeal(time) {
    const t=Math.min(1,Math.max(0,(time-420)/360));
    if (!t) return;
    ctx.save();
    ctx.translate(14,-17-6*t);
    ctx.scale(t,t);
    oval(0,0,6.6,6.6,'#ffdf99');
    oval(0,0,5.5,5.5,'#186052');
    line([[-3,0],[-1,2.1],[3,-2.1]],'#fff5c3',1.65);
    if (t<1) {
      ctx.globalAlpha=1-t;
      for(let i=0;i<9;i++) {
        const a=i*2*Math.PI/9, dist=9+t*10;
        oval(Math.cos(a)*dist,Math.sin(a)*dist,1.6,1.6,'#fff7b4');
      }
    }
    ctx.restore();
  }

  function basket() {
    shadow(0, 0, 8);
    oval(0, -2, 8, 4, '#a77448');
    oval(0, -4, 8, 3, '#e3c18d');
    oval(0, -5, 4.5, 1.7, '#e9d7ac');
    for (let i = -5; i < 7; i += 3)
      line(
        [
          [i, -2],
          [i + 1, 0]
        ],
        '#c79a62',
        0.7
      );
  }
  function drum() {
    oval(0, -2, 7, 5, '#ac744f');
    oval(0, -4, 7, 4, '#e8c28a');
  }
  function frog(x, y, jump, dir) {
    ctx.save();
    ctx.translate(x, y);
    oval(0, 0, 5 - jump, 1.4, '#273e3a77');
    ctx.scale(dir, 1);
    ctx.translate(0, -jump * 11);
    line(
      [
        [-1, -2],
        [-5, -3],
        [-5 - jump * 4, 1 + jump * 2]
      ],
      '#536a44',
      1.8
    );
    oval(0, -3, 4, 2.5, '#809252');
    oval(3, -4, 2.5, 1.8, '#b0a961');
    oval(4, -5, 1, 1, '#38452e');
    ctx.restore();
  }
  function ripples(time) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const r = 5 + 5 * ((time * 1.25 + i) % 3);
      ctx.strokeStyle = '#fff3c9';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1 - r / 25;
      ctx.beginPath();
      ctx.ellipse(0, 2, r, r * 0.35, -0.05, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // 같은 강둑을 낮은 발판과 둑 위 시선으로 각각 절반씩 그려, 직접 걸은 순서대로 붙인다.
  function reedsPair(order, ratio = 50) {
    ctx.clearRect(0,0,540,156);
    const cut = Math.round(270 + (50-ratio)*4.2);
    (order?.length === 2 ? order : ['J', 'S']).forEach((id,i) => {
      ctx.save();
      const width = i===0 ? cut-2 : 540-cut;
      const scale = Math.max(1,width/268);
      ctx.translate(i===0 ? 0 : cut,0);
      ctx.beginPath();
      ctx.rect(0,0,width,156);
      ctx.clip();
      ctx.translate((width-268*scale)/2, -(scale-1)*(id==='J'?108:80));
      ctx.scale(scale,scale);
      const sky = ctx.createLinearGradient(0,0,0,156);
      sky.addColorStop(0,'#eabe87');
      sky.addColorStop(0.42,'#8ab9ae');
      sky.addColorStop(1,'#326676');
      ctx.fillStyle = sky;
      ctx.fillRect(0,0,268,156);
      for (let j = 0; j < 35; j++) {
        oval(noise(i,j) * 268,65 + noise(2,j) * 88,4 + noise(1,j)*10,1.1,'#c7e1c668');
      }
      if (id === 'J') {
        ctx.translate(140,111);
        ctx.scale(4.2,4.2);
        ripples(0);
        ctx.translate(-26,-4);
        reeds(0.1,0);
        ctx.translate(48,4);
        reeds(0.45,0);
      } else {
        poly([[0,26],[90,68],[166,48],[268,55],[268,0],[0,0]],'#cfa36e');
        const bank=22*(scale-1)/scale;
        // 누이 발아래까지 높은 둑을 이어 물 위에 서 있는 듯 보이지 않게 한다.
        poly([[170,40],[268,40],[268,62+3.4*bank],[213,65+3.4*bank],[187,60+3.4*bank]],'#cfa36e');
        oval(216,58+3.4*bank,23,4,'#b28454');
        ctx.translate(80,110);
        ctx.scale(3.4,3.4);
        reeds(0.25,0);
        basket();
        // 둑 쪽을 확대해도 누이의 머리와 상자 밑면이 함께 보이게 한다.
        ctx.translate(39,-16+bank);
        ctx.scale(0.65,0.65);
        person(0,0,'#7c998b',-1,0,false,false);
      }
      ctx.restore();
    });
  }
  function prints(count, color) {
    for(let i=0;i<count;i++) {
      const x = (i - (count-1)/2) * 8;
      oval(x-1.6, 1.4, 1.2, 2.2, color);
      oval(x+1.6, -1.4, 1.2, 2.2, color);
    }
  }
  function landmark(ch, map, state, seed, time, sunSide, cloth = false) {
    if (ch === 'P') palm(seed, time);
    else if (ch === '#') building(seed, cloth);
    else if (ch === '^') rock(seed, map.id === 'desert' ? sunSide : 0);
    else if (ch === 'r') reeds(seed, time);
    else if (ch === ':') tent();
    else if (ch === 'X' || ch === 'Y') {
      oval(5,0,21 - (state.turn % 4) * 3,4,'#30384e63');
      tent();
      if(ch==='Y') {
        line([[-15,-12],[-1,-22],[12,-18]],'#407570',2.4);
        line([[18,-2],[18,-21]],'#50362c',1.4);
        poly([[18,-21],[27,-18],[18,-15]],'#97d4c3');
      }
      if (state.flags[ch+'rest'] && !state.flags[ch] && state.turn % 4 < 2) {
        box(9, -4, 6, 5, 4, timber);
        box(14, -1, 5, 5, 4, sunBrick);
        line([[9,-8],[12,-6],[12,-3]],'#f6d697',1.4);
      }
    } else if (ch === 'B') {
      reeds(seed, time);
      if (state.flags.J) ripples(time);
      if (state.flags.S) basket();
    } else if (ch === 'L') {
      box(0, -8, 13, 11, 4, timber);
      box(0,-10,9,9,2,['#583125','#683723','#774627']);
      if (!state.loaded) {
        for (const [x,y] of [[0,-9],[-3.5,-6],[3,-5]]) {
          oval(x,y,4.7,2.65,'#bb6439');
          oval(x-.7,y-.8,3.3,1.45,'#dd8951');
          oval(x-1,y-1.3,1.2,.52,'#ffd398');
        }
      } else {
        for (const k of [-2,2]) line([[-4+k,-8-k*.5],[4+k,-4-k*.5]],'#d49864',1.3);
      }
    } else if (ch === 'D') {
      if (map.id === 'kiln') {
        poly([[-16,-5],[-1,-12],[17,-4],[2,3]], '#d9be89', '#987749');
        for (const offset of [-10, 0, 10]) {
          const x = -5 + offset, y = -9 + (offset + 10) * .45;
          line([[x, y], [x - 9, y + 4]], offset === 0 ? '#b69868' : '#507e72', 1.6);
        }
      }
      if (map.id==='kiln' && state.delivered && !map.nightRun)
        box(16,-11,9.7,9.7,2,timber);
      for (let j = 0; j < 6; j++)
        box(((j % 3) - Math.floor(j / 3)) * 4, -7 + ((j % 3) + Math.floor(j / 3)) * 2, 4, 3, 2.5, sunBrick);
    } else if (ch === 'J') {
      for (let i = -2; i <= 2; i++) box(i * 3, -5 + i * 1.3, 2, 13, 3, timber);
    } else if (ch === 'K') {
      box(0, -6, 13, 11, 9, ['#b98b63', '#9c724e', '#815b44']);
      oval(0, -14, 5, 2, '#4d4038');
    } else if (ch === 'H' || ch === 'A' || ch === 'S') {
      if (ch === 'S' || !state.flags[ch]) person(ch === 'S' ? 8 : 0, 0, ch === 'H' ? '#b87851' : '#7c998b', 0, time, false, false);
    } else if (ch === 'R') {
      box(0, -7, 11, 10, 3, ['#a5765c', '#89664f', '#735540']);
      for (let j = 0; j < 4; j++) {
        ctx.strokeStyle = '#f2c771';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(j * 2 - 3, -6 + (j % 2), 2, 1.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (ch === 'T' || ch === 'V') {
      rock(seed);
      if (ch === 'V') box(-5, -6, 5, 8, 1.7, ['#dbcaad', '#baa58b', '#9c907f']);
    } else if (ch === 'E' && map.id === 'sea') drum();
    else if (ch === 'E' && map.id === 'desert') {
      // 2차-07: 물가는 판 위에서 바로 보이게, 넓은 물웅덩이와 깃발로 둔다.
      // 마라의 물은 써서 마시지 못했다(출 15:23). 맑은 샘이 아니라 탁한 물빛으로 둔다.
      oval(0, 1, 17, 7.5, '#5f7f63');
      oval(-2, 0, 11, 4.4, '#8fa774');
      oval(-5, -1, 4, 1.4, '#cbd6a8');
      reeds(seed, time);
      line([[9, 2], [9, -30]], '#5a4632', 1.6);
      const wave = Math.sin(time * 3) * 1.5;
      poly([[9, -30], [22, -26 + wave], [9, -21]], '#e7b54b', '#8a5a1e');
    } else if (ch === 'E') {
      oval(0, 0, 12, 5, '#72a29b');
      reeds(seed, time);
    } else if (ch === 'F') reeds(seed, time);
  }
  function vista(w, h, pal, time, night, sunSide) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, pal[0]);
    bg.addColorStop(0.42, pal[1]);
    bg.addColorStop(1, night ? '#252f3a' : pal[2]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const sunX = w * (sunSide === -1 ? 0.24 : 0.76),
      sunY = h * 0.19;
    const glow = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, w * 0.35);
    glow.addColorStop(0, night ? '#b8d2ca42' : '#ffe4a575');
    glow.addColorStop(1, '#ffe4a500');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    oval(sunX, sunY, w * 0.026, w * 0.026, night ? '#ced6c4' : '#ffe1a6');
    if (landscape?.complete && landscape.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      const im = landscape,
        sw = im.naturalWidth,
        sh = Math.min(im.naturalHeight * 0.66, (sw * h * 0.66) / w);
      ctx.drawImage(im, 0, 0, sw, sh, 0, 0, w, h * 0.64);
      ctx.restore();
      const glaze = ctx.createLinearGradient(0, 0, 0, h * 0.65);
      glaze.addColorStop(0, '#35302622');
      glaze.addColorStop(0.55, pal[1] + '22');
      glaze.addColorStop(1, pal[1]);
      ctx.fillStyle = glaze;
      ctx.fillRect(0, 0, w, h * 0.65);
    }
    for (let j = 0; j < 3; j++) {
      const pts = [[0, h]];
      for (let i = 0; i <= 26; i++)
        pts.push([
          (w * i) / 26,
          h * (0.32 + j * 0.125) + Math.sin(i * 0.68 + j) * h * 0.043 + noise(i, j) * h * 0.075
        ]);
      pts.push([w, h]);
      poly(pts, ['#86776d55', '#665e585c', '#61554c60'][j]);
    }
    for (let j = 0; j < 28; j++) {
      let x = ((noise(j, 7) + time * 0.003 * ((j % 3) + 1)) % 1) * w,
        y = noise(j, 2) * h;
      oval(x, y, j % 5 === 0 ? 1.7 : 1, j % 5 === 0 ? 1.2 : 0.7, '#ffdfab63');
    }
  }
  function transform(w, h, map, hero, overview, cartPos, target) {
    const cols = map.rows[0].length,
      rows = map.rows.length;
    const k = Math.min(
      w / (overview ? cols + rows + 1 : w < 600 ? 10.8 : 14.5),
      h / (overview ? 12.4 : 8.4),
      65
    );
    const a = (cols - rows) * 0.5,
      b = (cols + rows - 2) * 0.5;
    // 등불 길은 말림터가 어느 방향에나 올 수 있다. 사람, 수레, 목적지를 함께 담고
    // 세 점이 가장자리로 갈 때만 카메라를 옮긴다. 터치 좌표도 이 변환을 공유한다.
    if (map.nightRun && !overview) {
      const focus = [hero,cartPos,target];
      const u = focus.map(p=>p.x-p.y), v=focus.map(p=>(p.x+p.y)*.5);
      const left=Math.min(...u), right=Math.max(...u), top=Math.min(...v), bottom=Math.max(...v);
      const size=Math.min(k,w/(right-left+2.9),h/(bottom-top+4.5),h/9.5);
      const ox=Math.max((1.45-left)*size,Math.min(w-(1.45+right)*size,w/2-a*size));
      const oy=Math.max((2.1-top)*size,Math.min(h-(2.4+bottom)*size,h*.54-b*size*.5));
      return {k:size,ox,oy};
    }
    const overflow = Math.max(0, (cols + rows) * k - w + 50) * 0.5;
    const shift = overview ? 0 : Math.max(-overflow, Math.min(overflow, (hero.x - hero.y - a) * k * 0.88));
    return {
      k,
      ox: w / 2 - a * k - shift,
      oy: h * 0.59 - b * k * 0.5 - (overview ? 0 : (hero.x + hero.y - b) * k * 0.2)
    };
  }
  const projected = (x, y) => ({
    x: layout.ox + (x - y) * layout.k,
    y: layout.oy + (x + y) * layout.k * 0.5
  });
  function cellAt(clientX, clientY) {
    if (!layout) return null;
    const r = canvas.getBoundingClientRect(),
      u = (clientX - r.left - layout.ox) / layout.k,
      v = (clientY - r.top - layout.oy) / (layout.k * 0.5);
    return { x: Math.round((u + v) / 2), y: Math.round((v - u) / 2) };
  }
  // 마지막으로 그린 kiln 이름표 상자 (화면 좌표). 자동 시험이 겹침을 확인한다.
  let lastTags = null,
    lastCart = null;
  function draw(map, s, ui, now) {
    if (!ui.lens) lastTags = lastCart = null;
    const rect = ui.lens ? canvas : canvas.getBoundingClientRect(),
      w = rect.width,
      h = rect.height;
    if (!w || !h) return;
    const d = ui.lens ? 1 : Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const reduced = motionPreference.matches;
    const time = reduced || ui.paused ? 0 : now / 1000;
    let f = ui.motion && !reduced ? Math.min(1, (now - ui.motion.at) / 170) : 1;
    f = 1 - Math.pow(1 - f, 2);
    const oldCart = ui.motion?.cart;
    const push = oldCart && s.cart && (oldCart.x!==s.cart.x || oldCart.y!==s.cart.y);
    const elapsed = push && !reduced && !ui.paused ? Math.max(0,now-ui.motion.at) : 2000;
    const roll = elapsed<170 ? Math.max(0, f-(s.loaded ? .12 : .06)*Math.sin(f*Math.PI)) : 1;
    const hero = { x: s.x, y: s.y };
    if (ui.motion) {
      hero.x = ui.motion.x + (s.x - ui.motion.x) * f;
      hero.y = ui.motion.y + (s.y - ui.motion.y) * f;
    }
    const night = map.id === 'years' && s.turn % 12 >= 6;
    const pal = climates[night ? 'blue' : map.light];
    if (backgroundFor !== map.id && !ui.miniature) {
      backgroundFor = map.id;
      landscape = new Image();
      if (redraw) landscape.onload = redraw;
      landscape.src = assets[vistas[map.id]];
    }
    layout = transform(w, h, map, hero, ui.overview, s.cart, ui.points?.D);
    if (ui.lens) {
      // 셔터를 누른 순간의 월드 좌표와 도약 높이로 촬영한다. 조작 표식과 촬영자는 뺀다.
      const {x,y,h:jump} = ui.lens, k = w / 1.9;
      layout = {k, ox:w/2 - (x-y)*k, oy:h*0.43 - (x+y)*k/2 + (jump*11+3)*k/24};
    }
    vista(w, h, pal, time, night, map.id === 'desert' ? ui.sunSide : 0);
    if (map.nightRun) nightSky(w,h,time,map.light);
    const tiles = [];
    map.rows.forEach((row, y) => Array.from(row).forEach((ch, x) => tiles.push({ x, y, ch, depth: x + y })));
    tiles.sort((a, b) => a.depth - b.depth);
    const place = (x, y, paint) => {
      const pt = projected(x, y);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.scale(layout.k / 24, layout.k / 24);
      paint();
      ctx.restore();
    };
    tiles.forEach(({ x, y, ch }) =>
      place(x, y, () => {
        ground(x, y, ch, pal, time, map);
        const shaded = ui.shade(x, y);
        if (shaded && ['desert', 'years'].includes(map.id))
          poly(
            [
              [-22, 0],
              [0, -11],
              [22, 0],
              [0, 11]
            ],
            map.id === 'desert' ? '#365b6588' : '#50747b62'
          );
        else if (map.id === 'desert' && ui.nextShade?.(x, y)) {
          const soon = ui.sunLeft === 1;
          poly(
            [
              [-19, 0],
              [0, -9.5],
              [19, 0],
              [0, 9.5]
            ],
            soon ? '#38616c3a' : '#38616c1c'
          );
          ctx.strokeStyle = soon ? '#244e59e0' : '#4369729c';
          ctx.lineWidth = soon ? 1.5 : 1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(-19, 0);
          ctx.lineTo(0, -9.5);
          ctx.lineTo(19, 0);
          ctx.lineTo(0, 9.5);
          ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (ui.route.some((p) => p.x === x && p.y === y)) oval(0, 0, 2, 1.1, '#fff1be');
        if (map.nightRun && ch==='D' && !s.delivered) {
          const bright = .8+.16*Math.sin(time*2.7);
          ctx.globalAlpha=bright;
          poly([[-22,0],[0,-11],[22,0],[0,11]],'#275654','#a5ffdc');
          line([[-19,0],[0,9.5],[19,0],[0,-9.5],[-19,0]],'#8bfde3',1.25);
          ctx.globalAlpha=1;
        }
        if (map.signs[ch] && !ui.lens && !(map.nightRun && ch==='L')) {
          ctx.strokeStyle = s.flags[ch] ? '#8aa98d' : '#f5d995';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      })
    );
    if (map.id === 'kiln') {
      // 길의 경계와 해질녘에 드리운 집 그림자.
      for (const {x,y,ch} of tiles) if (ch==='#')
        place(x,y,()=>poly([[-19,-1],[1,10],[-10,15],[-30,4]],'#422a2554'));
      if (map.nightRun) {
        ctx.fillStyle = map.light==='amber'?'#69355729':map.light==='blue'?'#10385833':'#2c22574f';
        ctx.fillRect(0,0,w,h);
      }
    }
    if (ui.ghost?.length) {
      const path = ui.ghost.map(([x, y]) => {
        const p = projected(x, y);
        return [p.x, p.y];
      });
      ctx.setLineDash([3, 4]);
      line(path, '#316e74b5', 2);
      ctx.setLineDash([]);
    }
    if (map.id === 'kiln') {
      for (const [i,[x,y,dx,dy]] of (s.wheels || []).entries()) {
        const length = Math.hypot(24,12)*(i===s.wheels.length-1 ? roll : 1);
        place(x,y,() => {
          ctx.rotate(Math.atan2((dx+dy)/2,dx-dy));
          for (const v of [-3,3]) {
            line([[0,v+.9],[length,v+.9]],'#faca8d94',1.15);
            line([[0,v],[length,v]],'#70472999',1.25);
          }
        });
      }
      if (elapsed<420) place(oldCart.x,oldCart.y,()=>wheelDust(s.cart.x-oldCart.x,s.cart.y-oldCart.y,elapsed,s.loaded));
    }
    // 고센 P1 도움 표식 (GPT 검토 2-2·2-3·2-4). 1단계 목적지는 금빛, 2단계 막는 칸은 주황 테두리, 3단계 설 자리는 민트 고리.
    // 선은 화면 기준 약 2px의 짙은 외곽선과 밝은 선, 고리는 칸 너비의 약 80%. 막힌 동안에는 수레만 금빛 점선 고리로 가리킨다.
    const help = map.id === 'kiln' && !ui.lens ? ui.kilnHelp : null,
      hair = 24 / layout.k;
    const helpRing = (color, part, dir, dashed) => {
      const rx = 17.6, ry = 8.8, end = part === 'front' ? Math.PI : Math.PI * 2;
      ctx.lineCap = 'round';
      if (dashed) ctx.setLineDash([5 * hair, 4 * hair]);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, end);
      ctx.strokeStyle = '#18363b';
      ctx.lineWidth = 6 * hair;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2 * hair;
      ctx.stroke();
      ctx.setLineDash([]);
      if (!dir) return;
      // 수레 쪽 테두리만 굵게 하고 끝에 작은 꺾쇠를 둔다 (GPT 검토 1-1). 수레 쪽이 고리 뒤편이어도 보이게 맨 위에 그린다.
      const c = Math.atan2(dir[0] + dir[1], dir[0] - dir[1]);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, c - 0.75, c + 0.75);
      ctx.strokeStyle = '#18363b';
      ctx.lineWidth = 9.5 * hair;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 5.2 * hair;
      ctx.stroke();
      const a = Math.atan2((dir[0] + dir[1]) * 12, (dir[0] - dir[1]) * 24),
        tipX = Math.cos(c) * rx + Math.cos(a) * 7,
        tipY = Math.sin(c) * ry + Math.sin(a) * 7;
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(a);
      poly([[4, 0], [-4, 4.5], [-4, -4.5]], color);
      ctx.strokeStyle = '#18363b';
      ctx.lineWidth = 1.6 * hair;
      ctx.stroke();
      ctx.restore();
    };
    const helpDir = (h) => (h.stand && !h.stand.load ? [h.stand.dx, h.stand.dy] : null);
    if (help && help.stuck) place(help.cart.x, help.cart.y, () => helpRing('#ffdd99', 'all', null, true));
    else if (help) {
      // 1단계: 처음 1.2초 주기로 두 번 부드럽게 밝힌 뒤 고정한다. 동작 줄이기 설정이면 바로 고정한다.
      const t = (now - help.since) / 1200,
        glow = reduced || help.level !== 1 || !(t >= 0 && t < 2) ? 1 : 1 - 0.55 * Math.pow(Math.sin(Math.PI * t), 2);
      place(help.goal.x, help.goal.y, () => {
        const diamond = [[-22, 0], [0, -11], [22, 0], [0, 11]];
        ctx.globalAlpha = 0.22 + 0.33 * glow;
        poly(diamond, '#ffdd99');
        ctx.globalAlpha = 1;
        ctx.beginPath();
        diamond.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.strokeStyle = '#18363b';
        ctx.lineWidth = 6 * hair;
        ctx.stroke();
        ctx.globalAlpha = 0.5 + 0.5 * glow;
        ctx.strokeStyle = '#ffdd99';
        ctx.lineWidth = 2.2 * hair;
        ctx.stroke();
        ctx.globalAlpha = 1;
      });
      if (help.stand) place(help.stand.x, help.stand.y, () => helpRing('#72f5de', 'all', null));
    }
    if (map.id === 'sea') {
      for (const [x,y,count] of s.stepsBack || []) place(x,y,() => prints(count,'#66412db5'));
      for (const {x,y} of ui.footprints) place(x,y,() => {
        oval(0,0,8,5,'#fce09b');
        prints(1,'#5e3a2b');
      });
    }
    const actors = [
      ...tiles.map((t) => ({ ...t, paint: () => {
        if (map.nightRun && t.ch==='L') return; // 장외 모형은 출발할 때 이미 짐을 실었다.
        const seed = noise(t.x,t.y);
        landmark(t.ch,map,s,seed,time,ui.sunSide,map.id==='kiln' && t.x===6 && t.y===4);
        if (map.id==='kiln' && t.ch==='#') roofLamp(seed,time,map.nightRun);
      } }))
    ];
    if (map.id === 'kiln') {
      const c = { ...s.cart };
      if (push) {
        c.x=oldCart.x+(c.x-oldCart.x)*roll;
        c.y=oldCart.y+(c.y-oldCart.y)*roll;
      }
      actors.push({ x: c.x, y: c.y, depth: c.x + c.y + 0.22, paint: () => {
        const glow = ui.loadGlow && now < ui.loadGlow.until ? (ui.loadGlow.until - now) / 180 : 0;
        const sway = elapsed<235 ? (s.cart.x-oldCart.x-s.cart.y+oldCart.y)*Math.sin(elapsed*Math.PI/117.5) : 0;
        const delivered = s.delivered && !map.nightRun;
        cart(s.loaded,glow,(c.x-c.y)*24/5.2,sway,delivered ? Math.min(1,Math.max(0,(elapsed-170)/430)) : 0);
        if (delivered) deliverySeal(elapsed);
        // 시험이 화면에서 수레를 찾게: 앞 벽돌 윗면 자리(수레 좌표 0.45, -11)의 캔버스 화소 좌표와 지금 모양.
        if (!ui.lens) {
          const m = ctx.getTransform(), top = m.transformPoint(new DOMPoint(0.45, -11)), rim = m.transformPoint(new DOMPoint(-8, 7.3));
          lastCart = { x: Math.round(top.x), y: Math.round(top.y), rim: [Math.round(rim.x), Math.round(rim.y)], loaded: !!s.loaded, glow: glow > 0 ? 1 : 0 };
        }
      } });
      if (!map.nightRun) for (const [j, [x, y]] of [
        [0.2, 1.5],
        [7.7, 1.7],
        [0.1, 5.1],
        [7.5, 5.9]
      ].entries()) {
        actors.push({
          x,
          y,
          depth: x + y + 0.3,
          paint: () => {
            const lift = (Math.sin(time * 1.4 + j) + 1) * 1.1;
            person(
              0,
              lift * 0.4,
              ['#976b56', '#557777', '#a36e4b', '#718569'][j],
              j % 2 ? 1 : -1,
              time,
              false,
              false
            );
            box(3, -6 - lift, 5, 3, 2, sunBrick);
          }
        });
      }
    }
    if (map.id === 'frogs') {
      for (const o of ui.frogs) {
        actors.push({ x: o.x, y: o.y, depth: o.x + o.y + 0.3, paint: () => {
          if (ui.stepMode && o.h > 0.01) {
            ctx.setLineDash([1.8,1.5]);
            line([[0,0],[0,-o.h*11]],'#fff1b9',1.5);
            ctx.setLineDash([]);
          }
          frog(0,0,o.h,o.dir);
        }});
      }
    }
    if (map.id === 'sea') {
      for (const [j, id] of ['A', 'H'].entries())
        if (s.flags[id])
          actors.push({
            x: hero.x + (j ? 0.14 : -0.43),
            y: hero.y + (j ? -0.43 : 0.14),
            depth: hero.x + hero.y + 0.18,
            paint: () => person(-1, 0, j ? '#b87851' : '#7c998b', 0, time, f < 1, false)
          });
    }
    if (!ui.lens) actors.push({
      x: hero.x,
      y: hero.y,
      depth: hero.x + hero.y + 0.5,
      paint: () => {
        ctx.strokeStyle = '#ffe5a3';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 1, 8, 3.4, 0, 0, Math.PI * 2);
        ctx.stroke();
        // 고른 동행은 모든 수첩 지도에서 같은 ID의 걷기 그림으로 움직인다 (#7 P1: 강둑에서 구형 사람으로 돌아가던 문제).
        if (ui.miniature) person(0,0,'#1f5d6b',1,time,false,false);
        if (steps) {
          const previous = s.trail?.at(-2);
          const dx = s.x - (previous?.[0] ?? s.x - 1), dy = s.y - (previous?.[1] ?? s.y);
          const row = dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3;
          const column = f < 1 ? 1 + Math.min(3,Math.floor(f*4)) : 0;
          shadow(0,0,7);
          if (elapsed<170) ctx.rotate((dx-dy)*.17*Math.sin(f*Math.PI));
          ctx.drawImage(steps,column*96,row*96,96,96,-17,-31,34,34);
        }
      }
    });
    actors.sort((a, b) => a.depth - b.depth);
    actors.forEach((a) =>
      place(a.x, a.y, () => {
        if (a.ch && ['P', '#', '^'].includes(a.ch)) {
          const pt = projected(a.x, a.y),
            height = layout.k * (a.ch === 'P' ? 2.4 : 1);
          const overlaps = (o) => {
            const q = projected(o.x, o.y);
            return (
              a.depth > o.x + o.y &&
              Math.abs(q.x - pt.x) < layout.k * (a.ch === 'P' ? 1.25 : 0.81) &&
              pt.y - q.y < height &&
              pt.y >= q.y
            );
          };
          if (overlaps(ui.lens || hero) || (s.cart && overlaps(s.cart)) ||
              (map.id==='kiln' && a.ch==='#' && a.x===s.cart.x+1 && a.y===s.cart.y+1))
            ctx.globalAlpha = 0.33;
        }
        a.paint();
      })
    );
    if (ui.cartPreview) {
      const { x, y, blocked } = ui.cartPreview;
      if (blocked && ui.bump && now < ui.bump.until) place(hero.x,hero.y,() => {
        if (steps) {shadow(-14,0,7);ctx.drawImage(steps,0,2*96,96,96,-31,-31,34,34);}
        line([[-16,-12],[-19,-11],[-24,-15]],'#e4aa77',2);
        oval(-24,-15,1.7,1.7,'#e4aa77');
      });
      const start = projected(s.cart.x, s.cart.y), end = projected(x,y);
      const distance = Math.hypot(end.x-start.x, end.y-start.y);
      ctx.save();
      if (push) ctx.globalAlpha=.35+.65*roll;
      ctx.translate(start.x, start.y-4);
      ctx.rotate(Math.atan2(end.y-start.y, end.x-start.x));
      const color = blocked ? '#96372a' : '#155d58';
      line([[distance*0.38,0],[distance,0]],'#ffe7ab',5);
      line([[distance*0.38,0],[distance,0]],color,2.5);
      ctx.translate(distance,0);
      if (blocked) {
        oval(0,0,8,8,color);
        for(const n of [-1,1]) line([[-4,4*n],[4,-4*n]],'#ffedc8',2);
      } else poly([[5,0],[-5,6],[-5,-6]],color,'#ffedc8');
      ctx.restore();
    }
    if (help && help.stuck) place(help.cart.x, help.cart.y, () => helpRing('#ffdd99', 'front', null, true));
    else if (help) {
      // 2단계: 막는 칸의 바닥 마름모에 주황 모서리. 막는 칸이 없으면 곧장 미는 칸마다 작은 민트 체크 (막힘 없음).
      if (help.block) place(help.block.x, help.block.y, () => {
        ctx.beginPath();
        [[-22, 0], [0, -11], [22, 0], [0, 11]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#18363b';
        ctx.lineWidth = 6.5 * hair;
        ctx.stroke();
        ctx.strokeStyle = '#ff9a3c';
        ctx.lineWidth = 2.6 * hair;
        ctx.stroke();
      });
      for (const c of help.lane || []) place(c.x, c.y, () => {
        line([[-5, 0], [-1.5, 3.5], [6, -4]], '#18363b', 5 * hair);
        line([[-5, 0], [-1.5, 3.5], [6, -4]], '#72f5de', 2.2 * hair);
      });
      if (help.stand) place(help.stand.x, help.stand.y, () => helpRing('#72f5de', 'front', helpDir(help)));
    }
    if (ui.sketch) place(ui.sketch.x, ui.sketch.y, () => {
      ctx.translate(0,-16 - Math.sin(time*2)*2);
      oval(0,0,7,7,'#70452fcf');
      poly([[0,-7],[2,-2],[7,0],[2,2],[0,7],[-2,2],[-7,0],[-2,-2]],'#ffe295','#fff1bd');
    });
    if (ui.miss) {
      const {x,y,late,dir} = ui.miss;
      place(x,y,() => {
        ctx.translate(0,-35);
        oval(0,0,16,13,'#213739ed');
        ctx.scale(1.55,1.55);
        ctx.translate(0,3);
        if (late) {
          for (const side of [-1,1]) {
            line([[3*side,-1],[6*side,-5]],'#94daca',1);
            oval(7*side,-7,1,1.5,'#cafffc');
          }
          oval(0,-2,5,1,'#cafffc');
        } else frog(0,0,0,dir);
      });
    }
    if (map.id === 'years') {
      for (const id of ['X','Y']) {
        const site = ui.points[id];
        if (s.flags[id] || Math.abs(s.x-site.x) + Math.abs(s.y-site.y) > 1) continue;
        place(site.x,site.y,() => {
          const packed = s.flags[id+'rest'] && ui.cloud;
          const side = packed ? 19 : -16;
          person(side, 4, id==='Y' ? '#508e83' : '#b87851', packed ? -1 : 1, time, !s.flags[id+'rest'], false);
          if(id==='Y' && s.campChecks)
            person(side-10,10,'#c57358',1,time,packed,false);
          if (packed) box(side-3,-6,6,4,4,timber);
        });
      }
      const lift = ui.cloud;
      ctx.save();
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 6; i++)
        oval(
          w * 0.42 + i * 9,
          h * (lift ? 0.14 : 0.28) + Math.sin(i) * 4,
          15,
          6,
          night ? '#f3b976' : '#e9e1cf'
        );
      ctx.restore();
    }
    if (ui.lights) {
      const pos = projected(s.cart.x,s.cart.y);
      deliveryLights(pos.x,pos.y,layout.k,reduced ? 1000 : now-ui.arrival,ui.lights);
    }
    if (map.id === 'kiln' && !s.delivered) {
      const pos = projected(
        s.loaded ? ui.points.D.x : ui.points.L.x,
        s.loaded ? ui.points.D.y : ui.points.L.y
      );
      ctx.fillStyle = '#ffe5a3';
      const yy = pos.y - layout.k * 0.58 + Math.sin(time * 2) * 1.6;
      poly(
        [
          [pos.x, yy],
          [pos.x - 3, yy - 5],
          [pos.x + 3, yy - 5]
        ],
        '#fff0bf'
      );
    }
    // avoid: 먼저 그린 이름표의 상자. 겹치면 이 이름표를 그 위로 (위가 모자라면 아래로) 비켜 그린다 (320 화면에서 '빈 수레'와 '흙 작업대'가 겹치던 것, 12-16).
    function tag(pos, words, accent, strong, avoid) {
      const pt = projected(pos.x, pos.y);
      ctx.font = 'bold ' + (w < 500 ? 11 : 13) + 'px Dodum, sans-serif';
      const tw = ctx.measureText(words).width;
      const px = Math.max(tw * 0.5 + 6, Math.min(w - tw * 0.5 - 6, pt.x));
      let py = Math.max(17,pt.y - layout.k * .78);
      if (avoid && px - tw / 2 - 6 < avoid.r + 3 && px + tw / 2 + 6 > avoid.l - 3 && py - 14 < avoid.b + 3 && py + 6 > avoid.t - 3)
        py = avoid.t - 3 - 6 - 14 >= 2 ? avoid.t - 3 - 6 : avoid.b + 3 + 14;
      ctx.fillStyle = '#1a2a2ce8';
      ctx.fillRect(px - tw / 2 - 5, py - 13, tw + 10, 18);
      if (strong) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(px - tw / 2 - 6, py - 14, tw + 12, 20);
      }
      ctx.fillStyle = accent;
      ctx.textAlign = 'center';
      ctx.fillText(words, px, py);
      ctx.textAlign = 'left';
      return { l: px - tw / 2 - 6, r: px + tw / 2 + 6, t: py - 14, b: py + 6 };
    }
    if (map.id === 'kiln' && !s.delivered && !ui.miniature) {
      const sign = tag(s.loaded ? ui.points.D : ui.points.L, s.loaded ? map.signs.D : map.signs.L, '#ffdd99', !!help && !help.stuck);
      const cart = s.turn < 2 && !s.loaded ? tag(s.cart, '빈 수레', '#e8f5e9', false, sign) : null;
      if (!ui.lens) lastTags = { sign, cart };
    }
    // 2차-07: 지금 서 있는 자리에서 한 걸음에 갈 수 없는 칸을 흐리게 덮고 작은 ✕를 둔다.
    for (const c of ui.walls || []) {
      const pt = projected(c.x, c.y),
        q = layout.k;
      ctx.save();
      ctx.globalAlpha = 0.55;
      poly(
        [
          [pt.x - q, pt.y],
          [pt.x, pt.y - q * 0.5],
          [pt.x + q, pt.y],
          [pt.x, pt.y + q * 0.5]
        ],
        '#1d2a2c'
      );
      ctx.globalAlpha = 0.9;
      line([[pt.x - 4, pt.y - 3], [pt.x + 4, pt.y + 3]], '#f0b49a', 2);
      line([[pt.x + 4, pt.y - 3], [pt.x - 4, pt.y + 3]], '#f0b49a', 2);
      ctx.restore();
    }
    // 2차-07: 목표 물가 이름을 늘 띄운다. 화면 밖이면 가장자리에 방향 화살표와 함께 붙인다.
    if (ui.goal) {
      const pt = projected(ui.goal.x, ui.goal.y),
        words = ui.goal.name,
        m = 14,
        bob = Math.sin(time * 3.33) * 2;
      ctx.font = 'bold ' + (w < 500 ? 12 : 14) + 'px Dodum, sans-serif';
      const tw = ctx.measureText(words).width,
        top = pt.y - layout.k * 1.4,
        inside = pt.x > m && pt.x < w - m && top > 30 && pt.y < h - m;
      const ex = Math.max(m, Math.min(w - m, pt.x)),
        ey = Math.max(40, Math.min(h - 50, inside ? top : pt.y - layout.k * 0.5));
      let lx = ex,
        ly = ey;
      if (inside) {
        poly(
          [
            [pt.x, pt.y - layout.k * 0.75 + bob],
            [pt.x - 6, pt.y - layout.k * 1.1 + bob],
            [pt.x + 6, pt.y - layout.k * 1.1 + bob]
          ],
          '#8fe0e0'
        );
      } else {
        const ang = Math.atan2(pt.y - ey, pt.x - ex);
        ctx.save();
        ctx.translate(ex - Math.cos(ang) * 4 + Math.cos(ang) * bob, ey - Math.sin(ang) * 4 + Math.sin(ang) * bob);
        ctx.rotate(ang);
        poly(
          [
            [10, 0],
            [-6, -9],
            [-6, 9]
          ],
          '#8fe0e0',
          '#123c44'
        );
        ctx.restore();
        // 이름은 화살표의 안쪽(화면 가운데 쪽)에 둔다.
        lx = ex - Math.cos(ang) * (tw / 2 + 22);
        ly = ey - Math.sin(ang) * 18;
      }
      lx = Math.max(tw / 2 + 8, Math.min(w - tw / 2 - 8, lx));
      ly = Math.max(22, Math.min(h - 40, ly - (inside ? 4 : 0)));
      ctx.fillStyle = '#123c44f0';
      ctx.fillRect(lx - tw / 2 - 7, ly - 15 + bob, tw + 14, 21);
      ctx.strokeStyle = '#8fe0e0';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx - tw / 2 - 7, ly - 15 + bob, tw + 14, 21);
      ctx.fillStyle = '#d8fbf7';
      ctx.textAlign = 'center';
      ctx.fillText(words, lx, ly + bob);
      ctx.textAlign = 'left';
    }
    if (ui.bump && now < ui.bump.until) {
      if (ui.bump.tie) place(ui.bump.tie.x, ui.bump.tie.y, () => {
        const offset = Math.sin(time*13)*2;
        line([[-10,-6],[-3,-1+offset],[5,1],[10,4]],'#954623',2);
        line([[-1,-3],[1,2]],'#ffe599',2);
      });
      const pt = projected(ui.bump.x, ui.bump.y);
      line(
        [
          [pt.x - 6, pt.y - 10],
          [pt.x + 6, pt.y + 2]
        ],
        '#873e29',
        4
      );
      line(
        [
          [pt.x + 6, pt.y - 10],
          [pt.x - 6, pt.y + 2]
        ],
        '#873e29',
        4
      );
    }
    const vignette = ctx.createRadialGradient(
      w * 0.5,
      h * 0.52,
      Math.min(w, h) * 0.3,
      w * 0.5,
      h * 0.52,
      Math.max(w, h) * 0.65
    );
    vignette.addColorStop(0, '#131a1a00');
    vignette.addColorStop(1, '#151f256b');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }
  function sketch(map) {
    ctx.save();
    ctx.translate(56,60);
    ctx.scale(2,2);
    ctx.fillStyle = map.id === 'reeds' ? '#669c9b' : '#e9cb93';
    ctx.fillRect(-28,-30,56,56);
    if (map.id === 'kiln') {
      for (const y of [4,8]) line([[-22,y+6],[0,y],[21,y+7]],'#916342',1.5);
      cart(true);
    } else if (map.id === 'reeds') {
      reeds(0.32,0);
      ctx.translate(8,7);
      ripples(0);
    } else if (map.id === 'frogs') {
      ctx.scale(1.65,1.65);
      ctx.translate(0,5);
      frog(0,0,0.84,1);
      for(const side of [-1,1]) oval(side*7,-9,1,1.8,'#497a84');
    } else if (map.id === 'sea') {
      ctx.rotate(-0.44);
      for(let j=0;j<3;j++) {
        ctx.translate(0, j ? 11 : -11);
        prints(j+1,'#77452e');
      }
    } else if (map.id === 'desert') {
      oval(-15,-18,6,6,'#fff4c1');
      rock(0.2,-1);
    } else if (map.id === 'ridge') {
      ctx.scale(1.85,1.85);
      landmark('R',map,{},0.25,0,-1);
    } else {
      ctx.translate(0,7);
      landmark('X',map,{turn:1, flags:{Xrest:true}},0.7,0,-1);
    }
    ctx.restore();
  }
  // 두 야영지를 비교하는 그림. 왼쪽은 처음 진을 치던 때, 오른쪽은 지금의 턴을 읽는다.
  function campScene({night,firstNight,lift,phase,water,offered,look,hand}) {
    function sky(first) {
      const dark = first ? firstNight : night;
      const rising = !first && lift;
      const gradient = ctx.createLinearGradient(0,0,0,139);
      gradient.addColorStop(0,dark ? '#152639' : '#50859a');
      gradient.addColorStop(.7,dark ? '#604961' : '#f7cd93');
      gradient.addColorStop(1,dark ? '#da8150' : '#daa36c');
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,180,156);
      if(dark) for(let i=0;i<33;i++)
        oval(5+169*noise(i,1),7+83*noise(i,6),.9,.8,'#ffe7b4');
      oval(143,32,11,11,dark?'#fce3b7':'#fff4bd');
      if (dark) oval(148,28,11,11,'#2c3147');
      for(let i=0;i<3;i++){
        const y=76+i*19;
        poly([[0,y],[25,y-9],[68,y-5],[110,y-14],[145,y-6],[180,y-19],[180,156],[0,156]],
          [dark?'#473953':'#ac7967',dark?'#6b454b':'#ba8361',dark?'#82594f':'#da9e6e'][i]);
      }
      for(let i=0;i<22;i++) oval(173*noise(i,4),109+45*noise(i,8),1+3*noise(8,i),.8,'#64372577');
      ctx.save();
      ctx.translate(91,112);ctx.scale(1.95,1.95);tent();
      if(!first) line([[-15,-12],[-1,-22],[12,-18]],'#4c716f',1.9);
      ctx.restore();
      for(let i=0;i<2;i++){
        const walking=!first && phase==='meet' && i===0, departing=!first && phase==='leave';
        const x=walking?16:i?151:28, y=walking?143:132;
        const dir=departing?1:i?-1:1;
        if(walking) for(let j=0;j<4;j++) oval(2+j*3,148-j%2*3,1.4,.9,'#784e36');
        person(x,y,i?'#50837d':'#b1664e',dir,.11,walking,false);
        if(!first && phase!=='wait') {
          box(x-5*dir,y-9,7,4,8,timber);
          line([[x-6*dir,y-13],[x,y-12],[x+2*dir,y-8]],'#ffe0ae',1.3);
        } else box(x+(i?-11:8),132,8,6,6,sunBrick);
      }
      const y=rising ? 23 : 57;
      oval(89,y+8,42,8,dark?'#ea8a4a':'#cfb99a');
      for(let i=0;i<7;i++) oval(54+i*11,y+6*Math.sin(i*1.4),13,10+i%3,dark?'#ffce82':'#fff5d5');
      oval(83,y-5,18,12,dark?'#ffe5a1':'#fffbe8');
    }
    ctx.save();ctx.scale(canvas.width/360,canvas.height/156);
    for (let i=0;i<2;i++) {
      ctx.save();ctx.translate(180*i,0);
      ctx.beginPath();ctx.rect(0,0,180,156);ctx.clip();
      sky(i===0);
      if(look===i) {
        ctx.save();ctx.beginPath();ctx.arc(88,54,47,0,Math.PI*2);ctx.clip();
        ctx.translate(88,54);ctx.scale(1.65,1.65);ctx.translate(-88,-54);
        sky(i===0);ctx.restore();
        ctx.beginPath();ctx.arc(88,54,47,0,Math.PI*2);ctx.lineWidth=5;ctx.strokeStyle='#f5d994';ctx.stroke();
        line([[124,84],[149,112]],'#573827',10);
        line([[124,82],[149,110]],'#d9a64d',5);
      }
      ctx.restore();
    }
    line([[180,0],[180,156]],'#253339',3);
    if(water){
      // 같은 자리의 두 동료를 가까이에서 살핀다. 빈손과 물병의 윤곽을 색 없이도 구별한다.
      ctx.save();ctx.translate(0,-42);ctx.scale(2,1.28);sky(false);ctx.restore();
      for(let i=0;i<2;i++){
        ctx.save();ctx.translate(i?269:91,146);ctx.scale(i?-4.4:4.4,4.4);
        person(0,0,i?'#31706f':'#aa593d',1,0,false,true);
        line([[2,-12],[5,-8],[8,-9]],'#d5a178',2.2);
        if(hand!==i || offered) {
          line([[7,-9],[8,-12],[10,-12],[10,-9]],'#213b41',1.1);
          oval(9,-7.3,3,3.9,'#215562');
          oval(8.5,-7.6,2.3,3,'#66bbca');
          line([[8,-11],[10,-11]],'#fdf3b4',1.3);
          line([[7,-7],[10,-7]],'#fcf0af',.7);
        } else {
          oval(8.5,-9,1.4,1,'#ffd2a1');
          line([[7,-12],[7,-14]],'#fff1b1',.7);
          line([[10,-11],[12,-13]],'#fff1b1',.7);
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }
  return { draw, cellAt, projected, reedsPair, sketch, campScene, tags: () => lastTags, cartMark: () => lastCart };
}
