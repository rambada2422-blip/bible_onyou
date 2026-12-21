/* 장면 구성, 모델 배치, 공통 도구. game.js가 공유 상태 G를 전달하고 초기화 순서를 정한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.scene = function (G) {
  'use strict';
  var IC, W, AV, sr, si, sh, sx, sz;

  function H(x, z) { return G.cur === 'jordan' && G.JL ? G.JL.height(x, z) : W['height'](x, z); }
  function WALK(x, z) { return G.cur === 'jordan' && G.JL ? G.JL.walkable(x, z) : W['walkable'](x, z); }

  /* ── 작은 도구 ── */
  function el(tag, props) {
    var n = document.createElement(tag), i, k;
    props = props || {};
    for (k in props) {
      if (k === 'class') n.className = props[k];
      else if (k === 'text') n.textContent = props[k];
      else if (k === 'html') n.innerHTML = props[k];
      else if (k === 'on') { for (var ev in props.on) n.addEventListener(ev, props.on[ev]); }
      else if (props[k] !== null && props[k] !== undefined && props[k] !== false) n.setAttribute(k, props[k]);
    }
    for (i = 2; i < arguments.length; i++) add(n, arguments[i]);
    return n;
  }
  function add(n, kid) {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(function (x) { add(n, x); });
    else n.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
  }
  function tx(v) { return typeof v === 'string' ? v : (v[G.S.tier] || v.t2); }
  function icon(name) { return el('span', { html: IC[name] || '' }).firstChild; }
  function refChip(ref, dark) { return el('span', { class: 'ref' + (dark ? ' dark' : '') }, icon('bookline'), ref); }
  function avatar(key) {
    if (!AV[key]) return el('span', { class: 'avatar' });
    // 사이트는 원화 WebP를 별도 파일로 묶는다. data: SVG 안에서는 그 상대 주소를 읽을 수 없다.
    var raster = /<image\s+href="([^"]+)"/.exec(AV[key]);
    var src = raster ? raster[1] : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(AV[key]);
    return el('img', { class: 'avatar', alt: '', src: src });
  }
  function sharonFace(key) {
    var png = BO3D.sharonData && BO3D.sharonData[key];
    if (!png) return null;
    return el('img', { class: 'avatar', alt: '', 'data-sharon': key, src: 'data:image/png;base64,' + png,
      on: { error: function () { this.remove(); } } });
  }
  function bookName(ref) {
    return ref.replace(/^출 /, '출애굽기 ').replace(/^창 /, '창세기 ').replace(/^수 /, '여호수아 ').replace(/(\d+):/, '$1장 ').replace(/$/, '절');
  }
  function dist2(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); }
  function lerpAngle(a, b, t) { var d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * t; }

  /* ── 모델 (없으면 단순한 대체 모형) ── */
  function fallback(color, h, r) {
    var g = new G.T.Group();
    var body = new G.T.Mesh(new G.T.CylinderGeometry(r * 0.8, r, h * 0.7, 10), new G.T.MeshStandardMaterial({ color: color, flatShading: true }));
    body.position.y = h * 0.35; body.castShadow = true;
    var head = new G.T.Mesh(new G.T.SphereGeometry(r * 0.9, 10, 8), new G.T.MeshStandardMaterial({ color: '#E8B48A', flatShading: true }));
    head.position.y = h * 0.85; head.castShadow = true;
    g.add(body); g.add(head);
    return g;
  }
  function mk(name, arg, fb) { try { if (G.M[name]) return G.M[name](arg); } catch (e) { console.error('model ' + name, e); } return fb(); }
  function mkKid(key) { return mk('kid', key, function () { return { group: fallback(G.C.chars[key].color, { choeon: 1.35, hyu: 1.55, onwoo: 1.72 }[key], 0.24), update: function () {} }; }); }

  function place(obj, x, z, lift) { obj.position.set(x, H(x, z) + (lift || 0), z); return obj; }
  function spawnKids() {
    var sc = G.cur === 'jordan' ? G.JL.scene : G.scene, st = G.cur === 'jordan' ? G.JL.P.start : G.P.start;
    ['choeon', 'hyu', 'onwoo'].forEach(function (k) {
      if (G.kids[k]) { G.scene.remove(G.kids[k].group); if (G.JL) G.JL.scene.remove(G.kids[k].group); }
      G.kids[k] = mkKid(k); sc.add(G.kids[k].group);
    });
    G.player = G.kids[G.S.ch];
    G.followers = ['choeon', 'hyu', 'onwoo'].filter(function (k) { return k !== G.S.ch; }).map(function (k) { return G.kids[k]; });
    place(G.player.group, st[0], st[1]);
    G.player.group.rotation.y = Math.PI;
    G.followers.forEach(function (f, i) { place(f.group, st[0] + (i ? 1.5 : -1.5), st[1] + 0.5); f.group.rotation.y = Math.PI; f.spd = 0; });
    G.trail = [];
    if (G.FX) G.FX.sortLayers(sc);
  }

  function updateSheep(dt) {
    var n = G.sheep ? G.sheep.length : 0, t = G.now || 0, fx = G.P.flock[0], fz = G.P.flock[1], bx = G.P.bush[0], bz = G.P.bush[1], i, j, s, o;
    var visitor = G.canMove() && G.player ? G.player.group.position : null;
    var hcx = [], hcz = [];
    for (i = 0; i < 3; i++) {
      var ha = t * 0.09 + i * 2.094 + Math.sin(t * 0.05 + i) * 0.45, hr = 2.4 + Math.sin(t * 0.11 + i * 1.7) * 1.5;
      hcx[i] = fx + Math.cos(ha) * hr;
      hcz[i] = fz + Math.sin(ha) * hr;
    }
    for (i = 0; i < n; i++) {
      s = G.sheep[i];
      var walk = Math.sin(t * 0.32 + s.ph + s.herd * 1.3) > -0.25 ? 1 : 0.12;
      var tx = hcx[s.herd] + Math.cos(s.oa + t * 0.04) * s.or;
      var tz = hcz[s.herd] + Math.sin(s.oa + t * 0.04) * s.or;
      var ax = (tx - s.x) * 0.55 * walk, az = (tz - s.z) * 0.55 * walk, cx = 0, cz = 0, vx = 0, vz = 0, cnt = 0;
      for (j = 0; j < n; j++) {
        if (i === j) continue;
        o = G.sheep[j];
        var dx = s.x - o.x, dz = s.z - o.z, d2 = dx * dx + dz * dz;
        if (d2 < 1.32 && d2 > 1e-5) {
          var d = Math.sqrt(d2), push = (1.15 - d) / d * 2.4;
          ax += dx * push; az += dz * push;
        } else if (d2 < 14.0) {
          cx += o.x; cz += o.z; vx += o.vx; vz += o.vz; cnt++;
        }
      }
      if (cnt > 0) {
        ax += ((cx / cnt - s.x) * 0.18 + (vx / cnt) * 0.35) * walk;
        az += ((cz / cnt - s.z) * 0.18 + (vz / cnt) * 0.35) * walk;
      }
      var attention = 0, turn = 0;
      if (visitor) {
        var toX = visitor.x - s.x, toZ = visitor.z - s.z, distance = Math.hypot(toX, toZ);
        attention = Math.max(0, Math.min(1, (4.8 - distance) / 2.2));
        var angle = Math.atan2(toX, toZ) - s.group.rotation.y;
        turn = Math.atan2(Math.sin(angle), Math.cos(angle));
        if (distance < 2.2 && distance > 0.01) {
          var retreat = (2.2 - distance) * 1.65 / distance;
          ax -= toX * retreat; az -= toZ * retreat;
        }
      }
      if (G.moses && G.moses.group) {
        var mdx = s.x - G.moses.group.position.x, mdz = s.z - G.moses.group.position.z, md = Math.sqrt(mdx * mdx + mdz * mdz);
        if (md < 1.4 && md > 1e-4) { ax += (mdx / md) * (1.4 - md) * 3.0; az += (mdz / md) * (1.4 - md) * 3.0; }
      }
      var dfx = s.x - fx, dfz = s.z - fz, df = Math.sqrt(dfx * dfx + dfz * dfz);
      if (df > 7.4) { ax -= (dfx / df) * (df - 7.4) * 2.5; az -= (dfz / df) * (df - 7.4) * 2.5; }
      s.vx = (s.vx + ax * dt) * Math.max(0, 1 - dt * 2.8);
      s.vz = (s.vz + az * dt) * Math.max(0, 1 - dt * 2.8);
      var spd = Math.sqrt(s.vx * s.vx + s.vz * s.vz), maxSpd = 0.68;
      if (spd > maxSpd) { s.vx = (s.vx / spd) * maxSpd; s.vz = (s.vz / spd) * maxSpd; spd = maxSpd; }
      if (spd < 0.03) { s.vx = 0; s.vz = 0; spd = 0; }
      s.x += s.vx * dt; s.z += s.vz * dt;
      dfx = s.x - fx; dfz = s.z - fz; df = Math.sqrt(dfx * dfx + dfz * dfz);
      if (df > 8.5) { s.x = fx + (dfx / df) * 8.5; s.z = fz + (dfz / df) * 8.5; }
      var dbx = s.x - bx, dbz = s.z - bz, db = Math.sqrt(dbx * dbx + dbz * dbz);
      if (db < 15.5 && db > 1e-4) { s.x = bx + (dbx / db) * 15.5; s.z = bz + (dbz / db) * 15.5; }
      place(s.group, s.x, s.z);
      if (spd > 0.04) s.group.rotation.y = lerpAngle(s.group.rotation.y, Math.atan2(s.vx, s.vz), Math.min(1, dt * 4.2));
      if (s.update) s.update(dt, spd / maxSpd, attention, turn);
    }
  }

  // 소프트웨어 렌더러에서만 쓴다. 장치 이름을 기록하거나 전송하지 않는다.
  function softwareScene() {
    try {
      var gl=G.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
      return !!ext && /SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    } catch (_) { return false; }
  }
  function contactShadows() {
    // 아이 셋과 모세, 양 떼의 접지 그림자를 한 번에 그린다.
    var T=G.T, sides=10, count=G.sheep.length+4, geo=new T.BufferGeometry();
    var loc=new T.BufferAttribute(new Float32Array(count*(sides+1)*3),3), uv=[], indices=[];
    for (var i=0;i<count;i++) {
      var base=i*(sides+1);
      uv.push(.5,.5);
      for(var j=0;j<sides;j++) {
        var a=j*2*Math.PI/sides;
        uv.push(.5+.5*Math.cos(a),.5+.5*Math.sin(a));
        indices.push(base,base+1+j,base+1+(j+1)%sides);
      }
    }
    geo.setIndex(indices);geo.setAttribute('position',loc);
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    var stamp=document.createElement('canvas');stamp.width=stamp.height=64;
    var ctx=stamp.getContext('2d');
    if (!ctx) return null;
    var glow=ctx.createRadialGradient(32,32,0,32,32,31);
    glow.addColorStop(0,'#fff');glow.addColorStop(.48,'#ffffffc0');glow.addColorStop(1,'#ffffff00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
    var shadow=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x442514,transparent:true,map:new T.CanvasTexture(stamp),
      opacity:.43,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    shadow.frustumCulled=false;
    G.scene.add(shadow);
    var at=0;
    function add(obj,w,len) {
      if(!obj || !obj.visible) return;
      var p=obj.position;
      for(var i=0;i<=sides;i++){
        // 원의 좌표는 이미 만든 UV를 재사용한다.
        var u=(uv[2*i]*2-1)*w, v=(.33+uv[2*i+1]*2-1)*len;
        var x=p.x+u*.62+v*.78,z=p.z+u*.78-v*.62;
        loc.setXYZ(at++,x,G.env.groundAt(x,z)+.012,z);
      }
    }
    return function () {
      at=0;
      for(var id in G.kids) add(G.kids[id].group,.38,.65);
      add(G.moses.group,.44,.74);
      G.sheep.forEach(function (s){add(s.group,.37,.56);});
      geo.setDrawRange(0,at/(sides+1)*sides*3);
      loc.needsUpdate=true;
    };
  }
  G.firstRender = function () {
    if(G.cur!=='horeb' || !softwareScene()) return;
    G.drawContacts=contactShadows();
    if (G.drawContacts) {
      quality('low');
      G.renderer.shadowMap.enabled=false;
    }
  };
  function quality(requested) {
    if (requested === 'low' && !G.lowQuality) {
      G.lowQuality = true;
      G.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1) * 0.85);
      G.renderer.shadowMap.autoUpdate = false;
      G.renderer.shadowMap.needsUpdate = true;
      if (G.post) {
        // 낮아진 크기를 전달하면 이전 고해상도용 버퍼가 해제된다.
        G.post.setSize();
        G.post = null;
      }
    }
    return G.lowQuality ? 'low' : 'normal';
  }

  G.H = H;
  G.WALK = WALK;
  G.el = el;
  G.add = add;
  G.tx = tx;
  G.icon = icon;
  G.refChip = refChip;
  G.avatar = avatar;
  G.sharonFace = sharonFace;
  G.bookName = bookName;
  G.dist2 = dist2;
  G.lerpAngle = lerpAngle;
  G.quality = quality;
  G.place = place;
  G.spawnKids = spawnKids;
  G.updateSheep = updateSheep;
  return function initScene() {
    G.T = THREE, G.C = BO.content, IC = BO.icons, W = BO3D.world, G.M = BO3D.models || {}, AV = BO3D.avatars || {}, G.FX = BO3D.fx || null;
    G.P = W.P, G.SC = G.C.scenes['EX-01'];
    G.C3 = BO.content3d || null, G.JD = G.C3 ? G.C3.jordan : null, G.ALT = G.C.scenes['ALT-02'];
    /* 지금 있는 장소: 'horeb'(호렙 산) 또는 'jordan'(요단 강). 높이와 걸을 수 있는 곳은 장소마다 다르다. */
    G.cur = 'horeb', G.JL = null;
    G.S = { tier: 't2', ch: 'hyu' };
    G.root = document.getElementById('game'), G.canvas = document.getElementById('c'), G.ui = document.getElementById('ui');

    /* ── 장면 구성 ── */
    var light = new URLSearchParams(location.search).get('q') === 'low';
    var touch = window.matchMedia('(pointer:coarse)').matches;
    try {
      G.renderer = new G.T.WebGLRenderer({ canvas: G.canvas, antialias: !light && !touch && G.root.clientWidth >= 500, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.BO3D_TEST });
    } catch (error) {
      G.showWebGLNotice();
      return false;
    }
    if (light) quality('low');
    else G.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.35 : 2));
    G.renderer.shadowMap.enabled = true;
    G.renderer.shadowMap.type = G.T.PCFSoftShadowMap;
    G.scene = new G.T.Scene();
    G.camera = new G.T.PerspectiveCamera(58, 1, 0.3, 700);
    G.env = W.build(G.scene);
    G.camera.layers.enable(1); G.camera.layers.enable(2);
    G.post = G.FX && !G.lowQuality ? new G.FX.Post(G.renderer) : null;

    G.machine = mk('timeMachine', null, function () { return { group: fallback('#D9A441', 2.4, 0.9), update: function () {} }; });
    G.scene.add(place(G.machine.group, G.P.machine[0], G.P.machine[1]));
    G.machine.group.rotation.y = -0.5;

    G.bush = mk('bush', null, function () {
      var g = fallback('#6F8448', 1.6, 1.0); var l = new G.T.PointLight('#FF9A3C', 1.4, 18); l.position.y = 1.4; g.add(l);
      return { group: g, update: function () {} };
    });
    G.scene.add(place(G.bush.group, G.P.bush[0], G.P.bush[1], -0.18));
    G.bushFx = G.FX ? G.FX.upgradeBush(G.bush.group) : null;

    G.moses = mk('moses', null, function () { return { group: fallback('#8A5A3C', 1.75, 0.27), setPose: function () {}, update: function () {} }; });
    G.scene.add(place(G.moses.group, G.P.mosesStart[0], G.P.mosesStart[1]));
    G.moses.group.rotation.y = Math.PI * 0.8;
    if (G.moses.setPose) G.moses.setPose('approach');

    /* Blender로 만든 모세(뼈대와 동작이 있는 GLB)가 있으면 읽어서 바꿔 끼운다 */
    (function loadMosesGlb() {
      var data = BO3D.glbData && BO3D.glbData.moses;
      if (!data || !G.T.GLTFLoader) return;
      try {
        var bin = atob(data), buf = new Uint8Array(bin.length), i;
        for (i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        new G.T.GLTFLoader().parse(buf.buffer, '', function (gltf) {
          var g = gltf.scene, mixer = new G.T.AnimationMixer(g), act = {}, cur = null, pose = 'approach';
          g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
          gltf.animations.forEach(function (c) { act[c.name] = mixer.clipAction(c); });
          if (!act.Idle) return;
          if (act.HideFace) { act.HideFace.setLoop(G.T.LoopOnce, 1); act.HideFace.clampWhenFinished = true; }
          function play(name, fade) {
            var a = act[name]; if (!a || a === cur) return;
            a.reset(); a.play();
            if (cur) cur.crossFadeTo(a, fade, false);
            cur = a;
          }
          play('Idle', 0);
          var nm = {
            group: g,
            setPose: function (name) { pose = name; play(name === 'hideface' ? 'HideFace' : 'Idle', 0.35); },
            update: function (dt, moving) { if (pose !== 'hideface') play(moving && act.Walk ? 'Walk' : 'Idle', 0.25); mixer.update(dt); }
          };
          g.position.copy(G.moses.group.position); g.rotation.y = G.moses.group.rotation.y;
          G.scene.remove(G.moses.group); G.scene.add(g);
          G.moses = nm;
          if (G.FX) G.FX.sortLayers(g);
        }, function (e) { console.error('moses glb', e); });
      } catch (e) { console.error('moses glb', e); }
    })();

    G.sheep = [], sr = W.rng(5);
    for (si = 0; si < 32; si++) {
      sh = mk('sheep', si, function () { var g = new G.T.Mesh(new G.T.SphereGeometry(0.42, 8, 6), new G.T.MeshStandardMaterial({ color: '#F4EFE4', flatShading: true })); g.position.y = 0.45; var gg = new G.T.Group(); gg.add(g); return { group: gg, update: function () {} }; });
      var sa = si * 2.39996 + (sr() - 0.5) * 0.35, srad = 1.1 + Math.sqrt((si + 0.5) / 32) * 7.1;
      sx = G.P.flock[0] + Math.cos(sa) * srad;
      sz = G.P.flock[1] + Math.sin(sa) * srad;
      if (dist2(sx, sz, G.P.mosesStart[0], G.P.mosesStart[1]) < 1.3) { sx -= 1.2; sz += 0.9; }
      sh.x = sx; sh.z = sz; sh.vx = 0; sh.vz = 0;
      sh.herd = si % 3;
      sh.oa = sr() * 6.283; sh.or = 0.6 + sr() * 2.4; sh.ph = sr() * 6.283;
      G.scene.add(place(sh.group, sx, sz)); sh.group.rotation.y = sr() * 6.28;
      G.sheep.push(sh);
    }

    G.scraps = G.P.scraps.map(function (p) {
      var s = mk('scrap', null, function () {
        var g = new G.T.Group(), m = new G.T.Mesh(new G.T.BoxGeometry(0.42, 0.55, 0.04), new G.T.MeshStandardMaterial({ color: '#FFF1C2', emissive: '#F7B733', emissiveIntensity: 0.9 }));
        m.position.y = 1.1; g.add(m); return { group: g, update: function (t) { m.rotation.y = t * 1.4; m.position.y = 1.1 + Math.sin(t * 2) * 0.1; } };
      });
      place(s.group, p[0], p[1]); s.group.visible = false; G.scene.add(s.group);
      /* 멀리서도 보이는 빛기둥 */
      var beam = new G.T.Mesh(new G.T.CylinderGeometry(0.08, 0.34, 9, 10, 1, true), new G.T.MeshBasicMaterial({ color: '#FFE08A', transparent: true, opacity: 0.13, blending: G.T.AdditiveBlending, depthWrite: false, side: G.T.DoubleSide, fog: false }));
      beam.position.y = 4.6; s.group.add(beam);
      if (G.FX) s.group.traverse(function (o) { if (o.isSprite || (o.material && o.material.transparent)) o.layers.set(G.FX.GLOW); });
      return s;
    });

    /* 지켜보는 자리의 경계선 (언덕 기슭 땅 높이에 맞춘다) */
    var rg = new G.T.RingGeometry(G.P.witnessRadius - 0.07, G.P.witnessRadius + 0.07, 96);
    rg.rotateX(-Math.PI / 2);
    var rp = rg.attributes.position, ri;
    for (ri = 0; ri < rp.count; ri++) {
      var rx = G.P.bush[0] + rp.getX(ri), rz = G.P.bush[1] + rp.getZ(ri);
      rp.setXYZ(ri, rx, H(rx, rz) + 0.12, rz);
    }
    rg.computeBoundingSphere();
    G.ring = new G.T.Mesh(rg, new G.T.MeshBasicMaterial({ color: '#FFF6E0', transparent: true, opacity: 0.0, depthWrite: false }));
    G.scene.add(G.ring);

    G.kids = {}, G.player = null, G.followers = [];
  };
};
