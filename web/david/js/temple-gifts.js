/* D09 성전을 위해 드린 예물 · 휴의 불빛으로 예물·백성·건축 재료 세 모습을 비춰 수첩에 담는다. */
(function () {
  'use strict';
  const art = 'media/temple-gifts.webp';
  const stops = [
    { id: 'vessels', name: '금과 은 예물', ref: '대상 29:6–7', note: '지도자들이 성전을 위해 기쁜 마음으로 드린 금과 은이에요.', x: 23, y: 60 },
    { id: 'rejoice', name: '함께 기뻐한 백성', ref: '대상 29:9', note: '백성과 다윗 왕이 기쁜 마음으로 드리며 크게 기뻐했어요.', x: 50, y: 38 },
    { id: 'materials', name: '성전 건축 재료', ref: '대상 29:2, 7–8', note: '성전을 짓기 위해 모은 돌과 나무와 여러 재료예요.', x: 82, y: 62 }
  ];

  function orderFor(dir) {
    return dir === 'reverse' ? [2, 1, 0] : [0, 1, 2];
  }

  function clampPct(value, fallback) {
    if (typeof value !== 'number' || !isFinite(value)) return fallback;
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  function hitStop(x, y) {
    let bestIdx = null;
    let bestDist = Infinity;
    for (let i = 0; i < stops.length; i += 1) {
      const d = Math.hypot((x - stops[i].x) / 13, (y - stops[i].y) / 16);
      if (d <= 1 && d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function classifyBeam(x, y) {
    const idx = hitStop(x, y);
    if (idx !== null) return { target: idx, zone: stops[idx].id };
    if (x < 9 || x > 91 || y < 14 || y > 86) return { target: null, zone: 'edge' };
    return { target: null, zone: 'between' };
  }

  function nearestTwo(x, y) {
    return stops
      .map(s => ({ stop: s, dist: Math.hypot(x - s.x, y - s.y) }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 2)
      .map(item => item.stop);
  }

  function restore(raw) {
    raw = raw || {};
    const dir = raw.dir === 'reverse' ? 'reverse' : 'forward';
    const order = orderFor(dir);
    const focus = Number.isInteger(raw.focus) && raw.focus >= 0 && raw.focus < stops.length ? raw.focus : order[0];
    const shots = [];
    for (const id of Array.isArray(raw.shots) ? raw.shots : []) {
      if (typeof id === 'string' && stops.some(s => s.id === id) && shots.indexOf(id) === -1) shots.push(id);
    }
    const defaultStop = stops[focus];
    const beamX = clampPct(raw.beamX, defaultStop.x);
    const beamY = clampPct(raw.beamY, defaultStop.y);
    const hit = classifyBeam(beamX, beamY);
    const beamTarget = raw.beamTarget === null
      ? null
      : (Number.isInteger(raw.beamTarget) && raw.beamTarget >= 0 && raw.beamTarget < stops.length ? raw.beamTarget : hit.target);
    const beamZone = beamTarget !== null ? stops[beamTarget].id : hit.zone;
    return {
      dir,
      focus: beamTarget !== null ? beamTarget : focus,
      beamX,
      beamY,
      beamTarget,
      beamZone,
      shots,
      finished: raw.finished === true && shots.length === stops.length
    };
  }

  function next(prev) {
    const dir = prev && prev.dir === 'forward' ? 'reverse' : 'forward';
    return restore({ dir });
  }

  function position(node, x, y) {
    node.style.setProperty('--well-x', x + '%');
    node.style.setProperty('--well-y', y + '%');
  }

  function collection(el, shots) {
    const ordered = shots.map(id => stops.find(s => s.id === id))
      .concat(stops.filter(s => shots.indexOf(s.id) === -1));
    return el('ol', { class: 'table-collection well-collection gifts-collection', 'aria-label': '성전 예물 빛수첩' }, ordered.map((stop, i) => {
      const done = shots.indexOf(stop.id) !== -1;
      const tile = el('li', { class: done ? 'collected' : '' },
        done ? el('span', { class: 'well-crop gifts-crop' }, el('img', { src: art, alt: '' })) : null,
        el('span', { class: 'table-caption', text: (done ? (i === 0 ? '표지 · ' : (i + 1) + '. ') : '') + stop.name }));
      if (done) position(tile, stop.x, stop.y);
      return tile;
    }));
  }

  function journal(el, rawShots) {
    const { shots } = restore({ shots: rawShots });
    if (shots.length !== stops.length) return null;
    const first = stops.find(stop => stop.id === shots[0]);
    const cover = el('span', { class: 'gifts-cover' }, el('img', { src: art, alt: '' }));
    position(cover, first.x, first.y);
    return el('details', { class: 'table-keepsake well-keepsake gifts-keepsake' },
      el('summary', {}, cover, el('span', { text: '내가 비춘 성전 예물 세 장면 · 표지 ' + first.name })),
      collection(el, shots));
  }

  function render(ctx, sc, choices) {
    const el = ctx.el, run = ctx.state.templeGifts;
    if (typeof run.beamX !== 'number' || typeof run.beamY !== 'number') {
      const base = stops[run.focus] || stops[0];
      run.beamX = base.x;
      run.beamY = base.y;
      run.beamTarget = run.focus;
      run.beamZone = base.id;
    }

    const count = el('span', { class: 'table-count' });
    const beamReadout = el('p', { class: 'gifts-beam-readout', 'data-gifts-beam-target': 'true', role: 'status', 'aria-atomic': 'true' });
    const feedback = el('p', { class: 'field-feedback', role: 'status', 'aria-atomic': 'true' });

    const pins = stops.map((stop, idx) => {
      const pin = el('button', {
        type: 'button',
        class: 'well-pin gifts-pin',
        'data-gifts-pin': stop.id,
        'aria-label': stop.name + ' (' + stop.ref + ')',
        on: { click: (ev) => {
          ev.stopPropagation();
          if (run.shots.length === stops.length) return;
          if (run.beamTarget === idx && run.focus === idx && run.shots.indexOf(stop.id) === -1) {
            capture();
          } else {
            focusStop(idx);
          }
        } }
      }, el('span', { class: 'well-pin-dot', 'aria-hidden': 'true' }), el('span', { class: 'well-pin-label', text: stop.name }));
      pin.style.left = stop.x + '%';
      pin.style.top = stop.y + '%';
      return pin;
    });

    const lights = stops.map(stop => {
      const light = el('img', { class: 'gifts-light', src: art, alt: '', draggable: 'false' });
      position(light, stop.x, stop.y);
      return light;
    });
    const freeBeam = el('img', { class: 'gifts-beam', 'data-gifts-beam': 'true', src: art, alt: '', draggable: 'false' });
    const beamRing = el('span', { class: 'gifts-beam-ring', 'data-gifts-beam-ring': 'true', 'aria-hidden': 'true' });

    const board = el('div', {
      class: 'well-board gifts-board',
      tabindex: '0',
      role: 'group',
      'data-gifts-board': 'true',
      'aria-label': '휴의 불빛 관찰판. 손가락으로 빛을 옮기거나 방향키로 세 곳을 비추고 Enter로 담아요.'
    },
      el('img', { class: 'table-art', src: art, draggable: 'false', alt: '성전을 위해 드린 금과 은 예물과 함께 기뻐하는 백성 삽화' }),
      lights, freeBeam, beamRing, pins);

    function setBeam(x, y, saveNow) {
      if (run.shots.length === stops.length) return;
      const nx = clampPct(x, run.beamX);
      const ny = clampPct(y, run.beamY);
      const hit = classifyBeam(nx, ny);
      run.beamX = nx;
      run.beamY = ny;
      run.beamTarget = hit.target;
      run.beamZone = hit.zone;
      if (hit.target !== null) run.focus = hit.target;
      if (saveNow) ctx.saveState();
      paint();
    }

    function focusStop(idx) {
      const targetIdx = (idx + stops.length) % stops.length;
      const stop = stops[targetIdx];
      run.focus = targetIdx;
      run.beamX = stop.x;
      run.beamY = stop.y;
      run.beamTarget = targetIdx;
      run.beamZone = stop.id;
      ctx.saveState();
      paint();
    }

    let draggingBeam = false;
    function coordsFromPointer(ev) {
      const rect = board.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: run.beamX, y: run.beamY };
      return {
        x: ((ev.clientX - rect.left) / rect.width) * 100,
        y: ((ev.clientY - rect.top) / rect.height) * 100
      };
    }

    board.addEventListener('pointerdown', ev => {
      if (run.shots.length === stops.length) return;
      if (ev.target && ev.target.closest && ev.target.closest('[data-gifts-pin]')) return;
      draggingBeam = true;
      if (board.setPointerCapture && ev.pointerId !== undefined) {
        try { board.setPointerCapture(ev.pointerId); } catch (e) {}
      }
      const pt = coordsFromPointer(ev);
      setBeam(pt.x, pt.y, false);
    });
    board.addEventListener('pointermove', ev => {
      if (!draggingBeam) return;
      const pt = coordsFromPointer(ev);
      setBeam(pt.x, pt.y, false);
    });
    board.addEventListener('pointerup', ev => {
      if (!draggingBeam) return;
      draggingBeam = false;
      const pt = coordsFromPointer(ev);
      setBeam(pt.x, pt.y, true);
    });
    board.addEventListener('pointercancel', () => {
      if (!draggingBeam) return;
      draggingBeam = false;
      ctx.saveState();
      paint();
    });

    board.addEventListener('keydown', event => {
      if (run.shots.length === stops.length) return;
      const pinIndex = pins.indexOf(event.target);
      if (pinIndex >= 0) {
        const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!delta) return;
        event.preventDefault();
        focusStop(pinIndex + delta);
        pins[run.focus].focus();
        return;
      }
      const stepMap = {
        ArrowLeft: [-9, 0],
        ArrowRight: [9, 0],
        ArrowUp: [0, -9],
        ArrowDown: [0, 9]
      };
      if (stepMap[event.key]) {
        event.preventDefault();
        const [dx, dy] = stepMap[event.key];
        setBeam(run.beamX + dx, run.beamY + dy, true);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        capture();
      }
    });

    const floorBtn = el('button', {
      type: 'button',
      class: 'gifts-nudge-btn gifts-floor-btn',
      'data-gifts-action': 'floor',
      on: { click: () => setBeam(50, 82, true) }
    }, '빈 바닥에 빛 놓기');
    const nudgeBtns = [
      { dir: 'left', label: '←', aria: '휴의 불빛 왼쪽으로 옮기기', dx: -10, dy: 0 },
      { dir: 'up', label: '↑', aria: '휴의 불빛 위로 옮기기', dx: 0, dy: -10 },
      { dir: 'down', label: '↓', aria: '휴의 불빛 아래로 옮기기', dx: 0, dy: 10 },
      { dir: 'right', label: '→', aria: '휴의 불빛 오른쪽으로 옮기기', dx: 10, dy: 0 }
    ].map(item => el('button', {
      type: 'button',
      class: 'gifts-nudge-btn',
      'data-gifts-nudge': item.dir,
      'aria-label': item.aria,
      on: { click: () => setBeam(run.beamX + item.dx, run.beamY + item.dy, true) }
    }, item.label));
    const beamPad = el('div', { class: 'gifts-beam-pad', role: 'group', 'aria-label': '휴의 불빛 옮기기 단추' },
      floorBtn, el('div', { class: 'gifts-nudge-group' }, nudgeBtns));

    const move = el('button', {
      type: 'button',
      class: 'btn plain',
      'data-gifts-action': 'move',
      on: { click: () => focusStop(run.focus + (run.dir === 'reverse' ? -1 : 1)) }
    }, '다음 모습 비추기');
    const take = el('button', {
      type: 'button',
      class: 'btn brass',
      'data-gifts-action': 'take',
      on: { click: capture }
    }, '수첩에 담기');
    const controls = el('div', { class: 'table-controls' }, move, take);
    const notebook = el('div', { class: 'table-notebook' });
    const title = el('h3', { tabindex: '-1', text: sc.question });
    const question = el('section', { class: 'robe-question table-question' },
      el('span', { class: 'ref', text: sc.ref }), title, el('div', { class: 'choices' }, choices));

    function beamLabel() {
      if (run.beamTarget !== null) {
        const stop = stops[run.beamTarget];
        const has = run.shots.indexOf(stop.id) !== -1;
        return '지금 비춘 곳 · ' + stop.name + ' (' + stop.ref + ')' + (has ? ' · 이미 담음' : ' · 담을 수 있어요');
      }
      if (run.beamZone === 'edge') {
        return '경계 바깥 · 안쪽 예물·백성·재료 쪽으로 빛을 옮겨 봐요';
      }
      const pair = nearestTwo(run.beamX, run.beamY);
      return '두 대상 사이 빈 바닥 · ' + pair[0].name + ' 또는 ' + pair[1].name + ' 쪽으로 옮겨 봐요';
    }

    function describe() {
      if (run.beamTarget === null) {
        if (run.beamZone === 'edge') {
          return '빛이 그림 가장자리에 있어요. 안쪽으로 옮겨 세 곳 중 하나를 비춰 봐요.';
        }
        const pair = nearestTwo(run.beamX, run.beamY);
        return '빈 바닥을 비추고 있어요. ' + pair[0].name + '이나 ' + pair[1].name + ' 위에 빛을 대어 보세요.';
      }
      const stop = stops[run.beamTarget];
      const has = run.shots.indexOf(stop.id) !== -1;
      const detail = has ? '이미 수첩에 담았어요.' : stop.note;
      return stop.name + ' (' + stop.ref + ') · ' + detail + (run.shots.length ? '' : ' 처음 담은 모습이 일지 표지가 돼요.');
    }

    function capture() {
      if (run.shots.length === stops.length) return;
      if (run.beamTarget === null) {
        feedback.textContent = run.beamZone === 'edge'
          ? '경계 바깥에는 담을 대상이 없어요. 세 곳 중 하나를 비춘 뒤 담아 봐요.'
          : '두 대상 사이 빈 바닥이에요. 금과 은 예물·기뻐한 백성·건축 재료 중 한 곳에 빛을 맞춰 봐요.';
        return;
      }
      const stop = stops[run.beamTarget];
      if (run.shots.indexOf(stop.id) !== -1) {
        feedback.textContent = stop.name + ' · 이미 수첩에 담았어요. 다른 모습을 골라 보세요.';
        return;
      }
      run.shots.push(stop.id);
      ctx.saveState();
      paint();
      if (run.shots.length === stops.length) {
        feedback.textContent = '세 장면을 모두 담았어요. 이제 지도자들이 기쁜 마음으로 가져온 것을 골라요.';
        title.focus();
      } else {
        feedback.textContent = stop.name + ' 그림을 담았어요.';
      }
    }

    function paint() {
      const solved = run.shots.length === stops.length;
      board.classList.toggle('fully-lit', solved);
      board.setAttribute('data-beam-x', String(run.beamX));
      board.setAttribute('data-beam-y', String(run.beamY));
      board.setAttribute('data-beam-zone', solved ? 'solved' : run.beamZone);
      board.setAttribute('data-beam-target', run.beamTarget === null ? 'none' : stops[run.beamTarget].id);

      position(freeBeam, run.beamX, run.beamY);
      freeBeam.hidden = solved || run.beamTarget !== null;
      beamRing.style.left = run.beamX + '%';
      beamRing.style.top = run.beamY + '%';
      beamRing.hidden = solved;
      beamRing.classList.toggle('on-target', run.beamTarget !== null);

      count.textContent = run.shots.length + ' / ' + stops.length + '곳';
      beamReadout.hidden = solved;
      if (!solved) beamReadout.textContent = beamLabel();
      beamPad.hidden = solved;
      controls.hidden = solved;
      question.hidden = !solved;
      pins.forEach((pin, idx) => {
        const stop = stops[idx];
        const done = run.shots.indexOf(stop.id) !== -1;
        lights[idx].hidden = solved || (!done && run.beamTarget !== idx);
        pin.classList.toggle('active', !solved && run.beamTarget === idx);
        pin.classList.toggle('collected', done);
        pin.disabled = solved;
        pin.setAttribute('aria-pressed', String(done));
      });
      notebook.replaceChildren(collection(el, run.shots));
      if (!solved) feedback.textContent = describe();
    }

    const movie = el('video', { src: 'media/temple-gifts.mp4', poster: art, controls: true, muted: true,
      playsinline: true, preload: 'none', 'aria-label': '성전을 위해 드린 금과 은 예물과 기뻐하는 백성을 살펴보는 자막 영상' });
    const film = el('details', { class: 'lookout-film' }, el('summary', { text: '성전 예물 영상 보기' }), movie);
    film.addEventListener('toggle', () => { if (!film.open) movie.pause(); });

    paint();
    return el('section', { class: 'table-panel well-panel gifts-panel', 'data-field': 'D09', 'data-hints': 'temple-gifts' },
      el('header', { class: 'table-heading' },
        el('div', {}, el('small', { text: '휴의 불빛 놀이 · ' + (run.dir === 'reverse' ? '재료에서 예물로' : '예물에서 재료로') }),
          el('h2', { text: '성전 예물 빛수첩' })),
        count),
      board,
      el('div', { class: 'table-side' }, beamReadout, beamPad, notebook, feedback, controls, question),
      film);
  }

  window.BO_DAVID.templeGifts = { restore, next, render, journal };
})();
