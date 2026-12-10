/* 출애굽기 14장 연속 영상. 두 시간표 항목이 같은 영상의 서로 다른 지점으로 들어간다. */
(function () {
  'use strict';
  var app = BO.app2d, el = app.el;
  var chapters = [
    { at: 0,  title: '바로의 병거', ref: '출 14:6-10', text: '이스라엘 백성이 떠나자 바로가 병거를 이끌고 뒤쫓았어요. 애굽 군대는 바닷가에 진을 친 백성을 따라잡았어요.' },
    { at: 6,  title: '두 진영 사이', ref: '출 14:19-20', text: '백성 앞에 있던 구름 기둥이 뒤로 옮겨 갔어요. 그날 밤 두 진영 사이에 구름이 섰어요.' },
    { at: 11, title: '밤새 불어온 동풍', ref: '출 14:21', text: '모세가 바다를 향해 손을 뻗었어요. 하나님이 밤새 동쪽에서 거센 바람을 보내시자 물이 물러나고 마른 길이 드러났어요.' },
    { at: 17, title: '바다 가운데 난 길', ref: '출 14:22', text: '백성이 바다 한가운데를 걸어갔어요. 길 양옆에는 바닷물이 벽처럼 서 있었어요.' },
    { at: 26, title: '뒤따라 들어온 병거', ref: '출 14:23-25', text: '애굽 군대도 말을 몰아 그 길로 들어왔어요. 새벽이 되자 병거를 몰기가 어려워졌어요.' },
    { at: 31, title: '건너편 기슭에서', ref: '출 14:26-27', text: '새벽빛이 비쳤어요. 하나님이 말씀하신 대로 모세가 다시 바다를 향해 손을 뻗었어요.' },
    { at: 35, title: '바닷물이 돌아오다', ref: '출 14:27-28', text: '양쪽에서 물이 돌아왔어요. 백성을 뒤따라 바다로 들어온 애굽의 병거와 군대가 물에 잠겼어요.' },
    { at: 43, title: '바다 건너편의 아침', ref: '출 14:29-31', text: '이스라엘 백성은 무사히 건넜어요. 그날 백성은 하나님이 애굽 군대의 손에서 자신들을 구해 주신 것을 보았어요.' }
  ];

  function open(id, back) {
    var start = id === 'EX-11' ? 1 : 0;
    var current = -1, objectUrl = null, closed = false;
    var controller = new AbortController();
    var autoplay = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var video = el('video', { class: 'sea-film', controls: true, playsinline: true, preload: 'auto',
      'aria-label': '바로의 추격부터 홍해를 건넌 아침까지' });
    var heading = el('h1', { text: '홍해를 건너다', tabindex: '-1' });
    var ref = el('span', { class: 'sea-verse' });
    var title = el('h2');
    var line = el('p', { class: 'sea-line' });
    var count = el('span', { class: 'sea-count' });
    var previous = el('button', { class: 'btn quiet', on: { click: function () { seek(current - 1); } } }, '이전 장면');
    var next = el('button', { class: 'btn', on: { click: function () { seek(current + 1 < chapters.length ? current + 1 : 0); } } });
    var crowdButton = el('button', { class: 'btn wide', on: { click: visitCrowd } }, '건너는 행렬 자세히 보기');
    var crowdAction = el('div', { hidden: true }, crowdButton);
    var continuation = el('div', { hidden: true },
      el('button', { class: 'btn wide', on: { click: function () {
        closeFilm();
        app.shoreSong.open(back);
      } } }, '모세와 미리암의 노래'));
    var error = el('p', { class: 'sea-error', hidden: true, role: 'alert' }, '영상을 불러오지 못했어요. ',
      el('button', { class: 'linkbtn', on: { click: function () { loadFilm(true); } } }, '다시 불러오기'));
    var summary = el('summary', {}, '장면 고르기');
    var menu = el('details', { class: 'sea-menu' }, summary);
    var choices = chapters.map(function (chapter, i) {
      return el('button', { on: { click: function () {
        seek(i); menu.open = false; summary.focus();
      } } }, el('span', { text: chapter.title }), el('small', { text: chapter.ref }));
    });
    app.add(menu, choices);

    function play() {
      // A mobile browser may require its own play button after opening the screen.
      var promise = video.play();
      if (promise) promise.catch(function () {});
    }
    function canVisitCrowd() {
      return video.currentTime >= 17 && video.currentTime < 26 &&
        app.crossingCrowd && typeof app.crossingCrowd.open === 'function';
    }
    function visitCrowd() {
      if (!canVisitCrowd()) return;
      var wasPlaying = !video.paused;
      video.pause();
      var position = video.currentTime;
      app.crossingCrowd.open(function () {
        app.show(screen);
        if (video.currentTime !== position) video.currentTime = position;
        sync();
        crowdButton.focus();
        if (wasPlaying) play();
      });
    }
    async function loadFilm(shouldPlay) {
      error.hidden = true;
      var path = 'assets/film/red-sea.mp4';
      try {
        if (!BO.redSeaFilm && location.protocol !== 'file:' && !objectUrl) {
          // Simple static servers may not support byte ranges. A blob remains seekable there.
          var response = await fetch(path, { signal: controller.signal });
          if (!response.ok) throw new Error('film unavailable');
          var data = await response.blob();
          if (closed) return;
          objectUrl = URL.createObjectURL(data.slice(0, data.size, 'video/mp4'));
        }
        video.src = BO.redSeaFilm || objectUrl || path;
        if (shouldPlay) play();
      } catch (e) {
        if (!closed) error.hidden = false;
      }
    }
    function closeFilm() {
      closed = true;
      controller.abort();
      video.pause();
      video.removeAttribute('src');
      video.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
    function display(index) {
      if (index === current) return;
      current = index;
      var chapter = chapters[index];
      title.textContent = chapter.title;
      line.textContent = chapter.text;
      ref.textContent = chapter.ref;
      count.textContent = (index + 1) + ' / ' + chapters.length;
      previous.disabled = index === 0;
      next.textContent = index + 1 === chapters.length ? '처음부터 다시 보기' : '다음 장면';
      continuation.hidden = index !== chapters.length - 1;
      choices.forEach(function (choice, i) {
        if (i === index) choice.setAttribute('aria-current', 'step');
        else choice.removeAttribute('aria-current');
      });
    }
    function seek(index) {
      start = index;
      display(index);
      if (video.readyState >= 1) video.currentTime = chapters[index].at;
      play();
    }
    function sync() {
      crowdAction.hidden = !canVisitCrowd();
      var index = chapters.length - 1;
      while (index > 0 && video.currentTime < chapters[index].at) index--;
      display(index);
    }
    var captions = video.addTextTrack('captions', '한국어 장면 설명', 'ko');
    captions.mode = 'hidden';
    captions.addEventListener('cuechange', sync);
    video.addEventListener('loadedmetadata', function () {
      video.currentTime = chapters[start].at;
      if (captions.cues && !captions.cues.length && window.VTTCue) {
        chapters.forEach(function (chapter, i) {
          var end = i + 1 < chapters.length ? chapters[i + 1].at : video.duration;
          captions.addCue(new VTTCue(chapter.at, end, chapter.text));
        });
      }
    });
    video.addEventListener('timeupdate', sync);
    video.addEventListener('seeking', sync);
    video.addEventListener('seeked', sync);
    video.addEventListener('error', function () { error.hidden = false; });
    display(start);
    var screen = el('section', { class: 'screen sea-screen' },
      el('div', { class: 'page-head pad' },
        el('button', { class: 'iconbtn', 'aria-label': '출애굽기 시간표로 돌아가기', on: { click: function () {
          closeFilm();
          back();
        } } }, app.icon('back')),
        heading),
      el('div', { class: 'sea-body' },
        video, error,
        el('div', { class: 'sea-page pad' },
          el('div', { class: 'sea-locator' }, ref, count),
          el('div', { class: 'sea-caption', 'aria-live': 'polite', 'aria-atomic': 'true' }, title, line),
          el('div', { class: 'title-actions' }, crowdAction, el('div', { class: 'sea-actions' }, previous, next)),
          continuation, menu)));
    app.show(screen);
    heading.focus();
    loadFilm(autoplay);
  }
  app.redSea = { open: open };
})();
