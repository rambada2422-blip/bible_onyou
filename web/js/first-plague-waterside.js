/* 첫째 재앙 물가 관찰경 (출 7:20–21). 강물은 아이들이 도착했을 때 이미 피로 변해 있다.
 * 아이는 물을 만지거나 떠 가지 않는다. 사진을 짚고, 수첩의 물빛 견본을 사진 위 물에 대 보고, 기록만 남긴다.
 * 두 입구(원정 강기슭, 나일강 부두)가 같은 관찰경을 쓴다. 저장은 부르는 쪽이 맡는다. */
(function () {
  'use strict';
  const tau = Math.PI * 2;
  const tiers = ['young', 'middle', 'older'];
  // 사진 속 물고기를 고르는 말과 장절. 낱말은 web/js/palace-first-scripture.js(개역한글)와 글자 그대로 같다.
  const steps = {
    fish: {
      ref: '7:21',
      phrase: '하수의 고기가 죽고',
      phrases: ['하수의 고기가 죽고', '하숫가를 두루 파서', '바로가 돌이켜 궁으로 들어가고'],
      refs: ['7:20', '7:21', '7:24']
    },
    color: {
      ref: '7:20',
      phrase: '그 물이 다 피로 변하고',
      phrases: ['그 물이 다 피로 변하고', '마실 물을 구하였더라', '바로가 돌이켜 궁으로 들어가고'],
      refs: ['7:20', '7:23', '7:24']
    }
  };
  const chips = [
    {id:'clear', label:'푸른빛', color:'#5b9fae'},
    {id:'muddy', label:'황토빛', color:'#a8865a'},
    {id:'red', label:'붉은빛', color:'#9a3634'}
  ];
  const credit = '성경전서 개역한글판 © 대한성서공회 1961';
  // 냄새 칸에 붙는 7:21의 말. 최온이 코를 막은 일은 성경 기록이 아니므로 장절을 붙이지 않는다.
  const smellPhrase = '그 물에서는 악취가 나니';
  const count = n => ['', '한', '두', '세', '네', '다섯'][n] || String(n);

  function blank() {
    return {smell:false, fish:[], fishDone:false, fishLink:null, color:false, colorLink:null, photo:null};
  }
  function points(list) {
    return Array.isArray(list) && list.length >= 3 && list.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
  }
  function validPhoto(photo) {
    return !!photo && typeof photo.image === 'string' && /^data:image\/(?:jpeg|png);base64,/.test(photo.image) &&
      Array.isArray(photo.fish) && photo.fish.length >= 1 && photo.fish.every(points) && points(photo.water) &&
      (!photo.block || (Array.isArray(photo.block) && photo.block.every(points)));
  }
  // 저장에서 읽은 기록을 고르게 만든다. 예전 저장에는 이 칸이 없다.
  function normalize(raw) {
    const r = Object.assign(blank(), raw && typeof raw === 'object' ? raw : {});
    if (!validPhoto(r.photo)) r.photo = null;
    const count = r.photo ? r.photo.fish.length : 3;
    r.fish = Array.isArray(r.fish) ? [...new Set(r.fish.filter(i => Number.isInteger(i) && i >= 0 && i < count))] : [];
    r.smell = r.smell === true;
    r.fishDone = r.fishDone === true && r.fish.length >= count;
    r.color = r.color === true;
    r.fishLink = r.fishLink === steps.fish.ref && r.fishDone ? r.fishLink : null;
    r.colorLink = r.colorLink === steps.color.ref && r.color ? r.colorLink : null;
    return r;
  }
  function tierName(tier) {
    return tiers.includes(tier) ? tier : tiers[tier] || 'young';
  }
  // 나이마다 '다 했다'의 기준. 8~10세는 손으로 두 가지, 11세부터는 낱말·장절 잇기까지.
  function finished(record, tier, part) {
    const t = tierName(tier);
    const fish = record.fishDone && (t === 'young' || record.fishLink === steps.fish.ref);
    const color = record.color && (t === 'young' || record.colorLink === steps.color.ref);
    return part === 'fish' ? fish : part === 'color' ? color : fish && color;
  }
  // 수첩에 남는 줄. 장절이 늘 붙는다.
  function lines(record, tier) {
    const out = [];
    const t = tierName(tier);
    if (record.smell) out.push('냄새 · 강물에서 나쁜 냄새가 나요 · 출 7:21' + (t !== 'young' ? ' "' + smellPhrase + '"' : ''));
    if (record.fishDone) out.push('관찰경 사진 속 물고기 ' + record.fish.length + '마리 · 출 7:21' + (t !== 'young' && record.fishLink ? ' "' + steps.fish.phrase + '"' : ''));
    else if (record.fish.length) out.push('관찰경 사진 속 물고기 ' + record.fish.length + '마리 찾는 중 · 출 7:21');
    if (record.color) out.push('물빛 견본 · 붉은빛 · 출 7:20' + (t !== 'young' && record.colorLink ? ' "' + steps.color.phrase + '"' : ''));
    return out;
  }

  function inside(polygon, x, y) {
    let hit = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [ax, ay] = polygon[i], [bx, by] = polygon[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
    }
    return hit;
  }
  function centre(polygon) {
    return polygon.reduce((s, p) => [s[0] + p[0] / polygon.length, s[1] + p[1] / polygon.length], [0, 0]);
  }
  // 작은 물고기도 손가락으로 짚을 수 있게, 외곽 안이거나 외곽에서 조금 벗어난 곳까지 받는다.
  function nearFish(polygon, x, y, aspect) {
    if (inside(polygon, x, y)) return true;
    const [cx, cy] = centre(polygon);
    const reach = Math.max(...polygon.map(([px, py]) => Math.hypot(px - cx, (py - cy) / aspect)));
    return Math.hypot(x - cx, (y - cy) / aspect) < reach * 1.2 + .035;
  }

  // 그래픽 카드가 없는 기기에서 쓰는 평면 관찰경 사진. 붉은 물, 물가, 물 위의 물고기 세 마리만 그린다.
  function flatPhoto(width = 480, height = 360) {
    const c = document.createElement('canvas');
    c.width = width; c.height = height;
    const g = c.getContext('2d');
    const shore = height * .78;
    const water = g.createLinearGradient(0, 0, 0, shore);
    water.addColorStop(0, '#7d4650'); water.addColorStop(1, '#a74a3d');
    g.fillStyle = water; g.fillRect(0, 0, width, shore);
    g.strokeStyle = 'rgba(240,170,120,.35)'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const y = 18 + i * shore / 15, x = (i * 67) % width;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 6, x + 64, y); g.stroke();
    }
    g.fillStyle = '#8c6a4c'; g.fillRect(0, shore, width, height * .05);
    g.fillStyle = '#d9b382'; g.fillRect(0, shore + height * .05, width, height);
    const fish = [[.32, .38, 1], [.55, .52, .82], [.71, .30, .86]];
    const polygons = fish.map(([fx, fy, s]) => {
      const x = fx * width, y = fy * height, rx = 34 * s, ry = 11 * s;
      g.fillStyle = '#cfc4a5'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, tau); g.fill();
      g.fillStyle = '#ab9f83'; g.beginPath(); g.moveTo(x - rx * .8, y); g.lineTo(x - rx * 1.5, y - ry); g.lineTo(x - rx * 1.45, y + ry); g.fill();
      g.fillStyle = '#5c584d'; g.beginPath(); g.arc(x + rx * .6, y - ry * .2, 2.2, 0, tau); g.fill();
      return Array.from({length:16}, (_, i) => {
        const a = i * tau / 16;
        return [(x - rx * .25 + rx * 1.35 * Math.cos(a)) / width, (y + ry * 2.2 * Math.sin(a)) / height];
      });
    });
    return {image:c.toDataURL('image/jpeg', .86), fish:polygons, water:[[0, 0], [1, 0], [1, shore / height], [0, shore / height]]};
  }

  let styled = false;
  function style() {
    if (styled || document.getElementById('fw-style')) return;
    styled = true;
    const css = document.createElement('style');
    css.id = 'fw-style';
    css.textContent = [
      '.fw-lens{position:relative;color:#23362e;font-size:1rem;line-height:1.45}',
      '.fw-tasks{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 .5rem;padding:0;list-style:none}',
      '.fw-tasks li{display:flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:#efe3c5;color:#3b3322;font-weight:650;font-size:.92rem}',
      '.fw-tasks li[data-done=true]{background:#d4e6c4;color:#1f3a24}',
      '.fw-tasks li[data-done=true]::before{content:"✓";font-weight:800}',
      '.fw-photo{display:block;position:relative;width:fit-content;max-width:100%;margin:0 auto;padding:0;border:4px solid #2f4a3e;border-radius:12px;background:#2f261e;line-height:0;cursor:crosshair;touch-action:manipulation;overflow:hidden}',
      '.fw-photo img{display:block;width:auto;max-width:100%;height:auto;max-height:42dvh;pointer-events:none;user-select:none;-webkit-user-select:none}',
      '.fw-photo .fw-ring{position:absolute;width:38px;height:38px;margin:-19px 0 0 -19px;border:3px solid #fff3c4;border-radius:50%;box-shadow:0 0 0 2px #2b2b22b3;pointer-events:none}',
      '.fw-photo .fw-cursor{position:absolute;width:20px;height:20px;margin:-10px 0 0 -10px;border:2px solid #fff;outline:2px solid #3b322d;border-radius:50%;pointer-events:none}',
      '.fw-photo .fw-swatch{position:absolute;width:44px;height:30px;margin:-15px 0 0 -22px;border:3px solid #fff8e4;border-radius:6px;box-shadow:0 2px 6px #0008;pointer-events:none}',
      '.fw-photo .fw-ripple{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border:3px solid #f1dca8;border-radius:50%;pointer-events:none;animation:fw-ripple .6s ease-out forwards}',
      '@keyframes fw-ripple{from{transform:scale(.4);opacity:1}to{transform:scale(1.4);opacity:0}}',
      '@media (prefers-reduced-motion:reduce){.fw-photo .fw-ripple{animation-duration:.01ms}}',
      '.fw-status{min-height:2.9em;margin:.45rem 0 .2rem;text-align:center;font-weight:600}',
      '.fw-lens[data-tier=young] .fw-status{font-size:1.18rem;line-height:1.4}',
      '.fw-lens .fw-listen{display:block;margin:0 auto .3rem;min-height:40px;padding:4px 16px;border:1px solid #8f7c58;border-radius:999px;background:#fffaf0;color:#2d3428;font-weight:650}',
      '.fw-chips{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:.2rem 0 .4rem}',
      '.fw-lens .fw-chips button{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:76px;min-height:64px;padding:6px 8px;border:2px solid #9b8a66;border-radius:10px;background:#fffaf0;color:#2d3428;font-weight:650;font-size:.88rem;touch-action:none;cursor:grab}',
      '.fw-lens .fw-chips button[aria-pressed=true]{border-color:#2f6b4f;box-shadow:0 0 0 3px #9fd5b4}',
      '.fw-lens .fw-chips button i{display:block;width:48px;height:22px;border-radius:5px;border:2px solid #fff;box-shadow:0 0 0 1px #6b5b45}',
      '.fw-ghost{position:absolute;z-index:3;width:48px;height:30px;margin:-15px 0 0 -24px;border:3px solid #fff;border-radius:6px;box-shadow:0 4px 10px #0009;pointer-events:none}',
      '.fw-link{margin:.4rem 0;padding:.5rem .6rem;border-radius:10px;background:#f2ead6}',
      '.fw-link p{margin:.1rem 0 .4rem;font-weight:650}',
      '.fw-link .fw-options{display:flex;flex-wrap:wrap;gap:6px}',
      '.fw-lens .fw-link button{min-height:44px;padding:6px 12px;border:1px solid #8f7c58;border-radius:9px;background:#fffaf0;color:#2d3428;font-weight:650;text-align:left}',
      '.fw-lens .fw-link button.fw-primary{background:#f1ca7b;border-color:#c79c45;color:#25302a}',
      '.fw-link blockquote{margin:.45rem 0;padding:.4rem .6rem;border-left:3px solid #b98a45;background:#fbf6e9;font-family:"Noto Serif CJK KR",Batang,serif}',
      '.fw-link small{display:block;color:#5a6559;font-size:.75rem}',
      '.fw-cells{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:.4rem 0 0;padding:0;list-style:none}',
      '.fw-cells li{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;border:2px dashed #b9a57b;border-radius:10px;color:#6b6250;font-size:.8rem;text-align:center;line-height:1.2}',
      '.fw-cells li[data-done=true]{border-style:solid;border-color:#5d8a62;background:#eef5e3;color:#1f3a24;font-weight:650}',
      '.fw-cells svg{width:36px;height:24px}'
    ].join('\n');
    document.head.append(css);
  }

  function node(tag, text, className) {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (className) n.className = className;
    return n;
  }
  function icon(kind) {
    const svg = {
      smell:'<svg viewBox="0 0 36 24" aria-hidden="true"><path d="M8 18c4-4 4-8 0-12m8 12c4-4 4-8 0-12m8 12c4-4 4-8 0-12" fill="none" stroke="#7a6a4c" stroke-width="2.4" stroke-linecap="round"/></svg>',
      fish:'<svg viewBox="0 0 36 24" aria-hidden="true"><ellipse cx="19" cy="12" rx="11" ry="5" fill="#cfc4a5" stroke="#6b5f4a" stroke-width="1.5"/><path d="M8 12 2 7v10z" fill="#ab9f83" stroke="#6b5f4a" stroke-width="1.2"/><circle cx="25" cy="11" r="1.4" fill="#4d4a40"/></svg>',
      color:'<svg viewBox="0 0 36 24" aria-hidden="true"><rect x="5" y="4" width="26" height="16" rx="3" fill="#9a3634" stroke="#fff" stroke-width="2"/></svg>'
    }[kind];
    const span = node('span');
    span.innerHTML = svg;
    return span.firstChild;
  }

  /* 관찰경 화면 하나. options:
   *   tier: 'young'|'middle'|'older' 또는 0|1|2
   *   record: 저장된 기록 (normalize 를 거친 것)
   *   verses: {'7:20': '...', ...} 개역한글 원문
   *   save(record): 바뀔 때마다 부른다. false 를 돌려주면 저장 실패로 보고 다음 단계로 가지 않는다.
   *   sound(kind): 'find'|'done'|'miss' 효과음 (선택)
   *   speak(text): 8~10세 읽어 주기 (선택)
   *   onDone(): 두 가지를 모두 마쳤을 때 (선택) */
  function lens(options) {
    style();
    const tier = tierName(options.tier);
    const record = options.record;
    const verses = options.verses || {};
    const photo = record.photo;
    const save = () => options.save ? options.save(record) !== false : true;
    const sound = kind => { try { options.sound?.(kind); } catch (_) { /* 효과음은 없어도 된다 */ } };
    const root = node('div', '', 'fw-lens');
    root.dataset.tier = tier;
    const tasks = node('ul', '', 'fw-tasks');
    const fishTask = node('li'), colorTask = node('li');
    tasks.append(fishTask, colorTask);
    const frame = node('button', '', 'fw-photo');
    frame.type = 'button';
    frame.setAttribute('aria-label', '관찰경 사진. 물 위의 물고기를 짚거나, 고른 물빛 견본을 물에 대 보세요');
    const image = node('img');
    image.src = photo.image;
    image.alt = '관찰경으로 본 붉은 강물과 물 위에 떠 있는 물고기';
    image.draggable = false;
    const cursor = node('i', '', 'fw-cursor');
    cursor.hidden = true;
    frame.append(image, cursor);
    const status = node('p', '', 'fw-status');
    status.setAttribute('role', 'status');
    const chipRow = node('div', '', 'fw-chips');
    chipRow.setAttribute('role', 'group');
    chipRow.setAttribute('aria-label', tier === 'young' ? '수첩의 색 카드' : '수첩의 물빛 견본');
    const link = node('div', '', 'fw-link');
    link.hidden = true;
    const cells = node('ul', '', 'fw-cells');
    cells.setAttribute('aria-label', '물가 수첩 칸');
    root.append(tasks, frame, status);
    // 8~10세는 지금 할 일을 소리로 들을 수 있다.
    if (tier === 'young' && typeof options.speak === 'function') {
      const listen = node('button', '듣기', 'fw-listen');
      listen.type = 'button';
      listen.setAttribute('aria-label', '지금 할 일 듣기');
      listen.addEventListener('click', () => options.speak(status.textContent));
      root.append(listen);
    }
    root.append(chipRow, link, cells);

    let picked = null, cx = .5, cy = .5, linking = null;
    const aspect = () => {
      const r = image.getBoundingClientRect();
      return r.width && r.height ? r.height / r.width : .75;
    };
    function ring(i) {
      const [x, y] = centre(photo.fish[i]);
      const mark = node('i', '', 'fw-ring');
      mark.dataset.fish = String(i);
      mark.style.left = (100 * x) + '%'; mark.style.top = (100 * y) + '%';
      frame.append(mark);
    }
    function swatch(x, y) {
      frame.querySelector('.fw-swatch')?.remove();
      const s = node('i', '', 'fw-swatch');
      s.style.left = (100 * x) + '%'; s.style.top = (100 * y) + '%';
      s.style.background = chips[2].color;
      frame.append(s);
    }
    function ripple(x, y) {
      const r = node('i', '', 'fw-ripple');
      r.style.left = (100 * x) + '%'; r.style.top = (100 * y) + '%';
      frame.append(r);
      setTimeout(() => r.remove(), 700);
    }
    record.fish.forEach(ring);
    if (record.color) {
      const [x, y] = centre(photo.water);
      swatch(Math.min(.85, Math.max(.15, x)), Math.min(.5, Math.max(.12, y * .6)));
    }

    function paint() {
      const total = photo.fish.length;
      fishTask.textContent = '물고기 짚기 ' + record.fish.length + '/' + total;
      fishTask.dataset.done = String(finished(record, tier, 'fish'));
      colorTask.textContent = '물빛 대 보기';
      colorTask.dataset.done = String(finished(record, tier, 'color'));
      chipRow.replaceChildren(...chips.map(chip => {
        const b = node('button');
        b.type = 'button';
        b.dataset.chip = chip.id;
        b.setAttribute('aria-pressed', String(picked === chip.id));
        b.setAttribute('aria-label', chip.label + (tier === 'young' ? ' 카드' : ' 견본'));
        const swatchIcon = node('i'); swatchIcon.style.background = chip.color;
        b.append(swatchIcon, node('span', chip.label));
        drag(b, chip);
        return b;
      }));
      chipRow.hidden = finished(record, tier, 'color');
      const cellData = [
        ['smell', '냄새', '출 7:21', record.smell],
        ['fish', '물고기', '출 7:21', record.fishDone],
        ['color', '물빛', '출 7:20', record.color]
      ];
      cells.replaceChildren(...cellData.map(([kind, name, ref, done]) => {
        const li = node('li');
        li.dataset.cell = kind;
        li.dataset.done = String(!!done);
        li.append(icon(kind), node('span', name), node('small', done ? ref : '빈 칸'));
        return li;
      }));
      if (!linking) {
        if (record.fishDone && tier !== 'young' && !record.fishLink) openLink('fish');
        else if (record.color && tier !== 'young' && !record.colorLink) openLink('color');
      }
    }
    // 8~10세는 잠깐 뒤에 다음 할 일을 알려 준다. 그 사이 아이가 한 일의 알림이 나오면 늦은 안내는 취소한다.
    let later = 0;
    function say(text) { clearTimeout(later); status.textContent = text; }
    function soon() { clearTimeout(later); later = setTimeout(guide, 1600); }
    function guide() {
      if (finished(record, tier)) {
        say(tier === 'young' ? '물가 기록 끝! 애굽 사람들은 이 강물을 마시지 못했어요 · 출 7:21' : '물가 기록 끝! 애굽 사람들은 이 강물을 마시지 못했어요 (출 7:21). 마실 물을 구하려고 무엇을 했을까요?');
        return;
      }
      if (!record.fishDone) say(tier === 'young' ? '사진 속 물 위에 떠 있는 물고기를 눌러요.' : '관찰경 사진에서 물 위에 떠 있는 물고기를 모두 짚어요.');
      else if (!record.color) say(tier === 'young' ? '강물과 같은 색 카드를 찾아 사진 속 물에 대 봐요.' : '수첩의 물빛 견본 중 강물과 같은 색을 골라 사진 속 물에 대 봐요.');
    }

    function tapFish(x, y) {
      const total = photo.fish.length;
      const index = photo.fish.findIndex((poly, i) => !record.fish.includes(i) && nearFish(poly, x, y, aspect()));
      if (index < 0) {
        if (photo.fish.some((poly, i) => record.fish.includes(i) && nearFish(poly, x, y, aspect()))) {
          say('이미 찾은 물고기예요. 다른 물고기를 찾아봐요.');
          return true;
        }
        return false;
      }
      record.fish.push(index);
      if (record.fish.length >= total) record.fishDone = true;
      if (!save()) { record.fish.pop(); record.fishDone = false; return true; }
      ring(index);
      sound(record.fishDone ? 'done' : 'find');
      if (record.fishDone) {
        say(tier === 'young' ? '물고기 ' + count(total) + ' 마리를 수첩에 그렸어요 · 출 7:21' : '관찰경 사진 속 물고기 ' + total + '마리를 기록했어요 · 출 7:21');
      } else say('찾았어요! ' + record.fish.length + '/' + total);
      paint();
      if (record.fishDone && tier === 'young') soon();
      return true;
    }
    function placeChip(id, x, y) {
      const blocked = (photo.block || []).some(poly => inside(poly, x, y));
      if (!inside(photo.water, x, y) || blocked) {
        say('사진 속 물 위에 대 봐요.');
        ripple(x, y);
        return;
      }
      if (id !== 'red') {
        say(tier === 'young' ? '사진 속 물빛과 달라요. 다른 색 카드를 대 봐요.' : '사진 속 물빛과 달라요. 다른 견본을 대 봐요.');
        sound('miss');
        ripple(x, y);
        return;
      }
      record.color = true;
      if (!save()) { record.color = false; return; }
      picked = null;
      swatch(x, y);
      sound(record.fishDone ? 'done' : 'find');
      say(tier === 'young' ? '피로 변한 강물이 붉은빛 카드와 같아요. 수첩에 붙였어요 · 출 7:20' : '강물 빛을 붉은빛 견본과 견주어 기록했어요 · 출 7:20');
      paint();
      if (tier === 'young') soon();
    }
    function touchPhoto(x, y) {
      if (picked) { placeChip(picked, x, y); return; }
      if (!record.fishDone && tapFish(x, y)) return;
      if (record.fishDone && !record.color) {
        say(tier === 'young' ? '아래 색 카드를 하나 골라 사진 속 물에 대 봐요.' : '아래 물빛 견본을 하나 골라 사진 속 물에 대 봐요.');
        ripple(x, y);
        return;
      }
      ripple(x, y);
      say(record.fishDone ? '이 사진의 기록은 수첩에 모두 남았어요.' : '물결이에요. 물 위에 떠 있는 작은 물고기를 다시 찾아봐요.');
    }
    function at(event) {
      const r = image.getBoundingClientRect();
      return [(event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height];
    }
    frame.addEventListener('click', event => {
      if (event.detail > 0) {
        const [x, y] = at(event);
        cursor.hidden = true;
        if (x < 0 || y < 0 || x > 1 || y > 1) return;
        touchPhoto(x, y);
      } else {
        cursor.hidden = false;
        touchPhoto(cx, cy);
      }
    });
    frame.addEventListener('keydown', event => {
      const step = {ArrowLeft:[-.04, 0], ArrowRight:[.04, 0], ArrowUp:[0, -.04], ArrowDown:[0, .04]}[event.key];
      if (!step) return;
      event.preventDefault();
      cx = Math.max(0, Math.min(1, cx + step[0])); cy = Math.max(0, Math.min(1, cy + step[1]));
      cursor.hidden = false;
      cursor.style.left = (100 * cx) + '%'; cursor.style.top = (100 * cy) + '%';
    });

    // 견본은 끌어서 사진 위에 놓거나, 눌러 고른 뒤 사진을 눌러 댄다.
    function drag(button, chip) {
      let id = null, ghost = null, startX = 0, startY = 0, moved = false;
      button.addEventListener('pointerdown', event => {
        if (id !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
        id = event.pointerId; startX = event.clientX; startY = event.clientY; moved = false;
        try { button.setPointerCapture(id); } catch (_) { /* 이미 놓은 손가락 */ }
      });
      button.addEventListener('pointermove', event => {
        if (event.pointerId !== id) return;
        if (!moved && Math.hypot(event.clientX - startX, event.clientY - startY) < 8) return;
        moved = true;
        if (!ghost) {
          ghost = node('i', '', 'fw-ghost');
          ghost.style.background = chip.color;
          root.append(ghost);
        }
        const r = root.getBoundingClientRect();
        ghost.style.left = (event.clientX - r.left) + 'px';
        ghost.style.top = (event.clientY - r.top) + 'px';
      });
      function end(event) {
        if (event.pointerId !== id) return;
        id = null;
        ghost?.remove(); ghost = null;
        if (!moved) return;
        button.dataset.dragged = 'true';
        const r = image.getBoundingClientRect();
        const x = (event.clientX - r.left) / r.width, y = (event.clientY - r.top) / r.height;
        if (event.type === 'pointercancel') return;
        if (x < 0 || y < 0 || x > 1 || y > 1) { say(tier === 'young' ? '카드를 사진 속 물 위에 놓아 봐요.' : '견본을 사진 속 물 위에 놓아 봐요.'); return; }
        placeChip(chip.id, x, y);
      }
      button.addEventListener('pointerup', end);
      button.addEventListener('pointercancel', end);
      button.addEventListener('click', event => {
        if (button.dataset.dragged === 'true') { delete button.dataset.dragged; event.preventDefault(); return; }
        picked = picked === chip.id ? null : chip.id;
        chipRow.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.chip === picked)));
        say(picked ? chip.label + (tier === 'young' ? ' 카드를' : ' 견본을') + ' 골랐어요. 사진 속 물을 눌러 대 봐요.' : (tier === 'young' ? '카드를 내려놓았어요.' : '견본을 내려놓았어요.'));
      });
    }

    // 11~13세는 낱말 잇기, 14~19세는 장절 찾아 넣기.
    function openLink(part) {
      linking = part;
      const data = steps[part];
      link.hidden = false;
      link.replaceChildren();
      const question = tier === 'middle'
        ? (part === 'fish' ? '사진 속 물고기와 이어지는 출 7:21의 구절은?' : '사진 속 물빛과 이어지는 출 7:20의 구절은?')
        : (part === 'fish' ? '물고기가 죽은 일을 적은 절을 찾아 넣어요.' : '물이 피로 변한 일을 적은 절을 찾아 넣어요.');
      link.append(node('p', question));
      if (tier === 'middle' && part === 'fish') link.append(node('small', '하수는 나일강을 말해요.'));
      const optionsBox = node('div', '', 'fw-options');
      link.append(optionsBox);
      const reading = node('div');
      link.append(reading);
      const choices = tier === 'middle' ? data.phrases : data.refs;
      choices.forEach(value => {
        const b = node('button', tier === 'middle' ? value : '출 ' + value);
        b.type = 'button';
        b.addEventListener('click', () => tier === 'middle' ? choosePhrase(part, value) : readRef(part, value, reading));
        optionsBox.append(b);
      });
    }
    function done(part) {
      linking = null;
      link.hidden = true;
      sound('done');
      paint();
      guide();
      if (finished(record, tier)) options.onDone?.();
    }
    function choosePhrase(part, value) {
      const data = steps[part];
      if (value !== data.phrase) {
        say(part === 'fish' ? '그 구절은 다른 장면이에요. 사진 속 물고기를 다시 보고 골라요.' : '그 구절은 다른 장면이에요. 사진 속 물빛을 다시 보고 골라요.');
        return;
      }
      record[part + 'Link'] = data.ref;
      if (!save()) { record[part + 'Link'] = null; return; }
      say('이어 붙였어요 · 출 ' + data.ref + ' "' + data.phrase + '"');
      done(part);
    }
    function readRef(part, ref, box) {
      const data = steps[part];
      box.replaceChildren(node('blockquote', '출 ' + ref + '　' + (verses[ref] || '')), node('small', credit));
      const put = node('button', '이 절을 기록에 넣기', 'fw-primary');
      put.type = 'button';
      put.addEventListener('click', () => {
        if (ref !== data.ref) {
          say(part === 'fish' ? '이 절에는 물고기 이야기가 없어요. 다른 절을 읽어 봐요.' : '이 절에는 물이 피로 변한 일이 없어요. 다른 절을 읽어 봐요.');
          return;
        }
        record[part + 'Link'] = data.ref;
        if (!save()) { record[part + 'Link'] = null; return; }
        say('넣었어요 · 출 ' + data.ref);
        done(part);
      });
      box.append(put);
    }

    paint();
    if (!linking) guide();
    return root;
  }

  // 최온이 강물 냄새에 손으로 코를 막는 몸짓. kid 는 BO3D.models.kid(...).group 이다.
  // 모형의 팔은 걷기 애니메이션이 매 프레임 다시 놓으므로, 그 뒤에 부른다.
  function arm(kid) {
    if (kid.userData.fwArm !== undefined) return kid.userData.fwArm;
    let found = null;
    const rig = kid.children.find(c => c.isGroup);
    const chest = rig && rig.children.find(c => c.isGroup && Math.abs(c.position.x) < 1e-6 && c.children.some(k => k.isGroup && k.children.some(m => m.isGroup)));
    if (chest) {
      const shoulder = chest.children.find(c => c.isGroup && c.position.x < 0 && c.children.some(k => k.isGroup));
      const elbow = shoulder && shoulder.children.find(c => c.isGroup);
      if (elbow) found = {shoulder, elbow, head:chest.children.find(c => c.isGroup && c !== shoulder && !c.children.some(k => k.isGroup) && c.position.y > shoulder.position.y)};
    }
    kid.userData.fwArm = found;
    return found;
  }
  function coverNose(kid, amount) {
    if (!kid || !(amount > 0)) return;
    const a = arm(kid);
    if (!a) return;
    const k = Math.min(1, amount);
    const mix = (from, to) => from + (to - from) * k;
    a.shoulder.rotation.x = mix(a.shoulder.rotation.x, -1.95);
    a.shoulder.rotation.y = mix(a.shoulder.rotation.y, 0);
    a.shoulder.rotation.z = mix(a.shoulder.rotation.z, .55);
    a.elbow.rotation.x = mix(a.elbow.rotation.x, -1.55);
    if (a.head) a.head.rotation.y = mix(a.head.rotation.y, -.35);
  }

  window.FirstPlagueWaterside = {lens, normalize, finished, lines, blank, flatPhoto, coverNose, validPhoto, steps, inside, centre};
})();
