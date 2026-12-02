/* D04 · 탐험대의 엔게디 탁본 수첩 */
(function () {
  'use strict';

  const grid = 12;
  const target = 105;
  const size = 480;
  const unit = size / grid;
  const bandRows = grid / 3;
  const images = { robe: 'media/rubbing-robe.webp', hem: 'media/rubbing-hem.webp' };
  const choices = { robe: 'jonathan-robe', hem: 'saul-hem' };
  function other(id) { return id === 'robe' ? 'hem' : 'robe'; }
  function clampSplit(value) {
    return Math.max(0, Math.min(100, Math.round(value)));
  }
  function clampAngle(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
    return Math.max(-60, Math.min(60, Math.round(value / 10) * 10));
  }
  function clampPinCoord(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    return Math.max(10, Math.min(90, Math.round(value)));
  }
  function normalizeLightPins(raw) {
    const out = { robe: null, hem: null };
    if (!raw || typeof raw !== 'object') return out;
    for (const id of ['robe', 'hem']) {
      const p = raw[id];
      if (p && typeof p === 'object') {
        const x = clampPinCoord(p.x);
        const y = clampPinCoord(p.y);
        if (x !== null && y !== null) out[id] = { x, y };
      }
    }
    return out;
  }
  function restore(raw = {}) {
    raw = raw || {};
    const first = raw.first === 'hem' ? 'hem' : 'robe';
    const marks = {};
    for (const id of ['robe', 'hem']) {
      const list = raw.marks && raw.marks[id];
      marks[id] = Array.isArray(list) ? [...new Set(list.filter(n => Number.isInteger(n) && n >= 0 && n < grid * grid))] : [];
    }
    const page = raw.page === 1 && marks[first].length >= target ? 1 : 0;
    const split = Number.isFinite(raw.split) ? clampSplit(raw.split) : 50;
    const inspected = ['robe', 'hem'].includes(raw.inspected) ? raw.inspected : null;
    const lightTarget = ['robe', 'hem'].includes(raw.lightTarget) ? raw.lightTarget : first;
    const lightAngle = Number.isFinite(raw.lightAngle) ? clampAngle(raw.lightAngle) : 0;
    const lightPins = normalizeLightPins(raw.lightPins);
    return {
      first,
      marks,
      page,
      split,
      inspected,
      lightTarget,
      lightAngle,
      lightPins,
      finished: page === 1 && marks[other(first)].length >= target && raw.finished === true
    };
  }

  function specimen(sc, id) { return sc.choices.find(c => c.id === choices[id]); }

  function paper(el, id, marks) {
    const picture = el('img', { src: images[id], alt: '', draggable: 'false' });
    const canvas = el('canvas', { width: size, height: size, 'aria-hidden': 'true' });
    const ink = canvas.getContext('2d');
    const brush = document.createElement('canvas');
    brush.width = brush.height = unit * 2;
    const tip = brush.getContext('2d');
    const feather = tip.createRadialGradient(unit, unit, unit * .61, unit, unit, unit);
    feather.addColorStop(0, '#000'); feather.addColorStop(1, 'transparent');
    tip.fillStyle = feather; tip.fillRect(0, 0, brush.width, brush.height);

    function reveal(cell) {
      const x = (cell % grid + .5) * unit, y = (Math.floor(cell / grid) + .5) * unit;
      ink.drawImage(brush, x - unit, y - unit);
    }
    function drawPaper() {
      ink.globalCompositeOperation = 'source-over';
      ink.fillStyle = '#f4e6c8'; ink.fillRect(0, 0, size, size);
      if (picture.naturalWidth) {
        ink.save();
        ink.globalAlpha = .18; ink.filter = 'grayscale(1)';
        ink.drawImage(picture, 0, 0, size, size); ink.restore();
      }
      ink.globalCompositeOperation = 'destination-out';
      marks.forEach(reveal);
    }
    picture.addEventListener('load', drawPaper);
    drawPaper();

    const sheet = el('div', { class: 'rub-paper' }, picture, canvas);
    return { sheet, picture, canvas, reveal };
  }

  function journal(el, sc, record) {
    const saved = restore(record);
    return el('details', { class: 'rub-keepsake' }, el('summary', { text: '내가 뜬 두 탁본 펼치기' }),
      prints(el, sc, saved.first, saved.marks));
  }

  function prints(el, sc, first, marks) {
    return el('div', { class: 'rub-prints' }, [first, other(first)].map(id => {
      const item = specimen(sc, id);
      const art = marks ? paper(el, id, marks[id]).sheet : el('img', { src: images[id], alt: item.label });
      return el('figure', {}, art,
        el('figcaption', {}, el('strong', { text: item.label }), el('small', { text: item.ref })));
    }));
  }

  function render(ctx, sc, buttons) {
    const el = ctx.el, run = ctx.state.rubbing;
    if (!Number.isFinite(run.split)) run.split = 50;
    if (!['robe', 'hem'].includes(run.inspected)) run.inspected = null;

    const id = run.page ? other(run.first) : run.first;
    const item = specimen(sc, id);
    const leftId = run.first;
    const rightId = other(run.first);
    const leftSpec = specimen(sc, leftId);
    const rightSpec = specimen(sc, rightId);

    const marks = run.marks[id], seen = new Set(marks);
    const { sheet, picture, canvas, reveal } = paper(el, id, marks);
    const meter = el('progress', { max: 100, 'aria-label': '이 탁본의 진행률' });
    const percent = el('span', { class: 'rub-percent', 'aria-hidden': 'true' });
    const progress = el('div', { class: 'rub-progress' }, meter, percent);
    const status = el('p', { class: 'field-feedback', role: 'status' });
    const bands = ['위쪽', '가운데', '아래쪽'].map((name, i) => el('button', { type: 'button',
      'data-rub-band': i, 'aria-label': name + ' 문지르기', on: { click: () => rubBand(i) } }, name));
    const controls = el('div', { class: 'rub-controls' },
      el('small', { text: '단추로 문지르기' }), el('div', { class: 'rub-bands' }, bands));
    const next = el('button', { type: 'button', class: 'btn brass', 'data-action': 'next-rubbing', on: { click: () => {
      run.page = 1; ctx.saveState(); ctx.render();
      ctx.root.querySelector('.rub-title').focus({ preventScroll: true });
    } } }, '둘째 탁본 뜨기 ›');
    const questionTitle = el('h3', { tabindex: '-1', text: sc.question });
    const question = el('section', { class: 'robe-question' }, el('span', { class: 'ref', text: sc.ref }),
      questionTitle, el('div', { class: 'choices' }, buttons));
    const pair = prints(el, sc, run.first);

    // Transparent tracing-paper comparison for both completed rubbings.
    const baseLayer = el('div', { class: 'rub-overlay-layer base', 'data-rub-layer': rightId });
    const topLayer = el('div', { class: 'rub-overlay-layer top', 'data-rub-layer': leftId });
    const divider = el('span', { class: 'rub-divider', 'aria-hidden': 'true' },
      el('span', { class: 'rub-divider-knob', text: '‹ ›' }));
    const overlayStage = el('div', {
      class: 'rub-overlay-stage',
      role: 'slider',
      tabindex: '0',
      'data-rub-overlay': '',
      'aria-label': '두 탁본 겹쳐 보기 경계',
      'aria-valuemin': '0',
      'aria-valuemax': '100'
    },
      baseLayer,
      topLayer,
      el('span', { class: 'rub-overlay-tag left', 'aria-hidden': 'true', text: leftSpec.label }),
      el('span', { class: 'rub-overlay-tag right', 'aria-hidden': 'true', text: rightSpec.label }),
      divider
    );
    const splitLabel = el('span', { class: 'rub-split-value' });
    const inspectCard = el('div', { class: 'rub-inspect-card', role: 'status', 'data-rub-inspected-card': '', hidden: true });
    const inspectBtns = [leftId, rightId].map(specId => {
      const spec = specimen(sc, specId);
      return el('button', {
        type: 'button',
        class: 'rub-inspect-btn',
        'data-rub-inspect': specId,
        'aria-pressed': 'false',
        on: {
          click: () => {
            run.inspected = run.inspected === specId ? null : specId;
            ctx.saveState();
            paintOverlay();
          }
        }
      }, spec.label);
    });
    const compare = el('section', { class: 'rub-compare', 'data-rub-compare': '', hidden: true },
      el('div', { class: 'rub-compare-head' },
        el('span', { class: 'rub-compare-title', text: '투명지 겹쳐 보기' }),
        splitLabel
      ),
      overlayStage,
      el('p', { class: 'rub-compare-guide', text: '경계를 좌우로 밀거나 방향키로 움직여 두 탁본을 비교해요.' }),
      el('div', { class: 'rub-inspect-row' }, inspectBtns),
      inspectCard
    );

    const title = el('h2', { class: 'rub-title', tabindex: '-1', text: '엔게디 탁본 수첩' });
    const counter = el('span', { class: 'rub-counter', text: run.page ? '둘째 장' : '첫째 장' });
    const tools = el('div', { class: 'rub-tools' }, progress, status, controls, next, question);

    let overlayBuilt = false;
    function ensureOverlaySheets() {
      if (overlayBuilt) return;
      overlayBuilt = true;
      const rightPaper = paper(el, rightId, run.marks[rightId]);
      const leftPaper = paper(el, leftId, run.marks[leftId]);
      rightPaper.sheet.classList.add('developed');
      leftPaper.sheet.classList.add('developed');
      baseLayer.replaceChildren(rightPaper.sheet);
      topLayer.replaceChildren(leftPaper.sheet);
    }

    function paintOverlay() {
      const pos = clampSplit(run.split);
      run.split = pos;
      overlayStage.style.setProperty('--rub-split', pos + '%');
      overlayStage.setAttribute('data-rub-split', String(pos));
      overlayStage.setAttribute('aria-valuenow', String(pos));
      overlayStage.setAttribute('aria-valuetext', leftSpec.label + ' ' + pos + '% · ' + rightSpec.label + ' ' + (100 - pos) + '%');
      splitLabel.textContent = pos + '%';
      inspectBtns.forEach(btn => {
        const sid = btn.getAttribute('data-rub-inspect');
        btn.setAttribute('aria-pressed', String(run.inspected === sid));
      });
      if (run.inspected) {
        const spec = specimen(sc, run.inspected);
        const count = run.marks[run.inspected] ? run.marks[run.inspected].length : 0;
        inspectCard.hidden = false;
        inspectCard.setAttribute('data-rub-inspected', run.inspected);
        inspectCard.replaceChildren(
          el('strong', { text: spec.label }),
          el('span', { class: 'ref', text: spec.ref }),
          el('small', { text: '탁본 자국 ' + count + '칸' })
        );
      } else {
        inspectCard.hidden = true;
        inspectCard.removeAttribute('data-rub-inspected');
        inspectCard.replaceChildren();
      }
    }

    let splitPointer = null;
    function moveSplitFromEvent(ev) {
      const rect = overlayStage.getBoundingClientRect();
      if (!rect.width) return;
      const pct = clampSplit(((ev.clientX - rect.left) / rect.width) * 100);
      if (pct !== run.split) {
        run.split = pct;
        paintOverlay();
      }
    }
    overlayStage.addEventListener('touchstart', ev => {
      if (ev.cancelable) ev.preventDefault();
    }, { passive: false });
    overlayStage.addEventListener('touchmove', ev => {
      if (splitPointer !== null && ev.cancelable) ev.preventDefault();
    }, { passive: false });
    overlayStage.addEventListener('pointerdown', ev => {
      if (!ev.isPrimary || ev.button !== 0) return;
      splitPointer = ev.pointerId;
      overlayStage.setPointerCapture(splitPointer);
      moveSplitFromEvent(ev);
    });
    overlayStage.addEventListener('pointermove', ev => {
      if (ev.pointerId === splitPointer) moveSplitFromEvent(ev);
    });
    function finishSplitDrag() {
      if (splitPointer !== null) {
        splitPointer = null;
        ctx.saveState();
      }
    }
    overlayStage.addEventListener('pointerup', ev => {
      if (ev.pointerId !== splitPointer) return;
      moveSplitFromEvent(ev);
      finishSplitDrag();
    });
    overlayStage.addEventListener('lostpointercapture', finishSplitDrag);
    overlayStage.addEventListener('keydown', ev => {
      let nextPos = null;
      switch (ev.key) {
        case 'ArrowLeft': nextPos = run.split - 10; break;
        case 'ArrowRight': nextPos = run.split + 10; break;
        case 'PageDown': nextPos = run.split - 20; break;
        case 'PageUp': nextPos = run.split + 20; break;
        case 'Home': nextPos = 0; break;
        case 'End': nextPos = 100; break;
        default: return;
      }
      ev.preventDefault();
      run.split = clampSplit(nextPos);
      paintOverlay();
      ctx.saveState();
    });

    /* D04 · 두 탁본에 옆빛 대기 (탐험등 각도 · 반대쪽 명암 · 비교 자리 짚기) */
    if (!['robe', 'hem'].includes(run.lightTarget)) run.lightTarget = id;
    if (!Number.isFinite(run.lightAngle)) run.lightAngle = 0;
    run.lightAngle = clampAngle(run.lightAngle);
    if (!run.lightPins || typeof run.lightPins !== 'object') run.lightPins = { robe: null, hem: null };

    const rakingReadout = el('span', { class: 'rub-raking-readout', 'data-raking-readout': 'true' });
    const rakingTargetBtns = [leftId, rightId].map(specId => {
      const spec = specimen(sc, specId);
      return el('button', {
        type: 'button',
        class: 'rub-raking-target',
        'data-raking-target': specId,
        'aria-pressed': String(run.lightTarget === specId),
        on: { click: () => {
          run.lightTarget = specId;
          ctx.saveState();
          paintRaking(true);
        } }
      }, spec.label);
    });
    const rakingArtHolder = el('div', { class: 'rub-raking-art' });
    const rakingHighlight = el('div', { class: 'rub-raking-highlight', 'aria-hidden': 'true' });
    const rakingShadow = el('div', { class: 'rub-raking-shadow', 'aria-hidden': 'true' });
    const rakingPinEl = el('span', { class: 'rub-raking-pin', 'data-raking-pin': 'true', hidden: true },
      el('span', { class: 'rub-raking-pin-dot', 'aria-hidden': 'true' }));
    const rakingStage = el('div', {
      class: 'rub-raking-stage',
      tabindex: '0',
      role: 'group',
      'data-raking-stage': 'true',
      'aria-label': '옆빛 탁본 관찰판. 눌러서 비교할 자리를 짚거나 좌우 방향키로 옆빛 각도를 옮겨요.'
    }, rakingArtHolder, rakingHighlight, rakingShadow, rakingPinEl);

    const rakingLeftBtn = el('button', {
      type: 'button', class: 'rub-raking-step', 'data-raking-preset': '-50',
      'aria-label': '왼쪽에서 옆빛 비추기',
      on: { click: () => setRakingAngle(-50) }
    }, '왼쪽 옆빛');
    const rakingRightBtn = el('button', {
      type: 'button', class: 'rub-raking-step', 'data-raking-preset': '50',
      'aria-label': '오른쪽에서 옆빛 비추기',
      on: { click: () => setRakingAngle(50) }
    }, '오른쪽 옆빛');
    const rakingSlider = el('input', {
      type: 'range', class: 'rub-raking-range', 'data-raking-slider': 'true',
      min: '-60', max: '60', step: '10', value: String(run.lightAngle),
      'aria-label': '탐험등 옆빛 각도 조절 (왼쪽에서 오른쪽으로)',
      on: {
        input: ev => setRakingAngle(Number(ev.currentTarget.value), false),
        change: ev => setRakingAngle(Number(ev.currentTarget.value), true)
      }
    });
    const rakingPinBtn = el('button', {
      type: 'button', class: 'rub-raking-pin-btn', 'data-raking-action': 'pin-spot',
      on: { click: () => placeRakingPin(run.lightAngle < 0 ? 38 : (run.lightAngle > 0 ? 62 : 50), 52) }
    }, '비교할 자리 짚기');
    const rakingNote = el('p', { class: 'rub-raking-note', 'data-raking-status': 'true', role: 'status', 'aria-atomic': 'true' });

    const rakingPanel = el('section', {
      class: 'rub-raking-panel', 'data-raking-panel': 'true', 'aria-label': '탐험등 옆빛으로 탁본 살펴보기'
    },
      el('div', { class: 'rub-raking-head' },
        el('span', { class: 'rub-raking-title', text: '옆빛 탐험등 · 윤곽 명암 비교' }),
        rakingReadout
      ),
      el('div', { class: 'rub-raking-targets', role: 'group', 'aria-label': '옆빛을 비출 탁본 고르기' }, rakingTargetBtns),
      rakingStage,
      el('div', { class: 'rub-raking-controls' }, rakingLeftBtn, rakingSlider, rakingRightBtn),
      rakingPinBtn,
      rakingNote
    );

    let lastRakingKey = '';
    function setRakingAngle(val, saveNow = true) {
      run.lightAngle = clampAngle(val);
      if (saveNow) ctx.saveState();
      paintRaking(false);
    }
    function placeRakingPin(xPct, yPct) {
      const cx = clampPinCoord(xPct);
      const cy = clampPinCoord(yPct);
      if (cx === null || cy === null) return;
      run.lightPins[run.lightTarget] = { x: cx, y: cy };
      ctx.saveState();
      paintRaking(false);
    }

    rakingStage.addEventListener('pointerdown', ev => {
      if (!ev.isPrimary || ev.button !== 0) return;
      const rect = rakingStage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const xPct = ((ev.clientX - rect.left) / rect.width) * 100;
      const yPct = ((ev.clientY - rect.top) / rect.height) * 100;
      placeRakingPin(xPct, yPct);
    });
    rakingStage.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); setRakingAngle(run.lightAngle - 20); }
      else if (ev.key === 'ArrowRight') { ev.preventDefault(); setRakingAngle(run.lightAngle + 20); }
      else if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        placeRakingPin(run.lightAngle < 0 ? 38 : (run.lightAngle > 0 ? 62 : 50), 52);
      }
    });

    function paintRaking(forceSheet) {
      const targetId = ['robe', 'hem'].includes(run.lightTarget) ? run.lightTarget : id;
      run.lightTarget = targetId;
      const angle = clampAngle(run.lightAngle);
      const side = angle < -10 ? 'left' : (angle > 10 ? 'right' : 'center');
      const litEdge = side === 'left' ? 'left' : (side === 'right' ? 'right' : 'none');
      const shadowEdge = side === 'left' ? 'right' : (side === 'right' ? 'left' : 'none');
      const strength = Math.abs(angle) / 60;
      const dx = Math.round((-angle / 60) * 6);
      const targetMarks = run.marks[targetId] || [];
      const targetDone = targetMarks.length >= target;
      const sheetKey = targetId + ':' + targetMarks.length + ':' + (targetDone ? 1 : 0);

      if (forceSheet || sheetKey !== lastRakingKey) {
        lastRakingKey = sheetKey;
        const pObj = paper(el, targetId, targetMarks);
        if (targetDone) pObj.sheet.classList.add('developed');
        rakingArtHolder.replaceChildren(pObj.sheet);
      }

      rakingStage.setAttribute('data-raking-target', targetId);
      rakingStage.setAttribute('data-raking-angle', String(angle));
      rakingStage.setAttribute('data-raking-side', side);
      rakingStage.setAttribute('data-lit-edge', litEdge);
      rakingStage.setAttribute('data-shadow-edge', shadowEdge);
      rakingStage.style.setProperty('--rake-dx', dx + 'px');
      rakingStage.style.setProperty('--rake-strength', strength.toFixed(2));
      rakingStage.style.setProperty('--rake-angle', (90 + angle * 0.65).toFixed(1) + 'deg');

      rakingSlider.value = String(angle);
      const sideText = side === 'left'
        ? '왼쪽 옆빛(' + angle + '°) · 왼쪽 밝음 · 오른쪽 그림자'
        : (side === 'right' ? '오른쪽 옆빛(+' + angle + '°) · 오른쪽 밝음 · 왼쪽 그림자' : '위쪽 빛(0°) · 양쪽 고름');
      rakingSlider.setAttribute('aria-valuetext', sideText);
      rakingReadout.textContent = sideText;
      rakingLeftBtn.setAttribute('aria-pressed', String(side === 'left'));
      rakingRightBtn.setAttribute('aria-pressed', String(side === 'right'));

      rakingTargetBtns.forEach(btn => {
        const sid = btn.getAttribute('data-raking-target');
        btn.setAttribute('aria-pressed', String(sid === targetId));
      });

      const pin = run.lightPins[targetId];
      if (pin) {
        rakingPinEl.hidden = false;
        rakingPinEl.style.left = pin.x + '%';
        rakingPinEl.style.top = pin.y + '%';
        rakingPinEl.setAttribute('data-pin-x', String(pin.x));
        rakingPinEl.setAttribute('data-pin-y', String(pin.y));
      } else {
        rakingPinEl.hidden = true;
        rakingPinEl.removeAttribute('data-pin-x');
        rakingPinEl.removeAttribute('data-pin-y');
      }

      const spec = specimen(sc, targetId);
      const pct = Math.min(100, Math.floor(targetMarks.length * 100 / target));
      rakingNote.textContent = spec.label + ' (' + pct + '% 뜸) · '
        + (pin ? '비교 자리(' + pin.x + '%, ' + pin.y + '%) 짚음 · ' : '윤곽을 눌러 비교할 자리를 짚어 봐요 · ')
        + sideText;
    }

    function update() {
      const done = seen.size >= target;
      const both = done && run.page === 1;
      const value = Math.min(100, Math.floor(seen.size * 100 / target));
      meter.value = value; percent.textContent = value + '%';
      sheet.classList.toggle('developed', done);
      sheet.hidden = both; compare.hidden = !both; pair.hidden = !both;
      canvas.hidden = done; progress.hidden = done; controls.hidden = done;
      bands.forEach((button, i) => {
        const start = i * grid * bandRows;
        button.disabled = marks.filter(n => n >= start && n < start + grid * bandRows).length === grid * bandRows;
      });
      next.hidden = !done || both; question.hidden = !both;
      tools.classList.toggle('developed', done);
      if (both) {
        ensureOverlaySheets();
        paintOverlay();
      }
      paintRaking(false);
      if (done) {
        picture.alt = item.label;
        status.textContent = both ? '두 천의 원그림과 장절을 비교해요.' : item.label + ' · ' + item.ref;
      } else if (!status.textContent) {
        status.textContent = '종이를 손가락으로 쓸어 천의 무늬를 떠 보세요.';
      }
    }
    function mark(x, y) {
      if (x < 0 || x >= grid || y < 0 || y >= grid) return;
      const cell = y * grid + x;
      if (seen.has(cell)) return;
      seen.add(cell); marks.push(cell); reveal(cell);
    }
    function finishStroke(before) {
      if (seen.size === before) return;
      ctx.saveState(); update();
      if (seen.size >= target) (run.page ? questionTitle : next).focus({ preventScroll: true });
    }
    function rubBand(i) {
      const before = seen.size;
      for (let y = i * bandRows; y < (i + 1) * bandRows; y++) {
        for (let x = 0; x < grid; x++) mark(x, y);
      }
      finishStroke(before);
    }
    function stamp(x, y) {
      const col = Math.floor(x), row = Math.floor(y);
      for (let j = row - 1; j <= row + 1; j++) {
        for (let i = col - 1; i <= col + 1; i++) {
          if (Math.hypot(i + .5 - x, j + .5 - y) <= 1.5) mark(i, j);
        }
      }
    }
    let pointer = null, last = null;
    function stroke(ev) {
      const box = canvas.getBoundingClientRect();
      if (!box.width || !box.height || seen.size >= target) return;
      const x = Math.max(0, Math.min(grid, (ev.clientX - box.left) * grid / box.width));
      const y = Math.max(0, Math.min(grid, (ev.clientY - box.top) * grid / box.height));
      const from = last || { x, y };
      const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) * 2));
      const before = seen.size;
      for (let n = 1; n <= steps; n++) stamp(from.x + (x - from.x) * n / steps, from.y + (y - from.y) * n / steps);
      last = { x, y }; finishStroke(before);
    }
    canvas.addEventListener('touchstart', ev => {
      if (seen.size < target && ev.cancelable) ev.preventDefault();
    }, { passive: false });
    canvas.addEventListener('pointerdown', ev => {
      if (!ev.isPrimary || ev.button !== 0) return;
      pointer = ev.pointerId; last = null; canvas.setPointerCapture(pointer); stroke(ev);
    });
    canvas.addEventListener('pointermove', ev => { if (ev.pointerId === pointer) stroke(ev); });
    canvas.addEventListener('pointerup', ev => { if (ev.pointerId === pointer) stroke(ev); });
    canvas.addEventListener('lostpointercapture', () => { pointer = null; last = null; });

    const film = el('video', { controls: true, playsinline: true, muted: true, preload: 'none',
      poster: 'media/rubbing-poster.webp', src: 'media/rubbing.mp4', 'aria-label': '두 탁본이 차례로 드러나는 무음 영상' });
    const movie = el('details', { class: 'lookout-film' }, el('summary', { text: '두 탁본 영상 보기' }), film);
    movie.addEventListener('toggle', () => { if (!movie.open) film.pause(); });
    update();
    return el('section', { class: 'rub-panel', 'data-field': 'D04' },
      el('header', { class: 'rub-heading' }, title, el('small', { text: '탐험대 이야기' }), counter),
      el('div', { class: 'rub-work' }, sheet, compare, pair), tools, rakingPanel, movie);
  }

  window.BO_DAVID.rubbing = { restore, other, render, journal };
})();
