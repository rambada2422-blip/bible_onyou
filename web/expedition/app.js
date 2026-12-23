(() => {
  'use strict';
  if (location.hash !== '#guided') return;
  const key = 'onyou.exodus.expedition.v1',
    root = document.getElementById('game');
  const book = document.getElementById('records'),
    pages = document.getElementById('pages');
  const fresh = () => ({ v: 1, records: [], progress: { step: 0 }, sound: false });
  // 기존 수첩은 최상위에 그대로 둔다. 나이별 탐험은 각각 별도의 진행과 수첩을 쓴다.
  const routes = [
    ['free', '자유', '원래 수첩으로 가볍게 돌아보는 길'],
    ['young', '8~10세', '최온과 그림을 찾아 짝을 맞춰요.'],
    ['middle', '11~13세', '휴와 발자국과 사진을 차례로 이어요.'],
    ['older', '14~19세', '온우와 여러 단서를 대조해 근거를 찾아요.']
  ];
  const valid = data => data?.v === 1 && Array.isArray(data.records) &&
    data.records.length <= chapters.length && data.records.every(r => r && typeof r.memory === 'string') &&
    Number.isInteger(data.progress?.step) && data.progress.step >= 0;
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (valid(data)) return data;
    } catch {
      /* 저장을 사용할 수 없어도 현재 탐험은 계속된다. */
    }
    return fresh();
  }
  let archive = load(), level, state,
    index = 0,
    mode = 'home',
    replay = null,
    cleanup = [],
    notice = '',
    storageFailed = false;
  document.body.classList.add('guided');
  function selectRoute(id) {
    level = Math.max(0, routes.findIndex(route => route[0] === id));
    if (!level) state = archive;
    else {
      if (!archive.guides || typeof archive.guides !== 'object' || Array.isArray(archive.guides)) archive.guides = {};
      if (!valid(archive.guides[id])) archive.guides[id] = fresh();
      state = archive.guides[id];
      state.sound = archive.sound;
    }
    root.dataset.route = routes[level][0];
  }
  selectRoute(archive.route);
  const progress = () => replay || state.progress;
  const audio = new Audio();
  audio.loop = true;
  audio.volume = 0.24;
  let tune = '',
    synth;
  function syncSound() {
    const btn = document.getElementById('sound');
    btn.textContent = state.sound ? '소리 끄기' : '소리 켜기';
    btn.setAttribute('aria-pressed', String(state.sound));
    const name =
      mode === 'home'
        ? 'marchSound'
        : ['river', 'frogs'].includes(chapters[index].game)
          ? 'riverSound'
          : chapters[index].game === 'sea'
            ? 'seaSound'
            : ['camp', 'mountain', 'cloud'].includes(chapters[index].game)
              ? 'campSound'
              : 'marchSound';
    if (!state.sound || document.hidden) {
      audio.pause();
      return;
    }
    if (tune !== name) {
      tune = name;
      audio.src = assets[name];
    }
    if (audio.paused) audio.play().catch(() => {});
  }
  function tone(kind) {
    if (!state.sound || document.hidden) return;
    try {
      synth ||= new (window.AudioContext || window.webkitAudioContext)();
      if (synth.state === 'suspended') synth.resume().catch(() => {});
      const now = synth.currentTime;
      if (kind === 'distant' || kind === 'ridge' || kind === 'croak') {
        // 멀리서 나는 웅성거림과 개구리의 짧은 두 소리. 인물 대사를 재현하지 않는다.
        const near = kind === 'ridge', crowd = near || kind === 'distant',
          length = crowd ? 1.15 : 0.14;
        const noise = synth.createBuffer(1, Math.ceil(synth.sampleRate * length), synth.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        for (const delay of crowd ? [0, 0.18] : [0, 0.15]) {
          const voice = synth.createBufferSource(),
            band = synth.createBiquadFilter(),
            amp = synth.createGain(),
            t = now + delay;
          voice.buffer = noise;
          band.type = 'bandpass';
          band.Q.value = crowd ? 1.8 : 4.5;
          band.frequency.setValueAtTime(near ? 610 : crowd ? 480 : 740, t);
          band.frequency.exponentialRampToValueAtTime(near ? 430 : crowd ? 340 : 300, t + length);
          amp.gain.setValueAtTime(0.001, t);
          amp.gain.exponentialRampToValueAtTime(near ? 0.19 : crowd ? 0.15 : 0.22, t + length * 0.2);
          amp.gain.exponentialRampToValueAtTime(0.001, t + length);
          voice.connect(band);
          band.connect(amp);
          amp.connect(synth.destination);
          voice.start(t);
        }
        return;
      }
      const osc = synth.createOscillator(),
        gain = synth.createGain();
      osc.type = kind === 'photo' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(kind === 'drum' ? 145 : kind === 'photo' ? 540 : 320, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'drum' ? 48 : 160, now + 0.14);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(synth.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch {
      /* 소리를 지원하지 않는 브라우저 */
    }
  }
  function save() {
    try {
      archive.sound = state.sound;
      localStorage.setItem(key, JSON.stringify(archive));
      storageFailed = false;
    } catch {
      storageFailed = true;
    }
    document.getElementById('count').textContent = state.records.length + '/9';
  }
  function node(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  // 끌어 놓은 직후 첫 탭의 합성 click이 생략되는 브라우저에서도 짧은 탭은 한 번만 받는다.
  function touchButton(b) {
    let down;
    b.addEventListener('touchstart', e=>{
      down=e.touches.length===1 ? e.touches[0] : null;
    }, {passive:true});
    b.addEventListener('touchcancel',()=>{ down=null; });
    b.addEventListener('touchmove',e=>{
      const t=e.touches[0];
      if (down && (!t || Math.hypot(t.clientX-down.clientX,t.clientY-down.clientY)>5)) down=null;
    },{passive:true});
    b.addEventListener('touchend', e=>{
      const from=down, t=e.changedTouches[0];
      down=null;
      if (!e.cancelable || !from || !t || from.identifier!==t.identifier || b.classList.contains('walkpad')) return;
      if (Math.hypot(t.clientX-from.clientX,t.clientY-from.clientY)>5 || !b.contains(document.elementFromPoint(t.clientX,t.clientY))) return;
      e.preventDefault();
      b.focus({preventScroll:true});
      b.click();
    }, {passive:false});
  }
  function button(label, fn, cls = 'action') {
    const b = node('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', fn);
    if (level && mode==='result' && cls==='primary') touchButton(b);
    return b;
  }
  function image(name, cls, alt = '') {
    const img = node('img', cls);
    img.src = assets[name];
    img.alt = alt;
    img.draggable = false;
    return img;
  }
  function reset() {
    cleanup.forEach((fn) => fn());
    cleanup = [];
    root.replaceChildren();
    syncSound();
  }
  function headingFocus() {
    const h = root.querySelector('h1');
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function home(focus = false) {
    mode = 'home';
    replay = null;
    reset();
    const count = state.records.length,
      finished = count === chapters.length;
    const hero = node('section', 'hero'),
      copy = node('div', 'herotext');
    hero.append(image('cover', '', '건너편 돌 비탈을 오르는 가족들 너머에 물벽과 건너오는 사람들이 보인다.'), copy);
    copy.append(
      node('span', 'overline', '출애굽기 현장 탐험'),
      node('h1', '', '구름을 따라'),
      node(
        'p',
        '',
        finished
          ? '애굽 일터에서 광야의 끝까지, 아홉 현장의 기록을 모았다.'
          : '흙 묻은 손으로 모형 벽돌을 빚고, 갈대 사이 작은 바구니를 따라 광야로 떠나는 여정.'
      ),
      button(
        finished
          ? '완성한 수첩 열기'
          : count || state.started
            ? '떠난 현장 이어가기  →'
            : '애굽 일터로 출발  →',
        () => (finished ? openBook() : enter(count)),
        'primary'
      )
    );
    const tabs = node('div', 'guide-routes');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', '각각 따로 저장되는 탐험 수첩');
    routes.forEach(([id, title], i) => {
      const b = button(title, () => {
        if (i === level) return;
        archive.route = id;
        selectRoute(id);
        save();
        home();
        root.querySelector('.guide-routes [aria-pressed=true]').focus({preventScroll:true});
      }, 'guide-tab');
      b.setAttribute('aria-pressed', String(i === level));
      tabs.append(b);
    });
    const pathNote = node('span', 'guide-mode', routes[level][2]);
    pathNote.setAttribute('role', 'status');
    copy.lastChild.before(node('small', 'guide-label', '나이별로 수첩이 따로 저장돼요'), tabs, pathNote);
    if (storageFailed) copy.append(node('p', '', '이 창에서만 이어갈 수 있어요.'));
    const h = node('div', 'route-head');
    h.append(node('h2', '', '원정길'), node('span', '', count + ' / 9개 현장 기록'));
    const list = node('ol', 'route');
    chapters.forEach((c, i) => {
      const item = node('li'),
        b = button('', () => enter(i), '');
      b.append(
        node('b', '', String(i + 1).padStart(2, '0')),
        node('span', '', c.name),
        node('small', '', i < count ? '다시 탐험' : i === count ? '여기서 출발' : '')
      );
      if (i > count) b.disabled = true;
      if (i === count) b.classList.add('current');
      item.append(b);
      list.append(item);
    });
    root.append(hero, h, list);
    if (focus) headingFocus();
  }
  function enter(i) {
    if (!Number.isInteger(i) || i < 0 || i >= chapters.length || i > state.records.length) return;
    index = i;
    mode = 'play';
    replay = i < state.records.length ? { step: 0 } : null;
    state.started = true;
    save();
    render();
    headingFocus();
  }
  function memory(p) {
    switch (chapters[index].game) {
      case 'brick':
        return p.handoff ? '친구와 함께 말림터로 · ' + p.handoff : '';
      case 'sea':
        return '건너편에서 직접 두드린 소고 가락';
      case 'river':
        return (p.path || []).includes(2)
          ? '갈대 틈으로 돌아 누이 곁까지 걸었다.'
          : '높은 둑으로 올라 누이 곁까지 걸었다.';
      case 'frogs':
        return '개구리 사진의 위치 · ' + (p.photos || []).join(' → ');
      case 'desert':
      case 'years':
        return '그늘 길 ' + (p.shade || 0) + '번 · 물을 함께 마신 횟수 ' + (p.shared || 0) + '번';
      case 'camp':
        return '내 조사 순서 · ' + p.found.map((i) => campEvidence[i].name).join(' → ');
      case 'mountain':
        // 플레이어의 추측이다. 성경 인물의 말과 섞이지 않게 '내 추측'으로 적는다.
        return typeof p.guess === 'string' && p.guess ? '산길에서 소리만 듣고 남긴 내 추측 · ' + p.guess : '';
      default:
        return '';
    }
  }
  function photoStrip(item) {
    const strip = node('div', 'photo-strip');
    (item.snapshots || []).forEach((url, i) => {
      if (typeof url !== 'string' || !url.startsWith('data:image/jpeg;base64,')) return;
      const fig = node('figure'),
        img = node('img');
      img.src = url;
      img.alt = ['강가', '마당', '부엌'][i] + '에서 찍은 개구리';
      fig.append(img, node('figcaption', '', ['강가', '마당', '부엌'][i]));
      strip.append(fig);
    });
    return strip;
  }
  function rhythmButton(item) {
    let timers = [];
    const b = button(
      '내 소고 가락 다시 치기',
      () => {
        timers.forEach(clearTimeout);
        timers = [];
        const beats = [0, item.rhythm[0], item.rhythm[0] + item.rhythm[1]];
        const hit = (i) => {
          b.textContent = '둥 ' + ['● ○ ○', '○ ● ○', '○ ○ ●'][i];
          tone('drum');
        };
        beats.forEach((t, i) =>
          timers.push(
            setTimeout(() => {
              if (b.isConnected) hit(i);
            }, t)
          )
        );
        timers.push(
          setTimeout(() => {
            b.textContent = '내 소고 가락 다시 치기';
          }, beats[2] + 420)
        );
      },
      'action secondary'
    );
    return b;
  }
  function finish() {
    const p = progress(),
      item = { memory: memory(p) };
    if (p.snapshots?.length) item.snapshots = p.snapshots;
    if (p.rhythm?.length === 2) item.rhythm = p.rhythm;
    if (p.trailNote) item.trailNote = p.trailNote;
    if (p.memories?.length === 4) item.memories = p.memories;
    if (p.camps?.length) item.camps = p.camps.slice();
    if (index===7 && hasKnot(p.knot)) item.knot=p.knot;
    if (p.wayNotes?.length) item.wayNotes = p.wayNotes.slice();
    if (index===0 && hasNotch(p.brickSlot)) item.brickSlot=p.brickSlot;
    if (index===1 && Array.isArray(p.bankPlates)) item.bankPlates=p.bankPlates.filter(i=>i===1||i===2).slice(0,2);
    if (item.bankPlates && p.bankFits) item.bankFits={...p.bankFits};
    if (index===4 && level && [0,1,2].includes(p.water??2)) item.waterLeft=p.water??2;
    if (index===6 && p.ridgeFinds?.length) item.ridgeFinds=p.ridgeFinds.slice();
    if (index===6 && (p.ridgeEar===0 || p.ridgeEar===1)) item.ridgeEar=p.ridgeEar;
    if (index === state.records.length) {
      state.records.push(item);
      state.progress = { step: 0 };
      save();
    }
    mode = 'result';
    reset();
    const v = chapters[index];
    const header = node('div', 'stage-head'),
      group = node('div');
    group.append(
      node(
        'span',
        'location',
        (replay ? '다시 찾은 단서  ' : '탐험 수첩에 붙인 단서  ') + (index + 1) + ' / 9'
      ),
      node('h1', '', v.clue)
    );
    header.append(group);
    const grid = node('div', 'stage-grid'),
      scene = node('div', 'stage'),
      panel = node('section', 'panel');
    const wrapArt = ['clay', 'court', 'kitchen', 'song', 'oasis', 'rings', 'intercede', 'tents', 'tents'];
    scene.append(image(wrapArt[index], 'backdrop', ''), node('span', 'place-tag', v.place));
    if (index === 0) scene.append(node('div', 'guide-pile'));
    panel.append(
      node('span', 'chapter-tag', v.ref),
      node('h2', '', '현장에서 찾은 기록'),
      node('p', '', v.record)
    );
    if (index < chapters.length - 1 && !replay) {
      const bridge = node('details', 'reading');
      bridge.append(node('summary', '', '다음 현장 이야기'), node('p', '', chapters[index + 1].intro));
      panel.append(bridge);
    }
    if (item.memory) panel.append(node('p', 'feedback-row', item.memory));
    if (item.snapshots) panel.append(photoStrip(item));
    if (item.rhythm) panel.append(rhythmButton(item));
    fieldStamp(item, panel);
    if (item.rhythm) reply(item, scene);
    panel.append(verseDetails(index));
    const row = node('div', 'actions');
    if (replay && (item.memory || item.trailNote)) {
      const update = button(
        '이번 탐험으로 이 장 바꾸기',
        () => {
          state.records[index] = item;
          save();
          update.textContent = '이번 기록을 수첩에 붙였다';
          update.disabled = true;
        },
        'action secondary'
      );
      row.append(update);
    }
    row.append(
      button(
        index === chapters.length - 1
          ? '완성한 수첩 열기'
          : replay
            ? '원정길로 돌아가기'
            : '다음 현장 · ' + chapters[index + 1].place.split(' · ').at(-1),
        () => {
          if (index === chapters.length - 1) {
            home();
            openBook();
          } else if (replay) home(true);
          else enter(index + 1);
        },
        'primary'
      )
    );
    panel.append(row);
    grid.append(scene, panel);
    root.append(header, grid);
    headingFocus();
  }
  function fieldStamp(item, el) {
    if (item.ridgeEar===0 || item.ridgeEar===1) {
      const mark=node('div','ridge-saved ridge-place','내 소리 표식 · '+ridgePlaces[item.ridgeEar]);
      mark.prepend(ridgeSignal(item.ridgeEar));
      el.append(mark);
    }
    if (Array.isArray(item.ridgeFinds) && item.ridgeFinds.length) {
      el.append(node('b', 'ridge-saved', '내가 모은 산길 그림 · 일어난 차례'), ridgeStrip(item.ridgeFinds));
    }
    if (hasNotch(item.brickSlot)) {
      const record=node('figure','guide-model-record');
      record.append(fieldModel('brick',item.brickSlot),node('figcaption','','탐험대 모형 · '+pressNames[item.brickSlot]+' 홈'));
      el.append(record);
    }
    if (Array.isArray(item.bankPlates)) {
      const strips=node('div','guide-bank-record');
      for (const spot of item.bankPlates) {
        if (spot!==1 && spot!==2) continue;
        const record=node('figure');
        record.append(bankPlate(spot,item.bankFits?.[spot]),node('figcaption','',spot===2?'갈대 틈의 상자':'높은 둑의 발걸음'));
        strips.append(record);
      }
      el.append(strips);
    }
    if (item.trailNote) {
      const note = node('div', 'guide-stamp');
      note.append(node('b', '', '탐험대 이야기'), node('span', '', item.trailNote));
      el.append(note);
    }
    if (!Array.isArray(item.memories)) return;
    const stars = node('ol', 'guide-sky');
    for (const n of item.memories) {
      if (![0,2,3,7].includes(n)) continue;
      const frame = node('li');
      const thumb = image(({0:'clay',2:'frogBank',3:'drum',7:'tents'})[n], '');
      const shot = state.records[2]?.snapshots?.[0];
      if (n === 2 && typeof shot === 'string' && shot.startsWith('data:image/jpeg;base64,')) thumb.src = shot;
      const slot=state.records[0]?.brickSlot;
      frame.append(thumb, node('span','', ['벽돌','','개구리','소고','','','','장막'][n]));
      if (n===0 && hasNotch(slot)) {
        frame.classList.add('guide-made');
        frame.append(fieldModel('brick',slot));
      }
      stars.append(frame);
    }
    el.append(stars);
    if (Array.isArray(item.wayNotes)) {
      const log = node('ol','guide-recall');
      item.wayNotes.forEach((text,i) => {
        if (typeof text==='string' && text) log.append(node('li','', (i+1)+'차 야영 · '+text));
      });
      el.append(log);
    }
  }
  function reply(item, scene) {
    const answer = node('div', 'guide-echo', '친구가 내 장단을 받아요');
    scene.append(answer);
    const [a,b] = item.rhythm;
    const timers = [220,220+a,220+a+b].map((ms,i) => setTimeout(() => {
      answer.textContent = '친구의 답장단　' + ['● ○ ○','○ ● ○','○ ○ ●'][i];
      if (!document.getElementById('records').open) tone('drum');
    }, ms));
    cleanup.push(() => timers.forEach(clearTimeout));
  }
  function verseDetails(i) {
    const d = node('details', 'reading');
    d.append(node('summary', '', '성경 단서 펼치기'));
    for (const [ref, words] of fieldVerses[i])
      d.append(node('p', 'ref', ref + ' · 개역성경 (KorRV)'), node('blockquote', '', words));
    return d;
  }
  function render(message = '') {
    notice = message;
    const c = chapters[index],
      p = progress(),
      focusId = document.activeElement?.dataset?.fieldControl;
    reset();
    const head = node('div', 'stage-head'),
      title = node('div');
    title.append(node('span', 'location', c.place), node('h1', '', c.name));
    const progressMark = node('div', 'chapter-no'),
      pips = node('div', 'pips');
    pips.setAttribute('aria-hidden', 'true');
    chapters.forEach((_, i) => pips.append(node('i', i <= index ? 'on' : '')));
    progressMark.append(pips, node('span', 'ref', '현장 ' + (index + 1) + ' / 9'));
    head.append(title, progressMark);
    const grid = node('div', 'stage-grid'),
      stage = node('section', 'stage'),
      panel = node('section', 'panel');
    stage.setAttribute('aria-label', c.place + ' 놀이판');
    stage.dataset.field = c.game;
    const bg = image(c.art, 'backdrop');
    stage.append(bg, node('span', 'place-tag', c.place.split(' · ').at(-1)));
    const label = node('span', 'chapter-tag', '탐험대의 임무'),
      h2 = node('h2'),
      instruction = node('p'),
      evidenceBox = node('div'),
      statusBox = node('div', 'feedback-row'),
      actions = node('div', 'actions'),
      live = node('div', 'notice');
    live.setAttribute('role', 'status');
    if (level) label.textContent = routes[level][1] + ' · 탐험대 이야기';
    live.textContent = notice;
    panel.append(label, h2, instruction, evidenceBox, statusBox, actions, live);
    const history = node('details', 'journal-note');
    history.append(
      node('summary', '', '이곳에 오기까지 · ' + c.ref),
      node('p', '', c.intro),
      verseDetails(index)
    );
    panel.append(history);
    if (storageFailed)
      panel.append(node('p', 'ref', '이 브라우저에서 저장할 수 없어 이번 창에서만 이어진다.'));
    grid.append(stage, panel);
    root.append(head, grid);
    function prop(cls, x, y, tag = 'div') {
      const a = node(tag, 'prop ' + cls);
      if (x !== undefined) a.style.left = x + '%';
      if (y !== undefined) a.style.top = y + '%';
      stage.append(a);
      return a;
    }
    function control(label, fn, cls) {
      const b = button(label, fn, cls);
      b.dataset.fieldControl = label;
      if (level) touchButton(b);
      return b;
    }
    const opts = {
      level,
      records: state.records,
      p,
      stage,
      prop,
      save,
      render,
      finish,
      tone,
      dispose: (fn) => cleanup.push(fn),
      art: (name) => {
        bg.src = assets[name];
      },
      pin: (name, x, y, fn) => {
        const b = control(name, fn, 'pin');
        b.style.left = x + '%';
        b.style.top = y + '%';
        stage.append(b);
        return b;
      },
      action: (name, fn, secondary = false) => {
        const b = control(name, fn, 'action' + (secondary ? ' secondary' : ''));
        actions.append(b);
        return b;
      },
      task: (title, text) => {
        h2.textContent = title;
        instruction.textContent = text;
      },
      status: (text) => {
        statusBox.textContent = text;
      },
      evidence: (ref, text) => {
        const e = node('div', 'record');
        e.append(node('b', 'token', ref), node('p', '', text));
        evidenceBox.append(e);
      },
      meter: (text) => {
        const m = node('div', 'meter', text);
        stage.append(m);
        return m;
      },
      tell: (text) => {
        live.textContent = text;
      },
      step: (text) => {
        p.step++;
        save();
        render(text);
      }
    };
    fieldGames[c.game](opts);
    if (focusId) {
      const next = Array.from(root.querySelectorAll('[data-field-control]')).find(
        (e) => e.dataset.fieldControl === focusId
      );
      if (next) next.focus({ preventScroll: true });
      else {
        const firstZone = stage.querySelector('button') ? stage : h2;
        firstZone.tabIndex = -1;
        firstZone.focus({ preventScroll: true });
      }
    }
  }
  function openBook() {
    pages.replaceChildren();
    const count = state.records.length;
    pages.append(node('p', 'minor', count + ' / 9개 현장 기록'));
    if (!count) pages.append(node('p', '', '첫 모형 벽돌을 만들면 일터의 기록이 이곳에 남는다.'));
    state.records.forEach((r, i) => {
      const v = chapters[i],
        sec = node('section', 'entry');
      sec.append(node('small', '', v.ref), node('h3', '', v.clue), node('p', '', v.record));
      if (r.memory) sec.append(node('p', 'feedback-row', r.memory));
      if (r.snapshots) sec.append(photoStrip(r));
      if (r.rhythm) sec.append(rhythmButton(r));
      fieldStamp(r, sec);
      sec.append(verseDetails(i), node('small', '', v.note));
      pages.append(sec);
    });
    book.showModal();
    document.getElementById('close').focus();
  }
  document.getElementById('journal').onclick = openBook;
  document.getElementById('close').onclick = () => book.close();
  document.getElementById('home').onclick = () => home(true);
  document.getElementById('sound').onclick = () => {
    state.sound = !state.sound;
    save();
    syncSound();
    if (state.sound) tone('tap');
  };
  window.addEventListener('storage', (event) => {
    if (event.key !== key) return;
    archive = load();
    const previous = level;
    selectRoute(archive.route);
    document.getElementById('count').textContent = state.records.length + '/9';
    const wasOpen = book.open;
    if (wasOpen) book.close();
    if (previous === level && mode === 'play' && (replay || index === state.records.length)) render();
    else home();
    if (wasOpen) openBook();
  });
  document.addEventListener('visibilitychange', syncSound);
  document.getElementById('count').textContent = state.records.length + '/9';
  const roadLink = node('a', 'road-return', '길 위의 탐험으로');
  roadLink.href = '#road-goshen';
  document.querySelector('.mast-inner').append(roadLink);
  addEventListener('hashchange', () => location.reload());
  home();
})();
