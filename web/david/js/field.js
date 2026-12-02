/* 탐험대 수첩 · 두 자리 관찰과 관찰등 */
(function () {
  'use strict';
  const sides = ['왼쪽', '오른쪽'];

  function bounded(value, max, fallback) {
    return Number.isInteger(value) && value >= 0 && value <= max ? value : fallback;
  }

  function positions(values) {
    return Array.isArray(values) ? [...new Set(values.filter(v => v === 0 || v === 1))] : [];
  }

  function roundTenth(value) {
    return typeof value === 'number' && isFinite(value) && value >= 0 ? Math.round(value * 10) / 10 : 0;
  }

  function normalizeBookmarks(values) {
    if (!Array.isArray(values)) return [];
    const out = [];
    for (const item of values) {
      const t = item && typeof item === 'object' ? item.time : item;
      if (typeof t === 'number' && isFinite(t) && t >= 0) {
        const rounded = roundTenth(t);
        if (!out.some(b => Math.abs(b.time - rounded) < 0.35)) {
          out.push({ time: rounded });
        }
      }
      if (out.length >= 2) break;
    }
    return out;
  }

  function lookoutState(raw = {}) {
    const bookmarks = normalizeBookmarks(raw.bookmarks);
    const activeMark = Number.isInteger(raw.activeMark) && raw.activeMark >= 0 && raw.activeMark < bookmarks.length
      ? raw.activeMark : null;
    const pairMix = Number.isFinite(raw.pairMix) ? Math.max(0, Math.min(100, Math.round(raw.pairMix / 5) * 5)) : 50;
    const filmMuted = typeof raw.filmMuted === 'boolean' ? raw.filmMuted : true;
    return {
      side: bounded(raw.side, 1, 0),
      notes: positions(raw.notes),
      slide: bounded(raw.slide, 100, 10),
      finished: raw.finished === true,
      filmOpen: raw.filmOpen === true,
      filmTime: roundTenth(raw.filmTime),
      bookmarks,
      activeMark,
      pairMix,
      filmMuted
    };
  }

  function lampState(raw = {}) {
    const fitted = raw.fitted === true && raw.turn === 1;
    return { turn: bounded(raw.turn, 3, 0), last: bounded(raw.last, 3, null),
      fitted, lit: fitted ? bounded(raw.lit, 1, null) : null, order: fitted ? positions(raw.order) : [], finished: raw.finished === true };
  }

  function button(el, id, label, click) {
    return el('button', { type: 'button', class: 'field-button', 'data-field-action': id, on: { click } }, label);
  }

  function lookoutWindow(ctx, side) {
    const el = ctx.el;
    const window = el('div', { class: 'lookout-window', 'aria-hidden': 'true' },
      el('img', { class: 'lookout-hills', src: 'media/david-hills.webp', alt: '', draggable: 'false' }),
      el('img', { class: 'lookout-objects', src: 'media/lookout-objects.webp', alt: '', draggable: 'false' }),
      el('span', { class: 'lookout-curtain' }));
    window.style.setProperty('--side', side);
    return window;
  }

  function lastRecord(ctx, sc) {
    const entry = ctx.state.journal[sc.id];
    return entry && entry.fieldNote ? ctx.el('p', { class: 'field-memory', text: '지난 수첩 · ' + entry.fieldNote }) : null;
  }

  function record(ctx, sc, round, note) {
    round.finished = true;
    ctx.recordDiscovery(sc, '『탐험대 이야기』 ' + note);
    ctx.state.journal[sc.id].fieldNote = note;
    if (Array.isArray(round.bookmarks) && round.bookmarks.length) {
      ctx.state.journal[sc.id].filmBookmarks = round.bookmarks.map(b => ({ time: roundTenth(b.time) }));
    }
    ctx.state.step = 'done';
    ctx.saveState();
    ctx.render();
  }

  function formatFilmTime(sec) {
    const t = roundTenth(sec);
    const mins = Math.floor(t / 60);
    const rem = (t - mins * 60).toFixed(1).padStart(4, '0');
    return mins + ':' + rem;
  }

  function procession(ctx, sc, pages) {
    const el = ctx.el, data = ctx.state.lookout;
    if (!Array.isArray(data.bookmarks)) data.bookmarks = [];
    if (!data.bookmarks.length && ctx.state.journal[sc.id] && Array.isArray(ctx.state.journal[sc.id].filmBookmarks)) {
      data.bookmarks = normalizeBookmarks(ctx.state.journal[sc.id].filmBookmarks);
    }
    const scene = lookoutWindow(ctx, data.side);
    const feedback = el('p', { class: 'field-feedback', role: 'status' });
    const viewButtons = sides.map((side, index) => button(el, 'side-' + index, side + ' 자리', () => move(index)));
    const views = el('div', { class: 'field-controls', on: { keydown: ev => {
      if (!['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
      ev.preventDefault();
      const side = Number(ev.key === 'ArrowRight');
      move(side);
      viewButtons[side].focus();
    } } }, viewButtons);
    const capture = button(el, 'trace', '이 자리 기록하기', () => {
      if (!data.notes.includes(data.side)) data.notes.push(data.side);
      ctx.saveState();
      update();
      if (data.notes.length === 2) desk.focus();
      else viewButtons[1 - data.side].focus();
    });

    const desk = el('div', { class: 'overlay-desk', tabindex: '0', role: 'group',
      'aria-label': '온우의 두 기록. 종이를 끌거나 종이와 가운데 표식을 차례로 눌러요.' },
      el('div', { class: 'record-paper paper-fixed' }, lookoutWindow(ctx, 1)),
      el('div', { class: 'record-paper paper-moving' }, lookoutWindow(ctx, 0)),
      el('span', { class: 'paper-target', 'aria-hidden': 'true', text: '＋' }));
    const slider = el('input', { type: 'range', min: '0', max: '100', value: data.slide,
      'aria-label': '두 기록 겹치기', on: { input: ev => setSlide(Number(ev.target.value)) } });
    const overlay = el('div', { class: 'field-overlay' },
      el('p', { text: '온우와 두 장의 ＋를 맞춰요. 종이를 끌거나 종이와 가운데 ＋를 차례로 눌러요.' }), desk, slider);
    const evidence = el('div', { class: 'field-evidence' },
      pages.map(pg => el('p', {}, el('span', { class: 'field-note-symbol', html: ctx.ART.icon(pg.icon) }),
        el('strong', { text: pg.ref }), ' · ' + pg.fact)),
      button(el, 'keep-views', '일지에 두 자리 기록하기', () => {
        const order = data.notes.map(i => sides[i] + ' 자리').join(' → ');
        record(ctx, sc, data, order + '에서 본 궤와 장막의 기록을 포개었어요.');
      }));
    let drag = null, armed = false;
    function setSlide(value) {
      const n = Math.min(100, Math.max(0, Math.round(value)));
      data.slide = n;
      ctx.saveState();
      update();
    }
    desk.addEventListener('pointerdown', ev => {
      if (!ev.isPrimary || ev.button !== 0) return;
      ev.preventDefault();
      drag = { id: ev.pointerId, x: ev.clientX, start: data.slide, moved: false };
      desk.setPointerCapture(ev.pointerId);
    });
    desk.addEventListener('pointermove', ev => {
      if (!drag || drag.id !== ev.pointerId) return;
      const dx = ev.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      if (drag.moved) setSlide(drag.start + dx / desk.clientWidth * 100 / 0.64);
    });
    desk.addEventListener('pointerup', ev => {
      if (!drag || drag.id !== ev.pointerId) return;
      const tap = !drag.moved;
      drag = null;
      if (!tap) { armed = false; return; }
      const box = desk.getBoundingClientRect();
      if (armed && Math.abs((ev.clientX - box.left) / box.width - 0.5) < 0.18) {
        armed = false;
        setSlide(50);
      } else {
        armed = true;
        feedback.textContent = '종이를 잡았어요. 가운데 ＋를 눌러요.';
      }
    });
    desk.addEventListener('pointercancel', () => { drag = null; armed = false; });

    function move(side) {
      data.side = side;
      ctx.saveState();
      update();
    }
    function update() {
      scene.style.setProperty('--side', data.side);
      viewButtons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === data.side)));
      const captured = data.notes.includes(data.side);
      capture.disabled = captured;
      capture.textContent = captured ? sides[data.side] + ' 기록함 ✓' : '이 자리 기록하기';
      overlay.hidden = data.notes.length !== 2;
      evidence.hidden = overlay.hidden || Math.abs(data.slide - 50) > 3;
      slider.value = data.slide;
      desk.style.setProperty('--shift', ((data.slide - 50) * 0.64) + '%');
      desk.classList.toggle('aligned', !evidence.hidden);
      feedback.textContent = !evidence.hidden ? '두 표식이 만났어요. 수첩에 장절이 열렸어요.'
        : overlay.hidden ? sides[data.side] + ' 자리 · ' + pages[data.side].title + (captured ? ' ✓ 다른 자리에서도 기록해요.' : ' · 이 단서를 기록해요.')
          : '두 자리의 기록을 모았어요.';
    }
    update();

    /* D06 · 온우의 행렬 영상 책갈피 + 내가 고른 행렬의 두 순간 비교 */
    if (typeof data.filmMuted !== 'boolean') data.filmMuted = true;
    if (!Number.isFinite(data.pairMix)) data.pairMix = 50;
    const video = el('video', {
      controls: true, playsinline: true, muted: data.filmMuted, preload: 'metadata',
      'aria-label': '왼쪽과 오른쪽에서 본 궤와 장막',
      poster: 'media/lookout-poster.webp', src: 'media/lookout.mp4'
    });
    video.muted = data.filmMuted;
    let filmDuration = 8.0;
    let filmUnavailable = false;
    let pendingSeek = data.filmTime > 0 ? data.filmTime : null;

    const filmTimeLabel = el('span', { class: 'film-time-readout', 'data-film-time': 'true' });
    const filmStatus = el('p', { class: 'film-status', 'data-film-status': 'true', role: 'status', 'aria-atomic': 'true' });
    const filmFallback = el('p', { class: 'film-fallback', 'data-film-fallback': 'true', hidden: true,
      text: '이 기기에서는 영상을 열 수 없어요. 위의 두 자리 그림 놀이와 장절 기록으로 끝까지 탐험할 수 있어요.' });
    const pinBar = el('div', { class: 'film-track-pins', 'aria-hidden': 'true' });
    const scrubber = el('input', {
      type: 'range', class: 'film-scrubber', 'data-film-scrubber': 'true',
      min: '0', max: String(filmDuration), step: '0.1', value: String(data.filmTime || 0),
      'aria-label': '탐험대 필름 재생 위치 이동'
    });
    const togglePlayBtn = el('button', {
      type: 'button', class: 'film-btn', 'data-film-action': 'toggle-play',
      on: { click: () => {
        if (filmUnavailable) return;
        if (video.paused) {
          const p = video.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } else {
          video.pause();
          data.filmTime = roundTenth(video.currentTime);
          ctx.saveState();
          updateFilmUI('탐험대 필름 ' + formatFilmTime(data.filmTime) + '에서 멈추었어요.');
        }
      } }
    }, '재생');
    const toggleMuteBtn = el('button', {
      type: 'button', class: 'film-btn', 'data-film-action': 'toggle-mute',
      'aria-pressed': String(data.filmMuted),
      on: { click: () => {
        if (filmUnavailable) return;
        data.filmMuted = !data.filmMuted;
        video.muted = data.filmMuted;
        ctx.saveState();
        updateFilmUI(data.filmMuted ? '영상 소리를 껐어요.' : '영상 소리를 켰어요.');
      } }
    }, data.filmMuted ? '소리 끔' : '소리 켬');
    const stepBackBtn = el('button', {
      type: 'button', class: 'film-btn', 'data-film-step': '-1', 'aria-label': '필름 1초 뒤로',
      on: { click: () => stepFilm(-1) }
    }, '−1초');
    const stepFwdBtn = el('button', {
      type: 'button', class: 'film-btn', 'data-film-step': '1', 'aria-label': '필름 1초 앞으로',
      on: { click: () => stepFilm(1) }
    }, '+1초');
    const addMarkBtn = el('button', {
      type: 'button', class: 'film-btn film-btn-pin', 'data-film-action': 'add-mark',
      on: { click: () => addBookmark() }
    }, '책갈피 꽂기');
    const markList = el('div', { class: 'film-mark-list', role: 'group', 'aria-label': '탐험대 필름 책갈피 두 개' });

    /* 두 순간 실제 프레임 캡처 및 나란히·넘겨 보기 비교 */
    const frameCanvases = [0, 1].map(idx => el('canvas', {
      class: 'film-pair-canvas', width: '320', height: '180', 'data-pair-canvas': String(idx), 'aria-hidden': 'true'
    }));
    const wipeCanvases = [0, 1].map(idx => el('canvas', {
      class: 'film-wipe-canvas', width: '320', height: '180', 'data-wipe-canvas': String(idx), 'aria-hidden': 'true'
    }));
    const frameTimes = [null, null];
    const frameCaptured = [false, false];
    let samplerVideo = null;
    let captureQueue = [];
    let capturing = false;

    function paintCanvasFromVideo(slotIdx, sourceVideo, tSec) {
      if (!sourceVideo || sourceVideo.videoWidth <= 0 || sourceVideo.videoHeight <= 0) return false;
      const targets = [frameCanvases[slotIdx], wipeCanvases[slotIdx]];
      for (const cvs of targets) {
        const g = cvs.getContext('2d');
        if (g) {
          g.clearRect(0, 0, cvs.width, cvs.height);
          g.drawImage(sourceVideo, 0, 0, cvs.width, cvs.height);
        }
        cvs.setAttribute('data-frame-captured', 'true');
        cvs.setAttribute('data-frame-time', String(tSec));
      }
      frameTimes[slotIdx] = tSec;
      frameCaptured[slotIdx] = true;
      return true;
    }

    function ensureSampler() {
      if (samplerVideo || filmUnavailable) return samplerVideo;
      samplerVideo = document.createElement('video');
      samplerVideo.muted = true;
      samplerVideo.playsInline = true;
      samplerVideo.preload = 'auto';
      samplerVideo.src = video.currentSrc || video.getAttribute('src') || 'media/lookout.mp4';
      return samplerVideo;
    }

    function drainCaptureQueue() {
      if (capturing || !captureQueue.length || filmUnavailable) return;
      const job = captureQueue.shift();
      const mark = data.bookmarks[job.slotIdx];
      if (!mark || Math.abs(mark.time - job.time) > 0.05) {
        drainCaptureQueue();
        return;
      }
      if (video.readyState >= 2 && video.videoWidth > 0 && Math.abs(video.currentTime - job.time) < 0.2) {
        paintCanvasFromVideo(job.slotIdx, video, job.time);
        updatePairUI();
        drainCaptureQueue();
        return;
      }
      const sv = ensureSampler();
      if (!sv) return;
      capturing = true;
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        sv.removeEventListener('seeked', onSeeked);
        sv.removeEventListener('loadeddata', onLoaded);
        sv.removeEventListener('error', onErr);
        capturing = false;
        updatePairUI();
        drainCaptureQueue();
      };
      const onSeeked = () => {
        paintCanvasFromVideo(job.slotIdx, sv, job.time);
        finish();
      };
      const onLoaded = () => {
        const clamped = Math.max(0, Math.min(isFinite(sv.duration) && sv.duration > 0 ? sv.duration - 0.05 : filmDuration, job.time));
        if (Math.abs(sv.currentTime - clamped) < 0.08 && sv.videoWidth > 0) {
          paintCanvasFromVideo(job.slotIdx, sv, job.time);
          finish();
        } else {
          try { sv.currentTime = clamped; } catch (e) { finish(); }
        }
      };
      const onErr = () => finish();
      sv.addEventListener('seeked', onSeeked);
      sv.addEventListener('loadeddata', onLoaded);
      sv.addEventListener('error', onErr);
      setTimeout(finish, 1800);
      if (sv.readyState >= 2) {
        onLoaded();
      } else {
        try { sv.load(); } catch (e) { finish(); }
      }
    }

    function requestFrameCapture(slotIdx, timeSec) {
      if (filmUnavailable) return;
      captureQueue = captureQueue.filter(j => j.slotIdx !== slotIdx);
      captureQueue.push({ slotIdx, time: roundTenth(timeSec) });
      drainCaptureQueue();
    }

    const pairReadout = el('span', { class: 'film-pair-readout', 'data-film-pair-readout': 'true' });
    const pairCardsRow = el('div', { class: 'film-pair-cards', role: 'group', 'aria-label': '내가 고른 두 순간 프레임' });
    const pairBaseLayer = el('div', { class: 'film-wipe-layer base' }, wipeCanvases[1]);
    const pairTopLayer = el('div', { class: 'film-wipe-layer top' }, wipeCanvases[0]);
    const pairDivider = el('span', { class: 'film-wipe-divider', 'aria-hidden': 'true' },
      el('span', { class: 'film-wipe-knob', text: '‹ ›' }));
    const pairStage = el('div', {
      class: 'film-pair-stage',
      'data-film-pair-stage': 'true',
      'aria-label': '두 순간 겹쳐 넘겨 보기'
    }, pairBaseLayer, pairTopLayer, pairDivider);
    const pairLeftBtn = el('button', {
      type: 'button', class: 'film-pair-step', 'data-film-pair-jump': '100',
      on: { click: () => setPairMix(100) }
    }, '1번 쪽');
    const pairRightBtn = el('button', {
      type: 'button', class: 'film-pair-step', 'data-film-pair-jump': '0',
      on: { click: () => setPairMix(0) }
    }, '2번 쪽');
    const pairSlider = el('input', {
      type: 'range', class: 'film-pair-slider', 'data-film-pair-slider': 'true',
      min: '0', max: '100', step: '5', value: String(data.pairMix),
      'aria-label': '1번 순간과 2번 순간 넘겨 보기 손잡이',
      on: {
        input: ev => setPairMix(Number(ev.currentTarget.value), false),
        change: ev => setPairMix(Number(ev.currentTarget.value), true)
      }
    });
    const pairWipeWrap = el('div', { class: 'film-pair-wipe', 'data-film-pair-wipe': 'true' },
      pairStage,
      el('div', { class: 'film-pair-controls' }, pairLeftBtn, pairSlider, pairRightBtn)
    );
    const pairHint = el('p', { class: 'film-pair-hint', 'data-film-pair-hint': 'true' });
    const filmPairBox = el('section', {
      class: 'film-pair-box', 'data-film-pair-box': 'true', hidden: true, 'aria-label': '내가 고른 행렬의 두 순간 비교'
    },
      el('div', { class: 'film-pair-head' },
        el('strong', { text: '내가 고른 행렬의 두 순간' }),
        pairReadout
      ),
      pairCardsRow,
      pairWipeWrap,
      pairHint
    );

    function setPairMix(val, saveNow = true) {
      data.pairMix = Math.max(0, Math.min(100, Math.round(val / 5) * 5));
      if (saveNow) ctx.saveState();
      updatePairUI();
    }

    function updatePairUI() {
      const hasAny = !filmUnavailable && data.bookmarks.length > 0;
      const hasTwo = !filmUnavailable && data.bookmarks.length >= 2;
      filmPairBox.hidden = !hasAny;
      filmPairBox.setAttribute('data-film-pair-ready', String(hasTwo));
      filmPairBox.setAttribute('data-film-pair-count', String(data.bookmarks.length));
      if (!hasAny) return;

      const cards = [0, 1].map(idx => {
        const mark = data.bookmarks[idx];
        if (!mark) {
          return el('div', { class: 'film-pair-card empty', 'data-film-pair-empty': String(idx) },
            el('span', { text: (idx + 1) + '번 순간 · 아직 비어 있음' })
          );
        }
        return el('button', {
          type: 'button',
          class: 'film-pair-card filled' + (data.activeMark === idx ? ' active' : ''),
          'data-film-pair-frame': String(idx),
          'data-film-pair-time': String(mark.time),
          'data-frame-ready': String(frameCaptured[idx] && frameTimes[idx] === mark.time),
          'aria-pressed': String(data.activeMark === idx),
          'aria-label': (idx + 1) + '번 순간 · 필름 ' + formatFilmTime(mark.time) + ' · 누르면 그 시점으로 이동',
          on: { click: () => jumpToBookmark(idx) }
        },
          frameCanvases[idx],
          el('span', { class: 'film-pair-caption', text: (idx + 1) + '번 순간 · ' + formatFilmTime(mark.time) })
        );
      });
      pairCardsRow.replaceChildren(...cards);

      pairStage.style.setProperty('--pair-mix', data.pairMix + '%');
      pairStage.setAttribute('data-pair-mix', String(data.pairMix));
      pairSlider.value = String(data.pairMix);
      pairSlider.disabled = !hasTwo;
      pairLeftBtn.disabled = !hasTwo;
      pairRightBtn.disabled = !hasTwo;
      pairWipeWrap.hidden = !hasTwo;
      pairReadout.textContent = hasTwo
        ? '1번 ' + data.pairMix + '% · 2번 ' + (100 - data.pairMix) + '%'
        : '1개 선택됨 · 1개 더 꽂으면 넘겨 보기';
      pairHint.textContent = hasTwo
        ? '손잡이를 밀어 두 순간을 넘겨 보고, 각 프레임을 누르면 원래 재생 시점으로 돌아가요.'
        : '2번 책갈피를 하나 더 꽂으면 두 순간을 나란히 넘겨 볼 수 있어요.';
    }

    function currentFilmTime() {
      if (!filmUnavailable && video.readyState >= 1 && isFinite(video.currentTime)) {
        return roundTenth(video.currentTime);
      }
      return roundTenth(data.filmTime);
    }

    function seekFilm(targetSec, message) {
      if (filmUnavailable) return;
      const clamped = roundTenth(Math.max(0, Math.min(filmDuration, targetSec)));
      video.pause();
      data.filmTime = clamped;
      if (video.readyState >= 1) {
        try { video.currentTime = clamped; } catch (e) {}
        pendingSeek = null;
      } else {
        pendingSeek = clamped;
      }
      ctx.saveState();
      updateFilmUI(message);
    }

    function stepFilm(deltaSec) {
      if (filmUnavailable) return;
      const next = roundTenth(Math.max(0, Math.min(filmDuration, currentFilmTime() + deltaSec)));
      seekFilm(next, '탐험대 필름 ' + formatFilmTime(next) + ' 위치로 옮겼어요.');
    }

    function addBookmark() {
      if (filmUnavailable) return;
      video.pause();
      const t = currentFilmTime();
      data.filmTime = t;
      const dupIdx = data.bookmarks.findIndex(b => Math.abs(b.time - t) < 0.35);
      if (dupIdx !== -1) {
        data.activeMark = dupIdx;
        ctx.saveState();
        updateFilmUI('이미 ' + (dupIdx + 1) + '번 책갈피(' + formatFilmTime(data.bookmarks[dupIdx].time) + ')가 같은 순간에 꽂혀 있어요. 다른 순간으로 옮겨 봐요.');
        return;
      }
      if (data.bookmarks.length >= 2) {
        ctx.saveState();
        updateFilmUI('책갈피 두 개가 모두 꽂혀 있어요. 아래 1번·2번 옆의 바꾸기 단추로 하나만 바꿀 수 있어요.');
        return;
      }
      const slotIdx = data.bookmarks.length;
      data.bookmarks.push({ time: t });
      data.activeMark = slotIdx;
      if (ctx.state.journal[sc.id]) {
        ctx.state.journal[sc.id].filmBookmarks = data.bookmarks.map(b => ({ time: b.time }));
      }
      ctx.saveState();
      requestFrameCapture(slotIdx, t);
      updateFilmUI('탐험대 필름 ' + formatFilmTime(t) + '에 ' + (slotIdx + 1) + '번 책갈피를 꽂았어요.');
    }

    function replaceBookmark(slotIdx) {
      if (filmUnavailable || slotIdx < 0 || slotIdx >= data.bookmarks.length) return;
      video.pause();
      const t = currentFilmTime();
      data.filmTime = t;
      const otherIdx = data.bookmarks.findIndex((b, idx) => idx !== slotIdx && Math.abs(b.time - t) < 0.35);
      if (otherIdx !== -1) {
        updateFilmUI((otherIdx + 1) + '번 책갈피와 같은 순간이에요. 다른 순간으로 옮긴 뒤 바꿔 봐요.');
        return;
      }
      if (Math.abs(data.bookmarks[slotIdx].time - t) < 0.35) {
        updateFilmUI((slotIdx + 1) + '번 책갈피와 같은 순간이에요. 다른 순간으로 옮긴 뒤 바꿔 봐요.');
        return;
      }
      data.bookmarks[slotIdx] = { time: t };
      data.activeMark = slotIdx;
      frameCaptured[slotIdx] = false;
      frameTimes[slotIdx] = null;
      if (ctx.state.journal[sc.id]) {
        ctx.state.journal[sc.id].filmBookmarks = data.bookmarks.map(b => ({ time: b.time }));
      }
      ctx.saveState();
      requestFrameCapture(slotIdx, t);
      updateFilmUI((slotIdx + 1) + '번 책갈피를 탐험대 필름 ' + formatFilmTime(t) + '로 바꿨어요.');
    }

    function jumpToBookmark(slotIdx) {
      if (filmUnavailable || slotIdx < 0 || slotIdx >= data.bookmarks.length) return;
      const mark = data.bookmarks[slotIdx];
      data.activeMark = slotIdx;
      seekFilm(mark.time, (slotIdx + 1) + '번 책갈피(탐험대 필름 ' + formatFilmTime(mark.time) + ') 장면으로 되돌아왔어요.');
    }

    scrubber.addEventListener('input', ev => {
      seekFilm(Number(ev.currentTarget.value));
    });
    scrubber.addEventListener('change', ev => {
      const t = roundTenth(Number(ev.currentTarget.value));
      seekFilm(t, '탐험대 필름 ' + formatFilmTime(t) + '에서 멈추었어요.');
    });

    video.addEventListener('loadedmetadata', () => {
      if (isFinite(video.duration) && video.duration > 0) {
        filmDuration = roundTenth(video.duration);
        scrubber.max = String(filmDuration);
      }
      if (pendingSeek !== null) {
        const target = Math.min(filmDuration, pendingSeek);
        try { video.currentTime = target; } catch (e) {}
        pendingSeek = null;
      }
      data.bookmarks.forEach((b, idx) => {
        if (!frameCaptured[idx] || frameTimes[idx] !== b.time) requestFrameCapture(idx, b.time);
      });
      updateFilmUI();
    });
    video.addEventListener('seeked', () => {
      if (filmUnavailable) return;
      const cur = roundTenth(video.currentTime);
      data.bookmarks.forEach((b, idx) => {
        if ((!frameCaptured[idx] || frameTimes[idx] !== b.time) && Math.abs(b.time - cur) < 0.2) {
          paintCanvasFromVideo(idx, video, b.time);
          updatePairUI();
        }
      });
    });
    video.addEventListener('timeupdate', () => {
      if (filmUnavailable) return;
      data.filmTime = roundTenth(video.currentTime);
      updateFilmUI();
    });
    video.addEventListener('play', () => updateFilmUI());
    video.addEventListener('pause', () => {
      if (!filmUnavailable) {
        data.filmTime = roundTenth(video.currentTime);
        ctx.saveState();
      }
      updateFilmUI();
    });
    video.addEventListener('error', () => {
      filmUnavailable = true;
      updateFilmUI('영상을 재생할 수 없어 두 자리 그림 놀이로 이어가요.');
    });

    function updateFilmUI(message) {
      const cur = currentFilmTime();
      filmTimeLabel.textContent = '탐험대 필름 ' + formatFilmTime(cur) + ' / ' + formatFilmTime(filmDuration);
      scrubber.value = String(Math.min(filmDuration, cur));
      scrubber.setAttribute('aria-valuetext', '탐험대 필름 재생 위치 ' + formatFilmTime(cur));
      scrubber.disabled = filmUnavailable;
      togglePlayBtn.disabled = filmUnavailable;
      togglePlayBtn.textContent = (!filmUnavailable && !video.paused) ? '멈춤' : '재생';
      toggleMuteBtn.disabled = filmUnavailable;
      toggleMuteBtn.textContent = data.filmMuted ? '소리 끔' : '소리 켬';
      toggleMuteBtn.setAttribute('aria-pressed', String(data.filmMuted));
      stepBackBtn.disabled = filmUnavailable;
      stepFwdBtn.disabled = filmUnavailable;
      addMarkBtn.disabled = filmUnavailable;
      addMarkBtn.textContent = data.bookmarks.length >= 2
        ? '책갈피 2 / 2 꽂힘'
        : '책갈피 꽂기 (' + data.bookmarks.length + '/2)';
      filmFallback.hidden = !filmUnavailable;
      video.hidden = filmUnavailable;

      pinBar.replaceChildren(...data.bookmarks.map((b, idx) => {
        const pct = filmDuration > 0 ? Math.max(0, Math.min(100, (b.time / filmDuration) * 100)) : 0;
        const pin = el('span', {
          class: 'film-track-pin' + (data.activeMark === idx ? ' active' : ''),
          'data-film-pin': String(idx),
          text: String(idx + 1)
        });
        pin.style.left = pct.toFixed(1) + '%';
        return pin;
      }));

      const slots = [0, 1].map(idx => {
        const mark = data.bookmarks[idx];
        if (!mark) {
          return el('div', { class: 'film-mark-slot empty', 'data-film-slot': String(idx) },
            el('span', { class: 'film-mark-empty', text: (idx + 1) + '번 책갈피 · 비어 있음' })
          );
        }
        return el('div', { class: 'film-mark-slot filled', 'data-film-slot': String(idx) },
          el('button', {
            type: 'button',
            class: 'film-mark-jump',
            'data-film-mark': String(idx),
            'data-film-mark-time': String(mark.time),
            'aria-pressed': String(data.activeMark === idx),
            disabled: filmUnavailable,
            on: { click: () => jumpToBookmark(idx) }
          }, (idx + 1) + '번 · 필름 ' + formatFilmTime(mark.time) + ' 보기'),
          el('button', {
            type: 'button',
            class: 'film-mark-replace',
            'data-film-replace': String(idx),
            'aria-label': (idx + 1) + '번 책갈피를 지금 재생 위치로 바꾸기',
            disabled: filmUnavailable,
            on: { click: () => replaceBookmark(idx) }
          }, '바꾸기')
        );
      });
      markList.replaceChildren(...slots);
      updatePairUI();
      if (message) filmStatus.textContent = message;
      else if (!filmStatus.textContent) {
        filmStatus.textContent = data.bookmarks.length
          ? '책갈피를 누르면 그 재생 위치로 되돌아가요.'
          : '영상을 멈추고 탐험대 필름에 책갈피 두 개를 꽂아 봐요.';
      }
    }

    const filmDeck = el('div', { class: 'film-bookmark-deck', 'data-film-deck': 'true' },
      el('div', { class: 'film-deck-head' },
        el('span', { class: 'film-deck-title', text: '온우의 필름 책갈피 · 재생 위치 표식' }),
        filmTimeLabel
      ),
      filmFallback,
      el('div', { class: 'film-scrubber-wrap' }, pinBar, scrubber),
      el('div', { class: 'film-controls' }, togglePlayBtn, toggleMuteBtn, stepBackBtn, stepFwdBtn, addMarkBtn),
      markList,
      filmPairBox,
      filmStatus
    );

    const film = el('details', { class: 'lookout-film', 'data-film-bookmarks-panel': 'true' },
      el('summary', { text: '두 자리 관찰 영상 · 필름 책갈피' }),
      video,
      filmDeck
    );
    film.open = data.filmOpen === true;
    film.addEventListener('toggle', () => {
      data.filmOpen = film.open;
      if (!film.open) video.pause();
      else {
        data.bookmarks.forEach((b, idx) => {
          if (!frameCaptured[idx] || frameTimes[idx] !== b.time) requestFrameCapture(idx, b.time);
        });
      }
      ctx.saveState();
      updateFilmUI();
    });
    updateFilmUI();

    return el('section', { class: 'field-panel', 'data-field': sc.id },
      el('div', { class: 'field-heading' }, el('h2', { text: '행렬을 보는 두 자리' }), el('small', { text: '탐험대 이야기' })),
      scene, views, capture, feedback, overlay, evidence, lastRecord(ctx, sc), film);
  }

  function lamp(ctx, sc, cards) {
    const el = ctx.el, data = ctx.state.lamp;
    const joint = el('span', { class: 'lamp-joint' });
    const diagram = el('div', { class: 'lamp-wiring', role: 'img' },
      el('span', { class: 'lamp-lead' }), joint, el('span', { class: 'lamp-socket' }),
      el('span', { class: 'lamp-head' }));
    const readout = el('p', { class: 'field-feedback', role: 'status' });
    const rotate = button(el, 'rotate', '조각 돌리기 ↻', () => {
      data.last = data.turn;
      data.turn = (data.turn + 1) % 4;
      commit();
    });
    const undo = button(el, 'undo', '한 번 되돌리기', () => {
      data.turn = data.last;
      data.last = null;
      commit();
    });
    const fit = button(el, 'fit', '홈에 끼우기', () => {
      if (data.turn !== 1) { readout.textContent = '선 끝을 왼쪽 선과 아래 홈에 맞춰요.'; return; }
      data.fitted = true;
      commit();
      targets[0].focus();
    });
    const targets = cards.map((card, index) => button(el, 'light-' + index,
      el('span', {}, el('span', { class: 'lamp-clue-icon', html: ctx.ART.icon(card.icon) }), card.title),
      () => {
        data.lit = index;
        if (!data.order.includes(index)) data.order.push(index);
        commit();
      }));
    const spread = el('div', { class: 'lamp-pages' }, targets);
    const refs = el('div', { class: 'field-evidence' });
    const keep = button(el, 'keep-light', '관찰 순서를 일지에 남기기', () => {
      record(ctx, sc, data, data.order.map(i => cards[i].title).join(' → ') + ' 순서로 빛을 비추었어요.');
    });
    function commit() { ctx.saveState(); update(); }
    function update() {
      joint.style.transform = 'rotate(' + ((data.turn - 1) * 90) + 'deg)';
      diagram.classList.toggle('lit', data.fitted);
      const directions = ['아래·오른쪽', '왼쪽·아래', '위·왼쪽', '오른쪽·위'];
      const line = '조각 끝 방향 · ' + directions[data.turn];
      diagram.setAttribute('aria-label', line);
      rotate.disabled = fit.disabled = data.fitted;
      undo.disabled = data.fitted || data.last === null;
      spread.classList.toggle('powered', data.fitted);
      spread.style.setProperty('--beam-end', data.lit === 1 ? '77%' : data.lit === 0 ? '23%' : '50%');
      targets.forEach((btn, i) => {
        btn.disabled = !data.fitted;
        btn.setAttribute('aria-pressed', String(data.lit === i));
      });
      refs.replaceChildren(...data.order.map((i, n) => el('p', {},
        el('strong', { text: (n + 1) + '. ' + cards[i].title }), ' · ' + cards[i].ref)));
      refs.hidden = !data.order.length;
      keep.hidden = data.order.length !== 2;
      readout.textContent = !data.fitted ? line + ' · 왼쪽 선과 아래 홈을 이어요.'
        : data.lit === null ? '등이 켜졌어요. 먼저 비출 그림을 골라요.' : cards[data.lit].title + ' · ' + cards[data.lit].ref;
    }
    update();
    return el('section', { class: 'field-panel lamp-panel', 'data-field': sc.id },
      el('div', { class: 'field-heading' }, el('h2', { text: '휴의 관찰등' }), el('small', { text: '탐험대 이야기' })),
      diagram, el('div', { class: 'field-controls' }, rotate, undo, fit), readout, spread, refs, keep, lastRecord(ctx, sc));
  }

  const hints = {
    'temple-gifts': ['휴 · 그림에서 비추고 싶은 곳을 골라 봐.', '밝아진 모습을 수첩에 담아 봐.', '다른 곳을 비춰 봐. 세 모습을 담으면 물음이 열려.'],
    D08: ['온우 · 지도에서 먼저 살펴보고 싶은 곳을 눌러 봐.', '다른 곳을 누르면 방문 순서대로 선이 이어져.', '숫자가 없는 곳을 찾아봐. 세 곳을 잇고 나면 물음이 열려.'],
    D07: ['휴 · 식탁에 놓인 둥근 빵을 찾아봐.', '그릇 안에 보랏빛 포도가 보여.', '식탁 앞에 걸친 천의 줄무늬도 살펴봐.'],
    D05: ['휴 · 그림 한 장과 단서 한 장을 뒤집어 봐.', '첫 번째 만남과 나중 만남의 장절이 달라.', '장소 그림과 짝이 되는 단서도 있어.'],
    D04: ['휴 · 종이 위를 왼쪽에서 오른쪽으로 문질러 봐.', '아직 옅은 곳을 찾아 손가락을 움직여 봐.', '위쪽, 가운데, 아래쪽 단추로도 탁본을 뜰 수 있어.'],
    D03: ['휴 · 동그란 화살표가 있는 조각을 눌러 봐.', '푸른 천과 두 친구의 손이 이어지게 돌려 봐.', '완성 그림을 한 번 펼쳐서 비교해 봐.'],
    D01: ['최온 · 양이 가운데 보이면 수첩에 담아 봐.', '양옆의 화살표로도 들판을 둘러볼 수 있어.', '올리브나무와 돌담, 바위 곁을 살펴봐.'],
    D02: ['최온 · 화살표를 누르면 자리가 바뀌어.', '사진 찍기를 눌러 지금 보이는 돌을 담아 봐.', '다른 자리에서도 찍고 수첩에 넣을 한 장을 골라 봐.'],
    D06: ['온우 · 지금 자리에서 보이는 단서를 기록해 봐.', '다른 자리로 옮겨 한 번 더 기록해 봐.', '두 기록의 ＋가 만나도록 종이를 옮겨 봐.'],
    D09: ['휴 · 왼쪽 선과 아래 홈을 살펴봐.', '조각을 돌려 두 끝이 맞으면 끼워 봐.', '불이 켜지면 두 그림에 차례로 비춰 봐.']
  };
  let hintTimers = [], activeKey = '', acted = false;
  function clearTimers() { hintTimers.forEach(clearTimeout); hintTimers = []; }
  function attachHints(ctx, panel, sceneId) {
    clearTimers();
    const activity = panel && (panel.dataset.hints || sceneId);
    const key = panel ? activity + ctx.state.ageTier : '';
    if (key !== activeKey) { activeKey = key; acted = false; }
    if (!panel) return;
    const el = ctx.el;
    let index = 0;
    const note = el('span', { role: 'status' });
    function reveal() {
      note.textContent = hints[activity][index];
      index = (index + 1) % hints[activity].length;
    }
    const help = button(el, 'hint', '동료 힌트', reveal);
    const hintRow = el('div', { class: 'field-hint' }, help, note);
    panel.querySelector('.field-feedback, .brook-camera-status').after(hintRow);
    function cancel() { acted = true; clearTimers(); }
    panel.addEventListener('click', cancel, true);
    panel.addEventListener('pointerdown', cancel, true);
    panel.addEventListener('keydown', ev => { if (ev.key !== 'Tab') cancel(); }, true);
    if (!acted) {
      const waits = { t1: [10, 20, 30], t2: [15, 30, 45], t3: [25] };
      hintTimers = waits[ctx.state.ageTier].map(sec => setTimeout(reveal, sec * 1000));
    }
  }
  window.BO_DAVID.field = { procession, lamp, lookoutState, lampState, attachHints };
})();
