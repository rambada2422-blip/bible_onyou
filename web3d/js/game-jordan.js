/* 요단 강 단서 수집과 추리 진행. game.js가 공유 상태 G를 전달하고 초기화 순서를 정한다. */
BO3D.gameModules = BO3D.gameModules || {};
BO3D.gameModules.jordan = function (G) {
  'use strict';
  var dedReady;
  /* 수첩 빈 칸의 방향 단서와 신호 화살표 (8~10세 검증 고칠 곳 3, 동시10-02).
   * lookFor: 아이가 빈 칸을 눌러 찾기 시작한 단서. waited: 그 뒤 둘러본 시간(초). 정해진 시간이 지나면 signalOn.
   * 신호는 찍을 수 있는 자리(targets[].spot)까지 안내하고, 그 자리에서는 단서 쪽을 가리킨다. 셔터는 아이가 누른다. */
  var lookFor = null, waited = 0, signalOn = false, lastTick = 0;

  function clueN() { return Object.keys(G.clue).length; }
  function enterJordan(record) {
    if (!G.JL) { G.JL = BO3D.jordan.build(); G.loadJordanGlb(); G.JL.addUpdate(updateSignal); }
    lookFor = null; waited = 0; signalOn = false;
    G.cur = 'jordan'; G.overlay.hidden = true; G.clue = record ? record.clues : {}; dedReady = clueN() >= G.JD.need[G.S.tier];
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
    /* 크기는 390×844 세로 화면을 기준으로 잰다. 세로 시야각이 같아 더 짧은 세로 화면(390×664, 375×667 등)에서는
     * 같은 자리에서도 대상이 작게 그려져, 둑 끝에서도 궤와 백성이 단서가 되지 못했다 (동시10-02). 가로 화면과
     * 390×844보다 긴 세로 화면은 예전과 같다. */
    var ref = (t.crop || 0.5) * (cw <= ch ? Math.min(cw, ch * 390 / 844) : ch);
    var seen = 0, biggest = 0, box = new G.T.Box3(), mid = new V();
    ray = ray || new G.T.Raycaster();
    list.forEach(function (obj) {
      if (seen >= t.need) return;
      box.setFromObject(obj); box.getCenter(mid);
      var p = mid.clone().project(G.camera);
      if (p.z <= -1 || p.z >= 1) return;
      var px = (p.x * 0.5 + 0.5) * cw, py = (1 - (p.y * 0.5 + 0.5)) * ch;
      if (px < c.x || px > c.x + c.size || py < c.y || py > c.y + c.size) return;
      var lo = new V(mid.x, box.min.y, mid.z).project(G.camera), hi = new V(mid.x, box.max.y, mid.z).project(G.camera);
      var tall = Math.abs(hi.y - lo.y) * ch / 2 / ref;
      biggest = Math.max(biggest, tall);
      if (tall < t.size) return;
      ray.setFromCamera(p, G.camera);
      ray.far = Math.max(0, mid.distanceTo(G.camera.position) - 0.2);
      var hit = ray.intersectObjects(G.JL.scene.children, true).find(function (h) { return h.object.visible && h.object.type !== 'Sprite'; });
      if (hit) {
        var o = hit.object; while (o && list.indexOf(o) < 0) o = o.parent;
        if (!o) return;
      }
      seen++;
    });
    return { count: seen, size: biggest };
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
  function takeClue() {
    var near = clueShots(), found = near.filter(function (f) { return f.ok; });
    shutterFx();
    if (!found.length) {
      G.toast(near.length ? '사진에 작게 담기거나 가려졌어요. 더 가까이 가서 가운데에 크게 담아 보세요.'
        : '사진에 단서가 담기지 않았어요. 눈에 띄는 것을 화면 가운데에 놓고 찍어 보세요.');
      return;
    }
    var fresh = found.filter(function (f) { return !(f.c.id in G.clue); });
    var missing = found.filter(function (f) { return !G.clue[f.c.id]; });
    missing.forEach(function (f) { G.clue[f.c.id] = thumbAt(f.n, f.t.crop); });
    G.clueCount.textContent = '단서 ' + clueN() + ' / ' + G.JD.clues.length; G.dexLabel.textContent = '추리 수첩 ' + clueN() + ' / ' + G.JD.clues.length;
    if (missing.length) G.checkpoint('jordan');
    if (fresh.length) {
      if (G.FX) G.FX.audio.chime();
      G.clueCount.classList.remove('pulse'); void G.clueCount.offsetWidth; G.clueCount.classList.add('pulse');
      G.toast('단서를 찾았어요: ' + fresh.map(function (f) { return f.c.name; }).join(', '));
    } else G.toast('이미 찾은 단서예요: ' + found[0].c.name);
    if (!dedReady && clueN() >= G.JD.need[G.S.tier]) { dedReady = true; G.dedBtn.hidden = false; G.setObjective(G.JD.objectiveReady); }
  }
  /* 지금 보는 쪽(카메라)을 기준으로 (x, z)가 몇 도 돌아 있는지. 0이면 앞, 음수면 오른쪽 (호렙 부품 신호와 같은 셈) */
  function relTo(x, z) {
    var p = G.player.group.position, r = Math.atan2(x - p.x, z - p.z) - G.camYaw;
    return Math.atan2(Math.sin(r), Math.cos(r));
  }
  function askLook(id) {
    if (lookFor === id) return;
    lookFor = id; waited = 0; signalOn = false;
  }
  /* 찾을 것의 이름 대신 화살표 하나. 깃발 같은 안내 그림이 오면 look-art 자리에 넣는다 (GPT 그림 요청, 수첩 위 안내 기호로만) */
  function lookMark(c, cls) {
    var tp = G.JL.targets[c.id].pos(), rel = relTo(tp.x, tp.z), a = Math.abs(rel);
    var word = a < Math.PI / 4 ? '앞쪽' : a > Math.PI * 3 / 4 ? '뒤쪽' : rel < 0 ? '오른쪽' : '왼쪽';
    return G.el('div', { class: cls + ' look-mark', 'data-turn': word },
      G.el('i', { class: 'look-arrow', role: 'img', 'aria-label': '지금 보는 곳에서 ' + word + '을 보세요', style: 'transform:rotate(' + (-rel).toFixed(3) + 'rad)' }, G.icon('arrow')),
      G.el('span', { class: 'look-art', 'data-art-slot': 'jordan-look-' + c.id, 'aria-hidden': 'true' }));
  }
  function clueCell(c, onAsk) {
    var has = c.id in G.clue;
    if (!has) {
      var asked = lookFor === c.id;
      return G.el('button', { class: 'dexcell none look-cell' + (asked ? ' asked' : ''), 'data-clue': c.id, on: { click: onAsk } },
        asked ? lookMark(c, 'ph') : G.el('div', { class: 'ph', text: '?' }),
        G.el('b', { text: asked ? G.JD.lookTitle : '아직 못 찾은 단서' }),
        G.el('span', { text: asked ? G.tx(c.look) : G.JD.lookAsk }));
    }
    return G.el('div', { class: 'dexcell' },
      G.clue[c.id] ? G.el('img', { src: G.clue[c.id], alt: c.name }) : G.el('div', { class: 'ph', text: '' }),
      G.el('b', { text: c.name }),
      G.el('span', { text: G.tx(c.text) }),
      G.refChip(c.ref),
      c.aside ? G.el('span', { class: 'aside', text: c.aside }) : null);
  }
  function openClues() {
    var grid = G.el('div', { class: 'dexgrid' });
    (function fill(focusId) {
      grid.replaceChildren();
      G.add(grid, G.JD.clues.map(function (c) { return clueCell(c, function () { askLook(c.id); fill(c.id); }); }));
      var b = focusId && grid.querySelector('[data-clue="' + focusId + '"]');
      if (b) b.focus({ preventScroll: true });
    })();
    G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '추리 수첩 ' + clueN() + ' / ' + G.JD.clues.length }),
      G.el('p', { class: 'q-prompt', text: '찍은 사진이 단서예요. 장절을 성경책에서 찾아보면 더 알 수 있어요.' }),
      grid],
      G.btn('닫기', function () { G.overlay.hidden = true; }));
  }
  /* 매 화면 (요단에서만 불린다). 방향 단서를 연 뒤 둘러본 시간을 재고, 지나면 신호 화살표로 찍을 자리까지 안내한다.
   * 시간은 실제 시계로 잰다. 화면이 느린 기기에서도 나이별 시간이 늘어나지 않게 한다. */
  function updateSignal() {
    var t = performance.now(), dt = lastTick ? Math.min(1, (t - lastTick) / 1000) : 0;
    lastTick = t;
    if (G.cur !== 'jordan' || !G.player) return;
    var id = lookFor && !(lookFor in G.clue) ? lookFor : null;
    if (lookFor && !id) { lookFor = null; waited = 0; signalOn = false; }
    var exploring = G.state === 'explore' && G.overlay.hidden;
    if (id && exploring && !signalOn) {
      waited += dt;
      if (waited >= G.JD.signalAfter[G.S.tier]) { signalOn = true; G.toast(G.JD.signalOn, G.S.ch === 'onwoo' ? 'hyu' : 'onwoo'); }
    }
    if (!id || !signalOn || !exploring) { if (!G.track.hidden) G.track.hidden = true; G.track.classList.remove('jordan-signal'); return; }
    var tg = G.JL.targets[id], p = G.player.group.position, d = G.dist2(p.x, p.z, tg.spot[0], tg.spot[1]), here = d < 1.5;
    var aim = here ? tg.pos() : null, rel = here ? relTo(aim.x, aim.z) : relTo(tg.spot[0], tg.spot[1]);
    G.track.hidden = false; G.track.classList.add('jordan-signal');
    G.trackArrow.style.transform = 'rotate(' + (-rel).toFixed(3) + 'rad)';
    G.trackText.textContent = here ? G.JD.trackHere : G.JD.track + Math.round(d) + 'm';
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
  function backToExplore() { G.checkpoint('jordan'); G.overlay.hidden = true; G.state = 'explore'; G.camBtn.hidden = false; G.dexBtn.hidden = false; G.dedBtn.hidden = false; }
  /* 맞지 않는 사진을 골랐을 때. ev.miss가 있으면 무엇을 더 보면 되는지 한 줄을 붙인다 (추리 1, 동시10-02) */
  function notFromPhoto(ev) {
    return G.el('div', { class: 'note look fadein' }, G.el('b', { text: '그 사진만으로는 알 수 없어요.' }), G.el('span', { text: ev && ev.miss ? G.tx(ev.miss) : '다른 단서를 골라 보세요.' }));
  }
  function evidenceBlock(ev, onOk) {
    var noteBox = G.el('div', {}, G.heldNote(notFromPhoto(ev))), have = G.JD.clues.filter(function (c) { return c.id in G.clue; });
    if (!have.some(function (c) { return ev.ok.indexOf(c.id) >= 0; })) {
      /* 맞는 사진이 아직 없으면 그 단서를 찾을 방향 단서를 함께 보여 주고, 더 찾으러 가면 신호 시간을 재기 시작한다 */
      var want = G.JD.clues.find(function (c) { return ev.ok.indexOf(c.id) >= 0; });
      return [G.el('p', { class: 'q-prompt', text: G.tx(ev.q) }),
        G.el('div', { class: 'note look' }, G.el('b', { text: '이 물음에 맞는 단서를 아직 못 찾았어요.' }), G.el('span', { text: '조금 더 둘러보며 사진을 찍고 다시 추리해 보세요.' })),
        want ? G.el('div', { class: 'look-row', 'data-clue': want.id }, lookMark(want, 'look-dot'), G.el('div', {}, G.el('b', { text: G.JD.lookTitle }), G.el('span', { text: G.tx(want.look) }))) : null,
        G.el('button', { class: 'btn plain', on: { click: function () { if (want) askLook(want.id); backToExplore(); } } }, '더 찾아보기')];
    }
    var btns = have.map(function (c) {
      var b = G.el('button', { class: 'evi', on: { click: function () {
        if (ev.ok.indexOf(c.id) >= 0) {
          btns.forEach(function (x) { x.disabled = true; if (x !== b) x.classList.add('rest'); }); b.classList.add('ok');
          if (ev.find) noteBox.replaceChildren(G.el('div', { style: 'display:flex;flex-direction:column;gap:12px' }, G.findBlock(ev.find, onOk)));
          else {
            var nt = (ev.notes && ev.notes[c.id]) || ev.note, rf = nt.ref;
            if (rf && typeof rf === 'object') rf = rf[G.S.tier];
            noteBox.replaceChildren(G.goodNote(rf || null, G.tx(nt.text))); onOk();
          }
        } else {
          b.classList.add('rest'); b.disabled = true;
          noteBox.replaceChildren(notFromPhoto(ev));
          return; // 오답에서는 스크롤하지 않는다 (고칠 곳 18)
        }
        noteBox.scrollIntoView({ block: 'nearest' });
      } } }, G.clue[c.id] ? G.el('img', { src: G.clue[c.id], alt: '' }) : G.el('div', { class: 'ph' }), G.el('span', { text: c.name }));
      return b;
    });
    /* 고를 때의 근거가 되는 사진 글(수첩 카드)을 이 화면에서도 펼쳐 읽게 한다. 8~10세는 수첩을 열지 않고 추리에 올 수 있다.
     * 추리 창은 높이를 고정해(deduce3) 펼친 글은 창 안에서 내려 읽고, 사진 단추는 움직이지 않는다 (동시10-02, 별도 검증 지적) */
    var cards = G.el('details', { class: 'evi-read' }, G.el('summary', { text: '수첩 글 보기' }),
      G.el('div', { class: 'evi-cards' }, have.map(function (c) {
        return G.el('div', { class: 'evi-card', 'data-clue': c.id }, G.el('b', { text: c.name }), G.el('span', { text: G.tx(c.text) }), G.refChip(c.ref));
      })));
    return [G.el('p', { class: 'q-prompt', text: G.tx(ev.q) }), G.el('div', { class: 'evigrid' }, btns), noteBox, cards];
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
    var i = Number.isInteger(savedIndex) && savedIndex >= 0 && savedIndex < steps.length ? savedIndex : 0;
    (function show() {
      G.checkpoint('deduce', i);
      var st = steps[i], last = i === steps.length - 1;
      var nb = G.btn(last ? '추리 결과 보기' : '다음', function () { if (last) conclude(); else { i++; show(); } }); nb.disabled = true;
      G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '추리 ' + (i + 1) + ' / ' + steps.length + ' · ' + st.k }), st.make(function () {
        nb.disabled = false;
        G.checkpoint(last ? 'return' : 'deduce', i + 1);
      })], nb, 'deduce3');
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
      G.el('div', { class: 'say' }, G.avatar(cc.say.who), G.el('div', { class: 'bubble' }, G.el('b', { text: who.name, style: 'color:' + who.color }), cc.say.text))],
      G.btn('타임머신 다시 맞추기', function () {
        var nb = G.btn('다음', function () {
          G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '돌아가는 길에 찾은 말씀' }),
            G.el('p', { class: 'q-prompt', text: '길을 잘못 들었지만, 성경의 다른 장면을 직접 보고 왔어요.' }),
            G.el('div', { class: 'vcards' }, G.ALT.cards.map(function (cd) {
              return G.el('div', { class: 'vcard pop' }, G.el('div', { class: 'r', text: cd.ref }), G.el('div', { class: 't', text: cd.title }), G.el('div', { class: 'm', text: G.ALT.title + ' · 성경책에서 직접 읽어 보세요' }), G.el('span', { class: 'tag', text: '돌아가는 길에 찾은 말씀' }));
            }))],
            G.btn('모세가 있는 곳으로', function () { G.warpTo(G.C3.route.warpTitle, G.begin); }));
        }); nb.disabled = true;
        G.sheetOverlay([G.el('div', { class: 'q-kicker', text: '타임머신 다시 맞추기' }),
          G.findBlock({ ref: G.ALT.back.ref, prompt: G.ALT.back.prompt, confirm: G.ALT.back.confirm }, function () { nb.disabled = false; })], nb);
      }));
  }

  G.enterJordan = enterJordan;
  G.takeClue = takeClue;
  G.openClues = openClues;
  G.startDeduce = startDeduce;
  return function initJordan() {
    G.clue = {}, dedReady = false;
    lookFor = null; waited = 0; signalOn = false;
  };
};
