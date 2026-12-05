/* 사진 도감과 부품 찾기. game.js가 공유 상태 G를 전달하고 초기화 순서를 정한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.exploration = function (G) {
  'use strict';

  /* ── 사진과 탐험 도감 ──
   * 세 아이는 목격자다. 본 것을 사진으로 담아 도감을 채운다. 설명은 본문에 있는 사실만 적는다. */
  function v3(x, y, z) { return new G.T.Vector3(x, y, z); }
  var flockEntry, focusFrame;
  function photoPoint(entry, anyDistance) {
    var point = entry.pos();
    if (!anyDistance && point.distanceTo(G.camera.position) > entry.range) return null;
    point.applyMatrix4(G.camera.matrixWorldInverse);
    if (point.z > -0.5) return null;
    point.applyMatrix4(G.camera.projectionMatrix);
    return Math.abs(point.x) <= 0.82 && Math.abs(point.y) <= 0.86 ? point : null;
  }
  function updatePhotoFocus() {
    var jordan = G.cur === 'jordan' && G.overlay.hidden && G.state === 'explore' && G.jordanFocus;
    var point = jordan ? G.jordanFocus() : (G.overlay.hidden && lookingForFlock() ? photoPoint(flockEntry) : null);
    var hidden = !point;
    if (focusFrame.hidden !== hidden) {
      focusFrame.hidden = hidden;
      G.camBtn.classList.toggle('focused', !hidden);
      if (point) G.camBtn.setAttribute('aria-description', jordan ? '단서가 사진에 담길 만큼 크게 보여요.' : '움직이는 무리가 화면에 들어왔어요.');
      else G.camBtn.removeAttribute('aria-description');
    }
    if (point) {
      focusFrame.style.left = ((1 + point.x) * 50).toFixed(2) + '%';
      focusFrame.style.top = ((1 - point.y) * 50).toFixed(2) + '%';
    }
  }
  function dexCount() { return Object.keys(G.dex).length; }
  function updateDexBtn() { G.dexLabel.textContent = '도감 ' + dexCount() + ' / ' + G.DEX.length; }
  function flockInPhoto(cw, ch, sx, sy, size) {
    var targets = [], ray = new G.T.Raycaster();
    var blockers = G.followers.concat([G.player, G.moses]).map(function (actor) { return actor.group; });
    G.sheep.forEach(function (sheep) {
      var center = sheep.group.localToWorld(v3(0, 0.43, 0)), point = center.clone().project(G.camera);
      var x = ((1 + point.x) * cw / 2 - sx) / size, y = ((1 - point.y) * ch / 2 - sy) / size;
      if (point.z <= -1 || point.z >= 1 || x < 0 || x > 1 || y < 0 || y > 1) return;
      ray.setFromCamera(point, G.camera);
      ray.far = Math.max(0, center.distanceTo(ray.ray.origin) - 0.35);
      if (ray.intersectObjects(blockers, true).length) return;
      var side = v3(1, 0, 0).applyQuaternion(G.camera.quaternion).multiplyScalar(0.38 * sheep.group.scale.x);
      var radius = Math.abs(center.add(side).project(G.camera).x - point.x) * cw / (2 * size);
      targets.push([Math.round(x * 1000), Math.round(y * 1000), Math.min(200, Math.max(1, Math.round(radius * 1000)))]);
    });
    return targets;
  }
  function takeShot() {
    var cw = G.canvas.width, ch = G.canvas.height, found = [], best = null;
    G.DEX.forEach(function (d) {
      var n = photoPoint(d);
      if (!n) return;
      var item = { d: d, n: n, c: n.x * n.x + n.y * n.y };
      found.push(item); if (!best || item.c < best.c) best = item;
    });
    G.flash.hidden = false; G.flash.classList.remove('go'); void G.flash.offsetWidth; G.flash.classList.add('go');
    setTimeout(function () { G.flash.hidden = true; }, 420);
    if (G.FX) G.FX.audio.shutter();
    // 화면 안에는 있지만 멀어서 담기지 않았으면 거리를 알려 준다 (양 떼가 가운데에 있어도 멀면 담기지 않는다).
    var farLine = '너무 멀어서 사진에 담기지 않았어요. 더 가까이 가서 찍어 보세요.';
    if (G.prologue) {
      const flock = found.find(item => item.d === flockEntry);
      if (!flock) {
        G.toast(photoPoint(flockEntry, true) ? farLine : '오른쪽 화면을 밀어 움직이는 무리가 가운데 보이게 해요.');
        return;
      }
      found = [flock]; best = flock;
    }
    if (!found.length) {
      var far = G.DEX.some(function (d) { return photoPoint(d, true); });
      G.toast(far ? farLine : '사진에 담긴 것이 없어요. 찍고 싶은 것을 화면 가운데에 놓고 다시 찍어 보세요.');
      return;
    }
    // 첫 사진을 찾는 동안 산은 담겼지만 움직이는 무리가 멀면 그것도 알려 준다.
    var flockFar = lookingForFlock() && !found.some(function (f) { return f.d === flockEntry; }) && photoPoint(flockEntry, true);
    var fresh = found.filter(function (f) { return !(f.d.id in G.dex); });
    var missing = found.filter(function (f) { return !G.dex[f.d.id]; });
    missing.forEach(function (f) {
      var size = Math.min(cw, ch) * (f.d.crop || 0.5), sx = (f.n.x * 0.5 + 0.5) * cw - size / 2, sy = (1 - (f.n.y * 0.5 + 0.5)) * ch - size / 2;
      sx = Math.max(0, Math.min(cw - size, sx)); sy = Math.max(0, Math.min(ch - size, sy));
      var cv = document.createElement('canvas'); cv.width = cv.height = 220;
      try {
        cv.getContext('2d').drawImage(G.canvas, sx, sy, size, size, 0, 0, 220, 220);
        G.dex[f.d.id] = cv.toDataURL('image/jpeg', 0.82);
        if (f.d.id === 'sheep') G.flockMarks = flockInPhoto(cw, ch, sx, sy, size);
      }
      catch (e) { G.dex[f.d.id] = ''; }
    });
    if (G.prologue) {
      if (G.dex.sheep && G.flockMarks.length) G.prologue.captured();
      else {
        delete G.dex.sheep;
        G.toast('동물이 가려졌어요. 옆으로 조금 걸어서 다시 찍어 보세요.');
      }
      return;
    }
    updateDexBtn();
    if (missing.length) G.checkpoint();
    var names = fresh.map(function (f) { return f.d.name; }).join(', ');
    // 첫 사진이 물음 1을 열면 사진의 이름 (물음 1의 답 '양 떼')은 물음 1을 맞힌 뒤에 알려 준다 (대표 결정 2026-11-21).
    var opensQuestion = lookingForFlock() && found.some(function (f) { return f.d === flockEntry; });
    if (fresh.length) {
      if (G.FX) G.FX.audio.chime();
      G.dexBtn.classList.remove('pulse'); void G.dexBtn.offsetWidth; G.dexBtn.classList.add('pulse');
      if (opensQuestion) { G.namesAfterQuestion = names; G.toast('도감에 새 사진을 담았어요.'); }
      else G.toast('도감에 새로 담았어요: ' + names + (dexCount() === G.DEX.length ? '. 도감을 모두 채웠어요!' : '') +
        (flockFar ? '. 움직이는 무리는 ' + farLine : ''));
    } else G.toast(flockFar ? '움직이는 무리는 ' + farLine : '이미 도감에 있는 사진이에요: ' + best.d.name);
    if (opensQuestion) G.showDetector(0);
  }
  function openDex() {
    var cells = G.DEX.map(function (d) {
      var has = d.id in G.dex;
      return G.el('div', { class: 'dexcell' + (has ? '' : ' none') },
        has && G.dex[d.id] ? G.el('img', { src: G.dex[d.id], alt: d.name }) : G.el('div', { class: 'ph', text: has ? '' : '?' }),
        G.el('b', { text: has ? d.name : '아직 못 찍었어요' }),
        G.el('span', { text: has ? d.desc : d.hint }),
        has && d.ref ? G.refChip(d.ref) : null);
    });
    var prevClass = G.overlay.className, prevKids = Array.prototype.slice.call(G.overlay.childNodes), wasHidden = G.overlay.hidden;
    G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '탐험 도감 ' + dexCount() + ' / ' + G.DEX.length }),
      G.el('p', { class: 'q-prompt', text: '본 것을 사진으로 담아 도감을 채워요.' }),
      G.el('div', { class: 'dexgrid' }, cells)],
      G.btn('닫기', function () { G.overlay.className = prevClass; G.overlay.replaceChildren.apply(G.overlay, prevKids); G.overlay.hidden = wasHidden; }));
  }
  function partMesh(kind) {
    var g = new G.T.Group(), i, m;
    if (kind === 'gear') {
      g.add(new G.T.Mesh(new G.T.TorusGeometry(0.2, 0.065, 6, 14), G.brass));
      for (i = 0; i < 8; i++) { m = new G.T.Mesh(new G.T.BoxGeometry(0.09, 0.1, 0.11), G.brass); m.position.set(Math.cos(i * 0.785) * 0.29, Math.sin(i * 0.785) * 0.29, 0); m.rotation.z = i * 0.785; g.add(m); }
    } else if (kind === 'needle') {
      m = new G.T.Mesh(new G.T.ConeGeometry(0.09, 0.36, 4), new G.T.MeshStandardMaterial({ color: '#EE7B62', flatShading: true })); m.position.y = 0.18; m.scale.z = 0.35; g.add(m);
      m = new G.T.Mesh(new G.T.ConeGeometry(0.09, 0.36, 4), new G.T.MeshStandardMaterial({ color: '#FBF7EE', flatShading: true })); m.position.y = -0.18; m.rotation.z = Math.PI; m.scale.z = 0.35; g.add(m);
      g.add(new G.T.Mesh(new G.T.SphereGeometry(0.06, 8, 6), G.brass));
    } else {
      m = new G.T.Mesh(new G.T.SphereGeometry(0.2, 12, 8), new G.T.MeshStandardMaterial({ color: '#7AD0C8', emissive: '#2F9C95', emissiveIntensity: 0.5, roughness: 0.2, flatShading: true })); m.scale.z = 0.4; g.add(m);
      g.add(new G.T.Mesh(new G.T.TorusGeometry(0.21, 0.035, 6, 16), G.brass));
    }
    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  function lookingForFlock() {
    return G.cur === 'horeb' && G.state === 'explore' && G.step === 0 &&
      G.detectorPart === -1 && !G.partObjs[0].taken;
  }
  /* 첫 사진을 찍는 방법은 화면 안내로 알려 준다. 샤론은 길을 이끌지 않는다 (docs/11 4절).
   * 샤론은 양 떼를 찍은 뒤 물음 1 앞에서 처음 나와 자기소개를 한다. */
  function showFlockHelp() {
    if (!lookingForFlock()) return;
    G.state = 'caption'; G.hint.hidden = true; G.camBtn.hidden = true; G.dexBtn.hidden = true;
    G.showPanel([G.el('div', { class: 'q-kicker', text: '도움말' }),
      G.el('p', { class: 'q-prompt', text: '왼쪽 아래를 누른 채 밀어서, 멀리 움직이는 무리 쪽으로 걸어가 보세요.' }),
      G.el('p', { class: 'q-prompt', text: '가까이 가면 무리 위에 흰 모서리가 떠요. 그때 사진기 버튼을 눌러 보세요.' })],
      G.btn('계속 탐험하기', function () {
        G.hidePanel(); G.state = 'explore'; G.camBtn.hidden = false; G.dexBtn.hidden = false;
      }));
  }
  function startPartSearch(i) {
    G.detectorPart = i; G.partObjs[i].group.visible = true;
    G.hidePanel(); G.state = 'explore'; G.hudRef.hidden = false;
    G.camBtn.hidden = false; G.dexBtn.hidden = false;
    if (i >= 1) G.place_.textContent = G.SC.place;
    G.setObjective(G.C3.horeb.quiz[i].objective);
    G.rememberDetectorAnswer(i, 'search');
  }
  function showDetector(i, savedPage) {
    var item = G.C3.horeb.quiz[i];
    G.detectorPart = -1; G.state = 'detector';
    G.track.hidden = true; G.hint.hidden = true; G.hudRef.hidden = true;
    G.camBtn.hidden = true; G.dexBtn.hidden = true; G.denBtn.hidden = true;
    G.detectorQuestion(item, i, function () {
      startPartSearch(i);
      if (i === 0 && G.namesAfterQuestion) { G.toast('도감에 새로 담았어요: ' + G.namesAfterQuestion); G.namesAfterQuestion = null; }
    }, savedPage);
  }
  function takePart(i) {
    if (G.cur !== 'horeb' || G.state !== 'explore' || i !== G.detectorPart || G.partObjs[i].taken) return;
    var po = G.partObjs[i]; po.taken = true; po.group.visible = false; G.partsFound++;
    G.detectorPart = -1;
    G.partCount.textContent = '부품 ' + G.partsFound + ' / ' + G.PARTS.length;
    G.partCount.classList.remove('pulse'); void G.partCount.offsetWidth; G.partCount.classList.add('pulse');
    if (G.FX) G.FX.audio.chime();
    var all = G.partsFound === G.PARTS.length;
    G.toast(all ? G.C3.horeb.lastPart : G.PARTS[i].line + ' 남은 부품은 ' + (G.PARTS.length - G.partsFound) + '개야.', G.S.ch);
    G.collect(i);
    G.checkpoint(all ? 'watch' : 'horeb');
  }
  function updateTracker() {
    var p = G.player.group.position;
    var best = G.detectorPart >= 0 && !G.partObjs[G.detectorPart].taken ? G.PARTS[G.detectorPart] : null;
    var show = (G.state === 'explore' || G.state === 'free');
    if (G.prologue) { G.prologue.updateTrail(); return; }
    G.flockHelp.hidden = !lookingForFlock();
    G.denBtn.hidden = !(show && G.dist2(p.x, p.z, G.P.machine[0], G.P.machine[1]) < 6.5);
    var target = best ? best.at : (G.sceneDone ? G.P.machine : null);
    if (!show || !target) { G.track.hidden = true; return; }
    var d = G.dist2(p.x, p.z, target[0], target[1]);
    if (!best && d < 6.5) { G.track.hidden = true; return; }
    G.track.hidden = false;
    var rel = Math.atan2(target[0] - p.x, target[1] - p.z) - G.camYaw;
    G.trackArrow.style.transform = 'rotate(' + (-rel) + 'rad)';
    G.trackText.textContent = (best ? G.C3.sharon.track : '타임머신까지 ') + Math.round(d) + 'm';
  }

  G.dexCount = dexCount;
  G.updateDexBtn = updateDexBtn;
  G.takeShot = takeShot;
  G.openDex = openDex;
  G.showDetector = showDetector;
  G.startPartSearch = startPartSearch;
  G.showFlockHelp = showFlockHelp;
  G.takePart = takePart;
  G.updateTracker = updateTracker;
  G.updatePhotoFocus = updatePhotoFocus;
  return function initExploration() {

    G.DEX = [
      { id: 'sheep', name: '양 떼', desc: '모세가 치던 장인 이드로의 양 떼', ref: '출 3:1', hint: '출발한 곳에서 가까운 곳에 모여 있어요.', range: 17,
        pos: function () { return v3(G.P.flock[0], G.H(G.P.flock[0], G.P.flock[1]) + 0.6, G.P.flock[1]); } },
      { id: 'moses', name: '모세', desc: '미디안 제사장 이드로의 사위. 장인의 양 떼를 치고 있었다', ref: '출 3:1', hint: '양 떼 가까이에서 찾아보세요.', range: 19,
        pos: function () { var p = G.moses.group.position; return v3(p.x, p.y + 1.1, p.z); } },
      { id: 'horeb', name: '하나님의 산 호렙', desc: '모세가 양 떼를 이끌고 이른 산', ref: '출 3:1', hint: '가장 높은 봉우리를 화면 가운데에 담아 보세요.', range: 500, crop: 0.95,
        pos: function () { return v3(G.P.mountain[0], G.H(G.P.mountain[0], G.P.mountain[1]) * 0.62, G.P.mountain[1]); } },
      { id: 'bush', name: '불붙은 떨기나무', desc: '불이 붙었으나 타서 없어지지 않은 떨기나무', ref: '출 3:2', hint: '언덕 아래에서 올려다보면 보여요.', range: 36,
        pos: function () { return v3(G.P.bush[0], G.H(G.P.bush[0], G.P.bush[1]) + 1.3, G.P.bush[1]); } },
      { id: 'machine', name: '타임머신', desc: '탐험대가 타고 온 놋쇠 타임머신. 성경에 나오는 물건은 아니다', ref: null, hint: '처음 도착한 자리에 서 있어요.', range: 17,
        pos: function () { return v3(G.P.machine[0], G.H(G.P.machine[0], G.P.machine[1]) + 1.3, G.P.machine[1]); } }
    ];
    flockEntry = G.DEX.find(function (entry) { return entry.id === 'sheep'; });
    focusFrame = G.el('div', { class: 'photo-focus3', hidden: '', 'aria-hidden': 'true' });
    G.ui.insertBefore(focusFrame, G.hud);
    G.dex = {}, G.wantShot = false;


    /* ── 탐험대 이야기: 타임머신 고장과 부품 찾기, 아지트 ──
     * 세 아이만의 이야기이며 성경 내용이 아니다. 화면에 "탐험대 이야기"라고 적어 본문과 구분한다.
     * 원칙: 과거에 아무것도 남기지 않고, 가져오는 것은 사진과 기록뿐이다. */
    G.PARTS = [
      { id: 'gear', name: '톱니바퀴', at: [1, 28], line: '톱니바퀴를 찾았어!' },
      { id: 'needle', name: '나침반 바늘', at: [12, 14], line: '나침반 바늘이 여기 있었네!' },
      { id: 'lens', name: '등불 유리', at: [-9.5, -3.5], line: '등불 유리를 찾았어!' }
    ];
    G.partsFound = 0, G.sceneDone = false, G.flagColor = null, G.hatOn = false, G.flag = null, G.departT = 0, G.machineY = G.machine.group.position.y;
    G.detectorPart = -1;
    G.brass = new G.T.MeshStandardMaterial({ color: '#D9A441', metalness: 0.55, roughness: 0.35, flatShading: true });
    G.partObjs = G.PARTS.map(function (p, i) {
      var grp = new G.T.Group(), mesh = partMesh(p.id);
      mesh.position.y = 0.95; grp.add(mesh);
      var beam = new G.T.Mesh(new G.T.CylinderGeometry(0.05, 0.22, 5, 8, 1, true), new G.T.MeshBasicMaterial({ color: '#8FE3DA', transparent: true, opacity: 0.16, blending: G.T.AdditiveBlending, depthWrite: false, side: G.T.DoubleSide, fog: false }));
      beam.position.y = 2.7; if (G.FX) beam.layers.set(G.FX.GLOW); grp.add(beam);
      G.place(grp, p.at[0], p.at[1]); grp.visible = false; G.scene.add(grp);
      if (G.M.rock) { var rk = G.M.rock(40 + i); rk.scale.multiplyScalar(1.7); G.place(rk, p.at[0] + 1.5, p.at[1] - 1.1, -0.05); G.scene.add(rk); }
      return { group: grp, mesh: mesh, taken: false };
    });
  };
};
