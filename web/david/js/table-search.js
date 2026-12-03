/* D07 왕의 식탁 · 삽화에서 내가 고른 부분을 수첩에 담는다. */
(function () {
  'use strict';
  const art = 'media/royal-table.webp';
  // Positions are percentages of the uncropped 3:2 painting.
  const details = [
    { id: 'bread', name: '둥근 빵', x: 18, y: 67, rx: 12, ry: 8 },
    { id: 'grapes', name: '포도 그릇', x: 77, y: 65, rx: 9, ry: 9 },
    { id: 'cloth', name: '줄무늬 천', x: 49, y: 83, rx: 18, ry: 14 }
  ];

  function coordinate(value, fallback) {
    return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : fallback;
  }
  function underLens(x, y) {
    return details.find(d => ((x - d.x) / d.rx) ** 2 + ((y - d.y) / d.ry) ** 2 <= 1);
  }
  function restore(raw) {
    raw = raw || {};
    const shots = [];
    for (const shot of Array.isArray(raw.shots) ? raw.shots : []) {
      if (!shot || !Number.isFinite(shot.x) || !Number.isFinite(shot.y)) continue;
      const x = coordinate(shot.x), y = coordinate(shot.y), detail = underLens(x, y);
      if (detail && detail.id === shot.id && !shots.some(s => s.id === shot.id)) shots.push({ id: shot.id, x, y });
    }
    const rawRevisit = raw.revisit && typeof raw.revisit === 'object' ? raw.revisit : {};
    const pair = [];
    for (const id of Array.isArray(rawRevisit.pair) ? rawRevisit.pair : []) {
      if (details.some(d => d.id === id) && !pair.includes(id) && pair.length < 2) pair.push(id);
    }
    const active = pair.length === 2 && rawRevisit.active === 1 ? 1 : 0;
    const rawMap = raw.mapQuiz && typeof raw.mapQuiz === 'object' ? raw.mapQuiz : {};
    const mapTargetId = details.some(d => d.id === rawMap.targetId) ? rawMap.targetId : '';
    const mapQuiz = {
      active: rawMap.active === true && Boolean(mapTargetId),
      targetId: mapTargetId,
      tx: coordinate(rawMap.tx, 50),
      ty: coordinate(rawMap.ty, 50),
      gx: coordinate(rawMap.gx, 50),
      gy: coordinate(rawMap.gy, 28),
      result: rawMap.result === 'hit' || rawMap.result === 'miss' ? rawMap.result : ''
    };
    return {
      x: coordinate(raw.x, 50),
      y: coordinate(raw.y, 47),
      shots,
      revisit: { pair, active },
      mapQuiz,
      finished: raw.finished === true && shots.length === details.length
    };
  }

  function position(node, x, y) {
    node.style.setProperty('--table-x', x + '%');
    node.style.setProperty('--table-y', y + '%');
  }
  function detailName(id) {
    const found = details.find(d => d.id === id);
    return found ? found.name : id;
  }
  function collection(el, shots) {
    const order = shots.map(shot => details.find(d => d.id === shot.id))
      .concat(details.filter(d => !shots.some(s => s.id === d.id)));
    return el('ol', { class: 'table-collection', 'aria-label': '그림 수첩' }, order.map((detail, i) => {
      const shot = shots[i];
      const tile = el('li', { class: shot ? 'collected' : '' },
        shot ? el('span', { class: 'table-crop' }, el('img', { src: art, alt: '' })) : null,
        el('span', { class: 'table-caption', text: (shot ? (i + 1) + '. ' : '') + detail.name }));
      if (shot) position(tile, shot.x, shot.y);
      return tile;
    }));
  }
  function journal(el, rawShots) {
    const { shots } = restore({ shots: rawShots });
    if (!shots.length) return null;
    if (shots.length === details.length) {
      return el('details', { class: 'table-keepsake' },
        el('summary', { text: '내가 담은 식탁 그림 세 장' }),
        collection(el, shots));
    }
    return el('details', { class: 'table-keepsake', 'data-table-partial': 'true' },
      el('summary', { text: '내가 담은 식탁 그림 ' + shots.length + '장' }),
      collection(el, shots),
      el('p', { class: 'table-partial-note', text: '사진이 ' + shots.length + '장뿐이라 한 장 더 담으면 두 곳을 번갈아 볼 수 있어요.' }));
  }

  function render(ctx, sc, choices) {
    const el = ctx.el, run = ctx.state.tableSearch;
    if (!run.revisit || !Array.isArray(run.revisit.pair)) run.revisit = { pair: [], active: 0 };
    if (!run.mapQuiz || typeof run.mapQuiz !== 'object') {
      run.mapQuiz = { active: false, targetId: '', tx: 50, ty: 50, gx: 50, gy: 28, result: '' };
    }

    const count = el('span', { class: 'table-count' });
    const feedback = el('p', { class: 'field-feedback', role: 'status', 'aria-atomic': 'true' });
    const board = el('button', { type: 'button', class: 'table-board',
      'aria-label': '식탁 그림 돋보기. 방향키로 움직이고 엔터로 수첩에 담아요.' },
      el('img', { class: 'table-art', src: art, draggable: 'false', alt: '다윗과 므비보셋이 식탁에 마주 앉은 삽화' }),
      el('span', { class: 'table-zoom', 'aria-hidden': 'true' }, el('img', { src: art, alt: '', draggable: 'false' })),
      el('span', { class: 'table-ring', 'aria-hidden': 'true' }));
    const take = el('button', { type: 'button', class: 'btn brass', 'data-table-action': 'take', on: { click: capture } }, '수첩에 담기');
    const move = el('button', { type: 'button', class: 'btn plain', 'data-table-action': 'move', on: { click: () => {
      const index = details.indexOf(underLens(run.x, run.y));
      const next = details[(index + 1) % details.length];
      locate(next.x, next.y);
      settle();
    } } }, '자리 바꾸기');
    const controls = el('div', { class: 'table-controls' }, move, take);
    const notebook = el('div', { class: 'table-notebook' });

    // Two-photo revisit bar: lets player pick two captured photos and hop the magnifier between them.
    const revisitPicks = el('div', { class: 'table-revisit-picks', role: 'group', 'aria-label': '다시 볼 사진 고르기' });
    const revisitStatus = el('p', { class: 'table-revisit-status', role: 'status', 'aria-atomic': 'true' });
    const swapBtn = el('button', {
      type: 'button',
      class: 'btn brass table-revisit-btn',
      'data-table-action': 'swap',
      on: { click: swapRevisit }
    }, '두 자리 번갈아 보기');
    const clearPairBtn = el('button', {
      type: 'button',
      class: 'btn plain table-revisit-btn',
      'data-table-action': 'clear-pair',
      on: { click: clearRevisit }
    }, '선택 비우기');
    const revisitActions = el('div', { class: 'table-revisit-actions' }, swapBtn, clearPairBtn);
    const revisitHeading = el('strong', { class: 'table-revisit-title', text: '내가 찍은 두 곳으로 돌아가기' });
    const revisitPanel = el('section', { class: 'table-revisit', 'data-table-revisit': '', hidden: true },
      revisitHeading, revisitPicks, revisitStatus, revisitActions);

    // Photo-to-original-spot challenge: hand one captured photo to another player (or play solo)
    // and slide an empty observation frame over the full painting to match its original spot.
    const mapHeading = el('strong', { class: 'table-map-title', text: '사진 한 장으로 원래 자리 찾기' });
    const mapIntro = el('p', { class: 'table-map-intro', text: '찍어 둔 사진 한 장을 골라 건네면, 받는 이가 빈 관찰 테두리를 옮겨 원래 자리를 찾아요.' });
    const mapPicks = el('div', { class: 'table-map-picks', role: 'group', 'aria-label': '건넬 사진 고르기' });
    const mapBoard = el('button', {
      type: 'button',
      class: 'table-map-board',
      'data-table-map-board': '',
      'aria-label': '원래 자리 찾기 판. 방향키로 빈 관찰 테두리를 옮기고 엔터로 답을 확정해요.'
    },
      el('img', { class: 'table-art', src: art, draggable: 'false', alt: '다윗과 므비보셋이 마주 앉은 원본 식탁 삽화' }),
      el('span', { class: 'table-map-frame', 'data-table-map-frame': '', 'aria-hidden': 'true' })
    );
    const mapTargetCard = el('div', { class: 'table-map-card', 'data-table-map-target': '' },
      el('span', { class: 'table-map-crop' }, el('img', { src: art, alt: '건네받은 잘린 사진', draggable: 'false' })),
      el('span', { class: 'table-map-card-label', text: '건네받은 사진' })
    );
    const mapGuessCard = el('div', { class: 'table-map-card', 'data-table-map-guess': '' },
      el('span', { class: 'table-map-crop' }, el('img', { src: art, alt: '관찰 테두리 안의 그림', draggable: 'false' })),
      el('span', { class: 'table-map-card-label', text: '내가 고른 자리' })
    );
    const mapCompare = el('div', { class: 'table-map-compare', 'data-table-map-compare': '' }, mapTargetCard, mapGuessCard);
    const mapNudge = el('div', { class: 'table-map-nudge', role: 'group', 'aria-label': '관찰 테두리 옮기기' },
      el('button', { type: 'button', class: 'btn plain table-map-nudge-btn', 'data-table-map-nudge': 'left', on: { click: () => nudgeMap(-5, 0) } }, '◀ 왼쪽'),
      el('button', { type: 'button', class: 'btn plain table-map-nudge-btn', 'data-table-map-nudge': 'up', on: { click: () => nudgeMap(0, -5) } }, '▲ 위'),
      el('button', { type: 'button', class: 'btn plain table-map-nudge-btn', 'data-table-map-nudge': 'down', on: { click: () => nudgeMap(0, 5) } }, '▼ 아래'),
      el('button', { type: 'button', class: 'btn plain table-map-nudge-btn', 'data-table-map-nudge': 'right', on: { click: () => nudgeMap(5, 0) } }, '오른쪽 ▶')
    );
    const mapStatus = el('p', { class: 'table-map-status', 'data-table-map-status': '', role: 'status', 'aria-atomic': 'true' });
    const mapConfirmBtn = el('button', {
      type: 'button',
      class: 'btn brass table-map-btn',
      'data-table-map-confirm': '',
      on: { click: confirmMapGuess }
    }, '이 자리로 확정');
    const mapCloseBtn = el('button', {
      type: 'button',
      class: 'btn plain table-map-btn',
      'data-table-map-close': '',
      on: { click: closeMapQuiz }
    }, '식탁 보기로 돌아가기');
    const mapActions = el('div', { class: 'table-map-actions' }, mapConfirmBtn, mapCloseBtn);
    const mapStage = el('div', { class: 'table-map-stage', 'data-table-map-stage': '', hidden: true },
      mapBoard, mapCompare, mapNudge, mapStatus, mapActions);
    const mapPanel = el('section', { class: 'table-map-panel', 'data-table-map': '', hidden: true },
      mapHeading, mapIntro, mapPicks, mapStage);

    const title = el('h3', { tabindex: '-1', text: sc.question });
    const question = el('section', { class: 'robe-question table-question' },
      el('span', { class: 'ref', text: sc.ref }), title, el('div', { class: 'choices' }, choices));

    let revisitWarning = '';

    function legacyShots() {
      const saved = ctx.state.journal && ctx.state.journal.D07 && ctx.state.journal.D07.tablePictures;
      return restore({ shots: saved }).shots;
    }

    function revisitSource() {
      if (run.shots.length > 0) return { shots: run.shots, fromJournal: false };
      const old = legacyShots();
      if (old.length > 0) return { shots: old, fromJournal: true };
      return { shots: [], fromJournal: false };
    }

    function locate(x, y) {
      run.x = coordinate(x, run.x); run.y = coordinate(y, run.y);
      position(board, run.x, run.y);
    }
    function describeSpot() {
      const detail = underLens(run.x, run.y);
      if (!detail) return '그림을 누르거나 돋보기를 끌어 세 가지를 찾아요.';
      return detail.name + (run.shots.some(s => s.id === detail.id) ? ' · 이미 수첩에 담았어요.' : ' · 수첩에 담을 수 있어요.');
    }
    function settle() {
      ctx.saveState();
      feedback.textContent = describeSpot();
    }

    function paintRevisit() {
      const { shots: pool, fromJournal } = revisitSource();
      if (!pool.length) {
        revisitPanel.hidden = true;
        board.classList.remove('revisiting');
        return;
      }
      revisitPanel.hidden = false;
      revisitPanel.setAttribute('data-revisit-source', fromJournal ? 'journal' : 'current');
      revisitHeading.textContent = fromJournal ? '예전 일지 사진으로 돌아가기' : '내가 찍은 두 곳으로 돌아가기';

      // Keep only IDs that still exist in the available pool.
      run.revisit.pair = run.revisit.pair.filter(id => pool.some(s => s.id === id)).slice(0, 2);
      if (run.revisit.pair.length < 2) run.revisit.active = 0;

      const pair = run.revisit.pair;
      const activeId = pair.length ? pair[run.revisit.active] : null;
      board.classList.toggle('revisiting', pair.length > 0);

      revisitPicks.replaceChildren(...pool.map((shot, idx) => {
        const orderIndex = pair.indexOf(shot.id);
        const picked = orderIndex >= 0;
        const isCurrent = shot.id === activeId;
        const badge = picked ? (orderIndex === 0 ? '① ' : '② ') : '';
        const btn = el('button', {
          type: 'button',
          class: 'table-pick-btn' + (picked ? ' picked' : '') + (isCurrent ? ' current' : ''),
          'data-table-pick': shot.id,
          'aria-pressed': String(picked),
          on: { click: () => pickRevisit(shot.id) }
        },
          el('span', { class: 'table-pick-crop' }, el('img', { src: art, alt: '' })),
          el('span', { class: 'table-pick-label', text: badge + detailName(shot.id) })
        );
        position(btn, shot.x, shot.y);
        btn.setAttribute('aria-label', (idx + 1) + '번 사진 ' + detailName(shot.id) + (picked ? ' 선택됨' : ' 고르기'));
        return btn;
      }));

      let stateName = 'pick';
      let msg = '';
      if (pool.length < 2) {
        stateName = 'need-more';
        msg = fromJournal
          ? '예전 일지에 사진이 한 장뿐이에요. 식탁에서 한 장 더 담으면 두 곳을 번갈아 볼 수 있어요.'
          : '사진이 한 장뿐이에요. 다른 곳을 한 장 더 담으면 두 자리를 번갈아 볼 수 있어요.';
      } else if (revisitWarning === 'same') {
        stateName = 'same';
        msg = '같은 자리(' + detailName(pair[0]) + ')를 두 번 골랐어요. 다른 사진 한 장을 더 골라 주세요.';
      } else if (pair.length === 0) {
        stateName = 'pick';
        msg = '찍어 둔 사진 두 장을 고르면 실제 식탁의 두 자리에 돋보기가 번갈아 돌아가요.';
      } else if (pair.length === 1) {
        stateName = 'pick-second';
        msg = '첫 번째 자리: ' + detailName(pair[0]) + ' · 다른 사진 한 장을 더 골라요.';
      } else {
        stateName = 'ready';
        msg = detailName(pair[0]) + ' ↔ ' + detailName(pair[1]) + ' · 지금 돋보기: ' + detailName(activeId);
      }

      revisitPanel.setAttribute('data-revisit-state', stateName);
      revisitPanel.setAttribute('data-revisit-pair', pair.join(','));
      revisitPanel.setAttribute('data-revisit-active', activeId || '');
      revisitStatus.textContent = msg;
      swapBtn.disabled = pool.length < 2 || pair.length < 2;
      clearPairBtn.disabled = pair.length === 0;
    }

    function jumpToShot(shot) {
      if (!shot) return;
      locate(shot.x, shot.y);
    }

    function pickRevisit(id) {
      const { shots: pool } = revisitSource();
      const targetShot = pool.find(s => s.id === id);
      if (!targetShot) return;

      revisitWarning = '';
      if (pool.length < 2) {
        run.revisit.pair = [];
        run.revisit.active = 0;
        jumpToShot(targetShot);
        board.classList.add('revisiting');
        ctx.saveState();
        paintRevisit();
        return;
      }

      const pair = run.revisit.pair;
      if (pair.length === 0) {
        run.revisit.pair = [id];
        run.revisit.active = 0;
        jumpToShot(targetShot);
      } else if (pair.length === 1) {
        if (pair[0] === id) {
          revisitWarning = 'same';
          jumpToShot(targetShot);
        } else {
          run.revisit.pair = [pair[0], id];
          run.revisit.active = 1;
          jumpToShot(targetShot);
        }
      } else {
        const idx = pair.indexOf(id);
        if (idx >= 0) {
          run.revisit.active = idx;
          jumpToShot(targetShot);
        } else {
          run.revisit.pair = [pair[1], id];
          run.revisit.active = 1;
          jumpToShot(targetShot);
        }
      }
      ctx.saveState();
      paintRevisit();
    }

    function swapRevisit() {
      const { shots: pool } = revisitSource();
      if (pool.length < 2 || run.revisit.pair.length < 2) return;
      revisitWarning = '';
      run.revisit.active = run.revisit.active === 0 ? 1 : 0;
      const targetId = run.revisit.pair[run.revisit.active];
      jumpToShot(pool.find(s => s.id === targetId));
      ctx.saveState();
      paintRevisit();
    }

    function clearRevisit() {
      revisitWarning = '';
      run.revisit.pair = [];
      run.revisit.active = 0;
      ctx.saveState();
      paintRevisit();
    }

    function applyMapPositions() {
      const mq = run.mapQuiz;
      mapBoard.style.setProperty('--map-x', mq.gx + '%');
      mapBoard.style.setProperty('--map-y', mq.gy + '%');
      position(mapTargetCard, mq.tx, mq.ty);
      position(mapGuessCard, mq.gx, mq.gy);
      mapPanel.setAttribute('data-map-target', mq.active ? mq.targetId : '');
      mapPanel.setAttribute('data-map-target-coords', mq.active ? mq.tx + ',' + mq.ty : '');
      mapPanel.setAttribute('data-map-guess', mq.active ? mq.gx + ',' + mq.gy : '');
      mapPanel.setAttribute('data-map-result', mq.active ? (mq.result || 'seeking') : 'idle');
    }

    function paintMapQuiz() {
      const { shots: pool, fromJournal } = revisitSource();
      if (!pool.length) {
        mapPanel.hidden = true;
        return;
      }
      mapPanel.hidden = false;
      mapPanel.setAttribute('data-map-source', fromJournal ? 'journal' : 'current');
      const mq = run.mapQuiz;
      if (mq.active) {
        const matchedShot = pool.find(s => s.id === mq.targetId);
        if (!matchedShot) {
          mq.active = false;
          mq.targetId = '';
          mq.result = '';
        } else {
          mq.tx = matchedShot.x;
          mq.ty = matchedShot.y;
        }
      }

      mapPicks.replaceChildren(...pool.map((shot, idx) => {
        const isTarget = mq.active && mq.targetId === shot.id;
        const btn = el('button', {
          type: 'button',
          class: 'table-pick-btn table-map-pick-btn' + (isTarget ? ' picked current' : ''),
          'data-table-map-pick': shot.id,
          'aria-pressed': String(isTarget),
          on: { click: () => startMapQuiz(shot) }
        },
          el('span', { class: 'table-pick-crop' }, el('img', { src: art, alt: '' })),
          el('span', { class: 'table-pick-label', text: detailName(shot.id) + (isTarget ? ' 찾는 중' : ' 건네기') })
        );
        position(btn, shot.x, shot.y);
        btn.setAttribute('aria-label', (idx + 1) + '번 사진 ' + detailName(shot.id) + ' 건네어 원래 자리 찾기');
        return btn;
      }));

      mapStage.hidden = !mq.active;
      applyMapPositions();
      if (!mq.active) return;

      mapBoard.setAttribute('aria-valuetext', '빈 관찰 테두리 가로 ' + mq.gx + '%, 세로 ' + mq.gy + '%');
      mapCloseBtn.textContent = run.shots.length === details.length ? '삼하 9장 기록으로 돌아가기' : '식탁 보기로 돌아가기';
      if (mq.result === 'hit') {
        mapStatus.textContent = '원래 자리를 찾았어요! 건네받은 사진(' + detailName(mq.targetId) + ')과 무늬가 딱 맞아요.';
      } else if (mq.result === 'miss') {
        const dx = mq.tx - mq.gx;
        const dy = mq.ty - mq.gy;
        const hints = [];
        if (Math.abs(dx) > 6) hints.push(dx > 0 ? '오른쪽' : '왼쪽');
        if (Math.abs(dy) > 6) hints.push(dy > 0 ? '아래' : '위');
        const dirText = hints.length ? hints.join(' · ') + ' 쪽을 ' : '가까운 무늬를 ';
        mapStatus.textContent = '조금 어긋났어요. 두 그림의 무늬를 대조해 보고 ' + dirText + '다시 놓아 보세요.';
      } else {
        mapStatus.textContent = '빈 관찰 테두리를 옮겨 건네받은 사진과 무늬가 같은 자리를 찾은 뒤 확정하세요.';
      }
    }

    function startMapQuiz(shot) {
      if (!shot) return;
      const mq = run.mapQuiz;
      mq.active = true;
      mq.targetId = shot.id;
      mq.tx = shot.x;
      mq.ty = shot.y;
      mq.gx = shot.x < 50 ? 72 : 28;
      mq.gy = shot.y > 45 ? 26 : 74;
      mq.result = '';
      ctx.saveState();
      paintMapQuiz();
    }

    function moveMapFrame(x, y, persist) {
      const mq = run.mapQuiz;
      if (!mq.active) return;
      mq.gx = coordinate(x, mq.gx);
      mq.gy = coordinate(y, mq.gy);
      if (mq.result === 'miss') mq.result = '';
      applyMapPositions();
      mapBoard.setAttribute('aria-valuetext', '빈 관찰 테두리 가로 ' + mq.gx + '%, 세로 ' + mq.gy + '%');
      if (persist) {
        ctx.saveState();
        paintMapQuiz();
      }
    }

    function nudgeMap(dx, dy) {
      moveMapFrame(run.mapQuiz.gx + dx, run.mapQuiz.gy + dy, true);
    }

    function confirmMapGuess() {
      const mq = run.mapQuiz;
      if (!mq.active) return;
      const dist = Math.hypot(mq.gx - mq.tx, mq.gy - mq.ty);
      mq.result = dist <= 10 ? 'hit' : 'miss';
      ctx.saveState();
      paintMapQuiz();
    }

    function closeMapQuiz() {
      run.mapQuiz.active = false;
      ctx.saveState();
      paintMapQuiz();
      if (!question.hidden) title.focus();
      else board.focus();
    }

    function paintBook() {
      const solved = run.shots.length === details.length;
      count.textContent = run.shots.length + ' / ' + details.length + '장';
      board.disabled = solved;
      controls.hidden = solved;
      question.hidden = !solved;
      notebook.replaceChildren(collection(el, run.shots));
      position(board, run.x, run.y);
      if (solved) feedback.textContent = '세 장을 담았어요. 이제 식탁에 함께한 사람을 찾아요.';
      paintRevisit();
      paintMapQuiz();
    }
    function capture() {
      if (board.disabled) return;
      const detail = underLens(run.x, run.y);
      if (!detail || run.shots.some(s => s.id === detail.id)) {
        feedback.textContent = detail ? describeSpot() : '돋보기 안에 빵, 포도 그릇, 천 중 하나가 보일 때 담아 보세요.';
        return;
      }
      run.shots.push({ id: detail.id, x: run.x, y: run.y });
      revisitWarning = '';
      ctx.saveState();
      feedback.textContent = detail.name + ' 그림을 담았어요.';
      paintBook();
      if (!question.hidden) title.focus();
    }

    let pointer = null;
    function point(event) {
      const rect = board.getBoundingClientRect();
      locate((event.clientX - rect.left) * 100 / rect.width, (event.clientY - rect.top) * 100 / rect.height);
    }
    // This surface consumes touch drags. Keep a fast sweep from suppressing the next button tap.
    board.addEventListener('touchstart', event => {
      if (!board.disabled && event.cancelable) event.preventDefault();
    }, { passive: false });
    board.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      pointer = event.pointerId;
      board.setPointerCapture(pointer);
      point(event);
    });
    board.addEventListener('pointermove', event => { if (pointer === event.pointerId) point(event); });
    board.addEventListener('pointerup', event => {
      if (pointer !== event.pointerId) return;
      point(event);
      pointer = null;
      settle();
    });
    board.addEventListener('lostpointercapture', () => {
      if (pointer !== null) { pointer = null; settle(); }
    });
    const arrows = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] };
    board.addEventListener('keydown', event => {
      const delta = arrows[event.key];
      if (!delta) return;
      event.preventDefault();
      locate(run.x + delta[0], run.y + delta[1]);
      settle();
    });
    board.addEventListener('click', event => { if (event.detail === 0) capture(); });

    let mapPointer = null;
    function mapPoint(event, persist) {
      const rect = mapBoard.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      moveMapFrame(
        (event.clientX - rect.left) * 100 / rect.width,
        (event.clientY - rect.top) * 100 / rect.height,
        persist
      );
    }
    mapBoard.addEventListener('touchstart', event => {
      if (event.cancelable) event.preventDefault();
    }, { passive: false });
    mapBoard.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      mapPointer = event.pointerId;
      try { mapBoard.setPointerCapture(mapPointer); } catch (_) {}
      mapPoint(event, false);
    });
    mapBoard.addEventListener('pointermove', event => {
      if (mapPointer === event.pointerId) mapPoint(event, false);
    });
    mapBoard.addEventListener('pointerup', event => {
      if (mapPointer !== event.pointerId) return;
      mapPointer = null;
      mapPoint(event, true);
    });
    mapBoard.addEventListener('lostpointercapture', () => {
      if (mapPointer !== null) {
        mapPointer = null;
        ctx.saveState();
        paintMapQuiz();
      }
    });
    mapBoard.addEventListener('keydown', event => {
      const delta = arrows[event.key];
      if (!delta) return;
      event.preventDefault();
      const step = event.shiftKey ? 0.4 : 1;
      nudgeMap(Math.round(delta[0] * step), Math.round(delta[1] * step));
    });
    mapBoard.addEventListener('click', event => { if (event.detail === 0) confirmMapGuess(); });

    const movie = el('video', { src: 'media/royal-table.mp4', poster: art, controls: true, muted: true,
      playsinline: true, preload: 'none', 'aria-label': '식탁 그림 세 곳과 두 사람을 살펴보는 자막 영상' });
    const film = el('details', { class: 'lookout-film' }, el('summary', { text: '식탁 그림 영상 보기' }), movie);
    film.addEventListener('toggle', () => { if (!film.open) movie.pause(); });
    feedback.textContent = describeSpot();
    paintBook();
    return el('section', { class: 'table-panel', 'data-field': 'D07' },
      el('header', { class: 'table-heading' }, el('div', {}, el('small', { text: '탐험대 그림 놀이' }),
        el('h2', { text: '왕의 식탁 돋보기' })), count),
      board, el('div', { class: 'table-side' }, notebook, feedback, controls, revisitPanel, mapPanel, question), film);
  }
  window.BO_DAVID.tableSearch = { restore, render, journal };
})();
