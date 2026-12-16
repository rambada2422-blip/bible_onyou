/* 2D 시범판의 장면 진행과 말씀 카드. */
(function () {
  'use strict';
  var app = BO.app2d, C = BO.content, ART = BO.art || {}, META = BO.artMeta || {};
  var el = app.el, add = app.add, tx = app.tx, pic = app.pic, icon = app.icon, refChip = app.refChip;
  var show = app.show, bookName = app.bookName, warp = app.warp, save = app.save, questions = app.questions;

  var arrivalPrompts = {
    'EX-01': '그림에서 양 떼를 찾아 눌러 보세요.'
  };

  var canSpeak = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
  var reading = null;
  function stopReading() {
    if (!reading) return;
    reading.label.textContent = '읽어 줘';
    reading.onPlay?.(false);
    reading = null;
    try { window.speechSynthesis.cancel(); } catch (e) { /* 기기에서 음성 기능을 닫은 경우 */ }
  }
  function readButton(text, status, onPlay, muteNotice) {
    var label = el('span', { text: '읽어 줘' });
    return el('button', { class: 'readbtn', on: { click: function () {
      if (reading) { stopReading(); return; }
      var reason = muteNotice?.();
      if (reason || window.OnyouCampaign?.sound() === false) {
        status.hidden = false;
        status.dataset.readMuted = 'true';
        status.textContent = reason || '소리가 꺼져 있어요. 원정 화면에서 소리를 켜고 다시 눌러 보세요.';
        return;
      }
      status.hidden = true;
      delete status.dataset.readMuted;
      var current = { label: label, utterance: null, onPlay: onPlay };
      reading = current;
      onPlay?.(true);
      label.textContent = '그만 듣기';
      function finish(failed) {
        if (reading !== current) return;
        reading = null;
        onPlay?.(false);
        label.textContent = '읽어 줘';
        if (failed) {
          status.hidden = false;
          status.textContent = '지금은 소리로 읽어 줄 수 없어요.';
        }
      }
      try {
        var voice = new SpeechSynthesisUtterance(text);
        current.utterance = voice;
        voice.lang = 'ko-KR'; voice.rate = 0.9;
        voice.onend = function () { finish(false); };
        voice.onerror = function (event) { finish(event.error !== 'canceled' && event.error !== 'interrupted'); };
        window.speechSynthesis.speak(voice);
      } catch (e) { finish(true); }
    } } }, icon('speaker'), label);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stopReading(); });
  window.addEventListener('pagehide', stopReading);
  window.addEventListener('onyou-soundchange', function (event) {
    if (event.detail === false) return stopReading();
    // 다른 탭이나 같은 화면에서 다시 켜면 낭독 옆의 무음 안내만 치운다.
    document.querySelectorAll('[data-read-muted]').forEach(function (status) {
      status.hidden = true; status.textContent = ''; delete status.dataset.readMuted;
    });
  });

  /* ════════════ 장면 ════════════ */
  function sceneSteps(sc) {
    var gates = sc.alt ? [] : (sc.gates[app.state.tier] || []);
    var steps = [{ k: 'arrive' }];
    sc.beats.forEach(function (b, i) { steps.push({ k: 'beat', i: i }); });
    if (sc.alt) { steps.push({ k: 'spot' }); steps.push({ k: 'back' }); steps.push({ k: 'cards' }); }
    else {
      gates.forEach(function (g, i) { steps.push({ k: 'gate', g: g, i: i }); });
      steps.push({ k: 'cards' }); steps.push({ k: 'close' });
    }
    return steps;
  }

  function stepName(st) { return st.i === undefined ? st.k : st.k + '-' + st.i; }

  function pausedJourneys() {
    var entries = app.state.pausedJourneys;
    return entries && typeof entries === 'object' && !Array.isArray(entries) ? entries : null;
  }

  function savedJourney(id) {
    var journey = app.state.journey;
    if (id !== undefined && (!journey || journey.id !== id)) {
      var paused = pausedJourneys();
      journey = paused && Object.prototype.hasOwnProperty.call(paused, id) ? paused[id] : null;
      if (!journey || journey.id !== id) return null;
    }
    if (!journey || journey.tier !== app.state.tier || typeof journey.id !== 'string' ||
        !Object.prototype.hasOwnProperty.call(C.scenes, journey.id)) return null;
    var steps = sceneSteps(C.scenes[journey.id]);
    return steps.some(function (st) { return stepName(st) === journey.step; }) ? journey : null;
  }

  function rememberJourney(journey) {
    var paused = pausedJourneys();
    if (app.state.journey && app.state.journey.id !== journey.id) {
      var previous = savedJourney();
      if (previous) {
        if (!paused) app.state.pausedJourneys = paused = {};
        paused[previous.id] = previous;
      }
    }
    if (paused && Object.prototype.hasOwnProperty.call(paused, journey.id)) {
      delete paused[journey.id];
      if (!Object.keys(paused).length) delete app.state.pausedJourneys;
    }
    app.state.journey = journey;
    save();
  }

  function rememberArrival(id) {
    var journey = savedJourney(id) || { id: id, tier: app.state.tier, step: 'arrive' };
    rememberJourney(journey);
    return journey;
  }

  function pictureClues(sc) {
    return sc.alt && sc.spot.t1.type === 'hotspots' ? sc.spot.t1.items : [];
  }
  /* 일지에 남는 기록: 그림에서 찾은 단서와, 어긋난 단서 찾기에서 끝낸 견주기 (요셉 길의 두 왕). */
  function journalItems(sc) {
    var pair = sc.alt && sc.spot.t1.pair;
    return pictureClues(sc).concat(pair && pair.record ? [pair.record] : []);
  }
  function recordJournalClues(id, regions) {
    if (!Array.isArray(regions) || !regions.length) return;
    var journal = app.state.clueJournal || {}, previous = journal[id] || [];
    var collected = journalItems(C.scenes[id]).map(function (item) { return item.region; })
      .filter(function (region) { return previous.includes(region) || regions.includes(region); });
    if (collected.length) {
      journal[id] = collected;
      app.state.clueJournal = journal;
    }
  }
  function restoreJournalClues() {
    var stored = app.state.clueJournal;
    delete app.state.clueJournal;
    C.route.options.forEach(function (option) {
      var id = option.to, journey = savedJourney(id);
      if (stored) recordJournalClues(id, stored[id]);
      if (journey) recordJournalClues(id, journey.found);
    });
  }
  function journalClues(id) {
    var collected = app.state.clueJournal && app.state.clueJournal[id];
    return collected ? journalItems(C.scenes[id]).filter(function (item) { return collected.includes(item.region); }) : [];
  }

  /* ── 글에서 찾기 (content.js 머리말의 find) ── */
  function findFor(b) { return b && b.find && b.find[app.state.tier] || null; }
  function calm() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  /* 대목 글을 찾을 말과 나머지로 나눈다. 찾을 말은 글에 글자 그대로 한 번 있다. 조각마다 글 속 위치(at)를 적어 둔다. */
  function findParts(text, words) {
    var hits = [];
    words.forEach(function (w, k) {
      var at = text.indexOf(w);
      if (at >= 0) hits.push({ at: at, end: at + w.length, k: k });
    });
    hits.sort(function (a, b) { return a.at - b.at; });
    var parts = [], pos = 0;
    hits.forEach(function (h) {
      if (h.at < pos) return;
      if (h.at > pos) parts.push({ t: text.slice(pos, h.at), at: pos });
      parts.push({ t: text.slice(h.at, h.end), k: h.k, at: h.at });
      pos = h.end;
    });
    if (pos < text.length) parts.push({ t: text.slice(pos), at: pos });
    return parts;
  }
  function plainWords(node, t, at) {
    var pos = at || 0;
    t.split(/(\s+)/).forEach(function (piece) {
      if (!piece) return;
      if (/^\s+$/.test(piece)) node.appendChild(document.createTextNode(piece));
      else node.appendChild(el('span', { class: 'w', 'data-at': pos, text: piece }));
      pos += piece.length;
    });
  }
  /* 글을 문장 단위로 나눈 구간 [시작, 끝). 틀렸을 때 다시 읽을 구간을 알려 줄 때 쓴다. */
  function sentences(text) {
    var out = [], re = /[^.?!]+[.?!]*\s*/g, m;
    while ((m = re.exec(text))) out.push([m.index, m.index + m[0].length]);
    return out;
  }
  function count(n) { return ['', '하나', '둘', '셋', '넷', '다섯'][n] || n + '개'; }
  /* 단서를 받기 전에 표시한 구간을 읽을 시간 (밀리초). 단서 단추를 이어 눌러도 바로 답이 반짝이지 않게 한다. */
  var READ_FIRST = 4000;
  /* 글에서 찾기 (동시10-05, 고칠 곳 15).
   * - 다른 말을 누르면 답을 보여 주지 않고, 남은 말이 든 문장을 '다시 읽을 구간'으로 표시한다.
   * - help()는 아이가 따로 단서를 요청할 때만 부른다. 처음에는 읽을 구간을 표시하고,
   *   그 구간을 읽을 시간(READ_FIRST)이 지난 뒤 다시 요청해야 남은 말이 반짝인다.
   * - 읽어 주기를 들었다는 이유로 답을 표시하지 않는다. 찾을 말은 아이가 직접 눌러야 한다. */
  function findText(text, fw, savedWords, onWord, onAll) {
    var node = el('p', { class: 'narr findtext' });
    var note = el('p', { class: 'find-note', role: 'status', 'aria-live': 'polite' });
    var words = [], total = fw.words.length, got = 0, zoneAt = 0, parts = sentences(text);
    findParts(text, fw.words).forEach(function (part) {
      if (part.k === undefined) { plainWords(node, part.t, part.at); return; }
      var w = el('button', { class: 'w find-word', type: 'button', 'data-at': part.at, text: part.t });
      if (savedWords.includes(part.k)) {
        w.classList.add('found');
        w.setAttribute('aria-pressed', 'true');
        got++;
      }
      w.dataset.word = part.k;
      words.push(w);
      node.appendChild(w);
    });
    if (got) note.textContent = count(got) + ' 찾았어요. ' + count(total - got) + ' 남았어요.';
    function left() { return words.filter(function (w) { return !w.classList.contains('found'); }); }
    function shine() {
      left().forEach(function (w) { w.classList.remove('nudge'); void w.offsetWidth; w.classList.add('nudge'); });
      /* 작은 화면에서 글이 아래로 잘려 있어도 찾을 말이 보이게 한다. */
      var first = left()[0];
      if (first && first.scrollIntoView) first.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    }
    /* 남은 말이 든 문장 전체를 표시한다. 찾을 말과 다른 말은 같은 모양으로 표시되어 답이 드러나지 않는다. */
    function zone() {
      var first = left()[0];
      if (!first) return;
      var at = Number(first.dataset.at), span = parts.filter(function (r) { return at >= r[0] && at < r[1]; })[0] || [0, text.length];
      Array.prototype.forEach.call(node.querySelectorAll('.w'), function (w) {
        var p = Number(w.dataset.at);
        w.classList.toggle('find-zone', p >= span[0] && p < span[1]);
      });
      zoneAt = Date.now();
      if (node.scrollIntoView) node.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    }
    function wrong() {
      zone();
      note.textContent = '표시한 문장을 다시 읽어 보세요.';
    }
    node.addEventListener('click', function (e) {
      var w = e.target.closest('.find-word');
      if (w) {
        if (w.classList.contains('found')) return;
        w.classList.remove('nudge');
        w.classList.add('found');
        w.setAttribute('aria-pressed', 'true');
        got++;
        Array.prototype.forEach.call(node.querySelectorAll('.find-zone'), function (z) { z.classList.remove('find-zone'); });
        zoneAt = 0;
        note.textContent = got === total ? '찾았어요!' : count(got) + ' 찾았어요. ' + count(total - got) + ' 남았어요.';
        onWord(Number(w.dataset.word), got === total);
        if (got === total) setTimeout(onAll, calm() ? 0 : 450);
        else if (document.activeElement === w && left()[0]) left()[0].focus({ preventScroll: true });
        return;
      }
      /* 글 사이의 빈 곳은 세지 않는다. */
      if (e.target.closest('.w')) wrong();
    });
    return { node: node, note: note, help: function () {
      if (!left().length) return;
      if (!zoneAt) {
        zone();
        note.textContent = '표시한 문장을 천천히 읽어 보세요.';
      } else if (Date.now() - zoneAt < READ_FIRST) {
        note.textContent = '표시한 문장을 먼저 끝까지 읽어 보세요.';
      } else {
        note.textContent = '반짝이는 말을 눌러 보세요.';
        shine();
        left()[0].focus({ preventScroll: true });
      }
    } };
  }
  /* 아래 단추처럼 보이지 않는, 읽는 말풍선. 누를 것이 없다. */
  function findAsk(fw) {
    var who = C.chars[app.state.char] ? app.state.char : 'choeon';
    return el('div', { class: 'find-ask', role: 'note' }, pic(who + '-avatar', 'avatar', ''),
      el('p', { class: 'ask-bubble' }, el('b', { text: C.chars[who].name, style: 'color:' + C.chars[who].color }), fw.prompt));
  }
  function clueButton(onClick) {
    return el('button', { type: 'button', class: 'btn plain find-clue', on: { click: onClick } }, icon('lens'), el('span', { text: '단서가 필요해요' }));
  }
  /* 찾은 뒤에는 찾은 말을 표시해 둔다. 다시 누를 것은 없다. */
  function foundText(text, fw) {
    var node = el('p', { class: 'narr' });
    findParts(text, fw.words).forEach(function (part) {
      if (part.k === undefined) node.appendChild(document.createTextNode(part.t));
      else node.appendChild(el('mark', { class: 'found-word', text: part.t }));
    });
    return node;
  }
  /* EX-00 관찰경 (bondage-field.js)도 같은 글에서 찾기를 쓴다. */
  app.findText = findText; app.foundText = foundText; app.findAsk = findAsk; app.findClue = clueButton;

  function runScene(id, renderHub, renderRoute, journey, openClueJournal) {
    var sc = C.scenes[id], steps = sceneSteps(sc);
    var idx = journey ? steps.findIndex(function (st) { return stepName(st) === journey.step; }) : 0;
    var nightOnArrival = id === 'EX-09' && journey && journey.nightOnArrival === true;
    var clueItems = pictureClues(sc);
    var found = clueItems.map(function (item) { return item.region; }).filter(function (region) {
      return journey && Array.isArray(journey.found) && journey.found.includes(region);
    });
    /* 글에서 찾기를 마친 대목 번호. 이전·다음으로 오가거나 이어서 할 때 다시 찾게 하지 않는다. */
    var wordMarks = (journey && Array.isArray(journey.marks) ? journey.marks : []).filter(function (n, k, all) {
      return typeof n === 'number' && all.indexOf(n) === k && !!findFor(sc.beats[n]);
    });
    var partialWords = {};
    sc.beats.forEach(function (b, i) {
      var task = findFor(b), stored = journey && journey.partialWords && journey.partialWords[i];
      if (task && Array.isArray(stored) && !wordMarks.includes(i)) {
        var picked = task.words.map(function (_, k) { return k; }).filter(function (k) { return stored.includes(k); });
        if (picked.length === task.words.length) wordMarks.push(i);
        else if (picked.length) partialWords[i] = picked;
      }
    });
    var field = null, witness = null, pillar = null;
    var lensPosition = Number.isInteger(journey?.pillarLens) && journey.pillarLens >= 0 && journey.pillarLens <= 100 ? journey.pillarLens : null;
    // 새 공방 기록은 이전 여정의 그림·낱말 기록과 분리한다.
    var work = journey?.brickWork;
    if (!work || !Number.isInteger(work.step) || work.step < 0 || work.step > 6 ||
        !Number.isInteger(work.turn) || work.turn < 0 || work.turn >= (work.step === 2 ? ['t1','t2','t3'].indexOf(app.state.tier)+1 : 1)) {
      work = { step: 0, turn: 0 };
    }
    var marks = journey && Number.isInteger(journey.brickMarks) ? journey.brickMarks & 3 : 0;
    var yardSigns = [1,2,3].includes(journey?.yardSigns) ? journey.yardSigns : 0;
    var yardReview = !!(journey && journey.step === 'beat-3' && journey.yardReview);
    /* 손질-04: 어른용 감수용 미리보기로 연 잠긴 장면. 아이의 진행(이어 하기, 말씀 카드, 기록, 완료 표시)에 남기지 않는다. */
    var preview = !!(journey && journey.preview === true);
    function remember(st) {
      if (preview) return;
      var progress = { id: id, tier: app.state.tier, step: stepName(st) };
      if (id === 'EX-00' && work.step) {
        progress.brickWork = {step:work.step, turn:work.turn};
        if (work.step >= 5 && [1,2,3].includes(work.balance)) progress.brickWork.balance = work.balance;
      }
      if (id === 'EX-00' && marks) progress.brickMarks = marks;
      if (id === 'EX-00' && yardSigns) progress.yardSigns = yardSigns;
      if (id === 'EX-00' && st.k === 'beat' && st.i === 3 && yardReview) progress.yardReview = true;
      if (wordMarks.length) progress.marks = wordMarks.slice();
      if (Object.keys(partialWords).length) progress.partialWords = Object.assign({}, partialWords);
      if (found.length) progress.found = found.slice();
      if (pillar && st.k === 'beat') pillar.record(progress);
      if (id === 'EX-09' && st.k === 'arrive' && lensPosition !== null) progress.pillarLens = lensPosition;
      if (st.k === 'arrive' && nightOnArrival) progress.nightOnArrival = true;
      rememberJourney(progress);
    }
    /* 글에서 찾기에서 찾은 말을 적어 둔다 (이어서 할 때 다시 찾게 하지 않는다). */
    function markWord(i, k, complete) {
      if (complete) {
        if (wordMarks.indexOf(i) < 0) wordMarks.push(i);
        delete partialWords[i];
      } else if ((partialWords[i] || []).indexOf(k) < 0) partialWords[i] = (partialWords[i] || []).concat(k);
      remember(steps[idx]);
    }
    function foundWords(i) {
      var task = findFor(sc.beats[i]);
      if (!task) return null;
      return wordMarks.indexOf(i) >= 0 ? task.words.map(function (_, k) { return k; }) : (partialWords[i] || []).slice();
    }
    function solved(nextButton) {
      nextButton.disabled = false;
      remember(steps[idx + 1]);
    }

    var artBox = id === 'EX-00'
      ? el('div', {class:'art'}, el('img', {class:'by-last-photo',src:BO.bondageImages?.cry || 'assets/bondage/cry.webp',alt:'일터에서 함께 앉은 백성'}))
      : el('div', { class: 'art', html: ART[sc.art] || '' });
    var svg = artBox.querySelector('svg');
    var dots = el('div', { class: 'dots' });
    var hots = el('div', { class: 'hot-layer' });
    var stage = el('div', { class: 'stage' }, artBox,
      el('div', { class: 'hud pad' },
        el('button', { class: 'iconbtn', 'aria-label': '시간표로 돌아가기', on: { click: function () { stopReading(); if (witness) witness.close(); renderHub(); } } }, icon('back')),
        el('div', { class: 'where' }, el('span', { class: 'place', text: sc.place }), refChip(sc.ref, true))),
      dots, hots);
    var body = el('div', { class: 'sheet-body pad' });
    var foot = el('div', { class: 'sheet-foot pad' });
    var normalScene = el('div', { class: 'screen scene' }, stage, el('div', { class: 'sheet' }, body, foot));
    if (id === 'EX-01') witness = BO.horebField.create(normalScene, stage, preview);
    if (id === 'EX-09') {
      pillar = BO.pillarField.create(normalScene, stage, function (position) {
        lensPosition = position; remember(steps[idx]);
      }, journey);
      witness = pillar;
    }
    if (id !== 'EX-00') show(normalScene);

    function setState(name) {
      if (!svg || !name) return;
      var pre = sc.art + '-state-';
      Array.prototype.forEach.call(svg.querySelectorAll('[id^="' + pre + '"]'), function (g) {
        g.style.display = g.id === pre + name ? 'inline' : 'none';
      });
    }
    function region(rid) {
      var m = META[sc.art];
      if (!m || !m.regions) return null;
      return m.regions.filter(function (r) { return r.id === rid; })[0] || null;
    }
    function mapRect(r) { /* viewBox 900x1200, slice */
      var W = stage.clientWidth, H = stage.clientHeight;
      var s = Math.max(W / 900, H / 1200), ox = (W - 900 * s) / 2, oy = (H - 1200 * s) / 2;
      return { x: ox + r.x * s, y: oy + r.y * s, w: r.w * s, h: r.h * s, W: W, H: H };
    }
    var view = null, lookSpot = null;
    function setFocus(rid) {
      if (!svg) return;
      var r = rid && region(rid);
      view = null;
      if (!r) { svg.style.transform = 'none'; placeLook(); return; }
      var m = mapRect(r), px = m.x + m.w / 2, py = m.y + m.h / 2, z = 1.32;
      var tx_ = (m.W / 2 - px) * 0.7, ty_ = (m.H * 0.46 - py) * 0.7;
      tx_ = Math.min(px * (z - 1), Math.max(-(m.W - px) * (z - 1), tx_));
      ty_ = Math.min(py * (z - 1), Math.max(-(m.H - py) * (z - 1), ty_));
      svg.style.transformOrigin = px + 'px ' + py + 'px';
      svg.style.transform = 'translate(' + tx_ + 'px,' + ty_ + 'px) scale(' + z + ')';
      view = { ox: px, oy: py, tx: tx_, ty: ty_, z: z };
      placeLook();
    }
    /* 이야기 중에 그림을 눌러 찾는 자리는 당겨진 그림의 그 자리에 둔다. 그림 칸 밖으로 나간 부분은 잘라 낸다. */
    function placeLook() {
      if (!lookSpot) return;
      var m = mapRect(lookSpot.r), v = view || { ox: 0, oy: 0, tx: 0, ty: 0, z: 1 };
      function at(x, o, t) { return o + t + v.z * (x - o); }
      var left = Math.max(0, at(m.x, v.ox, v.tx)), right = Math.min(m.W, at(m.x + m.w, v.ox, v.tx));
      /* 위쪽의 장소 표시와 시간표 단추는 가리지 않는다. */
      var hud = stage.querySelector('.hud .where'), roof = hud ? hud.getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 4 : 0;
      var top = Math.max(roof, at(m.y, v.oy, v.ty)), bottom = Math.min(m.H, at(m.y + m.h, v.oy, v.ty));
      if (right - left < 44) { left = Math.max(0, Math.min(left, m.W - 44)); right = left + 44; }
      if (bottom - top < 44) { top = Math.max(0, Math.min(top, m.H - 44)); bottom = top + 44; }
      var st = lookSpot.target.style;
      st.left = left + 'px'; st.top = top + 'px'; st.width = (right - left) + 'px'; st.height = (bottom - top) + 'px';
    }
    function lookTarget(r, label, onFind, inStory) {
      var target = el('button', { class: 'look-target', 'aria-label': label + ' 살펴보기', on: { click: onFind },
        style: '--dx:' + (r.x + r.w / 2 - 450) + ';--dy:' + (r.y + r.h / 2 - 600) + ';--w:' + r.w + ';--h:' + r.h });
      hots.appendChild(target);
      if (inStory) { lookSpot = { target: target, r: r }; placeLook(); }
      /* 다른 곳을 누르면 찾을 곳에 고리를 띄워 알려 준다. 아무 반응 없는 화면을 남기지 않는다. */
      artBox.onclick = function () { nudge(target); };
      return target;
    }
    function nudge(target) {
      target.classList.remove('nudge');
      void target.offsetWidth;
      target.classList.add('nudge');
    }
    if (svg && window.ResizeObserver) {
      var focusSize = new ResizeObserver(function () {
        if (!stage.isConnected) { focusSize.disconnect(); return; }
        var st = steps[idx];
        if (st && st.k === 'beat') setFocus(sc.beats[st.i].focus);
      });
      focusSize.observe(stage);
    }
    function setDots(n, cur) {
      dots.replaceChildren();
      for (var i = 0; i < n; i++) dots.appendChild(el('i', { class: i === cur ? 'on' : '' }));
    }
    function compact(on) { stage.classList.toggle('compact', !!on); if (on) setFocus(null); }
    function fill(kids, footKids) {
      body.replaceChildren(); foot.replaceChildren();
      add(body, kids); add(foot, footKids);
      body.scrollTop = 0;
      body.classList.remove('arrive');
    }
    function nextBtn(label, disabled) {
      var b = el('button', { class: 'btn onpaper', on: { click: next } }, label || '다음');
      if (disabled) b.disabled = true;
      return b;
    }
    function next() { idx++; if (idx >= steps.length) finish(); else step(); }
    function prev() { if (idx > 0) { idx--; step(); } }

    function step() {
      stopReading();
      artBox.onclick = null;
      hots.replaceChildren();
      lookSpot = null;
      var st = steps[idx];
      remember(st);
      if (witness) witness.render(st, nightOnArrival);
      if (id === 'EX-00' && (st.k === 'arrive' || st.k === 'beat')) {
        if (!field) field = BO.bondageField.create(sc, {
          next: next, prev: prev, leave: function () { field.close(); renderHub(); },
          work: function (value) { if (value) { work = value; remember(steps[idx]); } return work; },
          mark: function (value) { marks = value; remember(steps[idx]); },
          signs: function (value) {
            if ([1,2,3].includes(value)) { yardSigns = value; remember(steps[idx]); }
            return yardSigns;
          },
          review: function (value) { yardReview = value; remember(steps[idx]); },
          words: foundWords, word: markWord
        });
        if (st.k !== 'beat' || st.i !== 3) yardReview = false;
        field.render(st.k === 'arrive' ? -1 : st.i, marks, yardReview);
        return;
      }
      if (field) { field.close(); field = null; }
      if (!normalScene.isConnected) show(normalScene);
      if (st.k === 'arrive') return stepArrive();
      if (st.k === 'beat') return stepBeat(sc.beats[st.i], st.i);
      if (st.k === 'gate') return stepGate(st.g, st.i, sc.gates[app.state.tier].length);
      if (st.k === 'spot') return stepSpot();
      if (st.k === 'back') return stepBack();
      if (st.k === 'cards') return stepCards();
      if (st.k === 'close') return stepClose();
    }

    function pillarSwitch(hint, cloud, fire) {
      var button = el('button', { class: 'btn plain pillar-switch', on: { click: toggle } });
      function paint() {
        setState(nightOnArrival ? 'night' : 'day');
        pillar.render(steps[idx], nightOnArrival);
        hint.textContent = nightOnArrival ? '불 기둥을 누르면 낮의 광야가 보여요.' : '구름 기둥을 누르면 밤의 광야가 보여요.';
        button.textContent = nightOnArrival ? '낮 풍경 보기' : '밤 풍경 보기';
      }
      function toggle() {
        nightOnArrival = !nightOnArrival;
        paint();
        remember(steps[idx]);
      }
      artBox.onclick = function (event) {
        if ((nightOnArrival ? fire : cloud).contains(event.target)) toggle();
      };
      paint();
      return {button:button, openLens:function () {
        pillar.openLens(lensPosition, function () { return nightOnArrival; }, toggle);
      }};
    }

    // 도착 그림에서 바로 찾거나 탐험대 수첩에서 확대해 메모를 붙인다.
    // 맞는 사진을 짚었을 때만 기존 고리와 같은 경로로 발견을 기록한다.
    function clueAlbum(review) {
      const river = id === 'ALT-02';
      if (!clueItems.length || !svg || (review && !river && found.length!==3)) return null;
      const label = review ? (river?'강을 건넌 흔적 되짚기':'왕궁 사진 두 장 견주기') :
        river ? '강가 사진에 메모 붙이기' : '왕궁 사진에 메모 붙이기';
      const progress = el('span',{class:'by-album-progress'});
      const caption = el('span');
      const open = el('button', {type:'button', class:'by-album-open', on:{click:()=>{
        if(review && river)traceRiver(open,true);else viewNotes();
      }}}, icon('lens'), caption, progress);
      const trail = !review && river ? el('button',{type:'button',class:'by-trace by-direct',on:{click:()=>traceRiver(trail,true)}}) : null;
      let paired=!preview && app.state.palacePair===true;
      let marked=!preview && [1,2,3].includes(app.state.palaceMarks)?app.state.palaceMarks:0;
      const savedFaces=marked===3&&app.state.palaceFaces;
      const faces=[0,1].map(i=>Array.isArray(savedFaces)&&savedFaces.length===2&&[1,2].includes(savedFaces[i])?savedFaces[i]:0);
      let matched=!preview && app.state.fordSeen===true;
      let crossed=matched || (!preview && app.state.fordCrossed===true);
      // 사진마다 마지막으로 이은 관찰선만 보관한다. 도착 단서·본문·관문과는 별개다.
      const savedLines=river&&!preview&&app.state.fordLines;
      const lines=[0,1,2].map(i=>Array.isArray(savedLines)&&savedLines.length===3&&[1,2].includes(savedLines[i])?savedLines[i]:0);
      function title(){
        const complete=found.length===3;
        const pair=complete&&!river;
        caption.textContent=review?label:pair?(paired?'견준 두 사진 다시 보기':'같은 절의 두 장 찾기'):
          river?(complete?'사진 속 자리 잇기':'사진에 메모 붙이기'):'왕궁 사진에 메모 붙이기';
        progress.textContent=review?'':pair?(paired?'비교함':'선택'):found.length+'/3';
        if(trail)trail.textContent=matched?'건넌 자리 다시 보기':crossed?'건넌 자리 찾기':'발자국 따라가기';
      }
      title();
      const young=app.state.tier==='t1';
      const companion=app.state.char==='hyu'?'choeon':'hyu';
      function react(where,face,words){
        where.replaceChildren(BO.wildFeel.portrait(companion,face),el('span',{},words));
      }
      const names = river ? ['마른 땅','언약궤','앞에 선 사람'] : ['인장 반지','금 사슬','왕'];
      const pictures = river ? [[366,655,164],[628,575,285],[124,840,252]] :
        [[441,729,112],[551,655,106],[365,592,148]];
      const sequence = river ? [1,2,0] : [2,0,1];
      function excerpt(view) {
        const copy = svg.cloneNode(true);
        copy.setAttribute('viewBox',view.join(' '));
        copy.removeAttribute('style');
        // 웹판은 요단 배경이 별도 JPEG다. data URL 안의 SVG는 외부 그림을 읽지 못한다.
        if (copy.querySelector('image')) {
          copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
          copy.setAttribute('aria-hidden','true');
          copy.setAttribute('class','by-raster');
          return copy;
        }
        return el('img',{draggable:'false',alt:'',src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy))});
      }
      function crop(k) {
        const [x,y,w] = pictures[k];
        return excerpt([x-w/2,y-w/2,w,w]);
      }
      const courtiers=[[151,621,'왼쪽 사람들'],[362,590,'바로'],[548,588,'요셉'],[748,621,'오른쪽 사람들']];
      function portrait(i){
        const [x,y]=courtiers[i];
        return excerpt([x-68,y-68,136,136]);
      }
      // 원화의 0,260부터 900×720을 펼친다. 선은 탐험대가 그림을 살핀 순서다.
      const points=[
        [355,680,'마른 땅','발을 디딜 돌멩이와 흙을 찾아요.','서 있는 이와 걷는 이가 똑같이 딛고 있는 곳은?'],
        [634,558,'언약궤','두 긴 막대 사이에 멘 것을 찾아요.','네 사람이 함께 메고 있는 것은?'],
        [124,840,'앞에 선 사람','왼쪽 맨 앞에 홀로 선 사람을 찾아요.','줄 가까이에서 혼자 다른 방향을 바라보는 이는?'],
        [182,654,'백성의 줄','여럿이 건너가는 줄 가운데를 짚어요.','여러 빛깔의 옷이 한 줄로 모인 곳은?'],
        [260,427,'먼 쪽의 백성','줄을 따라 가장 멀리 보이는 사람들을 찾아요.','같은 줄에서 가장 작게 그려진 사람들은 어디 있을까요?'],
        [519,675,'제사장','막대를 어깨에 메고 멈춰 선 사람을 찾아요.','백성이 건너는 동안 강 가운데에 멈춰 선 이는?']
      ];
      const paths=[[[0,3,4],[0,5,1]],[[1,5,0],[1,3,2]],[[2,3,4],[2,5,0]]];
      function sketch(path) {
        const drawing=document.createElementNS('http://www.w3.org/2000/svg','svg');
        drawing.setAttribute('viewBox','0 260 900 720');
        drawing.setAttribute('aria-hidden','true');
        const line=document.createElementNS(drawing.namespaceURI,'polyline');
        line.setAttribute('points',path.map(i=>points[i].slice(0,2).join(',')).join(' '));
        drawing.append(line);
        return drawing;
      }
      function followPicture(start,button,refresh) {
        const variant=lines[start]===1?1:0, path=paths[start][variant];
        let passed=0;
        const hint=el('p',{class:'by-clue-line',role:'status'});
        const detail=el('div',{class:'by-close-detail'});
        const frame=el('div',{class:'by-ford by-join'},excerpt([0,260,900,720]));
        const back=app.tapAfterDrag(el('button',{type:'button',class:'by-secondary',on:{click:()=>dialog.close()}},'메모로 돌아가기'));
        const dialog=el('dialog',{class:'by-album by-crossing','aria-label':names[start]+' 사진에서 자리 잇기'},
          el('header',{},el('strong',{},'그림 관찰 · '+names[start]),back),frame,detail,hint);
        const pins=points.map(([x,y,name],i)=>{
          const pin=el('button',{class:'by-ford-pin',type:'button','aria-label':name,
            style:'left:'+x/9+'%;top:'+(y-260)/7.2+'%',on:{click:()=>pick(i)}});
          return app.tapAfterDrag(pin);
        });
        const ink=el('div',{class:'by-ink'});
        const thread=sketch([]);
        thread.setAttribute('class','by-tracing');
        frame.append(ink,thread,...pins);
        function draw(){
          const chosen=path.slice(0,passed+1), [x,y]=points[path[passed]];
          ink.replaceChildren(sketch(chosen));
          pins.forEach((pin,i)=>{
            pin.classList.toggle('by-next',young&&i===path[passed+1]);
            pin.classList.toggle('by-current',i===path[passed]);
            pin.setAttribute('aria-pressed',String(chosen.includes(i)));
          });
          detail.replaceChildren(excerpt([x-78,y-78,156,156]),el('span',{},chosen.map(i=>points[i][2]).join(' → ')));
        }
        function guide(){
          const next=points[path[passed+1]];
          return young?next[2]+' 쪽으로 이어요. 노란 고리를 눌러도 돼요.':
            (passed?'':lines[start]?'이번엔 다른 곳으로 이어요. ':'고리를 잇거나 눌러요. ')+next[app.state.tier==='t3'?4:3];
        }
        function pick(i){
          if(passed===2||path[passed]===i)return;
          if(i!==path[passed+1]){
            react(hint,'surprised',points[i][2]+' 자리예요. '+points[path[passed+1]][3]);
            return;
          }
          passed++;
          draw();
          if(passed<2){react(hint,'smile',guide());return;}
          lines[start]=variant+1;
          if(!preview){app.state.fordLines=lines.slice();save();}
          refresh();
          const clue=clueItems[i===4?0:i];
          react(hint,'smile','사진에 표시했어요. '+clue.ref+' · '+clue.text);
        }
        // 고리를 하나씩 눌러도, 같은 손가락으로 다음 두 곳을 이어도 된다.
        frame.addEventListener('pointerdown',e=>{
          if(!e.isPrimary||e.button!==0||passed===2)return;
          const pin=e.target.closest('button');
          if(pin&&pin!==pins[path[passed]])return;
          frame.setPointerCapture(e.pointerId);
        });
        function nearby(e){
          return pins.findIndex(pin=>{
            const r=pin.getBoundingClientRect();
            return Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)<=r.width/2;
          });
        }
        frame.addEventListener('pointermove',e=>{
          if(!frame.hasPointerCapture(e.pointerId)||passed===2)return;
          const target=path[passed+1],r=frame.getBoundingClientRect();
          if(nearby(e)===target)pick(target);
          const at=points[path[passed]], x=(e.clientX-r.left)*900/r.width,y=260+(e.clientY-r.top)*720/r.height;
          thread.firstChild.setAttribute('points',passed===2?'':at[0]+','+at[1]+' '+x+','+y);
        });
        frame.addEventListener('pointerup',e=>{
          if(!frame.hasPointerCapture(e.pointerId)||passed===2)return;
          const i=nearby(e);
          if(i>=0)pick(i);
        });
        frame.addEventListener('lostpointercapture',()=>thread.firstChild.setAttribute('points',''));
        draw();
        react(hint,'neutral',guide());
        document.body.append(dialog);dialog.showModal();pins[start].focus({preventScroll:true});
        dialog.addEventListener('close',()=>{dialog.remove();if(button.isConnected)button.focus({preventScroll:true});},{once:true});
      }
      // 강가 사진 안에서 지나가는 줄과 멈춘 제사장들을 구분한다.
      // 그림의 실제 사람 위치를 따라가며, 이야기 진행이나 문답 통과에는 관여하지 않는다.
      function traceRiver(parent,direct=false) {
        const frame = el('div',{class:'by-ford'},excerpt([0,260,900,720]));
        const steps = [[221,906],[247,827],[272,783],[295,738],[277,680],[244,622],
          [220,580],[227,538],[248,474],[261,422],[275,370]];
        const tracks = steps.map(([x,y],i) => el('i',{'aria-hidden':'true',
          style:'left:'+(x/9)+'%;top:'+((y-260)/7.2)+'%;--side:'+(i%2?1:-1)}));
        const level = el('input',{type:'range',min:0,max:10,value:0,step:1,'aria-label':'백성의 발자국 따라가기'});
        const hint = el('p',{role:'status',class:'by-clue-line'});
        const slot = (label,where) => el('button',{type:'button',class:'by-figure '+where},label);
        const people=slot('백성','people'), priests=slot('제사장들','priests');
        const choices = [people, priests];
        choices.forEach(b=>app.tapAfterDrag(b));
        frame.append(...tracks,...choices);
        const back = app.tapAfterDrag(el('button',{type:'button',class:'by-secondary',on:{click:()=>dialog.close()}},direct?'닫기':'메모로 돌아가기'));
        const dialog = el('dialog',{class:'by-album by-crossing','aria-label':'요단을 건너는 백성'},
          el('header',{},el('strong',{},'탐험대 그림 · 수 3:17'),back),
          frame,level,hint);
        const compare=app.tapAfterDrag(el('button',{type:'button',class:'by-album-open'},'글과 사진 견주기'));
        dialog.append(compare);
        let seen = crossed;
        if(crossed)level.value='10';
        const shore=slot(young?'먼 성읍':'①','town'), ground=slot(young?'강바닥':'②','ground');
        shore.setAttribute('aria-label','먼 성읍');ground.setAttribute('aria-label','강바닥');
        let reading=false;
        frame.append(shore,ground);
        const passage=el('p',{class:'by-shore',tabindex:'-1'},sc.beats[2].ref+' · '+tx(sc.beats[2].text));
        frame.before(passage);
        compare.onclick=()=>{reading=!reading;draw();(reading?passage:level).focus({preventScroll:true});};
        shore.onclick=()=>react(hint,'surprised','성읍은 멀리 보여요. 백성이 걸어가는 곳을 살펴봐요.');
        ground.onclick=()=>{
          if(!matched&&!preview){app.state.fordSeen=true;save();}
          matched=true;
          title();
          ground.setAttribute('aria-pressed','true');
          react(hint,'smile','견주었어요. '+clueItems[0].ref+' · '+clueItems[0].text);
        };
        function draw() {
          const n = Number(level.value);
          const middle = !seen && n>=5;
          if (middle) level.value = '5';
          const pos = Number(level.value);
          tracks.forEach((dot,i)=>{dot.hidden = i>pos; dot.classList.toggle('leading',i===pos);});
          choices.forEach(b=>{b.hidden=!middle;});
          frame.classList.toggle('by-located',seen);
          compare.hidden=pos!==10;
          compare.textContent=reading?'발자국으로 돌아가기':(matched?'글과 사진 다시 견주기':'글과 사진 견주기');
          if(pos===10&&!crossed){
            crossed=true;
            if(!preview){app.state.fordCrossed=true;save();}
            title();
          }
          level.hidden=reading;passage.hidden=shore.hidden=ground.hidden=!reading;
          if(reading){
            if(matched)ground.setAttribute('aria-pressed','true');
            react(hint,matched?'smile':'neutral',matched?'견주었어요. '+clueItems[0].ref+' · '+clueItems[0].text:
              '그 뒤 백성이 발을 디딘 곳은 어디인가요? 사진에서 짚어 보세요. 수 3:17');
            return;
          }
          const where = pos<5?'강가':pos<10?'강 가운데':'건너편';
          level.setAttribute('aria-valuetext',where+' · '+pos+'/10');
          hint.textContent = middle?'백성이 건너는 동안 강 가운데에 멈춰 선 사람들을 짚어 보세요.' :
            pos===10?(matched?'발자국과 강바닥을 확인했어요. 막대를 당겨 다시 걸어 봐요.':'건너편에 닿았어요. 이제 글과 사진에서 발 디딘 곳을 찾아봐요.') :
            seen?'주황 고리는 멈춰 선 자리예요. 발자국을 위쪽 둑까지 이어요.' :
            '백성의 줄을 따라 위쪽으로 손을 밀거나 아래 막대를 움직여요.';
        }
        people.onclick = ()=>{ react(hint,'surprised','백성은 건너고 있어요. 언약궤를 멘 사람들을 찾아보세요.'); };
        priests.onclick = ()=>{seen=true; draw(); level.focus({preventScroll:true});};
        function move(e) {
          const box = frame.getBoundingClientRect();
          const y = 260 + (e.clientY-box.top)*720/box.height;
          let closest=0;
          steps.forEach((pt,i)=>{if(Math.abs(pt[1]-y)<Math.abs(steps[closest][1]-y)) closest=i;});
          level.value = String(closest); draw();
        }
        frame.addEventListener('pointerdown',e=>{
          if (reading || e.button!==0 || !e.isPrimary || e.target.closest('button')) return;
          frame.setPointerCapture(e.pointerId); move(e);
        });
        frame.addEventListener('pointermove',e=>{if (frame.hasPointerCapture(e.pointerId)) move(e);});
        level.addEventListener('input',draw);
        if(parent===trail&&crossed)reading=true;
        draw(); document.body.append(dialog); dialog.showModal(); (reading?passage:level).focus({preventScroll:true});
        dialog.addEventListener('close',()=>{dialog.remove();if(parent.isConnected)parent.focus();},{once:true});
      }
      // 사진에서 절을 견준 다음에는 원래 그림 안의 두 자리에 관찰 표시를 놓을 수 있다.
      // 두 개의 표시만 저장한다. 새 단서나 관문 정답을 만들어 내지 않는다.
      function markPalace(parent,refresh) {
        const back=app.tapAfterDrag(el('button',{type:'button',class:'by-secondary',on:{click:()=>dialog.close()}},'사진으로'));
        const close=excerpt([240,457,428,375]);
        const board=el('div',{class:'by-palace-board'},close);
        const buttons=el('div',{class:'by-notes'});
        const clue=el('p',{role:'status',class:'by-clue-line'});
        const dialog=el('dialog',{class:'by-album by-marks','aria-label':'두 물건의 자리'},
          el('header',{},el('strong',{},'그림 관찰 · 창 41:42'),back),board,buttons,clue);
        let marks=marked;
        // 두 물건을 표시한 뒤 그림을 넓혀 얼굴을 살핀다. 처음엔 서로 다른 물음,
        // 같은 물건을 다시 고르면 주고받은 사람의 역할을 바꾸어 살펴본다.
        function inspect(item) {
          dialog.querySelector('strong').textContent='그림 관찰 · 창 41:41–42';
          const giver=faces[item]?faces[item]===2:item===0;
          const target=giver?1:2;
          const question=young?(giver?'파란 줄무늬 머리쓰개를 쓴 바로를 찾아요.':'흰옷을 입고 사슬을 받은 요셉을 찾아요.'):
            giver?(item?'금 사슬을 걸어 준 사람은 누구인가요?':'자기 손에서 반지를 빼어 준 사람은 누구인가요?'):
              (item?'목에 금 사슬을 받은 사람은 누구인가요?':'반지를 받아 애굽을 다스리게 된 사람은 누구인가요?');
          const previewFace=el('span',{class:'by-portrait','aria-hidden':'true'},crop(item));
          const putBack=el('button',{class:'by-secondary',type:'button',on:{click:()=>draw()}},'두 물건으로');
          const pick=courtiers.map(([x,y,who],i)=>{
            const node=el('button',{type:'button',class:'by-palace-mark by-actor','aria-label':who,
              style:'left:'+((x-58)/7.84)+'%;top:'+((y-408)/6.87)+'%'},young?el('span',{},who.split(' ')[0]):null);
            node.onclick=()=>{
              previewFace.replaceChildren(portrait(i));
              pick.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
              if(i!==target){
                react(clue,'surprised',who+' 쪽이에요. '+(giver?'파란 줄무늬 머리쓰개를 찾아요.':'금 사슬 위로 시선을 옮겨요.'));
                return;
              }
              faces[item]=target;
              if(!preview){app.state.palaceFaces=faces.slice();save();}
              refresh();
              const note=clueItems[giver?2:item];
              react(clue,'smile',who+'의 얼굴을 사진에 붙였어요. '+note.ref+' · '+note.text);
              pick.forEach((b,j)=>{if(i!==j)b.hidden=true;});
              node.disabled=true;
              putBack.focus({preventScroll:true});
            };
            return node;
          });
          board.replaceChildren(excerpt([58,408,784,687]),...pick,previewFace);
          buttons.replaceChildren(putBack);
          react(clue,'neutral',names[item]+' · '+question);
          board.setAttribute('tabindex','-1');
          board.focus({preventScroll:true});
        }
        function draw(recent) {
          dialog.querySelector('strong').textContent='그림 관찰 · 창 41:42';
          board.removeAttribute('tabindex');
          const places=['손','목','왕의 머리'];
          const targets=pictures.map(([x,y],i)=>{
            const done=!!(marks & (1<<i));
            return el('button',{type:'button',class:'by-palace-mark',disabled:done,
              style:'left:'+((x-240)/4.28)+'%;top:'+((y-457)/3.75)+'%',
              'aria-label':places[i]+(done?'에 표시함':'에 표시하기')},
              done||young?el('span',{},done?'✓ '+names[i]:places[i]):null);
          });
          board.replaceChildren(close,...targets);
          if(marks===3)targets[2].remove();
          const todo=[0,1].filter(i=>!(marks & (1<<i)));
          const slips=todo.map(i=>el('button',{type:'button',class:'by-slip'},names[i]));
          const prompt='물건 이름을 끌어 자리를 표시해요. 이름과 자리를 차례로 눌러도 돼요.';
          if(!todo.length) {
            targets.slice(0,2).forEach((b,i)=>{
              b.disabled=false;
              app.tapAfterDrag(b);
              b.classList.add('by-linked');
              b.setAttribute('aria-label',names[i]+' 그림에서 얼굴 찾기');
              b.onclick=()=>inspect(i);
            });
            const again=app.tapAfterDrag(el('button',{type:'button',class:'by-secondary',on:{click:()=>{marks=0;draw();}}},'다시 표시하기'));
            buttons.replaceChildren(again);
            react(clue,'smile',faces.some(Boolean)?'같은 물건을 다시 짚어 주고받은 다른 사람을 찾아봐요.':
              '두 곳을 표시했어요. 반지나 사슬을 눌러 주고받은 사람을 찾아요.');
            targets[0].focus({preventScroll:true}); return;
          }
          buttons.replaceChildren(...slips);
          react(clue,recent===undefined?'neutral':'smile',recent===undefined?prompt:clueItems[recent].text+' 남은 물건도 찾아요.');
          BO.bondageField.transfer(slips,targets,source=>{
            react(clue,'neutral',source.textContent+' · 어디에 있나요?');
          },(node,source)=>{
            if(!node){react(clue,'neutral',prompt);return;}
            const i=todo[slips.indexOf(source)];
            const j=targets.indexOf(node);
            if(j!==i){
              react(clue,'surprised',j===2?'여기는 바로의 머리예요. 요셉을 찾아봐요.':
                places[j]+' 쪽에는 '+names[j]+'가 보여요. 다른 자리를 살펴봐요.');
              return;
            }
            marks|=1<<i;
            marked|=marks;
            if(!preview){app.state.palaceMarks=marked;save();}
            refresh();
            draw(i);
          });
          slips[0].focus({preventScroll:true});
        }
        document.body.append(dialog);dialog.showModal();draw();
        dialog.addEventListener('close',()=>{dialog.remove();if(parent.isConnected)parent.focus({preventScroll:true});},{once:true});
      }
      function viewNotes() {
        const close = app.tapAfterDrag(el('button',{type:'button',class:'by-secondary',on:{click:()=>dialog.close()}},'수첩 닫기'));
        const info = el('p',{role:'status',class:'by-clue-line'});
        const deck = el('div',{class:'by-deck'});
        const dialog = el('dialog',{class:'by-album','aria-label':label},
          el('header',{},el('strong',{},'탐험대 이야기 · '+sc.ref),close), el('h2',{},label),deck,info);
        if (river) {
          const trace = app.tapAfterDrag(el('button',{type:'button',class:'by-album-open by-trace',on:{click:()=>traceRiver(trace)}},
            icon('lens'),'백성의 발자국 따라가기'));
          dialog.querySelector('h2').after(trace);
        }
        const cards = sequence.map(k=>crop(k));
        function paint(last) {
          const k = clueItems.findIndex(item=>!found.includes(item.region));
          const slots = sequence.map((i,j)=>{
            const done = found.includes(clueItems[i].region);
            const slot = el('button',{type:'button',class:'by-slide',disabled:done,
              'aria-label':done?names[i]:'사진 '+(j+1)+' · '+region(clueItems[i].region).label},
              cards[j],el('span',{},done?names[i]:'사진 '+(j+1)));
            return slot;
          });
          deck.replaceChildren(el('div',{class:'by-slides'},slots));
          if (k < 0 && !river) {
            dialog.querySelector('h2').textContent='같은 절의 두 장 찾기';
            const prompt=young?'요셉이 손과 목에 받은 물건 두 가지를 짚어요.':'창 41:42에 함께 나오는 단서를 두 장 골라요.';
            const locate=el('button',{type:'button',class:'by-album-open by-mark-open',hidden:true,
              on:{click:()=>markPalace(locate,refresh)}});
            function refresh(){
              locate.textContent=marked===3?'두 물건의 자리 다시 보기':marked?'남은 한 곳 표시하기':'그림에 두 물건 표시하기';
              faces.forEach((face,i)=>{
                if(!face)return;
                const card=slots[sequence.indexOf(i)];
                card.querySelector('.by-thread')?.remove();
                card.append(el('span',{class:'by-thread'},portrait(face)));
                card.title='함께 본 얼굴 · '+courtiers[face][2];
              });
            }
            refresh();
            deck.after(locate);
            let selected=[];
            function select(i){
              if(selected.length===2)selected=[];
              selected=selected.includes(i)?[]:[...selected,i];
              slots.forEach((b,j)=>b.setAttribute('aria-pressed',String(selected.includes(sequence[j]))));
              const lines=selected.map(j=>clueItems[j].ref+' · '+clueItems[j].text);
              const same=selected.length===2 && !selected.includes(2);
              if(same&&!paired){
                paired=true;
                if(!preview){app.state.palacePair=true;save();}
                title();
              }
              locate.hidden=!same;
              const note=selected.length===2 ? (same?'같은 절에서 두 물건을 찾았어요.':'두 기록의 절 번호가 달라요. 다시 두 장을 골라요.') :prompt;
              react(info,same?'smile':selected.length===2?'surprised':'neutral',lines.concat(note).join(' '));
            }
            slots.forEach((b,j)=>{
              b.disabled=false;b.setAttribute('aria-pressed','false');
              // 마지막 메모를 끈 뒤 새로 만든 사진 단추도 바로 이어지는 탭을 받는다.
              app.tapAfterDrag(b);
              b.onclick=()=>select(sequence[j]);
            });
            react(info,'neutral',prompt);
            if(paired){select(0);select(1);}
            if(last!==undefined)slots[0].focus();
            return;
          }
          if (k < 0) {
            dialog.querySelector('h2').textContent='사진 속 자리 잇기';
            // 완료 표시를 바꿔도 같은 단추를 쓴다. 탭은 처음 한 번만 연결한다.
            slots.forEach(b=>app.tapAfterDrag(b));
            function refresh(){
              slots.forEach((b,j)=>{
                const i=sequence[j], previous=lines[i]&&paths[i][lines[i]-1];
                b.disabled=false;
                b.querySelector('.by-thread')?.remove();
                if(previous){
                  const [x,y]=points[previous[2]];
                  b.append(el('span',{class:'by-thread'},excerpt([x-83,y-83,166,166])));
                  b.setAttribute('aria-label',previous.map(n=>points[n][2]).join(' → '));
                }
                b.onclick=()=>followPicture(i,b,refresh);
              });
              react(info,lines.some(Boolean)?'smile':'neutral',lines.some(Boolean)?
                '마지막 자리를 사진 구석에 붙였어요. 다시 열면 다른 자리를 이어요.':'메모 세 장을 모았어요. 사진을 눌러 그림 속 자리를 이어요.');
            }
            refresh();
            if(last!==undefined)slots[sequence.indexOf(last)].focus();
            return;
          }
          const todo=young?[k]:names.map((_,i)=>i).filter(i=>!found.includes(clueItems[i].region));
          const slips=todo.map(i=>el('button',{class:'by-take by-slip',type:'button'},names[i]));
          const prompt = young?'메모를 잡고 같은 그림을 눌러요.':'메모를 골라 사진 위로 끌거나 차례로 눌러요.';
          deck.append(el('div',{class:'by-notes'},slips));
          react(info,last===undefined?'neutral':'smile',last===undefined?prompt:names[last]+' · '+clueItems[last].ref+' 기록을 남겼어요.');
          BO.bondageField.transfer(slips,slots,source=>{react(info,'neutral',source.textContent+' · 어느 사진에 어울릴까요?');},(node,source)=>{
            if (!node) {react(info,'neutral',prompt);return;}
            const index=todo[slips.indexOf(source)];
            const picked=sequence[slots.indexOf(node)];
            if (picked!==index) {
              react(info,'surprised',river?'사람과 그가 서 있는 곳을 따로 살펴봐요.':'손과 목, 머리에 있는 것을 따로 살펴봐요.');
              return;
            }
            hots.querySelectorAll('.hot')[index].click();
            paint(index);
          });
          if (last !== undefined) slips[0].focus();
        }
        paint(); document.body.append(dialog); dialog.showModal();
        dialog.addEventListener('close',()=>{dialog.remove();if(open.isConnected)open.focus({preventScroll:true});},{once:true});
      }
      if(review)return open;
      const menu=el('div',{class:'by-menu',role:'group','aria-label':'선택 관찰'},open,trail);
      menu.refresh=title;
      return menu;
    }

    function stepArrive() {
      compact(false); setDots(0, 0); setFocus(null);
      if (sc.beats[0].state) setState(sc.beats[0].state);
      var landmark = svg && arrivalPrompts[id] && region(sc.beats[0].focus);
      var hint = null, lensButton = null, controls = [], startLabel = '둘러보기';
      if (landmark) {
        hint = el('p', { class: 'look-prompt', text: arrivalPrompts[id] });
        var drawing = svg.querySelector('#' + sc.art + '-' + landmark.id);
        var bounds = drawing ? drawing.getBBox() : { x: landmark.x, y: landmark.y, width: landmark.w, height: landmark.h };
        lookTarget({ x: bounds.x, y: bounds.y, w: bounds.width, h: bounds.height }, landmark.label, next);
      } else if (svg && clueItems.length) {
        hint = questionBlock({ type: 'hotspots', items: clueItems, prompt: '그림의 표시를 눌러 단서를 찾아보세요.' }, null, ()=>lensButton.refresh());
        lensButton = clueAlbum();
        artBox.onclick = function (e) {
          const point = new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
          const k = clueItems.findIndex(item=>{
            const r = region(item.region);
            return point.x>=r.x && point.x<=r.x+r.w && point.y>=r.y && point.y<=r.y+r.h;
          });
          if(k>=0)hots.querySelectorAll('.hot')[k].click();
          else {
            const next = hots.querySelector('.hot:enabled');
            if(next)nudge(next);
            else nudge(lensButton);
          }
        };
        startLabel = '이야기 읽기';
      } else if (id === 'EX-09' && svg) {
        var cloud = svg.querySelector('#ex09-cloud'), fire = svg.querySelector('#ex09-fire');
        if (cloud && fire) {
          hint = el('p', { class: 'look-prompt', 'aria-live': 'polite' });
          var compare = pillarSwitch(hint, cloud, fire);
          controls.push(compare.button);
          lensButton = el('button', {type:'button', class:'pillar-action pillar-open', on:{click:compare.openLens}}, icon('lens'), '휴의 관찰경 열기');
          if (lensPosition !== null) requestAnimationFrame(function () {
            if (lensButton.isConnected) compare.openLens();
          });
          startLabel = '광야 길 따라가기';
        }
      }
      controls.push(nextBtn(startLabel));
      fill([
        el('div', { class: 'kicker', text: sc.alt ? '타임머신이 멈춘 곳 · 선택 관찰' : '도착했어요' }),
        el('h2', { text: sc.place }),
        sc.alt && hint ? null : el('p', { text: sc.alt ? '어? 가려던 곳과 조금 달라 보여요. 먼저 둘러봐요.' : sc.title }),
        sc.alt ? lensButton : null, hint, sc.alt ? null : lensButton,
        refChip(sc.ref)
      ], controls);
      body.classList.add('arrive');
    }

    function stepBeat(b, i, justFound) {
      compact(false); setDots(sc.beats.length, i);
      setState(b.state);
      setFocus(b.focus);
      var text = tx(b.text), who = b.say && C.chars[b.say.who];
      var fw = findFor(b), finding = !!fw && wordMarks.indexOf(i) < 0;
      var status = app.state.tier === 't1' && canSpeak ? el('p', { class: 'read-status', hidden: '', role: 'status' }) : null;
      var ahead = sc.beats[i + 1], spot = !finding && ahead && ahead.look && svg ? region(ahead.focus) : null, forward;
      var back = i > 0 ? el('button', { class: 'btn plain', on: { click: prev } }, '이전') : null;
      var verse = b.ref.slice(2).split('-')[0];
      var book = witness ? el('button', { type:'button', class:'ref horeb-verse',
        on:{ click:function () { witness.openBook(verse); } } }, icon('bookline'), '두루마리 · ' + b.ref) : refChip(b.ref);
      var meta = el('div', { class: 'narr-meta' }, book,
        status ? readButton(finding ? text + ' ' + fw.prompt : spot ? text + ' ' + tx(ahead.look) : text, status, witness && witness.setReading) : null);
      if (finding) {
        /* 아래 단추 자리에 찾을 말을 적는다. 누르면 글의 그 말이 반짝이고 초점이 그리로 간다. */
        var finder = findText(text, fw, partialWords[i] || [], function (k, complete) { markWord(i, k, complete); }, function () {
          if (!normalScene.isConnected || steps[idx].k !== 'beat' || steps[idx].i !== i || !finder.node.isConnected) return;
          stepBeat(b, i, true);
        });
        fill([meta, status, finder.node, findAsk(fw), finder.note], [back, clueButton(finder.help)]);
        return;
      }
      if (spot) {
        var target = lookTarget(spot, spot.label, next, true);
        /* 늘 누르던 아래 단추 자리에 찾을 것을 적는다. 누르면 그림의 찾을 곳에 고리가 뜨고 초점이 그리로 간다. */
        forward = el('button', { class: 'btn look-help', on: { click: function () { nudge(target); target.focus({ preventScroll: true }); } } },
          icon('lens'), el('span', { text: tx(ahead.look) }));
      } else forward = nextBtn(i === sc.beats.length - 1 ? (sc.alt ? '단서를 찾아보자' : '다음으로 가는 관문') : '다음');
      var sayBox = b.say ? el('div', { class: 'say' + (justFound ? ' fadein' : '') }, pic(b.say.who + '-avatar', 'avatar', ''),
        el('div', { class: 'bubble' }, el('b', { text: who.name, style: 'color:' + who.color }), b.say.text)) : null;
      if (witness && sayBox) {
        var portrait = el('div', {class:'horeb-companion'}, sayBox.firstElementChild, el('small', {text:'탐험대 이야기'}));
        sayBox.prepend(portrait);
      }
      var openBox = b.open ? el(witness ? 'button' : 'div', { class: 'openbible' + (justFound ? ' fadein' : ''),
        on: witness ? { click: function () { witness.openBook(b.open.slice(2)); } } : {} }, icon('book'),
        el('span', {}, witness ? '말씀 두루마리 열기 · ' : '하나님이 하신 말씀은 성경책에서 직접 읽어요. ', el('b', { text: bookName(b.open) }))) : null;
      fill([
        meta,
        status,
        fw ? foundText(text, fw) : el('p', { class: 'narr', text: text }),
        sayBox,
        openBox
      ], [back, forward]);
      if (pillar) pillar.explore(forward);
      if (justFound) {
        /* 찾은 다음 할 일(아래 단추)로 초점을 옮기고, 새로 나온 동료의 말과 성경책 안내가 아래 단추에 가리지 않게 끝까지 보여 준다. */
        forward.focus({ preventScroll: true });
        var seen = openBox || sayBox;
        if (seen && seen.scrollIntoView) seen.scrollIntoView({ block: 'end', behavior: calm() ? 'auto' : 'smooth' });
      }
    }

    function questionBlock(q, onOk, updated) {
      return questions.blockFor(q, onOk, {
        // 도착 사진만으로 기억하기 어려운 대목도 직접 다시 찾아볼 수 있게 이야기 전체를 연결한다.
        reviewBeats: sc.alt && q.type === 'multi' ? sc.beats : null,
        inputSuffix: id + '-' + idx, hots: hots, region: region, found: found, arrival: steps[idx].k === 'arrive',
        onFind: function (regions) {
          found = regions.slice();
          if(!preview)recordJournalClues(id, found);
          if(updated)updated();
          remember(steps[idx]);
        }
      });
    }

    function stepGate(q, i, n) {
      compact(true); setDots(0, 0);
      var nb = nextBtn(i === n - 1 ? '관문 통과' : '다음 관문', true);
      fill([el('div', { class: 'q-kicker', text: '다음으로 가는 관문 ' + (i + 1) + ' / ' + n }), questionBlock(q, function () { solved(nb); })], nb);
    }
    function stepSpot() {
      var q = sc.spot[app.state.tier];
      // 8~10세 요셉 길: 도착 때 찾은 단서는 둘러본 기억으로 펼쳐 볼 수 있고, 여기서는 두 왕을 견주는 물음을 새로 푼다 (고칠 곳 6).
      if (q.pair) q = q.pair;
      var isHot = q.type === 'hotspots';
      compact(!isHot); setDots(0, 0); setFocus(null);
      var nb = nextBtn('성경에서 확인하기', true);
      var notes = isHot ? null : questions.clueNotes(clueItems.filter(function (item) { return found.includes(item.region); }),
        q.type === 'pair' && found.length ? '도착 때 둘러본 것 ' + found.length + '개' : undefined);
      fill([el('div', { class: 'q-kicker', text: '어긋난 단서 찾기' }), notes, clueAlbum(true), questionBlock(q, function () {
        if (q.record) recordJournalClues(id, [q.record.region]);
        solved(nb);
      })], nb);
    }
    function stepBack() {
      compact(true); setDots(0, 0);
      var nb = nextBtn('다음', true);
      fill([el('div', { class: 'q-kicker', text: '타임머신 다시 맞추기' }),
        questions.backBlock({ ref: sc.back.ref, prompt: sc.back.prompt, confirm: sc.back.confirm }, function () { solved(nb); })], nb);
    }
    function stepCards() {
      compact(true); setDots(0, 0);
      var kept = sc.alt ? journalClues(id).length : 0;
      fill([
        el('div', { class: 'q-kicker', text: sc.alt ? '돌아가는 길에 찾은 말씀' : '말씀 카드' }),
        el('p', { class: 'q-prompt', text: kept ? '찾은 단서 ' + kept + '개와 말씀 카드를 탐험 일지에서 다시 볼 수 있어요.' :
          sc.alt ? '길을 잘못 들었지만, 성경의 다른 장면을 직접 보고 왔어요.' : '탐험 일지에 말씀 카드가 들어왔어요.' }),
        sc.alt ? clueAlbum(true) : null,
        el('div', { class: 'vcards' }, sc.cards.map(function (c) { return cardNode(c, sc, true); }))
      ], [kept ? el('button', { class: 'btn plain journal-link', on: { click: function () { openClueJournal(id); } } }, '단서 일지 보기') : null,
        nextBtn(sc.alt ? '모세가 있는 곳으로' : '다음')]);
      if (!preview) sc.cards.forEach(function (c) {
        if (!app.state.cards.some(function (x) { return x.ref === c.ref; })) app.state.cards.push({ ref: c.ref, title: c.title, scene: sc.title, bonus: !!c.bonus });
      });
      if (!preview) save();
    }
    function stepClose() {
      compact(true);
      var c = sc.close[app.state.tier], kids = [];
      if (c.kind === 'prayer') kids.push(el('div', { class: 'closebox' }, el('h3', { text: '한 문장 기도' }), el('p', { text: c.text })));
      if (c.kind === 'practice') kids.push(el('div', { class: 'closebox' }, el('h3', { text: '이번 주 실천 한 가지' }), el('p', { text: c.text })));
      if (c.kind === 'note') {
        var ta = el('textarea', { id: 'note-' + id, 'aria-label': '기록', placeholder: '여기에 적으면 탐험 일지에 남아요.' });
        ta.value = preview ? '' : app.state.notes[id] || '';
        if (!preview) ta.addEventListener('input', function () { app.state.notes[id] = ta.value; save(); });
        kids.push(el('div', { class: 'closebox' }, el('h3', { text: '탐험 기록' }), el('p', { text: c.prompt }), ta));
        /* 감수 일정 안내 ('목사님 감수를 마친 뒤 열립니다')는 아이 화면에 두지 않는다 (동시10-05, 고칠 곳 8의 일부). */
      }
      if (id === 'EX-09') kids.push(el('button', {class:'btn wide onpaper', on:{click:function () { finish(app.openRedSea); }}}, '홍해 본편으로'));
      if (id === 'EX-01' || id === 'EX-09') {
        kids.push(el('button', {class:'btn wide onpaper', on:{click:function () {
          finish(id === 'EX-09' ? app.openExodusTrail : function () { app.openPalace('hub'); });
        }}}, id === 'EX-09' ? '길 잇기 수첩 바로 열기' : '모세를 따라 왕궁으로'));
      }
      fill([el('div', { class: 'q-kicker', text: '탐험을 마치며' }), kids],
        nextBtn(preview ? '구성 안내로 돌아가기' : id === 'EX-00' ? '다음 목적지 정하기' : '시간표로 돌아가기'));
    }
    function finish(onward) {
      stopReading();
      if (witness) witness.close();
      if (preview) { renderHub(); return; }
      delete app.state.journey;
      if (sc.alt) {
        app.state.routed = true;
        var destination = rememberArrival('EX-01');
        var to = C.scenes['EX-01'];
        warp('목적지를 다시 맞췄어요', to.place, to.ref, function () { runScene('EX-01', renderHub, renderRoute, destination, openClueJournal); });
        return;
      }
      app.state.done[id] = true; save();
      if (onward) onward();
      else if (id === 'EX-00' && !app.state.routed) renderRoute(); else renderHub();
    }
    if (journey) {
      // 단서나 관문에서 바로 열어도 직전에 본 그림의 상태가 맞아야 한다.
      steps.slice(0, idx).forEach(function (st) { if (st.k === 'beat') setState(sc.beats[st.i].state); });
    }
    step();
  }

  function cardNode(c, sc, pop) {
    var card = el('div', { class: 'vcard' + (pop ? ' pop' : '') },
      el('div', { class: 'r', text: c.ref }), el('div', { class: 't', text: c.title }),
      el('div', { class: 'm', text: (sc ? sc.title : c.scene) + ' · 성경책에서 직접 읽어 보세요' }),
      c.bonus ? el('span', { class: 'tag', text: '돌아가는 길에 찾은 말씀' }) : null);
    if (c.ref === '출 2:24') card.append(el('button', {type:'button',class:'by-verse',on:{click:function () { BO.bondageField.scroll('2:24'); }}}, '말씀 인장 열기 · 출 2:24'));
    if (c.ref === '출 13:21-22') card.append(el('button', {type:'button', class:'by-verse',on:{click:function () { BO.pillarField.scroll('13:21'); }}}, '말씀 인장 열기 · '+c.ref));
    if (['출 3:5','출 3:12'].includes(c.ref)) card.append(el('button', {type:'button',class:'by-verse',on:{click:function () { BO.horebField.scroll(c.ref.slice(2)); }}}, '말씀 인장 열기 · '+c.ref));
    if (c.ref === '출 3:5') BO.horebField.appendRecord(card);
    return card;
  }

  restoreJournalClues();
  app.journalClues = journalClues;
  app.rememberArrival = rememberArrival;
  app.runScene = runScene;
  app.savedJourney = savedJourney;
  app.cardNode = cardNode;
  app.canReadAloud = canSpeak;
  app.readButton = readButton;
  app.stopReading = stopReading;
})();
