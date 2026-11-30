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
    // 브라우저가 드래그 직후의 후속 click을 생략해도 가볍게 뗀 한 번의 탭을 받는다.
    let start;
    button.addEventListener('touchstart', e => {start = e.touches.length === 1 ? e.touches[0] : null;}, {passive:true});
    button.addEventListener('touchcancel', () => {start = null;});
    button.addEventListener('touchend', e => {
      const touch = e.changedTouches[0], down = start; start = null;
      if (!down || down.identifier !== touch.identifier || Math.hypot(touch.clientX-down.clientX,touch.clientY-down.clientY)>10) return;
      if (!button.contains(document.elementFromPoint(touch.clientX,touch.clientY))) return;
      e.preventDefault(); button.focus({preventScroll:true}); button.click();
    }, {passive:false});
    return button;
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

  function create(screen, stage, rememberPosition) {
    const score = BO.sceneMusic.create(), sound = BO.wildFeel.audio();
    const hasAudio = !score.button.hidden;
    const events = ['pointerdown','keydown','click'];
    let cue, reading = false, bookOpen = false;
    let lens = null;
    stage.querySelector('.hud').append(score.button);
    for (const type of events) screen.addEventListener(type, score.gesture, true);
    function volume() { score.setPaused(!cue || reading || bookOpen); }
    function selectCue(key) {
      cue = key;
      if (key) score.setCue(key, .12);
      score.button.hidden = !hasAudio || !key;
      volume();
    }
    function render(step, night) {
      if (step.k === 'arrive') selectCue(night ? 'pillar-night' : 'pillar-day');
      else if (step.k === 'beat') selectCue(BO.content.scenes['EX-09'].beats[step.i].state === 'night' ? 'pillar-night' : 'pillar-day');
      else selectCue(null);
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
          report,el('div',{class:'pillar-controls'},action('사진 찍기',shoot),when),prints,book));
      lens.addEventListener('close',() => {
        lens.remove(); lens = null; rememberPosition(null);
        if (trigger?.isConnected) trigger.focus({preventScroll:true});
      },{once:true});
      document.body.append(lens);lens.showModal();
      aim(position);updateTime();rememberPosition(position);
    }
    function close() {
      if (lens?.open) lens.close();
      for (const type of events) screen.removeEventListener(type, score.gesture, true);
      sound.stop();score.close();
    }
    return {render, openLens, openBook, setReading, close};
  }
  BO.pillarField = {create, scroll};
})();
