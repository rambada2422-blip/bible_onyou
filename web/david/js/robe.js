/* D03 · 겉옷 그림 맞추기 */
(function () {
  'use strict';

  const layouts = [[0, 3, 2, 1], [2, 0, 1, 3], [1, 2, 3, 0], [3, 1, 0, 2]];
  const corners = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래'];
  const picture = 'media/robe-gift.webp';
  const description = '요나단이 내민 푸른 겉옷을 다윗이 두 손으로 받는 그림';

  function restore(raw) {
    raw = raw || {};
    const layout = Number.isInteger(raw.layout) && layouts[raw.layout] ? raw.layout : 0;
    const valid = Array.isArray(raw.turns) && raw.turns.length === 4 &&
      raw.turns.every(n => Number.isInteger(n) && n >= 0 && n < 4);
    const turns = valid ? raw.turns.slice() : layouts[layout].slice();
    const dir = raw.dir === -1 ? -1 : 1;
    return { layout, turns, dir, finished: raw.finished === true && turns.every(n => n === 0) };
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

    const reference = el('img', { class: 'robe-reference', src: picture, alt: description });
    const board = el('div', { class: 'robe-board', role: 'group', 'aria-label': '겉옷 그림 네 조각' }, tiles, reference);
    const questionTitle = el('h3', { tabindex: '-1', text: sc.question });
    const controls = el('div', { class: 'robe-tools' }, notice, dirBar, compare);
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
    }

    function turn(i, delta) {
      if (comparing || run.turns[i] === 0) return;
      const step = delta === -1 ? -1 : 1;
      statusOverride = '';
      run.turns[i] = (run.turns[i] + step + 4) % 4;
      angles[i] += step * 90;
      board.setAttribute('data-robe-last-action', step === -1 ? 'ccw' : 'cw');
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
