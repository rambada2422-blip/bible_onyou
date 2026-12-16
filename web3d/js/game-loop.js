/* 화면 크기와 매 프레임 갱신. game.js가 공유 상태 G를 전달하고 초기화 순서를 정한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.loop = function (G) {
  'use strict';
  var last, lastShadow = -Infinity, pausedView = null;
  var windowStart = null, windowFrames = 0, slowSince = null;
  var intervals = new Float64Array(300), nextInterval = 0, intervalCount = 0;
  var previousFrame = null, drawCalls = 0, perfLabel, lastLabelUpdate = 0;

  function frameStats(recentFrames) {
    var count = intervalCount, sum = 0, max = 0;
    if (Number.isInteger(recentFrames) && recentFrames > 0) count = Math.min(count, recentFrames);
    for (var i = 1; i <= count; i++) {
      var ms = intervals[(nextInterval + intervals.length - i) % intervals.length];
      sum += ms;
      max = Math.max(max, ms);
    }
    return { samples: count, meanMs: count ? sum / count : 0, maxMs: max, drawCalls: drawCalls };
  }

  function resetTimingWindow() {
    previousFrame = null;
    last = performance.now();
    windowStart = null;
    windowFrames = 0;
    slowSince = null;
  }

  function watchQuality(t) {
    if (document.hidden || (G.lowQuality && !G.renderer.shadowMap.enabled)) return;
    if (windowStart === null) { windowStart = t; return; }
    windowFrames++;
    var elapsed = t - windowStart;
    if (elapsed < 250) return;
    // 짧은 묶음마다 실제 평균을 확인한다. 한 번의 긴 멈춤만으로는 품질을 낮추지 않는다.
    var average = elapsed / windowFrames;
    if (average <= (G.lowQuality ? 85 : 40)) slowSince = null;
    else if (slowSince === null) slowSince = windowStart;
    else if (t - slowSince > (average > 100 ? 750 : 2000)) {
      if (!G.lowQuality) G.quality('low');
      else {
        // 저화질에서도 연속으로 12fps를 밑돌면 동적 그림자와 픽셀 수만 낮춘다.
        // 양·동료와 촬영 조건은 그대로 둔다.
        G.renderer.shadowMap.enabled = false;
        G.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1) * 0.68);
      }
      slowSince = null;
    }
    windowStart = t;
    windowFrames = 0;
  }

  function recordFrame(t) {
    drawCalls = G.renderer.info.render.calls;
    if (document.hidden) { previousFrame = null; return; }
    if (previousFrame !== null && t > previousFrame) {
      intervals[nextInterval] = t - previousFrame;
      nextInterval = (nextInterval + 1) % intervals.length;
      intervalCount = Math.min(intervalCount + 1, intervals.length);
    }
    previousFrame = t;
    if (perfLabel && intervalCount && t - lastLabelUpdate >= 500) {
      var stats = frameStats();
      perfLabel.textContent = '평균 ' + stats.meanMs.toFixed(1) + 'ms · 최대 ' + stats.maxMs.toFixed(1) + 'ms · 그리기 ' + drawCalls + '회';
      lastLabelUpdate = t;
    }
  }
  function resize() {
    pausedView = null;
    var w = G.root.clientWidth, h = G.root.clientHeight;
    if (!w || !h) return;
    G.renderer.setSize(w, h, false);
    G.camera.aspect = w / h; G.baseFov = w < h ? 62 : 50; G.camera.fov = G.baseFov; G.viewShift = 0; G.camera.clearViewOffset(); G.camera.updateProjectionMatrix();
  }
  function frame(t) {
    requestAnimationFrame(frame);
    watchQuality(t);
    var raw = Math.max(0, (t - last) / 1000), dt = Math.min(0.05, raw); last = t;
    // 선택 화면과 전면 그림 뒤에서는 보이지 않는 3D를 그리지 않는다.
    if (document.hidden || G.state === 'menu' || G.state === 'route' ||
        G.state === 'den' || G.aweCoversWorld() ||
        (G.foundNote && G.foundNote.isConnected && !G.wantShot)) {
      // 압도 장면이 풍경을 덮어도 떨기나무의 탁탁 소리는 이어진다 (docs/09 5절).
      // 장면 동안에는 거리 계산이 멈춰 있어 setFire는 튀는 소리만 낸다.
      if (!document.hidden && G.aweCoversWorld() && G.FX && G.player)
        G.FX.audio.setFire(G.dist2(G.player.group.position.x, G.player.group.position.z, G.P.bush[0], G.P.bush[1]));
      previousFrame = null;
      pausedView = null;
      return;
    }
    // 도감·수첩·문답 위에서 읽는 동안 느린 기기는 마지막 풍경을 고정한다.
    // 새 화면·회전·촬영은 다시 그린다. 지켜보기 중에는 느린 기기에서
    // 8~10세가 다시 읽을 문장을 표시한 동안에만 배경을 멈춘다.
    if (G.firstRender) { G.firstRender(); G.firstRender=null; }
    if (G.readingSentence && !G.readingSentence.isConnected) G.readingSentence = null;
    var reading = G.state === 'event' ? G.readingSentence :
      (!G.overlay.hidden || G.state === 'detector' || G.state === 'caption');
    if (reading && G.lowQuality && !G.mosesWalking && !G.wantShot) {
      var id = G.cur + ':' + G.state + ':' + G.canvas.width + 'x' + G.canvas.height;
      if (pausedView === id) { previousFrame = null; return; }
      pausedView = id;
    } else pausedView = null;
    // 느린 기기에서도 걷기·카메라는 실시간을 따라간다. 긴 이동은
    // 한 번에 최대 46cm씩 나눠 경계와 수집 조건을 중간에도 확인한다.
    var walkDt = G.lowQuality ? Math.min(0.20, raw) : dt;
    // 화면 안에서 관찰한 시간은 실제 프레임 간격까지만 센다.
    // 사건, 말풍선, 카메라의 최소 관찰 시간은 그대로이며 숨겨진 탭의 시간은 세지 않는다.
    G.now += walkDt;
    if (G.repairTick) G.repairTick(raw);
    var horeb = G.cur === 'horeb' || !G.JL;
    if (horeb) {
      if (G.bush.update) G.bush.update(G.now);
      if (G.machine.update) G.machine.update(G.now);
      if (G.updateSheep) G.updateSheep(dt);
      G.scraps.forEach(function (s) { if (s.group.visible && s.update) s.update(G.now); });
    } else G.JL.update(dt, G.now);
    if (G.player) {
      if (G.canMove()) {
        // 무리의 촬영 거리 밖에서 실제로 걷는 동안에만 지연된 최대 한 걸음을 더 반영한다.
        // 사건·관찰 시간, 시점 회전과 촬영 구간은 원래 간격으로 둔다.
        var stride = walkDt;
        if (horeb && G.lowQuality && raw > 0.2 && G.state === 'explore' && !('sheep' in G.dex) &&
            !G.keys.q && !G.keys.e && G.dist2(G.camera.position.x,G.camera.position.z,G.P.flock[0],G.P.flock[1])>19 &&
            (G.stick.x || G.stick.y || G.keys.w || G.keys.a || G.keys.s || G.keys.d ||
             G.keys.arrowup || G.keys.arrowleft || G.keys.arrowdown || G.keys.arrowright)) stride = Math.min(0.30, raw);
        var count = Math.ceil(stride * 10) || 1;
        for (var i = 0; i < count && G.canMove(); i++) {
          G.movePlayer(stride/count); G.moveFollowers(stride/count);
          if (!horeb) continue;
          G.partObjs.forEach(function (po, pi) {
            if (po.taken) return;
            po.mesh.rotation.y = G.now * 1.6; po.mesh.position.y = 0.95 + Math.sin(G.now * 2.2 + pi) * 0.1;
            if (G.dist2(G.player.group.position.x, G.player.group.position.z, G.PARTS[pi].at[0], G.PARTS[pi].at[1]) < 1.7) G.takePart(pi);
          });
          if (G.state === 'explore') {
            var s = G.scraps[G.step], pp = G.player.group.position;
            if (s && !s.taken && G.dist2(pp.x, pp.z, s.group.position.x, s.group.position.z) < 1.7) G.collect(G.step);
          }
        }
      } else { G.pspeed = 0; G.followers.forEach(function (f) { f.spd = 0; }); }
      if (horeb) G.moveMoses(walkDt);
      if (G.player.update) G.player.update(walkDt, G.pspeed);
      G.followers.forEach(function (f) { if (f.update) f.update(walkDt, f.spd || 0); });
      if (G.state === 'depart') G.updateDepart(dt);
      if (horeb) G.updateTracker();
      G.updateCamera(walkDt);
      var pp2 = G.player.group.position, sun = horeb ? G.env.sun : G.JL.sun;
      if (horeb) sun.position.set(pp2.x - 38, pp2.y + 46, pp2.z + 30); else sun.position.set(pp2.x + 30, pp2.y + 50, pp2.z + 34);
      sun.target.position.copy(pp2);
    } else {
      /* 처음 화면 뒤로 보이는 풍경 */
      var a = G.now * 0.05;
      G.camera.position.set(G.P.start[0] + Math.sin(a) * 9, G.H(G.P.start[0], G.P.start[1]) + 5.5, G.P.start[1] + 10);
      G.camera.lookAt(G.P.bush[0], 6, G.P.bush[1] - 30);
    }
    if (horeb && G.bushFx) G.bushFx.update(G.now, G.camera, G.renderer.domElement.height);
    if (G.FX && G.player) G.FX.audio.setFire(horeb ? G.dist2(G.player.group.position.x, G.player.group.position.z, G.P.bush[0], G.P.bush[1]) : 999);
    if(horeb && G.drawContacts) G.drawContacts();
    var rs = horeb ? G.scene : G.JL.scene;
    // 빛과 그림자를 위한 중간 그리기까지 한 화면으로 센다.
    if (G.lowQuality && G.renderer.shadowMap.enabled && t - lastShadow >= 160) {
      G.renderer.shadowMap.needsUpdate = true;
      lastShadow = t;
    }
    G.renderer.info.reset();
    if (G.post) G.post.render(rs, G.camera); else G.renderer.render(rs, G.camera);
    recordFrame(t);
    G.updatePhotoFocus();
    if (G.wantShot) { G.wantShot = false; if (horeb) G.takeShot(); else G.takeClue(); }
  }

  G.resize = resize;
  G.frame = frame;
  G.frameStats = frameStats;
  return function initLoop() {
    G.renderer.info.autoReset = false;
    if (new URLSearchParams(location.search).get('perf') === '1') {
      perfLabel = G.el('div', { class: 'perf3', 'aria-hidden': 'true' });
      G.ui.appendChild(perfLabel);
    }
    document.addEventListener('visibilitychange', resetTimingWindow);
    window.addEventListener('resize', resize);

    last = performance.now();
  };
};
