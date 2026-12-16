/* 요단 강 단서 수집과 추리 진행. game.js가 공유 상태 G를 전달하고 초기화 순서를 정한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.jordan = function (G) {
  'use strict';
  var dedReady, help = null, lastT = 0, pairDone = false;
  /* 손질-03: 8~10세 견주기. 2D 여호수아 길과 같은 자료(content.js ALT-02 spot.t1.pair)를 그대로 읽는다.
   * 3D 저장 꼴은 늘리지 않는다. 견주기는 추리의 마지막 단계라, 저장된 단계가 'return'이면 이미 맞힌 것이다. */
  function pairQ() { return G.S.tier === 't1' && G.ALT.spot.t1.pair || null; }

  function clueN() { return Object.keys(G.clue).length; }
  function enterJordan(record) {
    if (!G.JL) { G.JL = BO3D.jordan.build(); G.loadJordanGlb(); G.JL.addUpdate(updateSignal); }
    help = null; G.track.hidden = true; focusAt=-9;focusPoint=null;
    G.cur = 'jordan'; G.overlay.hidden = true; G.clue = record ? record.clues : {}; pairDone = !!(record && record.stage === 'return' && pairQ()); dedReady = clueN() >= G.JD.need[G.S.tier];
    G.riverPins = record?.riverPins || [];
    G.spawnKids(); G.hudMode();
    G.camYaw = Math.PI; G.snapCamera();
    G.clueCount.textContent = '단서 ' + clueN() + ' / ' + G.JD.clues.length; G.dexLabel.textContent = '추리 수첩 ' + clueN() + ' / ' + G.JD.clues.length;
    G.setObjective(dedReady ? G.JD.objectiveReady : G.JD.objective); G.hud.hidden = false; G.snd.hidden = false;
    G.state = 'caption';
    function explore() {
      G.hidePanel(); G.state = 'explore'; G.camBtn.hidden = false; G.dexBtn.hidden = false; G.dedBtn.hidden = !dedReady; G.hint.hidden = false;
      setTimeout(function () { G.hint.hidden = true; }, 9000);
    }
    if (record) {
      explore();
      if (record.stage === 'deduce') startDeduce(record.question);
      else if (record.stage === 'return') { prepareDeduction(); conclude(); }
      return;
    }
    G.checkpoint('jordan');
    var sy = G.JD.story.say, who = G.C.chars[sy.who];
    G.showPanel([G.el('div', { class: 'q-kicker', text: '탐험대 이야기' }), G.el('p', { class: 'narr', text: G.tx(G.JD.story.text) }),
      G.el('div', { class: 'say' }, G.avatar(sy.who), G.el('div', { class: 'bubble' }, G.el('b', { text: who.name, style: 'color:' + who.color }), sy.text))],
      G.btn('둘러보자', explore));
  }
  function shutterFx() {
    G.flash.hidden = false; G.flash.classList.remove('go'); void G.flash.offsetWidth; G.flash.classList.add('go');
    setTimeout(function () { G.flash.hidden = true; }, 420);
    if (G.FX) G.FX.audio.shutter();
  }
  function thumbAt(n, crop) {
    var c = cropAt(n, crop), cv = document.createElement('canvas'); cv.width = cv.height = 220;
    try { cv.getContext('2d').drawImage(G.canvas, c.x, c.y, c.size, c.size, 0, 0, 220, 220); return cv.toDataURL('image/jpeg', 0.82); } catch (e) { return ''; }
  }
  function cropAt(n, crop) {
    var cw = G.canvas.width, ch = G.canvas.height, size = Math.min(cw, ch) * (crop || 0.5);
    return { size: size, x: Math.max(0, Math.min(cw - size, (n.x * 0.5 + 0.5) * cw - size / 2)), y: Math.max(0, Math.min(ch - size, (1 - (n.y * 0.5 + 0.5)) * ch - size / 2)) };
  }
  /* 사진에 담긴 대상의 수와 크기를 잰다. 저장될 사진 칸 안에서, 앞의 사람이나 땅에 가리지 않은 것만 센다 (8~10세 검증 고칠 곳 10). */
  var ray = null;
  function subjectsSeen(t, n) {
    if (!t.subjects) return { count: 1, size: 1 };
    var cw = G.canvas.width, ch = G.canvas.height, c = cropAt(n, t.crop), V = G.T.Vector3, list = t.subjects();
    var seen = 0, biggest = 0, blocked = false, box = new G.T.Box3(), mid = new V();
    ray = ray || new G.T.Raycaster();
    list.forEach(function (obj) {
      if (seen >= t.need) return;
      box.setFromObject(obj); box.getCenter(mid);
      var p = mid.clone().project(G.camera);
      if (p.z <= -1 || p.z >= 1) return;
      var px = (p.x * 0.5 + 0.5) * cw, py = (1 - (p.y * 0.5 + 0.5)) * ch;
      if (px < c.x || px > c.x + c.size || py < c.y || py > c.y + c.size) return;
      var lo = new V(mid.x, box.min.y, mid.z).project(G.camera), hi = new V(mid.x, box.max.y, mid.z).project(G.camera);
      var tall = Math.abs(hi.y - lo.y) * ch / 2 / c.size;
      biggest = Math.max(biggest, tall);
      if (tall < t.size) return;
      ray.setFromCamera(p, G.camera);
      ray.far = Math.max(0, mid.distanceTo(G.camera.position) - 0.2);
      var hit = ray.intersectObjects(G.JL.scene.children, true).find(function (h) { return h.object.visible && h.object.type !== 'Sprite'; });
      if (hit) {
        var o = hit.object; while (o && list.indexOf(o) < 0) o = o.parent;
        if (!o) { blocked=true;return; }
      }
      seen++;
    });
    return { count: seen, size: biggest, blocked: blocked };
  }
  function clueShots(onlyNew) {
    var found = [];
    G.JD.clues.forEach(function (c) {
      if (onlyNew && c.id in G.clue) return;
      var t = G.JL.targets[c.id], wp = t.pos(), cs = wp.clone().applyMatrix4(G.camera.matrixWorldInverse);
      if (cs.z > -0.5 || wp.distanceTo(G.camera.position) > t.range) return;
      var n = wp.clone().project(G.camera);
      if (Math.abs(n.x) > 0.82 || Math.abs(n.y) > 0.86) return;
      var s = subjectsSeen(t, n);
      found.push({ c: c, t: t, n: n, seen: s, ok: s.count >= (t.need || 1) });
    });
    return found;
  }
  /* 아직 못 찾은 단서가 사진에 담길 만큼 보이면 호렙 양 떼처럼 틀 모서리를 띄운다. 판정이 무거워 0.25초마다 잰다. */
  var focusAt = -9, focusPoint = null;
  G.jordanFocus = function () {
    if (G.now - focusAt < 0.25) return focusPoint;
    focusAt = G.now;
    var best = null;
    clueShots(true).forEach(function (f) { if (f.ok && (!best || Math.abs(f.n.x) + Math.abs(f.n.y) < Math.abs(best.n.x) + Math.abs(best.n.y))) best = f; });
    focusPoint = best ? best.n : null;
    return focusPoint;
  };
  G.jordanShots = function () {
    return clueShots().map(function (f) { return { id: f.c.id, ok: f.ok, count: f.seen.count, size: Math.round(f.seen.size * 1000) / 1000 }; });
  };
  // 도움을 요청한 뒤에는 다른 단서가 함께 찍혀도 그 요청을 우선한다.
  // 신호가 뜨기 전에는 시선만 안내한다. 기존 대기 시간이 지난 뒤에만 걷는 지점을 알려 준다.
  function offerBearing() {
    var id = help && !(help.id in G.clue) ? help.id : null;
    var next = id || G.JD.clues.find(function (c) { return !(c.id in G.clue); })?.id;
    if (!next) return;
    var target = G.JL.targets[next], point = target.pos();
    if (id && help.on && !help.near) {
      G.offerView(target.spot[0],target.spot[1],'신호 쪽');
    } else G.offerView(point.x,point.z,id ? '단서 쪽' : '다른 곳');
  }
  function takeClue() {
    var near = clueShots(), found = near.filter(function (f) { return f.ok; });
    shutterFx();
    if (!found.length) {
      if (help) offerBearing();
      var blocked=near.some(function (f) {return f.seen.blocked;});
      var small=near.some(function (f) {return f.seen.size > 0 && f.seen.size < f.t.size;});
      G.toast(blocked ? '앞에 가린 것이 있어요. 옆으로 움직여서 다시 찍어 봐요.'
        : small ? '사진에 작게 담겼어요. 강가에서 조금 더 다가가 보세요.'
        : near.length ? '일부만 보여요. 조금 물러서서 여럿을 함께 담아 보세요.'
        : '사진에 단서가 담기지 않았어요. 눈에 띄는 것을 화면 가운데에 놓고 찍어 보세요.');
      return;
    }
    var fresh = found.filter(function (f) { return !(f.c.id in G.clue); });
    var missing = found.filter(function (f) { return !G.clue[f.c.id]; });
    missing.forEach(function (f) { G.clue[f.c.id] = thumbAt(f.n, f.t.crop); });
    G.clueCount.textContent = '단서 ' + clueN() + ' / ' + G.JD.clues.length; G.dexLabel.textContent = '추리 수첩 ' + clueN() + ' / ' + G.JD.clues.length;
    if (missing.length) {
      G.clearOfferedView();
      focusAt = -9;
      G.checkpoint('jordan');
    }
    if (fresh.length) {
      if (G.FX) G.FX.audio.chime();
      G.clueCount.classList.remove('pulse'); void G.clueCount.offsetWidth; G.clueCount.classList.add('pulse');
      var firstMap = clueN() === fresh.length && fresh.some(function (f) { return G.mapPhoto(G.clue[f.c.id]); });
      G.toast('단서를 찾았어요: ' + fresh.map(function (f) { return f.c.name; }).join(', ') +
        (firstMap ? ' · 추리 수첩에서 사진을 지도에 붙여 보세요.' : ''));
      if (help && !(help.id in G.clue)) offerBearing();
    } else {
      offerBearing();
      G.toast('이미 찾은 단서예요: ' + found[0].c.name);
    }
    if (!dedReady && clueN() >= G.JD.need[G.S.tier]) { dedReady = true; G.dedBtn.hidden = false; G.setObjective(G.JD.objectiveReady); }
  }
  /* ── 못 찾은 단서의 도움 (8~10세 검증 고칠 곳 3) ──
   * 수첩의 빈 칸을 누르면 찾을 방향만 알려 준다. 무엇인지 이름은 먼저 알려 주지 않는다.
   * 도움을 본 뒤 나이별 시간(G.JD.signal.after) 안에 못 찾으면 샤론의 신호 화살표가 찍을 수 있는 자리까지 안내한다.
   * 셔터는 아이가 누른다. 도움을 보거나 신호를 따라가기만 해서는 단서가 생기지 않는다. */
  function hintMap(id) {
    var P = G.JL.P, t = G.JL.targets[id], tp = t.pos(), me = G.player.group.position, s = t.spot;
    var W = 300, H = 170, x0 = -70, x1 = 60, z0 = -40, z1 = 40;
    function X(x) { return ((Math.max(x0, Math.min(x1, x)) - x0) / (x1 - x0) * W).toFixed(1); }
    function Y(z) { return ((Math.max(z0, Math.min(z1, z)) - z0) / (z1 - z0) * H).toFixed(1); }
    var fx = Number(X(tp.x)), fy = Number(Y(tp.z)), k = 13, g = 6;
    var corner = 'M' + (fx - k) + ' ' + (fy - k + g) + 'v' + (-g) + 'h' + g + 'M' + (fx + k) + ' ' + (fy + k - g) + 'v' + g + 'h' + (-g);
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="찾을 곳을 알려 주는 그림">' +
      '<defs><marker id="jh-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1E2A44"/></marker></defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + Y(-20) + '" fill="#D9C9A0"/>' +
      '<rect x="0" y="' + Y(-20) + '" width="' + W + '" height="' + (Y(8.6) - Y(-20)) + '" fill="#B79C74"/>' +
      '<rect x="0" y="' + Y(8.6) + '" width="' + W + '" height="' + (H - Y(8.6)) + '" fill="#A9B66A"/>' +
      '<rect x="' + X(P.minX) + '" y="' + Y(P.bankZ) + '" width="' + (X(P.maxX) - X(P.minX)) + '" height="' + (Y(P.maxZ) - Y(P.bankZ)) + '" fill="none" stroke="#FBF7EE" stroke-width="2" stroke-dasharray="5 4"/>' +
      '<polyline points="' + P.path.map(function (q) { return X(q[0]) + ',' + Y(q[1]); }).join(' ') + '" fill="none" stroke="#6B5640" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 9"/>' +
      '<line x1="' + X(me.x) + '" y1="' + Y(me.z) + '" x2="' + X(s[0]) + '" y2="' + Y(s[1]) + '" stroke="#1E2A44" stroke-width="3" marker-end="url(#jh-arrow)"/>' +
      '<path d="' + corner + '" fill="none" stroke="#FBF7EE" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="' + corner + '" fill="none" stroke="#C2452D" stroke-width="2.4" stroke-linecap="round"/>' +
      /* 깃발 그림(GPT 그림 요청)이 들어갈 자리. 수첩 위 안내 기호로만 쓰고 시대 현장의 물건처럼 그리지 않는다. 지금은 비워 둔다. */
      '<g class="flag-slot" data-slot="flag" transform="translate(' + fx + ' ' + (fy - k - 4) + ')"></g>' +
      '<circle cx="' + X(me.x) + '" cy="' + Y(me.z) + '" r="6" fill="#FBF7EE" stroke="#1E2A44" stroke-width="2.5"/>' +
      '<text x="' + X(me.x) + '" y="' + (Number(Y(me.z)) + 20) + '" text-anchor="middle" font-size="13" fill="#1E2A44">우리</text>' +
      '</svg>';
  }
  function openHint(c, fromDeduce) {
    if (!help || help.id !== c.id) help = { id: c.id, wait: 0, on: false };
    function go() {
      if (fromDeduce) { backToExplore(); return; }
      G.overlay.hidden = true;
    }
    G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '추리 수첩 · 찾을 곳 도움' }),
      G.el('p', { class: 'q-prompt', text: G.tx(c.hint) }),
      G.el('div', { class: 'cluehint-map', html: hintMap(c.id) }),
      G.el('p', { class: 'narr', text: G.S.tier === 't3' ? '그곳에 가서 사진기 버튼으로 직접 찍자.' : '그곳에 가서 사진기 버튼으로 직접 찍어요.' })],
      G.btn('찾으러 가기', go));
  }
  function updateSignal() {
    var now = performance.now(), dt = Math.min(0.5, Math.max(0, (now - lastT) / 1000)); lastT = now;
    if (!help) return;
    if (help.id in G.clue) { help = null; G.track.hidden = true; return; }
    if (G.cur !== 'jordan' || G.state !== 'explore' || !G.overlay.hidden || !G.player) {
      help.turnAtRest = false;
      G.track.hidden = true;
      return;
    }
    help.wait += dt;
    if (!help.on) {
      if (help.wait < G.JD.signal.after[G.S.tier]) return;
      help.on = true; G.toast(G.JD.signal.on);
    }
    var t = G.JL.targets[help.id], p = G.player.group.position, s = t.spot, d = G.dist2(p.x, p.z, s[0], s[1]);
    // 2m 안까지 직접 왔을 때만 시선 안내로 전환한다. 느린 화면에서 손을 떼기까지
    // 두어 걸음 더 움직여도 뒤로 돌라는 신호로 즉시 바뀌지 않게 여유를 둔다.
    var reached = d < 2 || (help.near === true && d < 4.5);
    var at = reached ? t.pos() : { x: s[0], z: s[1] };
    var rel = Math.atan2(at.x - p.x, at.z - p.z) - G.camYaw;
    G.track.hidden = false;
    G.trackArrow.style.transform = 'rotate(' + (-rel) + 'rad)';
    var aim = Math.abs(Math.atan2(Math.sin(rel),Math.cos(rel))) < 0.12;
    // 신호는 이동 계산보다 먼저 갱신되므로 지난 프레임의 속도 대신 현재 입력을 본다.
    // 멈추면 촬영 자리 도착을 알리고, 아직 방향이 다르면 '단서 쪽' 단추를 다시 제시한다.
    var k = G.keys;
    var walking = Math.hypot(G.stick.x, G.stick.y) >= 0.12 || k.w || k.a || k.s || k.d ||
      k.arrowup || k.arrowleft || k.arrowdown || k.arrowright;
    var turnAtRest = reached && !aim && !walking;
    if (help.near !== reached || (turnAtRest && !help.turnAtRest)) {
      help.near = reached;
      offerBearing();
    }
    help.turnAtRest = turnAtRest;
    var label = reached ? (!aim && walking ? '걸음을 멈추고 시선 돌리기' : G.JD.signal.here) :
      G.JD.signal.label + Math.round(d) + 'm · 걷기';
    if (G.trackText.textContent !== label) G.trackText.textContent = label;
  }
  function clueCell(c) {
    var has = c.id in G.clue;
    if (!has) {
      return G.el('button', { class: 'dexcell none ask', type: 'button', on: { click: function () { openHint(c, false); } } },
        G.el('div', { class: 'ph', text: '?' }), G.el('b', { text: '아직 못 찾은 단서' }),
        G.el('span', { text: '눌러서 어디를 찾을지 보기' }));
    }
    return G.el('div', { class: 'dexcell' + (has ? '' : ' none') },
      has && G.clue[c.id] ? G.albumPhoto(G.clue[c.id],c.name) : G.el('div', { class: 'ph', text: has ? '' : '?' }),
      G.el('b', { text: has ? c.name : '아직 못 찾은 단서' }),
      G.el('span', { text: has ? G.tx(c.text) : '눈에 띄는 것을 사진으로 찍어 보세요.' }),
      has ? G.refChip(c.ref) : null,
      has && c.aside ? G.el('span', { class: 'aside', text: c.aside }) : null);
  }
  // 실제 촬영한 사진을 꺼내 본 장소별로 정리한다. 이 지도의 다섯 자리는
  // 탐험대가 본 방향을 재구성한 것으로, 원래 단서 판정과 추리는 그대로 둔다.
  function riverMap() {
    var shots = G.JD.clues.filter(function (c) { return G.mapPhoto(G.clue[c.id]); });
    if (!shots.length) return null;
    var places = [
      ['jericho','먼 건너편',59,15],
      ['people','건너는 길',18,48],
      ['ark','강 한가운데',51,49],
      ['bed','오른쪽 강바닥',83,49],
      ['leader','둑의 왼쪽',25,82]
    ];
    var summary = G.el('summary');
    var current = G.el('div',{class:'map-current3'});
    var note = G.el('p',{role:'status',class:'map-feedback3'});
    var area = G.el('div',{class:'map-pins3',role:'group','aria-label':'사진에 담긴 자리'},
      G.el('div',{class:'map-ink3','aria-hidden':'true',html:
        '<svg viewBox="0 0 300 190" preserveAspectRatio="none">' +
        '<path fill="#a6b87b" d="M0 0H300V190H0Z"/>' +
        '<path fill="#dfc48c" d="M0 0H300V42Q224 50 173 45T0 51Z"/>' +
        '<path fill="#987550" d="M0 51Q120 39 175 45T300 42V137Q208 143 126 136T0 139Z"/>' +
        '<path fill="#c6a179" d="M0 63Q108 50 180 57T300 55V128Q214 135 132 127T0 129Z"/>' +
        '<path fill="none" stroke="#dbc391" stroke-width="23" d="M35 190Q74 131 58 95T83 0"/>' +
        '<path fill="none" stroke="#7c5135" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 8" d="M35 190Q74 131 58 95T83 0"/>' +
        '<path fill="#3e5844" d="M234 171l9 -18 9 18z M250 169l11 -25 11 25z"/>' +
        '<circle cx="170" cy="153" r="7" fill="#276b75" stroke="#fbe2a9" stroke-width="3"/>' +
        '<text x="170" y="180" fill="#23324a" text-anchor="middle" font-size="12" font-weight="bold">우리</text></svg>'}));
    var page = G.el('details',{class:'river-map3'},summary,
      G.el('p',{class:'map-tip3',text:'탐험대가 그린 지도예요. 사진에 보이는 자리를 누르세요.'}),
      current,area,note);
    var target;
    function paint(message) {
      target = shots.find(function (c) { return !G.riverPins.includes(c.id); });
      var count = shots.filter(function (c) { return G.riverPins.includes(c.id); }).length;
      summary.textContent = '탐험대 사진 지도 · ' + count + '/' + shots.length;
      current.replaceChildren();
      if (target) {
        current.append(G.albumPhoto(G.clue[target.id],target.name),
          G.el('b',{text:target.name}));
      } else current.append(G.el('b',{text:'찍은 사진을 모두 붙였어요. 지도에서 사진을 눌러 크게 보세요.'}));
      note.textContent = message || '';
      area.querySelectorAll('.map-pin3').forEach(function (button) { button.remove(); });
      places.forEach(function (place) {
        var id = place[0], label = place[1];
        var marked = shots.find(function (c) { return c.id === id && G.riverPins.includes(id); });
        var pin = marked ? G.albumPhoto(G.clue[id],marked.name)
          : G.el('button',{type:'button',text:label,disabled:!target,on:{click:function () {
            if (!target) return;
            if (id !== target.id) {
              note.textContent = '이 자리에서는 다르게 보여요. ' + G.tx(target.hint);
              note.scrollIntoView({block:'nearest'});
              return;
            }
            G.riverPins.push(id);
            G.checkpoint();
            if (G.FX) G.FX.audio.chime();
            paint(label + '에 사진을 붙였어요.');
            (current.querySelector('button') || summary).focus({preventScroll:true});
            note.scrollIntoView({block:'nearest'});
          }}});
        pin.classList.add('map-pin3');
        pin.style.left = place[2]+'%';
        pin.style.top = place[3]+'%';
        if (marked) pin.setAttribute('aria-label',label+' · '+marked.name+' 사진 크게 보기');
        area.append(pin);
      });
    }
    paint();
    return page;
  }
  function openClues() {
    G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '추리 수첩 ' + clueN() + ' / ' + G.JD.clues.length }),
      G.el('p', { class: 'q-prompt', text: '찍은 사진이 단서예요. 장절을 성경책에서 찾아보면 더 알 수 있어요.' }),
      pairRecord(), BO3D.jordanStory?.button(G), riverMap(), G.el('div', { class: 'dexgrid' }, G.JD.clues.map(clueCell))],
      G.btn('닫기', function () { G.overlay.hidden = true; }));
  }
  /* 견주기를 맞히면 2D 일지처럼 같은 기록(pair.record)을 추리 수첩에 남긴다. */
  function pairRecord() {
    var q = pairQ();
    if (!q || !pairDone || !q.record) return null;
    return G.el('div', { class: 'note good pair-record' }, G.el('b', { text: q.record.text }), G.refChip(q.record.ref));
  }
  /* 2D 견주기(web/js/app-questions.js pairBlock)와 같은 모양과 글. 두 쪽 모두 장절이 붙어 있고, 성경에서 확인한 쪽을 고른다. */
  function pairBlock(q, onOk) {
    var retry = G.bookName(q.ref) + '을 읽고 다시 골라 보세요.';
    var noteBox = G.el('div', { class: 'note-slot' }, G.heldNote(G.lookNote(q.ref, retry)));
    var btns = q.options.map(function (o) {
      var b = G.el('button', { class: 'opt pair-side', on: { click: function () {
        if (o.ok) {
          btns.forEach(function (x) { x.disabled = true; if (x !== b) x.classList.add('rest'); });
          b.classList.add('ok');
          pairDone = true;
          noteBox.replaceChildren(G.el('div', { class: 'note good fadein' }, G.el('b', { text: q.done }),
            G.el('div', { class: 'pair-refs' }, q.options.map(function (x) { return G.refChip(x.ref); }))));
          onOk();
          noteBox.scrollIntoView({ block: 'nearest' });
        } else {
          b.classList.add('rest'); b.disabled = true;
          noteBox.replaceChildren(G.lookNote(q.ref, retry)); // 오답에서는 스크롤하지 않는다 (고칠 곳 18)
        }
      } } }, o.seen ? G.el('small', { class: 'pair-seen', text: o.seen }) : null, G.el('span', { text: o.label }), G.refChip(o.ref));
      return b;
    });
    return [G.el('p', { class: 'q-prompt', text: q.prompt }), G.el('div', { class: 'opts pair' }, btns), noteBox];
  }
  function lookAgain() {
    return G.el('div', { class: 'note look fadein' }, G.el('b', { text: '다시 살펴볼까요?' }), G.el('span', { text: '방금 본 장면에 있었던 것만 골라 보세요.' }));
  }
  function multiBlock(q, onOk) {
    var noteBox = G.el('div', {}, G.heldNote(lookAgain()));
    var btns = q.options.map(function (o) {
      var b = G.el('button', { class: 'opt', 'aria-pressed': 'false', on: { click: function () { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); } } },
        G.el('span', { class: 'mark' }, G.icon('check')), G.el('span', { text: o.label }));
      return b;
    });
    var check = G.el('button', { class: 'btn plain', on: { click: function () {
      var ok = q.options.every(function (o, k) { return (btns[k].getAttribute('aria-pressed') === 'true') === !!o.ok; });
      if (ok) {
        btns.forEach(function (b, k) { b.disabled = true; b.classList.add(q.options[k].ok ? 'ok' : 'rest'); }); check.disabled = true;
        noteBox.replaceChildren(G.el('div', { class: 'note good fadein' }, G.el('b', { text: '다른 점을 모두 찾았어요.' }),
          G.el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, q.options.filter(function (o) { return o.ref; }).map(function (o) { return G.refChip(o.ref); }))));
        onOk();
        noteBox.scrollIntoView({ block: 'nearest' });
      } else noteBox.replaceChildren(lookAgain()); // 오답에서는 스크롤하지 않는다 (고칠 곳 18)
    } } }, '확인');
    return [G.el('p', { class: 'q-prompt', text: q.prompt }), G.el('div', { class: 'opts' }, btns), check, noteBox];
  }
  function backToExplore() { G.checkpoint('jordan'); G.overlay.hidden = true; G.state = 'explore'; G.camBtn.hidden = false; G.dexBtn.hidden = false; G.dedBtn.hidden = !dedReady; }
  function notFromPhoto(ev, id) {
    var lk = ev && ev.looks && ev.looks[id];
    return G.el('div', { class: 'note look fadein' }, G.el('b', { text: lk && lk.title ? lk.title : '그 사진만으로는 알 수 없어요.' }),
      G.el('span', { text: lk ? G.tx(lk.text) : ev && ev.look ? G.tx(ev.look) : '다른 단서를 골라 보세요.' }), lk && lk.ref ? G.refChip(lk.ref) : null);
  }
  function evidenceBlock(ev, onOk) {
    /* 오답 안내는 물음 바로 아래, 사진 위에 자리를 잡아 둔다. 사진이 다섯 장이면 아래 안내는 화면 밖이라 아이가 못 본다 (동시10-02). */
    var lookBox = G.el('div', { class: 'evi-look' }, G.heldNote(notFromPhoto(ev))), noteBox = G.el('div', {}), have = G.JD.clues.filter(function (c) { return c.id in G.clue; });
    if (!have.some(function (c) { return ev.ok.indexOf(c.id) >= 0; })) {
      var want = G.JD.clues.find(function (c) { return ev.ok.indexOf(c.id) >= 0; });
      return [G.el('p', { class: 'q-prompt', text: G.tx(ev.q) }),
        G.el('div', { class: 'note look' }, G.el('b', { text: '이 물음에 맞는 단서를 아직 못 찾았어요.' }), G.el('span', { text: '어디를 찾을지 보고, 사진을 찍은 뒤 다시 추리해 보세요.' })),
        G.el('button', { class: 'btn plain', on: { click: function () { openHint(want, true); } } }, '어디를 찾을지 보기'),
        G.el('button', { class: 'btn plain', on: { click: backToExplore } }, '더 찾아보기')];
    }
    var btns = have.map(function (c) {
      var b = G.el('button', { class: 'evi', on: { click: function () {
        if (ev.ok.indexOf(c.id) >= 0) {
          lookBox.remove();
          btns.forEach(function (x) { x.disabled = true; if (x !== b) x.classList.add('rest'); }); b.classList.add('ok');
          if (ev.find) noteBox.replaceChildren(G.el('div', { style: 'display:flex;flex-direction:column;gap:12px' }, G.findBlock(ev.find, onOk)));
          else {
            var nt = (ev.notes && ev.notes[c.id]) || ev.note, rf = nt.ref;
            if (rf && typeof rf === 'object') rf = rf[G.S.tier];
            noteBox.replaceChildren(G.goodNote(rf || null, G.tx(nt.text))); onOk();
          }
        } else {
          b.classList.add('rest'); b.disabled = true;
          lookBox.replaceChildren(notFromPhoto(ev, c.id));
          return; // 오답에서는 스크롤하지 않는다 (고칠 곳 18)
        }
        noteBox.scrollIntoView({ block: 'nearest' });
      } } }, G.clue[c.id] ? G.el('img', { src: G.clue[c.id], alt: '' }) : G.el('div', { class: 'ph' }), G.el('span', { text: c.name }));
      return b;
    });
    return [G.el('p', { class: 'q-prompt', text: G.tx(ev.q) }), lookBox, G.el('div', { class: 'evigrid' }, btns), noteBox];
  }
  function prepareDeduction() {
    G.state = 'deduce';
    G.dedBtn.hidden = true; G.camBtn.hidden = true; G.dexBtn.hidden = true; G.hint.hidden = true;
  }
  function startDeduce(savedIndex) {
    prepareDeduction();
    var evs = G.JD.evidence.filter(function (e) { return e.tiers.indexOf(G.S.tier) >= 0; }), steps = [];
    evs.forEach(function (e) { steps.push({ k: '증거 고르기', make: function (ok) { return evidenceBlock(e, ok); } }); });
    steps.push({ k: '성경에서 확인', make: function (ok) { return G.findBlock(G.JD.river, ok); } });
    if (G.S.tier === 't2') steps.push({ k: '마지막 추리', make: function (ok) { return multiBlock(G.ALT.spot.t2, ok); } });
    if (G.S.tier === 't3') steps.push({ k: '마지막 추리', make: function (ok) { return G.findrefBlock(G.ALT.spot.t3, ok, 'ded'); } });
    if (pairQ()) steps.push({ k: '마지막 추리', make: function (ok) { return pairBlock(pairQ(), ok); } });
    var i = Number.isInteger(savedIndex) && savedIndex >= 0 && savedIndex < steps.length ? savedIndex : 0;
    (function show() {
      G.checkpoint('deduce', i);
      var st = steps[i], last = i === steps.length - 1;
      var nb = G.btn(last ? '추리 결과 보기' : '다음', function () { if (last) conclude(); else { i++; show(); } }); nb.disabled = true;
      G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '추리 ' + (i + 1) + ' / ' + steps.length + ' · ' + st.k }), st.make(function () {
        nb.disabled = false;
        G.checkpoint(last ? 'return' : 'deduce', i + 1);
      })], nb);
    })();
  }
  function conclude() {
    G.checkpoint('return');
    var cc = G.JD.conclusion, who = G.C.chars[cc.say.who];
    G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '추리 결과' }),
      G.el('p', { class: 'q-prompt', text: G.JD.place }),
      G.el('p', { class: 'narr', text: G.tx(cc.text) }),
      G.el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, cc.refs.map(function (r) { return G.refChip(r); })),
      G.el('div', { class: 'found-list' }, cc.found.map(function (f) { return G.el('div', { class: 'it' }, G.el('span', {}, f.text + ' '), G.refChip(f.ref)); })),
      pairRecord(),
      G.el('div', { class: 'say' }, G.avatar(cc.say.who), G.el('div', { class: 'bubble' }, G.el('b', { text: who.name, style: 'color:' + who.color }), cc.say.text))],
      G.btn('타임머신 다시 맞추기', function () {
        var nb = G.btn('다음', function showCards() {
          var notebook = pairRecord() ? G.btn('추리 수첩 보기', function () {
            openClues();
            G.overlay.querySelector('.sheet-foot').replaceChildren(G.btn('닫기', showCards));
          }, 'plain') : null;
          G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '돌아가는 길에 찾은 말씀' }),
            G.el('p', { class: 'q-prompt', text: '길을 잘못 들었지만, 성경의 다른 장면을 직접 보고 왔어요.' }),
            G.el('div', { class: 'vcards' }, G.ALT.cards.map(function (cd) {
              return G.el('div', { class: 'vcard pop' }, G.el('div', { class: 'r', text: cd.ref }), G.el('div', { class: 't', text: cd.title }), G.el('div', { class: 'm', text: G.ALT.title + ' · 성경책에서 직접 읽어 보세요' }), G.el('span', { class: 'tag', text: '돌아가는 길에 찾은 말씀' }));
            }))],
            [notebook, G.btn('모세가 있는 곳으로', function () { G.warpTo(G.C3.route.warpTitle, G.begin); })]);
        }); nb.disabled = true;
        G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '타임머신 다시 맞추기' }),
          G.backBlock({ ref: G.ALT.back.ref, prompt: G.ALT.back.prompt, confirm: G.ALT.back.confirm }, function () { nb.disabled = false; })], nb);
      }));
  }

  G.enterJordan = enterJordan;
  G.takeClue = takeClue;
  G.openClues = openClues;
  G.startDeduce = startDeduce;
  return function initJordan() {
    G.clue = {}, dedReady = false, help = null, pairDone = false;
  };
};
