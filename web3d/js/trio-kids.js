/* bible_onyou 3D 모델 — 세 친구 최온·휴·온우 (BO-TRIO-3D, 2026-12-19)
 *
 * 기준 그림: 대표 확정 원화 docs/시안/BO-TRIO-1219/Onyou-Trio-1213.webp (왼쪽 최온, 가운데 휴, 오른쪽 온우).
 * 예전 모델(models-kids.js 본문)과 반려된 R1 모델(goshen-kids.js)을 고쳐 쓰지 않고 처음부터 만들었다.
 *
 *   BO3D.models.trioKid(id, {lite}) -> { id, group, update(dt, speed), act(kind), express(name), parts, size }
 *     id: 'choeon' | 'hyu' | 'onwoo'. group 원점 = 두 발 사이 바닥, 앞 = +z, 인물의 왼쪽 = +x.
 *     update(dt, speed): speed는 group 단위(m/s). 디딘 발은 땅에서 미끄러지지 않는다.
 *     act('reach' | 'press' | 'push' | 'wave'): 짧은 몸짓. express('base' | 'smile' | 'wonder'): 표정.
 *
 * 얼굴은 정면 그림을 머리 곡면에서 직접 읽도록 UV를 투영한다. 머리 모양을 바꿔도 정면에서 본 눈·입 자리는 그대로다.
 * document가 없는 곳(노드 시험)에서는 얼굴을 칠하지 않고 피부색만 쓴다.
 */
