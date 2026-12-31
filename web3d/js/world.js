/* 3D 샘플의 세계: 지형, 하늘, 빛, 소품 배치.
 * 장면: 출 3:1-6, 광야와 하나님의 산 호렙. 단위는 미터. 북쪽(-Z)에 호렙 산.
 */
window.BO3D = window.BO3D || {};
(function () {
  'use strict';
  var T = THREE;

  /* 장소 좌표 (x, z) */
  var P = {
    start: [2, 46],
    machine: [6.5, 50],
    flock: [-8, 19],
    mosesStart: [-4.5, 16.5],
    mosesEnd: [2.2, -5.6],
    bush: [7, -9],
    scraps: [[1, 28], [12, 14], [-9.5, -3.5]],
    witnessRadius: 15.5,
    mountain: [14, -96]
  };

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a += 0x6D2B79F5; var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(ix, iz) {
    var n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function noise(x, z) {
    var ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    var u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    var a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  function mountain(x, z) {
    var dx = x - P.mountain[0], dz = z - P.mountain[1];
    var d = Math.sqrt(dx * dx + dz * dz), R = 82;
    if (d >= R) return 0;
    var t = 1 - d / R;
    var ridge = 1 - Math.abs(noise(x * 0.045 + 7, z * 0.045 + 3) * 2 - 1);
    return Math.pow(t, 1.55) * 62 * (0.7 + 0.42 * ridge) + t * 7 * noise(x * 0.12, z * 0.12);
  }
  function height(x, z) {
    var h = 0.7 * Math.sin(x * 0.06 + 1.3) * Math.cos(z * 0.045) + 0.42 * Math.sin(x * 0.17 + z * 0.12) + 0.18 * Math.sin(z * 0.33 - x * 0.1);
    h += 0.5 * noise(x * 0.08 + 20, z * 0.08 + 11);
    /* 떨기나무 주변은 평평하게 한 뒤, 꼭대기(7, -9) 높이 5.2, 반경 15에서 둘레 땅과 고르게 이어지는 언덕을 세운다 */
    var bx = x - P.bush[0], bz = z - P.bush[1];
    var bd = Math.sqrt(bx * bx + bz * bz);
    var flat = 1 - smooth(12, 22, bd);
    h = h * (1 - 0.85 * flat);
    var hd = Math.max(0, Math.sqrt(bd * bd + 0.25) - 0.5);
    var hill = hd < 14.5 ? 5.2 * (1 - hd / 14.5) : 0;
    /* 사방을 두르는 낮은 언덕 */
    var r = Math.sqrt(x * x + (z - 8) * (z - 8));
    h += smooth(78, 128, r) * 15 * (0.55 + 0.6 * noise(x * 0.03 + 2, z * 0.03 + 9));
    return h + hill + mountain(x, z);
  }
  function walkable(x, z) {
    var r = Math.sqrt(x * x + (z - 8) * (z - 8));
    return r < 72 && mountain(x, z) < 3.2;
  }

  // 양 떼 곁을 지나는 마른 물길. 자갈과 땅 빛이 같은 굽이를 따른다.
  function washX(z) { return -5 + 4.8 * Math.sin(z * 0.085) + 1.7 * Math.sin(z * 0.20); }

  function terrain() {
    var size = 300, seg = 128;
    var g = new T.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    var pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    var sand = new T.Color('#e5b377'), sand2 = new T.Color('#bb734c'), rock = new T.Color('#a44d37'), high = new T.Color('#75415e'), peak = new T.Color('#ffcc98');
    var c = new T.Color(), gravel = new T.Color('#be8463'), pasture = new T.Color('#889350');
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i) + 8 - 0, y;
      pos.setZ(i, z);
      y = height(x, z);
      pos.setY(i, y);
      var m = mountain(x, z);
      var n = noise(x * 0.09 + 5, z * 0.09 + 1);
      c.copy(sand).lerp(sand2, n * 0.8);
      var wash = 1 - smooth(1.1, 4.7, Math.abs(x - washX(z)));
      c.lerp(gravel, wash * (0.42 + 0.37 * n) * smooth(1, 15, z) * (1 - smooth(54, 72, z)));
      var graze = 1 - smooth(4, 14, Math.hypot(x - P.flock[0], z - P.flock[1]));
      c.lerp(pasture, graze * (0.32 + n * 0.54));
      var trail = 1 - smooth(0.9, 2.7, Math.abs(x - 2 - .29*(z-46) - .7*Math.sin((z-46)*.37)));
      c.lerp(sand, trail * smooth(21,32,z) * .78);
      if (m > 0.5) c.lerp(rock, smooth(0.5, 9, m));
      if (m > 12) c.lerp(high, smooth(12, 34, m));
      if (m > 40) c.lerp(peak, smooth(40, 60, m) * 0.7);
      if (m > 2) {
        var band = Math.sin(y * 1.7 + .3*x + n * 4) * .08 + Math.sin(y * 0.7 + .11*x) * .09;
        c.multiplyScalar(1 + band + (n - .5) * .34);
      }
      var rr = Math.sqrt(x * x + (z - 8) * (z - 8));
      if (rr > 80 && m < 1) c.lerp(rock, smooth(80, 120, rr) * 0.55);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.computeVertexNormals();
    var mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 }));
    mesh.receiveShadow = true;
    // 움직이는 발 아래 그림자를 실제 지형 삼각형에 붙인다. 걷기와 사진 판정은 height를 그대로 쓴다.
    groundHeight(mesh, size, size, seg, seg, 8);
    return mesh;
  }

  function groundHeight(mesh, size, depth, seg, rows, offset) {
    var pos = mesh.geometry.attributes.position;
    mesh.groundAt = function (x,z) {
      var u = (x / size + .5) * seg, v = ((z-offset) / depth + .5) * rows;
      var ix = Math.floor(u), iz = Math.floor(v), a = iz * (seg + 1) + ix, b = a + seg + 1;
      u -= ix; v -= iz;
      return u + v <= 1 ? pos.getY(a)*(1-u-v) + pos.getY(a+1)*u + pos.getY(b)*v :
        pos.getY(b+1)*(u+v-1) + pos.getY(a+1)*(1-v) + pos.getY(b)*(1-u);
    };
  }

  function sky() {
    var g = new T.SphereGeometry(420, 24, 16);
    var pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    var top = new T.Color('#2870a6'), mid = new T.Color('#74c3d4'), hor = new T.Color('#ffce98'), c = new T.Color();
    for (var i = 0; i < pos.count; i++) {
      var t = pos.getY(i) / 420;
      if (t > 0.18) c.copy(mid).lerp(top, smooth(0.18, 0.65, t));
      else c.copy(hor).lerp(mid, smooth(-0.02, 0.18, t));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
  }

  // 두 지역은 같은 작은 지면 무늬만 공유한다. 큰 지형과 구름 그림자는 월드 좌표에서 계산한다.
  var sandGrain;
  function surfaceGrain() {
    if (sandGrain) return sandGrain;
    if (typeof document === 'undefined') return null;
    var cv = document.createElement('canvas'); cv.width = cv.height = 512;
    var ctx = cv.getContext('2d'), r = rng(660);
    if (!ctx) return null;
    ctx.fillStyle = '#fafafa'; ctx.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 2400; i++) {
      var x = r() * 512, y = r() * 512, s = 0.5 + r() * 1.3, w = i < 135 ? 8 + r() * 18 : r() * 2.5;
      var tilt = 0.18 * Math.sin(y * Math.PI / 64) + r() * 0.2 - 0.1;
      ctx.fillStyle = i < 135 ? '#39253818' : i % 3 ? '#6d464040' : '#44282f26';
      for (var a = x - 512; a < 512 + w; a += 512) {
        if (a < -w) continue;
        for (var b = y - 512; b < 522; b += 512) {
          if (b < -10) continue;
          ctx.beginPath(); ctx.ellipse(a, b, w, s, tilt, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    sandGrain = new T.CanvasTexture(cv);
    sandGrain.wrapS = sandGrain.wrapT = T.RepeatWrapping;
    return sandGrain;
  }

  function landscape(scene, ground, river) {
    var r = rng(river ? 3820 : 338), pos = ground.geometry.attributes.position, uv = ground.geometry.attributes.uv;
    for (var i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 10, pos.getZ(i) / 10);
    ground.material.map = surfaceGrain();
    var clock = { value: 0 }, reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    ground.material.onBeforeCompile = function (shader) {
      shader.uniforms.breeze = clock;
      shader.vertexShader = 'uniform float breeze;\n' + shader.vertexShader.replace('#include <color_vertex>', [
        '#include <color_vertex>',
        'vec2 p = position.xz + vec2(breeze * .39, breeze * .12);',
        'float sun = sin(dot(p, vec2(.135,.22))) + .65 * cos(dot(p, vec2(.23,-.07))) + .24*sin(p.y*.73);',
        'vColor.rgb *= mix(vec3(.76,.81,.91), vec3(1.035,1.025,1.), smoothstep(-1.6,.74,sun));'
      ].join('\n'));
    };
    // 일시 정지에서 돌아올 때 돌풍이 생기지 않도록 경과 시간의 상한을 둔다.
    var last = 0;
    scene.onBeforeRender = function () {
      var now = performance.now();
      if ((!reduce || !reduce.matches) && last) clock.value += Math.min(now - last, 80) * 0.001;
      last = now;
    };
    var pose = new T.Object3D(), col = new T.Color();
    function batch(name, geo, material, capacity) {
      var mesh = new T.InstancedMesh(geo, material, capacity);
      mesh.name = name; mesh.count = 0; scene.add(mesh);
      return function (x, y, z, w, h, d, yaw, tint) {
        pose.position.set(x, y, z); pose.rotation.set(0, yaw, 0); pose.scale.set(w, h, d);
        pose.updateMatrix(); mesh.setMatrixAt(mesh.count, pose.matrix);
        if (tint) {
          if (!mesh.instanceColor) mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3*capacity), 3);
          mesh.setColorAt(mesh.count, col.set(tint));
        }
        mesh.count++;
      };
    }
    // 한 번에 그리는 층운. 구름 가장자리는 빛을 받고 밑면은 하늘빛을 비춘다.
    var puffs = new T.SphereGeometry(1, 8, 5), at = puffs.attributes.position, colors = [];
    var shade = new T.Color(river ? '#abc8de' : '#d7b6ad'), light = new T.Color('#fff8de');
    for (i = 0; i < at.count; i++) {
      var dy = at.getY(i);
      col.copy(shade).lerp(light, smooth(-1, 0.35, dy + at.getX(i) * 0.23));
      colors.push(col.r, col.g, col.b);
    }
    puffs.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    var clouds = batch('sunlit-clouds', puffs, new T.MeshBasicMaterial({ vertexColors: true, fog: false }), 144);
    for (i = 0; i < 16; i++) {
      var theta = i * Math.PI / 8 - 0.11, X = Math.sin(theta), Z = -Math.cos(theta);
      var cy = 32 + 42 * r(), span = 17 + r() * 25;
      for (var j = -4; j <= 4; j++) {
        var step = j * span * .28, depth = 226 + r() * 9, size = 1 - Math.abs(j) / 5;
        var h = (4 + 13 * r()) * size;
        clouds(X * depth - Z * step, cy + h * .56, Z * depth + X * step,
          span * (.26 + .28 * size), h, span * .31, -theta);
      }
    }
    // 1회 그리기로 멀리 겹쳐 보이는 산등성이. 성문과 호렙의 꼭대기는 가리지 않는다.
    var ranges = [], bands = [], strip = [];
    for (var row = 0; row < 2; row++) {
      var rise = new T.Color(river ? '#8a7c9b' : '#ad6472');
      var mist = new T.Color(river ? '#f5dbc0' : '#fad1a6');
      for (i = 0; i <= 248; i++) {
        var angle = i * Math.PI / 124, ca = Math.cos(angle), sa = Math.sin(angle);
        var mountainHeight = 18 + 41*noise(9*ca+3*row, 9*sa+7*row) + 14*noise(28*ca,28*sa);
        var crest = mountainHeight * (row ? .68 : 1.04);
        var fold = noise(14*ca,14*sa);
        for (j = 0; j < 3; j++) {
          var radius = (row ? 245 : 314) - j * (8+fold*10), pointIndex = ranges.length / 3;
          var altitude = j === 2 ? -7 : j === 0 ? crest : crest * (.6+.18*fold);
          ranges.push(sa*radius, altitude, -ca*radius);
          col.copy(rise).lerp(mist, j === 2 ? .92 : (row ? .07 : .27) + .29*fold + .14*j);
          bands.push(col.r,col.g,col.b);
          if (i && j) strip.push(pointIndex-4,pointIndex-1,pointIndex,pointIndex-4,pointIndex,pointIndex-3);
        }
      }
    }
    var horizon = new T.BufferGeometry();
    horizon.setAttribute('position',new T.Float32BufferAttribute(ranges,3));
    horizon.setAttribute('color',new T.Float32BufferAttribute(bands,3)); horizon.setIndex(strip);
    var ridges = new T.Mesh(horizon, new T.MeshBasicMaterial({ fog:false, vertexColors:true, side:T.DoubleSide }));
    ridges.name = 'distant-ridges'; scene.add(ridges);
    r = rng(river ? 1122 : 777);
    // 바람을 타는 새 떼. 한 번에 그리며 화면 바깥에서도 같은 원호를 돈다.
    var wings = [], sweep = [];
    for (i = 0; i < 6; i++) {
      var bx = (river ? 2 : -15) + (i-3)*1.78, bz = (river ? -31 : 1) + Math.abs(i-3)*1.4;
      var by = (river ? 18.5 : 14) + Math.sin(i*2.1) * 1.4;
      for (var side = -1; side <= 1; side+=2) {
        var joint = bx+side*.4, tip = bx+side*.88;
        wings.push(bx,by,bz, joint,by+.27,bz-.04, joint,by+.12,bz+.22,
          bx,by,bz, joint,by+.12,bz+.22, bx,by-.05,bz+.25,
          joint,by+.27,bz-.04, tip,by+.09,bz+.29, joint,by+.12,bz+.22);
        [0,.14,.14,0,.14,0,.14,.54,.14].forEach(function (lift) { sweep.push(lift,i); });
      }
    }
    var birds = new T.BufferGeometry();
    birds.setAttribute('position',new T.Float32BufferAttribute(wings,3));
    birds.setAttribute('sweep',new T.Float32BufferAttribute(sweep,2));
    var feather = new T.MeshBasicMaterial({color: river ? '#45445c' : '#68424a', side:T.DoubleSide});
    feather.onBeforeCompile = function (shader) {
      shader.uniforms.breeze = clock;
      shader.vertexShader = 'uniform float breeze; attribute vec2 sweep;\n' + shader.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'float turn = breeze * .088;',
        'transformed.x += 32. * sin(turn);',
        'transformed.z += 9. * sin(turn * 2.);',
        'transformed.y += .8*sin(turn*3. + sweep.y*.4) + sweep.x * sin(breeze*4. + sweep.y);'
      ].join('\n'));
    };
    var flock = new T.Mesh(birds,feather); flock.name = 'swifts'; flock.frustumCulled = false; scene.add(flock);
    // 낱개의 그림자 맵 대신 작은 접지 그림자를 한 장의 메시로 묶는다.
    var shadowPos = [], shadowColor = [], shadowIx = [];
    function shadePatch(x,z,w,d,density) {
      var first = shadowPos.length / 3;
      shadowPos.push(x,ground.groundAt(x,z)+.009,z);
      shadowColor.push(.22,.12,.16,density);
      for (var k = 0; k < 7; k++) {
        var a = k * 2 * Math.PI / 7;
        var sx = x + w * Math.sin(a), sz = z + d * Math.cos(a);
        shadowPos.push(sx,ground.groundAt(sx,sz)+.009,sz);
        shadowColor.push(.22,.12,.16,0);
        shadowIx.push(first, first+1+k, first+1+(k+1)%7);
      }
    }
    // 바람에 휘는 풀잎과 꽃, 자갈. 기기별 그림자 해상도와 무관하게 뿌리 쪽은 짙게 둔다.
    var blades = [], tint = [], flex = [], leafColor = new T.Color(), blossom = new T.Color();
    function point(x, y, z, c, t) {
      blades.push(x, y, z); tint.push(c.r, c.g, c.b); flex.push(t);
    }
    var tips = river ? ['#e1d475', '#8fb954', '#b3cb59', '#ffdf88'] : ['#ebbd63', '#aebe63', '#f8d998', '#dfa264'];
    var base = new T.Color(river ? '#345344' : '#7e5735');
    function meadow(x, z, s, flowers) {
      var y = ground.groundAt(x,z);
      shadePatch(x,z,.57*s,.43*s,.41);
      for (var j = 0; j < 8; j++) {
        var az = j * 2.4 + r(), dx = Math.sin(az), dz = Math.cos(az), reach = s * (.14 + .32 * r());
        var w = s * (.028 + .041 * r()), h = s * (.16 + .36 * r());
        var tx = x + dx * reach, tz = z + dz * reach;
        leafColor.set(tips[(r() * 4) | 0]);
        point(x - dz*w, y-.05, z+dx*w, base, 0); point(x + dz*w, y-.05, z-dx*w, base, 0);
        point(tx, y+h, tz, leafColor, h);
        if (flowers && j < 4) {
          var petal = s * .107;
          blossom.set(flowers);
          for (var k = 0; k < 5; k++) {
            var a = k * 1.25664;
            point(tx, y+h-.022, tz, light, h);
            point(tx + Math.sin(a) * petal, y+h+.05, tz + Math.cos(a) * petal, blossom, h);
            point(tx + Math.sin(a+.98) * petal, y+h+.037, tz + Math.cos(a+.98) * petal, blossom, h);
          }
        }
      }
    }
    var stones = batch('gravel-bars', new T.OctahedronGeometry(1, 0),
      new T.MeshStandardMaterial({ flatShading: true, roughness: 1 }), 640);
    function pebble(x, z, s) {
      shadePatch(x+s*(river ? -.27 : .27),z-.24*s,2.3*s,1.62*s,.64);
      stones(x, ground.groundAt(x,z) - .025*s, z, s*1.37, s*.54, s, r()*Math.PI, ['#a1664e','#c49c76','#956c5b','#e0ad78'][Math.floor(r()*4)]);
    }
    // 작은 군락을 길 가장자리와 강둑에 모아 놓는다. 촬영 대상 주위는 비운다.
    for (i = 0; i < 98; i++) {
      var z = river ? 8.8 + r()*28 : 5 + r()*50;
      var x = river ? -30+r()*53 : washX(z)+(i%2 ? 1 : -1)*(5+r()*10);
      if (i < 20) {
        z = (river ? 15.1 : 36) + r() * (river ? 11 : 14);
        x = (river ? -3 : 2 + .29*(z-46)) + (i%2 ? 1 : -1) * (2.2 + r()*1.65);
      }
      if (river && i >= 60) { x = -68 + 152*r(); z = -21.8 - r()*6; }
      if (river && i >= 40 && i < 60) { x = -28+r()*58; z = 9.1+r()*1.8; }
      if (!river && z < 12 && Math.abs(x-7)<11) continue;
      for (j = 0; j < 5; j++) {
        var xx = x+r()*1.8-.9, zz = z+r()*1.4-.7;
        var scale = (river ? .62 : .52) + r()*.53;
        if (river && z < -19) scale *= 2.1;
        meadow(xx,zz,scale, j === 0 && i%3 ? (i%2 ? '#fff8dc' : river ? '#f35138' : '#fd7c39') : null);
        if (j < 2) pebble(xx+.25, zz, .075 + .16*r());
      }
    }
    for (i = 0; i < 42; i++) {
      z = river ? (i%2 ? 3 : -15)+r()*2 : 4 + r()*50;
      x = river ? -80 + r()*152 : washX(z)+r()*8-4;
      if (river && (Math.abs(x-34)<5 || Math.abs(x+45)<6)) continue;
      for (j = 0; j < 9; j++) pebble(x+3*r(),z+r(),(.085 + r()*.21)*(river ? 1.6 : .78));
    }
    var grass = new T.BufferGeometry();
    grass.setAttribute('position', new T.Float32BufferAttribute(blades, 3));
    grass.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
    grass.setAttribute('flex', new T.Float32BufferAttribute(flex, 1));
    var grassMat = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    grassMat.onBeforeCompile = function(shader) {
      shader.uniforms.breeze = clock;
      shader.vertexShader = 'uniform float breeze; attribute float flex;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.x += flex * .12 * sin(breeze*1.6 + position.z * .59 + position.x * .43);');
    };
    var tuft = new T.Mesh(grass, grassMat); tuft.name = 'windblown-meadow'; scene.add(tuft);
    if (river) {
      // 강물이 지나간 길에는 흐름 방향을 따라 얕은 퇴적 자국만 남긴다.
      for (i = 0; i < 125; i++) {
        var start = r()*164-86, level = r()*18-15, steps = 4 + Math.floor(r()*8);
        var phase = r()*Math.PI*2, span = .08 + r()*.38;
        for (j = 0; j <= steps; j++) {
          var rx = start + j*1.3, rz = level + .39*Math.sin(j*.44+phase);
          var width = span*Math.sin(Math.PI*j/steps), ix = shadowPos.length/3;
          for (var edge = -1; edge <= 1; edge+=2) {
            var lineZ = rz + edge*width;
            shadowPos.push(rx, ground.groundAt(rx,lineZ)+.009,lineZ);
            shadowColor.push(.31,.12,.09,edge > 0 ? .26 : .025);
          }
          if (j) shadowIx.push(ix-2,ix-1,ix,ix,ix-1,ix+1);
        }
      }
    }
    var contacts = new T.BufferGeometry();
    contacts.setIndex(shadowIx);
    contacts.setAttribute('position',new T.Float32BufferAttribute(shadowPos,3));
    contacts.setAttribute('color',new T.Float32BufferAttribute(shadowColor,4));
    var shadows = new T.Mesh(contacts, new T.MeshBasicMaterial({
      vertexColors:true, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1
    }));
    shadows.name = 'grass-and-pebble-shadows'; scene.add(shadows);
  }

  function farHills() {
    var grp = new T.Group(), r = rng(31);
    var cols = ['#B79AB0', '#A88FA6', '#C6A6A6'];
    for (var i = 0; i < 14; i++) {
      var ang = (i / 14) * Math.PI * 2 + r() * 0.3;
      if (Math.abs(ang - Math.PI * 1.5) < 0.5) continue; /* 호렙 쪽은 비워 둔다 */
      var h = 26 + r() * 30, w = 50 + r() * 45;
      /* 피라미드처럼 보이지 않게, 둥글고 낮은 바위산 덩어리로 만든다 */
      var m = new T.Mesh(new T.DodecahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: cols[i % 3], flatShading: true, roughness: 1 }));
      m.scale.set(w * (0.9 + r() * 0.5), h * 0.75, w * (0.6 + r() * 0.5));
      m.position.set(Math.cos(ang) * (195 + r() * 30), -h * 0.12, Math.sin(ang) * (195 + r() * 30) + 8);
      m.rotation.y = r() * 3;
      grp.add(m);
    }
    return grp;
  }

  function sandstoneGeometry(r) {
    var color = new T.Color();
    // 한 덩어리의 단면에서 층이 이어져, 옆에서 봐도 지층 사이에 틈이 생기지 않는다.
    var rockFaces = [], rockColors = [], sides = 9;
    var rim = Array.from({ length: sides }, function (_, i) {
      var a = (i + r() * 0.22) * Math.PI * 2 / sides;
      return [Math.cos(a) * (0.84 + r() * 0.22), r() * 0.12, Math.sin(a) * (0.84 + r() * 0.22)];
    });
    var rings = [[-0.22, 1.08], [0.28, 1], [0.36, 0.92], [0.68, 0.82], [1, 0.52]].map(function (band) {
      return rim.map(function (p) { return [p[0] * band[1] + band[0] * 0.15, band[0] + p[1] + p[0] * 0.12, p[2] * band[1]]; });
    });
    function face(a, b, c, tint) {
      rockFaces.push.apply(rockFaces, a.concat(b, c)); color.set(tint);
      for (var i = 0; i < 3; i++) rockColors.push(color.r, color.g, color.b);
    }
    ['#B27F60', '#CAA082', '#B78866', '#C19472'].forEach(function (tint, level) {
      for (var i = 0; i < sides; i++) {
        var j = (i + 1) % sides, low = rings[level], high = rings[level + 1];
        face(low[i], high[i], low[j], tint); face(low[j], high[i], high[j], tint);
      }
    });
    var top = rings[rings.length - 1];
    for (var i = 0; i < sides; i++) face(top[i], [0.1, 1.09, 0], top[(i + 1)%sides], '#D5A884');
    var rock = new T.BufferGeometry();
    rock.setAttribute('position', new T.Float32BufferAttribute(rockFaces, 3));
    rock.setAttribute('color', new T.Float32BufferAttribute(rockColors, 3)); rock.computeVertexNormals();
    return rock;
  }

  function fieldEdges(scene) {
    var r = rng(682), pose = new T.Object3D(), color = new T.Color();
    var ledges = [[-20, 32, 1.1], [17, 26, 1.35], [-27, 9, 1.6], [25, -1, 1.5], [-21, 54, 1.25], [26, 51, 1.05]];
    var bluffs = new T.InstancedMesh(sandstoneGeometry(r), new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), ledges.length * 4);
    bluffs.name = 'horeb-sandstone';
    ledges.forEach(function (ledge, group) {
      for (var i = 0; i < 4; i++) {
        var x = ledge[0] + (i - 1.5) * 2.8, z = ledge[1] + 2.4 * Math.sin(i * 1.6);
        var s = ledge[2] * (0.7 + r() * 0.55);
        pose.position.set(x, height(x, z), z); pose.rotation.set(0, r() * Math.PI, 0);
        pose.scale.set(3.6 * s, (1.25 + 1.45 * Math.sin(Math.PI * (i + 0.5) / 4)) * s, 2.35 * s);
        pose.updateMatrix(); bluffs.setMatrixAt(group * 4 + i, pose.matrix);
      }
    });
    // 산허리의 퇴적층은 이동 경계 뒤쪽에만 배치한다.
    var ridge = new T.InstancedMesh(bluffs.geometry, bluffs.material, 58);
    ridge.name = 'horeb-rock-ridges';
    var rand = rng(392);
    for (var n = 0; n < ridge.count; n++) {
      var az = (n % 22 - 10.5)*.114, d = 23 + 15 * Math.floor(n/22) + rand()*10;
      var rx = P.mountain[0] + Math.sin(az)*d, rz = P.mountain[1] + Math.cos(az)*d;
      var ry = height(rx, rz), hw = 4 + rand()*6;
      pose.position.set(rx, ry-6, rz); pose.rotation.set(.4 * rand(), az + rand() * 3.14, (rand() - .5)*.71);
      pose.scale.set(hw, 6 + rand() * 8, hw*.88); pose.updateMatrix();
      ridge.setMatrixAt(n, pose.matrix);
      ridge.setColorAt(n, color.set(n%3 ? '#bd7770' : '#a97579'));
    }
    scene.add(ridge);
    bluffs.receiveShadow = true; scene.add(bluffs);

    var stones = new T.InstancedMesh(new T.DodecahedronGeometry(1), new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), 180);
    stones.name = 'horeb-rock-banks';
    var used = 0;
    function stone(x, y, z, w, h, d, yaw, tint) {
      pose.position.set(x, y, z); pose.rotation.set(0.035, yaw, -0.055); pose.scale.set(w, h, d); pose.updateMatrix();
      stones.setMatrixAt(used, pose.matrix); stones.setColorAt(used++, color.set(tint));
    }
    // 자갈은 굽이의 한쪽에 패치로 쌓인다.
    for (var bar = 0; bar < 15; bar++) {
      var bz = 6 + bar * 3.6, side = bar % 2 ? 1 : -1;
      for (var j = 0; j < 12; j++) {
        var z = bz + (r() - 0.5) * 4, x = washX(z) + side * (0.8 + r() * 2.1);
        var radius = 0.07 + r() * 0.24;
        stone(x, height(x, z), z, radius * 1.4, radius * 0.60, radius, r() * Math.PI, j % 2 ? '#B29472' : '#967B60');
      }
    }
    stones.receiveShadow = true; scene.add(stones);

    var blades = [];
    for (var blade = 0; blade < 9; blade++) {
      var angle = blade * 2.4, dx = Math.cos(angle), dz = Math.sin(angle), reach = 0.2 + r() * 0.23;
      blades.push(-dz * 0.06, 0, dx * 0.06, dz * 0.06, 0, -dx * 0.06, dx * reach, 0.24 + r() * 0.33, dz * reach);
    }
    var grass = new T.BufferGeometry();
    grass.setAttribute('position', new T.Float32BufferAttribute(blades, 3)); grass.computeVertexNormals();
    var tufts = new T.InstancedMesh(grass, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 }), 240);
    tufts.name = 'horeb-grazing-grass';
    for (var i = 0; i < tufts.count; i++) {
      var z = 7 + r() * 46, x = washX(z) + (i % 2 ? 1 : -1) * (3 + r() * 2.3);
      if (i < 140) {
        var a = r() * Math.PI * 2, spread = Math.sqrt(r()) * 8.2;
        x = P.flock[0] + Math.cos(a) * spread; z = P.flock[1] + Math.sin(a) * spread;
      }
      pose.position.set(x, height(x, z) - 0.04, z); pose.rotation.set(0, r() * Math.PI, 0);
      pose.scale.setScalar(0.58 + r() * 0.78); pose.updateMatrix();
      tufts.setMatrixAt(i, pose.matrix);
      tufts.setColorAt(i, color.set(i % 3 ? '#A09866' : '#BBA569'));
    }
    tufts.receiveShadow = true; scene.add(tufts);
  }

  function build(scene) {
    var M = BO3D.models || {};
    scene.background = new T.Color('#F8DDAE');
    scene.fog = new T.Fog('#ffccb1', 58, 290);
    scene.add(sky());

    scene.add(farHills());
    var ground = terrain();
    scene.add(ground);
    fieldEdges(scene);
    landscape(scene, ground, false);

    var hemi = new T.HemisphereLight('#D9EEF2', '#B98A55', 0.62);
    scene.add(hemi);
    var sun = new T.DirectionalLight('#FFE9C4', 0.72);
    sun.position.set(-38, 46, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    var sc = sun.shadow.camera;
    sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 140;
    sun.shadow.bias = -0.0015;
    scene.add(sun); scene.add(sun.target);

    /* 소품 흩뿌리기 */
    var r = rng(2024), i, x, z, o;
    function clear(x, z) {
      var d = function (p, rad) { var dx = x - p[0], dz = z - p[1]; return dx * dx + dz * dz < rad * rad; };
      if (d(P.bush, 16) || d(P.start, 5) || d(P.machine, 5) || d(P.flock, 5) || d(P.mosesEnd, 2.5)) return false;
      if (P.scraps.some(function (p) { return d(p, 2.5); })) return false;
      /* 출발점에서 떨기나무까지 이어지는 길은 비워 둔다 */
      var t = (z - P.bush[1]) / (P.start[1] - P.bush[1]);
      if (t > 0 && t < 1) { var px = P.bush[0] + (P.start[0] - P.bush[0]) * t - 3 * Math.sin(t * Math.PI); if (Math.abs(x - px) < 3.2) return false; }
      return true;
    }
    function scatter(n, make, rad, minS, maxS) {
      for (i = 0; i < n; i++) {
        x = (r() * 2 - 1) * rad; z = 8 + (r() * 2 - 1) * rad;
        if (!clear(x, z) || mountain(x, z) > 1.5) continue;
        o = make(Math.floor(r() * 9999));
        if (!o) continue;
        var s = minS + r() * (maxS - minS);
        o.scale.multiplyScalar(s);
        o.position.set(x, height(x, z) - 0.05, z);
        o.rotation.y = r() * Math.PI * 2;
        scene.add(o);
      }
    }
    if (M.rock) scatter(90, M.rock, 82, 0.7, 1.9);
    if (M.shrub) scatter(110, M.shrub, 76, 0.8, 1.4);
    if (M.acacia) {
      scatter(16, M.acacia, 70, 0.9, 1.3);
      [[-9.8,31,1.18],[9.3,30.8,.95],[-13.6,28,.86],[16.2,10,1.4]].forEach(function (p,i) {
        var tree = M.acacia(849 + i);
        tree.scale.setScalar(p[2]); tree.position.set(p[0], ground.groundAt(p[0],p[1])-.06,p[1]); scene.add(tree);
      });
    }

    return { sun: sun, hemi: hemi, groundAt: ground.groundAt };
  }

  BO3D.world = { P: P, height: height, walkable: walkable, build: build, rng: rng, groundHeight: groundHeight, landscape: landscape };
})();
