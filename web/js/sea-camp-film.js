/* 출 14:1–14 · 바다 앞의 진영 */
(function () {
  'use strict';
  var app = BO.app2d, el = app.el;
  var scenes = [
    { at: 0, ref: '출 14:1–4', title: '바닷가에 진을 치는 백성',
      text: '이스라엘 백성은 하나님이 말씀하신 대로 바닷가에 장막을 쳤어요.' },
    { at: 6, ref: '출 14:8–10', title: '백성의 눈에 들어오는 병거',
      text: '애굽 군대는 바닷가에 진을 친 백성을 따라잡았어요.' },
    { at: 12, ref: '출 14:10–12', title: '두려움이 번지는 진영',
      text: '뒤쫓아오는 군대를 본 백성은 몹시 두려워 하나님께 부르짖었어요.' },
    { at: 18, ref: '출 14:13–14', title: '모세와 아직 열리지 않은 바다',
      text: '모세는 백성에게 두려워하지 말고 하나님이 이루실 구원을 지켜보라고 했어요.' }
  ];

  function open(back, next) {
    var controller = new AbortController(), objectUrl, closed = false, active = -1;
    var heading = el('h1', { tabindex: '-1', text: '바다 앞의 진영' });
    var film = el('video', { class: 'sea-camp-film', controls: true, playsinline: true,
      preload: 'auto', 'aria-label': heading.textContent });
    var track = film.addTextTrack('captions', '한국어 장면 설명', 'ko');
    track.mode = 'hidden';
    if (window.VTTCue) scenes.forEach(function (scene, i) {
      var end = i + 1 < scenes.length ? scenes[i + 1].at : 24;
      track.addCue(new VTTCue(scene.at, end, scene.text));
    });
    var ref = el('span', { class: 'sea-camp-ref' }), title = el('h2'), caption = el('p');
    var jumps = scenes.map(function (scene) {
      return el('button', { type: 'button', disabled: true, 'aria-label': scene.at + '초 · ' + scene.title,
        on: { click: function () { film.currentTime = scene.at; } }
      }, '0:' + String(scene.at).padStart(2, '0'));
    });
    var playback = el('button', { type: 'button', class: 'btn plain', disabled: true,
      on: { click: function () {
        if (!film.paused && !film.ended) { film.pause(); return; }
        if (film.ended) film.currentTime = 0;
        play();
      } } });
    var observe = el('button', { type: 'button', class: 'btn onpaper', disabled: true,
      on: { click: visitCamp } }, app.icon('lens'), '진영 살펴보기');
    var onward = el('button', { type: 'button', class: 'btn', hidden: true,
      on: { click: function () { if (film.ended) leave(next); } } }, '홍해 횡단 이어 보기');
    var playMessage = el('p', { role: 'status' });
    var loadError = el('div', { class: 'sea-camp-error pad', role: 'alert', hidden: true },
      '영상을 불러오지 못했어요. ',
      el('button', { type: 'button', class: 'linkbtn', on: { click: loadFilm } }, '다시 불러오기'));
    var screen = el('section', { class: 'screen sea-camp-screen' },
      el('header', { class: 'page-head pad' },
        el('button', { type: 'button', class: 'iconbtn', 'aria-label': '이전 화면으로 돌아가기',
          on: { click: function () { leave(back); } } }, app.icon('back')), heading),
      el('div', { class: 'sea-camp-body' },
        el('div', { class: 'sea-camp-stage' }, film,
          el('div', { class: 'sea-camp-times pad', role: 'group', 'aria-label': '장면 시작 시각' }, jumps)),
        el('div', { class: 'sea-camp-sheet pad' },
          loadError,
          el('div', { class: 'sea-camp-caption', 'aria-live': 'polite', 'aria-atomic': 'true' },
            el('div', { class: 'ref' }, app.icon('bookline'), ref), title, caption),
          playMessage,
          el('div', { class: 'sea-camp-actions' }, onward, observe, playback))));

    function refresh() {
      if (closed) return;
      var i = scenes.length - 1;
      while (i > 0 && film.currentTime < scenes[i].at) i--;
      if (i !== active) {
        if (active >= 0) jumps[active].removeAttribute('aria-current');
        active = i;
        jumps[i].setAttribute('aria-current', 'time');
        ref.textContent = scenes[i].ref;
        title.textContent = scenes[i].title;
        caption.textContent = scenes[i].text;
      }
      onward.hidden = !film.ended;
      var action = film.currentTime > 0 ? '이어서 재생' : '재생';
      if (film.ended) action = '처음부터 다시 보기';
      else if (!film.paused) action = '일시정지';
      if (playback.textContent !== action) playback.textContent = action;
    }

    function visitCamp() {
      var wasPlaying = !film.paused && !film.ended;
      film.pause();
      var position = film.currentTime;
      app.seaCampObserve.open(function () {
        app.show(screen);
        if (film.currentTime !== position) film.currentTime = position;
        refresh();
        observe.focus();
        if (wasPlaying) play();
      });
    }

    function play() {
      var request = film.play();
      if (request) request.catch(function (err) {
        if (closed || err.name === 'AbortError' || film.error) return;
        playMessage.textContent = '재생을 시작하지 못했어요. 재생 단추를 눌러 주세요.';
        refresh();
      });
    }
    function setReady(ready) {
      playback.disabled = !ready;
      observe.disabled = !ready || !app.seaCampObserve;
      jumps.forEach(function (button) { button.disabled = !ready; });
    }
    function releaseUrl() {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    function failed() {
      if (closed) return;
      setReady(false);
      loadError.hidden = false;
      playMessage.textContent = '';
      releaseUrl();
    }
    async function loadFilm() {
      if (!loadError.hidden) heading.focus();
      loadError.hidden = true;
      var src = BO.seaCampFilm || 'assets/film/sea-camp.mp4';
      try {
        // 범위 요청을 지원하지 않는 웹 서버에서도 관찰 전후 같은 프레임을 찾는다.
        if (!BO.seaCampFilm && location.protocol !== 'file:') {
          var response = await fetch(src, { signal: controller.signal });
          if (!response.ok) throw new Error('film unavailable');
          var blob = await response.blob();
          if (closed) return;
          src = objectUrl = URL.createObjectURL(blob.slice(0, blob.size, 'video/mp4'));
        }
        film.src = src;
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play();
      } catch (err) { failed(); }
    }
    function leave(destination) {
      if (closed) return;
      closed = true;
      controller.abort();
      film.pause();
      film.removeAttribute('src');
      film.load();
      releaseUrl();
      destination();
    }
    film.addEventListener('loadedmetadata', function () { setReady(true); refresh(); });
    film.addEventListener('error', failed);
    film.addEventListener('playing', function () { playMessage.textContent = ''; });
    track.addEventListener('cuechange', refresh);
    ['timeupdate', 'seeking', 'seeked', 'play', 'pause', 'ended'].forEach(function (event) {
      film.addEventListener(event, refresh);
    });
    refresh();
    app.show(screen);
    heading.focus();
    loadFilm();
  }

  app.seaCampFilm = { open: open };
})();
