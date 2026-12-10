/* 출 13:17–22. 장절은 다섯 영상 카드, 자막은 content.js의 EX-09 풀이에서 가져왔다. */
(function () {
  'use strict';
  var app = BO.app2d, el = app.el;
  var scenes = [
    { at: 0, ref: '출 13:17–18', title: '광야로 향하는 큰 행렬',
      text: '백성이 애굽에서 나왔어요. 하나님은 홍해 쪽 광야 길로 돌아가게 하셨어요.' },
    { at: 6, ref: '출 13:20', title: '숙곳을 떠나 에담에 장막을 치다',
      text: '백성은 숙곳을 떠나 광야 끝 에담에 장막을 쳤어요.' },
    { at: 12, ref: '출 13:21', title: '낮에 앞서가는 구름 기둥',
      text: '낮에는 하나님이 구름 기둥으로 길을 인도하셨어요.' },
    { at: 18, ref: '출 13:21', title: '밤에 불빛이 비추는 같은 길',
      text: '밤에는 불 기둥으로 빛을 비추셔서, 낮에도 밤에도 길을 갈 수 있게 하셨어요.' },
    { at: 24, ref: '출 13:21–22', title: '밤길 끝까지 이어지는 백성',
      text: '구름 기둥과 불 기둥은 낮에도 밤에도 백성 앞을 떠나지 않았어요.' }
  ];

  function clock(seconds) {
    return '0:' + String(Math.floor(seconds)).padStart(2, '0');
  }

  function open(back) {
    var active = -1, objectUrl, closed = false;
    var controller = new AbortController();
    var heading = el('h1', { tabindex: '-1', text: '구름 기둥과 불 기둥' });
    var film = el('video', { controls: true, playsinline: true, preload: 'auto',
      'aria-label': '광야 행렬 영상', class: 'pillars-film' });
    var track = film.addTextTrack('captions', '한국어 장면 설명', 'ko');
    track.mode = 'hidden';
    var title = el('h2'), ref = el('span'), caption = el('p', { class: 'pillars-caption' });
    var status = el('span', { class: 'pillars-status' });
    var jumps = scenes.map(function (scene) {
      return el('button', { type: 'button', disabled: true,
        'aria-label': scene.at + '초 · ' + scene.title,
        on: { click: function () { film.currentTime = scene.at; } }
      }, clock(scene.at));
    });

    function comparison(label, at, icon) {
      return el('button', { type: 'button', disabled: true, 'aria-label': label,
        'aria-description': at + '초에서 일시정지',
        on: { click: function () {
          film.pause();
          film.currentTime = at;
          refresh();
        } }
      }, app.icon(icon), el('span', { text: label }), el('small', { text: clock(at) }));
    }
    var day = comparison('낮의 길', 15, 'cloud');
    var night = comparison('밤의 길', 21, 'fire');
    var playback = el('button', { type: 'button', class: 'pillars-playback', disabled: true,
      on: { click: function () {
        if (!film.paused && !film.ended) { film.pause(); return; }
        if (film.ended) film.currentTime = 0;
        play();
      } }
    });
    var retry = el('button', { type: 'button', class: 'linkbtn', text: '다시 불러오기',
      on: { click: loadFilm } });
    var error = el('div', { class: 'pillars-error pad', role: 'alert', hidden: true },
      '영상을 불러오지 못했어요. ', retry);
    var continuation = el('div', { hidden: true, style: 'margin-top:12px' },
      el('button', { type: 'button', class: 'btn wide onpaper', disabled: !app.seaCampFilm,
        on: { click: app.openSeaCamp } }, app.seaCampFilm ? '바다 앞의 진영' : '바다 앞의 진영 · 영상 준비 중'));
    var screen = el('section', { class: 'screen pillars-screen' },
      el('header', { class: 'pillars-header pad' },
        el('button', { type: 'button', on: { click: leave } }, app.icon('back'), '탐험으로 돌아가기'),
        heading),
      el('div', { class: 'pillars-body' },
        el('div', { class: 'pillars-stage' }, film,
          el('div', { class: 'pillars-times pad', role: 'group', 'aria-label': '장면 시작 시각' }, jumps)),
        error,
        el('div', { class: 'pillars-sheet pad' },
          el('div', { class: 'pillars-meta' },
            el('span', { class: 'pillars-ref' }, app.icon('bookline'), ref), status),
          el('div', { 'aria-live': 'polite', 'aria-atomic': 'true' }, title, caption),
          el('fieldset', { class: 'pillars-compare' },
            el('legend', { text: '같은 장소 비교' }), day, night),
          playback, continuation)));

    function refresh() {
      var time = film.currentTime;
      var i = scenes.length - 1;
      while (i > 0 && time < scenes[i].at) i--;
      if (i !== active) {
        if (active >= 0) jumps[active].removeAttribute('aria-current');
        active = i;
        jumps[i].setAttribute('aria-current', 'time');
        ref.textContent = scenes[i].ref;
        title.textContent = scenes[i].title;
        caption.textContent = scenes[i].text;
      }
      var state = film.ended ? '재생 완료' : film.paused ? '일시정지' : '재생 중';
      status.textContent = state + ' · ' + clock(time);
      var action = '일시정지';
      if (film.ended) action = '처음부터 다시 보기';
      else if (film.paused) action = time > 0 ? '이어서 재생' : '재생';
      playback.textContent = action;
      continuation.hidden = !film.ended;
      playback.classList.toggle('is-playing', !film.paused && !film.ended);
      var atDay = film.paused && time === 15, atNight = film.paused && time === 21;
      day.setAttribute('aria-pressed', atDay);
      night.setAttribute('aria-pressed', atNight);
      // 비교할 때는 영상 하단의 길과 사람까지 보이게 하고, 재생하면 조작 막대를 복원한다.
      var showControls = !atDay && !atNight;
      if (film.controls !== showControls) film.controls = showControls;
    }

    function setReady(ready) {
      jumps.concat([day, night, playback]).forEach(function (button) { button.disabled = !ready; });
    }
    function play() {
      // 자동 재생이 제한된 브라우저에서는 사용자가 재생 단추로 시작한다.
      var request = film.play();
      if (request) request.catch(function () {});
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
      var src = BO.pillarsFilm || 'assets/film/pillars.mp4';
      try {
        // 범위 요청이 없는 정적 서버에서도 비교 시각을 정확히 찾을 수 있게 한다.
        if (!BO.pillarsFilm && location.protocol !== 'file:') {
          var response = await fetch(src, { signal: controller.signal });
          if (!response.ok) throw new Error('film unavailable');
          var data = await response.blob();
          if (closed) return;
          src = objectUrl = URL.createObjectURL(data.slice(0, data.size, 'video/mp4'));
        }
        film.src = src;
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play();
      } catch (err) { failed(); }
    }
    function leave() {
      if (closed) return;
      closed = true;
      controller.abort();
      film.pause();
      film.removeAttribute('src');
      film.load();
      releaseUrl();
      back();
    }
    film.addEventListener('loadedmetadata', function () {
      if (closed) return;
      if (window.VTTCue && track.cues && !track.cues.length) {
        scenes.forEach(function (scene, i) {
          var end = i + 1 < scenes.length ? scenes[i + 1].at : film.duration;
          track.addCue(new VTTCue(scene.at, end, scene.text));
        });
      }
      setReady(true);
      refresh();
    });
    film.addEventListener('error', failed);
    track.addEventListener('cuechange', refresh);
    ['timeupdate', 'seeking', 'seeked', 'play', 'pause', 'ended'].forEach(function (event) {
      film.addEventListener(event, refresh);
    });
    refresh();
    app.show(screen);
    heading.focus();
    loadFilm();
  }

  app.pillarsFilm = { open: open };
})();
