/* 2D 시범판의 물음과 시대 단서. */
(function () {
  'use strict';
  var app = BO.app2d;
  var el = app.el, add = app.add, tx = app.tx, icon = app.icon, refChip = app.refChip, bookName = app.bookName;

  /* ── 관문 부품 ── */
  function goodNote(ref, text) {
    return el('div', { class: 'note good fadein' }, el('b', { text: text || '성경에 그렇게 기록되어 있어요.' }), ref ? refChip(ref) : null);
  }
  function lookNote(ref, text) {
    return el('div', { class: 'note look fadein' }, el('b', { text: '성경에서 확인해 볼까요?' }),
      el('span', { text: text || '성경책을 펴서 읽은 뒤 다시 골라 보세요.' }), ref ? refChip(ref) : null);
  }
  /* 오답 안내가 나타날 자리를 처음부터 잡아 둔다 (보이지 않게). 안내가 생겨도 글 상자가 길어지지 않아
     다음에 누르려던 보기가 손가락 밑에서 움직이지 않는다 (8~10세 검증 고칠 곳 18, 3D는 c5ad599). */
  function heldNote(note) {
    note.classList.add('note-held');
    note.setAttribute('aria-hidden', 'true');
    return note;
  }
  /* q.look·q.good이 있으면 오답·정답 안내 글로 쓴다 (우회 길의 타임머신 다시 맞추기). */
  function choiceBlock(q, ref, onOk) {
    var pics = q.options.some(function (o) { return o.icon; });
    var noteBox = el('div', {}, heldNote(lookNote(ref, q.look)));
    var btns = q.options.map(function (o) {
      var b = el('button', { class: 'opt', on: { click: function () {
        if (o.ok) {
          btns.forEach(function (x) { x.disabled = true; if (x !== b) x.classList.add('rest'); });
          b.classList.add('ok');
          noteBox.replaceChildren(goodNote(ref, q.good));
          onOk();
          noteBox.scrollIntoView({ block: 'nearest' });
        } else {
          // 오답에서는 글 상자를 움직이지 않는다. 남은 보기가 그 자리에 있어야 이어 누를 수 있다.
          b.classList.add('rest'); b.disabled = true;
          noteBox.replaceChildren(lookNote(ref, q.look));
        }
      } } }, o.icon ? icon(o.icon) : null, el('span', { text: o.label }));
      return b;
    });
    return [el('p', { class: 'q-prompt', text: q.prompt }), el('div', { class: 'opts' + (pics ? ' pics' : '') }, btns), noteBox];
  }
  function findrefBlock(q, onOk, inputSuffix) {
    return BO.referenceInput(q, onOk, el, goodNote, 'in-ch-' + inputSuffix, 'in-vs-' + inputSuffix);
  }
  function findBlock(q, onOk) {
    var after = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    var readBtn = el('button', { class: 'btn plain', on: { click: function () {
      readBtn.disabled = true; readBtn.textContent = '읽었어요';
      add(after, choiceBlock(q.confirm, q.ref, onOk));
      after.scrollIntoView({ block: 'nearest' });
    } } }, '찾아서 읽었어요');
    return [el('div', { class: 'findcard' }, icon('book'),
      el('div', {}, el('div', { class: 'big', text: bookName(q.ref) }), el('p', { text: tx(q.prompt) }))),
      readBtn, after];
  }
  function multiLook() {
    return el('div', { class: 'note look fadein' }, el('b', { text: '다시 살펴볼까요?' }),
      el('span', { text: '방금 본 장면에 있었던 것만 골라 보세요.' }));
  }
  function multiBlock(q, onOk) {
    var noteBox = el('div', {}, heldNote(multiLook()));
    var btns = q.options.map(function (o) {
      var b = el('button', { class: 'opt', 'aria-pressed': 'false', on: { click: function () {
        b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      } } }, el('span', { class: 'mark' }, icon('check')), el('span', { text: o.label }));
      return b;
    });
    var check = el('button', { class: 'btn plain', on: { click: function () {
      var ok = q.options.every(function (o, k) { return (btns[k].getAttribute('aria-pressed') === 'true') === !!o.ok; });
      if (ok) {
        btns.forEach(function (b, k) { b.disabled = true; b.classList.add(q.options[k].ok ? 'ok' : 'rest'); });
        check.disabled = true;
        noteBox.replaceChildren(el('div', { class: 'note good fadein' }, el('b', { text: '다른 점을 모두 찾았어요.' }),
          el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, q.options.filter(function (o) { return o.ref; }).map(function (o) { return refChip(o.ref); }))));
        onOk();
        noteBox.scrollIntoView({ block: 'nearest' });
      } else noteBox.replaceChildren(multiLook()); // 오답에서는 움직이지 않는다 (고칠 곳 18)
    } } }, '확인');
    return [el('p', { class: 'q-prompt', text: q.prompt }), el('div', { class: 'opts' }, btns), check, noteBox];
  }
  function clueRow(item) {
    return el('div', { class: 'it fadein' }, el('span', { text: item.text }), refChip(item.ref));
  }
  function clueNotes(items, heading) {
    if (!items.length) return null;
    return el('details', { class: 'clue-notes' },
      el('summary', {}, heading || ('먼저 찾은 단서 ' + items.length + '개')),
      el('div', { class: 'found-list' }, items.map(clueRow)));
  }
  function hotspotBlock(q, onOk, scene) {
    var hots = scene.hots;
    var found = [];
    var prompt = el('p', { class: scene.arrival ? 'look-prompt' : 'q-prompt', text: q.prompt });
    var list = el('div', { class: 'found-list' + (scene.arrival ? ' arrival-clues' : ''), 'aria-live': 'polite' });
    q.items.forEach(function (it, k) {
      var row;
      if (!scene.arrival) {
        row = el('div', { class: 'it wait' }, el('span', { text: '단서 ' + (k + 1) + ': 아직 못 찾았어요' }));
        list.appendChild(row);
      }
      var r = scene.region(it.region) || { x: 150 + k * 250, y: 500, w: 160, h: 160 };
      var x = r.tap ? r.tap[0] : r.x + r.w / 2;
      var y = r.tap ? r.tap[1] : r.y + r.h / 2;
      var b = el('button', { class: 'hot', 'aria-label': '단서 ' + (k + 1),
        style: '--dx:' + (x - 450) + ';--dy:' + (y - 600),
        on: { click: function () {
          reveal();
          scene.onFind(found);
          if (onOk && found.length === q.items.length) onOk();
        } } });
      function reveal() {
        b.disabled = true; b.classList.add('found'); found.push(it.region);
        if (scene.arrival) {
          list.prepend(clueRow(it));
          prompt.textContent = found.length === q.items.length ? '단서를 모두 찾았어요.' : '찾은 단서 ' + found.length + ' / ' + q.items.length;
        } else row.replaceWith(clueRow(it));
      }
      if (scene.found && scene.found.includes(it.region)) reveal();
      hots.appendChild(b);
    });
    if (onOk && found.length === q.items.length) onOk();
    return [prompt, list];
  }
  /* 두 왕 견주기 (content.js의 pair). 줄마다 보기를 하나 골라 두 때를 구분한다.
   * 도착 때 누른 고리로는 풀리지 않는다. 맞힌 줄은 scene.pairs로 되살리고, scene.onPair로 저장한다.
   * 안내 자리는 두 줄 아래에 하나만 미리 잡아 두어 어느 줄의 보기도 움직이지 않는다 (고칠 곳 18). */
  function pairBlock(q, onOk, scene) {
    var solved = q.rows.map(function (_, k) { return !!(scene.pairs && scene.pairs[k]); });
    var noteBox = el('div', { class: 'pair-note' }, heldNote(lookNote(q.rows[0].ref, q.rows[0].look)));
    function doneNote() {
      return el('div', { class: 'note good fadein' }, el('b', { text: q.done }),
        el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, q.rows.map(function (row) { return refChip(row.ref); })));
    }
    var rows = q.rows.map(function (row, k) {
      var head = el('div', { class: 'pair-head' }, el('b', { text: row.label }), el('span', { class: 'pair-book' }, icon('bookline'), row.book));
      var btns = row.options.map(function (o) {
        var b = el('button', { class: 'opt', on: { click: function () {
          if (o.ok) {
            settle(k, b);
            if (solved.every(Boolean)) {
              noteBox.replaceChildren(doneNote());
              scene.onPair(k, true);
              onOk();
              noteBox.scrollIntoView({ block: 'nearest' });
            } else {
              noteBox.replaceChildren(goodNote(row.ref));
              scene.onPair(k, false);
            }
          } else {
            b.classList.add('rest'); b.disabled = true;
            noteBox.replaceChildren(lookNote(row.ref, row.look));
          }
        } } }, el('span', { text: o.label }));
        return b;
      });
      return { node: el('div', { class: 'pair-row', role: 'group', 'aria-label': row.label }, head, el('div', { class: 'opts' }, btns)), btns: btns, head: head };
    });
    function settle(k, okBtn) {
      solved[k] = true;
      rows[k].btns.forEach(function (x) { x.disabled = true; if (x !== okBtn) x.classList.add('rest'); });
      okBtn.classList.add('ok');
      rows[k].node.classList.add('done');
      rows[k].head.querySelector('.pair-book').replaceWith(refChip(q.rows[k].ref));
    }
    q.rows.forEach(function (row, k) {
      if (solved[k]) settle(k, rows[k].btns[row.options.findIndex(function (o) { return o.ok; })]);
    });
    if (solved.every(Boolean)) { noteBox.replaceChildren(doneNote()); onOk(); }
    return [el('p', { class: 'q-prompt', text: q.prompt }), el('div', { class: 'pair' }, rows.map(function (r) { return r.node; })), noteBox];
  }
  function blockFor(q, onOk, scene) {
    if (q.type === 'pair') return pairBlock(q, onOk, scene);
    if (q.type === 'choice') return choiceBlock(q, q.ref, onOk);
    if (q.type === 'find') return findBlock(q, onOk);
    if (q.type === 'findref') return findrefBlock(q, onOk, scene.inputSuffix);
    if (q.type === 'order') return BO.orderQuestion(q, onOk, { el: el, goodNote: goodNote, lookNote: lookNote });
    if (q.type === 'multi') return multiBlock(q, onOk);
    if (q.type === 'hotspots') return hotspotBlock(q, onOk, scene);
    return [];
  }

  app.questions = { blockFor: blockFor, findBlock: findBlock, clueNotes: clueNotes };
})();
