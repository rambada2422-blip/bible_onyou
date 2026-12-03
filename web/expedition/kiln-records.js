// Mission 10 approved second manuscript. Both spoken readings quote the same written verses.
(() => {
  'use strict';
  const content = {
    "ending": "요술사들도 종기 때문에 모세 앞에 설 수 없었어요. 바로의 마음을 굳게 하신 분은 여호와셨어요. 그래서 바로는 모세와 아론의 말을 듣지 않았어요. 여호와께서 모세에게 말씀하신 대로였어요.",
    "entry": "화덕의 재 · 출 9:8–11",
    "description": "여호와께서 명령하신 대로 모세가 화덕의 재를 하늘로 날리자, 사람과 짐승에게 아픈 종기가 생겼어요. 요술사들도 종기 때문에 모세 앞에 설 수 없었어요.",
    "photoCaption": "『탐험대 이야기』 휴가 경계 쪽 거점에서 찍은 탐험대 기록이에요.",
    "family": "술객들은 무엇 때문에 모세 앞에 서지 못했나요?",
    "familyYoung": [
      "요술사들도 아픈 종기 때문에 모세 앞에 설 수 없었어요.",
      "독종은 아프고 고약한 종기예요."
    ],
    "credit": "성경전서 개역한글판 © 대한성서공회 1961",
    "verses": {
      "9:8": "여호와께서 모세와 아론에게 이르시되 너희는 풀무의 재 두 움큼을 가지고 모세가 바로의 목전에서 하늘을 향하여 날리라",
      "9:9": "그 재가 애굽 온 땅의 티끌이 되어 애굽 온 땅의 사람과 짐승에게 붙어서 독종이 발하리라",
      "9:10": "그들이 풀무의 재를 가지고 바로 앞에 서서 모세가 하늘을 향하여 날리니 사람과 짐승에게 붙어 독종이 발하고",
      "9:11": "술객도 독종으로 인하여 모세 앞에 서지 못하니 독종이 술객들로부터 애굽 모든 사람에게 발하였음이라",
      "9:12": "그러나 여호와께서 바로의 마음을 강퍅케 하셨으므로 그들을 듣지 아니하였으니 여호와께서 모세에게 말씀하심과 같더라",
      "7:20": "모세와 아론이 여호와의 명하신대로 행하여 바로와 그 신하의 목전에서 지팡이를 들어 하수를 치니 그 물이 다 피로 변하고",
      "8:17": "그들이 그대로 행할쌔 아론이 지팡이를 잡고 손을 들어 땅의 티끌을 치매 애굽 온 땅의 티끌이 다 이가 되어 사람과 생축에게 오르니",
      "8:18": "술객들이 자기 술법으로 이같이 행하여 이를 내려 하였으나 못하였고 이는 사람과 생축에게 있은지라",
      "8:19": "술객이 바로에게 고하되 이는 하나님의 권능이니이다 하나 바로의 마음이 강퍅케 되어 그들을 듣지 아니하였으니 여호와의 말씀과 같더라"
    },
    "parent": "여호와께서 명령하신 대로 모세가 바로 앞에서 화덕의 재를 하늘로 날리자, 사람과 짐승에게 아픈 종기가 생겼습니다. 요술사들도 종기 때문에 모세 앞에 설 수 없었습니다. 성경은 이때 바로의 마음을 굳게 하신 분이 여호와셨다고 적습니다. 바로는 모세와 아론의 말을 받아들이지 않았습니다. 여호와께서 모세에게 말씀하신 대로였습니다.",
    "questions": [
      "모세가 하늘 높이 날려 보낸 것은 무엇이었니? (출 9:10)",
      "요술사들은 왜 모세 앞에 서지 못했니? (출 9:11)",
      "셋째 재앙 때와 이번에 요술사들의 모습은 어떻게 달랐니? (출 8:18, 9:11)"
    ],
    "goals": {
      "link": "요술사들이 서지 못한 까닭 잇기",
      "match": "두 재앙의 요술사 기록 짝짓기"
    },
    "hints": {
      "link": [
        "작업자가 가리킨 뜰을 다시 봐요.",
        "9장 11절을 다시 읽어 봐요.",
        "요술사들이 서지 못한 까닭을 사진에 이어요."
      ],
      "match": [
        "수첩에서 셋째 재앙 사진을 다시 열어 봐요.",
        "8장 18절과 9장 11절을 차례로 읽어 봐요.",
        "장절에 맞는 사진 아래에 기록을 놓아요."
      ]
    },
    "linkQuestion": "요술사들이 모세 앞에 서지 못한 까닭은 무엇일까요? 9장 10~11절에서 찾아 사진에 이어요.",
    "matchQuestion": "셋째 재앙과 여섯째 재앙의 요술사 기록을 각각의 사진과 짝지어 놓아요.",
    "bonusQuestion": "셋째 재앙 뒤와 여섯째 재앙 뒤, 바로의 마음에 대해 성경이 쓴 말을 견주어 붙여요.",
    "linkWrong": "이 말씀은 셋째 재앙 때 요술사들이 한 일이에요. 이번에 모세 앞에 서지 못한 까닭은 9장 11절에 있어요.",
    "matchWrong": "두 기록의 자리가 바뀌었어요. 사진을 찍은 때와 말씀의 장절을 다시 견주어 봐요.",
    "linked": "요술사들도 종기 때문에 모세 앞에 설 수 없었어요.",
    "bonusResult": "셋째 재앙 뒤에는 마음이 굳어졌다고만 적어요. 여섯째 재앙 뒤에는 여호와께서 굳게 하셨다고 적어요.",
    "words": {
      "풀무": "불을 세게 피우는 가마나 화덕",
      "움큼": "한 손에 쥘 만큼",
      "목전에서": "눈앞에서",
      "독종": "아프고 고약한 종기",
      "발하리라, 발하고": "생기리라, 생기고",
      "술객": "요술을 부리는 사람",
      "강퍅케 하셨으므로": "굳게 하셨으므로",
      "그들": "앞뒤 문맥(9:8–10)으로 본 풀이: 9:8에서 명령을 받고 9:10에서 바로 앞에 선 모세와 아론"
    },
    "audio": {
      "ending": "./assets/audio/kiln-expedition/ending.mp3",
      "family": "./assets/audio/kiln-expedition/family.mp3",
      "mid": "./assets/audio/kiln-expedition/mid-reading.mp3",
      "senior": "./assets/audio/kiln-expedition/senior-reading.mp3",
      "link": [
        "./assets/audio/kiln-expedition/h-link-1.mp3",
        "./assets/audio/kiln-expedition/h-link-2.mp3",
        "./assets/audio/kiln-expedition/h-link-3.mp3"
      ],
      "match": [
        "./assets/audio/kiln-expedition/h-match-1.mp3",
        "./assets/audio/kiln-expedition/h-match-2.mp3",
        "./assets/audio/kiln-expedition/h-match-3.mp3"
      ]
    }
  };
  const cards = {
    "link": {
      "sixth": [
        "9:11",
        "술객도 독종으로 인하여 모세 앞에 서지 못하니"
      ],
      "third": [
        "8:18",
        "술객들이 자기 술법으로 이같이 행하여 이를 내려 하였으나 못하였고"
      ]
    },
    "match": {
      "third": [
        "8:18",
        "이를 내려 하였으나 못하였고"
      ],
      "sixth": [
        "9:11",
        "독종으로 인하여 모세 앞에 서지 못하니"
      ]
    },
    "bonus": {
      "third": [
        "8:19",
        "바로의 마음이 강퍅케 되어"
      ],
      "sixth": [
        "9:12",
        "여호와께서 바로의 마음을 강퍅케 하셨으므로"
      ]
    }
  };

  function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, action) {
    const node = element('button', label);
    node.type = 'button';
    if (action) node.addEventListener('click', action);
    return node;
  }

  function dustPhoto(age) {
    const figure = element('figure', '', 'kiln-record-photo');
    const img = element('img');
    const caption = element('figcaption');
    let photo;
    try {
      photo = JSON.parse(localStorage.getItem('onyou.dust-yard.v1.' + age))?.photo;
    } catch (_) { /* Storage can be unavailable in a private tab. */ }

    function representative() {
      img.onerror = null;
      img.src = window.DustLoupe.representative();
      img.alt = '셋째 재앙 · 대표 관찰 그림';
      caption.textContent = '대표 관찰 그림';
    }

    if (typeof photo === 'string' && photo.startsWith('data:image/jpeg;base64,/9j/')) {
      img.onerror = representative;
      img.src = photo;
      img.alt = '셋째 재앙 때 흙마당에서 찍은 이 사진';
      caption.textContent = '흙마당에서 찍은 사진';
    } else {
      representative();
    }
    figure.append(img, caption);
    return figure;
  }

  function reading(ctx, step) {
    const middle = step === 'link';
    const refs = middle ? ['9:10', '9:11'] : step === 'match' ? ['8:18', '9:11', '9:12'] : ['8:19', '9:12'];
    const details = element('details', '', 'kiln-record-scroll');
    details.dataset.kilnScroll = step;
    const refLabel = middle ? '9:10–11' : step === 'match' ? '8:18, 9:11–12' : '8:19, 9:12';
    details.append(element('summary', '온우의 두루마리 · 출 ' + refLabel));
    details.ontoggle = () => {
      ctx.resetIdle();
      if (!details.open) {
        ctx.stopVoice();
        return;
      }
      if (details.children.length > 1) return;
      for (const ref of refs) {
        details.append(element('blockquote', '출 ' + ref + '　' + content.verses[ref]));
      }
      details.append(element('small', content.credit, 'credit'));
      if (step !== 'bonus') {
        details.append(button('본문 듣기', () => {
          ctx.resetIdle();
          ctx.speak(middle ? content.audio.mid : content.audio.senior);
        }));
      }
      const glossary = element('details');
      glossary.append(element('summary', '낱말 풀이'));
      const words = middle ? ['풀무','독종','발하리라, 발하고','술객'] :
        step === 'match' ? ['술객','독종','강퍅케 하셨으므로','그들'] : ['강퍅케 하셨으므로','그들'];
      for (const word of words) glossary.append(element('p', word + ' · ' + content.words[word]));
      details.append(glossary);
    };
    return details;
  }

  function recordBoard(ctx) {
    const {step, state} = ctx;
    const middle = step === 'link';
    const bonus = step === 'bonus';
    const targets = middle ? ['sixth'] : ['third','sixth'];
    const options = step === 'match' ? ['sixth','third'] : ['third','sixth'];
    const table = cards[step];
    const board = element('div', '', 'kiln-record-board');
    const photos = element('div', '', 'kiln-record-photos');
    const choices = element('div', '', 'kiln-record-choices');
    const message = element('p', '', 'kiln-answer kiln-record-status');
    message.setAttribute('role','status');
    const help = element('p', '말씀을 사진으로 끌거나, 말씀과 사진을 차례로 누르세요.', 'kiln-record-instruction');
    const destinations = new Map();
    const chips = new Map();
    const accepted = new Set(Array.isArray(state.slots?.[step])
      ? state.slots[step].filter(id => targets.includes(id)) : []);
    let selected = null;

    function finish() {
      if (bonus) state.bonus = true;
      else state.stamped = true;
      ctx.go(middle ? 'linked' : bonus ? 'bonusResult' : 'ending');
    }
    if (accepted.size === targets.length) {
      finish();
      return;
    }

    function update() {
      for (const [id, item] of destinations) {
        const filled = accepted.has(id);
        item.button.disabled = filled;
        item.shell.classList.toggle('filled', filled);
        item.seal.hidden = !filled;
        item.seal.textContent = filled ? '출 ' + table[id][0] : '';
      }
      for (const [id, chip] of chips) {
        chip.disabled = accepted.has(id);
        chip.setAttribute('aria-pressed',String(id === selected));
      }
    }

    function choose(id) {
      ctx.resetIdle();
      if (accepted.has(id)) return;
      selected = id;
      message.textContent = '선택한 말씀을 붙일 사진을 눌러 주세요.';
      update();
    }

    function place(id, target) {
      ctx.resetIdle();
      if (accepted.has(target)) return;
      if (!id) {
        message.textContent = '먼저 말씀을 골라 주세요.';
        return;
      }
      selected = null;
      if (id !== target) {
        message.textContent = middle ? content.linkWrong : content.matchWrong;
        update();
        return;
      }
      accepted.add(target);
      state.slots ||= {};
      state.slots[step] = Array.from(accepted);
      if (accepted.size < targets.length) {
        ctx.save();
        message.textContent = '출 ' + table[id][0] + ' · 사진에 붙였어요.';
        update();
        choices.querySelector('button:enabled')?.focus({preventScroll:true});
        return;
      }
      finish();
    }

    for (const target of targets) {
      const label = target === 'third' ? '셋째 재앙' : middle ? '작업장 뜰' : '여섯째 재앙';
      const shell = element('div', '', 'kiln-record-target');
      const figure = target === 'third' ? dustPhoto(ctx.age) : ctx.picture();
      figure.classList.add('kiln-record-photo');
      const seal = element('span', '', 'kiln-record-seal');
      const name = element('strong', label, 'kiln-record-target-name');
      const hit = button('', () => place(selected, target));
      hit.dataset.kilnTarget = target;
      hit.className = 'kiln-record-drop';
      hit.setAttribute('aria-label',label + ' 사진에 말씀 붙이기');
      shell.append(figure, name, seal, hit);
      destinations.set(target, {shell, button:hit, seal});
      photos.append(shell);
    }

    for (const id of options) {
      const [ref, phrase] = table[id];
      const chip = button('');
      chip.className = 'kiln-record-chip';
      chip.dataset.kilnRecord = id;
      chip.append(element('span', phrase), element('small', '출 ' + ref));
      let drag = null;
      let suppressClick = false;

      function highlight(target) {
        for (const [key,item] of destinations) {
          item.shell.classList.toggle('aimed', target === key && !accepted.has(key));
        }
      }

      function destination(x, y) {
        const node = document.elementFromPoint(x, y)?.closest('[data-kiln-target]');
        return node && board.contains(node) ? node.dataset.kilnTarget : null;
      }

      function clearDrag() {
        if (!drag) return;
        drag.ghost?.remove();
        highlight(null);
        drag = null;
      }

      chip.onclick = event => {
        if (event.detail && suppressClick) { suppressClick = false; return; }
        suppressClick = false;
        choose(id);
      };
      chip.onpointerdown = event => {
        if (!event.isPrimary || event.button !== 0) return;
        ctx.resetIdle();
        suppressClick = false;
        drag = {id:event.pointerId, x:event.clientX, y:event.clientY, ghost:null};
        chip.setPointerCapture(event.pointerId);
      };
      chip.onpointermove = event => {
        if (drag?.id !== event.pointerId) return;
        if (!drag.ghost) {
          if (Math.hypot(event.clientX-drag.x, event.clientY-drag.y) < 7) return;
          drag.ghost = element('span', '출 ' + ref, 'kiln-record-ghost');
          drag.ghost.setAttribute('aria-hidden','true');
          board.append(drag.ghost);
        }
        drag.ghost.style.left = event.clientX + 'px';
        drag.ghost.style.top = event.clientY + 'px';
        highlight(destination(event.clientX, event.clientY));
      };
      chip.onpointerup = event => {
        if (drag?.id !== event.pointerId) return;
        const moved = Boolean(drag.ghost);
        const target = destination(event.clientX,event.clientY);
        clearDrag();
        if (moved) {
          suppressClick = true;
          if (target) {
            // Chromium dispatches touchend after pointerup. Keep the original
            // card mounted until that gesture finishes before replacing it.
            setTimeout(() => { if (board.isConnected) place(id,target); }, 0);
          }
        }
      };
      chip.onpointercancel = clearDrag;
      chip.onlostpointercapture = clearDrag;
      // The card owns this drag. Suppress the native pan/flick so the next
      // tap activates its button instead of merely stopping the gesture.
      chip.addEventListener('touchmove', event => {
        if (drag?.ghost && event.cancelable) event.preventDefault();
      }, {passive:false});
      chip.addEventListener('touchend', event => {
        if (suppressClick && event.cancelable) event.preventDefault();
      }, {passive:false});
      chips.set(id,chip);
      choices.append(chip);
    }
    if (middle) photos.classList.add('single');
    update();
    board.append(photos, choices, message);
    const controls = bonus ? [ctx.next('건너뛰기',()=>ctx.go('reward'))] :
      [button('샤론의 단서',()=>ctx.hintTo(message))];
    ctx.dialog(bonus ? '사진 수첩 · 출 8:19, 9:12' : '온우의 수첩',
      bonus ? '해석 보너스' : content.goals[step],
      [content[step+'Question'],help,board,element('small',content.credit,'credit'),reading(ctx,step)],
      controls,ctx.pause,step);
  }

  function render(ctx) {
    if (ctx.step === 'linked') {
      const photo = ctx.picture();
      photo.classList.add('kiln-record-photo','kiln-record-linked');
      if (!photo.querySelector('.kiln-record-seal')) photo.append(element('span','출 9:11','kiln-record-seal'));
      ctx.dialog('수첩에 붙인 말씀 · 출 9:11',content.goals.link,
        [photo,content.linked],[ctx.next('계속',()=>ctx.go('ending'))],ctx.pause,ctx.step);
    } else if (ctx.step === 'bonusResult') {
      ctx.dialog('출 8:19, 9:12','해석 보너스',[content.bonusResult],
        [ctx.next('탐험 기록 받기',()=>ctx.go('reward'))],ctx.pause,ctx.step);
    } else if (Object.hasOwn(cards,ctx.step)) {
      recordBoard(ctx);
    }
  }

  window.KilnRecords = {content,render};
})();
