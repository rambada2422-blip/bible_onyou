/* D05 · 헤브론 기억 카드 (한 장 남기기 · 내가 꾸며 건네는 기억판) */
(function () {
  'use strict';

  const images = { town: 'media/hebron-town.webp', judah: 'media/hebron-judah.webp', elders: 'media/hebron-elders.webp' };
  const layouts = [
    { picture: ['town', 'judah', 'elders'], clue: ['elders', 'town', 'judah'] },
    { picture: ['elders', 'town', 'judah'], clue: ['town', 'judah', 'elders'] },
    { picture: ['judah', 'elders', 'town'], clue: ['elders', 'judah', 'town'] },
    { picture: ['town', 'elders', 'judah'], clue: ['judah', 'elders', 'town'] }
  ];
  const names = { picture: '그림', clue: '단서' };
  const ids = layouts[0].picture;

  function validPermutation(list) {
    return Array.isArray(list) && list.length === ids.length && ids.every(id => list.includes(id))
      ? list.slice()
      : null;
  }

  function restore(raw) {
    raw = raw || {};
    const layout = Number.isInteger(raw.layout) && layouts[raw.layout] ? raw.layout : 0;
    const found = Array.isArray(raw.found) ? [...new Set(raw.found.filter(id => ids.includes(id)))] : [];
    const available = id => ids.includes(id) && !found.includes(id) ? id : null;
    const picture = available(raw.picture);
    const clue = raw.clue === picture ? null : available(raw.clue);
    const kept = raw.kept === 'picture' && picture && !clue ? 'picture'
      : raw.kept === 'clue' && clue && !picture ? 'clue'
      : null;
    const phase = found.length === ids.length && ['later', 'done'].includes(raw.phase) ? raw.phase : 'pairs';
    const customPicture = validPermutation(raw.customPicture);
    const dealDraft = validPermutation(raw.dealDraft);
    const dealPrev = validPermutation(raw.dealPrev);
    const dealMode = raw.dealMode === 'arrange' && found.length === ids.length ? 'arrange' : null;
    const customDealt = raw.customDealt === true && !!customPicture;
    return { layout, found, picture, clue, kept, phase, customPicture, dealMode, dealDraft, dealPrev, customDealt };
  }
  function next(run) { return restore({ layout: (run.layout + 1) % layouts.length }); }

  function entries(sc) {
    const items = { town: { title: sc.place, clue: '두 만남이 있었던 곳', ref: sc.ref } };
    for (const choice of sc.choices) {
      items[choice.id] = { title: choice.label, clue: choice.sub.replace(sc.place + ' · ', ''), ref: choice.ref };
    }
    return items;
  }

  function album(el, sc, order) {
    const items = entries(sc);
    return el('div', { class: 'hm-album' }, order.map(id =>
      el('figure', {}, el('img', { src: images[id], alt: '' }),
        el('figcaption', {}, el('strong', { text: items[id].title }), el('span', { text: items[id].clue }),
          el('small', { text: items[id].ref })))));
  }

  function journal(el, sc, saved) {
    const order = restore({ found: saved }).found;
    if (order.length !== ids.length) return null;
    return el('details', { class: 'hm-keepsake' }, el('summary', { text: '내가 찾은 짝 순서로 펼치기' }), album(el, sc, order));
  }

  function render(ctx, sc, choices) {
    const el = ctx.el, run = ctx.state.hebronCards, items = entries(sc);
    if (run.kept !== 'picture' && run.kept !== 'clue') run.kept = null;
    if (!validPermutation(run.customPicture)) run.customPicture = null;
    if (!validPermutation(run.dealDraft)) run.dealDraft = null;
    if (!validPermutation(run.dealPrev)) run.dealPrev = null;
    if (run.dealMode !== 'arrange') run.dealMode = null;

    const pictureOrder = run.customPicture || layouts[run.layout].picture;
    const clueOrder = layouts[run.layout].clue;

    const counter = el('span', { class: 'hm-count' });
    const header = el('header', { class: 'hm-head' }, el('div', {},
      el('small', { text: '탐험대 이야기' }), el('h2', { text: '헤브론 기억 카드' })), counter);
    header.style.backgroundImage = 'linear-gradient(90deg,#223d3ded,#23392c6e),url("' + images.town + '")';
    const status = el('p', { class: 'field-feedback', role: 'status', 'aria-atomic': 'true' });
    const keepPic = el('button', {
      type: 'button',
      class: 'hm-keep-btn',
      'data-action': 'keep-picture',
      on: { click: () => keep('picture') }
    }, '그림 남기기');
    const keepClue = el('button', {
      type: 'button',
      class: 'hm-keep-btn',
      'data-action': 'keep-clue',
      on: { click: () => keep('clue') }
    }, '단서 남기기');
    const retry = el('button', { type: 'button', class: 'hm-retry', 'data-action': 'cover-cards', on: { click: cover } }, '두 장 다시 덮기');
    const mismatchActions = el('div', { class: 'hm-mismatch-actions', 'data-hm-mismatch': '' }, keepPic, keepClue, retry);
    const title = el('h3', { tabindex: '-1', text: sc.question });
    const question = el('section', { class: 'robe-question hm-question' },
      el('span', { class: 'ref', text: sc.step1Ref }), title, el('div', { class: 'choices' }, choices));

    /* D05 · 내가 꾸며 건네는 헤브론 기억판 (그림 세 장 맞바꾸기 → 뒷면으로 덮어 건네기) */
    let dealPick = null;
    const dealOpenBtn = el('button', {
      type: 'button',
      class: 'hm-deal-open',
      'data-action': 'open-deal',
      on: { click: () => {
        run.dealMode = 'arrange';
        run.dealDraft = (run.customPicture || layouts[run.layout].picture).slice();
        run.dealPrev = null;
        dealPick = null;
        ctx.saveState();
        paint();
      } }
    }, '내가 꾸며 건네기 (그림 자리 바꾸기)');
    const dealStatus = el('p', { class: 'hm-deal-status', 'data-deal-status': 'true', role: 'status', 'aria-atomic': 'true' });
    const dealGrid = el('div', { class: 'hm-trio hm-deal-grid', role: 'group', 'aria-label': '그림 세 장 자리 맞바꾸기' });
    const dealUndoBtn = el('button', {
      type: 'button',
      class: 'hm-keep-btn',
      'data-action': 'deal-undo',
      on: { click: () => {
        if (!run.dealPrev) return;
        run.dealDraft = run.dealPrev.slice();
        run.dealPrev = null;
        dealPick = null;
        ctx.saveState();
        paint();
        dealStatus.textContent = '방금 바꾼 자리를 원래대로 되돌렸어요.';
      } }
    }, '바꾼 자리 취소');
    const dealCancelBtn = el('button', {
      type: 'button',
      class: 'hm-keep-btn',
      'data-action': 'deal-cancel',
      on: { click: () => {
        run.dealMode = null;
        run.dealDraft = null;
        run.dealPrev = null;
        dealPick = null;
        ctx.saveState();
        paint();
      } }
    }, '꾸미기 닫기');
    const dealCoverBtn = el('button', {
      type: 'button',
      class: 'hm-retry hm-deal-cover',
      'data-action': 'deal-cover',
      on: { click: () => {
        const nextOrder = validPermutation(run.dealDraft) || pictureOrder.slice();
        run.customPicture = nextOrder;
        run.customDealt = true;
        run.dealMode = null;
        run.dealDraft = null;
        run.dealPrev = null;
        run.found = [];
        run.picture = null;
        run.clue = null;
        run.kept = null;
        run.phase = 'pairs';
        dealPick = null;
        ctx.saveState();
        ctx.render();
      } }
    }, '뒷면으로 덮어 건네기');
    const dealBox = el('section', {
      class: 'hm-deal-box', 'data-deal-box': 'true', hidden: true, 'aria-label': '내가 꾸며 건네는 헤브론 기억판'
    },
      el('div', { class: 'hm-deal-head' },
        el('strong', { text: '내가 꾸며 건네는 기억판' }),
        el('span', { text: '그림 두 자리를 차례로 눌러 맞바꿔요' })
      ),
      dealGrid,
      dealStatus,
      el('div', { class: 'hm-deal-actions' }, dealUndoBtn, dealCancelBtn, dealCoverBtn)
    );

    const cards = [];
    function row(kind) {
      const order = kind === 'picture' ? pictureOrder : clueOrder;
      const buttons = order.map((id, index) => {
        const item = items[id];
        const back = el('span', { class: 'hm-back', 'aria-hidden': 'true' }, el('i', {}));
        const front = el('span', { class: 'hm-front' }, kind === 'picture'
          ? [el('img', { src: images[id], alt: '' }), el('strong', { text: item.title })]
          : [el('strong', { text: item.clue }), el('small', { text: item.ref })]);
        const badge = el('span', { class: 'hm-kept-badge', 'aria-hidden': 'true', hidden: true, text: '고정' });
        const button = el('button', { type: 'button', class: 'hm-card', 'data-kind': kind, 'data-slot': index,
          on: { click: () => flip(kind, id) } }, back, front, badge);
        cards.push({ button, kind, id, index, back, front, badge });
        return button;
      });
      return el('section', { class: 'hm-row', 'aria-label': names[kind] + ' 카드' },
        el('h3', { text: names[kind] + ' 카드' }), el('div', { class: 'hm-trio' }, buttons));
    }
    const deck = el('div', { class: 'hm-deck', 'data-custom-dealt': String(!!run.customDealt) }, row('picture'), row('clue'));
    const collection = album(el, sc, ids);

    function renderDealGrid() {
      const draft = validPermutation(run.dealDraft) || pictureOrder.slice();
      run.dealDraft = draft;
      dealGrid.replaceChildren(...draft.map((id, idx) => {
        const selected = dealPick === idx;
        return el('button', {
          type: 'button',
          class: 'hm-deal-card' + (selected ? ' selected' : ''),
          'data-deal-slot': String(idx),
          'data-deal-id': id,
          'aria-pressed': String(selected),
          'aria-label': (idx + 1) + '번 자리 · ' + items[id].title + (selected ? ' · 선택됨' : ''),
          on: { click: () => {
            if (dealPick === null) {
              dealPick = idx;
              renderDealGrid();
              dealStatus.textContent = (idx + 1) + '번(' + items[id].title + ')을 골랐어요. 바꿀 다른 자리를 눌러요.';
              return;
            }
            if (dealPick === idx) {
              dealPick = null;
              renderDealGrid();
              dealStatus.textContent = '같은 자리를 다시 눌러 선택을 풀었어요.';
              return;
            }
            run.dealPrev = draft.slice();
            const firstIdx = dealPick;
            const tmp = draft[firstIdx];
            draft[firstIdx] = draft[idx];
            draft[idx] = tmp;
            dealPick = null;
            ctx.saveState();
            paint();
            dealStatus.textContent = (firstIdx + 1) + '번과 ' + (idx + 1) + '번 그림 자리를 맞바꿨어요. 뒷면으로 덮어 건넬 수 있어요.';
          } }
        },
          el('span', { class: 'hm-deal-num', text: (idx + 1) + '번' }),
          el('img', { src: images[id], alt: '' }),
          el('strong', { text: items[id].title })
        );
      }));
      dealUndoBtn.disabled = !run.dealPrev;
    }

    function paint(lastMatch) {
      const solved = run.found.length === ids.length;
      const arranging = solved && run.dealMode === 'arrange';
      const mismatch = !!(run.picture && run.clue);
      if (mismatch || !run[run.kept]) run.kept = null;
      deck.setAttribute('data-kept-kind', run.kept || '');
      deck.setAttribute('data-picture-order', pictureOrder.join(','));
      for (const { button, kind, id, index, back, front, badge } of cards) {
        const matched = run.found.includes(id);
        const open = matched || run[kind] === id;
        const isKept = !matched && !mismatch && run.kept === kind && run[kind] === id;
        const description = kind === 'picture' ? items[id].title : items[id].clue + ' · ' + items[id].ref;
        front.hidden = !open; back.hidden = open;
        badge.hidden = !isKept;
        button.setAttribute('aria-label', names[kind] + ' ' + (index + 1) + '번 · ' + (open ? description : '뒤집기') + (matched ? ' · 맞춘 짝' : isKept ? ' · 남긴 카드' : ''));
        button.setAttribute('aria-pressed', String(open));
        button.setAttribute('data-kept', String(isKept));
        button.classList.toggle('matched', matched);
        button.classList.toggle('kept', isKept);
        button.disabled = matched || mismatch;
      }
      counter.textContent = run.found.length + ' / 3짝';
      deck.hidden = solved;
      collection.hidden = !solved || arranging;
      question.hidden = !solved || arranging;
      dealOpenBtn.hidden = !solved || arranging;
      dealBox.hidden = !arranging;
      if (arranging) {
        renderDealGrid();
        if (!dealStatus.textContent) {
          dealStatus.textContent = '그림 세 장 중 두 자리를 차례로 눌러 맞바꾸고, 뒷면으로 덮어 건네 봐요.';
        }
      }
      mismatchActions.hidden = !mismatch;
      retry.hidden = !mismatch;
      keepPic.hidden = !mismatch;
      keepClue.hidden = !mismatch;
      if (mismatch) {
        keepPic.textContent = '그림 남기기 · ' + items[run.picture].title;
        keepClue.textContent = '단서 남기기 · ' + items[run.clue].clue;
      }
      if (arranging) status.textContent = '그림 세 장의 자리를 정한 뒤 뒷면으로 덮어 건네 보세요.';
      else if (solved) status.textContent = '세 짝을 모두 찾았어요.';
      else if (mismatch) status.textContent = items[run.picture].title + ' 그림의 단서는 ‘' + items[run.picture].clue + '’예요. 한 장을 남기거나 다시 덮고 찾아봐요.';
      else if (lastMatch) status.textContent = items[lastMatch].title + ' 짝을 찾았어요!';
      else if (run.kept === 'picture' && run.picture) status.textContent = '남긴 그림(' + items[run.picture].title + ')을 고정했어요. 단서 카드에서 ' + items[run.picture].ref + ' 표시를 찾아요.';
      else if (run.kept === 'clue' && run.clue) status.textContent = '남긴 단서(' + items[run.clue].clue + ')를 고정했어요. ' + items[run.clue].title + ' 그림을 찾아요.';
      else if (run.picture) status.textContent = '단서 카드에서 ' + items[run.picture].ref + ' 표시를 찾아요.';
      else if (run.clue) status.textContent = items[run.clue].title + ' 그림을 찾아요.';
      else if (run.customDealt) status.textContent = '새로 꾸민 기억판이 뒷면으로 덮였어요. 그림 한 장과 단서 한 장을 뒤집어 짝을 찾아요.';
      else status.textContent = '그림 한 장과 단서 한 장을 뒤집어 짝을 찾아요.';
    }

    function flip(kind, id) {
      if ((run.picture && run.clue) || run.found.includes(id)) return;
      if (run.kept === kind) run.kept = null;
      run[kind] = run[kind] === id ? null : id;
      const matched = run.picture && run.picture === run.clue;
      if (matched) {
        run.found.push(id);
        run.picture = null; run.clue = null; run.kept = null;
      } else if (run.picture && run.clue) {
        run.kept = null;
      }
      ctx.saveState(); paint(matched ? id : null);
      if (!question.hidden) title.focus({ preventScroll: true });
      else if (!retry.hidden) retry.focus({ preventScroll: true });
      else if (matched) {
        const nextBtn = deck.querySelector('button:not(:disabled)');
        if (nextBtn) nextBtn.focus({ preventScroll: true });
      }
    }

    function keep(kind) {
      if (!(run.picture && run.clue)) return;
      if (kind === 'picture') {
        run.clue = null;
        run.kept = 'picture';
      } else {
        run.picture = null;
        run.kept = 'clue';
      }
      ctx.saveState();
      paint();
      const oppKind = kind === 'picture' ? 'clue' : 'picture';
      const target = deck.querySelector('.hm-card[data-kind="' + oppKind + '"]:not(:disabled)');
      if (target) target.focus({ preventScroll: true });
    }

    function cover() {
      const first = cards.find(card => card.kind === 'picture' && card.id === run.picture);
      run.picture = null; run.clue = null; run.kept = null;
      ctx.saveState(); paint();
      if (first) first.button.focus({ preventScroll: true });
    }

    const video = el('video', { controls: true, muted: true, playsinline: true, preload: 'none',
      poster: images.town, src: 'media/hebron-meetings.mp4', 'aria-label': '헤브론의 장소, 첫 번째 만남과 나중 만남을 보여 주는 자막 영상' });
    const film = el('details', { class: 'lookout-film' }, el('summary', { text: '두 만남 영상 보기' }), video);
    film.addEventListener('toggle', () => { if (!film.open) video.pause(); });
    paint();
    return el('section', { class: 'hm-panel', 'data-field': 'D05' }, header, deck, collection, dealBox,
      el('div', { class: 'hm-tools' }, status, mismatchActions, dealOpenBtn, question), film);
  }

  window.BO_DAVID.hebronCards = { restore, next, render, journal, album };
})();
