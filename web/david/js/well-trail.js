/* D08 베들레헴 성문 곁 우물 · 우물에서 아둘람 굴까지 세 지점을 살펴 수첩에 담는다. */
(function () {
  'use strict';
  const art = 'media/well-trail.webp';
  const stops = [
    { id: 'well', name: '성문 곁 우물', ref: '삼하 23:15', note: '베들레헴 성문 곁 돌우물과 물항아리예요.', x: 19, y: 58 },
    { id: 'path', name: '세 사람이 온 길', ref: '삼하 23:16', note: '세 사람이 물을 길어 언덕길을 따라 걸어왔어요.', x: 51, y: 53 },
    { id: 'cave', name: '아둘람 굴 산성', ref: '삼하 23:13–16', note: '다윗이 있던 산성에서 그 물을 여호와께 바쳐 쏟았어요.', x: 83, y: 56 }
  ];

  const STORAGE_KEY = 'bibleOnyou.david.v1';

  function orderFor(dir) {
    return dir === 'reverse' ? [2, 1, 0] : [0, 1, 2];
  }

  function restoreRewalk(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const startEnd = raw.startEnd === 'end' ? 'end' : 'start';
    const step = Number.isInteger(raw.step) && raw.step >= 0 && raw.step < stops.length ? raw.step : 0;
    const routeKey = typeof raw.routeKey === 'string' ? raw.routeKey : '';
    const open = raw.open === true;
    return { routeKey, startEnd, step, open };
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
    return {
      dir,
      focus,
      shots,
      rewalk: restoreRewalk(raw.rewalk),
      finished: raw.finished === true && shots.length === stops.length
    };
  }

  function next(prev) {
    const dir = prev && prev.dir === 'forward' ? 'reverse' : 'forward';
    return restore({ dir, rewalk: prev && prev.rewalk });
  }

  function readSavedRewalk() {
    try {
      if (window.BO_DAVID && window.BO_DAVID.debug && typeof window.BO_DAVID.debug.state === 'function') {
        const st = window.BO_DAVID.debug.state();
        if (st && st.wellTrail && st.wellTrail.rewalk) return restoreRewalk(st.wellTrail.rewalk);
      }
    } catch (e) { /* ignore */ }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.wellTrail && parsed.wellTrail.rewalk) {
          return restoreRewalk(parsed.wellTrail.rewalk);
        }
      }
    } catch (e) { /* ignore */ }
    return restoreRewalk();
  }

  function persistRewalk(rewalk) {
    const clean = restoreRewalk(rewalk);
    try {
      if (window.BO_DAVID && window.BO_DAVID.debug && typeof window.BO_DAVID.debug.state === 'function') {
        const st = window.BO_DAVID.debug.state();
        if (st && st.wellTrail) st.wellTrail.rewalk = clean;
      }
    } catch (e) { /* ignore */ }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      if (!parsed.wellTrail || typeof parsed.wellTrail !== 'object') {
        parsed.wellTrail = restore();
      }
      parsed.wellTrail.rewalk = clean;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    } catch (e) { /* ignore */ }
  }

  function parseJournalRecord(rawShots) {
    if (Array.isArray(rawShots)) {
      const clean = [];
      for (const id of rawShots) {
        if (typeof id === 'string' && stops.some(s => s.id === id) && clean.indexOf(id) === -1) clean.push(id);
      }
      return { ordered: clean.length === stops.length, stops: clean };
    }
    if (rawShots && typeof rawShots === 'object') {
      const confirmed = [];
      if (Array.isArray(rawShots.stops)) {
        for (const id of rawShots.stops) {
          if (typeof id === 'string' && stops.some(s => s.id === id) && confirmed.indexOf(id) === -1) confirmed.push(id);
        }
      } else {
        for (const s of stops) {
          if (rawShots[s.id] === true) confirmed.push(s.id);
        }
      }
      return { ordered: false, stops: confirmed };
    }
    return { ordered: false, stops: [] };
  }

  function position(node, x, y) {
    node.style.setProperty('--well-x', x + '%');
    node.style.setProperty('--well-y', y + '%');
  }

  function drawTrail(layer, shots) {
    const points = shots.map(id => stops.find(stop => stop.id === id));
    const segments = points.map((stop, i) => {
      if (i === 0) return 'M ' + stop.x + ' ' + stop.y;
      const prev = points[i - 1];
      const midX = (prev.x + stop.x) / 2;
      const midY = Math.min(prev.y, stop.y) - Math.abs(prev.x - stop.x) / 2;
      return 'Q ' + midX + ' ' + midY + ' ' + stop.x + ' ' + stop.y;
    });
    layer.querySelectorAll('path').forEach(path => path.setAttribute('d', segments.join(' ')));
  }

  function trailLayer(el, shots) {
    const layer = el('span', { class: 'well-trail-line', 'aria-hidden': 'true',
      html: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="trail-border"/><path class="trail-ink"/></svg>' });
    drawTrail(layer, shots);
    return layer;
  }

  function collection(el, shots) {
    const ordered = shots.map(id => stops.find(s => s.id === id))
      .concat(stops.filter(s => shots.indexOf(s.id) === -1));
    return el('ol', { class: 'table-collection well-collection', 'aria-label': '우물 길 그림 수첩' }, ordered.map((stop, i) => {
      const done = shots.indexOf(stop.id) !== -1;
      const tile = el('li', { class: done ? 'collected' : '', 'data-well-tile': stop.id },
        done ? el('span', { class: 'well-crop' }, el('img', { src: art, alt: '' })) : null,
        el('span', { class: 'table-caption', text: (done ? (i + 1) + '. ' : '') + stop.name }));
      if (done) position(tile, stop.x, stop.y);
      return tile;
    }));
  }

  function journalUnordered(el, confirmedIds) {
    if (!confirmedIds.length) return null;
    let selectedId = confirmedIds[0];
    const card = el('div', { class: 'well-walk-card', role: 'status', 'data-well-walk-card': '' });
    const markerBtns = confirmedIds.map(id => {
      const stop = stops.find(s => s.id === id);
      const btn = el('button', {
        type: 'button',
        class: 'well-legacy-dot',
        'data-well-confirmed': id,
        'aria-label': stop.name + ' (' + stop.ref + ') 확인된 지점 보기',
        on: {
          click: () => {
            selectedId = id;
            paintLegacy();
          }
        }
      }, el('span', { class: 'well-pin-dot', 'aria-hidden': 'true' }), el('span', { class: 'well-pin-label', text: stop.name }));
      btn.style.left = stop.x + '%';
      btn.style.top = stop.y + '%';
      return btn;
    });

    const board = el('div', { class: 'well-board well-legacy-board' },
      el('img', { class: 'table-art', src: art, draggable: 'false', alt: '확인된 우물 지점 지도' }),
      markerBtns);

    const list = el('ul', { class: 'well-legacy-list', 'aria-label': '확인된 우물 지점' }, confirmedIds.map(id => {
      const stop = stops.find(s => s.id === id);
      const li = el('li', { 'data-well-confirmed-item': id },
        el('span', { class: 'well-crop' }, el('img', { src: art, alt: '' })),
        el('strong', { text: stop.name }),
        el('small', { text: stop.ref }));
      position(li, stop.x, stop.y);
      return li;
    }));

    function paintLegacy() {
      const stop = stops.find(s => s.id === selectedId) || stops.find(s => s.id === confirmedIds[0]);
      markerBtns.forEach(btn => {
        const active = btn.getAttribute('data-well-confirmed') === stop.id;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      const crop = el('span', { class: 'well-walk-crop' }, el('img', { src: art, alt: '' }));
      position(crop, stop.x, stop.y);
      card.setAttribute('data-well-current-stop', stop.id);
      card.replaceChildren(
        crop,
        el('div', { class: 'well-walk-meta' },
          el('span', { class: 'well-walk-badge', text: '확인된 지점' }),
          el('strong', { text: stop.name }),
          el('span', { class: 'ref', text: stop.ref }),
          el('p', { text: stop.note }))
      );
    }

    paintLegacy();
    return el('details', { class: 'table-keepsake well-keepsake', 'data-well-legacy': 'unordered', 'data-well-confirmed-count': String(confirmedIds.length) },
      el('summary', { text: '확인된 우물 지점 ' + confirmedIds.length + '곳' }),
      el('p', { class: 'well-legacy-note', text: '방문 순서가 없는 예전 기록이에요. 확인된 지점만 보여 드려요.' }),
      board, card, list);
  }

  function journal(el, rawShots) {
    const parsed = parseJournalRecord(rawShots);
    if (!parsed.stops.length) return null;
    if (!parsed.ordered) return journalUnordered(el, parsed.stops);

    const shots = parsed.stops;
    const routeKey = shots.join(',');
    const saved = readSavedRewalk();
    const walk = saved.routeKey === routeKey
      ? saved
      : { routeKey, startEnd: 'start', step: 0, open: false };

    function walkOrder() {
      return walk.startEnd === 'end' ? shots.slice().reverse() : shots.slice();
    }

    const startFromFirst = el('button', {
      type: 'button',
      class: 'well-start-btn',
      'data-well-start': 'start',
      on: { click: () => setStartEnd('start') }
    }, '처음부터 (1→3)');
    const startFromEnd = el('button', {
      type: 'button',
      class: 'well-start-btn',
      'data-well-start': 'end',
      on: { click: () => setStartEnd('end') }
    }, '끝에서 되돌아가기 (3→1)');

    const prevBtn = el('button', {
      type: 'button',
      class: 'btn plain well-step-btn',
      'data-well-step': 'prev',
      on: { click: () => goStep(walk.step - 1) }
    }, '‹ 이전 지점');
    const nextBtn = el('button', {
      type: 'button',
      class: 'btn brass well-step-btn',
      'data-well-step': 'next',
      on: { click: () => goStep(walk.step + 1) }
    }, '다음 지점 ›');

    const progressTrail = el('span', { class: 'well-trail-line well-walk-progress', 'aria-hidden': 'true',
      html: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="trail-walked"/></svg>' });

    const markers = shots.map((id, visitIdx) => {
      const stop = stops.find(item => item.id === id);
      const marker = el('button', {
        type: 'button',
        class: 'well-route-number well-route-btn',
        'data-well-marker': id,
        'aria-label': (visitIdx + 1) + '번째 방문 · ' + stop.name + ' (' + stop.ref + ')',
        on: {
          click: ev => {
            ev.stopPropagation();
            const idx = walkOrder().indexOf(id);
            if (idx >= 0) goStep(idx);
          }
        }
      }, String(visitIdx + 1));
      position(marker, stop.x, stop.y);
      return marker;
    });

    const board = el('div', {
      class: 'well-board well-walk-board',
      role: 'slider',
      tabindex: '0',
      'data-well-walk-board': '',
      'aria-label': '내 우물 길 되짚어 보기. 좌우 방향키나 손가락으로 길을 따라가요.',
      'aria-valuemin': '1',
      'aria-valuemax': String(shots.length)
    },
      el('img', { class: 'table-art', src: art, draggable: 'false', alt: '내가 살펴본 순서로 이은 세 지점' }),
      trailLayer(el, shots),
      progressTrail,
      markers);

    const walkCard = el('div', { class: 'well-walk-card', role: 'status', 'aria-atomic': 'true', 'data-well-walk-card': '' });
    const album = collection(el, shots);

    const details = el('details', {
      class: 'table-keepsake well-keepsake',
      'data-well-rewalk': '',
      'data-well-route': routeKey
    },
      el('summary', { text: '내가 담은 우물 길 세 장면' }),
      el('div', { class: 'well-rewalk-head', role: 'group', 'aria-label': '되짚어 보기 출발점' }, startFromFirst, startFromEnd),
      board,
      walkCard,
      el('div', { class: 'well-step-controls' }, prevBtn, nextBtn),
      album);

    if (walk.open) details.open = true;

    function paintWalk() {
      const order = walkOrder();
      const idx = Math.max(0, Math.min(order.length - 1, walk.step));
      walk.step = idx;
      const currentId = order[idx];
      const stop = stops.find(item => item.id === currentId);
      const visitNumber = shots.indexOf(currentId) + 1;

      details.setAttribute('data-well-start-mode', walk.startEnd);
      details.setAttribute('data-well-step-index', String(idx));
      details.setAttribute('data-well-current', currentId);

      startFromFirst.setAttribute('aria-pressed', String(walk.startEnd === 'start'));
      startFromEnd.setAttribute('aria-pressed', String(walk.startEnd === 'end'));

      board.setAttribute('aria-valuenow', String(idx + 1));
      board.setAttribute('aria-valuetext', (idx + 1) + ' / ' + order.length + ' · 방문 ' + visitNumber + '번째 ' + stop.name + ' (' + stop.ref + ')');

      drawTrail(progressTrail, order.slice(0, idx + 1));
      markers.forEach(marker => {
        const mid = marker.getAttribute('data-well-marker');
        const mPos = order.indexOf(mid);
        const active = mid === currentId;
        marker.classList.toggle('active', active);
        marker.classList.toggle('passed', mPos <= idx);
        marker.setAttribute('aria-pressed', String(active));
      });

      album.querySelectorAll('[data-well-tile]').forEach(tile => {
        tile.classList.toggle('walking', tile.getAttribute('data-well-tile') === currentId);
      });

      const crop = el('span', { class: 'well-walk-crop' }, el('img', { src: art, alt: '' }));
      position(crop, stop.x, stop.y);
      walkCard.setAttribute('data-well-current-stop', currentId);
      walkCard.replaceChildren(
        crop,
        el('div', { class: 'well-walk-meta' },
          el('span', { class: 'well-walk-badge', text: (walk.startEnd === 'end' ? '되돌아보기 ' : '되짚기 ') + (idx + 1) + ' / ' + order.length + ' · 방문 ' + visitNumber + '번째' }),
          el('strong', { text: stop.name }),
          el('span', { class: 'ref', text: stop.ref }),
          el('p', { text: stop.note }))
      );

      prevBtn.disabled = idx === 0;
      nextBtn.disabled = idx === order.length - 1;
    }

    function saveWalk() {
      walk.open = details.open;
      persistRewalk(walk);
    }

    function setStartEnd(mode) {
      walk.startEnd = mode === 'end' ? 'end' : 'start';
      walk.step = 0;
      paintWalk();
      saveWalk();
    }

    function goStep(nextIndex) {
      const order = walkOrder();
      const clamped = Math.max(0, Math.min(order.length - 1, nextIndex));
      walk.step = clamped;
      paintWalk();
      saveWalk();
    }

    function traceAtPoint(ev) {
      const rect = board.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = ((ev.clientX - rect.left) / rect.width) * 100;
      const py = ((ev.clientY - rect.top) / rect.height) * 100;
      const order = walkOrder();
      let bestIdx = walk.step;
      let bestDist = Infinity;
      order.forEach((id, i) => {
        const s = stops.find(item => item.id === id);
        const dist = Math.hypot(s.x - px, s.y - py);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      });
      if (bestIdx !== walk.step) {
        walk.step = bestIdx;
        paintWalk();
      }
    }

    let tracePointer = null;
    board.addEventListener('touchstart', ev => {
      if (ev.target && ev.target.closest && ev.target.closest('button')) return;
      if (ev.cancelable) ev.preventDefault();
    }, { passive: false });
    board.addEventListener('pointerdown', ev => {
      if (!ev.isPrimary || ev.button !== 0) return;
      if (ev.target && ev.target.closest && ev.target.closest('button')) return;
      tracePointer = ev.pointerId;
      if (typeof board.setPointerCapture === 'function') {
        try { board.setPointerCapture(tracePointer); } catch (e) { /* ignore */ }
      }
      traceAtPoint(ev);
    });
    board.addEventListener('pointermove', ev => {
      if (ev.pointerId === tracePointer) traceAtPoint(ev);
    });
    function finishTrace() {
      if (tracePointer !== null) {
        tracePointer = null;
        saveWalk();
      }
    }
    board.addEventListener('pointerup', ev => {
      if (ev.pointerId !== tracePointer) return;
      traceAtPoint(ev);
      finishTrace();
    });
    board.addEventListener('lostpointercapture', finishTrace);

    board.addEventListener('keydown', ev => {
      if (ev.target !== board) return;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        goStep(walk.step + 1);
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        goStep(walk.step - 1);
      } else if (ev.key === 'Home') {
        ev.preventDefault();
        goStep(0);
      } else if (ev.key === 'End') {
        ev.preventDefault();
        goStep(walkOrder().length - 1);
      }
    });

    details.addEventListener('toggle', () => {
      walk.open = details.open;
      persistRewalk(walk);
    });

    paintWalk();
    return details;
  }

  function render(ctx, sc, choices) {
    const el = ctx.el, run = ctx.state.wellTrail;
    const count = el('span', { class: 'table-count' });
    const feedback = el('p', { class: 'field-feedback', role: 'status', 'aria-atomic': 'true' });
    const pins = stops.map((stop, idx) => {
      const pin = el('button', {
        type: 'button',
        class: 'well-pin',
        'data-well-pin': stop.id,
        'aria-label': stop.name + ' (' + stop.ref + ')',
        on: { click: () => {
          if (run.shots.length === stops.length) return;
          run.focus = idx;
          capture();
        } }
      }, el('span', { class: 'well-pin-dot', 'aria-hidden': 'true' }), el('span', { class: 'well-pin-label', text: stop.name }));
      pin.style.left = stop.x + '%';
      pin.style.top = stop.y + '%';
      return pin;
    });

    const trail = trailLayer(el, run.shots);
    const board = el('div', { class: 'well-board', role: 'group', 'aria-label': '베들레헴 성문 곁 우물에서 아둘람 굴까지 지도' },
      el('img', { class: 'table-art', src: art, draggable: 'false', alt: '베들레헴 성문 곁 우물과 언덕길, 아둘람 굴 산성 삽화' }),
      trail, pins);

    board.addEventListener('keydown', event => {
      const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      const index = pins.indexOf(event.target);
      if (!delta || index < 0 || run.shots.length === stops.length) return;
      event.preventDefault();
      moveTo(index + delta);
      pins[run.focus].focus();
    });

    const move = el('button', { type: 'button', class: 'btn plain', 'data-well-action': 'move', on: { click: () => moveTo(run.focus + (run.dir === 'reverse' ? -1 : 1)) } }, '다음 지점 보기');
    const take = el('button', { type: 'button', class: 'btn brass', 'data-well-action': 'take', on: { click: capture } }, '수첩에 담기');
    const controls = el('details', { class: 'well-alt-controls' },
      el('summary', { text: '단추로 지점 고르기' }),
      el('div', { class: 'table-controls' }, move, take));
    const notebook = el('div', { class: 'table-notebook' });
    const legacyEntry = ctx.state.journal && ctx.state.journal.D08;
    const legacyParsed = legacyEntry && legacyEntry.wellPictures ? parseJournalRecord(legacyEntry.wellPictures) : { ordered: false, stops: [] };
    const legacyNotice = (legacyEntry && !legacyParsed.ordered && run.shots.length === 0)
      ? el('p', {
        class: 'well-legacy-note',
        'data-well-legacy-notice': 'true',
        text: legacyParsed.stops.length
          ? '예전 기록에는 확인된 지점 ' + legacyParsed.stops.length + '곳만 있어요. 세 지점을 눌러 새 방문 길을 이을 수 있어요.'
          : '예전 일지에는 방문 순서가 없어요. 세 지점을 눌러 내 길을 새로 이을 수 있어요.'
      })
      : null;
    const title = el('h3', { tabindex: '-1', text: sc.question });
    const question = el('section', { class: 'robe-question table-question' },
      el('span', { class: 'ref', text: sc.ref }), title, el('div', { class: 'choices' }, choices));

    function moveTo(index) {
      run.focus = (index + stops.length) % stops.length;
      ctx.saveState();
      paint();
    }

    function describe() {
      const stop = stops[run.focus];
      const has = run.shots.indexOf(stop.id) !== -1;
      return stop.name + ' (' + stop.ref + ') · ' + (has ? '이미 수첩에 담았어요.' : stop.note);
    }

    function capture() {
      if (run.shots.length === stops.length) return;
      const stop = stops[run.focus];
      if (run.shots.indexOf(stop.id) !== -1) {
        ctx.saveState();
        paint();
        feedback.textContent = stop.name + ' · 이미 수첩에 담았어요. 다른 지점을 골라 보세요.';
        return;
      }
      run.shots.push(stop.id);
      drawTrail(trail, run.shots);
      ctx.saveState();
      paint();
      if (run.shots.length === stops.length) {
        feedback.textContent = '세 장면을 모두 담았어요. 이제 세 사람이 가져온 것을 골라요.';
        title.focus();
      } else {
        feedback.textContent = run.shots.length + '번째 · ' + stop.name + '. ' + stop.note;
      }
    }

    function paint() {
      const solved = run.shots.length === stops.length;
      count.textContent = run.shots.length + ' / ' + stops.length + '곳';
      controls.hidden = solved;
      question.hidden = !solved;
      if (legacyNotice) legacyNotice.hidden = run.shots.length > 0;
      pins.forEach((pin, idx) => {
        const stop = stops[idx];
        const order = run.shots.indexOf(stop.id);
        const done = order !== -1;
        pin.classList.toggle('active', !solved && run.focus === idx);
        pin.classList.toggle('collected', done);
        pin.disabled = solved;
        pin.setAttribute('aria-pressed', String(done));
        pin.setAttribute('aria-label', stop.name + ' (' + stop.ref + ')' + (done ? ' · ' + (order + 1) + '번째 기록' : ''));
        pin.firstElementChild.textContent = done ? String(order + 1) : '';
      });
      notebook.replaceChildren(collection(el, run.shots));
      if (!solved) feedback.textContent = describe();
    }

    const movie = el('video', { src: 'media/well-trail.mp4', poster: art, controls: true, muted: true,
      playsinline: true, preload: 'none', 'aria-label': '베들레헴 우물에서 아둘람 굴까지 세 곳을 살펴보는 자막 영상' });
    const film = el('details', { class: 'lookout-film' }, el('summary', { text: '우물 길 영상 보기' }), movie);
    film.addEventListener('toggle', () => { if (!film.open) movie.pause(); });

    paint();
    return el('section', { class: 'table-panel well-panel', 'data-field': 'D08' },
      el('header', { class: 'table-heading' },
        el('div', {}, el('h2', { text: '우물 길 수첩' }),
          el('small', { text: '세 곳을 눌러 내가 살펴본 길을 이어요.' })),
        count),
      board,
      el('div', { class: 'table-side' }, notebook, feedback, legacyNotice, controls, question),
      film);
  }

  window.BO_DAVID.wellTrail = { restore, next, render, journal };
})();
