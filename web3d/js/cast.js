/* bible_onyou 3D 출연진 — Blender로 만든 모델 파일(GLB)을 불러 게임에 세운다. (2026-12-23)
 *
 * 만드는 도구와 원본: tools/blender/trio/ (세 친구 make.py, 백성·양·소품 folk.py), 원본 파일 docs/제작/홍해_새모델/
 * 기준 그림: 대표 확정 원화 docs/시안/BO-TRIO-1219/Onyou-Trio-1213.webp
 *
 *   BO3D.cast.load(base) -> Promise<cast>   base: 모델이 있는 폴더. 한 파일 묶음에서는 window.OnyouCast(base64)를 먼저 쓴다.
 *   cast.kid(id)      -> 예전 kid()와 같은 손잡이 { id, group, update(dt, speed, jump), act(kind), express(name, 초) }
 *                        + { look(좌우, 위아래), hold(bool), clip(name), wind }
 *   cast.folk         -> 백성. 종류마다 InstancedMesh 하나를 함께 쓴다. person(kind, {lite}) -> { group, update(dt, speed) }
 *   cast.sheep(seed), cast.moses(), cast.piece(name) -> BufferGeometry, cast.light -> 가장자리 빛
 * 파일을 못 읽으면 load가 실패로 끝나고, 부르는 쪽이 예전 모델로 돌아간다.
 */