(function () {
  'use strict';
  var T = window.THREE;
  var BO3D = window.BO3D = window.BO3D || {};
  BO3D.models = BO3D.models || {};

  var PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function sp(x, p) { return (x < 0 ? -1 : 1) * Math.pow(Math.abs(x), p); }
  function g2(x, y) { return Math.exp(-(x * x + y * y)); }
  function srgb() { var c = BO3D.models.config; return !!(c && c.srgbOutput); }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  function V(x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); }
  function M4() { return new T.Matrix4(); }
  // 이동 · 회전(XYZ, 라디안) · 크기
  function TR(x, y, z, rx, ry, rz, s) {
    var m = M4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0));
    if (s) m.scale(typeof s === 'number' ? V(s, s, s) : V(s[0], s[1], s[2]));
    m.setPosition(x || 0, y || 0, z || 0);
    return m;
  }

  var colorCache = {};
  function C(hex) {
    if (hex && hex.isColor) return hex;
    var lin = srgb(), key = hex + (lin ? 'L' : '');
    var c = colorCache[key];
    if (!c) { c = new T.Color(hex); if (lin) c.convertSRGBToLinear(); colorCache[key] = c; }
    return c;
  }
  function mixC(a, b, t) { return C(a).clone().lerp(C(b), clamp(t, 0, 1)); }

  /* ------------------------------------------------------------ 기하 누적기 */
  function Acc(lite) { this.lite = !!lite; this.p = []; this.n = []; this.c = []; this.uv = []; this.ix = []; this.m = null; this.hasUV = false; }
  Acc.prototype.at = function (m) { this.m = m || null; return this; };
  // rows×cols 격자. f(u, v, out, i, j). color: hex | Color | function(u, v, p, i, j). wrap: 열이 둘레로 이어짐. flip: 면 방향 뒤집기
  Acc.prototype.grid = function (rows, cols, f, color, wrap, flip, uvf) {
    var W = wrap ? cols : cols + 1, pts = new Array((rows + 1) * W), i, j, k = 0;
    for (i = 0; i <= rows; i++) for (j = 0; j < W; j++) {
      var o = new T.Vector3(); f(i / rows, j / cols, o, i, j);
      if (this.m) o.applyMatrix4(this.m);
      pts[k++] = o;
    }
    var P = function (a, b) { a = a < 0 ? 0 : a > rows ? rows : a; b = wrap ? (b + W) % W : (b < 0 ? 0 : b > cols ? cols : b); return pts[a * W + b]; };
    var base = this.p.length / 3, du = V(), dv = V(), n = V(), q;
    var isFn = typeof color === 'function', fixed = isFn ? null : C(color);
    for (i = 0; i <= rows; i++) for (j = 0; j < W; j++) {
      q = P(i, j);
      du.subVectors(P(i, j + 1), P(i, j - 1)); dv.subVectors(P(i + 1, j), P(i - 1, j));
      n.crossVectors(du, dv);
      if (n.lengthSq() < 1e-18) {       // 극점: 이웃 줄에서 멀어지는 쪽
        n.set(0, 0, 0);
        var nb = i === 0 ? 1 : i - 1;
        for (var jj = 0; jj < W; jj++) n.add(P(nb, jj)).sub(q);
        n.negate();
        if (n.lengthSq() < 1e-18) n.set(0, i === 0 ? -1 : 1, 0);
      } else if (flip) n.negate();
      n.normalize();
      this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z);
      var c = isFn ? C(color(i / rows, j / cols, q, i, j)) : fixed;
      this.c.push(c.r, c.g, c.b);
      if (uvf) { var t = uvf(i / rows, j / cols); this.uv.push(t[0], t[1]); this.hasUV = true; } else this.uv.push(0, 0);
    }
    for (i = 0; i < rows; i++) for (j = 0; j < (wrap ? W : cols); j++) {
      var a = base + i * W + j, b = base + i * W + (j + 1) % W, cc = b + W, d = a + W;
      if (flip) this.ix.push(a, cc, b, a, d, cc); else this.ix.push(a, b, cc, a, cc, d);
    }
    return this;
  };
  // 아래에서 위로 쌓은 고리들. ring = [y, rx, rz, cx, cz]. opt.e: 단면 지수(2 = 타원), opt.a0/a1: 열린 껍데기
  Acc.prototype.loft = function (rings, n, color, opt) {
    opt = opt || {};
    if (this.lite && n > 10) n = Math.max(9, Math.round(0.72*n));
    var ex = 2 / (opt.e || 2), a0 = opt.a0 || 0, open = opt.a1 != null, a1 = open ? opt.a1 : TAU;
    return this.grid(rings.length - 1, n, function (u, v, o, i) {
      var r = rings[i], a = a0 + (a1 - a0) * v;
      o.set((r[3] || 0) + r[1] * sp(Math.sin(a), ex), r[0], (r[4] || 0) + r[2] * sp(Math.cos(a), ex));
    }, color, !open, false);
  };
  Acc.prototype.ell = function (rx, ry, rz, color, nu, nv) {
    if (this.lite) {
      nu = Math.min(nu || 10,rx<0.025 ? 6 : 8);
      nv = Math.min(nv || 6,rx<0.025 ? 3 : 5);
    }
    return this.grid(nv || 6, nu || 10, function (u, v, o) {
      var t = -PI / 2 + PI * u, a = TAU * v, ct = Math.cos(t);
      o.set(rx * ct * Math.sin(a), ry * Math.sin(t), rz * ct * Math.cos(a));
    }, color, true);
  };
  // 둥근 상자(초타원체). e가 클수록 모서리가 각진다
  Acc.prototype.rbox = function (w, h, d, e, color, nu, nv) {
    // 마을 축척에서 2~5픽셀인 매듭, 주머니·금속 장식의 숨은 면을 줄인다.
    if (this.lite) {
      var small = Math.max(w,h,d)<0.068;
      nu = Math.min(nu || 12,small ? 6 : 8);
      nv = Math.min(nv || 6,small ? 3 : 4);
    }
    var p = 2 / (e || 6);
    return this.grid(nv || 6, nu || 12, function (u, v, o) {
      var t = -PI / 2 + PI * u, a = TAU * v, ct = sp(Math.cos(t), p);
      o.set(w / 2 * ct * sp(Math.sin(a), p), h / 2 * sp(Math.sin(t), p), d / 2 * ct * sp(Math.cos(a), p));
    }, color, true);
  };
  // 길을 따라가는 관. r(t) -> 숫자 | [옆, 두께]. up(p, t): 납작한 면이 바라볼 방향
  Acc.prototype.tube = function (pts, r, color, sides, up) {
    if (this.lite) sides = Math.min(sides || 6, typeof r==='number' && r<0.006 ? 3 : 4);
    var N = pts.length - 1, fr = [], prev = null, k;
    for (k = 0; k <= N; k++) {
      var t = V().subVectors(pts[Math.min(N, k + 1)], pts[Math.max(0, k - 1)]).normalize();
      var u = typeof up === 'function' ? up(pts[k], k / N) : (up ? up.clone() : prev ? prev.clone() : V(0, 1, 0));
      u.addScaledVector(t, -u.dot(t));
      if (u.lengthSq() < 1e-8) { u = Math.abs(t.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0); u.addScaledVector(t, -u.dot(t)); }
      u.normalize(); prev = u;
      fr.push([V().crossVectors(t, u), u]);
    }
    return this.grid(N, sides || 6, function (uu, v, o, i) {
      var rr = typeof r === 'function' ? r(uu) : r, rs = Array.isArray(rr) ? rr : [rr, rr], a = TAU * v;
      o.copy(pts[i]).addScaledVector(fr[i][0], rs[0] * Math.cos(a)).addScaledVector(fr[i][1], rs[1] * Math.sin(a));
    }, color, true, true);
  };
  Acc.prototype.empty = function () { return this.ix.length === 0; };
  Acc.prototype.mesh = function (mat) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    if (this.hasUV) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.p.length / 3 > 65000 ? new T.Uint32BufferAttribute(this.ix, 1) : new T.Uint16BufferAttribute(this.ix, 1));
    g.computeBoundingSphere();
    var m = new T.Mesh(g, mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  // 짧은 곡선: 점 몇 개를 캐트멀-롬으로 이어 n칸으로
  function curve(points, n) {
    var c = new T.CatmullRomCurve3(points.map(function (p) { return Array.isArray(p) ? V(p[0], p[1], p[2]) : p; }), false, 'centripetal');
    return c.getPoints(n);
  }

  /* ------------------------------------------------------------ 재질 */
  // 선물판의 부드러운 역광을 카메라 쪽 가장자리에 얹는다. 배경을 흐리거나
  // 별도 렌더 타깃·윤곽 메시를 만들지 않으므로 원래의 그리기 호출 수를 유지한다.
  function sunEdge(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>', [
      'float edge = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);',
      'float west = clamp(-normal.x * 0.63 + normal.y * 0.43 + 0.24, 0.0, 1.0);',
      'float lightWrap = 0.71 + 0.3 * normal.z + 0.16 * normal.y - 0.11 * normal.x;',
      'gl_FragColor.rgb *= max(lightWrap, 0.58);',
      'gl_FragColor.rgb += vec3(1.0, 0.52, 0.18) * edge * edge * west * 0.32;',
      '#include <tonemapping_fragment>'
    ].join('\n'));
  }
  // 얼굴에는 주변에서 돌아오는 빛을 한 번 더 받아 역광에서도 눈과 입의 색을 유지한다.
  function portrait(shader) {
    sunEdge(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>',[
      'float fill = smoothstep(-.65, .8, normal.z);',
      'vec3 bounce = diffuseColor.rgb * vec3(1.06,.97,.89);',
      'gl_FragColor.rgb = mix(gl_FragColor.rgb,bounce,fill*.32);',
      '#include <tonemapping_fragment>'
    ].join('\n'));
  }
  var matCache = {};
  function MAT(kind) {
    var key = kind + (srgb() ? 'L' : '');
    if (matCache[key]) return matCache[key];
    var S = T.MeshStandardMaterial, m;
    if (kind === 'cloth') m = new S({ vertexColors: true, roughness: 0.9, metalness: 0, side: T.DoubleSide });
    else if (kind === 'hair') m = new S({ vertexColors: true, roughness: 0.58, metalness: 0, side: T.DoubleSide });
    else if (kind === 'metal') m = new S({ vertexColors: true, roughness: 0.38, metalness: 0.35 });
    else if (kind === 'lens') m = new S({ color: 0xe4f2f0, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.05, depthWrite: false });
    else m = new S({ vertexColors: true, roughness: 0.8, metalness: 0 });
    if (kind !== 'lens') m.onBeforeCompile = sunEdge;
    m.name = 'trio-' + kind;
    matCache[key] = m;
    return m;
  }

  /* ------------------------------------------------------------ 인물표 (원화에서 잰 값) */
  // H: 머리 꼭대기(머리카락 제외)까지 키. 비율은 원화의 최온 : 휴 : 온우 ≈ 0.88 : 0.94 : 1 (최온은 다리를 벌리고 선 자세를 보정).
  // head: 머리 높이(정수리~턱)/H. 원화 등신: 최온 약 6, 휴 약 6.8, 온우 약 8.
  var SPEC = {
    choeon: {
      age: 10, H: 1.50, head: 0.165, hip: 0.47, sh: 0.79, ankle: 0.062,
      shape: { w: 0.88, d: 0.92, low: 0.96, cheek: 0.07, cheekZ: 0.05, jaw: 0.03, chin: 0.13, nose: 0.154, front: 0.9 },
      skin: '#F8C4A0', skinSh: '#EAA584', lip: '#C9625A',
      body: { hipW: 0.12, waistW: 0.108, chestW: 0.118, shW: 0.128, depth: 0.078, neck: 0.033, arm: 0.029, leg: 0.052 },
      hair: { base: '#43241A', root: '#2A1610', tip: '#77402A', hi: '#A8653E' },
      face: {
        eye: { x: 0.339, y: -0.116, rx: 0.207, ry: 0.142, iris: 0.128, tilt: 0.041, gaze: [0.021, 0.008], lash: true, crease: true },
        brow: { x: 0.337, y: 0.147, w: 0.373, th: 0.052, arch: 0.097, tilt: 0.049, color: '#5E3427' },
        nose: { y: -0.375, w: 0.075 },
        mouth: { kind: 'laugh', y: -0.594, w: 0.268, up: 0.124, down: 0.16 },
        blush: { x: 0.5, y: -0.407, r: 0.28, a: 0.52 },
        iris: ['#A86A3C', '#5A321C', '#2A170E']
      }
    },
    hyu: {
      age: 13, H: 1.60, head: 0.155, hip: 0.455, sh: 0.81, ankle: 0.06,
      shape: { w: 0.81, d: 0.92, low: 1.03, cheek: 0.03, cheekZ: 0.03, jaw: 0.07, chin: 0.145, nose: 0.174, front: 0.9 },
      skin: '#F3C29E', skinSh: '#E2A584', lip: '#C46A5C',
      body: { hipW: 0.14, waistW: 0.135, chestW: 0.15, shW: 0.158, depth: 0.088, neck: 0.034, arm: 0.031, leg: 0.054 },
      hair: { base: '#30201A', root: '#1E140F', tip: '#5A3C2A', hi: '#8A6044' },
      face: {
        eye: { x: 0.333, y: -0.078, rx: 0.18, ry: 0.129, iris: 0.112, tilt: 0.032, gaze: [0.035, 0.015], lash: false, crease: true },
        brow: { x: 0.346, y: 0.183, w: 0.37, th: 0.068, arch: 0.084, tilt: -0.03, color: '#3A241B' },
        nose: { y: -0.362, w: 0.081 },
        mouth: { kind: 'open', y: -0.592, w: 0.231, up: 0.085, down: 0.131 },
        blush: { x: 0.53, y: -0.43, r: 0.18, a: 0.38 },
        iris: ['#9A6236', '#4E2C18', '#22140C']
      }
    },
    onwoo: {
      age: 16, H: 1.70, head: 0.134, hip: 0.485, sh: 0.835, ankle: 0.058,
      shape: { w: 0.78, d: 0.92, low: 1.14, cheek: -0.02, cheekZ: 0.015, jaw: 0.17, chin: 0.174, nose: 0.208, front: 0.9 },
      skin: '#EEBC94', skinSh: '#DB9F7C', lip: '#B9675A',
      body: { hipW: 0.145, waistW: 0.15, chestW: 0.17, shW: 0.182, depth: 0.095, neck: 0.037, arm: 0.033, leg: 0.057 },
      hair: { base: '#1C1D2A', root: '#111119', tip: '#3A4358', hi: '#56688A' },
      face: {
        eye: { x: 0.322, y: -0.046, rx: 0.18, ry: 0.091, iris: 0.084, tilt: 0.046, gaze: [0.015, 0.01], lash: false, crease: true, almond: true },
        brow: { x: 0.343, y: 0.124, w: 0.42, th: 0.084, arch: 0.085, tilt: -0.04, color: '#1F1A20' },
        nose: { y: -0.398, w: 0.089, bridge: true },
        mouth: { kind: 'smile', y: -0.628, w: 0.257, up: 0.036, down: 0.0 },
        blush: { x: 0.5, y: -0.4, r: 0.16, a: 0.24 },
        iris: ['#8A5A36', '#43281A', '#1C120C']
      }
    }
  };

  /* ------------------------------------------------------------ 머리 모양 */
  // 단위 구 위의 점 (sx, sy, sz)를 이 인물의 머리 겉면으로 옮긴다. 원점 = 머리 가운데.
  function HeadShape(S) {
    var H = S.H, hh = S.head * H, sh = S.shape;
    this.R = hh / (1 + sh.low);            // 위 반지름. 아래(턱 쪽)는 R*low
    this.hw = this.R * sh.w; this.hd = this.R * sh.d; this.s = sh;
    this.cy = H - this.R;                  // 머리 가운데 높이(바닥 기준)
  }
  HeadShape.prototype.point = function (sx, sy, sz, out) {
    var s = this.s, R = this.R, low = sy < 0 ? -sy : 0;
    var w = 1 + s.cheek * Math.exp(-Math.pow((sy + 0.42) / 0.3, 2)) - s.jaw * sstep(0.35, 1, low);
    var x = sx * this.hw * w, y = sy * R * (sy < 0 ? s.low : 1), z = sz * this.hd * (sz > 0 ? s.front : 1);
    if (sz > 0) {
      var f = sstep(0, 0.55, sz), ax = Math.abs(sx);
      z += R * f * (s.nose * g2(sx / 0.136, (sy + 0.305) / 0.11) + 0.49 * s.nose * g2(sx / 0.115, (sy + 0.128) / 0.214) +
        0.038 * g2((ax - 0.115) / 0.064, (sy + 0.339) / 0.07) +
        0.084 * g2(sx / 0.33, (sy + 0.57) / 0.116) +
        0.034 * g2((ax - 0.39) / 0.19, (sy - 0.13) / 0.13) +
        s.cheekZ * g2((ax - 0.45) / 0.22, (sy + 0.4) / 0.22) - 0.022 * g2((ax - 0.37) / 0.13, (sy + 0.06) / 0.1) +
        0.02 * g2(sx / 0.5, (sy - 0.35) / 0.3));
      z += R * s.chin * sstep(0.55, 1, low) * f;
    }
    if (sy < -0.3 && sz < 0) z *= 1 - 0.15 * sstep(0.3, 0.9, low);      // 목덜미
    return out.set(x, y, z);
  };
  // 정면에서 본 자리 (X, Y; R 단위)의 겉면 점
  HeadShape.prototype.front = function (X, Y, out) {
    var sy = clamp(Y / (Y < 0 ? this.s.low : 1), -0.99, 0.99), sx = 0, p = out || V();
    for (var k = 0; k < 8; k++) {
      var rr = Math.sqrt(Math.max(1e-4, 1 - sy * sy));
      sx = clamp(sx, -rr * 0.99, rr * 0.99);
      var sz = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));
      this.point(sx, sy, sz, p);
      sx += (X * this.R - p.x) / (this.hw * 1.0);
      sy += (Y * this.R - p.y) / (this.R * (sy < 0 ? this.s.low : 1));
      sy = clamp(sy, -0.99, 0.99);
    }
    sz = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));
    return this.point(sx, sy, sz, p);
  };
  // 경도(앞 = 0, 인물 왼쪽 +), 위도로 본 겉면 점. lift: 가운데에서 바깥으로 늘리는 비율
  HeadShape.prototype.at = function (lon, lat, lift, out) {
    var c = Math.cos(lat), p = this.point(Math.sin(lon) * c, Math.sin(lat), Math.cos(lon) * c, out || V());
    return lift ? p.multiplyScalar(1 + lift) : p;
  };
  // p가 (머리 가운데 기준) 겉면에서 얼마나 바깥인가: 1 = 겉면
  HeadShape.prototype.rad = function (p) {
    var y = p.y / (p.y < 0 ? this.R * this.s.low : this.R);
    return Math.sqrt(p.x * p.x / (this.hw * this.hw) + y * y + p.z * p.z / (this.hd * this.hd));
  };

  /* ------------------------------------------------------------ 얼굴 그림 */
  var hasCanvas = typeof document !== 'undefined' && !!document.createElement;
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  var FACE_SPAN = 2.4;      // 정면 그림: X, Y ∈ [-1.2, 1.2] (R 단위)

  function drawFace(S, expr, FACE_PX) {
    var F = S.face, cv = canvas(FACE_PX, FACE_PX), g = cv.getContext('2d'), k = FACE_PX / FACE_SPAN, half = FACE_PX / 2;
    var X = function (x) { return half + x * k; }, Y = function (y) { return half - y * k; };
    g.lineCap = 'round'; g.lineJoin = 'round';
    function rgba(hex, a) { var c = new T.Color(hex); return 'rgba(' + Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255) + ',' + a + ')'; }
    function blob(x, y, r, col, a, sy) {
      g.save(); g.translate(X(x), Y(y)); g.scale(1, sy || 1);
      var gr = g.createRadialGradient(0, 0, 0, 0, 0, r * k);
      gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r * k, 0, TAU); g.fill(); g.restore();
    }
    // 그림자와 반사광은 실제 얼굴 굴곡을 따라 칠한다. 투영 가장자리 바깥은 민살색이다.
    g.fillStyle = S.skin; g.fillRect(0, 0, FACE_PX, FACE_PX);
    var older = S === SPEC.onwoo, girl = S === SPEC.choeon;
    blob(-0.13, -0.03, 0.73, '#FFDBA7', 0.42, 1.08);
    blob(0.04, -0.8, 0.5, '#F28D6A', 0.32, 0.62);
    blob(0, -0.87, 0.25, '#FFF0CB', 0.34, 0.6);
    [-1, 1].forEach(function (s) {
      blob(s * 0.695, -0.17, 0.24, '#A73B28', 0.38, 2.4);
      blob(s * 0.49, -0.315, 0.33, '#F16E54', girl ? 0.62 : 0.38, 0.74);
      blob(s * 0.46, -0.30, 0.185, '#FFE1BB', 0.44, 0.58);
      if (girl) {
        for (var dot = 0; dot < 6; dot++) {
          blob(s * (0.36 + 0.032 * dot), -0.345 + Math.sin(dot * 2 + s) * 0.023, 0.009 + (dot % 2) * 0.005, '#A14B28', 0.65, 1);
        }
      }
      blob(s * 0.42, 0.01, 0.36, '#8F3117', older ? 0.4 : 0.31, 0.75);
      blob(s * 0.3, 0.21, 0.26, '#FFF4CC', 0.48, 0.29);
      blob(s * 0.23, -0.085, 0.13, '#924821', 0.52, 1.48);
      blob(s * 0.19, -0.23, 0.07, '#FCA177', 0.44, 1.6);
    });
    blob(0, 0.55, 0.92, '#4D1D16', 0.57, 0.51);
    blob(-0.4, 0.36, 0.44, '#52210E', 0.5, 0.6);
    // 볼
    [-1, 1].forEach(function (s) { blob(s * F.blush.x, F.blush.y, F.blush.r, '#F07C70', F.blush.a, 0.75); });
    // 이마 위 머리 그늘, 눈 둘레 살짝 짙게
    blob(0, 0.62, 0.7, S.skinSh, 0.19, 0.45);
    [-1, 1].forEach(function (s) { blob(s * F.eye.x, F.eye.y + 0.02, F.eye.rx * 1.45, S.skinSh, 0.25, 0.8); });
    // 코: 끝 아래 그늘과 빛, 콧망울
    var n = F.nose;
    blob(0, n.y + 0.15, 0.102, '#FFF3CB', 0.75, 2.25);
    blob(0, n.y + 0.03, n.w * 2.55, '#F88150', 0.56, 0.72);
    blob(0.018, n.y - 0.015, n.w * 1.9, '#A24322', 0.55, 0.42);
    blob(-0.018, n.y + 0.058, n.w * 1.2, '#FFC897', 0.7, 0.7);
    blob(-0.022, n.y + 0.06, n.w * 0.75, '#FFF1DD', 0.9, 0.56);
    [-1, 1].forEach(function (s) {
      blob(s * n.w * 0.95, n.y + 0.044, n.w * 0.6, '#FFE2A9', 0.67, 0.56);
      blob(s * n.w * 0.87, n.y - 0.012, n.w * 0.48, '#6B2A13', 0.8, 0.42);
      blob(s * n.w * 0.81, n.y - 0.012, n.w * 0.3, '#531F0F', 0.95, 0.4);
      blob(s * F.mouth.w, F.mouth.y + 0.042, 0.085, '#BD522D', 0.55, 0.75);
    });
    blob(0, F.mouth.y - 0.06, F.mouth.w * 1.28, '#C45142', 0.52, 0.36);
    blob(-0.025, F.mouth.y - 0.087, F.mouth.w * 0.62, '#FFF3DB', 0.66, 0.18);
    blob(-.031, F.nose.y+.052, .042, '#FFF8DA',.96,.56);
    blob(.01, F.mouth.y-.109,.103, '#FFAE94',.34,.34);
    // 입
    drawMouth(g, X, Y, k, S, expr === 'smile' ? 'smile' : expr === 'wonder' ? 'o' : F.mouth.kind);
    // 눈
    [-1, 1].forEach(function (s) { drawEye(g, X, Y, k, S, s, expr); });
    // 눈썹
    var b = F.brow, lift = expr === 'wonder' ? .057 : expr === 'attentive' ? .024 : 0;
    [-1, 1].forEach(function (s) {
      var x0 = s * (b.x - b.w / 2), x1 = s * (b.x + b.w / 2), y0 = b.y + lift + b.tilt * 0.5, y1 = b.y + lift - b.tilt * 0.5;
      g.fillStyle = b.color; g.beginPath();
      g.moveTo(X(x0), Y(y0 + b.th * 0.5));
      g.quadraticCurveTo(X(s * b.x), Y(b.y + lift + b.arch + b.th * 0.55), X(x1), Y(y1 + b.th * 0.1));
      g.quadraticCurveTo(X(s * b.x), Y(b.y + lift + b.arch - b.th * 0.45), X(x0), Y(y0 - b.th * 0.5));
      g.closePath(); g.fill();
    });
    return cv;
  }

  function drawMouth(g, X, Y, k, S, kind) {
    var m = S.face.mouth, x = m.w, y = m.y;
    g.save();
    if (kind === 'smile') {
      g.strokeStyle = '#7E3B30'; g.lineWidth = 0.027 * k;
      g.beginPath(); g.moveTo(X(-x), Y(y + m.up * 0.6));
      g.quadraticCurveTo(X(0), Y(y - 0.048), X(x), Y(y + m.up * 1.26)); g.stroke();
      g.strokeStyle = 'rgba(150,70,60,.35)'; g.lineWidth = 0.012 * k;     // 입꼬리 보조개, 아랫입술
      [-1, 1].forEach(function (s) { g.beginPath(); g.arc(X(s * (x + 0.02)), Y(y + m.up * 0.6), 0.022 * k, s > 0 ? -PI * 0.2 : PI * 0.7, s > 0 ? PI * 0.3 : PI * 1.2); g.stroke(); });
      g.fillStyle = 'rgba(205,120,105,.35)'; g.beginPath(); g.ellipse(X(0), Y(y - 0.066), x * 0.45 * k, 0.012 * k, 0, 0, TAU); g.fill();
    } else if (kind === 'o') {
      g.fillStyle = '#5A1F1C'; g.beginPath(); g.ellipse(X(0), Y(y - 0.02), x * 0.42 * k, x * 0.5 * k, 0, 0, TAU); g.fill();
      g.fillStyle = '#D9727A'; g.beginPath(); g.ellipse(X(0), Y(y - 0.06), x * 0.3 * k, x * 0.22 * k, 0, 0, TAU); g.fill();
    } else {
      var up = m.up, dn = m.down, wide = kind === 'laugh' ? 0.88 : 0.77;
      // 벌린 입: 위는 살짝 웃는 곡선, 아래는 크게 둥근 곡선
      var path = function () {
        g.beginPath(); g.moveTo(X(-x), Y(y + up * 0.55));
        g.bezierCurveTo(X(-x * 0.45), Y(y + up * 0.125), X(x * 0.45), Y(y + up * 0.285), X(x), Y(y + up * 0.55));
        g.bezierCurveTo(X(x * 0.85 * wide), Y(y - dn * 1.0), X(-x * 0.85 * wide), Y(y - dn * 1.0), X(-x), Y(y + up * 0.55));
        g.closePath();
      };
      path(); g.fillStyle = '#431419'; g.fill();
      g.save(); path(); g.clip();
      g.fillStyle = '#E36C61'; g.beginPath(); g.ellipse(X(0), Y(y - dn * 0.78), x * 0.62 * k, dn * 0.405 * k, 0, 0, TAU); g.fill();    // 혀
      g.fillStyle = '#FFF9F2'; g.beginPath();                                                                                   // 윗니
      g.moveTo(X(-x), Y(y + up * 0.9)); g.lineTo(X(x), Y(y + up * 0.9)); g.lineTo(X(x * 0.81), Y(y + up * 0.07));
      g.quadraticCurveTo(X(0), Y(y - 0.058), X(-x * 0.75), Y(y + up * 0.07)); g.closePath(); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(120,45,40,.75)'; g.lineWidth = 0.012 * k; path(); g.stroke();
      g.fillStyle = 'rgba(255,220,178,.4)'; g.beginPath(); g.ellipse(X(0), Y(y - dn * 0.85), x * 0.5 * k, 0.025 * k, 0, 0, TAU); g.fill();   // 아랫입술 빛
      g.strokeStyle = 'rgba(150,70,60,.45)'; g.lineWidth = 0.012 * k;
      [-1, 1].forEach(function (s) { g.beginPath(); g.moveTo(X(s * x), Y(y + up * 0.55)); g.lineTo(X(s * (x + 0.025)), Y(y + up * 0.55 + 0.022)); g.stroke(); });
    }
    g.restore();
  }

  function drawEye(g, X, Y, k, S, s, expr) {
    var e = S.face.eye, cx = s * e.x, cy = e.y, rx = e.rx, ry = e.ry, tilt = e.tilt, iris = S.face.iris;
    if (expr === 'wonder') ry *= 1.12;
    var inner = [cx - s * rx, cy - tilt * 0.4], outer = [cx + s * rx, cy + tilt * 0.6];
    var top = e.almond ? ry * 1.25 : ry * 1.32, bot = e.almond ? ry * 0.9 : ry * 1.18;
    function shape() {
      g.beginPath(); g.moveTo(X(inner[0]), Y(inner[1]));
      g.bezierCurveTo(X(cx - s * rx * 0.55), Y(cy + top), X(cx + s * rx * 0.45), Y(cy + top * 1.02), X(outer[0]), Y(outer[1]));
      g.bezierCurveTo(X(cx + s * rx * 0.5), Y(cy - bot), X(cx - s * rx * 0.5), Y(cy - bot), X(inner[0]), Y(inner[1]));
      g.closePath();
    }
    if (expr === 'blink' || expr === 'smile') {     // 감은 눈: 웃는 반달
      g.strokeStyle = '#2A1914'; g.lineWidth = 0.03 * k;
      g.beginPath(); g.moveTo(X(inner[0]), Y(cy - 0.01));
      g.quadraticCurveTo(X(cx), Y(cy + (expr === 'smile' ? 0.07 : 0.02)), X(outer[0]), Y(cy - 0.01 + tilt * 0.4)); g.stroke();
      if (e.lash) { g.lineWidth = 0.018 * k; g.beginPath(); g.moveTo(X(outer[0]), Y(cy)); g.lineTo(X(outer[0] + s * 0.04), Y(cy + 0.02)); g.stroke(); }
      return;
    }
    var white = g.createLinearGradient(0,Y(cy + top),0,Y(cy - bot));
    white.addColorStop(0,'#956A49'); white.addColorStop(0.63,'#FFF3D8'); white.addColorStop(1,'#F0C7AD');
    shape(); g.fillStyle = white; g.fill();
    g.save(); shape(); g.clip();
    var ix = cx - s * 0.012 + e.gaze[0], iy = cy + e.gaze[1], ir = e.iris;
    if (expr === 'attentive') {
      ix += S===SPEC.choeon ? -.063 : S===SPEC.hyu ? -.029 : -.068;
      iy += S===SPEC.choeon ? .028 : S===SPEC.hyu ? -.056 : -.014;
    }
    var gr = g.createRadialGradient(X(ix), Y(iy - ir * 0.3), ir * 0.1 * k, X(ix), Y(iy), ir * k);
    gr.addColorStop(0, iris[0]); gr.addColorStop(0.58, iris[0]); gr.addColorStop(.81,iris[1]); gr.addColorStop(1, iris[2]);
    g.fillStyle = gr; g.beginPath(); g.arc(X(ix), Y(iy), ir * k, 0, TAU); g.fill();
    g.fillStyle = '#140C08'; g.beginPath(); g.arc(X(ix), Y(iy + ir * 0.04), ir * 0.493 * k, 0, TAU); g.fill();
    var sh = g.createLinearGradient(0, Y(cy + top), 0, Y(cy + top * 0.1));      // 윗눈꺼풀 그늘
    sh.addColorStop(0, 'rgba(70,40,30,.55)'); sh.addColorStop(1, 'rgba(70,40,30,0)');
    g.fillStyle = sh; g.fillRect(X(cx - rx * 1.2), Y(cy + top * 1.1), rx * 2.4 * k, top * k);
    g.fillStyle = '#FFFFFF';                                                     // 빛 둘 (두 눈 모두 왼쪽 위에서 빛을 받는다)
    g.beginPath(); g.ellipse(X(ix - ir * 0.38), Y(iy + ir * 0.4), ir * 0.224 * k, ir * 0.259 * k, -0.4, 0, TAU); g.fill();
    g.beginPath(); g.arc(X(ix + ir * 0.42), Y(iy - ir * 0.42), ir * 0.131 * k, 0, TAU); g.fill();
    g.restore();
    // 윗눈꺼풀 선 (바깥으로 갈수록 두껍다)
    g.fillStyle = '#24150F';
    g.beginPath(); g.moveTo(X(inner[0]), Y(inner[1] + 0.005));
    g.bezierCurveTo(X(cx - s * rx * 0.55), Y(cy + top + 0.004), X(cx + s * rx * 0.45), Y(cy + top * 1.02 + 0.006), X(outer[0] + s * 0.012), Y(outer[1] + 0.01));
    g.lineTo(X(outer[0] + s * (e.lash ? 0.05 : 0.02)), Y(outer[1] + (e.lash ? 0.045 : 0.018)));
    g.bezierCurveTo(X(cx + s * rx * 0.5), Y(cy + top * 1.02 + 0.045), X(cx - s * rx * 0.55), Y(cy + top + 0.035), X(inner[0] - s * 0.005), Y(inner[1] + 0.02));
    g.closePath(); g.fill();
    if (e.lash) {       // 속눈썹 세 가닥
      g.strokeStyle = '#24150F'; g.lineWidth = 0.014 * k;
      for (var lash = 0; lash < 5; lash++) {
        var t = 0.68 + lash * 0.068;
        var bx = cx + s * rx * t, by = cy + ry * (1.025 - t*t*0.84);
        g.beginPath(); g.moveTo(X(bx), Y(by));
        g.quadraticCurveTo(X(bx + s * 0.03), Y(by + 0.006), X(bx + s * 0.045), Y(by + 0.041));g.stroke();
      }
    }
    // 아랫눈꺼풀, 쌍꺼풀
    g.strokeStyle = 'rgba(90,50,40,.5)'; g.lineWidth = 0.01 * k;
    g.beginPath(); g.moveTo(X(cx - s * rx * 0.2), Y(cy - bot * 0.737)); g.quadraticCurveTo(X(cx + s * rx * 0.55), Y(cy - bot * 0.7), X(outer[0]), Y(outer[1] - 0.005)); g.stroke();
    if (e.crease) {
      g.strokeStyle = 'rgba(120,62,48,.55)'; g.lineWidth = 0.011 * k;
      g.beginPath(); g.moveTo(X(cx - s * rx * 0.4), Y(cy + top * 0.8 + 0.043)); g.quadraticCurveTo(X(cx + s * rx * 0.2), Y(cy + top * 0.87 + 0.066), X(cx + s * rx * 0.95), Y(outer[1] + 0.06)); g.stroke();
    }
  }

  // 뒤통수를 UV 경계에 모아 얼굴 그림이 뒷면에 비치지 않게 한다.
  // 표정이 바뀌어도 CPU에서 매번 구면 이미지를 다시 그릴 필요가 없다.
  var texCache = {};
  function faceMap(id, S, expr, lite) {
    if (!hasCanvas) return null;
    var key = id + '|' + expr + '|' + (lite ? 1 : 0) + '|' + (srgb() ? 1 : 0);
    if (texCache[key]) return texCache[key];
    var tex = new T.CanvasTexture(drawFace(S, expr, lite ? 320 : 512));
    tex.anisotropy = 4;
    if (srgb()) tex.encoding = T.sRGBEncoding;
    texCache[key] = tex;
    return tex;
  }

  /* ------------------------------------------------------------ 머리카락 */
  // 묶음 하나: (경도, 위도, 들뜸) 열쇠점을 이어 머리 곡면을 따라 흐르고, drop이 있으면 거기서 아래로 떨어진다.
  function clump(acc, head, keys, o, cols, rnd) {
    var ctrl = keys.map(function (k) { return V(k[0], k[1], k[2]); });
    var par = ctrl.length > 2 ? new T.CatmullRomCurve3(ctrl, false, 'centripetal').getPoints(o.n || 8) : [ctrl[0], ctrl[0].clone().lerp(ctrl[1], 0.5), ctrl[1]];
    var pts = par.map(function (q) { return head.at(q.x, q.y, q.z); });
    if (o.drop) {
      var last = pts[pts.length - 1], prev = pts[pts.length - 2], out = V(last.x, 0, last.z).normalize(), m = o.drop.n || 5;
      var y0 = last.y, y1 = o.drop.y, ph = rnd() * TAU, wv = o.drop.wave || 0;
      var lean = V().subVectors(last, prev); lean.y = 0;
      for (var k = 1; k <= m; k++) {
        var t = k / m, p = last.clone();
        p.y = lerp(y0, y1, t);
        p.addScaledVector(out, (o.drop.flare || 0) * t * t + Math.sin(ph + t * 5) * wv * t);
        p.addScaledVector(lean, 0.6 * t * (1 - t));
        pts.push(p);
      }
      if (o.drop.curl) {
        var tip = pts[pts.length - 1].clone().addScaledVector(out, o.drop.curl).add(V(0, o.drop.curl * (o.drop.up == null ? 0.7 : o.drop.up), 0));
        pts.push(tip);
      }
    }
    if (o.flick) {
      var e = pts[pts.length - 1], f = Array.isArray(o.flick) ? V(o.flick[0], o.flick[1], o.flick[2]) : V(e.x, 0, e.z).normalize().multiplyScalar(o.flick).add(V(0, o.flick * 0.6, 0));
      pts.push(e.clone().add(f));
    }
    // 두상의 굴곡을 머리 끝까지 이어 급격한 모서리가 생기지 않게 한다.
    if (o.drop || o.flick) {
      var smooth = pts.slice();
      for (var si = 1; si < pts.length - 1; si++) {
        smooth[si] = pts[si].clone().multiplyScalar(0.6).addScaledVector(pts[si-1], 0.2).addScaledVector(pts[si+1], 0.2);
      }
      pts = smooth;
    }
    strand(acc, pts, o.w, o.th, cols, rnd, o.taper);
  }
  function strand(acc, pts, w, th, cols, rnd, taper) {
    var j = 0.86 + rnd() * 0.31, hiPos = 0.28 + rnd() * 0.17, tp = taper || 1;
    acc.tube(pts, function (t) {
      var f = Math.pow(1 - Math.pow(t, 1.68 * tp), 0.88) * (0.6 + 0.43 * Math.sin(PI * Math.min(0.94, t * 1.37)));
      return [w * f + 0.00023, th * f + 0.00024];
    }, function (u, v) {
      // 다발 중심의 가는 반사 띠와 양 끝의 깊은 음영
      var glint = g2((u - hiPos - 0.092 * Math.cos(v * TAU)) / 0.185, 0);
      var c = mixC(cols.root, cols.base, sstep(0, 0.3, u)).lerp(C(cols.tip), sstep(0.55, 1, u) * 0.32);
      c.lerp(C(cols.hi), (0.127 + 0.427 * glint) * Math.pow(Math.max(0, Math.sin(v * TAU)), 2));
      return c.multiplyScalar(j * (0.731 + 0.389 * Math.sin(TAU * v)));
    }, 5, function (p) { return V(p.x, p.y * 0.6, p.z).normalize(); });
  }
  // 머리 모양 덮개: 위도 latMin(lon) 위를 덮는다
  function scalp(acc, head, latMin, cols, lite, lift) {
    var nu = lite ? 22 : 36, nv = lite ? 7 : 11;
    acc.grid(nv, nu, function (u, v, o) {
      var lon = -PI + TAU * v, lat = lerp(latMin(lon), PI / 2, u);
      head.at(lon, lat, (lift || 0.03) + 0.02 * u, o);
    }, function (u) { return mixC(cols.root, cols.base, 0.25 + 0.5 * u); }, true, false);
  }

  function buildHair(id, S, head, lite) {
    var acc = new Acc(lite), cols = S.hair, rnd = rng({ choeon: 11, hyu: 23, onwoo: 37 }[id]), R = head.R, k = lite ? 0.55 : 1;
    var cnt = function (n) { return Math.max(4, Math.round(n * k)); }, D = DEG, i, n;
    var J = function (a) { return (rnd() - 0.5) * 2 * a; };
    if (id === 'choeon') {
      // 턱 아래에서 끝나는 물결 단발. 가르마는 왼쪽(+x) 위, 머리핀도 그쪽. 끝은 바깥으로 살짝 뻗친다.
      scalp(acc, head, function (lon) { var a = Math.abs(lon); return lerp(48, -6, sstep(0.25, 1.35, a)) * D - sstep(2.0, PI, a) * 30 * D; }, cols, lite, 0.03);
      // 귀 뒤의 머리 안쪽. 겉 가닥의 간격 사이로 빈 하늘이 보이지 않도록 한다.
      acc.loft([[-0.848*R,0.87*R,0.88*R,0,-0.105*R],
        [-0.689*R,1.02*R,0.99*R,0,-0.056*R],[-0.352*R,0.962*R,1*R],
        [0.005*R,0.966*R,0.984*R],[0.358*R,0.902*R,0.924*R]],lite ? 18 : 28,
        function(u){return mixC(cols.root,cols.base,u*0.78);},{a0:1.04,a1:TAU-1.04});
      var part = 0.18;
      n = cnt(46);
      for (i = 0; i < n; i++) {       // 옆과 뒤: 가르마·정수리에서 곡면을 따라 내려와 아래로 떨어진다
        var lon = -PI + TAU * (i + 0.5 + J(0.3)) / n, a = Math.abs(lon), back = sstep(1.6, PI, a);
        if (a < 0.95) continue;
        var side = lon > 0 ? 1 : -1, lift = 0.17 + rnd() * 0.11;
        var r0 = lon > -0.2 && lon < 1.6 ? [part + 0.1 * side, 74 * D] : [lerp(lon * 0.4, PI * side, back * 0.6), 82 * D];
        var keys = [[r0[0], r0[1], 0.04], [lerp(r0[0], lon, 0.6), 50 * D, lift * 0.75], [lon, 12 * D, lift], [lon + J(0.04), -8 * D, lift * 1.15]];
        var yEnd = -R * (0.84 + 0.12 * back) + J(0.06 * R);
        clump(acc, head, keys, { n: 8, w: R * (0.32 + rnd() * 0.08), th: R * 0.075, drop: { y: yEnd, n: lite ? 3 : 5, flare: R * (0.11 + rnd() * 0.18), wave: R * 0.09, curl: R * (0.104 + rnd() * 0.05), up: 0.65 }, taper: 2.4 }, cols, rnd);
      }
      n = cnt(16);
      for (i = 0; i < n; i++) {       // 얼굴 옆을 감싸는 앞쪽 옆머리 (귀 앞으로 턱까지)
        var s2 = i % 2 ? 1 : -1, l2 = s2 * lerp(0.765, 1.12, rnd());
        var keys2 = [[part + 0.05 * s2, 72 * D, 0.04], [l2 * 0.85, 42 * D, 0.1], [l2, 8 * D, 0.12 + rnd() * 0.05], [l2 * 1.04, -14 * D, 0.13]];
        clump(acc, head, keys2, { n: 8, w: R * 0.24, th: R * 0.055, drop: { y: -R * (0.82 + rnd() * 0.15), n: 4, flare: R * 0.12, wave: R * 0.04, curl: R * 0.04, up: 0.5 } }, cols, rnd);
      }
      n = cnt(24);
      for (i = 0; i < n; i++) {       // 앞머리: 가르마에서 이마로, 오른쪽(-x)으로 쓸려 눈썹 바로 위에서 끝난다
        var u = (i + 0.5) / n, l3 = lerp(-0.7, 0.85, u), toLeft = l3 > part, tipLat = lerp(13, 27, rnd()) * D + 16 * D * sstep(0.45, 1, Math.abs(l3 - 0.1) / 0.8);
        var sw3 = toLeft ? 0.1 : -0.34 - 0.16 * rnd();
        var keys3 = [[part + J(0.06), lerp(74, 80, rnd()) * D, 0.05], [lerp(part, l3, 0.5), 62 * D, 0.12], [l3 + sw3 * 0.4, 42 * D, 0.1], [l3 + sw3, tipLat, 0.06]];
        clump(acc, head, keys3, { n: 8, w: R * (0.17 + rnd() * 0.05), th: R * 0.045, flick: [-R * 0.08, -R * 0.08, R * 0.026] }, cols, rnd);
      }
      n = cnt(6);
      for (i = 0; i < n; i++) {       // 정수리와 옆에 살짝 뜬 잔머리 (머리 모양 안에서)
        var l4 = (i % 2 ? 1 : -1) * lerp(0.9, 2.4, rnd()), keys4 = [[l4 * 0.6, 70 * D, 0.06], [l4 * 0.9, 50 * D, 0.2], [l4, 34 * D, 0.27 + rnd() * 0.06]];
        clump(acc, head, keys4, { n: 6, w: R * 0.07, th: R * 0.018, flick: [0, R * 0.04, 0] }, cols, rnd);
      }
    } else if (id === 'hyu') {
      // 헝클어진 짧은 머리. 앞머리가 안경 위까지, 끝이 여기저기 뻗친다. 귀는 보인다.
      scalp(acc, head, function (lon) { var a = Math.abs(lon); return lerp(44, 4, sstep(0.3, 1.45, a)) * D - sstep(1.9, PI, a) * 40 * D; }, cols, lite, 0.05);
      var crown = [PI * 0.9, 70 * D];
      n = cnt(56);
      for (i = 0; i < n; i++) {       // 옆과 뒤: 정수리 소용돌이에서 흩어진다
        var lh = -PI + TAU * (i + 0.5 + J(0.4)) / n, ah = Math.abs(lh);
        if (ah < 0.75) continue;
        var endLat = (ah > 1.2 && ah < 2.0 ? 16 : ah > 2.4 ? -34 : 0) * D + J(8 * D), lift = 0.14 + rnd() * 0.12;
        var keysH = [[lerp(lh, crown[0] * (lh > 0 ? 1 : -1), 0.35), 74 * D + J(6 * D), 0.06], [lh + J(0.2), lerp(74 * D, endLat, 0.5), lift + 0.06], [lh + J(0.25), endLat, lift]];
        var fh = R * (0.035 + rnd() * 0.057), out = rnd();
        clump(acc, head, keysH, { n: 6, w: R * (0.19 + rnd() * 0.07), th: R * 0.06, flick: out < 0.55 ? fh : [J(fh), fh * (out < 0.8 ? 0.9 : -0.3), J(fh)] }, cols, rnd);
      }
      n = cnt(20);
      for (i = 0; i < n; i++) {       // 앞머리: 정수리에서 이마로, 끝이 갈라져 뻗친다
        var uh = (i + 0.5) / n, lf = lerp(-0.95, 0.95, uh), sw = (rnd() < 0.5 ? -1 : 1) * (0.15 + rnd() * 0.2);
        var tl = lerp(14, 26, rnd()) * D + 10 * D * sstep(0.5, 0.95, Math.abs(lf));
        var keysF = [[lf * 0.4 + J(0.1), 82 * D, 0.07], [lf * 0.75, 60 * D, 0.2 + rnd() * 0.07], [lf + sw * 0.5, 38 * D, 0.14], [lf + sw, tl, 0.08]];
        var fl = [sw * R * 0.25, R * (rnd() < 0.4 ? 0.08 : 0.0), R * 0.06];
        clump(acc, head, keysF, { n: 8, w: R * (0.16 + rnd() * 0.06), th: R * 0.05, flick: fl }, cols, rnd);
      }
      n = cnt(16);
      for (i = 0; i < n; i++) {       // 정수리의 부푼 덩어리와 삐친 가닥
        var lt = J(PI), keysT = [[lt, 74 * D, 0.08], [lt * 0.9 + J(0.3), 70 * D, 0.24 + rnd() * 0.08], [lt * 0.8 + J(0.5), 52 * D + J(10 * D), 0.3 + rnd() * 0.12]];
        clump(acc, head, keysT, { n: 6, w: R * (0.12 + rnd() * 0.07), th: R * 0.04, flick: [J(R * 0.1), R * (0.02 + rnd() * 0.08), J(R * 0.1)] }, cols, rnd);
      }
    } else {
      // 이마에서 위로 세워 오른쪽(-x)으로 넘긴 검은 머리. 옆과 뒤는 짧다.
      scalp(acc, head, function (lon) { var a = Math.abs(lon); return lerp(40, 2, sstep(0.3, 1.45, a)) * D - sstep(1.9, PI, a) * 42 * D; }, cols, lite, 0.04);
      // 가르마는 인물 왼쪽(+x) 위. 거기서 머리가 부풀어 올랐다가 이마를 가로질러 오른쪽(-x) 눈썹 쪽으로 흘러내린다.
      var partO = 0.55;
      n = cnt(24);
      for (i = 0; i < n; i++) {       // 앞머리: 가르마 → 정수리 앞에서 부풀고 → 이마 왼쪽 위로 비스듬히
        var uq = (i + 0.5) / n, vol = 0.2 + 0.1 * Math.sin(PI * uq) + rnd() * 0.05;
        var keysQ = [[partO + J(0.05), lerp(82, 64, uq) * D, 0.05], [lerp(0.32, -0.45, uq), lerp(70, 54, uq) * D, vol],
          [lerp(0.05, -0.9, uq) + J(0.06), lerp(44, 32, uq) * D, vol * 0.7], [lerp(-0.12, -1.22, uq) + J(0.08), lerp(22, 6, uq) * D + J(4 * D), 0.09]];
        clump(acc, head, keysQ, { n: 10, w: R * (0.24 + rnd() * 0.07), th: R * 0.065, flick: [-R * 0.05, -R * 0.03, R * 0.015] }, cols, rnd);
      }
      n = cnt(5);
      for (i = 0; i < n; i++) {       // 이마로 흘러내린 가는 가닥
        var lr = lerp(-0.45, 0.0, (i + rnd()) / n);
        clump(acc, head, [[lr + 0.35, 58 * D, 0.1], [lr + 0.1, 44 * D, 0.16], [lr - 0.08, 28 * D, 0.1], [lr - 0.2, 14 * D + J(4 * D), 0.06]], { n: 8, w: R * 0.11, th: R * 0.03 }, cols, rnd);
      }
      n = cnt(10);
      for (i = 0; i < n; i++) {       // 가르마 왼쪽: 짧게 옆으로 눕고 이마 왼쪽은 드러난다
        var ul = (i + 0.5) / n;
        clump(acc, head, [[partO + 0.05 + J(0.03), lerp(80, 66, ul) * D, 0.05], [lerp(0.8, 1.2, ul), lerp(58, 44, ul) * D, 0.15], [lerp(1.05, 1.45, ul) + J(0.05), lerp(30, 10, ul) * D, 0.1]],
          { n: 8, w: R * (0.22 + rnd() * 0.05), th: R * 0.055, flick: [R * 0.02, -R * 0.02, 0] }, cols, rnd);
      }
      n = cnt(40);
      for (i = 0; i < n; i++) {       // 정수리·옆·뒤: 짧게 뒤와 아래로 눕는다
        var lb = -PI + TAU * (i + 0.5 + J(0.3)) / n, ab = Math.abs(lb);
        if (ab < 0.8) continue;
        var endB = (ab < 1.9 ? -2 : -30) * D + J(5 * D);
        var keysB = [[lb * 0.8, 78 * D, 0.06], [lb, lerp(78 * D, endB, 0.5), 0.14 + 0.04 * sstep(1.9, PI, ab)], [lb + J(0.08) - 0.12, endB, 0.07]];
        clump(acc, head, keysB, { n: 6, w: R * (0.22 + rnd() * 0.05), th: R * 0.05 }, cols, rnd);
      }
    }
    // 가르마의 높이·휘어지는 방향을 인물별로 조각한다. 머리띠처럼 수평으로 잘리지 않게
    // 귀 뒤와 이마에 가는 잔가닥을 더하되 모발 전체가 기존 단일 메시를 공유한다.
    function lock(keys, w, th, glint) {
      var pts = curve(keys.map(function (p) { return V(p[0]*R,p[1]*R,p[2]*R); }), lite ? 5 : 10);
      strand(acc, pts, w*R, th*R, cols, rnd, 1.12);
      if (glint && !lite) {
        var seam = pts.map(function (p, i) {
          var u = i / (pts.length - 1);
          return p.clone().addScaledVector(V(p.x, p.y * 0.38, p.z).normalize(), R*th*0.9*(1-u*u));
        });
        acc.tube(seam, function (u) { return 0.00014 + 0.00072 * Math.sin(PI*u); }, mixC(cols.hi,cols.base,0.44), 3);
      }
    }
    if (id === 'choeon') {
      for (i=0;i<(lite ? 5 : 8);i++) {
        var u5=i/8;
        lock([[0.12,1.03,0.23], [-0.11-u5*0.26,0.96,0.5],[-0.73,0.45+u5*0.22,0.77-u5*0.38],
          [-0.92-u5*0.21,0.03,0.72-u5*0.3],[-1.16-u5*0.12,-0.46+u5*0.21,0.64-u5*0.36],
          [-1.13-u5*0.32,-0.78+u5*0.36,0.65-u5*0.38],[-1.01-u5*0.52,-0.84+u5*0.51,0.69-u5*0.34]],
          0.14+u5*0.037,0.066,i%2===1);
      }
      lock([[0.08,1,0.2],[-0.21,1.03,0.47],[-0.66,0.79,0.58],[-0.98,0.42,0.48],[-1.27,0.25,0.41],[-1.43,0.31,0.28]],0.068,0.043,true);
      lock([[0.07,1.04,0.23],[-0.06,1.14,0.3],[-0.28,1.11,0.41],[-0.64,0.8,0.54]],0.052,0.023,true);
      lock([[0.08,1,0.29],[-0.11,0.82,0.68],[-0.13,0.52,0.84],[-0.019,0.29,0.927],[0.102,0.207,0.954]],0.096,0.043,true);
      lock([[0.16,1.01,0.37],[0.28,0.83,0.72],[0.48,0.59,0.765],[0.64,0.39,0.766],[0.78,0.28,0.704]],0.103,0.055,true);
      lock([[0.27,1.01,0.23],[0.68,0.71,0.46],[0.98,0.17,0.36],[1.17,-0.27,0.4],[1.22,-0.59,0.34],[1.12,-0.82,0.38]],0.131,0.046,true);
    } else if (id === 'hyu') {
      lock([[-0.04,0.99,0.32],[-0.24,1.23,0.2],[-0.455,1.16,0.3],[-0.45,0.91,0.47],[-0.29,0.78,0.74]],0.11,0.071,true);
      lock([[-0.18,0.95,0.33],[-0.14,1.21,0.315],[0.05,1.32,0.31],[0.24,1.25,0.42]],0.052,0.042,true);
      for(i=-1;i<=1;i+=2) {
        lock([[i*0.07,1.09,0.21],[i*0.47,1.01,0.44],[i*0.72,0.73,0.56],[i*0.98,0.57,0.39],[i*1.11,0.63,0.18]],0.18,0.091,true);
        lock([[i*0.23,1.04,0.39],[i*0.55,0.79,0.76],[i*0.82,0.47,0.63],[i*1.06,0.39,0.31],[i*1.22,0.45,0.1]],0.14,0.068,true);
        lock([[i*0.49,0.68,0.65],[i*0.795,0.51,0.7],[i*0.97,0.35,0.53],[i*1.05,0.25,0.41],[i*1.1,0.09,0.37]],0.121,0.06,false);
      }
      lock([[-0.32,1.06,0.41],[-0.29,0.76,0.81],[-0.15,0.49,0.94],[0.004,0.26,0.981],[-0.02,0.067,1.02]],0.165,0.081,true);
      lock([[-0.16,1.07,0.47],[0.136,0.91,0.769],[0.25,0.48,0.967],[0.19,0.24,1.014]],0.149,0.065,true);
    } else {
      for(i=0;i<(lite ? 5 : 8);i++) {
        var u6 = i / 8;
        lock([[0.16,0.81,0.51],[-0.08,1.16-u6*0.24,0.515+u6*0.2],[-0.52,1.067-u6*0.43,0.465+u6*0.35],
          [-0.79,0.735-u6*0.41,0.405+u6*0.28],[-0.939,0.474-u6*0.35,0.36+u6*0.184],[-1.02,0.536-u6*0.55,0.29]],
          0.16,0.072,i%2===1);
      }
      lock([[0.14,0.92,0.51],[-0.143,1.028,0.67],[-0.292,0.71,0.836],[-0.22,0.411,0.952],[-0.035,0.227,0.965],[0.068,0.155,0.99]],0.145,0.071,true);
      lock([[0.08,1.06,0.6],[-0.1,0.815,0.826],[-0.125,0.55,0.91],[-0.047,0.33,0.979],[0.095,0.226,0.971]],0.065,0.043,true);
      for(i=0;i<4;i++) {
        var u7=i/4;
        lock([[0.09,0.83,0.61],[0.35,1.028-u7*0.27,0.564+u7*0.15],[0.66,0.8-u7*0.29,0.55+u7*0.12],[0.88,0.48-u7*0.35,0.29],[0.92,0.357-u7*0.39,0.12]],0.126,0.072, i===1);
      }
    }
    if (id !== 'choeon') {
      var sideSweep = id==='hyu' ? 0.967 : 0.918;
      acc.loft([[-R*0.61,0.64*R,0.833*R],[-R*0.336,R*sideSweep*0.879,R*0.979],
        [-R*0.119,R*sideSweep,R*0.993],[R*0.32,R*sideSweep,R*0.927]],lite ? 16 : 26,
        function(u){return mixC(cols.root,cols.base,u*0.68);},{a0:1.72,a1:TAU-1.72});
      for (i=-1;i<=1;i+=2) {
        lock([[i*0.66,0.46,0.58],[i*0.801,0.222,0.425],[i*0.881,0.032,0.322],[i*0.92,-0.152,0.244]],0.143,0.061,false);
        lock([[i*0.79,0.36,0.331],[i*0.87,0.23,0.391],[i*0.919,0.018,0.317],[i*0.886,-0.23,0.341]],0.129,0.044,false);
        for (var l=0;l<(lite?2:3);l++) {
          var d = l*0.074, s8 = sideSweep-d*0.86;
          lock([[i*s8*0.831,0.478,-0.179-d],[i*s8,0.236,-0.207-d],[i*s8,0.024,-0.297-d],
            [i*s8*0.971,-0.231,-0.351-d],[i*s8*0.864,-0.412,-0.352-d],[i*s8*0.715,-0.504-d,-0.423-d]],
            0.138,0.065, l===0);
        }
      }
    }
    return acc;
  }

  /* ------------------------------------------------------------ 인물 만들기 */
  function makeTrioKid(id, opt) {
    if (!SPEC[id]) id = 'choeon';
    opt = opt || {};
    var S = SPEC[id], lite = !!opt.lite, B = S.body, H = S.H;
    var head = new HeadShape(S), R = head.R;
    var ank = S.ankle * H, hipY = S.hip * H, legLen = hipY - ank, thigh = legLen * 0.5, shin = legLen - thigh;
    var shY = S.sh * H, chinY = head.cy - R * S.shape.low;
    var waistY = hipY + 0.085 * H, pivotY = hipY + 0.06 * H;
    var q = lite ? 0.6 : 1, nn = function (x) { return Math.max(5, Math.round(x * q)); };

    var group = new T.Group(); group.name = 'trio-' + id;
    var rig = new T.Group(); group.add(rig);
    var parts = { id: id, feet: [], hands: [], props: {} };

    /* ---- 몸통 단면: y에서의 [반폭, 반두께] ---- */
    var torsoRings = [
      [hipY - 0.055 * H, B.hipW * 0.62, B.depth * 0.7],
      [hipY - 0.02 * H, B.hipW * 0.94, B.depth * 0.92],
      [hipY + 0.03 * H, B.hipW, B.depth * 0.96],
      [waistY, B.waistW, B.depth * 0.9],
      [lerp(waistY, shY, 0.5), B.chestW * 0.98, B.depth],
      [shY - 0.045 * H, B.chestW * 1.02, B.depth * 0.98],
      [shY - 0.012 * H, B.shW * 0.96, B.depth * 0.86],
      [shY + 0.012 * H, B.shW * 0.72, B.depth * 0.66],
      [shY + 0.028 * H, B.neck * 1.35, B.neck * 1.25]
    ];
    function ringAt(y, rings) {
      rings = rings || torsoRings;
      for (var k = 0; k < rings.length - 2 && y > rings[k + 1][0]; k++);
      var a = rings[k], b = rings[k + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), e = t * t * (3 - 2 * t);
      return [lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
    }
    // 단면을 부드럽게 촘촘히
    function fine(rings, per) {
      var out = [];
      for (var k = 0; k < rings.length - 1; k++) for (var s = 0; s < per; s++) {
        var t = s / per, y = lerp(rings[k][0], rings[k + 1][0], t), r = ringAt(y, rings);
        out.push([y, r[0], r[1]]);
      }
      out.push(rings[rings.length - 1].slice());
      return out;
    }
    function scaleRings(rings, sx, sz, add) { return rings.map(function (r) { return [r[0], r[1] * sx + add, r[2] * sz + add]; }); }
    function between(rings, y0, y1) {
      var out = rings.filter(function (r) { return r[0] > y0 && r[0] < y1; });
      var a = ringAt(y0, rings), b = ringAt(y1, rings);
      return [[y0, a[0], a[1]]].concat(out, [[y1, b[0], b[1]]]);
    }

    /* ---- 골반(바지) ---- */
    var pelvis = new Acc(lite);
    var pantsCol = { choeon: '#4D5B78', hyu: '#AD8650', onwoo: '#BFA27A' }[id];
    var pantsSh = { choeon: '#3C4862', hyu: '#94703F', onwoo: '#A68B64' }[id];
    var pRings = fine(between(torsoRings, hipY - 0.06 * H, waistY + 0.01 * H), 3).map(function (r) { return [r[0], r[1] * 1.04, r[2] * 1.04]; });
    pelvis.loft(pRings, nn(16), function (u, v, p) { return p.y > waistY - 0.012 * H ? pantsSh : pantsCol; }, { e: 2.3 });
    if (id !== 'choeon') {   // 허리띠 고리 자리
      pelvis.loft([[waistY - 0.016 * H, B.waistW * 1.06, B.depth * 0.923], [waistY - 0.002 * H, B.waistW * 1.07, B.depth * 0.928]], nn(16), id === 'hyu' ? '#6E5634' : '#5A3E2A', { e: 2.3 });
    }
    var pelvisMesh = pelvis.mesh(MAT('body')); rig.add(pelvisMesh);

    /* ---- 윗몸 ---- */
    // 미리 구운 접촉 음영. 장면마다 그림자 설정이 달라도 턱밑·겨드랑이·소매 선을 유지한다.
    function fold(side, radius, depth, rings, sides, color, bias) {
      side.grid(rings.length - 1, nn(sides), function (u, v, o, i) {
        var r = rings[i], a = TAU * v, edge = Math.sin(u * PI);
        var swing = edge * radius * (0.046 * Math.cos(a * 3 + bias + u * 3) + 0.052 * Math.sin(5 * a - u * 4));
        o.set((r[1] * radius + swing) * Math.sin(a),
          r[0] + radius * edge * (0.26 * Math.cos(a + bias + u * 3) + 0.07 * Math.sin(a * 2 + u * 8)),
          (r[1] * depth + swing) * Math.cos(a));
      }, function (u,v,p,i) {
        return C(color).clone().multiplyScalar(rings[i][2] * (0.91 + 0.12 * Math.sin(v * TAU * 3.0 + bias + u * 3)));
      }, true);
    }
    var chest = new T.Group(); chest.position.set(0, pivotY, 0); rig.add(chest);
    var torso = new Acc(lite), shell = new Acc(lite), metal = new Acc(lite);
    var teeCol = { choeon: '#F2BE3A', hyu: '#EFE6D3', onwoo: '#F1EADC' }[id];
    var tRings = fine(between(torsoRings, waistY - 0.03 * H, torsoRings[8][0]), 3);
    // 허리에서 비스듬하게 접힌 면 티셔츠. 단면만 바꿔 그리기 횟수를 유지한다.
    torso.grid(tRings.length-1,nn(18),function (u,v,o,i) {
      var r=tRings[i], ang=v*TAU, x=r[1]*sp(Math.sin(ang),0.91);
      var hem=1-sstep(0.18,0.57,u), ripple=Math.sin(43*u+24*x);
      o.set(x,r[0]+hem*(x*0.208+0.004*ripple),
        (r[2]+(0.005*ripple+0.014)*hem*sstep(-.24,.73,Math.cos(ang)))*sp(Math.cos(ang),0.91));
    }, function (u,v,p) {
      var down = (shY - p.y)/H;
      var neckShade = g2((p.x-0.01)/0.08, (down-0.019)/0.045);
      var folds = Math.sin(43*u+24*p.x) * sstep(0.1,0.24,down);
      return C(teeCol).clone().multiplyScalar(0.94 - 0.46*neckShade + 0.17*folds);
    }, true);
    // 목
    torso.loft([[shY - 0.01 * H, B.neck, B.neck * 0.95, 0, -0.004], [chinY + R * 0.3, B.neck * 0.98, B.neck * 0.95, 0, -0.006]], nn(10), function (u) { return mixC(S.skinSh, '#AC4F33', u * 0.75); });
    // 겉옷 껍데기: 앞이 열려 속옷(티셔츠)이 보인다
    var jacket = { choeon: { col: '#DE432F', sh: '#9E3122', hem: hipY + 0.005 * H, open: 0.28, add: 0.012, sleeve: false },
      hyu: { col: '#237E73', sh: '#22544E', hem: hipY - 0.012 * H, open: 0.32, add: 0.022, sleeve: true },
      onwoo: { col: '#344F8A', sh: '#26355E', hem: hipY + 0.0 * H, open: 0.36, add: 0.022, sleeve: true } }[id];
    var top = torsoRings[7][0];
    var shellRings = fine(between(scaleRings(torsoRings, 1.06, 1.08, jacket.add), jacket.hem, top), 3);
    var jac = jacket;
    shell.loft(shellRings, nn(22), function (u, v, p) {
      var shade = 0.99 - 0.29*g2((u - 0.82)/0.13, (Math.abs(p.x)-B.shW*0.82)/0.035);
      shade += 0.1*Math.sin(p.y*96+p.x*14 + p.z*11) + 0.09*Math.sin(v*TAU*7 + u*2);
      shade -= 0.22*g2((Math.abs(p.x)-B.shW*0.5)/0.033, (u-0.72)/0.24);
      return mixC(jac.col, jac.sh, sstep(jac.hem + 0.05 * H, jac.hem, p.y) * 0.7 + (u > 0.97 ? 0.3 : 0)).multiplyScalar(shade);
    }, { e: 2.2, a0: jacket.open, a1: TAU - jacket.open });
    // 앞여밈 가장자리 (지퍼·단)
    [-1, 1].forEach(function (s) {
      var edge = [];
      for (var k = 0; k <= 10; k++) {
        var y = lerp(jacket.hem + 0.004, top - 0.004, k / 10), r = ringAt(y, scaleRings(torsoRings, 1.06, 1.08, jacket.add));
        edge.push(V(s * r[0] * sp(Math.sin(jacket.open),0.909), y, r[1] * sp(Math.cos(jacket.open),0.909)+0.003));
      }
      shell.tube(edge, 0.006, id === 'choeon' ? '#A8361F' : jacket.sh, 5);
      metal.tube(edge.map(function (p) { return p.clone().add(V(-s * 0.004, 0, 0.004)); }), 0.0026, '#DBB36A', 4);
      var seam=edge.map(function(p){return p.clone().add(V(s*0.009,0,0.001));});
      if (!lite) {
        shell.tube(seam,0.0014,mixC(jacket.col,'#FFE2AC',0.34),3);
        // 지퍼 이빨의 빛은 옷자락과 같은 면에 붙여 둔다.
        for (var zc=0;zc<31;zc++) {
          var d1=zc*9.9/31, zi=Math.floor(d1);
          var point=edge[zi].clone().lerp(edge[zi+1],d1-zi);
          metal.at(TR(point.x-s*0.004,point.y,point.z+0.005)).rbox(0.008,0.004,0.003,3,'#E5C27D',4,2);
        }
      }
      if (s===1) {
        var pull=edge[0];
        metal.at(TR(pull.x,pull.y+0.015,pull.z+0.008)).rbox(0.013,0.017,0.007,4,'#DCA14B',6,3);
        metal.at(TR(pull.x+0.002,pull.y-0.005,pull.z+0.012,0,0,0.13)).rbox(0.008,0.026,0.005,4,'#F8D688',5,3);
      }
      metal.at(null);
    });
    // 밑단
    var hemR = ringAt(jacket.hem + 0.01, scaleRings(torsoRings, 1.06, 1.08, jacket.add));
    var hemCol = id === 'onwoo' ? '#222F55' : jacket.sh;
    shell.loft([[jacket.hem - 0.003, hemR[0] * 1.0, hemR[1] * 1.0], [jacket.hem + (id === 'onwoo' ? 0.045 : 0.014) * H, hemR[0] * 1.01, hemR[1] * 1.01]], nn(22), hemCol, { e: 2.2, a0: jacket.open, a1: TAU - jacket.open });
    // 깃
    if (id === 'choeon') {
      shell.loft([[top - 0.01, B.neck * 1.7, B.neck * 1.55, 0, -0.006], [top + 0.03 * H, B.neck * 1.55, B.neck * 1.45, 0, -0.008]], nn(14), '#B23A27', { a0: 0.55, a1: TAU - 0.55 });
      // 조끼 주머니 넷
      [[-1, 0.18], [1, 0.18], [-1, 0.55], [1, 0.55]].forEach(function (pp) {
        var y = lerp(jacket.hem, shY, pp[1]) + 0.02, r = ringAt(y, scaleRings(torsoRings, 1.06, 1.08, jacket.add)), x = pp[0] * r[0] * 0.55;
        var z = r[1] * Math.sqrt(Math.max(0, 1 - 0.55 * 0.55)) + 0.008, rot = pp[0] * 0.45;
        shell.at(TR(x, y, z, -0.05, rot, 0)).rbox(r[0] * 0.5, 0.075 * H * (pp[1] > 0.5 ? 0.7 : 1), 0.016, 5, '#B53C28', 10, 4);
        shell.at(TR(x, y + 0.03 * H * (pp[1] > 0.5 ? 0.7 : 1), z + 0.006, -0.1, rot, 0)).rbox(r[0] * 0.52, 0.022 * H, 0.012, 5, '#93301F', 10, 4);
        metal.at(TR(x, y + 0.026 * H, z + 0.014, 0, rot, 0)).ell(0.006, 0.006, 0.004, '#D8B060', 6, 4);
        shell.at(null); metal.at(null);
      });
    } else if (id === 'hyu') {
      // 후드: 목 뒤에 접혀 놓인 큰 고리
      var hood = [];
      for (var hk = 0; hk <= 12; hk++) { var a = lerp(-1.9, 1.9, hk / 12); hood.push(V(Math.sin(a) * B.neck * 2.5, top + 0.004 * H + 0.012 * H * Math.cos(a * 0.5), -Math.cos(a) * B.neck * 2.2 - 0.012)); }
      shell.tube(hood, function (t) { var f = 0.4 + 0.6 * Math.sin(PI * t); return [0.022 * f + 0.008, 0.03 * f + 0.008]; }, function (u) { return mixC(jacket.col, jacket.sh, 0.3 + 0.3 * Math.abs(u - 0.5)); }, 8);
      // 깃
      shell.loft([[top - 0.012, B.neck * 1.85, B.neck * 1.7, 0, -0.008], [top + 0.026 * H, B.neck * 1.7, B.neck * 1.55, 0, -0.01]], nn(14), jacket.sh, { a0: 0.5, a1: TAU - 0.5 });
      // 후드 끈 둘
      [-1, 1].forEach(function (s) {
        var x = s * B.neck * 1.17, y0 = top + 0.01 * H, r0 = ringAt(y0 - 0.12 * H, scaleRings(torsoRings, 1.06, 1.08, jacket.add));
        var cord = curve([[x, y0, B.neck * 1.4], [x * 1.1, y0 - 0.05 * H, r0[1] + 0.019], [x * 1.15 + s * 0.004, y0 - 0.13 * H, r0[1] + 0.016]], 6);
        torso.tube(cord, 0.006, '#FFF0CC', 6);
        metal.at(TR(cord[6].x, cord[6].y - 0.008, cord[6].z)).ell(0.006, 0.012, 0.006, '#BFB6A2', 6, 4); metal.at(null);
      });
      // 단추
      [0.14,0.24,0.42,0.71].forEach(function(t) {
        var y = lerp(jacket.hem,top,t), r = ringAt(y, shellRings);
        metal.at(TR(0.426*r[0], y, r[1]*0.949)).ell(0.0086,0.0086,0.005,'#D5A557',7,4);
      });
      metal.at(null);
      // 큰 주머니 둘
      [-1, 1].forEach(function (s) {
        var y = jacket.hem + 0.05 * H, r = ringAt(y, scaleRings(torsoRings, 1.06, 1.08, jacket.add)), x = s * r[0] * 0.58;
        var z = r[1] * Math.sqrt(1 - 0.58 * 0.58) + 0.01;
        shell.at(TR(x, y, z, 0, s * 0.5, 0)).rbox(r[0] * 0.62, 0.085 * H, 0.022, 5, '#2A6760', 10, 4);
        shell.at(TR(x, y + 0.045 * H, z + 0.008, -0.12, s * 0.5, 0)).rbox(r[0] * 0.65, 0.024 * H, 0.016, 5, jacket.sh, 10, 4); shell.at(null);
      });
    } else {
      // 시보리 깃
      shell.loft([[top - 0.014, B.neck * 1.9, B.neck * 1.75, 0, -0.006], [top + 0.03 * H, B.neck * 1.62, B.neck * 1.48, 0, -0.008]], nn(14), '#222F55', { a0: 0.45, a1: TAU - 0.45 });
      // 왼가슴(+x) 덮개 주머니
      var yP = lerp(waistY, shY, 0.62), rP = ringAt(yP, scaleRings(torsoRings, 1.06, 1.08, jacket.add)), xP = rP[0] * 0.55;
      var zP = rP[1] * Math.sqrt(1 - 0.55 * 0.55) + 0.01;
      shell.at(TR(xP, yP, zP, 0, 0.45, 0)).rbox(rP[0] * 0.48, 0.07 * H, 0.02, 5, '#30416F', 10, 4);
      shell.at(TR(xP, yP + 0.036 * H, zP + 0.008, -0.12, 0.45, 0)).rbox(rP[0] * 0.5, 0.022 * H, 0.014, 5, '#26355E', 10, 4); shell.at(null);
    }

    /* ---- 배낭과 어깨끈 ---- */
    var pack = { choeon: { w: 0.25, h: 0.29, d: 0.12, col: '#6C7440', sh: '#525A2E', hi: '#87905A', strap: '#59612F', y: 0.52 },
      hyu: { w: 0.3, h: 0.35, d: 0.15, col: '#D6A53A', sh: '#B5852A', hi: '#E8C062', strap: '#C08F2E', y: 0.52 },
      onwoo: { w: 0.31, h: 0.38, d: 0.15, col: '#7B4A2B', sh: '#5E361E', hi: '#9A6440', strap: '#6A3F24', y: 0.5 } }[id];
    var shR = scaleRings(torsoRings, 1.06, 1.08, jacket.add + 0.006);
    var py = lerp(waistY, shY, pack.y), backZ = -ringAt(py, shR)[1];
    var pz = backZ - pack.d * 0.5 - 0.004;
    var packAcc = new Acc(lite);
    var leather = id==='choeon' ? '#4B351F' : id==='hyu' ? '#754222' : '#49291E';
    var edgeLight = id==='choeon' ? '#D8BD6B' : id==='hyu' ? '#FFE39A' : '#E0A161';
    var packBack = pz - pack.d*.5;
    packAcc.at(TR(0, py, pz)).rbox(pack.w, pack.h, pack.d, 4.5, function (u) { return mixC(pack.sh, pack.col, sstep(0, 0.4, u)); }, nn(16), nn(10));
    packAcc.at(TR(0, py + pack.h * 0.3, pz - 0.006)).rbox(pack.w * 1.03, pack.h * 0.48, pack.d * 1.06, 5, pack.sh, nn(16), 6);       // 덮개
    packAcc.at(TR(0, py - pack.h * 0.2, pz - pack.d * 0.5 - 0.012)).rbox(pack.w * 0.66, pack.h * 0.34, 0.04, 5, pack.hi, 12, 6);     // 앞주머니
    [-1, 1].forEach(function (s) {
      packAcc.at(TR(s * (pack.w * 0.5 + 0.014), py - pack.h * 0.08, pz)).rbox(0.035, pack.h * 0.45, pack.d * 0.7, 5, pack.hi, 10, 6);   // 옆주머니
      // 옆주머니의 접힌 뚜껑과 놋쇠 똑딱이.
      var sx = s*(pack.w*.5+.015);
      packAcc.at(TR(sx,py+pack.h*.102,pz)).rbox(.042,.042,pack.d*.76,5,pack.sh,8,4);
      packAcc.at(TR(sx+s*.021,py+pack.h*.105,pz)).ell(.003,.007,.007,'#E7B763',5,3);
    });
    packAcc.at(TR(0, py + pack.h * 0.55, pz + 0.01, 0, 0, PI / 2)).tube(curve([[-0.04, 0, 0], [0, 0.03, 0], [0.04, 0, 0]], 8).map(function (p) { return V(p.y, p.x, p.z); }), 0.007, pack.strap, 5);
    packAcc.at(null); metal.at(null);
    // 어깨끈: 가슴 앞에서 어깨를 넘어 배낭 위로. 겉옷 겉면을 따라간다.
    var strapPts = {};
    [-1, 1].forEach(function (s) {
      var pts = [], x0 = s * B.shW * 0.5;
      for (var k = 0; k <= 14; k++) {
        var t = k / 14, front = t < 0.55, y, z, x;
        if (front) { y = lerp(lerp(waistY, shY, 0.32), shY + 0.012 * H, sstep(0, 1, t / 0.55)); x = x0 * lerp(1.12, 1, t / 0.55); var r = ringAt(y, shR); z = r[1] * Math.sqrt(Math.max(0, 1 - x * x / (r[0] * r[0]))) + 0.018 + .006*sstep(.22,.38,t); }
        else { var tb = (t - 0.55) / 0.45; y = lerp(shY + 0.012 * H, py + pack.h * 0.42, sstep(0, 1, tb)); x = x0 * lerp(1, 0.8, tb); var r2 = ringAt(y, shR); z = -r2[1] * Math.sqrt(Math.max(0, 1 - x * x / (r2[0] * r2[0]))) - 0.004 - tb * 0.02; }
        if (Math.abs(t - 0.55) < 0.12) { var top2 = ringAt(shY, shR); y = Math.max(y, shY + 0.021 * H); z *= 0.94; }
        pts.push(V(x, y, z));
      }
      pts = curve(pts, 18);
      strapPts[s] = pts;
      torso.tube(pts, [0.026 * (H / 1.6), 0.0055], pack.strap, 6, function (p) { return V(p.x * 0.3, p.y - shY + 0.02, p.z).normalize(); });
      // 황동 끈 조절쇠와 양쪽의 가죽 테두리.
      [-1,1].forEach(function (side) {
        torso.tube(pts.slice(0,9).map(function (o) { return V(o.x + side * 0.019, o.y, o.z + 0.006); }),
          0.00155, pack.hi, 4);
      });
      var buckle=pts[7];
      metal.at(TR(buckle.x, buckle.y, buckle.z + 0.01)).rbox(0.044,0.038,0.008, 5, '#D9AE58', 8, 4); metal.at(null);
      torso.at(TR(buckle.x, buckle.y, buckle.z + 0.015)).rbox(0.036,0.027,0.006, 5,pack.strap, 8, 4); torso.at(null);
      // 가슴 고리 버클
      var b = pts[3];
      metal.at(TR(b.x, b.y, b.z + 0.004)).rbox(0.032 * (H / 1.6), 0.02, 0.008, 4, '#C9A04E', 8, 4); metal.at(null);
    });
    // 나침반: 왼쪽(+x) 어깨끈 가슴 높이
    var cp = strapPts[1][5], cz = cp.z + 0.019;
    metal.at(TR(cp.x, cp.y + 0.028, cz - 0.004)).rbox(0.012, 0.022, 0.008, 4, '#B98B3C', 6, 4);
    metal.at(TR(cp.x, cp.y - 0.008, cz, PI / 2, 0, 0)).loft([[-0.006, 0.031, 0.031], [0.006, 0.031, 0.031], [0.008, 0.026, 0.026], [0.0081, 0.001, 0.001]], 16, '#D0A452');
    torso.at(TR(cp.x, cp.y - 0.008, cz + 0.0085, PI / 2, 0, 0)).loft([[0, 0.024, 0.024], [0.0005, 0.001, 0.001]], 16, '#2E4A4A');
    torso.at(TR(cp.x, cp.y - 0.008, cz + 0.0095, 0, 0, 0)).grid(1, 8, function (u, v, o) { var a = TAU * v, r = u < 0.5 ? (v * 8 % 2 < 1 ? 0.018 : 0.006) : 0; o.set(Math.sin(a) * r * (1 - u), Math.cos(a) * r * (1 - u), 0); }, '#FFE19C', false, true);
    torso.at(null); metal.at(null);

    // 양어깨 덮개를 둥글게 닫아 위에서 봐도 목과 팔 사이가 비지 않게 한다.
    [-1,1].forEach(function (s) {
      shell.at(TR(s * B.shW * 0.785, shY-0.034, -0.003, 0,0,-s*0.24)).ell(B.shW*0.441,0.055,B.depth*0.86,
        function (u) {return mixC(jacket.sh,jacket.col,sstep(0.16,0.8,u));},nn(14),7);
      shell.at(null);
    });
    var neckline = id==='hyu'? '#235149' : id==='onwoo' ? '#26365A' : '#AD2D1E';
    shell.loft([[top-0.049,B.neck*1.94,B.neck*1.98,0,0.014],
      [top+0.027,B.neck*1.79,B.neck*1.69,0,-0.002],
      [top+0.036,B.neck*1.73,B.neck*1.51,0,-0.002]],nn(16),neckline,{a0:0.58,a1:TAU-0.58});
    // 어깨에서 목 뒤로 돌아가는 안단을 닫아 등 위 배경이 비치지 않게 한다.
    shell.loft([[top-.034,B.shW*.985,B.depth*.978],[top+.001,B.shW*.82,B.depth*.91],
      [top+.012,B.neck*1.75,B.neck*1.52]],nn(20),jacket.col,{a0:.69,a1:TAU-.69});
    // 목둘레, 양옆에서 접혀 올라가는 깃과 배낭 덮개의 이중 가죽 단.
    var rib = id === 'hyu' ? '#C8B79A' : '#B3966D';
    torso.tube(curve([[-B.neck*1.21,top,0.023],[-B.neck*0.85,top-0.016,B.depth*0.913],[0,top-0.022,B.depth*0.902],
      [B.neck*0.85,top-0.016,B.depth*0.913],[B.neck*1.21,top,0.023]],10),0.004,rib,5);
    [-1,1].forEach(function (s) {
      var neck=B.neck;
      // 깃 끝이 지퍼 선에 닿도록 가슴 단면을 따라 접는다.
      var hemline=ringAt(top-0.09,shellRings);
      var x0=hemline[0]*sp(Math.sin(jacket.open),0.909);
      var z0=hemline[1]*sp(Math.cos(jacket.open),0.909);
      shell.grid(4,4,function (u,v,o) {
        var y=lerp(top-0.107,top+0.04,u) + v*(0.051-0.091*u);
        var x=s*(lerp(x0,neck*0.96,u)+neck*(0.127+0.89*u+0.7*Math.sin(u*PI))*v);
        o.set(x,y,lerp(z0+0.008,0.052,u)+0.019*Math.sin(u*PI)+0.006*Math.sin(v*PI));
      },function (u,v) {return mixC(jacket.sh,jacket.col,u*0.65+v*0.45);},false,s>0);
      // 버클과 조절 끈도 가방에 붙인다. 몸이 먼저 움직여도 덮개와 한 덩어리로 따라온다.
      var packX=s*pack.w*.246, beltZ=packBack-.014;
      packAcc.at(TR(packX,py+pack.h*.243,beltZ)).rbox(.032,pack.h*.474,.012,4,leather,8,4);
      packAcc.at(TR(packX,py+pack.h*.112,beltZ-.007)).rbox(.043,.036,.009,5,'#F8C063',8,4);
      packAcc.at(TR(packX,py+pack.h*.112,beltZ-.013)).rbox(.028,.022,.004,4,leather,6,4);
      packAcc.at(TR(packX,py+pack.h*.11,beltZ-.016)).rbox(.005,.024,.003,3,'#F8CA73',4,2);
      packAcc.at(TR(packX,py+pack.h*.338,beltZ-.006)).rbox(.003,pack.h*.244,.002,3,pack.hi,4,2);
      packAcc.at(null);
      var anchor = s*pack.w*.352;
      packAcc.tube([V(anchor,py-pack.h*.27,pz-.024),V(anchor+s*.01,py-pack.h*.47,pz-.023),
        V(anchor+s*.022,py-pack.h*.66,pz-.047)], [.013,.005],leather,4,V(0,0,1));
      packAcc.at(TR(anchor+s*.022,py-pack.h*.66,pz-.047)).rbox(.03,.013,.013,4,'#B17739',6,3);
      // 원화의 어깨끈이 허리 뒤쪽으로 감겨 들어가는 선.
      var link = [strapPts[s][1],strapPts[s][0]];
      for(var j=1;j<=9;j++){
        var t=j/9, a=.53+1.46*t, y=link[1].y-t*.085, radius=ringAt(y,shR);
        link.push(V(s*(radius[0]+.013)*Math.sin(a),y,(radius[1]+.022)*Math.cos(a)));
      }
      link.push(V(s*pack.w*.45,py-.105,pz+.03));
      torso.at(null).tube(link,[.018,.005],pack.strap,6,function(p){return V(p.x,0,p.z).normalize();});
    });
    packAcc.at(null); metal.at(null);
    var pw=pack.w, ph=pack.h, flapZ=packBack-.010, pocketZ=packBack-.034;
    packAcc.tube(curve([[-pw*.45,py+ph*.148,flapZ+.013],[-pw*.32,py+ph*.092,flapZ],
      [0,py+ph*.073,flapZ],[pw*.32,py+ph*.092,flapZ],[pw*.45,py+ph*.148,flapZ+.013]],10),.004,edgeLight,5);
    packAcc.at(TR(0,py-ph*.105,pocketZ)).rbox(pw*.58,.014,.004,5,leather,10,4);
    packAcc.at(TR(pw*.185,py-ph*.142,pocketZ-.007,0,0,-.16)).rbox(.012,.035,.009,4,'#EAB65F',6,4);
    // 가슴의 나침반 문양을 덮개의 금속 단추에 새긴다.
    var badgeY = py+ph*.284;
    packAcc.at(TR(0,badgeY,flapZ-.003,-PI/2)).loft([[-.004,.044,.044],[.002,.045,.045],
      [.006,.04,.04],[.006,.0002,.0002]],16,edgeLight);
    packAcc.at(TR(0,badgeY,flapZ-.01,-PI/2)).loft([[0,.037,.037],[.001,0,0]],16,leather);
    packAcc.at(TR(0,badgeY,flapZ-.012)).grid(1,16,function(u,v,p,i,j){
      var a=v*TAU, len=(j%2 ? .011 : (j%4 ? .023 : .033))*(1-u);
      p.set(Math.sin(a)*len,Math.cos(a)*len,-.002*u);
    },'#FFE396',true,false);
    var packMesh=packAcc.mesh(MAT('body')), hinge=py+ph*.42;
    packMesh.geometry.translate(0,-hinge,-pz);
    packMesh.position.set(0,hinge-pivotY,pz); packMesh.name='trio-pack'; chest.add(packMesh);
    var chestMeshes = [torso.mesh(MAT('body')), shell.mesh(MAT('cloth')), metal.mesh(MAT('metal'))];
    chestMeshes.forEach(function (m) { m.position.y = -pivotY; chest.add(m); });

    /* ---- 머리 ---- */
    var neckY = shY + 0.02 * H;
    var headG = new T.Group(); headG.position.set(0, neckY - pivotY, 0); chest.add(headG);
    var headOff = new T.Group(); headOff.position.set(0, head.cy - neckY, 0.006); headG.add(headOff);
    var faceGeo = new T.SphereGeometry(1, lite ? 32 : 60, lite ? 20 : 40, -PI / 2);
    var fp = faceGeo.attributes.position, tmp = V(), faceUV = faceGeo.attributes.uv;
    for (var vi = 0; vi < fp.count; vi++) {
      var back = fp.getZ(vi) < -1e-5;
      head.point(fp.getX(vi), fp.getY(vi), fp.getZ(vi), tmp);
      fp.setXYZ(vi, tmp.x, tmp.y, tmp.z);
      faceUV.setXY(vi, back ? (faceUV.getX(vi) < 0.5 ? 0 : 1) : 0.5 + tmp.x / (head.R * FACE_SPAN), 0.5 + tmp.y / (head.R * FACE_SPAN));
    }
    faceGeo.computeVertexNormals();
    var faceMats = {};
    function faceMat(expr) {
      if (faceMats[expr]) return faceMats[expr];
      var map = faceMap(id, S, expr, lite);
      var m = new T.MeshStandardMaterial({ color: map ? 0xffffff : C(S.skin), map: map, roughness: 0.62, metalness: 0 });
      m.onBeforeCompile = portrait;
      m.name = 'trio-face-' + id + '-' + expr;
      faceMats[expr] = m; return m;
    }
    var faceMesh = new T.Mesh(faceGeo, faceMat('base'));
    faceMesh.castShadow = true; faceMesh.name = 'trio-face';
    headOff.add(faceMesh);
    // 귀
    var extras = new Acc(lite);
    [-1, 1].forEach(function (s) {
      var ep = head.at(s * 80 * DEG, -14 * DEG, 0.036);
      extras.at(TR(ep.x, ep.y, ep.z - R * 0.04, 0, s * 0.3, s * -0.06)).ell(R * 0.119, R * (id === 'onwoo' ? 0.2 : 0.212), R * 0.137, function (u, v, p) { return Math.abs(v - (s > 0 ? 0.25 : 0.75)) < 0.18 && u > 0.25 && u < 0.8 ? '#D67B56' : S.skin; }, 10, 7);
      extras.at(TR(ep.x + s * R * 0.013, ep.y + R * 0.034, ep.z + R * 0.056, 0, s * 0.38, s * -0.15)).ell(R * 0.073, R * 0.115, R * 0.044, '#CE7054', 8, 5);
    });
    extras.at(null);
    var lensAcc = null;
    if (id === 'hyu') {      // 굵은 청록 동그란 안경
      var fe = S.face.eye, frame = '#1E4A4C';
      lensAcc = new Acc(lite);
      [-1, 1].forEach(function (s) {
        var c0 = head.front(s * (fe.x + 0.012), fe.y - 0.018), z0 = c0.z + R * 0.214, rr = R * 0.281;
        var ring = [];
        for (var k = 0; k <= 24; k++) { var a = TAU * k / 24; ring.push(V(c0.x + rr * sp(Math.cos(a), 0.85), c0.y + rr * 0.93 * sp(Math.sin(a), 0.85), z0 - Math.abs(Math.cos(a)) * R * 0.02 * (s * Math.cos(a) > 0 ? 1.5 : 0.5))); }
        extras.tube(ring, [R * 0.023, R * 0.027], frame, 6, V(0, 0, 1));
        lensAcc.grid(1, 24, function (u, v, o) { var a = TAU * v, f = 1 - u; o.set(c0.x + rr * f * sp(Math.cos(a), 0.85), c0.y + rr * 0.93 * f * sp(Math.sin(a), 0.85), z0 - R * 0.01); }, '#FFFFFF', true);
        // 다리: 관자놀이를 지나 귀 위로
        var outerX = c0.x + s * rr, side = head.at(s * 80 * DEG, -6 * DEG, 0.06);
        extras.tube(curve([[outerX, c0.y + rr * 0.25, z0 - R * 0.03], [s * head.hw * 1.02, c0.y + rr * 0.3, z0 - R * 0.25], [side.x, side.y, side.z - R * 0.1], [side.x * 0.97, side.y - R * 0.12, side.z - R * 0.35]], 8), R * 0.022, frame, 5);
      });
      var cL = head.front(-0.065, fe.y + 0.01), cR = head.front(0.065, fe.y + 0.01);
      extras.tube(curve([[cL.x, cL.y, R * 0.97], [0, cL.y + R * 0.05, R * 1.004], [cR.x, cR.y, R * 0.97]], 6), R * 0.03, frame, 5);
    }
    var hairAcc = buildHair(id, S, head, lite), hairMesh = hairAcc.mesh(MAT('hair'));
    if (id === 'choeon') {   // 노란 머리핀 둘 (왼쪽 관자놀이 위): 머리카락 겉면을 광선으로 재서 그 위에 붙인다
      var ray = new T.Raycaster(), hits;
      [[0.826, 26], [0.86, 19]].forEach(function (h, i) {
        var dir = head.at(h[0], h[1] * DEG, 0).normalize();
        ray.set(dir.clone().multiplyScalar(R * 3), dir.clone().negate());
        hits = ray.intersectObject(hairMesh);
        var hp = hits.length ? hits[0].point : head.at(h[0], h[1] * DEG, 0.25);
        var nrm = hits.length && hits[0].face ? hits[0].face.normal.clone() : dir;
        if (nrm.dot(dir) < 0) nrm.negate();
        nrm.lerp(dir, 0.94).normalize();
        hp.addScaledVector(nrm, R * 0.029);
        var m = M4().lookAt(nrm, V(0, 0, 0), V(0, 1, 0)); m.setPosition(hp.x, hp.y, hp.z);
        extras.at(m.multiply(TR(0, 0, 0, 0, 0, 0.43))).rbox(R * 0.265, R * 0.075, R * 0.04, 5, i ? '#F2C23A' : '#F7D048', 10, 4);
      });
      extras.at(null);
    }
    [extras.mesh(MAT('body')), hairMesh].forEach(function (m) { headOff.add(m); });
    if (lensAcc) { var lens = lensAcc.mesh(MAT('lens')); lens.castShadow = false; lens.renderOrder = 2; headOff.add(lens); }

    /* ---- 팔 ---- */
    var ua = 0.165 * H, fa = 0.145 * H, hand = 0.07 * H, ra = B.arm;
    var shX = B.shW * 0.92, shAt = shY - 0.035 * H;
    var sleeve = { choeon: null, hyu: { col: jacket.col, sh: jacket.sh, r: 1.75, cuff: '#22544E' }, onwoo: { col: jacket.col, sh: jacket.sh, r: 1.75, cuff: '#222F55' } }[id];
    function makeArm(s) {
      var sh = new T.Group(), el = new T.Group(), wr = new T.Group();
      sh.position.set(s * shX, shAt - pivotY, -0.004); el.position.set(0, -ua, 0); wr.position.set(0, -fa, 0);
      var up = new Acc(lite), lo = new Acc(lite), hd = new Acc(lite), cl = new Acc(lite);
      if (!sleeve) {   // 최온: 반소매 노란 티 (접어 올린 단)
        up.loft([[-ua - 0.01, ra * 0.92, ra * 0.92], [-ua * 0.5, ra * 1.02, ra * 1.0], [0.02, ra * 1.15, ra * 1.1]], nn(10), S.skin);
        up.ell(ra * 1.18, ra * 1.15, ra * 1.15, S.skin, nn(10), 6);
        cl.loft([[-ua * 0.5, ra * 1.55, ra * 1.5], [-ua * 0.38, ra * 1.62, ra * 1.56], [-ua * 0.2, ra * 1.58, ra * 1.52], [0.03, ra * 1.75, ra * 1.6]], nn(12), function (u) { return u < 0.4 ? '#E9AE2A' : teeCol; });
        cl.loft([[-ua*0.504,ra*1.51,ra*1.47],[-ua*0.49,ra*1.67,ra*1.61],
          [-ua*0.416,ra*1.68,ra*1.63],[-ua*0.405,ra*1.54,ra*1.52]],nn(12),
          function(u){return mixC('#FFD76C','#C88923',Math.abs(0.55-u)*1.6);});
        lo.loft([[-fa - 0.005, ra * 0.62, ra * 0.55], [-fa * 0.5, ra * 0.86, ra * 0.82], [0.01, ra * 0.95, ra * 0.92]], nn(10), S.skin);
        lo.ell(ra * 0.96, ra * 0.96, ra * 0.96, S.skin, nn(10), 6);
      } else {
        var r = ra * sleeve.r;
        fold(cl, r, r*0.97, [[-ua-0.017,0.86,0.68],[-ua+0.009,1.04,0.94],[-ua+0.032,0.92,0.62],[-ua+0.054,1.1,1.16],
          [-ua+0.078,0.95,0.82],[-ua*0.46,1.02,1.06],[-ua*0.23,0.99,0.86],[0,1.08,1.04],[0.03,0.96,1.15]],12,sleeve.col,s);
        cl.ell(r * 1.02, r * 1.0, r * 0.98, sleeve.col, nn(12), 6);
        fold(lo,r,r*0.97,[[-fa+0.025*H,0.72,0.61],[-fa+0.042*H,1.01,1.02],[-fa+0.053*H,0.885,0.75],
          [-fa+0.062*H,1.04,1.19],[-fa*0.42,0.926,0.88],[-0.061,0.95,1.05],[-0.035,0.85,0.73],[-0.01,0.954,1.05],[0.02,0.9,0.69]],12,sleeve.col,s*1.6);
        lo.loft([[-fa - 0.003, r * 0.6, r * 0.58], [-fa + 0.028 * H, r * 0.66, r * 0.63], [-fa + 0.03 * H, r * 0.8, r * 0.78]], nn(12), sleeve.cuff);
        lo.ell(r * 0.88, r * 0.88, r * 0.86, sleeve.col, nn(10), 6);
        lo.loft([[-fa - 0.012, ra * 0.62, ra * 0.55], [-fa + 0.02, ra * 0.62, ra * 0.55]], nn(8), S.skin);
      }
      // 손바닥에 엄지와 길이가 다른 네 손가락을 각각 잇는다. 소품이 있는 손은 안으로 말아 쥔다.
      // 온우의 왼쪽 소매에 덮개 주머니와 금속 똑딱이.
      if(id==='onwoo' && s===1) {
        var bx=ra*sleeve.r*0.862, by=-ua*0.39;
        cl.at(TR(bx,by,0.021,0,0.42,0)).rbox(0.026,0.102,0.091,4,'#2B3D69',8,4);
        cl.at(TR(bx+0.007,by+0.032,0.024,0,0.42,0)).rbox(0.03,0.031,0.092,5,'#3F5386',8,4);
        cl.at(TR(bx+0.022,by+0.029,0.031)).ell(0.004,0.006,0.006,'#D8B46A',6,4);
        cl.at(null);
      }
      var hw = hand * 0.52, ht = hand * 0.285;
      var grip = s < 0 || id === 'hyu' || id === 'choeon';
      hd.at(TR(0, -hand * 0.313, 0)).rbox(ht, hand * 0.58, hw, 2.64, S.skin, nn(10), 6);
      hd.at(null);
      for (var finger=0;finger<4;finger++) {
        var fz=hw*(finger-1.5)*0.223, reach=hand*[0.285,0.386,0.438,0.377][finger], bend=grip ? 0.77 : 0.31;
        hd.tube(curve([[0,-hand*0.46,fz],[-s*0.002,-hand*0.51-reach*0.38,fz*1.03],
          [-s*reach*bend*0.57,-hand*0.51-reach*0.76,fz*0.94],
          [-s*reach*bend,-hand*0.51-reach*(grip ? 0.74 : 0.95),fz*0.81]],lite ? 3 : 5),
          function (u) {return hand*0.069*(1-0.27*u)*(1-0.92*sstep(0.79,1,u));},
          function (u,v) {return mixC(S.skin,S.skinSh,0.18+0.21*Math.sin(TAU*v));},5);
      }
      hd.at(TR(-s * ht * 0.53, -hand * 0.385, hw * 0.425, -0.29,0,-s * 0.58)).ell(ht*0.315,hand*0.21,ht*0.31,S.skin,7,5);
      hd.at(null);
      sh.add(up.mesh(MAT('body')));
      if (!cl.empty()) sh.add(cl.mesh(MAT('body')));
      el.add(lo.mesh(MAT('body')));
      var palm = hd.mesh(MAT('body'));
      palm.scale.set(1.16,1.087,1.15);
      wr.add(palm);
      el.add(wr); sh.add(el); chest.add(sh);
      parts.hands.push(wr);
      return { sh: sh, el: el, wr: wr, side: s };
    }
    var armL = makeArm(1), armR = makeArm(-1);     // L = 인물의 왼쪽(+x)
    // 손목시계: 왼손목, 바깥 앞쪽
    (function () {
      var w = new Acc(lite), wm = new Acc(lite), r = sleeve ? ra * 1.17 : ra * 0.691, y = -fa + 0.01 * H;
      w.loft([[y - 0.008, r, r * 0.92], [y + 0.008, r, r * 0.92]], 12, '#5B3A26');
      var face = TR(r * 0.55, y, r * 0.78, PI / 2 - 0.1, 0, -0.55);
      wm.at(face).loft([[-0.004, 0.0125, 0.0125], [0.004, 0.0125, 0.0125], [0.0045, 0.01, 0.01], [0.0046, 0.001, 0.001]], 14, '#C9A04E');
      w.at(face.clone().multiply(TR(0, 0.0047, 0))).loft([[0, 0.0098, 0.0098], [0.0004, 0.001, 0.001]], 14, '#2D8C86');
      armL.el.add(w.mesh(MAT('body'))); armL.el.add(wm.mesh(MAT('metal')));
    })();

    /* ---- 소품 ---- */
    var propL = new T.Group(), propR = new T.Group();
    armL.wr.add(propL); armR.wr.add(propR);
    if (id === 'choeon') {   // 놋쇠 망원경 (오른손)
      var tel = new Acc(lite), telM = new Acc(lite);
      var rings = [[-0.02, 0.019], [0.07, 0.019], [0.072, 0.0165], [0.15, 0.0165], [0.152, 0.014], [0.22, 0.014]];
      telM.loft([[-0.11, 0.022, 0.022], [-0.1, 0.024, 0.024], [-0.09, 0.0215, 0.0215], [-0.02, 0.0205, 0.0205]].concat(rings.map(function (r) { return [r[0], r[1], r[1]]; })).concat([[0.222, 0.016, 0.016], [0.23, 0.016, 0.016], [0.231, 0.002, 0.002]]), 14, function (u) { return u > 0.4 && u < 0.5 ? '#9C7230' : '#C99A45'; });
      tel.loft([[-0.075, 0.0235, 0.0235], [-0.03, 0.0235, 0.0235]], 14, '#5A3420');      // 가죽 손잡이
      // 렌즈는 바깥(-Y)을 향한다. 끝단의 틈을 금속 테와 유리로 닫는다.
      telM.loft([[-0.112,0.019,0.019],[-0.11,0.0255,0.0255],[-0.101,0.025,0.025],[-0.097,0.022,0.022]],14,'#B98438');
      tel.loft([[-0.114,0,0],[-0.113,0.01,0.01],[-0.111,0.021,0.021]],14,
        function(u) {return mixC('#3C746F','#15272B',u);});
      tel.at(TR(0.004,-0.1135,0.007)).ell(0.003,0.001,0.0045,'#C6E7DA',6,4); tel.at(null);
      [0.069,0.148].forEach(function(y,i) {
        var w = 0.021 - i*0.002;
        telM.loft([[y-0.008,w,w],[y-0.005,w+0.001,w+0.001],[y,w,w]],12,'#DEAF5B');
      });
      [-.076,-.032,.009,.202].forEach(function(y,i){
        var w=i<2 ? .024 : i===2 ? .021 : .016;
        telM.loft([[y,w,w],[y+.003,w+.001,w+.001],[y+.006,w,w]],12,'#FFD982');
      });
      tel.loft([[.209,.016,.016],[.224,.018,.018],[.229,.016,.016]],12,'#64402D');
      var telG = new T.Group(), telIn = new T.Group(); telIn.add(telM.mesh(MAT('metal'))); telIn.add(tel.mesh(MAT('body')));
      telIn.position.set(0, -0.159, 0); telG.add(telIn); telG.position.set(0, -hand * 0.55, 0.0);
      propR.add(telG); parts.props.telescope = telG;
    } else if (id === 'hyu') {   // 노란 수첩(왼손)과 연필(오른손)
      var nb = new Acc(lite);
      nb.at(TR(0, 0, 0)).rbox(0.026, 0.17, 0.125, 8, '#E2A93A', 10, 6);
      nb.at(TR(0.001, 0, 0.002)).rbox(0.022, 0.162, 0.118, 10, '#FBF3DE', 10, 4);
      nb.at(TR(0, 0, -0.064)).rbox(0.03, 0.172, 0.012, 6, '#C48A26', 8, 4);
      [-0.05, -0.02, 0.01, 0.04].forEach(function (y) { nb.at(TR(0.014, y, -0.062, 0, 0, 0.7)).rbox(0.004, 0.014, 0.004, 3, '#7A5220', 4, 3); });
      nb.at(TR(0.014,0.019,0)).rbox(0.004,0.038,0.085,5,'#FFE2A4',8,4);
      nb.at(TR(0.016,0.019,0)).rbox(0.002,0.004,0.058,5,'#976431',8,4);
      // 펼친 수첩의 왼쪽 표지는 등에서 한 번 더 꺾인다.
      var leaf = TR(0,0,-.062,0,2.45,0);
      nb.at(leaf.clone().multiply(TR(.005,0,.048))).rbox(.012,.169,.101,7,'#C88322',10,4);
      nb.at(leaf.clone().multiply(TR(.015,0,.048))).rbox(.01,.157,.092,7,'#FFF3CB',10,4);
      nb.at(null);
      var nbG = new T.Group(), nbM = nb.mesh(MAT('body')); nbM.position.set(-0.046, 0.061, 0.007); nbG.add(nbM);
      nbG.position.set(0, -hand * 0.55, 0);
      propL.add(nbG); parts.props.notebook = nbG;
      var pen = new Acc(lite);
      pen.loft([[-0.075, 0.001, 0.001], [-0.066, 0.0035, 0.0035], [-0.058, 0.0045, 0.0045], [0.06, 0.0045, 0.0045], [0.062, 0.0047, 0.0047], [0.07, 0.0047, 0.0047], [0.071, 0.0046, 0.0046], [0.08, 0.0044, 0.0044], [0.081, 0.001, 0.001]], 8, function (u) { return u < 0.13 ? '#3A2A22' : u < 0.25 ? '#E8C9A0' : u < 0.62 ? '#F2C230' : u < 0.82 ? '#C9A04E' : '#E58A8A'; });
      var penG = new T.Group(), penM = pen.mesh(MAT('body')); penM.position.set(0, 0.025, 0); penG.add(penM);
      penG.position.set(0, -hand * 0.62, 0.008);
      propR.add(penG); parts.props.pencil = penG;
    } else {     // 갈색 가죽 책과 붉은 끈 (오른손)
      var bk = new Acc(lite);
      bk.rbox(0.045, 0.21, 0.155, 9, '#6E3F23', 10, 6);
      bk.at(TR(0.002, 0, 0.004)).rbox(0.038, 0.2, 0.148, 12, '#F0E4C8', 10, 4);
      bk.at(TR(0, 0, -0.078)).rbox(0.05, 0.214, 0.014, 6, '#5A321C', 8, 4);
      bk.at(TR(.024,.012,0)).grid(1,16,function(u,v,p,i,j){
        var a=v*TAU,len=(j%2 ? .012 : j%4 ? .022 : .042)*(1-u);
        p.set(.001*u,Math.cos(a)*len,Math.sin(a)*len);
      },'#DFA655',true,false);
      // 책등 띠와 눌러 박은 가장자리. 책갈피의 붉은 끈은 카메라 쪽으로 보낸다.
      for (var band = -1;band <= 1;band += 2) {
        bk.at(TR(0,band*0.078,-0.078)).rbox(0.052,0.006,0.016,6,'#C58E4B',8,4);
      }
      bk.at(null);
      bk.tube([V(.024,.082,-.057),V(.024,.082,.061),V(.024,-.082,.061),V(.024,-.082,-.057),V(.024,.082,-.057)],
        .002,'#C78F50',4);
      bk.tube(curve([[0.0, -0.1, 0.03], [0.004, -0.14, 0.034], [0.0, -0.18, 0.03], [0.034, -0.212, 0.04]], 8), [0.0095, 0.0022], '#C23A2E', 4, V(1, 0, 0));
      var bkG = new T.Group(), bkM = bk.mesh(MAT('body')); bkM.position.set(-0.049, 0.061, 0.021); bkG.add(bkM);
      bkG.position.set(0, -hand * 0.5, 0);
      propR.add(bkG); parts.props.book = bkG;
    }

    /* ---- 다리 ---- */
    var rl = B.leg, hipX = B.hipW * 0.5;
    var legStyle = {
      choeon: { short: 0.56, sock: '#F3EBDC', boot: '#C99A3A', bootSh: '#AE822E', sole: '#5A4A3E', lug: '#3B322D', lace: '#6A3E22', pad: '#4A4440', top: 0.03, toe: '#BF8F33' },
      hyu: { cuff: '#94703F', bag: 1.45, shoe: '#E6DCC6', shoeSh: '#CFC2A6', sole: '#F2EDE2', lug: '#4C4640', lace: '#F0EBDF', pad: '#B9AE98', top: 0.0, stripe: '#8A8478' },
      onwoo: { roll: '#D2B892', bag: 1.32, shoe: '#2A3760', shoeSh: '#243052', sole: '#F2EEE4', lug: '#E2DCCF', lace: '#F5F2EA', pad: '#F2EEE4', top: 0.05, toe: '#F2EEE4', line: '#2A3760' }
    }[id];
    function makeLeg(s) {
      var hip = new T.Group(), knee = new T.Group(), foot = new T.Group();
      hip.position.set(s * hipX, hipY, 0); knee.position.set(0, -thigh, 0); foot.position.set(0, -shin, 0);
      var th = new Acc(lite), sn = new Acc(lite), ft = new Acc(lite), L = legStyle;
      if (id === 'choeon') {
        th.loft([[-thigh - 0.012, rl * 0.72, rl * 0.74], [-thigh * 0.5, rl * 0.86, rl * 0.88], [0.01, rl * 1.0, rl * 1.02]], nn(12), S.skin);
        th.loft([[-thigh * L.short - 0.014, rl * 1.5, rl * 1.46], [-thigh * L.short + 0.016, rl * 1.52, rl * 1.48], [-thigh * L.short + 0.018, rl * 1.38, rl * 1.36], [0.02, rl * 1.36, rl * 1.38]], nn(14), function (u) { return u < 0.45 ? '#6E7C99' : pantsCol; });
        // 옆 주머니
        th.at(TR(s * rl * 1.3, -thigh * 0.18, 0.0, 0, 0, s * 0.05)).rbox(0.02, 0.065, 0.07, 5, pantsSh, 8, 4); th.at(null);
        sn.loft([[-shin + 0.01, rl * 0.6, rl * 0.6], [-shin * 0.55, rl * 0.74, rl * 0.8], [0.012, rl * 0.74, rl * 0.76]], nn(12), S.skin);
        sn.ell(rl * 0.78, rl * 0.7, rl * 0.78, S.skin, nn(10), 6);
        // 주름진 두꺼운 양말
        sn.loft([[-shin + 0.02, rl * 0.86, rl * 0.86], [-shin * 0.82, rl * 0.98, rl * 1.0], [-shin * 0.74, rl * 0.92, rl * 0.94], [-shin * 0.66, rl * 1.0, rl * 1.02], [-shin * 0.6, rl * 0.86, rl * 0.9]], nn(12), L.sock);
      } else {
        var bag = L.bag;
        fold(th,rl*bag,rl*bag,[[-thigh-0.03,0.89,0.77],[-thigh+0.02,1,1.08],[-thigh+0.04,0.88,0.73],
          [-thigh+0.075,1,1.12],[-thigh*0.52,1,0.92],[-thigh*0.29,1.076,1],[-thigh*0.15,1.01,0.83],[0.02,1.08,0.78]],14,pantsCol,s*1.5);
        // 카고 주머니(휴) / 바지 주름(온우)
        if (id === 'hyu') {
          th.at(TR(s * rl * bag * 1.0, -thigh * 0.55, 0.008, 0, s * 0.15, 0)).rbox(0.028, 0.11, 0.095, 5, '#A07A46', 8, 4);
          th.at(TR(s * rl * bag * 1.03, -thigh * 0.38, 0.008, 0, s * 0.15, 0)).rbox(0.022, 0.03, 0.1, 5, pantsSh, 8, 4); th.at(null);
        }
        sn.ell(rl * bag * 0.94, rl * bag * 0.9, rl * bag * 0.94, pantsCol, nn(12), 6);
        if (id === 'hyu') {   // 조거 밑단: 발목에서 오므라든다
          fold(sn,rl*bag,rl*bag,[[-shin+0.034*H,0.73,0.65],[-shin+0.049*H,1,1.1],[-shin+0.064*H,0.86,0.67],
            [-shin+0.083*H,0.99,1.16],[-shin+0.097*H,0.91,0.87],[-shin*0.41,0.97,0.94],[-0.065,0.9,0.74],[-0.034,0.98,1.03],[0.02,0.94,0.8]],14,pantsCol,-s);
          sn.loft([[-shin + 0.004 * H, rl * 0.82, rl * 0.82], [-shin + 0.03 * H, rl * 0.86, rl * 0.86], [-shin + 0.042 * H, rl * bag * 0.9, rl * bag * 0.9]], nn(14), L.cuff);
        } else {               // 곧은 통바지, 두 번 접은 단
          fold(sn,rl*bag,rl*bag,[[-shin+0.068*H,0.98,0.67],[-shin+0.097*H,0.99,1.06],[-shin*0.473,0.961,0.9],
            [-shin*0.23,0.98,1.04],[-0.044,0.9,0.77],[-0.018,1.01,1.02],[0.02,0.94,0.81]],14,pantsCol,s*0.56);
          sn.loft([[-shin + 0.035 * H, rl * bag * 1.03, rl * bag * 1.03], [-shin + 0.05 * H, rl * bag * 1.06, rl * bag * 1.06], [-shin + 0.072 * H, rl * bag * 1.05, rl * bag * 1.05], [-shin + 0.074 * H, rl * bag * 0.98, rl * bag * 0.98]], nn(14), function (u) { return u > 0.3 && u < 0.4 ? '#BCA078' : L.roll; });
        }
      }
      // 양말에서 신발 목까지 잇는다. 접혀 올라간 바짓단 아래도 끊기지 않는다.
      sn.loft([[-shin-0.018,rl*0.67,rl*0.67],[-shin+0.015,rl*0.72,rl*0.72],[-shin+0.064*H,rl*0.77,rl*0.77]], nn(12),
        id === 'choeon' ? L.sock : id === 'onwoo' ? '#D3BA97' : '#F3E6CD');
      // 신발: 발목 관절 기준, 바닥 = -ank, 앞 = +z. 뒤꿈치에서 앞코까지 둥근 네모 단면을 잇는다.
      var sole = -ank, len = 0.162 * H * (id === 'choeon' ? 1.08 : 1.04), wid = 0.06 * H * (id === 'choeon' ? 1.15 : 1.05);
      var heel = -len * 0.27, soleH = id === 'onwoo' ? 0.02 : id === 'hyu' ? 0.03 : 0.032;
      var instep = ank * 1.05 + 0.012;
      var shoeCol = id === 'choeon' ? L.boot : L.shoe, shoeSh = id === 'choeon' ? L.bootSh : L.shoeSh;
      var ALONG = TR(0, 0, 0, PI / 2, 0, 0);      // 고리를 앞(+z) 방향으로 쌓는다: 고리의 z = -높이
      function zr(f, hw, top, bot) { var y0 = sole + (bot == null ? soleH * 0.6 : bot), y1 = sole + top; return [heel + len * f, hw, (y1 - y0) / 2, 0, -(y0 + y1) / 2]; }
      var body = [zr(-.021,0,soleH+.004,soleH+.004),zr(-0.02, wid * 0.22, soleH + 0.02), zr(0.0, wid * 0.4, instep * 0.95), zr(0.12, wid * 0.46, instep * 1.0), zr(0.32, wid * 0.5, instep * 0.92),
        zr(0.55, wid * 0.53, instep * 0.78), zr(0.75, wid * 0.54, instep * 0.62), zr(0.88, wid * 0.5, instep * 0.54), zr(0.96, wid * 0.4, instep * 0.46), zr(0.995, wid * 0.24, instep * 0.34), zr(1.005, wid * 0.06, instep * 0.18)];
      ft.at(ALONG).loft(body, nn(16), function (u, v, p) {
        var hy = (p.y - sole - soleH) / instep, f = (p.z - heel) / len;
        if (hy > 0.4 && f > 0.3 && f < 0.72 && Math.abs(p.x) < wid * 0.2) return shoeSh;              // 끈 자리
        if (L.toe && f > 0.84 && (id !== 'onwoo' || hy < 0.32)) return L.toe;                           // 앞코 덧댐
        if (L.stripe && Math.abs(p.x) > wid * 0.3) {                                                    // 휴: 옆 줄무늬 둘
          var sq = f + hy * 0.28; if ((sq > 0.44 && sq < 0.5) || (sq > 0.54 && sq < 0.6)) return L.stripe;
        }
        if (f < 0.14) return shoeSh;                                                                    // 뒤꿈치 덧댐
        return shoeCol;
      }, { e: 3.2 });
      // 밑창: 조금 더 넓고 납작하게, 아래는 홈 파인 바닥
      var soleR = [zr(-0.032,0,soleH*0.5,soleH*0.5),zr(-0.03, wid * 0.36, soleH, 0), zr(-0.01, wid * 0.46, soleH, 0), zr(0.2, wid * 0.54, soleH, 0), zr(0.6, wid * 0.56, soleH, 0), zr(0.92, wid * 0.5, soleH, 0), zr(1.01, wid * 0.32, soleH, 0), zr(1.025, wid * 0.08, soleH * 0.7, soleH * 0.1), zr(1.026,0,soleH*0.4,soleH*0.4)];
      ft.loft(soleR, nn(16), function (u, v, p) {
        var h = (p.y - sole) / soleH;
        if (L.line && h > 0.42 && h < 0.56) return L.line;
        return h < (id === 'onwoo' ? 0.2 : 0.5) ? L.lug : L.sole;
      }, { e: 4 });
      ft.at(null);

      // 발등의 내리막에 맞춰 묶은 끈. 양 끝은 신발 속으로 파묻는다.
      for (var lk = 0; lk < 4; lk += lite ? 2 : 1) {
        var lf=0.33+lk*0.09, lz=heel+len*lf, ly=sole+instep*lerp(0.915,0.748,lk/3)+0.0015;
        var zig = lk%2 ? 0.007 : -0.007;
        ft.tube([V(-wid*0.357,ly-0.013,lz+zig),V(-wid*0.214,ly-0.31*zig,lz+zig*0.56),V(0,ly+0.0008,lz),
          V(wid*0.214,ly+0.31*zig,lz-zig*0.56),V(wid*0.357,ly-0.013,lz-zig)],0.0035,L.lace,5);
      }
      // 발목 둘레: 신발 몸통 위에서 발목을 감싸고 올라온다 (등산화 목 / 운동화 목 / 하이톱 목)
      var cLow = sole + soleH + instep * 0.32, cTop = L.top;
      ft.loft([[cLow, wid * 0.42, wid * 0.56, 0, heel * 0.32], [lerp(cLow, cTop, 0.55), rl * 0.94, rl * 1.0, 0, -0.008], [cTop - 0.008, rl * 0.98, rl * 1.03, 0, -0.006], [cTop, rl * 0.9, rl * 0.94, 0, -0.006]], nn(14),
        function (u) { return u > 0.55 ? L.pad : shoeCol; }, { e: 2.4 });
      if (id === 'choeon') {
        for (var ribNo=0;ribNo<3;ribNo++) {
          var ry=0.015+ribNo*0.023;
          sn.at(TR(0,-shin+ry,0,0,0,s*0.08*(ribNo-1))).loft([[-0.011,rl*0.91,rl*0.93],
            [0,rl*1.033,rl*1.029],[0.01,rl*0.931,rl*0.912]],nn(12),
            function(u){return mixC('#D1BFA5',L.sock,sstep(0,0.6,u));});
        }
        sn.at(null);
      }
      if (id === 'onwoo') {      // 하이톱 안쪽 복사뼈 동그란 덧댐
        ft.at(TR(-s * rl * 0.99, lerp(cLow, cTop, 0.62), -0.004, 0, -s * PI / 2, 0)).loft([[0, 0.012, 0.012], [0.002, 0.011, 0.011], [0.0024, 0.001, 0.001]], 10, '#F2EEE4');
        ft.at(null);
      }
      knee.add(sn.mesh(MAT('body'))); hip.add(th.mesh(MAT('body'))); foot.add(ft.mesh(MAT('body')));
      knee.add(foot); hip.add(knee); rig.add(hip);
      parts.feet.push(foot);
      // 좌우 보폭을 두고 선다. 발목 회전은 골반의 좌우 기울기를 상쇄한다.
      hip.rotation.order = 'ZXY';
      return { hip: hip, knee: knee, foot: foot, side: s, z: 0, twist: 0, liftTurn: 0, offset: 0, spread: null, liftSpread: 0, y: 0, lift: 0, liftZ: 0, phaseOff: s > 0 ? 0 : 0.5, toeZ: heel + len * 1.03, heelZ: heel - len * 0.03 };
    }
    var legL = makeLeg(1), legR = makeLeg(-1);

    /* ---- 움직임 ---- */
    var rnd = rng({ choeon: 5, hyu: 9, onwoo: 13 }[id] + (opt.seed || 0));
    var st = { t: rnd() * 10, ph: 0, spd: 0, w: 0, run: 0, yaw: null, yawRate: 0, act: null, actT: 0, actLen: 0.9,
      blink: 1.5 + rnd() * 2, blinkOn: 0, expr: 'base', exprUntil: 0, hipH: 0, gait: 0, stepIdle: 0 };
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    // The adventure rigs are also used on static menus. Follow-through is
    // local to this instance and never changes cached face/cloth geometry.
    var inAdventure=!!document.querySelector('.ex-round');
    var lastVelocity=0, lagTip=0, tipSpeed=0, lagSide=0, sideSpeed=0;
    var attention = 0, waiting = 0, bagSlide = 0, bagPitch = 0;
    var beatStart = id==='choeon' ? 2.85 : id==='hyu' ? 1.32 : 4.78;
    var beatCycle = id==='choeon' ? 8.32 : id==='hyu' ? 6.87 : 9.74;
    var Lmax = legLen * 0.985;
    var footAlign = new T.Quaternion(), footRot = new T.Euler(0,0,0,'YXZ');
    function ik(leg, z, y, hipH) {
      // 엉덩이(높이 hipH)에서 발목(앞 z, 높이 y)까지 두 마디 다리
      var dy = Math.hypot(hipH - y, leg.offset), d = Math.min(Math.hypot(z, dy), legLen * 0.9995), a = thigh, b = shin;
      var alpha = Math.atan2(z, dy);
      var gam = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
      var inner = Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
      leg.hip.rotation.x = -(alpha + gam);
      leg.knee.rotation.x = PI - inner;
    }
    function footPhase(leg) { return (st.ph + leg.phaseOff) % 1; }
    /* 팔 자세는 손목 자리(가슴 기준)와 팔꿈치가 향할 쪽으로 정한다. 두 마디 팔을 풀어 어깨·팔꿈치를 돌린다. */
    var CH = function (x, y, z) { return V(x, y - pivotY, z); };
    var reachLen = ua + fa;
    function hang(arm, dz, dy) {
      var S = arm.sh.position;
      return V(S.x + arm.side * 0.03, S.y - reachLen * 0.955 + (dy || 0), S.z + 0.035 + (dz || 0));
    }
    var front = B.depth * 1.08 + jacket.add;
    var strapL = strapPts[1][7].clone(), mid = function (f) { return lerp(waistY, shY, f); };
    var POSE = {
      choeon: {
        idle: { R: { at: CH(-B.shW * 1.49, shY + 0.002*H, front + 0.087), pole: V(-0.8, -1, 0.15) }, L: { at: CH(strapL.x + 0.031, strapL.y - 0.056, strapL.z + 0.063), pole: V(1, -0.8, -0.2) } },
        walk: { R: { at: 'hangFwd', pole: V(-0.4, 0, -1) } }
      },
      hyu: {
        idle: { L: { at: CH(0.028, mid(0.55), front + 0.17), pole: V(1, -0.7, -0.4) }, R: { at: CH(-0.106, mid(0.765), front + 0.082), pole: V(-1, -0.6, -0.3) } },
        walk: { L: { at: 'hangFwd', pole: V(0.4, 0, -1) } }
      },
      onwoo: {
        idle: { R: { at: CH(-B.chestW * 0.61, mid(0.225), front + 0.096), pole: V(-1, -0.8, -0.35) }, L: { at: CH(B.hipW * 1.1, hipY + 0.052*H, B.depth * 0.98), pole: V(1, 0.15, -1), pocket: true } },
        walk: { R: { at: CH(-B.chestW * 0.42, mid(0.2), front + 0.09), pole: V(-1, -0.8, -0.35) } }
      }
    }[id];
    // 소품이 가슴 기준으로 바라볼 방향 (기준 틀의 x, y 축)
    function basisQ(x, y) {     // y가 주축, x는 y에 수직이 되도록 맞춘다
      var Y = y.clone().normalize(), X = x.clone().addScaledVector(Y, -x.dot(Y)).normalize(), Z = V().crossVectors(X, Y);
      return new T.Quaternion().setFromRotationMatrix(M4().makeBasis(X, Y, Z));
    }
    var PROP_Q = {
      telescope: { idle: basisQ(V(0, 0, 1), V(0.75, 0.55, -0.4)), walk: basisQ(V(1, 0, 0), V(0, 0.5, -1)) },
      notebook: { idle: basisQ(V(-0.12, 0.62, 1), V(-0.16, 1,-0.28)), walk: basisQ(V(1, 0, 0.3), V(0, 0.25, 1)) },
      pencil: { idle: basisQ(V(1, 0, 0), V(-0.35, 0.55, -0.3)), walk: basisQ(V(1, 0, 0), V(0, 0.2, -1)) },
      book: { idle: basisQ(V(-0.22, 0, 1), V(-0.25, 1, 0.026)), walk: basisQ(V(0.15, 0, 1), V(0, 1, 0.08)) }
    };
    var _u = V(), _v = V(), _E = V(), _X = V(), _Y = V(), _Z = V(), _f = V(), _mb = M4();
    function solveArm(arm, target, pole) {
      var S = arm.sh.position, d = _u.subVectors(target, S), dist = Math.max(1e-4, d.length()), a = ua, b = fa;
      var reach = clamp(dist, Math.abs(a - b) + 0.01, (a + b) * 0.999);
      d.multiplyScalar(1 / dist);
      _v.copy(pole).addScaledVector(d, -pole.dot(d));
      if (_v.lengthSq() < 1e-6) _v.set(0, 0, -1).addScaledVector(d, d.z);
      _v.normalize();
      var cosA = clamp((a * a + reach * reach - b * b) / (2 * a * reach), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
      _E.copy(S).addScaledVector(d, a * cosA).addScaledVector(_v, a * sinA);
      _Y.subVectors(S, _E).normalize();
      _f.copy(S).addScaledVector(d, reach).sub(_E).normalize();
      _Z.copy(_f).addScaledVector(_Y, -_f.dot(_Y));
      if (_Z.lengthSq() < 1e-6) _Z.set(0, 0, 1).addScaledVector(_Y, -_Y.z);
      _Z.normalize(); _X.crossVectors(_Y, _Z);
      arm.sh.quaternion.setFromRotationMatrix(_mb.makeBasis(_X, _Y, _Z));
      var inner = Math.acos(clamp((a * a + b * b - reach * reach) / (2 * a * b), -1, 1));
      arm.el.rotation.set(-(PI - inner), 0, 0);
    }
    var _qa = new T.Quaternion(), _qb = new T.Quaternion();
    function aimProp(g, wr, q) {        // 소품을 가슴 기준 방향 q로
      _qa.copy(wr.parent.parent.quaternion).multiply(wr.parent.quaternion).multiply(wr.quaternion).invert();
      g.quaternion.copy(_qa.multiply(q));
    }
    function poseArm(arm, k, swing, act, w) {
      var key = arm.side > 0 ? 'L' : 'R', pi = POSE.idle[key], pw = POSE.walk[key];
      var free = hang(arm, swing * reachLen * 0.42, Math.abs(swing) * reachLen * 0.12 - (1 - w) * 0.0);
      var walkAt = !pw ? free : pw.at === 'hangFwd' ? hang(arm, 0.12 + swing * reachLen * 0.12, reachLen * 0.16) : pw.at;
      var walkPole = pw ? pw.pole : V(arm.side * 0.35, 0, -1);
      var idleAt = pi ? pi.at : hang(arm, 0.0, 0.005 * Math.sin(st.t * 1.7));
      var idlePole = pi ? pi.pole : V(arm.side * 0.35, 0, -1);
      var at = walkAt.clone().lerp(idleAt, k), pole = walkPole.clone().lerp(idlePole, k);
      if(k>0 && pi && !pi.pocket) {
        // 휴가 노트에 짤막하게 적는 동안 최온은 망원경을 어깨에 걸쳐 든다.
        var beat = Math.sin(st.t*1.83);
        at.y += k * 0.009 * beat;
        if(id==='hyu' && arm.side<0) {
          at.x += k * 0.016 * Math.sin(st.t*4.5);
          at.y += k * 0.005 * Math.cos(st.t*8.3);
        }
      }
      if (act > 0) {
        var actAt = st.act === 'wave' ? (arm.side < 0 ? CH(-B.shW * (1.65 + 0.56*Math.sin(st.actT*14)), shY + 0.185*H, 0.146) : null)
          : st.act === 'press' ? CH(arm.side * 0.07, waistY - 0.02 * H, front + 0.24) : CH(arm.side * 0.1, shY - 0.06 * H, front + reachLen * 0.55);
        if (actAt) { at.lerp(actAt, act); pole.lerp(V(arm.side, -0.5, -0.4), act); }
      }
      solveArm(arm, at, pole.normalize());
      var pocket = pi && pi.pocket ? k * (1 - act) : 0;
      arm.wr.scale.set(1, 1 - 0.45 * pocket, 1);
      var held = k * (1 - act);
      arm.wr.rotation.set(0.15 * (1 - k),0,arm.side * held * -0.16);
      if (st.act==='wave' && arm.side<0) arm.wr.rotation.z += 0.47 * act * Math.sin(st.actT * 13.8);
    }
    function setExpr(name) {
      if (name === st.shown) return;
      st.shown = name;
      faceMesh.material = faceMat(name);
    }
    function update(dt, speed) {
      dt = clamp(dt || 0, 0, 0.1); speed = Math.abs(speed || 0);
      st.t += dt;
      // 방향 전환: 그룹이 돈 빠르기
      var yaw = group.rotation.y; if (st.yaw === null) st.yaw = yaw;
      var dyaw = Math.atan2(Math.sin(yaw - st.yaw), Math.cos(yaw - st.yaw)); st.yaw = yaw;
      if (dt > 0) st.yawRate += (dyaw / dt - st.yawRate) * Math.min(1, dt * 12);
      var spin = clamp(Math.abs(st.yawRate) / 2.5, 0, 1) * (1 - sstep(0.3, 0.8, speed));
      st.spd += (speed - st.spd) * Math.min(1, dt * 10);
      st.run += (sstep(1.9, 3.0, speed) - st.run) * Math.min(1, dt * 6);
      var r = st.run;
      var moving = speed > 0.04 || spin > 0.15;
      var settled = Math.abs(legL.z) < 0.004 && Math.abs(legR.z) < 0.004 && legL.lift < 0.001 && legR.lift < 0.001;
      st.gait += ((moving || !settled ? 1 : 0) - st.gait) * Math.min(1, dt * (moving ? 10 : 4));
      var w = sstep(0, 1, st.gait) * clamp(Math.max(st.spd / 0.9, spin, settled ? 0 : 0.5), 0, 1);
      st.w = w;
      // 걸음 박자(한 주기 = 두 걸음)와 디딤 비율
      var gs = Math.max(speed, 0.6 * spin, moving || settled ? 0 : 0.55);
      // 빠른 제자리 회전에는 짧은 반걸음을 넣는다. 디딤 때 회전각을 반대로 누적해
      // 바닥에 닿은 신발이 몸을 따라 회전하지 않고, 발을 들 때 다음 방향을 향한다.
      var pivot = (1-sstep(0.07,0.5,speed)) * sstep(0.34,3.2,Math.abs(st.yawRate));
      var f = (1.05 + 0.42 * gs) * Math.sqrt(1.6 / H) + 2.12*pivot;
      var beta = lerp(0.5,lerp(0.62,0.4,r),sstep(0.1,0.75,speed));
      var lateral = lerp(id === 'choeon' ? 0.073 : 0.058, 0.009, w) + 0.017*pivot;
      if (moving || !settled) st.ph = (st.ph + f * dt) % 1;
      var stance = speed * beta / f;           // 디딘 발이 한 번에 뒤로 가는 거리
      [legL, legR].forEach(function (leg) {
        var ph = footPhase(leg);
        var restSpread = (id === 'choeon' ? 0.073 : 0.058) * (1 + (id === 'choeon' ? -0.37 : 0.19) * leg.side);
        var spreadGoal = speed<0.06 && Math.abs(st.yawRate)<0.45 ? restSpread : lateral;
        if (leg.spread === null) leg.spread = restSpread;
        if (ph < beta) {                       // 디딤: 땅에 붙어 몸이 가는 만큼 뒤로
          if (leg.lift > 0) { leg.lift = 0; }
          leg.z -= speed * dt;
          if (!moving) leg.spread += clamp(restSpread-leg.spread,-dt*0.062,dt*0.062);
          if (speed < 0.06 && Math.abs(dyaw)>1e-6) {
            leg.twist = clamp(leg.twist - dyaw, -1.256, 1.256);
          } else if (!moving && Math.abs(leg.twist)>0.0002) {
            leg.twist *= Math.max(0, 1-dt*4);
          }
          leg.swing = false;
        } else {                               // 들기: 다음 디딜 자리로
          var s = (ph - beta) / (1 - beta);
          if (!leg.swing) { leg.swing = true; leg.liftZ = leg.z; leg.liftTurn = leg.twist; leg.liftSpread = leg.spread; }
          var target = (moving ? stance * 0.5 : 0);
          leg.z = lerp(leg.liftZ, target, sstep(0, 1, s));
          var lead = clamp(st.yawRate*beta/(2*f),-0.54,0.54) * pivot;
          leg.twist = lerp(leg.liftTurn, lead, sstep(0,0.94,s));
          leg.spread = lerp(leg.liftSpread,spreadGoal,sstep(0,0.89,s));
          leg.lift = Math.pow(Math.sin(PI * s), 1.2) * legLen * (moving ? 0.07 + 0.07 * r : 0.035) * clamp(Math.max(gs, 0.3), 0, 1.2);
        }
      });
      // 엉덩이 높이: 디딘 발이 닿는 데까지
      var hipH = Lmax + ank, any = false;
      [legL, legR].forEach(function (leg) {
        var spread = leg.spread;
        leg.offset = leg.side * ((hipX + spread) * Math.cos(leg.twist) - hipX);
        leg.depth = leg.z - leg.side * (hipX + spread)*Math.sin(leg.twist);
        if (!leg.swing) { any = true; hipH = Math.min(hipH, ank + Math.sqrt(Math.max(0, Lmax * Lmax - leg.depth * leg.depth - leg.offset*leg.offset))); }
      });
      if (!any) hipH = Math.max(hipY - legLen*0.06, st.hipH);
      // 기울어지는 순간의 무릎 압축
      if (any) hipH -= 0.008 * w * (1+Math.sin(TAU*2*st.ph)) + 0.012 * pivot;
      st.hipH = hipH;
      rig.position.y = hipH - hipY;
      [legL, legR].forEach(function (leg) {
        // 발 기울기: 뗄 때 뒤꿈치가 들리고(+) 내디딜 때 앞코가 들린다(-). 앞코·뒤꿈치가 땅 밑으로 가지 않게 발목을 그만큼 올린다.
        var sw = (footPhase(leg) - beta) / (1 - beta);
        var pitch = leg.swing ? 0.25 * Math.sin(PI * clamp(sw * 1.3 - 0.15, 0, 1)) * w - 0.1 * w * sstep(0.85, 1, sw) : 0;
        var lever = pitch > 0 ? leg.toeZ : -leg.heelZ, a = Math.abs(pitch);
        var clear = ank * (Math.cos(a) - 1) + lever * Math.sin(a);
        var ankleY = ank + Math.max(leg.lift, clear + 0.001);
        ik(leg,leg.depth,ankleY,hipH);
        leg.hip.rotation.z = Math.atan2(leg.offset,hipH-ankleY);
        var toeOut = leg.side * lerp(id === 'choeon' ? 0.29 : 0.21,0.041,w);
        footRot.set(pitch, leg.twist + toeOut,0,'YXZ');
        leg.foot.quaternion.copy(leg.hip.quaternion).multiply(leg.knee.quaternion).invert().multiply(footAlign.setFromEuler(footRot));
      });
      // 몸통: 앞으로 조금 기울고 골반과 어깨가 반대로 돈다
      var zn = stance > 0.02 ? clamp(legL.z / (stance * 0.5), -1, 1) : 0;
      var breath = Math.sin(st.t * (id==='choeon' ? 1.91 : id==='hyu' ? 1.73 : 1.52));
      var ease = (1-w) * (0.92+0.08*breath), sway = Math.sin(st.ph*TAU);
      var restAngle = id==='choeon' ? -0.152 : id==='hyu' ? 0.098 : -0.091;
      var lean = (0.04 + 0.12 * r) * clamp(st.spd / 1.2, 0, 1);
      var turnLean = clamp(-st.yawRate * st.spd * 0.035, -0.12, 0.12);
      // 골반 비틀림은 골반 겉모습에만 준다. rig를 돌리면 엉덩이 관절이 움직여 디딘 발이 끌린다.
      rig.rotation.set(0, 0, 0);
      pelvisMesh.rotation.set(0, -0.08 * zn * w, 0);
      // 몸짓 진행
      var act = 0;
      if (st.act) { st.actT += dt; var ta = st.actT / st.actLen; act = ta < 0.3 ? sstep(0, 0.3, ta) : 1 - sstep(0.65, 1, ta); if (ta >= 1) st.act = null; }
      chest.rotation.set(lean + 0.012 * breath * (1 - w) + (st.act === 'press' || st.act === 'push' ? 0.3 : 0.1) * act, 0.092*zn*w + restAngle*ease*1.37, turnLean * 0.5 + 0.027*sway*w + ease * restAngle*0.75);
      // 머리: 돌아서는 쪽을 먼저 본다, 쉬면 살짝 둘러본다
      var idleLook = (1 - w) * (0.08 * Math.sin(st.t * 0.43) + 0.04 * Math.sin(st.t * 1.13));
      var lookUp = { choeon: 0.107, hyu: 0.078, onwoo: 0.049 }[id] * (1 - w);
      headG.rotation.set(-lean * 0.6 - lookUp + 0.02 * Math.sin(st.t * 0.7) * (1 - w) + 0.25 * act * (st.act === 'press' ? 1 : 0.4), clamp(st.yawRate * 0.12, -0.45, 0.45) - 0.12 * zn * w + idleLook - restAngle*ease*1.91, ease * ((id==='choeon' ? 0.249 : id==='hyu' ? 0.099 : 0.187) + 0.019*Math.sin(st.t*0.8)) - 0.014*sway*w);
      // 가방은 어깨끈 위쪽을 축으로 발을 디딘 뒤 조금 늦게 따라온다.
      var damp = 1-Math.exp(-dt*13), motion = reduce && reduce.matches ? 0 : 1;
      var rebound = Math.sin(TAU*2*st.ph-.9) * w;
      bagSlide += damp*(motion*(sway*w*.042 + clamp(st.yawRate*.033,-.082,.082))-bagSlide);
      bagPitch += damp*(motion*(.013*breath*(1-w) + .032*w + .043*rebound)-bagPitch);
      packMesh.rotation.set(bagPitch,0,bagSlide);
      packMesh.position.y = hinge-pivotY + motion*(.0035*breath*(1-w)+.009*rebound);
      // 지시받은 동작이 먼저다. 대기가 길어지면 최온은 먼 곳을, 휴는 수첩을, 온우는 옆 친구를 살핀다.
      waiting = moving || st.act || st.expr!=='base' || !motion ? 0 : waiting+dt;
      var beatTime = waiting%beatCycle - beatStart;
      var observe = sstep(0,.61,beatTime)*(1-sstep(1.73,2.38,beatTime));
      attention += (observe-attention)*(1-Math.exp(-dt*12));
      var focus = attention*(1-act)*(1-w)*motion;
      headG.rotation.x += focus*(id==='hyu' ? .43 : id==='choeon' ? -.121 : .1+.066*Math.sin(beatTime*5));
      headG.rotation.y += focus*(id==='hyu' ? -.073 : id==='choeon' ? -.27 : -.36);
      headG.rotation.z -= focus*(id==='choeon' ? .18 : .09);
      // 팔과 소품
      var A = lerp(0.55, 1.0, r) * clamp(st.spd / 1.1, 0.25, 1), k = 1 - w;
      poseArm(armL, k, A * zn, act, w);
      poseArm(armR, k, -A * zn, id === 'onwoo' ? act * 0.3 : act, w);
      Object.keys(parts.props).forEach(function (name) {
        var g = parts.props[name], pq = PROP_Q[name];
        _qb.copy(pq.walk).slerp(pq.idle, k);
        aimProp(g, g.parent.parent, _qb);
      });
      if(inAdventure && dt>0){
        var force=clamp((speed-lastVelocity)/(dt*24),-1,1);
        lastVelocity=speed;
        var windPitch=motion*(.055*force+.048*rebound+.011*breath+.024*w);
        var windSide=motion*(clamp(-st.yawRate*.022,-.092,.092)+.023*sway*w);
        // Damped secondary motion, integrated below 1/90 s even at low frame rates.
        var ticks=Math.ceil(dt*90),sub=dt/ticks;
        for(var ii=0;ii<ticks;ii++){
          tipSpeed+=sub*(248*(windPitch-lagTip)-16*tipSpeed);lagTip+=sub*tipSpeed;
          sideSpeed+=sub*(212*(windSide-lagSide)-15*sideSpeed);lagSide+=sub*sideSpeed
        }
        hairMesh.rotation.set(-lagTip*.56,lagSide*.21,lagSide*.52);
        hairMesh.position.y=motion*Math.max(0,lagTip)*.105;
        chestMeshes[1].rotation.z=lagSide*.29;
        packMesh.rotation.x+=lagTip*.77;packMesh.rotation.z+=lagSide*.72;
        headG.rotation.x-=lagTip*.61;headG.rotation.z+=lagSide*.44;
        chest.rotation.x+=motion*.047*force;
      }
      // 표정과 깜빡임
      st.blink -= dt;
      if (st.blink < 0) { st.blinkOn = 0.13; st.blink = 2.2 + rnd() * 3.2; }
      if (st.blinkOn > 0) st.blinkOn -= dt;
      if (st.exprUntil && st.t > st.exprUntil) { st.expr = 'base'; st.exprUntil = 0; }
      var expression = focus > .18 && st.expr==='base' ? 'attentive' : st.expr;
      if(inAdventure && motion && expression==='base' && (st.run>.63 || Math.abs(st.yawRate)>2.6))expression='attentive';
      setExpr(st.blinkOn > 0 && st.expr === 'base' ? 'blink' : expression);
    }
    function act(kind) { st.act = kind || 'reach'; st.actT = 0; st.actLen = kind === 'wave' ? 1.4 : 0.9; }
    function express(name, seconds) { st.expr = name || 'base'; st.exprUntil = seconds ? st.t + seconds : 0; }
    st.shown = 'base';
    update(0, 0);
    parts.head = headG; parts.chest = chest; parts.rig = rig; parts.arms = [armL, armR]; parts.legs = [legL, legR];
    // 관통 검사용 속심(몸 겉면보다 조금 안쪽의 타원체). torso는 chest 기준, head는 headOff 기준 좌표.
    parts.core = {
      torso: { frame: chest, c: [0, (waistY + shY) / 2 - pivotY, 0], r: [B.chestW * 0.85, (shY - waistY) / 2 * 0.9, B.depth * 0.85] },
      head: { frame: headOff, c: [0, 0, 0], r: [head.hw * 0.95, R * 0.95, head.hd * 0.95], low: S.shape.low, front: S.shape.front },
      limb: B.leg * 0.8
    };
    return { id: id, group: group, update: update, act: act, express: express, parts: parts,
      size: { height: H, headHeight: head.R * (1 + S.shape.low), age: S.age } };
  }

  BO3D.models.trioKid = makeTrioKid;
  BO3D.models.trioSpec = SPEC;
})();
