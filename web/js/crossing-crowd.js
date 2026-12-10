/* 홍해 17~26초 구간에서 여는 행렬 관찰 영상. */
(function () {
  'use strict';
  var app = BO.app2d, el = app.el;
  var scenes = [
    { at: 0, label: '가족', title: '가족의 첫걸음', ref: '출 14:22',
      text: '가족들이 물벽 사이로 들어서요. 발아래에는 마른 길이 이어져요.' },
    { at: 6, label: '가축', title: '소와 양이 건너는 길', ref: '출 12:38, 14:22',
      text: '백성과 함께 나온 소와 양도 마른 길을 따라 걸어요.' },
    { at: 12, label: '짐', title: '애굽에서 받은 은금과 옷', ref: '출 12:35–36, 14:22',
      text: '백성은 애굽에서 은금 물품과 옷을 받아 길을 떠났어요.' },
    { at: 18, label: '합류', title: '여러 줄이 한 기슭으로 모이다', ref: '출 14:22',
      text: '굽이를 돌아온 여러 줄이 만나요. 모두 같은 건너편 기슭으로 향해요.' },
    { at: 24, label: '대행렬', title: '끝을 가늠하기 힘든 대행렬', ref: '출 12:37–38, 14:22',
      text: '가까이 걷는 사람들 너머로 가축과 무리가 보여요. 먼 굽이까지 행렬이 이어져요.' }
  ];

  function clock(seconds) {
    return '0:' + String(Math.floor(seconds)).padStart(2, '0');
  }

  function open(back) {
    var active = -1, closed = false, objectUrl;
    var controller = new AbortController();
    var heading = el('h1', { tabindex: '-1', text: '홍해를 건너는 대행렬' });
    var video = el('video', { playsinline: true, preload: 'auto', 'aria-label': '홍해를 건너는 다섯 장면' });
    var track = video.addTextTrack('captions', '한국어 장면 설명', 'ko');
    track.mode = 'hidden';
    if (window.VTTCue) {
      scenes.forEach(function (scene, i) {
        // 일부 브라우저는 멈춰 있는 경계에서 끝나는 큐와 시작하는 큐를 모두 표시한다.
        var end = i + 1 < scenes.length ? scenes[i + 1].at - 0.001 : 30;
        track.addCue(new VTTCue(scene.at, end, scene.text));
      });
    }
    var ref = el('span'), title = el('h2'), caption = el('p');
    var elapsed = el('span'), duration = el('span');
    var progress = el('progress', { max: 30, value: 0, 'aria-label': '영상 진행 시간' });
    var playback = el('button', { type: 'button', class: 'crowd-play', disabled: true,
      on: { click: function () {
        if (video.paused) {
          if (video.ended) video.currentTime = 0;
          play();
        } else {
          video.pause();
          refresh();
        }
      } }
    });
    var choices = scenes.map(function (scene) {
      return el('button', { type: 'button', disabled: true, 'aria-label': scene.label + ', ' + scene.at + '초',
        on: { click: function () { video.currentTime = scene.at; } }
      }, el('span', { text: scene.label }), el('small', { text: clock(scene.at) }));
    });
    var retry = el('button', { type: 'button', text: '다시 불러오기', on: { click: loadFilm } });
    var error = el('p', { class: 'crowd-error', role: 'alert', hidden: true },
      '영상을 불러오지 못했어요. ', retry);
    var screen = el('section', { class: 'screen crowd-screen' },
      el('header', { class: 'crowd-head' },
        el('button', { type: 'button', class: 'crowd-back', on: { click: close } },
          app.icon('back'), '홍해 영상으로 돌아가기'), heading),
      el('div', { class: 'crowd-stage' }, video,
        el('div', { class: 'crowd-controls' }, playback, progress,
          el('span', { class: 'crowd-time' }, elapsed, ' / ', duration)), error),
      el('div', { class: 'crowd-sheet' },
        el('div', { class: 'crowd-caption', 'aria-live': 'polite', 'aria-atomic': 'true' },
          el('div', { class: 'crowd-ref' }, app.icon('bookline'), ref), title, caption),
        el('fieldset', { class: 'crowd-menu' }, el('legend', { text: '장면 고르기' }),
          el('div', { class: 'crowd-choices' }, choices))));

    function refresh() {
      if (closed) return;
      var time = video.currentTime, i = scenes.length - 1;
      while (i > 0 && time < scenes[i].at) i--;
      if (i !== active) {
        if (active >= 0) choices[active].removeAttribute('aria-current');
        active = i;
        choices[i].setAttribute('aria-current', 'time');
        title.textContent = scenes[i].title;
        ref.textContent = scenes[i].ref;
        caption.textContent = scenes[i].text;
      }
      progress.value = time;
      elapsed.textContent = clock(time);
      duration.textContent = clock(progress.max);
      playback.classList.toggle('is-playing', !video.paused);
      playback.textContent = video.ended ? '다시 재생' : video.paused ? '재생' : '일시정지';
    }
    function setReady(ready) {
      playback.disabled = !ready;
      choices.forEach(function (button) { button.disabled = !ready; });
    }
    function play() {
      // 자동 재생을 막는 브라우저에서도 재생 단추로 시작할 수 있다.
      var request = video.play();
      refresh();
      if (request) request.catch(refresh);
    }
    function releaseUrl() {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    function failed() {
      if (closed) return;
      setReady(false);
      error.hidden = false;
      releaseUrl();
    }
    async function loadFilm() {
      error.hidden = true;
      var src = BO.crossingCrowdFilm || 'assets/film/crossing-crowd.mp4';
      try {
        // 범위 요청을 지원하지 않는 정적 서버에서도 뒤에서 앞으로 탐색할 수 있다.
        if (!BO.crossingCrowdFilm && location.protocol !== 'file:') {
          var response = await fetch(src, { signal: controller.signal });
          if (!response.ok) throw new Error('film unavailable');
          var data = await response.blob();
          if (closed) return;
          src = objectUrl = URL.createObjectURL(data.slice(0, data.size, 'video/mp4'));
        }
        video.src = src;
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play();
      } catch (err) { failed(); }
    }
    function close() {
      if (closed) return;
      closed = true;
      controller.abort();
      video.pause();
      video.removeAttribute('src');
      video.load();
      releaseUrl();
      back();
    }
    video.addEventListener('loadedmetadata', function () {
      if (closed) return;
      progress.max = video.duration;
      // 수동 재생으로 열어도 첫 프레임의 자막 큐를 활성화한다.
      video.currentTime = 0;
      setReady(true);
      refresh();
    });
    track.addEventListener('cuechange', refresh);
    ['timeupdate', 'seeking', 'seeked', 'play', 'pause', 'ended'].forEach(function (event) {
      video.addEventListener(event, refresh);
    });
    video.addEventListener('error', failed);
    refresh();
    app.show(screen);
    heading.focus();
    loadFilm();
  }

  app.crossingCrowd = { open: open };
})();