(function () {
  'use strict';
  const T = window.THREE, BO3D = window.BO3D = window.BO3D || {};
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const FILES = { choeon: 'trio/choeon.glb', hyu: 'trio/hyu.glb', onwoo: 'trio/onwoo.glb', world: 'red-sea/world.glb', moses: 'red-sea/moses.glb' };

  /* ---------------------------------------------------------------- 파일 읽기 */
  function bytes(name, base) {
    const packed = window.OnyouCast && window.OnyouCast[name];
    if (packed && !packed.startsWith('data:')) return fetch(packed).then(r => { if (!r.ok) throw Error(name + ' ' + r.status); return r.arrayBuffer(); }); // 웹에 올린 판은 따로 둔 파일의 주소를 적는다
    if (packed) { const s = atob(packed.slice(packed.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return Promise.resolve(a.buffer); }
    return fetch(base + FILES[name]).then(r => { if (!r.ok) throw Error(name + ' ' + r.status); return r.arrayBuffer(); });
  }
  function parse(buffer) {
    const loader = new T.GLTFLoader(); loader.setMeshoptDecoder(window.MeshoptDecoder);
    // 한 파일로 묶은 판은 인터넷 읽기(fetch)가 막힌 곳에서도 열린다. 그림을 <img>로 읽게 한다.
    if (window.OnyouCast) loader.register(p => { p.textureLoader = new T.TextureLoader(p.options.manager); return { name: 'onyou-img' }; });
    return window.MeshoptDecoder.ready.then(() => new Promise((ok, no) => loader.parse(buffer, '', ok, no)));
  }

  /* ---------------------------------------------------------------- 빛: 뒤에서 비치는 불기둥·해가 옷과 머리의 가장자리를 밝힌다 */
  const light = { color: { value: new T.Color(1, 0.7, 0.4) }, dir: { value: new T.Vector3(0, 0, 1) }, world: new T.Vector3(0, 0.4, 1), power: { value: 0.6 } };
  const time = { value: 0 }, wind = { value: 0.3 };
  function rim(material, skin) {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { rimC: light.color, rimD: light.dir, rimP: light.power });
      shader.fragmentShader = 'uniform vec3 rimC,rimD;uniform float rimP;\n' + shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
        float rimE=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),${skin ? '2.2' : '2.8'});
        outgoingLight+=rimC*rimP*rimE*smoothstep(-.35,.75,dot(normal,rimD))*(.22+diffuseColor.rgb*1.15);
        gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
    };
    material.customProgramCacheKey = () => 'rim' + (skin ? 1 : 0);
    return material;
  }

  /* ---------------------------------------------------------------- 세 친구 */
  const FACE = { base: [0, 0], blink: [1, 0], wonder: [2, 0], joy: [0, 1], calm: [1, 1], pray: [2, 1], smile: [0, 1] };
  const HANDS = { choeon: 'telescope', hyu: 'note', onwoo: 'book' };
  // 두 다리로 하는 동작과 윗몸으로만 하는 동작. 달리는 중에는 윗몸만 바꾼다.
  const LEGS = /^(root|hips|thigh[LR]|shin[LR]|foot[LR]|toe[LR])\./;
  const RUN = { walk: 0.71, run: 3.04 };
  function makeKid(id, gltf) {
    const group = new T.Group(), inner = gltf.scene, bones = {}, props = [], mats = {};
    group.name = id; group.add(inner);
    inner.traverse(o => {
      if (o.isBone) { bones[o.name] = o; }
      if (o.isMesh) {
        o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false;
        const m = o.material, kind = m.name.split('_').pop(); m.roughness = kind === 'hair' ? 0.55 : kind === 'face' ? 0.72 : 0.86; m.metalness = 0;
        if (m.map) { m.map.anisotropy = 4; } if (m.normalScale) m.normalScale.set(0.9, m.normalScale.y < 0 ? -0.9 : 0.9);
        if (!mats[kind]) mats[kind] = rim(m, kind === 'face');
      }
      if (/^prop_/.test(o.name)) props.push(o);
    });
    const face = mats.face, map = face.map; map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
    const mixer = new T.AnimationMixer(inner), clips = {}, low = {}, high = {}, full = {};
    for (const c of gltf.animations) {
      clips[c.name] = c;
      const part = (legs, tag) => { const k = new T.AnimationClip(c.name + tag, c.duration, c.tracks.filter(t => LEGS.test(t.name) === legs)); const a = mixer.clipAction(k); a.play(); a.setEffectiveWeight(0); return a; };
      if (/^(idle|walk|run|jump)$/.test(c.name)) { low[c.name] = part(true, '_low'); high[c.name] = part(false, '_high'); }
      else full[c.name] = { low: part(true, '_low'), high: part(false, '_high'), w: 0 };
    }
    // 저마다 다른 때에 숨 쉬고 눈을 깜박인다
    const seed = { choeon: 0.1, hyu: 0.45, onwoo: 0.8 }[id] || 0, w = { idle: 1, walk: 0, run: 0, jump: 0 }; let phase = seed, clock = seed * 5, gone = seed * 3.2;
    let one = null, mood = 'base', moodLeft = 0, blink = 1.4 + seed * 2, shown = '', pose = null, near = { y: 0, p: 0 }, aim = { y: 0, p: 0 }, holding = null;
    const q = new T.Quaternion(), e = new T.Euler();
    function tile(name) { if (shown === name) return; shown = name; const c = FACE[name] || FACE.base; map.offset.set(c[0] / 3, c[1] / 2); }
    // 그림표는 base 칸에 맞춰 놓였다. 다른 표정은 칸만큼 옮겨 읽는다.
    const ACT = { reach: ['pickup', 0.95], press: ['push', 0.9], push: ['push', 1.4], wave: ['wave', 2.0], joy: ['joy', 1.9], wonder: ['wonder', 1.7], pray: ['pray', 4], lookup: ['lookup', 3.6], pickup: ['pickup', 1.5] };
    const MOOD = { wave: 'joy', joy: 'joy', wonder: 'wonder', pray: 'pray', lookup: 'wonder' };
    function hold(on) { if (on === holding) return; holding = on; for (const p of props) p.visible = on; }
    const api = {
      id, group, parts: { bones, mats }, size: 1, clips: Object.keys(clips), wind: 1,
      express(name, sec = 1.6) { mood = name; moodLeft = name === 'base' ? 0 : sec || 1e9; },
      act(kind) { const a = ACT[kind]; if (!a || !full[a[0]]) return; one = { name: a[0], t: 0, len: a[1], kind }; full[a[0]].low.time = full[a[0]].high.time = 0; if (MOOD[kind] && moodLeft <= 0) api.express(MOOD[kind], a[1]); },
      // 한 자세를 풀 때까지 지킨다: 'pose'(원화 자세), 'push', 'pray', 'lookup'
      stay(name) { if (pose === name) return; pose = name || null; if (pose) { full[pose].low.time = full[pose].high.time = seed * 2; } },
      hold, look(y, p) { aim.y = clamp(y, -1.0, 1.0); aim.p = clamp(p, -0.6, 0.5); },
      get doing() { return one ? one.kind : pose; },
      update(dt, speed = 0, jump = 0) {
        clock += dt; const v = Math.max(0, speed), k = 1 - Math.exp(-dt * 11);
        const go = ss(0.12, 0.55, v), fast = ss(1.5, 2.7, v), air = jump > 0 ? 1 : 0;
        const want = { idle: (1 - go) * (1 - air), walk: go * (1 - fast) * (1 - air), run: go * fast * (1 - air), jump: air };
        let sum = 0; for (const n in w) { w[n] += (want[n] - w[n]) * (n === 'jump' || air ? Math.min(1, k * 1.8) : k); sum += w[n]; }
        // 걷기와 달리기는 같은 박자를 나눠 쓴다
        const beat = Math.min(v / RUN.walk, 1.9) / clips.walk.duration * (1 - fast) + clamp(v / RUN.run, 0.72, 1.36) / clips.run.duration * fast; phase = (phase + dt * beat) % 1; gone += dt;
        if (one) { one.t += dt; if (one.t >= one.len) one = null; }
        let body = 0, legs = 0;
        for (const n in full) {
          const f = full[n], on = one ? one.name === n : pose === n && !air, target = on ? one ? ss(0, 0.16, one.t) * ss(one.len, one.len - 0.24, one.t) : 1 : 0; f.w += (target - f.w) * Math.min(1, dt * (one ? 16 : 8)); if (f.w < 0.002) f.w = 0;
          const d = clips[n].duration; if (f.w) { const p = one && one.name === n ? one.t / one.len * d : (f.low.time + dt) % d; f.low.time = f.high.time = Math.min(p, d - 0.001); }
          const l = f.w * (1 - go) * (1 - air); f.low.setEffectiveWeight(l); f.high.setEffectiveWeight(f.w); legs += l; body += f.w;
        }
        for (const n in w) {
          const t = n === 'jump' ? 0.24 + 0.54 * clamp(jump, 0, 1) : n === 'idle' ? gone / clips.idle.duration % 1 : phase, a = w[n] / sum;
          if (n !== 'jump' || air) low[n].time = high[n].time = t * clips[n].duration * 0.9999;
          low[n].setEffectiveWeight(a * Math.max(0, 1 - legs)); high[n].setEffectiveWeight(a * Math.max(0, 1 - body));
        }
        mixer.update(0);
        // 뛰어오른 높이는 게임이 정한다. 동작에 든 높이는 도로 뺀다.
        const a = clamp((0.24 + 0.54 * jump - 0.28) / 0.48, 0, 1); inner.position.y = air ? -4 * a * (1 - a) * 0.42 * w.jump : 0;
        near.y += (aim.y - near.y) * Math.min(1, dt * 5); near.p += (aim.p - near.p) * Math.min(1, dt * 5);
        const free = 1 - 0.7 * Math.min(1, body); if (bones.head) { q.setFromEuler(e.set(near.p * 0.6 * free, near.y * 0.62 * free, 0)); bones.head.quaternion.multiply(q); q.setFromEuler(e.set(near.p * 0.4 * free, near.y * 0.38 * free, 0)); bones.neck.quaternion.multiply(q); }
        const gust = wind.value * api.wind * (0.5 + 0.5 * Math.sin(clock * 2.3 + seed * 9) * Math.sin(clock * 1.1)), flap = 0.05 * Math.sin(clock * 13 + seed * 7) * wind.value;
        for (const n of ['hairL', 'hairR', 'hairB']) if (bones[n]) { q.setFromEuler(e.set((n === 'hairB' ? 0.20 : 0.12) * gust + flap, 0, (n === 'hairL' ? 0.10 : n === 'hairR' ? -0.10 : 0) * gust)); bones[n].quaternion.multiply(q); }
        moodLeft = Math.max(0, moodLeft - dt); blink -= dt; const m = moodLeft > 0 ? mood : 'base';
        if (blink < 0) { if (blink < -0.12) blink = 2 + Math.random() * 3; if (m === 'base') { tile('blink'); return; } }
        tile(m);
      }
    };
    hold(false); tile('base'); api.update(0, 0); return api;
  }

  /* ---------------------------------------------------------------- 조각: 줄여 담은 숫자를 보통 숫자로 푼다 */
  function plain(mesh) {
    mesh.updateWorldMatrix(true, false); const g = new T.BufferGeometry(), src = mesh.geometry;
    for (const n of ['position', 'normal', 'color']) {
      const a = src.attributes[n]; if (!a) continue; const count = a.count, size = n === 'color' ? 3 : 3, out = new Float32Array(count * size);
      const arr = a.isInterleavedBufferAttribute ? a.data.array : a.array, step = a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize, off = a.isInterleavedBufferAttribute ? a.offset : 0;
      const max = !a.normalized ? 1 : arr instanceof Int8Array ? 127 : arr instanceof Uint8Array ? 255 : arr instanceof Int16Array ? 32767 : 65535;
      for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) out[i * size + k] = arr[i * step + off + k] / max;
      g.setAttribute(n, new T.BufferAttribute(out, size));
    }
    g.setIndex(src.index); g.applyMatrix4(mesh.matrixWorld); if (g.attributes.normal) g.normalizeNormals(); return g;
  }

  // 이 모세의 정점 색은 화면 색(sRGB)으로 적혀 있다. 빛 계산에 맞는 값으로 바꾼다.
  function soften(g) {
    const a = g.attributes.color; if (!a) return; const n = a.count, size = a.itemSize, out = new Float32Array(n * size), arr = a.isInterleavedBufferAttribute ? a.data.array : a.array, step = a.isInterleavedBufferAttribute ? a.data.stride : size, off = a.offset || 0, max = !a.normalized ? 1 : arr instanceof Uint8Array ? 255 : 65535;
    for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) { const v = arr[i * step + off + k] / max; out[i * size + k] = k < 3 ? Math.pow(v, 2.2) : v; }
    g.setAttribute('color', new T.BufferAttribute(out, size));
  }

  /* ---------------------------------------------------------------- 백성: 걸을 때 옷자락이 흔들리고, 서 있을 때 숨 쉰다 */
  function folkMaterial(kind) {
    const m = new T.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { uT: time, uWind: wind, rimC: light.color, rimP: light.power });
      shader.vertexShader = 'attribute vec2 aStep;uniform float uT,uWind;varying float vRim;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', kind === 'cloth' ? `vec3 transformed=vec3(position);float ph=aStep.x,go=aStep.y,h=position.y,low=1.-smoothstep(.05,.95,h);
          float st=sin(uT*7.6+ph),side=position.x>0.?1.:-1.;
          transformed.z+=low*go*(st*side*.17+.05*sin(uT*7.6+ph+h*6.));transformed.y+=low*go*max(0.,st*side)*.07;
          transformed.x+=(h*h*.018)*sin(uT*3.8+ph)*go+.008*h*sin(uT*1.3+ph)*(1.-go);
          float flap=smoothstep(-.02,-.22,position.z)*uWind;transformed.z-=flap*(.05+.05*sin(uT*6.+h*9.+ph))*smoothstep(.0,.5,h);
          transformed.x+=flap*.03*sin(uT*7.+h*7.+ph);` : `vec3 transformed=vec3(position);float ph=aStep.x+position.x*.7,h=max(0.,position.y);
          float sway=uWind*(.045*h*h/(1.+h*.35));transformed.z+=sway*(1.3+sin(uT*2.1+ph)+.5*sin(uT*5.3+ph*2.+h*3.));transformed.x+=sway*.5*sin(uT*2.7+ph);`)
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvec3 vn=normalize(transformedNormal);vRim=pow(1.-abs(dot(normalize(-mvPosition.xyz),vn)),2.2);');
      shader.fragmentShader = 'uniform vec3 rimC;uniform float rimP;varying float vRim;\n' + shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'outgoingLight+=rimC*rimP*vRim*(.1+diffuseColor.rgb*.75);gl_FragColor=vec4(outgoingLight,diffuseColor.a);');
    };
    m.customProgramCacheKey = () => 'folk' + kind; return m;
  }
  // 한 조각을 여러 곳에 세운다. 자리마다 { group, step(걸음 0..1) } 손잡이.
  function crowdOf(geometry, count, kind) {
    const geo = geometry.clone(), step = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2); geo.setAttribute('aStep', step);
    const mesh = new T.InstancedMesh(geo, folkMaterial(kind), count); mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = false; const list = [];
    return {
      mesh, list, step,
      add(phase = Math.random() * 6) { const p = { group: new T.Object3D(), go: 0, ph: phase }; list.push(p); mesh.count = list.length; return p; },
      flush() { let n = 0; for (const p of list) { if (!p.group.visible) continue; p.group.updateMatrix(); mesh.setMatrixAt(n, p.group.matrix); step.array[n * 2] = p.ph; step.array[n * 2 + 1] = p.go; n++; } mesh.count = n; mesh.instanceMatrix.needsUpdate = true; step.needsUpdate = true; }
    };
  }

  function load(base) {
    if (!window.MeshoptDecoder || !T.GLTFLoader) return Promise.reject(Error('모델 읽는 도구가 없습니다.'));
    const names = Object.keys(FILES);
    return Promise.all(names.map(n => bytes(n, base).then(parse))).then(all => {
      const got = {}; names.forEach((n, i) => { got[n] = all[i]; });
      const pieces = {}; got.world.scene.traverse(o => { if (o.isMesh) pieces[o.name] = plain(o); });
      const piece = n => { if (!pieces[n]) throw Error('조각이 없습니다: ' + n); return pieces[n]; }, groups = {};
      const cast = {
        light, time, wind, piece, pieces: Object.keys(pieces), crowdOf, folkMaterial, still: null,
        kid: id => makeKid(id, got[id]),
        // 백성 한 사람. 같은 모습끼리 한 mesh를 나눠 쓴다. lite: 멀리 있는 무리용 가벼운 모양
        person(kind, { lite = false, scene, room = 16 } = {}) {
          const key = kind + (lite ? '_lo' : ''); const g = groups[key] || (groups[key] = crowdOf(piece(key), room, 'cloth')); if (!g.mesh.parent && scene) { g.mesh.castShadow = !lite; scene.add(g.mesh); }
          const p = g.add(); return { group: p.group, parts: p, update(dt, v = 0) { p.go += (clamp(v / 1.2, 0, 1) - p.go) * Math.min(1, dt * 6); } };
        },
        flush() { for (const k in groups) groups[k].flush(); },
        sheep(seed = 1) {
          const group = new T.Group(), inner = new T.Group(), head = new T.Group(), m = cast.still || (cast.still = rim(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), false)); group.add(inner);
          const add = (geo, parent) => { const o = new T.Mesh(geo, m); o.castShadow = true; parent.add(o); return o; }; add(piece('sheep_body'), inner); add(piece('sheep_head'), head); head.position.set(0, 0.56, 0.23); inner.add(head);
          const legs = [[-0.105, 0.17], [0.105, 0.17], [-0.105, -0.16], [0.105, -0.16]].map(([x, z]) => { const o = add(piece('sheep_leg'), inner); o.position.set(x, 0.285, z); return o; }); let ph = seed, t = seed * 2, nod = 0;
          return {
            group, parts: { inner, head, legs },
            update(dt, speed = 0, down = 0) {
              t += dt; ph += dt * (4 + speed * 13); const s = clamp(speed * 1.6, 0, 1);
              legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.62 * s; }); inner.position.y = Math.abs(Math.sin(ph)) * 0.035 * s; inner.rotation.x = Math.sin(ph * 2) * 0.03 * s; inner.rotation.z = 0.015 * Math.sin(t * 1.3);
              nod += (down - nod) * Math.min(1, dt * 3); head.rotation.x = 0.10 * nod * Math.sin(t * 2.1) + 0.12 * Math.sin(ph) * s; head.rotation.y = 0.28 * Math.sin(t * 0.7 + seed) * nod; head.rotation.z = 0.08 * Math.sin(t * 1.1 + seed) * nod; const breathe = 1 + 0.012 * Math.sin(t * 2.4); inner.scale.set(breathe, 1, breathe);
            }
          };
        },
        // 대표가 2026-11-14에 승인한 모세(B-2). 지팡이를 들고 손을 바다 위로 내민다 (출 14:16, 21).
        moses() {
          const group = new T.Group(), inner = got.moses.scene, bones = {}; group.add(inner); inner.traverse(o => { if (o.isBone) bones[o.name.replace(/\./g, '')] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; rim(o.material, false); o.material.roughness = 0.9; soften(o.geometry); } });
          const mixer = new T.AnimationMixer(inner), idle = got.moses.animations.find(a => a.name === 'Idle'); if (idle) mixer.clipAction(idle).play();
          return { group, bones, update(dt) { mixer.update(dt); } };
        },
        update(dt, camera) { time.value += dt; light.dir.value.copy(light.world).transformDirection(camera.matrixWorldInverse); }
      };
      return cast;
    });
  }
  const once = {}; // 같은 파일은 한 번만 받는다
  // 세 친구 한 사람만 읽는다. 홍해 밖의 장면이 쓴다 (trio-swap.js).
  BO3D.cast = { load, FILES, light, kid: (id, base) => (once[id] || (once[id] = bytes(id, base))).then(parse).then(gltf => makeKid(id, gltf)) };
})();
