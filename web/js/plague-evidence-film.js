// Manuscript and plague numbers differ. Pre-puzzle observations and narrated endings
// use different media even when they depict the same plague.
(() => {
  'use strict';
  const script = document.currentScript;
  const plagues = new Map([[7, '02'], [8, '03'], [9, '05'], [10, '06'], [11, '07']]);
  const packed = window.BO.plagueFilmFiles || {};

  function source(file) {
    if (packed[file]) return packed[file];
    return script?.src ? new URL('../../' + file, script.src).href : file;
  }

  function button(label) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = label;
    return el;
  }

  function film(card, options, replay) {
    const number = plagues.get(Number(card));
    if (!number || (replay && (!options.completed || number === '05'))) return null;
    const file = replay ? 'videos/exodus-palace/' + number + '.mp4' : 'videos/exodus-plagues/plague-' + number + '.mp4';
    const shell = document.createElement('section');
    shell.className = 'evidence-film';
    shell.setAttribute('aria-label', replay ? '결말 뒤 다시 보기' : '앞서 있었던 일');
    const player = document.createElement('video');
    player.dataset.filmFile = file;
    player.setAttribute('aria-label', replay ? '결말 뒤 왕궁 기록' : '글자와 소리가 없는 6초 관찰 영상');
    player.playsInline = true;
    player.controls = true;
    const hold = !replay && options.hold === true;
    player.autoplay = !hold || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    player.preload = 'metadata';
    player.defaultMuted = player.muted = !replay || options.muted === true;
    player.style.cssText = 'width:100%;height:clamp(120px,37dvh,320px);object-fit:contain;background:#162523;border-radius:8px;';

    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    message.className = 'controls-tip';
    const retry = button('영상 다시 불러오기');
    const nextLabel = replay ? '가족 카드로' : '장면 건너뛰기';
    const next = button(nextLabel);
    next.dataset.frogNext = '';
    const controls = document.createElement('div');
    controls.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-block:6px';
    const toggle = button('재생'), restart = button('처음부터');
    toggle.dataset.filmToggle = restart.dataset.filmRestart = '';
    controls.append(toggle, restart);
    for (const b of controls.children) b.style.cssText = 'flex:1;min-height:44px;white-space:nowrap;padding:6px';
    let finished = false;
    let failed = false;
    let observer;

    function stop() {
      observer?.disconnect();
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
    function finish(reason) {
      if (finished || !shell.isConnected) return;
      finished = true;
      stop();
      options.onContinue?.(reason);
    }
    function load() {
      failed = false;
      retry.hidden = message.hidden = true;
      player.hidden = false;
      controls.style.display = 'flex';
      toggle.disabled = toggle.hidden = false;
      restart.textContent = '처음부터';
      toggle.textContent = '재생';
      next.textContent = nextLabel;
      player.src = source(file);
    }

    function play() {
      player.play().catch(() => {
        if (failed || finished || !player.paused) return;
        message.hidden = false;
        message.textContent = '영상의 재생 단추를 눌러 주세요.';
      });
    }
    toggle.onclick = () => player.paused ? play() : player.pause();
    restart.onclick = () => { player.currentTime = 0; play(); };
    player.addEventListener('pause', () => { toggle.textContent = '이어 보기'; });
    player.addEventListener('play', () => {
      if (hold) {
        options.onReplay?.();
        toggle.hidden = false;
        restart.textContent = '처음부터';
        toggle.textContent = '잠깐 멈춤';
        message.hidden = true;
        next.textContent = nextLabel;
      }
      if (observer) return;
      observer = new MutationObserver(() => {
        if (!shell.isConnected) {
          finished = true;
          stop();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    });
    player.addEventListener('ended', () => {
      if (finished || !shell.isConnected) return;
      if (!hold) return finish('ended');
      toggle.hidden = true;
      restart.textContent = '다시 보기';
      next.textContent = options.continueLabel || '돌아가기';
      options.onEnded?.();
    });
    player.addEventListener('error', () => {
      if (finished || !player.hasAttribute('src')) return;
      failed = true;
      controls.style.display = 'none';
      player.hidden = true;
      retry.hidden = message.hidden = false;
      message.textContent = options.unavailableText || '이 기기에서 영상을 재생하지 못했어요. 현장 기록으로 이어갈 수 있어요.';
      next.textContent = replay ? nextLabel : '현장 기록으로 계속';
    });

    retry.onclick = load;
    next.onclick = () => finish(failed ? 'unavailable' : player.ended ? 'ended' : 'skipped');
    shell.append(player, message, retry);
    if (hold) {
      shell.append(controls);
      const observe = window.BO.fieldObservations?.button(number, options.age, () => {
        player.pause();
        options.onReplay?.();
      });
      if (observe) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
        next.style.cssText = 'min-height:44px;flex:1;white-space:nowrap;padding:6px';
        row.append(observe, next);
        shell.append(row);
      }
    }
    if (!next.parentNode) shell.append(next);
    load();
    return shell;
  }

  window.BO.plagueEvidenceFilm = {
    show: (card, options = {}) => film(card, options, false),
    replay: (card, options = {}) => film(card, options, true)
  };
})();
