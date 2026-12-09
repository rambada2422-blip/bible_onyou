/* 출애굽기 12장. 애굽을 떠나는 네 장면과 소지품 관찰로 이어지는 플레이어. */
(function () {
  'use strict';
  var app = BO.app2d, el = app.el;
  var scenes = [
    { at: 0, ref: '출 12:34', title: '반죽 그릇을 메고',
      text: '반죽이 부풀기 전이에요. 백성은 반죽 그릇을 옷에 싸서 어깨에 멨어요.' },
    { at: 6, ref: '출 12:35–36', title: '은금과 옷을 건네는 이웃',
      text: '이스라엘 백성이 은금 물품과 옷을 청했어요. 애굽 사람들이 청한 물건을 건네주었어요.' },
    { at: 12, ref: '출 12:37–38', title: '가족과 가축이 한길로',
      text: '아이들도 어른들과 함께 길을 떠났어요. 여러 무리와 많은 소와 양도 함께 갔어요.' },
    { at: 18, ref: '출 12:37–38', title: '멀리 이어지는 대행렬',
      text: '라암셋을 나선 행렬이 숙곳으로 향해요. 아이들 외에 걸어서 떠난 장정만 약 60만 명이었어요.' }
  ];

  function open(back) {
    var active = -1, closed = false, objectUrl;
    var controller = new AbortController();
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var heading = el('h1', { tabindex: '-1', text: '애굽을 떠나는 행렬' });
    var film = el('video', { class: 'departure-film', controls: true, playsinline: true,
      preload: 'auto', 'aria-label': heading.textContent });
    var track = film.addTextTrack('captions', '한국어 장면 설명', 'ko');
    track.mode = 'hidden';
    var ref = el('span', { class: 'departure-ref' });
    var title = el('h2', { class: 'departure-chapter' });
    var line = el('p', { class: 'departure-line' });
    var jumps = scenes.map(function (scene) {
      return el('button', { type: 'button', disabled: true,
        'aria-label': scene.at + '초 · ' + scene.title,
        on: { click: function () { film.currentTime = scene.at; } }
      }, '0:' + String(scene.at).padStart(2, '0'));
    });
    var observe = el('button', { type: 'button', class: 'btn onpaper departure-observe',
      disabled: !app.departureObserve, on: { click: visitObserve } },
      app.icon('lens'), '떠나는 짐 살펴보기');
    var replay = el('button', { type: 'button', class: 'departure-replay', disabled: true,
      on: { click: function () { film.currentTime = 0; play(); } } }, '처음부터 다시 보기');
    var error = el('div', { class: 'departure-error pad', role: 'alert', hidden: true },
      '영상을 불러오지 못했어요. ',
      el('button', { type: 'button', class: 'linkbtn', on: { click: loadFilm } }, '다시 불러오기'));
    var screen = el('section', { class: 'screen departure-screen' },
      el('header', { class: 'page-head pad departure-header' },
        el('button', { type: 'button', class: 'iconbtn', 'aria-label': '이전 화면으로 돌아가기',
          on: { click: leave } }, app.icon('back')), heading,
        el('small', { text: '감수용 미리보기' })),
      el('div', { class: 'departure-body' },
        film, error, el('div', { class: 'departure-times', role: 'group', 'aria-label': '장면으로 이동' }, jumps),
        el('div', { class: 'departure-caption', 'aria-live': 'polite', 'aria-atomic': 'true' },
          el('div', { class: 'departure-citation' }, app.icon('bookline'), ref), title, line),
        el('div', { class: 'departure-actions' }, observe, replay)));

    function refresh() {
      var i = scenes.length - 1;
      while (i > 0 && film.currentTime < scenes[i].at) i--;
      if (active === i) return;
      if (active >= 0) jumps[active].removeAttribute('aria-current');
      active = i;
      jumps[i].setAttribute('aria-current', 'time');
      ref.textContent = scenes[i].ref;
      title.textContent = scenes[i].title;
      line.textContent = scenes[i].text;
    }
    function play() {
      // 자동 재생이 차단된 기기에서는 영상의 재생 단추를 사용한다.
      var request = film.play();
      if (request) request.catch(function () {});
    }
    function visitObserve() {
      var wasPlaying = !film.paused && !film.ended;
      film.pause();
      var position = film.currentTime;
      app.departureObserve.open(function () {
        app.show(screen);
        if (film.currentTime !== position) film.currentTime = position;
        refresh();
        if (wasPlaying) play();
        observe.focus();
      });
    }
    function setSeekable(available) {
      replay.disabled = !available;
      jumps.forEach(function (button) { button.disabled = !available; });
    }
    function releaseUrl() {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    async function loadFilm() {
      var src = BO.departureFilm || 'assets/film/departure.mp4';
      error.hidden = true;
      try {
        // 범위 요청을 지원하지 않는 정적 서버에서도 네 구간을 탐색할 수 있게 한다.
        if (!BO.departureFilm && location.protocol !== 'file:') {
          var response = await fetch(src, { signal: controller.signal });
          if (!response.ok) throw new Error('film unavailable');
          var data = await response.blob();
          if (closed) return;
          objectUrl = URL.createObjectURL(data.slice(0, data.size, 'video/mp4'));
          src = objectUrl;
        }
        film.src = src;
        if (!reduced && screen.isConnected) play();
      } catch (e) {
        if (!closed) error.hidden = false;
      }
    }
    function leave() {
      closed = true;
      controller.abort();
      film.pause();
      film.removeAttribute('src');
      film.load();
      releaseUrl();
      back();
    }
    film.addEventListener('loadedmetadata', function () {
      setSeekable(true);
      if (window.VTTCue && track.cues && !track.cues.length) {
        scenes.forEach(function (scene, i) {
          var end = i + 1 < scenes.length ? scenes[i + 1].at : film.duration;
          track.addCue(new VTTCue(scene.at, end, scene.text));
        });
      }
    });
    film.addEventListener('error', function () {
      if (closed) return;
      releaseUrl();
      setSeekable(false);
      error.hidden = false;
    });
    track.addEventListener('cuechange', refresh);
    film.addEventListener('timeupdate', refresh);
    film.addEventListener('seeking', refresh);
    film.addEventListener('seeked', refresh);
    refresh();
    app.show(screen);
    heading.focus();
    loadFilm();
  }

  app.departure = { open: open };
})();
