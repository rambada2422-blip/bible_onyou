/* 2D와 3D의 같은 호렙 관문에서 고른 순서를 직접 고칠 수 있게 한다. */
(function () {
  'use strict';
  BO.orderQuestion = function (q, onOk, ui) {
    var el = ui.el, picked = [], shuffled = [], i;
    var note = el('div', { role: 'status' });
    var places = el('div', { class: 'order-places', role: 'group', 'aria-label': '장면을 넣을 자리' });
    for (i = 1; i < q.items.length; i += 2) shuffled.push(i);
    for (i = q.items.length - 1 - ((q.items.length - 1) % 2); i >= 0; i -= 2) shuffled.push(i);

    var numbers = q.items.map(function () { return el('span', { class: 'num' }); });
    var buttons = q.items.map(function (label, index) {
      return el('button', { class: 'opt', 'aria-pressed': 'false', on: { click: function () {
        var position = picked.indexOf(index);
        if (position < 0) picked.push(index);
        else picked.splice(position, 1);
        render();
        if (position >= 0 && picked.length === q.items.length - 1) offerPlaces(index);
        if (picked.length === q.items.length) check();
      } } }, numbers[index], el('span', { text: label }));
    });
    var reset = el('button', { class: 'btn plain', on: { click: function () {
      picked = [];
      render();
    } } }, '다시 놓기');

    function render() {
      note.replaceChildren();
      places.remove();
      places.replaceChildren();
      buttons.forEach(function (button, index) {
        var position = picked.indexOf(index);
        numbers[index].textContent = position < 0 ? '' : String(position + 1);
        button.setAttribute('aria-pressed', String(position >= 0));
      });
    }
    // 한 장을 빼면 다른 장의 상대 순서를 지킨 채 원하는 자리에 넣을 수 있다.
    // 같은 장을 바로 다시 누르는 기존 동작은 맨 뒤에 붙인다.
    function offerPlaces(index) {
      places.appendChild(el('b', { text: '이 장면을 몇 번째에 넣을까요?' }));
      q.items.forEach(function (_, to) {
        var slot = el('button', { type: 'button', text: (to + 1) + '번', on: { click: function () {
          if (!places.contains(slot)) return;
          picked.splice(to, 0, index);
          buttons[index].focus({preventScroll:true});
          render();
          check();
        } } });
        places.appendChild(slot);
      });
      buttons[index].after(places);
      places.scrollIntoView({block:'nearest'});
    }
    function check() {
      if (picked.every(function (value, index) { return value === index; })) {
        buttons.forEach(function (button) { button.classList.add('ok'); button.disabled = true; });
        reset.disabled = true;
        note.replaceChildren(ui.goodNote(q.ref, '성경에 기록된 순서예요.'));
        onOk();
      } else {
        note.replaceChildren(ui.lookNote(q.ref, '성경책에서 순서를 살펴보세요. 옮길 장면을 누르고 새 번호를 골라 보세요.'));
      }
      note.scrollIntoView({ block: 'nearest' });
    }
    return [el('p', { class: 'q-prompt', text: q.prompt }),
      el('p', { class: 'order-hint', text: '번호가 붙은 장면을 다시 누르면 선택에서 빠져요.' }),
      el('div', { class: 'opts' }, shuffled.map(function (index) { return buttons[index]; })), reset, note];
  };
})();
