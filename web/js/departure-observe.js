/* 출애굽기 12:34–36. 같은 짐 그림에서 고른 물건을 크게 살펴본다. */
(function () {
  'use strict';
  var app = BO.app2d, el = app.el;
  var items = [
    { key: 'bowl', name: '반죽 그릇', ref: '출 12:34',
      alt: '황토색 천으로 감싼 그릇 안에 반죽이 담겨 있어요.',
      text: '반죽이 부풀기 전이었어요. 사람들은 반죽 그릇을 옷에 싸서 어깨에 메었어요.' },
    { key: 'metal', name: '은금 물품', ref: '출 12:35–36',
      alt: '은빛 그릇과 금빛 잔이 나란히 놓여 있어요.',
      text: '이스라엘 사람들이 은과 금으로 만든 물건을 청하자 애굽 사람들이 건네주었어요.' },
    { key: 'clothes', name: '의복', ref: '출 12:35–36',
      alt: '푸른빛 옷이 모래색 옷 위에 포개져 있어요.',
      text: '이스라엘 사람들은 옷도 달라고 했어요. 애굽 사람들은 그 옷도 주었어요.' }
  ];

  function open(back) {
    var src = BO.departureObjects || 'assets/departure/observe/luggage.jpg';

    function screen(title, ref, content, escape) {
      return el('section', { class: 'screen dep-observe', on: { keydown: function (event) {
        if (event.key === 'Escape') {
          event.preventDefault();
          escape();
        }
      } } },
      el('header', { class: 'dep-observe-bar' },
        el('button', { type: 'button', class: 'dep-observe-back', on: { click: back } },
          app.icon('back'), '영상으로 돌아가기'),
        el('span', { text: '감수용 미리보기' })),
      el('div', { class: 'dep-observe-page' },
        el('div', { class: 'dep-observe-ref' }, app.icon('bookline'), ref),
        title, content));
    }

    var heading = el('h1', { tabindex: '-1', text: '떠나는 짐 살펴보기' });
    var picture = el('div', { class: 'dep-observe-picture', role: 'group', 'aria-label': '그림 속 물건' },
      el('img', { src: src, width: '1080', height: '1350',
        alt: '문턱 왼쪽에는 반죽 그릇, 오른쪽에는 접은 옷, 아래에는 은금 물품이 있어요.' }));
    var overview = screen(heading, '출 12:34–36', [
      el('p', { class: 'dep-observe-hint', text: '궁금한 물건을 눌러 크게 살펴보세요.' }), picture
    ], back);

    items.forEach(function (item) {
      var button = el('button', { type: 'button', class: 'dep-observe-spot dep-' + item.key,
        on: { click: function () { showDetail(item, button); } } },
        el('span', { class: 'dep-observe-label' },
          el('span', { class: 'dep-observe-plus', 'aria-hidden': 'true', text: '+' }), item.name));
      picture.appendChild(button);
    });

    function showDetail(item, button) {
      function returnToPicture() {
        app.show(overview);
        button.focus();
      }

      var title = el('h1', { tabindex: '-1', text: item.name });
      app.show(screen(title, item.ref, [
        el('div', { class: 'dep-observe-closeup dep-' + item.key },
          el('img', { src: src, alt: item.alt })),
        el('p', { class: 'dep-observe-line', text: item.text }),
        el('button', { type: 'button', class: 'dep-observe-all', on: { click: returnToPicture } },
          app.icon('back'), '전체 그림으로 돌아가기')
      ], returnToPicture));
      title.focus();
    }

    app.show(overview);
    heading.focus();
  }

  app.departureObserve = { open: open };
})();
