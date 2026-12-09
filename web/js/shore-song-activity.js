/* 출애굽기 15장 관찰 활동. 악기를 쥔 손과 소고의 둥근 면을 살펴본다. */
(function () {
  'use strict';
  var app = BO.app2d, el = app.el;

  function open(back) {
    var title = el('h1', { text: '미리암의 악기', tabindex: '-1' });
    var heading = el('h2', { id: 'song-object-question', text: '미리암이 손에 든 악기는 무엇일까요?' });
    var reply = el('p', { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    var choices = el('div', { class: 'song-actions', role: 'group', 'aria-labelledby': 'song-object-question' });

    function choose(label, clue) {
      var button = el('button', { type: 'button', class: 'btn onpaper', text: label, on: { click: function () {
        if (label === '소고') {
          choices.remove();
          reply.textContent = '소고예요. 미리암을 따라 여인들도 소고를 들고 춤을 추었어요.';
          reply.setAttribute('tabindex', '-1');
          reply.focus();
        } else {
          reply.textContent = clue;
        }
      } } });
      choices.appendChild(button);
    }

    choose('나팔', '악기를 입에 대는지, 손바닥으로 두드리는지 그림을 다시 살펴보세요.');
    choose('소고');
    choose('수금', '줄을 튕기는지, 둥근 면을 두드리는지 살펴보고 다시 골라 보세요.');

    app.show(el('section', { class: 'screen song-screen' },
      el('header', { class: 'page-head pad song-header' },
        el('button', { type: 'button', class: 'iconbtn', 'aria-label': '관찰 닫기', on: { click: back } }, app.icon('back')),
        title),
      el('div', { class: 'song-body' },
        el('img', { class: 'song-object', src: BO.shoreSongTimbrel || 'assets/song/timbrel.jpg',
          alt: '한 손은 둥근 나무 테를 받치고, 다른 손바닥은 그 위에 팽팽히 씌운 면을 두드려요.',
          width: '506', height: '544' }),
        el('div', { class: 'song-caption pad' }, app.refChip('출 15:20-21', false), heading, choices, reply,
          el('button', { type: 'button', class: 'btn onpaper', text: '영상으로 돌아가기', on: { click: back } })))));
    title.focus();
  }

  app.shoreSongActivity = { open: open };
})();
