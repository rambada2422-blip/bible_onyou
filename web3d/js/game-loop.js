/* 화면 크기와 매 프레임 갱신. game.js가 공유 상태 G를 전달하고 초기화 순서를 정한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.loop = function (G) {
  'use strict';
  var last, lastShadow = -Infinity;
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
    if (G.state === 'menu' || G.state === 'route' || G.state === 'den' || G.root.classList.contains('awe-on')) {
      previousFrame = null;
      return;
    }
    // 긴 프레임에서도 한 번에 이동하는 거리는 최대 46cm로 제한한다.
    // 보행과 시점은 실시간에 더 가깝게 움직이고, 기존 이야기 연출 속도는 유지한다.
    var walkDt = G.lowQuality ? Math.min(0.10, raw) : dt;
    G.now += dt;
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
        G.movePlayer(walkDt); G.moveFollowers(walkDt);
        if (horeb) {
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
      if (horeb) G.moveMoses(dt);
      if (G.player.update) G.player.update(dt, G.pspeed);
      G.followers.forEach(function (f) { if (f.update) f.update(dt, f.spd || 0); });
      if (G.state === 'depart') G.updateDepart(dt);
      if (horeb) G.updateTracker();
      G.updateCamera(G.canMove() ? walkDt : dt);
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
