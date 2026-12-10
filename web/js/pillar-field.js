/* 출 13:17–22 · 개역성경 KorRV (Public Domain), scrollmapper/bible_databases 59b18c5af5845728c275d5b7178ad0d024172b1f */
(function () {
  'use strict';
  const app = BO.app2d, el = app.el;
  const verses = {
    "13:17": "바로가 백성을 보낸 후에 블레셋 사람의 땅의 길은 가까울지라도 하나님이 그들을 그 길로 인도하지 아니하셨으니 이는 하나님이 말씀하시기를 이 백성이 전쟁을 보면 뉘우쳐 애굽으로 돌아갈까 하셨음이라",
    "13:18": "그러므로 하나님이 홍해의 광야 길로 돌려 백성을 인도하시매 이스라엘 자손이 애굽 땅에서 항오를 지어 나올 때에",
    "13:19": "모세가 요셉의 해골을 취하였으니 이는 요셉이 이스라엘 자손으로 단단히 맹세케 하여 이르기를 하나님이 필연 너희를 권고하시리니 너희는 나의 해골을 여기서 가지고 나가라 하였음이었더라",
    "13:20": "그들이 숙곳에서 발행하여 광야 끝 에담에 장막을 치니",
    "13:21": "여호와께서 그들 앞에 행하사 낮에는 구름 기둥으로 그들의 길을 인도하시고 밤에는 불기둥으로 그들에게 비취사 주야로 진행하게 하시니",
    "13:22": "낮에는 구름 기둥, 밤에는 불 기둥이 백성 앞에서 떠나지 아니하니라"
  };
  function scroll(ref, closed) { app.openFieldScroll('13:17–22', verses, ref, closed); }
  function action(label, click) {
    const button = el('button', {type:'button', class:'pillar-action', on:{click}}, label);
    return app.tapAfterDrag(button);
  }
  // SVG 자원 하나에서 두 풍경을 가져온다. 그림 안의 ID는 게임 무대와 공유하지 않는다.
  const pictures = {};
  function landscape(night, still = false) {
    const state = night ? 'night' : 'day';
    const key = state + (still ? '-print' : '');
    if (!pictures[key]) {
      const svg = new DOMParser().parseFromString(BO.art.ex09, 'image/svg+xml').documentElement;
      svg.querySelector('#ex09-state-' + (night ? 'day' : 'night')).remove();
      svg.querySelector('#ex09-state-' + state).removeAttribute('style');
      if (still) svg.querySelector('style')?.remove();
      pictures[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    }
    return pictures[key];
  }

  /* 8~10세 관문의 그림 보기 (규칙서 5절 '그림 고르기'). 아래는 선과 화살표, 동그라미, 네모로만 만든 자리 그림이다.
     GPT가 그린 그림을 같은 이름으로 web/js/icons.js에 넣으면 이 자리 그림 대신 그 그림이 나온다 (동시10-06, 대표 2026-12-10).
     길: 가까운 블레셋 땅의 길(13:17) · 홍해 쪽 광야 길(13:18) · 숲길(본문에 없음). 때: 낮 · 밤 · 낮과 밤 (13:22).
     별도 검증 반영: 세 길은 모두 왼쪽에서 오른쪽으로 나아가고 되돌아가지 않는다. 정답만 다르게 보이지 않게 땅 선과 출발점을 맞추고,
     다른 점은 길이·굽음과 표시 하나(물결·나무)다. 때는 일지의 낮 칸·밤 칸처럼 밝은 칸과 어두운 칸으로 보인다. */
  const mark = body => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" data-stand-in="ex09">' + body + '</svg>';
  const line = (d, color, width = 5) => '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round"/>';
  const tree = (x, y) => line('M' + x + ' ' + (y + 6) + 'v7', '#6B4424', 3) + '<circle cx="' + x + '" cy="' + y + '" r="6.5" fill="#6F8448"/>';
  const ground = line('M6 56h52', '#C99A55', 3);
  const head = (x, y) => line('M' + (x - 7) + ' ' + (y - 8) + 'l8 8-8 8', '#7A4B27');
  const sun = (x, y, r) => [0,45,90,135,180,225,270,315].map(a => {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
    return line('M' + (x + c*(r + 3)).toFixed(1) + ' ' + (y + s*(r + 3)).toFixed(1) + 'L' + (x + c*(r + 6)).toFixed(1) + ' ' + (y + s*(r + 6)).toFixed(1), '#C98A1B', 2.5);
  }).join('') + '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#F6CF4A" stroke="#B7791F" stroke-width="1.5"/>';
  // 달 모양은 icons.js의 moon과 같다 (그 모양의 가운데 33.4, 30.9 · 높이 48).
  const moon = (x, y, h) => '<path transform="translate(' + (x - 33.4*h/48).toFixed(1) + ' ' + (y - 30.9*h/48).toFixed(1) + ') scale(' + (h/48).toFixed(3) + ')" d="M42 8a24 24 0 1 0 14 34A20 20 0 0 1 42 8Z" fill="#F3E3A6"/>';
  const panel = (x, y, w, h, night) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="7" fill="' + (night ? '#16233F' : '#CFE6F5') + '"/>';
  const standIns = {
    'ex09-road-near': mark(ground + line('M10 34h20', '#7A4B27') + head(31, 34)),
    'ex09-road-around': mark(ground + line('M40 8c2.5-2.5 5 2.5 7.5 0s5 2.5 7.5 0s5 2.5 7.5 0M44 15c2.5-2.5 5 2.5 7.5 0s5 2.5 7.5 0', '#3E9AA6', 3) +
      line('M10 34C18 34 18 50 27 50S36 34 43 34H52', '#7A4B27') + head(53, 34)),
    'ex09-road-forest': mark(ground + tree(14, 12) + tree(32, 10) + tree(50, 12) +
      line('M10 34C18 30 22 38 30 34S42 31 48 34', '#7A4B27') + head(49, 34)),
    'ex09-time-day': mark(panel(8, 8, 48, 44, false) + sun(32, 30, 9)),
    'ex09-time-night': mark(panel(8, 8, 48, 44, true) + moon(32, 30, 28)),
    'ex09-time-always': mark(panel(3, 14, 27, 34, false) + sun(16.5, 31, 5.5) + panel(34, 14, 27, 34, true) + moon(47.5, 31, 20))
  };
  for (const name in standIns) if (!BO.icons[name]) BO.icons[name] = standIns[name];

  /* 휴의 관찰 일지 (8~10세 놀이 검증 1·13번, GPT 검토 2026-12-05 채택안).
     낮 기록과 밤 기록을 넘겨 보며, 그때 백성 앞에 있는 것을 그림에서 짚으면 보고 있는 때의 칸에 도장이 찍힌다.
     아이가 바꾸는 것은 보는 때뿐이다. 두 기둥은 도장 전에도 각 풍경에 이미 그려져 있다 (출 13:21–22). */
  const times = [
    {name:'낮', mark:'구름 기둥', icon:'cloud'},
    {name:'밤', mark:'불 기둥', icon:'fire'}
  ];
  // 짚은 곳이 기둥이 아니면 무엇을 짚었는지 알려 준다. 겹치는 곳은 앞의 것이 먼저다. [낮, 밤]
  const aside = {
    tents: [null, '백성이 친 장막이에요.'],
    people: ['길을 걷는 백성이에요.', '장막 곁의 백성이에요.'],
    road: ['백성이 걸어가는 광야 길이에요.', '밤의 광야 길이에요.']
  };
  // 찾을 것은 13:21의 말로 묻는다: 낮에는 길을 인도하시고, 밤에는 빛을 비추셨다. [낮, 밤]
  const seek = ['하나님이 무엇으로 길을 인도하셨는지 짚어 보세요.', '하나님이 무엇으로 빛을 비추셨는지 짚어 보세요.'];
  function storedStamps() {
    const saved = app.state.pillarStamps;
    return [0,1].map(i => Array.isArray(saved) && saved[i] === true);
  }
  function spotAt(x, y, night) {
    const regions = BO.artMeta?.ex09?.regions || [];
    for (const id of ['pillar','tents','people','road']) {
      const r = regions.find(item => item.id === id);
      if (!r || (id !== 'pillar' && !aside[id][night ? 1 : 0])) continue;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return id;
    }
    return null;
  }

  function create(screen, stage, rememberPosition) {
    const score = BO.sceneMusic.create(), sound = BO.wildFeel.audio();
    const hasAudio = !score.button.hidden;
    const events = ['pointerdown','keydown','click'];
    let cue, reading = false, bookOpen = false;
    let lens = null, log = null, sceneNight = false;
    const stamps = storedStamps();
    const chipFaces = times.map(() => el('span', {class:'pillar-stamp'}));
    const chip = app.tapAfterDrag(el('button', {type:'button', class:'pillar-log-chip', on:{click:() => openLog()}},
      app.icon('journal'), ...chipFaces));
    stage.querySelector('.hud').append(el('div', {class:'pillar-hud'}, score.button, chip));
    paintStamps(chipFaces);
    for (const type of events) screen.addEventListener(type, score.gesture, true);
    function volume() { score.setPaused(!cue || reading || bookOpen); }
    function selectCue(key) {
      cue = key;
      if (key) score.setCue(key, .12);
      score.button.hidden = !hasAudio || !key;
      volume();
    }
    function render(step, night) {
      // 일지는 지금 화면에 보이는 때의 기록부터 펼친다. 관문과 말씀 카드에서는 마지막에 본 때를 그대로 쓴다.
      if (step.k === 'arrive') sceneNight = night;
      else if (step.k === 'beat') sceneNight = BO.content.scenes['EX-09'].beats[step.i].state === 'night';
      selectCue(step.k === 'arrive' || step.k === 'beat' ? (sceneNight ? 'pillar-night' : 'pillar-day') : null);
    }
    function paintStamps(faces) {
      faces.forEach((face, i) => {
        face.classList.add(i ? 'night' : 'day');
        face.classList.toggle('on', stamps[i]);
        face.replaceChildren(stamps[i] ? app.icon(times[i].icon) : el('span', {}, times[i].name));
      });
      if (faces === chipFaces) {
        chip.classList.toggle('todo', stamps.includes(false));
        chip.setAttribute('aria-label', '휴의 관찰 일지 · ' + times.map((t,i) => t.name + ' 칸 ' + (stamps[i] ? t.mark + ' 도장' : '비어 있음')).join(' · '));
      }
    }
    function openLog() {
      if (log) return;
      const trigger = document.activeElement;
      let night = sceneNight;
      log = el('dialog', {class:'pillar-lens pillar-log', 'aria-label':'휴의 관찰 일지'});
      for (const type of events) log.addEventListener(type, score.gesture, true);
      const page = el('img', {class:'pillar-landscape', draggable:'false'});
      const ring = el('i', {class:'pillar-log-ring', 'aria-hidden':'true'});
      const picture = el('button', {type:'button', class:'pillar-log-page'}, page, ring);
      const report = el('p', {class:'pillar-report', role:'status'});
      // 8~10세는 한 화면 1~2문장과 읽어 주기 (규칙서 5절). 알림이 바뀔 때마다 그 글을 읽는 단추로 바꾼다.
      const readBox = app.state.tier === 't1' && app.canReadAloud ? el('div', {class:'pillar-log-read'}) : null;
      const readStatus = el('p', {class:'read-status', hidden:''});
      function say(text) {
        report.textContent = text;
        if (!readBox) return;
        app.stopReading();
        readStatus.hidden = true;
        readBox.replaceChildren(app.readButton(text, readStatus, setReading));
      }
      const slots = times.map((t, i) => {
        const face = el('span', {class:'pillar-stamp'});
        const button = app.tapAfterDrag(el('button', {type:'button', class:'pillar-log-slot', on:{click:() => turn(Boolean(i))}},
          el('b', {}, t.name + ' 칸'), face));
        return {button, face};
      });
      const book = action('두루마리 · 출 13:21', () => openBook('13:21'));
      // 일지 한 쪽은 900×1200 그림의 가운데 위쪽(기둥과 백성)을 4:5로 잘라 보여 준다.
      const cut = {x:60, y:0, w:800, h:1000}, share = (v, from, size) => (v - from) / size * 100 + '%';
      Object.assign(page.style, {width:share(900, 0, cut.w), height:share(1200, 0, cut.h), left:share(0, cut.x, cut.w), top:share(0, cut.y, cut.h)});
      const pillar = (BO.artMeta?.ex09?.regions || []).find(r => r.id === 'pillar');
      if (pillar) Object.assign(ring.style, {left:share(pillar.x, cut.x, cut.w), top:share(pillar.y, cut.y, cut.h),
        width:share(pillar.w, 0, cut.w), height:share(pillar.h, 0, cut.h)});
      function paint() {
        const i = night ? 1 : 0;
        page.src = landscape(night, true);
        page.alt = night ? '밤의 광야, 장막과 백성 앞의 불 기둥' : '낮의 광야 길을 걷는 백성과 그 앞의 구름 기둥';
        picture.setAttribute('aria-label', times[i].name + ' 기록 그림');
        ring.hidden = !stamps[i];
        slots.forEach(({button, face}, k) => {
          button.setAttribute('aria-pressed', String(k === i));
          button.setAttribute('aria-label', times[k].name + ' 칸 · ' + (stamps[k] ? times[k].mark + ' 도장' : '비어 있음'));
        });
        paintStamps(slots.map(s => s.face));
        paintStamps(chipFaces);
      }
      function turn(toNight) {
        night = toNight;
        paint();
        const i = night ? 1 : 0;
        say(times[i].name + '의 기록이에요. ' + (stamps[i] ? times[i].mark + ' 도장이 찍혀 있어요.' : seek[i]));
      }
      const onward = i => '이제 ' + times[1 - i].name + ' 칸을 눌러 보세요.';
      function pressAt(clientX, clientY) {
        const box = page.getBoundingClientRect();
        if (!box.width || !box.height) return;
        // 잘린 쪽이 아니라 그림 한 장(900×1200 좌표) 전체의 상자에서 짚은 곳을 잰다.
        const spot = spotAt((clientX - box.left) / box.width * 900, (clientY - box.top) / box.height * 1200, night);
        const i = night ? 1 : 0;
        if (spot !== 'pillar') {
          say((spot ? aside[spot][i] : '그곳에는 찾는 것이 없어요.') + (stamps[i] ? '' : ' ' + seek[i]));
          return;
        }
        if (stamps[i]) {
          say(stamps.includes(false) ? times[i].name + ' 칸에는 이미 도장이 있어요. ' + onward(i)
            : times[i].name + ' 칸에는 이미 ' + times[i].mark + ' 도장이 있어요.');
          return;
        }
        stamps[i] = true;
        app.state.pillarStamps = stamps.slice();
        app.save();
        paint();
        say(stamps.includes(false) ? times[i].name + ' 칸에 ' + times[i].mark + ' 도장을 찍었어요. ' + onward(i)
          : '두 칸이 다 찼어요. 두루마리에서 출애굽기 13장 21절을 읽어 보세요.');
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) slots[i].face.animate?.([{transform:'scale(1.6) rotate(-8deg)'},{transform:'scale(1) rotate(-8deg)'}], {duration:220});
      }
      // 손가락을 가볍게 뗀 곳을 짚은 곳으로 본다. 끌어서 일지를 움직인 것은 짚기가 아니다.
      let down = null;
      picture.addEventListener('pointerdown', e => { down = e.isPrimary ? {id:e.pointerId, x:e.clientX, y:e.clientY} : null; });
      picture.addEventListener('pointercancel', () => { down = null; });
      picture.addEventListener('pointerup', e => {
        if (down?.id !== e.pointerId) return;
        const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
        down = null;
        if (moved <= 12) pressAt(e.clientX, e.clientY);
      });
      picture.addEventListener('click', e => { if (e.detail === 0) say('손가락으로 그림 속 한 곳을 짚어 보세요.'); });
      const closeButton = action('일지 덮기', () => log.close());
      log.append(el('header', {}, el('h2', {}, '휴의 관찰 일지'), closeButton),
        el('div', {class:'pillar-log-slots', role:'group', 'aria-label':'보는 때'}, slots.map(s => s.button)),
        picture, report, readBox, readStatus, book);
      log.addEventListener('close', () => {
        app.stopReading();
        log.remove(); log = null;
        if (trigger?.isConnected) trigger.focus({preventScroll:true});
      }, {once:true});
      document.body.append(log); log.showModal();
      turn(night);
    }
    function openBook(ref) {
      bookOpen = true; volume(); app.stopReading();
      scroll(ref, () => {bookOpen = false; volume();});
    }
    function setReading(value) { reading = value; volume(); }

    function openLens(initial, isNight, toggleNight) {
      if (lens) return;
      const trigger = document.activeElement;
      let position = initial ?? 0;
      lens = el('dialog', {class:'pillar-lens', 'aria-label':'휴의 관찰경'});
      for (const type of events) lens.addEventListener(type, score.gesture, true);
      const scene = el('img', {class:'pillar-landscape', draggable:'false'});
      const frame = el('div', {class:'pillar-frame'}, scene, el('i', {class:'pillar-reticle','aria-hidden':'true'}));
      const slider = el('input', {type:'range', min:0, max:100, step:1, 'aria-label':'관찰경 시선'});
      const report = el('p', {class:'pillar-report',role:'status'});
      const when = action('', () => {toggleNight(); updateTime();});
      const saved = app.state.pillarPhotos;
      const recordings = [0,1].map(i => Number.isInteger(saved?.[i]) && saved[i] >= 72 && saved[i] <= 100 ? saved[i] : null);
      const book = action('', () => openBook(recordings.includes(null) ? '13:21' : '13:22'));
      const prints = el('div', {class:'pillar-prints',role:'group','aria-label':'관찰 사진'});
      const labels = ['낮 · 구름 기둥','밤 · 불 기둥'];
      const shots = labels.map((name,i) => {
        const thumb = el('img',{class:'pillar-landscape',alt:'',draggable:'false'});
        const label = el('span',{},name);
        const button = action('', () => {
          if (Boolean(i) !== isNight()) toggleNight();
          aim(recordings[i]);updateTime();rememberPosition(position);
          report.textContent = name + ' 사진을 다시 보고 있어요.';
        });
        button.append(el('span',{class:'pillar-print-thumb'},thumb),label);
        prints.append(button);
        return {button,thumb,label};
      });
      const tip = () => position < 72 ? '그림을 위로 밀어 길 앞쪽을 보세요.' :
        (isNight() ? '불 기둥' : '구름 기둥') + '이 틀 안에 들어왔어요. 사진을 찍으세요.';
      function aimImage(image, at) {
        const t = at / 100;
        const width = 570 + 330*t, height = width * 4/5;
        const centerX = 500 - 50*t, centerY = 865 - 495*t;
        image.style.width = 900/width*100 + '%';
        image.style.height = 1200/height*100 + '%';
        image.style.left = (50 - centerX/width*100) + '%';
        image.style.top = (50 - centerY/height*100) + '%';
      }
      function showShots() {
        shots.forEach(({button,thumb,label},i) => {
          const taken = recordings[i] !== null;
          button.disabled = !taken;
          button.setAttribute('aria-label',labels[i] + (taken ? ' 사진 다시 보기' : ' 빈 사진칸'));
          label.textContent = labels[i];
          if (taken) {
            if (!thumb.hasAttribute('src')) thumb.src = landscape(Boolean(i),true);
            aimImage(thumb,recordings[i]);
          }
        });
        book.textContent = recordings.includes(null) ? '온우와 말씀 대조 · 출 13:21' : '두 사진의 말씀 인장 · 출 13:22';
      }
      // 가까운 길에서 시선을 올리면 시야가 열려 기둥과 그 아래 길을 함께 담는다.
      function aim(at) {
        position = Math.max(0,Math.min(100,Math.round(at)));
        slider.value = position;
        aimImage(scene,position);
        frame.classList.toggle('in-focus', position >= 72);
        frame.style.setProperty('--sight-x', (50 + (40 + 50*position/100)/(570 + 330*position/100)*100) + '%');
        slider.setAttribute('aria-valuetext', position >= 72 ? '앞쪽 기둥' : position < 25 ? '가까운 길' : '길을 따라 보는 중');
      }
      function updateTime() {
        const night = isNight();
        scene.src = landscape(night);
        scene.alt = night ? '밤의 광야 길과 길 앞쪽을 밝히는 불 기둥' : '광야 길로 나아가는 백성과 앞서 있는 구름 기둥';
        when.textContent = night ? '같은 길 낮에 보기' : '같은 길 밤에 보기';
        report.textContent = tip();
        showShots();
      }
      function shoot() {
        if (position < 72) { report.textContent = '길 너머를 보세요. 시선을 앞쪽 기둥으로 옮겨요.'; return; }
        const night = isNight();
        recordings[night ? 1 : 0] = position;
        app.state.pillarPhotos = recordings.slice();
        app.save(); showShots();
        report.textContent = (night ? '불 기둥' : '구름 기둥') + ' 사진을 기록했어요.';
        if (score.button.dataset.muted !== 'true') sound.play('shutter');
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) frame.animate?.([{opacity:.65},{opacity:1}], {duration:140});
      }
      slider.addEventListener('input', () => {aim(Number(slider.value));report.textContent=tip();});
      slider.addEventListener('change', () => rememberPosition(position));
      let drag;
      frame.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.isPrimary) return;
        drag = {id:e.pointerId,y:e.clientY,start:position};
        frame.setPointerCapture(e.pointerId);
      });
      frame.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        aim(drag.start + 135 * (drag.y-e.clientY)/frame.clientHeight);report.textContent=tip();
      });
      function endDrag(e) {
        if (drag?.id === e.pointerId) {drag = null;rememberPosition(position);}
      }
      frame.addEventListener('pointerup',endDrag);
      frame.addEventListener('pointercancel',endDrag);
      const closeButton = action('광야로 돌아가기', () => lens.close());
      lens.append(el('header',{},el('h2',{},'휴의 관찰경'),closeButton),frame,
        el('div',{class:'pillar-instruments'},
          el('div',{class:'pillar-scale'},el('span',{},'가까운 길'),el('span',{},'앞쪽 기둥')),slider,
          report,el('div',{class:'pillar-controls'},action('사진 찍기',shoot),when),prints,
          action('휴의 관찰 일지 열기',openLog),book));
      lens.addEventListener('close',() => {
        lens.remove(); lens = null; rememberPosition(null);
        if (trigger?.isConnected) trigger.focus({preventScroll:true});
      },{once:true});
      document.body.append(lens);lens.showModal();
      aim(position);updateTime();rememberPosition(position);
    }
    function close() {
      if (log?.open) log.close();
      if (lens?.open) lens.close();
      for (const type of events) screen.removeEventListener(type, score.gesture, true);
      sound.stop();score.close();
    }
    return {render, openLens, openBook, setReading, close};
  }
  BO.pillarField = {create, scroll};
})();
