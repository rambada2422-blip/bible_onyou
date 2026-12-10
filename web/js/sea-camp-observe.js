/* 출 14:2, 9–10. 한 그림에서 바다와 진영, 병거의 위치를 짚어 본다. */
(function () {
  'use strict';
  var app = BO.app2d, el = app.el;
  var places = [
    { key: 'sea', name: '바다', ref: '출 14:2',
      alt: '진영 오른쪽 물가에 파도가 밀려와요.',
      text: '진영 앞에는 바다가 펼쳐져 있었어요. 백성이 걸어서 건널 길은 아직 보이지 않았어요.' },
    { key: 'camp', name: '백성의 진영', ref: '출 14:2, 9–10',
      alt: '바닷가 장막 곁에 아이들과 어른들, 짐과 가축이 모여 있어요.',
      text: '백성이 장막을 친 곳이에요. 앞에는 바다가 있고 뒤에서는 애굽 군대가 다가왔어요. 백성은 두려워서 하나님께 부르짖었어요.' },
    { key: 'chariots', name: '뒤따라온 병거', ref: '출 14:9–10',
      alt: '말이 끄는 병거가 왼쪽 육지에서 바닷가 진영을 향해 다가와요.',
      text: '말이 끄는 수레를 병거라고 해요. 애굽 군대는 백성이 지나온 길을 뒤따라 바닷가 진영까지 왔어요.' }
  ];

  function screen(ref, heading, content, back, close) {
    return el('section', { class: 'screen sea-camp-observe', on: { keydown: function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    } } }, el('header', { class: 'camp-observe-bar' },
      el('button', { type: 'button', on: { click: back } }, app.icon('back'), '영상으로 돌아가기'),
      el('span', { class: 'camp-observe-ref' }, app.icon('bookline'), ref)),
    el('div', { class: 'camp-observe-page' }, heading, content));
  }

  function open(back) {
    var src = BO.seaCampMap || 'assets/sea-camp/observe/camp.jpg';
    var seen = new Set();
    var title = el('h1', { tabindex: '-1', text: '바다 앞의 진영' });
    var hint = el('p', { class: 'camp-observe-hint', text: '그림 속 세 곳을 눌러 살펴보세요.' });
    var map = el('div', { class: 'camp-observe-map', role: 'group', 'aria-label': '진영 그림에서 살펴볼 곳' },
      el('img', { src: src, width: '1080', height: '1350',
        alt: '오른쪽에는 바다, 가운데 물가에는 백성의 장막, 왼쪽 뒤에는 다가오는 병거가 있어요.' }));
    var overview = screen('출 14:2, 9–10', title, [
      hint, el('figure', { class: 'camp-observe-plate' }, map,
        el('figcaption', {}, '세 위치를 보여 주는 연출용 배치도예요.'))
    ], back, back);

    places.forEach(function (place) {
      var mark = el('span', { class: 'camp-observe-mark', 'aria-hidden': 'true', text: '+' });
      var button = el('button', { type: 'button', class: 'camp-observe-spot camp-observe-' + place.key,
        on: { click: function () {
          seen.add(place.key);
          mark.replaceChildren(app.icon('check'));
          button.setAttribute('aria-description', '살펴본 곳');
          if (seen.size === places.length) {
            hint.textContent = '앞에는 바다, 뒤에는 병거. 백성은 그 사이에 있었어요.';
          }
          showDetail(place, button);
        } } }, el('span', { class: 'camp-observe-label' }, mark, place.name));
      map.appendChild(button);
    });

    function showDetail(place, button) {
      function returnToMap() {
        app.show(overview);
        button.focus();
      }
      var heading = el('h1', { tabindex: '-1', text: place.name });
      var closeup = el('div', { class: 'camp-observe-closeup camp-observe-' + place.key },
        el('img', { src: src, alt: place.alt }));
      app.show(screen(place.ref, heading, [
        closeup, el('div', { class: 'camp-observe-reading' },
          el('p', { class: 'camp-observe-story', text: place.text }),
          el('button', { type: 'button', class: 'camp-observe-all', on: { click: returnToMap } },
            app.icon('back'), '전체 그림으로 돌아가기'))
      ], back, returnToMap));
      heading.focus();
    }

    app.show(overview);
    title.focus();
  }

  app.seaCampObserve = { open: open };
})();
