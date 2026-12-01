/* D01 · 탐험대 망원경 */
(function () {
  'use strict';

  const sheep = [
    { id: 'grazing', label: '풀을 뜯는 양', image: 'media/sheep-grazing.webp' },
    { id: 'lamb', label: '귀를 세운 어린양', image: 'media/sheep-lamb.webp' },
    { id: 'resting', label: '앉아 쉬는 양', image: 'media/sheep-resting.webp' }
  ];
  const places = [
    { name: '올리브나무 곁', x: 24, bottom: 17 },
    { name: '돌담 앞', x: 50, bottom: 25 },
    { name: '바위 곁', x: 76, bottom: 14 }
  ];
  let rememberedMuted = false;
  let activeCleanup = null;
  let sharedAudioCtx = null;
  let lastAudioState = {
    active: false,
    playing: false,
    muted: false,
    armed: false,
    dir: 'done',
    band: 'done',
    intervalMs: 0,
    pulses: 0,
    targetId: null
  };

  function clampPan(value) {
    return Math.max(0, Math.min(100, Math.round(value)));
  }
  function restore(raw) {
    const hasRaw = raw && typeof raw === 'object';
    raw = hasRaw ? raw : {};
    const seen = Array.isArray(raw.seen) ? [...new Set(raw.seen.filter(id => sheep.some(s => s.id === id)))] : [];
    let soundMuted;
    if (typeof raw.soundMuted === 'boolean') {
      soundMuted = raw.soundMuted;
      rememberedMuted = soundMuted;
    } else if (hasRaw && Object.keys(raw).length > 0) {
      soundMuted = rememberedMuted;
    } else {
      soundMuted = false;
    }
    return {
      pan: Number.isFinite(raw.pan) ? clampPan(raw.pan) : 50,
      layout: [0, 1, 2].includes(raw.layout) ? raw.layout : 0,
      seen,
      finished: seen.length === sheep.length && raw.finished === true,
      soundMuted
    };
  }
  function label(id) { return sheep.find(s => s.id === id).label; }
  function audioState() { return Object.assign({}, lastAudioState); }

  function render(ctx, sc, choices) {
    if (activeCleanup) activeCleanup();

    const el = ctx.el, run = ctx.state.pasture;
    if (typeof run.soundMuted !== 'boolean') run.soundMuted = rememberedMuted;
    rememberedMuted = run.soundMuted;

    const flock = places.map((place, index) => sheep[(index + run.layout) % sheep.length]);
    const animals = flock.map((s, i) => {
      const image = el('img', { class: 'meadow-sheep', src: s.image, alt: '', draggable: 'false', 'data-sheep': s.id });
      image.style.left = places[i].x + '%';
      image.style.bottom = places[i].bottom + '%';
      return image;
    });
    const world = el('div', { class: 'meadow-world', 'aria-hidden': 'true' },
      el('img', { class: 'meadow-land', src: 'media/pasture.webp', alt: '', draggable: 'false' }), animals);
    const count = el('span', { class: 'meadow-count' });
    const bellPill = el('span', { class: 'meadow-bell-pill', 'data-bell-pill': '', 'aria-hidden': 'true' });
    const lens = el('div', { class: 'meadow-lens', role: 'slider', tabindex: '0',
      'aria-label': '들판 망원경 방향', 'aria-valuemin': '0', 'aria-valuemax': '100' },
      world, el('div', { class: 'meadow-glass', 'aria-hidden': 'true' }),
      el('div', { class: 'meadow-frame', 'aria-hidden': 'true' }), bellPill, count);
    const notice = el('p', { class: 'field-feedback', role: 'status', 'aria-atomic': 'true' });
    function control(action, text, listener, name) {
      return el('button', { type: 'button', class: 'meadow-button', 'data-pasture-action': action,
        'aria-label': name, on: { click: listener } }, text);
    }
    const left = control('left', '‹', () => { armListening(); panTo(run.pan - 10); }, '망원경을 왼쪽으로');
    const right = control('right', '›', () => { armListening(); panTo(run.pan + 10); }, '망원경을 오른쪽으로');
    const log = control('observe', '수첩에 담기', () => { armListening(); observe(); });

    const bellBars = [0, 1, 2].map(() => el('i', { class: 'meadow-bell-bar', 'aria-hidden': 'true' }));
    const bellText = el('span', { class: 'meadow-bell-text' });
    const bellSub = el('span', { class: 'meadow-bell-sub' });
    const soundBtn = el('button', {
      type: 'button',
      class: 'meadow-sound-btn',
      'data-pasture-action': 'sound',
      'aria-pressed': String(!run.soundMuted),
      on: { click: toggleSound }
    });
    const soundBar = el('div', { class: 'meadow-sound-bar', 'data-bell-bar': '' },
      el('div', { class: 'meadow-bell-cue' },
        el('span', { class: 'meadow-bell-bars', 'aria-hidden': 'true' }, bellBars),
        el('span', { class: 'meadow-bell-copy' }, bellText, bellSub)
      ),
      soundBtn
    );

    const stamps = sheep.map(s => el('li', { 'data-stamp': s.id },
      el('img', { src: s.image, alt: '' }), el('span', { text: s.label })));
    const title = el('h3', { tabindex: '-1', text: sc.question });
    const question = el('section', { class: 'meadow-question' },
      el('span', { class: 'ref', text: sc.ref }), title, el('div', { class: 'choices' }, choices));

    const video = el('video', { controls: true, playsinline: true, muted: true, preload: 'none',
      'aria-label': '베들레헴 들판을 한 바퀴 보는 무음 영상', poster: 'media/pasture-poster.webp', src: 'media/pasture.mp4' });
    const film = el('details', { class: 'lookout-film' }, el('summary', { text: '들판 한 바퀴 영상 보기' }), video);
    film.addEventListener('toggle', () => { if (!film.open) video.pause(); });

    const panel = el('section', { class: 'meadow-panel', 'data-field': 'D01' },
      el('header', { class: 'meadow-heading' }, el('h2', { text: '베들레헴 들판 망원경' }), el('small', { text: '탐험대 이야기' })),
      lens,
      el('div', { class: 'meadow-controls' }, left, log, right),
      soundBar,
      el('p', { class: 'meadow-guide', text: '들판을 밀어 양을 가운데 맞추고 수첩에 담아요.' }),
      notice, el('ul', { class: 'meadow-stamps', 'aria-label': '양 관찰 수첩' }, stamps),
      question, film);

    let drag = null;
    let armed = false;
    let destroyed = false;
    let bellTimer = null;
    let pulseTimer = null;
    let activeGain = null;
    let pulses = 0;
    let lastScheduledInterval = 0;
    let observer = null;

    function currentPlace() {
      // The panorama is twice as wide as the lens. Its centre sweeps from 25% to 75%.
      const centre = 25 + run.pan / 2;
      return places.findIndex(p => Math.abs(p.x - centre) <= 6);
    }

    function bellTarget() {
      const centre = 25 + run.pan / 2;
      let best = null;
      for (let i = 0; i < places.length; i++) {
        if (run.seen.includes(flock[i].id)) continue;
        const delta = places[i].x - centre;
        const dist = Math.abs(delta);
        if (!best || dist < best.dist) {
          best = { index: i, id: flock[i].id, delta, dist };
        }
      }
      if (!best) {
        return { dir: 'done', band: 'done', intervalMs: 0, dist: 0, delta: 0, bars: 0, targetId: null };
      }
      const inFocus = best.dist <= 6;
      const dir = inFocus ? 'center' : (best.delta < 0 ? 'left' : 'right');
      const band = inFocus ? 'focus' : (best.dist <= 18 ? 'near' : (best.dist <= 34 ? 'mid' : 'far'));
      const intervalMs = inFocus ? 340 : Math.round(340 + Math.min(best.dist, 52) / 52 * 1060);
      const bars = inFocus ? 3 : (band === 'near' ? 3 : (band === 'mid' ? 2 : 1));
      return { dir, band, intervalMs, dist: best.dist, delta: best.delta, bars, targetId: best.id };
    }

    function cueCopy(info) {
      if (info.dir === 'done') {
        return { pill: '✓ 모두 찾음', text: '세 곳의 양을 모두 찾았어요' };
      }
      if (info.dir === 'center') {
        return { pill: '● 바로 앞', text: '가운데 바로 앞 · 방울이 가장 빨라요' };
      }
      const side = info.dir === 'left' ? '왼쪽' : '오른쪽';
      const arrow = info.dir === 'left' ? '◀ ' + side : side + ' ▶';
      const speed = info.band === 'near' ? '가까이 · 빠르게' : (info.band === 'mid' ? '중간 · 조금 빨라요' : '멀리 · 천천히');
      return { pill: arrow, text: arrow + ' · ' + speed };
    }

    function bellState(info) {
      if (destroyed) return 'stopped';
      if (info.dir === 'done') return 'stopped';
      if (run.soundMuted) return 'muted';
      return armed ? 'playing' : 'waiting';
    }

    function stopBellTimers() {
      if (bellTimer !== null) {
        clearTimeout(bellTimer);
        bellTimer = null;
      }
      if (pulseTimer !== null) {
        clearTimeout(pulseTimer);
        pulseTimer = null;
      }
      lastScheduledInterval = 0;
      bellPill.classList.remove('bell-ringing');
      soundBar.classList.remove('bell-ringing');
      if (activeGain && sharedAudioCtx) {
        try {
          const now = sharedAudioCtx.currentTime;
          activeGain.gain.cancelScheduledValues(now);
          activeGain.gain.setTargetAtTime(0.0001, now, 0.015);
        } catch (e) { /* ignore */ }
        activeGain = null;
      }
    }

    function syncAudioDiagnostic(info, state) {
      lastAudioState = {
        active: !destroyed && panel.isConnected,
        playing: state === 'playing' && bellTimer !== null,
        muted: Boolean(run.soundMuted),
        armed,
        dir: info.dir,
        band: info.band,
        intervalMs: info.intervalMs,
        pulses,
        targetId: info.targetId
      };
    }

    function ensureAudioContext() {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
          sharedAudioCtx = new Ctor();
        }
        if (sharedAudioCtx.state === 'suspended' && typeof sharedAudioCtx.resume === 'function') {
          sharedAudioCtx.resume().catch(() => {});
        }
        return sharedAudioCtx;
      } catch (e) {
        return null;
      }
    }

    function playChimeTone(info) {
      const audio = ensureAudioContext();
      if (!audio) return;
      try {
        const now = audio.currentTime;
        const baseFreq = info.band === 'focus' ? 880 : (info.band === 'near' ? 784 : (info.band === 'mid' ? 698 : 622));
        const peak = info.band === 'focus' ? 0.11 : (info.band === 'near' ? 0.09 : (info.band === 'mid' ? 0.07 : 0.055));

        const master = audio.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(peak, now + 0.012);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

        const osc1 = audio.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(baseFreq, now);

        const osc2 = audio.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(baseFreq * 2.756, now);

        const overtoneGain = audio.createGain();
        overtoneGain.gain.setValueAtTime(0.22, now);

        osc1.connect(master);
        osc2.connect(overtoneGain);
        overtoneGain.connect(master);

        if (typeof audio.createStereoPanner === 'function') {
          const panner = audio.createStereoPanner();
          panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, info.delta / 40)), now);
          master.connect(panner);
          panner.connect(audio.destination);
        } else {
          master.connect(audio.destination);
        }

        activeGain = master;
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.24);
        osc2.stop(now + 0.24);
      } catch (e) { /* ignore audio hardware errors */ }
    }

    function triggerBellPulse() {
      bellTimer = null;
      if (destroyed || !panel.isConnected) {
        teardown();
        return;
      }
      if (document.visibilityState === 'hidden') {
        stopBellTimers();
        syncAudioDiagnostic(bellTarget(), 'stopped');
        return;
      }
      const info = bellTarget();
      if (run.soundMuted || !armed || info.dir === 'done') {
        stopBellTimers();
        updateBellUi(info);
        return;
      }
      pulses += 1;
      playChimeTone(info);
      bellPill.classList.add('bell-ringing');
      soundBar.classList.add('bell-ringing');
      if (pulseTimer !== null) clearTimeout(pulseTimer);
      pulseTimer = setTimeout(() => {
        pulseTimer = null;
        bellPill.classList.remove('bell-ringing');
        soundBar.classList.remove('bell-ringing');
      }, 160);
      lastScheduledInterval = info.intervalMs;
      bellTimer = setTimeout(triggerBellPulse, info.intervalMs);
      soundBar.setAttribute('data-bell-pulses', String(pulses));
      syncAudioDiagnostic(info, 'playing');
    }

    function scheduleBell(immediate) {
      const info = bellTarget();
      const state = bellState(info);
      if (state !== 'playing' || document.visibilityState === 'hidden') {
        stopBellTimers();
        syncAudioDiagnostic(info, state);
        return;
      }
      if (immediate) {
        stopBellTimers();
        triggerBellPulse();
        return;
      }
      if (bellTimer === null || Math.abs(lastScheduledInterval - info.intervalMs) >= 60) {
        if (bellTimer !== null) clearTimeout(bellTimer);
        lastScheduledInterval = info.intervalMs;
        bellTimer = setTimeout(triggerBellPulse, Math.min(info.intervalMs, 260));
      }
      syncAudioDiagnostic(info, state);
    }

    function armListening() {
      if (destroyed) return;
      if (run.soundMuted) return;
      if (!armed) {
        armed = true;
        ensureAudioContext();
        const info = bellTarget();
        updateBellUi(info);
        scheduleBell(true);
      }
    }

    function toggleSound() {
      if (destroyed) return;
      run.soundMuted = !run.soundMuted;
      rememberedMuted = run.soundMuted;
      ctx.saveState();
      if (run.soundMuted) {
        stopBellTimers();
      } else {
        armed = true;
        ensureAudioContext();
      }
      const info = bellTarget();
      updateBellUi(info);
      if (!run.soundMuted) scheduleBell(true);
      else syncAudioDiagnostic(info, bellState(info));
    }

    function updateBellUi(info) {
      const state = bellState(info);
      const copy = cueCopy(info);
      bellPill.textContent = copy.pill;
      bellPill.setAttribute('data-bell-dir', info.dir);
      bellPill.setAttribute('data-bell-band', info.band);

      bellText.textContent = copy.text;
      if (info.dir === 'done') {
        bellSub.textContent = '방울 소리가 멈췄어요';
      } else if (state === 'muted') {
        bellSub.textContent = '소리 꺼짐 · 표시를 보고 찾아요';
      } else if (state === 'waiting') {
        bellSub.textContent = '망원경을 움직이면 방울 소리가 들려요';
      } else {
        bellSub.textContent = '가까울수록 방울 간격이 빨라져요';
      }

      bellBars.forEach((bar, i) => {
        bar.classList.toggle('on', i < info.bars);
      });

      soundBar.setAttribute('data-bell-dir', info.dir);
      soundBar.setAttribute('data-bell-band', info.band);
      soundBar.setAttribute('data-bell-interval', String(info.intervalMs));
      soundBar.setAttribute('data-bell-state', state);
      soundBar.setAttribute('data-bell-pulses', String(pulses));

      soundBtn.setAttribute('aria-pressed', String(!run.soundMuted));
      soundBtn.textContent = run.soundMuted ? '소리 끔' : '소리 켬';
      soundBtn.setAttribute('aria-label', run.soundMuted ? '방울 소리 켜기' : '방울 소리 끄기');

      syncAudioDiagnostic(info, state);
    }

    function onVisibilityChange() {
      if (destroyed) return;
      if (document.visibilityState === 'hidden') {
        stopBellTimers();
        syncAudioDiagnostic(bellTarget(), 'stopped');
      } else if (armed && !run.soundMuted && panel.isConnected) {
        scheduleBell(false);
      }
    }

    function teardown() {
      if (destroyed) return;
      destroyed = true;
      stopBellTimers();
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', teardown);
      lastAudioState = {
        active: false,
        playing: false,
        muted: Boolean(run.soundMuted),
        armed,
        dir: 'done',
        band: 'done',
        intervalMs: 0,
        pulses,
        targetId: null
      };
      if (activeCleanup === teardown) activeCleanup = null;
    }

    activeCleanup = teardown;
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', teardown);
    queueMicrotask(() => {
      if (destroyed) return;
      if (!panel.isConnected) {
        teardown();
        return;
      }
      if (typeof MutationObserver === 'function' && document.body) {
        observer = new MutationObserver(() => {
          if (!panel.isConnected) teardown();
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }
      syncAudioDiagnostic(bellTarget(), bellState(bellTarget()));
    });

    function paint() {
      world.style.transform = 'translateX(' + (-run.pan / 2) + '%)';
      const index = currentPlace();
      const description = index < 0 ? '들판을 조금 더 살펴봐요.' : places[index].name + ' · ' + flock[index].label;
      lens.setAttribute('aria-valuenow', run.pan);
      lens.setAttribute('aria-valuetext', description);
      lens.classList.toggle('in-focus', index >= 0);
      left.setAttribute('aria-disabled', String(run.pan === 0));
      right.setAttribute('aria-disabled', String(run.pan === 100));
      const recorded = index >= 0 && run.seen.includes(flock[index].id);
      log.disabled = index < 0 || recorded;
      log.textContent = recorded ? '수첩에 담았어요 ✓' : '수첩에 담기';
      const message = description + (recorded ? ' · 기록함' : '');
      if (notice.textContent !== message) notice.textContent = message;
      count.textContent = run.seen.length + ' / ' + sheep.length;
      stamps.forEach((stamp, i) => {
        const found = run.seen.includes(sheep[i].id);
        stamp.classList.toggle('recorded', found);
        stamp.setAttribute('aria-label', sheep[i].label + (found ? ' 기록함' : ' 찾는 중'));
      });
      question.hidden = run.seen.length !== sheep.length;
      const info = bellTarget();
      updateBellUi(info);
      if (armed && !run.soundMuted) scheduleBell(false);
    }
    function panTo(value) {
      const next = clampPan(value);
      if (next === run.pan) return;
      run.pan = next;
      paint();
      if (!drag) ctx.saveState();
    }
    function observe() {
      const i = currentPlace();
      if (i < 0 || run.seen.includes(flock[i].id)) return;
      run.seen.push(flock[i].id);
      ctx.saveState();
      paint();
      if (!question.hidden) title.focus();
      else lens.focus({ preventScroll: true });
    }

    // Keep a horizontal swipe from swallowing the next tap on the notebook button.
    lens.addEventListener('touchmove', ev => {
      if (drag && drag.moved && ev.cancelable) ev.preventDefault();
    }, { passive: false });
    lens.addEventListener('pointerdown', ev => {
      if (!ev.isPrimary || ev.button !== 0) return;
      armListening();
      drag = { id: ev.pointerId, x: ev.clientX, pan: run.pan, moved: false, target: ev.target.dataset.sheep };
      lens.setPointerCapture(ev.pointerId);
    });
    lens.addEventListener('pointermove', ev => {
      if (!drag || drag.id !== ev.pointerId) return;
      const dx = ev.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      if (drag.moved) panTo(drag.pan - dx / lens.clientWidth * 100);
    });
    function endDrag() {
      if (drag && drag.moved) ctx.saveState();
      drag = null;
    }
    lens.addEventListener('pointerup', ev => {
      if (!drag || drag.id !== ev.pointerId) return;
      const tap = !drag.moved && drag.target;
      endDrag();
      if (tap) {
        const i = flock.findIndex(s => s.id === tap);
        if (i === currentPlace()) observe();
        else panTo((places[i].x - 25) * 2);
      }
    });
    lens.addEventListener('lostpointercapture', endDrag);
    lens.addEventListener('keydown', ev => {
      switch (ev.key) {
        case 'ArrowLeft': armListening(); panTo(run.pan - 10); break;
        case 'ArrowRight': armListening(); panTo(run.pan + 10); break;
        case 'Home': armListening(); panTo(0); break;
        case 'End': armListening(); panTo(100); break;
        case 'Enter': case ' ': armListening(); observe(); break;
        default: return;
      }
      ev.preventDefault();
    });

    paint();
    return panel;
  }

  window.BO_DAVID.pasture = { restore, render, label, audioState };
})();
