/* 사진 도감과 부품 찾기. game.js가 공유 상태 G를 전달하고 초기화 순서를 정한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.exploration = function (G) {
  'use strict';

  /* ── 사진과 탐험 도감 ──
   * 세 아이는 목격자다. 본 것을 사진으로 담아 도감을 채운다. 설명은 본문에 있는 사실만 적는다. */
  function v3(x, y, z) { return new G.T.Vector3(x, y, z); }
  var flockEntry, focusFrame, backCue, partCue, partCueArrow, summit;
  /* 사진 틀: 화면 가운데에서 이만큼 안쪽에 들어온 것을 사진에 담긴 것으로 본다 (화면 좌표 -1~1). */
  var FRAME_X = 0.82, FRAME_Y = 0.86;
  function photoPoint(entry, anyDistance) {
    if (entry.view) return entry.view(anyDistance);
    var point = entry.pos();
    if (!anyDistance && point.distanceTo(G.camera.position) > entry.range) return null;
    point.applyMatrix4(G.camera.matrixWorldInverse);
    if (point.z > -0.5) return null;
    point.applyMatrix4(G.camera.projectionMatrix);
    return Math.abs(point.x) <= FRAME_X && Math.abs(point.y) <= FRAME_Y ? point : null;
  }
  function onScreen(n) { return n.z > -1 && n.z < 1 && Math.abs(n.x) <= 1 && Math.abs(n.y) <= 1; }
  function inFrame(n) { return Math.abs(n.x) <= FRAME_X && Math.abs(n.y) <= FRAME_Y; }

  /* ── 양 떼: 무리 한가운데 한 점이 아니라 화면에 실제로 보이는 양으로 판정한다 (8~10세 검증 고칠 곳 11).
   * - 사진기에서 FLOCK_NEAR보다 가까운 양은 화면 아래를 크게 가린다. 그런 양만 보이면 '너무 가까움'이다.
   * - 알맞은 거리의 양이 FLOCK_MIN마리 이상 틀 안에 있으면 담긴다. 무리의 가운데에서 조금 벗어나도 된다.
   * - 화면에 양이 한 마리라도 보이면 '담긴 것이 없어요'라고 하지 않는다. */
  var FLOCK_NEAR = 4.2, FLOCK_MIN = 3, FLOCK_CAMERA_GAP = 5;
  function flockView() {
    var cam = G.camera.position, seen = 0, near = 0, kept = [], far = [];
    G.sheep.forEach(function (sheep) {
      var c = sheep.group.localToWorld(v3(0, 0.43, 0)), d = c.distanceTo(cam), n = c.project(G.camera);
      if (!onScreen(n)) return;
      seen++;
      if (d < FLOCK_NEAR) near++;
      else if (!inFrame(n)) return;
      else if (d > flockEntry.range) far.push(n);
      else kept.push(n);
    });
    function middle(list) {
      var x = 0, y = 0;
      list.forEach(function (n) { x += n.x; y += n.y; });
      return v3(x / list.length, y / list.length, 0);
    }
    if (kept.length >= FLOCK_MIN) return { state: 'ok', point: middle(kept) };
    if (!seen) return { state: 'none' };
    // 사진기가 무리 안에 들어가 양들이 화면 아래와 사진기 밑으로 빠진 때도 '너무 가까움'이다.
    // 다만 무리가 사진기 뒤쪽에 있으면 물러나도 안 보이므로 돌아보라고 한다 ('side').
    var mx = 0, mz = 0;
    G.sheep.forEach(function (sheep) { mx += sheep.group.position.x; mz += sheep.group.position.z; });
    mx = mx / G.sheep.length - cam.x; mz = mz / G.sheep.length - cam.z;
    var ahead = mx * Math.sin(G.camYaw) + mz * Math.cos(G.camYaw);
    if (near || (Math.hypot(mx, mz) < FLOCK_CAMERA_GAP && ahead > 0)) return { state: 'close' };
    // 틀 안의 양이 대부분 멀면 '너무 멀어요'다.
    if (far.length && far.length >= kept.length) return { state: 'far', point: middle(far) };
    return { state: 'side' };
  }

  /* ── 하나님의 산 호렙: 풍경에서 실제로 가장 높은 꼭대기를 기준으로 판정한다 (고칠 곳 21).
   * 시점은 위아래로 기울지 않아 꼭대기가 화면 위 끝에 걸리거나 넘어가는 일이 많다.
   * 그래서 꼭대기가 좌우로 화면 가운데 근처(MOUNT_ANGLE 안)에 있으면 담긴 것으로 보고,
   * 틀과 사진은 꼭대기 쪽 화면 윗부분을 넓게 잡는다. 다른 능선이나 산이 없는 쪽은 담기지 않는다. */
  var MOUNT_ANGLE = 10 * Math.PI / 180;
  function findSummit() {
    var best = null, cx = G.P.mountain[0], cz = G.P.mountain[1], x, z, h;
    for (x = cx - 24; x <= cx + 24; x++) for (z = cz - 24; z <= cz + 24; z++) {
      h = G.H(x, z);
      if (!best || h > best.y) best = v3(x, h, z);
    }
    return best;
  }
  function mountainView() {
    var local = summit.clone().applyMatrix4(G.camera.matrixWorldInverse);
    if (local.z > -1) return null;
    if (Math.abs(Math.atan2(local.x, -local.z)) > MOUNT_ANGLE) return null;
    var n = summit.clone().project(G.camera);
    if (Math.abs(n.x) > FRAME_X) return null;
    // 틀과 사진의 가운데. 꼭대기가 화면 위 끝 가까이나 밖에 있어도 위쪽 안내 글에 가리지 않는 높이에 둔다.
    return v3(n.x, Math.min(n.y, G.camera.aspect > 1 ? -0.15 : 0.25), 0);
  }

  /* ── 불붙은 떨기나무가 지금 화면에 보이는가 (고칠 곳 9).
   * 불꽃과 잎 두 곳이 모두 화면 위쪽에 들어오고 그 사이를 땅이나 바위가 가리지 않을 때만 '보인다'. */
  var BUSH_RANGE = 42, bushRay = null, bushCheckAt = -9, bushSeenSince = null, bushLookFrom = 0;
  function bushPoints() {
    var y = G.H(G.P.bush[0], G.P.bush[1]);
    return [v3(G.P.bush[0], y + 1.3, G.P.bush[1]), v3(G.P.bush[0], y + 0.55, G.P.bush[1])];
  }
  function inBushGroup(o) {
    for (; o; o = o.parent) if (o === G.bush.group) return true;
    return false;
  }
  function bushVisible() {
    var cam = G.camera.position;
    return bushPoints().every(function (p) {
      var d = p.distanceTo(cam), n = p.clone().project(G.camera);
      if (d > BUSH_RANGE || n.z <= -1 || n.z >= 1 || Math.abs(n.x) > 0.72 || n.y < -0.2 || n.y > 0.7) return false;
      bushRay = bushRay || new G.T.Raycaster();
      bushRay.set(cam, p.clone().sub(cam).normalize()); bushRay.far = d - 0.25;
      return !bushRay.intersectObjects(G.scene.children, true).some(function (hit) {
        var m = hit.object.material;
        return hit.object.visible && !(m && (m.transparent || m.isShaderMaterial)) && !inBushGroup(hit.object) && !hit.object.isSprite && !hit.object.isPoints;
      });
    });
  }
  function waitingForBush() {
    return G.cur === 'horeb' && G.state === 'explore' && G.step === 1 && G.partObjs[1].taken && !G.scraps[1].taken;
  }
  /* 말씀 조각 2는 부품 2를 주울 때가 아니라, 이미 불붙어 있는 떨기나무를 화면에 담았을 때 연다.
   * G.bushReady가 참일 때만 game-story.js의 collect(1)이 조각을 연다 (부품 자리를 밟아도 먼저 열리지 않는다). */
  function watchBush() {
    if (!waitingForBush()) { G.bushReady = false; bushSeenSince = null; return; }
    if (G.now - bushCheckAt < 0.2) return;
    bushCheckAt = G.now;
    if (!(G.overlay.hidden && bushVisible())) { bushSeenSince = null; return; }
    if (bushSeenSince === null) bushSeenSince = G.now;
    // 부품을 주운 알림과 겹치지 않게 조금 뒤에, 떨기나무가 잠깐 화면에 머문 뒤에 관찰 기록을 연다.
    if (G.now - bushLookFrom >= 1.2 && G.now - bushSeenSince >= 0.5) {
      G.bushReady = true; G.collect(1);
      // 부품 2는 말씀 조각 2가 열린 이때 저장한다 (takePart 참고).
      if (G.scraps[1].taken) G.checkpoint('horeb');
    }
  }
  function startBushLook() {
    bushLookFrom = G.now; bushSeenSince = null; bushCheckAt = -9; G.bushReady = false;
    G.setObjective('언덕 위를 바라보자');
  }

  function updatePhotoFocus() {
    var jordan = G.cur === 'jordan' && G.overlay.hidden && G.state === 'explore' && G.jordanFocus;
    var flock = !jordan && G.overlay.hidden && lookingForFlock() ? flockView() : null;
    var mountain = !jordan && !flock && G.cur === 'horeb' && G.overlay.hidden && !G.prologue &&
      (G.state === 'explore' || G.state === 'free') && !('horeb' in G.dex) ? mountainView() : null;
    var point = jordan ? G.jordanFocus() : flock ? (flock.state === 'ok' ? flock.point : null) : mountain;
    var hidden = !point;
    if (focusFrame.hidden !== hidden) {
      focusFrame.hidden = hidden;
      G.camBtn.classList.toggle('focused', !hidden);
      if (point) G.camBtn.setAttribute('aria-description', jordan ? '단서가 사진에 담길 만큼 크게 보여요.' : mountain ? '가장 높은 봉우리가 화면 가운데에 들어왔어요.' : '움직이는 무리가 화면에 들어왔어요.');
      else G.camBtn.removeAttribute('aria-description');
    }
    focusFrame.classList.toggle('wide', !!mountain);
    if (point) {
      // 풍경은 넓은 틀로 보여 준다 (mountainView가 틀의 높이를 정한다).
      focusFrame.style.left = ((1 + point.x) * 50).toFixed(2) + '%';
      focusFrame.style.top = ((1 - point.y) * 50).toFixed(2) + '%';
    }
    // 너무 가까워서 못 찍은 뒤에는 뒤로 물러나는 화살표를 보여 준다. 틀이 뜨거나 다른 상황이 되면 감춘다.
    if (!backCue.hidden && !(flock && flock.state === 'close')) backCue.hidden = true;
    watchBush();
    updatePartCue();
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
    var sideLine = '오른쪽 화면을 밀어 움직이는 무리가 가운데 보이게 해요.';
    // 양이 화면에 보이는데 담기지 않았으면 '담긴 것이 없어요' 대신 무엇을 고치면 되는지 한 가지만 알려 준다.
    function flockAdvice(view) {
      if (view.state === 'close') { G.toast('조금 뒤로 물러나 볼까?'); backCue.hidden = false; return true; }
      if (view.state === 'far') { G.toast(farLine); return true; }
      if (view.state === 'side') { G.toast(sideLine); return true; }
      return false;
    }
    if (G.prologue) {
      const flock = found.find(item => item.d === flockEntry);
      if (!flock) {
        if (!flockAdvice(flockView())) G.toast(sideLine);
        return;
      }
      found = [flock]; best = flock;
    }
    if (!found.length) {
      if (flockAdvice(flockView())) return;
      var far = G.DEX.some(function (d) { return photoPoint(d, true); });
      G.toast(far ? farLine : '사진에 담긴 것이 없어요. 찍고 싶은 것을 화면 가운데에 놓고 다시 찍어 보세요.');
      return;
    }
    backCue.hidden = true;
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
    // 부품 2를 줍고 떨기나무를 보기 전에는 저장하지 않는다 (사진은 말씀 조각 2가 열릴 때 함께 저장된다).
    if (missing.length && !waitingForBush()) G.checkpoint();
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
    stopPartWalk(); turnTo = null;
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
    stopPartWalk();
    G.toast(all ? G.C3.horeb.lastPart : G.PARTS[i].line + ' 남은 부품은 ' + (G.PARTS.length - G.partsFound) + '개야.', G.S.ch);
    // 부품 2를 줍는 순간에는 말씀 조각 2를 열지 않는다. 떨기나무는 언덕 반대편에 있어 그 화면에 불이 안 보일 수 있다.
    // 시선을 돌려 이미 불붙어 있는 떨기나무가 보이면 그때 관찰 기록을 연다 (고칠 곳 9).
    // 부품 2는 말씀 조각 2가 열릴 때 저장한다. 그 전에 닫았다 열면 부품 2를 줍기 전으로 돌아가 다시 줍는다.
    // 저장에는 '떨기나무를 보기 전'을 나타낼 칸이 없어, 먼저 저장하면 다시 열 때 말씀 조각 2를 건너뛰게 된다.
    if (i === 1) startBushLook();
    else { G.collect(i); G.checkpoint(all ? 'watch' : 'horeb'); }
  }

  /* ── 부품 가까이: 빛기둥이 부품의 윤곽과 손 표식으로 이어진다 (고칠 곳 12).
   * PART_NEAR 안에 들어오면 부품이 커지고 흰 윤곽과 땅의 고리가 생기며, 화면에 손 표식이 뜬다.
   * 손 표식을 누르면 아이가 그 부품까지 걸어가 줍는다. 부품이 화면 밖이면 가장자리 화살표가 그쪽을 가리키고,
   * 누르면 그쪽으로 돌아본다. 5m는 시작 값이다 (실제 휴대폰에서 본 뒤 정한다). */
  var PART_NEAR = 5, walkTo = null, turnTo = null, lastCueAt = 0;
  var cueAt = null;
  function partNearView() {
    var i = G.detectorPart;
    if (G.cur !== 'horeb' || !G.player || i < 0 || G.partObjs[i].taken || !G.overlay.hidden ||
        (G.state !== 'explore' && G.state !== 'free')) return null;
    var p = G.player.group.position, at = G.PARTS[i].at, d = G.dist2(p.x, p.z, at[0], at[1]);
    return { i: i, d: d, near: d <= PART_NEAR };
  }
  function updatePartCue() {
    var view = partNearView(), dt = Math.min(0.05, Math.max(0, G.now - lastCueAt));
    lastCueAt = G.now;
    G.partObjs.forEach(function (po, k) {
      var near = !!view && view.i === k && view.near;
      po.near = near; po.hull.visible = near; po.ring.visible = near;
      po.mesh.scale.setScalar(near ? 1.7 : 1);
      // 빛기둥은 가까이 가도 남겨 둔다. 번지는 효과가 없는 낮은 품질에서는 조금 더 진하게 그린다.
      po.beam.material.opacity = G.lowQuality ? 0.3 : 0.16;
    });
    if (view && turnTo !== null) {
      var diff = Math.atan2(Math.sin(turnTo - G.camYaw), Math.cos(turnTo - G.camYaw));
      if (Math.abs(diff) < 0.02 || G.drag.id !== null) turnTo = null;
      else G.camYaw += diff * Math.min(1, dt * 7);
    } else turnTo = null;
    steerPartWalk(view);
    if (!view || !view.near) { partCue.hidden = true; cueAt = null; return; }
    // 부품은 위아래로 떠다니지만 손 표식은 떠다니지 않는 자리에 붙인다. 몇 픽셀 흔들림은 무시해 아이가 누르기 쉽게 한다.
    var po = G.partObjs[view.i], world = po.group.localToWorld(v3(0, 0.95, 0)), n = world.clone().project(G.camera);
    var local = world.clone().applyMatrix4(G.camera.matrixWorldInverse);
    var visible = local.z < -0.5 && Math.abs(n.x) <= 0.9 && Math.abs(n.y) <= 0.9;
    partCue.hidden = false;
    partCue.classList.toggle('edge', !visible);
    partCue.dataset.part = G.PARTS[view.i].id;
    if (visible) {
      partCue.setAttribute('aria-label', G.PARTS[view.i].name + ' 줍기');
      var cx = (1 + n.x) * 50, cy = (1 - n.y) * 50;
      if (!cueAt || Math.abs(cx - cueAt[0]) > 0.6 || Math.abs(cy - cueAt[1]) > 0.4) {
        cueAt = [cx, cy];
        partCue.style.left = cx.toFixed(2) + '%';
        partCue.style.top = cy.toFixed(2) + '%';
      }
      partCueArrow.style.transform = '';
    } else {
      // 화면 밖: 왼쪽이나 오른쪽 가장자리에 그쪽을 가리키는 화살표를 둔다.
      var right = local.x > 0;
      cueAt = null;
      partCue.setAttribute('aria-label', G.PARTS[view.i].name + ' 쪽으로 돌아보기');
      partCue.style.left = right ? 'calc(100% - 34px)' : '34px';
      partCue.style.top = '58%';
      partCueArrow.style.transform = 'rotate(' + (right ? 90 : -90) + 'deg)';
    }
  }
  function tapPartCue() {
    var view = partNearView();
    if (!view || !view.near) return;
    var p = G.player.group.position, at = G.PARTS[view.i].at;
    if (partCue.classList.contains('edge')) { turnTo = Math.atan2(at[0] - p.x, at[1] - p.z); return; }
    // 이미 걸어가는 중이면 연타는 무시한다. 줍는 일은 늘 takePart 한 곳에서만 일어난다.
    if (!walkTo) walkTo = { i: view.i, until: G.now + 4 };
  }
  // 손 표식을 누르면 왼손 조작과 같은 방법(G.stick)으로 부품까지 걷는다. 손가락이 조이스틱에 닿으면 멈춘다.
  function steerPartWalk(view) {
    if (!walkTo) return;
    if (!view || view.i !== walkTo.i || G.stick.id !== null || G.now > walkTo.until) { stopPartWalk(); return; }
    var p = G.player.group.position, at = G.PARTS[walkTo.i].at;
    var rel = Math.atan2(at[0] - p.x, at[1] - p.z) - G.camYaw;
    G.stick.x = -Math.sin(rel); G.stick.y = Math.cos(rel);
  }
  function stopPartWalk() {
    if (walkTo && G.stick.id === null) { G.stick.x = 0; G.stick.y = 0; }
    walkTo = null;
  }
  function updateTracker() {
    var p = G.player.group.position;
    var best = G.detectorPart >= 0 && !G.partObjs[G.detectorPart].taken ? G.PARTS[G.detectorPart] : null;
    var show = (G.state === 'explore' || G.state === 'free');
    if (G.prologue) { G.prologue.updateTrail(); return; }
    G.flockHelp.hidden = !lookingForFlock();
    G.denBtn.hidden = !(show && G.dist2(p.x, p.z, G.P.machine[0], G.P.machine[1]) < 6.5);
    // 부품 2를 주운 뒤에는 화살표가 언덕 위 떨기나무 쪽을 가리킨다 (거리 대신 '언덕 위').
    var bush = !best && waitingForBush();
    var target = best ? best.at : bush ? G.P.bush : (G.sceneDone ? G.P.machine : null);
    if (!show || !target) { G.track.hidden = true; return; }
    var d = G.dist2(p.x, p.z, target[0], target[1]);
    if (!best && !bush && d < 6.5) { G.track.hidden = true; return; }
    G.track.hidden = false;
    var rel = Math.atan2(target[0] - p.x, target[1] - p.z) - G.camYaw;
    G.trackArrow.style.transform = 'rotate(' + (-rel) + 'rad)';
    G.trackText.textContent = bush ? '언덕 위' : (best ? G.C3.sharon.track : '타임머신까지 ') + Math.round(d) + 'm';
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
  G.flockView = flockView;
  return function initExploration() {

    G.DEX = [
      { id: 'sheep', name: '양 떼', desc: '모세가 치던 장인 이드로의 양 떼', ref: '출 3:1', hint: '출발한 곳에서 가까운 곳에 모여 있어요.', range: 17,
        pos: function () { return v3(G.P.flock[0], G.H(G.P.flock[0], G.P.flock[1]) + 0.6, G.P.flock[1]); },
        view: function (anyDistance) {
          var view = flockView();
          return view.state === 'ok' || (anyDistance && view.state === 'far') ? view.point : null;
        } },
      { id: 'moses', name: '모세', desc: '미디안 제사장 이드로의 사위. 장인의 양 떼를 치고 있었다', ref: '출 3:1', hint: '양 떼 가까이에서 찾아보세요.', range: 19,
        pos: function () { var p = G.moses.group.position; return v3(p.x, p.y + 1.1, p.z); } },
      { id: 'horeb', name: '하나님의 산 호렙', desc: '모세가 양 떼를 이끌고 이른 산', ref: '출 3:1', hint: '이 풍경에서 가장 높은 봉우리를 화면 가운데에 두면 흰 모서리가 떠요.', range: 500, crop: 0.95,
        pos: function () { return summit.clone(); },
        view: function () { return mountainView(); } },
      { id: 'bush', name: '불붙은 떨기나무', desc: '불이 붙었으나 타서 없어지지 않은 떨기나무', ref: '출 3:2', hint: '언덕 아래에서 올려다보면 보여요.', range: 36,
        pos: function () { return v3(G.P.bush[0], G.H(G.P.bush[0], G.P.bush[1]) + 1.3, G.P.bush[1]); } },
      { id: 'machine', name: '타임머신', desc: '탐험대가 타고 온 놋쇠 타임머신. 성경에 나오는 물건은 아니다', ref: null, hint: '처음 도착한 자리에 서 있어요.', range: 17,
        pos: function () { return v3(G.P.machine[0], G.H(G.P.machine[0], G.P.machine[1]) + 1.3, G.P.machine[1]); } }
    ];
    flockEntry = G.DEX.find(function (entry) { return entry.id === 'sheep'; });
    summit = findSummit();
    focusFrame = G.el('div', { class: 'photo-focus3', hidden: '', 'aria-hidden': 'true' });
    G.ui.insertBefore(focusFrame, G.hud);
    // 너무 가까울 때 보여 주는 뒤쪽 화살표. 왼손으로 아래쪽(뒤)으로 당기면 한 걸음 물러난다.
    var back = G.icon('arrow');
    backCue = G.el('div', { class: 'back-cue3', hidden: '', 'aria-hidden': 'true' }, back, G.el('span', { text: '뒤로' }));
    G.ui.insertBefore(backCue, G.hud);
    // 가까운 부품 위의 손 표식 (화면 밖이면 가장자리 화살표). 간단한 손가락 그림과 화살표만 쓴다.
    var hand = G.el('span', { class: 'hand', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5a1.6 1.6 0 0 1 3.2 0V10l.6-.2a1.6 1.6 0 0 1 2 .9l.2-.1a1.6 1.6 0 0 1 2.1 1l.3-.1a1.6 1.6 0 0 1 2 1.5V17a5 5 0 0 1-5 5h-1.2a5 5 0 0 1-4-2l-3.6-4.6a1.5 1.5 0 0 1 2.2-2L9 15V3.5z" fill="currentColor"/></svg>' });
    partCueArrow = G.icon('arrow');
    partCue = G.el('button', { class: 'part-cue3', type: 'button', hidden: '', on: { click: tapPartCue } }, hand, partCueArrow);
    G.ui.insertBefore(partCue, G.hud);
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
      // 가까이 왔을 때만 보이는 흰 윤곽(같은 모양을 조금 크게 뒤집어 그림)과 땅 위의 고리.
      var hull = partMesh(p.id), white = new G.T.MeshBasicMaterial({ color: '#FBF7EE', side: G.T.BackSide });
      hull.traverse(function (o) { if (o.isMesh) { o.material = white; o.castShadow = false; } });
      hull.scale.setScalar(1.22); hull.visible = false; mesh.add(hull);
      var ring = new G.T.Mesh(new G.T.RingGeometry(0.62, 0.8, 40), new G.T.MeshBasicMaterial({ color: '#FBF7EE', transparent: true, opacity: 0.85, depthWrite: false, side: G.T.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; ring.visible = false; grp.add(ring);
      G.place(grp, p.at[0], p.at[1]); grp.visible = false; G.scene.add(grp);
      if (G.M.rock) { var rk = G.M.rock(40 + i); rk.scale.multiplyScalar(1.7); G.place(rk, p.at[0] + 1.5, p.at[1] - 1.1, -0.05); G.scene.add(rk); }
      return { group: grp, mesh: mesh, hull: hull, ring: ring, beam: beam, taken: false, near: false };
    });
  };
};
