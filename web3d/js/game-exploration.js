/* 사진 도감과 부품 찾기. game.js가 공유 상태 G를 전달하고 초기화 순서를 정한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.exploration = function (G) {
  'use strict';

  /* ── 사진과 탐험 도감 ──
   * 세 아이는 목격자다. 본 것을 사진으로 담아 도감을 채운다. 설명은 본문에 있는 사실만 적는다. */
  function v3(x, y, z) { return new G.T.Vector3(x, y, z); }
  var flockEntry, peakEntry, focusFrame, focusKind = '', backCue, summit, closeSince = null, lastClose = -9, backUntil = -9;
  // 사진 판정의 기준 (8~10세 검증 고칠 곳 11·21). 휴대폰에서 본 뒤 다시 정한다.
  var SHEEP_BIG = 0.14;      // 양 한 마리의 반지름이 화면 짧은 변의 14%를 넘으면 너무 가깝다
  var SHEEP_NEAR = 0.1;      // 무리를 담지 못했는데 양이 이만큼 크면 '뒤로 물러나기'를 알려 준다
  var PEAK_BAND = 0.4;       // 봉우리가 화면 가로 가운데 40% 안에 있거나
  var PEAK_TURN = 0.175;     // 정면에서 10도 안에 있으면 '가운데'로 본다 (세로 화면은 가로가 좁다)
  function photoPoint(entry, anyDistance) {
    if (entry === flockEntry && !anyDistance) { var view = flockView(); return view && view.point; }
    if (entry === peakEntry && !anyDistance) return peakPoint();
    var point = entry.pos();
    if (!anyDistance && point.distanceTo(G.camera.position) > entry.range) return null;
    point.applyMatrix4(G.camera.matrixWorldInverse);
    if (point.z > -0.5) return null;
    point.applyMatrix4(G.camera.projectionMatrix);
    return Math.abs(point.x) <= 0.82 && Math.abs(point.y) <= 0.86 ? point : null;
  }
  /* 양 떼는 무리의 가운데 한 점이 아니라 화면에 보이는 양들로 판정한다.
   * 양이 화면 아래를 가득 채울 만큼 가까우면 '아무것도 없음' 대신 한 걸음 물러나라고 알려 준다 (고칠 곳 11). */
  function flockView() {
    if (!G.sheep || !G.sheep.length || flockEntry.pos().distanceTo(G.camera.position) > flockEntry.range) return null;
    var cw = G.canvas.width, ch = G.canvas.height, short = Math.min(cw, ch);
    var hx = 0.5 * short / cw, hy = 0.5 * short / ch, seen = [], big = 0;
    var side = v3(1, 0, 0).applyQuaternion(G.camera.quaternion);
    G.sheep.forEach(function (sheep) {
      var c = sheep.group.localToWorld(v3(0, 0.43, 0)), n = c.clone().project(G.camera);
      if (n.z <= -1 || n.z >= 1 || Math.abs(n.x) > 1 || Math.abs(n.y) > 1) return;
      var r = Math.abs(c.add(side.clone().multiplyScalar(0.38 * sheep.group.scale.x)).project(G.camera).x - n.x) * cw / 2 / short;
      big = Math.max(big, r);
      seen.push({ x: n.x, y: n.y, r: r });
    });
    var fit = seen.filter(function (s) { return s.r <= SHEEP_BIG; }), best = null;
    fit.forEach(function (a) {
      var inside = fit.filter(function (b) { return Math.abs(b.x - a.x) <= hx && Math.abs(b.y - a.y) <= hy; });
      if (!best || inside.length > best.length) best = inside;
    });
    if (best && best.length >= 2) {
      var x = 0, y = 0;
      best.forEach(function (s) { x += s.x; y += s.y; });
      x /= best.length; y /= best.length;
      // 무리가 가운데에서 조금 벗어나도 사진에 충분히 담기면 인정한다.
      if (Math.abs(x) <= 0.82 && Math.abs(y) <= 0.86) return { point: v3(x, y, 0), close: false, count: best.length, big: big };
    }
    return seen.length && big > SHEEP_NEAR ? { point: null, close: true, count: seen.length, big: big } : null;
  }
  /* 가장 높은 봉우리: 시점은 위아래로 돌릴 수 없으므로 꼭대기가 화면 위로 넘어가도
   * 봉우리의 윗부분이 화면 가로 가운데에 들어오면 담긴 것으로 본다 (고칠 곳 21). */
  function peakPoint() {
    if (!summit) return null;
    var top = v3(summit.x, summit.y, summit.z).project(G.camera);
    // 가로 화면에서는 화면 가로의 가운데 40% 안, 세로 화면에서는 정면에서 10도 안이면 가운데로 본다.
    var cam = G.camera.position, look = v3(0, 0, -1).applyQuaternion(G.camera.quaternion);
    var off = Math.abs(wrapAngle(Math.atan2(summit.x - cam.x, summit.z - cam.z) - Math.atan2(look.x, look.z)));
    if (top.z <= -1 || top.z >= 1 || Math.abs(top.x) > 0.7 || (Math.abs(top.x) > PEAK_BAND && off > PEAK_TURN)) return null;
    // 산의 윗부분 가운데 화면 안에 든 가장 높은 곳을 사진의 가운데로 삼는다 (시점은 위아래로 돌릴 수 없다).
    for (var k = 0; k <= 15; k++) {
      var n = v3(summit.x, summit.y * (1 - k * 0.05), summit.z).project(G.camera);
      if (n.z > -1 && n.z < 1 && Math.abs(n.y) <= 0.9) return n;
    }
    return null;
  }
  function setFocus(kind, point) {
    if (focusKind !== kind) {
      focusKind = kind; focusFrame.hidden = !kind;
      focusFrame.classList.toggle('wide', kind === 'peak');
      G.camBtn.classList.toggle('focused', !!kind);
      if (kind) G.camBtn.setAttribute('aria-description', kind === 'jordan' ? '단서가 사진에 담길 만큼 크게 보여요.' :
        kind === 'peak' ? '가장 높은 봉우리가 화면 가운데에 들어왔어요.' : '움직이는 무리가 화면에 들어왔어요.');
      else G.camBtn.removeAttribute('aria-description');
    }
    if (point) {
      focusFrame.style.left = ((1 + point.x) * 50).toFixed(2) + '%';
      // 봉우리 모서리는 위쪽 안내 줄에 가리지 않게 산 몸통 높이까지만 올린다.
      focusFrame.style.top = ((1 - Math.min(point.y, kind === 'peak' ? 0.5 : 0.8)) * 50).toFixed(2) + '%';
    }
  }
  // 촬영 뒤나 요청한 관찰 지점에만 뜨는 방향 단추. 누를 때만 시선을 돌린다.
  var guide, direction, bearing;
  function clearView() {
    direction = null;
    guide.hidden = true;
  }
  function offerView(x, z, name) {
    // 저사양에서 한 프레임을 오래 기다려도 조작하기 전에 사라지지 않게 한다.
    direction = { x:x, z:z, place:G.cur, expires:G.lowQuality ? Infinity :
      performance.now()+({t1:18000,t2:14000,t3:12000}[G.S.tier]) };
    guide.lastChild.textContent = name;
    guide.setAttribute('aria-label',name+' 바라보기');
    updateView();
  }
  function updateView() {
    if (!direction) return;
    if (performance.now() >= direction.expires || G.cur !== direction.place ||
        !G.player || !G.canMove() || (G.cur !== 'jordan' && !G.track.hidden) || G.camBtn.hidden) {
      clearView(); return;
    }
    var p=G.player.group.position;
    direction.yaw=Math.atan2(direction.x-p.x,direction.z-p.z);
    bearing.style.transform='rotate('+(G.camYaw-direction.yaw)+'rad)';
    guide.hidden=false;
  }
  G.offerView=offerView;
  G.clearOfferedView=clearView;

  // 도감에 실제로 저장된 게임 속 사진만 확대한다. 발견 표시만 있는 빈 칸은 건드리지 않는다.
  G.albumPhoto = function (src, name) {
    var tile = G.el('button',{class:'view-shot3',type:'button','aria-label':name+' 사진 크게 보기',
      on:{click:function () {
        var close=G.btn('사진 닫기',function(){dialog.close();});
        var dialog=G.el('dialog',{class:'photo-dialog3','aria-label':name+' 사진'},
          G.el('img',{src:src,alt:name}),G.el('b',{text:name}),close);
        dialog.addEventListener('close',function(){dialog.remove();if(tile.isConnected)tile.focus({preventScroll:true});},{once:true});
        document.body.appendChild(dialog);dialog.showModal();
      }}},G.el('img',{src:src,alt:name}));
    return tile;
  };
  function updatePhotoFocus() {
    updateView();
    updatePartCue();
    var jordan = G.cur === 'jordan' && G.overlay.hidden && G.state === 'explore' && G.jordanFocus;
    if (jordan) { var jp = G.jordanFocus(); setFocus(jp ? 'jordan' : '', jp); backCue.hidden = true; return; }
    var flock = G.overlay.hidden && lookingForFlock(), view = flock ? flockView() : null;
    // 양이 움직여 한두 프레임만 가까워지는 것으로 화살표가 깜빡이지 않게 0.3초 이어질 때 보여 준다.
    closeSince = view && view.close ? (closeSince === null ? G.now : closeSince) : null;
    if (view && view.close) lastClose = G.now;
    // 너무 가까운 사진을 찍은 뒤에는 흰 모서리가 뜰 때까지 잠시 후퇴 안내를 남긴다.
    backCue.hidden = !((closeSince !== null && G.now - closeSince >= 0.3) || (flock && G.now < backUntil && !(view && view.point)));
    if (view && view.point) {
      if (direction) clearView();
      backUntil = -9;
      setFocus('flock', view.point); return;
    }
    var peak = !flock && G.cur === 'horeb' && !G.prologue && G.overlay.hidden && (G.state === 'explore' || G.state === 'free') &&
      !(peakEntry.id in G.dex) ? peakPoint() : null;
    setFocus(peak ? 'peak' : '', peak);
  }
  function flockFarAway() {
    return flockEntry.pos().distanceTo(G.camera.position) > flockEntry.range && !!photoPoint(flockEntry, true);
  }
  function showBackCue() { backUntil = G.now + (G.lowQuality || G.S.tier==='t1' ? 6 : 3.5); backCue.hidden = false; G.hint.hidden = true; backCue.classList.remove('pulse'); void backCue.offsetWidth; backCue.classList.add('pulse'); }
  // 아이에게 보이는 새 안내 (별도 검증: docs/인계/동시10-03_호렙사진부품_Claude.md 4절)
  var WAIT_OBJECTIVE = '오른쪽 화면을 밀어 언덕 위를 바라보세요.';
  var WAIT_TRACK = '언덕 위';
  var WAIT_FRIEND = '저기 언덕 위를 봐!';
  var PART_ICON = { gear: 'gear', needle: 'compass', lens: 'lens' };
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
    // 무리가 화면을 가득 채울 만큼 가까우면 '없음' 대신 한 걸음 물러나라고 한다 (고칠 곳 11). 물음 1의 답은 말하지 않는다.
    var closeLine = '너무 가까워요. 조금 뒤로 물러나 볼까?';
    // 양은 움직인다. 방금(0.6초 안) 화면이 '너무 가까움'이었으면 그 안내를 따른다.
    var flockClose = lookingForFlock() && !found.some(function (f) { return f.d === flockEntry; }) &&
      ((flockView() || {}).close || G.now - lastClose < 0.6);
    if (flockClose) showBackCue();
    if (lookingForFlock() && !flockClose && !found.some(function (f) {return f.d === flockEntry;})) {
      offerView(G.P.flock[0], G.P.flock[1], '무리 쪽');
    } else if (direction) clearView();
    if (G.prologue) {
      const flock = found.find(item => item.d === flockEntry);
      if (!flock) {
        G.toast(flockClose ? closeLine : flockFarAway() ? farLine : '오른쪽 화면을 밀어 움직이는 무리가 가운데 보이게 해요.');
        return;
      }
      found = [flock]; best = flock;
    }
    if (!found.length) {
      var far = flockFarAway() || G.DEX.some(function (d) { return d !== flockEntry && d !== peakEntry && photoPoint(d, true); });
      G.toast(flockClose ? closeLine : far ? farLine : '사진에 담긴 것이 없어요. 찍고 싶은 것을 화면 가운데에 놓고 다시 찍어 보세요.');
      return;
    }
    // 첫 사진을 찾는 동안 산은 담겼지만 움직이는 무리가 멀거나 너무 가까우면 그것도 알려 준다.
    var flockFar = lookingForFlock() && !found.some(function (f) { return f.d === flockEntry; }) && flockFarAway();
    var fresh = found.filter(function (f) { return !(f.d.id in G.dex); });
    var missing = found.filter(function (f) { return !G.dex[f.d.id]; });
    function crop(f) {
      var size = Math.min(cw, ch) * (f.d.crop || 0.5), sx = (f.n.x * 0.5 + 0.5) * cw - size / 2, sy = (1 - (f.n.y * 0.5 + 0.5)) * ch - size / 2;
      sx = Math.max(0, Math.min(cw - size, sx)); sy = Math.max(0, Math.min(ch - size, sy));
      var cv = document.createElement('canvas'); cv.width = cv.height = 220;
      try {
        cv.getContext('2d').drawImage(G.canvas, sx, sy, size, size, 0, 0, 220, 220);
        return { image: cv.toDataURL('image/jpeg', 0.82),
          marks: f.d === flockEntry ? flockInPhoto(cw, ch, sx, sy, size) : [] };
      }
      catch (e) { return { image: '', marks: [] }; }
    }
    // 도감의 첫 사진과 그 사진에 대응하는 좌표는 덮어쓰지 않는다.
    // 다시 탐험한 경우 이번 물음에만 지금 찍은 구도와 실제 보이는 동물을 쓴다.
    var retake = !G.prologue && lookingForFlock() && G.dex.sheep &&
      found.find(function (f) { return f.d === flockEntry; });
    var study = retake ? crop(retake) : null;
    if (study && (!study.image || !study.marks.length)) study = null;
    missing.forEach(function (f) {
      var shot = crop(f);
      G.dex[f.d.id] = shot.image;
      if (f.d === flockEntry) G.flockMarks = shot.marks;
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
        (flockFar ? '. 움직이는 무리는 ' + farLine : flockClose ? '. 움직이는 무리는 ' + closeLine : ''));
    } else if (opensQuestion) G.toast(study ? '새로 찍었어요. 도감에는 첫 사진을 남겨 뒀어요.' : '도감에 있는 사진을 살펴봐요.');
    else G.toast(flockFar ? '움직이는 무리는 ' + farLine : flockClose ? '움직이는 무리는 ' + closeLine : '이미 도감에 있는 사진이에요: ' + best.d.name);
    if (opensQuestion) G.showDetector(0, null, study);
  }
  function openDex() {
    var cells = G.DEX.map(function (d) {
      var has = d.id in G.dex;
      return G.el('div', { class: 'dexcell' + (has ? '' : ' none') },
        has && G.dex[d.id] ? G.albumPhoto(G.dex[d.id],d.name) : G.el('div', { class: 'ph', text: has ? '' : '?' }),
        G.el('b', { text: has ? d.name : '아직 못 찍었어요' }),
        G.el('span', { text: has ? d.desc : d.hint }),
        has && d.ref ? G.refChip(d.ref) : null);
    });
    var prevClass = G.overlay.className, prevKids = Array.prototype.slice.call(G.overlay.childNodes), wasHidden = G.overlay.hidden;
    G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '탐험 도감 ' + dexCount() + ' / ' + G.DEX.length }),
      G.el('p', { class: 'q-prompt', text: dexCount() === G.DEX.length ? '도감을 모두 채웠어요.' : '본 것을 사진으로 담아 도감을 채워요.' }),
      G.el('div', { class: 'dexgrid' }, cells), G.sceneDone ? G.bushReviewButton() : null],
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
  function showDetector(i, savedPage, study) {
    var item = G.C3.horeb.quiz[i];
    G.detectorPart = -1; G.state = 'detector';
    G.track.hidden = true; G.hint.hidden = true; G.hudRef.hidden = true;
    G.camBtn.hidden = true; G.dexBtn.hidden = true; G.denBtn.hidden = true;
    G.detectorQuestion(item, i, function () {
      startPartSearch(i);
      if (i === 0 && G.namesAfterQuestion) { G.toast('도감에 새로 담았어요: ' + G.namesAfterQuestion); G.namesAfterQuestion = null; }
    }, savedPage, study);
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
    // 말씀 조각 2를 기다리는 동안에는 저장하지 않는다. 다시 들어오면 부품 2 찾기부터 이어 가 조각 2를 놓치지 않는다.
    if (i === BUSH_SCRAP) { waitForBush(); return; }
    G.collect(i);
    G.checkpoint(all ? 'watch' : 'horeb');
  }

  /* ── 가까운 부품의 윤곽과 손 표식 (고칠 곳 12) ──
   * 멀리서는 빛기둥을 보고 걷는다. 5m 안에 들면 주인공 몸에 가려도 부품의 윤곽이 보이고,
   * 그 위에 누를 수 있는 표식이 뜬다. 표식을 눌러도 지금 찾는 부품 하나만 한 번 줍는다. */
  var PART_NEAR = 5;   // 시작 값. 휴대폰에서 본 뒤 정한다.
  var partCue;
  function activePart() {
    return G.cur === 'horeb' && !G.prologue && G.player && G.state === 'explore' && G.detectorPart >= 0 &&
      !G.partObjs[G.detectorPart].taken ? G.detectorPart : -1;
  }
  function partNear(i) {
    var p = G.player.group.position, at = G.PARTS[i].at;
    return G.dist2(p.x, p.z, at[0], at[1]) <= PART_NEAR;
  }
  function updatePartCue() {
    if (!partCue) return;
    var i = activePart(), show = false;
    if (G.partObjs) G.partObjs.forEach(function (po, k) {
      var near = k === i && partNear(k);
      po.ghost.visible = near;
      po.beam.material.opacity = near ? 0.26 : 0.16;
    });
    if (i >= 0 && G.partObjs[i].ghost.visible) {
      var n = G.partObjs[i].group.position.clone().add(v3(0, 0.95, 0)).project(G.camera); // 위아래로 흔들리지 않게 받침 자리로 잰다
      if (n.z > -1 && n.z < 1 && Math.abs(n.x) <= 0.95 && Math.abs(n.y) <= 0.95) {
        show = true;
        partCue.style.left = ((1 + n.x) * 50).toFixed(2) + '%';
        partCue.style.top = ((1 - n.y) * 50).toFixed(2) + '%';
        if (partCue.dataset.part !== String(i)) {
          partCue.dataset.part = String(i);
          partCue.replaceChildren(G.icon(PART_ICON[G.PARTS[i].id]));
          partCue.setAttribute('aria-label', G.PARTS[i].name + ' 줍기');
        }
      }
    }
    if (partCue.hidden !== !show) partCue.hidden = !show;
    if (!show) partCue.dataset.part = '';
  }
  function tapPartCue() {
    var i = activePart();
    if (i >= 0 && partNear(i)) takePart(i);
  }

  /* ── 말씀 조각 2: 불붙은 떨기나무가 보일 때 연다 (고칠 곳 9) ──
   * 부품 2를 주운 자리에서는 떨기나무가 등 뒤에 있을 수 있다. 부품을 줍는 것과 말씀 조각이 보이는 때를 나눈다.
   * 불은 처음부터 붙어 있다. 시선을 언덕 위로 돌려 불과 잎이 한 화면에 들어오면 관찰 기록(출 3:2-3)을 연다.
   * 가만히 6초가 지나면 친구가 언덕 쪽을 가리키고 시점을 천천히 돌려 준다. */
  var BUSH_SCRAP = 1, bushWait = null;
  function bushView() {
    var b = G.P.bush, y = G.H(b[0], b[1]);
    var base = v3(b[0], y + 0.2, b[1]).project(G.camera), top = v3(b[0], y + 3.2, b[1]).project(G.camera);
    return base.z > -1 && base.z < 1 && top.z > -1 && top.z < 1 && Math.abs(base.x) <= 0.6 && Math.abs(top.x) <= 0.6 &&
      base.y >= -0.25 && top.y <= 0.75;
  }
  function waitForBush() {
    var p = G.player.group.position;
    bushWait = { since: G.now, t: G.now, idle: 0, look: 0, turning: false, said: false, yaw: G.camYaw, x: p.x, z: p.z };
    G.setObjective(WAIT_OBJECTIVE);
  }
  function wrapAngle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function updateBushWait() {
    var w = bushWait;
    if (!w || G.cur !== 'horeb' || G.state !== 'explore') return;
    var dt = Math.max(0, G.now - w.t), p = G.player.group.position; w.t = G.now;
    var steering = G.drag.id !== null || G.stick.id !== null || Math.abs(G.stick.x) + Math.abs(G.stick.y) > 0.05 ||
      Object.keys(G.keys).some(function (k) { return G.keys[k]; });
    var moved = Math.abs(wrapAngle(G.camYaw - w.yaw)) > 0.002 || G.dist2(p.x, p.z, w.x, w.z) > 0.02;
    if (steering) w.turning = false;
    w.idle = (moved && !w.turning) || steering ? 0 : w.idle + dt;
    var seen = bushView();
    w.look = seen ? w.look + dt : 0;
    if (G.now - w.since >= 1.5 && w.look >= 0.4) {
      bushWait = null; G.track.hidden = true;
      G.collect(BUSH_SCRAP, true);
      G.checkpoint('horeb');
      return;
    }
    if (!seen && w.idle >= 6 && !w.turning) {
      w.turning = true;
      if (!w.said) { w.said = true; G.toast(WAIT_FRIEND, G.S.ch === 'onwoo' ? 'hyu' : 'onwoo'); }
    }
    if (w.turning) {
      var diff = wrapAngle(Math.atan2(G.P.bush[0] - p.x, G.P.bush[1] - p.z) - G.camYaw);
      G.camYaw += Math.sign(diff) * Math.min(Math.abs(diff), dt * 1.2);
      if (Math.abs(diff) < 0.01) w.turning = false;
    }
    w.yaw = G.camYaw; w.x = p.x; w.z = p.z;
  }
  function updateTracker() {
    var p = G.player.group.position;
    var best = G.detectorPart >= 0 && !G.partObjs[G.detectorPart].taken ? G.PARTS[G.detectorPart] : null;
    var show = (G.state === 'explore' || G.state === 'free');
    if (G.prologue) { G.prologue.updateTrail(); return; }
    updateBushWait();
    G.flockHelp.hidden = !lookingForFlock();
    G.denBtn.hidden = !(show && G.dist2(p.x, p.z, G.P.machine[0], G.P.machine[1]) < 6.5);
    var look = bushWait && G.state === 'explore';
    var target = look ? G.P.bush : best ? best.at : (G.sceneDone ? G.P.machine : null);
    if (!show || !target) { G.track.hidden = true; return; }
    var d = G.dist2(p.x, p.z, target[0], target[1]);
    if (!best && !look && d < 6.5) { G.track.hidden = true; return; }
    G.track.hidden = false;
    var rel = Math.atan2(target[0] - p.x, target[1] - p.z) - G.camYaw;
    G.trackArrow.style.transform = 'rotate(' + (-rel) + 'rad)';
    G.trackText.textContent = look ? WAIT_TRACK : (best ? G.C3.sharon.track : '타임머신까지 ') + Math.round(d) + 'm';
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
  G.waitForBush = waitForBush;
  G.waitingForBush = function () { return !!bushWait; };
  G.stopBushWait = function () { bushWait = null; };
  return function initExploration() {

    bearing=G.el('i',{'aria-hidden':'true'},G.icon('arrow'));
    guide=G.el('button',{type:'button',class:'orient3',hidden:'',on:{click:function(){
      updateView();
      if(!direction)return;
      G.camYaw=direction.yaw;G.lastDrag=G.now;G.hint.hidden=true;
      if(window.matchMedia('(prefers-reduced-motion:reduce)').matches)G.snapCamera();
      clearView();
      if (G.cur==='horeb') G.toast('움직이는 무리를 살펴보세요. 흰 모서리가 뜨면 직접 사진을 찍어요.');
      G.camBtn.focus({preventScroll:true});
    }}},bearing,G.el('span'));
    G.ui.insertBefore(guide,G.hud);
    G.DEX = [
      { id: 'sheep', name: '양 떼', desc: '모세가 치던 장인 이드로의 양 떼', ref: '출 3:1', hint: '출발한 곳에서 가까운 곳에 모여 있어요.', range: 17,
        pos: function () { return v3(G.P.flock[0], G.H(G.P.flock[0], G.P.flock[1]) + 0.6, G.P.flock[1]); } },
      { id: 'moses', name: '모세', desc: '미디안 제사장 이드로의 사위. 장인의 양 떼를 치고 있었다', ref: '출 3:1', hint: '양 떼 가까이에서 찾아보세요.', range: 19,
        pos: function () { var p = G.moses.group.position; return v3(p.x, p.y + 1.1, p.z); } },
      { id: 'horeb', name: '하나님의 산 호렙', desc: '모세가 양 떼를 이끌고 이른 산', ref: '출 3:1', hint: '오른쪽 화면을 옆으로 밀어요. 가장 높은 봉우리가 가운데 보이면 흰 모서리 없이도 찍을 수 있어요.', range: 500, crop: 0.95,
        pos: function () { return v3(G.P.mountain[0], G.H(G.P.mountain[0], G.P.mountain[1]) * 0.62, G.P.mountain[1]); } },
      { id: 'bush', name: '불붙은 떨기나무', desc: '불이 붙었으나 타서 없어지지 않은 떨기나무', ref: '출 3:2', hint: '언덕 아래에서 올려다보면 보여요.', range: 36,
        pos: function () { return v3(G.P.bush[0], G.H(G.P.bush[0], G.P.bush[1]) + 1.3, G.P.bush[1]); } },
      { id: 'machine', name: '타임머신', desc: '탐험대가 타고 온 놋쇠 타임머신. 성경에 나오는 물건은 아니다', ref: null, hint: '처음 도착한 자리에 서 있어요.', range: 17,
        pos: function () { return v3(G.P.machine[0], G.H(G.P.machine[0], G.P.machine[1]) + 1.3, G.P.machine[1]); } }
    ];
    flockEntry = G.DEX.find(function (entry) { return entry.id === 'sheep'; });
    peakEntry = G.DEX.find(function (entry) { return entry.id === 'horeb'; });
    // 게임 풍경에서 가장 높은 땅을 찾는다. 출 3:1은 산의 높이나 모양을 말하지 않는다. 이것은 화면 안내용이다.
    summit = null;
    for (var sx = -30; sx <= 30; sx += 0.5) for (var sz = -30; sz <= 30; sz += 0.5) {
      var hx = G.P.mountain[0] + sx, hz = G.P.mountain[1] + sz, hh = G.H(hx, hz);
      if (!summit || hh > summit.y) summit = { x: hx, y: hh, z: hz };
    }
    focusFrame = G.el('div', { class: 'photo-focus3', hidden: '', 'aria-hidden': 'true' });
    G.ui.insertBefore(focusFrame, G.hud);
    backCue = G.el('div', { class: 'photo-back3', hidden: '', role: 'img', 'aria-label': '뒤로 한 걸음 물러나라는 화살표' }, G.icon('arrow'));
    G.ui.insertBefore(backCue, G.hud);
    partCue = G.el('button', { class: 'part-cue3', hidden: '', type: 'button', 'aria-label': '부품 줍기', on: { click: tapPartCue } });
    G.ui.insertBefore(partCue, G.hud);
    /* 자동 점검용 (화면에는 영향 없음). 사진·부품·떨기나무 판정을 화면과 같은 계산으로 읽는다. */
    BO3D.horebCheck = {
      flock: function () { var v = flockView(); return v ? (v.close ? 'close' : 'ok') : 'none'; },
      peak: function () { return !!peakPoint(); },
      summit: function () { return summit && [summit.x, summit.y, summit.z]; },
      bush: function () { return bushView(); },
      waitingForBush: function () { return !!bushWait; },
      screen: function (x, y, z) {
        var n = v3(x, y, z).project(G.camera), r = G.root.getBoundingClientRect();
        return { x: (1 + n.x) / 2 * r.width, y: (1 - n.y) / 2 * r.height, front: n.z > -1 && n.z < 1 };
      },
      bushOnScreen: function () {
        var b = G.P.bush, y = G.H(b[0], b[1]);
        return { base: BO3D.horebCheck.screen(b[0], y + 0.2, b[1]), top: BO3D.horebCheck.screen(b[0], y + 3.2, b[1]) };
      },
      part: function () {
        var i = G.detectorPart;
        if (i < 0 || G.partObjs[i].taken) return null;
        var po = G.partObjs[i], p = G.player.group.position, at = G.PARTS[i].at;
        var beamTop = po.beam.getWorldPosition(v3(0, 0, 0)).add(v3(0, 2.2, 0)).project(G.camera);
        return { index: i, dist: G.dist2(p.x, p.z, at[0], at[1]), ghost: po.ghost.visible && po.group.visible,
          beamOnScreen: po.group.visible && beamTop.z > -1 && beamTop.z < 1 && Math.abs(beamTop.x) <= 1 && Math.abs(beamTop.y) <= 1 };
      }
    };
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
      // 가까이 오면 주인공 몸에 가려도 보이는 밝은 윤곽 (다른 물체 위에 그린다)
      var ghost = partMesh(p.id), glow = new G.T.MeshBasicMaterial({ color: '#FFF4C2', transparent: true, opacity: 0.6, depthTest: false, depthWrite: false, fog: false });
      ghost.traverse(function (o) { if (o.isMesh) { o.material = glow; o.castShadow = false; o.renderOrder = 20; } });
      ghost.scale.setScalar(1.3); ghost.visible = false; mesh.add(ghost);
      G.place(grp, p.at[0], p.at[1]); grp.visible = false; G.scene.add(grp);
      if (G.M.rock) { var rk = G.M.rock(40 + i); rk.scale.multiplyScalar(1.7); G.place(rk, p.at[0] + 1.5, p.at[1] - 1.1, -0.05); G.scene.add(rk); }
      return { group: grp, mesh: mesh, beam: beam, ghost: ghost, taken: false };
    });
  };
};
