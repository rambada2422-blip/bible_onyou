/* D03 · 겉옷 그림 맞추기 */
(function () {
  'use strict';

  const layouts = [[0, 3, 2, 1], [2, 0, 1, 3], [1, 2, 3, 0], [3, 1, 0, 2]];
  const corners = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래'];
  const picture = 'media/robe-gift.webp';
  const description = '요나단이 내민 푸른 겉옷을 다윗이 두 손으로 받는 그림';

  function seamAxis(a, b) {
    const low = Math.min(a, b), high = Math.max(a, b);
    if ((low === 0 && high === 1) || (low === 2 && high === 3)) return 'vertical';
    if ((low === 0 && high === 2) || (low === 1 && high === 3)) return 'horizontal';
    return '';
  }

  function restore(raw) {
    raw = raw || {};
    const layout = Number.isInteger(raw.layout) && layouts[raw.layout] ? raw.layout : 0;
    const valid = Array.isArray(raw.turns) && raw.turns.length === 4 &&
      raw.turns.every(n => Number.isInteger(n) && n >= 0 && n < 4);
    const turns = valid ? raw.turns.slice() : layouts[layout].slice();
    const dir = raw.dir === -1 ? -1 : 1;
    const rawSeam = raw.seam && typeof raw.seam === 'object' ? raw.seam : {};
    const picks = [];
    for (const n of Array.isArray(rawSeam.picks) ? rawSeam.picks : []) {
      if (Number.isInteger(n) && n >= 0 && n < 4 && !picks.includes(n) && picks.length < 2) picks.push(n);
    }
    const open = rawSeam.open === true && picks.length === 2 && Boolean(seamAxis(picks[0], picks[1])) && !turns.every(n => n === 0);
    const sorted = open ? [Math.min(picks[0], picks[1]), Math.max(picks[0], picks[1])] : picks;
    const target = open && sorted.includes(rawSeam.target)
      ? rawSeam.target
      : (open ? (turns[sorted[1]] !== 0 ? sorted[1] : sorted[0]) : -1);
    return {
      layout,
      turns,
      dir,
      seam: { open, picks: sorted, target },
      finished: raw.finished === true && turns.every(n => n === 0)
    };
  }

  function next(run) {
    return restore({ layout: (run.layout + 1) % layouts.length, dir: run && run.dir === -1 ? -1 : 1 });
  }

  function journalPicture(el) {
    return el('details', { class: 'robe-keepsake' },
      el('summary', { text: '내가 맞춘 겉옷 그림 펼치기' }),
      el('img', { src: picture, alt: description, loading: 'lazy' }));
  }

  function render(ctx, sc, choices) {
    const el = ctx.el, run = ctx.state.robe;
    if (run.dir !== -1 && run.dir !== 1) run.dir = 1;
    let comparing = false;
    let statusOverride = '';
    // Keep continuous visual rotation angles for both clockwise (+90) and counterclockwise (-90).
    const angles = run.turns.map(n => n * 90);
    const count = el('span', { class: 'robe-count' });
    const notice = el('p', { class: 'field-feedback', role: 'status', 'aria-atomic': 'true' });

    const dirLeft = el('button', {
      type: 'button',
      class: 'robe-dir-btn',
      'data-robe-dir': '-1',
      'aria-pressed': String(run.dir === -1),
      on: { click: () => setDir(-1) }
    }, '↺ 왼쪽 90°');
    const dirRight = el('button', {
      type: 'button',
      class: 'robe-dir-btn',
      'data-robe-dir': '1',
      'aria-pressed': String(run.dir === 1),
      on: { click: () => setDir(1) }
    }, '↻ 오른쪽 90°');
    const dirBar = el('div', { class: 'robe-dir-bar', role: 'group', 'aria-label': '조각 돌리는 방향' }, dirLeft, dirRight);

    const compare = el('button', { type: 'button', class: 'robe-compare', on: { click: () => {
      comparing = !comparing;
      statusOverride = '';
      paint();
    } } });

    const gestureState = { active: null, suppressUntil: 0 };

    const tiles = corners.map((corner, i) => {
      const tile = el('button', {
        type: 'button',
        class: 'robe-piece',
        'data-robe-piece': String(i),
        on: {
          click: () => {
            if (Date.now() < gestureState.suppressUntil) return;
            turn(i, run.dir);
          }
        }
      },
        el('span', { class: 'robe-fragment', 'aria-hidden': 'true' }),
        el('span', { class: 'robe-mark', 'aria-hidden': 'true' }));

      tile.addEventListener('keydown', ev => {
        if (comparing || run.turns[i] === 0) return;
        if (ev.key === 'ArrowLeft' || ev.key === '[') {
          ev.preventDefault();
          turn(i, -1);
        } else if (ev.key === 'ArrowRight' || ev.key === ']') {
          ev.preventDefault();
          turn(i, 1);
        }
      });

      tile.addEventListener('touchmove', ev => {
        const g = gestureState.active;
        if (g && g.index === i && g.horizontal && ev.cancelable) ev.preventDefault();
      }, { passive: false });

      tile.addEventListener('pointerdown', ev => {
        if (!ev.isPrimary || ev.button !== 0 || comparing || run.turns[i] === 0) return;
        gestureState.active = {
          index: i,
          id: ev.pointerId,
          startX: ev.clientX,
          startY: ev.clientY,
          moved: false,
          horizontal: false,
          preview: 0,
          cancelled: false
        };
        if (typeof tile.setPointerCapture === 'function') {
          try { tile.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        }
      });

      tile.addEventListener('pointermove', ev => {
        const g = gestureState.active;
        if (!g || g.index !== i || g.id !== ev.pointerId) return;
        const dx = ev.clientX - g.startX;
        const dy = ev.clientY - g.startY;
        if (Math.hypot(dx, dy) > 10) g.moved = true;
        if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) g.horizontal = true;
        const rect = tile.getBoundingClientRect();
        const outside = ev.clientX < rect.left - 24 || ev.clientX > rect.right + 24 ||
          ev.clientY < rect.top - 24 || ev.clientY > rect.bottom + 24;
        if (outside) {
          g.cancelled = true;
          g.preview = 0;
          tile.classList.remove('swiping-left', 'swiping-right');
          tile.firstChild.style.transform = 'rotate(' + angles[i] + 'deg)';
          return;
        }
        g.cancelled = false;
        if (dx <= -22 && Math.abs(dx) >= Math.abs(dy)) {
          g.preview = -1;
          tile.classList.add('swiping-left');
          tile.classList.remove('swiping-right');
          tile.firstChild.style.transform = 'rotate(' + (angles[i] - 32) + 'deg)';
        } else if (dx >= 22 && Math.abs(dx) >= Math.abs(dy)) {
          g.preview = 1;
          tile.classList.add('swiping-right');
          tile.classList.remove('swiping-left');
          tile.firstChild.style.transform = 'rotate(' + (angles[i] + 32) + 'deg)';
        } else {
          g.preview = 0;
          tile.classList.remove('swiping-left', 'swiping-right');
          tile.firstChild.style.transform = 'rotate(' + angles[i] + 'deg)';
        }
      });

      function endGesture(commit) {
        const g = gestureState.active;
        if (!g || g.index !== i) return;
        gestureState.active = null;
        tile.classList.remove('swiping-left', 'swiping-right');
        tile.firstChild.style.transform = 'rotate(' + angles[i] + 'deg)';
        if (!g.moved) return;
        gestureState.suppressUntil = Date.now() + 350;
        if (commit && !g.cancelled && g.preview !== 0) {
          turn(i, g.preview);
        } else {
          statusOverride = corners[i] + ' 조각 돌리기를 취소했어요.';
          board.setAttribute('data-robe-last-action', 'cancel');
          paint();
        }
      }

      tile.addEventListener('pointerup', ev => {
        const g = gestureState.active;
        if (!g || g.index !== i || g.id !== ev.pointerId) return;
        endGesture(true);
      });
      tile.addEventListener('pointercancel', ev => {
        const g = gestureState.active;
        if (!g || g.index !== i || g.id !== ev.pointerId) return;
        endGesture(false);
      });
      tile.addEventListener('lostpointercapture', () => {
        const g = gestureState.active;
        if (g && g.index === i) endGesture(false);
      });

      return tile;
    });

    if (!run.seam || typeof run.seam !== 'object') run.seam = { open: false, picks: [], target: -1 };
    let seamNotice = '';

    const reference = el('img', { class: 'robe-reference', src: picture, alt: description });
    const board = el('div', { class: 'robe-board', role: 'group', 'aria-label': '겉옷 그림 네 조각' }, tiles, reference);
    const questionTitle = el('h3', { tabindex: '-1', text: sc.question });

    // Hugh's seam loupe: magnify the touching edges of two adjacent puzzle pieces side-by-side.
    const seamHeading = el('strong', { class: 'robe-seam-title', text: '휴의 경계 관찰 창' });
    const seamStatus = el('p', { class: 'robe-seam-status', 'data-robe-seam-status': '', role: 'status', 'aria-atomic': 'true' });
    const seamPickBtns = corners.map((name, i) => el('button', {
      type: 'button',
      class: 'robe-seam-pick',
      'data-seam-pick': String(i),
      'aria-pressed': 'false',
      on: { click: () => pickSeamPiece(i) }
    }, name));
    const seamPickBar = el('div', { class: 'robe-seam-picks', role: 'group', 'aria-label': '경계를 볼 이웃한 두 조각 고르기' }, seamPickBtns);

    const seamTileA = el('span', { class: 'robe-seam-tile', 'aria-hidden': 'true' });
    const seamTileB = el('span', { class: 'robe-seam-tile', 'aria-hidden': 'true' });
    const seamSlotA = el('div', { class: 'robe-seam-slot seam-slot-a', 'data-seam-slot-pos': 'a' }, seamTileA);
    const seamSlotB = el('div', { class: 'robe-seam-slot seam-slot-b', 'data-seam-slot-pos': 'b' }, seamTileB);
    const seamView = el('div', {
      class: 'robe-seam-view',
      'data-seam-view': '',
      tabindex: '0',
      role: 'region',
      'aria-label': '확대한 두 조각의 맞닿은 경계. 좌우 방향키로 고른 조각을 돌리고 ESC로 판으로 돌아가요.'
    }, seamSlotA, seamSlotB, el('span', { class: 'robe-seam-line', 'aria-hidden': 'true' }));
    seamView.addEventListener('keydown', ev => {
      if (!run.seam.open) return;
      if (ev.key === 'ArrowLeft' || ev.key === '[') {
        ev.preventDefault();
        rotateSeamTarget(-1);
      } else if (ev.key === 'ArrowRight' || ev.key === ']') {
        ev.preventDefault();
        rotateSeamTarget(1);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        closeSeam();
      }
    });

    const seamFocusA = el('button', {
      type: 'button',
      class: 'robe-seam-focus',
      'data-seam-focus': 'a',
      on: { click: () => setSeamTargetIndex(0) }
    });
    const seamFocusB = el('button', {
      type: 'button',
      class: 'robe-seam-focus',
      'data-seam-focus': 'b',
      on: { click: () => setSeamTargetIndex(1) }
    });
    const seamFocusBar = el('div', { class: 'robe-seam-focus-bar', role: 'group', 'aria-label': '돌릴 조각 고르기' }, seamFocusA, seamFocusB);

    const seamRotLeft = el('button', {
      type: 'button',
      class: 'btn plain robe-seam-rot',
      'data-seam-rotate': '-1',
      on: { click: () => rotateSeamTarget(-1) }
    }, '↺ 왼쪽 90°');
    const seamRotRight = el('button', {
      type: 'button',
      class: 'btn brass robe-seam-rot',
      'data-seam-rotate': '1',
      on: { click: () => rotateSeamTarget(1) }
    }, '↻ 오른쪽 90°');
    const seamRotBar = el('div', { class: 'robe-seam-rot-bar' }, seamRotLeft, seamRotRight);

    const seamCloseBtn = el('button', {
      type: 'button',
      class: 'btn plain robe-seam-close',
      'data-seam-close': '',
      on: { click: closeSeam }
    }, '원래 판으로 돌아가기');

    const seamStage = el('div', { class: 'robe-seam-stage', 'data-robe-seam-stage': '', hidden: true },
      seamView, seamFocusBar, seamRotBar, seamCloseBtn);
    const seamPanel = el('section', { class: 'robe-seam-panel', 'data-robe-seam': '' },
      seamHeading, seamPickBar, seamStatus, seamStage);

    const controls = el('div', { class: 'robe-tools' }, notice, dirBar, compare, seamPanel);
    const question = el('section', { class: 'robe-question' }, el('span', { class: 'ref', text: sc.ref }),
      questionTitle, el('div', { class: 'choices' }, choices));

    function setDir(dir) {
      if (comparing) return;
      run.dir = dir === -1 ? -1 : 1;
      statusOverride = run.dir === -1
        ? '왼쪽 90도 돌리기예요. 조각을 누르거나 왼쪽·오른쪽으로 밀어 보세요.'
        : '오른쪽 90도 돌리기예요. 조각을 누르거나 왼쪽·오른쪽으로 밀어 보세요.';
      ctx.saveState();
      paint();
    }

    function pickSeamPiece(index) {
      if (comparing || run.turns.every(n => n === 0)) return;
      seamNotice = '';
      const picks = run.seam.picks.slice();
      if (picks.length === 0) {
        run.seam.picks = [index];
        run.seam.open = false;
        run.seam.target = -1;
      } else if (picks.length === 1) {
        if (picks[0] === index) {
          run.seam.picks = [];
          run.seam.open = false;
          run.seam.target = -1;
        } else {
          const axis = seamAxis(picks[0], index);
          if (!axis) {
            // Non-adjacent diagonal pieces: warn and keep first pick so user can pick an adjacent piece immediately.
            seamNotice = corners[picks[0]] + '과 ' + corners[index] + ' 조각은 서로 붙어 있지 않아요. 옆이나 위아래로 맞닿은 조각을 골라 보세요.';
            seamPanel.setAttribute('data-seam-state', 'non-adjacent');
            run.seam.open = false;
            run.seam.target = -1;
          } else {
            const pair = [Math.min(picks[0], index), Math.max(picks[0], index)];
            run.seam.picks = pair;
            run.seam.open = true;
            run.seam.target = run.turns[pair[1]] !== 0 ? pair[1] : pair[0];
          }
        }
      } else {
        // Already had 2 pieces selected -> start a fresh first pick so user can switch seams smoothly.
        run.seam.picks = [index];
        run.seam.open = false;
        run.seam.target = -1;
      }
      ctx.saveState();
      paint();
    }

    function setSeamTargetIndex(slotIdx) {
      if (!run.seam.open || run.seam.picks.length !== 2) return;
      run.seam.target = run.seam.picks[slotIdx];
      seamNotice = '';
      ctx.saveState();
      paint();
    }

    function rotateSeamTarget(delta) {
      if (!run.seam.open || run.seam.target < 0) return;
      if (run.turns[run.seam.target] === 0) {
        seamNotice = corners[run.seam.target] + ' 조각은 이미 맞춰졌어요. 맞은편 조각을 고르거나 다른 경계를 살펴봐요.';
        paint();
        return;
      }
      seamNotice = '';
      turn(run.seam.target, delta);
    }

    function closeSeam() {
      run.seam.open = false;
      seamNotice = '';
      ctx.saveState();
      paint();
      const focusable = tiles.find((_, idx) => run.turns[idx] !== 0) || tiles[0];
      if (focusable && !focusable.hidden) focusable.focus({ preventScroll: true });
    }

    function paintSeam(solved) {
      seamPanel.hidden = solved || comparing;
      if (solved) {
        run.seam.open = false;
        return;
      }
      const picks = run.seam.picks || [];
      seamPickBtns.forEach((btn, i) => {
        const picked = picks.includes(i);
        btn.classList.toggle('picked', picked);
        btn.setAttribute('aria-pressed', String(picked));
      });

      const validOpen = run.seam.open && picks.length === 2 && Boolean(seamAxis(picks[0], picks[1]));
      seamStage.hidden = !validOpen;

      if (!validOpen) {
        if (!seamNotice) {
          seamPanel.setAttribute('data-seam-state', picks.length === 1 ? 'pick-second' : 'idle');
          seamStatus.textContent = picks.length === 1
            ? corners[picks[0]] + ' 조각을 골랐어요. 옆이나 위아래로 맞닿은 조각 하나를 더 고르세요.'
            : '이웃한 두 조각을 고르면 맞닿은 경계를 크게 확대해 볼 수 있어요.';
        } else {
          seamStatus.textContent = seamNotice;
        }
        seamView.removeAttribute('data-seam-axis');
        seamView.removeAttribute('data-seam-pair');
        return;
      }

      const [a, b] = [Math.min(picks[0], picks[1]), Math.max(picks[0], picks[1])];
      const axis = seamAxis(a, b);
      if (run.seam.target !== a && run.seam.target !== b) {
        run.seam.target = run.turns[b] !== 0 ? b : a;
      }
      const target = run.seam.target;
      const bothMatched = run.turns[a] === 0 && run.turns[b] === 0;

      seamPanel.setAttribute('data-seam-state', bothMatched ? 'aligned' : 'open');
      seamView.setAttribute('data-seam-axis', axis);
      seamView.setAttribute('data-seam-pair', a + ',' + b);
      seamView.setAttribute('data-seam-target', String(target));

      seamSlotA.setAttribute('data-seam-piece', String(a));
      seamSlotA.setAttribute('data-seam-turn', String(run.turns[a]));
      seamSlotA.classList.toggle('active', target === a);
      seamTileA.setAttribute('data-piece', String(a));
      seamTileA.style.transform = 'rotate(' + angles[a] + 'deg)';

      seamSlotB.setAttribute('data-seam-piece', String(b));
      seamSlotB.setAttribute('data-seam-turn', String(run.turns[b]));
      seamSlotB.classList.toggle('active', target === b);
      seamTileB.setAttribute('data-piece', String(b));
      seamTileB.style.transform = 'rotate(' + angles[b] + 'deg)';

      seamFocusA.textContent = corners[a] + (run.turns[a] === 0 ? ' ✓' : ' · ' + (run.turns[a] * 90) + '°');
      seamFocusA.classList.toggle('active', target === a);
      seamFocusA.setAttribute('aria-pressed', String(target === a));
      seamFocusB.textContent = corners[b] + (run.turns[b] === 0 ? ' ✓' : ' · ' + (run.turns[b] * 90) + '°');
      seamFocusB.classList.toggle('active', target === b);
      seamFocusB.setAttribute('aria-pressed', String(target === b));

      const targetLocked = run.turns[target] === 0;
      seamRotLeft.disabled = targetLocked;
      seamRotRight.disabled = targetLocked;

      if (seamNotice) {
        seamStatus.textContent = seamNotice;
      } else if (bothMatched) {
        seamStatus.textContent = corners[a] + '과 ' + corners[b] + '의 경계 무늬가 이어졌어요! 다른 이웃 조각을 골라 보세요.';
      } else if (targetLocked) {
        seamStatus.textContent = corners[target] + ' 조각은 맞춰졌어요. 맞은편 조각을 눌러 돌려 보세요.';
      } else {
        const axisLabel = axis === 'vertical' ? '세로 경계' : '가로 경계';
        seamStatus.textContent = axisLabel + ' 확대 중 · ' + corners[target] + ' 조각을 왼쪽·오른쪽으로 돌려 무늬가 이어지는지 살펴봐요.';
      }
    }

    function paint(lastPiece) {
      const matched = run.turns.filter(n => n === 0).length;
      const solved = matched === 4;
      const dirWord = run.dir === -1 ? '왼쪽으로 돌리기' : '오른쪽으로 돌리기';
      const dirGlyph = run.dir === -1 ? '↺' : '↻';
      board.classList.toggle('assembled', solved);
      board.setAttribute('data-robe-dir-mode', String(run.dir));
      controls.classList.toggle('complete', solved);
      reference.hidden = !(comparing || solved);
      dirBar.hidden = solved || comparing;
      dirLeft.setAttribute('aria-pressed', String(run.dir === -1));
      dirRight.setAttribute('aria-pressed', String(run.dir === 1));
      tiles.forEach((tile, i) => {
        const locked = run.turns[i] === 0;
        tile.firstChild.style.transform = 'rotate(' + angles[i] + 'deg)';
        tile.lastChild.textContent = locked ? '✓' : dirGlyph;
        const instruction = locked ? '맞췄어요' : (run.turns[i] * 90) + '도 · ' + dirWord;
        tile.setAttribute('aria-label', corners[i] + ' 조각 · ' + instruction);
        tile.setAttribute('aria-disabled', String(locked || comparing));
        tile.setAttribute('data-robe-turn', String(run.turns[i]));
        tile.setAttribute('data-robe-angle', String(angles[i]));
        tile.hidden = comparing || solved;
      });
      count.textContent = matched + ' / 4';
      compare.hidden = solved;
      compare.setAttribute('aria-pressed', String(comparing));
      compare.textContent = comparing ? '조각으로 돌아가기' : '완성 그림 보기';
      question.hidden = !solved;
      notice.textContent = solved ? '네 조각을 모두 맞췄어요. 이제 성경 물음을 풀어요.' :
        comparing ? '완성 그림을 보고 겉옷의 무늬가 이어지는 곳을 찾아요.' :
        statusOverride ? statusOverride :
        Number.isInteger(lastPiece) && run.turns[lastPiece] === 0 ? corners[lastPiece] + ' 조각을 맞췄어요. 남은 조각을 돌려 봐요.' :
        '조각을 눌러 돌리거나 좌우로 밀어 원하는 쪽으로 90도 맞춰요.';
      paintSeam(solved);
    }

    function turn(i, delta) {
      if (comparing || run.turns[i] === 0) return;
      const step = delta === -1 ? -1 : 1;
      statusOverride = '';
      run.turns[i] = (run.turns[i] + step + 4) % 4;
      angles[i] += step * 90;
      board.setAttribute('data-robe-last-action', step === -1 ? 'ccw' : 'cw');
      if (run.turns.every(n => n === 0)) run.seam.open = false;
      ctx.saveState();
      paint(i);
      if (!question.hidden) questionTitle.focus({ preventScroll: true });
    }

    const video = el('video', { controls: true, playsinline: true, muted: true, preload: 'none',
      poster: picture, src: 'media/robe-puzzle.mp4', 'aria-label': '네 조각이 돌아가 겉옷 그림이 되는 무음 영상' });
    const film = el('details', { class: 'lookout-film' }, el('summary', { text: '조각이 맞춰지는 영상 보기' }), video);
    film.addEventListener('toggle', () => { if (!film.open) video.pause(); });
    paint();
    return el('section', { class: 'robe-panel', 'data-field': 'D03' },
      el('header', { class: 'robe-heading' }, el('h2', { text: '겉옷 그림 맞추기' }),
        el('small', { text: '탐험대 이야기' }), count),
      board, el('div', { class: 'robe-sidebar' }, controls, question), film);
  }

  window.BO_DAVID.robe = { restore, next, render, journalPicture };
})();
