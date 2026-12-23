/* 짧은 호렙 첫 탐사. 호렙 장편의 월드·셔터·목격 연출을 그대로 사용한다. */
BO3D.gameModules.prologue = function (G) {
  'use strict';
  const key = 'bo_horeb_prologue_v1';
  const ages = Object.fromEntries(G.C.tiers.map(tier => [tier.id, tier.label]));
  const phases = ['flock', 'photo', 'witness', 'call', 'family'];
  const verse = BO.horebVerses['3:12'];
  const main = location.pathname.includes('/web3d/') ? '../web/index.html' : './index.html';
  let raw = null, unread = null, run, busy = false, bagOpen = false, lastMoved = performance.now();
  let started = false, muted = false, away = document.hidden, saveUnavailable = false;
  try {
    raw = localStorage.getItem(key);
    const value = JSON.parse(raw);
    if (value && Object.hasOwn(ages,value.tier) && phases.includes(value.phase)) {
      run = value; muted = run.muted === true;
      if (run.phase !== 'flock' && !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(run.photo || '')) run.phase = 'flock';
      if (run.phase === 'photo' && (!Array.isArray(run.marks) || !run.marks.length)) {
        run.phase = 'flock'; delete run.photo; delete run.marks;
      }
    } else if (value) muted = value.muted === true;
  } catch (_) { /* 새 방문은 메모리에서도 플레이할 수 있다. */ }
  // 기록이 있는데 이어 갈 수 없는 모양이면 (소리 설정만 든 기록은 빼고) 그 위에 쓰기 전에 따로 남긴다 (12-16 저장 점검 H4).
  if (raw !== null && !run && !/^\{"muted":(?:true|false)\}$/.test(raw)) unread = raw;
  if (G.quietEntry) muted = true;
  const score = new Audio(BO3D.prologueScore || '../web/assets/audio/score/horeb-flock.mp3');
  score.preload = 'none'; score.loop = true; score.volume = 0.23;
  const moveGuide = G.el('div',{class:'prologue-move',text:'밀어서 걷기',hidden:true,'aria-hidden':'true'});
  G.ui.append(moveGuide);
  const help = G.btn('샤론의 가방', openBag, 'prologue-bag');
  G.hud.append(help);
  const voice = window.speechSynthesis;
  let reading = null;
  function stopReading() {
    if (reading) { reading = null; voice.cancel(); }
  }
  function readHelp(line) {
    if (muted || away || run.tier !== 't1' || !voice || !window.SpeechSynthesisUtterance) return;
    const voices = voice.getVoices().filter(v => v.localService && /^ko(?:[-_]|$)/i.test(v.lang) && !/espeak|robot|eloquence/i.test(v.name));
    const speaker = voices.find(v => /enhanced|premium|natural|neural|고품질/i.test(v.name)) || voices[0];
    if (!speaker) return;
    stopReading();
    const utterance = new SpeechSynthesisUtterance(line);
    utterance.voice = speaker; utterance.lang = speaker.lang; utterance.rate = .94;
    utterance.onend = utterance.onerror = () => { if (reading === utterance) reading = null; };
    reading = utterance; voice.speak(utterance);
  }
  function syncSound() {
    if (muted || away || !bagOpen) stopReading();
    G.setMuted(muted || away);
    if (!muted && !away && run?.phase === 'flock' && G.state === 'explore' && !bagOpen) {
      if (score.paused) score.play().catch(()=>{});
    } else score.pause();
  }
  function persist() {
    if (busy) return;
    if (run) {
      run.muted = muted;
      if (started && run.phase === 'flock' && G.player) {
        const p = G.player.group.position;
        run.spot = [p.x, p.z, G.camYaw];
      }
    }
    try {
      if (localStorage.getItem(key) !== raw) {
        busy = true; G.state = 'caption';
        sheet('탐험 수첩', '다른 창에 새 기록이 있어요', [], [G.btn('저장된 기록 열기',()=>location.reload())]);
        return;
      }
      const next = JSON.stringify(run || {muted});
      const aside = unread !== null;
      if (aside && !G.keepUnreadable(key, unread, 3)) { saveUnavailable = true; return; }
      localStorage.setItem(key,next); raw = next; unread = null; saveUnavailable = false;
      if (aside) G.warnDamaged();
    } catch (_) { saveUnavailable = true; }
  }
  function sheet(label,title,nodes,buttons) {
    moveGuide.hidden = true; score.pause();
    G.hidePanel(); G.hud.hidden = G.camBtn.hidden = G.dexBtn.hidden = G.hint.hidden = true;
    G.denBtn.hidden = G.base.hidden = true;
    G.sheetOverlay([G.el('div',{class:'q-kicker',text:label}),G.el('h1',{class:'prologue-title',text:title}),...nodes],buttons,'prologue-sheet');
    if (saveUnavailable) G.overlay.querySelector('.sheet-body').append(G.el('p',{role:'status',text:'이 기기에 저장할 공간이 부족해요. 지금 열린 탐험은 계속할 수 있어요.'}));
  }
  function field() {
    G.state = 'explore'; bagOpen = false; lastMoved = performance.now();
    G.overlay.hidden = true; G.hud.hidden = G.camBtn.hidden = false;
    G.hint.hidden = true; G.count.hidden = G.partCount.hidden = G.dexBtn.hidden = true;
    G.setObjective('움직이는 무리를 따라가 사진 찍기');
    G.flockHelp.hidden = true; G.denBtn.hidden = true; help.hidden = false;
    G.snd.hidden = false; moveGuide.hidden = false; syncSound();
  }
  function openBag() {
    if (!run || run.phase !== 'flock' || busy) return;
    G.state = 'caption'; bagOpen = true;
    const move = '왼쪽 아래를 밀어 가까이 걸어가요. 오른쪽 화면을 밀면 휴가 바라보는 방향이 바뀌어요.';
    const shoot = '움직이는 무리에 흰 모서리가 보이면 사진기 버튼을 눌러요.';
    sheet('탐험대 이야기 · 샤론의 가방','사진기 사용법',[
      G.sharonSay('ask',move), G.el('p',{text:shoot})
    ],[G.btn('담던 풍경으로 돌아가기',field)]);
    readHelp(move+' '+shoot);
  }
  let silence;
  function choose() {
    silence = G.btn(muted?'소리 켜기':'소리 끄기',()=>{
      muted = !muted; syncSound(); persist(); silence.textContent = muted?'소리 켜기':'소리 끄기';
    },'quiet');
    sheet('탐험대 이야기 · 최현 박사의 타임머신','창세기로 출발',[
      G.el('p',{text:'목적지를 창세기로 맞췄어요. 휴와 함께 출발해요.'})
    ],[...Object.entries(ages).map(([tier,label])=>G.btn(label,()=>{
      run = {tier,phase:'flock',muted}; persist();
      if (!busy) enter(true);
    })),silence]);
  }
  function enter(first) {
    busy = true; G.S.ch = 'hyu'; G.S.tier = run.tier;
    G.dex = {}; G.flockMarks = []; syncSound(); G.begin();
    const spot = run.spot;
    if (run.phase === 'flock' && Array.isArray(spot) && spot.length === 3 && spot.every(Number.isFinite) && G.WALK(spot[0],spot[1])) {
      G.place(G.player.group,spot[0],spot[1]);
      G.followers.forEach((f,i)=>G.place(f.group,spot[0]+(i?1:-1),spot[1]+1));
      G.camYaw = spot[2]; G.snapCamera();
    }
    if (run.photo) { G.dex.sheep = run.photo; G.flockMarks = run.marks || []; }
    started = true; busy = false;
    if (run.phase === 'flock') {
      field();
      if (first) {
        const rift = G.el('div',{class:'prologue-rift','aria-hidden':'true'});
        G.ui.prepend(rift); setTimeout(()=>rift.remove(),1450);
        G.toast('시공간의 틈을 지나 호렙에 불시착했어요. 왼쪽 아래를 밀어 걸어 봐요.','hyu');
      }
    } else if (run.phase === 'photo') photo();
    else if (run.phase === 'witness') witness();
    else if (run.phase === 'call') call();
    else family();
  }
  function change(phase) { run.phase = phase; persist(); return !busy; }
  function photo() {
    G.state = 'caption';
    sheet('휴의 현장 사진','무엇이 움직였을까?',[
      G.fieldPhoto(identified,true)
    ],[G.btn('다시 촬영하기',()=>{
      delete run.photo; delete run.marks; delete G.dex.sheep; G.flockMarks = [];
      if (change('flock')) field();
    },'quiet')]);
  }
  function identified() {
    sheet('출애굽기 3:1 · 현장 기록','모세가 돌보던 양 떼',[
      G.el('img',{class:'prologue-photo',src:run.photo,alt:'휴가 찍은 양 떼'}),
      G.el('p',{text:G.tx(G.SC.beats[0].text)})
    ],[G.btn('산기슭에서 무슨 일이 있었을까?',()=>{ if (change('witness')) witness(); })]);
  }
  function witness() {
    G.state = 'event'; G.overlay.hidden = true; G.hidePanel();
    G.hud.hidden = G.dexBtn.hidden = G.camBtn.hidden = G.hint.hidden = G.denBtn.hidden = true;
    G.releaseControls();
    G.startAwe(()=>{ if (change('call')) call(); });
  }
  function scripture(back) {
    sheet('말씀 두루마리 · 읽기 전용','출애굽기 3:12',[
      G.el('blockquote',{class:'prologue-verse',text:verse}), G.el('p',{class:'fine',text:'성경전서 개역한글판 © 대한성서공회 1961'})
    ],[G.btn('두루마리 닫기',back)]);
  }
  function call() {
    G.state = 'caption';
    const passage = G.SC.beats.filter(beat => ['출 3:7-8','출 3:10-12'].includes(beat.ref));
    sheet('온우의 말씀 기록 · 출 3:7~12','모세를 부르신 까닭',passage.map(beat=>G.el('p',{text:G.tx(beat.text)})).concat(G.bushReviewButton()),[
      G.btn('출 3:12 말씀 인장',()=>scripture(call),'quiet'),
      G.btn('내 사진을 가족 카드에 담기',()=>{
        run.reward = {part:'horeb',entry:'horeb-flock'};
        if (change('family')) { G.FX.audio.chime(); family(); }
      })
    ]);
  }
  function family() {
    G.state = 'caption'; G.FX.audio.pad(false);
    sheet('1분 가족 카드 · 출 3:12','호렙에서 찍은 한 장',[
      G.el('figure',{class:'prologue-memory'},
        G.el('img',{class:'prologue-photo',src:run.photo,alt:'휴가 광야에서 직접 찍은 양 떼'}),
        G.el('figcaption',{text:'탐험대 기록 · 타임머신 부속 조각 1개와 양 떼 도감 1개'})),
      G.el('p',{class:'narr',text:run.tier==='t1'?G.tx(G.SC.beats.at(-1).text):verse}),
      G.el('p',{class:'fine',text:run.tier==='t1'?'출애굽기 3:10~12 · 쉬운 풀이':'출애굽기 3:12 · 성경전서 개역한글판 © 대한성서공회 1961'}),
      G.el('strong',{text:'하나님은 모세에게 어떤 약속을 주셨나요?'})
    ],[G.btn('출 3:12 말씀 인장',()=>scripture(family),'quiet'),G.btn('첫째 재앙으로',()=>location.assign((location.pathname.includes('/web3d/')?'../web/goshen/index.html':'./goshen.html')+'?mission=riverbank'))]);
  }
  G.prologue = {
    mute() {
      muted = true;
      syncSound();
      if (silence?.isConnected) silence.textContent = '소리 켜기';
    },
    captured() {
      G.state = 'caption'; run.photo = G.dex.sheep; run.marks = G.flockMarks;
      if (change('photo')) photo();
    },
    updateTrail() {
      G.flockHelp.hidden = G.denBtn.hidden = G.track.hidden = true;
      if (run?.phase !== 'flock' || bagOpen) return;
      if (G.pspeed > 0.1) { lastMoved = performance.now(); moveGuide.hidden = true; }
      help.classList.toggle('waiting',performance.now()-lastMoved >= {t1:20000,t2:25000,t3:30000}[run.tier]);
    }
  };
  // 호렙 장편은 별도 수첩을 쓰므로 이 입구에서는 쓰기 동작도 분리한다.
  G.checkpoint = () => { if (!busy && !away) { muted = G.FX.audio.isMuted(); syncSound(); persist(); } };
  window.addEventListener('pagehide',()=>{ persist(); away = true; syncSound(); });
  window.addEventListener('pageshow',()=>{ away = document.hidden; syncSound(); });
  document.addEventListener('visibilitychange',()=>{ away = document.hidden; if (away) persist(); else lastMoved = performance.now(); syncSound(); });

  if (run) sheet('탐험대 수첩','호렙 첫 탐사',[G.el('p',{text:ages[run.tier]+' · 휴의 기록'})],[
    G.btn(run.phase==='family'?'내 가족 카드 열기':'이어서 탐험하기',()=>enter(false))
  ]);
  else choose();
};
