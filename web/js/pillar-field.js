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

  // 관찰 일지의 두 칸 (낮 칸 = 구름 기둥, 밤 칸 = 불 기둥). 출 13:21–22.
  // 아이가 바꾸는 것은 보는 때뿐이다. 기둥은 도장과 상관없이 두 풍경에 늘 서 있다.
  const times = ['낮','밤'], pillarNames = ['구름 기둥','불 기둥'], stampIcons = ['cloud','fire'];
  function stamps() {
    const saved = app.state.pillarStamps;
    return [0,1].map(i => Array.isArray(saved) && saved[i] === true);
  }

  function create(screen, stage, rememberPosition) {
    const score = BO.sceneMusic.create(), sound = BO.wildFeel.audio();
    const hasAudio = !score.button.hidden;
    const events = ['pointerdown','keydown','click'];
    let cue, reading = false, bookOpen = false;
    let lens = null, fromPair = false;
    let step = null, night = false, journal = null;
    stage.querySelector('.hud').append(score.button);
    for (const type of events) screen.addEventListener(type, score.gesture, true);

    function photos(){
      const saved=app.state.pillarPhotos;
      return [0,1].map(i=>Number.isInteger(saved?.[i])&&saved[i]>=72&&saved[i]<=100?saved[i]:null);
    }
    function aimImage(image, at) {
      const t = at / 100;
      const width = 570 + 330*t, height = width * 4/5;
      const centerX = 500 - 50*t, centerY = 865 - 495*t;
      image.style.width = 900/width*100 + '%';
      image.style.height = 1200/height*100 + '%';
      image.style.left = (50 - centerX/width*100) + '%';
      image.style.top = (50 - centerY/height*100) + '%';
    }
    function guide() {
      const got = stamps(), now = night ? 1 : 0;
      const kept=photos(),missing=kept.indexOf(null);
      if (!got[0] && !got[1] && kept.some(v=>v!==null))
        return missing<0?'지난 두 사진을 겹쳐 봐요. 이번 도장은 기둥을 누르거나 다시 찍어 모아요.':
          '지난 사진은 관찰경에 있어요. 이번 도장은 기둥을 누르거나 다시 찍어 모아요.';
      if (got[0] && got[1]) return '두 칸이 다 찼어요. '+(missing<0?'두 사진을 포개면 길 앞에 무엇이 보이나요?':
        kept.every(v=>v===null)?'휴의 관찰경에서 낮과 밤을 찍어 겹쳐 봐요.':
          '관찰경에서 '+times[missing]+' 사진도 찍으면 겹쳐 볼 수 있어요.');
      if (got[now]) return times[now] + ' 칸은 찼어요. ' + times[1-now] + ' 풍경으로 바꿔 보세요.';
      return '지금은 ' + times[now] + '이에요. 백성 앞에 있는 기둥을 눌러 ' + times[now] + ' 칸에 도장을 찍어요.';
    }
    function hint() { return screen.querySelector('.sheet-body.arrive .look-prompt'); }
    function say(text) { const node = hint(); if (node) node.textContent = text; }
    function paintJournal() {
      if (!journal) return;
      const got = stamps();
      journal.cells.forEach(({cell,mark,label},i) => {
        cell.classList.toggle('stamped', got[i]);
        cell.classList.toggle('now', Boolean(i) === night);
        mark.replaceChildren(got[i] ? app.icon(stampIcons[i]) : '');
        label.textContent = times[i] + ' 칸 · ' + (got[i] ? pillarNames[i] : '빈 칸');
      });
      journal.node.classList.toggle('full', got[0] && got[1]);
      // 촬영한 두 시선은 이번 도장과 따로 보관하고, 길을 떠나기 전에도 포개 볼 수 있게 한다.
      const open=screen.querySelector('.pillar-open'), kept=photos();
      if(!open||kept.includes(null))return;
      let row=open.closest('.pillar-pair');
      if(!row){
        row=el('div',{class:'pillar-pair'});
        const together=action('두 장 포개기',()=>{
          if(lens)return;
          together.focus({preventScroll:true});
          fromPair=true;try{open.click();}finally{fromPair=false;}
        });
        for(const night of [true,false]){
          const img=el('img',{alt:'',src:landscape(night,true),draggable:'false'});
          together.prepend(el('span',{'aria-hidden':'true'},img));
        }
        open.before(row);row.append(open,together);
      }
      row.querySelectorAll('img').forEach((img,i)=>aimImage(img,kept[i]));
    }
    function showJournal() {
      const node = hint();
      if (!node) return;
      if (!journal) {
        const cells = [0,1].map(i => {
          const mark = el('span',{class:'pillar-stamp-mark','aria-hidden':'true'});
          const label = el('span',{class:'pillar-stamp-label'});
          return {cell:el('div',{class:'pillar-stamp-cell ' + (i ? 'night' : 'day'),role:'listitem'},mark,label),mark,label};
        });
        journal = {cells, node:el('div',{class:'pillar-stamps',role:'list','aria-label':'관찰 일지 · 낮 칸과 밤 칸'},cells.map(c => c.cell))};
      }
      if (journal.node.previousElementSibling !== node) node.after(journal.node);
      paintJournal(); say(guide());
    }
    // 보고 있는 때의 칸에만 도장이 찍힌다. 같은 기둥을 여러 번 눌러도 다른 칸은 차지 않는다.
    function stampNow() {
      const i = night ? 1 : 0, got = stamps();
      if (got[i]) { say(got[1-i] ? guide() : times[i] + ' 칸은 벌써 찼어요. ' + times[1-i] + ' 풍경으로 바꿔 보세요.'); return; }
      got[i] = true; app.state.pillarStamps = got; app.save(); paintJournal();
      const cell = journal?.cells[i].cell;
      if (cell && !matchMedia('(prefers-reduced-motion: reduce)').matches) cell.animate?.([{transform:'scale(1.12)'},{transform:'none'}], {duration:220});
      if (score.button.dataset.muted !== 'true') sound.play('shutter');
      say(got[0] && got[1] ? guide() : times[i] + ' 칸에 ' + pillarNames[i] + ' 도장을 찍었어요. ' + times[1-i] + ' 풍경으로 바꿔 보세요.');
    }
    // 도착 화면에서 기둥을 누르면 낮·밤이 바뀌지 않고 그때의 칸에 도장이 찍힌다.
    stage.addEventListener('click', e => {
      if (step?.k !== 'arrive' || !journal?.node.isConnected) return;
      const art = stage.querySelector('.art svg');
      if (!art?.contains(e.target)) return;
      e.stopPropagation();
      if (art.querySelector(night ? '#ex09-fire' : '#ex09-cloud')?.contains(e.target)) stampNow();
      else say('백성 앞에 있는 기둥을 찾아 눌러 보세요.');
    }, true);
    function volume() { score.setPaused(!cue || reading || bookOpen); }
    function selectCue(key) {
      cue = key;
      if (key) score.setCue(key, .12);
      score.button.hidden = !hasAudio || !key;
      volume();
    }
    function render(at, isNight) {
      step = at; night = Boolean(isNight);
      if (at.k === 'arrive') {
        selectCue(night ? 'pillar-night' : 'pillar-day');
        // 도착 화면의 글은 장면 진행이 그린 뒤에 일지와 함께 바꾼다.
        if (stage.querySelector('#ex09-cloud') && stage.querySelector('#ex09-fire')) queueMicrotask(() => { if (step === at) showJournal(); });
      }
      else if (at.k === 'beat') selectCue(BO.content.scenes['EX-09'].beats[at.i].state === 'night' ? 'pillar-night' : 'pillar-day');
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
      const recordings = photos();
      const trail=BO.pillarTrail.attach(landscape,()=>score.button.dataset.muted==='true',recordings);
      const book = action('', () => openBook(recordings.includes(null) ? '13:21' : '13:22'));
      const prints = el('div', {class:'pillar-prints',role:'group','aria-label':'관찰 사진'});
      const labels = ['낮 · 구름 기둥','밤 · 불 기둥'];
      // 각 사진의 조준 위치를 바꾸지 않고 동일한 기준점 위에 정렬한다.
      const compare = action('낮과 밤 겹쳐 보기', () => {
        comparing = !comparing;
        frame.classList.toggle('pillar-compare', comparing);
        compare.setAttribute('aria-pressed',String(comparing));
        compare.textContent = comparing ? '관찰경으로 돌아가기' : '낮과 밤 겹쳐 보기';
        controls.hidden = prints.hidden = comparing; overlay.hidden = !comparing;
        trail.enter.hidden=!comparing;
        slider.setAttribute('aria-label',comparing ? '낮밤 비교선' : '관찰경 시선');
        scale.firstChild.textContent = comparing ? '← 밤 넓게' : '가까운 길';
        scale.lastChild.textContent = comparing ? '낮 넓게 →' : '앞쪽 기둥';
        if (comparing) {
          scene.src=landscape(false,true);
          scene.alt='같은 길을 비춘 낮의 구름 기둥과 밤의 불 기둥';
          overlay.src=landscape(true,true);
          aimImage(scene,100);aimImage(overlay,100);
          divide(50);
        } else {aim(position);updateTime();}
        frame.scrollIntoView({block:'nearest'});
      });
      let comparing = false;
      const scale=el('div',{class:'pillar-scale'},el('span',{},'가까운 길'),el('span',{},'앞쪽 기둥'));
      const controls=el('div',{class:'pillar-controls'},action('사진 찍기',shoot),when);
      const overlay=el('img',{class:'pillar-landscape pillar-overlay',alt:'',draggable:'false',hidden:true});
      frame.append(overlay);
      function divide(at) {
        const day=Math.max(0,Math.min(100,Math.round(at)));
        slider.value=day;
        frame.style.setProperty('--day',day+'%');
        slider.setAttribute('aria-valuetext','낮 '+day+'%, 밤 '+(100-day)+'%');
        report.textContent = day < 22 ? '밤 · 불 기둥의 빛이 닿는 길을 찾아보세요.' :
          day > 78 ? '낮 · 백성보다 앞선 구름 기둥이 보여요.' :
          '옆으로 밀어 보세요. 낮에도 밤에도 길을 앞서가는 것은 무엇일까요?';
      }
      const shots = labels.map((name,i) => {
        const thumb = el('img',{class:'pillar-landscape',alt:'',draggable:'false'});
        const label = el('span',{},name);
        const button = action('', () => {
          if (Boolean(i) !== isNight()) toggleNight();
          aim(recordings[i]);updateTime();rememberPosition(position);
          report.textContent = name + (stamps()[i] ? ' 사진을 다시 보고 있어요.' : ' · 사진 찍기를 누르면 이번 도장이 찍혀요.');
        });
        button.append(el('span',{class:'pillar-print-thumb'},thumb),label);
        prints.append(button);
        return {button,thumb,label};
      });
      const tip = () => position < 72 ? '그림을 위로 밀어 길 앞쪽을 보세요.' :
        (isNight() ? '불 기둥' : '구름 기둥') + '이 틀 안에 들어왔어요. 사진을 찍으세요.';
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
        compare.hidden=recordings.includes(null);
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
        const got = stamps(); got[night ? 1 : 0] = true; app.state.pillarStamps = got;
        app.save(); showShots(); paintJournal();
        report.textContent = (night ? '불 기둥' : '구름 기둥') + ' 사진을 남겼어요. '+
          (recordings.includes(null)?times[night?1:0]+' 칸에 도장을 찍었어요.':'이제 낮과 밤을 겹쳐 봐요.');
        if (score.button.dataset.muted !== 'true') sound.play('shutter');
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) frame.animate?.([{opacity:.65},{opacity:1}], {duration:140});
      }
      slider.addEventListener('input', () => {if(comparing) divide(Number(slider.value));else {aim(Number(slider.value));report.textContent=tip();}});
      slider.addEventListener('change', () => rememberPosition(position));
      const slide = e => divide((e.clientX-frame.getBoundingClientRect().left)/frame.clientWidth*100);
      let drag;
      frame.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.isPrimary) return;
        drag = {id:e.pointerId,y:e.clientY,start:position};
        frame.setPointerCapture(e.pointerId);
        if (comparing) slide(e);
      });
      frame.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        if (comparing) {slide(e);return;}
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
          scale,slider,report,controls,prints,trail.enter,compare,book));
      lens.addEventListener('close',() => {
        trail.close();
        lens.remove(); lens = null; rememberPosition(null);
        if (journal?.node.isConnected) say(guide());
        if (trigger?.isConnected) trigger.focus({preventScroll:true});
      },{once:true});
      document.body.append(lens);lens.showModal();
      aim(position);updateTime();rememberPosition(position);
      if(fromPair&&!compare.hidden){compare.click();slider.focus({preventScroll:true});}
    }
    function close() {
      if (lens?.open) lens.close();
      // 마무리 대목에서 장면을 떠나면 일지 두 칸을 비운다. 다시 하면 빈 칸에서 시작한다.
      // 중간에 떠났다가 이어서 하면 찍은 칸이 남는다 (대표 2026-12-10).
      if (step?.k === 'close' && app.state.pillarStamps) { delete app.state.pillarStamps; app.save(); }
      for (const type of events) screen.removeEventListener(type, score.gesture, true);
      sound.stop();score.close();
    }
    return {render, openLens, openBook, setReading, close};
  }
  BO.pillarField = {create, scroll};
})();
