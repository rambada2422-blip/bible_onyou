/* bible_onyou 세 친구 바꿔 세우기 — 대표가 합격시킨 새 모델(2026-12-24, web3d/assets/trio/)을 홍해 밖의 장면에도 세운다.
 *
 * trio-kids.js, cast.js 다음에 읽는다. 장면이 쓰는 약속은 그대로다: BO3D.models.trioKid(id, 선택) -> { id, group, update, act, express }
 * 장면은 모델을 기다리지 않는다. 먼저 코드로 만든 모델이 서고, 새 모델 파일을 다 읽으면 같은 자리에서 바뀐다.
 * 파일을 못 읽거나 도구가 없으면 처음 모델이 그대로 남는다. 놀이, 저장, 인물 ID는 건드리지 않는다.
 */
(function () {
  'use strict';
  const BO3D = window.BO3D, M = BO3D && BO3D.models, T = window.THREE, first = M && M.trioKid;
  if (!first || !BO3D.cast || !T.GLTFLoader || !window.MeshoptDecoder) return;
  const src = document.currentScript && document.currentScript.src, base = src ? new URL('../assets/', src).href : '';
  const light = BO3D.cast.light, view = new T.Vector3();
  light.color.value.setRGB(1, 0.86, 0.66); light.power.value = 0.22; light.world.set(-0.4, 0.5, 1);

  const REST = { choeon: 1.6, hyu: 2.3, onwoo: 3.0 }; // 셋이 한꺼번에 움직이지 않게 저마다 다른 때(초)

  // 화면마다 색을 셈하는 방식이 다르다. 빛 보정을 하지 않는 화면(호렙·요단)에서는 그림을 적힌 색 그대로 읽어야 어두워지지 않는다.
  function dress(kid, renderer) {
    const plain = renderer.outputEncoding !== T.sRGBEncoding, want = plain ? T.LinearEncoding : T.sRGBEncoding;
    kid.group.traverse(o => {
      const m = o.isMesh && o.material; if (!m || !m.map) return;
      if (m.map.encoding !== want) m.map.encoding = want;
      // 빛 보정이 없으면 해를 등진 얼굴이 너무 어둡다. 제 색을 조금 보태 그늘을 밝힌다.
      m.emissiveMap = plain ? m.map : null; m.emissive.setScalar(plain ? 0.25 : 0); m.needsUpdate = true;
    });
  }
  // 다 읽은 모델은 모아 두고 돌려쓴다. 같은 친구가 두 장면에 함께 서면 저마다 하나씩 갖는다.
  const pool = { choeon: [], hyu: [], onwoo: [] };
  function make(id) {
    return BO3D.cast.kid(id, base).then(kid => {
      let seen = null; const item = { kid, host: null };
      kid.group.traverse(o => { if (o.isMesh) o.onBeforeRender = (renderer, scene, camera) => { if (seen !== renderer) { seen = renderer; dress(kid, renderer); } light.dir.value.copy(view.copy(light.world).transformDirection(camera.matrixWorldInverse)); }; });
      pool[id].push(item); return item;
    });
  }
  M.trioKid = function (id, options) {
    if (!pool[id]) id = 'choeon';
    const group = new T.Group(), host = { beat: performance.now() }; group.name = id;
    let now = null, item = null, asked = false, mood = null, still = 0, posing = false, casts = null, takes = null;
    // 걸음을 멈추고 조금 지나면 원화의 자세로 선다 (최온 망원경, 휴 수첩, 온우 성경). 걷기 시작하면 바로 넣는다.
    const pose = on => { if (on === posing || !item) return; posing = on; now.stay(on ? 'pose' : null); now.hold(on); };
    function wear(next) {
      if (item === next) return;
      // 장면이 처음 모델에 정해 둔 그림자 설정을 물려받는다
      if (now && !item) { now.group.traverse(o => { if (o.isMesh && casts === null) { casts = o.castShadow; takes = o.receiveShadow; } }); group.remove(now.group); now.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
      item = next; item.host = host; now = item.kid; posing = false; now.stay(null); now.hold(false); now.express(mood || 'base');
      now.group.traverse(o => { if (o.isMesh) { o.castShadow = casts === null ? true : casts; o.receiveShadow = !!takes; } }); group.add(now.group);
    }
    function ask() {
      // 주인이 2초 넘게 쉬고 있으면(닫힌 장면) 그 모델을 데려온다. 쉬던 장면이 다시 움직이면 새로 하나를 받는다.
      const free = pool[id].find(o => !o.host || o.host === host || performance.now() - o.host.beat > 2000); if (free) return wear(free);
      if (asked) return; asked = true;
      make(id).then(o => { asked = false; if (item && item.host === host) o.host = null; else wear(o); }, e => console.warn('새 모델을 읽지 못해 처음 모델로 이어 간다: ' + id + ' ' + e.message));
    }
    ask(); if (!now) { now = first(id, options); group.add(now.group); }
    return {
      id, group, get parts() { return now.parts; }, get size() { return now.size; }, get model() { return item ? 'glb' : 'code'; },
      update(dt, speed = 0) {
        host.beat = performance.now(); if (item && item.host !== host) { item = null; ask(); if (!item) return; }
        still = speed > 0.1 ? 0 : still + dt; pose(still > REST[id]); now.update(dt, speed);
      },
      act(kind) { return now.act(kind); }, express(name, sec) { mood = sec ? null : name; return now.express(name, sec); }
    };
  };
})();
