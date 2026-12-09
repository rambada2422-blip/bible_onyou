/* 출애굽기 15장. 시간표와 홍해 연속 영상에서 들어오는 노래 장면. */
(function () {
  'use strict';
  var app = BO.app2d, el = app.el;

  function open(back) {
    var chapters = BO.shoreSongChapters;
    var current = -1, objectUrl = null, closed = false;
    var controller = new AbortController();
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var video = el('video', {
      class: 'song-film', controls: true, playsinline: true, preload: 'auto',
      'aria-label': '모세와 미리암의 노래'
    });
    var heading = el('h1', { tabindex: '-1', text: '모세와 미리암의 노래' });
    var ref = el('span', { class: 'song-ref' });
    var title = el('h2', { class: 'song-chapter' });
    var line = el('p', { class: 'song-line' });
    var replay = el('button', { class: 'btn quiet', on: { click: function () {
      video.currentTime = 0;
      play();
    } } }, '처음부터 다시 보기');
    replay.disabled = true;
    var activity = el('button', { class: 'btn', on: { click: visitActivity } }, '관찰 활동 열기');
    var error = el('div', { class: 'song-error', hidden: true, role: 'alert' },
      el('span', { text: '영상을 불러오지 못했어요. ' }),
      el('button', { class: 'linkbtn', on: { click: function () { loadFilm(true); } } }, '다시 불러오기'));
    var screen = el('section', { class: 'screen song-screen' },
      el('header', { class: 'song-header page-head pad' },
        el('button', { class: 'iconbtn', 'aria-label': '출애굽기 시간표로 돌아가기', on: { click: leave } }, app.icon('back')),
        heading),
      el('div', { class: 'song-body' },
        video, error,
        el('div', { class: 'song-caption pad' },
          el('div', { class: 'song-meta' }, ref, el('span', { class: 'song-review', text: '감수용 미리보기' })),
          el('div', { 'aria-live': 'polite', 'aria-atomic': 'true' }, title, line)),
        el('div', { class: 'song-actions pad' }, activity, replay)));
    var captions = video.addTextTrack('captions', '한국어 장면 설명', 'ko');
    captions.mode = 'hidden';

    function play() {
      // 자동 재생을 차단하는 기기에서는 플레이어의 재생 단추로 시작한다.
      var request = video.play();
      if (request) request.catch(function () {});
    }
    function refresh() {
      var i = chapters.length - 1;
      while (i > 0 && video.currentTime < chapters[i].at) i--;
      if (current === i) return;
      current = i;
      ref.textContent = chapters[i].ref;
      title.textContent = chapters[i].title;
      line.textContent = chapters[i].text;
    }
    function visitActivity() {
      var position = video.currentTime;
      var wasPlaying = !video.paused && !video.ended;
      video.pause();
      app.shoreSongActivity.open(function () {
        app.show(screen);
        if (video.readyState >= 1 && Math.abs(video.currentTime - position) > 0.1) video.currentTime = position;
        if (wasPlaying) play();
        activity.focus();
      });
    }
    async function loadFilm(shouldPlay) {
      error.hidden = true;
      replay.disabled = true;
      var path = 'assets/film/shore-song.mp4';
      try {
        // 바이트 범위를 지원하지 않는 정적 서버에서도 처음부터 다시 볼 수 있게 한다.
        if (!BO.shoreSongFilm && location.protocol !== 'file:' && !objectUrl) {
          var response = await fetch(path, { signal: controller.signal });
          if (!response.ok) throw new Error('film unavailable');
          var data = await response.blob();
          if (closed) return;
          objectUrl = URL.createObjectURL(data.slice(0, data.size, 'video/mp4'));
        }
        video.src = BO.shoreSongFilm || objectUrl || path;
        if (shouldPlay && screen.isConnected) play();
      } catch (e) {
        if (!closed) error.hidden = false;
      }
    }
    function leave() {
      closed = true;
      controller.abort();
      video.pause();
      video.removeAttribute('src');
      video.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      back();
    }
    video.addEventListener('loadedmetadata', function () {
      replay.disabled = false;
      if (captions.cues && !captions.cues.length && window.VTTCue) {
        chapters.forEach(function (chapter, i) {
          var end = i + 1 < chapters.length ? chapters[i + 1].at : video.duration;
          captions.addCue(new VTTCue(chapter.at, end, chapter.text));
        });
      }
    });
    video.addEventListener('error', function () {
      if (closed) return;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
      error.hidden = false;
      replay.disabled = true;
    });
    video.addEventListener('timeupdate', refresh);
    video.addEventListener('seeked', refresh);
    refresh();
    app.show(screen);
    heading.focus();
    loadFilm(!reduced);
  }

  app.shoreSong = { open: open };
})();
